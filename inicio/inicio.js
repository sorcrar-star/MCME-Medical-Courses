/* ==========================================================================
   MCME Medical Courses - Controlador Bento Interactivo (Inicio)
   Archivo: inicio/inicio.js
   Versión: v0.6.2
   Propósito: Alimentar las tarjetas Bento con información real manteniendo la
              vista limpia (mostrando resumen inmediato + botón "Ver más" para
              detalles adicionales) y avisos suaves de módulos pendientes.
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

    /**
     * Tarjeta suave estilo Apple/Google cuando un bloque aún espera que
     * construyamos su módulo alimentador en el código.
     */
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

    function getTodayDateString() {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, "0");
        const day = String(now.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
    }

    function diffDays(dateStrA, dateStrB) {
        const a = new Date(dateStrA + "T00:00:00");
        const b = new Date(dateStrB + "T00:00:00");
        return Math.round((b - a) / (1000 * 60 * 60 * 24));
    }

    /* ==========================================================================
       1. MOTOR DE RACHA DIARIA REAL
       ========================================================================== */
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

    /* ==========================================================================
       2. CURSO ACTUAL + APUNTES RÁPIDOS CON "VER MÁS"
       ========================================================================== */
    function renderCurrentCourse() {
        if (!currentCourseBody) return;
        const activeCourse = store ? store.getActiveCourseForStudent() : null;

        if (!activeCourse) {
            currentCourseBody.innerHTML = `
                <div style="margin-bottom: 14px;">
                    <span class="dash-card__eyebrow">Curso en Progreso · Código ${activeSession.courseCode || "Activo"}</span>
                    <h2 class="current-course__title">Tu próximo curso médico</h2>
                </div>
                ${buildSoftPendingBox("el Curso Actual y avance de módulos", "Creación de Curso y Módulos (/cursos/)")}
            `;
            return;
        }

        const totalModules = Array.isArray(activeCourse.modules) ? activeCourse.modules.length : 0;
        const prog = store.getStudentProgressByEmail(activeSession.email);
        const completed = Math.min(prog.completedModules, totalModules);
        const percent = totalModules > 0 ? Math.round((completed / totalModules) * 100) : 0;

        currentCourseBody.innerHTML = `
            <div style="margin-bottom: 14px;">
                <span class="dash-card__eyebrow">${activeCourse.specialty || "Curso Activo"}</span>
                <h2 class="current-course__title">${activeCourse.title}</h2>
            </div>
            <div class="course-progress-clean">
                <div class="course-progress-clean__stats">
                    <span class="course-metrics__modules">${completed} de ${totalModules} módulos completados</span>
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
                notes.length === 0
                    ? "Sin apuntes rápidos aún"
                    : `${notes.length} ${notes.length === 1 ? "apunte guardado" : "apuntes guardados"}`;
        }

        if (toggleNotesMoreBtn && notesMorePanel) {
            if (notes.length === 0) {
                toggleNotesMoreBtn.style.display = "none";
                notesMorePanel.classList.remove("is-expanded");
            } else {
                toggleNotesMoreBtn.style.display = "inline-flex";
                notesMorePanel.innerHTML = `
                    <ul class="gpa-Grades-compact">
                        ${notes
                            .map(
                                (n) => `
                            <li class="gpa-grade-row">
                                <span>${n.text}</span>
                                <span style="font-size: 0.72rem; color: var(--text-muted);">${n.dateLabel}</span>
                            </li>
                        `
                            )
                            .join("")}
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
            notes.unshift({
                id: "note-" + Date.now(),
                text: noteText,
                dateLabel: new Date().toLocaleDateString("es-MX")
            });
            localStorage.setItem(QUICK_NOTES_STORAGE_KEY + userKeySuffix, JSON.stringify(notes));

            quickNoteInput.value = "";
            registerStudyActivity("Apunte rápido guardado");
            renderQuickNotes();
            showToast("success", "Apunte guardado y racha actualizada.");
        });
    }

    /* ==========================================================================
       3. TUS MATERIAS (Muestra máximo 2 y botón "Ver más" si hay más)
       ========================================================================== */
    function renderSubjectsCard() {
        if (!subjectsVisibleArea) return;
        const courses = store ? store.getCourses() : [];

        if (courses.length === 0) {
            if (subjectsSeeMoreBtn) subjectsSeeMoreBtn.style.display = "none";
            subjectsVisibleArea.innerHTML = buildSoftPendingBox(
                "Tus Materias inscritas",
                "Creación de Curso (/cursos/crear-curso.html)"
            );
            return;
        }

        const primaryItems = courses.slice(0, 2);
        const extraItems = courses.slice(2);

        subjectsVisibleArea.innerHTML = `
            <ul class="subjects-list">
                ${primaryItems
                    .map(
                        (c) => `
                    <li class="subject-item">
                        <div>
                            <span class="subject-item__name">${c.title}</span>
                            <span class="subject-item__prof">${c.instructor || "Cátedra MCME"}</span>
                        </div>
                        <span class="subject-item__grade">${c.specialty || "Activa"}</span>
                    </li>
                `
                    )
                    .join("")}
            </ul>
        `;

        if (extraItems.length > 0 && subjectsSeeMoreBtn && subjectsMorePanel) {
            subjectsSeeMoreBtn.style.display = "inline-flex";
            subjectsSeeMoreBtn.textContent = `Ver ${extraItems.length} más ▾`;
            subjectsMorePanel.innerHTML = `
                <ul class="subjects-list">
                    ${extraItems
                        .map(
                            (c) => `
                        <li class="subject-item">
                            <div>
                                <span class="subject-item__name">${c.title}</span>
                                <span class="subject-item__prof">${c.instructor || "Cátedra MCME"}</span>
                            </div>
                            <span class="subject-item__grade">${c.specialty || "Activa"}</span>
                        </li>
                    `
                        )
                        .join("")}
                </ul>
            `;
        }
    }

    if (subjectsSeeMoreBtn && subjectsMorePanel) {
        subjectsSeeMoreBtn.addEventListener("click", () => {
            const expanded = subjectsMorePanel.classList.toggle("is-expanded");
            subjectsSeeMoreBtn.textContent = expanded ? "Ver menos ▴" : "Ver más ▾";
        });
    }

    /* ==========================================================================
       4. TAREA ACTUAL
       ========================================================================== */
    function renderTaskCard() {
        if (!taskCardBody) return;
        const currentTask = store ? store.getCurrentTask() : null;

        if (!currentTask) {
            taskCardBody.innerHTML = buildSoftPendingBox(
                "la Tarea Actual",
                "Asignación de Tareas en Módulos (/cursos/crear-modulo.html)"
            );
            return;
        }

        taskCardBody.innerHTML = `
            <div class="soft-pending-box">
                <span class="soft-pending-box__route">${currentTask.subject}</span>
                <span class="soft-pending-box__title">${currentTask.title}</span>
                <p class="soft-pending-box__note">${currentTask.dueLabel}</p>
            </div>
        `;
    }

    /* ==========================================================================
       5. PROMEDIO ACTUAL CON DESPLEGABLE INTERNO "+ EVALUAR / VER MÁS"
       ========================================================================== */
    function getGrades() {
        try {
            const raw = localStorage.getItem(GPA_STORAGE_KEY + userKeySuffix);
            const parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed : [];
        } catch (error) {
            return [];
        }
    }

    function saveGrades(list) {
        localStorage.setItem(GPA_STORAGE_KEY + userKeySuffix, JSON.stringify(list));
    }

    function renderGPA() {
        const grades = getGrades();

        if (grades.length === 0) {
            if (gpaValue) gpaValue.textContent = "—";
            if (gpaCountLabel) gpaCountLabel.textContent = "Escala 0 – 10";
            if (gpaGradesList) gpaGradesList.innerHTML = "";
            if (gpaTopPreview) {
                gpaTopPreview.innerHTML = `
                    <p class="streak-hint">
                        Pulsa <strong>+ Evaluar</strong> arriba para simular tu promedio (o conecta calificaciones docentes en el código).
                    </p>
                `;
            }
            return;
        }

        const avg = grades.reduce((acc, g) => acc + Number(g.score), 0) / grades.length;
        if (gpaValue) gpaValue.textContent = avg.toFixed(2);
        if (gpaCountLabel) {
            gpaCountLabel.textContent = `${grades.length} ${grades.length === 1 ? "evaluación" : "evaluaciones"}`;
        }

        const latest = grades[grades.length - 1];
        if (gpaTopPreview) {
            gpaTopPreview.innerHTML = `
                <div class="gpa-grade-row">
                    <span>Última: ${latest.label}</span>
                    <strong>${Number(latest.score).toFixed(1)}</strong>
                </div>
            `;
        }

        if (gpaGradesList) {
            gpaGradesList.innerHTML = "";
            grades.forEach((item) => {
                const li = document.createElement("li");
                li.className = "gpa-grade-row";
                li.innerHTML = `
                    <span>${item.label} · <strong>${Number(item.score).toFixed(1)}</strong></span>
                    <button type="button" class="gpa-remove-btn" data-remove-grade="${item.id}" aria-label="Quitar">✕</button>
                `;
                gpaGradesList.appendChild(li);
            });

            gpaGradesList.querySelectorAll("[data-remove-grade]").forEach((btn) => {
                btn.addEventListener("click", () => {
                    const id = btn.getAttribute("data-remove-grade");
                    saveGrades(getGrades().filter((g) => g.id !== id));
                    renderGPA();
                });
            });
        }
    }

    if (toggleGpaMoreBtn && gpaMorePanel) {
        toggleGpaMoreBtn.addEventListener("click", () => {
            const expanded = gpaMorePanel.classList.toggle("is-expanded");
            toggleGpaMoreBtn.textContent = expanded ? "Ocultar ▴" : "+ Evaluar ▾";
            if (expanded && gpaSubjectInput) gpaSubjectInput.focus();
        });
    }

    if (gpaForm) {
        gpaForm.addEventListener("submit", (event) => {
            event.preventDefault();
            const label = gpaSubjectInput ? gpaSubjectInput.value.trim() : "";
            const rawScore = gpaScoreInput ? parseFloat(gpaScoreInput.value) : NaN;

            if (!label || Number.isNaN(rawScore) || rawScore < 0 || rawScore > 10) {
                showToast("error", "Ingresa el nombre y una calificación entre 0.0 y 10.0.");
                return;
            }

            const grades = getGrades();
            grades.push({ id: "g-" + Date.now(), label, score: Number(rawScore.toFixed(1)) });
            saveGrades(grades);
            renderGPA();

            gpaSubjectInput.value = "";
            gpaScoreInput.value = "";
            showToast("success", "Promedio actualizado.");
        });
    }

    renderCurrentCourse();
    renderQuickNotes();
    renderStreak();
    renderSubjectsCard();
    renderTaskCard();
    renderGPA();
})();