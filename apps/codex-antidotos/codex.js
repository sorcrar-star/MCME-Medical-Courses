/* ==========================================================================
   MCME Medical Courses - Controlador de Codex Antídotos (Enciclopedia + Sim)
   Archivo: apps/codex-antidotos/codex.js
   Versión: v1.3.0
   ========================================================================== */

(function initCodexAntidotesApp() {
  const SESSION_KEY = "mcme_active_session_v1";
  const dataApi = window.MCME_CODEX_DATA;
  const bridge = window.MCME_APP_BRIDGE;
  const caseLibrary = window.MCME_CASE_LIBRARY;
  const simEngine = window.MCME_CLINICAL_SIM;

  function getSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      return null;
    }
  }

  const session = getSession();
  if (!session) {
    window.location.replace("../../login/login.html");
    return;
  }

  const isTeacher = session.role === "teacher";
  const teacherTabBtn = document.getElementById("teacherAddAntidoteTabBtn");
  if (isTeacher && teacherTabBtn) {
    teacherTabBtn.style.display = "inline-flex";
  }

  const toastEl = document.getElementById("codexToast");
  const totalAntidotesCountLabel = document.getElementById("totalAntidotesCountLabel");
  const filteredAntidotesCountLabel = document.getElementById("filteredAntidotesCountLabel");
  const antidoteSearchInput = document.getElementById("antidoteSearchInput");
  const antidoteCategorySelect = document.getElementById("antidoteCategorySelect");
  const antidotesCatalogList = document.getElementById("antidotesCatalogList");

  const antCategoryBadge = document.getElementById("antCategoryBadge");
  const antRouteBadge = document.getElementById("antRouteBadge");
  const antGenericName = document.getElementById("antGenericName");
  const antTradeAndAtc = document.getElementById("antTradeAndAtc");
  const antTargetToxins = document.getElementById("antTargetToxins");
  const antCompositionMech = document.getElementById("antCompositionMech");
  const antRecommendedDose = document.getElementById("antRecommendedDose");
  const antIndications = document.getElementById("antIndications");
  const antContraindications = document.getElementById("antContraindications");
  const antFoodRules = document.getElementById("antFoodRules");
  const antDrinkRules = document.getElementById("antDrinkRules");

  const cCalcWeight = document.getElementById("cCalcWeight");
  const cCalcAge = document.getElementById("cCalcAge");
  const cCalcSeverity = document.getElementById("cCalcSeverity");
  const cCalcRenal = document.getElementById("cCalcRenal");
  const codexCalcResultBox = document.getElementById("codexCalcResultBox");

  const goToDoseSimBtn = document.getElementById("goToDoseSimBtn");
  const goToClinicalSimBtn = document.getElementById("goToClinicalSimBtn");

  const simPatientWeight = document.getElementById("simPatientWeight");
  const simPatientAge = document.getElementById("simPatientAge");
  const simChosenDoseMg = document.getElementById("simChosenDoseMg");
  const simDoseUnitLabel = document.getElementById("simDoseUnitLabel");
  const simFoodState = document.getElementById("simFoodState");
  const simTargetRefHint = document.getElementById("simTargetRefHint");
  const runDoseOutcomeSimBtn = document.getElementById("runDoseOutcomeSimBtn");
  const doseSimOutcomeStage = document.getElementById("doseSimOutcomeStage");

  const codexPresetCaseSelect = document.getElementById("codexPresetCaseSelect");
  const loadSelectedCodexCaseBtn = document.getElementById("loadSelectedCodexCaseBtn");
  const codexImportCaseBtn = document.getElementById("codexImportCaseBtn");
  const codexImportCaseInput = document.getElementById("codexImportCaseInput");
  const codexClinicalSimMount = document.getElementById("codexClinicalSimMount");

  const teacherAntidoteForm = document.getElementById("teacherAntidoteForm");
  const saveCodexToNoteBtn = document.getElementById("saveCodexToNoteBtn");

  const activeNoteLinkBanner = document.getElementById("activeNoteLinkBanner");
  const activeNoteLinkDesc = document.getElementById("activeNoteLinkDesc");
  const cancelNoteLinkBridgeBtn = document.getElementById("cancelNoteLinkBridgeBtn");

  let catalog = dataApi ? dataApi.getCatalog() : [];
  let selectedAntidote = catalog[0] || null;
  let activeSimController = null;
  let lastSimSummary = null;
  let lastDoseSimText = "";
  let editingLinkId = null;
  let toastTimer = null;

  function escapeHTML(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(type, msg) {
    if (!toastEl) return;
    toastEl.className = `alert-banner is-visible alert-banner--${type}`;
    toastEl.textContent = msg;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.className = "alert-banner";
    }, 4200);
  }

  function switchTab(tabId) {
    document.querySelectorAll("[data-codex-tab]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-codex-tab") === tabId);
    });
    const panels = {
      encyclopedia: document.getElementById("codexTabEncyclopedia"),
      dosesim: document.getElementById("codexTabDoseSim"),
      clinicalsim: document.getElementById("codexTabClinicalSim"),
      teacher: document.getElementById("codexTabTeacher")
    };
    Object.entries(panels).forEach(([k, el]) => {
      if (el) el.classList.toggle("is-active", k === tabId);
    });
  }

  document.querySelectorAll("[data-codex-tab]").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.getAttribute("data-codex-tab")));
  });

  function syncBridgeBanner() {
    if (!bridge || !activeNoteLinkBanner) return;
    const ctx = bridge.getActiveNoteBridgeContext();
    if (ctx && ctx.noteId) {
      activeNoteLinkBanner.classList.add("is-visible");
      activeNoteLinkDesc.textContent = `Calcula una dosis o ejecuta un escenario en Codex Antídotos y pulsa "Guardar antídoto / caso en Nota" para vincularlo a "${ctx.noteTitle || "tu nota"}".`;
    } else {
      activeNoteLinkBanner.classList.remove("is-visible");
    }
  }

  if (cancelNoteLinkBridgeBtn && bridge) {
    cancelNoteLinkBridgeBtn.addEventListener("click", () => {
      const ctx = bridge.getActiveNoteBridgeContext();
      const back = (ctx && ctx.resolvedReturnUrl) || "../../libreria/libreria.html";
      bridge.clearActiveNoteBridgeContext();
      window.location.href = back;
    });
  }

  /* ==========================================================================
     1. CÁLCULO MATEMÁTICO POSOLÓGICO INDIVIDUALIZADO
     ========================================================================== */
  function calculateReferenceDose(ant, weightKg, severity) {
    const c = ant.calc || { doseNum: 10, unit: "mg_fixed", maxSingle: 0, diluent: "SSN 0.9%" };
    let factor = 1;
    if (severity === "mild") factor = 0.75;
    if (severity === "severe") factor = 1.25;

    let optimalDose = 0;
    let displayUnit = "mg";

    if (c.unit === "mg/kg") {
      optimalDose = c.doseNum * weightKg * (c.doseNum >= 100 ? 1 : factor);
      displayUnit = "mg";
    } else if (c.unit === "mcg/kg") {
      optimalDose = c.doseNum * weightKg * factor;
      displayUnit = "mcg";
    } else if (c.unit === "ml/kg") {
      optimalDose = c.doseNum * weightKg;
      displayUnit = "mL";
    } else if (c.unit === "vials") {
      optimalDose = Math.max(1, Math.round(c.doseNum * factor));
      displayUnit = "vial(es)";
    } else {
      optimalDose = c.doseNum * (c.doseNum <= 2 ? factor : 1);
      displayUnit = "mg";
    }

    if (c.maxSingle > 0 && optimalDose > c.maxSingle) {
      optimalDose = c.maxSingle;
    }

    optimalDose = Number(optimalDose.toFixed(2));
    return {
      optimalDose,
      displayUnit,
      diluent: c.diluent || "SSN 0.9%"
    };
  }

  /* ==========================================================================
     2. CATÁLOGO DE 102+ ANTÍDOTOS, FICHA Y CALCULADORA
     ========================================================================== */
  function renderCatalog() {
    catalog = dataApi.getCatalog();
    if (totalAntidotesCountLabel) {
      totalAntidotesCountLabel.textContent = String(catalog.length);
    }

    const q = String((antidoteSearchInput && antidoteSearchInput.value) || "").trim().toLowerCase();
    const cat = (antidoteCategorySelect && antidoteCategorySelect.value) || "all";

    const filtered = catalog.filter((a) => {
      if (cat !== "all" && a.category !== cat) return false;
      if (!q) return true;
      const text = `${a.genericName} ${a.tradeAndAtc} ${a.targetToxins} ${a.compositionMech} ${a.indications}`.toLowerCase();
      return text.includes(q);
    });

    if (filteredAntidotesCountLabel) {
      filteredAntidotesCountLabel.textContent = `${filtered.length} de ${catalog.length} antídotos`;
    }

    if (!antidotesCatalogList) return;
    if (!filtered.length) {
      antidotesCatalogList.innerHTML = `<div class="soft-pending-box"><span class="soft-pending-box__note">Sin antídotos coincidentes para esta búsqueda.</span></div>`;
      return;
    }

    antidotesCatalogList.innerHTML = filtered
      .map((a) => {
        const isSel = selectedAntidote && selectedAntidote.id === a.id;
        return `
          <button type="button" class="codex-item-btn ${isSel ? "is-selected" : ""}" data-select-antidote="${escapeHTML(a.id)}">
            <strong style="font-size:0.86rem; color:var(--text-primary);">${escapeHTML(a.genericName)}</strong>
            <span style="font-size:0.74rem; color:var(--text-accent); font-weight:600;">Neutraliza: ${escapeHTML(a.targetToxins.slice(0, 62))}${a.targetToxins.length > 62 ? "..." : ""}</span>
            <span style="font-size:0.7rem; color:var(--text-muted);">${escapeHTML(a.route)} · ${escapeHTML(a.category)}</span>
          </button>
        `;
      })
      .join("");

    antidotesCatalogList.querySelectorAll("[data-select-antidote]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const found = catalog.find((item) => item.id === btn.getAttribute("data-select-antidote"));
        if (found) {
          selectedAntidote = found;
          renderCatalog();
          renderSelectedAntidote();
          renderCalculator();
          syncDoseSimulatorDefaults();
        }
      });
    });
  }

  function renderSelectedAntidote() {
    if (!selectedAntidote) return;
    antCategoryBadge.textContent = selectedAntidote.category;
    antRouteBadge.textContent = `Vía: ${selectedAntidote.route}`;
    antGenericName.textContent = selectedAntidote.genericName;
    antTradeAndAtc.textContent = selectedAntidote.tradeAndAtc;
    antTargetToxins.textContent = selectedAntidote.targetToxins;
    antCompositionMech.textContent = selectedAntidote.compositionMech;
    antRecommendedDose.textContent = selectedAntidote.doseText;
    antIndications.textContent = selectedAntidote.indications;
    antContraindications.textContent = selectedAntidote.contraindications;
    antFoodRules.textContent = selectedAntidote.foodRules;
    antDrinkRules.textContent = selectedAntidote.drinkRules;
  }

  function renderCalculator() {
    if (!selectedAntidote || !codexCalcResultBox) return;
    const weight = Math.max(2, Number(cCalcWeight.value || 70));
    const age = Math.max(0, Number(cCalcAge.value || 35));
    const severity = cCalcSeverity.value || "moderate";
    const renal = cCalcRenal.value || "normal";

    const ref = calculateReferenceDose(selectedAntidote, weight, severity);
    let renalAlert = "✓ Función renal compatible con pauta estándar de carga inicial.";

    if (renal === "failure") {
      renalAlert =
        "⚠ Falla renal / Anuria (<15 mL/min): la dosis de CARGA vital de emergencia se mantiene para neutralizar el tóxico agudo, pero vigila acumulación del complejo quelado (ej. EDTA, deferoxamina, tiosulfato, magnesio) y coordina hemodiálisis conjunta.";
    } else if (renal === "impaired") {
      renalAlert =
        "ℹ TFG disminuida (15–59 mL/min): administra carga de rescate íntegra y ajusta intervalos de mantenimiento según depuración.";
    }

    const pedNote =
      age < 12
        ? `<p style="font-size:0.8rem; color:var(--text-secondary);">👶 <strong>Ajuste pediátrico (${age} años, ${weight} kg):</strong> verifica concentración pediátrica y recuerda que en faboterápicos la neutralización depende de la masa de veneno y no se reduce por bajo peso.</p>`
        : "";

    codexCalcResultBox.innerHTML = `
      <div style="display:flex; flex-direction:column; gap:6px;">
        <strong>Cálculo Individualizado — ${escapeHTML(selectedAntidote.genericName)}:</strong>
        <p style="font-size:1rem; color:var(--text-accent); font-weight:800;">
          Dosis inicial calculada: ${ref.optimalDose} ${escapeHTML(ref.displayUnit)} · Preparación: ${escapeHTML(ref.diluent)}
        </p>
        <p style="font-size:0.83rem;"><strong>Pauta completa de referencia:</strong> ${escapeHTML(selectedAntidote.doseText)}</p>
        ${pedNote}
        <p style="font-size:0.81rem; font-weight:700;">${escapeHTML(renalAlert)}</p>
      </div>
    `;
  }

  [antidoteSearchInput, antidoteCategorySelect].forEach((el) => {
    if (!el) return;
    el.addEventListener("input", renderCatalog);
    el.addEventListener("change", renderCatalog);
  });

  [cCalcWeight, cCalcAge, cCalcSeverity, cCalcRenal].forEach((el) => {
    if (!el) return;
    el.addEventListener("input", renderCalculator);
    el.addEventListener("change", renderCalculator);
  });

  /* ==========================================================================
     3. SIMULADOR INTERACTIVO DE DOSIS Y DESENLACES POR PACIENTE
     ========================================================================== */
  function syncDoseSimulatorDefaults() {
    if (!selectedAntidote) return;
    const w = Math.max(3, Number(simPatientWeight.value || 68));
    const ref = calculateReferenceDose(selectedAntidote, w, "moderate");
    if (simDoseUnitLabel) simDoseUnitLabel.textContent = ref.displayUnit;
    if (simChosenDoseMg) simChosenDoseMg.value = String(ref.optimalDose);
    if (simTargetRefHint) {
      simTargetRefHint.textContent = `Agente activo: ${selectedAntidote.genericName} (neutraliza: ${selectedAntidote.targetToxins.slice(0, 70)}). Modifica la dosis o las bebidas/alimentos para probar distintos desenlaces.`;
    }
    if (doseSimOutcomeStage) doseSimOutcomeStage.style.display = "none";
  }

  if (simPatientWeight) {
    simPatientWeight.addEventListener("change", syncDoseSimulatorDefaults);
  }

  if (runDoseOutcomeSimBtn) {
    runDoseOutcomeSimBtn.addEventListener("click", () => {
      if (!selectedAntidote || !doseSimOutcomeStage) return;
      const w = Math.max(3, Number(simPatientWeight.value || 68));
      const age = Math.max(0, Number(simPatientAge.value || 29));
      const given = Math.max(0, Number(simChosenDoseMg.value || 0));
      const food = simFoodState.value;

      const ref = calculateReferenceDose(selectedAntidote, w, "moderate");
      const ratio = ref.optimalDose > 0 ? given / ref.optimalDose : 1;

      let statusBadge = "";
      let borderColor = "";
      let physiologicalNarrative = "";
      let foodInteractionAlert = "";

      if (ratio < 0.65) {
        statusBadge = "⚠ ESCENARIO DE INFRADOSIFICACIÓN — Neutralización Incompleta y Rebote Tóxico";
        borderColor = "rgba(245, 158, 11, 0.55)";
        physiologicalNarrative = `Administraste ${given} ${ref.displayUnit}, cifra inferior al requerimiento calculado (~${ref.optimalDose} ${ref.displayUnit}) para un paciente de ${w} kg (${age} años). El tóxico libre (${selectedAntidote.targetToxins.split(",")[0]}) supera estequiométricamente al antídoto: a los 45–90 minutos persiste daño celular y progresión hemodinámica/orgánica.`;
      } else if (ratio <= 1.38) {
        statusBadge = "✓ ESCENARIO TERAPÉUTICO ÓPTIMO — Reversión Fisiopatológica Controlada";
        borderColor = "rgba(16, 185, 129, 0.55)";
        physiologicalNarrative = `La dosis administrada (${given} ${ref.displayUnit} en ${ref.diluent}) se sitúa dentro de la ventana terapéutica ideal (~${ref.optimalDose} ${ref.displayUnit}). Se bloquea eficazmente el mecanismo tóxico (${selectedAntidote.compositionMech.slice(0, 145)}...) estabilizando signos vitales sin toxicidad intrínseca del antídoto.`;
      } else {
        statusBadge = "✕ ESCENARIO DE SOBREDOSIS IATROGÉNICA — Toxicidad Propia del Antídoto";
        borderColor = "rgba(239, 68, 68, 0.6)";
        physiologicalNarrative = `Administraste ${given} ${ref.displayUnit} (${(ratio * 100).toFixed(0)}% respecto al objetivo de ${ref.optimalDose} ${ref.displayUnit}). En urgencias toxicológicas exceder el techo del antídoto desencadena efectos adversos graves descritos en su perfil de seguridad: ${selectedAntidote.contraindications}`;
      }

      if (food === "alcohol_present") {
        foodInteractionAlert = `🍷 Interacción crítica con alcohol detectada: salvo cuando el etanol es el propio antídoto en metanol/etilenglicol sin fomepizol, el alcohol agrava depresión respiratoria, bloquea gluconeogénesis hepática e intensifica hepatotoxicidad. Regla oficial: ${selectedAntidote.drinkRules}`;
      } else if (food === "heavy_meal_dairy") {
        foodInteractionAlert = `🥛 Interacción con alimentos/lácteos evaluada: revisa el impacto directo en biodisponibilidad/adsorción para este agente — "${selectedAntidote.foodRules}"`;
      } else {
        foodInteractionAlert = `✓ Condición de ayuno y diluyente (${ref.diluent}) alineada con protocolo seguro: "${selectedAntidote.drinkRules}"`;
      }

      lastDoseSimText = `${selectedAntidote.genericName}: ${given} ${ref.displayUnit} en paciente de ${w} kg -> ${statusBadge}`;
      doseSimOutcomeStage.style.display = "flex";
      doseSimOutcomeStage.style.borderColor = borderColor;
      doseSimOutcomeStage.innerHTML = `
        <strong style="font-size:0.96rem;">${escapeHTML(statusBadge)}</strong>
        <p>${escapeHTML(physiologicalNarrative)}</p>
        <div class="clinical-result-box" style="margin-top:4px;">
          <strong>Evaluación de Alimentos, Bebidas y Vehículo:</strong>
          <p style="margin-top:4px;">${escapeHTML(foodInteractionAlert)}</p>
        </div>
      `;
    });
  }

  /* ==========================================================================
     4. GENERADOR DE LOS 102+ CASOS PRECARGADOS CRONOMETRADOS CON RAMAS
     ========================================================================== */
  function buildScenarioFromAntidote(ant) {
    const ref70 = calculateReferenceDose(ant, 70, "moderate");
    return {
      id: "codex-auto-" + ant.id,
      targetAppId: "codex-antidotos",
      title: `Urgencia Toxicológica: ${ant.targetToxins.split(",")[0]} — Manejo con ${ant.genericName}`,
      specialty: ant.category,
      difficulty: "Intermedio",
      patient: {
        name: "Paciente C. R. P.",
        age: 33,
        sex: "Femenino",
        weightKg: 70,
        allergies: "Negadas",
        comorbidities: "Sin antecedentes",
        exposureSite: `Exposición aguda a ${ant.targetToxins.split(",")[0]}`,
        arrivalTime: "20:10 h (Ingreso a Sala de Choque)"
      },
      clinicalSummary: `Paciente de 33 años (70 kg) ingresa con cuadro compatible con toxicidad aguda por ${ant.targetToxins}. Se plantea uso de ${ant.genericName} (${ant.tradeAndAtc}).`,
      scenarioConfig: {
        timeLimitSec: 45,
        initialVitals: { hr: 114, sbp: 98, dbp: 62, rr: 22, spo2: 94, temp: 37.1, gcs: 14 },
        steps: [
          {
            id: "cstep-1",
            clockLabel: "T+00:00 — Indicación y pauta inicial del antídoto",
            timeLimitSec: 45,
            narrative: `Confirmas criterio clínico para indicar ${ant.genericName} (${ant.indications.slice(0, 150)}). En esta paciente de 70 kg, ¿cuál es la pauta y vía correctas?`,
            options: [
              {
                id: "c1-opt",
                label: `Administrar ${ant.genericName} por vía ${ant.route} (~${ref70.optimalDose} ${ref70.displayUnit} en ${ref70.diluent}) siguiendo pauta: ${ant.doseText.slice(0, 125)}`,
                quality: "optimal",
                feedback: `Óptimo: neutralizas el mecanismo tóxico (${ant.compositionMech.slice(0, 140)}) respetando vía y velocidad seguras.`,
                vitalsDelta: { hr: -14, sbp: 14, dbp: 8, rr: -3, spo2: 3, temp: -0.1 },
                nextStepId: "cstep-2"
              },
              {
                id: "c1-sub",
                label: `Administrar apenas el 20% de la dosis recomendada sin diluyente adecuado y diferir monitoreo por 6 horas`,
                quality: "suboptimal",
                feedback: "Infradosificación peligrosa: persiste fracción tóxica activa circulante con deterioro progresivo.",
                vitalsDelta: { hr: 10, sbp: -8, dbp: -5, rr: 3, spo2: -2, temp: 0.2 },
                nextStepId: "cstep-2"
              },
              {
                id: "c1-crit",
                label: `Ignorar contraindicaciones críticas o administrar bolo masivo no diluido omitiendo: ${ant.contraindications.slice(0, 110)}`,
                quality: "critical",
                feedback: `Riesgo vital iatrogénico: ${ant.contraindications}`,
                vitalsDelta: { hr: 24, sbp: -22, dbp: -14, rr: 6, spo2: -5, temp: 0.4 },
                nextStepId: "cstep-2"
              }
            ]
          },
          {
            id: "cstep-2",
            clockLabel: "T+01:30 — Compatibilidad con alimentos, bebidas y vigilancia",
            timeLimitSec: 40,
            narrative: `La paciente estabiliza signos iniciales y el familiar pregunta si puede darle alimentos, leche o bebidas, además de qué cuidados de dilución/hidratación mantener.`,
            options: [
              {
                id: "c2-opt",
                label: `Aplicar estrictamente indicación alimentaria ("${ant.foodRules.slice(0, 105)}") y de bebidas/dilución ("${ant.drinkRules.slice(0, 105)}")`,
                quality: "optimal",
                feedback: "Excelente dominio farmacológico integral: evitas pérdida de eficacia, broncoaspiración o precipitación intravenosa.",
                vitalsDelta: { hr: -8, sbp: 6, dbp: 4, rr: -1, spo2: 1, temp: -0.1 },
                nextStepId: null
              },
              {
                id: "c2-crit",
                label: "Permitir ingesta libre sin verificar estado neurológico ni interacciones con lácteos/alcohol/diluyentes",
                quality: "critical",
                feedback: `Conducta insegura: ${ant.foodRules} · ${ant.drinkRules}`,
                vitalsDelta: { hr: 14, sbp: -12, dbp: -8, rr: 4, spo2: -3, temp: 0.2 },
                nextStepId: null
              }
            ]
          }
        ]
      }
    };
  }

  function populatePresetCasesDropdown() {
    if (!codexPresetCaseSelect) return;
    const communityCases = caseLibrary ? caseLibrary.getAllCases({ targetAppId: "codex-antidotos" }) : [];
    const commOptions = communityCases
      .map(
        (c) =>
          `<option value="comm:${escapeHTML(c.id)}">🌟 [Comunidad] ${escapeHTML(c.title)} (${escapeHTML(c.authorName)})</option>`
      )
      .join("");

    const antOptions = catalog
      .map(
        (a, idx) =>
          `<option value="ant:${escapeHTML(a.id)}">Caso #${idx + 1}: ${escapeHTML(a.genericName)} vs ${escapeHTML(a.targetToxins.slice(0, 58))}</option>`
      )
      .join("");

    codexPresetCaseSelect.innerHTML = `${commOptions}${antOptions}`;
  }

  function mountClinicalCase(caseObj) {
    if (!simEngine || !codexClinicalSimMount) return;
    if (activeSimController) activeSimController.destroy();
    activeSimController = simEngine.mount(codexClinicalSimMount, caseObj, {
      onComplete(summary) {
        lastSimSummary = summary;
      },
      onSaveToNote(summary) {
        lastSimSummary = summary;
        saveStateToNote();
      }
    });
  }

  if (loadSelectedCodexCaseBtn) {
    loadSelectedCodexCaseBtn.addEventListener("click", () => {
      const val = codexPresetCaseSelect.value || "";
      if (val.startsWith("comm:") && caseLibrary) {
        const c = caseLibrary.getCaseById(val.replace("comm:", ""));
        if (c) mountClinicalCase(c);
      } else if (val.startsWith("ant:")) {
        const ant = catalog.find((a) => a.id === val.replace("ant:", ""));
        if (ant) {
          selectedAntidote = ant;
          renderCatalog();
          renderSelectedAntidote();
          renderCalculator();
          syncDoseSimulatorDefaults();
          mountClinicalCase(buildScenarioFromAntidote(ant));
        }
      }
    });
  }

  if (goToDoseSimBtn) {
    goToDoseSimBtn.addEventListener("click", () => {
      syncDoseSimulatorDefaults();
      switchTab("dosesim");
    });
  }

  if (goToClinicalSimBtn) {
    goToClinicalSimBtn.addEventListener("click", () => {
      if (!selectedAntidote) return;
      if (codexPresetCaseSelect) codexPresetCaseSelect.value = `ant:${selectedAntidote.id}`;
      mountClinicalCase(buildScenarioFromAntidote(selectedAntidote));
      switchTab("clinicalsim");
    });
  }

  if (codexImportCaseBtn && codexImportCaseInput && caseLibrary) {
    codexImportCaseBtn.addEventListener("click", () => codexImportCaseInput.click());
    codexImportCaseInput.addEventListener("change", () => {
      const file = codexImportCaseInput.files && codexImportCaseInput.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        const res = caseLibrary.importCaseFromJsonText(String(e.target.result || ""), session);
        codexImportCaseInput.value = "";
        if (!res.ok) {
          showToast("error", res.message);
          return;
        }
        populatePresetCasesDropdown();
        mountClinicalCase(res.caseItem);
        showToast("success", `Caso "${res.caseItem.title}" importado y cargado.`);
      };
      reader.readAsText(file);
    });
  }

  /* ==========================================================================
     5. ALTA DOCENTE DE NUEVO ANTÍDOTO
     ========================================================================== */
  if (teacherAntidoteForm && dataApi) {
    teacherAntidoteForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const payload = {
        genericName: document.getElementById("taGeneric").value,
        tradeAndAtc: document.getElementById("taTrade").value,
        category: document.getElementById("taCategory").value,
        targetToxins: document.getElementById("taToxins").value,
        route: document.getElementById("taRoute").value,
        doseNum: document.getElementById("taDoseNum").value,
        unit: document.getElementById("taUnit").value,
        maxSingle: document.getElementById("taMaxSingle").value,
        compositionMech: document.getElementById("taComposition").value,
        doseText: document.getElementById("taDoseText").value,
        indications: document.getElementById("taIndications").value,
        contraindications: document.getElementById("taContra").value,
        foodRules: document.getElementById("taFood").value,
        drinkRules: document.getElementById("taDrinks").value
      };

      if (!payload.genericName || !payload.targetToxins || !payload.compositionMech || !payload.doseText) {
        showToast("error", "Completa los datos farmacológicos obligatorios del antídoto.");
        return;
      }

      const res = dataApi.addTeacherAntidote(session, payload);
      if (!res.ok) {
        showToast("error", res.message);
        return;
      }

      teacherAntidoteForm.reset();
      catalog = dataApi.getCatalog();
      selectedAntidote = res.antidote;
      renderCatalog();
      renderSelectedAntidote();
      renderCalculator();
      syncDoseSimulatorDefaults();
      populatePresetCasesDropdown();
      switchTab("encyclopedia");
      showToast("success", `Antídoto "${res.antidote.genericName}" agregado al Codex.`);
    });
  }

  /* ==========================================================================
     6. GUARDADO Y RESTAURACIÓN EN NOTAS DE LIBRERÍA (APP-BRIDGE)
     ========================================================================== */
  function saveStateToNote() {
    if (!bridge || !selectedAntidote) return;
    const w = Number(cCalcWeight.value || 70);
    const ref = calculateReferenceDose(selectedAntidote, w, cCalcSeverity.value || "moderate");

    const savedState = {
      antidoteId: selectedAntidote.id,
      weightKg: w,
      ageYears: Number(cCalcAge.value || 35),
      severity: cCalcSeverity.value || "moderate",
      renal: cCalcRenal.value || "normal",
      lastDoseSimText,
      simSummary: lastSimSummary
    };

    const summary = lastSimSummary
      ? `${selectedAntidote.genericName} · Escenario completado (${lastSimSummary.score10}/10)`
      : `${selectedAntidote.genericName} (${ref.optimalDose} ${ref.displayUnit} para ${w} kg) · Neutraliza: ${selectedAntidote.targetToxins.slice(0, 60)}`;

    const res = bridge.commitAppCaseToNote(session, {
      linkId: editingLinkId,
      appId: "codex-antidotos",
      appName: "Codex Antídotos — Enciclopedia y Simulador Toxicológico",
      category: "Toxicología Farmacológica",
      caseTitle: `${selectedAntidote.genericName} (${w} kg)`,
      summary,
      savedState
    });

    if (!res.ok) {
      showToast("error", res.message);
      return;
    }

    showToast("success", res.message);
    if (res.redirectUrl) {
      setTimeout(() => {
        window.location.href = res.redirectUrl;
      }, 650);
    }
  }

  if (saveCodexToNoteBtn) {
    saveCodexToNoteBtn.addEventListener("click", saveStateToNote);
  }

  function restoreInitialContext() {
    const params = new URLSearchParams(window.location.search);
    if (params.get("linkId")) editingLinkId = params.get("linkId");

    if (params.get("state")) {
      try {
        const st = JSON.parse(params.get("state"));
        const targetId = st.antidoteId || st.antidote || "";
        const found = catalog.find((a) => a.id === targetId || a.id.includes(targetId));
        if (found) selectedAntidote = found;
        if (st.weightKg) cCalcWeight.value = String(st.weightKg);
        if (st.ageYears) cCalcAge.value = String(st.ageYears);
        if (st.severity) cCalcSeverity.value = st.severity;
        if (st.renal) cCalcRenal.value = st.renal;
      } catch (err) {
        console.warn("No se pudo restaurar state en Codex Antídotos", err);
      }
    }

    const staged = caseLibrary ? caseLibrary.consumeStagedCase("codex-antidotos") : null;
    const precaseId = params.get("precaseId");
    const handoffCase = staged || (precaseId && caseLibrary ? caseLibrary.getCaseById(precaseId) : null);

    renderCatalog();
    renderSelectedAntidote();
    renderCalculator();
    syncDoseSimulatorDefaults();
    populatePresetCasesDropdown();

    if (handoffCase) {
      if (handoffCase.appPreset && handoffCase.appPreset.antidoteId) {
        const found = catalog.find((a) => a.id === handoffCase.appPreset.antidoteId);
        if (found) {
          selectedAntidote = found;
          renderCatalog();
          renderSelectedAntidote();
          renderCalculator();
          syncDoseSimulatorDefaults();
        }
      }
      mountClinicalCase(handoffCase);
      switchTab("clinicalsim");
    } else if (selectedAntidote) {
      mountClinicalCase(buildScenarioFromAntidote(selectedAntidote));
    }
  }

  syncBridgeBanner();
  restoreInitialContext();
})();