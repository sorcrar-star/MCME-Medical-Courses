/* ==========================================================================
   MCME Medical Courses - Animaciones del Hub Principal
   Archivo: inicio/inicio-animations.js
   Propósito: Animaciones suaves de aparición escalonada en tarjetas y
              secciones del hub, respetando preferencias de movimiento reducido.
   ========================================================================== */

(function initHubAnimationsModule() {
    const prefersReducedMotion =
        window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion) {
        return;
    }

    const animatedBlocks = document.querySelectorAll(".hub-hero, .hub-section");

    animatedBlocks.forEach((block, index) => {
        block.style.opacity = "0";
        block.style.transform = "translateY(12px)";

        setTimeout(() => {
            block.style.transition =
                "opacity 380ms cubic-bezier(0.22, 1, 0.36, 1), transform 380ms cubic-bezier(0.22, 1, 0.36, 1)";
            block.style.opacity = "1";
            block.style.transform = "translateY(0)";
        }, 70 * index);
    });
})();