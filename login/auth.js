/* ==========================================================================
   MCME Medical Courses - Controlador de Autenticación (Alumnos y Maestros)
   Archivo: login/auth.js
   Propósito: Gestionar login/registro de estudiantes, cambiar dinámicamente
              al modo "¿Eres maestro?" y redirigir al panel correspondiente
              según el rol ("student" -> /inicio/, "teacher" -> /maestro/).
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

    const teacherEmail = document.getElementById("teacherEmail");
    const teacherPassword = document.getElementById("teacherPassword");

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

    /**
     * Cambia entre los 3 modos de vista: "login", "register" o "teacher".
     */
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
     * Redirige según el rol del usuario autenticado.
     */
    function completeAuthAndRedirect(user, message) {
        const destination =
            user.role === "teacher" ? "../maestro/maestro.html" : "../inicio/inicio.html";

        showAlert("success", message + " Entrando...");
        setTimeout(() => {
            window.location.href = destination;
        }, 650);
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

    // 1. Login de Estudiante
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

            const result = db.authenticateUser(email, password);
            if (!result.ok) {
                showAlert("error", result.message);
                return;
            }

            db.setActiveSession(result.user);
            completeAuthAndRedirect(result.user, `Bienvenido, ${result.user.names}.`);
        });
    }

    // 2. Login exclusivo de Maestro (maestro@gmail.com / Hola1234)
    if (teacherLoginForm) {
        teacherLoginForm.addEventListener("submit", (event) => {
            event.preventDefault();
            hideAlert();

            const email = teacherEmail ? teacherEmail.value.trim() : "";
            const password = teacherPassword ? teacherPassword.value : "";

            if (!isValidEmail(email)) {
                showAlert("error", "Ingresa tu correo institucional docente.");
                return;
            }
            if (!password) {
                showAlert("error", "Ingresa tu contraseña docente.");
                return;
            }

            const result = db.authenticateTeacher(email, password);
            if (!result.ok) {
                showAlert("error", result.message);
                return;
            }

            db.setActiveSession(result.user);
            completeAuthAndRedirect(result.user, `Bienvenido a su cátedra, ${result.user.names}.`);
        });
    }

    // 3. Registro de Estudiante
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
            if (!db.isValidCourseCode(courseCode)) {
                showAlert("error", "Código de compra no válido. Usa ej. MCME-2026-MED01.");
                return;
            }
            if (password.length < 6) {
                showAlert("error", "La contraseña debe tener al menos 6 caracteres.");
                return;
            }

            const result = db.registerUser({ email, names, birthdate, courseCode, password });
            if (!result.ok) {
                showAlert("error", result.message);
                return;
            }

            db.setActiveSession(result.user);
            completeAuthAndRedirect(result.user, result.message);
        });
    }

    // 4. Google OAuth Simulado (Estudiante)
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
                return;
            }

            const result = db.registerOrLinkGoogleUser(code);
            if (!result.ok) {
                showAlert("error", result.message);
                return;
            }

            db.setActiveSession(result.user);
            completeAuthAndRedirect(result.user, result.message);
        });
    }
})();