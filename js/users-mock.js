/* ==========================================================================
   MCME Medical Courses - Simulador de Base de Datos, Roles y Recuperación
   Archivo: js/users-mock.js
   Versión: v0.5.2
   Propósito: Proveer cuentas de Alumno y Maestro, autenticación por rol y
              motor de recuperación de contraseña por código OTP de seguridad
              con expiración (10 min) y escritura directa en base de datos.
   FUTURA CONEXIÓN (Fase 2 - Backend):
   - POST /api/auth/forgot-password -> Envía correo real vía SMTP/Resend/SES.
   - POST /api/auth/verify-reset-code -> Valida OTP en servidor.
   - POST /api/auth/reset-password -> Hashea con Argon2/bcrypt y actualiza SQL.
   ========================================================================== */

(function initMockDatabaseModule() {
    const USERS_STORAGE_KEY = "mcme_mock_users_v1";
    const SESSION_STORAGE_KEY = "mcme_active_session_v1";
    const RESET_TOKENS_STORAGE_KEY = "mcme_password_reset_tokens_v1";

    // Tiempo de vida del código de seguridad: 10 minutos
    const RESET_CODE_TTL_MS = 10 * 60 * 1000;

    const VALID_COURSE_CODES = [
        "MCME-2026-MED01",
        "MCME-CARDIO-2026",
        "MCME-GOOGLE-2026",
        "MCME-DEMO-123"
    ];

    const DEFAULT_USERS = [
        {
            id: "usr-demo-001",
            email: "prueba@gmail.com",
            names: "Prueba Alumno MCME",
            birthdate: "2000-05-15",
            courseCode: "MCME-2026-MED01",
            password: "Hola1234",
            role: "student",
            provider: "local",
            createdAt: "2026-01-10T10:00:00.000Z"
        },
        {
            id: "usr-teacher-001",
            email: "maestro@gmail.com",
            names: "Dr. Roberto Méndez (Maestro)",
            specialty: "Cardiología Clínica",
            birthdate: "1982-09-14",
            courseCode: "DOCENTE-MCME-OFICIAL",
            password: "Hola1234",
            role: "teacher",
            provider: "local",
            createdAt: "2026-01-05T08:00:00.000Z"
        }
    ];

    function getUsers() {
        try {
            const raw = localStorage.getItem(USERS_STORAGE_KEY);
            let users = raw ? JSON.parse(raw) : [];
            if (!Array.isArray(users)) {
                users = [];
            }

            let modified = false;

            DEFAULT_USERS.forEach((seedUser) => {
                const index = users.findIndex(
                    (u) => String(u.email || "").trim().toLowerCase() === seedUser.email.toLowerCase()
                );

                if (index === -1) {
                    users.push({ ...seedUser });
                    modified = true;
                } else if (seedUser.email.toLowerCase() === "maestro@gmail.com") {
                    if (users[index].role !== "teacher" || !users[index].password) {
                        users[index] = {
                            ...users[index],
                            role: "teacher",
                            password: users[index].password || seedUser.password,
                            names: users[index].names || seedUser.names
                        };
                        modified = true;
                    }
                }
            });

            users = users.map((u) => ({
                ...u,
                role:
                    u.role ||
                    (String(u.email || "").trim().toLowerCase() === "maestro@gmail.com"
                        ? "teacher"
                        : "student")
            }));

            if (!raw || modified) {
                localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
            }

            return users;
        } catch (error) {
            console.error("MCME DB Mock: Error leyendo usuarios.", error);
            return [...DEFAULT_USERS];
        }
    }

    function saveUsers(users) {
        localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
    }

    function findUserByEmail(email) {
        const normalizedEmail = String(email || "").trim().toLowerCase();
        if (!normalizedEmail) return undefined;
        return getUsers().find(
            (user) => String(user.email || "").trim().toLowerCase() === normalizedEmail
        );
    }

    function isValidCourseCode(code) {
        const cleanCode = String(code || "").trim().toUpperCase();
        if (!cleanCode) return false;
        if (VALID_COURSE_CODES.includes(cleanCode)) return true;
        return cleanCode.startsWith("MCME-") && cleanCode.length >= 7;
    }

    function registerUser(userData) {
        const email = String(userData.email || "").trim().toLowerCase();
        const names = String(userData.names || "").trim();
        const birthdate = String(userData.birthdate || "").trim();
        const courseCode = String(userData.courseCode || "").trim().toUpperCase();
        const password = String(userData.password || "");

        if (findUserByEmail(email)) {
            return {
                ok: false,
                code: "EMAIL_EXISTS",
                message: "Este correo electrónico ya tiene una cuenta registrada."
            };
        }

        const newUser = {
            id: "usr-" + Date.now(),
            email,
            names,
            birthdate,
            courseCode,
            password,
            role: "student",
            provider: "local",
            createdAt: new Date().toISOString()
        };

        const users = getUsers();
        users.push(newUser);
        saveUsers(users);

        return {
            ok: true,
            code: "REGISTERED",
            message: "Cuenta de estudiante creada y código vinculado.",
            user: newUser
        };
    }

    function registerOrLinkGoogleUser(courseCode) {
        const cleanCode = String(courseCode || "").trim().toUpperCase();
        const googleEmail = "estudiante.google@gmail.com";

        const existingUser = findUserByEmail(googleEmail);
        if (existingUser) {
            existingUser.courseCode = cleanCode;
            existingUser.provider = "google";
            existingUser.role = "student";
            const updatedUsers = getUsers().map((u) =>
                u.id === existingUser.id ? existingUser : u
            );
            saveUsers(updatedUsers);
            return {
                ok: true,
                code: "GOOGLE_LINKED",
                message: "Cuenta de Google vinculada con tu código de compra.",
                user: existingUser
            };
        }

        const googleUser = {
            id: "usr-google-" + Date.now(),
            email: googleEmail,
            names: "Estudiante Google MCME",
            birthdate: "",
            courseCode: cleanCode,
            password: null,
            role: "student",
            provider: "google",
            createdAt: new Date().toISOString()
        };

        const users = getUsers();
        users.push(googleUser);
        saveUsers(users);

        return {
            ok: true,
            code: "GOOGLE_CREATED",
            message: "Usuario creado mediante Google tras validar el código de compra.",
            user: googleUser
        };
    }

    function authenticateUser(email, password) {
        const user = findUserByEmail(email);

        if (!user) {
            return {
                ok: false,
                code: "USER_NOT_FOUND",
                message: "Correo no registrado: no encontramos ninguna cuenta con ese correo electrónico."
            };
        }

        if (user.role === "teacher") {
            return {
                ok: false,
                code: "WRONG_PORTAL_TEACHER",
                message: "Este correo pertenece a un maestro. Haz clic abajo en '¿Eres maestro?' para iniciar sesión."
            };
        }

        if (user.provider === "google" && !user.password) {
            return {
                ok: false,
                code: "GOOGLE_ACCOUNT",
                message: "Esta cuenta está vinculada con Google. Usa el botón 'Continuar con Google'."
            };
        }

        if (String(user.password) !== String(password)) {
            return {
                ok: false,
                code: "WRONG_PASSWORD",
                message: "Contraseña incorrecta. Verifica mayúsculas y números e inténtalo de nuevo."
            };
        }

        return {
            ok: true,
            code: "AUTH_OK",
            message: "Inicio de sesión exitoso.",
            user
        };
    }

    function authenticateTeacher(email, password) {
        const user = findUserByEmail(email);

        if (!user) {
            return {
                ok: false,
                code: "TEACHER_NOT_FOUND",
                message: "Correo docente no existente: verifica que sea tu cuenta institucional (ej. maestro@gmail.com)."
            };
        }

        if (user.role !== "teacher") {
            return {
                ok: false,
                code: "NOT_A_TEACHER",
                message: "Esta cuenta está registrada como estudiante, no como maestro. Vuelve al acceso de alumnos."
            };
        }

        if (String(user.password) !== String(password)) {
            return {
                ok: false,
                code: "WRONG_PASSWORD",
                message: "Contraseña de profesor equivocada. Revisa tus datos e inténtalo nuevamente."
            };
        }

        return {
            ok: true,
            code: "TEACHER_AUTH_OK",
            message: "Credenciales docentes verificadas correctamente.",
            user
        };
    }

    /* ==========================================================================
       SISTEMA DE RECUPERACIÓN DE CONTRASEÑA (PREPARADO PARA BACKEND SMTP / API)
       ========================================================================== */
    function getResetTokensMap() {
        try {
            const raw = localStorage.getItem(RESET_TOKENS_STORAGE_KEY);
            return raw ? JSON.parse(raw) : {};
        } catch (error) {
            return {};
        }
    }

    function saveResetTokensMap(map) {
        localStorage.setItem(RESET_TOKENS_STORAGE_KEY, JSON.stringify(map));
    }

    /**
     * Paso 1: Genera un código de seguridad de 6 dígitos para el correo indicado.
     * En Fase 2 (Backend): hará fetch('POST /api/auth/forgot-password', { email })
     * y el servidor enviará el correo real sin exponer nunca el código en el cliente.
     */
    function requestPasswordReset(email) {
        const cleanEmail = String(email || "").trim().toLowerCase();
        const user = findUserByEmail(cleanEmail);

        if (!user) {
            return {
                ok: false,
                code: "EMAIL_NOT_FOUND",
                message: "No existe ninguna cuenta registrada con ese correo electrónico."
            };
        }

        if (user.provider === "google" && !user.password) {
            return {
                ok: false,
                code: "GOOGLE_MANAGED",
                message: "Esta cuenta inicia sesión mediante Google y no utiliza contraseña local."
            };
        }

        // Genera código numérico aleatorio de 6 dígitos (100000 - 999999)
        const securityCode = String(Math.floor(100000 + Math.random() * 900000));
        const expiresAt = Date.now() + RESET_CODE_TTL_MS;

        const tokensMap = getResetTokensMap();
        tokensMap[cleanEmail] = {
            code: securityCode,
            expiresAt,
            verified: false,
            requestedAt: new Date().toISOString()
        };
        saveResetTokensMap(tokensMap);

        return {
            ok: true,
            code: "RESET_CODE_SENT",
            email: cleanEmail,
            role: user.role || "student",
            // Solo expuesto en Fase 1 Local para simular el correo recibido:
            simulatedEmailCode: securityCode,
            message: `Hemos enviado un código de seguridad de 6 dígitos a ${cleanEmail}.`
        };
    }

    /**
     * Paso 2: Verifica que el código ingresado coincida y no haya expirado.
     */
    function verifyPasswordResetCode(email, inputCode) {
        const cleanEmail = String(email || "").trim().toLowerCase();
        const cleanCode = String(inputCode || "").trim();
        const tokensMap = getResetTokensMap();
        const record = tokensMap[cleanEmail];

        if (!record) {
            return {
                ok: false,
                code: "NO_ACTIVE_REQUEST",
                message: "No hay una solicitud activa para este correo. Solicita un código nuevo."
            };
        }

        if (Date.now() > record.expiresAt) {
            delete tokensMap[cleanEmail];
            saveResetTokensMap(tokensMap);
            return {
                ok: false,
                code: "CODE_EXPIRED",
                message: "El código de seguridad ha expirado (10 min). Solicita uno nuevo."
            };
        }

        if (record.code !== cleanCode) {
            return {
                ok: false,
                code: "INVALID_SECURITY_CODE",
                message: "El código de seguridad es incorrecto. Verifica los 6 dígitos."
            };
        }

        record.verified = true;
        tokensMap[cleanEmail] = record;
        saveResetTokensMap(tokensMap);

        return {
            ok: true,
            code: "CODE_VERIFIED",
            message: "Código verificado correctamente. Ahora escribe tu nueva contraseña."
        };
    }

    /**
     * Paso 3: Revalida el código, actualiza la contraseña en la base de datos
     * y consume/elimina el código de seguridad para que no pueda reutilizarse.
     */
    function completePasswordReset(email, inputCode, newPassword) {
        const cleanEmail = String(email || "").trim().toLowerCase();
        const cleanCode = String(inputCode || "").trim();
        const tokensMap = getResetTokensMap();
        const record = tokensMap[cleanEmail];

        if (!record || !record.verified || record.code !== cleanCode) {
            return {
                ok: false,
                code: "UNAUTHORIZED_RESET",
                message: "Sesión de verificación no válida. Vuelve a validar tu código de seguridad."
            };
        }

        if (Date.now() > record.expiresAt) {
            delete tokensMap[cleanEmail];
            saveResetTokensMap(tokensMap);
            return {
                ok: false,
                code: "CODE_EXPIRED",
                message: "El tiempo de seguridad expiró. Inicia el proceso nuevamente."
            };
        }

        const users = getUsers();
        const userIndex = users.findIndex(
            (u) => String(u.email || "").trim().toLowerCase() === cleanEmail
        );

        if (userIndex === -1) {
            return {
                ok: false,
                code: "USER_NOT_FOUND",
                message: "No se encontró el usuario para actualizar su contraseña."
            };
        }

        // Sobreescribe la contraseña en la base de datos local (en Fase 2 se guarda hash en SQL)
        users[userIndex] = {
            ...users[userIndex],
            password: String(newPassword),
            passwordUpdatedAt: new Date().toISOString()
        };
        saveUsers(users);

        // Invalida el código OTP de un solo uso
        delete tokensMap[cleanEmail];
        saveResetTokensMap(tokensMap);

        return {
            ok: true,
            code: "PASSWORD_UPDATED",
            role: users[userIndex].role || "student",
            message: "¡Contraseña actualizada con éxito! Ya puedes iniciar sesión con tu nueva clave."
        };
    }

    function setActiveSession(user) {
        const safeSession = {
            id: user.id,
            email: user.email,
            names: user.names,
            courseCode: user.courseCode,
            role: user.role || "student",
            specialty: user.specialty || "",
            provider: user.provider || "local",
            loggedInAt: new Date().toISOString()
        };
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(safeSession));
    }

    window.MCME_DB = {
        getUsers,
        findUserByEmail,
        isValidCourseCode,
        registerUser,
        registerOrLinkGoogleUser,
        authenticateUser,
        authenticateTeacher,
        requestPasswordReset,
        verifyPasswordResetCode,
        completePasswordReset,
        setActiveSession
    };
})();