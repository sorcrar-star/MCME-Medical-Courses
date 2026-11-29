/* ==========================================================================
   MCME Medical Courses - Capa de Datos Académicos Compartida (Store)
   Archivo: js/academic-store.js
   Propósito: Fuente única de verdad entre Maestro y Alumnos en Fase 1 (Local).
              Diseñada con estructuras normalizadas e IDs únicos para migrar
              directamente a tablas SQL / endpoints REST en Fase 2 (Backend).
   ========================================================================== */

(function initAcademicStore() {
    const STORE_KEYS = {
        CLOUD_VIDEOS: "mcme_db_cloud_videos_v1",
        OFFICIAL_PACING: "mcme_db_official_pacing_v1",
        NEXT_CLASS: "mcme_db_next_live_class_v1",
        TEACHER_INBOX: "mcme_db_teacher_inbox_v1",
        FORUM_MENTIONS: "mcme_db_forum_mentions_v1",
        STUDENT_ROSTER: "mcme_db_student_roster_v1"
    };

    // 1. Semilla inicial de videos para Nube (estilo Netflix con etiquetas obligatorias)
    const SEED_VIDEOS = [
        {
            id: "vid-101",
            title: "Interpretación rápida de supradesnivel del ST",
            topic: "Síndrome Coronario Agudo",
            subject: "Cardiología",
            moduleTag: "Módulo 3",
            level: "Intermedio",
            duration: "24 min",
            instructor: "Dr. Roberto Méndez",
            videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
            featured: true,
            createdAt: "2026-11-20T14:00:00.000Z"
        },
        {
            id: "vid-102",
            title: "Fisiología del potencial de acción cardíaco",
            topic: "Electrofisiología Celular",
            subject: "Cardiología",
            moduleTag: "Módulo 1",
            level: "Básico",
            duration: "19 min",
            instructor: "Dr. Roberto Méndez",
            videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4",
            featured: false,
            createdAt: "2026-11-18T10:30:00.000Z"
        },
        {
            id: "vid-103",
            title: "Secuencia de intubación rápida en urgencias",
            topic: "Manejo Avanzado de Vía Aérea",
            subject: "Urgencias",
            moduleTag: "Módulo 2",
            level: "Avanzado",
            duration: "31 min",
            instructor: "Dr. Alejandro Navarro",
            videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
            featured: false,
            createdAt: "2026-11-21T16:15:00.000Z"
        },
        {
            id: "vid-104",
            title: "Gasometría arterial: compensación metabólica y respiratoria",
            topic: "Equilibrio Ácido-Base",
            subject: "Medicina Interna",
            moduleTag: "Módulo 1",
            level: "Intermedio",
            duration: "27 min",
            instructor: "Dra. Claudia Ortega",
            videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
            featured: false,
            createdAt: "2026-11-22T09:00:00.000Z"
        },
        {
            id: "vid-105",
            title: "Ajuste renal de antibióticos betalactámicos y glucopéptidos",
            topic: "Nefrotoxicidad y Dosificación",
            subject: "Farmacología",
            moduleTag: "Módulo 2",
            level: "Avanzado",
            duration: "22 min",
            instructor: "Dra. Laura Villalobos",
            videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4",
            featured: false,
            createdAt: "2026-11-25T11:45:00.000Z"
        }
    ];

    // 2. Ritmo oficial dictado por el Maestro (determina si un alumno va atrasado)
    const SEED_PACING = {
        courseTitle: "Electrocardiografía Clínica e Interpretación Crítica",
        totalModules: 6,
        officialClosedModules: 2, // Módulos que el profesor ya dio por vistos/finalizados
        totalTasks: 3,
        officialClosedTasks: 1,   // Tareas cuya fecha límite el profesor ya cerró
        updatedAt: "2026-11-29T12:00:00.000Z"
    };

    // 3. Siguiente clase en vivo del Maestro (con enlace a Zoom)
    const SEED_NEXT_CLASS = {
        id: "live-001",
        subject: "Cardiología Clínica",
        title: "Sesión Clínica en Vivo: Bloqueos AV de 2º y 3er Grado",
        scheduleLabel: "Hoy · 18:00 - 19:30 hrs (Hora CDMX)",
        cohort: "Grupo Med-2026A · 38 alumnos inscritos",
        zoomUrl: "https://zoom.us/j/9988776655"
    };

    // 4. Chats rápidos que alumnos han dejado al profesor
    const SEED_INBOX = [
        {
            id: "msg-01",
            studentName: "Prueba Alumno MCME",
            studentEmail: "prueba@gmail.com",
            subjectTag: "Cardiología",
            preview: "Doctor, ¿en infarto inferior siempre debemos solicitar derivaciones derechas V3R y V4R?",
            timeAgo: "Hace 18 min",
            unread: true
        },
        {
            id: "msg-02",
            studentName: "Sofía Valeria Mendoza",
            studentEmail: "sofia.mendoza@mcme.edu",
            subjectTag: "Tarea 1",
            preview: "Subí mi análisis del trazo ECG pero tuve duda en el cálculo del intervalo QTc con Bazett.",
            timeAgo: "Hace 2 h",
            unread: true
        },
        {
            id: "msg-03",
            studentName: "Carlos Eduardo Ríos",
            studentEmail: "carlos.rios@mcme.edu",
            subjectTag: "Nube",
            preview: "Muchas gracias por la clase grabada de potencial de acción, quedó clarísimo.",
            timeAgo: "Ayer",
            unread: false
        }
    ];

    // 5. Menciones / Etiquetas (@Maestro) en el Foro Clínico
    const SEED_MENTIONS = [
        {
            id: "mnt-01",
            forumThread: "Caso #14: Taquicardia de complejo ancho regular",
            author: "Diego Ramírez",
            mentionTag: "@Dr.Méndez",
            excerpt: "Etiquetó tu perfil para confirmar criterios de Brugada frente a taquicardia supraventricular con aberrancia.",
            timeAgo: "Hace 35 min"
        },
        {
            id: "mnt-02",
            forumThread: "Debate: Troponinas ultrasensibles en urgencias",
            author: "Mariana Torres",
            mentionTag: "@CátedraCardio",
            excerpt: "Solicitó bibliografía oficial sobre el algoritmo de descarte a 0/1 hora.",
            timeAgo: "Hace 4 h"
        }
    ];

    // 6. Lista base de seguimiento de alumnos (se cruza en vivo con el alumno local activo)
    const SEED_ROSTER = [
        {
            id: "stu-01",
            names: "Sofía Valeria Mendoza",
            email: "sofia.mendoza@mcme.edu",
            completedModules: 3,
            completedTasks: 2
        },
        {
            id: "stu-02",
            names: "Carlos Eduardo Ríos",
            email: "carlos.rios@mcme.edu",
            completedModules: 1,
            completedTasks: 0
        },
        {
            id: "stu-03",
            names: "Mariana Torres Luna",
            email: "mariana.torres@mcme.edu",
            completedModules: 2,
            completedTasks: 1
        }
    ];

    function readOrSeed(key, seedData) {
        try {
            const raw = localStorage.getItem(key);
            if (!raw) {
                localStorage.setItem(key, JSON.stringify(seedData));
                return JSON.parse(JSON.stringify(seedData));
            }
            return JSON.parse(raw);
        } catch (error) {
            console.error("MCME Academic Store: Error leyendo clave " + key, error);
            return JSON.parse(JSON.stringify(seedData));
        }
    }

    function writeData(key, value) {
        localStorage.setItem(key, JSON.stringify(value));
    }

    /* ==========================================================================
       API DE NUBE (VIDEOS ESTILO NETFLIX CON VALIDACIÓN ESTRICTA DE ETIQUETAS)
       ========================================================================== */
    function getCloudVideos() {
        return readOrSeed(STORE_KEYS.CLOUD_VIDEOS, SEED_VIDEOS);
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

        // Regla de negocio obligatoria: no permitir subir video sin etiquetas clave
        if (!title || !topic || !subject || !moduleTag || !level) {
            return {
                ok: false,
                message: "Todos los campos y etiquetas (Título, Tema, Materia, Módulo y Nivel) son obligatorios."
            };
        }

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
            featured: false,
            createdAt: new Date().toISOString()
        };

        const videos = getCloudVideos();
        videos.unshift(newVideo);
        writeData(STORE_KEYS.CLOUD_VIDEOS, videos);

        return {
            ok: true,
            message: "Videoclase publicada correctamente en Nube para todos los alumnos.",
            video: newVideo
        };
    }

    /* ==========================================================================
       API DE RITMO OFICIAL Y DETECCIÓN DE ALUMNOS ATRASADOS
       ========================================================================== */
    function getOfficialPacing() {
        return readOrSeed(STORE_KEYS.OFFICIAL_PACING, SEED_PACING);
    }

    function finalizeNextOfficialModule() {
        const pacing = getOfficialPacing();
        if (pacing.officialClosedModules < pacing.totalModules) {
            pacing.officialClosedModules += 1;
            pacing.updatedAt = new Date().toISOString();
            writeData(STORE_KEYS.OFFICIAL_PACING, pacing);
        }
        return pacing;
    }

    function finalizeNextOfficialTask() {
        const pacing = getOfficialPacing();
        if (pacing.officialClosedTasks < pacing.totalTasks) {
            pacing.officialClosedTasks += 1;
            pacing.updatedAt = new Date().toISOString();
            writeData(STORE_KEYS.OFFICIAL_PACING, pacing);
        }
        return pacing;
    }

    function resetOfficialPacingDemo() {
        writeData(STORE_KEYS.OFFICIAL_PACING, SEED_PACING);
        return getOfficialPacing();
    }

    /**
     * Cruza el ritmo oficial del profesor contra el avance real del alumno local
     * (`prueba@gmail.com`) y la cohorte simulada para detectar atrasos.
     */
    function getStudentsProgressReport() {
        const pacing = getOfficialPacing();
        const roster = readOrSeed(STORE_KEYS.STUDENT_ROSTER, SEED_ROSTER);

        // Leemos el avance real guardado por el alumno en /inicio/inicio.js
        let localCompletedModules = 2;
        try {
            const rawCourse = localStorage.getItem("mcme_current_course_state_v1");
            if (rawCourse) {
                const parsed = JSON.parse(rawCourse);
                if (typeof parsed.completedModules === "number") {
                    localCompletedModules = parsed.completedModules;
                }
            }
        } catch (e) {
            // Mantiene valor base si aún no existe
        }

        const localTaskDone = localStorage.getItem("mcme_current_task_v1") === "completed" ? 1 : 0;

        const realLocalStudent = {
            id: "usr-demo-001",
            names: "Prueba Alumno MCME (Cuenta Local)",
            email: "prueba@gmail.com",
            completedModules: localCompletedModules,
            completedTasks: localTaskDone
        };

        const combined = [realLocalStudent, ...roster];

        return combined.map((student) => {
            const missingModules = Math.max(0, pacing.officialClosedModules - student.completedModules);
            const missingTasks = Math.max(0, pacing.officialClosedTasks - student.completedTasks);
            const isBehind = missingModules > 0 || missingTasks > 0;

            return {
                ...student,
                missingModules,
                missingTasks,
                isBehind
            };
        });
    }

    /* ==========================================================================
       API DE PRÓXIMA CLASE (ZOOM), CHATS Y MENCIONES EN FORO
       ========================================================================== */
    function getNextLiveClass() {
        return readOrSeed(STORE_KEYS.NEXT_CLASS, SEED_NEXT_CLASS);
    }

    function updateZoomLink(newUrl) {
        const liveClass = getNextLiveClass();
        liveClass.zoomUrl = String(newUrl || "").trim() || liveClass.zoomUrl;
        writeData(STORE_KEYS.NEXT_CLASS, liveClass);
        return liveClass;
    }

    function getTeacherInbox() {
        return readOrSeed(STORE_KEYS.TEACHER_INBOX, SEED_INBOX);
    }

    function markMessageRead(msgId) {
        const list = getTeacherInbox().map((m) =>
            m.id === msgId ? { ...m, unread: false } : m
        );
        writeData(STORE_KEYS.TEACHER_INBOX, list);
        return list;
    }

    function getForumMentions() {
        return readOrSeed(STORE_KEYS.FORUM_MENTIONS, SEED_MENTIONS);
    }

    window.MCME_ACADEMIC_STORE = {
        getCloudVideos,
        addCloudVideo,
        getOfficialPacing,
        finalizeNextOfficialModule,
        finalizeNextOfficialTask,
        resetOfficialPacingDemo,
        getStudentsProgressReport,
        getNextLiveClass,
        updateZoomLink,
        getTeacherInbox,
        markMessageRead,
        getForumMentions
    };
})();