/* ==========================================================================
   MCME Medical Courses - Controlador del Foro Clínico y Citas de Librería
   Archivo: foro/foro.js
   Versión: v1.0.0
   Propósito: Gestionar hilos clínicos, buscador, citas con hipervínculo exacto
              hacia libros (activando subrayado con correo de autor o vista de
              24h +-1 página para quien no tenga el libro) y menciones @Maestro.
   ========================================================================== */

(function initForumController() {
    const SESSION_KEY = "mcme_active_session_v1";
    const THREADS_KEY = "mcme_forum_threads_v1";
    const MENTIONS_STORE_KEY = "mcme_real_forum_mentions_v2";
    const PENDING_QUOTE_KEY = "mcme_forum_pending_quote_v1";

    const academicStore = window.MCME_ACADEMIC_STORE;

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

    const SEED_THREADS = [
        {
            id: "thr-seed-01",
            title: "¿Cuándo iniciar faboterápico en loxoscelismo cutáneo vs sistémico?",
            branch: "Toxicología",
            authorName: "Dr. Roberto Méndez (Maestro)",
            authorEmail: "maestro@gmail.com",
            authorRole: "teacher",
            body: "Abro este hilo para revisar los criterios clínicos de gravedad en las primeras 24 a 72 horas. Pueden hacer clic en la cita adjunta para ir directo al capítulo en la Librería.",
            citation: {
                bookId: "bk-tox-01",
                bookTitle: "Toxicología Clínica y Artrópodos de Importancia Médica",
                pageNumber: 1,
                quotedText: "La vigilancia de hemólisis intravascular, hemoglobinuria y lesión renal aguda es obligatoria durante las primeras 72 horas de evolución clínica.",
                authorEmail: "maestro@gmail.com"
            },
            replies: [],
            dateLabel: "Hoy"
        }
    ];

    const forumToast = document.getElementById("forumToast");
    const forumSearchInput = document.getElementById("forumSearchInput");
    const openNewThreadModalBtn = document.getElementById("openNewThreadModalBtn");

    const incomingBookQuoteBanner = document.getElementById("incomingBookQuoteBanner");
    const incomingQuoteMeta = document.getElementById("incomingQuoteMeta");
    const incomingQuoteExcerpt = document.getElementById("incomingQuoteExcerpt");
    const discardIncomingQuoteBtn = document.getElementById("discardIncomingQuoteBtn");
    const startNewThreadWithQuoteBtn = document.getElementById("startNewThreadWithQuoteBtn");

    const threadsCountLabel = document.getElementById("threadsCountLabel");
    const threadsListContainer = document.getElementById("threadsListContainer");
    const threadDetailPanel = document.getElementById("threadDetailPanel");

    const newThreadModal = document.getElementById("newThreadModal");
    const closeNewThreadModalBtn = document.getElementById("closeNewThreadModalBtn");
    const modalQuotePreview = document.getElementById("modalQuotePreview");
    const newThreadForm = document.getElementById("newThreadForm");
    const ntTitleInput = document.getElementById("ntTitleInput");
    const ntBranchSelect = document.getElementById("ntBranchSelect");
    const ntBodyInput = document.getElementById("ntBodyInput");

    let pendingQuote = null;
    let activeThreadId = null;
    let searchQuery = "";
    let toastTimer = null;

    function escapeHTML(str) {
        return String(str || "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function showToast(type, msg) {
        if (!forumToast) return;
        forumToast.className = `alert-banner is-visible alert-banner--${type}`;
        forumToast.textContent = msg;
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            forumToast.className = "alert-banner";
        }, 4200);
    }

    function getThreads() {
        try {
            const raw = localStorage.getItem(THREADS_KEY);
            const parsed = raw ? JSON.parse(raw) : null;
            if (!parsed || !Array.isArray(parsed) || parsed.length === 0) {
                localStorage.setItem(THREADS_KEY, JSON.stringify(SEED_THREADS));
                return JSON.parse(JSON.stringify(SEED_THREADS));
            }
            return parsed;
        } catch (err) {
            return [...SEED_THREADS];
        }
    }

    function saveThreads(list) {
        localStorage.setItem(THREADS_KEY, JSON.stringify(list));
    }

    function formatShortTime() {
        return new Date().toLocaleString("es-MX", {
            day: "2-digit",
            month: "short",
            hour: "2-digit",
            minute: "2-digit"
        });
    }

    /**
     * Detecta menciones (@Maestro, @Dr..., @correo) y las registra en
     * mcme_real_forum_mentions_v2 + campana de notificaciones del profesor.
     */
    function processTeacherMentions(text, threadTitle, threadId) {
        const matches = String(text || "").match(/@[\w.áéíóúÁÉÍÓÚñÑ-]+/g);
        if (!matches || matches.length === 0) return;

        try {
            const raw = localStorage.getItem(MENTIONS_STORE_KEY);
            const mentions = raw ? JSON.parse(raw) : [];
            matches.forEach((tag) => {
                mentions.unshift({
                    id: "mnt-" + Date.now() + "-" + Math.floor(Math.random() * 99),
                    forumThread: threadTitle,
                    threadId,
                    author: session.names || session.email,
                    mentionTag: tag,
                    excerpt: String(text).slice(0, 140),
                    timeAgo: formatShortTime()
                });
            });
            localStorage.setItem(MENTIONS_STORE_KEY, JSON.stringify(mentions));

            if (academicStore && typeof academicStore.pushNotification === "function") {
                academicStore.pushNotification("maestro@gmail.com", {
                    title: `Te etiquetaron en el Foro (${matches[0]})`,
                    message: `${session.names || session.email} te mencionó en "${threadTitle}".`
                });
            }
        } catch (err) {
            console.warn("Error guardando mención de foro:", err);
        }
    }

    function highlightMentionsHTML(escapedText) {
        return escapedText.replace(
            /(@[\w.áéíóúÁÉÍÓÚñÑ-]+)/g,
            '<span class="mention-pill">$1</span>'
        );
    }

    /**
     * Construye la tarjeta de cita con hipervínculo exacto hacia Librería:
     * Lleva a la página exacta, subraya con el correo del autor o abre el pase 24h (+-1 pág).
     */
    function buildCitationCardHTML(citation) {
        if (!citation || !citation.bookId) return "";
        const deepLink =
            `../libreria/libreria.html?book=${encodeURIComponent(citation.bookId)}` +
            `&page=${encodeURIComponent(citation.pageNumber || 1)}` +
            `&fromForum=1` +
            `&quote=${encodeURIComponent(citation.quotedText || "")}` +
            `&author=${encodeURIComponent(citation.authorEmail || "")}`;

        return `
            <div class="book-citation-card">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
                    <span class="thread-tag">📖 Cita de libro · Pág. ${citation.pageNumber || 1}</span>
                    <span style="font-size:0.74rem; color:var(--text-muted);">Citado por: <strong>${escapeHTML(citation.authorEmail)}</strong></span>
                </div>
                <p class="book-citation-card__quote">"${escapeHTML(citation.quotedText)}"</p>
                <a href="${deepLink}" class="book-citation-card__link">
                    🔗 Ir a "${escapeHTML(citation.bookTitle)}" (Pág. ${citation.pageNumber || 1}) →
                </a>
            </div>
        `;
    }

    /* ==========================================================================
       RECEPCIÓN DE CITA PENDIENTE DESDE LIBRERÍA
       ========================================================================== */
    function checkIncomingQuoteFromLibrary() {
        try {
            const raw = sessionStorage.getItem(PENDING_QUOTE_KEY);
            if (!raw) {
                incomingBookQuoteBanner.classList.remove("is-visible");
                return;
            }
            pendingQuote = JSON.parse(raw);
            incomingQuoteMeta.textContent = `${pendingQuote.bookTitle} · Página ${pendingQuote.pageNumber}`;
            incomingQuoteExcerpt.textContent = `"${pendingQuote.quotedText}"`;
            incomingBookQuoteBanner.classList.add("is-visible");
        } catch (err) {
            pendingQuote = null;
        }
    }

    function clearPendingQuote() {
        pendingQuote = null;
        sessionStorage.removeItem(PENDING_QUOTE_KEY);
        incomingBookQuoteBanner.classList.remove("is-visible");
    }

    discardIncomingQuoteBtn.addEventListener("click", clearPendingQuote);

    /* ==========================================================================
       LISTA DE TEMAS Y VISTA DETALLADA DEL DEBATE
       ========================================================================== */
    function renderThreadsList() {
        const all = getThreads();
        const filtered = all.filter((t) => {
            const hay = `${t.title} ${t.branch} ${t.body} ${t.authorEmail} ${t.citation ? t.citation.bookTitle + " " + t.citation.quotedText : ""}`.toLowerCase();
            return !searchQuery || hay.includes(searchQuery.toLowerCase());
        });

        threadsCountLabel.textContent = `${filtered.length} tema(s)`;
        threadsListContainer.innerHTML = "";

        if (filtered.length === 0) {
            threadsListContainer.innerHTML = `
                <li class="soft-pending-box">
                    <span class="soft-pending-box__title">No se encontraron temas</span>
                    <p class="soft-pending-box__note">Abre un nuevo tema arriba a la derecha con tu pregunta o cita.</p>
                </li>
            `;
            threadDetailPanel.innerHTML = `<p style="font-size:0.86rem; color:var(--text-muted);">Selecciona o crea un tema para ver las respuestas.</p>`;
            return;
        }

        if (!activeThreadId || !filtered.some((x) => x.id === activeThreadId)) {
            activeThreadId = filtered[0].id;
        }

        filtered.forEach((thr) => {
            const li = document.createElement("li");
            li.innerHTML = `
                <button type="button" class="thread-item-btn ${thr.id === activeThreadId ? "is-active" : ""}">
                    <div style="display:flex; justify-content:space-between; width:100%; align-items:center; gap:6px;">
                        <span class="thread-tag">${escapeHTML(thr.branch)}</span>
                        <span style="font-size:0.72rem; color:var(--text-muted);">${(thr.replies || []).length} resp.</span>
                    </div>
                    <strong style="font-size:0.94rem; color:var(--text-primary);">${escapeHTML(thr.title)}</strong>
                    <span style="font-size:0.75rem; color:var(--text-secondary);">
                        Por ${escapeHTML(thr.authorName)} · ${escapeHTML(thr.dateLabel)}
                    </span>
                </button>
            `;
            li.querySelector("button").addEventListener("click", () => {
                activeThreadId = thr.id;
                renderThreadsList();
                renderActiveThreadDetail();
            });
            threadsListContainer.appendChild(li);
        });

        renderActiveThreadDetail();
    }

    function renderActiveThreadDetail() {
        const thr = getThreads().find((t) => t.id === activeThreadId);
        if (!thr) return;

        const attachQuoteCheckHTML = pendingQuote
            ? `
                <label style="display:flex; align-items:center; gap:8px; font-size:0.8rem; font-weight:700; color:var(--text-accent); cursor:pointer;">
                    <input type="checkbox" id="attachPendingQuoteInReply" checked />
                    <span>Adjuntar mi cita subrayada de "${escapeHTML(pendingQuote.bookTitle)}" (Pág. ${pendingQuote.pageNumber}) en esta respuesta</span>
                </label>
            `
            : "";

        const repliesHTML = (thr.replies || [])
            .map(
                (rep) => `
                <article class="reply-card">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                        <strong style="font-size:0.85rem;">${escapeHTML(rep.authorName)} <span style="font-weight:600; color:var(--text-muted);">(${escapeHTML(rep.authorEmail)})</span></strong>
                        <span style="font-size:0.72rem; color:var(--text-muted);">${escapeHTML(rep.dateLabel)}</span>
                    </div>
                    <p style="font-size:0.86rem; line-height:1.52;">${highlightMentionsHTML(escapeHTML(rep.text))}</p>
                    ${rep.citation ? buildCitationCardHTML(rep.citation) : ""}
                </article>
            `
            )
            .join("");

        threadDetailPanel.innerHTML = `
            <div>
                <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
                    <span class="thread-tag">${escapeHTML(thr.branch)}</span>
                    <span style="font-size:0.76rem; color:var(--text-muted);">Publicado por <strong>${escapeHTML(thr.authorName)}</strong> (${escapeHTML(thr.authorEmail)}) · ${escapeHTML(thr.dateLabel)}</span>
                </div>
                <h2 style="font-size:1.35rem; font-weight:800; margin-top:8px;">${escapeHTML(thr.title)}</h2>
            </div>

            <p style="font-size:0.92rem; line-height:1.62;">${highlightMentionsHTML(escapeHTML(thr.body))}</p>

            ${thr.citation ? buildCitationCardHTML(thr.citation) : ""}

            <div class="replies-stack">
                <strong style="font-size:0.86rem; color:var(--text-secondary);">Respuestas de la comunidad (${(thr.replies || []).length})</strong>
                ${repliesHTML || `<p style="font-size:0.82rem; color:var(--text-muted);">Sé el primero en aportar a este caso clínico.</p>`}

                <form id="replyThreadForm" style="display:flex; flex-direction:column; gap:10px; margin-top:8px;" novalidate>
                    ${attachQuoteCheckHTML}
                    <textarea id="replyTextInput" class="f-textarea" placeholder="Escribe tu aporte clínico o etiqueta con @Maestro..." required></textarea>
                    <button type="submit" class="btn btn--primary btn--sm" style="width:fit-content;">Publicar respuesta</button>
                </form>
            </div>
        `;

        const replyForm = document.getElementById("replyThreadForm");
        if (replyForm) {
            replyForm.addEventListener("submit", (e) => {
                e.preventDefault();
                const txt = document.getElementById("replyTextInput").value.trim();
                if (!txt) return;

                const attachCheck = document.getElementById("attachPendingQuoteInReply");
                const includeCitation = attachCheck && attachCheck.checked && pendingQuote ? { ...pendingQuote } : null;

                const threads = getThreads();
                const idx = threads.findIndex((x) => x.id === thr.id);
                if (idx === -1) return;

                threads[idx].replies = Array.isArray(threads[idx].replies) ? threads[idx].replies : [];
                threads[idx].replies.push({
                    id: "rep-" + Date.now(),
                    authorName: session.names || session.email,
                    authorEmail: session.email,
                    authorRole: session.role,
                    text: txt,
                    citation: includeCitation,
                    dateLabel: formatShortTime()
                });

                saveThreads(threads);
                processTeacherMentions(txt, thr.title, thr.id);

                if (includeCitation) clearPendingQuote();
                renderThreadsList();
                showToast("success", "Respuesta publicada en el debate.");
            });
        }
    }

    /* ==========================================================================
       CREACIÓN DE NUEVO TEMA (CON O SIN CITA DE LIBRO)
       ========================================================================== */
    function openNewThreadModal(withPendingQuote) {
        newThreadForm.reset();
        if (withPendingQuote && pendingQuote) {
            modalQuotePreview.style.display = "block";
            modalQuotePreview.textContent = `Cita adjunta (${pendingQuote.bookTitle}, Pág. ${pendingQuote.pageNumber}): "${pendingQuote.quotedText}"`;
            ntTitleInput.value = `Duda sobre cita en ${pendingQuote.bookTitle} (Pág. ${pendingQuote.pageNumber})`;
        } else {
            modalQuotePreview.style.display = "none";
        }
        newThreadModal.classList.add("is-open");
    }

    openNewThreadModalBtn.addEventListener("click", () => openNewThreadModal(Boolean(pendingQuote)));
    startNewThreadWithQuoteBtn.addEventListener("click", () => openNewThreadModal(true));
    closeNewThreadModalBtn.addEventListener("click", () => newThreadModal.classList.remove("is-open"));

    newThreadForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const title = ntTitleInput.value.trim();
        const body = ntBodyInput.value.trim();
        if (!title || !body) {
            showToast("error", "Completa el título y tu pregunta clínica.");
            return;
        }

        const newThr = {
            id: "thr-" + Date.now(),
            title,
            branch: ntBranchSelect.value,
            authorName: session.names || session.email,
            authorEmail: session.email,
            authorRole: session.role,
            body,
            citation: pendingQuote ? { ...pendingQuote } : null,
            replies: [],
            dateLabel: formatShortTime()
        };

        const threads = getThreads();
        threads.unshift(newThr);
        saveThreads(threads);

        processTeacherMentions(body, title, newThr.id);
        if (pendingQuote) clearPendingQuote();

        activeThreadId = newThr.id;
        newThreadModal.classList.remove("is-open");
        renderThreadsList();
        showToast("success", "Nuevo tema publicado con éxito.");
    });

    forumSearchInput.addEventListener("input", (e) => {
        searchQuery = e.target.value.trim();
        renderThreadsList();
    });

    checkIncomingQuoteFromLibrary();
    renderThreadsList();
})();