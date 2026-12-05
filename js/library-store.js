/* ==========================================================================
   MCME Medical Courses - Almacén de Casos (Privados por Usuario + Comunidad)
   Archivo: js/case-library-store.js
   Versión: v1.4.0
   Propósito:
   1) Guardar por defecto todo caso creado/importado de forma PRIVADA para el
      usuario (isPublished: false), mostrándose en la Biblioteca Pública solo
      si el autor decide publicarlo explícitamente.
   2) Proveer al botón "+" del Chat todos los casos guardados del usuario
      (pre-casos propios + casos vinculados en Notas de Librería) para compartirlos
      y abrirlos con 1 clic como en WhatsApp.
   ========================================================================== */

(function initCommunityCaseLibraryStore() {
  const STORAGE_KEY = "mcme_community_case_library_v1";
  const ACTIVE_CASE_HANDOFF_KEY = "mcme_active_precase_handoff_v1";

  function normEmail(email) {
    return String(email || "").trim().toLowerCase();
  }

  const SEED_COMMUNITY_CASES = [
    {
      id: "precase-biotox-001",
      targetAppId: "biotox-3d",
      title: "Mordedura nocturna en muslo interno con placa livedoide progresiva",
      specialty: "Toxicología",
      difficulty: "Intermedio",
      authorName: "Dr. Roberto Méndez (Maestro)",
      authorEmail: "maestro@gmail.com",
      authorRole: "teacher",
      isPublished: true,
      downloads: 148,
      verifiedByFaculty: true,
      patient: {
        name: "Paciente M. G. R.",
        age: 34,
        sex: "Femenino",
        weightKg: 64,
        allergies: "Ninguna conocida",
        comorbidities: "Sin antecedentes crónicos",
        exposureSite: "Cara interna de muslo derecho al vestirse",
        arrivalTime: "07:40 h (6 horas post-mordedura)"
      },
      clinicalSummary:
        "Mujer de 34 años acude a urgencias tras sentir punzada urente al colocarse pantalón guardado en clóset. Presenta lesión violácea central rodeada de halo isquémico pálido y eritema periférico (signo rojo-blanco-azul), dolor 8/10 y coluria incipiente.",
      appPreset: {
        speciesId: "loxosceles-reclusa",
        severity: "grado2",
        hoursSinceExposure: 6,
        anatomicalSite: "Muslo derecho"
      },
      scenarioConfig: {
        timeLimitSec: 45,
        initialVitals: { hr: 108, sbp: 118, dbp: 74, rr: 20, spo2: 97, temp: 37.9, gcs: 15 },
        steps: [
          {
            id: "step-1",
            clockLabel: "T+00:00 (Ingreso 07:40 h)",
            narrative:
              "La placa livedoide mide 6.5 cm con flictena hemorrágica central. Solicitas BH, reticulocitos, bilirrubinas, DHL, creatinina, CPK y EGO (reporta hemoglobina +++ sin eritrocitos íntegros). ¿Cuál es tu conducta inicial prioritaria?",
            timeLimitSec: 45,
            options: [
              {
                id: "opt-a",
                label: "Hidratación IV cristaloides + Faboterápico anti-Loxosceles (Reclusmyn 2 viales IV) + control analgésico y vigilancia de hemólisis",
                quality: "optimal",
                feedback:
                  "Excelente decisión: la hemoglobinuria sin eritrocituria confirma hemólisis intravascular incipiente (loxoscelismo viscerocutáneo). El faboterápico neutraliza esfingomielinasa D libre y la hidratación protege el túbulo renal.",
                vitalsDelta: { hr: -14, sbp: 4, dbp: 2, rr: -2, spo2: 1, temp: -0.4 },
                nextStepId: "step-2"
              },
              {
                id: "opt-b",
                label: "Realizar desbridamiento quirúrgico inmediato en urgencias + antibiótico empírico de amplio espectro",
                quality: "critical",
                feedback:
                  "Conducta contraindicada en fase aguda: la escisión quirúrgica precoz extiende la necrosis tisular mediada por neutrófilos y no detiene la hemólisis sistémica.",
                vitalsDelta: { hr: 20, sbp: -18, dbp: -10, rr: 5, spo2: -3, temp: 0.6 },
                nextStepId: "step-2"
              },
              {
                id: "opt-c",
                label: "Aplicar compresas calientes locales y dar alta con antihistamínico oral",
                quality: "suboptimal",
                feedback:
                  "Peligroso: el calor local acelera la actividad enzimática de la esfingomielinasa D y egresar a una paciente con hemólisis activa conlleva lesión renal aguda grave.",
                vitalsDelta: { hr: 16, sbp: -12, dbp: -8, rr: 4, spo2: -2, temp: 0.5 },
                nextStepId: "step-2"
              }
            ]
          },
          {
            id: "step-2",
            clockLabel: "T+04:00 (11:40 h — Reevaluación)",
            narrative:
              "A las 4 horas, DHL en 890 U/L, bilirrubina indirecta 2.9 mg/dL, creatinina 1.3 mg/dL y diuresis de 0.6 mL/kg/h con orina oscura. ¿Qué ajuste terapéutico indicas?",
            timeLimitSec: 40,
            options: [
              {
                id: "opt-2a",
                label: "Optimizar gasto urinario >1–1.5 mL/kg/h con cristaloide isotónico, monitorizar K+/Hb seriados y valorar dosis adicional de faboterápico si progresa hemólisis",
                quality: "optimal",
                feedback:
                  "Manejo nefroprotector óptimo frente a pigmenturia por hemoglobina libre; previene necrosis tubular aguda y estabiliza a la paciente.",
                vitalsDelta: { hr: -8, sbp: 4, dbp: 2, rr: -2, spo2: 1, temp: -0.3 },
                nextStepId: null
              },
              {
                id: "opt-2b",
                label: "Restringir líquidos intravenosos y administrar furosemida en bolo sin reposición",
                quality: "critical",
                feedback:
                  "La depleción de volumen precipita cilindros de metahemoglobina en túbulos distales y agrava la lesión renal aguda.",
                vitalsDelta: { hr: 18, sbp: -20, dbp: -12, rr: 4, spo2: -2, temp: 0.2 },
                nextStepId: null
              }
            ]
          }
        ]
      },
      createdAt: "2026-12-01T10:00:00.000Z"
    },
    {
      id: "precase-antidote-002",
      targetAppId: "codex-antidotos",
      title: "Ingesta masiva de Paracetamol (14 g) a las 5 horas post-exposición",
      specialty: "Urgencias Toxicológicas",
      difficulty: "Intermedio",
      authorName: "Dr. Roberto Méndez (Maestro)",
      authorEmail: "maestro@gmail.com",
      authorRole: "teacher",
      isPublished: true,
      downloads: 192,
      verifiedByFaculty: true,
      patient: {
        name: "Paciente A. L. T.",
        age: 21,
        sex: "Masculino",
        weightKg: 70,
        allergies: "Asma leve intermitente",
        comorbidities: "Ninguna",
        exposureSite: "Vía oral (28 tabletas de 500 mg)",
        arrivalTime: "23:15 h (5 horas tras la ingesta)"
      },
      clinicalSummary:
        "Joven de 21 años traído tras ingesta intencional de 28 comprimidos de acetaminofén (200 mg/kg). Presenta náuseas, diaforesis y dolor leve en hipocondrio derecho. Nivel sérico a las 5 h: 185 mcg/mL (por encima de la línea de Rumack-Matthew).",
      appPreset: {
        antidoteId: "n-acetilcisteina",
        patientWeightKg: 70,
        toxicLevel: 185,
        hoursPostIngestion: 5
      },
      scenarioConfig: {
        timeLimitSec: 45,
        initialVitals: { hr: 98, sbp: 122, dbp: 76, rr: 18, spo2: 98, temp: 36.8, gcs: 15 },
        steps: [
          {
            id: "step-1",
            clockLabel: "T+00:00 (23:15 h — Resultado de paracetamol sérico)",
            narrative:
              "Con 185 mcg/mL a las 5 horas post-ingesta en paciente de 70 kg con vómito persistente, ¿qué pauta antidótica indicas de inmediato?",
            timeLimitSec: 45,
            options: [
              {
                id: "opt-a",
                label: "Iniciar N-Acetilcisteína IV: carga de 150 mg/kg (10,500 mg) en 200 mL SG5% en 60 min + antiemético (ondansetrón) y vigilancia de reacción anafilactoide",
                quality: "optimal",
                feedback:
                  "Correcto: antes de las 8 horas post-ingesta la NAC intravenosa alcanza eficacia cercana al 100% para reponer glutatión hepático y neutralizar NAPQI.",
                vitalsDelta: { hr: -8, sbp: 0, dbp: 0, rr: -2, spo2: 1, temp: 0 },
                nextStepId: "step-2"
              },
              {
                id: "opt-b",
                label: "Administrar carbón activado únicamente y esperar AST/ALT elevadas para iniciar NAC",
                quality: "critical",
                feedback:
                  "Error crítico: a las 5 horas el carbón activado ya no tiene beneficio significativo y esperar elevación de transaminasas pierde la ventana de hepatoprotección.",
                vitalsDelta: { hr: 16, sbp: -10, dbp: -6, rr: 4, spo2: -1, temp: 0.4 },
                nextStepId: "step-2"
              }
            ]
          },
          {
            id: "step-2",
            clockLabel: "T+00:35 (Durante la primera infusión de NAC)",
            narrative:
              "A los 35 minutos de la infusión de carga, el paciente presenta rubicundez facial y urticaria leve sin broncoespasmo ni hipotensión (PA 120/76, SpO2 98%). ¿Cómo procedes?",
            timeLimitSec: 40,
            options: [
              {
                id: "opt-2a",
                label: "Pausar brevemente o disminuir velocidad de infusión, administrar difenhidramina IV y reanudar NAC a velocidad más lenta hasta completar el esquema",
                quality: "optimal",
                feedback:
                  "Manejo experto: es una reacción anafilactoide no mediada por IgE. No contraindica completar el antídoto vital.",
                vitalsDelta: { hr: -6, sbp: 2, dbp: 2, rr: -1, spo2: 1, temp: 0 },
                nextStepId: null
              },
              {
                id: "opt-2b",
                label: "Suspender definitivamente la N-Acetilcisteína y catalogarlo como alérgico absoluto",
                quality: "critical",
                feedback:
                  "Suspender definitivamente el antídoto ante rubicundez sin anafilaxia grave expone al paciente a necrosis hepatocelular fulminante.",
                vitalsDelta: { hr: 15, sbp: -14, dbp: -8, rr: 4, spo2: -2, temp: 0.5 },
                nextStepId: null
              }
            ]
          }
        ]
      },
      createdAt: "2026-12-01T14:20:00.000Z"
    },
    {
      id: "precase-clinsim-003",
      targetAppId: "casos-clinicos",
      title: "Dolor torácico opresivo diaforético con supradesnivel ST en V1–V4",
      specialty: "Cardiología",
      difficulty: "Avanzado",
      authorName: "Prueba Alumno MCME",
      authorEmail: "prueba@gmail.com",
      authorRole: "student",
      isPublished: true,
      downloads: 115,
      verifiedByFaculty: true,
      patient: {
        name: "Paciente J. C. V.",
        age: 58,
        sex: "Masculino",
        weightKg: 84,
        allergies: "Ninguna",
        comorbidities: "HAS y tabaquismo 25 paquetes-año",
        exposureSite: "Dolor retroesternal irradiado a brazo izquierdo",
        arrivalTime: "06:15 h (75 min de evolución)"
      },
      clinicalSummary:
        "Varón de 58 años ingresa con dolor torácico opresivo EVA 9/10, palidez y diaforesis. ECG en primeros 8 minutos muestra elevación convexa del ST de 4 mm en V1 a V4.",
      appPreset: {
        caseId: "cardio-001"
      },
      scenarioConfig: {
        timeLimitSec: 40,
        initialVitals: { hr: 104, sbp: 146, dbp: 90, rr: 22, spo2: 95, temp: 36.6, gcs: 15 },
        steps: [
          {
            id: "step-1",
            clockLabel: "T+00:08 (Sala de Choque — ECG interpretado)",
            narrative:
              "El hospital cuenta con sala de hemodinamia disponible en 35 minutos (tiempo puerta-guía estimado <60 min). SpO2 95% al aire ambiente. ¿Cuál es la secuencia inmediata?",
            timeLimitSec: 40,
            options: [
              {
                id: "opt-a",
                label: "AAS 300 mg masticado + inhibidor P2Y12 potente (ticagrelor 180 mg o prasugrel 60 mg) + anticoagulación parenteral y activar ICP primaria inmediata",
                quality: "optimal",
                feedback:
                  "Apegado a guías actuales de IAMCEST: doble antiagregación + anticoagulación y reperfusión mecánica con meta puerta-guía <60-90 min.",
                vitalsDelta: { hr: -12, sbp: -12, dbp: -8, rr: -3, spo2: 1, temp: 0 },
                nextStepId: null
              },
              {
                id: "opt-b",
                label: "Oxígeno a 10 L/min, morfina rutinaria, nifedipino sublingual y esperar curva de troponinas",
                quality: "critical",
                feedback:
                  "Grave error: nunca se retrasa la reperfusión esperando biomarcadores en IAMCEST y el nifedipino de acción corta produce hipotensión refleja.",
                vitalsDelta: { hr: 22, sbp: -34, dbp: -18, rr: 6, spo2: -3, temp: 0 },
                nextStepId: null
              }
            ]
          }
        ]
      },
      createdAt: "2026-12-02T09:10:00.000Z"
    },
    {
      id: "precase-atlas-004",
      targetAppId: "atlas-anatomico",
      title: "Neumotórax a tensión post-trauma cerrado: elección anatómica de descompresión",
      specialty: "Anatomía Quirúrgica",
      difficulty: "Intermedio",
      authorName: "Dr. Roberto Méndez (Maestro)",
      authorEmail: "maestro@gmail.com",
      authorRole: "teacher",
      isPublished: true,
      downloads: 89,
      verifiedByFaculty: true,
      patient: {
        name: "Paciente D. R. S.",
        age: 29,
        sex: "Masculino",
        weightKg: 88,
        allergies: "Ninguna",
        comorbidities: "Politrauma vehicular",
        exposureSite: "Hemitórax derecho hiperresonante sin murmullo vesicular",
        arrivalTime: "18:05 h (Ingreso en ambulancia)"
      },
      clinicalSummary:
        "Paciente politraumatizado con ingurgitación yugular, hipotensión obstructiva, ausencia de ruidos respiratorios derechos y desviación traqueal contralateral.",
      appPreset: {
        regionId: "espacio-intercostal-pleura"
      },
      scenarioConfig: {
        timeLimitSec: 35,
        initialVitals: { hr: 132, sbp: 78, dbp: 48, rr: 32, spo2: 83, temp: 36.4, gcs: 13 },
        steps: [
          {
            id: "step-1",
            clockLabel: "T+00:00 (Revisión Primaria ATLS — B)",
            narrative:
              "Debes descomprimir de inmediato sin esperar radiografía. En un adulto musculoso de 88 kg, ¿qué referencia anatómica ATLS 10ª ed. eliges y por qué borde costal entras?",
            timeLimitSec: 35,
            options: [
              {
                id: "opt-a",
                label: "4º o 5º espacio intercostal derecho entre línea axilar anterior y media, ingresando rasante al BORDE SUPERIOR de la costilla inferior",
                quality: "optimal",
                feedback:
                  "Exacto: menor espesor parietal en adulto y entrar sobre el borde superior evita lesionar el paquete VAN intercostal.",
                vitalsDelta: { hr: -28, sbp: 32, dbp: 18, rr: -10, spo2: 12, temp: 0 },
                nextStepId: null
              },
              {
                id: "opt-b",
                label: "Punción sobre el borde inferior de la 5ª costilla y solicitar tele de tórax antes de insertar",
                quality: "critical",
                feedback:
                  "El paquete vasculonervioso intercostal discurre en el surco subcostal del borde inferior, causando hemotórax iatrogénico.",
                vitalsDelta: { hr: 18, sbp: -22, dbp: -14, rr: 6, spo2: -8, temp: 0 },
                nextStepId: null
              }
            ]
          }
        ]
      },
      createdAt: "2026-12-02T16:40:00.000Z"
    },
    {
      id: "precase-farma-005",
      targetAppId: "farmacodinamia",
      title: "Paciente en FA con Warfarina que inicia Claritromicina + ajuste a 90 días",
      specialty: "Farmacología Clínica",
      difficulty: "Avanzado",
      authorName: "Dr. Roberto Méndez (Maestro)",
      authorEmail: "maestro@gmail.com",
      authorRole: "teacher",
      isPublished: true,
      downloads: 104,
      verifiedByFaculty: true,
      patient: {
        name: "Paciente E. P. M.",
        age: 72,
        sex: "Femenino",
        weightKg: 61,
        allergies: "Penicilina (exantema leve en infancia)",
        comorbidities: "FA no valvular, ERC estadio 3b (Cr 1.5 mg/dL, TFG ~36 mL/min), HTA",
        exposureSite: "Consulta ambulatoria y seguimiento longitudinal",
        arrivalTime: "Día 0 -> Seguimiento Día 7, 30 y 90"
      },
      clinicalSummary:
        "Adulta mayor anticoagulada con warfarina (INR basal 2.4) y amiodarona 200 mg/día a quien se pretende recetar claritromicina por neumonía adquirida en la comunidad.",
      appPreset: {
        drugId: "warfarina"
      },
      scenarioConfig: {
        timeLimitSec: 50,
        initialVitals: { hr: 76, sbp: 134, dbp: 78, rr: 20, spo2: 94, temp: 38.1, gcs: 15 },
        steps: [
          {
            id: "step-1",
            clockLabel: "Día 0 — Prescripción e interacciones",
            narrative:
              "La paciente toma warfarina + amiodarona. Si agregas claritromicina 500 mg c/12 h, ¿qué doble riesgo farmacológico desencadenas a los 5-7 días y cómo optimizas el esquema?",
            timeLimitSec: 50,
            options: [
              {
                id: "opt-a",
                label: "Evitar claritromicina (inhibe CYP3A4/CYP2C9 sobreanticoagulando INR >6 y suma prolongación QT con amiodarona); elegir alternativa segura ajustada a TFG y controlar INR al día 3–5",
                quality: "optimal",
                feedback:
                  "Razonamiento farmacológico impecable: previenes simultáneamente hemorragia mayor y Torsades de Pointes.",
                vitalsDelta: { hr: -4, sbp: -4, dbp: -2, rr: -2, spo2: 2, temp: -1.1 },
                nextStepId: null
              },
              {
                id: "opt-b",
                label: "Mantener warfarina + amiodarona + claritromicina a dosis plenas y citar hasta dentro de 90 días sin INR intermedio",
                quality: "critical",
                feedback:
                  "Alto riesgo de sangrado intracraneal o digestivo en la primera semana e inestabilidad eléctrica ventricular.",
                vitalsDelta: { hr: 28, sbp: -26, dbp: -16, rr: 4, spo2: -3, temp: 0.2 },
                nextStepId: null
              }
            ]
          }
        ]
      },
      createdAt: "2026-12-03T11:30:00.000Z"
    }
  ];

  function getActiveViewerEmail() {
    try {
      const raw = localStorage.getItem("mcme_active_session_v1");
      const parsed = raw ? JSON.parse(raw) : null;
      return parsed && parsed.email ? normEmail(parsed.email) : "";
    } catch (err) {
      return "";
    }
  }

  function readCases() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      let list = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(list)) list = [];

      let modified = false;
      SEED_COMMUNITY_CASES.forEach((seed) => {
        if (!list.some((item) => item.id === seed.id)) {
          list.push(JSON.parse(JSON.stringify(seed)));
          modified = true;
        }
      });

      if (!raw || modified) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
      }
      return list;
    } catch (err) {
      return JSON.parse(JSON.stringify(SEED_COMMUNITY_CASES));
    }
  }

  function writeCases(list) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    window.dispatchEvent(new CustomEvent("mcme:case-library-updated"));
  }

  /**
   * Devuelve solo los casos públicos publicados + los casos privados del propio usuario activo.
   * Así los casos de un usuario jamás se exponen públicamente a menos que decida publicarlos.
   */
  function getAllCases(filters) {
    const viewerEmail = (filters && filters.viewerEmail && normEmail(filters.viewerEmail)) || getActiveViewerEmail();
    const list = readCases().filter((item) => {
      const isMine = viewerEmail && normEmail(item.authorEmail) === viewerEmail;
      return Boolean(item.isPublished) || isMine;
    });

    if (!filters) return list;

    const q = String(filters.query || "").trim().toLowerCase();
    const appFilter = filters.targetAppId || "all";
    const roleFilter = filters.authorRole || "all";
    const scopeFilter = filters.scope || "all"; // all | mine | public

    return list.filter((item) => {
      if (scopeFilter === "mine" && normEmail(item.authorEmail) !== viewerEmail) return false;
      if (scopeFilter === "public" && !item.isPublished) return false;
      if (appFilter !== "all" && item.targetAppId !== appFilter) return false;
      if (roleFilter !== "all" && item.authorRole !== roleFilter) return false;
      if (!q) return true;
      const haystack = [
        item.title,
        item.specialty,
        item.clinicalSummary,
        item.authorName,
        item.patient && item.patient.exposureSite
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }

  function getCaseById(caseId) {
    return readCases().find((c) => c.id === caseId) || null;
  }

  /**
   * Regla de privacidad por defecto: todo caso nuevo se guarda como PRIVADO del usuario
   * (`isPublished: false`) salvo que `payload.isPublished === true`.
   */
  function saveCommunityCase(userSession, payload) {
    const list = readCases();
    const isTeacher = Boolean(userSession && userSession.role === "teacher");
    const existingIdx = payload.id ? list.findIndex((c) => c.id === payload.id) : -1;

    const publishFlag =
      payload.isPublished !== undefined
        ? Boolean(payload.isPublished)
        : existingIdx >= 0
        ? Boolean(list[existingIdx].isPublished)
        : false;

    const record = {
      id: payload.id || "precase-" + Date.now() + "-" + Math.floor(Math.random() * 900 + 100),
      targetAppId: payload.targetAppId || "casos-clinicos",
      title: String(payload.title || "Caso clínico personalizado").trim(),
      specialty: String(payload.specialty || "Medicina General").trim(),
      difficulty: payload.difficulty || "Intermedio",
      authorName: (userSession && userSession.names) || payload.authorName || "Usuario MCME",
      authorEmail: normEmail((userSession && userSession.email) || payload.authorEmail || ""),
      authorRole: isTeacher ? "teacher" : "student",
      isPublished: publishFlag,
      downloads: existingIdx >= 0 ? list[existingIdx].downloads || 0 : 0,
      verifiedByFaculty: isTeacher || Boolean(payload.verifiedByFaculty),
      patient: {
        name: (payload.patient && payload.patient.name) || "Paciente Simulado",
        age: Number((payload.patient && payload.patient.age) || 40),
        sex: (payload.patient && payload.patient.sex) || "Femenino",
        weightKg: Number((payload.patient && payload.patient.weightKg) || 70),
        allergies: (payload.patient && payload.patient.allergies) || "Ninguna conocida",
        comorbidities: (payload.patient && payload.patient.comorbidities) || "Sin antecedentes",
        exposureSite: (payload.patient && payload.patient.exposureSite) || "Servicio de Urgencias",
        arrivalTime: (payload.patient && payload.patient.arrivalTime) || "08:00 h"
      },
      clinicalSummary: String(payload.clinicalSummary || "").trim(),
      appPreset: payload.appPreset || {},
      scenarioConfig: payload.scenarioConfig || {
        timeLimitSec: 45,
        initialVitals: { hr: 96, sbp: 120, dbp: 76, rr: 18, spo2: 97, temp: 37.0, gcs: 15 },
        steps: []
      },
      createdAt: existingIdx >= 0 ? list[existingIdx].createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    if (existingIdx >= 0) {
      list[existingIdx] = record;
    } else {
      list.unshift(record);
    }

    writeCases(list);
    return record;
  }

  function togglePublishCase(caseId, userSession) {
    const list = readCases();
    const idx = list.findIndex((c) => c.id === caseId);
    if (idx === -1) return { ok: false, message: "Caso no encontrado." };
    const isOwner = userSession && normEmail(list[idx].authorEmail) === normEmail(userSession.email);
    if (!isOwner) {
      return { ok: false, message: "Solo el creador del caso puede cambiar su visibilidad pública." };
    }
    list[idx].isPublished = !list[idx].isPublished;
    writeCases(list);
    return {
      ok: true,
      isPublished: list[idx].isPublished,
      message: list[idx].isPublished
        ? "Caso publicado en la Biblioteca Comunitaria."
        : "Caso configurado nuevamente como privado solo para ti."
    };
  }

  function deleteCommunityCase(caseId, userSession) {
    const list = readCases();
    const target = list.find((c) => c.id === caseId);
    if (!target) return { ok: false, message: "El caso no existe." };

    const isTeacher = Boolean(userSession && userSession.role === "teacher");
    const isOwner = userSession && normEmail(target.authorEmail) === normEmail(userSession.email);

    if (!isTeacher && !isOwner) {
      return { ok: false, message: "Solo el autor o un catedrático puede eliminar este caso." };
    }

    writeCases(list.filter((c) => c.id !== caseId));
    return { ok: true };
  }

  function incrementDownloads(caseId) {
    const list = readCases();
    const idx = list.findIndex((c) => c.id === caseId);
    if (idx >= 0) {
      list[idx].downloads = Number(list[idx].downloads || 0) + 1;
      writeCases(list);
    }
  }

  function exportCaseAsJsonFile(caseId) {
    const item = getCaseById(caseId);
    if (!item) return false;
    incrementDownloads(caseId);

    const blob = new Blob([JSON.stringify({ mcmeCaseSchema: "1.0", caseData: item }, null, 2)], {
      type: "application/json;charset=utf-8"
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const safeName = item.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48);
    a.href = url;
    a.download = `mcme-caso-${safeName || item.id}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1200);
    return true;
  }

  function importCaseFromJsonText(jsonText, userSession) {
    try {
      const parsed = JSON.parse(jsonText);
      const rawCase = parsed && parsed.caseData ? parsed.caseData : parsed;
      if (!rawCase || !rawCase.title || !rawCase.scenarioConfig) {
        return { ok: false, message: "El archivo JSON no contiene un pre-caso MCME válido." };
      }
      const importedCopy = {
        ...rawCase,
        id: "precase-imp-" + Date.now(),
        isPublished: false, // Se guarda privado para el usuario al importar
        title: rawCase.title.includes("(Guardado)") ? rawCase.title : `${rawCase.title} (Guardado)`
      };
      const saved = saveCommunityCase(userSession, importedCopy);
      return { ok: true, caseItem: saved };
    } catch (err) {
      return { ok: false, message: "No se pudo leer el archivo JSON. Verifica su formato." };
    }
  }

  function stageCaseForLaunch(caseId) {
    const item = getCaseById(caseId);
    if (!item) return null;
    incrementDownloads(caseId);
    sessionStorage.setItem(ACTIVE_CASE_HANDOFF_KEY, JSON.stringify(item));
    return item;
  }

  function stageRawCaseObjectForLaunch(caseObj) {
    if (!caseObj) return null;
    sessionStorage.setItem(ACTIVE_CASE_HANDOFF_KEY, JSON.stringify(caseObj));
    return caseObj;
  }

  function consumeStagedCase(expectedAppId) {
    try {
      const raw = sessionStorage.getItem(ACTIVE_CASE_HANDOFF_KEY);
      if (!raw) return null;
      const item = JSON.parse(raw);
      if (expectedAppId && item.targetAppId && item.targetAppId !== expectedAppId) {
        return null;
      }
      sessionStorage.removeItem(ACTIVE_CASE_HANDOFF_KEY);
      return item;
    } catch (err) {
      return null;
    }
  }

  /**
   * Reúne todos los casos guardados por el usuario (tanto pre-casos propios como
   * casos de Apps guardados en sus Notas de Librería) para compartirlos desde el
   * menú "+" del Chat estilo WhatsApp.
   */
  function getUserSavedCasesForChat(userSession) {
    if (!userSession || !userSession.email) return [];
    const email = normEmail(userSession.email);
    const bridge = window.MCME_APP_BRIDGE;
    const libStore = window.MCME_LIBRARY_STORE;
    const items = [];

    // 1. Pre-casos creados/importados por este usuario
    readCases()
      .filter((c) => normEmail(c.authorEmail) === email)
      .forEach((c) => {
        const appMeta = bridge && bridge.getAppById ? bridge.getAppById(c.targetAppId) : { name: c.targetAppId, icon: "🩺" };
        items.push({
          shareId: `precase::${c.id}`,
          kind: "precase",
          appId: c.targetAppId,
          appName: appMeta.shortName || appMeta.name,
          appIcon: appMeta.icon || "🩺",
          caseTitle: c.title,
          summary: c.clinicalSummary || c.specialty || "Escenario clínico interactivo",
          isPublished: Boolean(c.isPublished),
          precasePayload: c,
          savedState: null
        });
      });

    // 2. Casos guardados por este usuario en sus Notas de Librería
    if (libStore && typeof libStore.getUserNotes === "function") {
      const myNotes = libStore.getUserNotes(email) || [];
      myNotes.forEach((note) => {
        (note.linkedApps || []).forEach((lnk) => {
          const canonicalId = bridge && bridge.normalizeAppId ? bridge.normalizeAppId(lnk.appId) : lnk.appId;
          const appMeta = bridge && bridge.getAppById ? bridge.getAppById(canonicalId) : { name: lnk.appName, icon: "🎛️" };
          items.push({
            shareId: `notecase::${note.id}::${lnk.linkId}`,
            kind: "saved_state",
            appId: canonicalId,
            appName: appMeta.shortName || lnk.appName || appMeta.name,
            appIcon: appMeta.icon || "🎛️",
            caseTitle: lnk.caseTitle || note.title || "Caso clínico guardado",
            summary: lnk.summary || "Configuración guardada desde Nota de Librería",
            isPublished: false,
            precasePayload: null,
            savedState: lnk.savedState || {}
          });
        });
      });
    }

    return items;
  }

  window.MCME_CASE_LIBRARY = {
    getAllCases,
    getCaseById,
    saveCommunityCase,
    togglePublishCase,
    deleteCommunityCase,
    exportCaseAsJsonFile,
    importCaseFromJsonText,
    stageCaseForLaunch,
    stageRawCaseObjectForLaunch,
    consumeStagedCase,
    getUserSavedCasesForChat
  };
})();