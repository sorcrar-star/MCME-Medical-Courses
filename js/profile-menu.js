/* ==========================================================================
   MCME Medical Courses - Círculo Global de Perfil (Esquina Superior Derecha)
   Archivo: js/profile-menu.js
   Versión: v1.2.0
   Propósito: Insertar automáticamente el avatar circular con popover estilo
              Google Account en la barra superior derecha de Alumno y Maestro.
   ========================================================================== */

(function initGlobalProfileAvatar() {
    if (window.__MCME_PROFILE_WIDGET_MOUNTED__) return;
    window.__MCME_PROFILE_WIDGET_MOUNTED__ = true;

    const SESSION_KEY = "mcme_active_session_v1";

    function getSession() {
        try {
            const raw = localStorage.getItem(SESSION_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch (err) {
            return null;
        }
    }

    function getInitials(nameOrEmail) {
        const clean = String(nameOrEmail || "U").trim();
        const parts = clean.split(/\s+/).filter(Boolean);
        if (parts.length >= 2) {
            return (parts[0][0] + parts[1][0]).toUpperCase();
        }
        return clean.slice(0, 2).toUpperCase();
    }

    function escapeHTML(str) {
        return String(str || "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function mountAvatarInTopbar() {
        const session = getSession();
        if (!session) return;

        // Detecta automáticamente el contenedor derecho de cualquier barra superior activa
        const rightBar = document.querySelector(
            ".dashboard-topbar__right, .teacher-topbar__right, .courses-topbar__right, .lib-topbar__right, .forum-topbar__right, .apps-topbar__right, .cloud-topbar__right, .cal-topbar__right, .profile-topbar__right"
        );
        if (!rightBar) return;

        const db = window.MCME_DB;
        const freshUser = db && db.findUserByEmail ? db.findUserByEmail(session.email) : null;
        const avatarUrl = (freshUser && freshUser.avatarDataUrl) || session.avatarDataUrl || "";
        const displayName = (freshUser && freshUser.names) || session.names || "Usuario MCME";
        const displayEmail = session.email || "";
        const roleText = session.role === "teacher" ? "Catedrático / Maestro" : "Estudiante";
        const initials = getInitials(displayName);

        let host = document.getElementById("globalProfileTopWidget");
        if (!host) {
            host = document.createElement("div");
            host.id = "globalProfileTopWidget";
            host.className = "profile-top-widget";
            rightBar.appendChild(host);
        }

        const avatarInnerHTML = avatarUrl
            ? `<img src="${avatarUrl}" alt="Foto de perfil" />`
            : `<span>${escapeHTML(initials)}</span>`;

        host.innerHTML = `
            <button
                type="button"
                id="profileAvatarTriggerBtn"
                class="profile-avatar-trigger"
                aria-label="Abrir menú de perfil y cuenta"
                title="${escapeHTML(displayName)} (${escapeHTML(displayEmail)})"
            >
                <span class="profile-avatar-trigger__inner">${avatarInnerHTML}</span>
            </button>

            <div id="profileQuickPopover" class="profile-popover" role="dialog" aria-label="Resumen de cuenta">
                <div class="profile-popover__hero">
                    <div class="profile-popover__avatar-lg">${avatarInnerHTML}</div>
                    <span style="font-size:0.68rem; font-weight:800; text-transform:uppercase; color:var(--text-accent);">
                        ${escapeHTML(roleText)}
                    </span>
                    <strong style="font-size:0.98rem; color:var(--text-primary);">${escapeHTML(displayName)}</strong>
                    <span style="font-size:0.78rem; color:var(--text-muted);">${escapeHTML(displayEmail)}</span>
                </div>

                <div class="profile-popover__links">
                    <a href="../perfil/perfil.html" class="profile-popover__item">
                        <span>👤 Administrar tu cuenta y foto</span>
                        <span>→</span>
                    </a>
                    <a href="../perfil/perfil.html?tab=security" class="profile-popover__item">
                        <span>🔐 Contraseña y seguridad</span>
                        <span>→</span>
                    </a>
                    <a href="../perfil/perfil.html?tab=billing" class="profile-popover__item">
                        <span>💳 Suscripciones y métodos de pago</span>
                        <span>→</span>
                    </a>
                    <a href="../perfil/perfil.html?tab=privacy" class="profile-popover__item">
                        <span>🛡️ Privacidad y tus datos</span>
                        <span>→</span>
                    </a>
                </div>

                <button type="button" id="profilePopoverLogoutBtn" class="btn btn--secondary btn--sm btn--full">
                    Cerrar sesión
                </button>
            </div>
        `;

        const triggerBtn = document.getElementById("profileAvatarTriggerBtn");
        const popover = document.getElementById("profileQuickPopover");
        const logoutBtn = document.getElementById("profilePopoverLogoutBtn");

        triggerBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            popover.classList.toggle("is-open");
        });

        logoutBtn.addEventListener("click", () => {
            localStorage.removeItem(SESSION_KEY);
            window.location.href = "../login/login.html";
        });

        document.addEventListener("click", (e) => {
            if (popover && !host.contains(e.target)) {
                popover.classList.remove("is-open");
            }
        });
    }

    mountAvatarInTopbar();
    window.addEventListener("mcme:profile-updated", mountAvatarInTopbar);
})();