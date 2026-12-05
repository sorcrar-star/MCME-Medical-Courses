/* ==========================================================================
   MCME Medical Courses - Sidebar Global + Auto-Inyección Multi-Nivel
   Archivo: js/sidebar.js
   Versión: v1.3.0
   Propósito: Navegación global + carga automática de js/spotlight.js y
              js/profile-menu.js en páginas de nivel 1 (/apps/) y nivel 2
              (/apps/biotox-3d/) sin duplicar HTML ni romper enlaces.
   ========================================================================== */

(function initGlobalSidebarModule() {
  const SESSION_STORAGE_KEY = "mcme_active_session_v1";

  function resolveRootPrefix() {
    const explicit = document.body && document.body.getAttribute("data-root-prefix");
    if (explicit) return explicit;
    const sidebarScript = document.querySelector('script[src*="js/sidebar.js"]');
    if (sidebarScript) {
      const rawSrc = sidebarScript.getAttribute("src") || "";
      if (rawSrc.startsWith("../../")) return "../../";
      if (rawSrc.startsWith("../")) return "../";
    }
    return "../";
  }

  const ROOT_PREFIX = resolveRootPrefix();
  window.__MCME_ROOT_PREFIX__ = ROOT_PREFIX;

  function ensureGlobalEnhancements() {
    const helpers = [
      { flag: "__MCME_SPOTLIGHT_ACTIVE__", src: `${ROOT_PREFIX}js/spotlight.js?v=1.3.0` },
      { flag: "__MCME_PROFILE_WIDGET_MOUNTED__", src: `${ROOT_PREFIX}js/profile-menu.js?v=1.3.0` }
    ];
    helpers.forEach((h) => {
      if (!window[h.flag] && !document.querySelector(`script[src*="${h.src.split("?")[0].replace(ROOT_PREFIX, "")}"]`)) {
        const s = document.createElement("script");
        s.src = h.src;
        document.body.appendChild(s);
      }
    });
  }

  ensureGlobalEnhancements();

  const mountPoint = document.getElementById("globalSidebarMount");
  if (!mountPoint) return;

  const activePageId = document.body.getAttribute("data-page") || "inicio";

  function getSessionData() {
    try {
      const raw = localStorage.getItem(SESSION_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      return null;
    }
  }

  const session = getSessionData();
  const isTeacher = Boolean(session && session.role === "teacher");
  const homeHref = isTeacher ? `${ROOT_PREFIX}maestro/maestro.html` : `${ROOT_PREFIX}inicio/inicio.html`;
  const homeId = isTeacher ? "maestro" : "inicio";

  const store = window.MCME_ACADEMIC_STORE;
  const activeUserCourses =
    store && typeof store.getActiveCoursesForUser === "function"
      ? store.getActiveCoursesForUser(session)
      : [];

  const navGroups = [];

  if (isTeacher) {
    navGroups.push({
      label: "Gestión Docente",
      items: [
        { id: "maestro", name: "Inicio Maestro", icon: "🩺", href: `${ROOT_PREFIX}maestro/maestro.html`, ready: true },
        { id: "crear-curso", name: "Creación de Curso", icon: "✨", href: `${ROOT_PREFIX}cursos/cursos.html?action=create`, ready: true },
        { id: "crear-modulo", name: "Creación de Módulo", icon: "🧩", href: `${ROOT_PREFIX}cursos/cursos.html`, ready: true }
      ]
    });
  }

  const academicItems = [
    ...(isTeacher
      ? []
      : [{ id: "inicio", name: "Inicio", icon: "🏠", href: `${ROOT_PREFIX}inicio/inicio.html`, ready: true }]),
    {
      id: "cursos",
      name: "Cursos y Módulos",
      icon: "📚",
      href: `${ROOT_PREFIX}cursos/cursos.html`,
      ready: true,
      hasActiveSubmenu: activeUserCourses.length > 0
    },
    ...(isTeacher
      ? []
      : [
          {
            id: "tareas-entregadas",
            name: "Tareas entregadas",
            icon: "📝",
            href: `${ROOT_PREFIX}tareas/tareas.html`,
            ready: false
          }
        ]),
    { id: "libreria", name: "Librería", icon: "📖", href: `${ROOT_PREFIX}libreria/libreria.html`, ready: true },
    { id: "apps", name: "Apps", icon: "🎛️", href: `${ROOT_PREFIX}apps/apps.html`, ready: true },
    { id: "nube", name: "Nube (Videos)", icon: "☁️", href: `${ROOT_PREFIX}nube/nube.html`, ready: true },
    { id: "calendario", name: "Calendario", icon: "📅", href: `${ROOT_PREFIX}calendario/calendario.html`, ready: true }
  ];

  navGroups.push(
    {
      label: "Área Académica",
      items: academicItems
    },
    {
      label: "Comunidad y Cuenta",
      items: [
        { id: "foro", name: "Foro", icon: "💬", href: `${ROOT_PREFIX}foro/foro.html`, ready: true },
        { id: "perfil", name: "Mi Perfil y Pagos", icon: "👤", href: `${ROOT_PREFIX}perfil/perfil.html`, ready: true },
        { id: "chat", name: "Chat Profesores", icon: "👨‍⚕️", href: `${ROOT_PREFIX}chat/chat.html`, ready: false },
        { id: "soporte", name: "Soporte", icon: "🛠️", href: `${ROOT_PREFIX}soporte/soporte.html`, ready: false }
      ]
    }
  );

  function buildNavGroupsHTML() {
    return navGroups
      .map((group) => {
        const itemsHTML = group.items
          .map((item) => {
            const isActive = item.id === activePageId;

            if (item.id === "cursos" && item.hasActiveSubmenu) {
              const subLinks = activeUserCourses
                .map(
                  (c) => `
                    <li>
                      <a href="${ROOT_PREFIX}cursos/cursos.html?course=${encodeURIComponent(c.id)}" class="sidebar-hover-submenu__link">
                        <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${c.title}</span>
                        <span style="font-size:0.68rem;">${c.kind === "laboratorio" ? "LAB" : "→"}</span>
                      </a>
                    </li>
                  `
                )
                .join("");

              return `
                <li id="sidebarCoursesHoverItem">
                  <a href="${item.href}" class="app-sidebar__link ${isActive ? "is-active" : ""}">
                    <span class="app-sidebar__link-left">
                      <span class="app-sidebar__icon" aria-hidden="true">${item.icon}</span>
                      <span>${item.name}</span>
                    </span>
                    <span class="app-sidebar__soon">${activeUserCourses.length} ▾</span>
                  </a>
                  <ul id="sidebarCoursesSubmenu" class="sidebar-hover-submenu">
                    ${subLinks}
                  </ul>
                </li>
              `;
            }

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
      })
      .join("");
  }

  const userName = (session && session.names) || "Usuario MCME";
  const userEmail = (session && session.email) || "correo@mcme.edu";
  const roleLabel = isTeacher ? "Catedrático / Maestro" : "Estudiante";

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
          <a href="${homeHref}" class="app-sidebar__brand">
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
          <button type="button" id="sidebarCloseBtn" class="app-sidebar__close" aria-label="Cerrar menú lateral">✕</button>
        </div>

        <nav class="app-sidebar__nav">
          ${buildNavGroupsHTML()}
        </nav>
      </div>

      <div class="app-sidebar__footer">
        <a href="${ROOT_PREFIX}perfil/perfil.html" class="app-sidebar__user" style="text-decoration:none; display:block;">
          <span class="app-sidebar__role-badge">${roleLabel}</span>
          <span id="sidebarStudentName" class="app-sidebar__user-name">${userName}</span>
          <span id="sidebarStudentEmail" class="app-sidebar__user-email">${userEmail}</span>
        </a>
        <button type="button" id="logoutBtn" class="btn btn--secondary btn--sm btn--full">
          Cerrar sesión
        </button>
      </div>
    </aside>

    <nav class="mobile-bottom-dock" aria-label="Acceso rápido móvil">
      <a href="${homeHref}" class="mobile-bottom-dock__item ${activePageId === homeId ? "is-active" : ""}">
        <span class="mobile-bottom-dock__icon" aria-hidden="true">${isTeacher ? "🩺" : "🏠"}</span>
        <span>Inicio</span>
      </a>
      <a href="${ROOT_PREFIX}cursos/cursos.html" class="mobile-bottom-dock__item ${activePageId === "cursos" ? "is-active" : ""}">
        <span class="mobile-bottom-dock__icon" aria-hidden="true">📚</span>
        <span>Cursos</span>
      </a>
      <a href="${ROOT_PREFIX}libreria/libreria.html" class="mobile-bottom-dock__item ${activePageId === "libreria" ? "is-active" : ""}">
        <span class="mobile-bottom-dock__icon" aria-hidden="true">📖</span>
        <span>Librería</span>
      </a>
      <button type="button" id="mobileDockMenuBtn" class="mobile-bottom-dock__item">
        <span class="mobile-bottom-dock__icon" aria-hidden="true">☰</span>
        <span>Menú</span>
      </button>
    </nav>
  `;

  const appSidebar = document.getElementById("appSidebar");
  const sidebarOverlay = document.getElementById("sidebarOverlay");
  const sidebarCloseBtn = document.getElementById("sidebarCloseBtn");
  const sidebarToggleBtn = document.getElementById("sidebarToggleBtn");
  const mobileDockMenuBtn = document.getElementById("mobileDockMenuBtn");
  const logoutBtn = document.getElementById("logoutBtn");
  const futureLinks = mountPoint.querySelectorAll("[data-future-route]");

  const hoverCoursesItem = document.getElementById("sidebarCoursesHoverItem");
  const hoverCoursesSubmenu = document.getElementById("sidebarCoursesSubmenu");
  let hoverTimer = null;

  if (hoverCoursesItem && hoverCoursesSubmenu) {
    hoverCoursesItem.addEventListener("mouseenter", () => {
      hoverTimer = setTimeout(() => hoverCoursesSubmenu.classList.add("is-open"), 260);
    });
    hoverCoursesItem.addEventListener("mouseleave", () => {
      if (hoverTimer) clearTimeout(hoverTimer);
      hoverCoursesSubmenu.classList.remove("is-open");
    });
  }

  document.querySelectorAll("[data-home-logo]").forEach((logoLink) => {
    logoLink.setAttribute("href", homeHref);
  });

  function openSidebar() {
    appSidebar.classList.add("is-open");
    appSidebar.setAttribute("aria-hidden", "false");
    sidebarOverlay.classList.add("is-visible");
    if (sidebarToggleBtn) sidebarToggleBtn.setAttribute("aria-expanded", "true");
  }

  function closeSidebar() {
    appSidebar.classList.remove("is-open");
    appSidebar.setAttribute("aria-hidden", "true");
    sidebarOverlay.classList.remove("is-visible");
    if (sidebarToggleBtn) sidebarToggleBtn.setAttribute("aria-expanded", "false");
  }

  function toggleSidebar() {
    if (appSidebar.classList.contains("is-open")) closeSidebar();
    else openSidebar();
  }

  if (sidebarToggleBtn) {
    sidebarToggleBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      toggleSidebar();
    });
  }
  if (mobileDockMenuBtn) {
    mobileDockMenuBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      toggleSidebar();
    });
  }
  if (sidebarCloseBtn) sidebarCloseBtn.addEventListener("click", closeSidebar);
  if (sidebarOverlay) sidebarOverlay.addEventListener("click", closeSidebar);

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
    if (event.key === "Escape" && appSidebar.classList.contains("is-open")) {
      closeSidebar();
    }
  });

  let touchStartX = 0;
  let touchStartY = 0;

  document.addEventListener(
    "touchstart",
    (event) => {
      if (!event.touches || event.touches.length !== 1) return;
      touchStartX = event.touches[0].clientX;
      touchStartY = event.touches[0].clientY;
    },
    { passive: true }
  );

  document.addEventListener(
    "touchend",
    (event) => {
      if (!event.changedTouches || event.changedTouches.length !== 1) return;
      const deltaX = event.changedTouches[0].clientX - touchStartX;
      const deltaY = Math.abs(event.changedTouches[0].clientY - touchStartY);
      if (deltaY > 60) return;

      const isOpen = appSidebar && appSidebar.classList.contains("is-open");
      if (!isOpen && touchStartX <= 28 && deltaX > 65) openSidebar();
      else if (isOpen && deltaX < -65) closeSidebar();
    },
    { passive: true }
  );

  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      window.location.href = `${ROOT_PREFIX}login/login.html`;
    });
  }

  futureLinks.forEach((btn) => {
    btn.addEventListener("click", () => {
      const moduleName = btn.getAttribute("data-module-name");
      const futureRoute = btn.getAttribute("data-future-route");
      closeSidebar();
      window.dispatchEvent(
        new CustomEvent("mcme:notify", {
          detail: {
            type: "info",
            message: `Herramienta "${moduleName}" preparada en arquitectura (${futureRoute}).`
          }
        })
      );
    });
  });

  window.MCME_SIDEBAR = { open: openSidebar, close: closeSidebar, toggle: toggleSidebar };
})();