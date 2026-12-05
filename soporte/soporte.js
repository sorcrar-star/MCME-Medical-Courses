/* ==========================================================================
   MCME Medical Courses - Controlador del Centro de Soporte de Plataforma
   Archivo: soporte/soporte.js
   Versión: v1.4.0
   Propósito: Gestionar tickets de problemas técnicos dentro de la página y
              solicitudes justificadas en línea de correo/usuario docente,
              dejando listas las constantes de correo y número oficial.
   ========================================================================== */

(function initSupportModule() {
  const SESSION_KEY = "mcme_active_session_v1";
  const SUPPORT_TICKETS_KEY = "mcme_support_tickets_v1";

  // Configura aquí tu correo y teléfono oficial cuando los tengas definitivos
  const SUPPORT_CONTACT_CONFIG = {
    email: "soporte@mcme-courses.com (Próximamente)",
    phone: "+52 (00) 0000-0000 (Próximamente)"
  };

  const store = window.MCME_ACADEMIC_STORE;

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

  const toastEl = document.getElementById("supportToast");
  const emailLabel = document.getElementById("officialSupportEmailLabel");
  const phoneLabel = document.getElementById("officialSupportPhoneLabel");

  const modeBtns = document.querySelectorAll("[data-sup-mode]");
  const techForm = document.getElementById("techSupportForm");
  const teacherContactForm = document.getElementById("teacherContactRequestForm");
  const myTicketsCount = document.getElementById("myTicketsCount");
  const myTicketsList = document.getElementById("mySupportTicketsList");

  if (emailLabel) emailLabel.textContent = SUPPORT_CONTACT_CONFIG.email;
  if (phoneLabel) phoneLabel.textContent = SUPPORT_CONTACT_CONFIG.phone;

  let toastTimer = null;

  function escapeHTML(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(type, message) {
    if (!toastEl) return;
    toastEl.className = `alert-banner is-visible alert-banner--${type}`;
    toastEl.textContent = message;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.className = "alert-banner";
    }, 4400);
  }

  window.addEventListener("mcme:notify", (ev) => {
    if (ev.detail && ev.detail.message) {
      showToast(ev.detail.type || "info", ev.detail.message);
    }
  });

  function readAllTickets() {
    try {
      const raw = localStorage.getItem(SUPPORT_TICKETS_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (err) {
      return [];
    }
  }

  function saveAllTickets(list) {
    try {
      localStorage.setItem(SUPPORT_TICKETS_KEY, JSON.stringify(list));
      return true;
    } catch (err) {
      return false;
    }
  }

  function formatNow() {
    return new Date().toLocaleString("es-MX", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  modeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.getAttribute("data-sup-mode");
      modeBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
      techForm.classList.toggle("is-active", mode === "technical");
      teacherContactForm.classList.toggle("is-active", mode === "teacher_contact");
    });
  });

  document.querySelectorAll("[data-faq-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const panel = document.getElementById(btn.getAttribute("data-faq-toggle"));
      if (panel) panel.classList.toggle("is-expanded");
    });
  });

  function renderUserTickets() {
    const me = String(session.email || "").trim().toLowerCase();
    const tickets = readAllTickets().filter((t) => String(t.userEmail || "").toLowerCase() === me);
    myTicketsCount.textContent = String(tickets.length);

    if (!tickets.length) {
      myTicketsList.innerHTML = `
        <div class="soft-pending-box">
          <span class="soft-pending-box__title">Sin reportes registrados</span>
          <p class="soft-pending-box__note">Tus tickets técnicos o solicitudes justificadas de correo docente en línea aparecerán aquí con su número de folio.</p>
        </div>
      `;
      return;
    }

    myTicketsList.innerHTML = tickets
      .map(
        (t) => `
          <article class="support-ticket-item">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <strong style="color:var(--text-accent); font-size:0.78rem;">Folio ${escapeHTML(t.folio)} · ${escapeHTML(t.kindLabel)}</strong>
              <span style="padding:3px 9px; border-radius:999px; font-size:0.69rem; font-weight:800; background:rgba(14,165,233,0.13); color:var(--text-accent);">
                ${escapeHTML(t.status)}
              </span>
            </div>
            <strong>${escapeHTML(t.subject)}</strong>
            <p style="color:var(--text-secondary);">${escapeHTML(t.description)}</p>
            ${
              t.screenshotName
                ? `<span style="font-size:0.74rem; color:var(--text-muted);">🖼️ Captura adjunta: ${escapeHTML(t.screenshotName)}</span>`
                : ""
            }
            <span style="font-size:0.71rem; color:var(--text-muted);">${escapeHTML(t.dateLabel)}</span>
          </article>
        `
      )
      .join("");
  }

  function createSupportTicket(payload) {
    const folio = "SUP-" + Math.floor(100000 + Math.random() * 900000);
    const record = {
      id: "tkt-" + Date.now(),
      folio,
      userEmail: String(session.email || "").trim().toLowerCase(),
      userName: session.names || session.email,
      userRole: session.role || "student",
      kind: payload.kind, // technical | teacher_contact_request
      kindLabel: payload.kindLabel,
      category: payload.category || "Plataforma",
      subject: payload.subject,
      description: payload.description,
      screenshotName: payload.screenshotName || "",
      screenshotDataUrl: payload.screenshotDataUrl || "",
      status: "En revisión",
      dateLabel: formatNow(),
      createdAt: new Date().toISOString()
    };

    const all = readAllTickets();
    all.unshift(record);
    if (!saveAllTickets(all)) {
      return { ok: false, message: "La captura adjunta es muy pesada para la memoria local. Envía una imagen más ligera." };
    }

    if (store && typeof store.pushNotification === "function") {
      store.pushNotification(session.email, {
        title: `🛠️ Folio ${folio} registrado en Soporte`,
        message: `Recibimos tu solicitud: "${record.subject}". Te notificaremos en cuanto quede atendida.`
      });
    }

    return { ok: true, ticket: record };
  }

  techSupportForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const category = document.getElementById("supCategorySelect").value;
    const subject = document.getElementById("supSubjectInput").value.trim();
    const description = document.getElementById("supDescriptionInput").value.trim();
    const fileInput = document.getElementById("supScreenshotInput");
    const file = fileInput.files && fileInput.files[0];

    if (!subject || !description) {
      showToast("error", "Completa el resumen del fallo y la descripción antes de enviar.");
      return;
    }

    const finish = (sName, sData) => {
      const res = createSupportTicket({
        kind: "technical",
        kindLabel: category,
        category,
        subject,
        description,
        screenshotName: sName,
        screenshotDataUrl: sData
      });
      if (!res.ok) {
        showToast("error", res.message);
        return;
      }
      techSupportForm.reset();
      renderUserTickets();
      showToast("success", `Reporte técnico creado con folio ${res.ticket.folio}.`);
    };

    if (file) {
      const reader = new FileReader();
      reader.onload = (ev) => finish(file.name, ev.target.result);
      reader.readAsDataURL(file);
    } else {
      finish("", "");
    }
  });

  teacherContactForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const teacherCourse = document.getElementById("reqTeacherNameInput").value.trim();
    const reason = document.getElementById("reqTeacherReasonInput").value.trim();

    if (!teacherCourse || reason.length < 12) {
      showToast("error", "Indica el nombre del profesor/curso en línea y especifica con claridad el motivo académico.");
      return;
    }

    const res = createSupportTicket({
      kind: "teacher_contact_request",
      kindLabel: "Solicitud de Contacto Docente (En línea)",
      category: "Contacto Docente Online",
      subject: `Solicitud de correo/usuario: ${teacherCourse}`,
      description: `Motivo especificado: ${reason}`
    });

    if (!res.ok) {
      showToast("error", res.message);
      return;
    }

    teacherContactForm.reset();
    renderUserTickets();
    showToast("success", `Solicitud registrada con folio ${res.ticket.folio}. Administración validará tu motivo.`);
  });

  renderUserTickets();
})();