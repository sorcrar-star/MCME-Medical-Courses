/* ==========================================================================
   MCME Medical Courses - Controlador de BioTox 3D (Toxinología y Simulador)
   Archivo: apps/biotox-3d/biotox.js
   Versión: v1.3.0
   ========================================================================== */

(function initBiotoxApp() {
  const SESSION_KEY = "mcme_active_session_v1";
  const dbApi = window.MCME_BIOTOX_DATA;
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
  const teacherTabBtn = document.getElementById("teacherAddSpeciesTabBtn");
  if (isTeacher && teacherTabBtn) {
    teacherTabBtn.style.display = "inline-flex";
  }

  const toastEl = document.getElementById("biotoxToast");
  const totalSpeciesCountLabel = document.getElementById("totalSpeciesCountLabel");
  const filteredSpeciesCountLabel = document.getElementById("filteredSpeciesCountLabel");
  const speciesSearchInput = document.getElementById("speciesSearchInput");
  const speciesGroupSelect = document.getElementById("speciesGroupSelect");
  const speciesCatalogList = document.getElementById("speciesCatalogList");

  const spBadgeGroup = document.getElementById("spBadgeGroup");
  const spCommonName = document.getElementById("spCommonName");
  const spScientificName = document.getElementById("spScientificName");
  const spDangerBadge = document.getElementById("spDangerBadge");
  const spOriginZones = document.getElementById("spOriginZones");
  const spBiteSites = document.getElementById("spBiteSites");
  const spMechanism = document.getElementById("spMechanism");
  const spTimeline = document.getElementById("spTimeline");
  const spAntidoteAndAction = document.getElementById("spAntidoteAndAction");
  const spContraindications = document.getElementById("spContraindications");

  const viewport3D = document.getElementById("biotoxViewport3D");
  const modelRig = document.getElementById("biotoxModelRig");
  const anglesReadout = document.getElementById("biotoxAnglesReadout");
  const zoomRange = document.getElementById("biotoxZoomRange");
  const toggleAnatomyHotspotsBtn = document.getElementById("toggleAnatomyHotspotsBtn");
  const reset3DViewBtn = document.getElementById("reset3DViewBtn");

  const calcWeightKg = document.getElementById("calcWeightKg");
  const calcAgeYears = document.getElementById("calcAgeYears");
  const calcHoursElapsed = document.getElementById("calcHoursElapsed");
  const calcSeverityGrade = document.getElementById("calcSeverityGrade");
  const biotoxCalcOutput = document.getElementById("biotoxCalcOutput");

  const biotoxSimulatorMount = document.getElementById("biotoxSimulatorMount");
  const launchQuickSimFromSpeciesBtn = document.getElementById("launchQuickSimFromSpeciesBtn");
  const regenerateSpeciesScenarioBtn = document.getElementById("regenerateSpeciesScenarioBtn");

  const biotoxCommunityCasesList = document.getElementById("biotoxCommunityCasesList");
  const biotoxImportJsonBtn = document.getElementById("biotoxImportJsonBtn");
  const biotoxImportJsonInput = document.getElementById("biotoxImportJsonInput");
  const qcSpeciesSelect = document.getElementById("qcSpeciesSelect");
  const biotoxQuickCaseForm = document.getElementById("biotoxQuickCaseForm");
  const teacherSpeciesForm = document.getElementById("teacherSpeciesForm");
  const saveBiotoxToNoteBtn = document.getElementById("saveBiotoxToNoteBtn");

  const activeNoteLinkBanner = document.getElementById("activeNoteLinkBanner");
  const activeNoteLinkDesc = document.getElementById("activeNoteLinkDesc");
  const cancelNoteLinkBridgeBtn = document.getElementById("cancelNoteLinkBridgeBtn");

  let catalog = dbApi ? dbApi.getCatalog() : [];
  let selectedSpecies = catalog[0] || null;
  let rotX = 16;
  let rotY = -22;
  let zoomPct = 100;
  let showHotspots = true;
  let activeSimController = null;
  let activeCasePayload = null;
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
    document.querySelectorAll("[data-biotox-tab]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-biotox-tab") === tabId);
    });
    const map = {
      atlas: document.getElementById("biotoxTabAtlas"),
      simulator: document.getElementById("biotoxTabSimulator"),
      precase: document.getElementById("biotoxTabPrecase"),
      teacher: document.getElementById("biotoxTabTeacher")
    };
    Object.entries(map).forEach(([k, el]) => {
      if (el) el.classList.toggle("is-active", k === tabId);
    });
  }

  document.querySelectorAll("[data-biotox-tab]").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.getAttribute("data-biotox-tab")));
  });

  // Sincronización con puente de Notas
  function syncBridgeUI() {
    if (!bridge || !activeNoteLinkBanner) return;
    const ctx = bridge.getActiveNoteBridgeContext();
    if (ctx && ctx.noteId) {
      activeNoteLinkBanner.classList.add("is-visible");
      activeNoteLinkDesc.textContent = `Configura una especie o completa una simulación y pulsa "Guardar caso en Nota" para adjuntarlo a "${ctx.noteTitle || "tu apunte"}".`;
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
     1. MOTOR DE MODELOS 3D MULTICAPA POR ARQUETIPO TAXONÓMICO
     ========================================================================== */
  function get3DModelMarkup(species) {
    const arch = species.archetype || "viper";
    const models = {
      viper: {
        hotspot: "Colmillos solenoglifos móviles + glándula de Duvernoy",
        svg: `<svg width="260" height="190" viewBox="0 0 260 190" fill="none">
          <path d="M36 146 C60 112, 128 164, 168 118 C196 86, 148 56, 186 44" stroke="#a16207" stroke-width="22" stroke-linecap="round"/>
          <path d="M36 146 C60 112, 128 164, 168 118 C196 86, 148 56, 186 44" stroke="#eab308" stroke-width="12" stroke-dasharray="10 12" stroke-linecap="round"/>
          <polygon points="175,34 222,42 195,66" fill="#ca8a04" stroke="#fef08a" stroke-width="2.5"/>
          <path d="M210 52 L216 68 M217 50 L223 65" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
          <circle cx="198" cy="43" r="3.2" fill="#ef4444"/>
        </svg>`
      },
      elapid: {
        hotspot: "Colmillos proteroglifos fijos anteriores + neurotoxinas",
        svg: `<svg width="260" height="190" viewBox="0 0 260 190" fill="none">
          <path d="M44 152 C88 148, 120 126, 130 82 C136 52, 152 34, 178 36" stroke="#dc2626" stroke-width="18" stroke-linecap="round"/>
          <path d="M44 152 C88 148, 120 126, 130 82 C136 52, 152 34, 178 36" stroke="#111827" stroke-width="18" stroke-dasharray="16 20" stroke-linecap="round"/>
          <ellipse cx="140" cy="68" rx="28" ry="18" transform="rotate(-24 140 68)" fill="#ef4444" fill-opacity="0.38" stroke="#facc15" stroke-width="2"/>
          <ellipse cx="182" cy="38" rx="18" ry="11" fill="#111827" stroke="#facc15" stroke-width="2"/>
          <circle cx="188" cy="35" r="3" fill="#38bdf8"/>
        </svg>`
      },
      spider: {
        hotspot: "Quelíceros inoculadores + cefalotórax anterior",
        svg: `<svg width="250" height="190" viewBox="0 0 250 190" fill="none">
          <ellipse cx="125" cy="116" rx="28" ry="36" fill="#7c2d12" stroke="#fb923c" stroke-width="2.5"/>
          <circle cx="125" cy="68" r="19" fill="#9a3412" stroke="#fdba74" stroke-width="2.2"/>
          <path d="M125 53 L119 71 L131 71 Z" fill="#431407"/>
          <path d="M106 62 Q64 22 34 36 M106 70 Q54 62 24 88 M108 78 Q60 112 36 144 M114 84 Q78 146 58 172" stroke="#fb923c" stroke-width="4.5" stroke-linecap="round"/>
          <path d="M144 62 Q186 22 216 36 M144 70 Q196 62 226 88 M142 78 Q190 112 214 144 M136 84 Q172 146 192 172" stroke="#fb923c" stroke-width="4.5" stroke-linecap="round"/>
          <path d="M118 49 L115 39 M132 49 L135 39" stroke="#f8fafc" stroke-width="3" stroke-linecap="round"/>
        </svg>`
      },
      scorpion: {
        hotspot: "Telson caudal con aguijón y par de glándulas venenosas",
        svg: `<svg width="260" height="190" viewBox="0 0 260 190" fill="none">
          <ellipse cx="118" cy="112" rx="34" ry="18" fill="#b45309" stroke="#fbbf24" stroke-width="2.4"/>
          <path d="M150 110 C188 106, 206 76, 188 48 C176 30, 152 30, 144 42" stroke="#d97706" stroke-width="12" stroke-linecap="round"/>
          <path d="M144 42 L132 52" stroke="#ef4444" stroke-width="4.5" stroke-linecap="round"/>
          <path d="M86 104 Q56 80 48 60 M86 120 Q56 142 48 160" stroke="#fbbf24" stroke-width="5" stroke-linecap="round"/>
          <circle cx="44" cy="54" r="9" stroke="#fcd34d" stroke-width="3"/>
          <circle cx="44" cy="166" r="9" stroke="#fcd34d" stroke-width="3"/>
        </svg>`
      },
      jellyfish: {
        hotspot: "Tentáculos cargados de millones de cnidocitos / nematocistos",
        svg: `<svg width="240" height="190" viewBox="0 0 240 190" fill="none">
          <path d="M68 84 C68 38, 172 38, 172 84 Z" fill="rgba(56,189,248,0.34)" stroke="#38bdf8" stroke-width="3"/>
          <ellipse cx="120" cy="84" rx="52" ry="11" fill="rgba(125,211,252,0.28)" stroke="#7dd3fc" stroke-width="2"/>
          <path d="M84 92 Q74 132 88 172 M106 94 Q118 136 102 176 M132 94 Q120 136 138 176 M154 92 Q166 132 150 172" stroke="#22d3ee" stroke-width="3.2" stroke-linecap="round"/>
        </svg>`
      },
      fish: {
        hotspot: "Espinas dorsales acanaladas con tejido glandular termolábil",
        svg: `<svg width="260" height="190" viewBox="0 0 260 190" fill="none">
          <ellipse cx="132" cy="108" rx="58" ry="30" fill="#7f1d1d" stroke="#f87171" stroke-width="2.5"/>
          <polygon points="188,108 224,84 220,132" fill="#991b1b" stroke="#fca5a5" stroke-width="2"/>
          <path d="M92 82 L84 44 M112 78 L108 38 M132 78 L134 40 M152 82 L160 48" stroke="#fef08a" stroke-width="4" stroke-linecap="round"/>
          <circle cx="94" cy="102" r="4" fill="#38bdf8"/>
        </svg>`
      },
      insect: {
        hotspot: "Aguijón / forcípulas / cerdas urticantes inoculadoras",
        svg: `<svg width="250" height="190" viewBox="0 0 250 190" fill="none">
          <ellipse cx="152" cy="112" rx="34" ry="20" fill="#ca8a04" stroke="#1e293b" stroke-width="4"/>
          <circle cx="102" cy="106" r="16" fill="#1e293b" stroke="#facc15" stroke-width="2.5"/>
          <circle cx="74" cy="104" r="11" fill="#0f172a" stroke="#facc15" stroke-width="2"/>
          <ellipse cx="112" cy="72" rx="28" ry="12" transform="rotate(-25 112 72)" fill="rgba(186,230,253,0.4)" stroke="#7dd3fc" stroke-width="2"/>
          <path d="M186 114 L206 118" stroke="#ef4444" stroke-width="4" stroke-linecap="round"/>
        </svg>`
      },
      amphibian: {
        hotspot: "Glándulas cutáneas / parotídeas o aparato dentario acanalado",
        svg: `<svg width="250" height="190" viewBox="0 0 250 190" fill="none">
          <ellipse cx="126" cy="108" rx="48" ry="28" fill="#15803d" stroke="#4ade80" stroke-width="2.8"/>
          <ellipse cx="82" cy="96" rx="22" ry="16" fill="#16a34a" stroke="#86efac" stroke-width="2.2"/>
          <circle cx="74" cy="88" r="4.2" fill="#facc15"/>
          <circle cx="114" cy="98" r="6" fill="#facc15" fill-opacity="0.7"/>
          <circle cx="144" cy="106" r="7" fill="#facc15" fill-opacity="0.7"/>
          <path d="M96 130 L74 156 M156 130 L178 156" stroke="#4ade80" stroke-width="6" stroke-linecap="round"/>
        </svg>`
      }
    };

    const chosen = models[arch] || models.viper;
    return `
      <div class="biotox-layer-back">${chosen.svg}</div>
      <div class="biotox-layer-mid">${chosen.svg}</div>
      ${
        showHotspots
          ? `<div class="biotox-hotspot-tag" style="top: -8px; right: -10px;">⚡ ${escapeHTML(chosen.hotspot)}</div>`
          : ""
      }
    `;
  }

  function apply3DTransform() {
    if (!modelRig) return;
    const scale = (zoomPct / 100).toFixed(2);
    modelRig.style.transform = `rotateX(${rotX}deg) rotateY(${rotY}deg) scale(${scale})`;
    if (anglesReadout) {
      anglesReadout.textContent = `Eje X: ${rotX}° · Eje Y: ${rotY}° · Zoom: ${zoomPct}%`;
    }
  }

  if (viewport3D) {
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    viewport3D.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button") || e.target.closest("input")) return;
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      viewport3D.setPointerCapture(e.pointerId);
    });

    viewport3D.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      rotY = Math.max(-75, Math.min(75, Math.round(rotY + dx * 0.45)));
      rotX = Math.max(-55, Math.min(55, Math.round(rotX - dy * 0.35)));
      apply3DTransform();
    });

    const endDrag = () => {
      dragging = false;
    };
    viewport3D.addEventListener("pointerup", endDrag);
    viewport3D.addEventListener("pointercancel", endDrag);
  }

  if (zoomRange) {
    zoomRange.addEventListener("input", () => {
      zoomPct = Number(zoomRange.value || 100);
      apply3DTransform();
    });
  }

  if (toggleAnatomyHotspotsBtn) {
    toggleAnatomyHotspotsBtn.addEventListener("click", () => {
      showHotspots = !showHotspots;
      renderSelectedSpeciesDetail();
    });
  }

  if (reset3DViewBtn) {
    reset3DViewBtn.addEventListener("click", () => {
      rotX = 16;
      rotY = -22;
      zoomPct = 100;
      if (zoomRange) zoomRange.value = "100";
      apply3DTransform();
    });
  }

  /* ==========================================================================
     2. LISTADO, FICHA MÉDICA Y CALCULADORA DE VIALES / HIDRATACIÓN
     ========================================================================== */
  function renderCatalogList() {
    catalog = dbApi.getCatalog();
    if (totalSpeciesCountLabel) {
      totalSpeciesCountLabel.textContent = String(catalog.length);
    }

    if (qcSpeciesSelect) {
      const currentVal = qcSpeciesSelect.value || (selectedSpecies && selectedSpecies.id) || "";
      qcSpeciesSelect.innerHTML = catalog
        .map(
          (sp) =>
            `<option value="${escapeHTML(sp.id)}" ${sp.id === currentVal ? "selected" : ""}>${escapeHTML(sp.commonName)} (${escapeHTML(sp.scientificName)})</option>`
        )
        .join("");
    }

    const q = String((speciesSearchInput && speciesSearchInput.value) || "").trim().toLowerCase();
    const grp = (speciesGroupSelect && speciesGroupSelect.value) || "all";

    const filtered = catalog.filter((sp) => {
      if (grp !== "all" && sp.group !== grp) return false;
      if (!q) return true;
      const text = `${sp.commonName} ${sp.scientificName} ${sp.originZones} ${sp.mechanism} ${sp.antidote}`.toLowerCase();
      return text.includes(q);
    });

    if (filteredSpeciesCountLabel) {
      filteredSpeciesCountLabel.textContent = `${filtered.length} de ${catalog.length} especies`;
    }

    if (!speciesCatalogList) return;
    if (!filtered.length) {
      speciesCatalogList.innerHTML = `<div class="soft-pending-box"><span class="soft-pending-box__note">Sin coincidencias para este criterio.</span></div>`;
      return;
    }

    speciesCatalogList.innerHTML = filtered
      .map((sp) => {
        const isSel = selectedSpecies && selectedSpecies.id === sp.id;
        return `
          <button type="button" class="biotox-species-item ${isSel ? "is-selected" : ""}" data-select-species="${escapeHTML(sp.id)}">
            <strong style="font-size:0.86rem; color:var(--text-primary);">${escapeHTML(sp.commonName)}</strong>
            <span style="font-size:0.76rem; font-style:italic; color:var(--text-accent);">${escapeHTML(sp.scientificName)}</span>
            <span style="font-size:0.71rem; color:var(--text-muted);">${escapeHTML(sp.group)}</span>
          </button>
        `;
      })
      .join("");

    speciesCatalogList.querySelectorAll("[data-select-species]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const found = catalog.find((s) => s.id === btn.getAttribute("data-select-species"));
        if (found) {
          selectedSpecies = found;
          renderCatalogList();
          renderSelectedSpeciesDetail();
          renderCalculator();
        }
      });
    });
  }

  function renderSelectedSpeciesDetail() {
    if (!selectedSpecies) return;
    spBadgeGroup.textContent = selectedSpecies.group;
    spCommonName.textContent = selectedSpecies.commonName;
    spScientificName.textContent = selectedSpecies.scientificName;
    spDangerBadge.textContent = selectedSpecies.isCustom ? "Alta Docente Verificada" : "Importancia Médica Crítica";
    spOriginZones.textContent = selectedSpecies.originZones;
    spBiteSites.textContent = selectedSpecies.biteSites;
    spMechanism.textContent = selectedSpecies.mechanism;
    spTimeline.textContent = selectedSpecies.timeline;
    spAntidoteAndAction.textContent = `${selectedSpecies.antidote} — Actuación médica: ${selectedSpecies.action}`;
    spContraindications.textContent = `⚠ Contraindicaciones críticas: ${selectedSpecies.contra}`;

    if (modelRig) {
      modelRig.innerHTML = get3DModelMarkup(selectedSpecies);
      apply3DTransform();
    }
  }

  function renderCalculator() {
    if (!selectedSpecies || !biotoxCalcOutput) return;
    const weight = Math.max(3, Number(calcWeightKg.value || 70));
    const age = Math.max(0, Number(calcAgeYears.value || 30));
    const hours = Math.max(0.2, Number(calcHoursElapsed.value || 2));
    const grade = Number(calcSeverityGrade.value || 2);

    const vialsArr = selectedSpecies.vialsBase || [2, 4, 8];
    let recommendedVials = vialsArr[grade - 1] !== undefined ? vialsArr[grade - 1] : 4;

    // En niños el volumen molar de veneno por kg de peso corporal es mayor: la dosis de faboterápico NO se reduce por peso, e incluso en grados severos de alacrán/víbora puede requerir igual o mayor neutralización
    const isPediatric = age < 12 || weight < 35;
    if (isPediatric && recommendedVials > 0 && grade >= 2) {
      recommendedVials += 1;
    }

    const bolusFluidMl = Math.round(weight * (grade === 3 ? 20 : 12));
    const targetDiuresisMlHr = Math.round(weight * (grade >= 2 ? 1.5 : 1.0));
    const timeWarning =
      hours > 8
        ? "⚠ Más de 8 horas de evolución: vigilar estrechamente rabdomiólisis, coagulopatía establecida, hemólisis tardía o lesión renal aguda."
        : "✓ Dentro de ventana temprana óptima para neutralizar toxinas libres circulantes.";

    biotoxCalcOutput.innerHTML = `
      <div style="display:flex; flex-direction:column; gap:6px;">
        <strong>Plan Calculado para ${escapeHTML(selectedSpecies.commonName)} (${weight} kg · ${age} años · Grado ${grade}):</strong>
        <p>• <strong>Neutralización específica sugerida:</strong> ${
          recommendedVials > 0
            ? `<strong>${recommendedVials} vial(es)/ampolla(s) IV</strong> de entrada (nota clave: en pediatría la dosis de antiveneno neutraliza masa de veneno inoculado y NUNCA se reduce por bajo peso).`
            : "Manejo específico dirigido por toxina (ver ficha: epinefrina IM, inmersión térmica 42–45 °C o soporte ventilatorio según especie)."
        }</p>
        <p>• <strong>Carga cristaloide isotónica inicial:</strong> ~${bolusFluidMl} mL SSN 0.9% / Hartmann ajustada a estado cardiopulmonar · <strong>Meta de uresis protectora:</strong> ≥ ${targetDiuresisMlHr} mL/hora.</p>
        <p style="font-size:0.81rem; color:var(--text-accent); font-weight:700;">${escapeHTML(timeWarning)}</p>
      </div>
    `;
  }

  [speciesSearchInput, speciesGroupSelect].forEach((el) => {
    if (!el) return;
    el.addEventListener("input", renderCatalogList);
    el.addEventListener("change", renderCatalogList);
  });

  [calcWeightKg, calcAgeYears, calcHoursElapsed, calcSeverityGrade].forEach((el) => {
    if (!el) return;
    el.addEventListener("input", renderCalculator);
    el.addEventListener("change", renderCalculator);
  });

  /* ==========================================================================
     3. GENERACIÓN AUTOMÁTICA DE ESCENARIO CRONOMETRADO POR ESPECIE
     ========================================================================== */
  function buildAutoScenarioForSpecies(sp, customOverrides) {
    const ov = customOverrides || {};
    const vialsGrade2 = (sp.vialsBase && sp.vialsBase[1]) || 4;

    return {
      id: "auto-biotox-" + sp.id,
      targetAppId: "biotox-3d",
      title: ov.title || `Envenenamiento agudo por ${sp.commonName} (${sp.scientificName})`,
      specialty: `Toxinología · ${sp.group}`,
      difficulty: "Intermedio",
      patient: {
        name: ov.patientName || "Paciente J. M. C.",
        age: ov.age || 29,
        sex: ov.sex || "Masculino",
        weightKg: ov.weightKg || 72,
        allergies: "Ninguna conocida",
        comorbidities: ov.comorbidities || "Previamente sano",
        exposureSite: ov.exposureSite || sp.biteSites,
        arrivalTime: ov.arrivalTime || "18:45 h (90 min post-exposición)"
      },
      clinicalSummary:
        ov.clinicalSummary ||
        `Paciente procedente de zona de distribución (${sp.originZones}) tras accidente en: ${sp.biteSites}. Evolución actual compatible con mecanismo: ${sp.mechanism}`,
      scenarioConfig: {
        timeLimitSec: 45,
        initialVitals: { hr: 116, sbp: 106, dbp: 68, rr: 23, spo2: 95, temp: 37.4, gcs: 15 },
        steps: [
          {
            id: "bstep-1",
            clockLabel: "T+00:00 — Ingreso a Sala de Urgencias",
            timeLimitSec: 45,
            narrative: `El paciente presenta progresión clínica activa tras exposición a ${sp.commonName}. Considerando su fisiopatología (${sp.mechanism.slice(0, 140)}...), ¿cuál es tu conducta médica inmediata?`,
            options: [
              {
                id: "b1-opt",
                label: `Estabilización ABC + ${sp.antidote.slice(0, 145)} + laboratorios basales y monitoreo continuo`,
                quality: "optimal",
                feedback: `Correcto: aplicas tratamiento específico oportuno (${sp.action}) evitando daño orgánico irreversible.`,
                vitalsDelta: { hr: -14, sbp: 10, dbp: 6, rr: -3, spo2: 2, temp: -0.2 },
                nextStepId: "bstep-2"
              },
              {
                id: "b1-sub",
                label: "Dejar únicamente con analgésico intramuscular y revalorar en 8 horas sin terapia específica",
                quality: "suboptimal",
                feedback:
                  "Conducta insuficiente: las inyecciones IM arriesgan hematomas graves si hay coagulopatía y la demora permite fijación tisular del veneno.",
                vitalsDelta: { hr: 12, sbp: -10, dbp: -6, rr: 3, spo2: -2, temp: 0.3 },
                nextStepId: "bstep-2"
              },
              {
                id: "b1-crit",
                label: "Colocar torniquete compresivo proximal, realizar incisión-succión local y aplicar medidas empíricas",
                quality: "critical",
                feedback: `Contraindicado: ${sp.contra}`,
                vitalsDelta: { hr: 24, sbp: -22, dbp: -14, rr: 6, spo2: -4, temp: 0.5 },
                nextStepId: "bstep-2"
              }
            ]
          },
          {
            id: "bstep-2",
            clockLabel: "T+02:00 — Reevaluación evolutiva y control sistémico",
            timeLimitSec: 40,
            narrative: `A las 2 horas de estancia, evalúas respuesta clínica, gasto urinario y progresión de signos por ${sp.scientificName}. ¿Qué medida consolida la seguridad del paciente?`,
            options: [
              {
                id: "b2-opt",
                label: `Verificar remisión de signos tóxicos, mantener uresis ≥1.5 mL/kg/h, profilaxis antitetánica y repetir dosis neutralizante (${vialsGrade2} viales orientativos) si persiste actividad del veneno`,
                quality: "optimal",
                feedback:
                  "Excelente seguimiento: la reevaluación seriada a las 2–6 horas guía la necesidad de dosis adicionales de neutralización y protege la función renal y ventilatoria.",
                vitalsDelta: { hr: -8, sbp: 6, dbp: 4, rr: -2, spo2: 1, temp: -0.2 },
                nextStepId: null
              },
              {
                id: "b2-crit",
                label: "Egresar a domicilio inmediatamente tras mejoría parcial del dolor local sin periodo de observación",
                quality: "critical",
                feedback:
                  "Peligroso: múltiples toxinas presentan redistribución tisular o fenómeno de recurrencia horas después del control inicial.",
                vitalsDelta: { hr: 16, sbp: -14, dbp: -8, rr: 4, spo2: -3, temp: 0.2 },
                nextStepId: null
              }
            ]
          }
        ]
      }
    };
  }

  function launchSimulatorWithCase(caseObj) {
    if (!simEngine || !biotoxSimulatorMount) return;
    if (activeSimController) activeSimController.destroy();
    activeCasePayload = caseObj;

    activeSimController = simEngine.mount(biotoxSimulatorMount, caseObj, {
      onComplete(summary) {
        lastSimSummary = summary;
      },
      onSaveToNote(summary) {
        lastSimSummary = summary;
        saveCurrentStateToNote();
      }
    });
  }

  if (launchQuickSimFromSpeciesBtn) {
    launchQuickSimFromSpeciesBtn.addEventListener("click", () => {
      if (!selectedSpecies) return;
      launchSimulatorWithCase(buildAutoScenarioForSpecies(selectedSpecies));
      switchTab("simulator");
    });
  }

  if (regenerateSpeciesScenarioBtn) {
    regenerateSpeciesScenarioBtn.addEventListener("click", () => {
      if (!selectedSpecies) return;
      launchSimulatorWithCase(buildAutoScenarioForSpecies(selectedSpecies));
      showToast("info", `Escenario regenerado para ${selectedSpecies.commonName}.`);
    });
  }

  /* ==========================================================================
     4. BIBLIOTECA COMUNITARIA DE PRE-CASOS Y CREACIÓN RÁPIDA EN BIOTOX
     ========================================================================== */
  function renderBiotoxCommunityCases() {
    if (!caseLibrary || !biotoxCommunityCasesList) return;
    const cases = caseLibrary.getAllCases({ targetAppId: "biotox-3d" });

    if (!cases.length) {
      biotoxCommunityCasesList.innerHTML = `<div class="soft-pending-box"><span class="soft-pending-box__note">Aún no hay pre-casos guardados para BioTox 3D.</span></div>`;
      return;
    }

    biotoxCommunityCasesList.innerHTML = cases
      .map(
        (c) => `
          <div class="biotox-info-card" style="flex-direction:row; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
            <div style="flex:1; min-width:200px;">
              <strong>${escapeHTML(c.title)}</strong>
              <p style="font-size:0.78rem; color:var(--text-secondary);">Por ${escapeHTML(c.authorName)} · ${escapeHTML((c.patient && c.patient.arrivalTime) || "")}</p>
            </div>
            <div style="display:flex; gap:6px;">
              <button type="button" class="btn btn--secondary btn--sm" data-dl-bcase="${escapeHTML(c.id)}">⬇ .JSON</button>
              <button type="button" class="btn btn--primary btn--sm" data-run-bcase="${escapeHTML(c.id)}">▶ Simular</button>
            </div>
          </div>
        `
      )
      .join("");

    biotoxCommunityCasesList.querySelectorAll("[data-run-bcase]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = caseLibrary.getCaseById(btn.getAttribute("data-run-bcase"));
        if (!item) return;
        if (item.appPreset && item.appPreset.speciesId) {
          const sp = catalog.find((s) => s.id === item.appPreset.speciesId);
          if (sp) {
            selectedSpecies = sp;
            renderCatalogList();
            renderSelectedSpeciesDetail();
            renderCalculator();
          }
        }
        launchSimulatorWithCase(item);
        switchTab("simulator");
      });
    });

    biotoxCommunityCasesList.querySelectorAll("[data-dl-bcase]").forEach((btn) => {
      btn.addEventListener("click", () => {
        caseLibrary.exportCaseAsJsonFile(btn.getAttribute("data-dl-bcase"));
        showToast("success", "Archivo .JSON descargado.");
      });
    });
  }

  if (biotoxImportJsonBtn && biotoxImportJsonInput && caseLibrary) {
    biotoxImportJsonBtn.addEventListener("click", () => biotoxImportJsonInput.click());
    biotoxImportJsonInput.addEventListener("change", () => {
      const file = biotoxImportJsonInput.files && biotoxImportJsonInput.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        const res = caseLibrary.importCaseFromJsonText(String(e.target.result || ""), session);
        biotoxImportJsonInput.value = "";
        if (!res.ok) {
          showToast("error", res.message);
          return;
        }
        renderBiotoxCommunityCases();
        launchSimulatorWithCase(res.caseItem);
        switchTab("simulator");
        showToast("success", `Pre-caso "${res.caseItem.title}" cargado en el simulador.`);
      };
      reader.readAsText(file);
    });
  }

  if (biotoxQuickCaseForm && caseLibrary) {
    biotoxQuickCaseForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const spId = qcSpeciesSelect.value;
      const sp = catalog.find((s) => s.id === spId) || selectedSpecies;
      if (!sp) return;

      const patientText = document.getElementById("qcPatientData").value.trim();
      const siteTime = document.getElementById("qcSiteAndTime").value.trim();
      const presentation = document.getElementById("qcPresentation").value.trim();

      const built = buildAutoScenarioForSpecies(sp, {
        title: `Caso clínico: ${sp.commonName} (${siteTime.split("·")[0].trim()})`,
        patientName: patientText,
        exposureSite: siteTime,
        arrivalTime: siteTime,
        clinicalSummary: presentation
      });

      built.appPreset = { speciesId: sp.id };
      const saved = caseLibrary.saveCommunityCase(session, built);
      selectedSpecies = sp;
      renderCatalogList();
      renderSelectedSpeciesDetail();
      renderBiotoxCommunityCases();
      launchSimulatorWithCase(saved);
      switchTab("simulator");
      showToast("success", "Caso creado, guardado en Biblioteca Comunitaria y listo para simular.");
    });
  }

  /* ==========================================================================
     5. ALTA DOCENTE DE NUEVAS ESPECIES (SOLO ROL MAESTRO)
     ========================================================================== */
  if (teacherSpeciesForm && dbApi) {
    teacherSpeciesForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const payload = {
        commonName: document.getElementById("tsCommonName").value,
        scientificName: document.getElementById("tsScientificName").value,
        group: document.getElementById("tsGroup").value,
        archetype: document.getElementById("tsModelArchetype").value,
        originZones: document.getElementById("tsOrigin").value,
        biteSites: document.getElementById("tsBiteSites").value,
        mechanism: document.getElementById("tsMechanism").value,
        antidote: document.getElementById("tsAntidote").value,
        action: document.getElementById("tsMedicalAction").value
      };

      if (!payload.commonName || !payload.scientificName || !payload.originZones || !payload.mechanism) {
        showToast("error", "Completa todos los campos médicos obligatorios de la nueva especie.");
        return;
      }

      const res = dbApi.addTeacherSpecies(session, payload);
      if (!res.ok) {
        showToast("error", res.message);
        return;
      }

      teacherSpeciesForm.reset();
      catalog = dbApi.getCatalog();
      selectedSpecies = res.species;
      renderCatalogList();
      renderSelectedSpeciesDetail();
      renderCalculator();
      switchTab("atlas");
      showToast("success", `Especie "${res.species.commonName}" agregada al catálogo BioTox 3D.`);
    });
  }

  /* ==========================================================================
     6. GUARDADO Y RESTAURACIÓN EXACTA EN NOTAS DE LIBRERÍA (APP-BRIDGE)
     ========================================================================== */
  function saveCurrentStateToNote() {
    if (!bridge || !selectedSpecies) return;
    const savedState = {
      speciesId: selectedSpecies.id,
      weightKg: Number(calcWeightKg.value || 70),
      ageYears: Number(calcAgeYears.value || 30),
      hoursElapsed: Number(calcHoursElapsed.value || 2),
      severityGrade: Number(calcSeverityGrade.value || 2),
      rotX,
      rotY,
      zoomPct,
      simSummary: lastSimSummary
    };

    const summaryText = lastSimSummary
      ? `${selectedSpecies.commonName} (${selectedSpecies.scientificName}) · Simulación completada (${lastSimSummary.score10}/10)`
      : `${selectedSpecies.commonName} (${selectedSpecies.scientificName}) · Grado ${savedState.severityGrade} (${savedState.weightKg} kg)`;

    const result = bridge.commitAppCaseToNote(session, {
      linkId: editingLinkId,
      appId: "biotox-3d",
      appName: "BioTox 3D — Atlas y Simulador de Toxinología",
      category: "Toxicología",
      caseTitle: `${selectedSpecies.commonName} — Grado ${savedState.severityGrade}`,
      summary: summaryText,
      savedState
    });

    if (!result.ok) {
      showToast("error", result.message);
      return;
    }

    showToast("success", result.message);
    if (result.redirectUrl) {
      setTimeout(() => {
        window.location.href = result.redirectUrl;
      }, 650);
    }
  }

  if (saveBiotoxToNoteBtn) {
    saveBiotoxToNoteBtn.addEventListener("click", saveCurrentStateToNote);
  }

  // Restaurar estado si viene desde una Nota guardada o un Pre-Caso del Hub
  function restoreFromUrlOrHandoff() {
    const params = new URLSearchParams(window.location.search);
    if (params.get("linkId")) {
      editingLinkId = params.get("linkId");
    }

    if (params.get("state")) {
      try {
        const st = JSON.parse(params.get("state"));
        const targetId = st.speciesId || st.species || "";
        const found = catalog.find((s) => s.id === targetId || s.id.startsWith(targetId));
        if (found) selectedSpecies = found;
        if (st.weightKg) calcWeightKg.value = String(st.weightKg);
        if (st.ageYears) calcAgeYears.value = String(st.ageYears);
        if (st.hoursElapsed || st.hoursSinceBite) {
          calcHoursElapsed.value = String(st.hoursElapsed || st.hoursSinceBite);
        }
        if (st.severityGrade) calcSeverityGrade.value = String(st.severityGrade);
        if (typeof st.rotX === "number") rotX = st.rotX;
        if (typeof st.rotY === "number") rotY = st.rotY;
        if (typeof st.zoomPct === "number") {
          zoomPct = st.zoomPct;
          if (zoomRange) zoomRange.value = String(zoomPct);
        }
      } catch (err) {
        console.warn("No se pudo restaurar state en BioTox 3D", err);
      }
    }

    const stagedCase = caseLibrary ? caseLibrary.consumeStagedCase("biotox-3d") : null;
    const precaseIdParam = params.get("precaseId");
    const precaseObj = stagedCase || (precaseIdParam && caseLibrary ? caseLibrary.getCaseById(precaseIdParam) : null);

    renderCatalogList();
    renderSelectedSpeciesDetail();
    renderCalculator();
    renderBiotoxCommunityCases();

    if (precaseObj) {
      if (precaseObj.appPreset && precaseObj.appPreset.speciesId) {
        const sp = catalog.find((s) => s.id === precaseObj.appPreset.speciesId);
        if (sp) {
          selectedSpecies = sp;
          renderCatalogList();
          renderSelectedSpeciesDetail();
          renderCalculator();
        }
      }
      launchSimulatorWithCase(precaseObj);
      switchTab("simulator");
    } else if (selectedSpecies) {
      launchSimulatorWithCase(buildAutoScenarioForSpecies(selectedSpecies));
    }
  }

  syncBridgeUI();
  restoreFromUrlOrHandoff();
})();