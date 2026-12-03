/* ==========================================================================
   MCME Medical Courses - Capa Independiente de Librería Cloud y Notas
   Archivo: js/library-store.js
   Versión: v1.0.0
   Propósito: Gestionar libros médicos (PDF/Paginados con soporte de imágenes),
              control de acceso (Gratis / Por Curso Temporal o Permanente /
              Lectura Rápida 24h de +-1 página), subrayados, notas indexadas
              con presets de Apps y solicitudes de vinculación entre maestros.
              100% desacoplado: listo para tablas SQL (books, book_pages,
              user_book_grants, book_annotations, quick_read_grants).
   ========================================================================== */

(function initLibraryStore() {
    const KEYS = {
        BOOKS: "mcme_lib_books_v1",
        BOOK_GRANTS: "mcme_lib_user_grants_v1",
        LINK_REQUESTS: "mcme_lib_course_link_requests_v1",
        ANNOTATIONS: "mcme_lib_annotations_v1",
        QUICK_READ_REQUESTS: "mcme_lib_quick_read_requests_v1",
        OVERLAY_STATE: "mcme_lib_overlay_state_v1"
    };

    // Semilla clínica inicial para probar permisos gratis, de paga, inglés e imágenes
    const SEED_BOOKS = [
        {
            id: "bk-tox-en-01",
            title: "Clinical Neurotoxicology & Venomous Arthropods (English Edition)",
            author: "Dr. H. Vance & Dra. L. Villalobos",
            language: "EN",
            accessType: "course", // "free" | "course"
            tags: ["Toxicología", "Urgencias Médicas", "Farmacología Clínica"],
            uploadedByEmail: "maestro@gmail.com",
            uploadedByName: "Dr. Roberto Méndez (Maestro)",
            pdfDataUrl: "",
            linkedCourses: [], // [{ courseId, courseTitle, grantDuration: "temporary" | "permanent" }]
            pages: [
                {
                    pageNumber: 1,
                    heading: "Chapter 1: Loxosceles (Recluse Spider) Envenomation",
                    paragraphs: [
                        "Cutaneous loxoscelism is driven primarily by sphingomyelinase D, an enzyme capable of triggering severe endothelial inflammation, platelet aggregation, and dermonecrosis within hours of the bite.",
                        "Early recognition of the gravitational lesion (red, white, and blue sign) is critical before systemic hemolysis or acute kidney injury develops in susceptible patients."
                    ],
                    figures: [
                        {
                            id: "fig-lox-1",
                            caption: "Figure 1.1 — Dermonecrotic cascade induced by Sphingomyelinase D in Loxosceles venom.",
                            svgType: "spider"
                        }
                    ]
                },
                {
                    pageNumber: 2,
                    heading: "Chapter 2: Latrodectus Neurotoxin & Autonomic Storm",
                    paragraphs: [
                        "Alpha-latrotoxin binds irreversibly to presynaptic receptors, forcing massive exocytosis of acetylcholine and catecholamines at the neuromuscular junction.",
                        "Patients present with painful muscle rigidity, diaphoresis, hypertension, and targetoid erythema. Antivenom administration rapidly resolves neuromuscular crisis."
                    ],
                    figures: []
                },
                {
                    pageNumber: 3,
                    heading: "Chapter 3: Centruroides Scorpionism & Cranial Nerve Dysfunction",
                    paragraphs: [
                        "Scorpion beta-toxins modify voltage-gated sodium channels, producing erratic ocular movements, sialorrhea, dysphagia, and respiratory distress in pediatric and adult emergencies.",
                        "Grading severity from Grade I (local pain) to Grade III (systemic cranial and somatic hyperactivity) dictates the number of specific Fabotherapeutic vials required."
                    ],
                    figures: [
                        {
                            id: "fig-scorp-3",
                            caption: "Figure 3.1 — Sodium channel gating alteration during Centruroides envenomation.",
                            svgType: "molecule"
                        }
                    ]
                },
                {
                    pageNumber: 4,
                    heading: "Chapter 4: Differential Diagnosis & Emergency Stabilization",
                    paragraphs: [
                        "Continuous cardiorespiratory monitoring, analgesia, tetanus prophylaxis, and targeted antivenom therapy remain the cornerstone of clinical toxicology protocols.",
                        "Avoid unproven interventions such as tourniquets, incisions, or empiric corticosteroids in uncomplicated cutaneous arachnidism."
                    ],
                    figures: []
                }
            ],
            createdAt: "2026-11-28T10:00:00.000Z"
        },
        {
            id: "bk-free-semiologia-02",
            title: "Manual Abierto de Semiología y Exploración Clínica MCME",
            author: "Consejo Académico MCME",
            language: "ES",
            accessType: "free",
            tags: ["Semiología", "Medicina Interna", "Cardiología"],
            uploadedByEmail: "maestro@gmail.com",
            uploadedByName: "Dr. Roberto Méndez (Maestro)",
            pdfDataUrl: "",
            linkedCourses: [],
            pages: [
                {
                    pageNumber: 1,
                    heading: "Unidad 1: Historia Clínica Orientada por Problemas",
                    paragraphs: [
                        "El interrogatorio dirigido constituye más del setenta por ciento de la certeza diagnóstica en medicina interna y urgencias.",
                        "Cada síntoma cardinal debe desglosarse mediante inicio, localización, irradiación, carácter, intensidad y factores atenuantes o agravantes."
                    ],
                    figures: [
                        {
                            id: "fig-ecg-1",
                            caption: "Figura 1.1 — Correlación semiológica del dolor precordial típico frente a causas pleuríticas.",
                            svgType: "ecg"
                        }
                    ]
                },
                {
                    pageNumber: 2,
                    heading: "Unidad 2: Auscultación Cardiopulmonar Sistemática",
                    paragraphs: [
                        "Identifica primero R1 y R2 en los focos aórtico, pulmonar, accesorio de Erb, tricuspídeo y mitral antes de clasificar soplos sistólicos o diastólicos.",
                        "La presencia de tercer ruido (R3) en contexto de disnea aguda sugiere fuertemente sobrecarga de volumen ventricular."
                    ],
                    figures: []
                },
                {
                    pageNumber: 3,
                    heading: "Unidad 3: Signos Vitales y Perfusión Tisular",
                    paragraphs: [
                        "El llenado capilar prolongado, la piel moteada y la alteración del estado de alerta anteceden con frecuencia a la caída franca de la presión arterial sistólica.",
                        "Integra siempre frecuencia respiratoria e índice de choque (FC / PAS) en la valoración inicial."
                    ],
                    figures: []
                }
            ],
            createdAt: "2026-11-29T12:00:00.000Z"
        }
    ];

    function readJSON(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch (err) {
            console.error("MCME Library Store error:", err);
            return fallback;
        }
    }

    function writeJSON(key, val) {
        try {
            localStorage.setItem(key, JSON.stringify(val));
            return true;
        } catch (err) {
            console.error("MCME Library Store quota error:", err);
            return false;
        }
    }

    function norm(email) {
        return String(email || "").trim().toLowerCase();
    }

    function notifyUserSafe(targetEmail, payload) {
        const academic = window.MCME_ACADEMIC_STORE;
        if (academic && typeof academic.pushNotification === "function") {
            academic.pushNotification(targetEmail, payload);
        }
    }

    /* ==========================================================================
       1. CATÁLOGO DE LIBROS Y SUBIDA DOCENTE CON VINCULACIÓN A CURSOS
       ========================================================================== */
    function getBooks() {
        const stored = readJSON(KEYS.BOOKS, null);
        if (!stored || !Array.isArray(stored) || stored.length === 0) {
            writeJSON(KEYS.BOOKS, SEED_BOOKS);
            return JSON.parse(JSON.stringify(SEED_BOOKS));
        }
        return stored;
    }

    function getBookById(bookId) {
        return getBooks().find((b) => b.id === bookId) || null;
    }

    /**
     * Convierte texto libre pegado o extraído en páginas limpias numeradas
     * para permitir subrayado, notas por página y permisos de +-1 página.
     */
    function paginateRawContent(rawText, bookTitle, optionalFigureCaption) {
        const clean = String(rawText || "").trim();
        if (!clean) {
            return [
                {
                    pageNumber: 1,
                    heading: `${bookTitle} — Página 1`,
                    paragraphs: [
                        "Documento clínico registrado en la Librería Cloud MCME. Puedes subrayar cualquier fragmento de esta página con clic derecho para crear notas o compartir citas en el Foro."
                    ],
                    figures: optionalFigureCaption
                        ? [{ id: "fig-" + Date.now(), caption: optionalFigureCaption, svgType: "ecg" }]
                        : []
                }
            ];
        }

        // Divide por marca explícita "---" o cada 2 párrafos para crear paginación real
        const explicitPages = clean.split(/\n\s*---\s*\n/g).map((s) => s.trim()).filter(Boolean);
        if (explicitPages.length > 1) {
            return explicitPages.map((block, idx) => {
                const lines = block.split(/\n+/).map((l) => l.trim()).filter(Boolean);
                return {
                    pageNumber: idx + 1,
                    heading: `Página ${idx + 1}`,
                    paragraphs: lines,
                    figures:
                        idx === 0 && optionalFigureCaption
                            ? [{ id: "fig-" + Date.now(), caption: optionalFigureCaption, svgType: "ecg" }]
                            : []
                };
            });
        }

        const allParagraphs = clean.split(/\n+/).map((l) => l.trim()).filter(Boolean);
        const pages = [];
        for (let i = 0; i < allParagraphs.length; i += 2) {
            const slice = allParagraphs.slice(i, i + 2);
            pages.push({
                pageNumber: pages.length + 1,
                heading: `Página ${pages.length + 1}`,
                paragraphs: slice,
                figures:
                    pages.length === 0 && optionalFigureCaption
                        ? [{ id: "fig-" + Date.now(), caption: optionalFigureCaption, svgType: "ecg" }]
                        : []
            });
        }
        return pages;
    }

    function uploadBookByTeacher(payload, teacherSession) {
        const title = String(payload.title || "").trim();
        if (!title) {
            return { ok: false, message: "Escribe el título del libro antes de subirlo." };
        }

        const accessType = payload.accessType === "free" ? "free" : "course";
        const grantDuration = payload.grantDuration === "permanent" ? "permanent" : "temporary";
        const targetCourseId = String(payload.targetCourseId || "").trim();

        if (accessType === "course" && !targetCourseId) {
            return {
                ok: false,
                message: "Para libros por acceso de curso debes seleccionar a qué curso se vinculará."
            };
        }

        const pages = paginateRawContent(
            payload.rawTextContent,
            title,
            payload.figureCaption
        );

        const newBook = {
            id: "bk-" + Date.now(),
            title,
            author: String(payload.author || teacherSession.names || "Cátedra MCME").trim(),
            language: payload.language || "ES",
            accessType,
            tags: Array.isArray(payload.tags) ? payload.tags : [],
            uploadedByEmail: norm(teacherSession.email),
            uploadedByName: teacherSession.names || "Profesor MCME",
            pdfDataUrl: payload.pdfDataUrl || "",
            pdfFileName: payload.pdfFileName || `${title.replace(/\s+/g, "_")}.pdf`,
            linkedCourses: [],
            pages,
            createdAt: new Date().toISOString()
        };

        let statusMessage = "Libro publicado en la Librería Cloud.";

        // Lógica de vinculación a Curso: si es el mismo profesor que creó el curso, vincula directo.
        // Si el curso pertenece a otro maestro, crea solicitud de confirmación y envía notificación.
        if (accessType === "course" && targetCourseId) {
            const academic = window.MCME_ACADEMIC_STORE;
            const course = academic && typeof academic.getCourseById === "function"
                ? academic.getCourseById(targetCourseId)
                : null;

            if (course) {
                const isSameCreator = norm(course.teacherEmail) === norm(teacherSession.email);
                if (isSameCreator) {
                    newBook.linkedCourses.push({
                        courseId: course.id,
                        courseTitle: course.title,
                        grantDuration
                    });
                    attachBookToCourseRecord(course.id, newBook.id, newBook.title, grantDuration);
                    statusMessage = `Libro subido y vinculado directamente a tu curso "${course.title}".`;
                } else {
                    createCourseBookLinkRequest({
                        bookId: newBook.id,
                        bookTitle: newBook.title,
                        courseId: course.id,
                        courseTitle: course.title,
                        courseOwnerEmail: course.teacherEmail,
                        requesterEmail: teacherSession.email,
                        requesterName: teacherSession.names || teacherSession.email,
                        grantDuration
                    });
                    statusMessage = `Libro subido. Se envió solicitud de confirmación al titular de "${course.title}".`;
                }
            }
        }

        const books = getBooks();
        books.unshift(newBook);
        const ok = writeJSON(KEYS.BOOKS, books);
        if (!ok) {
            return {
                ok: false,
                message: "El archivo PDF adjunto excede la cuota local del navegador. Usa un PDF más ligero en modo demo."
            };
        }

        return { ok: true, message: statusMessage, book: newBook };
    }

    function attachBookToCourseRecord(courseId, bookId, bookTitle, grantDuration) {
        // Sincroniza en el registro del curso sin acoplar módulos
        try {
            const rawCourses = localStorage.getItem("mcme_real_courses_v2");
            if (!rawCourses) return;
            const courses = JSON.parse(rawCourses);
            const idx = courses.findIndex((c) => c.id === courseId);
            if (idx === -1) return;

            courses[idx].supportBooks = Array.isArray(courses[idx].supportBooks)
                ? courses[idx].supportBooks
                : [];

            const exists = courses[idx].supportBooks.some((b) => b.bookId === bookId);
            if (!exists) {
                courses[idx].supportBooks.push({
                    bookId,
                    bookTitle,
                    grantDuration: grantDuration === "permanent" ? "permanent" : "temporary"
                });
                localStorage.setItem("mcme_real_courses_v2", JSON.stringify(courses));
            }
        } catch (e) {
            console.warn("No se pudo adjuntar supportBooks al curso:", e);
        }

        // También asegura la relación inversa en el libro
        const books = getBooks();
        const bIdx = books.findIndex((b) => b.id === bookId);
        if (bIdx >= 0) {
            books[bIdx].linkedCourses = Array.isArray(books[bIdx].linkedCourses)
                ? books[bIdx].linkedCourses
                : [];
            if (!books[bIdx].linkedCourses.some((lc) => lc.courseId === courseId)) {
                const academic = window.MCME_ACADEMIC_STORE;
                const cObj = academic && academic.getCourseById ? academic.getCourseById(courseId) : null;
                books[bIdx].linkedCourses.push({
                    courseId,
                    courseTitle: cObj ? cObj.title : "Curso MCME",
                    grantDuration: grantDuration === "permanent" ? "permanent" : "temporary"
                });
                writeJSON(KEYS.BOOKS, books);
            }
        }
    }

    function createCourseBookLinkRequest(reqData) {
        const list = readJSON(KEYS.LINK_REQUESTS, []);
        list.unshift({
            id: "lreq-" + Date.now(),
            ...reqData,
            status: "pending",
            createdAt: new Date().toISOString()
        });
        writeJSON(KEYS.LINK_REQUESTS, list);

        notifyUserSafe(reqData.courseOwnerEmail, {
            title: "Solicitud de vinculación de libro",
            message: `${reqData.requesterName} solicita vincular el libro "${reqData.bookTitle}" a tu curso "${reqData.courseTitle}". Confírmalo en tu panel de Inicio.`,
            courseId: reqData.courseId
        });
    }

    function getPendingBookLinkRequestsForTeacher(teacherEmail) {
        const email = norm(teacherEmail);
        return readJSON(KEYS.LINK_REQUESTS, []).filter(
            (r) => r.status === "pending" && norm(r.courseOwnerEmail) === email
        );
    }

    function resolveBookLinkRequest(requestId, decision) {
        const list = readJSON(KEYS.LINK_REQUESTS, []);
        const idx = list.findIndex((r) => r.id === requestId);
        if (idx === -1) return { ok: false, message: "Solicitud no encontrada." };

        const req = list[idx];
        req.status = decision === "approved" ? "approved" : "rejected";
        list[idx] = req;
        writeJSON(KEYS.LINK_REQUESTS, list);

        if (req.status === "approved") {
            attachBookToCourseRecord(req.courseId, req.bookId, req.bookTitle, req.grantDuration);
        }

        notifyUserSafe(req.requesterEmail, {
            title:
                req.status === "approved"
                    ? "✓ Vinculación de libro confirmada"
                    : "Vinculación de libro rechazada",
            message:
                req.status === "approved"
                    ? `El libro "${req.bookTitle}" quedó vinculado oficialmente al curso "${req.courseTitle}".`
                    : `No se aprobó la vinculación de "${req.bookTitle}" en "${req.courseTitle}".`
        });

        return { ok: true, request: req };
    }

    /* ==========================================================================
       2. CONTROL DE ACCESO A LIBROS (PROFESORES = TOTAL | ALUMNOS = PERMISOS)
       ========================================================================== */
    function registerCourseBooksForStudent(studentEmail, courseId) {
        const email = norm(studentEmail);
        const academic = window.MCME_ACADEMIC_STORE;
        const course = academic && academic.getCourseById ? academic.getCourseById(courseId) : null;
        if (!course) return { ok: false, message: "Curso no encontrado." };

        const supportBooks = Array.isArray(course.supportBooks) ? course.supportBooks : [];
        if (supportBooks.length === 0) {
            return { ok: false, message: "Este curso no tiene libros de paga asociados para activar." };
        }

        const grantsMap = readJSON(KEYS.BOOK_GRANTS, {});
        const userGrants = Array.isArray(grantsMap[email]) ? grantsMap[email] : [];

        supportBooks.forEach((sb) => {
            const expiresAt =
                sb.grantDuration === "permanent"
                    ? null
                    : course.endDate
                    ? new Date(course.endDate + "T23:59:59").toISOString()
                    : null;

            const existingIdx = userGrants.findIndex(
                (g) => g.bookId === sb.bookId && g.courseId === course.id
            );

            const record = {
                bookId: sb.bookId,
                bookTitle: sb.bookTitle,
                courseId: course.id,
                courseTitle: course.title,
                grantDuration: sb.grantDuration, // "temporary" | "permanent"
                expiresAt,
                activatedAt: new Date().toISOString()
            };

            if (existingIdx >= 0) {
                userGrants[existingIdx] = record;
            } else {
                userGrants.push(record);
            }
        });

        grantsMap[email] = userGrants;
        writeJSON(KEYS.BOOK_GRANTS, grantsMap);

        return {
            ok: true,
            count: supportBooks.length,
            message: `¡Listo! Se activaron ${supportBooks.length} libro(s) en tu Librería personal.`
        };
    }

    function hasStudentActivatedCourseBooks(studentEmail, courseId) {
        const email = norm(studentEmail);
        const grantsMap = readJSON(KEYS.BOOK_GRANTS, {});
        const userGrants = Array.isArray(grantsMap[email]) ? grantsMap[email] : [];
        return userGrants.some((g) => g.courseId === courseId);
    }

    /**
     * Evalúa qué nivel de acceso tiene un usuario sobre un libro:
     * - { allowed: true, mode: "full", canDownloadPdf: boolean, label: string }
     * - { allowed: true, mode: "quick_read", allowedPages: [p-1, p, p+1], expiresAt }
     * - { allowed: false, recommendedCourses: [...] }
     */
    function checkUserBookAccess(session, bookId) {
        const book = getBookById(bookId);
        if (!book || !session) return { allowed: false, recommendedCourses: [] };

        // Regla: Todos los profesores tienen acceso total a toda la librería + descarga PDF
        if (session.role === "teacher") {
            return {
                allowed: true,
                mode: "full",
                canDownloadPdf: true,
                label: "Acceso Docente Total"
            };
        }

        // Libros gratuitos: abiertos para todos los alumnos (sin descarga PDF)
        if (book.accessType === "free") {
            return {
                allowed: true,
                mode: "full",
                canDownloadPdf: false,
                label: "Libro Gratuito"
            };
        }

        // Revisar licencias activadas por curso (permanente o temporal vigente)
        const email = norm(session.email);
        const grantsMap = readJSON(KEYS.BOOK_GRANTS, {});
        const userGrants = Array.isArray(grantsMap[email]) ? grantsMap[email] : [];
        const nowMs = Date.now();

        const validGrant = userGrants.find((g) => {
            if (g.bookId !== bookId) return false;
            if (g.grantDuration === "permanent" || !g.expiresAt) return true;
            return new Date(g.expiresAt).getTime() >= nowMs;
        });

        if (validGrant) {
            return {
                allowed: true,
                mode: "full",
                canDownloadPdf: false,
                label:
                    validGrant.grantDuration === "permanent"
                        ? "Acceso Permanente"
                        : `Acceso Temporal (${validGrant.courseTitle})`
            };
        }

        // Revisar si cuenta con "Permiso de lectura rápida" de 24h aprobado por un compañero del foro
        const quickRequests = readJSON(KEYS.QUICK_READ_REQUESTS, []);
        const activeQuick = quickRequests.find(
            (qr) =>
                qr.bookId === bookId &&
                norm(qr.requesterEmail) === email &&
                qr.status === "approved" &&
                qr.expiresAt &&
                new Date(qr.expiresAt).getTime() > nowMs
        );

        if (activeQuick) {
            const total = (book.pages || []).length || 1;
            const center = Math.min(Math.max(1, Number(activeQuick.centerPage) || 1), total);
            const allowedSet = Array.from(
                new Set([Math.max(1, center - 1), center, Math.min(total, center + 1)])
            );
            return {
                allowed: true,
                mode: "quick_read",
                canDownloadPdf: false,
                centerPage: center,
                allowedPages: allowedSet,
                expiresAt: activeQuick.expiresAt,
                label: `Lectura rápida 24h (Págs. ${allowedSet.join(", ")})`
            };
        }

        // Sin acceso: buscar cursos recomendados que incluyan este libro o coincidan con sus etiquetas
        const academic = window.MCME_ACADEMIC_STORE;
        const allCourses = academic && academic.getCourses ? academic.getCourses() : [];

        const matchingCourses = allCourses.filter((c) => {
            const hasExplicit =
                Array.isArray(c.supportBooks) && c.supportBooks.some((sb) => sb.bookId === book.id);
            const linkedInBook =
                Array.isArray(book.linkedCourses) && book.linkedCourses.some((lc) => lc.courseId === c.id);
            const tagOverlap =
                Array.isArray(c.tags) &&
                Array.isArray(book.tags) &&
                c.tags.some((t) => book.tags.map((x) => x.toLowerCase()).includes(t.toLowerCase()));
            return hasExplicit || linkedInBook || tagOverlap;
        });

        return {
            allowed: false,
            canDownloadPdf: false,
            recommendedCourses: matchingCourses
        };
    }

    /* ==========================================================================
       3. PERMISO DE LECTURA RÁPIDA (1 DÍA · PÁGINA ANTERIOR, ACTUAL Y SIGUIENTE)
       ========================================================================== */
    function requestQuickReadPermission(payload) {
        const book = getBookById(payload.bookId);
        if (!book) return { ok: false, message: "Libro no encontrado." };

        const reqEmail = norm(payload.requesterEmail);
        const ownerEmail = norm(payload.quoteOwnerEmail);

        if (reqEmail === ownerEmail) {
            return { ok: false, message: "Eres el mismo autor de esta publicación." };
        }

        const list = readJSON(KEYS.QUICK_READ_REQUESTS, []);
        const existing = list.find(
            (r) =>
                r.bookId === payload.bookId &&
                Number(r.centerPage) === Number(payload.centerPage) &&
                norm(r.requesterEmail) === reqEmail &&
                r.status === "pending"
        );

        if (existing) {
            return { ok: false, message: "Ya enviaste solicitud de lectura rápida a este compañero." };
        }

        const newReq = {
            id: "qr-" + Date.now(),
            bookId: book.id,
            bookTitle: book.title,
            centerPage: Number(payload.centerPage) || 1,
            quotedText: payload.quotedText || "",
            requesterEmail: reqEmail,
            requesterName: payload.requesterName || reqEmail,
            quoteOwnerEmail: ownerEmail,
            status: "pending",
            createdAt: new Date().toISOString(),
            expiresAt: null
        };

        list.unshift(newReq);
        writeJSON(KEYS.QUICK_READ_REQUESTS, list);

        notifyUserSafe(ownerEmail, {
            title: "Solicitud de Permiso de Lectura Rápida (Foro)",
            message: `${newReq.requesterName} quiere debatir tu cita de "${book.title}" (Pág. ${newReq.centerPage}). ¿Conceder acceso de 24h a páginas ${Math.max(1, newReq.centerPage - 1)}-${newReq.centerPage + 1}?`,
            quickReadRequestId: newReq.id
        });

        return {
            ok: true,
            message: "Solicitud enviada al inicio del compañero. Al aceptarla tendrás 24 horas para leer la página anterior, actual y siguiente."
        };
    }

    function getPendingQuickReadRequestsForUser(userEmail) {
        const email = norm(userEmail);
        return readJSON(KEYS.QUICK_READ_REQUESTS, []).filter(
            (r) => r.status === "pending" && norm(r.quoteOwnerEmail) === email
        );
    }

    function resolveQuickReadRequest(requestId, decision) {
        const list = readJSON(KEYS.QUICK_READ_REQUESTS, []);
        const idx = list.findIndex((r) => r.id === requestId);
        if (idx === -1) return { ok: false, message: "Solicitud no encontrada." };

        const req = list[idx];
        if (decision === "approved") {
            req.status = "approved";
            req.expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
        } else {
            req.status = "rejected";
        }
        list[idx] = req;
        writeJSON(KEYS.QUICK_READ_REQUESTS, list);

        notifyUserSafe(req.requesterEmail, {
            title:
                req.status === "approved"
                    ? "✓ Permiso de lectura rápida activo (24h)"
                    : "Solicitud de lectura rápida declinada",
            message:
                req.status === "approved"
                    ? `Ya puedes abrir "${req.bookTitle}" alrededor de la página ${req.centerPage} (anterior, actual y siguiente) durante 1 día.`
                    : `No se concedió lectura rápida para "${req.bookTitle}".`
        });

        return { ok: true, request: req };
    }

    /* ==========================================================================
       4. SUBRAYADOS, NOTAS INDEXADAS Y PRESETS DE APPS POR USUARIO
       ========================================================================== */
    function getUserAnnotations(userEmail, bookIdOptional) {
        const email = norm(userEmail);
        const map = readJSON(KEYS.ANNOTATIONS, {});
        const list = Array.isArray(map[email]) ? map[email] : [];
        if (!bookIdOptional) return list;
        return list.filter((a) => a.bookId === bookIdOptional);
    }

    function addAnnotation(userEmail, payload) {
        const email = norm(userEmail);
        const book = getBookById(payload.bookId);
        if (!book) return { ok: false, message: "Libro no encontrado." };

        const map = readJSON(KEYS.ANNOTATIONS, {});
        const list = Array.isArray(map[email]) ? map[email] : [];

        const record = {
            id: "ann-" + Date.now(),
            bookId: book.id,
            bookTitle: book.title,
            pageNumber: Number(payload.pageNumber) || 1,
            targetType: payload.targetType === "figure" ? "figure" : "text", // "text" | "figure"
            selectedText: String(payload.selectedText || "").trim(),
            figureId: payload.figureId || "",
            figureCaption: payload.figureCaption || "",
            highlightColor: payload.highlightColor || "sky",
            noteText: String(payload.noteText || "").trim(),
            hasNote: Boolean(String(payload.noteText || "").trim() || payload.appPreset),
            appPreset: payload.appPreset || null, // { appId, appName, summaryLabel, state: {...} }
            createdAt: new Date().toISOString(),
            dateLabel: new Date().toLocaleDateString("es-MX", { day: "2-digit", month: "short" })
        };

        list.unshift(record);
        map[email] = list;
        writeJSON(KEYS.ANNOTATIONS, map);

        return { ok: true, annotation: record };
    }

    function deleteAnnotation(userEmail, annotationId) {
        const email = norm(userEmail);
        const map = readJSON(KEYS.ANNOTATIONS, {});
        const list = Array.isArray(map[email]) ? map[email] : [];
        map[email] = list.filter((a) => a.id !== annotationId);
        writeJSON(KEYS.ANNOTATIONS, map);
    }

    /* ==========================================================================
       5. ESTADO GLOBAL DEL MODO SOBREPOSICIÓN (FLOATING MINI-READER)
       ========================================================================== */
    function getOverlayState(userEmail) {
        const email = norm(userEmail);
        const map = readJSON(KEYS.OVERLAY_STATE, {});
        return map[email] || null;
    }

    function setOverlayState(userEmail, stateOrNull) {
        const email = norm(userEmail);
        const map = readJSON(KEYS.OVERLAY_STATE, {});
        if (!stateOrNull) {
            delete map[email];
        } else {
            map[email] = {
                ...stateOrNull,
                updatedAt: new Date().toISOString()
            };
        }
        writeJSON(KEYS.OVERLAY_STATE, map);
        window.dispatchEvent(new CustomEvent("mcme:book-overlay-changed"));
    }

    window.MCME_LIBRARY_STORE = {
        getBooks,
        getBookById,
        uploadBookByTeacher,
        attachBookToCourseRecord,
        getPendingBookLinkRequestsForTeacher,
        resolveBookLinkRequest,
        registerCourseBooksForStudent,
        hasStudentActivatedCourseBooks,
        checkUserBookAccess,
        requestQuickReadPermission,
        getPendingQuickReadRequestsForUser,
        resolveQuickReadRequest,
        getUserAnnotations,
        addAnnotation,
        deleteAnnotation,
        getOverlayState,
        setOverlayState
    };
})();