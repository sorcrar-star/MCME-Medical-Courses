/* ==========================================================================
   MCME Medical Courses - Controlador de Autenticación y Recuperación
   Archivo: login/auth.js
   Versión: v0.5.2
   Propósito: Gestionar login/registro de estudiantes, Portal Docente,
              botones universales de Ver/Ocultar contraseña y flujo de 3 pasos
              de recuperación por código de seguridad (listo para Backend).
   ========================================================================== */

(function initAuthController() {
    const db = window.MCME_DB;

    const authCard = document.getElementById("authCard");
    const authRoleBadge = document.getElementById("authRoleBadge");
    const authSubtitle = document.getElementById("authSubtitle");
    const studentAuthSwitch = document.getElementById("studentAuthSwitch");
    const studentOAuthBlock = document.getElementById("studentOAuthBlock");
    const teacherSwitchBar = document.getElementById("teacherSwitchBar");

    const tabLogin = document.getElementById("tabLogin");
    const tabRegister = document.getElementById("tabRegister");

    const loginForm = document.getElementById("loginForm");
    const registerForm = document.getElementById("registerForm");
    const teacherLoginForm = document.getElementById("teacherLoginForm");
    const recoveryContainer = document.getElementById("recoveryContainer");

    const authAlert = document.getElementById("authAlert");
    const authFooterNote = document.getElementById("authFooterNote");

    const toggleTeacherModeBtn = document.getElementById("toggleTeacherModeBtn");
    const toggleTeacherModeLabel = document.getElementById("toggleTeacherModeLabel");

    const loginEmail = document.getElementById("loginEmail");
    const loginPassword = document.getElementById("loginPassword");
    const loginSubmitBtn = document.getElementById("loginSubmitBtn");

    const teacherEmail = document.getElementById("teacherEmail");
    const teacherPassword = document.getElementById("teacherPassword");
    const teacherSubmitBtn = document.getElementById("teacherSubmitBtn");

    const regEmail = document.getElementById("regEmail");
    const regNames = document.getElementById("regNames");
    const regBirthdate = document.getElementById("regBirthdate");
    const regCourseCode = document.getElementById("regCourseCode");
    const regPassword = document.getElementById("regPassword");

    const googleAuthBtn = document.getElementById("googleAuthBtn");
    const googleCodeBox = document.getElementById("googleCodeBox");
    const googleCourseCode = document.getElementById("googleCourseCode");
    const googleConfirmCodeBtn = document.getElementById("googleConfirmCodeBtn");

    // Elementos del flujo de Recuperación de Contraseña
    const openRecoveryButtons = document.querySelectorAll("[data-open-recovery]");
    const cancelRecoveryBtn = document.getElementById("cancelRecoveryBtn");
    const recDot1 = document.getElementById("recDot1");
    const recDot2 = document.getElementById("recDot2");
    const recDot3 = document.getElementById("recDot3");
    const simulatedMailBox = document.getElementById("simulatedMailBox");
    const simulatedCodeText = document.getElementById("simulatedCodeText");
    const copySimulatedCodeBtn = document.getElementById("copySimulatedCodeBtn");

    const recoveryStep1Form = document.getElementById("recoveryStep1Form");
    const recoveryStep2Form = document.getElementById("recoveryStep2Form");
    const recoveryStep3Form = document.getElementById("recoveryStep3Form");
    const recEmailInput = document.getElementById("recEmailInput");
    const recCodeInput = document.getElementById("recCodeInput");
    const resendRecoveryCodeBtn = document.getElementById("resendRecoveryCodeBtn");
    const recNewPassword = document.getElementById("recNewPassword");
    const recConfirmPassword = document.getElementById("recConfirmPassword");

    let currentMode = "login"; // "login" | "register" | "teacher" | "recovery"
    let recoveryOriginMode = "login"; // Recuerda si vino desde alumno o desde maestro
    let activeRecoveryEmail = "";
    let verifiedSecurityCode = "";

    /* ==========================================================================
       UTILIDAD UNIVERSAL: VER / OCULTAR CONTRASEÑA (CERO DUPLICIDAD)
       ========================================================================== */
    function resetAllPasswordVisibility() {
        document.querySelectorAll("[data-toggle-password]").forEach((btn) => {
            const inputId = btn.getAttribute("data-toggle-password");
            const inputEl = document.getElementById(inputId);
            if (inputEl) {
                inputEl.type = "password";
            }
            btn.classList.remove("is-showing");
            btn.setAttribute("aria-label", "Mostrar contraseña");
        });
    }

    document.querySelectorAll("[data-toggle-password]").forEach((btn) => {
        btn.addEventListener("click", () => {
            const inputId = btn.getAttribute("data-toggle-password");
            const inputEl = document.getElementById(inputId);
            if (!inputEl) return;

            const willShow = inputEl.type === "password";
            inputEl.type = willShow ? "text" : "password";
            btn.classList.toggle("is-showing", willShow);
            btn.setAttribute(
                "aria-label",
                willShow ? "Ocultar contraseña" : "Mostrar contraseña"
            );
        });
    });

    /* ==========================================================================
       ALERTAS Y RESALTADO DE ERRORES
       ========================================================================== */
    function clearInputErrorStyles() {
        document.querySelectorAll(".form-group__input").forEach((input) => {
            input.classList.remove("is-input-error");
        });
    }

    function flagInputError(inputEl) {
        if (inputEl) {
            inputEl.classList.add("is-input-error");
            inputEl.focus();
        }
        if (authCard) {
            authCard.classList.remove("is-error-shake");
            void authCard.offsetWidth;
            authCard.classList.add("is-error-shake");
        }
    }

    function showAlert(type, message) {
        if (!authAlert) return;
        const prefix = type === "error" ? "⚠️ " : type === "success" ? "✓ " : "ℹ️ ";
        authAlert.className = "alert-banner is-visible alert-banner--" + type;
        authAlert.textContent = prefix + message;
        authAlert.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }

    function hideAlert() {
        clearInputErrorStyles();
        if (!authAlert) return;
        authAlert.className = "alert-banner";
        authAlert.textContent = "";
    }

    document.querySelectorAll(".form-group__input").forEach((input) => {
        input.addEventListener("input", () => {
            input.classList.remove("is-input-error");
        });
    });

    /* ==========================================================================
       NAVEGACIÓN ENTRE MODOS (ALUMNO / REGISTRO / MAESTRO / RECUPERACIÓN)
       ========================================================================== */
    function setRecoveryStep(stepNumber) {
        if (recoveryStep1Form) recoveryStep1Form.classList.toggle("is-active", stepNumber === 1);
        if (recoveryStep2Form) recoveryStep2Form.classList.toggle("is-active", stepNumber === 2);
        if (recoveryStep3Form) recoveryStep3Form.classList.toggle("is-active", stepNumber === 3);

        if (recDot1) recDot1.classList.toggle("is-current", stepNumber === 1);
        if (recDot2) recDot2.classList.toggle("is-current", stepNumber === 2);
        if (recDot3) recDot3.classList.toggle("is-current", stepNumber === 3);

        if (stepNumber === 1 && simulatedMailBox) {
            simulatedMailBox.classList.remove("is-visible");
        }
    }

    function switchAuthMode(mode) {
        currentMode = mode;
        const isTeacher = mode === "teacher";
        const isLogin = mode === "login";
        const isRegister = mode === "register";
        const isRecovery = mode === "recovery";

        hideAlert();
        resetAllPasswordVisibility();

        if (authCard) {
            authCard.classList.toggle(
                "is-teacher-mode",
                isTeacher || (isRecovery && recoveryOriginMode === "teacher")
            );
        }

        if (authRoleBadge) {
            if (isRecovery) {
                authRoleBadge.textContent = "Seguridad de Cuenta";
            } else {
                authRoleBadge.textContent = isTeacher ? "Portal de Catedráticos" : "Bienvenido";
            }
        }

        if (authSubtitle) {
            if (isRecovery) {
                authSubtitle.textContent =
                    "Restablece tu contraseña mediante código de verificación enviado a tu correo";
            } else if (isTeacher) {
                authSubtitle.textContent = "Acceso exclusivo para maestros y coordinadores médicos";
            } else {
                authSubtitle.textContent =
                    "Accede a tu aula virtual o activa tu cuenta con tu código de curso";
            }
        }

        if (studentAuthSwitch) {
            studentAuthSwitch.classList.toggle("is-hidden", isTeacher || isRecovery);
        }
        if (studentOAuthBlock) {
            studentOAuthBlock.classList.toggle("is-hidden", isTeacher || isRecovery);
        }
        if (teacherSwitchBar) {
            teacherSwitchBar.classList.toggle("is-hidden", isRecovery);
        }

        if (tabLogin && tabRegister && !isTeacher && !isRecovery) {
            tabLogin.classList.toggle("is-active", isLogin);
            tabLogin.setAttribute("aria-selected", String(isLogin));

            tabRegister.classList.toggle("is-active", isRegister);
            tabRegister.setAttribute("aria-selected", String(isRegister));
        }

        if (loginForm) loginForm.classList.toggle("is-active", isLogin);
        if (registerForm) registerForm.classList.toggle("is-active", isRegister);
        if (teacherLoginForm) teacherLoginForm.classList.toggle("is-active", isTeacher);
        if (recoveryContainer) recoveryContainer.classList.toggle("is-active", isRecovery);

        if (toggleTeacherModeLabel && !isRecovery) {
            toggleTeacherModeLabel.textContent = isTeacher
                ? "← ¿Eres estudiante? Volver al acceso de alumnos"
                : "¿Eres maestro? Inicia sesión aquí";
        }

        if (authFooterNote && !isTeacher && !isRecovery) {
            authFooterNote.innerHTML = isLogin
                ? '¿Aún no tienes cuenta? <button type="button" id="inlineSwitchToRegister" class="btn--link">Créala aquí</button>'
                : '¿Ya tienes una cuenta activa? <button type="button" id="inlineSwitchToLogin" class="btn--link">Inicia sesión</button>';
            bindInlineSwitch();
        }
    }

    function bindInlineSwitch() {
        const toRegister = document.getElementById("inlineSwitchToRegister");
        const toLogin = document.getElementById("inlineSwitchToLogin");

        if (toRegister) toRegister.addEventListener("click", () => switchAuthMode("register"));
        if (toLogin) toLogin.addEventListener("click", () => switchAuthMode("login"));
    }

    function isValidEmail(email) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
    }

    function persistAndRedirect(user, forcedRole, message, submitBtn) {
        const finalUser = {
            ...user,
            role: forcedRole || user.role || "student"
        };

        if (db && typeof db.setActiveSession === "function") {
            db.setActiveSession(finalUser);
        }

        localStorage.setItem(
            "mcme_active_session_v1",
            JSON.stringify({
                id: finalUser.id,
                email: finalUser.email,
                names: finalUser.names,
                courseCode: finalUser.courseCode || "",
                role: finalUser.role,
                specialty: finalUser.specialty || "",
                provider: finalUser.provider || "local",
                loggedInAt: new Date().toISOString()
            })
        );

        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = "Ingresando...";
        }

        const destination =
            finalUser.role === "teacher" ? "../maestro/maestro.html" : "../inicio/inicio.html";

        showAlert("success", `${message} Redirigiendo...`);
        setTimeout(() => {
            window.location.assign(destination);
        }, 550);
    }

    if (tabLogin) tabLogin.addEventListener("click", () => switchAuthMode("login"));
    if (tabRegister) tabRegister.addEventListener("click", () => switchAuthMode("register"));

    if (toggleTeacherModeBtn) {
        toggleTeacherModeBtn.addEventListener("click", () => {
            if (currentMode === "teacher") {
                switchAuthMode("login");
            } else {
                switchAuthMode("teacher");
                if (teacherEmail) teacherEmail.focus();
            }
        });
    }

    bindInlineSwitch();

    /* ==========================================================================
       CONTROLADOR DE RECUPERACIÓN DE CONTRASEÑA (ESTUDIANTES Y MAESTROS)
       ========================================================================== */
    openRecoveryButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
            const origin = btn.getAttribute("data-open-recovery");
            recoveryOriginMode = origin === "teacher" ? "teacher" : "login";
            activeRecoveryEmail = "";
            verifiedSecurityCode = "";

            if (recoveryStep1Form) recoveryStep1Form.reset();
            if (recoveryStep2Form) recoveryStep2Form.reset();
            if (recoveryStep3Form) recoveryStep3Form.reset();

            // Prellena el correo si el usuario ya lo había empezado a escribir
            if (recEmailInput) {
                recEmailInput.value =
                    recoveryOriginMode === "teacher"
                        ? (teacherEmail && teacherEmail.value.trim()) || ""
                        : (loginEmail && loginEmail.value.trim()) || "";
            }

            setRecoveryStep(1);
            switchAuthMode("recovery");
            if (recEmailInput) recEmailInput.focus();
        });
    });

    if (cancelRecoveryBtn) {
        cancelRecoveryBtn.addEventListener("click", () => {
            switchAuthMode(recoveryOriginMode);
        });
    }

    // Botón auxiliar en Fase 1 para autocompletar el código simulado con un clic
    if (copySimulatedCodeBtn) {
        copySimulatedCodeBtn.addEventListener("click", () => {
            if (recCodeInput && simulatedCodeText) {
                recCodeInput.value = simulatedCodeText.textContent.trim();
                recCodeInput.focus();
            }
        });
    }

    function sendSecurityCodeToEmail(emailToUse) {
        if (!isValidEmail(emailToUse)) {
            showAlert("error", "Por favor ingresa un correo electrónico con formato válido.");
            flagInputError(recEmailInput);
            return;
        }

        // FUTURO BACKEND (Fase 2): reemplazar db.requestPasswordReset por
        // await fetch('/api/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) })
        const result = db.requestPasswordReset(emailToUse);
        if (!result.ok) {
            showAlert("error", result.message);
            flagInputError(recEmailInput);
            return;
        }

        activeRecoveryEmail = result.email;
        setRecoveryStep(2);

        if (simulatedMailBox && simulatedCodeText && result.simulatedEmailCode) {
            simulatedCodeText.textContent = result.simulatedEmailCode;
            simulatedMailBox.classList.add("is-visible");
        }

        showAlert("info", result.message);
        if (recCodeInput) recCodeInput.focus();
    }

    // Paso 1: Enviar correo para generar código OTP
    if (recoveryStep1Form) {
        recoveryStep1Form.addEventListener("submit", (event) => {
            event.preventDefault();
            hideAlert();
            const email = recEmailInput ? recEmailInput.value.trim() : "";
            sendSecurityCodeToEmail(email);
        });
    }

    // Reenviar código en Paso 2
    if (resendRecoveryCodeBtn) {
        resendRecoveryCodeBtn.addEventListener("click", () => {
            hideAlert();
            if (activeRecoveryEmail) {
                sendSecurityCodeToEmail(activeRecoveryEmail);
            }
        });
    }

    // Paso 2: Validar el código de seguridad de 6 dígitos
    if (recoveryStep2Form) {
        recoveryStep2Form.addEventListener("submit", (event) => {
            event.preventDefault();
            hideAlert();

            const enteredCode = recCodeInput ? recCodeInput.value.trim() : "";
            if (!/^\d{6}$/.test(enteredCode)) {
                showAlert("error", "El código de seguridad debe tener exactamente 6 dígitos numéricos.");
                flagInputError(recCodeInput);
                return;
            }

            const result = db.verifyPasswordResetCode(activeRecoveryEmail, enteredCode);
            if (!result.ok) {
                showAlert("error", result.message);
                flagInputError(recCodeInput);
                return;
            }

            verifiedSecurityCode = enteredCode;
            if (simulatedMailBox) simulatedMailBox.classList.remove("is-visible");
            setRecoveryStep(3);
            showAlert("success", result.message);
            if (recNewPassword) recNewPassword.focus();
        });
    }

    // Paso 3: Escribir nueva contraseña, confirmar y editar la base de datos
    if (recoveryStep3Form) {
        recoveryStep3Form.addEventListener("submit", (event) => {
            event.preventDefault();
            hideAlert();

            const newPass = recNewPassword ? recNewPassword.value : "";
            const confirmPass = recConfirmPassword ? recConfirmPassword.value : "";

            if (newPass.length < 6) {
                showAlert("error", "La nueva contraseña debe tener al menos 6 caracteres.");
                flagInputError(recNewPassword);
                return;
            }

            if (newPass !== confirmPass) {
                showAlert("error", "Las contraseñas no coinciden. Verifica ambos campos.");
                flagInputError(recConfirmPassword);
                return;
            }

            const result = db.completePasswordReset(
                activeRecoveryEmail,
                verifiedSecurityCode,
                newPass
            );

            if (!result.ok) {
                showAlert("error", result.message);
                return;
            }

            // Redirige automáticamente al portal correspondiente (Maestro o Estudiante)
            // con su correo ya escrito para que entre de inmediato con la nueva clave
            const targetMode = result.role === "teacher" ? "teacher" : "login";
            switchAuthMode(targetMode);

            if (targetMode === "teacher" && teacherEmail && teacherPassword) {
                teacherEmail.value = activeRecoveryEmail;
                teacherPassword.value = "";
                teacherPassword.focus();
            } else if (loginEmail && loginPassword) {
                loginEmail.value = activeRecoveryEmail;
                loginPassword.value = "";
                loginPassword.focus();
            }

            showAlert("success", result.message);
        });
    }

    /* ==========================================================================
       1. INICIO DE SESIÓN ESTUDIANTE
       ========================================================================== */
    if (loginForm) {
        loginForm.addEventListener("submit", (event) => {
            event.preventDefault();
            hideAlert();

            try {
                const email = loginEmail ? loginEmail.value.trim() : "";
                const password = loginPassword ? loginPassword.value : "";

                if (!email || !isValidEmail(email)) {
                    showAlert("error", "Ingresa un correo electrónico con formato válido.");
                    flagInputError(loginEmail);
                    return;
                }
                if (!password) {
                    showAlert("error", "Ingresa tu contraseña para continuar.");
                    flagInputError(loginPassword);
                    return;
                }

                const result = db.authenticateUser(email, password);
                if (!result.ok) {
                    showAlert("error", result.message);
                    if (result.code === "WRONG_PASSWORD") {
                        flagInputError(loginPassword);
                    } else {
                        flagInputError(loginEmail);
                    }
                    return;
                }

                persistAndRedirect(
                    result.user,
                    "student",
                    `Bienvenido, ${result.user.names}.`,
                    loginSubmitBtn
                );
            } catch (err) {
                console.error("Error en login de alumno:", err);
                showAlert("error", "Ocurrió un problema al validar tu sesión. Recarga con Ctrl + F5.");
            }
        });
    }

    /* ==========================================================================
       2. INICIO DE SESIÓN MAESTRO
       ========================================================================== */
    if (teacherLoginForm) {
        teacherLoginForm.addEventListener("submit", (event) => {
            event.preventDefault();
            hideAlert();

            try {
                const email = teacherEmail ? teacherEmail.value.trim() : "";
                const password = teacherPassword ? teacherPassword.value : "";

                if (!email) {
                    showAlert("error", "Escribe tu correo institucional docente.");
                    flagInputError(teacherEmail);
                    return;
                }

                if (!isValidEmail(email)) {
                    showAlert("error", "El formato del correo docente no es válido.");
                    flagInputError(teacherEmail);
                    return;
                }

                if (!password) {
                    showAlert("error", "Escribe tu contraseña de profesor.");
                    flagInputError(teacherPassword);
                    return;
                }

                const result = db.authenticateTeacher(email, password);

                if (!result.ok) {
                    showAlert("error", result.message);
                    if (result.code === "WRONG_PASSWORD") {
                        flagInputError(teacherPassword);
                    } else {
                        flagInputError(teacherEmail);
                    }
                    return;
                }

                persistAndRedirect(
                    result.user,
                    "teacher",
                    `Bienvenido a su cátedra, ${result.user.names}.`,
                    teacherSubmitBtn
                );
            } catch (err) {
                console.error("Error en login de maestro:", err);
                showAlert("error", "Error al procesar el acceso docente. Presiona Ctrl + F5.");
            }
        });
    }

    /* ==========================================================================
       3. REGISTRO DE ESTUDIANTE
       ========================================================================== */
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
                showAlert("error", "Ingresa un correo electrónico válido.");
                flagInputError(regEmail);
                return;
            }
            if (names.length < 3) {
                showAlert("error", "Ingresa tus nombres y apellidos completos.");
                flagInputError(regNames);
                return;
            }
            if (!birthdate) {
                showAlert("error", "Selecciona tu fecha de nacimiento.");
                flagInputError(regBirthdate);
                return;
            }
            if (!db.isValidCourseCode(courseCode)) {
                showAlert("error", "Código de compra no válido. Usa ej. MCME-2026-MED01.");
                flagInputError(regCourseCode);
                return;
            }
            if (password.length < 6) {
                showAlert("error", "La contraseña debe tener al menos 6 caracteres.");
                flagInputError(regPassword);
                return;
            }

            const result = db.registerUser({ email, names, birthdate, courseCode, password });
            if (!result.ok) {
                showAlert("error", result.message);
                flagInputError(regEmail);
                return;
            }

            persistAndRedirect(result.user, "student", result.message, null);
        });
    }

    /* ==========================================================================
       4. VINCULACIÓN CON GOOGLE (ESTUDIANTE)
       ========================================================================== */
    if (googleAuthBtn) {
        googleAuthBtn.addEventListener("click", () => {
            hideAlert();
            if (googleCodeBox) {
                const willShow = !googleCodeBox.classList.contains("is-visible");
                googleCodeBox.classList.toggle("is-visible", willShow);
                if (willShow) {
                    showAlert("info", "Ingresa tu código de compra antes de vincular tu usuario Google.");
                    if (googleCourseCode) googleCourseCode.focus();
                }
            }
        });
    }

    if (googleConfirmCodeBtn) {
        googleConfirmCodeBtn.addEventListener("click", () => {
            hideAlert();
            const code = googleCourseCode ? googleCourseCode.value.trim() : "";

            if (!db.isValidCourseCode(code)) {
                showAlert("error", "Ingresa un código válido (ej. MCME-GOOGLE-2026).");
                flagInputError(googleCourseCode);
                return;
            }

            const result = db.registerOrLinkGoogleUser(code);
            if (!result.ok) {
                showAlert("error", result.message);
                return;
            }

            persistAndRedirect(result.user, "student", result.message, googleConfirmCodeBtn);
        });
    }
})();