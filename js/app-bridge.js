/* ==========================================================================
   MCME Medical Courses - Puente Universal Desacoplado (Notas <-> Apps)
   Archivo: js/app-bridge.js
   Versión: v1.0.0
   Propósito: Permitir que cualquier nota en Librería envíe al usuario a
              cualquier App clínica (ej. Toxicología 3D, Antídotos, Modelos
              Humanos, Medicamentos), conserve la nota abierta en contexto,
              guarde el estado exacto del caso creado en la App y regrese
              automáticamente a la nota o reabra ese caso exacto con 1 clic.
   ========================================================================== */

(function initAppBridge() {
    const BRIDGE_DRAFT_KEY = "mcme_app_bridge_active_context_v1";

    // Registro extensible de Apps clínicas disponibles (cero acoplamiento entre ellas)
    const REGISTERED_APPS = [
        {
            id: "toxicologia-3d",
            name: "Visor 3D de Toxicología y Especies Venenosas",
            icon: "🕷️",
            category: "Toxicología",
            description: "Modelos interactivos 3D de arácnidos/escorpiones, toxinas y cálculo de faboterápicos."
        },
        {
            id: "guia-antidotos",
            name: " Simulador Clínico de Antídotos en Urgencias",
            icon: "🧪",
            category: "Urgencias",
            description: "Dosificación rápida de antídotos específicos según agente tóxico y peso del paciente."
        },
        {
            id: "casos-clinicos",
            name: "Constructor de Casos Clínicos y Diagnóstico",
            icon: "🩺",
            category: "Medicina Interna",
            description: "Estructura signos vitales, síndromes y ruta diagnóstica para estudio guiado."
        },
        {
            id: "modelos-humanos",
            name: "Atlas Interactivo de Sistemas y Modelos Humanos",
            icon: "🫀",
            category: "Anatomía",
            description: "Inspección por capas anatómicas, correlación fisiológica y puntos quirúrgicos."
        },
        {
            id: "vademecum-farma",
            name: "Calculadora de Medicamentos e Interacciones",
            icon: "💊",
            category: "Farmacología",
            description: "Ajuste renal/hepático, infusiones continuas y alertas de interacción."
        }
    ];

    function getRegisteredApps() {
        return [...REGISTERED_APPS];
    }

    /**
     * Inicia el viaje desde una Nota abierta en Librería hacia el Hub de Apps.
     */
    function startLinkFromNote(contextPayload) {
        // contextPayload: { noteId, bookId, pageNumber, returnUrl, preferredAppId? }
        const data = {
            mode: "linking_to_note",
            noteId: contextPayload.noteId,
            bookId: contextPayload.bookId || "",
            pageNumber: contextPayload.pageNumber || 1,
            noteTitle: contextPayload.noteTitle || "Nota activa",
            returnUrl:
                contextPayload.returnUrl ||
                `../libreria/libreria.html?book=${encodeURIComponent(contextPayload.bookId || "")}&page=${encodeURIComponent(contextPayload.pageNumber || 1)}&openNote=${encodeURIComponent(contextPayload.noteId)}`,
            startedAt: new Date().toISOString()
        };

        sessionStorage.setItem(BRIDGE_DRAFT_KEY, JSON.stringify(data));

        const targetUrl = contextPayload.preferredAppId
            ? `../apps/apps.html?app=${encodeURIComponent(contextPayload.preferredAppId)}&fromNote=1`
            : `../apps/apps.html?fromNote=1`;

        window.location.href = targetUrl;
    }

    /**
     * Lee si el usuario entró a /apps/ mientras estaba editando una nota.
     */
    function getActiveNoteBridgeContext() {
        try {
            const raw = sessionStorage.getItem(BRIDGE_DRAFT_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch (err) {
            return null;
        }
    }

    function clearActiveNoteBridgeContext() {
        sessionStorage.removeItem(BRIDGE_DRAFT_KEY);
    }

    /**
     * Guarda el caso exacto desde cualquier App hacia la Nota vinculada
     * (o crea una nota nueva si el usuario entró directo a la App y pulsó
     * "Guardar caso con nota") y regresa automáticamente a la nota si corresponde.
     */
    function commitAppCaseToNote(userSession, appCaseData) {
        const libStore = window.MCME_LIBRARY_STORE;
        if (!libStore) {
            return { ok: false, message: "No se encontró el almacén de Librería (library-store.js)." };
        }

        const activeCtx = getActiveNoteBridgeContext();

        // Caso A: Venía desde una nota específica en Librería -> Adjunta el caso y regresa a esa nota
        if (activeCtx && activeCtx.noteId) {
            const updated = libStore.attachAppCaseToNote(activeCtx.noteId, {
                linkId: appCaseData.linkId || null,
                appId: appCaseData.appId,
                appName: appCaseData.appName,
                caseTitle: appCaseData.caseTitle,
                summary: appCaseData.summary,
                savedState: appCaseData.savedState
            });

            const returnDestination = activeCtx.returnUrl;
            clearActiveNoteBridgeContext();

            return {
                ok: true,
                redirectUrl: returnDestination,
                note: updated,
                message: "Caso vinculado a tu nota. Regresando a tu lectura..."
            };
        }

        // Caso B: Estaba usando la App de forma libre y pulsó "Guardar caso con nota"
        const standaloneNote = libStore.upsertNoteRealtime(userSession, {
            title: `Caso App: ${appCaseData.caseTitle}`,
            content: appCaseData.noteComment || `Caso clínico generado desde ${appCaseData.appName}.\nResumen: ${appCaseData.summary}`,
            bookTitle: "Notas de Apps Clínicas",
            bookBranch: appCaseData.category || "Clínica",
            pageStart: 1,
            pageEnd: 1,
            linkedApps: [
                {
                    linkId: "applink-" + Date.now(),
                    appId: appCaseData.appId,
                    appName: appCaseData.appName,
                    caseTitle: appCaseData.caseTitle,
                    summary: appCaseData.summary,
                    savedState: appCaseData.savedState,
                    savedAt: new Date().toISOString()
                }
            ]
        });

        return {
            ok: true,
            redirectUrl: null,
            note: standaloneNote,
            message: "Caso guardado con nota en tu Librería."
        };
    }

    /**
     * Construye la URL directa para reabrir una App exactamente en el estado guardado
     * (por ejemplo, exactamente en la araña Loxosceles con los parámetros de ese caso).
     */
    function buildOpenSavedAppCaseUrl(noteId, linkedAppRecord) {
        const encodedState = encodeURIComponent(JSON.stringify(linkedAppRecord.savedState || {}));
        return `../apps/apps.html?app=${encodeURIComponent(linkedAppRecord.appId)}&noteId=${encodeURIComponent(noteId)}&linkId=${encodeURIComponent(linkedAppRecord.linkId)}&state=${encodedState}`;
    }

    window.MCME_APP_BRIDGE = {
        getRegisteredApps,
        startLinkFromNote,
        getActiveNoteBridgeContext,
        clearActiveNoteBridgeContext,
        commitAppCaseToNote,
        buildOpenSavedAppCaseUrl
    };
})();