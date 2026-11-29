/* ==========================================================================
   MCME Medical Courses - Controlador de Autenticación (Alumnos y Maestros)
   Archivo: login/auth.js
   Versión: v0.5.1
   Propósito: Gestionar login/registro de estudiantes y Portal de Maestros con
              manejo robusto de errores, resaltado de campos inválidos y
              redirección garantizada a /maestro/maestro.html o /inicio/inicio.html.
   ========================================================================== */

(function initAuthController() {
    const db = window.MCME_DB;

    const authCard = document.getElementById("authCard");
    const authRoleBadge = document.getElementById("authRoleBadge");
    const authSubtitle = document.getElementById("authSubtitle");
    const studentAuthSwitch = document.getElementById("studentAuthSwitch");
    const studentOAuthBlock = document.getElementById("studentOAuthBlock");

    const tabLogin = document.getElementById("tabLogin");
    const tabRegister = document.getElementById("tabRegister");

    const loginForm = document.getElementById("loginForm");
    const registerForm = document.getElementById("registerForm");
    const teacherLoginForm = document.getElementById("teacherLoginForm");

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

    let currentMode = "login"; // "login" | "register" | "teacher"

    /**
     * Limpia bordes de error en todos los inputs al volver a escribir o cambiar de modo.
     */
    function clearInputErrorStyles() {
        document.querySelectorAll(".form-group__input").forEach((input) => {
            input.classList.remove("is-input-error");
        });
    }

    /**
     * Marca visualmente un input específico con borde rojo y anima la tarjeta.
     */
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

    /**
     * Muestra notificación visible con ícono según el tipo y asegura que quede a la vista.
     */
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

    // Quitar el borde rojo en cuanto el usuario empiece a corregir el campo
    document.querySelectorAll(".form-group__input").forEach((input) => {
        input.addEventListener("input", () => {
            input.classList.remove("is-input-error");
        });
    });

    function switchAuthMode(mode) {
        currentMode = mode;
        const isTeacher = mode === "teacher";
        const isLogin = mode === "login";
        const isRegister = mode === "register";

        hideAlert();

        if (authCard) {
            authCard.classList.toggle("is-teacher-mode", isTeacher);
        }

        if (authRoleBadge) {
            authRoleBadge.textContent = isTeacher ? "Portal de Catedráticos" : "Bienvenido";
        }

        if (authSubtitle) {
            authSubtitle.textContent = isTeacher
                ? "Acceso exclusivo para maestros y coordinadores médicos"
                : "Accede a tu aula virtual o activa tu cuenta con tu código de curso";
        }

        if (studentAuthSwitch) {
            studentAuthSwitch.classList.toggle("is-hidden", isTeacher);
        }

        if (studentOAuthBlock) {
            studentOAuthBlock.classList.toggle("is-hidden", isTeacher);
        }

        if (tabLogin && tabRegister && !isTeacher) {
            tabLogin.classList.toggle("is-active", isLogin);
            tabLogin.setAttribute("aria-selected", String(isLogin));

            tabRegister.classList.toggle("is-active", isRegister);
            tabRegister.setAttribute("aria-selected", String(isRegister));
        }

        if (loginForm) loginForm.classList.toggle("is-active", isLogin);
        if (registerForm) registerForm.classList.toggle("is-active", isRegister);
        if (teacherLoginForm) teacherLoginForm.classList.toggle("is-active", isTeacher);

        if (toggleTeacherModeLabel) {
            toggleTeacherModeLabel.textContent = isTeacher
                ? "← ¿Eres estudiante? Volver al acceso de alumnos"
                : "¿Eres maestro? Inicia sesión aquí";
        }

        if (authFooterNote && !isTeacher) {
            authFooterNote.innerHTML = isLogin
                ? '¿Aún no tienes cuenta? <button type="button" id="inlineSwitchToRegister" class="btn--link">Créala aquí</button>'
                : '¿Ya tienes una cuenta activa? <button type="button" id="inlineSwitchToLogin" class="btn--link">Inicia sesión</button>';
            bindInlineSwitch();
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
     * Respaldo defensivo: valida al maestro incluso si el navegador tenía en caché
     * una versión anterior de users-mock.js sin authenticateTeacher.
     */
    function verifyTeacherCredentialsSafe(email, password) {
        if (db && typeof db.authenticateTeacher === "function") {
            return db.authenticateTeacher(email, password);
        }

        // Respaldo de emergencia si el navegador aún no refrescó users-mock.js
        const cleanEmail = String(email || "").trim().toLowerCase();
        if (cleanEmail !== "maestro@gmail.com") {
            return {
                ok: false,
                code: "TEACHER_NOT_FOUND",
                message: "Correo docente no existente: verifica tu cuenta institucional (ej. maestro@gmail.com)."
            };
        }
        if (String(password) !== "Hola1234") {
            return {
                ok: false,
                code: "WRONG_PASSWORD",
                message: "Contraseña de profesor equivocada. Inténtalo nuevamente."
            };
        }
        return {
            ok: true,
            code: "TEACHER_AUTH_OK",
            message: "Acceso docente verificado.",
            user: {
                id: "usr-teacher-001",
                email: "maestro@gmail.com",
                names: "Dr. Roberto Méndez (Maestro)",
                specialty: "Cardiología Clínica",
                courseCode: "DOCENTE-MCME-OFICIAL",
                role: "teacher",
                provider: "local"
            }
        };
    }

    /**
     * Guarda sesión garantizando el rol correcto y redirige a la vista destino.
     */
    function persistAndRedirect(user, forcedRole, message, submitBtn) {
        const finalUser = {
            ...user,
            role: forcedRole || user.role || "student"
        };

        if (db && typeof db.setActiveSession === "function") {
            db.setActiveSession(finalUser);
        }

        // Respaldo directo en localStorage para garantizar que role="teacher" nunca se pierda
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

    // =========================================================================
    // 1. INICIO DE SESIÓN ESTUDIANTE
    // =========================================================================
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
                showAlert("error", "Ocurrió un problema al validar tu sesión. Recarga la página con Ctrl + F5.");
            }
        });
    }

    // =========================================================================
    // 2. INICIO DE SESIÓN EXCLUSIVO DE MAESTRO (maestro@gmail.com / Hola1234)
    // =========================================================================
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
                    showAlert("error", "El formato del correo docente no es válido (ejemplo: maestro@gmail.com).");
                    flagInputError(teacherEmail);
                    return;
                }

                if (!password) {
                    showAlert("error", "Escribe tu contraseña de profesor.");
                    flagInputError(teacherPassword);
                    return;
                }

                const result = verifyTeacherCredentialsSafe(email, password);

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
                showAlert("error", "Error al procesar el acceso docente. Presiona Ctrl + F5 e intenta de nuevo.");
            }
        });
    }

    // =========================================================================
    // 3. REGISTRO DE NUEVO ESTUDIANTE
    // =========================================================================
    if (registerForm) {
        registerForm.addEventListener("submit", (event) => {
            event.preventDefault();
            hideAlert();

            try {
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
            } catch (err) {
                console.error("Error en registro:", err);
                showAlert("error", "No se pudo completar el registro. Recarga con Ctrl + F5.");
            }
        });
    }

    // =========================================================================
    // 4. VINCULACIÓN CON GOOGLE (ESTUDIANTE)
    // =========================================================================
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