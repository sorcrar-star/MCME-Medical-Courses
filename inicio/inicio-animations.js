/* ==========================================================================
   MCME Medical Courses - Animaciones del Centro de Mando (Inicio)
   Archivo: inicio/inicio-animations.js
   Propósito: Aparición fluida y escalonada de los paneles del Dashboard
              respetando la accesibilidad del sistema operativo.
   ========================================================================== */

(function initDashboardAnimations() {
    const prefersReducedMotion =
        window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion) {
        return;
    }

    const cards = document.querySelectorAll(".dash-card");

    cards.forEach((card, index) => {
        card.style.opacity = "0";
        card.style.transform = "translateY(14px)";

        setTimeout(() => {
            card.style.transition =
                "opacity 360ms cubic-bezier(0.22, 1, 0.36, 1), transform 360ms cubic-bezier(0.22, 1, 0.36, 1)";
            card.style.opacity = "1";
            card.style.transform = "translateY(0)";
        }, 65 * index);
    });
})();