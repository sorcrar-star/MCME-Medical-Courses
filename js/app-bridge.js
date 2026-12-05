/* ==========================================================================
   MCME Medical Courses - Puente Universal Desacoplado (Notas <-> Apps <-> Casos)
   Archivo: js/app-bridge.js
   Versión: v1.3.0
   Propósito: Conectar Librería (Notas), la Biblioteca Comunitaria de Casos y
              las 5 Apps Médicas independientes en sus propias carpetas HTML
              sin dependencias cruzadas y con compatibilidad hacia atrás.
   ========================================================================== */

(function initAppBridge() {
  const BRIDGE_DRAFT_KEY = "mcme_app_bridge_active_context_v1";

  function getRootPrefix() {
    if (window.__MCME_ROOT_PREFIX__) return window.__MCME_ROOT_PREFIX__;
    const explicit = document.body && document.body.getAttribute("data-root-prefix");
    if (explicit) return explicit;
    const scriptEl = document.querySelector('script[src*="js/app-bridge.js"]');
    if (scriptEl) {
      const src = scriptEl.getAttribute("src") || "";
      if (src.startsWith("../../")) return "../../";
    }
    return "../";
  }

  const LEGACY_APP_ID_MAP = {
    "toxicologia-3d": "biotox-3d",
    "guia-antidotos": "codex-antidotos",
    "casos-clinicos": "casos-clinicos",
    "modelos-humanos": "atlas-anatomico",
    "vademecum-farma": "farmacodinamia"
  };

  const REGISTERED_APPS = [
    {
      id: "biotox-3d",
      legacyIds: ["toxicologia-3d"],
      name: "BioTox 3D — Atlas y Simulador de Toxinología",
      shortName: "BioTox 3D",
      icon: "🕷️",
      category: "Toxicología y Urgencias",
      badge: "100+ Especies · Visor 3D + Simulador",
      folder: "apps/biotox-3d/index.html",
      description:
        "Modelos 3D interactivos de 100+ especies venenosas, origen geográfico, fisiopatología del veneno, faboterápicos, alta docente y casos cronometrados con ramas."
    },
    {
      id: "codex-antidotos",
      legacyIds: ["guia-antidotos"],
      name: "Codex Antídotos — Enciclopedia y Simulador Toxicológico",
      shortName: "Codex Antídotos",
      icon: "🧪",
      category: "Toxicología Farmacológica",
      badge: "100+ Antídotos · Dosis + Simulación",
      folder: "apps/codex-antidotos/index.html",
      description:
        "Enciclopedia de 100+ antídotos y quelantes: composición, indicaciones, contraindicaciones, relación con alimentos/bebidas, calculadora posológica y simulador clínico."
    },
    {
      id: "casos-clinicos",
      legacyIds: ["casos-clinicos"],
      name: "MCME Clinical Sim — Enciclopedia de Casos y Diagnósticos",
      shortName: "Clinical Sim 300+",
      icon: "🩺",
      category: "Medicina Interna y Urgencias",
      badge: "300+ Casos · Decisiones en Vivo",
      folder: "apps/casos-clinicos/index.html",
      description:
        "Catálogo educativo de 300+ casos clínicos reales multiespecialidad con monitor fisiológico, pausas con límite de tiempo y desenlaces ramificados según conducta médica."
    },
    {
      id: "atlas-anatomico",
      legacyIds: ["modelos-humanos"],
      name: "Atlas Anatómico Interactivo y Correlación Quirúrgica",
      shortName: "Atlas Anatómico",
      icon: "🫀",
      category: "Anatomía Clínica y Quirúrgica",
      badge: "Capas Interactivas · Abordajes",
      folder: "apps/atlas-anatomico/index.html",
      description:
        "Exploración por sistemas y planos anatómicos, irrigación, inervación, puntos de abordaje invasivo, síndromes compresivos y simulación de correlación anatomoclínica."
    },
    {
      id: "farmacodinamia",
      legacyIds: ["vademecum-farma"],
      name: "FarmaSim — Calculadora, Interacciones y Evolución Longitudinal",
      shortName: "FarmaSim",
      icon: "💊",
      category: "Farmacología Clínica",
      badge: "Vademécum · Seguimiento a Largo Plazo",
      folder: "apps/farmacodinamia/index.html",
      description:
        "Cálculo de dosis adulto/pediátrico/renal/hepático, matriz de interacciones CYP450/QT y simulador longitudinal (7, 30 y 90 días) de evolución del paciente con recetas."
    }
  ];

  function normalizeAppId(appId) {
    const clean = String(appId || "").trim();
    return LEGACY_APP_ID_MAP[clean] || clean || "biotox-3d";
  }

  function getAppById(appId) {
    const targetId = normalizeAppId(appId);
    return REGISTERED_APPS.find((a) => a.id === targetId) || REGISTERED_APPS[0];
  }

  function getRegisteredApps() {
    const prefix = getRootPrefix();
    return REGISTERED_APPS.map((app) => ({
      ...app,
      url: `${prefix}${app.folder}`
    }));
  }

  function buildAppUrl(appId, queryParams) {
    const prefix = getRootPrefix();
    const app = getAppById(appId);
    const qs = new URLSearchParams();
    if (queryParams && typeof queryParams === "object") {
      Object.entries(queryParams).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== "") {
          qs.set(k, String(v));
        }
      });
    }
    const queryStr = qs.toString();
    return `${prefix}${app.folder}${queryStr ? `?${queryStr}` : ""}`;
  }

  function normalizeReturnUrl(rawUrl, bookId, pageNumber, noteId) {
    const prefix = getRootPrefix();
    if (!rawUrl) {
      return `${prefix}libreria/libreria.html?book=${encodeURIComponent(bookId || "")}&page=${encodeURIComponent(pageNumber || 1)}${noteId ? `&openNote=${encodeURIComponent(noteId)}` : ""}`;
    }
    if (rawUrl.startsWith("../") && prefix === "../../") {
      return "../" + rawUrl;
    }
    if (rawUrl.startsWith("../../") && prefix === "../") {
      return rawUrl.replace("../../", "../");
    }
    return rawUrl;
  }

  function startLinkFromNote(contextPayload) {
    const prefix = getRootPrefix();
    const preferred = contextPayload.preferredAppId ? normalizeAppId(contextPayload.preferredAppId) : "";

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

    if (preferred) {
      window.location.href = buildAppUrl(preferred, { fromNote: "1" });
      return;
    }
    window.location.href = `${prefix}apps/apps.html?fromNote=1`;
  }

  function getActiveNoteBridgeContext() {
    try {
      const raw = sessionStorage.getItem(BRIDGE_DRAFT_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed) return null;
      parsed.resolvedReturnUrl = normalizeReturnUrl(
        parsed.returnUrl,
        parsed.bookId,
        parsed.pageNumber,
        parsed.noteId
      );
      return parsed;
    } catch (err) {
      return null;
    }
  }

  function clearActiveNoteBridgeContext() {
    sessionStorage.removeItem(BRIDGE_DRAFT_KEY);
  }

  function commitAppCaseToNote(userSession, appCaseData) {
    const libStore = window.MCME_LIBRARY_STORE;
    if (!libStore) {
      return { ok: false, message: "No se encontró el almacén de Librería (library-store.js)." };
    }

    const canonicalId = normalizeAppId(appCaseData.appId);
    const appMeta = getAppById(canonicalId);
    const activeCtx = getActiveNoteBridgeContext();

    if (activeCtx && activeCtx.noteId) {
      const updated = libStore.attachAppCaseToNote(activeCtx.noteId, {
        linkId: appCaseData.linkId || null,
        appId: canonicalId,
        appName: appCaseData.appName || appMeta.name,
        caseTitle: appCaseData.caseTitle,
        summary: appCaseData.summary,
        savedState: appCaseData.savedState
      });

      const returnDestination = activeCtx.resolvedReturnUrl;
      clearActiveNoteBridgeContext();

      return {
        ok: true,
        redirectUrl: returnDestination,
        note: updated,
        message: "Caso clínico vinculado a tu nota. Regresando a tu lectura..."
      };
    }

    const standaloneNote = libStore.upsertNoteRealtime(userSession, {
      title: `Caso App: ${appCaseData.caseTitle}`,
      content:
        appCaseData.noteComment ||
        `Caso clínico generado desde ${appCaseData.appName || appMeta.name}.\nResumen: ${appCaseData.summary}`,
      bookTitle: "Notas de Apps Clínicas",
      bookBranch: appCaseData.category || appMeta.category || "Clínica",
      pageStart: 1,
      pageEnd: 1,
      linkedApps: [
        {
          linkId: "applink-" + Date.now(),
          appId: canonicalId,
          appName: appCaseData.appName || appMeta.name,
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

  function buildOpenSavedAppCaseUrl(noteId, linkedAppRecord) {
    const canonicalId = normalizeAppId(linkedAppRecord.appId);
    return buildAppUrl(canonicalId, {
      noteId: noteId || "",
      linkId: linkedAppRecord.linkId || "",
      state: JSON.stringify(linkedAppRecord.savedState || {})
    });
  }

  window.MCME_APP_BRIDGE = {
    normalizeAppId,
    getAppById,
    getRegisteredApps,
    buildAppUrl,
    startLinkFromNote,
    getActiveNoteBridgeContext,
    clearActiveNoteBridgeContext,
    commitAppCaseToNote,
    buildOpenSavedAppCaseUrl
  };
})();