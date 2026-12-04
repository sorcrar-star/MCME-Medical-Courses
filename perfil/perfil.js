/* ==========================================================================
   MCME Medical Courses - Controlador de Perfil, Seguridad, Pagos y Privacidad
   Archivo: perfil/perfil.js
   Versión: v1.2.0
   ========================================================================== */

(function initProfileController() {
    const SESSION_KEY = "mcme_active_session_v1";
    const db = window.MCME_DB;

    function getSession() {
        try {
            const raw = localStorage.getItem(SESSION_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch (err) {
            return null;
        }
    }

    const session = getSession();
    if (!session || !db) {
        window.location.replace("../login/login.html");
        return;
    }

    const profileToast = document.getElementById("profileToast");
    const profileBigAvatar = document.getElementById("profileBigAvatar");
    const avatarFileInput = document.getElementById("avatarFileInput");
    const removeAvatarBtn = document.getElementById("removeAvatarBtn");
    const profileRoleBadge = document.getElementById("profileRoleBadge");
    const profileSidebarName = document.getElementById("profileSidebarName");
    const profileSidebarEmail = document.getElementById("profileSidebarEmail");

    const tabButtons = document.querySelectorAll("[data-ptab]");
    const panes = {
        general: document.getElementById("paneGeneral"),
        security: document.getElementById("paneSecurity"),
        billing: document.getElementById("paneBilling"),
        history: document.getElementById("paneHistory"),
        privacy: document.getElementById("panePrivacy")
    };

    const profileInfoForm = document.getElementById("profileInfoForm");
    const profNamesInput = document.getElementById("profNamesInput");
    const profEmailReadonly = document.getElementById("profEmailReadonly");
    const profSpecialtyInput = document.getElementById("profSpecialtyInput");

    const currentStoredPassView = document.getElementById("currentStoredPassView");
    const changePasswordForm = document.getElementById("changePasswordForm");
    const secOldPassInput = document.getElementById("secOldPassInput");
    const secNewPassInput = document.getElementById("secNewPassInput");
    const secConfirmPassInput = document.getElementById("secConfirmPassInput");

    const subscriptionsPlansContainer = document.getElementById("subscriptionsPlansContainer");
    const toggleAddCardFormBtn = document.getElementById("toggleAddCardFormBtn");
    const addCardForm = document.getElementById("addCardForm");
    const savedCardsList = document.getElementById("savedCardsList");
    const cardHolderInput = document.getElementById("cardHolderInput");
    const cardNumberInput = document.getElementById("cardNumberInput");
    const cardExpiryInput = document.getElementById("cardExpiryInput");

    const transactionsHistoryList = document.getElementById("transactionsHistoryList");
    const exportMyDataBtn = document.getElementById("exportMyDataBtn");

    let toastTimer = null;

    function escapeHTML(str) {
        return String(str || "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function showToast(type, msg) {
        if (!profileToast) return;
        profileToast.className = `alert-banner is-visible alert-banner--${type}`;
        profileToast.textContent = msg;
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            profileToast.className = "alert-banner";
        }, 4200);
    }

    function getInitials(name) {
        const parts = String(name || "U").trim().split(/\s+/).filter(Boolean);
        return parts.length >= 2
            ? (parts[0][0] + parts[1][0]).toUpperCase()
            : String(name || "U").slice(0, 2).toUpperCase();
    }

    function switchTab(tabKey) {
        const target = panes[tabKey] ? tabKey : "general";
        tabButtons.forEach((b) => b.classList.toggle("is-active", b.getAttribute("data-ptab") === target));
        Object.keys(panes).forEach((k) => {
            if (panes[k]) panes[k].classList.toggle("is-active", k === target);
        });
    }

    tabButtons.forEach((btn) => {
        btn.addEventListener("click", () => switchTab(btn.getAttribute("data-ptab")));
    });

    /* ==========================================================================
       1. IDENTIDAD Y FOTO DE PERFIL (COMPRESIÓN LIGERA EN CANVAS)
       ========================================================================== */
    function compressAvatarImage(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (ev) => {
                const img = new Image();
                img.onload = () => {
                    const size = 240;
                    const canvas = document.createElement("canvas");
                    canvas.width = size;
                    canvas.height = size;
                    const ctx = canvas.getContext("2d");
                    const minSide = Math.min(img.width, img.height);
                    const sx = (img.width - minSide) / 2;
                    const sy = (img.height - minSide) / 2;
                    ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
                    resolve(canvas.toDataURL("image/jpeg", 0.84));
                };
                img.onerror = reject;
                img.src = ev.target.result;
            };
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }

    function renderIdentity() {
        const user = db.findUserByEmail(session.email) || session;
        profileRoleBadge.textContent = user.role === "teacher" ? "Catedrático / Maestro" : "Estudiante";
        profileSidebarName.textContent = user.names || "Usuario";
        profileSidebarEmail.textContent = user.email || "";

        profNamesInput.value = user.names || "";
        profEmailReadonly.value = user.email || "";
        profSpecialtyInput.value = user.specialty || "";

        if (user.avatarDataUrl) {
            profileBigAvatar.innerHTML = `<img src="${user.avatarDataUrl}" alt="Avatar" />`;
            removeAvatarBtn.style.display = "inline-block";
        } else {
            profileBigAvatar.textContent = getInitials(user.names || user.email);
            removeAvatarBtn.style.display = "none";
        }

        currentStoredPassView.value = user.password || "(Cuenta vinculada con Google)";
    }

    avatarFileInput.addEventListener("change", async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        try {
            const avatarUrl = await compressAvatarImage(file);
            db.updateUserProfileInfo(session.email, { avatarDataUrl: avatarUrl });
            renderIdentity();
            showToast("success", "Foto de perfil actualizada en toda la plataforma.");
        } catch (err) {
            showToast("error", "No se pudo procesar la imagen seleccionada.");
        }
    });

    removeAvatarBtn.addEventListener("click", () => {
        db.updateUserProfileInfo(session.email, { avatarDataUrl: "" });
        renderIdentity();
        showToast("info", "Foto de perfil restablecida a tus iniciales.");
    });

    profileInfoForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const res = db.updateUserProfileInfo(session.email, {
            names: profNamesInput.value,
            specialty: profSpecialtyInput.value
        });
        renderIdentity();
        const sideName = document.getElementById("sidebarStudentName");
        if (sideName) sideName.textContent = profNamesInput.value.trim();
        showToast(res.ok ? "success" : "error", res.message);
    });

    /* ==========================================================================
       2. VER Y CAMBIAR CONTRASEÑA ESTILO GOOGLE ACCOUNT
       ========================================================================== */
    document.querySelectorAll("[data-eye]").forEach((btn) => {
        btn.addEventListener("click", () => {
            const input = document.getElementById(btn.getAttribute("data-eye"));
            if (!input) return;
            const show = input.type === "password";
            input.type = show ? "text" : "password";
            btn.textContent = show ? "Ocultar" : "Mostrar";
        });
    });

    changePasswordForm.addEventListener("submit", (e) => {
        e.preventDefault();
        if (secNewPassInput.value !== secConfirmPassInput.value) {
            showToast("error", "La nueva contraseña y su confirmación no coinciden.");
            return;
        }
        const res = db.changePasswordDirect(
            session.email,
            secOldPassInput.value,
            secNewPassInput.value
        );
        showToast(res.ok ? "success" : "error", res.message);
        if (res.ok) {
            changePasswordForm.reset();
            renderIdentity();
        }
    });

    /* ==========================================================================
       3. SUSCRIPCIONES, MÉTODOS DE PAGO E HISTORIAL DE PAGOS
       ========================================================================== */
    function renderBillingAndHistory() {
        const billing = db.getUserBillingState(session.email);

        // Planes de suscripción
        const plans = [
            {
                key: "libraryAllAccess",
                icon: "📖",
                desc: "Acceso ilimitado a todos los libros PDF y Word de todas las especialidades médicas en Librería.",
                ...billing.subscriptions.libraryAllAccess
            },
            {
                key: "coursesProPass",
                icon: "🎓",
                desc: "Acceso preferente a cursos continuos, simuladores clínicos avanzados y certificados digitales.",
                ...billing.subscriptions.coursesProPass
            }
        ];

        subscriptionsPlansContainer.innerHTML = plans
            .map(
                (p) => `
                <div class="sub-plan-box ${p.active ? "is-subscribed" : ""}">
                    <div>
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                            <span style="font-size:1.35rem;">${p.icon}</span>
                            <span class="book-badge ${p.active ? "book-badge--free" : ""}">
                                ${p.active ? `✓ Activa · Renueva ${p.renewsAt}` : `$${p.priceMXN} MXN / mes`}
                            </span>
                        </div>
                        <h3 style="font-size:1.05rem; font-weight:700; margin-top:8px;">${escapeHTML(p.planName)}</h3>
                        <p style="font-size:0.82rem; color:var(--text-secondary); margin-top:4px;">${escapeHTML(p.desc)}</p>
                    </div>
                    <button type="button" class="btn ${p.active ? "btn--secondary" : "btn--primary"} btn--sm" data-toggle-sub="${p.key}">
                        ${p.active ? "Cancelar suscripción" : `Suscribirme por $${p.priceMXN}/mes`}
                    </button>
                </div>
            `
            )
            .join("");

        subscriptionsPlansContainer.querySelectorAll("[data-toggle-sub]").forEach((btn) => {
            btn.addEventListener("click", () => {
                const res = db.toggleSubscriptionPlan(session.email, btn.getAttribute("data-toggle-sub"));
                if (!res.ok && res.code === "NO_PAYMENT_METHOD") {
                    addCardForm.classList.add("is-expanded");
                    cardHolderInput.focus();
                }
                showToast(res.ok ? "success" : "error", res.message);
                renderBillingAndHistory();
            });
        });

        // Tarjetas guardadas
        if (billing.paymentMethods.length === 0) {
            savedCardsList.innerHTML = `
                <div class="soft-pending-box">
                    <span class="soft-pending-box__title">Sin métodos de pago registrados</span>
                    <p class="soft-pending-box__note">Agrega una tarjeta de crédito o débito para agilizar compras de libros, cursos o suscripciones.</p>
                </div>
            `;
        } else {
            savedCardsList.innerHTML = billing.paymentMethods
                .map(
                    (m) => `
                    <div class="saved-card-row">
                        <div>
                            <strong style="font-size:0.92rem;">💳 ${escapeHTML(m.brand)} terminación •••• ${escapeHTML(m.last4)}</strong>
                            <span style="display:block; font-size:0.78rem; color:var(--text-secondary);">
                                Titular: ${escapeHTML(m.holder)} · Vence: ${escapeHTML(m.expiry)} ${m.isDefault ? "· Predeterminada" : ""}
                            </span>
                        </div>
                        <button type="button" class="btn--link" style="color:#ef4444; font-size:0.8rem;" data-del-card="${m.id}">
                            Eliminar
                        </button>
                    </div>
                `
                )
                .join("");

            savedCardsList.querySelectorAll("[data-del-card]").forEach((btn) => {
                btn.addEventListener("click", () => {
                    db.removePaymentMethod(session.email, btn.getAttribute("data-del-card"));
                    renderBillingAndHistory();
                    showToast("info", "Método de pago eliminado.");
                });
            });
        }

        // Historial de pagos
        if (billing.transactions.length === 0) {
            transactionsHistoryList.innerHTML = `
                <li class="soft-pending-box">
                    <span class="soft-pending-box__title">Aún no se registran cargos en tu cuenta</span>
                    <p class="soft-pending-box__note">Cada libro adquirido o suscripción activada generará su recibo con folio aquí.</p>
                </li>
            `;
        } else {
            transactionsHistoryList.innerHTML = billing.transactions
                .map(
                    (tx) => `
                    <li class="tx-row">
                        <div>
                            <strong style="display:block; color:var(--text-primary);">${escapeHTML(tx.concept)}</strong>
                            <span style="font-size:0.76rem; color:var(--text-muted);">
                                Folio ${escapeHTML(tx.folio)} · ${escapeHTML(tx.dateLabel)} · ${escapeHTML(tx.methodLabel)}
                            </span>
                        </div>
                        <div style="text-align:right;">
                            <strong style="color:var(--text-accent); font-size:0.95rem;">$${tx.amountMXN.toFixed(2)} MXN</strong>
                            <span style="display:block; font-size:0.72rem; color:#10b981; font-weight:700;">✓ ${escapeHTML(tx.status)}</span>
                        </div>
                    </li>
                `
                )
                .join("");
        }
    }

    toggleAddCardFormBtn.addEventListener("click", () => {
        const open = addCardForm.classList.toggle("is-expanded");
        toggleAddCardFormBtn.textContent = open ? "Cerrar" : "+ Agregar tarjeta";
    });

    cardNumberInput.addEventListener("input", () => {
        const clean = cardNumberInput.value.replace(/\D/g, "").slice(0, 16);
        cardNumberInput.value = clean.replace(/(.{4})/g, "$1 ").trim();
    });

    cardExpiryInput.addEventListener("input", () => {
        const clean = cardExpiryInput.value.replace(/\D/g, "").slice(0, 4);
        cardExpiryInput.value = clean.length > 2 ? `${clean.slice(0, 2)}/${clean.slice(2)}` : clean;
    });

    addCardForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const res = db.addPaymentMethod(session.email, {
            holder: cardHolderInput.value,
            cardNumber: cardNumberInput.value,
            expiry: cardExpiryInput.value
        });
        showToast(res.ok ? "success" : "error", res.message);
        if (res.ok) {
            addCardForm.reset();
            addCardForm.classList.remove("is-expanded");
            toggleAddCardFormBtn.textContent = "+ Agregar tarjeta";
            renderBillingAndHistory();
        }
    });

    exportMyDataBtn.addEventListener("click", () => {
        const user = db.findUserByEmail(session.email);
        const billing = db.getUserBillingState(session.email);
        const safeExport = {
            exportedAt: new Date().toISOString(),
            account: { email: user.email, names: user.names, role: user.role, specialty: user.specialty || "" },
            billingSummary: {
                savedCards: billing.paymentMethods.map((m) => ({ brand: m.brand, last4: m.last4, expiry: m.expiry })),
                subscriptions: billing.subscriptions,
                transactions: billing.transactions
            }
        };
        const blob = new Blob([JSON.stringify(safeExport, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `MCME_Datos_Privacidad_${user.email}.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        showToast("success", "Resumen de privacidad descargado.");
    });

    const params = new URLSearchParams(window.location.search);
    if (params.get("tab")) switchTab(params.get("tab"));

    renderIdentity();
    renderBillingAndHistory();
})();