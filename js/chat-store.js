/* ==========================================================================
   MCME Medical Courses - Motor Relacional de Chat estilo WhatsApp
   Archivo: js/chat-store.js
   Versión: v1.4.0
   Propósito:
   1) Crear y sincronizar automáticamente un Chat Grupal por cada Curso creado,
      integrando forzosamente a profesor y alumnos inscritos aprobados.
   2) Preguntar siempre al alumno recién inscrito si desea recibir notificaciones
      del chat grupal en su Inicio (respetando su preferencia por chat).
   3) Al cerrar un curso, archivar su chat grupal (los chats archivados siguen
      funcionando, no generan notificaciones, y para el profesor se conservan
      exactamente 1 mes / 30 días antes de eliminarse automáticamente).
   4) Conectar los mensajes dirigidos al docente con mcme_real_teacher_inbox_v2
      para el panel de Inicio del Maestro (#teacherChatsBody).
   5) Permitir "Guardar una copia del chat" y restaurarla desde configuraciones
      exclusivamente para usuarios con suscripción activa (o rol docente).
   ========================================================================== */

(function initMcmeChatStore() {
  const KEYS = {
    THREADS: "mcme_chat_threads_v1",
    MESSAGES: "mcme_chat_messages_v1",
    USER_PREFS: "mcme_chat_user_prefs_v1",
    TEACHER_INBOX: "mcme_real_teacher_inbox_v2"
  };

  const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

  function normEmail(email) {
    return String(email || "").trim().toLowerCase();
  }

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (err) {
      console.error("MCME ChatStore lectura fallida:", key, err);
      return fallback;
    }
  }

  function writeJSON(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
      return true;
    } catch (err) {
      console.error("MCME ChatStore límite localStorage:", err);
      return false;
    }
  }

  function formatTimeShort(isoStr) {
    const d = isoStr ? new Date(isoStr) : new Date();
    return d.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });
  }

  function formatDateTimeShort(isoStr) {
    const d = isoStr ? new Date(isoStr) : new Date();
    return d.toLocaleString("es-MX", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  function pushTeacherInboxItem(teacherEmail, entry) {
    const cleanTeacher = normEmail(teacherEmail);
    if (!cleanTeacher) return;
    const list = readJSON(KEYS.TEACHER_INBOX, []);
    const nextList = Array.isArray(list) ? list : [];

    nextList.unshift({
      id: "tinb-" + Date.now() + "-" + Math.floor(Math.random() * 999),
      teacherEmail: cleanTeacher,
      chatId: entry.chatId || "",
      chatTitle: entry.chatTitle || "Chat Académico",
      senderName: entry.senderName || "Estudiante",
      senderEmail: entry.senderEmail || "",
      excerpt: entry.excerpt || "",
      timeLabel: formatDateTimeShort(entry.createdAt),
      createdAt: entry.createdAt || new Date().toISOString()
    });

    writeJSON(KEYS.TEACHER_INBOX, nextList.slice(0, 30));
  }

  /* ==========================================================================
     1. PREFERENCIAS POR USUARIO (FIJADOS, FAVORITOS, ARCHIVADOS Y AVISOS INICIO)
     ========================================================================== */
  function getAllUserPrefs() {
    return readJSON(KEYS.USER_PREFS, {});
  }

  function getUserChatPrefs(email) {
    const clean = normEmail(email);
    const map = getAllUserPrefs();
    return (
      map[clean] || {
        pinnedChatIds: [],
        favoriteChatIds: [],
        archivedChatIds: [],
        deletedChatIds: [],
        notifyHomeByChat: {},
        pendingHomeNotifyPrompts: [],
        lastReadAtByChat: {}
      }
    );
  }

  function saveUserChatPrefs(email, prefs) {
    const clean = normEmail(email);
    if (!clean) return;
    const map = getAllUserPrefs();
    map[clean] = prefs;
    writeJSON(KEYS.USER_PREFS, map);
  }

  function hasPaidChatBackupAccess(session) {
    if (!session || !session.email) return false;
    if (session.role === "teacher") return true;
    const db = window.MCME_DB;
    if (!db || typeof db.getUserBillingState !== "function") return false;
    const billing = db.getUserBillingState(session.email);
    const subs = (billing && billing.subscriptions) || {};
    return Boolean(
      (subs.libraryAllAccess && subs.libraryAllAccess.active) ||
        (subs.coursesProPass && subs.coursesProPass.active)
    );
  }

  /* ==========================================================================
     2. SINCRONIZACIÓN AUTOMÁTICA CON CURSOS Y PURGA DOCENTE DE 30 DÍAS
     ========================================================================== */
  function getRawThreads() {
    return readJSON(KEYS.THREADS, []);
  }

  function saveRawThreads(threads) {
    writeJSON(KEYS.THREADS, threads);
  }

  function getAllMessagesMap() {
    return readJSON(KEYS.MESSAGES, {});
  }

  function saveAllMessagesMap(map) {
    return writeJSON(KEYS.MESSAGES, map);
  }

  function purgeExpiredTeacherCourseChats(threads) {
    const now = Date.now();
    let changed = false;

    threads.forEach((th) => {
      if (th.type === "course" && th.courseClosedAt) {
        const closedMs = new Date(th.courseClosedAt).getTime();
        if (!Number.isNaN(closedMs) && now - closedMs >= THIRTY_DAYS_MS && !th.purgedForTeachers) {
          th.purgedForTeachers = true;
          changed = true;
        }
      }
    });

    if (changed) saveRawThreads(threads);
    return threads;
  }

  function syncCourseGroupChats() {
    const acad = window.MCME_ACADEMIC_STORE;
    if (!acad || typeof acad.getCourses !== "function") return getRawThreads();

    const courses = acad.getCourses();
    const enrollments = acad.getEnrollments ? acad.getEnrollments() : [];
    let threads = getRawThreads();
    let messagesMap = getAllMessagesMap();
    let modified = false;

    courses.forEach((course) => {
      const chatId = `chat-course-${course.id}`;
      const teacherEmail = normEmail(course.teacherEmail || "maestro@gmail.com");
      const approvedStudents = enrollments
        .filter((e) => e.courseId === course.id && e.status === "approved")
        .map((e) => ({
          email: normEmail(e.studentEmail),
          name: e.studentName || e.studentEmail,
          chatNotifyHome: e.chatNotifyHome
        }));

      const participantEmails = Array.from(
        new Set([teacherEmail, ...approvedStudents.map((s) => s.email)].filter(Boolean))
      );

      const closedFlag = acad.isCourseClosed ? acad.isCourseClosed(course) : course.status === "closed";
      let existing = threads.find((t) => t.id === chatId);

      if (!existing) {
        existing = {
          id: chatId,
          type: "course",
          courseId: course.id,
          title: `${course.title}`,
          subtitle: `Grupo oficial del ${course.kind === "laboratorio" ? "Laboratorio" : "Curso"} · ${course.instructor}`,
          avatarIcon: course.kind === "laboratorio" ? "🔬" : "🩺",
          teacherEmail,
          participants: participantEmails,
          isCourseClosed: closedFlag,
          courseClosedAt: closedFlag ? course.closedAt || new Date().toISOString() : null,
          purgedForTeachers: false,
          lastMessageText: `Bienvenidos al chat académico de "${course.title}".`,
          lastMessageAt: course.createdAt || new Date().toISOString(),
          createdAt: course.createdAt || new Date().toISOString()
        };
        threads.unshift(existing);

        if (!messagesMap[chatId]) {
          messagesMap[chatId] = [
            {
              id: "msg-welcome-" + course.id,
              chatId,
              senderEmail: teacherEmail,
              senderName: course.instructor || "Catedrático MCME",
              senderRole: "teacher",
              kind: "text",
              text: `Bienvenidos al grupo oficial de "${course.title}". Aquí compartiremos avisos clínicos, dudas rápidas, archivos multimedia y casos de nuestras Apps.`,
              timeLabel: formatTimeShort(course.createdAt),
              dateTimeLabel: formatDateTimeShort(course.createdAt),
              createdAt: course.createdAt || new Date().toISOString()
            }
          ];
          saveAllMessagesMap(messagesMap);
        }
        modified = true;
      } else {
        const prevLen = (existing.participants || []).length;
        existing.participants = participantEmails;
        existing.title = course.title;

        if (closedFlag && !existing.isCourseClosed) {
          existing.isCourseClosed = true;
          existing.courseClosedAt = course.closedAt || new Date().toISOString();
          modified = true;
        } else if (!closedFlag && existing.isCourseClosed) {
          existing.isCourseClosed = false;
          existing.courseClosedAt = null;
          existing.purgedForTeachers = false;
          modified = true;
        }

        if (participantEmails.length !== prevLen) modified = true;
      }

      approvedStudents.forEach((stu) => {
        const prefs = getUserChatPrefs(stu.email);
        prefs.deletedChatIds = (prefs.deletedChatIds || []).filter((id) => id !== chatId);

        if (closedFlag) {
          if (!prefs.archivedChatIds.includes(chatId)) {
            prefs.archivedChatIds.push(chatId);
          }
        }

        if (prefs.notifyHomeByChat[chatId] === undefined) {
          if (stu.chatNotifyHome !== null && stu.chatNotifyHome !== undefined) {
            prefs.notifyHomeByChat[chatId] = Boolean(stu.chatNotifyHome);
          } else {
            const alreadyQueued = (prefs.pendingHomeNotifyPrompts || []).some((p) => p.chatId === chatId);
            if (!alreadyQueued) {
              prefs.pendingHomeNotifyPrompts = prefs.pendingHomeNotifyPrompts || [];
              prefs.pendingHomeNotifyPrompts.push({
                chatId,
                courseId: course.id,
                courseTitle: course.title
              });
            }
          }
        }
        saveUserChatPrefs(stu.email, prefs);
      });

      if (closedFlag && teacherEmail) {
        const tPrefs = getUserChatPrefs(teacherEmail);
        if (!tPrefs.archivedChatIds.includes(chatId)) {
          tPrefs.archivedChatIds.push(chatId);
          saveUserChatPrefs(teacherEmail, tPrefs);
        }
      }
    });

    if (modified) saveRawThreads(threads);
    return purgeExpiredTeacherCourseChats(threads);
  }

  /* ==========================================================================
     3. CONSULTA DE CHATS VISIBLES Y PREFERENCIA DE NOTIFICACIÓN EN INICIO
     ========================================================================== */
  function isChatArchivedForUser(thread, prefs) {
    if (thread.type === "course" && thread.isCourseClosed) return true;
    return (prefs.archivedChatIds || []).includes(thread.id);
  }

  function getThreadsForUser(userSession, filterMode, searchQuery) {
    if (!userSession || !userSession.email) return [];
    const email = normEmail(userSession.email);
    const isTeacher = userSession.role === "teacher";
    const db = window.MCME_DB;
    const threads = syncCourseGroupChats();
    const prefs = getUserChatPrefs(email);
    const messagesMap = getAllMessagesMap();
    const q = String(searchQuery || "").trim().toLowerCase();

    const visible = threads
      .filter((th) => {
        if (!(th.participants || []).map(normEmail).includes(email)) return false;
        if (th.type !== "course" && (prefs.deletedChatIds || []).includes(th.id)) return false;
        if (isTeacher && th.type === "course" && th.purgedForTeachers) return false;
        return true;
      })
      .map((th) => {
        const archived = isChatArchivedForUser(th, prefs);
        const pinned = (prefs.pinnedChatIds || []).includes(th.id);
        const favorite = (prefs.favoriteChatIds || []).includes(th.id);
        const notifyHome = prefs.notifyHomeByChat[th.id] !== false;

        let displayTitle = th.title;
        let displaySubtitle = th.subtitle || "";
        let avatarIcon = th.avatarIcon || "💬";
        let peerAvatarUrl = "";
        let peerEmail = "";

        if (th.type === "direct") {
          const otherEmail = (th.participants || []).find((p) => normEmail(p) !== email) || email;
          peerEmail = normEmail(otherEmail);
          const freshPeer = db && db.findUserByEmail ? db.findUserByEmail(peerEmail) : null;
          const otherMeta = (th.participantMeta && th.participantMeta[peerEmail]) || {};

          displayTitle = (freshPeer && freshPeer.names) || otherMeta.name || peerEmail;
          const peerRole = (freshPeer && freshPeer.role) || otherMeta.role || "student";
          displaySubtitle = peerRole === "teacher" ? `Catedrático · ${peerEmail}` : `Estudiante · ${peerEmail}`;
          avatarIcon = peerRole === "teacher" ? "👨‍⚕️" : "👤";
          peerAvatarUrl = (freshPeer && freshPeer.avatarDataUrl) || "";
        }

        const msgs = messagesMap[th.id] || [];
        const lastReadIso = (prefs.lastReadAtByChat && prefs.lastReadAtByChat[th.id]) || "";
        const unreadCount = msgs.filter(
          (m) => normEmail(m.senderEmail) !== email && (!lastReadIso || m.createdAt > lastReadIso)
        ).length;

        let daysLeftBeforePurge = null;
        if (isTeacher && th.type === "course" && th.courseClosedAt) {
          const elapsed = Date.now() - new Date(th.courseClosedAt).getTime();
          daysLeftBeforePurge = Math.max(0, Math.ceil((THIRTY_DAYS_MS - elapsed) / (24 * 60 * 60 * 1000)));
        }

        return {
          ...th,
          displayTitle,
          displaySubtitle,
          avatarIcon,
          peerAvatarUrl,
          peerEmail,
          isArchived: archived,
          isPinned: pinned,
          isFavorite: favorite,
          notifyHome,
          unreadCount,
          daysLeftBeforePurge
        };
      });

    const byTab = visible.filter((item) => {
      if (filterMode === "archived") return item.isArchived;
      if (filterMode === "favorites") return item.isFavorite && !item.isArchived;
      if (filterMode === "courses") return item.type === "course" && !item.isArchived;
      return !item.isArchived;
    });

    const searched = q
      ? byTab.filter((item) =>
          `${item.displayTitle} ${item.displaySubtitle} ${item.lastMessageText || ""}`.toLowerCase().includes(q)
        )
      : byTab;

    searched.sort((a, b) => {
      if (a.isPinned && !b.isPinned) return -1;
      if (!a.isPinned && b.isPinned) return 1;
      return String(b.lastMessageAt || "").localeCompare(String(a.lastMessageAt || ""));
    });

    return searched;
  }

  function answerPendingHomeNotifyPrompt(email, chatId, allowNotificationsInHome) {
    const prefs = getUserChatPrefs(email);
    prefs.notifyHomeByChat = prefs.notifyHomeByChat || {};
    prefs.notifyHomeByChat[chatId] = Boolean(allowNotificationsInHome);
    prefs.pendingHomeNotifyPrompts = (prefs.pendingHomeNotifyPrompts || []).filter((p) => p.chatId !== chatId);
    saveUserChatPrefs(email, prefs);
    return prefs;
  }

  function toggleChatHomeNotification(email, chatId) {
    const prefs = getUserChatPrefs(email);
    prefs.notifyHomeByChat = prefs.notifyHomeByChat || {};
    const current = prefs.notifyHomeByChat[chatId] !== false;
    prefs.notifyHomeByChat[chatId] = !current;
    saveUserChatPrefs(email, prefs);
    return prefs.notifyHomeByChat[chatId];
  }

  /* ==========================================================================
     4. CREACIÓN DE CHAT DIRECTO POR NOMBRE DE USUARIO O CORREO
     ========================================================================== */
  function startOrOpenDirectChat(currentUserSession, identifierQuery) {
    const cleanQuery = String(identifierQuery || "").trim().toLowerCase();
    if (!cleanQuery) {
      return { ok: false, message: "Escribe el nombre de usuario o correo electrónico para iniciar el chat." };
    }

    const db = window.MCME_DB;
    const allUsers = db && typeof db.getUsers === "function" ? db.getUsers() : [];
    const meEmail = normEmail(currentUserSession.email);

    const targetUser = allUsers.find((u) => {
      const uEmail = normEmail(u.email);
      const uName = String(u.names || "").trim().toLowerCase();
      if (uEmail === meEmail) return false;
      return uEmail === cleanQuery || uName === cleanQuery || uName.includes(cleanQuery);
    });

    if (!targetUser) {
      return {
        ok: false,
        message: "No se encontró ningún usuario registrado con ese nombre o correo en MCME Medical Courses."
      };
    }

    const targetEmail = normEmail(targetUser.email);
    const pairSorted = [meEmail, targetEmail].sort();
    const directId = `chat-dm-${pairSorted[0]}__${pairSorted[1]}`;

    const threads = getRawThreads();
    let existing = threads.find((t) => t.id === directId);

    if (!existing) {
      existing = {
        id: directId,
        type: "direct",
        courseId: null,
        title: targetUser.names || targetEmail,
        subtitle: targetEmail,
        avatarIcon: targetUser.role === "teacher" ? "👨‍⚕️" : "👤",
        participants: pairSorted,
        participantMeta: {
          [meEmail]: { name: currentUserSession.names || meEmail, role: currentUserSession.role || "student" },
          [targetEmail]: { name: targetUser.names || targetEmail, role: targetUser.role || "student" }
        },
        lastMessageText: "Conversación directa iniciada.",
        lastMessageAt: new Date().toISOString(),
        createdAt: new Date().toISOString()
      };
      threads.unshift(existing);
      saveRawThreads(threads);
    }

    const myPrefs = getUserChatPrefs(meEmail);
    myPrefs.deletedChatIds = (myPrefs.deletedChatIds || []).filter((id) => id !== directId);
    myPrefs.archivedChatIds = (myPrefs.archivedChatIds || []).filter((id) => id !== directId);
    saveUserChatPrefs(meEmail, myPrefs);

    return { ok: true, chatId: directId, targetUser };
  }

  /* ==========================================================================
     5. ENVÍO DE MENSAJES Y CONEXIÓN CON INICIO DEL MAESTRO + CAMPANA
     ========================================================================== */
  function getMessagesForChat(chatId) {
    const map = getAllMessagesMap();
    return Array.isArray(map[chatId]) ? map[chatId] : [];
  }

  function markChatRead(email, chatId) {
    const prefs = getUserChatPrefs(email);
    prefs.lastReadAtByChat = prefs.lastReadAtByChat || {};
    prefs.lastReadAtByChat[chatId] = new Date().toISOString();
    saveUserChatPrefs(email, prefs);
  }

  function sendMessage(senderSession, chatId, payload) {
    const threads = getRawThreads();
    const tIdx = threads.findIndex((t) => t.id === chatId);
    if (tIdx === -1) return { ok: false, message: "Conversación no encontrada." };

    const kind = payload.kind || "text";
    const text = String(payload.text || "").trim();

    if (kind === "text" && !text) {
      return { ok: false, message: "Escribe un mensaje antes de enviar." };
    }

    const nowIso = new Date().toISOString();
    const senderEmail = normEmail(senderSession.email);

    const msg = {
      id: "msg-" + Date.now() + "-" + Math.floor(Math.random() * 999),
      chatId,
      senderEmail,
      senderName: senderSession.names || senderEmail,
      senderRole: senderSession.role || "student",
      kind,
      text,
      gifUrl: payload.gifUrl || "",
      gifLabel: payload.gifLabel || "",
      attachment: payload.attachment || null,
      appCase: payload.appCase || null,
      timeLabel: formatTimeShort(nowIso),
      dateTimeLabel: formatDateTimeShort(nowIso),
      createdAt: nowIso
    };

    const map = getAllMessagesMap();
    const list = Array.isArray(map[chatId]) ? map[chatId] : [];
    list.push(msg);
    map[chatId] = list;

    if (!saveAllMessagesMap(map)) {
      return {
        ok: false,
        message: "El archivo multimedia excede la capacidad local (~2.4 MB). Envía un clip o archivo más ligero."
      };
    }

    const previewMap = {
      text: text,
      gif: `🎞️ GIF: ${payload.gifLabel || "Animación"}`,
      image: `🖼️ Imagen: ${(payload.attachment && payload.attachment.name) || "Foto"}`,
      video: `🎬 Video: ${(payload.attachment && payload.attachment.name) || "Clip"}`,
      audio: `🎤 Nota de voz / Audio`,
      file: `📎 Archivo: ${(payload.attachment && payload.attachment.name) || "Documento"}`,
      app_case: `🩺 Caso App: ${(payload.appCase && payload.appCase.caseTitle) || "Escenario clínico"}`
    };

    const previewExcerpt = previewMap[kind] || text || "Mensaje multimedia";
    threads[tIdx].lastMessageText = previewExcerpt;
    threads[tIdx].lastMessageAt = nowIso;
    saveRawThreads(threads);
    markChatRead(senderEmail, chatId);

    const acad = window.MCME_ACADEMIC_STORE;
    const db = window.MCME_DB;
    const thread = threads[tIdx];

    (thread.participants || []).forEach((recipientRaw) => {
      const recEmail = normEmail(recipientRaw);
      if (!recEmail || recEmail === senderEmail) return;

      const recPrefs = getUserChatPrefs(recEmail);
      const recUser = db && db.findUserByEmail ? db.findUserByEmail(recEmail) : null;
      const recIsTeacher = Boolean((recUser && recUser.role === "teacher") || recEmail === normEmail(thread.teacherEmail));

      if (thread.type === "direct" && (recPrefs.deletedChatIds || []).includes(chatId)) {
        recPrefs.deletedChatIds = recPrefs.deletedChatIds.filter((id) => id !== chatId);
        saveUserChatPrefs(recEmail, recPrefs);
      }

      // Los chats archivados siguen funcionando, pero NO generan notificaciones ni alertas en Inicio
      if (isChatArchivedForUser(thread, recPrefs)) return;

      // Si el destinatario es Maestro y el chat no está archivado, alimentar también #teacherChatsBody en maestro.js
      if (recIsTeacher && senderSession.role !== "teacher") {
        pushTeacherInboxItem(recEmail, {
          chatId,
          chatTitle: thread.type === "course" ? thread.title : "Mensaje directo",
          senderName: msg.senderName,
          senderEmail,
          excerpt: previewExcerpt.slice(0, 110),
          createdAt: nowIso
        });
      }

      if (recPrefs.notifyHomeByChat && recPrefs.notifyHomeByChat[chatId] === false) return;

      if (acad && typeof acad.pushNotification === "function") {
        acad.pushNotification(recEmail, {
          title:
            thread.type === "course"
              ? `💭 ${thread.title} · ${msg.senderName}`
              : `💭 Mensaje de ${msg.senderName}`,
          message: previewExcerpt.slice(0, 110),
          courseId: thread.courseId || "",
          chatId
        });
      }
    });

    window.dispatchEvent(new CustomEvent("mcme:chat-updated", { detail: { chatId } }));
    return { ok: true, messageItem: msg };
  }

  /* ==========================================================================
     6. FIJAR, FAVORITOS, ARCHIVAR, ELIMINAR Y COPIA DE SEGURIDAD (SUSCRIPCIÓN)
     ========================================================================== */
  function togglePinChat(email, chatId) {
    const prefs = getUserChatPrefs(email);
    const arr = prefs.pinnedChatIds || [];
    if (arr.includes(chatId)) prefs.pinnedChatIds = arr.filter((id) => id !== chatId);
    else prefs.pinnedChatIds = [chatId, ...arr];
    saveUserChatPrefs(email, prefs);
    return prefs.pinnedChatIds.includes(chatId);
  }

  function toggleFavoriteChat(email, chatId) {
    const prefs = getUserChatPrefs(email);
    const arr = prefs.favoriteChatIds || [];
    if (arr.includes(chatId)) prefs.favoriteChatIds = arr.filter((id) => id !== chatId);
    else prefs.favoriteChatIds = [chatId, ...arr];
    saveUserChatPrefs(email, prefs);
    return prefs.favoriteChatIds.includes(chatId);
  }

  function toggleArchiveChat(email, chatId) {
    const prefs = getUserChatPrefs(email);
    const arr = prefs.archivedChatIds || [];
    if (arr.includes(chatId)) prefs.archivedChatIds = arr.filter((id) => id !== chatId);
    else prefs.archivedChatIds = [chatId, ...arr];
    saveUserChatPrefs(email, prefs);
    return prefs.archivedChatIds.includes(chatId);
  }

  function deleteChatForUser(email, chatId) {
    const threads = getRawThreads();
    const target = threads.find((t) => t.id === chatId);
    if (!target) return { ok: false, message: "Chat no encontrado." };
    if (target.type === "course" && !target.isCourseClosed) {
      return {
        ok: false,
        message: "Los chats grupales de cursos activos son obligatorios; puedes archivarlo si deseas silenciar sus notificaciones."
      };
    }

    const prefs = getUserChatPrefs(email);
    prefs.deletedChatIds = Array.from(new Set([...(prefs.deletedChatIds || []), chatId]));
    saveUserChatPrefs(email, prefs);
    return { ok: true, message: "Conversación eliminada de tu bandeja (puedes restaurarla si guardaste una copia)." };
  }

  function exportChatBackupForSubscriber(userSession, chatId) {
    if (!hasPaidChatBackupAccess(userSession)) {
      return {
        ok: false,
        code: "SUBSCRIPTION_REQUIRED",
        message: 'La función "Guardar una copia del chat" es exclusiva para usuarios con suscripción activa en Mi Perfil y Pagos.'
      };
    }

    const threads = getRawThreads();
    const thread = threads.find((t) => t.id === chatId);
    if (!thread) return { ok: false, message: "Conversación no encontrada." };

    const messages = getMessagesForChat(chatId);
    const backupPayload = {
      mcmeChatBackupSchema: "1.0",
      exportedAt: new Date().toISOString(),
      exportedByEmail: normEmail(userSession.email),
      thread,
      messages
    };

    const blob = new Blob([JSON.stringify(backupPayload, null, 2)], {
      type: "application/json;charset=utf-8"
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const slug = String(thread.title || chatId)
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, "-")
      .slice(0, 40);
    a.href = url;
    a.download = `respaldo-chat-${slug || "mcme"}.mcme-chat.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1200);

    return { ok: true, message: "Copia completa del chat descargada. Podrás restaurarla desde Respaldo y Ajustes." };
  }

  function restoreChatFromBackupJson(userSession, rawJsonText) {
    if (!hasPaidChatBackupAccess(userSession)) {
      return {
        ok: false,
        code: "SUBSCRIPTION_REQUIRED",
        message: "Necesitas una suscripción activa en Mi Perfil y Pagos para restaurar copias de chats."
      };
    }

    try {
      const parsed = JSON.parse(rawJsonText);
      if (!parsed || parsed.mcmeChatBackupSchema !== "1.0" || !parsed.thread || !Array.isArray(parsed.messages)) {
        return { ok: false, message: "El archivo seleccionado no es una copia válida de chat MCME." };
      }

      const me = normEmail(userSession.email);
      const restoredThread = { ...parsed.thread };
      restoredThread.participants = Array.from(new Set([...(restoredThread.participants || []), me]));
      restoredThread.purgedForTeachers = false;

      const threads = getRawThreads();
      const idx = threads.findIndex((t) => t.id === restoredThread.id);
      if (idx >= 0) threads[idx] = restoredThread;
      else threads.unshift(restoredThread);
      saveRawThreads(threads);

      const map = getAllMessagesMap();
      const existingMsgs = Array.isArray(map[restoredThread.id]) ? map[restoredThread.id] : [];
      const existingIds = new Set(existingMsgs.map((m) => m.id));
      const merged = [...existingMsgs];
      parsed.messages.forEach((m) => {
        if (!existingIds.has(m.id)) merged.push(m);
      });
      merged.sort((a, b) => String(a.createdAt || "").localeCompare(String(b.createdAt || "")));
      map[restoredThread.id] = merged;
      saveAllMessagesMap(map);

      const prefs = getUserChatPrefs(me);
      prefs.deletedChatIds = (prefs.deletedChatIds || []).filter((id) => id !== restoredThread.id);
      prefs.archivedChatIds = (prefs.archivedChatIds || []).filter((id) => id !== restoredThread.id);
      saveUserChatPrefs(me, prefs);

      return { ok: true, chatId: restoredThread.id, title: restoredThread.title };
    } catch (err) {
      return { ok: false, message: "No se pudo procesar el archivo de respaldo del chat." };
    }
  }

  window.addEventListener("mcme:course-created", syncCourseGroupChats);
  window.addEventListener("mcme:course-closed", syncCourseGroupChats);
  window.addEventListener("mcme:course-reopened", syncCourseGroupChats);
  window.addEventListener("mcme:enrollment-approved", syncCourseGroupChats);

  syncCourseGroupChats();

  window.MCME_CHAT_STORE = {
    syncCourseGroupChats,
    hasPaidChatBackupAccess,
    getUserChatPrefs,
    getThreadsForUser,
    answerPendingHomeNotifyPrompt,
    toggleChatHomeNotification,
    startOrOpenDirectChat,
    getMessagesForChat,
    markChatRead,
    sendMessage,
    togglePinChat,
    toggleFavoriteChat,
    toggleArchiveChat,
    deleteChatForUser,
    exportChatBackupForSubscriber,
    restoreChatFromBackupJson
  };
})();