/* ==========================================================================
   MCME Medical Courses - Detector Automático de Dispositivo y Viewport
   Archivo: js/responsive-device.js
   Versión: v0.6.0
   Propósito: Detectar en tiempo real si la plataforma se visualiza desde
              Teléfono o Tableta (Android, iOS o iPadOS), ajustar variables de
              altura real de pantalla (--app-vh) y activar el modo móvil/táctil
              de forma 100% automática sin intervención del usuario.
   ========================================================================== */

(function initResponsiveDeviceEngine() {
    const root = document.documentElement;

    /**
     * Identifica el sistema operativo móvil/tableta incluyendo iPads modernos
     * (que en Safari se reportan como MacIntel con pantalla multitáctil).
     */
    function detectOperatingSystem() {
        const ua = navigator.userAgent || navigator.vendor || window.opera || "";
        const isIPadOS =
            /iPad/.test(ua) ||
            (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

        if (isIPadOS) return "ipados";
        if (/iPhone|iPod/.test(ua)) return "ios";
        if (/Android/i.test(ua)) return "android";
        return "desktop-os";
    }

    /**
     * Clasifica el tipo de pantalla combinando ancho, capacidades táctiles y OS.
     * - "mobile": Teléfonos (<= 767px)
     * - "tablet": Tabletas / iPads (768px a 1180px táctil, o ventana mediana)
     * - "desktop": Monitores y laptops amplias
     */
    function evaluateDeviceProfile() {
        const width = window.innerWidth || root.clientWidth || 1024;
        const height = window.innerHeight || root.clientHeight || 768;
        const os = detectOperatingSystem();

        const hasCoarsePointer =
            (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) ||
            navigator.maxTouchPoints > 0;

        let viewportType = "desktop";

        if (width <= 767) {
            viewportType = "mobile";
        } else if (
            width <= 1024 ||
            (os === "ipados" && width <= 1366) ||
            (os === "android" && hasCoarsePointer && width <= 1280)
        ) {
            viewportType = "tablet";
        }

        const orientation = width > height ? "landscape" : "portrait";

        // Atributos globales automáticos en <html> para CSS y JS
        root.setAttribute("data-os", os);
        root.setAttribute("data-viewport", viewportType);
        root.setAttribute("data-touch", hasCoarsePointer ? "true" : "false");
        root.setAttribute("data-orientation", orientation);

        // Solución enterprise para el 100vh real en Safari iOS y Chrome Android
        root.style.setProperty("--app-vh", `${height * 0.01}px`);

        // Notifica a otros módulos por si requieren adaptar comportamiento
        window.dispatchEvent(
            new CustomEvent("mcme:viewportchange", {
                detail: { os, viewportType, isTouch: hasCoarsePointer, orientation, width, height }
            })
        );
    }

    // Ejecución inmediata y escucha ante giros de teléfono/iPad o cambio de ventana
    evaluateDeviceProfile();

    window.addEventListener("resize", evaluateDeviceProfile, { passive: true });
    window.addEventListener("orientationchange", () => {
        setTimeout(evaluateDeviceProfile, 120);
    });

    if (window.visualViewport) {
        window.visualViewport.addEventListener("resize", evaluateDeviceProfile, { passive: true });
    }

    window.MCME_DEVICE = {
        refresh: evaluateDeviceProfile,
        getProfile: () => ({
            os: root.getAttribute("data-os"),
            viewport: root.getAttribute("data-viewport"),
            isTouch: root.getAttribute("data-touch") === "true",
            orientation: root.getAttribute("data-orientation")
        })
    };
})();