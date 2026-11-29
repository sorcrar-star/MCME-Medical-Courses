/* ==========================================================================
   MCME Medical Courses - Simulador de Base de Datos y Roles (Fase 1 - Local)
   Archivo: js/users-mock.js
   Versión: v0.5.1
   Propósito: Proveer cuentas iniciales de Alumno y Maestro, sincronizar
              credenciales semilla en localStorage y validar inicios de sesión
              devolviendo códigos y mensajes exactos de error.
   ========================================================================== */

(function initMockDatabaseModule() {
    const USERS_STORAGE_KEY = "mcme_mock_users_v1";
    const SESSION_STORAGE_KEY = "mcme_active_session_v1";

    const VALID_COURSE_CODES = [
        "MCME-2026-MED01",
        "MCME-CARDIO-2026",
        "MCME-GOOGLE-2026",
        "MCME-DEMO-123"
    ];

    // Cuentas semilla oficiales de prueba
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

    /**
     * Lee la lista de usuarios y sincroniza las cuentas semilla para asegurar
     * que maestro@gmail.com siempre tenga rol "teacher" y contraseña vigente.
     */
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
                    // Garantiza que si maestro@gmail.com existía de una prueba previa, tenga rol teacher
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

    /**
     * Validación de inicio de sesión para Estudiantes.
     */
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

    /**
     * Validación exclusiva para el Portal de Maestros / Catedráticos.
     */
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
        setActiveSession
    };
})();