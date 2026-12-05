/* ==========================================================================
   MCME Medical Courses - Controlador del Hub Lanzador + Biblioteca de Casos
   Archivo: apps/apps.js
   Versión: v1.3.0
   Propósito:
   1) Servir como Catálogo Lanzador desacoplado hacia las 5 Apps autónomas
      (/apps/biotox-3d/, /apps/codex-antidotos/, /apps/casos-clinicos/,
       /apps/atlas-anatomico/, /apps/farmacodinamia/).
   2) Redirigir transparentemente enlaces legados (?app=toxicologia-3d, etc.)
      conservando noteId, linkId y state intactos.
   3) Operar la Biblioteca Comunitaria de Casos (explorar, filtrar, importar,
      descargar .JSON, previsualizar y crear pre-casos cronometrados).
   ========================================================================== */

(function initAppsHubAndCaseLibrary() {
  const SESSION_KEY = "mcme_active_session_v1";
  const bridge = window.MCME_APP_BRIDGE;
  const caseStore = window.MCME_CASE_LIBRARY;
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
    window.location.replace("../login/login.html");
    return;
  }

  // Redirección automática si otro módulo (ej. libro o nota guardada) solicitó una App directa via ?app=...
  const urlParams = new URLSearchParams(window.location.search);
  const requestedAppParam = urlParams.get("app");
  if (requestedAppParam && bridge && typeof bridge.buildAppUrl === "function") {
    const forwardParams = {};
    urlParams.forEach((val, key) => {
      if (key !== "app") forwardParams[key] = val;
    });
    window.location.replace(bridge.buildAppUrl(requestedAppParam, forwardParams));
    return;
  }

  const appsToast = document.getElementById("appsToast");
  const activeNoteLinkBanner = document.getElementById("activeNoteLinkBanner");
  const activeNoteLinkDesc = document.getElementById("activeNoteLinkDesc");
  const cancelNoteLinkBridgeBtn = document.getElementById("cancelNoteLinkBridgeBtn");

  const tabButtons = document.querySelectorAll("[data-hub-tab]");
  const viewPanels = {
    launcher: document.getElementById("hubViewLauncher"),
    library: document.getElementById("hubViewLibrary"),
    builder: document.getElementById("hubViewBuilder")
  };

  const appsLauncherGrid = document.getElementById("appsLauncherGrid");
  const communityCasesCountBadge = document.getElementById("communityCasesCountBadge");
  const communityCasesGrid = document.getElementById("communityCasesGrid");
  const caseSearchInput = document.getElementById("caseSearchInput");
  const caseAppFilterSelect = document.getElementById("caseAppFilterSelect");
  const caseRoleFilterSelect = document.getElementById("caseRoleFilterSelect");
  const triggerImportJsonBtn = document.getElementById("triggerImportJsonBtn");
  const importCaseJsonInput = document.getElementById("importCaseJsonInput");
  const goCreateCaseBtn = document.getElementById("goCreateCaseBtn");

  const precaseBuilderForm = document.getElementById("precaseBuilderForm");
  const builderStepsContainer = document.getElementById("builderStepsContainer");
  const addDecisionStepBtn = document.getElementById("addDecisionStepBtn");
  const resetBuilderFormBtn = document.getElementById("resetBuilderFormBtn");

  const inlinePreviewSimSection = document.getElementById("inlinePreviewSimSection");
  const inlinePreviewSimMount = document.getElementById("inlinePreviewSimMount");
  const closeInlinePreviewSimBtn = document.getElementById("closeInlinePreviewSimBtn");

  let toastTimer = null;
  let activePreviewInstance = null;
  let builderStepCounter = 0;

  function escapeHTML(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(type, message) {
    if (!appsToast) return;
    appsToast.className = `alert-banner is-visible alert-banner--${type}`;
    appsToast.textContent = message;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      appsToast.className = "alert-banner";
    }, 4400);
  }

  function switchTab(targetTab) {
    tabButtons.forEach((btn) => {
      const isMatch = btn.getAttribute("data-hub-tab") === targetTab;
      btn.classList.toggle("is-active", isMatch);
      btn.setAttribute("aria-selected", isMatch ? "true" : "false");
    });

    Object.entries(viewPanels).forEach(([key, panel]) => {
      if (panel) panel.classList.toggle("is-active", key === targetTab);
    });
  }

  tabButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      switchTab(btn.getAttribute("data-hub-tab"));
    });
  });

  if (urlParams.get("tab") === "library") {
    switchTab("library");
  } else if (urlParams.get("tab") === "builder") {
    switchTab("builder");
  }

  // Contexto activo si el usuario entró desde "Vincular una App" en Librería
  function syncNoteBridgeBanner() {
    if (!bridge || !activeNoteLinkBanner) return;
    const ctx = bridge.getActiveNoteBridgeContext();
    if (ctx && ctx.noteId) {
      activeNoteLinkBanner.classList.add("is-visible");
      activeNoteLinkDesc.textContent = `Estás vinculando un caso clínico interactivo a "${ctx.noteTitle || "Nota activa"}". Abre cualquiera de las 5 Apps autónomas y pulsa "Guardar caso en Nota".`;
    } else {
      activeNoteLinkBanner.classList.remove("is-visible");
    }
  }

  if (cancelNoteLinkBridgeBtn && bridge) {
    cancelNoteLinkBridgeBtn.addEventListener("click", () => {
      const ctx = bridge.getActiveNoteBridgeContext();
      const backUrl = (ctx && ctx.resolvedReturnUrl) || "../libreria/libreria.html";
      bridge.clearActiveNoteBridgeContext();
      window.location.href = backUrl;
    });
  }

  /* ==========================================================================
     1. RENDERIZADO DEL CATÁLOGO LANZADOR (5 APPS AUTÓNOMAS)
     ========================================================================== */
  function renderAppsLauncher() {
    if (!appsLauncherGrid || !bridge) return;
    const apps = bridge.getRegisteredApps();
    const allCases = caseStore ? caseStore.getAllCases() : [];

    appsLauncherGrid.innerHTML = apps
      .map((app) => {
        const linkedCasesCount = allCases.filter((c) => c.targetAppId === app.id).length;
        return `
          <article class="app-tile-btn">
            <div>
              <div class="app-tile__top">
                <div class="app-tile__icon" aria-hidden="true">${app.icon}</div>
                <span class="app-tile__badge">${escapeHTML(app.badge || app.category)}</span>
              </div>
              <span style="display:block; margin-top:12px; font-size:0.72rem; font-weight:800; text-transform:uppercase; color:var(--text-accent);">
                ${escapeHTML(app.category)}
              </span>
              <h2 style="font-size:1.12rem; font-weight:800; margin-top:3px; line-height:1.3;">
                ${escapeHTML(app.name)}
              </h2>
              <p style="font-size:0.84rem; color:var(--text-secondary); margin-top:8px; line-height:1.5;">
                ${escapeHTML(app.description)}
              </p>
            </div>

            <div class="app-tile__actions">
              <button
                type="button"
                class="btn--link"
                data-filter-cases-for-app="${escapeHTML(app.id)}"
                style="font-size:0.79rem;"
              >
                🗂️ ${linkedCasesCount} pre-caso(s) listos
              </button>
              <a href="${escapeHTML(app.url)}" class="btn btn--primary btn--sm">
                Abrir App autónoma →
              </a>
            </div>
          </article>
        `;
      })
      .join("");

    appsLauncherGrid.querySelectorAll("[data-filter-cases-for-app]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetId = btn.getAttribute("data-filter-cases-for-app");
        if (caseAppFilterSelect) caseAppFilterSelect.value = targetId;
        renderCommunityCases();
        switchTab("library");
      });
    });
  }

  /* ==========================================================================
     2. RENDERIZADO DE LA BIBLIOTECA COMUNITARIA DE CASOS
     ========================================================================== */
  function renderCommunityCases() {
    if (!communityCasesGrid || !caseStore || !bridge) return;

    const totalAll = caseStore.getAllCases().length;
    if (communityCasesCountBadge) {
      communityCasesCountBadge.textContent = String(totalAll);
    }

    const filtered = caseStore.getAllCases({
      query: caseSearchInput ? caseSearchInput.value : "",
      targetAppId: caseAppFilterSelect ? caseAppFilterSelect.value : "all",
      authorRole: caseRoleFilterSelect ? caseRoleFilterSelect.value : "all"
    });

    if (!filtered.length) {
      communityCasesGrid.innerHTML = `
        <div class="soft-pending-box" style="grid-column: 1 / -1;">
          <span class="soft-pending-box__title">Sin pre-casos coincidentes</span>
          <p class="soft-pending-box__note">Ajusta los filtros de búsqueda o crea un nuevo escenario clínico en la pestaña "Crear Pre-Caso Clínico".</p>
        </div>
      `;
      return;
    }

    communityCasesGrid.innerHTML = filtered
      .map((item) => {
        const appMeta = bridge.getAppById(item.targetAppId);
        const p = item.patient || {};
        const stepsCount =
          item.scenarioConfig && Array.isArray(item.scenarioConfig.steps)
            ? item.scenarioConfig.steps.length
            : 0;
        const canDelete =
          session.role === "teacher" ||
          String(item.authorEmail || "").toLowerCase() === String(session.email || "").toLowerCase();

        return `
          <article class="case-lib-card">
            <div style="display:flex; flex-direction:column; gap:10px;">
              <div class="case-lib-card__meta">
                <span class="case-chip">${appMeta.icon} ${escapeHTML(appMeta.shortName || appMeta.name)}</span>
                <span class="case-chip ${item.authorRole === "teacher" ? "case-chip--teacher" : ""}">
                  ${item.authorRole === "teacher" ? "👨‍⚕️ Docente" : "🎓 Alumno"} · ${escapeHTML(item.difficulty || "Intermedio")}
                </span>
              </div>

              <h3 style="font-size:1.02rem; font-weight:800; line-height:1.34;">
                ${escapeHTML(item.title)}
              </h3>

              <p style="font-size:0.83rem; color:var(--text-secondary); line-height:1.48;">
                ${escapeHTML(item.clinicalSummary)}
              </p>

              <div class="case-lib-card__patient">
                <strong>Paciente:</strong> ${escapeHTML(p.name || "Simulado")} (${escapeHTML(p.age || 35)}a, ${escapeHTML(p.sex || "")}, ${escapeHTML(p.weightKg || 70)} kg)<br />
                <strong>Exposición / Sitio:</strong> ${escapeHTML(p.exposureSite || "Urgencias")}<br />
                <strong>Llegada:</strong> ${escapeHTML(p.arrivalTime || "08:00 h")} · <strong>Etapas:</strong> ${stepsCount} pausa(s)
              </div>
            </div>

            <div class="case-lib-card__footer">
              <span style="font-size:0.73rem; color:var(--text-muted);">
                Por ${escapeHTML(item.authorName)} · ⬇ ${Number(item.downloads || 0)}
              </span>

              <div style="display:flex; gap:6px; flex-wrap:wrap;">
                <button type="button" class="btn btn--secondary btn--sm" data-preview-case="${escapeHTML(item.id)}" title="Simular vista rápida aquí">
                  ▶ Probar
                </button>
                <button type="button" class="btn btn--secondary btn--sm" data-export-case="${escapeHTML(item.id)}" title="Descargar archivo .JSON del pre-caso">
                  ⬇ .JSON
                </button>
                ${
                  canDelete
                    ? `<button type="button" class="btn btn--secondary btn--sm" data-delete-case="${escapeHTML(item.id)}" title="Eliminar pre-caso">🗑</button>`
                    : ""
                }
                <button type="button" class="btn btn--primary btn--sm" data-launch-case="${escapeHTML(item.id)}">
                  Cargar en App →
                </button>
              </div>
            </div>
          </article>
        `;
      })
      .join("");

    communityCasesGrid.querySelectorAll("[data-launch-case]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const caseId = btn.getAttribute("data-launch-case");
        const staged = caseStore.stageCaseForLaunch(caseId);
        if (!staged) return;
        window.location.href = bridge.buildAppUrl(staged.targetAppId, { precaseId: staged.id });
      });
    });

    communityCasesGrid.querySelectorAll("[data-export-case]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const caseId = btn.getAttribute("data-export-case");
        caseStore.exportCaseAsJsonFile(caseId);
        renderCommunityCases();
        showToast("success", "Archivo JSON del pre-caso descargado correctamente.");
      });
    });

    communityCasesGrid.querySelectorAll("[data-preview-case]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = caseStore.getCaseById(btn.getAttribute("data-preview-case"));
        if (!item || !simEngine || !inlinePreviewSimSection || !inlinePreviewSimMount) return;
        if (activePreviewInstance) activePreviewInstance.destroy();
        inlinePreviewSimSection.style.display = "flex";
        activePreviewInstance = simEngine.mount(inlinePreviewSimMount, item, {
          onSaveToNote(summary) {
            const res = bridge.commitAppCaseToNote(session, {
              appId: item.targetAppId,
              caseTitle: item.title,
              summary: `Calificación clínica ${summary.score10}/10 · PA final ${summary.finalVitals.sbp}/${summary.finalVitals.dbp} mmHg.`,
              savedState: { precaseId: item.id, simResult: summary }
            });
            showToast("success", res.message);
            if (res.redirectUrl) {
              setTimeout(() => {
                window.location.href = res.redirectUrl;
              }, 700);
            }
          }
        });
        inlinePreviewSimSection.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });

    communityCasesGrid.querySelectorAll("[data-delete-case]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const res = caseStore.deleteCommunityCase(btn.getAttribute("data-delete-case"), session);
        if (!res.ok) {
          showToast("error", res.message);
          return;
        }
        renderCommunityCases();
        showToast("info", "Pre-caso eliminado de la Biblioteca Comunitaria.");
      });
    });
  }

  if (closeInlinePreviewSimBtn) {
    closeInlinePreviewSimBtn.addEventListener("click", () => {
      if (activePreviewInstance) activePreviewInstance.destroy();
      if (inlinePreviewSimSection) inlinePreviewSimSection.style.display = "none";
    });
  }

  [caseSearchInput, caseAppFilterSelect, caseRoleFilterSelect].forEach((ctrl) => {
    if (!ctrl) return;
    ctrl.addEventListener("input", renderCommunityCases);
    ctrl.addEventListener("change", renderCommunityCases);
  });

  if (goCreateCaseBtn) {
    goCreateCaseBtn.addEventListener("click", () => switchTab("builder"));
  }

  if (triggerImportJsonBtn && importCaseJsonInput) {
    triggerImportJsonBtn.addEventListener("click", () => importCaseJsonInput.click());
    importCaseJsonInput.addEventListener("change", () => {
      const file = importCaseJsonInput.files && importCaseJsonInput.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        const res = caseStore.importCaseFromJsonText(String(e.target.result || ""), session);
        importCaseJsonInput.value = "";
        if (!res.ok) {
          showToast("error", res.message);
          return;
        }
        renderCommunityCases();
        renderAppsLauncher();
        showToast("success", `Pre-caso "${res.caseItem.title}" importado a tu Biblioteca.`);
      };
      reader.readAsText(file);
    });
  }

  /* ==========================================================================
     3. CONSTRUCTOR DINÁMICO DE ETAPAS CRONOMETRADAS Y RAMAS
     ========================================================================== */
  function appendBuilderStepCard(preset) {
    if (!builderStepsContainer) return;
    builderStepCounter += 1;
    const idx = builderStepCounter;
    const p = preset || {};

    const wrapper = document.createElement("div");
    wrapper.className = "builder-step-card";
    wrapper.setAttribute("data-builder-step", String(idx));

    wrapper.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
        <strong style="font-size:0.88rem; color:var(--text-accent);">Etapa Clínica #${idx}</strong>
        ${
          idx > 1
            ? `<button type="button" class="btn btn--secondary btn--sm" data-remove-step>Quitar etapa</button>`
            : ""
        }
      </div>

      <div class="builder-two-col">
        <div class="a-field">
          <label>Marca de tiempo evolutivo *</label>
          <input type="text" class="a-input" data-step-clock value="${escapeHTML(p.clockLabel || `T+00:${idx === 1 ? "00" : "30"} (Sala de Urgencias)`)}" required />
        </div>
        <div class="a-field">
          <label>Tiempo límite para decidir (segundos)</label>
          <input type="number" class="a-input" data-step-limit min="15" max="180" value="${Number(p.timeLimitSec || 45)}" />
        </div>
      </div>

      <div class="a-field">
        <label> Situación clínica y pregunta médica en esta pausa *</label>
        <textarea class="a-textarea" rows="2" data-step-narrative placeholder="Describe la evolución de los signos, hallazgos de laboratorio y qué debe decidir el médico..." required>${escapeHTML(p.narrative || "")}</textarea>
      </div>

      <div class="builder-two-col">
        <div class="a-field">
          <label>Opción Óptima (conducta correcta basada en evidencia) *</label>
          <input type="text" class="a-input" data-opt-optimal-label placeholder="Ej. Administrar faboterápico IV específico + cristaloides..." value="${escapeHTML(p.optOptimal || "")}" required />
        </div>
        <div class="a-field">
          <label>Explicación médica de la opción óptima *</label>
          <input type="text" class="a-input" data-opt-optimal-fb placeholder="Por qué estabiliza al paciente..." value="${escapeHTML(p.optOptimalFb || "")}" required />
        </div>

        <div class="a-field">
          <label>Opción Subóptima (parcial o tardía) *</label>
          <input type="text" class="a-input" data-opt-sub-label placeholder="Ej. Observación sin antídoto por 6 horas..." value="${escapeHTML(p.optSub || "")}" required />
        </div>
        <div class="a-field">
          <label>Consecuencia clínica de la opción subóptima *</label>
          <input type="text" class="a-input" data-opt-sub-fb placeholder="Qué complicación progresa..." value="${escapeHTML(p.optSubFb || "")}" required />
        </div>

        <div class="a-field">
          <label>Opción Crítica / Contraindicada *</label>
          <input type="text" class="a-input" data-opt-crit-label placeholder="Ej. Aplicar torniquete e incisión local..." value="${escapeHTML(p.optCrit || "")}" required />
        </div>
        <div class="a-field">
          <label>Riesgo fisiopatológico de la opción crítica *</label>
          <input type="text" class="a-input" data-opt-crit-fb placeholder="Por qué agrava necrosis o choque..." value="${escapeHTML(p.optCritFb || "")}" required />
        </div>
      </div>
    `;

    const rmBtn = wrapper.querySelector("[data-remove-step]");
    if (rmBtn) {
      rmBtn.addEventListener("click", () => wrapper.remove());
    }

    builderStepsContainer.appendChild(wrapper);
  }

  function resetBuilderSteps() {
    if (!builderStepsContainer) return;
    builderStepsContainer.innerHTML = "";
    builderStepCounter = 0;
    appendBuilderStepCard({
      clockLabel: "T+00:00 (Ingreso a Urgencias)",
      timeLimitSec: 45
    });
  }

  if (addDecisionStepBtn) {
    addDecisionStepBtn.addEventListener("click", () => appendBuilderStepCard());
  }

  if (resetBuilderFormBtn && precaseBuilderForm) {
    resetBuilderFormBtn.addEventListener("click", () => {
      precaseBuilderForm.reset();
      resetBuilderSteps();
    });
  }

  if (precaseBuilderForm) {
    precaseBuilderForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const submitter = event.submitter;
      const shouldLaunch = Boolean(submitter && submitter.getAttribute("name") === "saveAndLaunch");

      const title = document.getElementById("bTitle").value.trim();
      const exposureSite = document.getElementById("bExposureSite").value.trim();
      const arrivalTime = document.getElementById("bArrivalTime").value.trim();
      const clinicalSummary = document.getElementById("bClinicalSummary").value.trim();

      if (!title || !exposureSite || !arrivalTime || !clinicalSummary) {
        showToast("error", "Completa el título, sitio de exposición, hora de llegada y cuadro clínico inicial.");
        return;
      }

      const stepCards = Array.from(builderStepsContainer.querySelectorAll("[data-builder-step]"));
      const steps = [];

      for (let i = 0; i < stepCards.length; i++) {
        const card = stepCards[i];
        const narrative = card.querySelector("[data-step-narrative]").value.trim();
        const optOpt = card.querySelector("[data-opt-optimal-label]").value.trim();
        const optOptFb = card.querySelector("[data-opt-optimal-fb]").value.trim();
        const optSub = card.querySelector("[data-opt-sub-label]").value.trim();
        const optSubFb = card.querySelector("[data-opt-sub-fb]").value.trim();
        const optCrit = card.querySelector("[data-opt-crit-label]").value.trim();
        const optCritFb = card.querySelector("[data-opt-crit-fb]").value.trim();

        if (!narrative || !optOpt || !optSub || !optCrit) {
          showToast("error", `Completa la narrativa y las 3 opciones clínicas en la Etapa #${i + 1}.`);
          return;
        }

        const nextId = i + 1 < stepCards.length ? `custom-step-${i + 2}` : null;

        steps.push({
          id: `custom-step-${i + 1}`,
          clockLabel: card.querySelector("[data-step-clock]").value.trim() || `Etapa ${i + 1}`,
          timeLimitSec: Number(card.querySelector("[data-step-limit]").value || 45),
          narrative,
          options: [
            {
              id: `copt-${i + 1}-a`,
              label: optOpt,
              quality: "optimal",
              feedback: optOptFb || "Conducta médica óptima basada en guías.",
              vitalsDelta: { hr: -10, sbp: 6, dbp: 4, rr: -2, spo2: 2, temp: -0.2 },
              nextStepId: nextId
            },
            {
              id: `copt-${i + 1}-b`,
              label: optSub,
              quality: "suboptimal",
              feedback: optSubFb || "Conducta parcial; persiste progresión fisiopatológica.",
              vitalsDelta: { hr: 8, sbp: -6, dbp: -4, rr: 2, spo2: -1, temp: 0.2 },
              nextStepId: nextId
            },
            {
              id: `copt-${i + 1}-c`,
              label: optCrit,
              quality: "critical",
              feedback: optCritFb || "Conducta contraindicada con deterioro hemodinámico.",
              vitalsDelta: { hr: 20, sbp: -20, dbp: -12, rr: 5, spo2: -4, temp: 0.4 },
              nextStepId: nextId
            }
          ]
        });
      }

      const savedCase = caseStore.saveCommunityCase(session, {
        targetAppId: document.getElementById("bTargetApp").value,
        title,
        specialty: document.getElementById("bSpecialty").value.trim() || "Clínica",
        difficulty: document.getElementById("bDifficulty").value,
        patient: {
          name: document.getElementById("bPatientName").value.trim() || "Paciente Simulado",
          age: Number(document.getElementById("bPatientAge").value || 30),
          sex: document.getElementById("bPatientSex").value,
          weightKg: Number(document.getElementById("bPatientWeight").value || 70),
          exposureSite,
          arrivalTime,
          comorbidities: document.getElementById("bComorbidities").value.trim(),
          allergies: document.getElementById("bAllergies").value.trim()
        },
        clinicalSummary,
        scenarioConfig: {
          timeLimitSec: steps[0].timeLimitSec,
          initialVitals: {
            hr: Number(document.getElementById("bVitalHr").value || 100),
            sbp: Number(document.getElementById("bVitalSbp").value || 120),
            dbp: Number(document.getElementById("bVitalDbp").value || 78),
            rr: Number(document.getElementById("bVitalRr").value || 18),
            spo2: Number(document.getElementById("bVitalSpo2").value || 97),
            temp: Number(document.getElementById("bVitalTemp").value || 37.0),
            gcs: 15
          },
          steps
        }
      });

      precaseBuilderForm.reset();
      resetBuilderSteps();
      renderCommunityCases();
      renderAppsLauncher();

      if (shouldLaunch) {
        caseStore.stageCaseForLaunch(savedCase.id);
        window.location.href = bridge.buildAppUrl(savedCase.targetAppId, { precaseId: savedCase.id });
        return;
      }

      switchTab("library");
      showToast("success", `Pre-caso "${savedCase.title}" guardado en la Biblioteca Comunitaria.`);
    });
  }

  resetBuilderSteps();
  syncNoteBridgeBanner();
  renderAppsLauncher();
  renderCommunityCases();
})();