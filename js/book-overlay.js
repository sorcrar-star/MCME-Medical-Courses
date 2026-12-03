/* ==========================================================================
   MCME Medical Courses - Controlador Global del Mini-Lector / Nota en Vivo
   Archivo: js/book-overlay.js
   Versión: v1.0.0
   Propósito: Renderizar automáticamente la ventana flotante si el usuario
              activó el modo sobreposición o está vinculando una App sin salir
              de su nota en tiempo real.
   ========================================================================== */

(function initBookOverlayWidget() {
    const SESSION_STORAGE_KEY = "mcme_active_session_v1";

    function getSession() {
        try {
            const raw = localStorage.getItem(SESSION_STORAGE_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch (err) {
            return null;
        }
    }

    const session = getSession();
    if (!session) return;

    let hostEl = null;

    function escapeHTML(str) {
        return String(str || "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function renderOverlay() {
        const libStore = window.MCME_LIBRARY_STORE;
        const bridge = window.MCME_APP_BRIDGE;
        if (!libStore) return;

        const overlayState = libStore.getOverlayState(session.email);
        const bridgeCtx = bridge && bridge.getActiveNoteBridgeContext ? bridge.getActiveNoteBridgeContext() : null;

        // No duplicar encima de libreria.html si no viene de un flujo externo
        const currentPageId = document.body.getAttribute("data-page");
        if (currentPageId === "libreria" && !overlayState) {
            if (hostEl) hostEl.remove();
            hostEl = null;
            return;
        }

        const activeNoteId = (bridgeCtx && bridgeCtx.noteId) || (overlayState && overlayState.noteId) || "";
        const activeBookId = (bridgeCtx && bridgeCtx.bookId) || (overlayState && overlayState.bookId) || "";
        const pageNum = (bridgeCtx && bridgeCtx.pageNumber) || (overlayState && overlayState.pageNumber) || 1;

        if (!activeNoteId && !activeBookId) {
            if (hostEl) hostEl.remove();
            hostEl = null;
            return;
        }

        const note = activeNoteId ? libStore.getNoteById(activeNoteId) : null;
        const book = activeBookId ? libStore.getBookById(activeBookId) : null;

        if (!hostEl) {
            hostEl = document.createElement("aside");
            hostEl.className = "mcme-book-overlay";
            document.body.appendChild(hostEl);
        }

        const headerLabel = note
            ? `📝 Nota activa: ${note.title || "Apunte"}`
            : book
            ? `📖 ${book.title} (Pág. ${pageNum})`
            : "Lectura activa";

        hostEl.innerHTML = `
            <div class="mcme-book-overlay__head">
                <span class="mcme-book-overlay__title">${escapeHTML(headerLabel)}</span>
                <div class="mcme-book-overlay__actions">
                    <button type="button" class="mcme-book-overlay__btn" data-min-overlay title="Minimizar / Expandir">—</button>
                    <button type="button" class="mcme-book-overlay__btn" data-close-overlay title="Cerrar ventana flotante">✕</button>
                </div>
            </div>
            <div class="mcme-book-overlay__body">
                ${
                    note && note.anchorQuote
                        ? `<div class="mcme-book-overlay__excerpt">"${escapeHTML(note.anchorQuote)}"</div>`
                        : ""
                }
                ${
                    note
                        ? `<textarea class="b-textarea" data-live-overlay-note placeholder="Tu nota sigue guardándose en tiempo real aquí..." style="width:100%; min-height:74px; padding:9px; border-radius:10px; border:1px solid var(--border-subtle); background:var(--bg-input); color:var(--text-primary); font-size:0.82rem;">${escapeHTML(note.content || "")}</textarea>`
                        : book
                        ? `<p style="font-size:0.8rem; color:var(--text-secondary);">Página ${pageNum} fijada para consulta rápida.</p>`
                        : ""
                }
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                    <span id="overlayAutosaveHint" style="font-size:0.7rem; color:var(--text-muted);">Autoguardado activo</span>
                    <a href="../libreria/libreria.html?book=${encodeURIComponent(activeBookId)}&page=${encodeURIComponent(pageNum)}${activeNoteId ? `&openNote=${encodeURIComponent(activeNoteId)}` : ""}" class="btn--link" style="font-size:0.78rem;">
                        Volver al libro →
                    </a>
                </div>
            </div>
        `;

        const minBtn = hostEl.querySelector("[data-min-overlay]");
        const closeBtn = hostEl.querySelector("[data-close-overlay]");
        const liveTextarea = hostEl.querySelector("[data-live-overlay-note]");
        const hintEl = hostEl.querySelector("#overlayAutosaveHint");

        if (minBtn) {
            minBtn.addEventListener("click", () => hostEl.classList.toggle("is-minimized"));
        }
        if (closeBtn) {
            closeBtn.addEventListener("click", () => {
                libStore.setOverlayState(session.email, null);
                if (bridge && bridge.clearActiveNoteBridgeContext) {
                    bridge.clearActiveNoteBridgeContext();
                }
                if (hostEl) hostEl.remove();
                hostEl = null;
            });
        }
        if (liveTextarea && note) {
            liveTextarea.addEventListener("input", () => {
                libStore.upsertNoteRealtime(session, {
                    id: note.id,
                    content: liveTextarea.value
                });
                if (hintEl) hintEl.textContent = "✓ Guardado en tiempo real";
            });
        }
    }

    window.addEventListener("mcme:book-overlay-changed", renderOverlay);
    renderOverlay();
})();