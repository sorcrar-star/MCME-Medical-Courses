/* ==========================================================================
   MCME Medical Courses - Componente Global Reutilizable: Sidebar
   Archivo: js/sidebar.js
   Propósito: Inyectar y controlar el panel lateral desplegable en cualquier
              página de la plataforma sin duplicar HTML ni lógica.
              Incluye soporte para clic afuera, tecla Escape, atajo Ctrl+B
              (o Cmd+B) y diferenciación futura entre Estudiante y Maestro.
   ========================================================================== */

(function initGlobalSidebarModule() {
    const SESSION_STORAGE_KEY = "mcme_active_session_v1";

    // Punto de montaje en cualquier vista que utilice el Sidebar
    const mountPoint = document.getElementById("globalSidebarMount");
    if (!mountPoint) return;

    // Identificador de la página actual (ej. "inicio", "cursos", "calendario"...)
    const activePageId = document.body.getAttribute("data-page") || "inicio";

    // Mapa único de navegación de toda la plataforma (Principio DRY: cero duplicidades)
    // Cuando creemos una página nueva, solo cambiaremos `ready: false` a `ready: true`.
    const NAV_GROUPS = [
        {
            label: "Área Académica",
            items: [
                { id: "inicio", name: "Inicio", icon: "🏠", href: "../inicio/inicio.html", ready: true },
                { id: "cursos", name: "Cursos y Módulos", icon: "📚", href: "../cursos/cursos.html", ready: false },
                { id: "calendario", name: "Calendario", icon: "📅", href: "../calendario/calendario.html", ready: false },
                { id: "nube", name: "Nube (Videos)", icon: "☁️", href: "../nube/nube.html", ready: false },
                { id: "libreria", name: "Librería", icon: "📖", href: "../libreria/libreria.html", ready: false }
            ]
        },
        {
            label: "Comunidad y Ayuda",
            items: [
                { id: "foro", name: "Foro", icon: "💬", href: "../foro/foro.html", ready: false },
                { id: "chat", name: "Chat Profesores", icon: "👨‍⚕️", href: "../chat/chat.html", ready: false },
                { id: "soporte", name: "Soporte", icon: "🛠️", href: "../soporte/soporte.html", ready: false }
            ]
        }
    ];

    /**
     * Lee los datos de la sesión actual para mostrar nombre, correo y rol.
     */
    function getSessionData() {
        try {
            const raw = localStorage.getItem(SESSION_STORAGE_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch (error) {
            return null;
        }
    }

    /**
     * Construye las listas de enlaces del menú según su disponibilidad.
     */
    function buildNavGroupsHTML() {
        return NAV_GROUPS.map((group) => {
            const itemsHTML = group.items
                .map((item) => {
                    const isActive = item.id === activePageId;

                    if (item.ready) {
                        return `
                            <li>
                                <a href="${item.href}" class="app-sidebar__link ${isActive ? "is-active" : ""}">
                                    <span class="app-sidebar__link-left">
                                        <span class="app-sidebar__icon" aria-hidden="true">${item.icon}</span>
                                        <span>${item.name}</span>
                                    </span>
                                </a>
                            </li>
                        `;
                    }

                    return `
                        <li>
                            <button
                                type="button"
                                class="app-sidebar__link"
                                data-future-route="${item.href}"
                                data-module-name="${item.name}"
                            >
                                <span class="app-sidebar__link-left">
                                    <span class="app-sidebar__icon" aria-hidden="true">${item.icon}</span>
                                    <span>${item.name}</span>
                                </span>
                                <span class="app-sidebar__soon">Pronto</span>
                            </button>
                        </li>
                    `;
                })
                .join("");

            return `
                <div>
                    <p class="app-sidebar__group-label">${group.label}</p>
                    <ul class="app-sidebar__list">${itemsHTML}</ul>
                </div>
            `;
        }).join("");
    }

    const session = getSessionData();
    const userName = (session && session.names) || "Usuario MCME";
    const userEmail = (session && session.email) || "correo@mcme.edu";
    // Preparado para el próximo paso cuando agreguemos el usuario Maestro ("teacher")
    const roleLabel = session && session.role === "teacher" ? "Perfil Docente / Maestro" : "Estudiante";

    // Renderizado único del Overlay + Sidebar en el punto de montaje
    mountPoint.innerHTML = `
        <div id="sidebarOverlay" class="sidebar-overlay" aria-hidden="true"></div>

        <aside
            id="appSidebar"
            class="app-sidebar"
            aria-label="Menú principal de módulos"
            aria-hidden="true"
        >
            <div>
                <div class="app-sidebar__top">
                    <a href="../inicio/inicio.html" class="app-sidebar__brand">
                        <svg class="app-sidebar__logo" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 84" fill="none" role="img" aria-label="MCME Medical Courses">
                            <defs>
                                <linearGradient id="mcmeSidePulse" x1="0%" y1="0%" x2="100%" y2="0%">
                                    <stop offset="0%" stop-color="#38bdf8" />
                                    <stop offset="50%" stop-color="#0ea5e9" />
                                    <stop offset="100%" stop-color="#0284c7" />
                                </linearGradient>
                            </defs>
                            <text x="22" y="56" font-family="-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', Roboto, sans-serif" font-size="44" font-weight="800" letter-spacing="-1.5" fill="currentColor">MC</text>
                            <path d="M 102 44 L 116 44 L 122 28 L 130 62 L 138 18 L 146 54 L 152 38 L 158 44 L 172 44" stroke="url(#mcmeSidePulse)" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round" />
                            <circle cx="172" cy="44" r="3.2" fill="#0ea5e9" />
                            <text x="184" y="56" font-family="-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', Roboto, sans-serif" font-size="44" font-weight="800" letter-spacing="-1.5" fill="currentColor">ME</text>
                        </svg>
                    </a>
                    <button
                        type="button"
                        id="sidebarCloseBtn"
                        class="app-sidebar__close"
                        aria-label="Cerrar menú lateral (Escape o Ctrl+B)"
                        title="Cerrar menú (Esc)"
                    >
                        ✕
                    </button>
                </div>

                <nav class="app-sidebar__nav">
                    ${buildNavGroupsHTML()}
                </nav>
            </div>

            <div class="app-sidebar__footer">
                <div class="app-sidebar__user">
                    <span class="app-sidebar__role-badge">${roleLabel}</span>
                    <span id="sidebarStudentName" class="app-sidebar__user-name">${userName}</span>
                    <span id="sidebarStudentEmail" class="app-sidebar__user-email">${userEmail}</span>
                </div>
                <button type="button" id="logoutBtn" class="btn btn--secondary btn--sm btn--full">
                    Cerrar sesión
                </button>
            </div>
        </aside>
    `;

    // Referencias a elementos recién montados y al botón superior de la página
    const appSidebar = document.getElementById("appSidebar");
    const sidebarOverlay = document.getElementById("sidebarOverlay");
    const sidebarCloseBtn = document.getElementById("sidebarCloseBtn");
    const sidebarToggleBtn = document.getElementById("sidebarToggleBtn");
    const logoutBtn = document.getElementById("logoutBtn");
    const futureLinks = mountPoint.querySelectorAll("[data-future-route]");

    function openSidebar() {
        if (!appSidebar || !sidebarOverlay) return;
        appSidebar.classList.add("is-open");
        appSidebar.setAttribute("aria-hidden", "false");
        sidebarOverlay.classList.add("is-visible");
        if (sidebarToggleBtn) sidebarToggleBtn.setAttribute("aria-expanded", "true");
    }

    function closeSidebar() {
        if (!appSidebar || !sidebarOverlay) return;
        appSidebar.classList.remove("is-open");
        appSidebar.setAttribute("aria-hidden", "true");
        sidebarOverlay.classList.remove("is-visible");
        if (sidebarToggleBtn) sidebarToggleBtn.setAttribute("aria-expanded", "false");
    }

    function toggleSidebar() {
        const isOpen = appSidebar && appSidebar.classList.contains("is-open");
        if (isOpen) {
            closeSidebar();
        } else {
            openSidebar();
        }
    }

    // 1. Abrir/Cerrar mediante el botón "Menú" de la barra superior
    if (sidebarToggleBtn) {
        sidebarToggleBtn.addEventListener("click", (event) => {
            event.stopPropagation();
            toggleSidebar();
        });
    }

    // 2. Cerrar con botón "✕" o haciendo clic fuera (sobre el overlay)
    if (sidebarCloseBtn) {
        sidebarCloseBtn.addEventListener("click", closeSidebar);
    }
    if (sidebarOverlay) {
        sidebarOverlay.addEventListener("click", closeSidebar);
    }

    // 3. Atajos globales de teclado: Ctrl + B (o Cmd + B en Mac) y Escape
    document.addEventListener("keydown", (event) => {
        const isCtrlOrCmdB =
            (event.ctrlKey || event.metaKey) &&
            !event.shiftKey &&
            !event.altKey &&
            String(event.key).toLowerCase() === "b";

        if (isCtrlOrCmdB) {
            event.preventDefault();
            toggleSidebar();
            return;
        }

        if (event.key === "Escape" && appSidebar && appSidebar.classList.contains("is-open")) {
            closeSidebar();
        }
    });

    // 4. Cierre de sesión centralizado para cualquier vista
    if (logoutBtn) {
        logoutBtn.addEventListener("click", () => {
            localStorage.removeItem(SESSION_STORAGE_KEY);
            window.location.href = "../login/login.html";
        });
    }

    // 5. Notificación limpia al pulsar secciones futuras aún en construcción
    futureLinks.forEach((btn) => {
        btn.addEventListener("click", () => {
            const moduleName = btn.getAttribute("data-module-name");
            const futureRoute = btn.getAttribute("data-future-route");
            closeSidebar();

            // Dispara un evento global para que la página actual muestre su aviso/toast
            window.dispatchEvent(
                new CustomEvent("mcme:notify", {
                    detail: {
                        type: "info",
                        message: `Sección "${moduleName}" lista en arquitectura (${futureRoute}).`
                    }
                })
            );
        });
    });

    // Exponemos utilidades por si algún otro módulo necesita abrir o cerrar el menú
    window.MCME_SIDEBAR = {
        open: openSidebar,
        close: closeSidebar,
        toggle: toggleSidebar
    };
})();