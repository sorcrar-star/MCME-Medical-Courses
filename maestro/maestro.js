/* ==========================================================================
   MCME Medical Courses - Controlador Bento del Maestro (Con "Ver más")
   Archivo: maestro/maestro.js
   Versión: v0.6.2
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

    const studentsSeeMoreBtn = document.getElementById("studentsSeeMoreBtn");
    const studentsPrimaryList = document.getElementById("studentsPrimaryList");
    const studentsMorePanel = document.getElementById("studentsMorePanel");
    const studentsExtraList = document.getElementById("studentsExtraList");

    const teacherChatsBody = document.getElementById("teacherChatsBody");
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
                "tu Siguiente Clase automática",
                "Calendario (/calendario/) o pulsa '+ Programar' arriba"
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
                    Archivar
                </button>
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
                showToast("info", "Sesión archivada.");
            });
        }
    }

    if (toggleScheduleZoomBtn && zoomConfigForm) {
        toggleScheduleZoomBtn.addEventListener("click", () => {
            const expanded = zoomConfigForm.classList.toggle("is-expanded");
            toggleScheduleZoomBtn.textContent = expanded ? "Ocultar ▴" : "+ Programar ▾";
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
            zoomConfigForm.classList.remove("is-expanded");
            toggleScheduleZoomBtn.textContent = "+ Programar ▾";
            renderNextClass();
            showToast("success", "Clase vía Zoom programada.");
        });
    }

    function buildStudentItemHTML(stu) {
        return `
            <li class="feed-item">
                <div class="feed-item__top">
                    <span class="feed-item__name">${stu.names}</span>
                    <span class="status-badge ${stu.isBehind ? "status-badge--behind" : "status-badge--ontrack"}">
                        ${stu.isBehind ? "Atrasado" : "Al día"}
                    </span>
                </div>
                <span class="feed-item__meta">${stu.email} · Código: ${stu.courseCode}</span>
            </li>
        `;
    }

    function renderPacingAndStudents() {
        const pacing = store.getOfficialPacing();

        if (pacingBodyArea) {
            if (pacing.totalModules === 0 && pacing.totalTasks === 0) {
                pacingBodyArea.innerHTML = buildSoftPendingBox(
                    "el cierre de Módulos y Tareas",
                    "Creación de Curso y Módulos (/cursos/)"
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
        if (!studentsPrimaryList) return;

        // Muestra solo los primeros 2 alumnos a la vista y el resto bajo "Ver más"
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

    function renderChats() {
        const inbox = store.getTeacherInbox();
        if (!teacherChatsBody) return;
        if (inbox.length === 0) {
            teacherChatsBody.innerHTML = buildSoftPendingBox(
                "los Chats recibidos de alumnos",
                "Chat Rápido con Profesores (/chat/chat.html)"
            );
        }
    }

    function renderMentions() {
        const mentions = store.getForumMentions();
        if (!forumMentionsBody) return;
        if (mentions.length === 0) {
            forumMentionsBody.innerHTML = buildSoftPendingBox(
                "las Etiquetas y menciones del foro",
                "Foro Clínico (/foro/foro.html)"
            );
        }
    }

    renderNextClass();
    renderPacingAndStudents();
    renderChats();
    renderMentions();
})();