/* ==========================================================================
   MCME Medical Courses - Controlador de FarmaSim (Vademécum + Largo Plazo)
   Archivo: apps/farmacodinamia/farma.js
   Versión: v1.3.0
   ========================================================================== */

(function initFarmaSimApp() {
  const SESSION_KEY = "mcme_active_session_v1";
  const dataApi = window.MCME_FARMA_DATA;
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
  const teacherTabBtn = document.getElementById("teacherAddDrugTabBtn");
  if (isTeacher && teacherTabBtn) {
    teacherTabBtn.style.display = "inline-flex";
  }

  const toastEl = document.getElementById("farmaToast");
  const totalDrugsBadge = document.getElementById("totalDrugsBadge");
  const filteredDrugsCountLabel = document.getElementById("filteredDrugsCountLabel");
  const drugSearchInput = document.getElementById("drugSearchInput");
  const drugGroupSelect = document.getElementById("drugGroupSelect");
  const drugsCatalogList = document.getElementById("drugsCatalogList");

  const drGroupBadge = document.getElementById("drGroupBadge");
  const drCypBadge = document.getElementById("drCypBadge");
  const drGenericName = document.getElementById("drGenericName");
  const drClassSubtitle = document.getElementById("drClassSubtitle");
  const drMechanismText = document.getElementById("drMechanismText");
  const drStandardDoseText = document.getElementById("drStandardDoseText");
  const drRenalHepaticRuleText = document.getElementById("drRenalHepaticRuleText");
  const drAdverseAndFoodText = document.getElementById("drAdverseAndFoodText");

  const addSelectedToPrescriptionBtn = document.getElementById("addSelectedToPrescriptionBtn");
  const simulateLongitudinalDrugBtn = document.getElementById("simulateLongitudinalDrugBtn");

  const fCalcAge = document.getElementById("fCalcAge");
  const fCalcWeight = document.getElementById("fCalcWeight");
  const fCalcSex = document.getElementById("fCalcSex");
  const fCalcCr = document.getElementById("fCalcCr");
  const fCalcHepatic = document.getElementById("fCalcHepatic");
  const farmaCalcResultBox = document.getElementById("farmaCalcResultBox");

  const rxAddDrugSelect = document.getElementById("rxAddDrugSelect");
  const rxAppendBtn = document.getElementById("rxAppendBtn");
  const rxClearBtn = document.getElementById("rxClearBtn");
  const rxActiveChipsContainer = document.getElementById("rxActiveChipsContainer");
  const rxInteractionsReport = document.getElementById("rxInteractionsReport");

  const longDrugSelect = document.getElementById("longDrugSelect");
  const longRegimenSelect = document.getElementById("longRegimenSelect");
  const longAdherenceSelect = document.getElementById("longAdherenceSelect");
  const longCoDrugSelect = document.getElementById("longCoDrugSelect");
  const runLongitudinalSimBtn = document.getElementById("runLongitudinalSimBtn");
  const longitudinalTimelineMount = document.getElementById("longitudinalTimelineMount");

  const farmaPresetCaseSelect = document.getElementById("farmaPresetCaseSelect");
  const farmaRunCaseBtn = document.getElementById("farmaRunCaseBtn");
  const farmaImportJsonBtn = document.getElementById("farmaImportJsonBtn");
  const farmaImportJsonInput = document.getElementById("farmaImportJsonInput");
  const farmaClinicalSimMount = document.getElementById("farmaClinicalSimMount");

  const teacherDrugForm = document.getElementById("teacherDrugForm");
  const saveFarmaToNoteBtn = document.getElementById("saveFarmaToNoteBtn");

  const activeNoteLinkBanner = document.getElementById("activeNoteLinkBanner");
  const activeNoteLinkDesc = document.getElementById("activeNoteLinkDesc");
  const cancelNoteLinkBridgeBtn = document.getElementById("cancelNoteLinkBridgeBtn");

  let catalog = dataApi ? dataApi.getCatalog() : [];
  let selectedDrug = catalog[0] || null;
  let activePrescriptionIds = ["warfarina", "claritromicina-azitromicina"];
  let activeSimController = null;
  let lastSimSummary = null;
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
    document.querySelectorAll("[data-farma-tab]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-farma-tab") === tabId);
    });
    const map = {
      vademecum: document.getElementById("farmaTabVademecum"),
      interactions: document.getElementById("farmaTabInteractions"),
      longitudinal: document.getElementById("farmaTabLongitudinal"),
      casesim: document.getElementById("farmaTabCaseSim"),
      teacher: document.getElementById("farmaTabTeacher")
    };
    Object.entries(map).forEach(([k, el]) => {
      if (el) el.classList.toggle("is-active", k === tabId);
    });
  }

  document.querySelectorAll("[data-farma-tab]").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.getAttribute("data-farma-tab")));
  });

  function syncBridgeBanner() {
    if (!bridge || !activeNoteLinkBanner) return;
    const ctx = bridge.getActiveNoteBridgeContext();
    if (ctx && ctx.noteId) {
      activeNoteLinkBanner.classList.add("is-visible");
      activeNoteLinkDesc.textContent = `Audita una receta, calcula ajuste renal o simula evolución a 90 días y pulsa "Guardar receta / caso en Nota" para adjuntarlo a "${ctx.noteTitle || "tu nota"}".`;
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
     1. VADEMÉCUM Y CALCULADORA COCKCROFT-GAULT / CHILD-PUGH
     ========================================================================== */
  function computeCockcroftGault(age, weightKg, sex, crMgDl) {
    const raw = ((140 - age) * weightKg) / (72 * Math.max(0.2, crMgDl));
    const adjusted = sex === "F" ? raw * 0.85 : raw;
    return Math.max(2, Math.round(adjusted));
  }

  function renderCatalog() {
    catalog = dataApi.getCatalog();
    if (totalDrugsBadge) totalDrugsBadge.textContent = String(catalog.length);

    const optionsHTML = catalog
      .map((d) => `<option value="${escapeHTML(d.id)}">${escapeHTML(d.name)} (${escapeHTML(d.drugClass)})</option>`)
      .join("");
    if (rxAddDrugSelect) rxAddDrugSelect.innerHTML = optionsHTML;
    if (longDrugSelect) {
      const prev = longDrugSelect.value || (selectedDrug && selectedDrug.id) || "";
      longDrugSelect.innerHTML = optionsHTML;
      if (prev) longDrugSelect.value = prev;
    }

    const q = String((drugSearchInput && drugSearchInput.value) || "").trim().toLowerCase();
    const grp = (drugGroupSelect && drugGroupSelect.value) || "all";

    const filtered = catalog.filter((d) => {
      if (grp !== "all" && d.group !== grp) return false;
      if (!q) return true;
      const hay = `${d.name} ${d.drugClass} ${d.group} ${d.mechanism} ${d.adverseAndFood}`.toLowerCase();
      return hay.includes(q);
    });

    if (filteredDrugsCountLabel) {
      filteredDrugsCountLabel.textContent = `${filtered.length} de ${catalog.length} fármacos`;
    }

    if (!drugsCatalogList) return;
    if (!filtered.length) {
      drugsCatalogList.innerHTML = `<div class="soft-pending-box"><span class="soft-pending-box__note">Sin fármacos coincidentes.</span></div>`;
      return;
    }

    drugsCatalogList.innerHTML = filtered
      .map((d) => {
        const isSel = selectedDrug && selectedDrug.id === d.id;
        return `
          <button type="button" class="farma-item-btn ${isSel ? "is-selected" : ""}" data-select-drug="${escapeHTML(d.id)}">
            <strong style="font-size:0.86rem; color:var(--text-primary);">${escapeHTML(d.name)}</strong>
            <span style="font-size:0.74rem; color:var(--text-accent); font-weight:600;">${escapeHTML(d.drugClass)}</span>
            <span style="font-size:0.7rem; color:var(--text-muted);">${escapeHTML(d.metabolism)}</span>
          </button>
        `;
      })
      .join("");

    drugsCatalogList.querySelectorAll("[data-select-drug]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const found = catalog.find((x) => x.id === btn.getAttribute("data-select-drug"));
        if (found) {
          selectedDrug = found;
          renderCatalog();
          renderSelectedDrug();
          renderRenalCalculator();
        }
      });
    });
  }

  function renderSelectedDrug() {
    if (!selectedDrug) return;
    drGroupBadge.textContent = selectedDrug.group;
    drCypBadge.textContent = selectedDrug.metabolism;
    drGenericName.textContent = selectedDrug.name;
    drClassSubtitle.textContent = selectedDrug.drugClass;
    drMechanismText.textContent = selectedDrug.mechanism;
    drStandardDoseText.textContent = selectedDrug.standardDose;
    drRenalHepaticRuleText.textContent = selectedDrug.renalHepaticRule;
    drAdverseAndFoodText.textContent = selectedDrug.adverseAndFood;
  }

  function renderRenalCalculator() {
    if (!selectedDrug || !farmaCalcResultBox) return;
    const age = Math.max(1, Number(fCalcAge.value || 64));
    const weight = Math.max(3, Number(fCalcWeight.value || 72));
    const sex = fCalcSex.value || "M";
    const cr = Math.max(0.2, Number(fCalcCr.value || 1.4));
    const hepatic = fCalcHepatic.value || "normal";

    const crcl = computeCockcroftGault(age, weight, sex, cr);
    const kdigoStage =
      crcl >= 90
        ? "G1 (Normal ≥90)"
        : crcl >= 60
        ? "G2 (Leve 60–89)"
        : crcl >= 45
        ? "G3a (Moderada 45–59)"
        : crcl >= 30
        ? "G3b (Moderada-severa 30–44)"
        : crcl >= 15
        ? "G4 (Severa 15–29)"
        : "G5 (Falla renal <15 mL/min)";

    const needsStrictRenal = (selectedDrug.tags || []).includes("renal_clear");
    let clinicalAction = "";

    if (crcl < 30 && needsStrictRenal) {
      clinicalAction = `🚨 ALERTA DE ACUMULACIÓN RENAL CRÍTICA (${crcl} mL/min): este fármaco depende de excreción renal directa. Aplica ajuste inmediato: "${selectedDrug.renalHepaticRule}"`;
    } else if (crcl < 50) {
      clinicalAction = `⚠ Depuración moderadamente reducida (${crcl} mL/min): revisa umbral específico — "${selectedDrug.renalHepaticRule}"`;
    } else {
      clinicalAction = `✓ Depuración renal (${crcl} mL/min) compatible con dosificación estándar si no coexisten nefrotóxicos.`;
    }

    const hepaticNote =
      hepatic === "B" || hepatic === "C"
        ? `<p style="font-size:0.81rem; color:#f59e0b; font-weight:700;">⚠ Cirrosis Child-Pugh ${hepatic}: vigilar fármacos dependientes de citocromo (${escapeHTML(selectedDrug.metabolism)}) y riesgo de encefalopatía/sangrado.</p>`
        : "";

    farmaCalcResultBox.innerHTML = `
      <div style="display:flex; flex-direction:column; gap:6px;">
        <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px;">
          <strong>Depuración Cockcroft-Gault: <span style="color:var(--text-accent); font-size:1.02rem;">${crcl} mL/min</span></strong>
          <span class="case-chip">Estadio: ${escapeHTML(kdigoStage)}</span>
        </div>
        <p style="font-size:0.84rem;">${escapeHTML(clinicalAction)}</p>
        ${hepaticNote}
        <p style="font-size:0.8rem; color:var(--text-secondary);"><strong>Meta terapéutica longitudinal:</strong> ${escapeHTML(selectedDrug.biomarkerTarget)}</p>
      </div>
    `;
  }

  [drugSearchInput, drugGroupSelect].forEach((el) => {
    if (!el) return;
    el.addEventListener("input", renderCatalog);
    el.addEventListener("change", renderCatalog);
  });

  [fCalcAge, fCalcWeight, fCalcSex, fCalcCr, fCalcHepatic].forEach((el) => {
    if (!el) return;
    el.addEventListener("input", renderRenalCalculator);
    el.addEventListener("change", renderRenalCalculator);
  });

  /* ==========================================================================
     2. CONSTRUCTOR DE RECETA Y AUDITORÍA DE INTERACCIONES
     ========================================================================== */
  function renderPrescriptionAndInteractions() {
    if (!rxActiveChipsContainer || !rxInteractionsReport || !dataApi) return;
    const drugObjs = activePrescriptionIds
      .map((id) => catalog.find((d) => d.id === id))
      .filter(Boolean);

    if (!drugObjs.length) {
      rxActiveChipsContainer.innerHTML = `<span style="font-size:0.83rem; color:var(--text-muted);">No hay medicamentos activos en la receta.</span>`;
      rxInteractionsReport.innerHTML = "";
      return;
    }

    rxActiveChipsContainer.innerHTML = drugObjs
      .map(
        (d) => `
          <span class="farma-rx-chip">
            💊 ${escapeHTML(d.name)}
            <button type="button" data-remove-rx="${escapeHTML(d.id)}" title="Quitar">✕</button>
          </span>
        `
      )
      .join("");

    rxActiveChipsContainer.querySelectorAll("[data-remove-rx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const rmId = btn.getAttribute("data-remove-rx");
        activePrescriptionIds = activePrescriptionIds.filter((id) => id !== rmId);
        renderPrescriptionAndInteractions();
      });
    });

    if (drugObjs.length < 2) {
      rxInteractionsReport.innerHTML = `
        <div class="farma-alert-card farma-alert-card--safe">
          <strong>Agrega al menos un segundo medicamento</strong> para auditar interacciones cruzadas.
        </div>
      `;
      return;
    }

    const alerts = dataApi.evaluatePrescriptionInteractions(drugObjs);
    if (!alerts.length) {
      rxInteractionsReport.innerHTML = `
        <div class="farma-alert-card farma-alert-card--safe">
          <strong>✓ Sin interacciones mayores críticas detectadas entre los ${drugObjs.length} fármacos seleccionados.</strong>
          <p style="margin-top:4px; color:var(--text-secondary);">Verifica ajuste renal/hepático individual y relación con alimentos.</p>
        </div>
      `;
      return;
    }

    rxInteractionsReport.innerHTML = alerts
      .map(
        (al) => `
          <article class="farma-alert-card farma-alert-card--${al.severity}">
            <span style="font-size:0.73rem; font-weight:800; text-transform:uppercase; color:var(--text-accent);">
              ${escapeHTML(al.pairLabel)}
            </span>
            <h4 style="font-size:0.95rem; font-weight:800; margin-top:3px;">${escapeHTML(al.title)}</h4>
            <p style="margin-top:5px;">${escapeHTML(al.detail)}</p>
          </article>
        `
      )
      .join("");
  }

  if (addSelectedToPrescriptionBtn) {
    addSelectedToPrescriptionBtn.addEventListener("click", () => {
      if (!selectedDrug) return;
      if (!activePrescriptionIds.includes(selectedDrug.id)) {
        activePrescriptionIds.push(selectedDrug.id);
      }
      renderPrescriptionAndInteractions();
      switchTab("interactions");
      showToast("info", `"${selectedDrug.name}" añadido al auditor de interacciones.`);
    });
  }

  if (simulateLongitudinalDrugBtn) {
    simulateLongitudinalDrugBtn.addEventListener("click", () => {
      if (selectedDrug && longDrugSelect) {
        longDrugSelect.value = selectedDrug.id;
      }
      renderLongitudinalSimulation();
      switchTab("longitudinal");
    });
  }

  if (rxAppendBtn) {
    rxAppendBtn.addEventListener("click", () => {
      const val = rxAddDrugSelect.value;
      if (val && !activePrescriptionIds.includes(val)) {
        activePrescriptionIds.push(val);
        renderPrescriptionAndInteractions();
      }
    });
  }

  if (rxClearBtn) {
    rxClearBtn.addEventListener("click", () => {
      activePrescriptionIds = [];
      renderPrescriptionAndInteractions();
    });
  }

  /* ==========================================================================
     3. SIMULADOR DE PROGRESIÓN LONGITUDINAL (DÍAS 0, 7, 30 Y 90)
     ========================================================================== */
  function renderLongitudinalSimulation() {
    if (!longitudinalTimelineMount) return;
    const drugId = (longDrugSelect && longDrugSelect.value) || (selectedDrug && selectedDrug.id);
    const drug = catalog.find((d) => d.id === drugId) || catalog[0];
    if (!drug) return;

    const regimen = longRegimenSelect ? longRegimenSelect.value : "optimal";
    const adherence = longAdherenceSelect ? longAdherenceSelect.value : "high";
    const coDrug = longCoDrugSelect ? longCoDrugSelect.value : "none";

    const day0 = {
      day: "Día 0 · Inicio de Receta",
      title: `Prescripción de ${drug.name}`,
      body: `Se establece pauta inicial buscando ${drug.biomarkerTarget}. Indicación clave: ${drug.standardDose}`
    };

    let day7 = {
      day: "Día 7 · Estado Estacionario",
      title: "✓ Equilibrio Plasmático Inicial",
      body: `Se alcanzan niveles estables tras 4–5 vidas medias. Revisión temprana de tolerancia, presión arterial, creatinina o electrolitos según clase.`
    };

    if (coDrug === "cyp_inhibitor" && ((drug.tags || []).includes("cyp3a4_sub") || (drug.tags || []).includes("cyp2c9_sub") || (drug.tags || []).includes("pgp_sub"))) {
      day7 = {
        day: "Día 7 · Acumulación Farmacocinética",
        title: "🚨 Toxicidad Aguda por Inhibidor CYP/P-gp",
        body: `El inhibidor enzimático agregado dispara las concentraciones de ${drug.name} generando sangrado, rabdomiólisis o neuro/cardiotoxicidad temprana.`
      };
    } else if (coDrug === "nsaid" && ((drug.tags || []).includes("nephro_raas") || (drug.tags || []).includes("bleed") || (drug.tags || []).includes("lithium"))) {
      day7 = {
        day: "Día 7 · Antagonismo por AINE",
        title: "⚠ Caída de TFG / Riesgo Hemorrágico",
        body: `El consumo concomitante de AINE cierra arteriola aferente renal, retiene sodio/litio y multiplica riesgo ulceroso gastrointestinal.`
      };
    } else if (coDrug === "potassium_sparing" && (drug.tags || []).includes("hyperkalemia")) {
      day7 = {
        day: "Día 7 · Retención de Potasio",
        title: "🚨 Hiperkalemia Sintomática (>5.8 mEq/L)",
        body: `La suma de ${drug.name} con ahorrador/suplemento de potasio frena excreción cortical de K+ requiriendo ajuste urgente.`
      };
    } else if (regimen === "supratherapeutic") {
      day7 = {
        day: "Día 7 · Sobredosificación",
        title: "⚠ Efectos Adversos Dosis-Dependientes",
        body: `La falta de ajuste a la depuración renal/hepática produce acumulación plasmática con intolerancia clínica.`
      };
    }

    let day30 = {
      day: "Día 30 · Evaluación y Titulación",
      title: "✓ Respuesta Clínica Intermedia",
      body: `Buena tolerancia mensual. Se consolida titulación escalonada vigilando perfil de seguridad: ${drug.adverseAndFood.slice(0, 100)}...`
    };

    if (adherence === "abrupt_stop") {
      day30 = {
        day: "Día 30 · Abandono Unilateral",
        title: "✕ Efecto Rebote / Recaída Clínica",
        body: `El paciente suspende bruscamente ${drug.name} al día 30: reaparece descontrol basal (rebote adrenérgico, trombótico, hiperglucémico o infeccioso).`
      };
    } else if (adherence === "irregular") {
      day30 = {
        day: "Día 30 · Apego Subóptimo",
        title: "⚠ Fluctuaciones Plasmáticas (Valles Bajos)",
        body: `Olvidar 3–4 dosis semanales impide sostener ventana terapéutica; persisten síntomas intermitentes o resistencia.`
      };
    } else if (regimen === "subtherapeutic") {
      day30 = {
        day: "Día 30 · Inercia Terapéutica",
        title: "⚠ Falla para Alcanzar Meta",
        body: `El fármaco es bien tolerado pero la dosis quedó por debajo del umbral eficaz sin titularse oportunamente.`
      };
    }

    let day90 = {
      day: "Día 90 · Desenlace a Largo Plazo",
      title: `🏆 Meta Alcanzada: ${drug.biomarkerTarget}`,
      body: `Con dosis ajustada a función orgánica, alta adherencia y ausencia de interacciones adversas, el paciente logra control sostenido y protección de órgano blanco a los 3 meses.`
    };

    if (adherence !== "high" || regimen !== "optimal" || (coDrug !== "none" && day7.title.includes("🚨"))) {
      day90 = {
        day: "Día 90 · Desenlace Complicado",
        title: "⚠ Reingreso / Necesidad de Rediseño Terapéutico",
        body: `A los 90 días se evidencia falta de control del biomarcador (${drug.biomarkerTarget}) o toxicidad acumulativa prevenible. Requiere conciliación medicamentosa, ajuste por TFG y educación de apego.`
      };
    }

    const milestones = [day0, day7, day30, day90];
    longitudinalTimelineMount.innerHTML = milestones
      .map(
        (m) => `
          <article class="farma-milestone-card med-entry-card">
            <span class="farma-milestone-card__day">${escapeHTML(m.day)}</span>
            <strong style="font-size:0.92rem; color:var(--text-primary);">${escapeHTML(m.title)}</strong>
            <p style="color:var(--text-secondary);">${escapeHTML(m.body)}</p>
          </article>
        `
      )
      .join("");
  }

  if (runLongitudinalSimBtn) {
    runLongitudinalSimBtn.addEventListener("click", renderLongitudinalSimulation);
  }

  /* ==========================================================================
     4. SIMULADOR CRONOMETRADO DE PRESCRIPCIÓN Y CASOS COMUNITARIOS
     ========================================================================== */
  function buildFarmaScenario(drug) {
    return {
      id: "farma-sim-" + drug.id,
      targetAppId: "farmacodinamia",
      title: `Prescripción Segura y Seguimiento: ${drug.name}`,
      specialty: `Farmacología · ${drug.group}`,
      difficulty: "Intermedio",
      patient: {
        name: "Paciente Polifarmacia Ambulatorio/Hospital",
        age: 68,
        sex: "Femenino",
        weightKg: 64,
        allergies: "Negadas",
        comorbidities: "TFG estimada 38 mL/min (ERC G3b) y comorbilidad crónica",
        exposureSite: `Indicación terapéutica de ${drug.name}`,
        arrivalTime: "Consulta de Control -> Seguimiento a 90 días"
      },
      clinicalSummary: `Paciente de 68 años (64 kg, Cr 1.5 mg/dL, CrCl ~36 mL/min) requiere manejo con ${drug.name} (${drug.drugClass}).`,
      scenarioConfig: {
        timeLimitSec: 45,
        initialVitals: { hr: 84, sbp: 138, dbp: 82, rr: 18, spo2: 97, temp: 36.7, gcs: 15 },
        steps: [
          {
            id: "fstep-1",
            clockLabel: "Día 0 — Ajuste Renal/Hepático y Prescripción Inicial",
            timeLimitSec: 45,
            narrative: `Con CrCl calculada de ~36 mL/min, revisas la farmacocinética de ${drug.name} (${drug.metabolism}). ¿Qué pauta indicas en la receta?`,
            options: [
              {
                id: "f1-opt",
                label: `Aplicar regla específica de ajuste orgánico ("${drug.renalHepaticRule.slice(0, 130)}") y educar sobre alimentos/alertas`,
                quality: "optimal",
                feedback: "Prescripción individualizada óptima que previene acumulación tóxica o falla terapéutica.",
                vitalsDelta: { hr: -4, sbp: -8, dbp: -4, rr: -1, spo2: 1, temp: 0 },
                nextStepId: "fstep-2"
              },
              {
                id: "f1-sub",
                label: "Indicar una cuarta parte arbitraria de la dosis sin revisar si requiere ajuste renal real",
                quality: "suboptimal",
                feedback: "Infradosificar fármacos de metabolismo hepático o sin ajuste renal deja desprotegido al paciente.",
                vitalsDelta: { hr: 6, sbp: 8, dbp: 4, rr: 1, spo2: 0, temp: 0 },
                nextStepId: "fstep-2"
              },
              {
                id: "f1-crit",
                label: `Recetar dosis máximas ignorando función renal/hepática y omitiendo precauciones: ${drug.adverseAndFood.slice(0, 100)}`,
                quality: "critical",
                feedback: `Error de medicación grave: ${drug.renalHepaticRule} · ${drug.adverseAndFood}`,
                vitalsDelta: { hr: 18, sbp: -18, dbp: -10, rr: 4, spo2: -2, temp: 0.2 },
                nextStepId: "fstep-2"
              }
            ]
          },
          {
            id: "fstep-2",
            clockLabel: "Día 30 a Día 90 — Conciliación de Interacciones y Meta Crónica",
            timeLimitSec: 40,
            narrative: `En la visita del Día 30 el paciente consulta por un dolor agudo o infección intercurrente. ¿Cómo aseguras llegar a la meta del Día 90 (${drug.biomarkerTarget})?`,
            options: [
              {
                id: "f2-opt",
                label: `Auditar citocromo/QTc/función renal antes de agregar cualquier co-medicación, evitar automedicación con AINEs y verificar ${drug.biomarkerTarget}`,
                quality: "optimal",
                feedback: "Excelente farmacovigilancia longitudinal: garantizas eficacia sostenida y cero hospitalizaciones por reacciones adversas.",
                vitalsDelta: { hr: -4, sbp: -4, dbp: -2, rr: 0, spo2: 0, temp: 0 },
                nextStepId: null
              },
              {
                id: "f2-crit",
                label: "Autorizar libremente AINEs, macrólidos o suplementos sin revisar interacciones cruzadas",
                quality: "critical",
                feedback: "La polifarmacia no conciliada es una de las primeras causas de ingreso urgente prevenible en adultos mayores.",
                vitalsDelta: { hr: 14, sbp: 16, dbp: 10, rr: 3, spo2: -2, temp: 0 },
                nextStepId: null
              }
            ]
          }
        ]
      }
    };
  }

  function populateFarmaCasesDropdown() {
    if (!farmaPresetCaseSelect) return;
    const comm = caseLibrary ? caseLibrary.getAllCases({ targetAppId: "farmacodinamia" }) : [];
    const commHTML = comm
      .map((c) => `<option value="comm:${escapeHTML(c.id)}">🌟 [Comunidad] ${escapeHTML(c.title)}</option>`)
      .join("");
    const drugHTML = catalog
      .map((d, idx) => `<option value="drug:${escapeHTML(d.id)}">Caso #${idx + 1}: Prescripción y seguimiento de ${escapeHTML(d.name)}</option>`)
      .join("");
    farmaPresetCaseSelect.innerHTML = `${commHTML}${drugHTML}`;
  }

  function mountFarmaClinicalSim(caseObj) {
    if (!simEngine || !farmaClinicalSimMount) return;
    if (activeSimController) activeSimController.destroy();
    activeSimController = simEngine.mount(farmaClinicalSimMount, caseObj, {
      onComplete(s) {
        lastSimSummary = s;
      },
      onSaveToNote(s) {
        lastSimSummary = s;
        saveStateToNote();
      }
    });
  }

  if (farmaRunCaseBtn) {
    farmaRunCaseBtn.addEventListener("click", () => {
      const val = farmaPresetCaseSelect.value || "";
      if (val.startsWith("comm:") && caseLibrary) {
        const c = caseLibrary.getCaseById(val.replace("comm:", ""));
        if (c) mountFarmaClinicalSim(c);
      } else if (val.startsWith("drug:")) {
        const d = catalog.find((x) => x.id === val.replace("drug:", ""));
        if (d) mountFarmaClinicalSim(buildFarmaScenario(d));
      }
    });
  }

  if (farmaImportJsonBtn && farmaImportJsonInput && caseLibrary) {
    farmaImportJsonBtn.addEventListener("click", () => farmaImportJsonInput.click());
    farmaImportJsonInput.addEventListener("change", () => {
      const file = farmaImportJsonInput.files && farmaImportJsonInput.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        const res = caseLibrary.importCaseFromJsonText(String(e.target.result || ""), session);
        farmaImportJsonInput.value = "";
        if (!res.ok) {
          showToast("error", res.message);
          return;
        }
        populateFarmaCasesDropdown();
        mountFarmaClinicalSim(res.caseItem);
        showToast("success", `Pre-caso "${res.caseItem.title}" importado y listo.`);
      };
      reader.readAsText(file);
    });
  }

  /* ==========================================================================
     5. ALTA DOCENTE Y PUENTE CON NOTAS DE LIBRERÍA
     ========================================================================== */
  if (teacherDrugForm && dataApi) {
    teacherDrugForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const payload = {
        name: document.getElementById("tdName").value,
        drugClass: document.getElementById("tdClass").value,
        group: document.getElementById("tdGroup").value,
        tagsRaw: document.getElementById("tdRiskTags").value,
        mechanism: document.getElementById("tdMech").value,
        standardDose: document.getElementById("tdDose").value,
        renalHepaticRule: document.getElementById("tdRenal").value,
        adverseAndFood: document.getElementById("tdAdverse").value
      };

      if (!payload.name || !payload.mechanism || !payload.standardDose || !payload.renalHepaticRule) {
        showToast("error", "Completa todos los campos farmacológicos obligatorios.");
        return;
      }

      const res = dataApi.addTeacherDrug(session, payload);
      if (!res.ok) {
        showToast("error", res.message);
        return;
      }

      teacherDrugForm.reset();
      catalog = dataApi.getCatalog();
      selectedDrug = res.drug;
      renderCatalog();
      renderSelectedDrug();
      renderRenalCalculator();
      populateFarmaCasesDropdown();
      switchTab("vademecum");
      showToast("success", `Fármaco "${res.drug.name}" agregado a FarmaSim.`);
    });
  }

  function saveStateToNote() {
    if (!bridge || !selectedDrug) return;
    const crcl = computeCockcroftGault(
      Number(fCalcAge.value || 64),
      Number(fCalcWeight.value || 72),
      fCalcSex.value || "M",
      Number(fCalcCr.value || 1.4)
    );

    const savedState = {
      drugId: selectedDrug.id,
      age: Number(fCalcAge.value || 64),
      weightKg: Number(fCalcWeight.value || 72),
      sex: fCalcSex.value || "M",
      crMgDl: Number(fCalcCr.value || 1.4),
      hepatic: fCalcHepatic.value || "normal",
      activePrescriptionIds: [...activePrescriptionIds],
      simSummary: lastSimSummary
    };

    const summary = lastSimSummary
      ? `${selectedDrug.name} · Simulación completada (${lastSimSummary.score10}/10) · CrCl ${crcl} mL/min`
      : `${selectedDrug.name} (CrCl ${crcl} mL/min) · Meta: ${selectedDrug.biomarkerTarget}`;

    const res = bridge.commitAppCaseToNote(session, {
      linkId: editingLinkId,
      appId: "farmacodinamia",
      appName: "FarmaSim — Calculadora, Interacciones y Evolución Longitudinal",
      category: "Farmacología Clínica",
      caseTitle: `${selectedDrug.name} (CrCl ${crcl} mL/min)`,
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

  if (saveFarmaToNoteBtn) {
    saveFarmaToNoteBtn.addEventListener("click", saveStateToNote);
  }

  function restoreInitialState() {
    const params = new URLSearchParams(window.location.search);
    if (params.get("linkId")) editingLinkId = params.get("linkId");

    if (params.get("state")) {
      try {
        const st = JSON.parse(params.get("state"));
        const found = catalog.find((d) => d.id === st.drugId);
        if (found) selectedDrug = found;
        if (st.age) fCalcAge.value = String(st.age);
        if (st.weightKg) fCalcWeight.value = String(st.weightKg);
        if (st.sex) fCalcSex.value = st.sex;
        if (st.crMgDl) fCalcCr.value = String(st.crMgDl);
        if (st.hepatic) fCalcHepatic.value = st.hepatic;
        if (Array.isArray(st.activePrescriptionIds)) {
          activePrescriptionIds = st.activePrescriptionIds;
        }
      } catch (err) {
        console.warn("No se pudo restaurar state en FarmaSim", err);
      }
    }

    const staged = caseLibrary ? caseLibrary.consumeStagedCase("farmacodinamia") : null;
    const precaseId = params.get("precaseId");
    const handoff = staged || (precaseId && caseLibrary ? caseLibrary.getCaseById(precaseId) : null);

    renderCatalog();
    renderSelectedDrug();
    renderRenalCalculator();
    renderPrescriptionAndInteractions();
    renderLongitudinalSimulation();
    populateFarmaCasesDropdown();

    if (handoff) {
      mountFarmaClinicalSim(handoff);
      switchTab("casesim");
    } else if (selectedDrug) {
      mountFarmaClinicalSim(buildFarmaScenario(selectedDrug));
    }
  }

  syncBridgeBanner();
  restoreInitialState();
})();