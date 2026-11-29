/* ==========================================================================
   MCME Medical Courses - Capa de Datos Relacional (Store Enterprise)
   Archivo: js/academic-store.js
   Versión: v0.7.0
   Propósito: Gestionar Cursos y Laboratorios, Plantillas reutilizables por
              título, Solicitudes de inscripción, Módulos editables, Comentarios,
              Sesiones Zoom + Calendario personal, Modalidad Presencial con
              Códigos de Asistencia y Notificaciones por usuario.
   ========================================================================== */

(function initAcademicStore() {
    const STORE_KEYS = {
        COURSES: "mcme_real_courses_v2",
        COURSE_TEMPLATES: "mcme_course_templates_v1",
        ENROLLMENTS: "mcme_course_enrollments_v1",
        NOTIFICATIONS: "mcme_user_notifications_v1",
        STUDENT_CALENDAR: "mcme_student_calendar_v1",
        NEXT_CLASS: "mcme_real_next_class_v2",
        CLOUD_VIDEOS: "mcme_real_cloud_videos_v2",
        TEACHER_INBOX: "mcme_real_teacher_inbox_v2",
        FORUM_MENTIONS: "mcme_real_forum_mentions_v2"
    };

    // Diccionario médico base para recomendar etiquetas conforme escribe el profesor
    const MEDICAL_TAG_SUGGESTIONS = [
        "Cardiología",
        "Electrocardiografía",
        "Urgencias Médicas",
        "Medicina Interna",
        "Farmacología Clínica",
        "Fisiopatología",
        "Anatomía Quirúrgica",
        "Laboratorio Clínico",
        "Simulación Médica",
        "Cuidados Intensivos",
        "Pediatría",
        "Neurología",
        "Ginecología y Obstetricia",
        "Imagenología",
        "Semiología",
        "Bioquímica Médica",
        "Infectología",
        "Reanimación ACLS / BLS",
        "Toxicología",
        "Nefrología"
    ];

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

    function normalizeEmail(email) {
        return String(email || "").trim().toLowerCase();
    }

    function formatNowShort() {
        return new Date().toLocaleString("es-MX", {
            day: "2-digit",
            month: "short",
            hour: "2-digit",
            minute: "2-digit"
        });
    }

    /* ==========================================================================
       1. SISTEMA DE NOTIFICACIONES POR USUARIO
       ========================================================================== */
    function getAllNotificationsMap() {
        return readJSON(STORE_KEYS.NOTIFICATIONS, {});
    }

    function getUserNotifications(email) {
        const key = normalizeEmail(email);
        if (!key) return [];
        const map = getAllNotificationsMap();
        return Array.isArray(map[key]) ? map[key] : [];
    }

    function pushNotification(targetEmail, payload) {
        const key = normalizeEmail(targetEmail);
        if (!key) return;
        const map = getAllNotificationsMap();
        const current = Array.isArray(map[key]) ? map[key] : [];

        current.unshift({
            id: "ntf-" + Date.now() + "-" + Math.floor(Math.random() * 999),
            title: payload.title || "Aviso académico",
            message: payload.message || "",
            attendanceCode: payload.attendanceCode || "",
            courseId: payload.courseId || "",
            read: false,
            dateLabel: formatNowShort(),
            createdAt: new Date().toISOString()
        });

        map[key] = current;
        writeJSON(STORE_KEYS.NOTIFICATIONS, map);
        window.dispatchEvent(new CustomEvent("mcme:notifications-updated"));
    }

    function markAllNotificationsRead(email) {
        const key = normalizeEmail(email);
        if (!key) return;
        const map = getAllNotificationsMap();
        if (!Array.isArray(map[key])) return;
        map[key] = map[key].map((n) => ({ ...n, read: true }));
        writeJSON(STORE_KEYS.NOTIFICATIONS, map);
        window.dispatchEvent(new CustomEvent("mcme:notifications-updated"));
    }

    /* ==========================================================================
       2. RECOMENDACIONES MÉDICAS Y PLANTILLAS DE CURSO REUTILIZABLES
       ========================================================================== */
    function getMedicalTagSuggestions(query, excludedTags) {
        const q = String(query || "").trim().toLowerCase();
        const excluded = (excludedTags || []).map((t) => t.toLowerCase());

        return MEDICAL_TAG_SUGGESTIONS.filter((tag) => {
            const lower = tag.toLowerCase();
            if (excluded.includes(lower)) return false;
            return !q || lower.includes(q);
        }).slice(0, 7);
    }

    function getCourseTemplates() {
        return readJSON(STORE_KEYS.COURSE_TEMPLATES, []);
    }

    function saveCourseTemplate(courseData) {
        const cleanTitle = String(courseData.title || "").trim();
        if (!cleanTitle) return;

        const templates = getCourseTemplates();
        const idx = templates.findIndex(
            (t) => t.title.toLowerCase() === cleanTitle.toLowerCase()
        );

        const templateRecord = {
            title: cleanTitle,
            kind: courseData.kind || "curso",
            modality: courseData.modality || "Online",
            iconKey: courseData.iconKey || "cardio",
            customImageUrl: courseData.customImageUrl || "",
            tags: Array.isArray(courseData.tags) ? courseData.tags : [],
            totalHours: courseData.totalHours || 20,
            plannedModulesCount: courseData.plannedModulesCount || 4,
            hasCertificate: Boolean(courseData.hasCertificate),
            maxEnrollments: courseData.maxEnrollments || 30,
            syllabus: courseData.syllabus || "",
            learningOutcomes: courseData.learningOutcomes || "",
            supportLinks: Array.isArray(courseData.supportLinks) ? courseData.supportLinks : [],
            libraryLinks: Array.isArray(courseData.libraryLinks) ? courseData.libraryLinks : [],
            instructor: courseData.instructor || "",
            minPassingGrade: courseData.minPassingGrade || 8.0,
            savedAt: new Date().toISOString()
        };

        if (idx >= 0) {
            templates[idx] = templateRecord;
        } else {
            templates.unshift(templateRecord);
        }
        writeJSON(STORE_KEYS.COURSE_TEMPLATES, templates);
    }

    function findCourseTemplateByTitle(title) {
        const clean = String(title || "").trim().toLowerCase();
        if (!clean) return null;
        return (
            getCourseTemplates().find((t) => t.title.toLowerCase() === clean) || null
        );
    }

    /* ==========================================================================
       3. GESTIÓN DE CURSOS Y LABORATORIOS
       ========================================================================== */
    function getCourses() {
        return readJSON(STORE_KEYS.COURSES, []);
    }

    function getCourseById(courseId) {
        return getCourses().find((c) => c.id === courseId) || null;
    }

    function createCourse(payload, saveAsTemplateFlag) {
        const title = String(payload.title || "").trim();
        const instructor = String(payload.instructor || "").trim();
        const startDate = String(payload.startDate || "").trim();
        const endDate = String(payload.endDate || "").trim();

        if (!title || !startDate || !endDate || !instructor) {
            return {
                ok: false,
                message: "Completa nombre del curso, fechas de inicio/término y quién lo imparte."
            };
        }

        const newCourse = {
            id: "crs-" + Date.now(),
            title,
            kind: payload.kind === "laboratorio" ? "laboratorio" : "curso",
            modality: payload.modality || "Online", // "Online" | "Híbrida" | "Presencial"
            iconKey: payload.iconKey || "cardio",
            customImageUrl: String(payload.customImageUrl || "").trim(),
            tags: Array.isArray(payload.tags) ? payload.tags : [],
            specialty: (Array.isArray(payload.tags) && payload.tags[0]) || "Medicina General",
            startDate,
            endDate,
            totalHours: Number(payload.totalHours) || 20,
            plannedModulesCount: Number(payload.plannedModulesCount) || 4,
            hasCertificate: Boolean(payload.hasCertificate),
            maxEnrollments: Number(payload.maxEnrollments) || 30,
            syllabus: String(payload.syllabus || "").trim(),
            learningOutcomes: String(payload.learningOutcomes || "").trim(),
            supportLinks: Array.isArray(payload.supportLinks) ? payload.supportLinks : [],
            libraryLinks: Array.isArray(payload.libraryLinks) ? payload.libraryLinks : [],
            instructor,
            teacherEmail: normalizeEmail(payload.teacherEmail || "maestro@gmail.com"),
            minPassingGrade: Number(payload.minPassingGrade) || 8.0,
            status: "active",
            modules: [],
            createdAt: new Date().toISOString()
        };

        const courses = getCourses();
        courses.unshift(newCourse);
        writeJSON(STORE_KEYS.COURSES, courses);

        if (saveAsTemplateFlag !== false) {
            saveCourseTemplate(newCourse);
        }

        return {
            ok: true,
            message: `${newCourse.kind === "laboratorio" ? "Laboratorio" : "Curso"} publicado exitosamente.`,
            course: newCourse
        };
    }

    /* ==========================================================================
       4. INSCRIPCIONES Y ACCESO DE ALUMNOS (SOLICITUD -> APROBACIÓN)
       ========================================================================== */
    function getEnrollments() {
        return readJSON(STORE_KEYS.ENROLLMENTS, []);
    }

    function getApprovedCountForCourse(courseId) {
        return getEnrollments().filter(
            (e) => e.courseId === courseId && e.status === "approved"
        ).length;
    }

    function getStudentEnrollmentStatus(courseId, studentEmail) {
        const email = normalizeEmail(studentEmail);
        const found = getEnrollments().find(
            (e) => e.courseId === courseId && normalizeEmail(e.studentEmail) === email
        );
        return found ? found.status : "none"; // "none" | "pending" | "approved" | "rejected"
    }

    function requestCourseEnrollment(courseId, studentSession) {
        const course = getCourseById(courseId);
        if (!course) return { ok: false, message: "El curso solicitado no existe." };

        const email = normalizeEmail(studentSession.email);
        const existingStatus = getStudentEnrollmentStatus(courseId, email);

        if (existingStatus === "approved") {
            return { ok: false, message: "Ya estás inscrito en este curso." };
        }
        if (existingStatus === "pending") {
            return { ok: false, message: "Tu solicitud de acceso ya está pendiente de revisión." };
        }

        const approvedCount = getApprovedCountForCourse(courseId);
        if (approvedCount >= course.maxEnrollments) {
            return { ok: false, message: "Este curso alcanzó su límite máximo de inscripciones." };
        }

        const enrollments = getEnrollments().filter(
            (e) => !(e.courseId === courseId && normalizeEmail(e.studentEmail) === email)
        );

        enrollments.unshift({
            id: "enr-" + Date.now(),
            courseId,
            courseTitle: course.title,
            studentEmail: email,
            studentName: studentSession.names || email,
            status: "pending",
            requestedAt: new Date().toISOString()
        });

        writeJSON(STORE_KEYS.ENROLLMENTS, enrollments);

        // Notificar al profesor creador del curso
        pushNotification(course.teacherEmail, {
            title: "Nueva solicitud de inscripción",
            message: `${studentSession.names || email} solicitó acceso a "${course.title}".`,
            courseId: course.id
        });

        return {
            ok: true,
            message: "Solicitud enviada al profesor. Recibirás una notificación al ser aceptado."
        };
    }

    function resolveEnrollmentRequest(enrollmentId, decision) {
        const enrollments = getEnrollments();
        const idx = enrollments.findIndex((e) => e.id === enrollmentId);
        if (idx === -1) return { ok: false, message: "Solicitud no encontrada." };

        const record = enrollments[idx];
        const course = getCourseById(record.courseId);

        if (decision === "approved" && course) {
            const currentApproved = getApprovedCountForCourse(course.id);
            if (currentApproved >= course.maxEnrollments) {
                return { ok: false, message: "Cupo lleno: no se pueden aprobar más alumnos." };
            }
        }

        record.status = decision === "approved" ? "approved" : "rejected";
        record.resolvedAt = new Date().toISOString();
        enrollments[idx] = record;
        writeJSON(STORE_KEYS.ENROLLMENTS, enrollments);

        pushNotification(record.studentEmail, {
            title:
                record.status === "approved"
                    ? "✓ Inscripción aprobada"
                    : "Solicitud de inscripción no aprobada",
            message:
                record.status === "approved"
                    ? `Ya tienes acceso completo a "${record.courseTitle}".`
                    : `Tu solicitud para "${record.courseTitle}" fue rechazada.`,
            courseId: record.courseId
        });

        return { ok: true, enrollment: record };
    }

    function getPendingEnrollmentRequests(teacherEmail) {
        const cleanTeacher = normalizeEmail(teacherEmail);
        const teacherCourseIds = getCourses()
            .filter((c) => !cleanTeacher || normalizeEmail(c.teacherEmail) === cleanTeacher)
            .map((c) => c.id);

        return getEnrollments().filter(
            (e) => e.status === "pending" && teacherCourseIds.includes(e.courseId)
        );
    }

    function getEnrolledStudentsForCourse(courseId) {
        return getEnrollments().filter(
            (e) => e.courseId === courseId && e.status === "approved"
        );
    }

    function getActiveCoursesForUser(session) {
        if (!session) return [];
        const allCourses = getCourses().filter((c) => c.status === "active");

        if (session.role === "teacher") {
            return allCourses;
        }

        const email = normalizeEmail(session.email);
        const approvedIds = getEnrollments()
            .filter((e) => normalizeEmail(e.studentEmail) === email && e.status === "approved")
            .map((e) => e.courseId);

        return allCourses.filter((c) => approvedIds.includes(c.id));
    }

    function getActiveCourseForStudent(studentEmail) {
        const allCourses = getCourses();
        if (!studentEmail) return allCourses[0] || null;
        const email = normalizeEmail(studentEmail);
        const approvedIds = getEnrollments()
            .filter((e) => normalizeEmail(e.studentEmail) === email && e.status === "approved")
            .map((e) => e.courseId);

        return allCourses.find((c) => approvedIds.includes(c.id)) || null;
    }

    /* ==========================================================================
       5. MÓDULOS: CREAR, EDITAR, CERRAR, ZOOM, COMENTARIOS Y ASISTENCIA PRESENCIAL
       ========================================================================== */
    function saveOrUpdateModule(courseId, moduleData) {
        const courses = getCourses();
        const cIdx = courses.findIndex((c) => c.id === courseId);
        if (cIdx === -1) return { ok: false, message: "Curso no encontrado." };

        const title = String(moduleData.title || "").trim();
        const description = String(moduleData.description || "").trim();
        const content = String(moduleData.content || "").trim();

        if (!title || !description) {
            return { ok: false, message: "El módulo requiere al menos título y descripción." };
        }

        let zoomSession = null;
        if (moduleData.hasZoom) {
            const zUrl = String(moduleData.zoomUrl || "").trim();
            const zDate = String(moduleData.zoomDate || "").trim();
            const zTime = String(moduleData.zoomTime || "").trim();
            const zDuration = String(moduleData.zoomDuration || "").trim();

            if (!zUrl || !zDate || !zTime || !zDuration) {
                return {
                    ok: false,
                    message: "Para agendar Zoom en el módulo debes indicar enlace, fecha, hora y duración."
                };
            }
            zoomSession = { url: zUrl, date: zDate, time: zTime, duration: zDuration };
        }

        const modules = Array.isArray(courses[cIdx].modules) ? courses[cIdx].modules : [];

        if (moduleData.id) {
            const mIdx = modules.findIndex((m) => m.id === moduleData.id);
            if (mIdx >= 0) {
                modules[mIdx] = {
                    ...modules[mIdx],
                    title,
                    description,
                    content,
                    zoomSession,
                    updatedAt: new Date().toISOString()
                };
            }
        } else {
            modules.push({
                id: "mod-" + Date.now(),
                title,
                description,
                content,
                isClosed: false,
                zoomSession,
                comments: [],
                completedByEmails: [],
                attendanceRecords: {}, // { [studentEmail]: { code, verified: false } }
                createdAt: new Date().toISOString()
            });
        }

        courses[cIdx].modules = modules;
        writeJSON(STORE_KEYS.COURSES, courses);
        return { ok: true, course: courses[cIdx] };
    }

    /**
     * Cierra el tiempo del módulo. Si el curso es Presencial (o Híbrido con lista
     * de asistentes), genera un código único de asistencia y lo envía por notificación
     * a los alumnos que el profesor marcó como presentes.
     */
    function finalizeCourseModule(courseId, moduleId, attendedStudentEmails) {
        const courses = getCourses();
        const cIdx = courses.findIndex((c) => c.id === courseId);
        if (cIdx === -1) return { ok: false, message: "Curso no encontrado." };

        const course = courses[cIdx];
        const mIdx = (course.modules || []).findIndex((m) => m.id === moduleId);
        if (mIdx === -1) return { ok: false, message: "Módulo no encontrado." };

        const mod = course.modules[mIdx];
        mod.isClosed = true;
        mod.closedAt = new Date().toISOString();

        if (Array.isArray(attendedStudentEmails) && attendedStudentEmails.length > 0) {
            mod.attendanceRecords = mod.attendanceRecords || {};

            attendedStudentEmails.forEach((rawEmail) => {
                const email = normalizeEmail(rawEmail);
                const generatedCode =
                    "ASIS-" + Math.floor(100000 + Math.random() * 900000);

                mod.attendanceRecords[email] = {
                    code: generatedCode,
                    verified: false,
                    issuedAt: new Date().toISOString()
                };

                pushNotification(email, {
                    title: `Código de asistencia · ${course.title}`,
                    message: `El profesor registró tu asistencia en "${mod.title}". Ingresa este código en el botón "Registrar asistencia" del módulo para calificarlo:`,
                    attendanceCode: generatedCode,
                    courseId: course.id
                });
            });
        }

        course.modules[mIdx] = mod;
        courses[cIdx] = course;
        writeJSON(STORE_KEYS.COURSES, courses);

        return { ok: true, module: mod, course };
    }

    function toggleOnlineModuleComplete(courseId, moduleId, studentEmail) {
        const courses = getCourses();
        const cIdx = courses.findIndex((c) => c.id === courseId);
        if (cIdx === -1) return { ok: false };

        const email = normalizeEmail(studentEmail);
        const mod = courses[cIdx].modules.find((m) => m.id === moduleId);
        if (!mod) return { ok: false };

        mod.completedByEmails = Array.isArray(mod.completedByEmails) ? mod.completedByEmails : [];
        if (mod.completedByEmails.includes(email)) {
            mod.completedByEmails = mod.completedByEmails.filter((e) => e !== email);
        } else {
            mod.completedByEmails.push(email);
        }

        writeJSON(STORE_KEYS.COURSES, courses);
        return { ok: true, completed: mod.completedByEmails.includes(email) };
    }

    function verifyPresencialAttendanceCode(courseId, moduleId, studentEmail, inputCode) {
        const courses = getCourses();
        const cIdx = courses.findIndex((c) => c.id === courseId);
        if (cIdx === -1) return { ok: false, message: "Curso no encontrado." };

        const email = normalizeEmail(studentEmail);
        const cleanCode = String(inputCode || "").trim().toUpperCase();
        const mod = courses[cIdx].modules.find((m) => m.id === moduleId);
        if (!mod) return { ok: false, message: "Módulo no encontrado." };

        const record = mod.attendanceRecords && mod.attendanceRecords[email];
        if (!record) {
            return {
                ok: false,
                message: "Aún no tienes un código de asistencia emitido para este módulo."
            };
        }

        if (record.code.toUpperCase() !== cleanCode) {
            return {
                ok: false,
                message: "El código ingresado no coincide. Revisa tu campana de notificaciones."
            };
        }

        record.verified = true;
        mod.completedByEmails = Array.isArray(mod.completedByEmails) ? mod.completedByEmails : [];
        if (!mod.completedByEmails.includes(email)) {
            mod.completedByEmails.push(email);
        }

        writeJSON(STORE_KEYS.COURSES, courses);
        return {
            ok: true,
            message: "¡Asistencia presencial validada! El módulo ya cuenta como calificado."
        };
    }

    function addModuleComment(courseId, moduleId, authorName, authorRole, text) {
        const cleanText = String(text || "").trim();
        if (!cleanText) return { ok: false };

        const courses = getCourses();
        const cIdx = courses.findIndex((c) => c.id === courseId);
        if (cIdx === -1) return { ok: false };

        const mod = courses[cIdx].modules.find((m) => m.id === moduleId);
        if (!mod) return { ok: false };

        mod.comments = Array.isArray(mod.comments) ? mod.comments : [];
        mod.comments.push({
            id: "cmt-" + Date.now(),
            authorName: authorName || "Usuario",
            authorRole: authorRole || "student",
            text: cleanText,
            dateLabel: formatNowShort()
        });

        writeJSON(STORE_KEYS.COURSES, courses);
        return { ok: true, comments: mod.comments };
    }

    function scheduleZoomInUserCalendar(userEmail, item) {
        const key = normalizeEmail(userEmail);
        const map = readJSON(STORE_KEYS.STUDENT_CALENDAR, {});
        const list = Array.isArray(map[key]) ? map[key] : [];

        const exists = list.some(
            (ev) => ev.moduleId === item.moduleId && ev.courseId === item.courseId
        );
        if (exists) {
            return { ok: true, alreadyScheduled: true, message: "Esta sesión Zoom ya estaba agendada en tu calendario." };
        }

        list.push({
            id: "cal-" + Date.now(),
            ...item,
            savedAt: new Date().toISOString()
        });
        map[key] = list;
        writeJSON(STORE_KEYS.STUDENT_CALENDAR, map);
        return { ok: true, message: "Sesión Zoom agendada correctamente en tu Calendario." };
    }

    /* ==========================================================================
       6. MÉTRICAS DE PROGRESO Y COMPATIBILIDAD CON INICIO / MAESTRO / NUBE
       ========================================================================== */
    function getStudentProgressForCourse(course, studentEmail) {
        const email = normalizeEmail(studentEmail);
        const modules = (course && Array.isArray(course.modules)) ? course.modules : [];
        const completed = modules.filter(
            (m) => Array.isArray(m.completedByEmails) && m.completedByEmails.includes(email)
        ).length;
        const closedOfficial = modules.filter((m) => m.isClosed).length;

        return {
            totalModules: modules.length,
            completedModules: completed,
            closedOfficial,
            missingClosed: Math.max(0, closedOfficial - completed)
        };
    }

    function getStudentProgressByEmail(email) {
        const activeCourse = getActiveCourseForStudent(email);
        if (!activeCourse) return { completedModules: 0, completedTasks: 0 };
        const stats = getStudentProgressForCourse(activeCourse, email);
        return { completedModules: stats.completedModules, completedTasks: 0 };
    }

    function getOfficialPacing() {
        const courses = getCourses();
        let totalModules = 0;
        let officialClosedModules = 0;

        courses.forEach((c) => {
            (c.modules || []).forEach((m) => {
                totalModules += 1;
                if (m.isClosed) officialClosedModules += 1;
            });
        });

        return {
            totalModules,
            officialClosedModules,
            totalTasks: 0,
            officialClosedTasks: 0
        };
    }

    function getStudentsProgressReport() {
        const db = window.MCME_DB;
        const allUsers = db && typeof db.getUsers === "function" ? db.getUsers() : [];
        const realStudents = allUsers.filter((u) => u.role !== "teacher");
        const allCourses = getCourses();

        return realStudents.map((stu) => {
            const email = normalizeEmail(stu.email);
            const enrolledIds = getEnrollments()
                .filter((e) => normalizeEmail(e.studentEmail) === email && e.status === "approved")
                .map((e) => e.courseId);

            let completedModules = 0;
            let missingModules = 0;

            allCourses
                .filter((c) => enrolledIds.includes(c.id))
                .forEach((course) => {
                    const st = getStudentProgressForCourse(course, email);
                    completedModules += st.completedModules;
                    missingModules += st.missingClosed;
                });

            return {
                id: stu.id,
                names: stu.names,
                email: stu.email,
                courseCode: stu.courseCode || "Sin código",
                completedModules,
                completedTasks: 0,
                missingModules,
                missingTasks: 0,
                isBehind: missingModules > 0
            };
        });
    }

    function getTasks() { return []; }
    function getCurrentTask() { return null; }

    function getNextLiveClass() {
        return readJSON(STORE_KEYS.NEXT_CLASS, null);
    }

    function saveNextLiveClass(payload) {
        const title = String(payload.title || "").trim();
        const scheduleLabel = String(payload.scheduleLabel || "").trim();
        const zoomUrl = String(payload.zoomUrl || "").trim();
        if (!title || !scheduleLabel || !zoomUrl) {
            return { ok: false, message: "Completa título, horario y enlace de Zoom." };
        }
        const record = {
            id: "live-" + Date.now(),
            title,
            subject: payload.subject || "Sesión General",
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

    function getCloudVideos() {
        return readJSON(STORE_KEYS.CLOUD_VIDEOS, []);
    }

    function addCloudVideo(payload) {
        const title = String(payload.title || "").trim();
        const topic = String(payload.topic || "").trim();
        const subject = String(payload.subject || "").trim();
        const moduleTag = String(payload.moduleTag || "").trim();
        const level = String(payload.level || "").trim();
        if (!title || !topic || !subject || !moduleTag || !level) {
            return { ok: false, message: "Completa Título, Tema, Materia, Módulo y Nivel." };
        }
        const videos = getCloudVideos();
        const newVideo = {
            id: "vid-" + Date.now(),
            title,
            topic,
            subject,
            moduleTag,
            level,
            duration: String(payload.duration || "20 min").trim(),
            instructor: String(payload.instructor || "Docente MCME").trim(),
            videoUrl:
                String(payload.videoUrl || "").trim() ||
                "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
            featured: videos.length === 0,
            createdAt: new Date().toISOString()
        };
        videos.unshift(newVideo);
        writeJSON(STORE_KEYS.CLOUD_VIDEOS, videos);
        return { ok: true, message: "Videoclase publicada en Nube.", video: newVideo };
    }

    function getTeacherInbox() { return readJSON(STORE_KEYS.TEACHER_INBOX, []); }
    function getForumMentions() { return readJSON(STORE_KEYS.FORUM_MENTIONS, []); }

    window.MCME_ACADEMIC_STORE = {
        getUserNotifications,
        pushNotification,
        markAllNotificationsRead,
        getMedicalTagSuggestions,
        getCourseTemplates,
        findCourseTemplateByTitle,
        getCourses,
        getCourseById,
        createCourse,
        getEnrollments,
        getApprovedCountForCourse,
        getStudentEnrollmentStatus,
        requestCourseEnrollment,
        resolveEnrollmentRequest,
        getPendingEnrollmentRequests,
        getEnrolledStudentsForCourse,
        getActiveCoursesForUser,
        getActiveCourseForStudent,
        saveOrUpdateModule,
        finalizeCourseModule,
        toggleOnlineModuleComplete,
        verifyPresencialAttendanceCode,
        addModuleComment,
        scheduleZoomInUserCalendar,
        getStudentProgressForCourse,
        getStudentProgressByEmail,
        getOfficialPacing,
        getStudentsProgressReport,
        getTasks,
        getCurrentTask,
        getNextLiveClass,
        saveNextLiveClass,
        clearNextLiveClass,
        getCloudVideos,
        addCloudVideo,
        getTeacherInbox,
        getForumMentions
    };
})();