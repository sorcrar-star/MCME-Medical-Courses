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