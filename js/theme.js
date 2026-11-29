/* ==========================================================================
   MCME Medical Courses - Módulo de Tema (Modo Claro / Modo Oscuro)
   Archivo: js/theme.js
   Propósito: Alternar entre tema claro y oscuro en toda la página, persistir
              la preferencia en localStorage y actualizar el botón.
   ========================================================================== */

(function initThemeModule() {
    const THEME_STORAGE_KEY = "mcme_theme_preference";
    const DARK_THEME = "dark";
    const LIGHT_THEME = "light";

    const rootElement = document.documentElement;
    const toggleBtn = document.getElementById("themeToggleBtn");
    const themeIcon = document.getElementById("themeIcon");
    const themeLabel = document.getElementById("themeLabel");

    /**
     * Aplica el tema indicado ("light" o "dark") a <html> y <body>
     * para que toda la pantalla cambie de forma uniforme.
     * @param {string} theme
     */
    function applyTheme(theme) {
        const normalizedTheme = theme === DARK_THEME ? DARK_THEME : LIGHT_THEME;
        rootElement.setAttribute("data-theme", normalizedTheme);

        if (document.body) {
            document.body.setAttribute("data-theme", normalizedTheme);
        }

        if (themeIcon && themeLabel) {
            if (normalizedTheme === DARK_THEME) {
                themeIcon.textContent = "☀️";
                themeLabel.textContent = "Modo claro";
            } else {
                themeIcon.textContent = "🌙";
                themeLabel.textContent = "Modo oscuro";
            }
        }
    }

    /**
     * Obtiene el tema guardado o detecta la preferencia del sistema operativo.
     * @returns {string}
     */
    function getInitialTheme() {
        try {
            const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
            if (savedTheme === DARK_THEME || savedTheme === LIGHT_THEME) {
                return savedTheme;
            }
        } catch (error) {
            console.warn("MCME Theme: No se pudo leer localStorage.", error);
        }

        if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
            return DARK_THEME;
        }

        return LIGHT_THEME;
    }

    /**
     * Guarda el tema elegido para mantenerlo al recargar o navegar a otras vistas.
     * @param {string} theme
     */
    function saveTheme(theme) {
        try {
            localStorage.setItem(THEME_STORAGE_KEY, theme);
        } catch (error) {
            console.warn("MCME Theme: No se pudo guardar en localStorage.", error);
        }
    }

    const currentTheme = getInitialTheme();
    applyTheme(currentTheme);

    if (toggleBtn) {
        toggleBtn.addEventListener("click", () => {
            const activeTheme = rootElement.getAttribute("data-theme");
            const nextTheme = activeTheme === DARK_THEME ? LIGHT_THEME : DARK_THEME;
            applyTheme(nextTheme);
            saveTheme(nextTheme);
        });
    }
})();