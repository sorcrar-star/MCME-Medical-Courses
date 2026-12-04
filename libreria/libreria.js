/* ==========================================================================
   MCME Medical Courses - Controlador de Librería Cloud y Visor PDF Nativo
   Archivo: libreria/libreria.js
   Versión: v1.1.1
   ========================================================================== */

(function initLibreriaController() {
    const SESSION_KEY = "mcme_active_session_v1";
    const libStore = window.MCME_LIBRARY_STORE;
    const pdfEngine = window.MCME_PDF_ENGINE;
    const pdfStorage = window.MCME_PDF_STORAGE;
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

    // Visor Unificado
    const bookReaderWorkspace = document.getElementById("bookReaderWorkspace");
    const closeReaderBackBtn = document.getElementById("closeReaderBackBtn");
    const readerBranchEyebrow = document.getElementById("readerBranchEyebrow");
    const readerDocTitle = document.getElementById("readerDocTitle");
    const readerAccessBadge = document.getElementById("readerAccessBadge");
    const pinFloatingReaderBtn = document.getElementById("pinFloatingReaderBtn");
    const teacherDownloadBookBtn = document.getElementById("teacherDownloadBookBtn");
    const forumPreviewBanner = document.getElementById("forumPreviewBanner");
    const readerStageViewport = document.getElementById("readerStageViewport");
    const readerPageCanvas = document.getElementById("readerPageCanvas");

    const prevPageBtn = document.getElementById("prevPageBtn");
    const nextPageBtn = document.getElementById("nextPageBtn");
    const pageIndicatorText = document.getElementById("pageIndicatorText");
    const zoomOutPdfBtn = document.getElementById("zoomOutPdfBtn");
    const zoomInPdfBtn = document.getElementById("zoomInPdfBtn");
    const zoomLabelText = document.getElementById("zoomLabelText");

    const btnHighlightSelection = document.getElementById("btnHighlightSelection");
    const btnRemoveHighlight = document.getElementById("btnRemoveHighlight");
    const btnNewNoteHere = document.getElementById("btnNewNoteHere");
    const btnLinkAppFromReader = document.getElementById("btnLinkAppFromReader");
    const btnAskInForum = document.getElementById("btnAskInForum");
    const selectionFloatingPopover = document.getElementById("selectionFloatingPopover");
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
    let pdfZoomFactor = 1.0;
    let activeNoteRecord = null;
    let lastSelectedText = "";
    let forumHighlightQuote = "";
    let forumHighlightAuthor = "";
    let parsedBookPayload = null;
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
        }, 4200);
    }

    libStore.getMedicalBranches().forEach((br) => {
        const opt1 = document.createElement("option");
        opt1.value = br;
        opt1.textContent = br;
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
       1. PESTAÑAS Y ESTANTERÍA DE LIBROS (CON MINIATURA REAL DE PORTADA PDF)
       ========================================================================== */
    function setHubMainTab(tabName) {
        activeMainTab = tabName;
        bookReaderWorkspace.classList.remove("is-active");
        selectionFloatingPopover.classList.remove("is-visible");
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
                    <span class="soft-pending-box__title">No hay libros en esta vista</span>
                    <p class="soft-pending-box__note">Cambia la especialidad o el filtro superior.</p>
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

            const card = document.createElement("article");
            card.className = "book-card";

            const coverStyle = bk.coverThumbDataUrl
                ? `style="background-image: url('${bk.coverThumbDataUrl}');"`
                : "";

            const badgeHTML = access.allowed
                ? `<span class="book-badge ${bk.accessType === "free" ? "book-badge--free" : ""}">${escapeHTML(access.badge || "Disponible")}</span>`
                : `<span class="book-badge book-badge--locked">🔒 Curso o $${bk.priceMXN || 0} MXN</span>`;

            card.innerHTML = `
                <div>
                    <div class="book-card__cover ${bk.coverThumbDataUrl ? "has-thumb" : ""}" ${coverStyle}>
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                            ${badgeHTML}
                            <span class="book-badge">${escapeHTML(bk.format || "PDF")}</span>
                        </div>
                        <span style="font-size:0.78rem; font-weight:700; color:${bk.coverThumbDataUrl ? "#ffffff" : "var(--text-primary)"};">
                            ${escapeHTML(bk.branch)} · ${totalPages} págs.
                        </span>
                    </div>

                    <h3 class="book-card__title" style="margin-top:14px;">${escapeHTML(bk.title)}</h3>
                    <p class="book-card__author">${escapeHTML(bk.author)}</p>

                    <div class="lib-pills-row" style="margin-top:8px; gap:6px;">
                        ${(bk.tags || []).map((t) => `<span style="font-size:0.7rem; font-weight:600; padding:2px 8px; border-radius:99px; background:var(--bg-hover); color:var(--text-accent);">#${escapeHTML(t)}</span>`).join("")}
                    </div>

                    ${
                        prog
                            ? `
                        <div style="margin-top:11px;">
                            <div style="display:flex; justify-content:space-between; font-size:0.73rem; color:var(--text-muted); margin-bottom:4px;">
                                <span>Página ${prog.currentPage} de ${totalPages}</span>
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
                        <button type="button" class="icon-toggle-btn ${isSaved ? "is-on" : ""}" data-save="${bk.id}" title="Guardar">🔖</button>
                    </div>
                    <button type="button" class="btn ${access.allowed ? "btn--primary" : "btn--secondary"} btn--sm" data-open-book="${bk.id}">
                        ${access.allowed ? (prog ? "Continuar →" : "Abrir libro") : "Desbloquear"}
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
                    <div style="padding:12px 14px; border-radius:14px; background:var(--bg-input); display:flex; justify-content:space-between; align-items:center; gap:10px;">
                        <div>
                            <strong style="font-size:0.9rem;">${escapeHTML(c.title)}</strong>
                            <span style="display:block; font-size:0.76rem; color:var(--text-secondary);">Incluye este libro para alumnos inscritos</span>
                        </div>
                        <a href="../cursos/cursos.html?course=${encodeURIComponent(c.id)}" class="btn btn--primary btn--sm">Ver curso →</a>
                    </div>
                `
                      )
                      .join("")
                : `<p style="font-size:0.82rem; color:var(--text-muted);">Disponible por compra individual o vinculación docente a curso.</p>`;

        lockedBookModalBody.innerHTML = `
            <p style="font-size:0.88rem; color:var(--text-secondary);">
                <strong>"${escapeHTML(book.title)}"</strong> requiere inscripción al curso o compra individual.
                ${accessEval.expiredCourseGrant ? "<br><br><em>Tus notas personales siguen disponibles intactas en 'Mis Notas'.</em>" : ""}
            </p>
            <div style="display:flex; flex-direction:column; gap:8px;">
                <strong style="font-size:0.82rem; color:var(--text-accent);">Opción 1: Inscribirte al curso</strong>
                ${coursesHTML}
            </div>
            ${
                book.priceMXN > 0
                    ? `
                <div style="padding-top:12px; border-top:1px solid var(--border-subtle); display:flex; justify-content:space-between; align-items:center; gap:12px;">
                    <div>
                        <strong style="font-size:0.9rem;">Opción 2: Adquirir libro permanentemente</strong>
                        <span style="display:block; font-size:0.78rem; color:var(--text-secondary);">Precio externos al curso: <strong>$${book.priceMXN} MXN</strong></span>
                    </div>
                    <button type="button" id="buyBookNowBtn" class="btn btn--primary btn--sm">Comprar ($${book.priceMXN})</button>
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
       2. IMPORTACIÓN DE PDF REAL (CON IMÁGENES) Y WORD
       ========================================================================== */
    function resetUploadDropzoneUI() {
        parsedBookPayload = null;
        pdfDropzoneBox.classList.remove("is-ready", "is-dragover");
        pdfDropzoneIcon.textContent = "📄";
        pdfDropzoneTitle.textContent = "Arrastra aquí tu archivo PDF o Word (.docx) o haz clic para seleccionarlo";
        pdfDropzoneSubtitle.textContent =
            "Conserva el 100% de sus imágenes, diagramas, tablas y diseño original con selección de texto activa.";
        pdfExtractProgressWrap.classList.remove("is-active");
        pdfExtractBarFill.style.width = "0%";
        publishExtractedBookBtn.disabled = true;
    }

    async function handleSelectedBookDocument(file) {
        if (!file || !pdfEngine) return;

        if (!upBookTitle.value.trim()) {
            upBookTitle.value = file.name.replace(/\.(pdf|docx|doc)$/i, "").replace(/[_-]+/g, " ");
        }

        publishExtractedBookBtn.disabled = true;
        pdfDropzoneBox.classList.remove("is-ready");
        pdfDropzoneIcon.textContent = "⏳";
        pdfDropzoneTitle.textContent = `Procesando "${file.name}" con sus imágenes...`;
        pdfExtractProgressWrap.classList.add("is-active");
        pdfExtractBarFill.style.width = "10%";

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
            pdfDropzoneTitle.textContent = `¡"${file.name}" listo para publicar!`;
            pdfDropzoneSubtitle.textContent = `${result.pages.length} página(s) con renderizado nativo de imágenes y capa de subrayado.`;
            pdfExtractBarFill.style.width = "100%";
            pdfExtractStatusLabel.textContent = "Completado";
            publishExtractedBookBtn.disabled = false;
        } catch (err) {
            resetUploadDropzoneUI();
            showToast("error", err.message || "Error al leer el archivo.");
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
        pdfDropzoneBox.addEventListener("dragleave", () => pdfDropzoneBox.classList.remove("is-dragover"));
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
            existingCoursesDatalist.innerHTML = courses.map((c) => `<option value="${escapeHTML(c.title)}"></option>`).join("");
            paidBookOptionsGroup.style.display = "none";
            uploadBookModal.classList.add("is-open");
        });
    }

    if (closeUploadBookBtn) closeUploadBookBtn.addEventListener("click", () => uploadBookModal.classList.remove("is-open"));
    if (upBookAccessType) {
        upBookAccessType.addEventListener("change", () => {
            paidBookOptionsGroup.style.display = upBookAccessType.value === "free" ? "none" : "grid";
        });
    }

    if (uploadBookForm) {
        uploadBookForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            if (!parsedBookPayload || !parsedBookPayload.pages) {
                showToast("error", "Selecciona primero tu archivo PDF o Word.");
                return;
            }

            publishExtractedBookBtn.disabled = true;
            publishExtractedBookBtn.textContent = "Guardando libro...";

            const tagsArr = document
                .getElementById("upBookTags")
                .value.split(",")
                .map((t) => t.trim())
                .filter(Boolean);

            const res = await libStore.uploadBookByTeacher(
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
                    binaryBuffer: parsedBookPayload.binaryBuffer,
                    mimeType: parsedBookPayload.mimeType,
                    coverThumbDataUrl: parsedBookPayload.coverThumbDataUrl,
                    fileName: parsedBookPayload.fileName,
                    extractedPages: parsedBookPayload.pages
                },
                session
            );

            publishExtractedBookBtn.textContent = "Publicar libro en Librería";

            if (!res.ok) {
                publishExtractedBookBtn.disabled = false;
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
       3. VISOR UNIFICADO CON RENDERIZADO FIEL DE PDF + IMÁGENES + ZOOM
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
                output = output.split(fQuote).join(`<mark class="hl-mark hl-mark--forum">${fQuote}</mark>${authorBadge}`);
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
        pdfZoomFactor = 1.0;
        zoomLabelText.textContent = "100%";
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

        readerBranchEyebrow.textContent = `${book.branch} · ${book.format || "PDF"}`;
        readerDocTitle.textContent = book.title;
        readerAccessBadge.textContent = access.badge || "Lectura";

        // Descarga real desde IndexedDB solo para profesores
        if (access.canDownload && isTeacher) {
            teacherDownloadBookBtn.style.display = "inline-flex";
            teacherDownloadBookBtn.onclick = async () => {
                if (pdfStorage) {
                    const rec = await pdfStorage.getBookBinary(book.id);
                    if (rec && rec.buffer) {
                        const blob = new Blob([rec.buffer], { type: rec.mimeType || "application/pdf" });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement("a");
                        a.href = url;
                        a.download = rec.fileName || book.fileName || `${book.title}.pdf`;
                        a.click();
                        setTimeout(() => URL.revokeObjectURL(url), 1500);
                        return;
                    }
                }
                const blobTxt = (book.pages || [])
                    .map((p) => `${p.heading}\n` + (p.blocks || []).map((b) => b.text || "").join("\n"))
                    .join("\n\n");
                const a = document.createElement("a");
                a.href = "data:text/plain;charset=utf-8," + encodeURIComponent(blobTxt);
                a.download = `${book.title}.txt`;
                a.click();
            };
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

    async function renderCurrentReaderPage() {
        if (!currentBook) return;
        const pages = currentBook.pages || [];
        const total = pages.length || 1;

        selectionFloatingPopover.classList.remove("is-visible");

        if (currentAccessInfo.mode === "forum_preview_24h") {
            const courseInvite = (currentAccessInfo.availableCourses || [])[0];
            forumPreviewBanner.style.display = "flex";
            forumPreviewBanner.innerHTML = `
                <div>
                    <strong>👀 Vista previa 24h desde Foro:</strong> Páginas habilitadas: <strong>${currentAccessInfo.allowedPages.join(", ")}</strong>.
                </div>
                <div style="display:flex; gap:8px; flex-wrap:wrap;">
                    ${courseInvite ? `<a href="../cursos/cursos.html?course=${encodeURIComponent(courseInvite.id)}" class="btn btn--primary btn--sm">Ver curso "${escapeHTML(courseInvite.title)}"</a>` : ""}
                    ${currentBook.priceMXN > 0 ? `<button type="button" id="bannerBuyBookBtn" class="btn btn--secondary btn--sm">Adquirir ($${currentBook.priceMXN} MXN)</button>` : ""}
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

        pageIndicatorText.textContent = `${currentPageNum} / ${total}`;
        prevPageBtn.disabled = currentPageNum <= 1;
        nextPageBtn.disabled = currentPageNum >= total;

        if (currentAccessInfo.mode === "forum_preview_24h" && !currentAccessInfo.allowedPages.includes(currentPageNum)) {
            readerPageCanvas.innerHTML = `
                <div class="structured-doc-sheet">
                    <h3>🔒 Página fuera del pase temporal de 24 horas</h3>
                    <p style="color:var(--text-secondary);">Tu acceso desde el Foro incluye las páginas ${currentAccessInfo.allowedPages.join(", ")}. Desbloquea el libro arriba para ver todas las páginas.</p>
                </div>
            `;
            return;
        }

        const pageHighlights = libStore.getHighlights(session.email, currentBook.id, currentPageNum);

        // Si es un PDF real subido con binario en IndexedDB, renderiza el Canvas oficial con TODAS sus imágenes + TextLayer
        if (currentBook.format === "PDF" && currentBook.hasNativeBinary && pdfEngine) {
            const nativeRes = await pdfEngine.renderNativePdfPage({
                bookId: currentBook.id,
                pageNumber: currentPageNum,
                containerEl: readerPageCanvas,
                zoomFactor: pdfZoomFactor,
                highlights: pageHighlights,
                forumQuote: forumHighlightQuote,
                forumAuthor: forumHighlightAuthor
            });

            if (nativeRes && nativeRes.ok) {
                if (currentAccessInfo.mode === "full") {
                    libStore.updateReadingProgress(session.email, currentBook.id, currentPageNum);
                }
                return;
            }
        }

        // Respaldo estructurado (Word .docx con imágenes extraídas o libros semilla)
        const pageObj = pages[currentPageNum - 1] || pages[0];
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
            <article class="structured-doc-sheet" style="transform: scale(${pdfZoomFactor}); transform-origin: top center;">
                <h3>${escapeHTML(pageObj.heading || `Página ${currentPageNum}`)}</h3>
                ${blocksHTML}
            </article>
        `;

        if (currentAccessInfo.mode === "full") {
            libStore.updateReadingProgress(session.email, currentBook.id, currentPageNum);
        }
    }

    function goPrevPage() {
        if (currentPageNum > 1) {
            currentPageNum -= 1;
            readerStageViewport.scrollTop = 0;
            renderCurrentReaderPage();
        }
    }

    function goNextPage() {
        const total = currentBook && currentBook.pages ? currentBook.pages.length : 1;
        if (currentPageNum < total) {
            currentPageNum += 1;
            readerStageViewport.scrollTop = 0;
            renderCurrentReaderPage();
        }
    }

    prevPageBtn.addEventListener("click", goPrevPage);
    nextPageBtn.addEventListener("click", goNextPage);

    zoomOutPdfBtn.addEventListener("click", () => {
        pdfZoomFactor = Math.max(0.7, Number((pdfZoomFactor - 0.15).toFixed(2)));
        zoomLabelText.textContent = `${Math.round(pdfZoomFactor * 100)}%`;
        renderCurrentReaderPage();
    });

    zoomInPdfBtn.addEventListener("click", () => {
        pdfZoomFactor = Math.min(1.9, Number((pdfZoomFactor + 0.15).toFixed(2)));
        zoomLabelText.textContent = `${Math.round(pdfZoomFactor * 100)}%`;
        renderCurrentReaderPage();
    });

    // Navegación natural con flechas del teclado mientras lees el libro
    document.addEventListener("keydown", (e) => {
        if (!bookReaderWorkspace.classList.contains("is-active")) return;
        const tag = (document.activeElement && document.activeElement.tagName || "").toLowerCase();
        if (tag === "input" || tag === "textarea" || tag === "select") return;
        if (e.key === "ArrowLeft") goPrevPage();
        if (e.key === "ArrowRight") goNextPage();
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
        showToast("info", "Ventana flotante fijada para acompañarte en Apps y Foro.");
    });

    /* ==========================================================================
       4. PÍLDORA FLOTANTE SOBRE SELECCIÓN + MENÚ CLIC DERECHO + NOTAS EN VIVO
       ========================================================================== */
    function captureCurrentSelection() {
        const sel = window.getSelection ? String(window.getSelection().toString()).trim() : "";
        if (sel) lastSelectedText = sel;
        return sel || lastSelectedText;
    }

    readerStageViewport.addEventListener("mouseup", () => {
        setTimeout(() => {
            const selObj = window.getSelection();
            const txt = selObj ? String(selObj.toString()).trim() : "";
            if (!txt || !selObj.rangeCount || !readerPageCanvas.contains(selObj.anchorNode)) {
                selectionFloatingPopover.classList.remove("is-visible");
                return;
            }
            lastSelectedText = txt;
            const rect = selObj.getRangeAt(0).getBoundingClientRect();
            const left = Math.min(Math.max(12, rect.left + rect.width / 2 - 135), window.innerWidth - 290);
            const top = Math.max(12, rect.top - 48);

            selectionFloatingPopover.style.left = `${left}px`;
            selectionFloatingPopover.style.top = `${top}px`;
            selectionFloatingPopover.classList.add("is-visible");
        }, 20);
    });

    readerPageCanvas.addEventListener("contextmenu", (event) => {
        event.preventDefault();
        captureCurrentSelection();
        selectionFloatingPopover.classList.remove("is-visible");
        const x = Math.min(event.clientX, window.innerWidth - 250);
        const y = Math.min(event.clientY, window.innerHeight - 235);
        readerContextMenu.style.left = `${x}px`;
        readerContextMenu.style.top = `${y}px`;
        readerContextMenu.classList.add("is-open");
    });

    document.addEventListener("mousedown", (e) => {
        if (!readerContextMenu.contains(e.target)) readerContextMenu.classList.remove("is-open");
        if (!selectionFloatingPopover.contains(e.target) && !readerPageCanvas.contains(e.target)) {
            selectionFloatingPopover.classList.remove("is-visible");
        }
    });

    function actionHighlight() {
        if (!currentBook) return;
        const txt = captureCurrentSelection();
        if (!txt) {
            showToast("info", "Selecciona primero texto directamente sobre la página del documento.");
            return;
        }
        libStore.addHighlight(session.email, { bookId: currentBook.id, pageNumber: currentPageNum, text: txt });
        lastSelectedText = "";
        selectionFloatingPopover.classList.remove("is-visible");
        if (window.getSelection) window.getSelection().removeAllRanges();
        renderCurrentReaderPage();
        showToast("success", "Subrayado guardado sobre la página.");
    }

    function actionRemoveHighlight() {
        if (!currentBook) return;
        const txt = captureCurrentSelection();
        if (!txt) {
            showToast("info", "Selecciona el texto subrayado que deseas quitar.");
            return;
        }
        const res = libStore.removeHighlightByText(session.email, currentBook.id, currentPageNum, txt);
        lastSelectedText = "";
        selectionFloatingPopover.classList.remove("is-visible");
        renderCurrentReaderPage();
        showToast("info", res.removedCount > 0 ? "Subrayado eliminado." : "No se encontró marca en esa selección.");
    }

    function actionStartNoteFromSelection() {
        if (!currentBook) return;
        const txt = captureCurrentSelection();
        selectionFloatingPopover.classList.remove("is-visible");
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
            showToast("error", "Selecciona sobre la hoja el fragmento que quieres preguntar en el Foro.");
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

    selectionFloatingPopover.querySelectorAll("[data-pop]").forEach((btn) => {
        btn.addEventListener("click", () => {
            const act = btn.getAttribute("data-pop");
            if (act === "highlight") actionHighlight();
            else if (act === "unhighlight") actionRemoveHighlight();
            else if (act === "note") actionStartNoteFromSelection();
            else if (act === "forum") actionAskInForum();
        });
    });

    readerContextMenu.querySelectorAll("[data-ctx]").forEach((btn) => {
        btn.addEventListener("click", () => {
            readerContextMenu.classList.remove("is-open");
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
        realtimeSaveStatus.textContent = "✓ Sincronizado";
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
            linkedAppsListContainer.innerHTML = `<p style="font-size:0.78rem; color:var(--text-muted);">Sin simulaciones vinculadas todavía.</p>`;
            return;
        }

        linkedAppsListContainer.innerHTML = list
            .map((appItem) => {
                const openUrl = appBridge.buildOpenSavedAppCaseUrl(activeNoteRecord.id, appItem);
                return `
                    <div style="padding:10px 12px; border-radius:12px; background:var(--bg-input); border:1px solid var(--border-subtle); display:flex; justify-content:space-between; align-items:center; gap:8px;">
                        <div style="min-width:0;">
                            <strong style="font-size:0.82rem; display:block;">${escapeHTML(appItem.caseTitle)}</strong>
                            <span style="font-size:0.73rem; color:var(--text-secondary);">${escapeHTML(appItem.appName)}</span>
                        </div>
                        <div style="display:flex; gap:6px; align-items:center;">
                            <a href="${openUrl}" class="btn btn--primary btn--sm" style="padding:5px 10px; font-size:0.74rem;">Abrir →</a>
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
                    <span class="soft-pending-box__title">Sin apuntes en esta bandeja</span>
                    <p class="soft-pending-box__note">Abre cualquier libro para tomar notas con autoguardado instantáneo.</p>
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
                    <h3 style="font-size:1.05rem; font-weight:700; margin-top:10px;">${escapeHTML(nt.title)}</h3>
                    ${nt.anchorQuote ? `<p style="font-size:0.79rem; color:var(--text-accent); margin-top:4px;">"${escapeHTML(nt.anchorQuote)}"</p>` : ""}
                    <p style="font-size:0.84rem; color:var(--text-secondary); margin-top:6px; white-space:pre-line;">${escapeHTML((nt.content || "").slice(0, 220))}${(nt.content || "").length > 220 ? "..." : ""}</p>
                    ${
                        (nt.linkedApps || []).length > 0
                            ? `<div style="margin-top:10px; display:flex; flex-wrap:wrap; gap:6px;">
                                ${nt.linkedApps.map((ap) => `<a href="${appBridge.buildOpenSavedAppCaseUrl(nt.id, ap)}" class="btn-see-more" style="text-decoration:none;">🎛️ ${escapeHTML(ap.caseTitle)}</a>`).join("")}
                               </div>`
                            : ""
                    }
                </div>
                <div class="book-card__actions">
                    ${nt.bookId ? `<button type="button" class="btn btn--primary btn--sm" data-edit-note="${nt.id}">Abrir nota</button>` : `<span></span>`}
                    ${isOwner ? `<button type="button" class="btn--link" style="color:#ef4444; font-size:0.78rem;" data-del-note="${nt.id}">Eliminar</button>` : ""}
                </div>
            `;

            const favBtn = card.querySelector("[data-fav-note]");
            if (favBtn) favBtn.addEventListener("click", () => { libStore.toggleNoteFavorite(nt.id); renderNotesGrid(); });

            const editBtn = card.querySelector("[data-edit-note]");
            if (editBtn) {
                editBtn.addEventListener("click", () => {
                    const access = libStore.evaluateBookAccess(session, nt.bookId);
                    if (access.allowed) tryOpenBook(nt.bookId, nt.pageStart || 1, { openNoteId: nt.id });
                    else {
                        const newText = window.prompt("Edita tu nota permanente:", nt.content);
                        if (newText !== null) {
                            libStore.upsertNoteRealtime(session, { id: nt.id, content: newText });
                            renderNotesGrid();
                        }
                    }
                });
            }

            const delBtn = card.querySelector("[data-del-note]");
            if (delBtn) delBtn.addEventListener("click", () => { libStore.deleteNote(nt.id, session.email); renderNotesGrid(); });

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