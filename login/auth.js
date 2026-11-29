/* ==========================================================================
   MCME Medical Courses - Controlador de Autenticación y Registro
   Archivo: login/auth.js
   Propósito: Gestionar pestañas de login/registro, validaciones de campos,
              flujo previo de código de compra con Google y redirección al hub.
   ========================================================================== */

(function initAuthController() {
    const db = window.MCME_DB;

    const tabLogin = document.getElementById("tabLogin");
    const tabRegister = document.getElementById("tabRegister");
    const inlineSwitchToRegister = document.getElementById("inlineSwitchToRegister");

    const loginForm = document.getElementById("loginForm");
    const registerForm = document.getElementById("registerForm");
    const authAlert = document.getElementById("authAlert");
    const authFooterNote = document.getElementById("authFooterNote");

    const loginEmail = document.getElementById("loginEmail");
    const loginPassword = document.getElementById("loginPassword");

    const regEmail = document.getElementById("regEmail");
    const regNames = document.getElementById("regNames");
    const regBirthdate = document.getElementById("regBirthdate");
    const regCourseCode = document.getElementById("regCourseCode");
    const regPassword = document.getElementById("regPassword");

    const googleAuthBtn = document.getElementById("googleAuthBtn");
    const googleCodeBox = document.getElementById("googleCodeBox");
    const googleCourseCode = document.getElementById("googleCourseCode");
    const googleConfirmCodeBtn = document.getElementById("googleConfirmCodeBtn");

    function showAlert(type, message) {
        if (!authAlert) return;
        authAlert.className = "alert-banner is-visible alert-banner--" + type;
        authAlert.textContent = message;
    }

    function hideAlert() {
        if (!authAlert) return;
        authAlert.className = "alert-banner";
        authAlert.textContent = "";
    }

    function switchAuthMode(mode) {
        const isLogin = mode === "login";

        hideAlert();

        if (tabLogin && tabRegister) {
            tabLogin.classList.toggle("is-active", isLogin);
            tabLogin.setAttribute("aria-selected", String(isLogin));

            tabRegister.classList.toggle("is-active", !isLogin);
            tabRegister.setAttribute("aria-selected", String(!isLogin));
        }

        if (loginForm && registerForm) {
            loginForm.classList.toggle("is-active", isLogin);
            registerForm.classList.toggle("is-active", !isLogin);
        }

        if (authFooterNote) {
            if (isLogin) {
                authFooterNote.innerHTML =
                    '¿Aún no tienes cuenta? <button type="button" id="inlineSwitchToRegister" class="btn--link">Créala aquí</button>';
                bindInlineSwitch();
            } else {
                authFooterNote.innerHTML =
                    '¿Ya tienes una cuenta activa? <button type="button" id="inlineSwitchToLogin" class="btn--link">Inicia sesión</button>';
                bindInlineSwitch();
            }
        }
    }

    function bindInlineSwitch() {
        const toRegister = document.getElementById("inlineSwitchToRegister");
        const toLogin = document.getElementById("inlineSwitchToLogin");

        if (toRegister) {
            toRegister.addEventListener("click", () => switchAuthMode("register"));
        }
        if (toLogin) {
            toLogin.addEventListener("click", () => switchAuthMode("login"));
        }
    }

    function isValidEmail(email) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
    }

    /**
     * Redirige al Hub principal (/inicio/inicio.html) tras iniciar sesión o activar cuenta.
     * @param {string} message
     */
    function completeAuthAndRedirect(message) {
        showAlert("success", message + " Redirigiendo al Hub...");
        setTimeout(() => {
            window.location.href = "../inicio/inicio.html";
        }, 700);
    }

    if (tabLogin) {
        tabLogin.addEventListener("click", () => switchAuthMode("login"));
    }
    if (tabRegister) {
        tabRegister.addEventListener("click", () => switchAuthMode("register"));
    }
    bindInlineSwitch();

    if (loginForm) {
        loginForm.addEventListener("submit", (event) => {
            event.preventDefault();
            hideAlert();

            const email = loginEmail ? loginEmail.value.trim() : "";
            const password = loginPassword ? loginPassword.value : "";

            if (!isValidEmail(email)) {
                showAlert("error", "Por favor ingresa un correo electrónico válido.");
                return;
            }
            if (!password) {
                showAlert("error", "Por favor ingresa tu contraseña.");
                return;
            }

            if (!db) {
                showAlert("error", "Error interno: no se cargó el módulo de usuarios.");
                return;
            }

            const result = db.authenticateUser(email, password);
            if (!result.ok) {
                showAlert("error", result.message);
                return;
            }

            db.setActiveSession(result.user);
            completeAuthAndRedirect(`Bienvenido de nuevo, ${result.user.names}.`);
        });
    }

    if (registerForm) {
        registerForm.addEventListener("submit", (event) => {
            event.preventDefault();
            hideAlert();

            const email = regEmail ? regEmail.value.trim() : "";
            const names = regNames ? regNames.value.trim() : "";
            const birthdate = regBirthdate ? regBirthdate.value.trim() : "";
            const courseCode = regCourseCode ? regCourseCode.value.trim() : "";
            const password = regPassword ? regPassword.value : "";

            if (!isValidEmail(email)) {
                showAlert("error", "Ingresa un correo electrónico válido para tu cuenta.");
                return;
            }
            if (names.length < 3) {
                showAlert("error", "Ingresa tus nombres y apellidos completos.");
                return;
            }
            if (!birthdate) {
                showAlert("error", "Selecciona tu fecha de nacimiento.");
                return;
            }
            if (!db || !db.isValidCourseCode(courseCode)) {
                showAlert(
                    "error",
                    "Código de compra no válido. Usa un código como MCME-2026-MED01 o que inicie con MCME-."
                );
                return;
            }
            if (password.length < 6) {
                showAlert("error", "La contraseña debe tener al menos 6 caracteres.");
                return;
            }

            const result = db.registerUser({
                email,
                names,
                birthdate,
                courseCode,
                password
            });

            if (!result.ok) {
                showAlert("error", result.message);
                return;
            }

            db.setActiveSession(result.user);
            completeAuthAndRedirect(result.message);
        });
    }

    if (googleAuthBtn) {
        googleAuthBtn.addEventListener("click", () => {
            hideAlert();
            if (googleCodeBox) {
                const willShow = !googleCodeBox.classList.contains("is-visible");
                googleCodeBox.classList.toggle("is-visible", willShow);
                if (willShow) {
                    showAlert(
                        "info",
                        "Paso previo con Google: ingresa tu código de compra del curso para asignar tu usuario."
                    );
                    if (googleCourseCode) {
                        googleCourseCode.focus();
                    }
                }
            }
        });
    }

    if (googleConfirmCodeBtn) {
        googleConfirmCodeBtn.addEventListener("click", () => {
            hideAlert();
            const code = googleCourseCode ? googleCourseCode.value.trim() : "";

            if (!db || !db.isValidCourseCode(code)) {
                showAlert(
                    "error",
                    "Ingresa un código de compra válido (por ejemplo MCME-GOOGLE-2026) antes de continuar."
                );
                return;
            }

            const result = db.registerOrLinkGoogleUser(code);
            if (!result.ok) {
                showAlert("error", result.message);
                return;
            }

            db.setActiveSession(result.user);
            completeAuthAndRedirect(result.message);
        });
    }
})();