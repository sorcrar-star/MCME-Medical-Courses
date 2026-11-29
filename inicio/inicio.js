/* ==========================================================================
   MCME Medical Courses - Controlador del Centro de Mando (Datos Reales)
   Archivo: inicio/inicio.js
   Versión: v0.6.1
   Propósito: Mostrar únicamente información real del usuario y del store
              compartido. Si aún no existe un módulo alimentador en código,
              muestra el mensaje guía técnico correspondiente.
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

    const streakDaysCount = document.getElementById("streakDaysCount");
    const streakTodayBadge = document.getElementById("streakTodayBadge");
    const streakLastAction = document.getElementById("streakLastAction");

    const taskSummaryBadge = document.getElementById("taskSummaryBadge");
    const taskDisclosureBody = document.getElementById("taskDisclosureBody");

    const subjectsSummaryBadge = document.getElementById("subjectsSummaryBadge");
    const subjectsDisclosureBody = document.getElementById("subjectsDisclosureBody");

    const gpaSummaryPill = document.getElementById("gpaSummaryPill");
    const gpaEmptyNotice = document.getElementById("gpaEmptyNotice");
    const gpaForm = document.getElementById("gpaForm");
    const gpaSubjectInput = document.getElementById("gpaSubjectInput");
    const gpaScoreInput = document.getElementById("gpaScoreInput");
    const gpaGradesList = document.getElementById("gpaGradesList");

    const notesSummaryBadge = document.getElementById("notesSummaryBadge");
    const notesDisclosureBody = document.getElementById("notesDisclosureBody");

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
     * Plantilla estándar para avisar qué parte del código debemos construir
     * para poblar un bloque con datos reales.
     */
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
       1. RACHA REAL POR USUARIO
       ========================================================================== */
    function getStreakState() {
        try {
            const raw = localStorage.getItem(STREAK_STORAGE_KEY + userKeySuffix);
            const parsed = raw ? JSON.parse(raw) : { count: 0, lastDate: null, lastAction: "" };
            if (parsed.lastDate && diffDays(parsed.lastDate, getTodayDateString()) > 1) {
                return { count: 0, lastDate: null, lastAction: "La racha anterior se reinició por inactividad." };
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
            state.lastAction = `Última actividad hoy: ${actionDescription}`;
        } else if (state.lastDate && diffDays(state.lastDate, today) === 1) {
            state.count += 1;
            state.lastDate = today;
            state.lastAction = `¡Día consecutivo sumado! (${actionDescription})`;
        } else {
            state.count = 1;
            state.lastDate = today;
            state.lastAction = `Actividad registrada hoy: ${actionDescription}`;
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
            streakTodayBadge.textContent = activeToday ? "✓ Racha activa hoy" : "Sin avance hoy";
        }
        if (streakLastAction && state.lastAction) {
            streakLastAction.textContent = state.lastAction;
        }
    }

    /* ==========================================================================
       2. CURSO ACTUAL REAL
       ========================================================================== */
    function renderCurrentCourse() {
        if (!currentCourseBody) return;
        const activeCourse = store ? store.getActiveCourseForStudent() : null;

        if (!activeCourse) {
            currentCourseBody.innerHTML = `
                <div>
                    <span class="dash-card__eyebrow">Curso en Progreso · Código vinculado: ${activeSession.courseCode || "N/A"}</span>
                    <h2 class="dash-card__title" style="margin-top: 6px;">Aún no hay un curso publicado</h2>
                </div>
                <div style="margin-top: 14px;">
                    ${buildDevPlaceholderHTML(
                        "el Curso Actual y su porcentaje de módulos",
                        "/cursos/crear-curso.html, /cursos/crear-modulo.html y /cursos/cursos.html"
                    )}
                </div>
            `;
            return;
        }

        const totalModules = Array.isArray(activeCourse.modules) ? activeCourse.modules.length : 0;
        const prog = store.getStudentProgressByEmail(activeSession.email);
        const completed = Math.min(prog.completedModules, totalModules);
        const percent = totalModules > 0 ? Math.round((completed / totalModules) * 100) : 0;

        currentCourseBody.innerHTML = `
            <div>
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

    /* ==========================================================================
       3. DESPLEGABLES: TAREA ACTUAL Y MATERIAS INSCRITAS
       ========================================================================== */
    function renderTaskDisclosure() {
        const currentTask = store ? store.getCurrentTask() : null;
        if (!currentTask) {
            if (taskSummaryBadge) taskSummaryBadge.textContent = "Pendiente en código";
            if (taskDisclosureBody) {
                taskDisclosureBody.innerHTML = buildDevPlaceholderHTML(
                    "la Tarea Actual asignada por el profesor",
                    "el publicador de tareas en /maestro/maestro.js y /cursos/crear-modulo.html"
                );
            }
            return;
        }

        if (taskSummaryBadge) taskSummaryBadge.textContent = "1 activa";
        if (taskDisclosureBody) {
            taskDisclosureBody.innerHTML = `
                <div class="task-clean">
                    <span class="task-clean__subject">${currentTask.subject}</span>
                    <h3 class="task-clean__title">${currentTask.title}</h3>
                    <p class="task-clean__due">${currentTask.dueLabel}</p>
                </div>
            `;
        }
    }

    function renderSubjectsDisclosure() {
        const courses = store ? store.getCourses() : [];
        if (courses.length === 0) {
            if (subjectsSummaryBadge) subjectsSummaryBadge.textContent = "0 materias";
            if (subjectsDisclosureBody) {
                subjectsDisclosureBody.innerHTML = buildDevPlaceholderHTML(
                    "el listado real de Tus Materias y calificaciones oficiales",
                    "/cursos/crear-curso.html y la vinculación por código de compra en base de datos"
                );
            }
            return;
        }

        if (subjectsSummaryBadge) subjectsSummaryBadge.textContent = `${courses.length} activas`;
        if (subjectsDisclosureBody) {
            subjectsDisclosureBody.innerHTML = `
                <ul class="subjects-list">
                    ${courses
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

    /* ==========================================================================
       4. DESPLEGABLE: PROMEDIO REAL DEL ALUMNO (Cero notas falsas pre-cargadas)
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
            if (gpaSummaryPill) gpaSummaryPill.textContent = "Sin calificaciones";
            if (gpaGradesList) gpaGradesList.innerHTML = "";
            if (gpaEmptyNotice) {
                gpaEmptyNotice.innerHTML = buildDevPlaceholderHTML(
                    "el Promedio Oficial automático",
                    "el sistema de evaluaciones/calificaciones docentes (o registra abajo tus notas manualmente)"
                );
            }
            return;
        }

        if (gpaEmptyNotice) gpaEmptyNotice.innerHTML = "";
        const avg = grades.reduce((acc, g) => acc + Number(g.score), 0) / grades.length;
        if (gpaSummaryPill) gpaSummaryPill.textContent = `Promedio: ${avg.toFixed(2)}`;

        if (gpaGradesList) {
            gpaGradesList.innerHTML = "";
            grades.forEach((item) => {
                const li = document.createElement("li");
                li.className = "gpa-grade-row";
                li.innerHTML = `
                    <span>${item.label} · <strong>${Number(item.score).toFixed(1)}</strong></span>
                    <button type="button" class="gpa-remove-btn" data-remove-grade="${item.id}" aria-label="Eliminar">✕</button>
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

    if (gpaForm) {
        gpaForm.addEventListener("submit", (event) => {
            event.preventDefault();
            const label = gpaSubjectInput ? gpaSubjectInput.value.trim() : "";
            const rawScore = gpaScoreInput ? parseFloat(gpaScoreInput.value) : NaN;

            if (!label || Number.isNaN(rawScore) || rawScore < 0 || rawScore > 10) {
                showToast("error", "Ingresa el nombre de la evaluación y una nota entre 0.0 y 10.0.");
                return;
            }

            const grades = getGrades();
            grades.push({ id: "g-" + Date.now(), label, score: Number(rawScore.toFixed(1)) });
            saveGrades(grades);
            renderGPA();

            gpaSubjectInput.value = "";
            gpaScoreInput.value = "";
            showToast("success", "Calificación registrada en tu promedio.");
        });
    }

    /* ==========================================================================
       5. APUNTES RÁPIDOS REALES DEL ALUMNO
       ========================================================================== */
    function getQuickNotes() {
        try {
            const raw = localStorage.getItem(QUICK_NOTES_STORAGE_KEY + userKeySuffix);
            const parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed : [];
        } catch (error) {
            return [];
        }
    }

    function renderNotesDisclosure() {
        const notes = getQuickNotes();
        if (notesSummaryBadge) {
            notesSummaryBadge.textContent = `${notes.length} ${notes.length === 1 ? "nota" : "notas"}`;
        }
        if (!notesDisclosureBody) return;

        if (notes.length === 0) {
            notesDisclosureBody.innerHTML = `
                <p class="streak-hint">Aún no has guardado apuntes rápidos con tu cuenta (${activeSession.email}).</p>
            `;
            return;
        }

        notesDisclosureBody.innerHTML = `
            <ul class="gpa-Grades-compact">
                ${notes
                    .map(
                        (n) => `
                    <li class="gpa-grade-row">
                        <span>${n.text}</span>
                        <span style="font-size: 0.74rem; color: var(--text-muted);">${n.dateLabel}</span>
                    </li>
                `
                    )
                    .join("")}
            </ul>
        `;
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
            renderNotesDisclosure();
            showToast("success", "Apunte real guardado y racha actualizada.");
        });
    }

    renderCurrentCourse();
    renderStreak();
    renderTaskDisclosure();
    renderSubjectsDisclosure();
    renderGPA();
    renderNotesDisclosure();
})();