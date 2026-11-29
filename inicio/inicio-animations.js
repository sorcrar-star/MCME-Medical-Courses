/* ==========================================================================
   MCME Medical Courses - Micro-interacciones y Animaciones (Inicio)
   Archivo: inicio/inicio-animations.js
   Propósito: Iluminación suave al pasar el cursor (efecto Spotlight estilo
              Apple/Google), aparición fluida de tarjetas y feedback táctil
              al seleccionar elementos.
   ========================================================================== */

(function initDashboardAnimations() {
    const prefersReducedMotion =
        window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const cards = document.querySelectorAll("[data-interactive-card]");

    // 1. Seguimiento de luz suave (Spotlight) en cada tarjeta al mover el cursor
    cards.forEach((card) => {
        card.addEventListener("pointermove", (event) => {
            const rect = card.getBoundingClientRect();
            const x = event.clientX - rect.left;
            const y = event.clientY - rect.top;

            card.style.setProperty("--glow-x", `${x}px`);
            card.style.setProperty("--glow-y", `${y}px`);
        });

        // Resalte sutil al seleccionar/hacer clic dentro de una tarjeta
        card.addEventListener("pointerdown", () => {
            cards.forEach((c) => c.classList.remove("is-selected-card"));
            card.classList.add("is-selected-card");
        });
    });

    if (prefersReducedMotion) {
        return;
    }

    // 2. Animación escalonada de entrada al abrir el Centro de Mando
    cards.forEach((card, index) => {
        card.style.opacity = "0";
        card.style.transform = "translateY(16px)";

        setTimeout(() => {
            card.style.transition =
                "opacity 420ms cubic-bezier(0.22, 1, 0.36, 1), transform 320ms cubic-bezier(0.22, 1, 0.36, 1), border-color 280ms ease, box-shadow 280ms ease";
            card.style.opacity = "1";
            card.style.transform = "translateY(0)";
        }, 65 * index);
    });

    // 3. Pulso elástico al hacer clic en botones de acción
    document.addEventListener("click", (event) => {
        const button = event.target.closest(".btn, .sidebar-trigger-btn");
        if (!button) return;

        button.classList.remove("pulse-select");
        void button.offsetWidth; // Reinicia animación CSS limpiamente
        button.classList.add("pulse-select");
    });
})();