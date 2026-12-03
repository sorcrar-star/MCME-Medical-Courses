/* ==========================================================================
   MCME Medical Courses - Motor de Plugins de Apps Clínicas (Desacoplado)
   Archivo: apps/apps.js
   Versión: v1.0.0
   Propósito: Cada App se define como un plugin aislado con `render(container, savedState)`
              y `extractCaseData()`. Así podemos tener 5 o 50 Apps distintas sin
              generar dependencias cruzadas y todas guardan/restauran su caso exacto
              en las Notas de Librería mediante `js/app-bridge.js`.
   ========================================================================== */

(function initAppsEcosystem() {
    const SESSION_KEY = "mcme_active_session_v1";
    const bridge = window.MCME_APP_BRIDGE;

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

    const appsToast = document.getElementById("appsToast");
    const activeNoteLinkBanner = document.getElementById("activeNoteLinkBanner");
    const activeNoteLinkDesc = document.getElementById("activeNoteLinkDesc");
    const cancelNoteLinkBridgeBtn = document.getElementById("cancelNoteLinkBridgeBtn");
    const appsLauncherGrid = document.getElementById("appsLauncherGrid");
    const activeAppStage = document.getElementById("activeAppStage");

    let currentAppId = "toxicologia-3d";
    let restoredStateForCurrentApp = null;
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
        if (!appsToast) return;
        appsToast.className = `alert-banner is-visible alert-banner--${type}`;
        appsToast.textContent = msg;
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            appsToast.className = "alert-banner";
        }, 4200);
    }

    /* ==========================================================================
       REGISTRO DE PLUGINS CLÍNICOS INDEPENDIENTES
       ========================================================================== */
    const APP_PLUGINS = {
        /* 1. VISOR 3D DE TOXICOLOGÍA Y ESPECIES VENENOSAS (Ejemplo Araña Loxosceles / Latrodectus / Centruroides) */
        "toxicologia-3d": {
            id: "toxicologia-3d",
            name: "Visor 3D de Toxicología y Especies Venenosas",
            category: "Toxicología",
            mount(mountEl, initialState) {
                const st = initialState || {
                    species: "loxosceles",
                    severity: "grado2",
                    hoursSinceBite: 8,
                    rotX: 18,
                    rotY: -22,
                    caseNotes: ""
                };

                const SPECIES_DB = {
                    loxosceles: {
                        label: "Araña Violinista (Loxosceles reclusa)",
                        toxin: "Esfingomielinasa D (Dermonecrótica / Hemolítica)",
                        fab: "Reclusmyn (Faboterápico polivalente anti-Loxosceles)",
                        vials: { grado1: "1 vial IV", grado2: "2 viales IV + vigilar hemólisis", grado3: "4 viales IV en UCI (Viscerocutáneo)" },
                        svg: `<svg width="200" height="165" viewBox="0 0 200 165" fill="none">
                            <ellipse cx="100" cy="96" rx="22" ry="30" fill="#92400e" stroke="#f59e0b" stroke-width="2.5"/>
                            <circle cx="100" cy="56" r="16" fill="#b45309" stroke="#fbbf24" stroke-width="2"/>
                            <path d="M100 44 L95 58 L105 58 Z" fill="#451a03"/>
                            <path d="M84 52 Q50 20 26 30 M84 58 Q40 52 18 72 M86 64 Q45 92 26 118 M90 70 Q58 124 44 150" stroke="#fbbf24" stroke-width="4" stroke-linecap="round"/>
                            <path d="M116 52 Q150 20 174 30 M116 58 Q160 52 182 72 M114 64 Q155 92 174 118 M110 70 Q142 124 156 150" stroke="#fbbf24" stroke-width="4" stroke-linecap="round"/>
                        </svg>`
                    },
                    latrodectus: {
                        label: "Viuda Negra (Latrodectus mactans)",
                        toxin: "Alfa-Latrotoxina (Descarga presináptica masiva)",
                        fab: "Aracmyn Plus (Faboterápico anti-Latrodectus)",
                        vials: { grado1: "1 vial IV lento", grado2: "2 viales IV + control autonómico", grado3: "3 viales IV + monitoreo continuo" },
                        svg: `<svg width="200" height="165" viewBox="0 0 200 165" fill="none">
                            <circle cx="100" cy="98" r="28" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/>
                            <polygon points="92,88 108,88 100,98 108,108 92,108 100,98" fill="#ef4444"/>
                            <circle cx="100" cy="58" r="14" fill="#1e293b" stroke="#38bdf8" stroke-width="2"/>
                            <path d="M86 54 Q46 18 22 34 M86 60 Q38 60 18 82 M88 66 Q46 100 28 128 M92 72 Q60 130 48 152" stroke="#94a3b8" stroke-width="4" stroke-linecap="round"/>
                            <path d="M114 54 Q154 18 178 34 M114 60 Q162 60 182 82 M112 66 Q154 100 172 128 M108 72 Q140 130 152 152" stroke="#94a3b8" stroke-width="4" stroke-linecap="round"/>
                        </svg>`
                    },
                    centruroides: {
                        label: "Alacrán (Centruroides noxius / limpidus)",
                        toxin: "Beta-Neurotoxinas sobre canales de Sodio Nav",
                        fab: "Alacramyn (Faboterápico polivalente anti-alacrán)",
                        vials: { grado1: "1 a 2 viales IV", grado2: "2 a 3 viales IV", grado3: "4 a 6 viales IV urgente" },
                        svg: `<svg width="200" height="165" viewBox="0 0 200 165" fill="none">
                            <ellipse cx="100" cy="90" rx="18" ry="32" fill="#d97706" stroke="#fde68a" stroke-width="2"/>
                            <path d="M100 122 Q100 152 128 142 Q146 132 134 114" stroke="#f59e0b" stroke-width="7" stroke-linecap="round"/>
                            <circle cx="132" cy="110" r="6" fill="#ef4444"/>
                            <path d="M84 62 Q52 38 56 22 M116 62 Q148 38 144 22" stroke="#fbbf24" stroke-width="5" stroke-linecap="round"/>
                        </svg>`
                    }
                };

                mountEl.innerHTML = `
                    <div class="app-workspace-grid">
                        <div>
                            <div class="viewport-3d-stage" id="tox3dViewport">
                                <div id="tox3dRig" class="model-3d-rig"></div>
                                <div class="viewport-3d-hud">
                                    <span>🖱️ Arrastra o usa controles para rotar modelo 3D</span>
                                    <div style="display:flex; gap:6px; align-items:center;">
                                        <label style="font-size:0.7rem;">Giro Y</label>
                                        <input type="range" id="toxRotY" min="-65" max="65" value="${Number(st.rotY) || -22}" />
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div style="display:flex; flex-direction:column; gap:12px;">
                            <div class="a-field">
                                <label>Especie venenosa en estudio</label>
                                <select id="toxSpeciesSelect" class="a-select">
                                    <option value="loxosceles" ${st.species === "loxosceles" ? "selected" : ""}>🕷️ Araña Violinista (Loxosceles)</option>
                                    <option value="latrodectus" ${st.species === "latrodectus" ? "selected" : ""}>🕷️ Viuda Negra (Latrodectus)</option>
                                    <option value="centruroides" ${st.species === "centruroides" ? "selected" : ""}>🦂 Alacrán (Centruroides)</option>
                                </select>
                            </div>

                            <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                                <div class="a-field">
                                    <label>Estadio / Severidad clínica</label>
                                    <select id="toxSeveritySelect" class="a-select">
                                        <option value="grado1" ${st.severity === "grado1" ? "selected" : ""}>Grado I (Leve / Local)</option>
                                        <option value="grado2" ${st.severity === "grado2" ? "selected" : ""}>Grado II (Moderado)</option>
                                        <option value="grado3" ${st.severity === "grado3" ? "selected" : ""}>Grado III (Severo / Sistémico)</option>
                                    </select>
                                </div>
                                <div class="a-field">
                                    <label>Horas de evolución</label>
                                    <input type="number" id="toxHoursInput" class="a-input" min="1" max="120" value="${Number(st.hoursSinceBite) || 8}" />
                                </div>
                            </div>

                            <div class="a-field">
                                <label>Observaciones clínicas del caso</label>
                                <input type="text" id="toxCaseNotes" class="a-input" placeholder="Ej. Placa livedoide en antebrazo derecho..." value="${escapeHTML(st.caseNotes || "")}" />
                            </div>

                            <div id="toxClinicalOutput" class="clinical-result-box"></div>
                        </div>
                    </div>
                `;

                const rig = mountEl.querySelector("#tox3dRig");
                const rotSlider = mountEl.querySelector("#toxRotY");
                const spSel = mountEl.querySelector("#toxSpeciesSelect");
                const sevSel = mountEl.querySelector("#toxSeveritySelect");
                const hrsIn = mountEl.querySelector("#toxHoursInput");
                const notesIn = mountEl.querySelector("#toxCaseNotes");
                const outBox = mountEl.querySelector("#toxClinicalOutput");
                const viewport = mountEl.querySelector("#tox3dViewport");

                let rotX = Number(st.rotX) || 18;
                let rotY = Number(st.rotY) || -22;

                function syncView() {
                    const sp = SPECIES_DB[spSel.value] || SPECIES_DB.loxosceles;
                    rig.innerHTML = sp.svg;
                    rig.style.transform = `rotateX(${rotX}deg) rotateY(${rotY}deg)`;

                    const dose = sp.vials[sevSel.value] || sp.vials.grado2;
                    outBox.innerHTML = `
                        <strong>${escapeHTML(sp.label)}</strong><br>
                        <span><strong>Toxina principal:</strong> ${escapeHTML(sp.toxin)}</span><br>
                        <span><strong>Faboterápico:</strong> ${escapeHTML(sp.fab)}</span><br>
                        <span><strong>Esquema sugerido (${hrsIn.value}h evolución):</strong> ${escapeHTML(dose)}</span>
                    `;
                }

                rotSlider.addEventListener("input", () => {
                    rotY = Number(rotSlider.value);
                    syncView();
                });

                let dragging = false;
                let startX = 0;
                viewport.addEventListener("pointerdown", (e) => {
                    dragging = true;
                    startX = e.clientX;
                });
                window.addEventListener("pointerup", () => {
                    dragging = false;
                });
                viewport.addEventListener("pointermove", (e) => {
                    if (!dragging) return;
                    const dx = e.clientX - startX;
                    startX = e.clientX;
                    rotY = Math.max(-65, Math.min(65, rotY + dx * 0.45));
                    rotSlider.value = Math.round(rotY);
                    syncView();
                });

                [spSel, sevSel, hrsIn, notesIn].forEach((el) => el.addEventListener("input", syncView));
                syncView();

                return {
                    extractCase() {
                        const sp = SPECIES_DB[spSel.value] || SPECIES_DB.loxosceles;
                        return {
                            caseTitle: `${sp.label} (${sevSel.value.toUpperCase()})`,
                            summary: `${sp.vials[sevSel.value]} · ${hrsIn.value}h evolución`,
                            noteComment: notesIn.value,
                            savedState: {
                                species: spSel.value,
                                severity: sevSel.value,
                                hoursSinceBite: Number(hrsIn.value) || 8,
                                rotX,
                                rotY,
                                caseNotes: notesIn.value
                            }
                        };
                    }
                };
            }
        },

        /* 2. SIMULADOR DE ANTÍDOTOS EN URGENCIAS */
        "guia-antidotos": {
            id: "guia-antidotos",
            name: "Simulador Clínico de Antídotos en Urgencias",
            category: "Urgencias",
            mount(mountEl, initialState) {
                const st = initialState || { toxAgent: "paracetamol", weightKg: 70, note: "" };
                const ANTIDOTES = {
                    paracetamol: { name: "N-Acetilcisteína (NAC)", calc: (kg) => `Carga IV: ${Math.round(kg * 150)} mg en 60 min (150 mg/kg)` },
                    opioides: { name: "Naloxona IV", calc: () => "0.4 a 2 mg IV cada 2-3 min hasta revertir depresión respiratoria" },
                    organofosforados: { name: "Atropina + Pralidoxima", calc: (kg) => `Atropina 1-3 mg IV inicial + Pralidoxima ${Math.round(kg * 30)} mg IV` },
                    benzodiacepinas: { name: "Flumazenil (uso selectivo)", calc: () => "0.2 mg IV en 30 seg (evitar si hay riesgo convulsivo)" }
                };

                mountEl.innerHTML = `
                    <div class="app-workspace-grid">
                        <div style="display:flex; flex-direction:column; gap:12px;">
                            <div class="a-field">
                                <label>Agente xenobiótico / Intoxicación</label>
                                <select id="antAgent" class="a-select">
                                    <option value="paracetamol" ${st.toxAgent === "paracetamol" ? "selected" : ""}>Sobredosis de Paracetamol</option>
                                    <option value="opioides" ${st.toxAgent === "opioides" ? "selected" : ""}>Intoxicación por Opioides</option>
                                    <option value="organofosforados" ${st.toxAgent === "organofosforados" ? "selected" : ""}>Síndrome Colinérgico / Organofosforados</option>
                                    <option value="benzodiacepinas" ${st.toxAgent === "benzodiacepinas" ? "selected" : ""}>Benzodiacepinas</option>
                                </select>
                            </div>
                            <div class="a-field">
                                <label>Peso del paciente (kg)</label>
                                <input type="number" id="antWeight" class="a-input" min="3" max="220" value="${Number(st.weightKg) || 70}" />
                            </div>
                            <div class="a-field">
                                <label>Nota clínica adicional</label>
                                <input type="text" id="antNote" class="a-input" value="${escapeHTML(st.note || "")}" placeholder="Tiempo desde ingesta, niveles séricos..." />
                            </div>
                        </div>
                        <div id="antOutput" class="clinical-result-box"></div>
                    </div>
                `;

                const agEl = mountEl.querySelector("#antAgent");
                const kgEl = mountEl.querySelector("#antWeight");
                const ntEl = mountEl.querySelector("#antNote");
                const outEl = mountEl.querySelector("#antOutput");

                function update() {
                    const info = ANTIDOTES[agEl.value] || ANTIDOTES.paracetamol;
                    const kg = Number(kgEl.value) || 70;
                    outEl.innerHTML = `<strong>Antídoto de elección: ${info.name}</strong><br><br><span>${info.calc(kg)}</span>`;
                }
                [agEl, kgEl].forEach((x) => x.addEventListener("input", update));
                update();

                return {
                    extractCase() {
                        const info = ANTIDOTES[agEl.value] || ANTIDOTES.paracetamol;
                        const kg = Number(kgEl.value) || 70;
                        return {
                            caseTitle: `${info.name} (${kg} kg)`,
                            summary: info.calc(kg),
                            noteComment: ntEl.value,
                            savedState: { toxAgent: agEl.value, weightKg: kg, note: ntEl.value }
                        };
                    }
                };
            }
        },

        /* 3. CONSTRUCTOR DE CASOS CLÍNICOS */
        "casos-clinicos": {
            id: "casos-clinicos",
            name: "Constructor de Casos Clínicos y Diagnóstico",
            category: "Medicina Interna",
            mount(mountEl, initialState) {
                const st = initialState || { chief: "Dolor torácico opresivo", hr: 108, sysBp: 88, dx: "Choque cardiogénico / IAMCEST" };
                mountEl.innerHTML = `
                    <div class="app-workspace-grid">
                        <div style="display:flex; flex-direction:column; gap:12px;">
                            <div class="a-field"><label>Motivo de consulta</label><input id="ccChief" class="a-input" value="${escapeHTML(st.chief)}" /></div>
                            <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                                <div class="a-field"><label>FC (lpm)</label><input type="number" id="ccHr" class="a-input" value="${Number(st.hr)}" /></div>
                                <div class="a-field"><label>PAS (mmHg)</label><input type="number" id="ccBp" class="a-input" value="${Number(st.sysBp)}" /></div>
                            </div>
                            <div class="a-field"><label>Sospecha sindromática / Diagnóstica</label><input id="ccDx" class="a-input" value="${escapeHTML(st.dx)}" /></div>
                        </div>
                        <div id="ccOut" class="clinical-result-box"></div>
                    </div>
                `;
                const ch = mountEl.querySelector("#ccChief");
                const hr = mountEl.querySelector("#ccHr");
                const bp = mountEl.querySelector("#ccBp");
                const dx = mountEl.querySelector("#ccDx");
                const out = mountEl.querySelector("#ccOut");

                function calc() {
                    const si = ((Number(hr.value) || 80) / Math.max(40, Number(bp.value) || 120)).toFixed(2);
                    out.innerHTML = `<strong>Índice de Choque (FC/PAS): ${si}</strong><br>${Number(si) > 0.9 ? "⚠️ Alerta hemodinámica: índice > 0.9 sugiere hipoperfusión oculta o choque." : "✓ Índice de choque en rango estable."}<br><br><strong>Impresión:</strong> ${escapeHTML(dx.value)}`;
                }
                [ch, hr, bp, dx].forEach((x) => x.addEventListener("input", calc));
                calc();

                return {
                    extractCase() {
                        const si = ((Number(hr.value) || 80) / Math.max(40, Number(bp.value) || 120)).toFixed(2);
                        return {
                            caseTitle: dx.value || ch.value,
                            summary: `Índice de choque ${si} (FC ${hr.value} / PAS ${bp.value})`,
                            noteComment: ch.value,
                            savedState: { chief: ch.value, hr: Number(hr.value), sysBp: Number(bp.value), dx: dx.value }
                        };
                    }
                };
            }
        },

        /* 4. ATLAS DE MODELOS HUMANOS */
        "modelos-humanos": {
            id: "modelos-humanos",
            name: "Atlas Interactivo de Sistemas y Modelos Humanos",
            category: "Anatomía",
            mount(mountEl, initialState) {
                const st = initialState || { system: "cardiovascular", focus: "Coronaria descendente anterior" };
                mountEl.innerHTML = `
                    <div class="app-workspace-grid">
                        <div class="a-field">
                            <label>Sistema anatómico</label>
                            <select id="anatSys" class="a-select">
                                <option value="cardiovascular" ${st.system === "cardiovascular" ? "selected" : ""}>🫀 Sistema Cardiovascular</option>
                                <option value="neurologico" ${st.system === "neurologico" ? "selected" : ""}>🧠 Sistema Nervioso Central</option>
                                <option value="respiratorio" ${st.system === "respiratorio" ? "selected" : ""}>🫁 Árbol Traqueobronquial</option>
                            </select>
                            <label style="margin-top:8px;">Estructura anatómica focalizada</label>
                            <input id="anatFocus" class="a-input" value="${escapeHTML(st.focus)}" />
                        </div>
                        <div class="clinical-result-box">
                            <strong>Marcador anatómico listo para vincular a nota</strong>
                            <p style="margin-top:6px;">Guarda esta región anatómica exacta para reabrirla desde tu cuaderno de estudio.</p>
                        </div>
                    </div>
                `;
                const sEl = mountEl.querySelector("#anatSys");
                const fEl = mountEl.querySelector("#anatFocus");
                return {
                    extractCase() {
                        return {
                            caseTitle: `Modelo: ${fEl.value || sEl.value}`,
                            summary: `Sistema ${sEl.value}`,
                            savedState: { system: sEl.value, focus: fEl.value }
                        };
                    }
                };
            }
        },

        /* 5. CALCULADORA FARMACOLÓGICA */
        "vademecum-farma": {
            id: "vademecum-farma",
            name: "Calculadora de Medicamentos e Interacciones",
            category: "Farmacología",
            mount(mountEl, initialState) {
                const st = initialState || { drug: "Norepinefrina", mcgKgMin: 0.1, weight: 75 };
                mountEl.innerHTML = `
                    <div class="app-workspace-grid">
                        <div style="display:flex; flex-direction:column; gap:10px;">
                            <div class="a-field"><label>Fármaco vasoactivo / Infusión</label><input id="fmDrug" class="a-input" value="${escapeHTML(st.drug)}" /></div>
                            <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                                <div class="a-field"><label>Dosis (mcg/kg/min)</label><input type="number" step="0.05" id="fmDose" class="a-input" value="${Number(st.mcgKgMin)}" /></div>
                                <div class="a-field"><label>Peso (kg)</label><input type="number" id="fmKg" class="a-input" value="${Number(st.weight)}" /></div>
                            </div>
                        </div>
                        <div id="fmOut" class="clinical-result-box"></div>
                    </div>
                `;
                const dr = mountEl.querySelector("#fmDrug");
                const ds = mountEl.querySelector("#fmDose");
                const kg = mountEl.querySelector("#fmKg");
                const out = mountEl.querySelector("#fmOut");

                function calc() {
                    const mcgMin = ((Number(ds.value) || 0.1) * (Number(kg.value) || 70)).toFixed(1);
                    out.innerHTML = `<strong>${escapeHTML(dr.value)}</strong><br>Velocidad requerida: <strong>${mcgMin} mcg/min</strong> (${(mcgMin * 60 / 1000).toFixed(2)} mg/hora).`;
                }
                [dr, ds, kg].forEach((x) => x.addEventListener("input", calc));
                calc();

                return {
                    extractCase() {
                        const mcgMin = ((Number(ds.value) || 0.1) * (Number(kg.value) || 70)).toFixed(1);
                        return {
                            caseTitle: `${dr.value} (${ds.value} mcg/kg/min)`,
                            summary: `${mcgMin} mcg/min para ${kg.value} kg`,
                            savedState: { drug: dr.value, mcgKgMin: Number(ds.value), weight: Number(kg.value) }
                        };
                    }
                };
            }
        }
    };

    /* ==========================================================================
       LANZADOR Y MONTAJE DESACOPLADO
       ========================================================================== */
    let activePluginInstance = null;

    function syncNoteBridgeBanner() {
        const ctx = bridge.getActiveNoteBridgeContext();
        if (ctx && ctx.noteId) {
            activeNoteLinkBanner.classList.add("is-visible");
            activeNoteLinkDesc.textContent = `Configura tu caso abajo y pulsa "Guardar caso en mi nota" para adjuntarlo directo en "${ctx.noteTitle}".`;
        } else {
            activeNoteLinkBanner.classList.remove("is-visible");
        }
    }

    cancelNoteLinkBridgeBtn.addEventListener("click", () => {
        const ctx = bridge.getActiveNoteBridgeContext();
        const ret = ctx && ctx.returnUrl ? ctx.returnUrl : "../libreria/libreria.html";
        bridge.clearActiveNoteBridgeContext();
        window.location.href = ret;
    });

    function renderLauncher() {
        const list = bridge.getRegisteredApps();
        appsLauncherGrid.innerHTML = list
            .map(
                (app) => `
                <button type="button" class="app-tile-btn ${app.id === currentAppId ? "is-active" : ""}" data-select-app="${app.id}">
                    <div class="app-tile__icon">${app.icon}</div>
                    <div>
                        <span style="font-size:0.7rem; font-weight:800; color:var(--text-accent);">${escapeHTML(app.category)}</span>
                        <h2 style="font-size:0.98rem; font-weight:800; margin-top:2px;">${escapeHTML(app.name)}</h2>
                        <p style="font-size:0.78rem; color:var(--text-secondary); margin-top:4px;">${escapeHTML(app.description)}</p>
                    </div>
                </button>
            `
            )
            .join("");

        appsLauncherGrid.querySelectorAll("[data-select-app]").forEach((btn) => {
            btn.addEventListener("click", () => {
                currentAppId = btn.getAttribute("data-select-app");
                restoredStateForCurrentApp = null;
                editingLinkId = null;
                renderLauncher();
                mountActiveApp();
            });
        });
    }

    function mountActiveApp() {
        const plugin = APP_PLUGINS[currentAppId] || APP_PLUGINS["toxicologia-3d"];
        const bridgeCtx = bridge.getActiveNoteBridgeContext();

        activeAppStage.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; padding-bottom:14px; border-bottom:1px solid var(--border-subtle);">
                <div>
                    <span style="font-size:0.72rem; font-weight:800; color:var(--text-accent); text-transform:uppercase;">${escapeHTML(plugin.category)}</span>
                    <h2 style="font-size:1.28rem; font-weight:800;">${escapeHTML(plugin.name)}</h2>
                </div>
                <button type="button" id="commitCaseToNoteBtn" class="btn btn--primary btn--sm">
                    💾 ${bridgeCtx ? "Guardar caso y volver a mi nota" : "Guardar caso con nota en Librería"}
                </button>
            </div>
            <div id="pluginMountBody"></div>
        `;

        activePluginInstance = plugin.mount(
            document.getElementById("pluginMountBody"),
            restoredStateForCurrentApp
        );

        document.getElementById("commitCaseToNoteBtn").addEventListener("click", () => {
            if (!activePluginInstance) return;
            const extracted = activePluginInstance.extractCase();
            const res = bridge.commitAppCaseToNote(session, {
                linkId: editingLinkId,
                appId: plugin.id,
                appName: plugin.name,
                category: plugin.category,
                ...extracted
            });

            if (!res.ok) {
                showToast("error", res.message);
                return;
            }

            showToast("success", res.message);
            if (res.redirectUrl) {
                setTimeout(() => {
                    window.location.href = res.redirectUrl;
                }, 450);
            }
        });
    }

    // Si viene reabriendo un caso exacto desde el desplegable "Apps vinculadas" de una nota
    const params = new URLSearchParams(window.location.search);
    if (params.get("app") && APP_PLUGINS[params.get("app")]) {
        currentAppId = params.get("app");
    }
    if (params.get("linkId")) {
        editingLinkId = params.get("linkId");
    }
    if (params.get("state")) {
        try {
            restoredStateForCurrentApp = JSON.parse(params.get("state"));
        } catch (err) {
            restoredStateForCurrentApp = null;
        }
    }

    // Si venía reabriendo desde una nota guardada, prepara el puente de retorno
    if (params.get("noteId") && !bridge.getActiveNoteBridgeContext()) {
        const libStore = window.MCME_LIBRARY_STORE;
        const noteObj = libStore ? libStore.getNoteById(params.get("noteId")) : null;
        if (noteObj) {
            sessionStorage.setItem(
                "mcme_app_bridge_active_context_v1",
                JSON.stringify({
                    mode: "linking_to_note",
                    noteId: noteObj.id,
                    noteTitle: noteObj.title,
                    bookId: noteObj.bookId || "",
                    pageNumber: noteObj.pageStart || 1,
                    returnUrl: noteObj.bookId
                        ? `../libreria/libreria.html?book=${encodeURIComponent(noteObj.bookId)}&page=${encodeURIComponent(noteObj.pageStart || 1)}&openNote=${encodeURIComponent(noteObj.id)}`
                        : `../libreria/libreria.html?tab=notes`
                })
            );
        }
    }

    syncNoteBridgeBanner();
    renderLauncher();
    mountActiveApp();
})();