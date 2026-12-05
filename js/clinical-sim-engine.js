/* ==========================================================================
   MCME Medical Courses - Motor Universal de Simulación Clínica Cronometrada
   Archivo: js/clinical-sim-engine.js
   Versión: v1.3.0
   Propósito: Ejecutar escenarios médicos realistas con monitor multiparámetro
              (FC, PA, FR, SpO2, Temp, Glasgow), pausas de decisión con cuenta
              regresiva real, consecuencias fisiológicas ramificadas y resumen
              formativo basado en evidencia para las 5 Apps autónomas.
   ========================================================================== */

(function initClinicalSimulationEngine() {
  function escapeHTML(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  function injectEngineStylesOnce() {
    if (document.getElementById("mcmeClinicalSimEngineStyles")) return;
    const style = document.createElement("style");
    style.id = "mcmeClinicalSimEngineStyles";
    style.textContent = `
      .mcme-sim-shell {
        display: flex;
        flex-direction: column;
        gap: 16px;
        padding: 20px;
        border-radius: 22px;
        background: var(--bg-surface-elevated);
        border: 1px solid var(--border-strong);
        box-shadow: var(--shadow-card);
      }
      .mcme-sim-PatientBar {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
        padding-bottom: 12px;
        border-bottom: 1px solid var(--border-subtle);
      }
      .mcme-sim-vitals-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(115px, 1fr));
        gap: 10px;
      }
      .mcme-vital-box {
        padding: 10px 12px;
        border-radius: 14px;
        background: rgba(6, 16, 29, 0.88);
        border: 1px solid rgba(56, 189, 248, 0.28);
        color: #f1f5f9;
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .mcme-vital-box__label {
        font-size: 0.68rem;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: #94a3b8;
      }
      .mcme-vital-box__val {
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 1.15rem;
        font-weight: 800;
      }
      .mcme-vital--hr { color: #4ade80; }
      .mcme-vital--bp { color: #38bdf8; }
      .mcme-vital--spo2 { color: #22d3ee; }
      .mcme-vital--rr { color: #facc15; }
      .mcme-vital--temp { color: #fb923c; }
      .mcme-vital--alert {
        border-color: rgba(239, 68, 68, 0.78);
        box-shadow: 0 0 0 2px rgba(239, 68, 68, 0.18);
      }
      .mcme-sim-timer-track {
        width: 100%;
        height: 8px;
        border-radius: 999px;
        background: var(--bg-input);
        overflow: hidden;
      }
      .mcme-sim-timer-fill {
        height: 100%;
        border-radius: 999px;
        background: linear-gradient(90deg, #0ea5e9 0%, #38bdf8 60%, #f59e0b 100%);
        transition: width 350ms linear, background 250ms ease;
      }
      .mcme-sim-timer-fill.is-urgent {
        background: linear-gradient(90deg, #ef4444 0%, #f97316 100%);
      }
      .mcme-sim-option-btn {
        width: 100%;
        text-align: left;
        padding: 13px 15px;
        border-radius: 15px;
        background: var(--bg-surface);
        border: 1px solid var(--border-subtle);
        color: var(--text-primary);
        font-size: 0.88rem;
        font-weight: 600;
        line-height: 1.45;
        display: flex;
        align-items: flex-start;
        gap: 10px;
        transition: transform 180ms ease, border-color 180ms ease, background 180ms ease;
      }
      .mcme-sim-option-btn:hover:not(:disabled) {
        transform: translateX(3px);
        border-color: var(--text-accent);
        background: var(--bg-hover);
      }
      .mcme-sim-feedback {
        padding: 14px 16px;
        border-radius: 15px;
        font-size: 0.86rem;
        line-height: 1.5;
        border: 1px solid var(--border-strong);
      }
      .mcme-sim-feedback--optimal {
        background: rgba(16, 185, 129, 0.12);
        border-color: rgba(16, 185, 129, 0.45);
      }
      .mcme-sim-feedback--suboptimal {
        background: rgba(245, 158, 11, 0.13);
        border-color: rgba(245, 158, 11, 0.45);
      }
      .mcme-sim-feedback--critical {
        background: rgba(239, 68, 68, 0.13);
        border-color: rgba(239, 68, 68, 0.48);
      }
    `;
    document.head.appendChild(style);
  }

  function mountClinicalSimulator(containerEl, casePayload, callbacks) {
    if (!containerEl || !casePayload) return null;
    injectEngineStylesOnce();

    const cb = callbacks || {};
    const scenario = casePayload.scenarioConfig || {};
    const steps = Array.isArray(scenario.steps) ? scenario.steps : [];
    const baseVitals = Object.assign(
      { hr: 92, sbp: 120, dbp: 76, rr: 18, spo2: 97, temp: 36.8, gcs: 15 },
      scenario.initialVitals || {}
    );

    let state = {
      status: "briefing", // briefing | active_step | step_feedback | completed
      isPaused: false,
      currentStepIndex: 0,
      remainingSec: Number((steps[0] && steps[0].timeLimitSec) || scenario.timeLimitSec || 45),
      stepTotalSec: Number((steps[0] && steps[0].timeLimitSec) || scenario.timeLimitSec || 45),
      vitals: { ...baseVitals },
      decisionsLog: [],
      lastFeedback: null
    };

    let intervalId = null;

    function stopTimer() {
      if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
      }
    }

    function applyVitalsDelta(delta) {
      if (!delta) return;
      state.vitals.hr = clamp(Math.round(state.vitals.hr + (delta.hr || 0)), 30, 210);
      state.vitals.sbp = clamp(Math.round(state.vitals.sbp + (delta.sbp || 0)), 50, 240);
      state.vitals.dbp = clamp(Math.round(state.vitals.dbp + (delta.dbp || 0)), 30, 145);
      state.vitals.rr = clamp(Math.round(state.vitals.rr + (delta.rr || 0)), 6, 48);
      state.vitals.spo2 = clamp(Math.round(state.vitals.spo2 + (delta.spo2 || 0)), 65, 100);
      state.vitals.temp = Number(clamp(state.vitals.temp + (delta.temp || 0), 33.0, 41.8).toFixed(1));
      if (delta.gcs) {
        state.vitals.gcs = clamp(Math.round(state.vitals.gcs + delta.gcs), 3, 15);
      }
    }

    function startStepTimer() {
      stopTimer();
      intervalId = setInterval(() => {
        if (state.status !== "active_step" || state.isPaused) return;
        state.remainingSec = Math.max(0, state.remainingSec - 1);
        updateTimerHUD();
        if (state.remainingSec <= 0) {
          handleTimeout();
        }
      }, 1000);
    }

    function updateTimerHUD() {
      const numEl = containerEl.querySelector("[data-sim-timer-label]");
      const barEl = containerEl.querySelector("[data-sim-timer-fill]");
      if (numEl) {
        numEl.textContent = `${state.remainingSec}s`;
      }
      if (barEl) {
        const pct = state.stepTotalSec > 0 ? Math.round((state.remainingSec / state.stepTotalSec) * 100) : 0;
        barEl.style.width = `${pct}%`;
        barEl.classList.toggle("is-urgent", state.remainingSec <= 10);
      }
    }

    function handleTimeout() {
      stopTimer();
      const step = steps[state.currentStepIndex];
      if (!step) return;
      applyVitalsDelta({ hr: 16, sbp: -14, dbp: -8, rr: 4, spo2: -3, temp: 0.2 });

      const entry = {
        stepId: step.id,
        clockLabel: step.clockLabel,
        chosenLabel: "Tiempo límite agotado (retraso terapéutico)",
        quality: "critical",
        feedback:
          "El tiempo de respuesta se agotó sin intervención médica oportuna. En un escenario clínico real, la demora deteriora la perfusión y la estabilidad hemodinámica del paciente."
      };
      state.decisionsLog.push(entry);
      state.lastFeedback = entry;
      state.status = "step_feedback";
      render();
    }

    function chooseOption(option) {
      stopTimer();
      const step = steps[state.currentStepIndex];
      applyVitalsDelta(option.vitalsDelta || {});

      const entry = {
        stepId: step.id,
        clockLabel: step.clockLabel,
        chosenLabel: option.label,
        quality: option.quality || "suboptimal",
        feedback: option.feedback || "Conducta registrada.",
        nextStepId: option.nextStepId
      };
      state.decisionsLog.push(entry);
      state.lastFeedback = entry;
      state.status = "step_feedback";
      render();
    }

    function advanceNextStep() {
      const last = state.lastFeedback;
      let nextIdx = -1;

      if (last && last.nextStepId) {
        nextIdx = steps.findIndex((s) => s.id === last.nextStepId);
      } else if (last && last.nextStepId === undefined) {
        nextIdx = state.currentStepIndex + 1 < steps.length ? state.currentStepIndex + 1 : -1;
      }

      if (nextIdx >= 0 && steps[nextIdx]) {
        state.currentStepIndex = nextIdx;
        state.stepTotalSec = Number(steps[nextIdx].timeLimitSec || scenario.timeLimitSec || 45);
        state.remainingSec = state.stepTotalSec;
        state.status = "active_step";
        render();
        startStepTimer();
      } else {
        state.status = "completed";
        render();
        if (typeof cb.onComplete === "function") {
          cb.onComplete(getSummarySnapshot());
        }
      }
    }

    function computeScore10() {
      if (!state.decisionsLog.length) return 0;
      const sum = state.decisionsLog.reduce((acc, d) => {
        if (d.quality === "optimal") return acc + 10;
        if (d.quality === "suboptimal") return acc + 6;
        return acc + 2;
      }, 0);
      return Number((sum / state.decisionsLog.length).toFixed(1));
    }

    function getSummarySnapshot() {
      return {
        caseTitle: casePayload.title,
        specialty: casePayload.specialty || "Clínica",
        score10: computeScore10(),
        finalVitals: { ...state.vitals },
        decisionsCount: state.decisionsLog.length,
        decisionsLog: [...state.decisionsLog]
      };
    }

    function renderVitalsBar() {
      const v = state.vitals;
      const hrAlert = v.hr > 120 || v.hr < 50 ? "mcme-vital--alert" : "";
      const bpAlert = v.sbp < 90 || v.sbp > 180 ? "mcme-vital--alert" : "";
      const spo2Alert = v.spo2 < 92 ? "mcme-vital--alert" : "";

      return `
        <div class="mcme-sim-vitals-grid" aria-label="Monitor fisiológico multiparámetro">
          <div class="mcme-vital-box ${hrAlert}">
            <span class="mcme-vital-box__label">FC (lpm)</span>
            <span class="mcme-vital-box__val mcme-vital--hr">♥ ${v.hr}</span>
          </div>
          <div class="mcme-vital-box ${bpAlert}">
            <span class="mcme-vital-box__label">PA (mmHg)</span>
            <span class="mcme-vital-box__val mcme-vital--bp">${v.sbp}/${v.dbp}</span>
          </div>
          <div class="mcme-vital-box ${spo2Alert}">
            <span class="mcme-vital-box__label">SpO₂ (%)</span>
            <span class="mcme-vital-box__val mcme-vital--spo2">${v.spo2}%</span>
          </div>
          <div class="mcme-vital-box">
            <span class="mcme-vital-box__label">FR (rpm)</span>
            <span class="mcme-vital-box__val mcme-vital--rr">${v.rr}</span>
          </div>
          <div class="mcme-vital-box">
            <span class="mcme-vital-box__label">Temp (°C)</span>
            <span class="mcme-vital-box__val mcme-vital--temp">${v.temp}°C</span>
          </div>
          <div class="mcme-vital-box">
            <span class="mcme-vital-box__label">Glasgow</span>
            <span class="mcme-vital-box__val" style="color:#e2e8f0;">${v.gcs}/15</span>
          </div>
        </div>
      `;
    }

    function render() {
      const p = casePayload.patient || {};
      const patientHeader = `
        <div class="mcme-sim-PatientBar">
          <div>
            <span style="font-size:0.7rem; font-weight:800; text-transform:uppercase; color:var(--text-accent);">
              Simulación Clínica Educativa en Tiempo Real · ${escapeHTML(casePayload.specialty || "Urgencias")}
            </span>
            <h3 style="font-size:1.08rem; font-weight:800;">${escapeHTML(casePayload.title)}</h3>
            <p style="font-size:0.8rem; color:var(--text-secondary);">
              <strong>${escapeHTML(p.name || "Paciente")}</strong> · ${escapeHTML(p.age || 35)} años · ${escapeHTML(p.sex || "Indistinto")} · ${escapeHTML(p.weightKg || 70)} kg · Llegada: ${escapeHTML(p.arrivalTime || "08:00 h")}
            </p>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            ${
              state.status === "active_step"
                ? `<button type="button" class="btn btn--secondary btn--sm" data-sim-pause-btn>${state.isPaused ? "▶ Reanudar reloj" : "⏸ Pausar análisis"}</button>`
                : ""
            }
            <button type="button" class="btn btn--secondary btn--sm" data-sim-reset-btn>↺ Reiniciar escenario</button>
          </div>
        </div>
      `;

      let bodyHTML = "";

      if (state.status === "briefing") {
        bodyHTML = `
          <div style="display:flex; flex-direction:column; gap:12px;">
            <div class="clinical-result-box">
              <strong>Ficha de ingreso y contexto clínico:</strong>
              <p style="margin-top:4px;">${escapeHTML(casePayload.clinicalSummary || "")}</p>
              <p style="margin-top:6px; font-size:0.8rem; color:var(--text-secondary);">
                <strong>Sitio / Motivo:</strong> ${escapeHTML(p.exposureSite || "No especificado")} ·
                <strong>Antecedentes:</strong> ${escapeHTML(p.comorbidities || "Ninguno")} ·
                <strong>Alergias:</strong> ${escapeHTML(p.allergies || "Negadas")}
              </p>
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
              <span style="font-size:0.8rem; color:var(--text-muted);">
                Consta de <strong>${steps.length}</strong> pausa(s) crítica(s) con límite de tiempo y evolución de signos vitales.
              </span>
              <button type="button" class="btn btn--primary" data-sim-start-btn>
                ▶ Iniciar Escenario Clínico Real
              </button>
            </div>
          </div>
        `;
      } else if (state.status === "active_step") {
        const step = steps[state.currentStepIndex];
        const pct = state.stepTotalSec > 0 ? Math.round((state.remainingSec / state.stepTotalSec) * 100) : 100;
        const optionsHTML = (step.options || [])
          .map(
            (opt, idx) => `
              <button type="button" class="mcme-sim-option-btn" data-sim-opt-idx="${idx}">
                <span style="font-weight:800; color:var(--text-accent);">${String.fromCharCode(65 + idx)}.</span>
                <span>${escapeHTML(opt.label)}</span>
              </button>
            `
          )
          .join("");

        bodyHTML = `
          <div style="display:flex; flex-direction:column; gap:12px;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:10px;">
              <span style="font-size:0.8rem; font-weight:800; color:var(--text-accent);">
                ⏱ ${escapeHTML(step.clockLabel || `Etapa ${state.currentStepIndex + 1}`)}
              </span>
              <span style="font-size:0.84rem; font-weight:800;">
                Tiempo de respuesta: <strong data-sim-timer-label style="color:var(--text-accent);">${state.remainingSec}s</strong>
              </span>
            </div>
            <div class="mcme-sim-timer-track">
              <div class="mcme-sim-timer-fill ${state.remainingSec <= 10 ? "is-urgent" : ""}" data-sim-timer-fill style="width:${pct}%;"></div>
            </div>
            <div class="clinical-result-box">
              <p>${escapeHTML(step.narrative)}</p>
            </div>
            <div style="display:flex; flex-direction:column; gap:8px;">
              ${optionsHTML}
            </div>
          </div>
        `;
      } else if (state.status === "step_feedback") {
        const fb = state.lastFeedback;
        const badgeLabel =
          fb.quality === "optimal"
            ? "✓ Conducta Médica Óptima"
            : fb.quality === "suboptimal"
            ? "⚠ Conducta Subóptima / Parcial"
            : "✕ Riesgo Clínico / Contraindicación";

        bodyHTML = `
          <div style="display:flex; flex-direction:column; gap:12px;">
            <div class="mcme-sim-feedback mcme-sim-feedback--${fb.quality}">
              <strong style="display:block; margin-bottom:4px;">${badgeLabel} (${escapeHTML(fb.clockLabel || "")})</strong>
              <p style="font-size:0.82rem; opacity:0.9; margin-bottom:6px;"><strong>Tu elección:</strong> ${escapeHTML(fb.chosenLabel)}</p>
              <p>${escapeHTML(fb.feedback)}</p>
            </div>
            <div style="display:flex; justify-content:flex-end;">
              <button type="button" class="btn btn--primary" data-sim-next-btn>
                Continuar evolución del paciente →
              </button>
            </div>
          </div>
        `;
      } else if (state.status === "completed") {
        const score = computeScore10();
        const logHTML = state.decisionsLog
          .map(
            (d, i) => `
              <li style="padding:10px 12px; border-radius:12px; background:var(--bg-input); font-size:0.82rem;">
                <strong>Etapa ${i + 1} (${escapeHTML(d.clockLabel || "")}):</strong> ${escapeHTML(d.chosenLabel)}
                <p style="margin-top:4px; color:var(--text-secondary);">${escapeHTML(d.feedback)}</p>
              </li>
            `
          )
          .join("");

        bodyHTML = `
          <div style="display:flex; flex-direction:column; gap:14px;">
            <div class="clinical-result-box">
              <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                <strong style="font-size:1rem;">Desenlace del Escenario Clínico</strong>
                <span style="padding:4px 12px; border-radius:999px; font-weight:800; background:var(--bg-surface-elevated); color:var(--text-accent);">
                  Precisión clínica: ${score} / 10
                </span>
              </div>
              <p style="margin-top:6px; font-size:0.84rem; color:var(--text-secondary);">
                Signos vitales al cierre: FC ${state.vitals.hr} lpm · PA ${state.vitals.sbp}/${state.vitals.dbp} mmHg · SpO₂ ${state.vitals.spo2}% · Glasgow ${state.vitals.gcs}/15.
              </p>
            </div>
            <ul style="list-style:none; display:flex; flex-direction:column; gap:8px;">
              ${logHTML}
            </ul>
            <div style="display:flex; gap:10px; flex-wrap:wrap; justify-content:flex-end;">
              ${
                typeof cb.onSaveToNote === "function"
                  ? `<button type="button" class="btn btn--primary btn--sm" data-sim-save-note-btn>📝 Guardar resultado en Nota de Librería</button>`
                  : ""
              }
              <button type="button" class="btn btn--secondary btn--sm" data-sim-reset-btn>↺ Repetir simulación</button>
            </div>
          </div>
        `;
      }

      containerEl.innerHTML = `
        <div class="mcme-sim-shell sim-panel-card">
          ${patientHeader}
          ${renderVitalsBar()}
          ${bodyHTML}
        </div>
      `;

      const startBtn = containerEl.querySelector("[data-sim-start-btn]");
      const pauseBtn = containerEl.querySelector("[data-sim-pause-btn]");
      const nextBtn = containerEl.querySelector("[data-sim-next-btn]");
      const saveNoteBtn = containerEl.querySelector("[data-sim-save-note-btn]");
      const resetBtns = containerEl.querySelectorAll("[data-sim-reset-btn]");
      const optBtns = containerEl.querySelectorAll("[data-sim-opt-idx]");

      if (startBtn) {
        startBtn.addEventListener("click", () => {
          if (!steps.length) return;
          state.status = "active_step";
          state.currentStepIndex = 0;
          state.stepTotalSec = Number(steps[0].timeLimitSec || scenario.timeLimitSec || 45);
          state.remainingSec = state.stepTotalSec;
          state.isPaused = false;
          render();
          startStepTimer();
        });
      }

      if (pauseBtn) {
        pauseBtn.addEventListener("click", () => {
          state.isPaused = !state.isPaused;
          render();
        });
      }

      if (nextBtn) {
        nextBtn.addEventListener("click", advanceNextStep);
      }

      if (saveNoteBtn && typeof cb.onSaveToNote === "function") {
        saveNoteBtn.addEventListener("click", () => cb.onSaveToNote(getSummarySnapshot()));
      }

      resetBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          stopTimer();
          state = {
            status: "briefing",
            isPaused: false,
            currentStepIndex: 0,
            remainingSec: Number((steps[0] && steps[0].timeLimitSec) || scenario.timeLimitSec || 45),
            stepTotalSec: Number((steps[0] && steps[0].timeLimitSec) || scenario.timeLimitSec || 45),
            vitals: { ...baseVitals },
            decisionsLog: [],
            lastFeedback: null
          };
          render();
        });
      });

      optBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = Number(btn.getAttribute("data-sim-opt-idx"));
          const step = steps[state.currentStepIndex];
          if (step && step.options && step.options[idx]) {
            chooseOption(step.options[idx]);
          }
        });
      });
    }

    render();

    return {
      destroy: stopTimer,
      getSummarySnapshot
    };
  }

  window.MCME_CLINICAL_SIM = {
    mount: mountClinicalSimulator
  };
})();