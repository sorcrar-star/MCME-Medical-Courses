/* ==========================================================================
   MCME Medical Courses - Controlador del Hub Principal
   Archivo: inicio/inicio.js
   Propósito: Proteger acceso mediante sesión activa, renderizar catálogo en
              carrusel, filtrar cursos y operar el aula virtual con progreso
              y apuntes locales (listos para sincronizar con Backend en Fase 2).
   ========================================================================== */

(function initHubModule() {
    const SESSION_STORAGE_KEY = "mcme_active_session_v1";
    const PROGRESS_STORAGE_KEY = "mcme_course_progress_v1";
    const NOTES_STORAGE_KEY = "mcme_student_notes_v1";

    // Catálogo base de cursos médicos (en Fase 2 vendrá desde base de datos/API)
    const COURSES_CATALOG = [
        {
            id: "crs-cardio-01",
            specialty: "Cardiología",
            title: "Electrocardiografía Clínica Esencial",
            description: "Interpretación sistemática del ritmo, eje eléctrico, isquemia y arritmias frecuentes.",
            duration: "8h 30m",
            lessons: [
                {
                    id: "les-c1",
                    title: "1. Anatomía eléctrica y ondas normales",
                    summary: "Fundamentos de despolarización y repolarización auricular y ventricular en 12 derivaciones.",
                    keyPoint: "Verifica siempre frecuencia, ritmo, eje y segmentos ST-T antes de emitir una impresión diagnóstica."
                },
                {
                    id: "les-c2",
                    title: "2. Identificación de isquemia y lesión miocárdica",
                    summary: "Criterios clave de supradesnivel e infradesnivel del ST y cambios recíprocos.",
                    keyPoint: "Correlaciona los hallazgos electrocardiográficos con la clínica del paciente y biomarcadores."
                },
                {
                    id: "les-c3",
                    title: "3. Enfoque práctico ante taquiarritmias",
                    summary: "Diferenciación entre complejos angostos y anchos con estabilidad o inestabilidad hemodinámica.",
                    keyPoint: "La estabilidad hemodinámica define la prioridad terapéutica inmediata."
                }
            ]
        },
        {
            id: "crs-urgencias-02",
            specialty: "Urgencias",
            title: "Abordaje Inicial en Urgencias Médicas",
            description: "Evaluación primaria ABCDE, estabilización inicial y toma de decisiones críticas.",
            duration: "10h 00m",
            lessons: [
                {
                    id: "les-u1",
                    title: "1. Evaluación primaria ABCDE",
                    summary: "Secuencia estructurada para detectar y tratar amenazas inminentes para la vida.",
                    keyPoint: "No avances al siguiente paso sin asegurar y corregir el compromiso detectado previamente."
                },
                {
                    id: "les-u2",
                    title: "2. Reconocimiento temprano del choque",
                    summary: "Perfusión tisular, lactato, presión de pulso y tipos principales de choque.",
                    keyPoint: "El choque es una falla en el aporte/utilización de oxígeno a nivel celular, no solo hipotensión tardía."
                }
            ]
        },
        {
            id: "crs-interna-03",
            specialty: "Medicina Interna",
            title: "Trastornos Ácido-Base y Electrolitos",
            description: "Resolución metódica de gasometrías arteriales, brecha aniónica y desequilibrios hidroelectrolíticos.",
            duration: "7h 15m",
            lessons: [
                {
                    id: "les-m1",
                    title: "1. Lectura ordenada de gasometría arterial",
                    summary: "Paso a paso para determinar acidemia/alcalemia, componente primario y compensación.",
                    keyPoint: "Comprueba siempre si la compensación es apropiada para detectar trastornos mixtos."
                },
                {
                    id: "les-m2",
                    title: "2. Sodio, potasio y reposición segura",
                    summary: "Evaluación de osmolaridad, hipo/hipernatremia y riesgos eléctricos del potasio.",
                    keyPoint: "Evita correcciones rápidas no controladas en trastornos crónicos para prevenir complicaciones neurológicas."
                }
            ]
        },
        {
            id: "crs-farma-04",
            specialty: "Farmacología",
            title: "Farmacología Clínica Aplicada",
            description: "Mecanismos de acción, interacciones relevantes y ajuste posológico en práctica médica.",
            duration: "6h 45m",
            lessons: [
                {
                    id: "les-f1",
                    title: "1. Farmacocinética en insuficiencia renal y hepática",
                    summary: "Depuración, volumen de distribución y precauciones al prescribir fármacos de eliminación renal.",
                    keyPoint: "Revisa función renal y posible nefrotoxicidad antes de indicar esquemas prolongados."
                }
            ]
        }
    ];

    /**
     * Lee la sesión activa desde localStorage.
     * @returns {Object|null}
     */
    function getActiveSession() {
        try {
            const raw = localStorage.getItem(SESSION_STORAGE_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch (error) {
            console.error("MCME Hub: Error leyendo sesión.", error);
            return null;
        }
    }

    // Guardia de acceso: si no hay sesión activa, redirige al login encapsulado en /login/
    const activeSession = getActiveSession();
    if (!activeSession) {
        window.location.replace("../login/login.html");
        return;
    }

    // Referencias del DOM
    const studentBadgeName = document.getElementById("studentBadgeName");
    const heroGreeting = document.getElementById("heroGreeting");
    const heroCourseCode = document.getElementById("heroCourseCode");
    const heroEmail = document.getElementById("heroEmail");
    const overallProgressText = document.getElementById("overallProgressText");
    const overallProgressBar = document.getElementById("overallProgressBar");
    const logoutBtn = document.getElementById("logoutBtn");

    const searchInput = document.getElementById("courseSearchInput");
    const filterButtons = document.querySelectorAll(".filter-chip");
    const carouselTrack = document.getElementById("coursesCarouselTrack");
    const prevBtn = document.getElementById("carouselPrevBtn");
    const nextBtn = document.getElementById("carouselNextBtn");

    const activeCourseBadge = document.getElementById("activeCourseBadge");
    const lessonListEl = document.getElementById("lessonList");
    const lessonTitleEl = document.getElementById("lessonTitle");
    const lessonSummaryEl = document.getElementById("lessonSummary");
    const lessonKeyPointEl = document.getElementById("lessonKeyPoint");
    const toggleLessonCompleteBtn = document.getElementById("toggleLessonCompleteBtn");
    const lessonStatusLabel = document.getElementById("lessonStatusLabel");
    const notesTextarea = document.getElementById("lessonNotesTextarea");
    const saveNotesBtn = document.getElementById("saveNotesBtn");
    const notesSavedFeedback = document.getElementById("notesSavedFeedback");

    let selectedSpecialty = "all";
    let searchQuery = "";
    let currentCourse = COURSES_CATALOG[0];
    let currentLesson = COURSES_CATALOG[0].lessons[0];

    /**
     * Obtiene el arreglo de IDs de lecciones completadas.
     * @returns {Array<string>}
     */
    function getCompletedLessons() {
        try {
            const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
            const parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed : [];
        } catch (error) {
            return [];
        }
    }

    /**
     * Guarda la lista de lecciones completadas.
     * @param {Array<string>} ids
     */
    function saveCompletedLessons(ids) {
        localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(ids));
    }

    /**
     * Obtiene el mapa de notas por lección.
     * @returns {Object}
     */
    function getNotesMap() {
        try {
            const raw = localStorage.getItem(NOTES_STORAGE_KEY);
            return raw ? JSON.parse(raw) : {};
        } catch (error) {
            return {};
        }
    }

    /**
     * Guarda el mapa de notas.
     * @param {Object} map
     */
    function saveNotesMap(map) {
        localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(map));
    }

    /**
     * Calcula y actualiza el porcentaje total de progreso del estudiante.
     */
    function updateOverallProgress() {
        const totalLessons = COURSES_CATALOG.reduce((acc, course) => acc + course.lessons.length, 0);
        const completed = getCompletedLessons();
        const validCompletedCount = completed.filter((id) =>
            COURSES_CATALOG.some((c) => c.lessons.some((l) => l.id === id))
        ).length;

        const percent = totalLessons > 0 ? Math.round((validCompletedCount / totalLessons) * 100) : 0;

        if (overallProgressText) {
            overallProgressText.textContent = `${percent}%`;
        }
        if (overallProgressBar) {
            overallProgressBar.style.width = `${percent}%`;
        }
    }

    /**
     * Renderiza las tarjetas de cursos filtradas dentro del carrusel.
     */
    function renderCoursesCarousel() {
        if (!carouselTrack) return;

        const filtered = COURSES_CATALOG.filter((course) => {
            const matchesSpecialty =
                selectedSpecialty === "all" || course.specialty === selectedSpecialty;
            const text = `${course.title} ${course.specialty} ${course.description}`.toLowerCase();
            const matchesSearch = !searchQuery || text.includes(searchQuery.toLowerCase());
            return matchesSpecialty && matchesSearch;
        });

        carouselTrack.innerHTML = "";

        if (filtered.length === 0) {
            carouselTrack.innerHTML =
                '<div class="course-card"><p class="course-card__desc">No se encontraron cursos con ese filtro.</p></div>';
            return;
        }

        filtered.forEach((course) => {
            const slide = document.createElement("article");
            slide.className = "mcme-carousel__slide course-card";
            slide.innerHTML = `
                <div>
                    <span class="course-card__specialty">${course.specialty}</span>
                    <h3 class="course-card__title">${course.title}</h3>
                    <p class="course-card__desc">${course.description}</p>
                </div>
                <div class="course-card__footer">
                    <span>${course.lessons.length} lecciones · ${course.duration}</span>
                    <button type="button" class="btn btn--primary btn--sm" data-open-course="${course.id}">
                        Abrir curso
                    </button>
                </div>
            `;

            const openBtn = slide.querySelector("[data-open-course]");
            if (openBtn) {
                openBtn.addEventListener("click", () => {
                    selectCourse(course.id);
                    const classroomEl = document.getElementById("classroomSection");
                    if (classroomEl) {
                        classroomEl.scrollIntoView({ behavior: "smooth" });
                    }
                });
            }

            carouselTrack.appendChild(slide);
        });
    }

    /**
     * Selecciona un curso y carga su primera lección en el aula virtual.
     * @param {string} courseId
     */
    function selectCourse(courseId) {
        const found = COURSES_CATALOG.find((c) => c.id === courseId) || COURSES_CATALOG[0];
        currentCourse = found;
        currentLesson = found.lessons[0];

        if (activeCourseBadge) {
            activeCourseBadge.textContent = `${found.specialty} · ${found.title}`;
        }

        renderLessonsList();
        renderCurrentLesson();
    }

    /**
     * Renderiza el temario de lecciones del curso activo.
     */
    function renderLessonsList() {
        if (!lessonListEl || !currentCourse) return;
        const completed = getCompletedLessons();
        lessonListEl.innerHTML = "";

        currentCourse.lessons.forEach((lesson) => {
            const isCompleted = completed.includes(lesson.id);
            const isSelected = currentLesson && currentLesson.id === lesson.id;

            const li = document.createElement("li");
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `lesson-item ${isSelected ? "is-selected" : ""}`;
            btn.innerHTML = `
                <span>${lesson.title}</span>
                <span class="lesson-item__status">${isCompleted ? "✓ Completada" : "Pendiente"}</span>
            `;

            btn.addEventListener("click", () => {
                currentLesson = lesson;
                renderLessonsList();
                renderCurrentLesson();
            });

            li.appendChild(btn);
            lessonListEl.appendChild(li);
        });
    }

    /**
     * Muestra los detalles, estado y apuntes de la lección seleccionada.
     */
    function renderCurrentLesson() {
        if (!currentLesson) return;

        const completed = getCompletedLessons();
        const isCompleted = completed.includes(currentLesson.id);
        const notesMap = getNotesMap();

        if (lessonTitleEl) lessonTitleEl.textContent = currentLesson.title;
        if (lessonSummaryEl) lessonSummaryEl.textContent = currentLesson.summary;
        if (lessonKeyPointEl) lessonKeyPointEl.textContent = currentLesson.keyPoint;

        if (lessonStatusLabel) {
            lessonStatusLabel.textContent = isCompleted
                ? "Estado: Lección completada"
                : "Estado: Pendiente por completar";
        }

        if (toggleLessonCompleteBtn) {
            toggleLessonCompleteBtn.textContent = isCompleted
                ? "Marcar como pendiente"
                : "Marcar lección como completada";
        }

        if (notesTextarea) {
            notesTextarea.value = notesMap[currentLesson.id] || "";
        }
        if (notesSavedFeedback) {
            notesSavedFeedback.textContent = "";
        }
    }

    // Inicializar datos de perfil en el hub
    if (studentBadgeName) {
        studentBadgeName.textContent = activeSession.names || "Alumno MCME";
    }
    if (heroGreeting) {
        heroGreeting.textContent = `Hola, ${activeSession.names || "Alumno"}`;
    }
    if (heroCourseCode) {
        heroCourseCode.textContent = `Código activo: ${activeSession.courseCode || "MCME-2026-MED01"}`;
    }
    if (heroEmail) {
        heroEmail.textContent = activeSession.email || "";
    }

    // Cerrar sesión y regresar al login
    if (logoutBtn) {
        logoutBtn.addEventListener("click", () => {
            localStorage.removeItem(SESSION_STORAGE_KEY);
            window.location.href = "../login/login.html";
        });
    }

    // Filtros por especialidad
    filterButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
            filterButtons.forEach((b) => b.classList.remove("is-active"));
            btn.classList.add("is-active");
            selectedSpecialty = btn.getAttribute("data-specialty") || "all";
            renderCoursesCarousel();
        });
    });

    // Buscador en tiempo real
    if (searchInput) {
        searchInput.addEventListener("input", (event) => {
            searchQuery = event.target.value.trim();
            renderCoursesCarousel();
        });
    }

    // Controles del carrusel
    if (prevBtn && carouselTrack) {
        prevBtn.addEventListener("click", () => {
            carouselTrack.scrollBy({ left: -340, behavior: "smooth" });
        });
    }
    if (nextBtn && carouselTrack) {
        nextBtn.addEventListener("click", () => {
            carouselTrack.scrollBy({ left: 340, behavior: "smooth" });
        });
    }

    // Marcar / desmarcar lección completada
    if (toggleLessonCompleteBtn) {
        toggleLessonCompleteBtn.addEventListener("click", () => {
            if (!currentLesson) return;
            const completed = getCompletedLessons();
            const exists = completed.includes(currentLesson.id);
            const updated = exists
                ? completed.filter((id) => id !== currentLesson.id)
                : [...completed, currentLesson.id];

            saveCompletedLessons(updated);
            updateOverallProgress();
            renderLessonsList();
            renderCurrentLesson();
        });
    }

    // Guardar apuntes de estudio de la lección actual
    if (saveNotesBtn && notesTextarea) {
        saveNotesBtn.addEventListener("click", () => {
            if (!currentLesson) return;
            const notesMap = getNotesMap();
            notesMap[currentLesson.id] = notesTextarea.value;
            saveNotesMap(notesMap);
            if (notesSavedFeedback) {
                notesSavedFeedback.textContent = "✓ Apuntes guardados localmente.";
            }
        });
    }

    // Renderizado inicial
    updateOverallProgress();
    renderCoursesCarousel();
    selectCourse(COURSES_CATALOG[0].id);
})();