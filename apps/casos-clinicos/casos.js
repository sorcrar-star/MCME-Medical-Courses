/* ==========================================================================
   MCME Medical Courses - Controlador de MCME Clinical Sim (300+ Casos)
   Archivo: apps/casos-clinicos/casos.js
   Versión: v1.3.0
   Propósito: Gestionar el buscador multiespecialidad sobre los 300+ casos,
              la vista enciclopédica diagnóstica, la Estación de Guardia con
              telemetría ECG + gabinete + decisiones cronometradas con ramas,
              la Biblioteca Comunitaria y el puente con Notas de Librería.
   ========================================================================== */

(function initClinicalSim300App() {
  const SESSION_KEY = "mcme_active_session_v1";
  const dataApi = window.MCME_CASOS_DATA;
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
  const teacherTabBtn = document.getElementById("teacherAddCaseTabBtn");
  if (isTeacher && teacherTabBtn) {
    teacherTabBtn.style.display = "inline-flex";
  }

  const toastEl = document.getElementById("clinsimToast");
  const totalClinicalCasesBadge = document.getElementById("totalClinicalCasesBadge");
  const filteredCasesCountLabel = document.getElementById("filteredCasesCountLabel");
  const csimSearchInput = document.getElementById("csimSearchInput");
  const csimSpecialtySelect = document.getElementById("csimSpecialtySelect");
  const csimUrgencySelect = document.getElementById("csimUrgencySelect");
  const csimCatalogList = document.getElementById("csimCatalogList");

  const caseSpecBadge = document.getElementById("caseSpecBadge");
  const casePriorityBadge = document.getElementById("casePriorityBadge");
  const caseCodeBadge = document.getElementById("caseCodeBadge");
  const caseTitleHeading = document.getElementById("caseTitleHeading");
  const casePatientProfileLine = document.getElementById("casePatientProfileLine");
  const casePresentationText = document.getElementById("casePresentationText");
  const caseWorkupText = document.getElementById("caseWorkupText");
  const caseDifferentialsText = document.getElementById("caseDifferentialsText");
  const caseFirstLineText = document.getElementById("caseFirstLineText");
  const casePitfallsText = document.getElementById("casePitfallsText");
  const enterWardSimBtn = document.getElementById("enterWardSimBtn");

  const wardCaseTitle = document.getElementById("wardCaseTitle");
  const wardOrderLabsBtn = document.getElementById("wardOrderLabsBtn");
  const wardBackToEncyclopediaBtn = document.getElementById("wardBackToEncyclopediaBtn");
  const wardLabsDrawer = document.getElementById("wardLabsDrawer");
  const csimWardSimulatorMount = document.getElementById("csimWardSimulatorMount");

  const csimCommunityList = document.getElementById("csimCommunityList");
  const csimImportJsonBtn = document.getElementById("csimImportJsonBtn");
  const csimImportJsonInput = document.getElementById("csimImportJsonInput");
  const teacherClinicalCaseForm = document.getElementById("teacherClinicalCaseForm");
  const saveClinSimToNoteBtn = document.getElementById("saveClinSimToNoteBtn");

  const activeNoteLinkBanner = document.getElementById("activeNoteLinkBanner");
  const activeNoteLinkDesc = document.getElementById("activeNoteLinkDesc");
  const cancelNoteLinkBridgeBtn = document.getElementById("cancelNoteLinkBridgeBtn");

  let catalog = dataApi ? dataApi.getCatalog() : [];
  let selectedCase = catalog[0] || null;
  let activeSimInstance = null;
  let lastSimSummary = null;
  let labsRevealed = false;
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
    document.querySelectorAll("[data-csim-tab]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-csim-tab") === tabId);
    });
    const map = {
      encyclopedia: document.getElementById("csimTabEncyclopedia"),
      ward: document.getElementById("csimTabWard"),
      community: document.getElementById("csimTabCommunity"),
      teacher: document.getElementById("csimTabTeacher")
    };
    Object.entries(map).forEach(([k, el]) => {
      if (el) el.classList.toggle("is-active", k === tabId);
    });
  }

  document.querySelectorAll("[data-csim-tab]").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.getAttribute("data-csim-tab")));
  });

  function syncNoteBridgeBanner() {
    if (!bridge || !activeNoteLinkBanner) return;
    const ctx = bridge.getActiveNoteBridgeContext();
    if (ctx && ctx.noteId) {
      activeNoteLinkBanner.classList.add("is-visible");
      activeNoteLinkDesc.textContent = `Selecciona cualquiera de los 300+ casos clínicos o resuélvelo en la Estación de Guardia y pulsa "Guardar caso en Nota" para enlazarlo a "${ctx.noteTitle || "tu apunte"}".`;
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
     1. LISTADO Y FILTRADO DE LOS 300+ CASOS CLÍNICOS
     ========================================================================== */
  function renderCatalog() {
    catalog = dataApi.getCatalog();
    if (totalClinicalCasesBadge) {
      totalClinicalCasesBadge.textContent = String(catalog.length);
    }

    const q = String((csimSearchInput && csimSearchInput.value) || "").trim().toLowerCase();
    const spec = (csimSpecialtySelect && csimSpecialtySelect.value) || "all";
    const urg = (csimUrgencySelect && csimUrgencySelect.value) || "all";

    const filtered = catalog.filter((c) => {
      if (spec !== "all" && c.specialty !== spec) return false;
      if (urg !== "all" && c.urgency !== urg) return false;
      if (!q) return true;
      const hay = `${c.title} ${c.specialty} ${c.presentation} ${c.workup} ${c.firstLine}`.toLowerCase();
      return hay.includes(q);
    });

    if (filteredCasesCountLabel) {
      filteredCasesCountLabel.textContent = `${filtered.length} de ${catalog.length} casos`;
    }

    if (!csimCatalogList) return;
    if (!filtered.length) {
      csimCatalogList.innerHTML = `<div class="soft-pending-box"><span class="soft-pending-box__note">Sin casos clínicos coincidentes.</span></div>`;
      return;
    }

    csimCatalogList.innerHTML = filtered
      .map((c) => {
        const isSel = selectedCase && selectedCase.id === c.id;
        return `
          <button type="button" class="csim-item-btn ${isSel ? "is-selected" : ""}" data-select-case="${escapeHTML(c.id)}">
            <div style="display:flex; justify-content:space-between; width:100%; font-size:0.7rem; color:var(--text-muted);">
              <span>#${escapeHTML(c.codeNumber)} · ${escapeHTML(c.specialty)}</span>
              <span>${c.urgency.includes("Rojo") ? "🔴" : c.urgency.includes("Naranja") ? "🟠" : "🔵"}</span>
            </div>
            <strong style="font-size:0.85rem; color:var(--text-primary); line-height:1.32;">${escapeHTML(c.title)}</strong>
          </button>
        `;
      })
      .join("");

    csimCatalogList.querySelectorAll("[data-select-case]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const found = catalog.find((item) => item.id === btn.getAttribute("data-select-case"));
        if (found) {
          selectedCase = found;
          labsRevealed = false;
          renderCatalog();
          renderSelectedCaseEncyclopedia();
          mountWardSimulationFromCatalogCase(found);
        }
      });
    });
  }

  function renderSelectedCaseEncyclopedia() {
    if (!selectedCase) return;
    caseSpecBadge.textContent = selectedCase.specialty;
    casePriorityBadge.textContent = selectedCase.urgency;
    caseCodeBadge.textContent = `Expediente #${selectedCase.codeNumber}`;
    caseTitleHeading.textContent = selectedCase.title;
    casePatientProfileLine.textContent = selectedCase.patientLine;
    casePresentationText.textContent = selectedCase.presentation;
    caseWorkupText.textContent = selectedCase.workup;
    caseDifferentialsText.textContent = selectedCase.differentials;
    caseFirstLineText.textContent = selectedCase.firstLine;
    casePitfallsText.textContent = selectedCase.pitfalls;
  }

  [csimSearchInput, csimSpecialtySelect, csimUrgencySelect].forEach((el) => {
    if (!el) return;
    el.addEventListener("input", renderCatalog);
    el.addEventListener("change", renderCatalog);
  });

  /* ==========================================================================
     2. CONVERSIÓN DE CADA CASO ENCICLOPÉDICO EN ESCENARIO CRONOMETRADO DE 2 ETAPAS
     ========================================================================== */
  function buildWardScenarioFromEncyclopedia(c) {
    return {
      id: "ward-" + c.id,
      targetAppId: "casos-clinicos",
      title: c.title,
      specialty: c.specialty,
      difficulty: c.urgency.includes("Rojo") ? "Avanzado" : "Intermedio",
      patient: {
        name: "Paciente en Sala de Guardia",
        age: c.specialty === "Pediatría" ? 4 : 52,
        sex: c.specialty === "Ginecología y Obstetricia" ? "Femenino" : "Indistinto",
        weightKg: c.specialty === "Pediatría" ? 16 : 74,
        allergies: "Negadas al interrogatorio dirigido",
        comorbidities: `Contexto clínico de ${c.specialty}`,
        exposureSite: c.presentation,
        arrivalTime: "Turno de Guardia Hospitalaria"
      },
      clinicalSummary: `${c.presentation}. Clasificación inicial: ${c.urgency}.`,
      workupReport: c.workup,
      scenarioConfig: {
        timeLimitSec: 45,
        initialVitals: { ...(c.vitals || { hr: 96, sbp: 120, dbp: 76, rr: 18, spo2: 97, temp: 37.0, gcs: 15 }) },
        steps: [
          {
            id: "wstep-1",
            clockLabel: "T+00:00 — Valoración Primaria y Abordaje Diagnóstico-Terapéutico",
            timeLimitSec: 45,
            narrative: `Recibes al paciente con el siguiente cuadro: "${c.presentation}". Puedes pulsar "Consultar Gabinete / Labs" arriba si requieres confirmar estudios dirigidos. ¿Cuál es tu decisión médica prioritaria?`,
            options: [
              {
                id: "w1-opt",
                label: c.firstLine,
                quality: "optimal",
                feedback: `Conducta de primera línea exacta basada en guías internacionales para ${c.title}. Logras estabilización fisiopatológica oportuna.`,
                vitalsDelta: { hr: -12, sbp: c.vitals.sbp < 95 ? 16 : -8, dbp: c.vitals.dbp < 60 ? 10 : -4, rr: -3, spo2: 3, temp: -0.2 },
                nextStepId: "wstep-2"
              },
              {
                id: "w1-sub",
                label: "Solicitar batería no dirigida de estudios diferidos para el turno matutino dejando solo vigilancia pasiva y analgesia sintomática",
                quality: "suboptimal",
                feedback: `Demora diagnóstica y terapéutica riesgosa ante "${c.title}" (${c.urgency}): la ventana de intervención óptima se estrecha con progresión clínica.`,
                vitalsDelta: { hr: 10, sbp: -10, dbp: -6, rr: 3, spo2: -2, temp: 0.2 },
                nextStepId: "wstep-2"
              },
              {
                id: "w1-crit",
                label: `Ejecutar conducta contraindicada: ${c.pitfalls}`,
                quality: "critical",
                feedback: `Error médico crítico documentado en ${c.title}: ${c.pitfalls}.`,
                vitalsDelta: { hr: 22, sbp: -22, dbp: -14, rr: 6, spo2: -5, temp: 0.4 },
                nextStepId: "wstep-2"
              }
            ]
          },
          {
            id: "wstep-2",
            clockLabel: "T+01:00 — Consolidación Diagnóstica y Prevención de Iatrogenia",
            timeLimitSec: 40,
            narrative: `Con los hallazgos confirmatorios (${c.workup}), evalúas la evolución en piso/UCI y defines metas de seguridad para evitar complicaciones secundarias. ¿Qué directriz dejas asentada en indicaciones médicas?`,
            options: [
              {
                id: "w2-opt",
                label: `Mantener protocolo dirigido (${c.firstLine.slice(0, 95)}...), monitorización seriada de metas de perfusión/órgano blanco y evitar estrictamente: ${c.pitfalls.slice(0, 85)}`,
                quality: "optimal",
                feedback: "Excelente cierre clínico: integras tratamiento etiológico, vigilancia estrecha y seguridad del paciente.",
                vitalsDelta: { hr: -6, sbp: 4, dbp: 2, rr: -2, spo2: 2, temp: -0.1 },
                nextStepId: null
              },
              {
                id: "w2-crit",
                label: "Suspender monitorización estrecha tras mejoría inicial parcial o incurrir en la trampa terapéutica clásica de esta entidad",
                quality: "critical",
                feedback: `Recaída prevenible: recuerda siempre evitar "${c.pitfalls}".`,
                vitalsDelta: { hr: 16, sbp: -14, dbp: -8, rr: 4, spo2: -3, temp: 0.2 },
                nextStepId: null
              }
            ]
          }
        ]
      }
    };
  }

  function mountWardSimulationFromCatalogCase(caseObj) {
    const built = buildWardScenarioFromEncyclopedia(caseObj);
    mountRawScenarioIntoWard(built, caseObj.workup);
  }

  function mountRawScenarioIntoWard(scenarioPayload, customWorkupText) {
    if (!simEngine || !csimWardSimulatorMount) return;
    if (activeSimInstance) activeSimInstance.destroy();

    if (wardCaseTitle) wardCaseTitle.textContent = scenarioPayload.title;
    labsRevealed = false;
    const reportStr = customWorkupText || scenarioPayload.workupReport || scenarioPayload.clinicalSummary || "";

    if (wardLabsDrawer) {
      wardLabsDrawer.innerHTML = `<strong>Gabinete y Paraclínicos en espera:</strong> Pulsa el botón <em>"🧪 Consultar Gabinete / Labs"</em> arriba para revelar resultados dirigidos mientras corre el caso.`;
    }

    if (wardOrderLabsBtn) {
      wardOrderLabsBtn.onclick = () => {
        labsRevealed = !labsRevealed;
        wardLabsDrawer.innerHTML = labsRevealed
          ? `<strong style="color:#4ade80;">✓ Reporte de Laboratorio e Imagen:</strong> ${escapeHTML(reportStr)}`
          : `<strong>Gabinete oculto:</strong> Pulsa para volver a mostrar hallazgos.`;
      };
    }

    activeSimInstance = simEngine.mount(csimWardSimulatorMount, scenarioPayload, {
      onComplete(summary) {
        lastSimSummary = summary;
      },
      onSaveToNote(summary) {
        lastSimSummary = summary;
        saveCurrentCaseToNote();
      }
    });
  }

  if (enterWardSimBtn) {
    enterWardSimBtn.addEventListener("click", () => {
      if (selectedCase) mountWardSimulationFromCatalogCase(selectedCase);
      switchTab("ward");
    });
  }

  if (wardBackToEncyclopediaBtn) {
    wardBackToEncyclopediaBtn.addEventListener("click", () => switchTab("encyclopedia"));
  }

  /* ==========================================================================
     3. CASOS DE LA COMUNIDAD E IMPORTACIÓN JSON
     ========================================================================== */
  function renderCommunityList() {
    if (!caseLibrary || !csimCommunityList) return;
    const list = caseLibrary.getAllCases({ targetAppId: "casos-clinicos" });

    if (!list.length) {
      csimCommunityList.innerHTML = `<div class="soft-pending-box"><span class="soft-pending-box__note">Aún no hay pre-casos comunitarios para Clinical Sim.</span></div>`;
      return;
    }

    csimCommunityList.innerHTML = list
      .map(
        (c) => `
          <article class="case-lib-card">
            <div style="display:flex; flex-direction:column; gap:8px;">
              <span class="case-chip">${escapeHTML(c.specialty || "Clínica")} · ${escapeHTML(c.difficulty || "Intermedio")}</span>
              <h4 style="font-size:1rem; font-weight:800;">${escapeHTML(c.title)}</h4>
              <p style="font-size:0.82rem; color:var(--text-secondary);">${escapeHTML(c.clinicalSummary)}</p>
            </div>
            <div class="case-lib-card__footer">
              <span style="font-size:0.72rem; color:var(--text-muted);">Por ${escapeHTML(c.authorName)}</span>
              <div style="display:flex; gap:6px;">
                <button type="button" class="btn btn--secondary btn--sm" data-dl-ccase="${escapeHTML(c.id)}">⬇ .JSON</button>
                <button type="button" class="btn btn--primary btn--sm" data-play-ccase="${escapeHTML(c.id)}">🏥 Simular</button>
              </div>
            </div>
          </article>
        `
      )
      .join("");

    csimCommunityList.querySelectorAll("[data-play-ccase]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = caseLibrary.getCaseById(btn.getAttribute("data-play-ccase"));
        if (!item) return;
        mountRawScenarioIntoWard(item, item.clinicalSummary);
        switchTab("ward");
      });
    });

    csimCommunityList.querySelectorAll("[data-dl-ccase]").forEach((btn) => {
      btn.addEventListener("click", () => {
        caseLibrary.exportCaseAsJsonFile(btn.getAttribute("data-dl-ccase"));
        showToast("success", "Archivo .JSON descargado.");
      });
    });
  }

  if (csimImportJsonBtn && csimImportJsonInput && caseLibrary) {
    csimImportJsonBtn.addEventListener("click", () => csimImportJsonInput.click());
    csimImportJsonInput.addEventListener("change", () => {
      const file = csimImportJsonInput.files && csimImportJsonInput.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        const res = caseLibrary.importCaseFromJsonText(String(e.target.result || ""), session);
        csimImportJsonInput.value = "";
        if (!res.ok) {
          showToast("error", res.message);
          return;
        }
        renderCommunityList();
        mountRawScenarioIntoWard(res.caseItem, res.caseItem.clinicalSummary);
        switchTab("ward");
        showToast("success", `Pre-caso "${res.caseItem.title}" cargado en Estación de Guardia.`);
      };
      reader.readAsText(file);
    });
  }

  /* ==========================================================================
     4. ALTA DOCENTE DE NUEVO CASO ENCICLOPÉDICO
     ========================================================================== */
  if (teacherClinicalCaseForm && dataApi) {
    teacherClinicalCaseForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const payload = {
        title: document.getElementById("tcTitle").value,
        specialty: document.getElementById("tcSpecialty").value,
        urgency: document.getElementById("tcUrgency").value,
        patientLine: document.getElementById("tcPatientLine").value,
        presentation: document.getElementById("tcPresentation").value,
        workup: document.getElementById("tcWorkup").value,
        firstLine: document.getElementById("tcFirstLine").value,
        pitfalls: document.getElementById("tcPitfalls").value
      };

      if (!payload.title || !payload.presentation || !payload.firstLine || !payload.pitfalls) {
        showToast("error", "Completa todos los campos clínicos obligatorios del caso.");
        return;
      }

      const res = dataApi.addTeacherClinicalCase(session, payload);
      if (!res.ok) {
        showToast("error", res.message);
        return;
      }

      teacherClinicalCaseForm.reset();
      catalog = dataApi.getCatalog();
      selectedCase = res.caseItem;
      renderCatalog();
      renderSelectedCaseEncyclopedia();
      mountWardSimulationFromCatalogCase(selectedCase);
      switchTab("encyclopedia");
      showToast("success", `Caso "${res.caseItem.title}" incorporado a la enciclopedia.`);
    });
  }

  /* ==========================================================================
     5. GUARDADO Y RESTAURACIÓN EN NOTAS DE LIBRERÍA (APP-BRIDGE)
     ========================================================================== */
  function saveCurrentCaseToNote() {
    if (!bridge || !selectedCase) return;
    const savedState = {
      caseId: selectedCase.id,
      simSummary: lastSimSummary
    };

    const summary = lastSimSummary
      ? `${selectedCase.title} (${selectedCase.specialty}) · Precisión en guardia: ${lastSimSummary.score10}/10`
      : `${selectedCase.title} (${selectedCase.specialty}) · 1ª línea: ${selectedCase.firstLine.slice(0, 75)}...`;

    const res = bridge.commitAppCaseToNote(session, {
      linkId: editingLinkId,
      appId: "casos-clinicos",
      appName: "MCME Clinical Sim — Enciclopedia de Casos y Diagnósticos",
      category: selectedCase.specialty,
      caseTitle: selectedCase.title,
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

  if (saveClinSimToNoteBtn) {
    saveClinSimToNoteBtn.addEventListener("click", saveCurrentCaseToNote);
  }

  function restoreInitialState() {
    const params = new URLSearchParams(window.location.search);
    if (params.get("linkId")) editingLinkId = params.get("linkId");

    if (params.get("state")) {
      try {
        const st = JSON.parse(params.get("state"));
        const id = st.caseId || "";
        const found = catalog.find((c) => c.id === id);
        if (found) selectedCase = found;
      } catch (err) {
        console.warn("No se pudo restaurar state en Clinical Sim", err);
      }
    }

    const staged = caseLibrary ? caseLibrary.consumeStagedCase("casos-clinicos") : null;
    const precaseId = params.get("precaseId");
    const handoff = staged || (precaseId && caseLibrary ? caseLibrary.getCaseById(precaseId) : null);

    renderCatalog();
    renderSelectedCaseEncyclopedia();
    renderCommunityList();

    if (handoff) {
      if (handoff.appPreset && handoff.appPreset.caseId) {
        const found = catalog.find((c) => c.id === handoff.appPreset.caseId);
        if (found) {
          selectedCase = found;
          renderCatalog();
          renderSelectedCaseEncyclopedia();
        }
      }
      mountRawScenarioIntoWard(handoff, handoff.clinicalSummary);
      switchTab("ward");
    } else if (selectedCase) {
      mountWardSimulationFromCatalogCase(selectedCase);
    }
  }

  syncNoteBridgeBanner();
  restoreInitialState();
})();