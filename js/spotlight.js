/* ==========================================================================
   MCME Medical Courses - Iluminación Interactiva Traslúcida (Spotlight)
   Archivo: js/spotlight.js
   Versión: v1.1.1
   Propósito: Proveer en toda la plataforma el brillo radial suave que sigue
              al puntero sobre tarjetas traslúcidas sin saturar la vista.
   ========================================================================== */

(function initGlobalSpotlight() {
    const CARD_SELECTOR =
        ".dash-card, .t-card, .book-card, .note-card, .hub-course-card, .module-card, .reader-unified-shell, .reader-note-drawer, .app-tile-btn, .cal-board-card, .cal-side-card";

    document.addEventListener(
        "pointermove",
        (event) => {
            if (event.pointerType === "touch") return;
            const card = event.target.closest(CARD_SELECTOR);
            if (!card) return;

            const rect = card.getBoundingClientRect();
            const x = event.clientX - rect.left;
            const y = event.clientY - rect.top;

            card.style.setProperty("--glow-x", `${x}px`);
            card.style.setProperty("--glow-y", `${y}px`);
        },
        { passive: true }
    );
})();