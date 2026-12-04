/* ==========================================================================
   MCME Medical Courses - Motor Universal de Luz Dinámica (Spotlight 60fps)
   Archivo: js/spotlight.js
   Versión: v1.2.0
   Propósito: Seguir continuamente el movimiento del ratón dentro de cada
              recuadro traslúcido en toda la plataforma (Alumno y Maestro).
   ========================================================================== */

(function initGlobalSpotlight() {
    if (window.__MCME_SPOTLIGHT_ACTIVE__) return;
    window.__MCME_SPOTLIGHT_ACTIVE__ = true;

    const CARD_SELECTOR =
        ".dash-card, .t-card, .book-card, .note-card, .hub-course-card, .module-card, .course-hero-panel, .app-tile-btn, .app-stage-card, .cal-board-card, .cal-side-card, .forum-threads-panel, .forum-detail-panel, .lib-hero-strip, .reader-note-drawer, .profile-card";

    let rafPending = false;
    let lastEvent = null;

    document.addEventListener(
        "pointermove",
        (event) => {
            if (event.pointerType === "touch") return;
            lastEvent = event;
            if (rafPending) return;

            rafPending = true;
            window.requestAnimationFrame(() => {
                rafPending = false;
                if (!lastEvent || !lastEvent.target || typeof lastEvent.target.closest !== "function") return;
                const card = lastEvent.target.closest(CARD_SELECTOR);
                if (!card) return;

                const rect = card.getBoundingClientRect();
                card.style.setProperty("--glow-x", `${Math.round(lastEvent.clientX - rect.left)}px`);
                card.style.setProperty("--glow-y", `${Math.round(lastEvent.clientY - rect.top)}px`);
            });
        },
        { passive: true }
    );
})();