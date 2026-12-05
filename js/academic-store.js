/* ==========================================================================
   MCME Medical Courses - Capa de Datos Relacional (Store Enterprise)
   Archivo: js/academic-store.js
   Versión: v1.4.0
   Propósito: Gestionar Cursos (activos y cerrados), Módulos, Tareas,
              Calificaciones 1-10 con observaciones, Solicitudes de Apoyo
              Prioritario en Tareas y eventos sincronizados con Chat Grupal.
   ========================================================================== */

(function initAcademicStore() {
  const STORE_KEYS = {
    COURSES: "mcme_real_courses_v2",
    COURSE_TEMPLATES: "mcme_course_templates_v1",
    ENROLLMENTS: "mcme_course_enrollments_v1",
    SUBMISSIONS: "mcme_task_submissions_v1",
    TASK_HELP_REQUESTS: "mcme_task_help_requests_v1",
    NOTIFICATIONS: "mcme_user_notifications_v1",
    STUDENT_CALENDAR: "mcme_student_calendar_v1",
    CUSTOM_CALENDAR_EVENTS: "mcme_calendar_custom_events_v1",
    NEXT_CLASS: "mcme_real_next_class_v2",
    CLOUD_VIDEOS: "mcme_real_cloud_videos_v2",
    TEACHER_INBOX: "mcme_real_teacher_inbox_v2",
    FORUM_MENTIONS: "mcme_real_forum_mentions_v2"
  };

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
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.error("MCME Store límite de almacenamiento local:", error);
      return false;
    }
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

  function todayISO() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  }

  /* ==========================================================================
     1. NOTIFICACIONES POR USUARIO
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
      chatId: payload.chatId || "",
      priority: Boolean(payload.priority),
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
     2. ETIQUETAS Y PLANTILLAS DE CURSO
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
    const idx = templates.findIndex((t) => t.title.toLowerCase() === cleanTitle.toLowerCase());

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

    if (idx >= 0) templates[idx] = templateRecord;
    else templates.unshift(templateRecord);
    writeJSON(STORE_KEYS.COURSE_TEMPLATES, templates);
  }

  function findCourseTemplateByTitle(title) {
    const clean = String(title || "").trim().toLowerCase();
    if (!clean) return null;
    return getCourseTemplates().find((t) => t.title.toLowerCase() === clean) || null;
  }

  /* ==========================================================================
     3. CURSOS Y LABORATORIOS (ACTIVOS Y CERRADOS)
     ========================================================================== */
  function isCourseClosed(course) {
    if (!course) return true;
    if (course.status === "closed") return true;
    if (course.endDate) {
      const today = todayISO();
      if (String(course.endDate) < today && course.autoKeepOpen !== true && course.status !== "active_override") {
        // Si expresamente su fecha pasó y fue marcado cerrado o vencido:
        if (course.closedAt) return true;
      }
    }
    return false;
  }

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

    const initialModules = [];
    if (payload.initialQuiz && Array.isArray(payload.initialQuiz.questions) && payload.initialQuiz.questions.length > 0) {
      initialModules.push({
        id: "mod-init-" + Date.now(),
        title: payload.initialQuiz.title || "Evaluación Formulario del Curso",
        description: "Cuestionario autocalificable configurado al crear el curso.",
        content: "Responde todas las preguntas para obtener tu calificación automática inmediata.",
        isClosed: false,
        zoomSession: null,
        assignment: {
          enabled: true,
          mode: "quiz",
          title: payload.initialQuiz.title || "Formulario Autocalificable",
          instructions: "Selecciona la opción correcta en cada reactivo.",
          allowedFormats: [],
          questions: payload.initialQuiz.questions
        },
        comments: [],
        completedByEmails: [],
        attendanceRecords: {},
        createdAt: new Date().toISOString()
      });
    }

    const newCourse = {
      id: "crs-" + Date.now(),
      title,
      kind: payload.kind === "laboratorio" ? "laboratorio" : "curso",
      modality: payload.modality || "Online",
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
      closedAt: null,
      modules: initialModules,
      createdAt: new Date().toISOString()
    };

    const courses = getCourses();
    courses.unshift(newCourse);
    const saved = writeJSON(STORE_KEYS.COURSES, courses);
    if (!saved) {
      return {
        ok: false,
        message: "La imagen seleccionada es demasiado pesada para almacenamiento local. Usa una imagen menor a 1.5 MB."
      };
    }

    if (saveAsTemplateFlag !== false) {
      saveCourseTemplate(newCourse);
    }

    window.dispatchEvent(new CustomEvent("mcme:course-created", { detail: { course: newCourse } }));

    return {
      ok: true,
      message: `${newCourse.kind === "laboratorio" ? "Laboratorio" : "Curso"} publicado exitosamente.`,
      course: newCourse
    };
  }

  function closeCourse(courseId, teacherSession) {
    const courses = getCourses();
    const idx = courses.findIndex((c) => c.id === courseId);
    if (idx === -1) return { ok: false, message: "Curso no encontrado." };
    if (teacherSession && teacherSession.role !== "teacher") {
      return { ok: false, message: "Solo el catedrático puede finalizar/cerrar un curso." };
    }

    courses[idx].status = "closed";
    courses[idx].closedAt = new Date().toISOString();
    writeJSON(STORE_KEYS.COURSES, courses);

    const enrolled = getEnrolledStudentsForCourse(courseId);
    enrolled.forEach((enr) => {
      pushNotification(enr.studentEmail, {
        title: `Curso finalizado · ${courses[idx].title}`,
        message: `El curso "${courses[idx].title}" concluyó oficialmente. Sus tareas ahora están en "Tareas de cursos cerrados" y su chat grupal pasó a Archivados.`,
        courseId
      });
    });

    window.dispatchEvent(
      new CustomEvent("mcme:course-closed", {
        detail: { courseId, closedAt: courses[idx].closedAt, course: courses[idx] }
      })
    );

    return { ok: true, course: courses[idx], message: `Curso "${courses[idx].title}" cerrado y archivado correctamente.` };
  }

  function reopenCourse(courseId, teacherSession) {
    const courses = getCourses();
    const idx = courses.findIndex((c) => c.id === courseId);
    if (idx === -1) return { ok: false, message: "Curso no encontrado." };
    if (teacherSession && teacherSession.role !== "teacher") {
      return { ok: false, message: "Permiso insuficiente." };
    }

    courses[idx].status = "active";
    courses[idx].closedAt = null;
    writeJSON(STORE_KEYS.COURSES, courses);
    window.dispatchEvent(new CustomEvent("mcme:course-reopened", { detail: { courseId, course: courses[idx] } }));
    return { ok: true, course: courses[idx], message: `Curso "${courses[idx].title}" reactivado.` };
  }

  /* ==========================================================================
     4. INSCRIPCIONES DE ALUMNOS (CON ALTA AUTOMÁTICA EN CHAT GRUPAL)
     ========================================================================== */
  function getEnrollments() {
    return readJSON(STORE_KEYS.ENROLLMENTS, []);
  }

  function getApprovedCountForCourse(courseId) {
    return getEnrollments().filter((e) => e.courseId === courseId && e.status === "approved").length;
  }

  function getStudentEnrollmentStatus(courseId, studentEmail) {
    const email = normalizeEmail(studentEmail);
    const found = getEnrollments().find((e) => e.courseId === courseId && normalizeEmail(e.studentEmail) === email);
    return found ? found.status : "none";
  }

  function requestCourseEnrollment(courseId, studentSession, chatNotifyPreference) {
    const course = getCourseById(courseId);
    if (!course) return { ok: false, message: "El curso solicitado no existe." };

    const email = normalizeEmail(studentSession.email);
    const existingStatus = getStudentEnrollmentStatus(courseId, email);

    if (existingStatus === "approved") {
      return { ok: false, message: "Ya estás inscrito en este curso." };
    }
    if (existingStatus === "pending") {
      return { ok: false, message: "Tu solicitud de acceso ya está pendiente." };
    }

    const approvedCount = getApprovedCountForCourse(courseId);
    if (approvedCount >= course.maxEnrollments) {
      return { ok: false, message: "Cupo lleno en este curso." };
    }

    const enrollments = getEnrollments().filter(
      (e) => !(e.courseId === courseId && normalizeEmail(e.studentEmail) === email)
    );

    const enrRecord = {
      id: "enr-" + Date.now(),
      courseId,
      courseTitle: course.title,
      studentEmail: email,
      studentName: studentSession.names || email,
      chatNotifyHome: chatNotifyPreference !== undefined ? Boolean(chatNotifyPreference) : null,
      status: "pending",
      requestedAt: new Date().toISOString()
    };

    enrollments.unshift(enrRecord);
    writeJSON(STORE_KEYS.ENROLLMENTS, enrollments);

    pushNotification(course.teacherEmail, {
      title: "Nueva solicitud de inscripción",
      message: `${studentSession.names || email} solicitó acceso a "${course.title}".`,
      courseId: course.id
    });

    return { ok: true, message: "Solicitud enviada al profesor.", enrollment: enrRecord };
  }

  function resolveEnrollmentRequest(enrollmentId, decision) {
    const enrollments = getEnrollments();
    const idx = enrollments.findIndex((e) => e.id === enrollmentId);
    if (idx === -1) return { ok: false, message: "Solicitud no encontrada." };

    const record = enrollments[idx];
    const course = getCourseById(record.courseId);

    if (decision === "approved" && course) {
      if (getApprovedCountForCourse(course.id) >= course.maxEnrollments) {
        return { ok: false, message: "Cupo máximo alcanzado." };
      }
    }

    record.status = decision === "approved" ? "approved" : "rejected";
    record.resolvedAt = new Date().toISOString();
    enrollments[idx] = record;
    writeJSON(STORE_KEYS.ENROLLMENTS, enrollments);

    pushNotification(record.studentEmail, {
      title: record.status === "approved" ? "✓ Inscripción aprobada" : "Solicitud rechazada",
      message:
        record.status === "approved"
          ? `Tienes acceso activo a "${record.courseTitle}" y fuiste integrado al Chat Grupal del curso.`
          : `Tu solicitud para "${record.courseTitle}" no fue aprobada.`,
      courseId: record.courseId
    });

    if (record.status === "approved" && course) {
      window.dispatchEvent(
        new CustomEvent("mcme:enrollment-approved", {
          detail: { enrollment: record, course }
        })
      );
    }

    return { ok: true, enrollment: record };
  }

  function getPendingEnrollmentRequests(teacherEmail) {
    const cleanTeacher = normalizeEmail(teacherEmail);
    const teacherCourseIds = getCourses()
      .filter((c) => !cleanTeacher || normalizeEmail(c.teacherEmail) === cleanTeacher)
      .map((c) => c.id);

    return getEnrollments().filter((e) => e.status === "pending" && teacherCourseIds.includes(e.courseId));
  }

  function getEnrolledStudentsForCourse(courseId) {
    return getEnrollments().filter((e) => e.courseId === courseId && e.status === "approved");
  }

  function getActiveCoursesForUser(session) {
    if (!session) return [];
    const allCourses = getCourses().filter((c) => !isCourseClosed(c));
    if (session.role === "teacher") {
      const tEmail = normalizeEmail(session.email);
      return allCourses.filter((c) => !c.teacherEmail || normalizeEmail(c.teacherEmail) === tEmail);
    }

    const email = normalizeEmail(session.email);
    const approvedIds = getEnrollments()
      .filter((e) => normalizeEmail(e.studentEmail) === email && e.status === "approved")
      .map((e) => e.courseId);

    return allCourses.filter((c) => approvedIds.includes(c.id));
  }

  function getClosedCoursesForUser(session) {
    if (!session) return [];
    const closedCourses = getCourses().filter((c) => isCourseClosed(c));
    if (session.role === "teacher") {
      const tEmail = normalizeEmail(session.email);
      return closedCourses.filter((c) => !c.teacherEmail || normalizeEmail(c.teacherEmail) === tEmail);
    }

    const email = normalizeEmail(session.email);
    const approvedIds = getEnrollments()
      .filter((e) => normalizeEmail(e.studentEmail) === email && e.status === "approved")
      .map((e) => e.courseId);

    return closedCourses.filter((c) => approvedIds.includes(c.id));
  }

  function getActiveCourseForStudent(studentEmail) {
    const activeCourses = getCourses().filter((c) => !isCourseClosed(c));
    if (!studentEmail) return activeCourses[0] || null;
    const email = normalizeEmail(studentEmail);
    const approvedIds = getEnrollments()
      .filter((e) => normalizeEmail(e.studentEmail) === email && e.status === "approved")
      .map((e) => e.courseId);

    return activeCourses.find((c) => approvedIds.includes(c.id)) || null;
  }

  /* ==========================================================================
     5. MÓDULOS CON CONFIGURADOR DE TAREAS Y FORMULARIO AUTOCALIFICABLE
     ========================================================================== */
  function saveOrUpdateModule(courseId, moduleData) {
    const courses = getCourses();
    const cIdx = courses.findIndex((c) => c.id === courseId);
    if (cIdx === -1) return { ok: false, message: "Curso no encontrado." };

    const title = String(moduleData.title || "").trim();
    const description = String(moduleData.description || "").trim();
    const content = String(moduleData.content || "").trim();

    if (!title || !description) {
      return { ok: false, message: "El módulo requiere título y descripción." };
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
          message: "Completa enlace, fecha, hora y duración para la sesión Zoom."
        };
      }
      zoomSession = { url: zUrl, date: zDate, time: zTime, duration: zDuration };
    }

    let assignment = null;
    if (moduleData.hasAssignment) {
      const mode = moduleData.assignmentMode === "quiz" ? "quiz" : "upload";
      const aTitle = String(moduleData.assignmentTitle || "").trim() || `Tarea de ${title}`;
      const aInstructions = String(moduleData.assignmentInstructions || "").trim();

      if (mode === "quiz") {
        const questions = Array.isArray(moduleData.quizQuestions) ? moduleData.quizQuestions : [];
        if (questions.length === 0) {
          return {
            ok: false,
            message: "Agrega al menos 1 pregunta con opciones para el formulario autocalificable."
          };
        }
        assignment = {
          enabled: true,
          mode: "quiz",
          title: aTitle,
          instructions: aInstructions,
          allowedFormats: [],
          questions
        };
      } else {
        const formats =
          Array.isArray(moduleData.allowedFormats) && moduleData.allowedFormats.length > 0
            ? moduleData.allowedFormats
            : ["docs", "images", "text"];
        assignment = {
          enabled: true,
          mode: "upload",
          title: aTitle,
          instructions: aInstructions,
          allowedFormats: formats,
          questions: []
        };
      }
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
          assignment,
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
        assignment,
        comments: [],
        completedByEmails: [],
        attendanceRecords: {},
        createdAt: new Date().toISOString()
      });
    }

    courses[cIdx].modules = modules;
    writeJSON(STORE_KEYS.COURSES, courses);
    return { ok: true, course: courses[cIdx] };
  }

  /* ==========================================================================
     6. ENTREGAS, OBSERVACIONES DOCENTES Y SOLICITUDES DE APOYO PRIORITARIO
     ========================================================================== */
  function getAllSubmissions() {
    return readJSON(STORE_KEYS.SUBMISSIONS, []);
  }

  function markModuleCompletedForStudent(courseId, moduleId, studentEmail) {
    const courses = getCourses();
    const cIdx = courses.findIndex((c) => c.id === courseId);
    if (cIdx === -1) return;
    const mod = (courses[cIdx].modules || []).find((m) => m.id === moduleId);
    if (!mod) return;
    const email = normalizeEmail(studentEmail);
    mod.completedByEmails = Array.isArray(mod.completedByEmails) ? mod.completedByEmails : [];
    if (!mod.completedByEmails.includes(email)) {
      mod.completedByEmails.push(email);
      writeJSON(STORE_KEYS.COURSES, courses);
    }
  }

  function submitModuleUploadTask(payload) {
    const course = getCourseById(payload.courseId);
    if (!course) return { ok: false, message: "Curso no encontrado." };
    if (isCourseClosed(course)) {
      return { ok: false, message: "Este curso ya se encuentra cerrado y no admite nuevas entregas." };
    }
    const mod = (course.modules || []).find((m) => m.id === payload.moduleId);
    if (!mod || !mod.assignment) return { ok: false, message: "Este módulo no solicita tarea." };

    const studentEmail = normalizeEmail(payload.studentEmail);
    const textResponse = String(payload.textResponse || "").trim();
    const fileDataUrl = payload.fileDataUrl || "";
    const fileName = payload.fileName || "";
    const fileMime = payload.fileMime || "";
    const fileSizeLabel = payload.fileSizeLabel || "";

    if (!textResponse && !fileDataUrl) {
      return {
        ok: false,
        message: "Adjunta un archivo o escribe tu desarrollo antes de entregar."
      };
    }

    const existingPrev = getStudentSubmissionForModule(course.id, mod.id, studentEmail);

    const submissions = getAllSubmissions().filter(
      (s) =>
        !(
          s.courseId === course.id &&
          s.moduleId === mod.id &&
          normalizeEmail(s.studentEmail) === studentEmail
        )
    );

    const newSub = {
      id: existingPrev ? existingPrev.id : "sub-" + Date.now(),
      courseId: course.id,
      courseTitle: course.title,
      moduleId: mod.id,
      moduleTitle: mod.title,
      assignmentTitle: mod.assignment.title,
      mode: "upload",
      studentEmail,
      studentName: payload.studentName || studentEmail,
      textResponse,
      fileName,
      fileMime,
      fileSizeLabel,
      fileDataUrl,
      quizAnswers: [],
      status: "pending_grade",
      grade: existingPrev ? existingPrev.grade : null,
      teacherFeedback: existingPrev ? existingPrev.teacherFeedback : "",
      observationsHistory: existingPrev && Array.isArray(existingPrev.observationsHistory) ? existingPrev.observationsHistory : [],
      submittedAtLabel: formatNowShort(),
      submittedAt: new Date().toISOString()
    };

    submissions.unshift(newSub);
    const saved = writeJSON(STORE_KEYS.SUBMISSIONS, submissions);
    if (!saved) {
      return {
        ok: false,
        message: "El archivo supera la memoria local del navegador (~2.4 MB). Usa un archivo más ligero."
      };
    }

    markModuleCompletedForStudent(course.id, mod.id, studentEmail);

    pushNotification(course.teacherEmail, {
      title: `Nueva tarea entregada · ${course.title}`,
      message: `${newSub.studentName} entregó "${mod.assignment.title}" en "${mod.title}".`,
      courseId: course.id
    });

    return {
      ok: true,
      message: "Tarea entregada correctamente. El profesor ha sido notificado.",
      submission: newSub
    };
  }

  function submitModuleQuizTask(payload) {
    const course = getCourseById(payload.courseId);
    if (!course) return { ok: false, message: "Curso no encontrado." };
    if (isCourseClosed(course)) {
      return { ok: false, message: "Este curso ya cerró; no es posible enviar formularios." };
    }
    const mod = (course.modules || []).find((m) => m.id === payload.moduleId);
    if (!mod || !mod.assignment || mod.assignment.mode !== "quiz") {
      return { ok: false, message: "Formulario no disponible." };
    }

    const questions = mod.assignment.questions || [];
    const answers = Array.isArray(payload.answers) ? payload.answers : [];
    if (answers.length < questions.length || answers.some((a) => a === null || a === undefined || a === -1)) {
      return { ok: false, message: "Responde todas las preguntas antes de enviar." };
    }

    let hits = 0;
    const detailedAnswers = questions.map((q, idx) => {
      const chosen = Number(answers[idx]);
      const isCorrect = chosen === Number(q.correctIndex);
      if (isCorrect) hits += 1;
      return {
        questionText: q.question,
        chosenOption: q.options[chosen] || "",
        correctOption: q.options[q.correctIndex] || "",
        isCorrect
      };
    });

    const rawScore = questions.length > 0 ? (hits / questions.length) * 10 : 0;
    const autoGrade = Number(rawScore.toFixed(1));
    const studentEmail = normalizeEmail(payload.studentEmail);

    const submissions = getAllSubmissions().filter(
      (s) =>
        !(
          s.courseId === course.id &&
          s.moduleId === mod.id &&
          normalizeEmail(s.studentEmail) === studentEmail
        )
    );

    const autoObs = `Autocalificación automática de formulario (${hits} de ${questions.length} aciertos).`;
    const newSub = {
      id: "sub-" + Date.now(),
      courseId: course.id,
      courseTitle: course.title,
      moduleId: mod.id,
      moduleTitle: mod.title,
      assignmentTitle: mod.assignment.title,
      mode: "quiz",
      studentEmail,
      studentName: payload.studentName || studentEmail,
      textResponse: "",
      fileName: "",
      fileMime: "",
      fileSizeLabel: "",
      fileDataUrl: "",
      quizAnswers: detailedAnswers,
      status: "graded",
      grade: autoGrade,
      teacherFeedback: autoObs,
      observationsHistory: [{ text: autoObs, dateLabel: formatNowShort(), author: "Sistema Autocalificador" }],
      submittedAtLabel: formatNowShort(),
      submittedAt: new Date().toISOString(),
      gradedAt: new Date().toISOString()
    };

    submissions.unshift(newSub);
    writeJSON(STORE_KEYS.SUBMISSIONS, submissions);
    markModuleCompletedForStudent(course.id, mod.id, studentEmail);

    pushNotification(studentEmail, {
      title: `Formulario autocalificado: ${autoGrade}/10`,
      message: `Obtuviste ${autoGrade} en "${mod.assignment.title}" (${course.title}).`,
      courseId: course.id
    });

    return {
      ok: true,
      message: `¡Formulario calificado! Obtuviste ${autoGrade} / 10 (${hits}/${questions.length} aciertos).`,
      submission: newSub
    };
  }

  function gradeStudentSubmission(submissionId, numericGrade, teacherComment, teacherNameOptional) {
    const score = Number(numericGrade);
    if (Number.isNaN(score) || score < 1 || score > 10) {
      return { ok: false, message: "Ingresa una calificación válida del 1 al 10." };
    }

    const submissions = getAllSubmissions();
    const idx = submissions.findIndex((s) => s.id === submissionId);
    if (idx === -1) return { ok: false, message: "Entrega no encontrada." };

    const cleanComment = String(teacherComment || "").trim();
    const history = Array.isArray(submissions[idx].observationsHistory)
      ? [...submissions[idx].observationsHistory]
      : [];

    if (cleanComment) {
      history.unshift({
        text: cleanComment,
        grade: Number(score.toFixed(1)),
        author: teacherNameOptional || "Catedrático MCME",
        dateLabel: formatNowShort()
      });
    }

    submissions[idx] = {
      ...submissions[idx],
      status: "graded",
      grade: Number(score.toFixed(1)),
      teacherFeedback: cleanComment || submissions[idx].teacherFeedback || "",
      observationsHistory: history,
      gradedAtLabel: formatNowShort(),
      gradedAt: new Date().toISOString()
    };

    writeJSON(STORE_KEYS.SUBMISSIONS, submissions);

    const sub = submissions[idx];
    pushNotification(sub.studentEmail, {
      title: `Tarea calificada: ${sub.grade}/10`,
      message: `El profesor revisó "${sub.assignmentTitle}" (${sub.courseTitle}).${
        cleanComment ? ` Observación: "${cleanComment}"` : ""
      }`,
      courseId: sub.courseId
    });

    return {
      ok: true,
      message: `Calificación (${sub.grade}/10) y observaciones guardadas para ${sub.studentName}.`,
      submission: sub
    };
  }

  // Permite al profesor dejar observación o calificación incluso antes/sin archivo subido o actualizar observación
  function gradeOrObserveStudentTaskDirect(payload) {
    const existing = getStudentSubmissionForModule(payload.courseId, payload.moduleId, payload.studentEmail);
    if (existing) {
      return gradeStudentSubmission(existing.id, payload.grade, payload.comment, payload.teacherName);
    }

    const course = getCourseById(payload.courseId);
    if (!course) return { ok: false, message: "Curso no encontrado." };
    const mod = (course.modules || []).find((m) => m.id === payload.moduleId);
    if (!mod || !mod.assignment) return { ok: false, message: "Tarea no encontrada." };

    const score = payload.grade !== "" && payload.grade !== null ? Number(payload.grade) : null;
    if (score !== null && (Number.isNaN(score) || score < 1 || score > 10)) {
      return { ok: false, message: "La calificación debe estar entre 1 y 10." };
    }
    const cleanComment = String(payload.comment || "").trim();
    if (score === null && !cleanComment) {
      return { ok: false, message: "Escribe una observación o asigna una calificación." };
    }

    const submissions = getAllSubmissions();
    const record = {
      id: "sub-" + Date.now(),
      courseId: course.id,
      courseTitle: course.title,
      moduleId: mod.id,
      moduleTitle: mod.title,
      assignmentTitle: mod.assignment.title,
      mode: mod.assignment.mode,
      studentEmail: normalizeEmail(payload.studentEmail),
      studentName: payload.studentName || payload.studentEmail,
      textResponse: "(Evaluación / observación registrada directamente por el catedrático)",
      fileName: "",
      fileMime: "",
      fileSizeLabel: "",
      fileDataUrl: "",
      quizAnswers: [],
      status: score !== null ? "graded" : "pending_grade",
      grade: score !== null ? Number(score.toFixed(1)) : null,
      teacherFeedback: cleanComment,
      observationsHistory: cleanComment
        ? [{ text: cleanComment, grade: score, author: payload.teacherName || "Catedrático", dateLabel: formatNowShort() }]
        : [],
      submittedAtLabel: formatNowShort(),
      submittedAt: new Date().toISOString(),
      gradedAt: score !== null ? new Date().toISOString() : null
    };

    submissions.unshift(record);
    writeJSON(STORE_KEYS.SUBMISSIONS, submissions);

    pushNotification(record.studentEmail, {
      title: `Observación docente en tarea · ${course.title}`,
      message: `${payload.teacherName || "Tu profesor"} registró retroalimentación en "${mod.assignment.title}".`,
      courseId: course.id
    });

    return { ok: true, message: "Evaluación y observación guardadas correctamente.", submission: record };
  }

  /* ==========================================================================
     6B. SOLICITUDES DE APOYO DEL ALUMNO CON PRIORIDAD ALTA PARA EL PROFESOR
     ========================================================================== */
  function getAllTaskHelpRequests() {
    return readJSON(STORE_KEYS.TASK_HELP_REQUESTS, []);
  }

  function requestTeacherHelpOnTask(studentSession, payload) {
    const course = getCourseById(payload.courseId);
    if (!course) return { ok: false, message: "Curso no encontrado." };
    if (isCourseClosed(course)) {
      return { ok: false, message: "El curso está cerrado; ya no es posible solicitar apoyo activo." };
    }
    const mod = (course.modules || []).find((m) => m.id === payload.moduleId);
    if (!mod || !mod.assignment) return { ok: false, message: "Tarea no válida." };

    const note = String(payload.message || "").trim();
    if (!note) {
      return { ok: false, message: "Describe brevemente en qué paso o duda necesitas apoyo del profesor." };
    }

    const email = normalizeEmail(studentSession.email);
    const list = getAllTaskHelpRequests();

    const existingOpenIdx = list.findIndex(
      (r) =>
        r.courseId === course.id &&
        r.moduleId === mod.id &&
        normalizeEmail(r.studentEmail) === email &&
        r.status === "open"
    );

    const record = {
      id: existingOpenIdx >= 0 ? list[existingOpenIdx].id : "hlp-" + Date.now(),
      courseId: course.id,
      courseTitle: course.title,
      teacherEmail: normalizeEmail(course.teacherEmail),
      moduleId: mod.id,
      moduleTitle: mod.title,
      assignmentTitle: mod.assignment.title,
      studentEmail: email,
      studentName: studentSession.names || email,
      message: note,
      priority: "high",
      status: "open", // open | answered
      teacherReply: "",
      createdAtLabel: formatNowShort(),
      createdAt: new Date().toISOString()
    };

    if (existingOpenIdx >= 0) list[existingOpenIdx] = record;
    else list.unshift(record);

    writeJSON(STORE_KEYS.TASK_HELP_REQUESTS, list);

    pushNotification(course.teacherEmail, {
      title: `🚨 Apoyo prioritario solicitado · ${course.title}`,
      message: `${record.studentName} necesita orientación en la tarea "${mod.assignment.title}": "${note}"`,
      courseId: course.id,
      priority: true
    });

    return {
      ok: true,
      request: record,
      message: "Solicitud enviada con prioridad al profesor. Recibirás su respuesta aquí y en tus notificaciones."
    };
  }

  function resolveTaskHelpRequest(requestId, teacherSession, replyText) {
    const cleanReply = String(replyText || "").trim();
    if (!cleanReply) {
      return { ok: false, message: "Escribe tu orientación clínica/académica para el alumno antes de responder." };
    }

    const list = getAllTaskHelpRequests();
    const idx = list.findIndex((r) => r.id === requestId);
    if (idx === -1) return { ok: false, message: "Solicitud no encontrada." };

    list[idx] = {
      ...list[idx],
      status: "answered",
      teacherReply: cleanReply,
      repliedBy: (teacherSession && teacherSession.names) || "Catedrático MCME",
      repliedAtLabel: formatNowShort(),
      repliedAt: new Date().toISOString()
    };

    writeJSON(STORE_KEYS.TASK_HELP_REQUESTS, list);

    pushNotification(list[idx].studentEmail, {
      title: `✓ Respuesta de apoyo en "${list[idx].assignmentTitle}"`,
      message: `${list[idx].repliedBy}: "${cleanReply}"`,
      courseId: list[idx].courseId
    });

    return { ok: true, request: list[idx], message: "Orientación enviada al alumno y solicitud prioritaria atendida." };
  }

  function getTaskHelpRequestsForStudent(studentEmail) {
    const clean = normalizeEmail(studentEmail);
    return getAllTaskHelpRequests().filter((r) => normalizeEmail(r.studentEmail) === clean);
  }

  function getPriorityHelpRequestsForTeacher(teacherEmail) {
    const cleanTeacher = normalizeEmail(teacherEmail);
    const activeCourseIds = getCourses()
      .filter((c) => !isCourseClosed(c) && (!cleanTeacher || normalizeEmail(c.teacherEmail) === cleanTeacher))
      .map((c) => c.id);

    return getAllTaskHelpRequests().filter(
      (r) => activeCourseIds.includes(r.courseId) && r.status === "open"
    );
  }

  function getSubmissionsForCourse(courseId, moduleIdOptional) {
    return getAllSubmissions().filter((s) => {
      if (s.courseId !== courseId) return false;
      if (moduleIdOptional && s.moduleId !== moduleIdOptional) return false;
      return true;
    });
  }

  function getStudentSubmissionForModule(courseId, moduleId, studentEmail) {
    const email = normalizeEmail(studentEmail);
    return (
      getAllSubmissions().find(
        (s) =>
          s.courseId === courseId &&
          s.moduleId === moduleId &&
          normalizeEmail(s.studentEmail) === email
      ) || null
    );
  }

  function getStudentAllSubmissions(studentEmail) {
    const email = normalizeEmail(studentEmail);
    return getAllSubmissions().filter((s) => normalizeEmail(s.studentEmail) === email);
  }

  function getStudentGradedSubmissions(studentEmail) {
    return getStudentAllSubmissions(studentEmail).filter(
      (s) => s.status === "graded" && typeof s.grade === "number"
    );
  }

  function getStudentCourseAverage(courseId, studentEmail) {
    const graded = getStudentGradedSubmissions(studentEmail).filter((s) => s.courseId === courseId);
    if (graded.length === 0) return null;
    const avg = graded.reduce((acc, item) => acc + Number(item.grade), 0) / graded.length;
    return Number(avg.toFixed(2));
  }

  function getCurrentTask(studentEmail) {
    if (!studentEmail) return null;
    const email = normalizeEmail(studentEmail);
    const approvedCourseIds = getEnrollments()
      .filter((e) => normalizeEmail(e.studentEmail) === email && e.status === "approved")
      .map((e) => e.courseId);

    const activeCourses = getCourses().filter((c) => approvedCourseIds.includes(c.id) && !isCourseClosed(c));

    for (const course of activeCourses) {
      for (const mod of course.modules || []) {
        if (mod.assignment && mod.assignment.enabled) {
          const existing = getStudentSubmissionForModule(course.id, mod.id, email);
          if (!existing) {
            return {
              courseId: course.id,
              courseTitle: course.title,
              moduleId: mod.id,
              moduleTitle: mod.title,
              title: mod.assignment.title,
              mode: mod.assignment.mode,
              dueLabel: `Curso: ${course.title} · ${mod.title}`
            };
          }
        }
      }
    }
    return null;
  }

  /* ==========================================================================
     7. CALENDARIO UNIFICADO, ZOOM, ASISTENCIA Y PROGRESO
     ========================================================================== */
  function getScheduledZoomsForEmail(email) {
    const key = normalizeEmail(email);
    const map = readJSON(STORE_KEYS.STUDENT_CALENDAR, {});
    return Array.isArray(map[key]) ? map[key] : [];
  }

  function isZoomScheduledForModule(email, courseId, moduleId) {
    return getScheduledZoomsForEmail(email).some((ev) => ev.courseId === courseId && ev.moduleId === moduleId);
  }

  function scheduleZoomInUserCalendar(userEmail, item) {
    const key = normalizeEmail(userEmail);
    if (!key) return { ok: false, message: "Sesión no válida." };

    const map = readJSON(STORE_KEYS.STUDENT_CALENDAR, {});
    const list = Array.isArray(map[key]) ? map[key] : [];

    const exists = list.some((ev) => ev.moduleId === item.moduleId && ev.courseId === item.courseId);
    if (exists) {
      return {
        ok: true,
        alreadyScheduled: true,
        message: "Esta sesión Zoom ya está agendada en tu calendario."
      };
    }

    list.push({
      id: "cal-zoom-" + Date.now(),
      ...item,
      savedAt: new Date().toISOString()
    });
    map[key] = list;
    writeJSON(STORE_KEYS.STUDENT_CALENDAR, map);
    window.dispatchEvent(new CustomEvent("mcme:calendar-updated"));

    return {
      ok: true,
      alreadyScheduled: false,
      message: "Sesión Zoom agendada en tu Calendario."
    };
  }

  function getCustomCalendarEvents(email) {
    const key = normalizeEmail(email);
    const map = readJSON(STORE_KEYS.CUSTOM_CALENDAR_EVENTS, {});
    return Array.isArray(map[key]) ? map[key] : [];
  }

  function addCustomCalendarEvent(email, payload) {
    const key = normalizeEmail(email);
    const title = String(payload.title || "").trim();
    const date = String(payload.date || "").trim();
    const time = String(payload.time || "").trim();
    const type = String(payload.type || "estudio").trim();

    if (!key || !title || !date) {
      return { ok: false, message: "Escribe el título y selecciona una fecha." };
    }

    const map = readJSON(STORE_KEYS.CUSTOM_CALENDAR_EVENTS, {});
    const list = Array.isArray(map[key]) ? map[key] : [];
    const newEvent = {
      id: "ev-" + Date.now(),
      title,
      date,
      time,
      type,
      subtitle: `Recordatorio (${type})`,
      kind: "custom"
    };

    list.push(newEvent);
    map[key] = list;
    writeJSON(STORE_KEYS.CUSTOM_CALENDAR_EVENTS, map);
    window.dispatchEvent(new CustomEvent("mcme:calendar-updated"));

    return { ok: true, message: "Evento guardado en el calendario.", event: newEvent };
  }

  function removeCustomCalendarEvent(email, eventId) {
    const key = normalizeEmail(email);
    const map = readJSON(STORE_KEYS.CUSTOM_CALENDAR_EVENTS, {});
    const list = Array.isArray(map[key]) ? map[key] : [];
    map[key] = list.filter((ev) => ev.id !== eventId);
    writeJSON(STORE_KEYS.CUSTOM_CALENDAR_EVENTS, map);
    window.dispatchEvent(new CustomEvent("mcme:calendar-updated"));
  }

  function getCalendarEventsForUser(session) {
    if (!session) return [];
    const events = [];
    const email = normalizeEmail(session.email);

    getScheduledZoomsForEmail(email).forEach((z) => {
      if (z.date) {
        events.push({
          id: z.id,
          date: z.date,
          time: z.time || "",
          title: `Zoom: ${z.moduleTitle || z.courseTitle}`,
          subtitle: `${z.courseTitle}${z.duration ? ` · ${z.duration}` : ""}`,
          zoomUrl: z.url || "",
          courseId: z.courseId || "",
          kind: "zoom",
          deletable: false
        });
      }
    });

    getActiveCoursesForUser(session).forEach((c) => {
      if (c.startDate) {
        events.push({
          id: `${c.id}-start`,
          date: c.startDate,
          time: "",
          title: `Inicio: ${c.title}`,
          subtitle: `${c.kind === "laboratorio" ? "Laboratorio" : "Curso"} · ${c.modality}`,
          courseId: c.id,
          kind: "course",
          deletable: false
        });
      }
      if (c.endDate) {
        events.push({
          id: `${c.id}-end`,
          date: c.endDate,
          time: "",
          title: `Cierre próximo: ${c.title}`,
          subtitle: `Fecha estimada de término`,
          courseId: c.id,
          kind: "course",
          deletable: false
        });
      }
    });

    getCustomCalendarEvents(email).forEach((ev) => {
      events.push({
        ...ev,
        kind: "custom",
        deletable: true
      });
    });

    return events.sort((a, b) => String(a.date).localeCompare(String(b.date)));
  }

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
        const generatedCode = "ASIS-" + Math.floor(100000 + Math.random() * 900000);
        mod.attendanceRecords[email] = {
          code: generatedCode,
          verified: false,
          issuedAt: new Date().toISOString()
        };

        pushNotification(email, {
          title: `Código de asistencia · ${course.title}`,
          message: `Tu código para registrar asistencia en "${mod.title}" es:`,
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
      return { ok: false, message: "No tienes un código de asistencia emitido para este módulo." };
    }
    if (record.code.toUpperCase() !== cleanCode) {
      return { ok: false, message: "Código incorrecto. Revisa tu campana de notificaciones." };
    }

    record.verified = true;
    mod.completedByEmails = Array.isArray(mod.completedByEmails) ? mod.completedByEmails : [];
    if (!mod.completedByEmails.includes(email)) {
      mod.completedByEmails.push(email);
    }

    writeJSON(STORE_KEYS.COURSES, courses);
    return { ok: true, message: "¡Asistencia presencial calificada!" };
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

  function getStudentProgressForCourse(course, studentEmail) {
    const email = normalizeEmail(studentEmail);
    const modules = course && Array.isArray(course.modules) ? course.modules : [];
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
    const subs = getStudentAllSubmissions(email);
    return { completedModules: stats.completedModules, completedTasks: subs.length };
  }

  function getOfficialPacing() {
    const courses = getCourses().filter((c) => !isCourseClosed(c));
    let totalModules = 0;
    let officialClosedModules = 0;
    courses.forEach((c) => {
      (c.modules || []).forEach((m) => {
        totalModules += 1;
        if (m.isClosed) officialClosedModules += 1;
      });
    });
    return { totalModules, officialClosedModules, totalTasks: 0, officialClosedTasks: 0 };
  }

  function getStudentsProgressReport() {
    const db = window.MCME_DB;
    const allUsers = db && typeof db.getUsers === "function" ? db.getUsers() : [];
    const realStudents = allUsers.filter((u) => u.role !== "teacher");
    const allCourses = getCourses().filter((c) => !isCourseClosed(c));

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
        completedTasks: getStudentAllSubmissions(email).length,
        missingModules,
        missingTasks: 0,
        isBehind: missingModules > 0
      };
    });
  }

  function getNextLiveClass() {
    return readJSON(STORE_KEYS.NEXT_CLASS, null);
  }

  function saveNextLiveClass(payload, ownerEmail) {
    const title = String(payload.title || "").trim();
    const scheduleLabel = String(payload.scheduleLabel || "").trim();
    const zoomUrl = String(payload.zoomUrl || "").trim();
    if (!title || !scheduleLabel || !zoomUrl) {
      return { ok: false, message: "Completa título, horario y enlace de Zoom." };
    }
    const record = { id: "live-" + Date.now(), title, scheduleLabel, zoomUrl };
    writeJSON(STORE_KEYS.NEXT_CLASS, record);

    if (ownerEmail) {
      scheduleZoomInUserCalendar(ownerEmail, {
        courseId: "live-general",
        courseTitle: "Sesión en vivo docente",
        moduleId: record.id,
        moduleTitle: title,
        date: payload.date || todayISO(),
        time: scheduleLabel,
        duration: "Sesión Zoom",
        url: zoomUrl
      });
    }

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

  function getTeacherInbox() {
    return readJSON(STORE_KEYS.TEACHER_INBOX, []);
  }

  function getForumMentions() {
    return readJSON(STORE_KEYS.FORUM_MENTIONS, []);
  }

  window.MCME_ACADEMIC_STORE = {
    isCourseClosed,
    getUserNotifications,
    pushNotification,
    markAllNotificationsRead,
    getMedicalTagSuggestions,
    getCourseTemplates,
    findCourseTemplateByTitle,
    getCourses,
    getCourseById,
    createCourse,
    closeCourse,
    reopenCourse,
    getEnrollments,
    getApprovedCountForCourse,
    getStudentEnrollmentStatus,
    requestCourseEnrollment,
    resolveEnrollmentRequest,
    getPendingEnrollmentRequests,
    getEnrolledStudentsForCourse,
    getActiveCoursesForUser,
    getClosedCoursesForUser,
    getActiveCourseForStudent,
    saveOrUpdateModule,
    submitModuleUploadTask,
    submitModuleQuizTask,
    gradeStudentSubmission,
    gradeOrObserveStudentTaskDirect,
    requestTeacherHelpOnTask,
    resolveTaskHelpRequest,
    getTaskHelpRequestsForStudent,
    getPriorityHelpRequestsForTeacher,
    getSubmissionsForCourse,
    getStudentSubmissionForModule,
    getStudentAllSubmissions,
    getStudentGradedSubmissions,
    getStudentCourseAverage,
    getCurrentTask,
    getScheduledZoomsForEmail,
    isZoomScheduledForModule,
    scheduleZoomInUserCalendar,
    getCustomCalendarEvents,
    addCustomCalendarEvent,
    removeCustomCalendarEvent,
    getCalendarEventsForUser,
    finalizeCourseModule,
    toggleOnlineModuleComplete,
    verifyPresencialAttendanceCode,
    addModuleComment,
    getStudentProgressForCourse,
    getStudentProgressByEmail,
    getOfficialPacing,
    getStudentsProgressReport,
    getNextLiveClass,
    saveNextLiveClass,
    clearNextLiveClass,
    getCloudVideos,
    addCloudVideo,
    getTeacherInbox,
    getForumMentions
  };
})();