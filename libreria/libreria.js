/* ==========================================================================
   MCME Medical Courses - Controlador de Librería Cloud con Extracción PDF/Word
   Archivo: libreria/libreria.js
   Versión: v1.1.0
   ========================================================================== */

(function initLibreriaController() {
    const SESSION_KEY = "mcme_active_session_v1";
    const libStore = window.MCME_LIBRARY_STORE;
    const pdfEngine = window.MCME_PDF_ENGINE;
    const academicStore = window.MCME_ACADEMIC_STORE;
    const appBridge = window.MCME_APP_BRIDGE;

    function getSession() {
        try {
            const raw = localStorage.getItem(SESSION_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch (err) {
            return null;
        }
    }

    const session = getSession();
    if (!session) {
        window.location.replace("../login/login.html");
        return;
    }

    const isTeacher = session.role === "teacher";

    const BRANCH_ICONS = {
        "Cardiología": "🫀",
        "Toxicología": "🕷️",
        "Urgencias Médicas": "🚑",
        "Medicina Interna": "🩺",
        "Farmacología Clínica": "💊",
        "Neurología": "🧠",
        "Anatomía y Fisiología": "🦴",
        "Semiología Clínica": "📋",
        "Pediatría": "👶",
        "Cirugía General": "🔬"
    };

    const libToast = document.getElementById("libToast");
    const libSearchInput = document.getElementById("libSearchInput");
    const openUploadBookBtn = document.getElementById("openUploadBookBtn");
    const libHubControls = document.getElementById("libHubControls");
    const tabBooksHub = document.getElementById("tabBooksHub");
    const tabNotesHub = document.getElementById("tabNotesHub");
    const branchFilterSelect = document.getElementById("branchFilterSelect");

    const booksShelfSection = document.getElementById("booksShelfSection");
    const shelfCategoryPills = document.getElementById("shelfCategoryPills");
    const booksGridContainer = document.getElementById("booksGridContainer");

    const notesHubSection = document.getElementById("notesHubSection");
    const notesFilterPills = document.getElementById("notesFilterPills");
    const createStandaloneNoteBtn = document.getElementById("createStandaloneNoteBtn");
    const notesGridContainer = document.getElementById("notesGridContainer");

    const bookReaderWorkspace = document.getElementById("bookReaderWorkspace");
    const closeReaderBackBtn = document.getElementById("closeReaderBackBtn");
    const readerAccessBadge = document.getElementById("readerAccessBadge");
    const pinFloatingReaderBtn = document.getElementById("pinFloatingReaderBtn");
    const teacherDownloadBookBtn = document.getElementById("teacherDownloadBookBtn");
    const forumPreviewBanner = document.getElementById("forumPreviewBanner");
    const readerBookHeader = document.getElementById("readerBookHeader");
    const readerPageCanvas = document.getElementById("readerPageCanvas");
    const prevPageBtn = document.getElementById("prevPageBtn");
    const nextPageBtn = document.getElementById("nextPageBtn");
    const pageIndicatorText = document.getElementById("pageIndicatorText");

    const btnHighlightSelection = document.getElementById("btnHighlightSelection");
    const btnRemoveHighlight = document.getElementById("btnRemoveHighlight");
    const btnNewNoteHere = document.getElementById("btnNewNoteHere");
    const btnLinkAppFromReader = document.getElementById("btnLinkAppFromReader");
    const btnAskInForum = document.getElementById("btnAskInForum");
    const readerContextMenu = document.getElementById("readerContextMenu");

    const realtimeSaveStatus = document.getElementById("realtimeSaveStatus");
    const noteQuotePreviewBox = document.getElementById("noteQuotePreviewBox");
    const noteTitleInput = document.getElementById("noteTitleInput");
    const notePageStartInput = document.getElementById("notePageStartInput");
    const notePageEndInput = document.getElementById("notePageEndInput");
    const noteCourseLinkSelect = document.getElementById("noteCourseLinkSelect");
    const noteContentTextarea = document.getElementById("noteContentTextarea");
    const linkedAppsCount = document.getElementById("linkedAppsCount");
    const linkedAppsListContainer = document.getElementById("linkedAppsListContainer");
    const addAppLinkFromNoteBtn = document.getElementById("addAppLinkFromNoteBtn");
    const shareNoteEmailInput = document.getElementById("shareNoteEmailInput");
    const shareNoteSubmitBtn = document.getElementById("shareNoteSubmitBtn");

    // Modal de carga automática PDF / Word
    const uploadBookModal = document.getElementById("uploadBookModal");
    const closeUploadBookBtn = document.getElementById("closeUploadBookBtn");
    const uploadBookForm = document.getElementById("uploadBookForm");
    const pdfDropzoneBox = document.getElementById("pdfDropzoneBox");
    const pdfDropzoneIcon = document.getElementById("pdfDropzoneIcon");
    const pdfDropzoneTitle = document.getElementById("pdfDropzoneTitle");
    const pdfDropzoneSubtitle = document.getElementById("pdfDropzoneSubtitle");
    const pdfExtractProgressWrap = document.getElementById("pdfExtractProgressWrap");
    const pdfExtractBarFill = document.getElementById("pdfExtractBarFill");
    const pdfExtractStatusLabel = document.getElementById("pdfExtractStatusLabel");
    const upBookFile = document.getElementById("upBookFile");
    const upBookTitle = document.getElementById("upBookTitle");
    const upBookBranch = document.getElementById("upBookBranch");
    const upBookAccessType = document.getElementById("upBookAccessType");
    const paidBookOptionsGroup = document.getElementById("paidBookOptionsGroup");
    const existingCoursesDatalist = document.getElementById("existingCoursesDatalist");
    const publishExtractedBookBtn = document.getElementById("publishExtractedBookBtn");

    const lockedBookModal = document.getElementById("lockedBookModal");
    const closeLockedBookModalBtn = document.getElementById("closeLockedBookModalBtn");
    const lockedBookModalBody = document.getElementById("lockedBookModalBody");

    let activeMainTab = "books";
    let activeShelfFilter = "all";
    let activeNotesFilter = "own";
    let activeBranch = "all";
    let searchQuery = "";

    let currentBook = null;
    let currentAccessInfo = null;
    let currentPageNum = 1;
    let activeNoteRecord = null;
    let lastSelectedText = "";
    let forumHighlightQuote = "";
    let forumHighlightAuthor = "";
    let parsedBookPayload = null; // Resultado automático de MCME_PDF_ENGINE
    let toastTimer = null;

    function escapeHTML(str) {
        return String(str || "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function showToast(type, message) {
        if (!libToast) return;
        libToast.className = `alert-banner is-visible alert-banner--${type}`;
        libToast.textContent = message;
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            libToast.className = "alert-banner";
        }, 4300);
    }

    libStore.getMedicalBranches().forEach((br) => {
        const opt1 = document.createElement("option");
        opt1.value = br;
        opt1.textContent = `${BRANCH_ICONS[br] || "📘"} ${br}`;
        branchFilterSelect.appendChild(opt1);

        if (upBookBranch) {
            const opt2 = document.createElement("option");
            opt2.value = br;
            opt2.textContent = br;
            upBookBranch.appendChild(opt2);
        }
    });

    if (isTeacher && openUploadBookBtn) {
        openUploadBookBtn.style.display = "inline-flex";
    }

    if (!isTeacher) {
        bookReaderWorkspace.addEventListener("dragstart", (e) => e.preventDefault());
    }

    /* ==========================================================================
       1. PESTAÑAS Y ESTANTERÍA VISUAL
       ========================================================================== */
    function setHubMainTab(tabName) {
        activeMainTab = tabName;
        bookReaderWorkspace.classList.remove("is-active");
        libHubControls.style.display = "flex";

        const isBooks = tabName === "books";
        tabBooksHub.classList.toggle("is-active", isBooks);
        tabNotesHub.classList.toggle("is-active", !isBooks);

        booksShelfSection.style.display = isBooks ? "flex" : "none";
        notesHubSection.style.display = isBooks ? "none" : "flex";

        if (isBooks) renderBooksGrid();
        else renderNotesGrid();
    }

    tabBooksHub.addEventListener("click", () => setHubMainTab("books"));
    tabNotesHub.addEventListener("click", () => setHubMainTab("notes"));

    branchFilterSelect.addEventListener("change", () => {
        activeBranch = branchFilterSelect.value;
        if (activeMainTab === "books") renderBooksGrid();
        else renderNotesGrid();
    });

    libSearchInput.addEventListener("input", (e) => {
        searchQuery = e.target.value.trim();
        if (bookReaderWorkspace.classList.contains("is-active")) return;
        if (activeMainTab === "books") renderBooksGrid();
        else renderNotesGrid();
    });

    shelfCategoryPills.querySelectorAll("[data-shelf]").forEach((pill) => {
        pill.addEventListener("click", () => {
            shelfCategoryPills.querySelectorAll("[data-shelf]").forEach((p) => p.classList.remove("is-active"));
            pill.classList.add("is-active");
            activeShelfFilter = pill.getAttribute("data-shelf");
            renderBooksGrid();
        });
    });

    function renderBooksGrid() {
        const allBooks = libStore.getBooks();
        const shelf = libStore.getUserShelf(session.email);
        const purchasedIds = libStore.getUserPurchasedBookIds(session.email);

        const filtered = allBooks.filter((bk) => {
            if (activeBranch !== "all" && bk.branch !== activeBranch) return false;
            const searchable = `${bk.title} ${bk.author} ${bk.branch} ${(bk.tags || []).join(" ")}`.toLowerCase();
            if (searchQuery && !searchable.includes(searchQuery.toLowerCase())) return false;

            const access = libStore.evaluateBookAccess(session, bk.id);
            const prog = shelf.progress[bk.id];

            if (activeShelfFilter === "continue") return Boolean(prog && prog.currentPage >= 1 && prog.currentPage < prog.totalPages);
            if (activeShelfFilter === "favorites") return shelf.favorites.includes(bk.id);
            if (activeShelfFilter === "saved") return shelf.saved.includes(bk.id);
            if (activeShelfFilter === "purchased") return purchasedIds.includes(bk.id) || (access.allowed && bk.accessType !== "free");
            if (activeShelfFilter === "recommended") return !access.allowed || bk.accessType === "free";
            return true;
        });

        booksGridContainer.innerHTML = "";

        if (filtered.length === 0) {
            booksGridContainer.innerHTML = `
                <div class="soft-pending-box" style="grid-column: 1 / -1;">
                    <span class="soft-pending-box__title">Sin resultados en esta estantería</span>
                    <p class="soft-pending-box__note">Prueba cambiando la especialidad médica o el filtro superior.</p>
                </div>
            `;
            return;
        }

        filtered.forEach((bk) => {
            const access = libStore.evaluateBookAccess(session, bk.id);
            const isFav = shelf.favorites.includes(bk.id);
            const isSaved = shelf.saved.includes(bk.id);
            const prog = shelf.progress[bk.id];
            const totalPages = (bk.pages || []).length || 1;
            const pct = prog ? Math.min(100, Math.round((prog.currentPage / totalPages) * 100)) : 0;
            const watermark = BRANCH_ICONS[bk.branch] || "📘";

            const card = document.createElement("article");
            card.className = "book-card";

            const badgeHTML = access.allowed
                ? `<span class="book-badge ${bk.accessType === "free" ? "book-badge--free" : ""}">${escapeHTML(access.badge || "Activo")}</span>`
                : `<span class="book-badge book-badge--locked">🔒 Curso o $${bk.priceMXN || 0} MXN</span>`;

            card.innerHTML = `
                <div>
                    <div class="book-card__cover">
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; position:relative; z-index:1;">
                            ${badgeHTML}
                            <span class="book-badge">${escapeHTML(bk.format || "PDF")}</span>
                        </div>
                        <span style="font-size:0.8rem; font-weight:800; color:var(--text-primary); position:relative; z-index:1;">
                            ${escapeHTML(bk.branch)} · ${totalPages} págs.
                        </span>
                        <span class="book-card__cover-watermark" aria-hidden="true">${watermark}</span>
                    </div>

                    <h3 class="book-card__title" style="margin-top:14px;">${escapeHTML(bk.title)}</h3>
                    <p class="book-card__author">${escapeHTML(bk.author)}</p>

                    <div class="lib-pills-row" style="margin-top:9px; gap:6px;">
                        ${(bk.tags || []).map((t) => `<span style="font-size:0.7rem; font-weight:700; padding:3px 9px; border-radius:99px; background:var(--bg-input); color:var(--text-accent);">#${escapeHTML(t)}</span>`).join("")}
                    </div>

                    ${
                        prog
                            ? `
                        <div style="margin-top:12px;">
                            <div style="display:flex; justify-content:space-between; font-size:0.74rem; font-weight:700; color:var(--text-secondary); margin-bottom:5px;">
                                <span>Progreso: pág. ${prog.currentPage} de ${totalPages}</span>
                                <span>${pct}%</span>
                            </div>
                            <div class="book-progress-mini"><span style="width:${pct}%;"></span></div>
                        </div>
                    `
                            : ""
                    }
                </div>

                <div class="book-card__actions">
                    <div style="display:flex; gap:6px;">
                        <button type="button" class="icon-toggle-btn ${isFav ? "is-on" : ""}" data-fav="${bk.id}" title="Favorito">⭐</button>
                        <button type="button" class="icon-toggle-btn ${isSaved ? "is-on" : ""}" data-save="${bk.id}" title="Guardar en mi lista">🔖</button>
                    </div>
                    <button type="button" class="btn ${access.allowed ? "btn--primary" : "btn--secondary"} btn--sm" data-open-book="${bk.id}">
                        ${access.allowed ? (prog ? "Seguir leyendo →" : "Leer ahora") : "Desbloquear"}
                    </button>
                </div>
            `;

            card.querySelector("[data-fav]").addEventListener("click", () => {
                libStore.toggleBookFavorite(session.email, bk.id);
                renderBooksGrid();
            });
            card.querySelector("[data-save]").addEventListener("click", () => {
                libStore.toggleBookSaved(session.email, bk.id);
                renderBooksGrid();
            });
            card.querySelector("[data-open-book]").addEventListener("click", () => {
                tryOpenBook(bk.id, prog ? prog.currentPage : 1);
            });

            booksGridContainer.appendChild(card);
        });
    }

    function showLockedBookInvitation(book, accessEval) {
        const courses = accessEval.availableCourses || [];
        const coursesHTML =
            courses.length > 0
                ? courses
                      .map(
                          (c) => `
                    <div style="padding:13px 15px; border-radius:16px; background:var(--bg-input); display:flex; justify-content:space-between; align-items:center; gap:10px;">
                        <div>
                            <strong style="font-size:0.92rem;">${escapeHTML(c.title)}</strong>
                            <span style="display:block; font-size:0.76rem; color:var(--text-secondary);">Incluye acceso sin costo extra al inscribirte</span>
                        </div>
                        <a href="../cursos/cursos.html?course=${encodeURIComponent(c.id)}" class="btn btn--primary btn--sm">Ir al curso →</a>
                    </div>
                `
                      )
                      .join("")
                : `<p style="font-size:0.82rem; color:var(--text-muted);">Disponible por adquisición directa o cuando un profesor lo vincule a tu curso.</p>`;

        lockedBookModalBody.innerHTML = `
            <p style="font-size:0.9rem; color:var(--text-secondary);">
                <strong>"${escapeHTML(book.title)}"</strong> requiere inscripción al curso o compra directa.
                ${accessEval.expiredCourseGrant ? "<br><br><em>Tus notas creadas previamente siguen guardadas intactas en 'Mis Notas'.</em>" : ""}
            </p>

            <div style="display:flex; flex-direction:column; gap:8px;">
                <strong style="font-size:0.82rem; color:var(--text-accent);">Opción 1: Curso vinculado</strong>
                ${coursesHTML}
            </div>

            ${
                book.priceMXN > 0
                    ? `
                <div style="padding-top:14px; border-top:1px solid var(--border-subtle); display:flex; justify-content:space-between; align-items:center; gap:12px;">
                    <div>
                        <strong style="font-size:0.92rem;">Opción 2: Desbloqueo permanente</strong>
                        <span style="display:block; font-size:0.78rem; color:var(--text-secondary);">Acceso de por vida en tu cuenta: <strong>$${book.priceMXN} MXN</strong></span>
                    </div>
                    <button type="button" id="buyBookNowBtn" class="btn btn--primary btn--sm">
                        Adquirir ($${book.priceMXN})
                    </button>
                </div>
            `
                    : ""
            }
        `;

        const buyBtn = document.getElementById("buyBookNowBtn");
        if (buyBtn) {
            buyBtn.addEventListener("click", () => {
                const res = libStore.purchaseBookIndividually(session.email, book.id);
                lockedBookModal.classList.remove("is-open");
                showToast("success", res.message);
                renderBooksGrid();
                tryOpenBook(book.id, 1);
            });
        }

        lockedBookModal.classList.add("is-open");
    }

    closeLockedBookModalBtn.addEventListener("click", () => lockedBookModal.classList.remove("is-open"));

    /* ==========================================================================
       2. MOTOR DE CARGA AUTOMÁTICA DE ARCHIVOS PDF / WORD (CERO ESCRITURA MANUAL)
       ========================================================================== */
    function resetUploadDropzoneUI() {
        parsedBookPayload = null;
        pdfDropzoneBox.classList.remove("is-ready", "is-dragover");
        pdfDropzoneIcon.textContent = "📄";
        pdfDropzoneTitle.textContent = "Arrastra aquí tu archivo PDF o Word (.docx) o haz clic para elegirlo";
        pdfDropzoneSubtitle.textContent =
            "Extraeremos todas las páginas automáticamente para habilitar subrayado, notas y citas sin escribir nada.";
        pdfExtractProgressWrap.classList.remove("is-active");
        pdfExtractBarFill.style.width = "0%";
        publishExtractedBookBtn.disabled = true;
    }

    async function handleSelectedBookDocument(file) {
        if (!file || !pdfEngine) return;

        // Autocompleta el título limpiando la extensión del archivo si estaba vacío
        if (!upBookTitle.value.trim()) {
            const cleanName = file.name.replace(/\.(pdf|docx|doc)$/i, "").replace(/[_-]+/g, " ");
            upBookTitle.value = cleanName;
        }

        publishExtractedBookBtn.disabled = true;
        pdfDropzoneBox.classList.remove("is-ready");
        pdfDropzoneIcon.textContent = "⚙️";
        pdfDropzoneTitle.textContent = `Extrayendo páginas de "${file.name}"...`;
        pdfExtractProgressWrap.classList.add("is-active");
        pdfExtractBarFill.style.width = "12%";

        try {
            const result = await pdfEngine.extractBookFromFile(file, (prog) => {
                pdfExtractBarFill.style.width = `${prog.percent}%`;
                pdfExtractStatusLabel.textContent = prog.label;
            });

            if (!result.ok) {
                resetUploadDropzoneUI();
                showToast("error", result.message);
                return;
            }

            parsedBookPayload = result;
            pdfDropzoneBox.classList.add("is-ready");
            pdfDropzoneIcon.textContent = "✅";
            pdfDropzoneTitle.textContent = `¡Listo! "${file.name}" procesado con éxito`;
            pdfDropzoneSubtitle.textContent = `${result.pages.length} página(s) interactivas extraídas y listas para subrayado, notas y Foro.`;
            pdfExtractBarFill.style.width = "100%";
            pdfExtractStatusLabel.textContent = "Extracción completada al 100%";
            publishExtractedBookBtn.disabled = false;
        } catch (err) {
            resetUploadDropzoneUI();
            showToast("error", err.message || "Error al procesar el archivo PDF/Word.");
        }
    }

    if (upBookFile) {
        upBookFile.addEventListener("change", (e) => {
            const file = e.target.files && e.target.files[0];
            if (file) handleSelectedBookDocument(file);
        });
    }

    if (pdfDropzoneBox) {
        pdfDropzoneBox.addEventListener("dragover", (e) => {
            e.preventDefault();
            pdfDropzoneBox.classList.add("is-dragover");
        });
        pdfDropzoneBox.addEventListener("dragleave", () => {
            pdfDropzoneBox.classList.remove("is-dragover");
        });
        pdfDropzoneBox.addEventListener("drop", (e) => {
            e.preventDefault();
            pdfDropzoneBox.classList.remove("is-dragover");
            const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
            if (file) handleSelectedBookDocument(file);
        });
    }

    if (openUploadBookBtn) {
        openUploadBookBtn.addEventListener("click", () => {
            uploadBookForm.reset();
            resetUploadDropzoneUI();
            const courses = academicStore && academicStore.getCourses ? academicStore.getCourses() : [];
            existingCoursesDatalist.innerHTML = courses
                .map((c) => `<option value="${escapeHTML(c.title)}"></option>`)
                .join("");
            paidBookOptionsGroup.style.display = "none";
            uploadBookModal.classList.add("is-open");
        });
    }

    if (closeUploadBookBtn) {
        closeUploadBookBtn.addEventListener("click", () => uploadBookModal.classList.remove("is-open"));
    }

    if (upBookAccessType) {
        upBookAccessType.addEventListener("change", () => {
            paidBookOptionsGroup.style.display = upBookAccessType.value === "free" ? "none" : "grid";
        });
    }

    if (uploadBookForm) {
        uploadBookForm.addEventListener("submit", (e) => {
            e.preventDefault();
            if (!parsedBookPayload || !parsedBookPayload.pages) {
                showToast("error", "Arrastra o selecciona primero tu archivo PDF o Word.");
                return;
            }

            const tagsArr = document
                .getElementById("upBookTags")
                .value.split(",")
                .map((t) => t.trim())
                .filter(Boolean);

            const res = libStore.uploadBookByTeacher(
                {
                    title: upBookTitle.value,
                    author: document.getElementById("upBookAuthor").value,
                    branch: upBookBranch.value,
                    tags: tagsArr,
                    format: parsedBookPayload.format,
                    accessType: upBookAccessType.value,
                    linkedCourseIdOrName: document.getElementById("upBookCourseName").value,
                    grantDuration: document.getElementById("upBookGrantDuration").value,
                    priceMXN: document.getElementById("upBookPrice").value,
                    fileDataUrl: parsedBookPayload.fileDataUrl,
                    fileName: parsedBookPayload.fileName,
                    extractedPages: parsedBookPayload.pages
                },
                session
            );

            if (!res.ok) {
                showToast("error", res.message);
                return;
            }

            uploadBookForm.reset();
            resetUploadDropzoneUI();
            uploadBookModal.classList.remove("is-open");
            renderBooksGrid();
            tryOpenBook(res.book.id, 1);
            showToast("success", res.message);
        });
    }

    /* ==========================================================================
       3. LECTOR INTERACTIVO + HERRAMIENTAS DE SUBRAYADO, NOTA, APPS Y FORO
       ========================================================================== */
    function buildFigureSVG(svgType) {
        if (svgType === "spider") {
            return `<svg width="120" height="80" viewBox="0 0 120 80" fill="none"><circle cx="60" cy="44" r="14" fill="#0284c7"/><circle cx="60" cy="24" r="8" fill="#0ea5e9"/><path d="M46 38 L18 20 M46 44 L14 44 M46 50 L20 68 M74 38 L102 20 M74 44 L106 44 M74 50 L100 68" stroke="#0284c7" stroke-width="3" stroke-linecap="round"/></svg>`;
        }
        if (svgType === "molecule") {
            return `<svg width="120" height="80" viewBox="0 0 120 80" fill="none"><circle cx="35" cy="40" r="10" fill="#0ea5e9"/><circle cx="85" cy="25" r="10" fill="#0284c7"/><circle cx="85" cy="58" r="10" fill="#38bdf8"/><line x1="44" y1="37" x2="76" y2="28" stroke="#0284c7" stroke-width="3"/><line x1="44" y1="44" x2="76" y2="55" stroke="#0284c7" stroke-width="3"/></svg>`;
        }
        return `<svg width="160" height="70" viewBox="0 0 160 70" fill="none"><path d="M10 40 L45 40 L55 18 L66 58 L78 12 L90 48 L100 40 L150 40" stroke="#0ea5e9" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    }

    function applyTextHighlights(escapedParagraph, highlightsList) {
        let output = escapedParagraph;
        highlightsList.forEach((hl) => {
            const target = escapeHTML(hl.text);
            if (target && output.includes(target)) {
                output = output.split(target).join(`<mark class="hl-mark" data-hl-id="${hl.id}">${target}</mark>`);
            }
        });

        if (forumHighlightQuote) {
            const fQuote = escapeHTML(forumHighlightQuote);
            if (fQuote && output.includes(fQuote)) {
                const authorBadge = forumHighlightAuthor
                    ? `<span class="forum-quote-author-tag">Cita de ${escapeHTML(forumHighlightAuthor)}</span>`
                    : "";
                output = output
                    .split(fQuote)
                    .join(`<mark class="hl-mark hl-mark--forum">${fQuote}</mark>${authorBadge}`);
            }
        }
        return output;
    }

    function tryOpenBook(bookId, requestedPage, extraOpts) {
        const opts = extraOpts || {};
        const book = libStore.getBookById(bookId);
        if (!book) return;

        const access = libStore.evaluateBookAccess(session, bookId, {
            fromForumPage: opts.fromForumPage || null
        });

        if (!access.allowed) {
            showLockedBookInvitation(book, access);
            return;
        }

        currentBook = book;
        currentAccessInfo = access;
        forumHighlightQuote = opts.highlightQuote || "";
        forumHighlightAuthor = opts.quoteAuthor || "";

        const totalPages = (book.pages || []).length || 1;
        currentPageNum = Math.min(Math.max(1, Number(requestedPage) || 1), totalPages);

        if (access.mode === "forum_preview_24h" && !access.allowedPages.includes(currentPageNum)) {
            currentPageNum = access.centerPage;
        }

        libHubControls.style.display = "none";
        booksShelfSection.style.display = "none";
        notesHubSection.style.display = "none";
        bookReaderWorkspace.classList.add("is-active");

        if (access.canDownload && isTeacher) {
            teacherDownloadBookBtn.style.display = "inline-flex";
            if (book.fileDataUrl) {
                teacherDownloadBookBtn.href = book.fileDataUrl;
                teacherDownloadBookBtn.download = book.fileName || `${book.title}.pdf`;
            } else {
                const blobTxt = (book.pages || [])
                    .map((p) => `${p.heading}\n` + (p.blocks || []).map((b) => b.text || "").join("\n"))
                    .join("\n\n");
                teacherDownloadBookBtn.href = "data:text/plain;charset=utf-8," + encodeURIComponent(blobTxt);
                teacherDownloadBookBtn.download = `${book.title}.txt`;
            }
        } else {
            teacherDownloadBookBtn.style.display = "none";
        }

        populateNoteCoursesDropdown();

        if (opts.openNoteId) {
            const existingNote = libStore.getNoteById(opts.openNoteId);
            if (existingNote) loadNoteIntoDrawer(existingNote);
            else initFreshNoteForPage();
        } else {
            initFreshNoteForPage();
        }

        renderCurrentReaderPage();
    }

    function renderCurrentReaderPage() {
        if (!currentBook) return;
        const pages = currentBook.pages || [];
        const total = pages.length || 1;

        readerAccessBadge.textContent = currentAccessInfo.badge || "Lectura activa";

        if (currentAccessInfo.mode === "forum_preview_24h") {
            const courseInvite = (currentAccessInfo.availableCourses || [])[0];
            forumPreviewBanner.style.display = "flex";
            forumPreviewBanner.innerHTML = `
                <div>
                    <strong>👀 Vista previa desde el Foro (24h):</strong>
                    Páginas habilitadas: <strong>${currentAccessInfo.allowedPages.join(", ")}</strong>.
                </div>
                <div style="display:flex; gap:8px; flex-wrap:wrap;">
                    ${courseInvite ? `<a href="../cursos/cursos.html?course=${encodeURIComponent(courseInvite.id)}" class="btn btn--primary btn--sm">Ver curso "${escapeHTML(courseInvite.title)}"</a>` : ""}
                    ${currentBook.priceMXN > 0 ? `<button type="button" id="bannerBuyBookBtn" class="btn btn--secondary btn--sm">Adquirir libro ($${currentBook.priceMXN} MXN)</button>` : ""}
                </div>
            `;
            const bBuy = document.getElementById("bannerBuyBookBtn");
            if (bBuy) {
                bBuy.addEventListener("click", () => {
                    const res = libStore.purchaseBookIndividually(session.email, currentBook.id);
                    showToast("success", res.message);
                    tryOpenBook(currentBook.id, currentPageNum);
                });
            }
        } else {
            forumPreviewBanner.style.display = "none";
        }

        readerBookHeader.innerHTML = `
            <span style="font-size:0.76rem; font-weight:800; color:var(--text-accent);">${escapeHTML(currentBook.branch)} · ${escapeHTML(currentBook.format || "PDF")}</span>
            <h2 style="font-size:1.4rem; font-weight:800;">${escapeHTML(currentBook.title)}</h2>
        `;

        pageIndicatorText.textContent = `Pág. ${currentPageNum} / ${total}`;
        prevPageBtn.disabled = currentPageNum <= 1;
        nextPageBtn.disabled = currentPageNum >= total;

        if (currentAccessInfo.mode === "forum_preview_24h" && !currentAccessInfo.allowedPages.includes(currentPageNum)) {
            readerPageCanvas.innerHTML = `
                <div class="soft-pending-box">
                    <span class="soft-pending-box__title">🔒 Página fuera de la vista rápida de 24 horas</span>
                    <p class="soft-pending-box__note">Tu pase del Foro cubre las páginas ${currentAccessInfo.allowedPages.join(", ")}. Desbloquea el libro completo arriba.</p>
                </div>
            `;
            return;
        }

        const pageObj = pages[currentPageNum - 1] || pages[0];
        const pageHighlights = libStore.getHighlights(session.email, currentBook.id, currentPageNum);

        const blocksHTML = (pageObj.blocks || [])
            .map((b) => {
                if (b.type === "figure") {
                    return `<figure class="book-figure-box">${buildFigureSVG(b.svgType)}<figcaption style="font-size:0.8rem; color:var(--text-secondary);">${escapeHTML(b.caption)}</figcaption></figure>`;
                }
                if (b.type === "image" && b.src) {
                    return `<figure class="book-figure-box"><img src="${b.src}" alt="${escapeHTML(b.caption || "")}" /><figcaption style="font-size:0.8rem; color:var(--text-secondary);">${escapeHTML(b.caption || "")}</figcaption></figure>`;
                }
                if (b.type === "link") {
                    return `<a href="${escapeHTML(b.href)}" target="_blank" rel="noopener" class="book-inline-link">🔗 ${escapeHTML(b.label)}</a>`;
                }
                return `<p>${applyTextHighlights(escapeHTML(b.text || ""), pageHighlights)}</p>`;
            })
            .join("");

        readerPageCanvas.innerHTML = `
            <h3>${escapeHTML(pageObj.heading || `Página ${currentPageNum}`)}</h3>
            ${blocksHTML}
        `;

        if (currentAccessInfo.mode === "full") {
            libStore.updateReadingProgress(session.email, currentBook.id, currentPageNum);
        }
    }

    prevPageBtn.addEventListener("click", () => {
        if (currentPageNum > 1) {
            currentPageNum -= 1;
            renderCurrentReaderPage();
        }
    });

    nextPageBtn.addEventListener("click", () => {
        const total = currentBook && currentBook.pages ? currentBook.pages.length : 1;
        if (currentPageNum < total) {
            currentPageNum += 1;
            renderCurrentReaderPage();
        }
    });

    closeReaderBackBtn.addEventListener("click", () => setHubMainTab("books"));

    pinFloatingReaderBtn.addEventListener("click", () => {
        if (!currentBook) return;
        ensureRealtimeNoteSaved();
        libStore.setOverlayState(session.email, {
            bookId: currentBook.id,
            pageNumber: currentPageNum,
            noteId: activeNoteRecord ? activeNoteRecord.id : ""
        });
        showToast("info", "Modo flotante activado: tu lectura te acompañará en Apps y Foro.");
    });

    /* ==========================================================================
       4. SUBRAYADO, NOTAS EN TIEMPO REAL, APPS Y FORO
       ========================================================================== */
    function captureCurrentSelection() {
        const sel = window.getSelection ? String(window.getSelection().toString()).trim() : "";
        if (sel) lastSelectedText = sel;
        return sel || lastSelectedText;
    }

    document.addEventListener("selectionchange", () => {
        if (!bookReaderWorkspace.classList.contains("is-active")) return;
        const sel = window.getSelection ? String(window.getSelection().toString()).trim() : "";
        if (sel && readerPageCanvas.contains(window.getSelection().anchorNode)) {
            lastSelectedText = sel;
        }
    });

    readerPageCanvas.addEventListener("contextmenu", (event) => {
        event.preventDefault();
        captureCurrentSelection();
        const x = Math.min(event.clientX, window.innerWidth - 260);
        const y = Math.min(event.clientY, window.innerHeight - 240);
        readerContextMenu.style.left = `${x}px`;
        readerContextMenu.style.top = `${y}px`;
        readerContextMenu.classList.add("is-open");
    });

    document.addEventListener("click", () => readerContextMenu.classList.remove("is-open"));

    function actionHighlight() {
        if (!currentBook) return;
        const txt = captureCurrentSelection();
        if (!txt) {
            showToast("info", "Selecciona primero con el cursor o dedo el fragmento que deseas subrayar.");
            return;
        }
        libStore.addHighlight(session.email, { bookId: currentBook.id, pageNumber: currentPageNum, text: txt });
        lastSelectedText = "";
        if (window.getSelection) window.getSelection().removeAllRanges();
        renderCurrentReaderPage();
        showToast("success", "Fragmento subrayado.");
    }

    function actionRemoveHighlight() {
        if (!currentBook) return;
        const txt = captureCurrentSelection();
        if (!txt) {
            showToast("info", "Selecciona el texto subrayado que quieres limpiar.");
            return;
        }
        const res = libStore.removeHighlightByText(session.email, currentBook.id, currentPageNum, txt);
        lastSelectedText = "";
        renderCurrentReaderPage();
        showToast("info", res.removedCount > 0 ? "Marca eliminada." : "No había subrayado en esa selección.");
    }

    function actionStartNoteFromSelection() {
        if (!currentBook) return;
        const txt = captureCurrentSelection();
        notePageStartInput.value = currentPageNum;
        notePageEndInput.value = currentPageNum;

        if (txt) {
            noteQuotePreviewBox.style.display = "block";
            noteQuotePreviewBox.textContent = `"${txt}"`;
            if (!noteTitleInput.value.trim()) {
                noteTitleInput.value = `Nota Pág. ${currentPageNum} — ${currentBook.title.slice(0, 26)}`;
            }
        } else if (!noteTitleInput.value.trim()) {
            noteTitleInput.value = `Apunte Pág. ${currentPageNum}`;
        }

        ensureRealtimeNoteSaved(txt || undefined);
        noteContentTextarea.focus();
        showToast("info", txt ? "Nota vinculada a tu selección." : `Nota lista en la página ${currentPageNum}.`);
    }

    function actionLinkToApp() {
        ensureRealtimeNoteSaved(captureCurrentSelection() || undefined);
        if (!activeNoteRecord || !appBridge) return;
        libStore.setOverlayState(session.email, {
            bookId: currentBook ? currentBook.id : "",
            pageNumber: currentPageNum,
            noteId: activeNoteRecord.id
        });
        appBridge.startLinkFromNote({
            noteId: activeNoteRecord.id,
            noteTitle: activeNoteRecord.title,
            bookId: currentBook ? currentBook.id : "",
            pageNumber: currentPageNum
        });
    }

    function actionAskInForum() {
        if (!currentBook) return;
        const txt = captureCurrentSelection();
        if (!txt) {
            showToast("error", "Selecciona primero el párrafo que deseas llevar al Foro.");
            return;
        }
        libStore.addHighlight(session.email, { bookId: currentBook.id, pageNumber: currentPageNum, text: txt });
        sessionStorage.setItem(
            "mcme_forum_pending_quote_v1",
            JSON.stringify({
                bookId: currentBook.id,
                bookTitle: currentBook.title,
                pageNumber: currentPageNum,
                quotedText: txt,
                authorEmail: session.email,
                authorName: session.names || session.email
            })
        );
        window.location.href = "../foro/foro.html?fromBookQuote=1";
    }

    btnHighlightSelection.addEventListener("click", actionHighlight);
    btnRemoveHighlight.addEventListener("click", actionRemoveHighlight);
    btnNewNoteHere.addEventListener("click", actionStartNoteFromSelection);
    btnLinkAppFromReader.addEventListener("click", actionLinkToApp);
    btnAskInForum.addEventListener("click", actionAskInForum);

    readerContextMenu.querySelectorAll("[data-ctx]").forEach((btn) => {
        btn.addEventListener("click", () => {
            const act = btn.getAttribute("data-ctx");
            if (act === "highlight") actionHighlight();
            else if (act === "unhighlight") actionRemoveHighlight();
            else if (act === "note") actionStartNoteFromSelection();
            else if (act === "app") actionLinkToApp();
            else if (act === "forum") actionAskInForum();
        });
    });

    function populateNoteCoursesDropdown() {
        noteCourseLinkSelect.innerHTML = `<option value="">Sin vincular a curso específico</option>`;
        const courses = academicStore && academicStore.getCourses ? academicStore.getCourses() : [];
        courses.forEach((c) => {
            const opt = document.createElement("option");
            opt.value = c.id;
            opt.textContent = `Curso: ${c.title}`;
            noteCourseLinkSelect.appendChild(opt);
        });
    }

    function initFreshNoteForPage() {
        activeNoteRecord = null;
        noteQuotePreviewBox.style.display = "none";
        noteQuotePreviewBox.textContent = "";
        noteTitleInput.value = "";
        notePageStartInput.value = currentPageNum;
        notePageEndInput.value = currentPageNum;
        noteCourseLinkSelect.value = "";
        noteContentTextarea.value = "";
        renderLinkedAppsInsideNote();
    }

    function loadNoteIntoDrawer(noteObj) {
        activeNoteRecord = noteObj;
        noteTitleInput.value = noteObj.title || "";
        notePageStartInput.value = noteObj.pageStart || 1;
        notePageEndInput.value = noteObj.pageEnd || 1;
        noteCourseLinkSelect.value = noteObj.linkedCourseId || "";
        noteContentTextarea.value = noteObj.content || "";
        if (noteObj.anchorQuote) {
            noteQuotePreviewBox.style.display = "block";
            noteQuotePreviewBox.textContent = `"${noteObj.anchorQuote}"`;
        } else {
            noteQuotePreviewBox.style.display = "none";
        }
        renderLinkedAppsInsideNote();
    }

    function ensureRealtimeNoteSaved(optionalNewQuote) {
        const saved = libStore.upsertNoteRealtime(session, {
            id: activeNoteRecord ? activeNoteRecord.id : null,
            bookId: currentBook ? currentBook.id : activeNoteRecord ? activeNoteRecord.bookId : "",
            bookTitle: currentBook ? currentBook.title : activeNoteRecord ? activeNoteRecord.bookTitle : "Nota Libre",
            bookBranch: currentBook ? currentBook.branch : activeNoteRecord ? activeNoteRecord.bookBranch : "Medicina",
            anchorQuote: optionalNewQuote !== undefined ? optionalNewQuote : activeNoteRecord ? activeNoteRecord.anchorQuote : "",
            title: noteTitleInput.value.trim() || `Nota Pág. ${currentPageNum}`,
            pageStart: Number(notePageStartInput.value) || currentPageNum,
            pageEnd: Number(notePageEndInput.value) || currentPageNum,
            linkedCourseId: noteCourseLinkSelect.value,
            content: noteContentTextarea.value
        });
        activeNoteRecord = saved;
        realtimeSaveStatus.textContent = "✓ Guardado";
        return saved;
    }

    [noteTitleInput, notePageStartInput, notePageEndInput, noteCourseLinkSelect, noteContentTextarea].forEach((el) => {
        el.addEventListener("input", () => {
            realtimeSaveStatus.textContent = "Guardando...";
            ensureRealtimeNoteSaved();
        });
    });

    function renderLinkedAppsInsideNote() {
        const list = activeNoteRecord && Array.isArray(activeNoteRecord.linkedApps) ? activeNoteRecord.linkedApps : [];
        linkedAppsCount.textContent = String(list.length);

        if (list.length === 0) {
            linkedAppsListContainer.innerHTML = `<p style="font-size:0.78rem; color:var(--text-muted);">Aún no has vinculado simulaciones de Apps a esta nota.</p>`;
            return;
        }

        linkedAppsListContainer.innerHTML = list
            .map((appItem) => {
                const openUrl = appBridge.buildOpenSavedAppCaseUrl(activeNoteRecord.id, appItem);
                return `
                    <div style="padding:10px 12px; border-radius:14px; background:var(--bg-input); border:1px solid var(--border-subtle); display:flex; justify-content:space-between; align-items:center; gap:8px;">
                        <div style="min-width:0;">
                            <strong style="font-size:0.82rem; display:block;">${escapeHTML(appItem.caseTitle)}</strong>
                            <span style="font-size:0.73rem; color:var(--text-secondary);">${escapeHTML(appItem.appName)}</span>
                        </div>
                        <div style="display:flex; gap:6px; align-items:center;">
                            <a href="${openUrl}" class="btn btn--primary btn--sm" style="padding:5px 10px; font-size:0.74rem;">Reabrir →</a>
                            <button type="button" class="gpa-remove-btn" data-unlink-app="${appItem.linkId}">✕</button>
                        </div>
                    </div>
                `;
            })
            .join("");

        linkedAppsListContainer.querySelectorAll("[data-unlink-app]").forEach((btn) => {
            btn.addEventListener("click", () => {
                activeNoteRecord = libStore.removeLinkedAppFromNote(activeNoteRecord.id, btn.getAttribute("data-unlink-app"));
                renderLinkedAppsInsideNote();
            });
        });
    }

    addAppLinkFromNoteBtn.addEventListener("click", actionLinkToApp);

    shareNoteSubmitBtn.addEventListener("click", () => {
        ensureRealtimeNoteSaved();
        if (!activeNoteRecord) return;
        const res = libStore.shareNoteWithEmail(activeNoteRecord.id, session, shareNoteEmailInput.value);
        showToast(res.ok ? "success" : "error", res.message);
        if (res.ok) shareNoteEmailInput.value = "";
    });

    /* ==========================================================================
       5. CENTRO DE NOTAS
       ========================================================================== */
    notesFilterPills.querySelectorAll("[data-notefilter]").forEach((pill) => {
        pill.addEventListener("click", () => {
            notesFilterPills.querySelectorAll("[data-notefilter]").forEach((p) => p.classList.remove("is-active"));
            pill.classList.add("is-active");
            activeNotesFilter = pill.getAttribute("data-notefilter");
            renderNotesGrid();
        });
    });

    createStandaloneNoteBtn.addEventListener("click", () => {
        const firstBook = libStore.getBooks()[0];
        const created = libStore.upsertNoteRealtime(session, {
            bookId: firstBook ? firstBook.id : "",
            bookTitle: firstBook ? firstBook.title : "Cuaderno Clínico Libre",
            title: "Nueva nota clínica",
            content: ""
        });
        if (firstBook) tryOpenBook(firstBook.id, 1, { openNoteId: created.id });
    });

    function renderNotesGrid() {
        let source =
            activeNotesFilter === "shared"
                ? libStore.getNotesSharedWithUser(session.email)
                : libStore.getUserOwnNotes(session.email);

        if (activeNotesFilter === "favorites") source = source.filter((n) => n.favorite);
        if (activeBranch !== "all") source = source.filter((n) => n.bookBranch === activeBranch);
        if (searchQuery) {
            const q = searchQuery.toLowerCase();
            source = source.filter((n) =>
                `${n.title} ${n.bookTitle} ${n.bookBranch} ${n.content} ${n.anchorQuote}`.toLowerCase().includes(q)
            );
        }

        notesGridContainer.innerHTML = "";
        if (source.length === 0) {
            notesGridContainer.innerHTML = `
                <div class="soft-pending-box" style="grid-column: 1 / -1;">
                    <span class="soft-pending-box__title">No hay apuntes en esta categoría</span>
                    <p class="soft-pending-box__note">Abre cualquier libro para crear notas con autoguardado instantáneo.</p>
                </div>
            `;
            return;
        }

        source.forEach((nt) => {
            const card = document.createElement("article");
            card.className = "note-card";
            const isOwner = String(nt.ownerEmail).toLowerCase() === String(session.email).toLowerCase();

            card.innerHTML = `
                <div>
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                        <span class="book-badge">${escapeHTML(nt.bookTitle)} (Págs. ${nt.pageStart}-${nt.pageEnd})</span>
                        ${isOwner ? `<button type="button" class="icon-toggle-btn ${nt.favorite ? "is-on" : ""}" data-fav-note="${nt.id}">⭐</button>` : `<span class="book-badge">De: ${escapeHTML(nt.ownerName)}</span>`}
                    </div>
                    <h3 style="font-size:1.06rem; font-weight:800; margin-top:10px;">${escapeHTML(nt.title)}</h3>
                    ${nt.anchorQuote ? `<p style="font-size:0.79rem; color:var(--text-accent); margin-top:4px;">"${escapeHTML(nt.anchorQuote)}"</p>` : ""}
                    <p style="font-size:0.85rem; color:var(--text-secondary); margin-top:6px; white-space:pre-line;">${escapeHTML((nt.content || "").slice(0, 220))}${(nt.content || "").length > 220 ? "..." : ""}</p>
                    ${
                        (nt.linkedApps || []).length > 0
                            ? `<div style="margin-top:10px; display:flex; flex-wrap:wrap; gap:6px;">
                                ${nt.linkedApps.map((ap) => `<a href="${appBridge.buildOpenSavedAppCaseUrl(nt.id, ap)}" class="btn-see-more" style="text-decoration:none;">🎛️ ${escapeHTML(ap.caseTitle)}</a>`).join("")}
                               </div>`
                            : ""
                    }
                </div>
                <div class="book-card__actions">
                    ${nt.bookId ? `<button type="button" class="btn btn--primary btn--sm" data-edit-note="${nt.id}">Abrir apunte</button>` : `<span></span>`}
                    ${isOwner ? `<button type="button" class="btn--link" style="color:#ef4444; font-size:0.78rem;" data-del-note="${nt.id}">Eliminar</button>` : ""}
                </div>
            `;

            const favBtn = card.querySelector("[data-fav-note]");
            if (favBtn) {
                favBtn.addEventListener("click", () => {
                    libStore.toggleNoteFavorite(nt.id);
                    renderNotesGrid();
                });
            }
            const editBtn = card.querySelector("[data-edit-note]");
            if (editBtn) {
                editBtn.addEventListener("click", () => {
                    const access = libStore.evaluateBookAccess(session, nt.bookId);
                    if (access.allowed) {
                        tryOpenBook(nt.bookId, nt.pageStart || 1, { openNoteId: nt.id });
                    } else {
                        const newText = window.prompt("Edita tu nota permanente:", nt.content);
                        if (newText !== null) {
                            libStore.upsertNoteRealtime(session, { id: nt.id, content: newText });
                            renderNotesGrid();
                        }
                    }
                });
            }
            const delBtn = card.querySelector("[data-del-note]");
            if (delBtn) {
                delBtn.addEventListener("click", () => {
                    libStore.deleteNote(nt.id, session.email);
                    renderNotesGrid();
                });
            }

            notesGridContainer.appendChild(card);
        });
    }

    const params = new URLSearchParams(window.location.search);
    renderBooksGrid();

    if (params.get("tab") === "notes") {
        setHubMainTab("notes");
    } else if (params.get("book")) {
        tryOpenBook(params.get("book"), Number(params.get("page")) || 1, {
            fromForumPage: params.get("fromForum") === "1" ? Number(params.get("page")) || 1 : null,
            highlightQuote: params.get("quote") || "",
            quoteAuthor: params.get("author") || "",
            openNoteId: params.get("openNote") || ""
        });
    }
})();