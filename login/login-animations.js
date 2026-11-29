/* ==========================================================================
   MCME Medical Courses - Módulo de Animaciones del Login
   Archivo: js/login-animations.js
   Propósito: Gestionar micro-interacciones visuales (movimiento sutil de orbes
              celestes al mover el cursor, inclinación suave del logo y animación
              de entrada de formularios) sin mezclar lógica de autenticación.
   ========================================================================== */

(function initLoginAnimationsModule() {
    // Respeta la preferencia del sistema de reducir movimiento (accesibilidad)
    const prefersReducedMotion =
        window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion) {
        return;
    }

    const ambientTop = document.querySelector(".auth-ambient--top");
    const ambientBottom = document.querySelector(".auth-ambient--bottom");
    const logoWrap = document.querySelector(".auth-brand__logo-wrap");
    const authCard = document.querySelector(".auth-card");

    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let rafId = null;

    /**
     * Interpolación lineal suave para que el movimiento siga el cursor sin saltos.
     * @param {number} start
     * @param {number} end
     * @param {number} factor
     * @returns {number}
     */
    function lerp(start, end, factor) {
        return start + (end - start) * factor;
    }

    /**
     * Bucle de animación a 60fps para los fondos celestes ambientales.
     */
    function updateAmbientMotion() {
        currentX = lerp(currentX, targetX, 0.06);
        currentY = lerp(currentY, targetY, 0.06);

        if (ambientTop) {
            ambientTop.style.transform = `translate3d(${currentX * 18}px, ${currentY * 18}px, 0)`;
        }

        if (ambientBottom) {
            ambientBottom.style.transform = `translate3d(${currentX * -14}px, ${currentY * -14}px, 0)`;
        }

        rafId = window.requestAnimationFrame(updateAmbientMotion);
    }

    // Seguimiento sutil del cursor en toda la ventana
    window.addEventListener("pointermove", (event) => {
        const width = window.innerWidth || 1;
        const height = window.innerHeight || 1;

        // Normalizamos posición entre -1 y 1 respecto al centro de la pantalla
        targetX = (event.clientX / width - 0.5) * 2;
        targetY = (event.clientY / height - 0.5) * 2;

        if (!rafId) {
            rafId = window.requestAnimationFrame(updateAmbientMotion);
        }
    });

    // Efecto sutil de profundidad al pasar el cursor sobre el logotipo
    if (logoWrap) {
        logoWrap.addEventListener("pointermove", (event) => {
            const rect = logoWrap.getBoundingClientRect();
            const relX = (event.clientX - rect.left) / rect.width - 0.5;
            const relY = (event.clientY - rect.top) / rect.height - 0.5;

            const rotateY = relX * 10;
            const rotateX = -relY * 10;

            logoWrap.style.transform = `perspective(600px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateY(-2px)`;
        });

        logoWrap.addEventListener("pointerleave", () => {
            logoWrap.style.transform = "";
        });
    }

    // Pequeña transición de entrada al cargar la tarjeta principal
    if (authCard) {
        authCard.style.opacity = "0";
        authCard.style.transform = "translateY(10px)";

        window.requestAnimationFrame(() => {
            authCard.style.transition =
                "opacity 360ms cubic-bezier(0.22, 1, 0.36, 1), transform 360ms cubic-bezier(0.22, 1, 0.36, 1), background var(--transition-base), border-color var(--transition-base), box-shadow var(--transition-base)";
            authCard.style.opacity = "1";
            authCard.style.transform = "translateY(0)";
        });
    }
})();