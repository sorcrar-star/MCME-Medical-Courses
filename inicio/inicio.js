/* ==========================================================================
   MCME Medical Courses - Controlador Bento Interactivo (Inicio Alumno)
   Archivo: inicio/inicio.js
   Versión: v0.9.1
   Propósito: Integrar calificaciones reales, tarea pendiente, racha diaria
              y eventos reales conectados al módulo Calendario.
   ========================================================================== */

(function initDashboardModule() {
    const SESSION_STORAGE_KEY = "mcme_active_session_v1";
    const STREAK_STORAGE_KEY = "mcme_study_streak_v2";
    const GPA_STORAGE_KEY = "mcme_real_student_gpa_v2";
    const QUICK_NOTES_STORAGE_KEY = "mcme_real_quick_notes_v2";

    const store = window.MCME_ACADEMIC_STORE;

    function getActiveSession() {
        try {
            const raw = localStorage.getItem(SESSION_STORAGE_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch (error) {
            return null;
        }
    }

    const activeSession = getActiveSession();
    if (!activeSession) {
        window.location.replace("../login/login.html");
        return;
    }

    const userKeySuffix = "_" + String(activeSession.email || "user").toLowerCase();

    const hubToast = document.getElementById("hubToast");
    const currentCourseBody = document.getElementById("currentCourseBody");
    const quickNoteForm = document.getElementById("quickNoteForm");
    const quickNoteInput = document.getElementById("quickNoteInput");
    const notesCountHint = document.getElementById("notesCountHint");
    const toggleNotesMoreBtn = document.getElementById("toggleNotesMoreBtn");
    const notesMorePanel = document.getElementById("notesMorePanel");

    const streakDaysCount = document.getElementById("streakDaysCount");
    const streakTodayBadge = document.getElementById("streakTodayBadge");
    const streakLastAction = document.getElementById("streakLastAction");

    const subjectsSeeMoreBtn = document.getElementById("subjectsSeeMoreBtn");
    const subjectsVisibleArea = document.getElementById("subjectsVisibleArea");
    const subjectsMorePanel = document.getElementById("subjectsMorePanel");

    const taskCardBody = document.getElementById("taskCardBody");

    const gpaValue = document.getElementById("gpaValue");
    const gpaCountLabel = document.getElementById("gpaCountLabel");
    const gpaTopPreview = document.getElementById("gpaTopPreview");
    const toggleGpaMoreBtn = document.getElementById("toggleGpaMoreBtn");
    const gpaMorePanel = document.getElementById("gpaMorePanel");
    const gpaForm = document.getElementById("gpaForm");
    const gpaSubjectInput = document.getElementById("gpaSubjectInput");
    const gpaScoreInput = document.getElementById("gpaScoreInput");
    const gpaGradesList = document.getElementById("gpaGradesList");

    const homeCalendarPreview = document.getElementById("homeCalendarPreview");
    const toggleHomeCalQuickBtn = document.getElementById("toggleHomeCalQuickBtn");
    const homeQuickCalForm = document.getElementById("homeQuickCalForm");
    const homeCalTitleInput = document.getElementById("homeCalTitleInput");
    const homeCalDateInput = document.getElementById("homeCalDateInput");

    let toastTimer = null;

    function showToast(type, message) {
        if (!hubToast) return;
        hubToast.className = `alert-banner hub-toast is-visible alert-banner--${type}`;
        hubToast.textContent = message;
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            hubToast.className = "alert-banner hub-toast";
        }, 4000);
    }

    window.addEventListener("mcme:notify", (event) => {
        if (event.detail && event.detail.message) {
            showToast(event.detail.type || "info", event.detail.message);
        }
    });

    function buildSoftPendingBox(featureLabel) {
        return `
            <div class="soft-pending-box">
                <span class="soft-pending-box__title">Sin ${featureLabel.toLowerCase()} activos</span>
                <p class="soft-pending-box__note">
                    Abre el menú lateral (<kbd>Ctrl+B</kbd>) y entra a
                    <a href="../cursos/cursos.html" class="soft-pending-box__route">Cursos y Módulos</a> para inscribirte.
                </p>
            </div>
        `;
    }

    function getTodayDateString() {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    }

    function diffDays(dateStrA, dateStrB) {
        const a = new Date(dateStrA + "T00:00:00");
        const b = new Date(dateStrB + "T00:00:00");
        return Math.round((b - a) / (1000 * 60 * 60 * 24));
    }

    function getStreakState() {
        try {
            const raw = localStorage.getItem(STREAK_STORAGE_KEY + userKeySuffix);
            const parsed = raw ? JSON.parse(raw) : { count: 0, lastDate: null, lastAction: "" };
            if (parsed.lastDate && diffDays(parsed.lastDate, getTodayDateString()) > 1) {
                return { count: 0, lastDate: null, lastAction: "Tu racha anterior expiró por inactividad." };
            }
            return parsed;
        } catch (error) {
            return { count: 0, lastDate: null, lastAction: "" };
        }
    }

    function registerStudyActivity(actionDescription) {
        const today = getTodayDateString();
        const state = getStreakState();

        if (state.lastDate === today) {
            state.lastAction = `Último avance hoy: ${actionDescription}`;
        } else if (state.lastDate && diffDays(state.lastDate, today) === 1) {
            state.count += 1;
            state.lastDate = today;
            state.lastAction = `¡Día consecutivo sumado! (${actionDescription})`;
        } else {
            state.count = 1;
            state.lastDate = today;
            state.lastAction = `¡Racha encendida hoy! (${actionDescription})`;
        }

        localStorage.setItem(STREAK_STORAGE_KEY + userKeySuffix, JSON.stringify(state));
        renderStreak();
    }

    function renderStreak() {
        const state = getStreakState();
        const activeToday = state.lastDate === getTodayDateString();

        if (streakDaysCount) streakDaysCount.textContent = String(state.count);
        if (streakTodayBadge) {
            streakTodayBadge.className = activeToday
                ? "streak-status-pill streak-status-pill--active"
                : "streak-status-pill streak-status-pill--pending";
            streakTodayBadge.textContent = activeToday ? "✓ Racha activa hoy" : "Pendiente hoy";
        }
        if (streakLastAction && state.lastAction) {
            streakLastAction.textContent = state.lastAction;
        }
    }

    function renderCurrentCourse() {
        if (!currentCourseBody) return;
        const activeCourse = store ? store.getActiveCourseForStudent(activeSession.email) : null;

        if (!activeCourse) {
            currentCourseBody.innerHTML = `
                <div style="margin-bottom: 14px;">
                    <span class="dash-card__eyebrow">Curso en Progreso</span>
                    <h2 class="current-course__title">Explora e inscríbete a un curso</h2>
                </div>
                ${buildSoftPendingBox("tu Curso Actual")}
            `;
            return;
        }

        const stats = store.getStudentProgressForCourse(activeCourse, activeSession.email);
        const percent = stats.totalModules > 0 ? Math.round((stats.completedModules / stats.totalModules) * 100) : 0;
        const courseAvg = store.getStudentCourseAverage(activeCourse.id, activeSession.email);

        currentCourseBody.innerHTML = `
            <div style="margin-bottom: 14px;">
                <span class="dash-card__eyebrow">
                    ${activeCourse.kind.toUpperCase()} · ${activeCourse.modality}
                    ${courseAvg !== null ? ` · Calificación curso: ${courseAvg}/10` : ""}
                </span>
                <h2 class="current-course__title">
                    <a href="../cursos/cursos.html?course=${encodeURIComponent(activeCourse.id)}" style="color:inherit; text-decoration:none;">
                        ${activeCourse.title} →
                    </a>
                </h2>
            </div>
            <div class="course-progress-clean">
                <div class="course-progress-clean__stats">
                    <span class="course-metrics__modules">${stats.completedModules} de ${stats.totalModules} módulos completados</span>
                    <span class="course-metrics__percent">${percent}%</span>
                </div>
                <div class="progress-bar">
                    <div class="progress-bar__fill" style="width: ${percent}%;"></div>
                </div>
            </div>
        `;
    }

    function getQuickNotes() {
        try {
            const raw = localStorage.getItem(QUICK_NOTES_STORAGE_KEY + userKeySuffix);
            const parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed : [];
        } catch (error) {
            return [];
        }
    }

    function renderQuickNotes() {
        const notes = getQuickNotes();
        if (notesCountHint) {
            notesCountHint.textContent =
                notes.length === 0 ? "Sin apuntes rápidos aún" : `${notes.length} apunte(s) guardado(s)`;
        }

        if (toggleNotesMoreBtn && notesMorePanel) {
            if (notes.length === 0) {
                toggleNotesMoreBtn.style.display = "none";
                notesMorePanel.classList.remove("is-expanded");
            } else {
                toggleNotesMoreBtn.style.display = "inline-flex";
                notesMorePanel.innerHTML = `
                    <ul class="gpa-Grades-compact">
                        ${notes.map((n) => `<li class="gpa-grade-row"><span>${n.text}</span><span style="font-size:0.72rem; color:var(--text-muted);">${n.dateLabel}</span></li>`).join("")}
                    </ul>
                `;
            }
        }
    }

    if (toggleNotesMoreBtn && notesMorePanel) {
        toggleNotesMoreBtn.addEventListener("click", () => {
            const expanded = notesMorePanel.classList.toggle("is-expanded");
            toggleNotesMoreBtn.textContent = expanded ? "Ocultar apuntes ▴" : "Ver apuntes ▾";
        });
    }

    if (quickNoteForm && quickNoteInput) {
        quickNoteForm.addEventListener("submit", (event) => {
            event.preventDefault();
            const noteText = quickNoteInput.value.trim();
            if (!noteText) return;
            const notes = getQuickNotes();
            notes.unshift({ id: "note-" + Date.now(), text: noteText, dateLabel: new Date().toLocaleDateString("es-MX") });
            localStorage.setItem(QUICK_NOTES_STORAGE_KEY + userKeySuffix, JSON.stringify(notes));
            quickNoteInput.value = "";
            registerStudyActivity("Apunte rápido guardado");
            renderQuickNotes();
            showToast("success", "Apunte guardado y racha actualizada.");
        });
    }

    function renderSubjectsCard() {
        if (!subjectsVisibleArea) return;
        const myCourses = store ? store.getActiveCoursesForUser(activeSession) : [];

        if (myCourses.length === 0) {
            if (subjectsSeeMoreBtn) subjectsSeeMoreBtn.style.display = "none";
            subjectsVisibleArea.innerHTML = buildSoftPendingBox("Tus Cursos Inscritos");
            return;
        }

        const renderCourseLink = (c) => {
            const avg = store.getStudentCourseAverage(c.id, activeSession.email);
            return `
                <li>
                    <a href="../cursos/cursos.html?course=${encodeURIComponent(c.id)}" class="subject-item" style="text-decoration:none;">
                        <div>
                            <span class="subject-item__name">${c.title}</span>
                            <span class="subject-item__prof">${c.instructor}</span>
                        </div>
                        <span class="subject-item__grade">${avg !== null ? `${avg}` : "Entrar →"}</span>
                    </a>
                </li>
            `;
        };

        const primaryItems = myCourses.slice(0, 2);
        const extraItems = myCourses.slice(2);

        subjectsVisibleArea.innerHTML = `<ul class="subjects-list">${primaryItems.map(renderCourseLink).join("")}</ul>`;

        if (extraItems.length > 0 && subjectsSeeMoreBtn && subjectsMorePanel) {
            subjectsSeeMoreBtn.style.display = "inline-flex";
            subjectsSeeMoreBtn.textContent = `Ver ${extraItems.length} más ▾`;
            subjectsMorePanel.innerHTML = `<ul class="subjects-list">${extraItems.map(renderCourseLink).join("")}</ul>`;
        }
    }

    if (subjectsSeeMoreBtn && subjectsMorePanel) {
        subjectsSeeMoreBtn.addEventListener("click", () => {
            const expanded = subjectsMorePanel.classList.toggle("is-expanded");
            subjectsSeeMoreBtn.textContent = expanded ? "Ver menos ▴" : "Ver más ▾";
        });
    }

    function renderTaskCard() {
        if (!taskCardBody) return;
        const nextTask = store ? store.getCurrentTask(activeSession.email) : null;

        if (!nextTask) {
            taskCardBody.innerHTML = `
                <div class="soft-pending-box">
                    <span class="soft-pending-box__title">Estás al día con tus entregas</span>
                    <p class="soft-pending-box__note">
                        No tienes tareas pendientes en tus módulos inscritos actualmente.
                    </p>
                </div>
            `;
            return;
        }

        taskCardBody.innerHTML = `
            <div class="soft-pending-box">
                <span class="soft-pending-box__route">${nextTask.mode === "quiz" ? "⚡ Formulario Autocalificable" : "📎 Entrega de Tarea"}</span>
                <span class="soft-pending-box__title">${nextTask.title}</span>
                <p class="soft-pending-box__note">${nextTask.dueLabel}</p>
                <a href="../cursos/cursos.html?course=${encodeURIComponent(nextTask.courseId)}" class="btn btn--primary btn--sm" style="margin-top:6px; width:fit-content; text-decoration:none;">
                    Ir a responder / entregar →
                </a>
            </div>
        `;
    }

    function getManualGrades() {
        try {
            const raw = localStorage.getItem(GPA_STORAGE_KEY + userKeySuffix);
            const parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed : [];
        } catch (error) {
            return [];
        }
    }

    function saveManualGrades(list) {
        localStorage.setItem(GPA_STORAGE_KEY + userKeySuffix, JSON.stringify(list));
    }

    function renderGPA() {
        const officialSubs = store ? store.getStudentGradedSubmissions(activeSession.email) : [];
        const officialGrades = officialSubs.map((s) => ({
            id: s.id,
            label: `${s.assignmentTitle} (${s.courseTitle})`,
            score: Number(s.grade),
            official: true
        }));

        const manualGrades = getManualGrades();
        const combined = [...officialGrades, ...manualGrades];

        if (combined.length === 0) {
            if (gpaValue) gpaValue.textContent = "—";
            if (gpaCountLabel) gpaCountLabel.textContent = "Escala 1 – 10";
            if (gpaGradesList) gpaGradesList.innerHTML = "";
            if (gpaTopPreview) {
                gpaTopPreview.innerHTML = `<p class="streak-hint">Tus tareas y formularios calificados se reflejarán automáticamente aquí.</p>`;
            }
            return;
        }

        const avg = combined.reduce((acc, g) => acc + Number(g.score), 0) / combined.length;
        if (gpaValue) gpaValue.textContent = avg.toFixed(2);
        if (gpaCountLabel) {
            gpaCountLabel.textContent = `${officialGrades.length} oficial(es) · ${manualGrades.length} simulada(s)`;
        }

        const latest = combined[0];
        if (gpaTopPreview) {
            gpaTopPreview.innerHTML = `
                <div class="gpa-grade-row">
                    <span>Reciente: ${latest.label}</span>
                    <strong>${Number(latest.score).toFixed(1)}</strong>
                </div>
            `;
        }

        if (gpaGradesList) {
            gpaGradesList.innerHTML = combined
                .map(
                    (item) => `
                    <li class="gpa-grade-row">
                        <span>${item.official ? "🎓 " : ""}${item.label} · <strong>${Number(item.score).toFixed(1)}</strong></span>
                        ${
                            item.official
                                ? `<span style="font-size:0.7rem; color:var(--text-accent);">Oficial</span>`
                                : `<button type="button" class="gpa-remove-btn" data-remove-grade="${item.id}">✕</button>`
                        }
                    </li>
                `
                )
                .join("");

            gpaGradesList.querySelectorAll("[data-remove-grade]").forEach((btn) => {
                btn.addEventListener("click", () => {
                    const id = btn.getAttribute("data-remove-grade");
                    saveManualGrades(getManualGrades().filter((g) => g.id !== id));
                    renderGPA();
                });
            });
        }
    }

    if (toggleGpaMoreBtn && gpaMorePanel) {
        toggleGpaMoreBtn.addEventListener("click", () => {
            const expanded = gpaMorePanel.classList.toggle("is-expanded");
            toggleGpaMoreBtn.textContent = expanded ? "Ocultar ▴" : "+ Simular ▾";
        });
    }

    if (gpaForm) {
        gpaForm.addEventListener("submit", (event) => {
            event.preventDefault();
            const label = gpaSubjectInput.value.trim();
            const rawScore = parseFloat(gpaScoreInput.value);
            if (!label || Number.isNaN(rawScore) || rawScore < 1 || rawScore > 10) {
                showToast("error", "Ingresa nombre y calificación del 1 al 10.");
                return;
            }
            const grades = getManualGrades();
            grades.push({ id: "g-" + Date.now(), label, score: Number(rawScore.toFixed(1)) });
            saveManualGrades(grades);
            renderGPA();
            gpaSubjectInput.value = "";
            gpaScoreInput.value = "";
            showToast("success", "Simulación agregada.");
        });
    }

    /* ==========================================================================
       CALENDARIO EN INICIO: EVENTOS REALES + AGENDADO RÁPIDO
       ========================================================================== */
    function renderHomeCalendarPreview() {
        if (!homeCalendarPreview || !store) return;
        const events = store.getCalendarEventsForUser(activeSession);

        if (events.length === 0) {
            homeCalendarPreview.innerHTML = `
                <div class="soft-pending-box">
                    <span class="soft-pending-box__title">Sin eventos en tu calendario todavía</span>
                    <p class="soft-pending-box__note">
                        Agenda una sesión Zoom desde tus módulos o usa <strong>+ Agendar evento</strong> aquí mismo.
                    </p>
                </div>
            `;
            return;
        }

        homeCalendarPreview.innerHTML = `
            <ul class="subjects-list">
                ${events
                    .slice(0, 3)
                    .map(
                        (ev) => `
                    <li class="subject-item">
                        <div>
                            <span class="subject-item__name">${ev.title}</span>
                            <span class="subject-item__prof">${ev.date}${ev.time ? ` · ${ev.time}` : ""}${ev.subtitle ? ` · ${ev.subtitle}` : ""}</span>
                        </div>
                        <span class="subject-item__grade">${ev.kind === "zoom" ? "Zoom" : ev.kind === "course" ? "Curso" : "Evento"}</span>
                    </li>
                `
                    )
                    .join("")}
            </ul>
        `;
    }

    if (toggleHomeCalQuickBtn && homeQuickCalForm) {
        if (homeCalDateInput) homeCalDateInput.value = getTodayDateString();
        toggleHomeCalQuickBtn.addEventListener("click", () => {
            const expanded = homeQuickCalForm.classList.toggle("is-expanded");
            toggleHomeCalQuickBtn.textContent = expanded ? "Ocultar ▴" : "+ Agendar evento ▾";
        });

        homeQuickCalForm.addEventListener("submit", (e) => {
            e.preventDefault();
            const res = store.addCustomCalendarEvent(activeSession.email, {
                title: homeCalTitleInput.value,
                date: homeCalDateInput.value,
                type: "estudio"
            });
            if (!res.ok) {
                showToast("error", res.message);
                return;
            }
            homeCalTitleInput.value = "";
            renderHomeCalendarPreview();
            showToast("success", "Evento añadido a tu calendario.");
        });
    }

    window.addEventListener("mcme:calendar-updated", renderHomeCalendarPreview);

    renderCurrentCourse();
    renderQuickNotes();
    renderStreak();
    renderSubjectsCard();
    renderTaskCard();
    renderGPA();
    renderHomeCalendarPreview();
})();