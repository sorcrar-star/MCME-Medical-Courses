/* ==========================================================================
   MCME Medical Courses - Controlador Bento del Maestro
   Archivo: maestro/maestro.js
   Versión: v1.4.0
   Propósito: Conectar en vivo tanto los mensajes reales recibidos en /chat/
              (#teacherChatsBody) como las menciones (@Maestro) generadas en
              /foro/ hacia el panel de Inicio del profesor.
   ========================================================================== */

(function initTeacherDashboard() {
  const SESSION_STORAGE_KEY = "mcme_active_session_v1";
  const store = window.MCME_ACADEMIC_STORE;

  function getSession() {
    try {
      const raw = localStorage.getItem(SESSION_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      return null;
    }
  }

  const session = getSession();
  if (!session) {
    window.location.replace("../login/login.html");
    return;
  }
  if (session.role !== "teacher") {
    window.location.replace("../inicio/inicio.html");
    return;
  }

  const teacherToast = document.getElementById("teacherToast");
  const liveClassDisplayArea = document.getElementById("liveClassDisplayArea");
  const toggleScheduleZoomBtn = document.getElementById("toggleScheduleZoomBtn");
  const zoomConfigForm = document.getElementById("zoomConfigForm");
  const zoomTitleInput = document.getElementById("zoomTitleInput");
  const zoomDateInput = document.getElementById("zoomDateInput");
  const zoomScheduleInput = document.getElementById("zoomScheduleInput");
  const zoomUrlInput = document.getElementById("zoomUrlInput");

  const teacherActiveCoursesArea = document.getElementById("teacherActiveCoursesArea");
  const teacherEnrollmentRequestsArea = document.getElementById("teacherEnrollmentRequestsArea");

  const studentsSeeMoreBtn = document.getElementById("studentsSeeMoreBtn");
  const studentsPrimaryList = document.getElementById("studentsPrimaryList");
  const studentsMorePanel = document.getElementById("studentsMorePanel");
  const studentsExtraList = document.getElementById("studentsExtraList");

  const teacherChatsBody = document.getElementById("teacherChatsBody");
  const forumMentionsBody = document.getElementById("forumMentionsBody");

  let toastTimer = null;

  function escapeHTML(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(type, message) {
    if (!teacherToast) return;
    teacherToast.className = `alert-banner is-visible alert-banner--${type}`;
    teacherToast.textContent = message;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      teacherToast.className = "alert-banner";
    }, 4000);
  }

  window.addEventListener("mcme:notify", (event) => {
    if (event.detail && event.detail.message) {
      showToast(event.detail.type || "info", event.detail.message);
    }
  });

  function buildSoftPendingBox(featureLabel, targetModuleInCode) {
    return `
      <div class="soft-pending-box">
        <span class="soft-pending-box__title">Sin ${featureLabel.toLowerCase()} activos</span>
        <p class="soft-pending-box__note">
          Para que se muestre ${featureLabel} aquí, se tiene que trabajar
          <span class="soft-pending-box__route">${targetModuleInCode}</span> en el código.
        </p>
      </div>
    `;
  }

  function renderNextClass() {
    if (!liveClassDisplayArea) return;
    const nextClass = store.getNextLiveClass();

    if (!nextClass) {
      liveClassDisplayArea.innerHTML = buildSoftPendingBox(
        "tu Siguiente Clase",
        "Calendario (/calendario/) o pulsa '+ Programar' arriba"
      );
      return;
    }

    liveClassDisplayArea.innerHTML = `
      <div class="zoom-live-box">
        <strong style="font-size: 1rem; color: var(--text-primary);">${escapeHTML(nextClass.title)}</strong>
        <span class="zoom-live-box__time">🕒 ${escapeHTML(nextClass.scheduleLabel)}</span>
      </div>
      <div class="zoom-actions" style="margin-top: 14px;">
        <a href="${escapeHTML(nextClass.zoomUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn--zoom btn--sm" style="text-decoration:none;">
          🎥 Conectarse vía Zoom
        </a>
        <a href="../calendario/calendario.html" class="btn btn--secondary btn--sm" style="text-decoration:none;">
          📅 Ver en Calendario
        </a>
        <button type="button" id="copyZoomRealBtn" class="btn btn--secondary btn--sm">Copiar enlace</button>
        <button type="button" id="clearZoomRealBtn" class="btn--link" style="font-size: 0.8rem; margin-left: auto;">Archivar</button>
      </div>
    `;

    const copyBtn = document.getElementById("copyZoomRealBtn");
    const clearBtn = document.getElementById("clearZoomRealBtn");
    if (copyBtn) {
      copyBtn.addEventListener("click", () => {
        if (navigator.clipboard) navigator.clipboard.writeText(nextClass.zoomUrl);
        showToast("success", "Enlace de Zoom copiado.");
      });
    }
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        store.clearNextLiveClass();
        renderNextClass();
      });
    }
  }

  if (toggleScheduleZoomBtn && zoomConfigForm) {
    if (zoomDateInput) {
      const d = new Date();
      zoomDateInput.value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    }

    toggleScheduleZoomBtn.addEventListener("click", () => {
      const expanded = zoomConfigForm.classList.toggle("is-expanded");
      toggleScheduleZoomBtn.textContent = expanded ? "Ocultar ▴" : "+ Programar ▾";
    });

    zoomConfigForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const res = store.saveNextLiveClass(
        {
          title: zoomTitleInput.value,
          date: zoomDateInput ? zoomDateInput.value : "",
          scheduleLabel: zoomScheduleInput.value,
          zoomUrl: zoomUrlInput.value
        },
        session.email
      );
      if (!res.ok) {
        showToast("error", res.message);
        return;
      }
      zoomConfigForm.reset();
      zoomConfigForm.classList.remove("is-expanded");
      toggleScheduleZoomBtn.textContent = "+ Programar ▾";
      renderNextClass();
      showToast("success", "Clase Zoom guardada y añadida al Calendario.");
    });
  }

  function renderTeacherCoursesAndRequests() {
    const activeCourses = store.getActiveCoursesForUser(session);
    const pendingReqs = store.getPendingEnrollmentRequests(session.email);

    if (teacherActiveCoursesArea) {
      if (activeCourses.length === 0) {
        teacherActiveCoursesArea.innerHTML = `
          <div class="soft-pending-box">
            <span class="soft-pending-box__title">Aún no tienes cursos o laboratorios activos</span>
            <p class="soft-pending-box__note">Crea tu primero desde <a href="../cursos/cursos.html?action=create" class="soft-pending-box__route">Cursos y Módulos →</a></p>
          </div>
        `;
      } else {
        teacherActiveCoursesArea.innerHTML = `
          <ul class="clean-feed-list">
            ${activeCourses
              .map(
                (c) => `
                  <li>
                    <a href="../cursos/cursos.html?course=${encodeURIComponent(c.id)}" class="feed-item" style="text-decoration:none; flex-direction:row; align-items:center; justify-content:space-between;">
                      <span class="feed-item__name">${escapeHTML(c.title)}</span>
                      <span class="status-badge status-badge--tag">${c.kind === "laboratorio" ? "Laboratorio" : "Curso"} →</span>
                    </a>
                  </li>
                `
              )
              .join("")}
          </ul>
        `;
      }
    }

    if (teacherEnrollmentRequestsArea) {
      if (pendingReqs.length === 0) {
        teacherEnrollmentRequestsArea.innerHTML = "";
      } else {
        teacherEnrollmentRequestsArea.innerHTML = `
          <div style="margin-top: 8px; display: flex; flex-direction: column; gap: 8px;">
            <span style="font-size: 0.75rem; font-weight: 800; color: var(--text-accent); text-transform: uppercase;">
              Solicitudes de inscripción pendientes (${pendingReqs.length})
            </span>
            ${pendingReqs
              .slice(0, 2)
              .map(
                (req) => `
                  <div class="feed-item">
                    <div class="feed-item__top">
                      <span class="feed-item__name">${escapeHTML(req.studentName)}</span>
                      <div style="display:flex; gap:6px;">
                        <button type="button" class="btn btn--primary btn--sm" style="padding:4px 10px; font-size:0.74rem;" data-home-approve="${escapeHTML(req.id)}">Aceptar</button>
                        <button type="button" class="btn btn--secondary btn--sm" style="padding:4px 10px; font-size:0.74rem;" data-home-reject="${escapeHTML(req.id)}">✕</button>
                      </div>
                    </div>
                    <span class="feed-item__meta">Solicita: ${escapeHTML(req.courseTitle)}</span>
                  </div>
                `
              )
              .join("")}
          </div>
        `;

        teacherEnrollmentRequestsArea.querySelectorAll("[data-home-approve]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const res = store.resolveEnrollmentRequest(btn.getAttribute("data-home-approve"), "approved");
            showToast(res.ok ? "success" : "error", res.ok ? "Alumno aceptado en el curso." : res.message);
            renderTeacherCoursesAndRequests();
            renderStudentsStatus();
          });
        });

        teacherEnrollmentRequestsArea.querySelectorAll("[data-home-reject]").forEach((btn) => {
          btn.addEventListener("click", () => {
            store.resolveEnrollmentRequest(btn.getAttribute("data-home-reject"), "rejected");
            renderTeacherCoursesAndRequests();
          });
        });
      }
    }
  }

  function buildStudentItemHTML(stu) {
    return `
      <li class="feed-item">
        <div class="feed-item__top">
          <span class="feed-item__name">${escapeHTML(stu.names)}</span>
          <span class="status-badge ${stu.isBehind ? "status-badge--behind" : "status-badge--ontrack"}">
            ${stu.isBehind ? `Debe ${stu.missingModules} mód.` : "Al día"}
          </span>
        </div>
        <span class="feed-item__meta">${escapeHTML(stu.email)} · Completados: ${stu.completedModules} mód.</span>
      </li>
    `;
  }

  function renderStudentsStatus() {
    const report = store.getStudentsProgressReport();
    if (!studentsPrimaryList) return;

    const firstTwo = report.slice(0, 2);
    const rest = report.slice(2);
    studentsPrimaryList.innerHTML = firstTwo.map(buildStudentItemHTML).join("");

    if (rest.length > 0 && studentsSeeMoreBtn && studentsExtraList) {
      studentsSeeMoreBtn.style.display = "inline-flex";
      studentsSeeMoreBtn.textContent = `Ver ${rest.length} más ▾`;
      studentsExtraList.innerHTML = rest.map(buildStudentItemHTML).join("");
    } else if (studentsSeeMoreBtn) {
      studentsSeeMoreBtn.style.display = "none";
    }
  }

  if (studentsSeeMoreBtn && studentsMorePanel) {
    studentsSeeMoreBtn.addEventListener("click", () => {
      const expanded = studentsMorePanel.classList.toggle("is-expanded");
      studentsSeeMoreBtn.textContent = expanded ? "Ver menos ▴" : "Ver más ▾";
    });
  }

  function renderRealTeacherChats() {
    if (!teacherChatsBody) return;
    const myEmail = String(session.email || "").trim().toLowerCase();
    const rawInbox = store && typeof store.getTeacherInbox === "function" ? store.getTeacherInbox() : [];
    const items = (Array.isArray(rawInbox) ? rawInbox : []).filter(
      (item) => !item.teacherEmail || String(item.teacherEmail).trim().toLowerCase() === myEmail
    );

    if (items.length === 0) {
      teacherChatsBody.innerHTML = `
        <div class="soft-pending-box">
          <span class="soft-pending-box__title">Sin mensajes recientes</span>
          <p class="soft-pending-box__note">
            Los mensajes de tus cursos o chats directos aparecerán aquí. Abre <a href="../chat/chat.html" class="soft-pending-box__route">Chat Académico →</a>
          </p>
        </div>
      `;
      return;
    }

    teacherChatsBody.innerHTML = `
      <ul class="clean-feed-list">
        ${items
          .slice(0, 3)
          .map(
            (msg) => `
              <li>
                <a href="../chat/chat.html?chat=${encodeURIComponent(msg.chatId || "")}" class="feed-item" style="text-decoration:none;">
                  <div class="feed-item__top">
                    <span class="feed-item__name">${escapeHTML(msg.senderName)}</span>
                    <span class="status-badge status-badge--tag">${escapeHTML(msg.chatTitle || "Chat")}</span>
                  </div>
                  <p class="feed-item__text">${escapeHTML(msg.excerpt)}</p>
                  <span class="feed-item__meta">${escapeHTML(msg.timeLabel || "")}</span>
                </a>
              </li>
            `
          )
          .join("")}
      </ul>
    `;
  }

  function renderRealForumMentions() {
    if (!forumMentionsBody) return;
    const mentions = store.getForumMentions();
    if (!mentions || mentions.length === 0) {
      forumMentionsBody.innerHTML = `
        <div class="soft-pending-box">
          <span class="soft-pending-box__title">Sin menciones nuevas</span>
          <p class="soft-pending-box__note">
            Cuando un alumno escriba <strong>@Maestro</strong> en <a href="../foro/foro.html" class="soft-pending-box__route">Foro Clínico →</a> aparecerá aquí.
          </p>
        </div>
      `;
      return;
    }

    forumMentionsBody.innerHTML = `
      <ul class="clean-feed-list">
        ${mentions
          .slice(0, 3)
          .map(
            (m) => `
              <li>
                <a href="../foro/foro.html" class="feed-item" style="text-decoration:none;">
                  <div class="feed-item__top">
                    <span class="feed-item__name">${escapeHTML(m.author)}</span>
                    <span class="status-badge status-badge--tag">${escapeHTML(m.mentionTag)}</span>
                  </div>
                  <p class="feed-item__text">${escapeHTML(m.excerpt)}</p>
                  <span class="feed-item__meta">${escapeHTML(m.forumThread)} · ${escapeHTML(m.timeAgo)}</span>
                </a>
              </li>
            `
          )
          .join("")}
      </ul>
    `;
  }

  window.addEventListener("mcme:chat-updated", renderRealTeacherChats);

  renderNextClass();
  renderTeacherCoursesAndRequests();
  renderStudentsStatus();
  renderRealTeacherChats();
  renderRealForumMentions();
})();