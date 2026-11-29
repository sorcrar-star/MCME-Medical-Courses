/* ==========================================================================
   MCME Medical Courses - Controlador del Panel de Maestro (Datos Reales)
   Archivo: maestro/maestro.js
   Versión: v0.6.1
   Propósito: Operar clase real de Zoom, listar alumnos reales registrados en
              users-mock.js y mostrar avisos técnicos claros donde falte
              construir módulos alimentadores (/cursos/, /chat/, /foro/).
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
    const zoomScheduleInput = document.getElementById("zoomScheduleInput");
    const zoomUrlInput = document.getElementById("zoomUrlInput");

    const pacingBodyArea = document.getElementById("pacingBodyArea");
    const studentsCountPill = document.getElementById("studentsCountPill");
    const studentsStatusList = document.getElementById("studentsStatusList");

    const chatsCountPill = document.getElementById("chatsCountPill");
    const teacherChatsBody = document.getElementById("teacherChatsBody");

    const mentionsCountPill = document.getElementById("mentionsCountPill");
    const forumMentionsBody = document.getElementById("forumMentionsBody");

    let toastTimer = null;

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

    function buildDevPlaceholderHTML(targetFeature, requiredCodeWork) {
        return `
            <div class="dev-empty-state">
                <span class="dev-empty-state__badge">Pendiente de conexión</span>
                <p class="dev-empty-state__msg">
                    Para que se muestre <strong>${targetFeature}</strong> aquí, se tiene que trabajar
                    <span class="dev-empty-state__code">${requiredCodeWork}</span> en el código.
                </p>
            </div>
        `;
    }

    // 1. Siguiente Clase vía Zoom (100% real)
    function renderNextClass() {
        if (!liveClassDisplayArea) return;
        const nextClass = store.getNextLiveClass();

        if (!nextClass) {
            liveClassDisplayArea.innerHTML = buildDevPlaceholderHTML(
                "tu Siguiente Clase automática desde la agenda",
                "/calendario/calendario.html (o pulsa '+ Configurar clase' arriba para registrar una clase real ahora)"
            );
            return;
        }

        liveClassDisplayArea.innerHTML = `
            <div class="zoom-live-box">
                <strong style="font-size: 1rem; color: var(--text-primary);">${nextClass.title}</strong>
                <span class="zoom-live-box__time">🕒 ${nextClass.scheduleLabel}</span>
            </div>
            <div class="zoom-actions" style="margin-top: 14px;">
                <a href="${nextClass.zoomUrl}" target="_blank" rel="noopener noreferrer" class="btn btn--zoom btn--sm">
                    🎥 Conectarse vía Zoom
                </a>
                <button type="button" id="copyZoomRealBtn" class="btn btn--secondary btn--sm">
                    Copiar enlace
                </button>
                <button type="button" id="clearZoomRealBtn" class="btn--link" style="font-size: 0.8rem; margin-left: auto;">
                    Finalizar sesión
                </button>
            </div>
        `;

        const copyBtn = document.getElementById("copyZoomRealBtn");
        const clearBtn = document.getElementById("clearZoomRealBtn");

        if (copyBtn) {
            copyBtn.addEventListener("click", () => {
                if (navigator.clipboard) navigator.clipboard.writeText(nextClass.zoomUrl);
                showToast("success", "Enlace copiado al portapapeles.");
            });
        }
        if (clearBtn) {
            clearBtn.addEventListener("click", () => {
                store.clearNextLiveClass();
                renderNextClass();
                showToast("info", "Sesión de Zoom archivada.");
            });
        }
    }

    if (toggleScheduleZoomBtn && zoomConfigForm) {
        toggleScheduleZoomBtn.addEventListener("click", () => {
            const willOpen = zoomConfigForm.style.display === "none";
            zoomConfigForm.style.display = willOpen ? "flex" : "none";
            toggleScheduleZoomBtn.textContent = willOpen ? "Cerrar" : "+ Configurar clase";
        });

        zoomConfigForm.addEventListener("submit", (event) => {
            event.preventDefault();
            const res = store.saveNextLiveClass({
                title: zoomTitleInput.value,
                scheduleLabel: zoomScheduleInput.value,
                zoomUrl: zoomUrlInput.value
            });

            if (!res.ok) {
                showToast("error", res.message);
                return;
            }

            zoomConfigForm.reset();
            zoomConfigForm.style.display = "none";
            toggleScheduleZoomBtn.textContent = "+ Configurar clase";
            renderNextClass();
            showToast("success", "Siguiente clase vía Zoom programada.");
        });
    }

    // 2. Control de Ritmo Oficial + Alumnos Reales Registrados
    function renderPacingAndStudents() {
        const pacing = store.getOfficialPacing();

        if (pacingBodyArea) {
            if (pacing.totalModules === 0 && pacing.totalTasks === 0) {
                pacingBodyArea.innerHTML = buildDevPlaceholderHTML(
                    "el cierre oficial de Módulos y Tareas",
                    "/cursos/crear-curso.html y /cursos/crear-modulo.html"
                );
            } else {
                pacingBodyArea.innerHTML = `
                    <div class="pacing-counters">
                        <div class="pacing-stat">
                            <span class="pacing-stat__num">${pacing.officialClosedModules} / ${pacing.totalModules}</span>
                            <span class="pacing-stat__label">Módulos finalizados</span>
                        </div>
                        <div class="pacing-stat">
                            <span class="pacing-stat__num">${pacing.officialClosedTasks} / ${pacing.totalTasks}</span>
                            <span class="pacing-stat__label">Tareas cerradas</span>
                        </div>
                    </div>
                `;
            }
        }

        const report = store.getStudentsProgressReport();
        if (studentsCountPill) {
            studentsCountPill.textContent = `${report.length} ${report.length === 1 ? "alumno" : "alumnos"}`;
        }

        if (!studentsStatusList) return;
        studentsStatusList.innerHTML = "";

        if (report.length === 0) {
            studentsStatusList.innerHTML = `
                <li>${buildDevPlaceholderHTML("alumnos inscritos", "nuevos registros reales desde /login/login.html")}</li>
            `;
            return;
        }

        report.forEach((stu) => {
            const li = document.createElement("li");
            li.className = "feed-item";
            li.innerHTML = `
                <div class="feed-item__top">
                    <span class="feed-item__name">${stu.names}</span>
                    <span class="status-badge ${stu.isBehind ? "status-badge--behind" : "status-badge--ontrack"}">
                        ${stu.isBehind ? "Atrasado" : "Al día"}
                    </span>
                </div>
                <p class="feed-item__text">
                    Correo real: ${stu.email} · Código vinculado: <strong>${stu.courseCode}</strong>
                </p>
                <span class="feed-item__meta">
                    Módulos completados: ${stu.completedModules} · Tareas entregadas: ${stu.completedTasks}
                </span>
            `;
            studentsStatusList.appendChild(li);
        });
    }

    // 3. Chats de alumnos (Reales o aviso técnico)
    function renderChats() {
        const inbox = store.getTeacherInbox();
        if (chatsCountPill) chatsCountPill.textContent = `${inbox.length} mensajes`;
        if (!teacherChatsBody) return;

        if (inbox.length === 0) {
            teacherChatsBody.innerHTML = buildDevPlaceholderHTML(
                "los Chats reales enviados por alumnos",
                "/chat/chat.html (Módulo de Chat Rápido con Profesores)"
            );
            return;
        }
    }

    // 4. Etiquetas del Foro (Reales o aviso técnico)
    function renderMentions() {
        const mentions = store.getForumMentions();
        if (mentionsCountPill) mentionsCountPill.textContent = `${mentions.length} menciones`;
        if (!forumMentionsBody) return;

        if (mentions.length === 0) {
            forumMentionsBody.innerHTML = buildDevPlaceholderHTML(
                "las Etiquetas y menciones (@Maestro) de alumnos",
                "/foro/foro.html (Módulo de Foro Clínico)"
            );
            return;
        }
    }

    renderNextClass();
    renderPacingAndStudents();
    renderChats();
    renderMentions();
})();