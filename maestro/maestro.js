/* ==========================================================================
   MCME Medical Courses - Controlador del Panel de Maestro
   Archivo: maestro/maestro.js
   Propósito: Validar rol docente, operar conexión a Zoom, permitir finalizar
              módulos/tareas oficialmente, calcular alumnos atrasados en vivo
              y listar chats y menciones de foro desde js/academic-store.js.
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
    // Protección por Rol: solo cuentas con role === "teacher" pueden ver esta vista
    if (!session) {
        window.location.replace("../login/login.html");
        return;
    }
    if (session.role !== "teacher") {
        window.location.replace("../inicio/inicio.html");
        return;
    }

    const teacherGreeting = document.getElementById("teacherGreeting");
    const teacherToast = document.getElementById("teacherToast");

    const liveClassSubject = document.getElementById("liveClassSubject");
    const liveClassTitle = document.getElementById("liveClassTitle");
    const liveClassSchedule = document.getElementById("liveClassSchedule");
    const liveClassCohort = document.getElementById("liveClassCohort");
    const zoomLaunchBtn = document.getElementById("zoomLaunchBtn");
    const copyZoomLinkBtn = document.getElementById("copyZoomLinkBtn");

    const closedModulesStat = document.getElementById("closedModulesStat");
    const closedTasksStat = document.getElementById("closedTasksStat");
    const finalizeModuleBtn = document.getElementById("finalizeModuleBtn");
    const finalizeTaskBtn = document.getElementById("finalizeTaskBtn");
    const resetPacingBtn = document.getElementById("resetPacingBtn");

    const studentsStatusList = document.getElementById("studentsStatusList");
    const teacherChatsList = document.getElementById("teacherChatsList");
    const forumMentionsList = document.getElementById("forumMentionsList");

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

    if (teacherGreeting) {
        teacherGreeting.textContent = `Hola, ${session.names || "Profesor"}`;
    }

    // 1. Siguiente clase y conexión vía Zoom
    function renderNextClass() {
        const nextClass = store.getNextLiveClass();
        if (liveClassSubject) liveClassSubject.textContent = `Siguiente clase · ${nextClass.subject}`;
        if (liveClassTitle) liveClassTitle.textContent = nextClass.title;
        if (liveClassSchedule) liveClassSchedule.textContent = `🕒 ${nextClass.scheduleLabel}`;
        if (liveClassCohort) liveClassCohort.textContent = nextClass.cohort;
        if (zoomLaunchBtn) zoomLaunchBtn.href = nextClass.zoomUrl;

        if (copyZoomLinkBtn) {
            copyZoomLinkBtn.onclick = () => {
                if (navigator.clipboard) {
                    navigator.clipboard.writeText(nextClass.zoomUrl);
                }
                showToast("success", `Enlace de Zoom copiado: ${nextClass.zoomUrl}`);
            };
        }
    }

    // 2. Ritmo oficial y radar de alumnos atrasados
    function renderPacingAndStudents() {
        const pacing = store.getOfficialPacing();

        if (closedModulesStat) {
            closedModulesStat.textContent = `${pacing.officialClosedModules} / ${pacing.totalModules}`;
        }
        if (closedTasksStat) {
            closedTasksStat.textContent = `${pacing.officialClosedTasks} / ${pacing.totalTasks}`;
        }

        if (finalizeModuleBtn) {
            finalizeModuleBtn.disabled = pacing.officialClosedModules >= pacing.totalModules;
        }
        if (finalizeTaskBtn) {
            finalizeTaskBtn.disabled = pacing.officialClosedTasks >= pacing.totalTasks;
        }

        if (!studentsStatusList) return;
        const report = store.getStudentsProgressReport();
        studentsStatusList.innerHTML = "";

        report.forEach((stu) => {
            const li = document.createElement("li");
            li.className = "feed-item";

            let detailText = `Al corriente (${stu.completedModules} mód. · ${stu.completedTasks} tareas).`;
            if (stu.isBehind) {
                const parts = [];
                if (stu.missingModules > 0) parts.push(`debe ${stu.missingModules} mód.`);
                if (stu.missingTasks > 0) parts.push(`debe ${stu.missingTasks} tarea(s)`);
                detailText = `Atrasado respecto al cierre oficial: ${parts.join(" y ")}.`;
            }

            li.innerHTML = `
                <div class="feed-item__top">
                    <span class="feed-item__name">${stu.names}</span>
                    <span class="status-badge ${stu.isBehind ? "status-badge--behind" : "status-badge--ontrack"}">
                        ${stu.isBehind ? "Atrasado" : "Al día"}
                    </span>
                </div>
                <p class="feed-item__text">${detailText}</p>
                <span class="feed-item__meta">${stu.email}</span>
            `;
            studentsStatusList.appendChild(li);
        });
    }

    if (finalizeModuleBtn) {
        finalizeModuleBtn.addEventListener("click", () => {
            const updated = store.finalizeNextOfficialModule();
            renderPacingAndStudents();
            showToast(
                "info",
                `Módulo ${updated.officialClosedModules} dado por finalizado. Se actualizó el listado de atrasos.`
            );
        });
    }

    if (finalizeTaskBtn) {
        finalizeTaskBtn.addEventListener("click", () => {
            const updated = store.finalizeNextOfficialTask();
            renderPacingAndStudents();
            showToast(
                "info",
                `Tarea #${updated.officialClosedTasks} cerrada oficialmente. Alumnos sin entrega marcados con atraso.`
            );
        });
    }

    if (resetPacingBtn) {
        resetPacingBtn.addEventListener("click", () => {
            store.resetOfficialPacingDemo();
            renderPacingAndStudents();
            showToast("info", "Ritmo oficial restablecido a valores iniciales.");
        });
    }

    // 3. Chats rápidos enviados por alumnos
    function renderChats() {
        if (!teacherChatsList) return;
        const inbox = store.getTeacherInbox();
        teacherChatsList.innerHTML = "";

        inbox.forEach((msg) => {
            const li = document.createElement("li");
            li.className = "feed-item";
            li.innerHTML = `
                <div class="feed-item__top">
                    <span class="feed-item__name">${msg.studentName}</span>
                    <span class="status-badge status-badge--tag">${msg.subjectTag}</span>
                </div>
                <p class="feed-item__text">"${msg.preview}"</p>
                <div class="feed-item__top">
                    <span class="feed-item__meta">${msg.timeAgo}</span>
                    ${
                        msg.unread
                            ? `<button type="button" class="btn--link" style="font-size:0.76rem;" data-read-msg="${msg.id}">Marcar leído</button>`
                            : `<span class="feed-item__meta">✓ Leído</span>`
                    }
                </div>
            `;
            teacherChatsList.appendChild(li);
        });

        teacherChatsList.querySelectorAll("[data-read-msg]").forEach((btn) => {
            btn.addEventListener("click", () => {
                store.markMessageRead(btn.getAttribute("data-read-msg"));
                renderChats();
            });
        });
    }

    // 4. Etiquetas / Menciones en el Foro
    function renderMentions() {
        if (!forumMentionsList) return;
        const mentions = store.getForumMentions();
        forumMentionsList.innerHTML = "";

        mentions.forEach((mnt) => {
            const li = document.createElement("li");
            li.className = "feed-item";
            li.innerHTML = `
                <div class="feed-item__top">
                    <span class="feed-item__name">${mnt.author}</span>
                    <span class="status-badge status-badge--tag">${mnt.mentionTag}</span>
                </div>
                <p class="feed-item__text">${mnt.excerpt}</p>
                <span class="feed-item__meta">${mnt.forumThread} · ${mnt.timeAgo}</span>
            `;
            forumMentionsList.appendChild(li);
        });
    }

    renderNextClass();
    renderPacingAndStudents();
    renderChats();
    renderMentions();
})();