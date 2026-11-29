/* ==========================================================================
   MCME Medical Courses - Capa de Datos Académicos Reales (Store)
   Archivo: js/academic-store.js
   Versión: v0.6.1
   Propósito: Almacenar únicamente registros reales creados en la plataforma
              y cruzar en tiempo real los usuarios reales de users-mock.js.
              Cuando una colección está vacía, las vistas informan qué módulo
              del código falta construir para alimentarla.
   ========================================================================== */

(function initAcademicStore() {
    // Claves v2 limpias sin datos ficticios pre-cargados
    const STORE_KEYS = {
        COURSES: "mcme_real_courses_v2",
        TASKS: "mcme_real_tasks_v2",
        NEXT_CLASS: "mcme_real_next_class_v2",
        CLOUD_VIDEOS: "mcme_real_cloud_videos_v2",
        TEACHER_INBOX: "mcme_real_teacher_inbox_v2",
        FORUM_MENTIONS: "mcme_real_forum_mentions_v2",
        OFFICIAL_PACING: "mcme_real_official_pacing_v2",
        STUDENT_PROGRESS_MAP: "mcme_real_student_progress_v2"
    };

    function readJSON(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch (error) {
            console.error("MCME Store error en " + key, error);
            return fallback;
        }
    }

    function writeJSON(key, value) {
        localStorage.setItem(key, JSON.stringify(value));
    }

    /* ==========================================================================
       1. CURSOS Y MÓDULOS REALES (Alimentados desde Creación de Curso / Módulo)
       ========================================================================== */
    function getCourses() {
        return readJSON(STORE_KEYS.COURSES, []);
    }

    function getActiveCourseForStudent() {
        const courses = getCourses();
        return courses.length > 0 ? courses[0] : null;
    }

    /* ==========================================================================
       2. TAREAS REALES
       ========================================================================== */
    function getTasks() {
        return readJSON(STORE_KEYS.TASKS, []);
    }

    function getCurrentTask() {
        const tasks = getTasks();
        return tasks.length > 0 ? tasks[0] : null;
    }

    /* ==========================================================================
       3. PRÓXIMA CLASE VÍA ZOOM (Configurable en real por el Maestro)
       ========================================================================== */
    function getNextLiveClass() {
        return readJSON(STORE_KEYS.NEXT_CLASS, null);
    }

    function saveNextLiveClass(payload) {
        const title = String(payload.title || "").trim();
        const subject = String(payload.subject || "").trim();
        const scheduleLabel = String(payload.scheduleLabel || "").trim();
        const zoomUrl = String(payload.zoomUrl || "").trim();

        if (!title || !scheduleLabel || !zoomUrl) {
            return {
                ok: false,
                message: "Completa título, horario y enlace de Zoom para programar la clase."
            };
        }

        const record = {
            id: "live-" + Date.now(),
            title,
            subject: subject || "Sesión General",
            scheduleLabel,
            zoomUrl,
            updatedAt: new Date().toISOString()
        };

        writeJSON(STORE_KEYS.NEXT_CLASS, record);
        return { ok: true, liveClass: record };
    }

    function clearNextLiveClass() {
        localStorage.removeItem(STORE_KEYS.NEXT_CLASS);
    }

    /* ==========================================================================
       4. NUBE DE VIDEOS REALES (Subidos por el Maestro en /nube/)
       ========================================================================== */
    function getCloudVideos() {
        return readJSON(STORE_KEYS.CLOUD_VIDEOS, []);
    }

    function addCloudVideo(payload) {
        const title = String(payload.title || "").trim();
        const topic = String(payload.topic || "").trim();
        const subject = String(payload.subject || "").trim();
        const moduleTag = String(payload.moduleTag || "").trim();
        const level = String(payload.level || "").trim();
        const duration = String(payload.duration || "20 min").trim();
        const videoUrl = String(payload.videoUrl || "").trim();
        const instructor = String(payload.instructor || "Docente MCME").trim();

        if (!title || !topic || !subject || !moduleTag || !level) {
            return {
                ok: false,
                message: "Es obligatorio especificar Título, Tema, Materia, Módulo y Nivel."
            };
        }

        const videos = getCloudVideos();
        const newVideo = {
            id: "vid-" + Date.now(),
            title,
            topic,
            subject,
            moduleTag,
            level,
            duration: duration || "20 min",
            instructor,
            videoUrl:
                videoUrl ||
                "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
            featured: videos.length === 0,
            createdAt: new Date().toISOString()
        };

        videos.unshift(newVideo);
        writeJSON(STORE_KEYS.CLOUD_VIDEOS, videos);

        return {
            ok: true,
            message: "Videoclase real guardada en Nube.",
            video: newVideo
        };
    }

    /* ==========================================================================
       5. RITMO OFICIAL Y ALUMNOS REALES REGISTRADOS EN USERS-MOCK.JS
       ========================================================================== */
    function getOfficialPacing() {
        const activeCourse = getActiveCourseForStudent();
        const tasks = getTasks();
        const saved = readJSON(STORE_KEYS.OFFICIAL_PACING, {
            officialClosedModules: 0,
            officialClosedTasks: 0
        });

        const totalModules = activeCourse && Array.isArray(activeCourse.modules)
            ? activeCourse.modules.length
            : 0;
        const totalTasks = tasks.length;

        return {
            totalModules,
            officialClosedModules: Math.min(saved.officialClosedModules || 0, totalModules),
            totalTasks,
            officialClosedTasks: Math.min(saved.officialClosedTasks || 0, totalTasks)
        };
    }

    function finalizeNextOfficialModule() {
        const pacing = getOfficialPacing();
        if (pacing.totalModules === 0) {
            return { ok: false, pacing };
        }
        if (pacing.officialClosedModules < pacing.totalModules) {
            pacing.officialClosedModules += 1;
            writeJSON(STORE_KEYS.OFFICIAL_PACING, {
                officialClosedModules: pacing.officialClosedModules,
                officialClosedTasks: pacing.officialClosedTasks
            });
        }
        return { ok: true, pacing: getOfficialPacing() };
    }

    function finalizeNextOfficialTask() {
        const pacing = getOfficialPacing();
        if (pacing.totalTasks === 0) {
            return { ok: false, pacing };
        }
        if (pacing.officialClosedTasks < pacing.totalTasks) {
            pacing.officialClosedTasks += 1;
            writeJSON(STORE_KEYS.OFFICIAL_PACING, {
                officialClosedModules: pacing.officialClosedModules,
                officialClosedTasks: pacing.officialClosedTasks
            });
        }
        return { ok: true, pacing: getOfficialPacing() };
    }

    function getStudentProgressByEmail(email) {
        const cleanEmail = String(email || "").trim().toLowerCase();
        const map = readJSON(STORE_KEYS.STUDENT_PROGRESS_MAP, {});
        return map[cleanEmail] || { completedModules: 0, completedTasks: 0 };
    }

    function getStudentsProgressReport() {
        const db = window.MCME_DB;
        const allUsers = db && typeof db.getUsers === "function" ? db.getUsers() : [];
        const realStudents = allUsers.filter((u) => u.role !== "teacher");
        const pacing = getOfficialPacing();

        return realStudents.map((stu) => {
            const prog = getStudentProgressByEmail(stu.email);
            const missingModules = Math.max(0, pacing.officialClosedModules - prog.completedModules);
            const missingTasks = Math.max(0, pacing.officialClosedTasks - prog.completedTasks);
            const isBehind = missingModules > 0 || missingTasks > 0;

            return {
                id: stu.id,
                names: stu.names,
                email: stu.email,
                courseCode: stu.courseCode || "Sin código",
                completedModules: prog.completedModules,
                completedTasks: prog.completedTasks,
                missingModules,
                missingTasks,
                isBehind
            };
        });
    }

    /* ==========================================================================
       6. CHATS REALES Y ETIQUETAS REALES EN FORO
       ========================================================================== */
    function getTeacherInbox() {
        return readJSON(STORE_KEYS.TEACHER_INBOX, []);
    }

    function markMessageRead(msgId) {
        const updated = getTeacherInbox().map((m) =>
            m.id === msgId ? { ...m, unread: false } : m
        );
        writeJSON(STORE_KEYS.TEACHER_INBOX, updated);
        return updated;
    }

    function getForumMentions() {
        return readJSON(STORE_KEYS.FORUM_MENTIONS, []);
    }

    window.MCME_ACADEMIC_STORE = {
        getCourses,
        getActiveCourseForStudent,
        getTasks,
        getCurrentTask,
        getNextLiveClass,
        saveNextLiveClass,
        clearNextLiveClass,
        getCloudVideos,
        addCloudVideo,
        getOfficialPacing,
        finalizeNextOfficialModule,
        finalizeNextOfficialTask,
        getStudentProgressByEmail,
        getStudentsProgressReport,
        getTeacherInbox,
        markMessageRead,
        getForumMentions
    };
})();