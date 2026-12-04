/* ==========================================================================
   MCME Medical Courses - Base de Usuarios, Roles, Perfil, Pagos y Suscripciones
   Archivo: js/users-mock.js
   Versión: v1.2.0
   Propósito: Gestionar autenticación Alumno/Maestro, recuperación OTP, avatar
              de perfil, actualización de contraseña tipo Google Account,
              métodos de pago tokenizados, suscripciones y bitácora de pagos.
   ========================================================================== */

(function initMockDatabaseModule() {
    const USERS_STORAGE_KEY = "mcme_mock_users_v1";
    const SESSION_STORAGE_KEY = "mcme_active_session_v1";
    const RESET_TOKENS_STORAGE_KEY = "mcme_password_reset_tokens_v1";
    const BILLING_STORAGE_KEY = "mcme_user_billing_v1";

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
            avatarDataUrl: "",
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
            avatarDataUrl: "",
            createdAt: "2026-01-05T08:00:00.000Z"
        }
    ];

    function normEmail(email) {
        return String(email || "").trim().toLowerCase();
    }

    function getUsers() {
        try {
            const raw = localStorage.getItem(USERS_STORAGE_KEY);
            let users = raw ? JSON.parse(raw) : [];
            if (!Array.isArray(users)) users = [];

            let modified = false;

            DEFAULT_USERS.forEach((seedUser) => {
                const index = users.findIndex((u) => normEmail(u.email) === normEmail(seedUser.email));
                if (index === -1) {
                    users.push({ ...seedUser });
                    modified = true;
                } else if (normEmail(seedUser.email) === "maestro@gmail.com") {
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
                avatarDataUrl: u.avatarDataUrl || "",
                role: u.role || (normEmail(u.email) === "maestro@gmail.com" ? "teacher" : "student")
            }));

            if (!raw || modified) {
                localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
            }
            return users;
        } catch (error) {
            return [...DEFAULT_USERS];
        }
    }

    function saveUsers(users) {
        localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
    }

    function findUserByEmail(email) {
        const clean = normEmail(email);
        if (!clean) return undefined;
        return getUsers().find((user) => normEmail(user.email) === clean);
    }

    function isValidCourseCode(code) {
        const cleanCode = String(code || "").trim().toUpperCase();
        if (!cleanCode) return false;
        if (VALID_COURSE_CODES.includes(cleanCode)) return true;
        return cleanCode.startsWith("MCME-") && cleanCode.length >= 7;
    }

    function registerUser(userData) {
        const email = normEmail(userData.email);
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
            avatarDataUrl: "",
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
            saveUsers(getUsers().map((u) => (u.id === existingUser.id ? existingUser : u)));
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
            avatarDataUrl: "",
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
            return { ok: false, code: "USER_NOT_FOUND", message: "Correo no registrado." };
        }
        if (user.role === "teacher") {
            return {
                ok: false,
                code: "WRONG_PORTAL_TEACHER",
                message: "Este correo pertenece a un maestro. Haz clic abajo en '¿Eres maestro?'."
            };
        }
        if (user.provider === "google" && !user.password) {
            return { ok: false, code: "GOOGLE_ACCOUNT", message: "Usa el botón 'Continuar con Google'." };
        }
        if (String(user.password) !== String(password)) {
            return { ok: false, code: "WRONG_PASSWORD", message: "Contraseña incorrecta." };
        }
        return { ok: true, code: "AUTH_OK", message: "Inicio de sesión exitoso.", user };
    }

    function authenticateTeacher(email, password) {
        const user = findUserByEmail(email);
        if (!user) {
            return { ok: false, code: "TEACHER_NOT_FOUND", message: "Correo docente no existente." };
        }
        if (user.role !== "teacher") {
            return { ok: false, code: "NOT_A_TEACHER", message: "Esta cuenta es de estudiante, no de maestro." };
        }
        if (String(user.password) !== String(password)) {
            return { ok: false, code: "WRONG_PASSWORD", message: "Contraseña de profesor equivocada." };
        }
        return { ok: true, code: "TEACHER_AUTH_OK", message: "Credenciales docentes verificadas.", user };
    }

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

    function requestPasswordReset(email) {
        const cleanEmail = normEmail(email);
        const user = findUserByEmail(cleanEmail);
        if (!user) {
            return { ok: false, code: "EMAIL_NOT_FOUND", message: "No existe cuenta con ese correo." };
        }
        if (user.provider === "google" && !user.password) {
            return { ok: false, code: "GOOGLE_MANAGED", message: "Esta cuenta inicia sesión mediante Google." };
        }
        const securityCode = String(Math.floor(100000 + Math.random() * 900000));
        const tokensMap = getResetTokensMap();
        tokensMap[cleanEmail] = {
            code: securityCode,
            expiresAt: Date.now() + RESET_CODE_TTL_MS,
            verified: false,
            requestedAt: new Date().toISOString()
        };
        saveResetTokensMap(tokensMap);

        return {
            ok: true,
            code: "RESET_CODE_SENT",
            email: cleanEmail,
            role: user.role || "student",
            simulatedEmailCode: securityCode,
            message: `Hemos enviado un código de seguridad de 6 dígitos a ${cleanEmail}.`
        };
    }

    function verifyPasswordResetCode(email, inputCode) {
        const cleanEmail = normEmail(email);
        const cleanCode = String(inputCode || "").trim();
        const tokensMap = getResetTokensMap();
        const record = tokensMap[cleanEmail];
        if (!record) return { ok: false, message: "No hay solicitud activa para este correo." };
        if (Date.now() > record.expiresAt) {
            delete tokensMap[cleanEmail];
            saveResetTokensMap(tokensMap);
            return { ok: false, message: "El código ha expirado. Solicita uno nuevo." };
        }
        if (record.code !== cleanCode) return { ok: false, message: "Código de seguridad incorrecto." };
        record.verified = true;
        tokensMap[cleanEmail] = record;
        saveResetTokensMap(tokensMap);
        return { ok: true, message: "Código verificado. Escribe tu nueva contraseña." };
    }

    function completePasswordReset(email, inputCode, newPassword) {
        const cleanEmail = normEmail(email);
        const cleanCode = String(inputCode || "").trim();
        const tokensMap = getResetTokensMap();
        const record = tokensMap[cleanEmail];
        if (!record || !record.verified || record.code !== cleanCode) {
            return { ok: false, message: "Sesión de verificación no válida." };
        }
        const users = getUsers();
        const idx = users.findIndex((u) => normEmail(u.email) === cleanEmail);
        if (idx === -1) return { ok: false, message: "Usuario no encontrado." };

        users[idx] = {
            ...users[idx],
            password: String(newPassword),
            passwordUpdatedAt: new Date().toISOString()
        };
        saveUsers(users);
        delete tokensMap[cleanEmail];
        saveResetTokensMap(tokensMap);
        return { ok: true, role: users[idx].role || "student", message: "¡Contraseña actualizada con éxito!" };
    }

    function setActiveSession(user) {
        const safeSession = {
            id: user.id,
            email: user.email,
            names: user.names,
            courseCode: user.courseCode || "",
            role: user.role || "student",
            specialty: user.specialty || "",
            provider: user.provider || "local",
            avatarDataUrl: user.avatarDataUrl || "",
            loggedInAt: new Date().toISOString()
        };
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(safeSession));
        window.dispatchEvent(new CustomEvent("mcme:profile-updated"));
    }

    /* ==========================================================================
       GESTIÓN DE PERFIL, SEGURIDAD ESTILO GOOGLE, MÉTODOS DE PAGO Y SUSCRIPCIONES
       ========================================================================== */
    function updateUserProfileInfo(email, patch) {
        const clean = normEmail(email);
        const users = getUsers();
        const idx = users.findIndex((u) => normEmail(u.email) === clean);
        if (idx === -1) return { ok: false, message: "Usuario no encontrado." };

        if (patch.names !== undefined && String(patch.names).trim().length >= 2) {
            users[idx].names = String(patch.names).trim();
        }
        if (patch.specialty !== undefined) {
            users[idx].specialty = String(patch.specialty).trim();
        }
        if (patch.avatarDataUrl !== undefined) {
            users[idx].avatarDataUrl = patch.avatarDataUrl;
        }

        saveUsers(users);
        setActiveSession(users[idx]);
        return { ok: true, user: users[idx], message: "Perfil actualizado correctamente." };
    }

    function changePasswordDirect(email, currentPassword, newPassword) {
        const clean = normEmail(email);
        const users = getUsers();
        const idx = users.findIndex((u) => normEmail(u.email) === clean);
        if (idx === -1) return { ok: false, message: "Usuario no encontrado." };

        if (users[idx].password && String(users[idx].password) !== String(currentPassword)) {
            return { ok: false, message: "Tu contraseña actual no coincide." };
        }
        if (String(newPassword || "").length < 6) {
            return { ok: false, message: "La nueva contraseña debe tener mínimo 6 caracteres." };
        }

        users[idx].password = String(newPassword);
        users[idx].passwordUpdatedAt = new Date().toISOString();
        saveUsers(users);
        return { ok: true, message: "Contraseña actualizada. Ya puedes usarla en tu próximo inicio de sesión." };
    }

    function getBillingMap() {
        try {
            const raw = localStorage.getItem(BILLING_STORAGE_KEY);
            return raw ? JSON.parse(raw) : {};
        } catch (err) {
            return {};
        }
    }

    function saveBillingMap(map) {
        localStorage.setItem(BILLING_STORAGE_KEY, JSON.stringify(map));
    }

    function getUserBillingState(email) {
        const clean = normEmail(email);
        const map = getBillingMap();
        return (
            map[clean] || {
                paymentMethods: [], // [{ id, brand, last4, holder, expiry, isDefault }]
                subscriptions: {
                    libraryAllAccess: { active: false, planName: "MCME Librería Total", priceMXN: 249, renewsAt: null },
                    coursesProPass: { active: false, planName: "Pase Académico Cursos", priceMXN: 590, renewsAt: null }
                },
                transactions: [] // [{ id, concept, amountMXN, methodLabel, status, folio, dateLabel }]
            }
        );
    }

    function addPaymentMethod(email, cardPayload) {
        const clean = normEmail(email);
        const digits = String(cardPayload.cardNumber || "").replace(/\D/g, "");
        const holder = String(cardPayload.holder || "").trim();
        const expiry = String(cardPayload.expiry || "").trim();

        if (digits.length < 13 || digits.length > 19 || !holder || !expiry) {
            return { ok: false, message: "Completa titular, número de tarjeta válido y vencimiento (MM/AA)." };
        }

        const brand = digits.startsWith("4")
            ? "Visa"
            : digits.startsWith("5")
            ? "Mastercard"
            : digits.startsWith("3")
            ? "Amex"
            : "Tarjeta";

        const map = getBillingMap();
        const state = getUserBillingState(clean);

        const newCard = {
            id: "pm-" + Date.now(),
            brand,
            last4: digits.slice(-4),
            holder,
            expiry,
            isDefault: state.paymentMethods.length === 0
        };

        state.paymentMethods.push(newCard);
        map[clean] = state;
        saveBillingMap(map);

        return { ok: true, method: newCard, message: `${brand} terminación •••• ${newCard.last4} guardada de forma segura.` };
    }

    function removePaymentMethod(email, methodId) {
        const clean = normEmail(email);
        const map = getBillingMap();
        const state = getUserBillingState(clean);
        state.paymentMethods = state.paymentMethods.filter((m) => m.id !== methodId);
        if (state.paymentMethods.length > 0 && !state.paymentMethods.some((m) => m.isDefault)) {
            state.paymentMethods[0].isDefault = true;
        }
        map[clean] = state;
        saveBillingMap(map);
    }

    function recordPaymentTransaction(email, txData) {
        const clean = normEmail(email);
        const map = getBillingMap();
        const state = getUserBillingState(clean);
        const defaultCard = state.paymentMethods.find((m) => m.isDefault) || state.paymentMethods[0];

        const tx = {
            id: "tx-" + Date.now(),
            folio: "MCME-" + Math.floor(100000 + Math.random() * 900000),
            concept: txData.concept || "Cargo académico MCME",
            amountMXN: Number(txData.amountMXN) || 0,
            methodLabel:
                txData.methodLabel ||
                (defaultCard ? `${defaultCard.brand} •••• ${defaultCard.last4}` : "Saldo / Pago directo"),
            status: "Pagado",
            dateLabel: new Date().toLocaleDateString("es-MX", {
                day: "2-digit",
                month: "short",
                year: "numeric"
            }),
            createdAt: new Date().toISOString()
        };

        state.transactions.unshift(tx);
        map[clean] = state;
        saveBillingMap(map);
        return tx;
    }

    function toggleSubscriptionPlan(email, subKey) {
        const clean = normEmail(email);
        const map = getBillingMap();
        const state = getUserBillingState(clean);
        const sub = state.subscriptions[subKey];
        if (!sub) return { ok: false, message: "Plan no reconocido." };

        if (!sub.active && state.paymentMethods.length === 0) {
            return {
                ok: false,
                code: "NO_PAYMENT_METHOD",
                message: "Agrega primero un método de pago en tu perfil para activar esta suscripción."
            };
        }

        sub.active = !sub.active;
        if (sub.active) {
            const nextMonth = new Date();
            nextMonth.setDate(nextMonth.getDate() + 30);
            sub.renewsAt = nextMonth.toLocaleDateString("es-MX", { day: "2-digit", month: "short", year: "numeric" });
            map[clean] = state;
            saveBillingMap(map);
            recordPaymentTransaction(clean, {
                concept: `Suscripción mensual · ${sub.planName}`,
                amountMXN: sub.priceMXN
            });
            return { ok: true, active: true, message: `¡Suscripción "${sub.planName}" activada!` };
        } else {
            sub.renewsAt = null;
            map[clean] = state;
            saveBillingMap(map);
            return { ok: true, active: false, message: `Suscripción "${sub.planName}" cancelada sin penalización.` };
        }
    }

    function hasActiveLibrarySubscription(email) {
        const st = getUserBillingState(email);
        return Boolean(st.subscriptions && st.subscriptions.libraryAllAccess && st.subscriptions.libraryAllAccess.active);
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
        setActiveSession,
        updateUserProfileInfo,
        changePasswordDirect,
        getUserBillingState,
        addPaymentMethod,
        removePaymentMethod,
        recordPaymentTransaction,
        toggleSubscriptionPlan,
        hasActiveLibrarySubscription
    };
})();