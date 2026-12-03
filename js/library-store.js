/* ==========================================================================
   MCME Medical Courses - Motor Cloud de Librería, Lectura y Notas Colaborativas
   Archivo: js/library-store.js
   Versión: v1.0.0
   Propósito: Gestionar libros PDF/Word (con imágenes e hipervínculos), ramas
              médicas, precios individuales, licencias por curso (temporales o
              permanentes sin perder notas), progreso de lectura ("Continuar"),
              favoritos/guardados, subrayados, notas en tiempo real editables,
              compartición de notas por correo, vínculo desacoplado con Apps y
              acceso contextual de 24h (pág. anterior, actual y siguiente) desde Foro.
              Preparado para concurrencia multiusuario en SQL / API REST (Fase 2).
   ========================================================================== */

(function initLibraryStore() {
    const KEYS = {
        BOOKS: "mcme_lib_books_v2",
        BOOK_GRANTS: "mcme_lib_user_grants_v2",
        BOOK_PURCHASES: "mcme_lib_user_purchases_v1",
        USER_SHELF: "mcme_lib_user_shelf_v1", // Favoritos, Guardados y Última página leída
        HIGHLIGHTS: "mcme_lib_highlights_v1",
        NOTES: "mcme_lib_notes_v1",
        FORUM_PASSES: "mcme_lib_forum_24h_passes_v1",
        OVERLAY_STATE: "mcme_lib_overlay_state_v1"
    };

    const MEDICAL_BRANCHES = [
        "Cardiología",
        "Toxicología",
        "Urgencias Médicas",
        "Medicina Interna",
        "Farmacología Clínica",
        "Neurología",
        "Anatomía y Fisiología",
        "Semiología Clínica",
        "Pediatría",
        "Cirugía General"
    ];

    const SEED_BOOKS = [
        {
            id: "bk-tox-01",
            title: "Toxicología Clínica y Artrópodos de Importancia Médica",
            author: "Dr. H. Vance & Dra. L. Villalobos",
            branch: "Toxicología",
            tags: ["Arácnidos", "Alacranismo", "Faboterápicos", "Urgencias"],
            format: "PDF",
            accessType: "course_or_paid", // "free" | "course_or_paid"
            priceMXN: 490, // Precio solo para quienes NO estén en el curso vinculado
            fileDataUrl: "",
            fileName: "Toxicologia_Clinica_MCME.pdf",
            uploadedByEmail: "maestro@gmail.com",
            uploadedByName: "Dr. Roberto Méndez (Maestro)",
            linkedCourses: [], // [{ courseId, courseTitle, grantDuration: "temporary" | "permanent" }]
            pages: [
                {
                    pageNumber: 1,
                    heading: "Capítulo 1: Loxoscelismo Cutáneo y Viscerocutáneo",
                    blocks: [
                        {
                            type: "p",
                            text: "El veneno de Loxosceles contiene esfingomielinasa D, enzima responsable de desencadenar agregación plaquetaria, inflamación endotelial intensa y necrosis dérmica gravitacional en las primeras horas."
                        },
                        {
                            type: "figure",
                            caption: "Figura 1.1 — Placa livedoide (signo rojo, blanco y azul) característica por mordedura de Loxosceles.",
                            svgType: "spider"
                        },
                        {
                            type: "p",
                            text: "La vigilancia de hemólisis intravascular, hemoglobinuria y lesión renal aguda es obligatoria durante las primeras 72 horas de evolución clínica."
                        },
                        {
                            type: "link",
                            label: "Consultar protocolo de faboterapia en App de Toxicología →",
                            href: "../apps/apps.html?app=toxicologia-3d"
                        }
                    ]
                },
                {
                    pageNumber: 2,
                    heading: "Capítulo 2: Latrodectismo y Tormenta Autonómica",
                    blocks: [
                        {
                            type: "p",
                            text: "La alfa-latrotoxina induce descarga masiva presináptica de acetilcolina y catecolaminas en la placa neuromuscular, generando rigidez abdominal intensa, diaforesis e hipertensión arterial."
                        },
                        {
                            type: "p",
                            text: "El diagnóstico diferencial temprano evita laparotomías innecesarias al confundirse con abdomen agudo quirúrgico."
                        }
                    ]
                },
                {
                    pageNumber: 3,
                    heading: "Capítulo 3: Intoxicación por Picadura de Centruroides",
                    blocks: [
                        {
                            type: "p",
                            text: "Las toxinas beta modifican los canales de sodio dependientes de voltaje, provocando sialorrea, nistagmo, sensación de cuerpo extraño faríngeo y fasciculaciones linguales."
                        },
                        {
                            type: "figure",
                            caption: "Figura 3.1 — Alteración de compuerta en canales Nav por neurotoxinas de escorpión.",
                            svgType: "molecule"
                        },
                        {
                            type: "p",
                            text: "La estadificación clínica en Grados I, II y III determina el número de frascos de antiveneno faboterápico intravenoso requeridos en sala de choque."
                        }
                    ]
                },
                {
                    pageNumber: 4,
                    heading: "Capítulo 4: Medidas de Soporte y Contraindicaciones",
                    blocks: [
                        {
                            type: "p",
                            text: "Quedan contraindicados los torniquetes, la succión local y las incisiones sobre el sitio de inoculación por incrementar el daño tisular y el riesgo infeccioso."
                        },
                        {
                            type: "p",
                            text: "Mantén monitorización electrocardiográfica continua, control analgésico escalonado y profilaxis antitetánica vigente."
                        }
                    ]
                }
            ],
            createdAt: "2026-11-28T10:00:00.000Z"
        },
        {
            id: "bk-free-cardio-02",
            title: "Atlas Abierto de Semiología y Electrocardiografía Clínica",
            author: "Consejo Académico MCME",
            branch: "Cardiología",
            tags: ["ECG", "Semiología", "Soplos", "Isquemia"],
            format: "DOCX",
            accessType: "free",
            priceMXN: 0,
            fileDataUrl: "",
            fileName: "Atlas_Semiologia_ECG.docx",
            uploadedByEmail: "maestro@gmail.com",
            uploadedByName: "Dr. Roberto Méndez (Maestro)",
            linkedCourses: [],
            pages: [
                {
                    pageNumber: 1,
                    heading: "Unidad 1: Sistemática de Lectura del Electrocardiograma",
                    blocks: [
                        {
                            type: "p",
                            text: "Toda interpretación electrocardiográfica ordenada inicia verificando calibración estándar (25 mm/s y 10 mm/mV), ritmo sinusal, frecuencia cardíaca, eje QRS y progresión de onda R."
                        },
                        {
                            type: "figure",
                            caption: "Figura 1.1 — Correlación anatómica de derivaciones precordiales V1 a V6.",
                            svgType: "ecg"
                        },
                        {
                            type: "link",
                            label: "Ver videoclases complementarias en Nube MCME →",
                            href: "../nube/nube.html"
                        }
                    ]
                },
                {
                    pageNumber: 2,
                    heading: "Unidad 2: Auscultación Dinámica de Focos Cardíacos",
                    blocks: [
                        {
                            type: "p",
                            text: "La maniobra de inspiración profunda (signo de Rivero-Carvallo) incrementa el retorno venoso hacia cavidades derechas, intensificando los soplos originados en válvula tricúspide y pulmonar."
                        },
                        {
                            type: "p",
                            text: "La presencia de tercer ruido (R3) ventricular izquierdo se asocia estrechamente con disfunción sistólica y elevación de presiones de llenado."
                        }
                    ]
                },
                {
                    pageNumber: 3,
                    heading: "Unidad 3: Síndrome Coronario Agudo con Elevación del ST",
                    blocks: [
                        {
                            type: "p",
                            text: "El supradesnivel convexo del segmento ST en dos o más derivaciones contiguas anatomofuncionales exige activar estrategia de reperfusión inmediata."
                        },
                        {
                            type: "p",
                            text: "En todo infarto de cara inferior (DII, DIII y aVF) solicita derivaciones derechas V3R y V4R para descartar extensión a ventrículo derecho antes de administrar nitratos."
                        }
                    ]
                }
            ],
            createdAt: "2026-11-30T14:00:00.000Z"
        }
    ];

    function readJSON(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch (err) {
            console.error("MCME Library Store read error:", err);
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

    function notifyUser(targetEmail, payload) {
        const academic = window.MCME_ACADEMIC_STORE;
        if (academic && typeof academic.pushNotification === "function") {
            academic.pushNotification(targetEmail, payload);
        }
    }

    function getMedicalBranches() {
        return [...MEDICAL_BRANCHES];
    }

    /* ==========================================================================
       1. CATÁLOGO DE LIBROS Y SUBIDA DOCENTE (PDF / WORD CON HIPERVÍNCULOS E IMÁGENES)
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
     * Convierte contenido enriquecido o texto estructurado en páginas interactivas
     * conservando párrafos, imágenes embebidas y enlaces/hipervínculos clicables.
     */
    function buildInteractivePages(rawContent, bookTitle, embeddedImages, embeddedLinks) {
        const text = String(rawContent || "").trim();
        const imgs = Array.isArray(embeddedImages) ? embeddedImages : [];
        const links = Array.isArray(embeddedLinks) ? embeddedLinks : [];

        if (!text) {
            const defaultBlocks = [
                {
                    type: "p",
                    text: `Documento "${bookTitle}" cargado en el visor seguro de Librería MCME. Selecciona cualquier texto o haz clic derecho para subrayar, crear notas, vincular Apps o preguntar en el Foro.`
                }
            ];
            imgs.forEach((im) =>
                defaultBlocks.push({ type: "image", src: im.src, caption: im.caption || "Ilustración clínica" })
            );
            links.forEach((lk) =>
                defaultBlocks.push({ type: "link", label: lk.label || lk.href, href: lk.href })
            );
            return [{ pageNumber: 1, heading: `${bookTitle} — Página 1`, blocks: defaultBlocks }];
        }

        // Soporta separación explícita de páginas con "---" o paginación automática cada 3 párrafos
        const rawPages = text.includes("\n---")
            ? text.split(/\n\s*---\s*\n?/g).map((s) => s.trim()).filter(Boolean)
            : null;

        let chunks = [];
        if (rawPages && rawPages.length > 0) {
            chunks = rawPages.map((pageStr) =>
                pageStr.split(/\n+/).map((l) => l.trim()).filter(Boolean)
            );
        } else {
            const lines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
            for (let i = 0; i < lines.length; i += 3) {
                chunks.push(lines.slice(i, i + 3));
            }
        }

        return chunks.map((linesGroup, idx) => {
            const blocks = linesGroup.map((line) => {
                // Detecta hipervínculos tipo [Texto](https://...) automáticamente
                const mdLink = line.match(/^\[(.+?)\]\((https?:\/\/[^\s)]+|\.\.\/[^\s)]+)\)$/);
                if (mdLink) {
                    return { type: "link", label: mdLink[1], href: mdLink[2] };
                }
                return { type: "p", text: line };
            });

            if (idx === 0) {
                imgs.forEach((im) =>
                    blocks.push({ type: "image", src: im.src, caption: im.caption || "Figura del documento" })
                );
                links.forEach((lk) =>
                    blocks.push({ type: "link", label: lk.label || lk.href, href: lk.href })
                );
            }

            return {
                pageNumber: idx + 1,
                heading: `Página ${idx + 1}`,
                blocks
            };
        });
    }

    /**
     * Subida de libro por Profesor (soporta PDF o Word, curso opcional y precio individual).
     */
    function uploadBookByTeacher(payload, teacherSession) {
        const title = String(payload.title || "").trim();
        const branch = String(payload.branch || "").trim() || "Medicina Interna";

        if (!title) {
            return { ok: false, message: "Ingresa el título del libro antes de publicarlo." };
        }

        const isFree = payload.accessType === "free";
        const priceMXN = isFree ? 0 : Math.max(0, Number(payload.priceMXN) || 0);
        const format = String(payload.format || "PDF").toUpperCase();

        const pages = buildInteractivePages(
            payload.rawTextContent,
            title,
            payload.embeddedImages,
            payload.embeddedLinks
        );

        const newBook = {
            id: "bk-" + Date.now(),
            title,
            author: String(payload.author || teacherSession.names || "Cátedra MCME").trim(),
            branch,
            tags: Array.isArray(payload.tags) ? payload.tags : [],
            format, // "PDF" | "DOCX"
            accessType: isFree ? "free" : "course_or_paid",
            priceMXN,
            fileDataUrl: payload.fileDataUrl || "",
            fileName: payload.fileName || `${title.replace(/\s+/g, "_")}.${format.toLowerCase()}`,
            uploadedByEmail: norm(teacherSession.email),
            uploadedByName: teacherSession.names || "Profesor MCME",
            linkedCourses: [],
            pages,
            createdAt: new Date().toISOString()
        };

        // Vinculación opcional por nombre o ID de curso desde "Cursos y módulos"
        const courseQuery = String(payload.linkedCourseIdOrName || "").trim();
        if (!isFree && courseQuery) {
            const academic = window.MCME_ACADEMIC_STORE;
            const allCourses = academic && academic.getCourses ? academic.getCourses() : [];
            const matchedCourse = allCourses.find(
                (c) =>
                    c.id === courseQuery ||
                    c.title.toLowerCase() === courseQuery.toLowerCase()
            );

            if (matchedCourse) {
                const grantDuration = payload.grantDuration === "permanent" ? "permanent" : "temporary";
                newBook.linkedCourses.push({
                    courseId: matchedCourse.id,
                    courseTitle: matchedCourse.title,
                    grantDuration
                });
                syncCourseBookLink(matchedCourse.id, newBook.id, newBook.title, grantDuration);
            }
        }

        const books = getBooks();
        books.unshift(newBook);
        const saved = writeJSON(KEYS.BOOKS, books);
        if (!saved) {
            return {
                ok: false,
                message: "El archivo adjunto supera la memoria local del navegador (~2.4 MB en demo sin servidor). Usa un archivo más ligero."
            };
        }

        return {
            ok: true,
            message: `Libro "${newBook.title}" publicado en la Librería Cloud.`,
            book: newBook
        };
    }

    /**
     * Vincula uno o varios libros a un curso especificando acceso "temporary" o "permanent"
     * por cada libro (usado también desde el creador de cursos en /cursos/).
     */
    function syncCourseBookLink(courseId, bookId, bookTitle, grantDuration) {
        const duration = grantDuration === "permanent" ? "permanent" : "temporary";

        try {
            const rawCourses = localStorage.getItem("mcme_real_courses_v2");
            if (rawCourses) {
                const courses = JSON.parse(rawCourses);
                const cIdx = courses.findIndex((c) => c.id === courseId);
                if (cIdx >= 0) {
                    courses[cIdx].linkedLibraryBooks = Array.isArray(courses[cIdx].linkedLibraryBooks)
                        ? courses[cIdx].linkedLibraryBooks
                        : [];
                    const existing = courses[cIdx].linkedLibraryBooks.findIndex((b) => b.bookId === bookId);
                    const item = { bookId, bookTitle, grantDuration: duration };
                    if (existing >= 0) courses[cIdx].linkedLibraryBooks[existing] = item;
                    else courses[cIdx].linkedLibraryBooks.push(item);
                    localStorage.setItem("mcme_real_courses_v2", JSON.stringify(courses));
                }
            }
        } catch (err) {
            console.warn("syncCourseBookLink warning:", err);
        }

        const books = getBooks();
        const bIdx = books.findIndex((b) => b.id === bookId);
        if (bIdx >= 0) {
            const academic = window.MCME_ACADEMIC_STORE;
            const courseObj = academic && academic.getCourseById ? academic.getCourseById(courseId) : null;
            books[bIdx].linkedCourses = Array.isArray(books[bIdx].linkedCourses)
                ? books[bIdx].linkedCourses
                : [];
            const lIdx = books[bIdx].linkedCourses.findIndex((lc) => lc.courseId === courseId);
            const rel = {
                courseId,
                courseTitle: courseObj ? courseObj.title : "Curso MCME",
                grantDuration: duration
            };
            if (lIdx >= 0) books[bIdx].linkedCourses[lIdx] = rel;
            else books[bIdx].linkedCourses.push(rel);
            writeJSON(KEYS.BOOKS, books);
        }
    }

    function linkMultipleBooksToCourse(courseId, bookSelections) {
        // bookSelections: [{ bookId, grantDuration: "temporary" | "permanent" }]
        if (!Array.isArray(bookSelections)) return;
        bookSelections.forEach((sel) => {
            const bk = getBookById(sel.bookId);
            if (bk) {
                syncCourseBookLink(courseId, bk.id, bk.title, sel.grantDuration);
            }
        });
    }

    /* ==========================================================================
       2. DESBLOQUEO POR CURSO, COMPRA INDIVIDUAL Y PASE DE 24H DESDE EL FORO
       ========================================================================== */
    function unlockCourseBooksForStudent(studentEmail, courseId) {
        const email = norm(studentEmail);
        const academic = window.MCME_ACADEMIC_STORE;
        const course = academic && academic.getCourseById ? academic.getCourseById(courseId) : null;
        if (!course) return { ok: false, message: "Curso no encontrado." };

        // Combina libros guardados en el curso + libros que apunten al curso
        const fromCourse = Array.isArray(course.linkedLibraryBooks) ? course.linkedLibraryBooks : [];
        const fromBooks = getBooks()
            .filter((b) => (b.linkedCourses || []).some((lc) => lc.courseId === courseId))
            .map((b) => {
                const rel = b.linkedCourses.find((lc) => lc.courseId === courseId);
                return { bookId: b.id, bookTitle: b.title, grantDuration: rel.grantDuration };
            });

        const mergedMap = {};
        [...fromCourse, ...fromBooks].forEach((item) => {
            mergedMap[item.bookId] = item;
        });
        const finalBooks = Object.values(mergedMap);

        if (finalBooks.length === 0) {
            return { ok: false, message: "Este curso no tiene libros vinculados todavía." };
        }

        const grantsMap = readJSON(KEYS.BOOK_GRANTS, {});
        const userGrants = Array.isArray(grantsMap[email]) ? grantsMap[email] : [];

        finalBooks.forEach((item) => {
            const isPerm = item.grantDuration === "permanent";
            const expiresAt = isPerm
                ? null
                : course.endDate
                ? new Date(course.endDate + "T23:59:59").toISOString()
                : null;

            const idx = userGrants.findIndex(
                (g) => g.bookId === item.bookId && g.courseId === course.id
            );
            const grantRecord = {
                bookId: item.bookId,
                bookTitle: item.bookTitle,
                courseId: course.id,
                courseTitle: course.title,
                grantDuration: isPerm ? "permanent" : "temporary",
                expiresAt,
                unlockedAt: new Date().toISOString()
            };

            if (idx >= 0) userGrants[idx] = grantRecord;
            else userGrants.push(grantRecord);
        });

        grantsMap[email] = userGrants;
        writeJSON(KEYS.BOOK_GRANTS, grantsMap);

        return {
            ok: true,
            count: finalBooks.length,
            message: `¡Se agregaron ${finalBooks.length} libro(s) del curso a tu Librería!`
        };
    }

    function hasStudentUnlockedCourseBooks(studentEmail, courseId) {
        const email = norm(studentEmail);
        const grants = readJSON(KEYS.BOOK_GRANTS, {})[email] || [];
        return grants.some((g) => g.courseId === courseId);
    }

    function purchaseBookIndividually(studentEmail, bookId) {
        const email = norm(studentEmail);
        const book = getBookById(bookId);
        if (!book) return { ok: false, message: "Libro no encontrado." };

        const purchasesMap = readJSON(KEYS.BOOK_PURCHASES, {});
        const list = Array.isArray(purchasesMap[email]) ? purchasesMap[email] : [];

        if (list.some((p) => p.bookId === bookId)) {
            return { ok: true, message: "Este libro ya forma parte de tus libros comprados." };
        }

        list.unshift({
            bookId: book.id,
            bookTitle: book.title,
            paidMXN: book.priceMXN || 0,
            purchasedAt: new Date().toISOString()
        });
        purchasesMap[email] = list;
        writeJSON(KEYS.BOOK_PURCHASES, purchasesMap);

        notifyUser(email, {
            title: "✓ Libro adquirido permanentemente",
            message: `Ya tienes acceso completo e ilimitado a "${book.title}" en tu Librería.`
        });

        return {
            ok: true,
            message: `¡Compra registrada! Ya tienes acceso permanente a "${book.title}".`
        };
    }

    function getUserPurchasedBookIds(userEmail) {
        const email = norm(userEmail);
        const list = readJSON(KEYS.BOOK_PURCHASES, {})[email] || [];
        return list.map((p) => p.bookId);
    }

    /**
     * Otorga automáticamente el pase de 24 horas para ver página N-1, N y N+1
     * cuando un usuario sin el libro abre una cita desde el Foro.
     */
    function grantForumPreviewPass24h(userEmail, bookId, centerPage) {
        const email = norm(userEmail);
        const book = getBookById(bookId);
        if (!email || !book) return null;

        const passesMap = readJSON(KEYS.FORUM_PASSES, {});
        const userPasses = Array.isArray(passesMap[email]) ? passesMap[email] : [];
        const nowMs = Date.now();
        const keyId = `${bookId}_p${centerPage}`;

        let active = userPasses.find(
            (p) => p.keyId === keyId && new Date(p.expiresAt).getTime() > nowMs
        );

        if (!active) {
            const totalPages = (book.pages || []).length || 1;
            const cPage = Math.min(Math.max(1, Number(centerPage) || 1), totalPages);
            const allowedPages = Array.from(
                new Set([Math.max(1, cPage - 1), cPage, Math.min(totalPages, cPage + 1)])
            );

            active = {
                keyId,
                bookId,
                centerPage: cPage,
                allowedPages,
                expiresAt: new Date(nowMs + 24 * 60 * 60 * 1000).toISOString()
            };
            userPasses.unshift(active);
            passesMap[email] = userPasses;
            writeJSON(KEYS.FORUM_PASSES, passesMap);
        }

        return active;
    }

    /**
     * Verifica el acceso exacto de un usuario a un libro:
     * - Profesores: Acceso completo + PUEDEN DESCARGAR el archivo original.
     * - Alumnos:
     *   a) Libro gratuito -> completo (sin descarga).
     *   b) Libro comprado -> completo permanente (sin descarga).
     *   c) Libro desbloqueado por curso vigente (o permanente) -> completo (sin descarga).
     *   d) Si expiró el curso temporal -> pierde acceso al texto del libro, PERO CONSERVA SUS NOTAS.
     *   e) Si viene desde un enlace de cita del Foro -> modo "forum_preview_24h" (solo páginas N-1, N, N+1 por 24h).
     */
    function evaluateBookAccess(session, bookId, options) {
        const opts = options || {};
        const book = getBookById(bookId);
        if (!book || !session) return { allowed: false, canDownload: false };

        const email = norm(session.email);

        // 1. Profesor: acceso total a toda la librería + descarga habilitada
        if (session.role === "teacher") {
            return {
                allowed: true,
                mode: "full",
                canDownload: true,
                badge: "Acceso Total Docente (Descarga habilitada)",
                book
            };
        }

        // 2. Libro gratuito
        if (book.accessType === "free") {
            return {
                allowed: true,
                mode: "full",
                canDownload: false,
                badge: "Libro Gratuito",
                book
            };
        }

        // 3. Libro comprado individualmente
        if (getUserPurchasedBookIds(email).includes(bookId)) {
            return {
                allowed: true,
                mode: "full",
                canDownload: false,
                badge: "Comprado · Acceso Permanente",
                book
            };
        }

        // 4. Licencia por Curso (verifica si es permanente o si la fecha fin del curso sigue vigente)
        const grants = readJSON(KEYS.BOOK_GRANTS, {})[email] || [];
        const nowMs = Date.now();
        let expiredCourseGrant = false;

        for (const g of grants) {
            if (g.bookId !== bookId) continue;
            if (g.grantDuration === "permanent" || !g.expiresAt) {
                return {
                    allowed: true,
                    mode: "full",
                    canDownload: false,
                    badge: `Permanente por curso (${g.courseTitle})`,
                    book
                };
            }
            if (new Date(g.expiresAt).getTime() >= nowMs) {
                return {
                    allowed: true,
                    mode: "full",
                    canDownload: false,
                    badge: `Activo durante el curso (${g.courseTitle})`,
                    book
                };
            } else {
                expiredCourseGrant = true;
            }
        }

        // Cursos vinculados actuales donde el alumno puede inscribirse
        const academic = window.MCME_ACADEMIC_STORE;
        const allCourses = academic && academic.getCourses ? academic.getCourses() : [];
        const availableCourses = allCourses.filter(
            (c) =>
                (book.linkedCourses || []).some((lc) => lc.courseId === c.id) ||
                (c.linkedLibraryBooks || []).some((lb) => lb.bookId === book.id)
        );

        // 5. Si abrió desde el Foro (o ya tiene un pase de 24h vigente), permite ver N-1, N y N+1
        if (opts.fromForumPage) {
            const pass = grantForumPreviewPass24h(email, bookId, opts.fromForumPage);
            if (pass) {
                return {
                    allowed: true,
                    mode: "forum_preview_24h",
                    canDownload: false,
                    allowedPages: pass.allowedPages,
                    centerPage: pass.centerPage,
                    expiresAt: pass.expiresAt,
                    badge: `Vista Foro 24h (Págs. ${pass.allowedPages.join(", ")})`,
                    availableCourses,
                    priceMXN: book.priceMXN || 0,
                    book
                };
            }
        }

        const existingPasses = readJSON(KEYS.FORUM_PASSES, {})[email] || [];
        const validPass = existingPasses.find(
            (p) => p.bookId === bookId && new Date(p.expiresAt).getTime() > nowMs
        );
        if (validPass) {
            return {
                allowed: true,
                mode: "forum_preview_24h",
                canDownload: false,
                allowedPages: validPass.allowedPages,
                centerPage: validPass.centerPage,
                expiresAt: validPass.expiresAt,
                badge: `Vista Foro 24h (Págs. ${validPass.allowedPages.join(", ")})`,
                availableCourses,
                priceMXN: book.priceMXN || 0,
                book
            };
        }

        return {
            allowed: false,
            canDownload: false,
            expiredCourseGrant, // Recuerda que sus notas siguen intactas aunque expiró el acceso temporal
            availableCourses,
            priceMXN: book.priceMXN || 0,
            book
        };
    }

    /* ==========================================================================
       3. ESTANTERÍA PERSONAL: FAVORITOS, GUARDADOS Y PROGRESO ("CONTINUAR LEYENDO")
       ========================================================================== */
    function getUserShelf(userEmail) {
        const email = norm(userEmail);
        const all = readJSON(KEYS.USER_SHELF, {});
        return (
            all[email] || {
                favorites: [], // [bookId]
                saved: [],     // [bookId]
                progress: {}   // { [bookId]: { currentPage, totalPages, updatedAt } }
            }
        );
    }

    function saveUserShelf(userEmail, shelfData) {
        const email = norm(userEmail);
        const all = readJSON(KEYS.USER_SHELF, {});
        all[email] = shelfData;
        writeJSON(KEYS.USER_SHELF, all);
    }

    function toggleBookFavorite(userEmail, bookId) {
        const shelf = getUserShelf(userEmail);
        if (shelf.favorites.includes(bookId)) {
            shelf.favorites = shelf.favorites.filter((id) => id !== bookId);
        } else {
            shelf.favorites.push(bookId);
        }
        saveUserShelf(userEmail, shelf);
        return shelf.favorites.includes(bookId);
    }

    function toggleBookSaved(userEmail, bookId) {
        const shelf = getUserShelf(userEmail);
        if (shelf.saved.includes(bookId)) {
            shelf.saved = shelf.saved.filter((id) => id !== bookId);
        } else {
            shelf.saved.push(bookId);
        }
        saveUserShelf(userEmail, shelf);
        return shelf.saved.includes(bookId);
    }

    function updateReadingProgress(userEmail, bookId, currentPage) {
        const book = getBookById(bookId);
        if (!book) return;
        const shelf = getUserShelf(userEmail);
        shelf.progress[bookId] = {
            currentPage: Number(currentPage) || 1,
            totalPages: (book.pages || []).length || 1,
            updatedAt: new Date().toISOString()
        };
        saveUserShelf(userEmail, shelf);
    }

    /* ==========================================================================
       4. SUBRAYADOS Y BORRADO DE SUBRAYADOS
       ========================================================================== */
    function getHighlights(userEmail, bookId, pageNumberOptional) {
        const email = norm(userEmail);
        const all = readJSON(KEYS.HIGHLIGHTS, {});
        const list = Array.isArray(all[email]) ? all[email] : [];
        return list.filter((h) => {
            if (bookId && h.bookId !== bookId) return false;
            if (pageNumberOptional && Number(h.pageNumber) !== Number(pageNumberOptional)) return false;
            return true;
        });
    }

    function addHighlight(userEmail, payload) {
        const email = norm(userEmail);
        const text = String(payload.text || "").trim();
        if (!text || !payload.bookId) return { ok: false };

        const all = readJSON(KEYS.HIGHLIGHTS, {});
        const list = Array.isArray(all[email]) ? all[email] : [];

        const record = {
            id: "hl-" + Date.now() + "-" + Math.floor(Math.random() * 999),
            bookId: payload.bookId,
            pageNumber: Number(payload.pageNumber) || 1,
            text,
            color: payload.color || "sky",
            authorEmail: email,
            createdAt: new Date().toISOString()
        };

        list.push(record);
        all[email] = list;
        writeJSON(KEYS.HIGHLIGHTS, all);
        return { ok: true, highlight: record };
    }

    function removeHighlight(userEmail, highlightId) {
        const email = norm(userEmail);
        const all = readJSON(KEYS.HIGHLIGHTS, {});
        const list = Array.isArray(all[email]) ? all[email] : [];
        all[email] = list.filter((h) => h.id !== highlightId);
        writeJSON(KEYS.HIGHLIGHTS, all);
        return { ok: true };
    }

    function removeHighlightByText(userEmail, bookId, pageNumber, selectedText) {
        const email = norm(userEmail);
        const clean = String(selectedText || "").trim().toLowerCase();
        const all = readJSON(KEYS.HIGHLIGHTS, {});
        const list = Array.isArray(all[email]) ? all[email] : [];
        const before = list.length;

        all[email] = list.filter((h) => {
            if (h.bookId !== bookId || Number(h.pageNumber) !== Number(pageNumber)) return true;
            const hLower = h.text.toLowerCase();
            return !(hLower === clean || hLower.includes(clean) || clean.includes(hLower));
        });

        writeJSON(KEYS.HIGHLIGHTS, all);
        return { ok: true, removedCount: before - all[email].length };
    }

    /* ==========================================================================
       5. NOTAS EN TIEMPO REAL (EDITABLES, RANGO DE PÁGINAS, APPS Y COMPARTIDOS)
       ========================================================================== */
    function getAllNotesRaw() {
        return readJSON(KEYS.NOTES, []);
    }

    function saveAllNotesRaw(notesArray) {
        writeJSON(KEYS.NOTES, notesArray);
    }

    function getNoteById(noteId) {
        return getAllNotesRaw().find((n) => n.id === noteId) || null;
    }

    /**
     * Crea o actualiza en tiempo real una nota sin límite de extensión.
     * Las notas NUNCA se pierden aunque expire el acceso temporal a un libro.
     */
    function upsertNoteRealtime(ownerSession, payload) {
        const allNotes = getAllNotesRaw();
        const ownerEmail = norm(ownerSession.email);
        const book = getBookById(payload.bookId);

        const existingIdx = payload.id
            ? allNotes.findIndex((n) => n.id === payload.id)
            : -1;

        const baseRecord = existingIdx >= 0 ? allNotes[existingIdx] : null;

        const updatedNote = {
            id: baseRecord ? baseRecord.id : "note-" + Date.now() + "-" + Math.floor(Math.random() * 999),
            ownerEmail,
            ownerName: ownerSession.names || ownerEmail,
            bookId: payload.bookId || (baseRecord && baseRecord.bookId) || "",
            bookTitle:
                (book && book.title) ||
                payload.bookTitle ||
                (baseRecord && baseRecord.bookTitle) ||
                "Nota General",
            bookBranch:
                (book && book.branch) ||
                payload.bookBranch ||
                (baseRecord && baseRecord.bookBranch) ||
                "Medicina",
            anchorQuote:
                payload.anchorQuote !== undefined
                    ? payload.anchorQuote
                    : baseRecord
                    ? baseRecord.anchorQuote
                    : "",
            pageStart: Number(payload.pageStart || (baseRecord && baseRecord.pageStart) || 1),
            pageEnd: Number(payload.pageEnd || payload.pageStart || (baseRecord && baseRecord.pageEnd) || 1),
            title:
                payload.title !== undefined
                    ? String(payload.title)
                    : baseRecord
                    ? baseRecord.title
                    : "Nota de estudio",
            content:
                payload.content !== undefined
                    ? String(payload.content)
                    : baseRecord
                    ? baseRecord.content
                    : "",
            linkedCourseId:
                payload.linkedCourseId !== undefined
                    ? payload.linkedCourseId
                    : baseRecord
                    ? baseRecord.linkedCourseId
                    : "",
            linkedModuleId:
                payload.linkedModuleId !== undefined
                    ? payload.linkedModuleId
                    : baseRecord
                    ? baseRecord.linkedModuleId
                    : "",
            favorite:
                payload.favorite !== undefined
                    ? Boolean(payload.favorite)
                    : baseRecord
                    ? Boolean(baseRecord.favorite)
                    : false,
            linkedApps:
                Array.isArray(payload.linkedApps)
                    ? payload.linkedApps
                    : baseRecord && Array.isArray(baseRecord.linkedApps)
                    ? baseRecord.linkedApps
                    : [],
            sharedWithEmails:
                Array.isArray(payload.sharedWithEmails)
                    ? payload.sharedWithEmails.map(norm)
                    : baseRecord && Array.isArray(baseRecord.sharedWithEmails)
                    ? baseRecord.sharedWithEmails
                    : [],
            createdAt: baseRecord ? baseRecord.createdAt : new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        if (existingIdx >= 0) {
            allNotes[existingIdx] = updatedNote;
        } else {
            allNotes.unshift(updatedNote);
        }

        saveAllNotesRaw(allNotes);
        return updatedNote;
    }

    function toggleNoteFavorite(noteId) {
        const all = getAllNotesRaw();
        const idx = all.findIndex((n) => n.id === noteId);
        if (idx === -1) return null;
        all[idx].favorite = !all[idx].favorite;
        all[idx].updatedAt = new Date().toISOString();
        saveAllNotesRaw(all);
        return all[idx];
    }

    function deleteNote(noteId, requesterEmail) {
        const email = norm(requesterEmail);
        const filtered = getAllNotesRaw().filter(
            (n) => !(n.id === noteId && norm(n.ownerEmail) === email)
        );
        saveAllNotesRaw(filtered);
    }

    /**
     * Comparte una nota con otro usuario por su correo electrónico.
     * Aparecerá automáticamente en la pestaña "Notas -> Compartidos" del destinatario.
     */
    function shareNoteWithEmail(noteId, senderSession, recipientEmail) {
        const target = norm(recipientEmail);
        if (!target || !target.includes("@")) {
            return { ok: false, message: "Ingresa un correo electrónico válido para compartir la nota." };
        }

        const all = getAllNotesRaw();
        const idx = all.findIndex((n) => n.id === noteId);
        if (idx === -1) return { ok: false, message: "Guarda primero algún contenido en la nota." };

        const note = all[idx];
        note.sharedWithEmails = Array.isArray(note.sharedWithEmails) ? note.sharedWithEmails : [];

        if (!note.sharedWithEmails.includes(target)) {
            note.sharedWithEmails.push(target);
            note.updatedAt = new Date().toISOString();
            all[idx] = note;
            saveAllNotesRaw(all);

            notifyUser(target, {
                title: "📝 Te compartieron una nota de Librería",
                message: `${senderSession.names || senderSession.email} compartió contigo la nota "${note.title || "Apunte clínico"}" del libro "${note.bookTitle}". Ábrela en Librería > Notas > Compartidos.`
            });
        }

        return {
            ok: true,
            message: `Nota compartida exitosamente con ${target}.`,
            note
        };
    }

    function attachAppCaseToNote(noteId, appCasePayload) {
        const all = getAllNotesRaw();
        const idx = all.findIndex((n) => n.id === noteId);
        if (idx === -1) return null;

        const note = all[idx];
        note.linkedApps = Array.isArray(note.linkedApps) ? note.linkedApps : [];

        const caseRecord = {
            linkId: "applink-" + Date.now(),
            appId: appCasePayload.appId,
            appName: appCasePayload.appName,
            caseTitle: appCasePayload.caseTitle || "Caso guardado",
            summary: appCasePayload.summary || "",
            savedState: appCasePayload.savedState || {},
            savedAt: new Date().toISOString()
        };

        // Si reeditó el mismo linkId lo actualiza; si es nuevo lo agrega a la lista desplegable
        if (appCasePayload.linkId) {
            const lIdx = note.linkedApps.findIndex((a) => a.linkId === appCasePayload.linkId);
            if (lIdx >= 0) note.linkedApps[lIdx] = { ...caseRecord, linkId: appCasePayload.linkId };
            else note.linkedApps.push(caseRecord);
        } else {
            note.linkedApps.push(caseRecord);
        }

        note.updatedAt = new Date().toISOString();
        all[idx] = note;
        saveAllNotesRaw(all);
        return note;
    }

    function removeLinkedAppFromNote(noteId, linkId) {
        const all = getAllNotesRaw();
        const idx = all.findIndex((n) => n.id === noteId);
        if (idx === -1) return null;
        all[idx].linkedApps = (all[idx].linkedApps || []).filter((a) => a.linkId !== linkId);
        saveAllNotesRaw(all);
        return all[idx];
    }

    function getUserOwnNotes(userEmail) {
        const email = norm(userEmail);
        return getAllNotesRaw().filter((n) => norm(n.ownerEmail) === email);
    }

    function getNotesSharedWithUser(userEmail) {
        const email = norm(userEmail);
        return getAllNotesRaw().filter(
            (n) => Array.isArray(n.sharedWithEmails) && n.sharedWithEmails.includes(email)
        );
    }

    /* ==========================================================================
       6. ESTADO DEL MINI-LECTOR FLOTANTE (OVERLAY)
       ========================================================================== */
    function getOverlayState(userEmail) {
        const email = norm(userEmail);
        return readJSON(KEYS.OVERLAY_STATE, {})[email] || null;
    }

    function setOverlayState(userEmail, stateOrNull) {
        const email = norm(userEmail);
        const map = readJSON(KEYS.OVERLAY_STATE, {});
        if (!stateOrNull) delete map[email];
        else map[email] = { ...stateOrNull, updatedAt: new Date().toISOString() };
        writeJSON(KEYS.OVERLAY_STATE, map);
        window.dispatchEvent(new CustomEvent("mcme:book-overlay-changed"));
    }

    window.MCME_LIBRARY_STORE = {
        getMedicalBranches,
        getBooks,
        getBookById,
        uploadBookByTeacher,
        syncCourseBookLink,
        linkMultipleBooksToCourse,
        unlockCourseBooksForStudent,
        hasStudentUnlockedCourseBooks,
        purchaseBookIndividually,
        getUserPurchasedBookIds,
        grantForumPreviewPass24h,
        evaluateBookAccess,
        getUserShelf,
        toggleBookFavorite,
        toggleBookSaved,
        updateReadingProgress,
        getHighlights,
        addHighlight,
        removeHighlight,
        removeHighlightByText,
        getNoteById,
        upsertNoteRealtime,
        toggleNoteFavorite,
        deleteNote,
        shareNoteWithEmail,
        attachAppCaseToNote,
        removeLinkedAppFromNote,
        getUserOwnNotes,
        getNotesSharedWithUser,
        getOverlayState,
        setOverlayState
    };
})();