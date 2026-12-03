/* ==========================================================================
   MCME Medical Courses - Controlador Principal de Librería Cloud y Notas
   Archivo: libreria/libreria.js
   Versión: v1.0.0
   ========================================================================== */

(function initLibreriaController() {
    const SESSION_KEY = "mcme_active_session_v1";
    const libStore = window.MCME_LIBRARY_STORE;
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

    // Lector y Editor de Notas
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

    // Nota en tiempo real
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

    // Modales
    const uploadBookModal = document.getElementById("uploadBookModal");
    const closeUploadBookBtn = document.getElementById("closeUploadBookBtn");
    const uploadBookForm = document.getElementById("uploadBookForm");
    const upBookBranch = document.getElementById("upBookBranch");
    const upBookAccessType = document.getElementById("upBookAccessType");
    const paidBookOptionsGroup = document.getElementById("paidBookOptionsGroup");
    const existingCoursesDatalist = document.getElementById("existingCoursesDatalist");

    const lockedBookModal = document.getElementById("lockedBookModal");
    const closeLockedBookModalBtn = document.getElementById("closeLockedBookModalBtn");
    const lockedBookModalBody = document.getElementById("lockedBookModalBody");

    let activeMainTab = "books"; // "books" | "notes"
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

    // Poblar selector de Ramas de la Medicina
    const branches = libStore.getMedicalBranches();
    branches.forEach((br) => {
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

    // Proteger contra atajos simples de guardar/descargar en vista de alumno
    if (!isTeacher) {
        bookReaderWorkspace.addEventListener("dragstart", (e) => e.preventDefault());
    }

    /* ==========================================================================
       1. NAVEGACIÓN ENTRE ESTANTERÍA DE LIBROS Y CENTRO DE NOTAS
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

    /* ==========================================================================
       2. RENDERIZADO DE LA ESTANTERÍA DE LIBROS Y MODAL DE COMPRA / CURSO
       ========================================================================== */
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

            if (activeShelfFilter === "continue") {
                return Boolean(prog && prog.currentPage >= 1 && prog.currentPage < prog.totalPages);
            }
            if (activeShelfFilter === "favorites") {
                return shelf.favorites.includes(bk.id);
            }
            if (activeShelfFilter === "saved") {
                return shelf.saved.includes(bk.id);
            }
            if (activeShelfFilter === "purchased") {
                return purchasedIds.includes(bk.id) || (access.allowed && bk.accessType !== "free");
            }
            if (activeShelfFilter === "recommended") {
                return !access.allowed || bk.accessType === "free";
            }
            return true;
        });

        booksGridContainer.innerHTML = "";

        if (filtered.length === 0) {
            booksGridContainer.innerHTML = `
                <div class="soft-pending-box" style="grid-column: 1 / -1;">
                    <span class="soft-pending-box__title">No hay libros en esta vista</span>
                    <p class="soft-pending-box__note">Prueba cambiando el filtro de estantería o rama médica.</p>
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

            const badgeHTML = access.allowed
                ? `<span class="book-badge ${bk.accessType === "free" ? "book-badge--free" : ""}">${escapeHTML(access.badge || "Disponible")}</span>`
                : `<span class="book-badge book-badge--locked">🔒 Curso o $${bk.priceMXN || 0} MXN</span>`;

            card.innerHTML = `
                <div>
                    <div class="book-card__cover">
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                            ${badgeHTML}
                            <span class="book-badge">${escapeHTML(bk.format || "PDF")}</span>
                        </div>
                        <span style="font-size:0.78rem; font-weight:800; color:var(--text-primary);">
                            ${escapeHTML(bk.branch)} · ${totalPages} págs.
                        </span>
                    </div>

                    <h3 class="book-card__title" style="margin-top:14px;">${escapeHTML(bk.title)}</h3>
                    <p class="book-card__author">${escapeHTML(bk.author)}</p>

                    <div class="lib-pills-row" style="margin-top:8px;">
                        ${(bk.tags || []).map((t) => `<span class="c-pill" style="font-size:0.68rem; padding:2px 8px; border-radius:99px; background:var(--bg-hover); color:var(--text-accent);">#${escapeHTML(t)}</span>`).join("")}
                    </div>

                    ${
                        prog
                            ? `
                        <div style="margin-top:10px;">
                            <div style="display:flex; justify-content:space-between; font-size:0.73rem; color:var(--text-muted); margin-bottom:4px;">
                                <span>Lectura: pág. ${prog.currentPage} de ${totalPages}</span>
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
                        <button type="button" class="icon-toggle-btn ${isSaved ? "is-on" : ""}" data-save="${bk.id}" title="Guardar para después">🔖</button>
                    </div>
                    <button type="button" class="btn ${access.allowed ? "btn--primary" : "btn--secondary"} btn--sm" data-open-book="${bk.id}">
                        ${access.allowed ? (prog ? "Continuar leyendo" : "Abrir libro") : "Desbloquear"}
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
                            <span style="display:block; font-size:0.76rem; color:var(--text-secondary);">Incluye acceso a este libro para alumnos inscritos</span>
                        </div>
                        <a href="../cursos/cursos.html?course=${encodeURIComponent(c.id)}" class="btn btn--primary btn--sm" style="text-decoration:none;">Ver curso →</a>
                    </div>
                `
                      )
                      .join("")
                : `<p style="font-size:0.82rem; color:var(--text-muted);">Actualmente este libro se adquiere de forma individual o cuando un profesor lo vincule a un curso.</p>`;

        lockedBookModalBody.innerHTML = `
            <p style="font-size:0.88rem; color:var(--text-secondary);">
                <strong>"${escapeHTML(book.title)}"</strong> requiere estar inscrito en su curso vinculado o adquirirlo individualmente.
                ${accessEval.expiredCourseGrant ? "<br><br><em>Nota: Tu acceso temporal por curso concluyó, pero todas las notas que creaste siguen intactas en tu sección 'Mis Notas'.</em>" : ""}
            </p>

            <div style="display:flex; flex-direction:column; gap:8px;">
                <strong style="font-size:0.82rem; color:var(--text-accent);">Opción 1: Inscribirte al curso que lo incluye</strong>
                ${coursesHTML}
            </div>

            ${
                book.priceMXN > 0
                    ? `
                <div style="padding-top:12px; border-top:1px solid var(--border-subtle); display:flex; justify-content:space-between; align-items:center; gap:12px;">
                    <div>
                        <strong style="font-size:0.9rem;">Opción 2: Compra individual permanente</strong>
                        <span style="display:block; font-size:0.78rem; color:var(--text-secondary);">Precio para externos al curso: <strong>$${book.priceMXN} MXN</strong></span>
                    </div>
                    <button type="button" id="buyBookNowBtn" class="btn btn--primary btn--sm">
                        Comprar por $${book.priceMXN} MXN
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
       3. LECTOR INTERACTIVO DENTRO DE LA PÁGINA + SUBRAYADO + FORO + APPS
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

        // Si viene desde una cita del Foro, subraya esa cita y muestra el correo de quien la publicó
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

        // Descarga solo para profesores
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

        // Banner especial cuando se abrió desde el Foro (invita al curso o muestra precio de compra)
        if (currentAccessInfo.mode === "forum_preview_24h") {
            const courseInvite =
                (currentAccessInfo.availableCourses || [])[0];
            forumPreviewBanner.style.display = "flex";
            forumPreviewBanner.innerHTML = `
                <div>
                    <strong>👀 Vista temporal desde el Foro (24 horas):</strong>
                    Puedes consultar únicamente las páginas <strong>${currentAccessInfo.allowedPages.join(", ")}</strong>.
                </div>
                <div style="display:flex; gap:8px; flex-wrap:wrap;">
                    ${
                        courseInvite
                            ? `<a href="../cursos/cursos.html?course=${encodeURIComponent(courseInvite.id)}" class="btn btn--primary btn--sm" style="text-decoration:none;">Ver curso "${escapeHTML(courseInvite.title)}"</a>`
                            : ""
                    }
                    ${
                        currentBook.priceMXN > 0
                            ? `<button type="button" id="bannerBuyBookBtn" class="btn btn--secondary btn--sm">Comprar libro ($${currentBook.priceMXN} MXN)</button>`
                            : ""
                    }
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
            <span style="font-size:0.75rem; font-weight:800; color:var(--text-accent);">${escapeHTML(currentBook.branch)}</span>
            <h2 style="font-size:1.38rem; font-weight:800;">${escapeHTML(currentBook.title)}</h2>
        `;

        pageIndicatorText.textContent = `Pág. ${currentPageNum} / ${total}`;
        prevPageBtn.disabled = currentPageNum <= 1;
        nextPageBtn.disabled = currentPageNum >= total;

        // Verificar si la página está permitida en modo vista rápida 24h del Foro
        if (
            currentAccessInfo.mode === "forum_preview_24h" &&
            !currentAccessInfo.allowedPages.includes(currentPageNum)
        ) {
            readerPageCanvas.innerHTML = `
                <div class="soft-pending-box">
                    <span class="soft-pending-box__title">🔒 Página fuera del rango de vista previa de 24h</span>
                    <p class="soft-pending-box__note">
                        Tu acceso temporal desde el Foro cubre las páginas ${currentAccessInfo.allowedPages.join(", ")}. Inscríbete al curso o adquiere el libro arriba para desbloquear todas las páginas.
                    </p>
                </div>
            `;
            return;
        }

        const pageObj = pages[currentPageNum - 1] || pages[0];
        const pageHighlights = libStore.getHighlights(session.email, currentBook.id, currentPageNum);

        const blocksHTML = (pageObj.blocks || [])
            .map((b) => {
                if (b.type === "figure") {
                    return `
                        <figure class="book-figure-box">
                            ${buildFigureSVG(b.svgType)}
                            <figcaption style="font-size:0.8rem; color:var(--text-secondary);">${escapeHTML(b.caption)}</figcaption>
                        </figure>
                    `;
                }
                if (b.type === "image" && b.src) {
                    return `
                        <figure class="book-figure-box">
                            <img src="${b.src}" alt="${escapeHTML(b.caption || "")}" />
                            <figcaption style="font-size:0.8rem; color:var(--text-secondary);">${escapeHTML(b.caption || "")}</figcaption>
                        </figure>
                    `;
                }
                if (b.type === "link") {
                    return `<a href="${escapeHTML(b.href)}" class="book-inline-link">🔗 ${escapeHTML(b.label)}</a>`;
                }
                const rawEscaped = escapeHTML(b.text || "");
                return `<p>${applyTextHighlights(rawEscaped, pageHighlights)}</p>`;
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
        const total = (currentBook && currentBook.pages ? currentBook.pages.length : 1);
        if (currentPageNum < total) {
            currentPageNum += 1;
            renderCurrentReaderPage();
        }
    });

    closeReaderBackBtn.addEventListener("click", () => {
        setHubMainTab("books");
    });

    pinFloatingReaderBtn.addEventListener("click", () => {
        if (!currentBook) return;
        ensureRealtimeNoteSaved();
        libStore.setOverlayState(session.email, {
            bookId: currentBook.id,
            pageNumber: currentPageNum,
            noteId: activeNoteRecord ? activeNoteRecord.id : ""
        });
        showToast("info", "Libro y nota fijados en ventana flotante para acompañarte en Apps o Foro.");
    });

    /* ==========================================================================
       4. ACCIONES DE SELECCIÓN Y MENÚ CLIC DERECHO (SUBRAYAR, NOTA, APPS, FORO)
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
        const x = Math.min(event.clientX, window.innerWidth - 250);
        const y = Math.min(event.clientY, window.innerHeight - 230);
        readerContextMenu.style.left = `${x}px`;
        readerContextMenu.style.top = `${y}px`;
        readerContextMenu.classList.add("is-open");
    });

    document.addEventListener("click", () => {
        readerContextMenu.classList.remove("is-open");
    });

    function actionHighlight() {
        if (!currentBook) return;
        const txt = captureCurrentSelection();
        if (!txt) {
            showToast("info", "Selecciona primero con el ratón o dedo el texto que deseas subrayar.");
            return;
        }
        libStore.addHighlight(session.email, {
            bookId: currentBook.id,
            pageNumber: currentPageNum,
            text: txt
        });
        lastSelectedText = "";
        if (window.getSelection) window.getSelection().removeAllRanges();
        renderCurrentReaderPage();
        showToast("success", "Texto subrayado.");
    }

    function actionRemoveHighlight() {
        if (!currentBook) return;
        const txt = captureCurrentSelection();
        if (!txt) {
            showToast("info", "Selecciona el texto subrayado que deseas limpiar.");
            return;
        }
        const res = libStore.removeHighlightByText(session.email, currentBook.id, currentPageNum, txt);
        lastSelectedText = "";
        renderCurrentReaderPage();
        showToast("info", res.removedCount > 0 ? "Subrayado eliminado." : "No se encontró subrayado en esa selección.");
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
                noteTitleInput.value = `Nota Pág. ${currentPageNum} — ${currentBook.title.slice(0, 28)}`;
            }
        } else {
            if (!noteTitleInput.value.trim()) {
                noteTitleInput.value = `Apunte general Pág. ${currentPageNum}`;
            }
        }

        ensureRealtimeNoteSaved(txt || undefined);
        noteContentTextarea.focus();
        showToast("info", txt ? "Nota anclada al texto seleccionado." : `Nota creada sobre la página ${currentPageNum}.`);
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
            showToast("error", "Selecciona primero el fragmento del libro sobre el que quieres preguntar en el Foro.");
            return;
        }
        // También lo subraya automáticamente y envía la cita con hipervínculo al Foro
        libStore.addHighlight(session.email, {
            bookId: currentBook.id,
            pageNumber: currentPageNum,
            text: txt
        });

        const draftQuote = {
            bookId: currentBook.id,
            bookTitle: currentBook.title,
            pageNumber: currentPageNum,
            quotedText: txt,
            authorEmail: session.email,
            authorName: session.names || session.email
        };
        sessionStorage.setItem("mcme_forum_pending_quote_v1", JSON.stringify(draftQuote));
        window.location.href = "../foro/foro.html?fromBookQuote=1";
    }

    btnHighlightSelection.addEventListener("click", actionHighlight);
    btnRemoveHighlight.addEventListener("click", actionRemoveHighlight);
    btnNewNoteHere.addEventListener("click", actionStartNoteFromSelection);
    btnLinkAppFromReader.addEventListener("click", actionLinkToApp);
    btnAskInForum.addEventListener("click", actionAskInForum);

    readerContextMenu.querySelectorAll("[data-ctx]").forEach((btn) => {
        btn.addEventListener("click", () => {
            const action = btn.getAttribute("data-ctx");
            if (action === "highlight") actionHighlight();
            else if (action === "unhighlight") actionRemoveHighlight();
            else if (action === "note") actionStartNoteFromSelection();
            else if (action === "app") actionLinkToApp();
            else if (action === "forum") actionAskInForum();
        });
    });

    /* ==========================================================================
       5. NOTAS EN TIEMPO REAL, APPS VINCULADAS DESPLEGABLES Y COMPARTIR POR CORREO
       ========================================================================== */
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
            bookId: currentBook ? currentBook.id : (activeNoteRecord ? activeNoteRecord.bookId : ""),
            bookTitle: currentBook ? currentBook.title : (activeNoteRecord ? activeNoteRecord.bookTitle : "Nota Libre"),
            bookBranch: currentBook ? currentBook.branch : (activeNoteRecord ? activeNoteRecord.bookBranch : "Medicina"),
            anchorQuote:
                optionalNewQuote !== undefined
                    ? optionalNewQuote
                    : activeNoteRecord
                    ? activeNoteRecord.anchorQuote
                    : "",
            title: noteTitleInput.value.trim() || `Nota Pág. ${currentPageNum}`,
            pageStart: Number(notePageStartInput.value) || currentPageNum,
            pageEnd: Number(notePageEndInput.value) || currentPageNum,
            linkedCourseId: noteCourseLinkSelect.value,
            content: noteContentTextarea.value
        });

        activeNoteRecord = saved;
        realtimeSaveStatus.textContent = "✓ Guardado en vivo";
        return saved;
    }

    [noteTitleInput, notePageStartInput, notePageEndInput, noteCourseLinkSelect, noteContentTextarea].forEach((el) => {
        el.addEventListener("input", () => {
            realtimeSaveStatus.textContent = "Guardando...";
            ensureRealtimeNoteSaved();
        });
    });

    function renderLinkedAppsInsideNote() {
        const list = (activeNoteRecord && Array.isArray(activeNoteRecord.linkedApps))
            ? activeNoteRecord.linkedApps
            : [];
        linkedAppsCount.textContent = String(list.length);

        if (list.length === 0) {
            linkedAppsListContainer.innerHTML = `<p style="font-size:0.78rem; color:var(--text-muted);">Ninguna App vinculada a esta nota todavía.</p>`;
            return;
        }

        linkedAppsListContainer.innerHTML = list
            .map((appItem) => {
                const openUrl = appBridge.buildOpenSavedAppCaseUrl(activeNoteRecord.id, appItem);
                return `
                    <div style="padding:10px 12px; border-radius:12px; background:var(--bg-input); border:1px solid var(--border-subtle); display:flex; justify-content:space-between; align-items:center; gap:8px;">
                        <div style="min-width:0;">
                            <strong style="font-size:0.82rem; display:block;">${escapeHTML(appItem.caseTitle)}</strong>
                            <span style="font-size:0.73rem; color:var(--text-secondary);">${escapeHTML(appItem.appName)} · ${escapeHTML(appItem.summary || "")}</span>
                        </div>
                        <div style="display:flex; gap:6px; align-items:center;">
                            <a href="${openUrl}" class="btn btn--primary btn--sm" style="text-decoration:none; padding:5px 10px; font-size:0.74rem;">Abrir caso →</a>
                            <button type="button" class="gpa-remove-btn" data-unlink-app="${appItem.linkId}">✕</button>
                        </div>
                    </div>
                `;
            })
            .join("");

        linkedAppsListContainer.querySelectorAll("[data-unlink-app]").forEach((btn) => {
            btn.addEventListener("click", () => {
                activeNoteRecord = libStore.removeLinkedAppFromNote(
                    activeNoteRecord.id,
                    btn.getAttribute("data-unlink-app")
                );
                renderLinkedAppsInsideNote();
            });
        });
    }

    addAppLinkFromNoteBtn.addEventListener("click", actionLinkToApp);

    shareNoteSubmitBtn.addEventListener("click", () => {
        ensureRealtimeNoteSaved();
        if (!activeNoteRecord) return;
        const res = libStore.shareNoteWithEmail(
            activeNoteRecord.id,
            session,
            shareNoteEmailInput.value
        );
        showToast(res.ok ? "success" : "error", res.message);
        if (res.ok) shareNoteEmailInput.value = "";
    });

    /* ==========================================================================
       6. CENTRO DE NOTAS (PROPIAS, FAVORITAS, COMPARTIDAS Y BUSCADOR)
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
        if (firstBook) {
            tryOpenBook(firstBook.id, 1, { openNoteId: created.id });
        }
    });

    function renderNotesGrid() {
        let source =
            activeNotesFilter === "shared"
                ? libStore.getNotesSharedWithUser(session.email)
                : libStore.getUserOwnNotes(session.email);

        if (activeNotesFilter === "favorites") {
            source = source.filter((n) => n.favorite);
        }
        if (activeBranch !== "all") {
            source = source.filter((n) => n.bookBranch === activeBranch);
        }
        if (searchQuery) {
            const q = searchQuery.toLowerCase();
            source = source.filter((n) =>
                `${n.title} ${n.bookTitle} ${n.bookBranch} ${n.content} ${n.anchorQuote}`
                    .toLowerCase()
                    .includes(q)
            );
        }

        notesGridContainer.innerHTML = "";

        if (source.length === 0) {
            notesGridContainer.innerHTML = `
                <div class="soft-pending-box" style="grid-column: 1 / -1;">
                    <span class="soft-pending-box__title">No hay notas para mostrar aquí</span>
                    <p class="soft-pending-box__note">
                        ${
                            activeNotesFilter === "shared"
                                ? "Cuando un compañero o profesor comparta una nota con tu correo aparecerá en esta bandeja."
                                : "Abre cualquier libro y pulsa 'Nota' para crear apuntes que nunca caducan."
                        }
                    </p>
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
                        ${
                            isOwner
                                ? `<button type="button" class="icon-toggle-btn ${nt.favorite ? "is-on" : ""}" data-fav-note="${nt.id}">⭐</button>`
                                : `<span class="book-badge">De: ${escapeHTML(nt.ownerName)}</span>`
                        }
                    </div>

                    <h3 style="font-size:1.05rem; font-weight:800; margin-top:10px;">${escapeHTML(nt.title)}</h3>
                    ${nt.anchorQuote ? `<p style="font-size:0.78rem; color:var(--text-accent); margin-top:4px;">"${escapeHTML(nt.anchorQuote)}"</p>` : ""}
                    <p style="font-size:0.84rem; color:var(--text-secondary); margin-top:6px; white-space:pre-line;">
                        ${escapeHTML((nt.content || "").slice(0, 220))}${(nt.content || "").length > 220 ? "..." : ""}
                    </p>

                    ${
                        (nt.linkedApps || []).length > 0
                            ? `<div style="margin-top:8px; display:flex; flex-wrap:wrap; gap:6px;">
                                ${nt.linkedApps
                                    .map(
                                        (ap) => `<a href="${appBridge.buildOpenSavedAppCaseUrl(nt.id, ap)}" class="btn-see-more" style="text-decoration:none;">🎛️ ${escapeHTML(ap.caseTitle)}</a>`
                                    )
                                    .join("")}
                               </div>`
                            : ""
                    }
                </div>

                <div class="book-card__actions">
                    ${
                        nt.bookId
                            ? `<button type="button" class="btn btn--primary btn--sm" data-edit-note="${nt.id}">Abrir y editar nota</button>`
                            : `<span></span>`
                    }
                    ${
                        isOwner
                            ? `<button type="button" class="btn--link" style="color:#ef4444; font-size:0.78rem;" data-del-note="${nt.id}">Eliminar</button>`
                            : ""
                    }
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
                        // Si el curso temporal expiró, permite editar su nota sin perderla
                        const newText = window.prompt("Edita tu nota guardada (se conserva aunque el curso temporal haya concluido):", nt.content);
                        if (newText !== null) {
                            libStore.upsertNoteRealtime(session, { id: nt.id, content: newText });
                            renderNotesGrid();
                            showToast("success", "Nota actualizada.");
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

    /* ==========================================================================
       7. MODAL DE SUBIDA DE LIBRO PDF / WORD (Profesor)
       ========================================================================== */
    function readLocalFileAsDataURL(file) {
        return new Promise((resolve, reject) => {
            if (!file) return resolve("");
            if (file.size > 2.3 * 1024 * 1024) {
                return reject(new Error("En modo local el archivo debe pesar menos de 2.3 MB."));
            }
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target.result);
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }

    if (openUploadBookBtn) {
        openUploadBookBtn.addEventListener("click", () => {
            const courses = academicStore && academicStore.getCourses ? academicStore.getCourses() : [];
            existingCoursesDatalist.innerHTML = courses
                .map((c) => `<option value="${escapeHTML(c.title)}"></option>`)
                .join("");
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
        uploadBookForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const docFile = document.getElementById("upBookFile").files[0];
            const imgFile = document.getElementById("upBookEmbedImg").files[0];

            let docDataUrl = "";
            let imgDataUrl = "";
            try {
                if (docFile) docDataUrl = await readLocalFileAsDataURL(docFile);
                if (imgFile) imgDataUrl = await readLocalFileAsDataURL(imgFile);
            } catch (err) {
                showToast("error", err.message || "Archivo demasiado grande.");
                return;
            }

            const ext = docFile && docFile.name.toLowerCase().endsWith(".doc") || (docFile && docFile.name.toLowerCase().endsWith(".docx"))
                ? "DOCX"
                : "PDF";

            const tagsArr = document
                .getElementById("upBookTags")
                .value.split(",")
                .map((t) => t.trim())
                .filter(Boolean);

            const res = libStore.uploadBookByTeacher(
                {
                    title: document.getElementById("upBookTitle").value,
                    author: document.getElementById("upBookAuthor").value,
                    branch: upBookBranch.value,
                    tags: tagsArr,
                    format: ext,
                    accessType: upBookAccessType.value,
                    linkedCourseIdOrName: document.getElementById("upBookCourseName").value,
                    grantDuration: document.getElementById("upBookGrantDuration").value,
                    priceMXN: document.getElementById("upBookPrice").value,
                    fileDataUrl: docDataUrl,
                    fileName: docFile ? docFile.name : "",
                    rawTextContent: document.getElementById("upBookRawContent").value,
                    embeddedImages: imgDataUrl ? [{ src: imgDataUrl, caption: "Ilustración integrada del libro" }] : []
                },
                session
            );

            if (!res.ok) {
                showToast("error", res.message);
                return;
            }

            uploadBookForm.reset();
            uploadBookModal.classList.remove("is-open");
            renderBooksGrid();
            showToast("success", res.message);
        });
    }

    // Soporte de Deep-Link: desde Foro (?book=...&page=...&fromForum=1&quote=...&author=...) o regreso desde Apps (?openNote=...)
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