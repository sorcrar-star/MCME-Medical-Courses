/* ==========================================================================
   MCME Medical Courses - Simulador de Base de Datos y Códigos (Fase 1 - Local)
   Archivo: js/users-mock.js
   Propósito: Proveer datos iniciales de prueba, persistencia local de usuarios/
              sesión y validación de códigos de compra.
   FUTURA CONEXIÓN (Fase 2 - Backend):
   Reemplazar las funciones de este archivo por peticiones fetch() hacia tu API
   REST / servidor y base de datos real (PostgreSQL / MySQL / etc.).
   ========================================================================== */

(function initMockDatabaseModule() {
    const USERS_STORAGE_KEY = "mcme_mock_users_v1";
    const SESSION_STORAGE_KEY = "mcme_active_session_v1";

    // Códigos de compra de ejemplo para probar en local sin servidor.
    // En producción (Fase 2), esto se validará de forma segura en el backend.
    const VALID_COURSE_CODES = [
        "MCME-2026-MED01",
        "MCME-CARDIO-2026",
        "MCME-GOOGLE-2026",
        "MCME-DEMO-123"
    ];

    // Usuarios iniciales de ejemplo para probar el inicio de sesión rápido
    const DEFAULT_USERS = [
        {
            id: "usr-demo-001",
            email: "prueba@gmail.com",
            names: "Prueba Alumno MCME",
            birthdate: "2000-05-15",
            courseCode: "MCME-2026-MED01",
            password: "Hola1234",
            provider: "local",
            createdAt: "2026-01-10T10:00:00.000Z"
        }
    ];

    /**
     * Inicializa y devuelve la lista de usuarios almacenados localmente.
     * @returns {Array<Object>}
     */
    function getUsers() {
        try {
            const raw = localStorage.getItem(USERS_STORAGE_KEY);
            if (!raw) {
                localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(DEFAULT_USERS));
                return [...DEFAULT_USERS];
            }
            const parsed = JSON.parse(raw);
            return Array.isArray(parsed) ? parsed : [...DEFAULT_USERS];
        } catch (error) {
            console.error("MCME DB Mock: Error leyendo usuarios.", error);
            return [...DEFAULT_USERS];
        }
    }

    /**
     * Guarda la lista completa de usuarios en localStorage.
     * @param {Array<Object>} users
     */
    function saveUsers(users) {
        localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
    }

    /**
     * Busca un usuario por correo electrónico (sin importar mayúsculas/minúsculas).
     * @param {string} email
     * @returns {Object|undefined}
     */
    function findUserByEmail(email) {
        const normalizedEmail = String(email || "").trim().toLowerCase();
        return getUsers().find((user) => user.email.toLowerCase() === normalizedEmail);
    }

    /**
     * Valida si un código de compra es válido en la simulación local.
     * Acepta códigos de la lista o cualquiera con formato "MCME-" de al menos 6 caracteres
     * para facilitar pruebas libres durante la Fase 1 local.
     * @param {string} code
     * @returns {boolean}
     */
    function isValidCourseCode(code) {
        const cleanCode = String(code || "").trim().toUpperCase();
        if (!cleanCode) return false;

        if (VALID_COURSE_CODES.includes(cleanCode)) {
            return true;
        }

        // Regla flexible de prueba en Fase 1: permite códigos que inicien con "MCME-"
        return cleanCode.startsWith("MCME-") && cleanCode.length >= 7;
    }

    /**
     * Registra un nuevo usuario local tras verificar que el correo no exista.
     * @param {Object} userData
     * @returns {{ ok: boolean, message: string, user?: Object }}
     */
    function registerUser(userData) {
        const email = String(userData.email || "").trim().toLowerCase();
        const names = String(userData.names || "").trim();
        const birthdate = String(userData.birthdate || "").trim();
        const courseCode = String(userData.courseCode || "").trim().toUpperCase();
        const password = String(userData.password || "");

        if (findUserByEmail(email)) {
            return {
                ok: false,
                message: "Este correo electrónico ya tiene una cuenta registrada."
            };
        }

        const newUser = {
            id: "usr-" + Date.now(),
            email,
            names,
            birthdate,
            courseCode,
            password, // Nota: En Fase 2 el backend cifrará/hasheará contraseñas
            provider: "local",
            createdAt: new Date().toISOString()
        };

        const users = getUsers();
        users.push(newUser);
        saveUsers(users);

        return {
            ok: true,
            message: "Cuenta creada y código de compra vinculado correctamente.",
            user: newUser
        };
    }

    /**
     * Crea o vincula una cuenta mediante Google después de validar el código de compra.
     * @param {string} courseCode
     * @returns {{ ok: boolean, message: string, user?: Object }}
     */
    function registerOrLinkGoogleUser(courseCode) {
        const cleanCode = String(courseCode || "").trim().toUpperCase();
        const googleEmail = "estudiante.google@gmail.com"; // Simulación de perfil Google OAuth

        const existingUser = findUserByEmail(googleEmail);
        if (existingUser) {
            existingUser.courseCode = cleanCode;
            existingUser.provider = "google";
            const updatedUsers = getUsers().map((u) =>
                u.id === existingUser.id ? existingUser : u
            );
            saveUsers(updatedUsers);
            return {
                ok: true,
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
            provider: "google",
            createdAt: new Date().toISOString()
        };

        const users = getUsers();
        users.push(googleUser);
        saveUsers(users);

        return {
            ok: true,
            message: "Usuario creado mediante Google tras validar el código de compra.",
            user: googleUser
        };
    }

    /**
     * Valida credenciales de inicio de sesión tradicional.
     * @param {string} email
     * @param {string} password
     * @returns {{ ok: boolean, message: string, user?: Object }}
     */
    function authenticateUser(email, password) {
        const user = findUserByEmail(email);

        if (!user) {
            return {
                ok: false,
                message: "No encontramos ninguna cuenta con ese correo electrónico."
            };
        }

        if (user.provider === "google" && !user.password) {
            return {
                ok: false,
                message: "Esta cuenta está vinculada con Google. Usa el botón 'Continuar con Google'."
            };
        }

        if (user.password !== password) {
            return {
                ok: false,
                message: "La contraseña ingresada es incorrecta."
            };
        }

        return {
            ok: true,
            message: "Inicio de sesión exitoso.",
            user
        };
    }

    /**
     * Guarda la sesión activa del usuario (sin exponer la contraseña).
     * @param {Object} user
     */
    function setActiveSession(user) {
        const safeSession = {
            id: user.id,
            email: user.email,
            names: user.names,
            courseCode: user.courseCode,
            provider: user.provider,
            loggedInAt: new Date().toISOString()
        };
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(safeSession));
    }

    // Exponemos una interfaz limpia bajo el espacio de nombres MCME_DB
    window.MCME_DB = {
        getUsers,
        findUserByEmail,
        isValidCourseCode,
        registerUser,
        registerOrLinkGoogleUser,
        authenticateUser,
        setActiveSession
    };
})();