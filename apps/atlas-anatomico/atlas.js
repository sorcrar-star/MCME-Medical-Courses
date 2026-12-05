/* ==========================================================================
   MCME Medical Courses - Controlador del Atlas Anatómico Interactivo 3D/Capas
   Archivo: apps/atlas-anatomico/atlas.js
   Versión: v1.3.0
   ========================================================================== */

(function initAtlasAnatomicoApp() {
  const SESSION_KEY = "mcme_active_session_v1";
  const dataApi = window.MCME_ATLAS_DATA;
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
  const teacherTabBtn = document.getElementById("teacherAddAnatomyTabBtn");
  if (isTeacher && teacherTabBtn) {
    teacherTabBtn.style.display = "inline-flex";
  }

  const toastEl = document.getElementById("atlasToast");
  const totalStructuresBadge = document.getElementById("totalStructuresBadge");
  const filteredAtlasCountLabel = document.getElementById("filteredAtlasCountLabel");
  const atlasSearchInput = document.getElementById("atlasSearchInput");
  const atlasSystemSelect = document.getElementById("atlasSystemSelect");
  const atlasCatalogList = document.getElementById("atlasCatalogList");

  const atSystemBadge = document.getElementById("atSystemBadge");
  const atStructureName = document.getElementById("atStructureName");
  const atLatinName = document.getElementById("atLatinName");
  const atPlanesText = document.getElementById("atPlanesText");
  const atNeurovascularText = document.getElementById("atNeurovascularText");
  const atSurgicalLandmarkText = document.getElementById("atSurgicalLandmarkText");
  const atClinicalLesionText = document.getElementById("atClinicalLesionText");

  const atlasViewport3D = document.getElementById("atlasViewport3D");
  const atlasRig3D = document.getElementById("atlasRig3D");
  const atlasAnglesLabel = document.getElementById("atlasAnglesLabel");
  const atlasZoomSlider = document.getElementById("atlasZoomSlider");
  const toggleExplodedViewBtn = document.getElementById("toggleExplodedViewBtn");
  const resetAtlas3DBtn = document.getElementById("resetAtlas3DBtn");
  const simulateSurgicalApproachBtn = document.getElementById("simulateSurgicalApproachBtn");
  const reloadStructureSimBtn = document.getElementById("reloadStructureSimBtn");

  const atlasSimulatorMount = document.getElementById("atlasSimulatorMount");
  const atlasCommunityGrid = document.getElementById("atlasCommunityGrid");
  const atlasImportJsonBtn = document.getElementById("atlasImportJsonBtn");
  const atlasImportJsonInput = document.getElementById("atlasImportJsonInput");
  const teacherAnatomyForm = document.getElementById("teacherAnatomyForm");
  const saveAtlasToNoteBtn = document.getElementById("saveAtlasToNoteBtn");

  const activeNoteLinkBanner = document.getElementById("activeNoteLinkBanner");
  const activeNoteLinkDesc = document.getElementById("activeNoteLinkDesc");
  const cancelNoteLinkBridgeBtn = document.getElementById("cancelNoteLinkBridgeBtn");

  let catalog = dataApi ? dataApi.getCatalog() : [];
  let selectedRegion = catalog[0] || null;
  let rotX = 24;
  let rotY = -28;
  let zoomPct = 100;
  let exploded = true;
  let activeLayers = {
    superficial: true,
    muscular: true,
    neurovascular: true,
    deep: true,
    landmarks: true
  };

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
    document.querySelectorAll("[data-atlas-tab]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-atlas-tab") === tabId);
    });
    const panels = {
      dissector: document.getElementById("atlasTabDissector"),
      simulator: document.getElementById("atlasTabSimulator"),
      community: document.getElementById("atlasTabCommunity"),
      teacher: document.getElementById("atlasTabTeacher")
    };
    Object.entries(panels).forEach(([k, el]) => {
      if (el) el.classList.toggle("is-active", k === tabId);
    });
  }

  document.querySelectorAll("[data-atlas-tab]").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.getAttribute("data-atlas-tab")));
  });

  function syncBridgeUI() {
    if (!bridge || !activeNoteLinkBanner) return;
    const ctx = bridge.getActiveNoteBridgeContext();
    if (ctx && ctx.noteId) {
      activeNoteLinkBanner.classList.add("is-visible");
      activeNoteLinkDesc.textContent = `Ajusta los planos de disección o completa un abordaje simulado y pulsa "Guardar región / caso en Nota" para enlazarlo a "${ctx.noteTitle || "tu apunte"}".`;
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
     1. GENERADOR DE PLANOS ANATÓMICOS 3D (PIEL -> MÚSCULO -> VAN -> HUESO)
     ========================================================================== */
  function render3DDissectionPlanes() {
    if (!atlasRig3D || !selectedRegion) return;
    const zGap = exploded ? 36 : 6;

    const zDeep = -zGap * 1.5;
    const zNeuro = -zGap * 0.5;
    const zMusc = zGap * 0.5;
    const zSup = zGap * 1.5;

    atlasRig3D.innerHTML = `
      <!-- PLANO 4: ÓSEO Y PROFUNDO -->
      <div class="atlas-plane" style="transform: translateZ(${zDeep}px); opacity: ${activeLayers.deep ? 1 : 0.06};">
        <span class="atlas-plane__tag">Plano 4 · Esquelético / Profundo</span>
        <svg width="240" height="170" viewBox="0 0 240 170" fill="none">
          <rect x="96" y="18" width="48" height="134" rx="18" fill="rgba(226,232,240,0.22)" stroke="#cbd5e1" stroke-width="2.5"/>
          <line x1="52" y1="52" x2="188" y2="52" stroke="#94a3b8" stroke-width="6" stroke-linecap="round"/>
          <line x1="56" y1="88" x2="184" y2="88" stroke="#94a3b8" stroke-width="6" stroke-linecap="round"/>
          <line x1="62" y1="124" x2="178" y2="124" stroke="#94a3b8" stroke-width="6" stroke-linecap="round"/>
        </svg>
      </div>

      <!-- PLANO 3: ARTERIAL, VENOSO Y NERVIOSO -->
      <div class="atlas-plane" style="transform: translateZ(${zNeuro}px); opacity: ${activeLayers.neurovascular ? 1 : 0.05}; border-color: rgba(239,68,68,0.38);">
        <span class="atlas-plane__tag" style="color:#fca5a5;">Plano 3 · Paquete Vasculonervioso (VAN)</span>
        <svg width="240" height="170" viewBox="0 0 240 170" fill="none">
          <path d="M112 16 C106 64, 134 104, 108 156" stroke="#ef4444" stroke-width="4.5" stroke-linecap="round"/>
          <path d="M112 72 L64 116 M118 82 L176 120" stroke="#ef4444" stroke-width="3" stroke-linecap="round"/>
          <path d="M126 16 C120 64, 148 104, 122 156" stroke="#38bdf8" stroke-width="4.5" stroke-linecap="round"/>
          <path d="M98 18 C92 68, 118 108, 92 154" stroke="#facc15" stroke-width="3.2" stroke-dasharray="6 4" stroke-linecap="round"/>
        </svg>
      </div>

      <!-- PLANO 2: MUSCULAR Y VISCERAL -->
      <div class="atlas-plane" style="transform: translateZ(${zMusc}px); opacity: ${activeLayers.muscular ? 0.92 : 0.05}; border-color: rgba(251,113,133,0.35);">
        <span class="atlas-plane__tag" style="color:#fda4af;">Plano 2 · Miología y Parénquima Visceral</span>
        <svg width="240" height="170" viewBox="0 0 240 170" fill="none">
          <ellipse cx="120" cy="88" rx="68" ry="48" fill="rgba(225,29,72,0.26)" stroke="#fb7185" stroke-width="2.2"/>
          <path d="M68 70 Q120 52 172 70 M64 88 Q120 72 176 88 M68 106 Q120 92 172 106" stroke="rgba(253,164,175,0.65)" stroke-width="2"/>
        </svg>
      </div>

      <!-- PLANO 1: SUPERFICIAL, FASCIAL Y VENTANA QUIRÚRGICA -->
      <div class="atlas-plane" style="transform: translateZ(${zSup}px); opacity: ${activeLayers.superficial ? 0.88 : 0.04};">
        <span class="atlas-plane__tag" style="color:#7dd3fc;">Plano 1 · Dermis, Fascias y Ventana de Abordaje</span>
        <svg width="240" height="170" viewBox="0 0 240 170" fill="none">
          <rect x="34" y="28" width="172" height="114" rx="20" fill="rgba(56,189,248,0.12)" stroke="#38bdf8" stroke-width="1.8" stroke-dasharray="7 5"/>
          <circle cx="120" cy="86" r="24" fill="rgba(16,185,129,0.18)" stroke="#10b981" stroke-width="2.4"/>
          <line x1="120" y1="54" x2="120" y2="118" stroke="#10b981" stroke-width="1.8" stroke-dasharray="4 4"/>
        </svg>
        ${
          activeLayers.landmarks
            ? `<div class="atlas-landmark-pin">🎯 Acceso Seguro Verificado</div>`
            : ""
        }
      </div>
    `;

    apply3DTransform();
  }

  function apply3DTransform() {
    if (!atlasRig3D) return;
    const sc = (zoomPct / 100).toFixed(2);
    atlasRig3D.style.transform = `rotateX(${rotX}deg) rotateY(${rotY}deg) scale(${sc})`;
    if (atlasAnglesLabel) {
      atlasAnglesLabel.textContent = `Inclinación X: ${rotX}° · Giro Y: ${rotY}° · Escala: ${zoomPct}% · Capas ${exploded ? "separadas" : "compactas"}`;
    }
  }

  document.querySelectorAll("[data-toggle-layer]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.getAttribute("data-toggle-layer");
      activeLayers[key] = !activeLayers[key];
      btn.classList.toggle("is-on", activeLayers[key]);
      render3DDissectionPlanes();
    });
  });

  if (toggleExplodedViewBtn) {
    toggleExplodedViewBtn.addEventListener("click", () => {
      exploded = !exploded;
      render3DDissectionPlanes();
    });
  }

  if (resetAtlas3DBtn) {
    resetAtlas3DBtn.addEventListener("click", () => {
      rotX = 24;
      rotY = -28;
      zoomPct = 100;
      exploded = true;
      if (atlasZoomSlider) atlasZoomSlider.value = "100";
      render3DDissectionPlanes();
    });
  }

  if (atlasZoomSlider) {
    atlasZoomSlider.addEventListener("input", () => {
      zoomPct = Number(atlasZoomSlider.value || 100);
      apply3DTransform();
    });
  }

  if (atlasViewport3D) {
    let dragging = false;
    let lx = 0;
    let ly = 0;
    atlasViewport3D.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button") || e.target.closest("input")) return;
      dragging = true;
      lx = e.clientX;
      ly = e.clientY;
      atlasViewport3D.setPointerCapture(e.pointerId);
    });
    atlasViewport3D.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const dx = e.clientX - lx;
      const dy = e.clientY - ly;
      lx = e.clientX;
      ly = e.clientY;
      rotY = Math.max(-75, Math.min(75, Math.round(rotY + dx * 0.45)));
      rotX = Math.max(-55, Math.min(60, Math.round(rotX - dy * 0.35)));
      apply3DTransform();
    });
    const stop = () => {
      dragging = false;
    };
    atlasViewport3D.addEventListener("pointerup", stop);
    atlasViewport3D.addEventListener("pointercancel", stop);
  }

  /* ==========================================================================
     2. LISTADO Y FICHA DE CORRELACIÓN ANATOMOQUIRÚRGICA
     ========================================================================== */
  function renderCatalog() {
    catalog = dataApi.getCatalog();
    if (totalStructuresBadge) {
      totalStructuresBadge.textContent = String(catalog.length);
    }

    const q = String((atlasSearchInput && atlasSearchInput.value) || "").trim().toLowerCase();
    const sys = (atlasSystemSelect && atlasSystemSelect.value) || "all";

    const filtered = catalog.filter((r) => {
      if (sys !== "all" && r.system !== sys) return false;
      if (!q) return true;
      const hay = `${r.name} ${r.latin} ${r.system} ${r.planes} ${r.neurovascular} ${r.landmark} ${r.lesion}`.toLowerCase();
      return hay.includes(q);
    });

    if (filteredAtlasCountLabel) {
      filteredAtlasCountLabel.textContent = `${filtered.length} de ${catalog.length} regiones`;
    }

    if (!atlasCatalogList) return;
    if (!filtered.length) {
      atlasCatalogList.innerHTML = `<div class="soft-pending-box"><span class="soft-pending-box__note">Sin regiones coincidentes.</span></div>`;
      return;
    }

    atlasCatalogList.innerHTML = filtered
      .map((r) => {
        const isSel = selectedRegion && selectedRegion.id === r.id;
        return `
          <button type="button" class="atlas-item-btn ${isSel ? "is-selected" : ""}" data-select-region="${escapeHTML(r.id)}">
            <strong style="font-size:0.85rem; color:var(--text-primary); line-height:1.32;">${escapeHTML(r.name)}</strong>
            <span style="font-size:0.74rem; font-style:italic; color:var(--text-accent);">${escapeHTML(r.latin)}</span>
            <span style="font-size:0.7rem; color:var(--text-muted);">${escapeHTML(r.system)}</span>
          </button>
        `;
      })
      .join("");

    atlasCatalogList.querySelectorAll("[data-select-region]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const found = catalog.find((x) => x.id === btn.getAttribute("data-select-region"));
        if (found) {
          selectedRegion = found;
          renderCatalog();
          renderSelectedRegion();
          mountRegionSimulation(found);
        }
      });
    });
  }

  function renderSelectedRegion() {
    if (!selectedRegion) return;
    atSystemBadge.textContent = selectedRegion.system;
    atStructureName.textContent = selectedRegion.name;
    atLatinName.textContent = selectedRegion.latin;
    atPlanesText.textContent = selectedRegion.planes;
    atNeurovascularText.textContent = selectedRegion.neurovascular;
    atSurgicalLandmarkText.textContent = selectedRegion.landmark;
    atClinicalLesionText.textContent = selectedRegion.lesion;
    render3DDissectionPlanes();
  }

  [atlasSearchInput, atlasSystemSelect].forEach((el) => {
    if (!el) return;
    el.addEventListener("input", renderCatalog);
    el.addEventListener("change", renderCatalog);
  });

  /* ==========================================================================
     3. SIMULADOR CRONOMETRADO DE ABORDAJE ANATÓMICO Y LESIÓN IATROGÉNICA
     ========================================================================== */
  function buildAnatomyScenario(reg) {
    return {
      id: "anat-sim-" + reg.id,
      targetAppId: "atlas-anatomico",
      title: `Correlación Anatomoquirúrgica: ${reg.name}`,
      specialty: reg.system,
      difficulty: "Intermedio",
      patient: {
        name: "Paciente Quirúrgico / Sala de Procedimientos",
        age: 45,
        sex: "Indistinto",
        weightKg: 74,
        allergies: "Negadas",
        comorbidities: "Procedimiento invasivo o trauma focal",
        exposureSite: `${reg.name} (${reg.latin})`,
        arrivalTime: "Quirófano / Urgencias"
      },
      clinicalSummary: `Se requiere intervención o evaluación anatomoclínica sobre ${reg.name}. Planos involucrados: ${reg.planes}`,
      scenarioConfig: {
        timeLimitSec: 45,
        initialVitals: { hr: 94, sbp: 122, dbp: 76, rr: 18, spo2: 98, temp: 36.7, gcs: 15 },
        steps: [
          {
            id: "astep-1",
            clockLabel: "Fase 1 — Elección de Referencia Anatómica y Plano de Entrada",
            timeLimitSec: 45,
            narrative: `Antes de incidir o puncionar ${reg.name}, identificas las relaciones neurovasculares críticas (${reg.neurovascular.slice(0, 140)}...). ¿Qué referencia técnica garantiza seguridad anatómica?`,
            options: [
              {
                id: "a1-opt",
                label: reg.landmark,
                quality: "optimal",
                feedback: "Abordaje anatómico exacto: respetas planos avasculares y proteges el paquete vasculonervioso subyacente.",
                vitalsDelta: { hr: -6, sbp: 2, dbp: 2, rr: -1, spo2: 1, temp: 0 },
                nextStepId: "astep-2"
              },
              {
                id: "a1-sub",
                label: "Ingresar a ciegas sin identificar puntos óseos/musculares de referencia ni verificar variantes vasculares",
                quality: "suboptimal",
                feedback: "Alto riesgo técnico de falla en el primer intento y hematoma profundo.",
                vitalsDelta: { hr: 12, sbp: -8, dbp: -5, rr: 3, spo2: -1, temp: 0 },
                nextStepId: "astep-2"
              },
              {
                id: "a1-crit",
                label: "Incidir o pinzar directamente sobre el trayecto neurovascular provocando la lesión clásica de esta región",
                quality: "critical",
                feedback: `Iatrogenia grave desencadenada: ${reg.lesion}`,
                vitalsDelta: { hr: 26, sbp: -24, dbp: -14, rr: 6, spo2: -4, temp: 0 },
                nextStepId: "astep-2"
              }
            ]
          },
          {
            id: "astep-2",
            clockLabel: "Fase 2 — Verificación Funcional Post-Procedimiento",
            timeLimitSec: 40,
            narrative: `Concluido el procedimiento sobre ${reg.latin}, realizas exploración dirigida para descartar compromiso iatrogénico o síndrome compresivo. ¿Qué hallazgo debes vigilar activamente?`,
            options: [
              {
                id: "a2-opt",
                label: `Comprobar integridad distal descartando específicamente: ${reg.lesion.slice(0, 145)}`,
                quality: "optimal",
                feedback: "Excelente rigor semiológico y quirúrgico: documentas indemnidad anatómica y funcional completa.",
                vitalsDelta: { hr: -4, sbp: 2, dbp: 2, rr: -1, spo2: 0, temp: 0 },
                nextStepId: null
              },
              {
                id: "a2-crit",
                label: "Omitir examen neurovascular distal posprocedimiento",
                quality: "critical",
                feedback: "Omitir la revisión post-abordaje retrasa el reconocimiento de hematomas expansivos o secciones nerviosas reparables.",
                vitalsDelta: { hr: 14, sbp: -12, dbp: -8, rr: 3, spo2: -2, temp: 0 },
                nextStepId: null
              }
            ]
          }
        ]
      }
    };
  }

  function mountRegionSimulation(regionObj) {
    if (!simEngine || !atlasSimulatorMount) return;
    if (activeSimController) activeSimController.destroy();
    activeSimController = simEngine.mount(atlasSimulatorMount, buildAnatomyScenario(regionObj), {
      onComplete(summary) {
        lastSimSummary = summary;
      },
      onSaveToNote(summary) {
        lastSimSummary = summary;
        saveStateToNote();
      }
    });
  }

  if (simulateSurgicalApproachBtn) {
    simulateSurgicalApproachBtn.addEventListener("click", () => {
      if (selectedRegion) mountRegionSimulation(selectedRegion);
      switchTab("simulator");
    });
  }

  if (reloadStructureSimBtn) {
    reloadStructureSimBtn.addEventListener("click", () => {
      if (selectedRegion) {
        mountRegionSimulation(selectedRegion);
        showToast("info", `Escenario actualizado para ${selectedRegion.name}.`);
      }
    });
  }

  /* ==========================================================================
     4. PRE-CASOS DE LA COMUNIDAD Y ALTA DOCENTE
     ========================================================================== */
  function renderCommunityCases() {
    if (!caseLibrary || !atlasCommunityGrid) return;
    const cases = caseLibrary.getAllCases({ targetAppId: "atlas-anatomico" });
    if (!cases.length) {
      atlasCommunityGrid.innerHTML = `<div class="soft-pending-box"><span class="soft-pending-box__note">Sin pre-casos anatómicos adicionales aún.</span></div>`;
      return;
    }

    atlasCommunityGrid.innerHTML = cases
      .map(
        (c) => `
          <article class="case-lib-card">
            <div style="display:flex; flex-direction:column; gap:8px;">
              <span class="case-chip">${escapeHTML(c.specialty || "Anatomía Quirúrgica")}</span>
              <h4 style="font-size:1rem; font-weight:800;">${escapeHTML(c.title)}</h4>
              <p style="font-size:0.82rem; color:var(--text-secondary);">${escapeHTML(c.clinicalSummary)}</p>
            </div>
            <div class="case-lib-card__footer">
              <span style="font-size:0.72rem; color:var(--text-muted);">Por ${escapeHTML(c.authorName)}</span>
              <div style="display:flex; gap:6px;">
                <button type="button" class="btn btn--secondary btn--sm" data-dl-acase="${escapeHTML(c.id)}">⬇ .JSON</button>
                <button type="button" class="btn btn--primary btn--sm" data-run-acase="${escapeHTML(c.id)}">▶ Simular</button>
              </div>
            </div>
          </article>
        `
      )
      .join("");

    atlasCommunityGrid.querySelectorAll("[data-run-acase]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const c = caseLibrary.getCaseById(btn.getAttribute("data-run-acase"));
        if (!c || !simEngine) return;
        if (activeSimController) activeSimController.destroy();
        activeSimController = simEngine.mount(atlasSimulatorMount, c, {
          onComplete(s) {
            lastSimSummary = s;
          },
          onSaveToNote(s) {
            lastSimSummary = s;
            saveStateToNote();
          }
        });
        switchTab("simulator");
      });
    });

    atlasCommunityGrid.querySelectorAll("[data-dl-acase]").forEach((btn) => {
      btn.addEventListener("click", () => {
        caseLibrary.exportCaseAsJsonFile(btn.getAttribute("data-dl-acase"));
        showToast("success", "Archivo .JSON descargado.");
      });
    });
  }

  if (atlasImportJsonBtn && atlasImportJsonInput && caseLibrary) {
    atlasImportJsonBtn.addEventListener("click", () => atlasImportJsonInput.click());
    atlasImportJsonInput.addEventListener("change", () => {
      const file = atlasImportJsonInput.files && atlasImportJsonInput.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        const res = caseLibrary.importCaseFromJsonText(String(e.target.result || ""), session);
        atlasImportJsonInput.value = "";
        if (!res.ok) {
          showToast("error", res.message);
          return;
        }
        renderCommunityCases();
        if (activeSimController) activeSimController.destroy();
        activeSimController = simEngine.mount(atlasSimulatorMount, res.caseItem, {});
        switchTab("simulator");
        showToast("success", `Pre-caso "${res.caseItem.title}" cargado.`);
      };
      reader.readAsText(file);
    });
  }

  if (teacherAnatomyForm && dataApi) {
    teacherAnatomyForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const payload = {
        name: document.getElementById("tanName").value,
        latin: document.getElementById("tanLatin").value,
        system: document.getElementById("tanSystem").value,
        visualModel: document.getElementById("tanVisualModel").value,
        planes: document.getElementById("tanPlanes").value,
        neurovascular: document.getElementById("tanNeurovasc").value,
        landmark: document.getElementById("tanLandmark").value,
        lesion: document.getElementById("tanLesion").value
      };

      if (!payload.name || !payload.planes || !payload.landmark || !payload.lesion) {
        showToast("error", "Completa todos los campos anatómicos obligatorios.");
        return;
      }

      const res = dataApi.addTeacherRegion(session, payload);
      if (!res.ok) {
        showToast("error", res.message);
        return;
      }

      teacherAnatomyForm.reset();
      catalog = dataApi.getCatalog();
      selectedRegion = res.region;
      renderCatalog();
      renderSelectedRegion();
      mountRegionSimulation(selectedRegion);
      switchTab("dissector");
      showToast("success", `Región "${res.region.name}" incorporada al Atlas Anatómico.`);
    });
  }

  /* ==========================================================================
     5. GUARDADO Y RESTAURACIÓN EN NOTAS DE LIBRERÍA (APP-BRIDGE)
     ========================================================================== */
  function saveStateToNote() {
    if (!bridge || !selectedRegion) return;
    const savedState = {
      regionId: selectedRegion.id,
      rotX,
      rotY,
      zoomPct,
      exploded,
      activeLayers: { ...activeLayers },
      simSummary: lastSimSummary
    };

    const summary = lastSimSummary
      ? `${selectedRegion.name} (${selectedRegion.latin}) · Abordaje simulado (${lastSimSummary.score10}/10)`
      : `${selectedRegion.name} (${selectedRegion.latin}) · Abordaje: ${selectedRegion.landmark.slice(0, 70)}...`;

    const res = bridge.commitAppCaseToNote(session, {
      linkId: editingLinkId,
      appId: "atlas-anatomico",
      appName: "Atlas Anatómico Interactivo y Correlación Quirúrgica",
      category: "Anatomía Clínica y Quirúrgica",
      caseTitle: selectedRegion.name,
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

  if (saveAtlasToNoteBtn) {
    saveAtlasToNoteBtn.addEventListener("click", saveStateToNote);
  }

  function restoreInitialState() {
    const params = new URLSearchParams(window.location.search);
    if (params.get("linkId")) editingLinkId = params.get("linkId");

    if (params.get("state")) {
      try {
        const st = JSON.parse(params.get("state"));
        const id = st.regionId || st.structureId || "";
        const found = catalog.find((r) => r.id === id);
        if (found) selectedRegion = found;
        if (typeof st.rotX === "number") rotX = st.rotX;
        if (typeof st.rotY === "number") rotY = st.rotY;
        if (typeof st.zoomPct === "number") {
          zoomPct = st.zoomPct;
          if (atlasZoomSlider) atlasZoomSlider.value = String(zoomPct);
        }
        if (typeof st.exploded === "boolean") exploded = st.exploded;
        if (st.activeLayers) activeLayers = Object.assign(activeLayers, st.activeLayers);
      } catch (err) {
        console.warn("No se pudo restaurar state en Atlas Anatómico", err);
      }
    }

    const staged = caseLibrary ? caseLibrary.consumeStagedCase("atlas-anatomico") : null;
    const precaseId = params.get("precaseId");
    const handoff = staged || (precaseId && caseLibrary ? caseLibrary.getCaseById(precaseId) : null);

    renderCatalog();
    renderSelectedRegion();
    renderCommunityCases();

    if (handoff && simEngine) {
      if (activeSimController) activeSimController.destroy();
      activeSimController = simEngine.mount(atlasSimulatorMount, handoff, {
        onComplete(s) {
          lastSimSummary = s;
        },
        onSaveToNote(s) {
          lastSimSummary = s;
          saveStateToNote();
        }
      });
      switchTab("simulator");
    } else if (selectedRegion) {
      mountRegionSimulation(selectedRegion);
    }
  }

  syncBridgeUI();
  restoreInitialState();
})();