/* ==========================================================================
   MCME Medical Courses - Controlador de Interfaz del Chat Académico (WhatsApp)
   Archivo: chat/chat.js
   Versión: v1.4.0
   Propósito: Gestionar bandeja en vivo (Recientes, Cursos, Favoritos, Archivados),
              consentimiento de notificaciones en Inicio al inscribirse, menú "+"
              para archivos/videos/audios/emojis/GIFs/Casos de Apps y respaldo
              para usuarios con suscripción.
   ========================================================================== */

(function initChatModuleUI() {
  const SESSION_KEY = "mcme_active_session_v1";
  const chatStore = window.MCME_CHAT_STORE;
  const caseLib = window.MCME_CASE_LIBRARY;
  const bridge = window.MCME_APP_BRIDGE;
  const db = window.MCME_DB;

  function getSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      return null;
    }
  }

  const session = getSession();
  if (!session) {
    window.location.replace("../login/login.html");
    return;
  }
  if (!chatStore) return;

  const toastEl = document.getElementById("chatToast");
  const consentBanner = document.getElementById("courseNotifyConsentBanner");
  const searchInput = document.getElementById("chatThreadsSearchInput");
  const filterBtns = document.querySelectorAll("[data-chat-filter]");
  const threadsListEl = document.getElementById("chatThreadsList");

  const activeChatAvatar = document.getElementById("activeChatAvatar");
  const activeChatTitle = document.getElementById("activeChatTitle");
  const activeChatSubtitle = document.getElementById("activeChatSubtitle");
  const activeChatActions = document.getElementById("activeChatActions");
  const archivedChatNotice = document.getElementById("archivedChatNotice");
  const messagesStreamEl = document.getElementById("chatMessagesStream");

  const togglePinChatBtn = document.getElementById("togglePinChatBtn");
  const toggleFavChatBtn = document.getElementById("toggleFavChatBtn");
  const toggleHomeNotifyBtn = document.getElementById("toggleHomeNotifyBtn");
  const toggleArchiveChatBtn = document.getElementById("toggleArchiveChatBtn");
  const backupCurrentChatBtn = document.getElementById("backupCurrentChatBtn");
  const deleteCurrentChatBtn = document.getElementById("deleteCurrentChatBtn");

  const chatPlusBtn = document.getElementById("chatPlusBtn");
  const chatPlusPopover = document.getElementById("chatPlusMenuPopover");
  const chatEmojiQuickBtn = document.getElementById("chatEmojiQuickBtn");
  const chatMessageInput = document.getElementById("chatMessageInput");
  const chatSendBtn = document.getElementById("chatSendBtn");
  const chatComposerForm = document.getElementById("chatComposerForm");

  const fileUploadInput = document.getElementById("chatFileUploadInput");
  const imageUploadInput = document.getElementById("chatImageUploadInput");
  const videoUploadInput = document.getElementById("chatVideoUploadInput");
  const audioUploadInput = document.getElementById("chatAudioUploadInput");

  const openNewDirectChatBtn = document.getElementById("openNewDirectChatBtn");
  const openChatSettingsBtn = document.getElementById("openChatSettingsBtn");
  const modalBackdrop = document.getElementById("chatModalBackdrop");
  const modalTitle = document.getElementById("chatModalTitle");
  const modalBody = document.getElementById("chatModalBody");
  const closeModalBtn = document.getElementById("closeChatModalBtn");

  let activeFilter = "active";
  let selectedChatId = new URLSearchParams(window.location.search).get("chat") || "";
  let toastTimer = null;

  const CLINICAL_EMOJIS = ["🩺", "🫀", "🧠", "🫁", "💊", "🧬", "🔬", "🚑", "✅", "👏", "🙌", "🔥", "📌", "⚠️", "🙏", "😊"];
  const CLINICAL_GIFS = [
    {
      label: "Latido Sinusal Normal",
      svgData: "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="220" height="90" viewBox="0 0 220 90"><rect width="220" height="90" rx="14" fill="#071526"/><path d="M10 50 L55 50 L65 36 L74 50 L88 50 L95 60 L106 14 L116 74 L126 50 L148 50 L162 32 L178 50 L210 50" fill="none" stroke="#38bdf8" stroke-width="3.5" stroke-linecap="round"/><text x="14" y="22" fill="#7dd3fc" font-family="sans-serif" font-size="11" font-weight="bold">GIF · Ritmo Sinusal OK</text></svg>`)
    },
    {
      label: "Guardia Superada",
      svgData: "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="220" height="90" viewBox="0 0 220 90"><rect width="220" height="90" rx="14" fill="#06281e"/><circle cx="46" cy="45" r="22" fill="#10b981"/><path d="M36 45 L43 52 L57 37" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round"/><text x="80" y="42" fill="#a7f3d0" font-family="sans-serif" font-size="13" font-weight="bold">¡Caso Resuelto!</text><text x="80" y="60" fill="#6ee7b7" font-family="sans-serif" font-size="11">10 / 10 en Guardia</text></svg>`)
    },
    {
      label: "Código Urgencia",
      svgData: "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="220" height="90" viewBox="0 0 220 90"><rect width="220" height="90" rx="14" fill="#2b0b12"/><circle cx="44" cy="45" r="20" fill="#ef4444"/><text x="38" y="52" fill="#fff" font-family="sans-serif" font-size="20" font-weight="bold">!</text><text x="76" y="43" fill="#fecaca" font-family="sans-serif" font-size="13" font-weight="bold">Alerta Clínica</text><text x="76" y="60" fill="#fca5a5" font-family="sans-serif" font-size="11">Revisar signos vitales</text></svg>`)
    }
  ];

  function escapeHTML(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getInitials(name) {
    const parts = String(name || "U").trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return String(name || "U").slice(0, 2).toUpperCase();
  }

  function showToast(type, message) {
    if (!toastEl) return;
    toastEl.className = `alert-banner is-visible alert-banner--${type}`;
    toastEl.textContent = message;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.className = "alert-banner";
    }, 4200);
  }

  window.addEventListener("mcme:notify", (ev) => {
    if (ev.detail && ev.detail.message) {
      showToast(ev.detail.type || "info", ev.detail.message);
    }
  });

  function openModal(title, htmlContent) {
    modalTitle.textContent = title;
    modalBody.innerHTML = htmlContent;
    modalBackdrop.classList.add("is-open");
    modalBackdrop.setAttribute("aria-hidden", "false");
  }

  function closeModal() {
    modalBackdrop.classList.remove("is-open");
    modalBackdrop.setAttribute("aria-hidden", "true");
    modalBody.innerHTML = "";
  }

  if (closeModalBtn) closeModalBtn.addEventListener("click", closeModal);
  if (modalBackdrop) {
    modalBackdrop.addEventListener("click", (e) => {
      if (e.target === modalBackdrop) closeModal();
    });
  }

  /* ==========================================================================
     1. BANNER DE PREGUNTA DE NOTIFICACIONES AL ENTRAR AL GRUPO DE UN CURSO
     ========================================================================== */
  function renderNotifyConsentBanner() {
    const prefs = chatStore.getUserChatPrefs(session.email);
    const pending = (prefs.pendingHomeNotifyPrompts || [])[0];
    if (!pending) {
      consentBanner.style.display = "none";
      return;
    }

    consentBanner.style.display = "flex";
    consentBanner.innerHTML = `
      <div>
        <strong style="font-size:0.92rem; color:var(--text-accent);">🔔 Fuiste integrado al Chat Grupal de "${escapeHTML(pending.courseTitle)}"</strong>
        <p style="font-size:0.82rem; color:var(--text-secondary); margin-top:2px;">
          ¿Deseas recibir notificaciones en tu Inicio y en la campana cuando haya nuevos mensajes en este curso?
        </p>
      </div>
      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        <button type="button" class="btn btn--primary btn--sm" id="acceptCourseNotifyBtn">Sí, recibir notificaciones</button>
        <button type="button" class="btn btn--secondary btn--sm" id="muteCourseNotifyBtn">No, mantener en silencio</button>
      </div>
    `;

    document.getElementById("acceptCourseNotifyBtn").addEventListener("click", () => {
      chatStore.answerPendingHomeNotifyPrompt(session.email, pending.chatId, true);
      renderNotifyConsentBanner();
      renderWorkspace();
      showToast("success", `Notificaciones activadas para "${pending.courseTitle}".`);
    });

    document.getElementById("muteCourseNotifyBtn").addEventListener("click", () => {
      chatStore.answerPendingHomeNotifyPrompt(session.email, pending.chatId, false);
      renderNotifyConsentBanner();
      renderWorkspace();
      showToast("info", `Chat de "${pending.courseTitle}" silenciado en tu Inicio.`);
    });
  }

  /* ==========================================================================
     2. RENDERIZADO DE LISTA DE CHATS Y FLUJO DE CONVERSACIÓN
     ========================================================================== */
  function buildAvatarMarkup(thread) {
    if (thread.peerAvatarUrl) {
      return `<img src="${escapeHTML(thread.peerAvatarUrl)}" alt="Foto" />`;
    }
    if (thread.type === "direct") {
      return `<span>${escapeHTML(getInitials(thread.displayTitle))}</span>`;
    }
    return `<span>${thread.avatarIcon || "🩺"}</span>`;
  }

  function renderThreadsSidebar() {
    const list = chatStore.getThreadsForUser(session, activeFilter, searchInput.value);

    if (!selectedChatId && list.length > 0) {
      selectedChatId = list[0].id;
    }

    if (!list.length) {
      threadsListEl.innerHTML = `
        <div class="soft-pending-box" style="margin:8px;">
          <span class="soft-pending-box__title">Sin conversaciones en esta vista</span>
          <p class="soft-pending-box__note">Cambia de filtro arriba o pulsa <strong>+ Nuevo Chat</strong> para buscar un usuario.</p>
        </div>
      `;
      return list;
    }

    threadsListEl.innerHTML = list
      .map((th) => {
        const isSel = th.id === selectedChatId;
        const purgeBadge =
          th.daysLeftBeforePurge !== null
            ? `<span style="font-size:0.66rem; color:#f59e0b; font-weight:700;">Se elimina en ${th.daysLeftBeforePurge}d</span>`
            : "";

        return `
          <button type="button" class="chat-thread-row ${isSel ? "is-selected" : ""}" data-open-thread="${escapeHTML(th.id)}">
            <div class="chat-avatar-circle">${buildAvatarMarkup(th)}</div>
            <div style="flex:1; min-width:0;">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                <strong style="font-size:0.87rem; color:var(--text-primary); overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                  ${th.isPinned ? "📌 " : ""}${th.isFavorite ? "⭐ " : ""}${escapeHTML(th.displayTitle)}
                </strong>
                ${th.unreadCount > 0 ? `<span class="chat-unread-dot">${th.unreadCount}</span>` : ""}
              </div>
              <p style="font-size:0.77rem; color:var(--text-secondary); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; margin-top:2px;">
                ${escapeHTML(th.lastMessageText || th.displaySubtitle)}
              </p>
              ${purgeBadge}
            </div>
          </button>
        `;
      })
      .join("");

    threadsListEl.querySelectorAll("[data-open-thread]").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedChatId = btn.getAttribute("data-open-thread");
        chatStore.markChatRead(session.email, selectedChatId);
        renderWorkspace();
      });
    });

    return list;
  }

  function renderActiveConversation() {
    const allVisible = [
      ...chatStore.getThreadsForUser(session, "active", ""),
      ...chatStore.getThreadsForUser(session, "archived", "")
    ];
    const current = allVisible.find((t) => t.id === selectedChatId) || null;

    const controlsEnabled = Boolean(current);
    chatPlusBtn.disabled = !controlsEnabled;
    chatEmojiQuickBtn.disabled = !controlsEnabled;
    chatMessageInput.disabled = !controlsEnabled;
    chatSendBtn.disabled = !controlsEnabled;

    if (!current) {
      activeChatActions.style.display = "none";
      archivedChatNotice.style.display = "none";
      activeChatAvatar.innerHTML = "💬";
      activeChatTitle.textContent = "Selecciona o inicia un chat";
      activeChatSubtitle.textContent = "Grupos oficiales de cursos y mensajes directos";
      return;
    }

    chatStore.markChatRead(session.email, current.id);
    activeChatActions.style.display = "flex";
    activeChatAvatar.innerHTML = buildAvatarMarkup(current);
    activeChatTitle.textContent = current.displayTitle;
    activeChatSubtitle.textContent = current.displaySubtitle;

    togglePinChatBtn.classList.toggle("is-active", current.isPinned);
    toggleFavChatBtn.classList.toggle("is-active", current.isFavorite);
    toggleHomeNotifyBtn.classList.toggle("is-active", current.notifyHome && !current.isArchived);
    toggleHomeNotifyBtn.textContent = current.notifyHome && !current.isArchived ? "🔔" : "🔕";
    toggleArchiveChatBtn.classList.toggle("is-active", current.isArchived);

    if (current.isArchived) {
      archivedChatNotice.style.display = "block";
      archivedChatNotice.textContent =
        current.daysLeftBeforePurge !== null
          ? `🗄️ Chat de curso finalizado en Archivados: sigue funcionando sin enviar notificaciones y se eliminará automáticamente en ${current.daysLeftBeforePurge} día(s).`
          : "🗄️ Este chat está en Archivados: puedes seguir enviando y recibiendo mensajes normalmente, pero no generará notificaciones.";
    } else {
      archivedChatNotice.style.display = "none";
    }

    const messages = chatStore.getMessagesForChat(current.id);
    const meEmail = String(session.email || "").trim().toLowerCase();

    messagesStreamEl.innerHTML = messages
      .map((m, idx) => {
        const isMine = String(m.senderEmail || "").trim().toLowerCase() === meEmail;
        let innerBody = "";

        if (m.kind === "gif" && m.gifUrl) {
          innerBody = `<img src="${m.gifUrl}" alt="${escapeHTML(m.gifLabel || "GIF")}" style="max-width:220px; border-radius:12px;" />`;
        } else if (m.kind === "image" && m.attachment) {
          innerBody = `
            <img src="${m.attachment.dataUrl}" alt="${escapeHTML(m.attachment.name)}" style="max-width:260px; border-radius:12px;" />
            ${m.text ? `<p>${escapeHTML(m.text)}</p>` : ""}
          `;
        } else if (m.kind === "video" && m.attachment) {
          innerBody = `<video controls src="${m.attachment.dataUrl}" style="max-width:270px; border-radius:12px;"></video>`;
        } else if (m.kind === "audio" && m.attachment) {
          innerBody = `<audio controls src="${m.attachment.dataUrl}" style="max-width:250px;"></audio>`;
        } else if (m.kind === "file" && m.attachment) {
          innerBody = `
            <a href="${m.attachment.dataUrl}" download="${escapeHTML(m.attachment.name)}" class="btn--link" style="font-weight:700;">
              📎 Descargar ${escapeHTML(m.attachment.name)} (${escapeHTML(m.attachment.sizeLabel || "archivo")})
            </a>
          `;
        } else if (m.kind === "app_case" && m.appCase) {
          innerBody = `
            <div class="chat-appcase-card">
              <span style="font-size:0.7rem; font-weight:800; color:var(--text-accent);">
                ${escapeHTML(m.appCase.appIcon || "🩺")} ${escapeHTML(m.appCase.appName || "App Clínica")}
              </span>
              <strong style="font-size:0.9rem;">${escapeHTML(m.appCase.caseTitle)}</strong>
              <p style="font-size:0.8rem; color:var(--text-secondary);">${escapeHTML(m.appCase.summary || "")}</p>
              <button type="button" class="btn btn--primary btn--sm" data-open-shared-case="${idx}">
                Abrir caso en la App →
              </button>
            </div>
          `;
        } else {
          innerBody = `<p>${escapeHTML(m.text)}</p>`;
        }

        return `
          <div class="chat-bubble-wrap ${isMine ? "chat-bubble-wrap--mine" : "chat-bubble-wrap--other"}">
            <div class="chat-bubble">
              ${
                !isMine
                  ? `<strong style="font-size:0.74rem; color:var(--text-accent);">${escapeHTML(m.senderName)} ${m.senderRole === "teacher" ? "👨‍⚕️" : ""}</strong>`
                  : ""
              }
              ${innerBody}
              <span style="font-size:0.67rem; color:var(--text-muted); align-self:flex-end;">
                ${escapeHTML(m.timeLabel || m.dateTimeLabel || "")}
              </span>
            </div>
          </div>
        `;
      })
      .join("");

    messagesStreamEl.scrollTop = messagesStreamEl.scrollHeight;

    messagesStreamEl.querySelectorAll("[data-open-shared-case]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const m = messages[Number(btn.getAttribute("data-open-shared-case"))];
        if (!m || !m.appCase || !bridge) return;
        const ac = m.appCase;

        if (ac.kind === "precase" && ac.precasePayload && caseLib) {
          caseLib.stageRawCaseObjectForLaunch(ac.precasePayload);
          window.location.href = bridge.buildAppUrl(ac.appId, { fromChat: "1" });
        } else {
          window.location.href = bridge.buildAppUrl(ac.appId, {
            state: JSON.stringify(ac.savedState || {})
          });
        }
      });
    });
  }

  function renderWorkspace() {
    renderNotifyConsentBanner();
    renderThreadsSidebar();
    renderActiveConversation();
  }

  /* ==========================================================================
     3. ACCIONES DE CABECERA Y ENVÍO MULTIMEDIA / CASOS DE APPS (+)
     ========================================================================== */
  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      activeFilter = btn.getAttribute("data-chat-filter");
      filterBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
      selectedChatId = "";
      renderWorkspace();
    });
  });

  searchInput.addEventListener("input", renderThreadsSidebar);

  chatComposerForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!selectedChatId) return;
    const res = chatStore.sendMessage(session, selectedChatId, {
      kind: "text",
      text: chatMessageInput.value
    });
    if (!res.ok) {
      showToast("error", res.message);
      return;
    }
    chatMessageInput.value = "";
    renderWorkspace();
  });

  togglePinChatBtn.addEventListener("click", () => {
    if (!selectedChatId) return;
    const pinned = chatStore.togglePinChat(session.email, selectedChatId);
    renderWorkspace();
    showToast("info", pinned ? "Chat fijado arriba en Recientes." : "Chat desfijado.");
  });

  toggleFavChatBtn.addEventListener("click", () => {
    if (!selectedChatId) return;
    const fav = chatStore.toggleFavoriteChat(session.email, selectedChatId);
    renderWorkspace();
    showToast("info", fav ? "Agregado a tu pestaña de Favoritos." : "Quitado de Favoritos.");
  });

  toggleHomeNotifyBtn.addEventListener("click", () => {
    if (!selectedChatId) return;
    const active = chatStore.toggleChatHomeNotification(session.email, selectedChatId);
    renderWorkspace();
    showToast("info", active ? "Notificaciones activadas para este chat." : "Notificaciones silenciadas en tu Inicio.");
  });

  toggleArchiveChatBtn.addEventListener("click", () => {
    if (!selectedChatId) return;
    const archived = chatStore.toggleArchiveChat(session.email, selectedChatId);
    renderWorkspace();
    showToast("info", archived ? "Chat movido a Archivados (sin notificaciones)." : "Chat devuelto a Recientes.");
  });

  backupCurrentChatBtn.addEventListener("click", () => {
    if (!selectedChatId) return;
    const res = chatStore.exportChatBackupForSubscriber(session, selectedChatId);
    if (!res.ok) {
      showToast("error", res.message);
      return;
    }
    showToast("success", res.message);
  });

  deleteCurrentChatBtn.addEventListener("click", () => {
    if (!selectedChatId) return;
    const res = chatStore.deleteChatForUser(session.email, selectedChatId);
    if (!res.ok) {
      showToast("error", res.message);
      return;
    }
    selectedChatId = "";
    renderWorkspace();
    showToast("info", res.message);
  });

  // Menú "+" estilo WhatsApp
  chatPlusBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    chatPlusPopover.classList.toggle("is-open");
  });

  document.addEventListener("click", (e) => {
    if (!chatPlusPopover.contains(e.target) && e.target !== chatPlusBtn) {
      chatPlusPopover.classList.remove("is-open");
    }
  });

  function bindFilePicker(inputEl, kindLabel) {
    inputEl.addEventListener("change", () => {
      const file = inputEl.files && inputEl.files[0];
      inputEl.value = "";
      if (!file || !selectedChatId) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const kb = Math.max(1, Math.round(file.size / 1024));
        const res = chatStore.sendMessage(session, selectedChatId, {
          kind: kindLabel,
          attachment: {
            name: file.name,
            mime: file.type,
            sizeLabel: `${kb} KB`,
            dataUrl: ev.target.result
          }
        });
        if (!res.ok) showToast("error", res.message);
        else renderWorkspace();
      };
      reader.readAsDataURL(file);
    });
  }

  bindFilePicker(fileUploadInput, "file");
  bindFilePicker(imageUploadInput, "image");
  bindFilePicker(videoUploadInput, "video");
  bindFilePicker(audioUploadInput, "audio");

  function openEmojiAndGifModal() {
    openModal(
      "😊 Emojis y GIFs Clínicos",
      `
        <div>
          <strong style="font-size:0.82rem; color:var(--text-secondary);">Insertar emoji rápido:</strong>
          <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:8px;">
            ${CLINICAL_EMOJIS.map((em) => `<button type="button" class="chat-icon-action" data-pick-emoji="${em}">${em}</button>`).join("")}
          </div>
        </div>
        <div style="border-top:1px solid var(--border-subtle); padding-top:10px;">
          <strong style="font-size:0.82rem; color:var(--text-secondary);">Enviar tarjeta GIF en la conversación:</strong>
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(150px,1fr)); gap:10px; margin-top:8px;">
            ${CLINICAL_GIFS.map(
              (g, i) => `
                <button type="button" data-pick-gif="${i}" style="text-align:left; padding:6px; border-radius:12px; border:1px solid var(--border-subtle); background:var(--bg-input);">
                  <img src="${g.svgData}" alt="${escapeHTML(g.label)}" style="width:100%; border-radius:8px;" />
                  <span style="display:block; font-size:0.75rem; font-weight:700; margin-top:4px;">${escapeHTML(g.label)}</span>
                </button>
              `
            ).join("")}
          </div>
        </div>
      `
    );

    modalBody.querySelectorAll("[data-pick-emoji]").forEach((b) => {
      b.addEventListener("click", () => {
        chatMessageInput.value += b.getAttribute("data-pick-emoji");
        closeModal();
        chatMessageInput.focus();
      });
    });

    modalBody.querySelectorAll("[data-pick-gif]").forEach((b) => {
      b.addEventListener("click", () => {
        const g = CLINICAL_GIFS[Number(b.getAttribute("data-pick-gif"))];
        if (g && selectedChatId) {
          chatStore.sendMessage(session, selectedChatId, {
            kind: "gif",
            gifUrl: g.svgData,
            gifLabel: g.label
          });
          closeModal();
          renderWorkspace();
        }
      });
    });
  }

  chatEmojiQuickBtn.addEventListener("click", openEmojiAndGifModal);

  function openShareAppCaseModal() {
    const mySavedCases = caseLib ? caseLib.getUserSavedCasesForChat(session) : [];
    openModal(
      "🩺 Enviar Caso Clínico Guardado en tus Apps",
      mySavedCases.length
        ? `
          <p style="font-size:0.82rem; color:var(--text-secondary);">
            Tus casos son privados para tu usuario a menos que decidas publicarlos. Selecciona cuál deseas compartir en este chat para abrirlo rápido:
          </p>
          <div style="display:flex; flex-direction:column; gap:8px;">
            ${mySavedCases
              .map(
                (item, idx) => `
                  <div style="padding:11px 13px; border-radius:14px; background:var(--bg-input); border:1px solid var(--border-subtle); display:flex; justify-content:space-between; align-items:center; gap:10px;">
                    <div style="min-width:0;">
                      <strong style="font-size:0.86rem;">${escapeHTML(item.appIcon)} ${escapeHTML(item.caseTitle)}</strong>
                      <p style="font-size:0.76rem; color:var(--text-secondary);">${escapeHTML(item.appName)} · ${item.isPublished ? "Público" : "Privado"}</p>
                    </div>
                    <button type="button" class="btn btn--primary btn--sm" data-send-mycase="${idx}">Enviar</button>
                  </div>
                `
              )
              .join("")}
          </div>
        `
        : `
          <div class="soft-pending-box">
            <span class="soft-pending-box__title">Aún no tienes casos guardados en tu usuario</span>
            <p class="soft-pending-box__note">Crea un pre-caso o pulsa "Guardar caso en Nota" dentro de cualquiera de las 5 Apps en <a href="../apps/apps.html" class="soft-pending-box__route">Apps Clínicas →</a> y aparecerá aquí listo para compartir.</p>
          </div>
        `
    );

    modalBody.querySelectorAll("[data-send-mycase]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const chosen = mySavedCases[Number(btn.getAttribute("data-send-mycase"))];
        if (!chosen || !selectedChatId) return;
        chatStore.sendMessage(session, selectedChatId, {
          kind: "app_case",
          appCase: chosen
        });
        closeModal();
        renderWorkspace();
      });
    });
  }

  chatPlusPopover.querySelectorAll("[data-plus-action]").forEach((item) => {
    item.addEventListener("click", () => {
      chatPlusPopover.classList.remove("is-open");
      const act = item.getAttribute("data-plus-action");
      if (act === "file") fileUploadInput.click();
      else if (act === "image") imageUploadInput.click();
      else if (act === "video") videoUploadInput.click();
      else if (act === "audio") audioUploadInput.click();
      else if (act === "gif") openEmojiAndGifModal();
      else if (act === "app_case") openShareAppCaseModal();
    });
  });

  /* ==========================================================================
     4. MODAL DE NUEVO CHAT POR USUARIO/CORREO Y CONFIGURACIÓN DE RESPALDOS
     ========================================================================== */
  openNewDirectChatBtn.addEventListener("click", () => {
    const knownUsers = (db && db.getUsers ? db.getUsers() : []).filter(
      (u) => String(u.email).toLowerCase() !== String(session.email).toLowerCase()
    );

    openModal(
      "+ Iniciar Nuevo Chat Directo",
      `
        <p style="font-size:0.83rem; color:var(--text-secondary);">
          Escribe el <strong>nombre de usuario o correo electrónico</strong> registrado en MCME para abrir conversación directa:
        </p>
        <input type="text" id="newChatQueryInput" class="c-input" placeholder="Ej. maestro@gmail.com o nombre del usuario..." />
        <div style="display:flex; justify-content:flex-end;">
          <button type="button" id="confirmStartDirectChatBtn" class="btn btn--primary btn--sm">Abrir conversación →</button>
        </div>
        <div style="border-top:1px solid var(--border-subtle); padding-top:10px;">
          <span style="font-size:0.75rem; font-weight:700; color:var(--text-muted);">Contactos disponibles en tu entorno:</span>
          <div style="display:flex; flex-direction:column; gap:6px; margin-top:6px;">
            ${knownUsers
              .map(
                (u) => `
                  <button type="button" class="chat-plus-item" data-quick-peer="${escapeHTML(u.email)}">
                    ${u.role === "teacher" ? "👨‍⚕️" : "👤"} ${escapeHTML(u.names)} (${escapeHTML(u.email)})
                  </button>
                `
              )
              .join("")}
          </div>
        </div>
      `
    );

    const launchWith = (val) => {
      const res = chatStore.startOrOpenDirectChat(session, val);
      if (!res.ok) {
        showToast("error", res.message);
        return;
      }
      activeFilter = "active";
      filterBtns.forEach((b) => b.classList.toggle("is-active", b.getAttribute("data-chat-filter") === "active"));
      selectedChatId = res.chatId;
      closeModal();
      renderWorkspace();
    };

    document.getElementById("confirmStartDirectChatBtn").addEventListener("click", () => {
      launchWith(document.getElementById("newChatQueryInput").value);
    });

    modalBody.querySelectorAll("[data-quick-peer]").forEach((b) => {
      b.addEventListener("click", () => launchWith(b.getAttribute("data-quick-peer")));
    });
  });

  openChatSettingsBtn.addEventListener("click", () => {
    const canBackup = chatStore.hasPaidChatBackupAccess(session);
    openModal(
      "⚙️ Configuración y Respaldo de Chats",
      `
        <div style="padding:14px; border-radius:16px; background:var(--bg-input); border:1px solid var(--border-subtle); display:flex; flex-direction:column; gap:8px;">
          <strong style="font-size:0.9rem; color:var(--text-accent);">💾 Guardar y Restaurar Copia del Chat (Beneficio de Suscripción)</strong>
          <p style="font-size:0.82rem; color:var(--text-secondary);">
            Si guardaste una copia de seguridad de un chat y posteriormente lo borraste, puedes cargarla aquí para recuperar todos sus mensajes y archivos.
          </p>
          ${
            canBackup
              ? `
                <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:4px;">
                  ${
                    selectedChatId
                      ? `<button type="button" id="modalExportCurrentChatBtn" class="btn btn--secondary btn--sm">⬇ Guardar copia del chat abierto</button>`
                      : ""
                  }
                  <input type="file" id="restoreChatBackupFileInput" accept=".json,application/json" style="display:none;" />
                  <button type="button" id="triggerRestoreChatBackupBtn" class="btn btn--primary btn--sm">📥 Cargar copia guardada (.json)</button>
                </div>
              `
              : `
                <p style="font-size:0.8rem; font-weight:700; color:#f59e0b;">
                  🔒 Activa una suscripción en tu Perfil para desbloquear el guardado y restauración de copias de chat.
                </p>
                <a href="../perfil/perfil.html?tab=billing" class="btn btn--primary btn--sm" style="text-decoration:none; width:fit-content;">
                  Ir a Suscripciones en Mi Perfil →
                </a>
              `
          }
        </div>
      `
    );

    const expBtn = document.getElementById("modalExportCurrentChatBtn");
    if (expBtn) {
      expBtn.addEventListener("click", () => {
        const res = chatStore.exportChatBackupForSubscriber(session, selectedChatId);
        showToast(res.ok ? "success" : "error", res.message);
      });
    }

    const restBtn = document.getElementById("triggerRestoreChatBackupBtn");
    const restInput = document.getElementById("restoreChatBackupFileInput");
    if (restBtn && restInput) {
      restBtn.addEventListener("click", () => restInput.click());
      restInput.addEventListener("change", () => {
        const file = restInput.files && restInput.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
          const res = chatStore.restoreChatFromBackupJson(session, String(ev.target.result || ""));
          if (!res.ok) {
            showToast("error", res.message);
            return;
          }
          selectedChatId = res.chatId;
          closeModal();
          renderWorkspace();
          showToast("success", `Chat "${res.title}" restaurado con éxito.`);
        };
        reader.readAsText(file);
      });
    }
  });

  window.addEventListener("mcme:chat-updated", renderWorkspace);
  renderWorkspace();
})();