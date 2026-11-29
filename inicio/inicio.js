/* ==========================================================================
   MCME Medical Courses - Controlador del Centro de Mando (Inicio)
   Archivo: inicio/inicio.js
   Propósito: Gestionar el Curso Actual (porcentaje y módulos), el Motor de
              Racha Diaria, Materias inscritas, Tarea actual, Calculadora de
              Promedio y navegación preparada hacia futuros módulos.
   ========================================================================== */

(function initDashboardModule() {
    // Claves de almacenamiento local (Fase 1 - listas para migrar a DB en Fase 2)
    const SESSION_STORAGE_KEY = "mcme_active_session_v1";
    const CURRENT_COURSE_STORAGE_KEY = "mcme_current_course_state_v1";
    const STREAK_STORAGE_KEY = "mcme_study_streak_v1";
    const TASK_STORAGE_KEY = "mcme_current_task_v1";
    const GPA_STORAGE_KEY = "mcme_student_gpa_v1";
    const QUICK_NOTES_STORAGE_KEY = "mcme_quick_notes_v1";

    // Datos base iniciales para demostración realista
    const DEFAULT_COURSE = {
        specialty: "Curso en progreso · Cardiología",
        title: "Electrocardiografía Clínica e Interpretación Crítica",
        totalModules: 6,
        completedModules: 2,
        moduleNames: [
            "Módulo 1 — Bases electrofisiológicas y derivaciones",
            "Módulo 2 — Ritmo sinusal, frecuencia y cálculo de eje",
            "Módulo 3 — Síndromes Coronarios Agudos y lesión del ST",
            "Módulo 4 — Bloqueos auriculoventriculares y de rama",
            "Módulo 5 — Taquiarritmias supraventriculares y ventriculares",
            "Módulo 6 — Integración clínica de casos complejos"
        ]
    };

    const ENROLLED_SUBJECTS = [
        { name: "Cardiología Clínica", professor: "Dr. R. Méndez", grade: "9.4" },
        { name: "Farmacología Aplicada", professor: "Dra. L. Villalobos", grade: "8.9" },
        { name: "Medicina de Urgencias", professor: "Dr. A. Navarro", grade: "9.6" },
        { name: "Fisiopatología Sistémica", professor: "Dra. C. Ortega", grade: "9.1" }
    ];

    const DEFAULT_GRADES = [
        { id: "g1", label: "Cardiología (Parcial 1)", score: 9.4 },
        { id: "g2", label: "Farmacología (Parcial 1)", score: 8.9 },
        { id: "g3", label: "Urgencias (Caso Clínico)", score: 9.6 },
        { id: "g4", label: "Fisiopatología (Examen)", score: 9.1 }
    ];

    /**
     * Obtiene la sesión activa o redirige al login si no ha iniciado sesión.
     */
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

    // Referencias del DOM
    const sidebarStudentName = document.getElementById("sidebarStudentName");
    const sidebarStudentEmail = document.getElementById("sidebarStudentEmail");
    const welcomeHeaderTitle = document.getElementById("welcomeHeaderTitle");
    const logoutBtn = document.getElementById("logoutBtn");
    const hubToast = document.getElementById("hubToast");

    const appSidebar = document.getElementById("appSidebar");
    const sidebarOverlay = document.getElementById("sidebarOverlay");
    const mobileMenuBtn = document.getElementById("mobileMenuBtn");
    const futureLinks = document.querySelectorAll("[data-future-route]");

    const currentCourseSpecialty = document.getElementById("currentCourseSpecialty");
    const currentCourseTitle = document.getElementById("currentCourseTitle");
    const currentCourseNextStep = document.getElementById("currentCourseNextStep");
    const courseModulesCounter = document.getElementById("courseModulesCounter");
    const coursePercentCounter = document.getElementById("coursePercentCounter");
    const courseProgressBar = document.getElementById("courseProgressBar");
    const completeModuleBtn = document.getElementById("completeModuleBtn");
    const resetModulesBtn = document.getElementById("resetModulesBtn");

    const quickNoteForm = document.getElementById("quickNoteForm");
    const quickNoteInput = document.getElementById("quickNoteInput");

    const streakDaysCount = document.getElementById("streakDaysCount");
    const streakTodayBadge = document.getElementById("streakTodayBadge");
    const streakLastAction = document.getElementById("streakLastAction");

    const subjectsList = document.getElementById("subjectsList");
    const toggleTaskBtn = document.getElementById("toggleTaskBtn");
    const currentTaskDue = document.getElementById("currentTaskDue");

    const gpaValue = document.getElementById("gpaValue");
    const gpaForm = document.getElementById("gpaForm");
    const gpaSubjectInput = document.getElementById("gpaSubjectInput");
    const gpaScoreInput = document.getElementById("gpaScoreInput");
    const gpaGradesList = document.getElementById("gpaGradesList");

    let toastTimer = null;

    /**
     * Muestra una notificación limpia en la parte superior del panel.
     * @param {"info"|"success"|"error"} type
     * @param {string} message
     */
    function showToast(type, message) {
        if (!hubToast) return;
        hubToast.className = `alert-banner hub-toast is-visible alert-banner--${type}`;
        hubToast.textContent = message;

        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            hubToast.className = "alert-banner hub-toast";
        }, 4200);
    }

    /**
     * Devuelve la fecha local de hoy en formato YYYY-MM-DD para controlar la racha.
     * @returns {string}
     */
    function getTodayDateString() {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, "0");
        const day = String(now.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
    }

    /**
     * Calcula la diferencia en días calendario entre dos fechas YYYY-MM-DD.
     */
    function diffDays(dateStrA, dateStrB) {
        const a = new Date(dateStrA + "T00:00:00");
        const b = new Date(dateStrB + "T00:00:00");
        const msPerDay = 1000 * 60 * 60 * 24;
        return Math.round((b - a) / msPerDay);
    }

    /* ==========================================================================
       1. MOTOR DE RACHA DIARIA (STREAK ENGINE)
       ========================================================================== */
    function getStreakState() {
        try {
            const raw = localStorage.getItem(STREAK_STORAGE_KEY);
            const parsed = raw ? JSON.parse(raw) : { count: 0, lastDate: null, lastAction: "" };

            // Si dejó pasar más de 1 día sin actividad, la racha se reinicia a 0
            if (parsed.lastDate) {
                const gap = diffDays(parsed.lastDate, getTodayDateString());
                if (gap > 1) {
                    return { count: 0, lastDate: null, lastAction: "Tu racha anterior expiró por inactividad." };
                }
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
            // Ya había sumado racha hoy; solo actualizamos su última acción
            state.lastAction = `Último avance hoy: ${actionDescription}`;
        } else if (state.lastDate && diffDays(state.lastDate, today) === 1) {
            // Día consecutivo perfecto
            state.count += 1;
            state.lastDate = today;
            state.lastAction = `¡Racha incrementada hoy! (${actionDescription})`;
        } else {
            // Primer día de racha nueva
            state.count = 1;
            state.lastDate = today;
            state.lastAction = `¡Iniciaste racha hoy! (${actionDescription})`;
        }

        localStorage.setItem(STREAK_STORAGE_KEY, JSON.stringify(state));
        renderStreak();
    }

    function renderStreak() {
        const state = getStreakState();
        const today = getTodayDateString();
        const activeToday = state.lastDate === today;

        if (streakDaysCount) {
            streakDaysCount.textContent = String(state.count);
        }

        if (streakTodayBadge) {
            streakTodayBadge.className = activeToday
                ? "streak-status-pill streak-status-pill--active"
                : "streak-status-pill streak-status-pill--pending";
            streakTodayBadge.textContent = activeToday
                ? "✓ Racha asegurada hoy"
                : "Pendiente de registrar avance hoy";
        }

        if (streakLastAction && state.lastAction) {
            streakLastAction.textContent = state.lastAction;
        }
    }

    /* ==========================================================================
       2. CURSO ACTUAL (PORCENTAJE Y MÓDULOS COMPLETADOS)
       ========================================================================== */
    function getCourseState() {
        try {
            const raw = localStorage.getItem(CURRENT_COURSE_STORAGE_KEY);
            return raw ? JSON.parse(raw) : { ...DEFAULT_COURSE };
        } catch (error) {
            return { ...DEFAULT_COURSE };
        }
    }

    function saveCourseState(state) {
        localStorage.setItem(CURRENT_COURSE_STORAGE_KEY, JSON.stringify(state));
    }

    function renderCurrentCourse() {
        const course = getCourseState();
        const percent = Math.round((course.completedModules / course.totalModules) * 100);

        if (currentCourseSpecialty) currentCourseSpecialty.textContent = course.specialty;
        if (currentCourseTitle) currentCourseTitle.textContent = course.title;

        if (courseModulesCounter) {
            courseModulesCounter.textContent = `${course.completedModules} de ${course.totalModules} módulos completados`;
        }
        if (coursePercentCounter) {
            coursePercentCounter.textContent = `${percent}%`;
        }
        if (courseProgressBar) {
            courseProgressBar.style.width = `${percent}%`;
        }

        if (currentCourseNextStep) {
            if (course.completedModules >= course.totalModules) {
                currentCourseNextStep.textContent =
                    "🎉 ¡Felicidades! Has completado todos los módulos de este curso.";
                if (completeModuleBtn) completeModuleBtn.disabled = true;
            } else {
                const nextModuleTitle = course.moduleNames[course.completedModules];
                currentCourseNextStep.textContent = `Siguiente módulo: ${nextModuleTitle}`;
                if (completeModuleBtn) completeModuleBtn.disabled = false;
            }
        }
    }

    if (completeModuleBtn) {
        completeModuleBtn.addEventListener("click", () => {
            const course = getCourseState();
            if (course.completedModules < course.totalModules) {
                course.completedModules += 1;
                saveCourseState(course);
                renderCurrentCourse();
                registerStudyActivity(`Módulo ${course.completedModules} completado`);
                showToast("success", `Avance guardado: llevas ${course.completedModules} de ${course.totalModules} módulos.`);
            }
        });
    }

    if (resetModulesBtn) {
        resetModulesBtn.addEventListener("click", () => {
            saveCourseState({ ...DEFAULT_COURSE, completedModules: 0 });
            renderCurrentCourse();
            showToast("info", "Progreso de demostración reiniciado a 0 módulos.");
        });
    }

    // Nota rápida de estudio (suma racha)
    if (quickNoteForm && quickNoteInput) {
        quickNoteForm.addEventListener("submit", (event) => {
            event.preventDefault();
            const noteText = quickNoteInput.value.trim();
            if (!noteText) return;

            const existingNotes = JSON.parse(localStorage.getItem(QUICK_NOTES_STORAGE_KEY) || "[]");
            existingNotes.unshift({ text: noteText, createdAt: new Date().toISOString() });
            localStorage.setItem(QUICK_NOTES_STORAGE_KEY, JSON.stringify(existingNotes));

            quickNoteInput.value = "";
            registerStudyActivity("Nota de estudio registrada");
            showToast("success", "Nota guardada y actividad registrada en tu racha diaria.");
        });
    }

    /* ==========================================================================
       3. MATERIAS ACTIVAS Y TAREA ACTUAL
       ========================================================================== */
    function renderSubjects() {
        if (!subjectsList) return;
        subjectsList.innerHTML = "";
        ENROLLED_SUBJECTS.forEach((subj) => {
            const li = document.createElement("li");
            li.className = "subject-item";
            li.innerHTML = `
                <div>
                    <span class="subject-item__name">${subj.name}</span>
                    <span class="subject-item__prof">${subj.professor}</span>
                </div>
                <span class="subject-item__grade">${subj.grade}</span>
            `;
            subjectsList.appendChild(li);
        });
    }

    function getTaskCompleted() {
        return localStorage.getItem(TASK_STORAGE_KEY) === "completed";
    }

    function renderTask() {
        const isDone = getTaskCompleted();
        if (currentTaskDue) {
            currentTaskDue.textContent = isDone
                ? "Estado: ✓ Entregada a tiempo"
                : "Fecha límite: Viernes 23:59 hrs · Pendiente";
        }
        if (toggleTaskBtn) {
            toggleTaskBtn.textContent = isDone
                ? "Marcar como pendiente"
                : "Marcar tarea como entregada";
        }
    }

    if (toggleTaskBtn) {
        toggleTaskBtn.addEventListener("click", () => {
            const nextDone = !getTaskCompleted();
            localStorage.setItem(TASK_STORAGE_KEY, nextDone ? "completed" : "pending");
            renderTask();

            if (nextDone) {
                registerStudyActivity("Tarea clínica entregada");
                showToast("success", "¡Tarea marcada como entregada! Se registró tu actividad de hoy.");
            }
        });
    }

    /* ==========================================================================
       4. HERRAMIENTA CALCULADORA DE PROMEDIO ACTUAL
       ========================================================================== */
    function getGrades() {
        try {
            const raw = localStorage.getItem(GPA_STORAGE_KEY);
            const parsed = raw ? JSON.parse(raw) : DEFAULT_GRADES;
            return Array.isArray(parsed) ? parsed : DEFAULT_GRADES;
        } catch (error) {
            return [...DEFAULT_GRADES];
        }
    }

    function saveGrades(list) {
        localStorage.setItem(GPA_STORAGE_KEY, JSON.stringify(list));
    }

    function renderGPA() {
        const grades = getGrades();
        if (gpaGradesList) {
            gpaGradesList.innerHTML = "";
            grades.forEach((item) => {
                const li = document.createElement("li");
                li.className = "gpa-grade-row";
                li.innerHTML = `
                    <span>${item.label}: <strong>${Number(item.score).toFixed(1)}</strong></span>
                    <button type="button" class="gpa-remove-btn" data-remove-grade="${item.id}" aria-label="Eliminar calificación">✕</button>
                `;
                gpaGradesList.appendChild(li);
            });

            gpaGradesList.querySelectorAll("[data-remove-grade]").forEach((btn) => {
                btn.addEventListener("click", () => {
                    const id = btn.getAttribute("data-remove-grade");
                    const updated = getGrades().filter((g) => g.id !== id);
                    saveGrades(updated);
                    renderGPA();
                });
            });
        }

        if (gpaValue) {
            if (grades.length === 0) {
                gpaValue.textContent = "0.0";
            } else {
                const sum = grades.reduce((acc, g) => acc + Number(g.score), 0);
                const avg = sum / grades.length;
                gpaValue.textContent = avg.toFixed(2);
            }
        }
    }

    if (gpaForm) {
        gpaForm.addEventListener("submit", (event) => {
            event.preventDefault();
            const label = gpaSubjectInput ? gpaSubjectInput.value.trim() : "";
            const rawScore = gpaScoreInput ? parseFloat(gpaScoreInput.value) : NaN;

            if (!label || Number.isNaN(rawScore) || rawScore < 0 || rawScore > 10) {
                showToast("error", "Ingresa un nombre y una calificación válida entre 0.0 y 10.0.");
                return;
            }

            const grades = getGrades();
            grades.push({
                id: "g-" + Date.now(),
                label,
                score: Number(rawScore.toFixed(1))
            });
            saveGrades(grades);
            renderGPA();

            gpaSubjectInput.value = "";
            gpaScoreInput.value = "";
            showToast("info", "Promedio actualizado con la nueva calificación.");
        });
    }

    /* ==========================================================================
       5. PERFIL, SIDEBAR MÓVIL Y NAVEGACIÓN A FUTUROS MÓDULOS
       ========================================================================== */
    if (sidebarStudentName) sidebarStudentName.textContent = activeSession.names || "Alumno MCME";
    if (sidebarStudentEmail) sidebarStudentEmail.textContent = activeSession.email || "";
    if (welcomeHeaderTitle) {
        welcomeHeaderTitle.textContent = `Bienvenido, ${activeSession.names || "Estudiante"}`;
    }

    if (logoutBtn) {
        logoutBtn.addEventListener("click", () => {
            localStorage.removeItem(SESSION_STORAGE_KEY);
            window.location.href = "../login/login.html";
        });
    }

    // Menú lateral en móvil
    function closeMobileSidebar() {
        if (appSidebar) appSidebar.classList.remove("is-open");
        if (sidebarOverlay) sidebarOverlay.classList.remove("is-visible");
    }

    if (mobileMenuBtn && appSidebar && sidebarOverlay) {
        mobileMenuBtn.addEventListener("click", () => {
            appSidebar.classList.toggle("is-open");
            sidebarOverlay.classList.toggle("is-visible");
        });
        sidebarOverlay.addEventListener("click", closeMobileSidebar);
    }

    // Enlaces preparados para las páginas que iremos creando paso a paso
    futureLinks.forEach((btn) => {
        btn.addEventListener("click", () => {
            const moduleName = btn.getAttribute("data-module-name");
            const futureRoute = btn.getAttribute("data-future-route");
            closeMobileSidebar();
            showToast(
                "info",
                `Módulo "${moduleName}" listo en arquitectura (${futureRoute}). Lo construiremos en su propia carpeta cuando me indiques.`
            );
        });
    });

    // Inicialización general de la vista
    renderCurrentCourse();
    renderStreak();
    renderSubjects();
    renderTask();
    renderGPA();
})();