/* ==========================================================================
   MCME Medical Courses - Vademécum de 80 Fármacos e Interacciones (FarmaSim)
   Archivo: apps/farmacodinamia/farma-data.js
   Versión: v1.3.0
   Propósito: Proveer 80 medicamentos esenciales con reglas de ajuste renal y
              hepático, etiquetas mecanísticas de interacción y biomarcadores
              de evolución longitudinal a 7, 30 y 90 días.
   ========================================================================== */

(function initFarmaSimDatabase() {
  const CUSTOM_DRUGS_KEY = "mcme_farmasim_custom_drugs_v1";

  const GROUPS = {
    cv: "Cardiovascular y Antitrombóticos",
    abx: "Antimicrobianos e Infectología",
    endo: "Endocrinología y Metabolismo",
    neuro: "Neurología, Psiquiatría y Analgesia",
    other: "Neumología, Gastroenterología y Renal"
  };

  // Matriz maestra de 80 fármacos reales:
  // [id, nombre, subclase, grpKey, metabolismo, mecanismo, dosis, ajusteRenalHepatico, adversosYAlimentos, tags, metaBiomarcador]
  const RAW_DRUGS = [
    // 1-20: Cardiovascular y Antitrombóticos
    ["warfarina", "Warfarina Sódica", "Antagonista de Vitamina K", "cv", "CYP2C9 / CYP3A4", "Inhibe VKORC1 agotando factores II, VII, IX, X y proteínas C/S.", "Inicial 2-5 mg VO/día ajustada a INR 2.0-3.0 (2.5-3.5 válvula mecánica mitral).", "Sin ajuste directo por TFG; mayor riesgo de sangrado en ERC y hepatopatía.", "Hemorragia mayor; mantener ingesta constante de vegetales verdes (vitamina K) y evitar alcohol.", ["bleed", "cyp2c9_sub", "cyp3a4_sub"], "INR meta 2.0–3.0"],
    ["apixaban", "Apixabán", "Inhibidor Directo del Factor Xa", "cv", "CYP3A4 + P-gp (27% renal)", "Inhibición directa y reversible del Factor Xa libre y unido al coágulo.", "FA: 5 mg VO c/12 h. TVP/TEP: 10 mg c/12 h x 7d, luego 5 mg c/12 h.", "Reducir a 2.5 mg c/12 h en FA solo si cumple ≥2 criterios: Edad ≥80a, Peso ≤60 kg o Cr ≥1.5 mg/dL. Contraindicado Child C.", "Menor sangrado intracraneal que warfarina; con o sin alimentos.", ["bleed", "cyp3a4_sub", "pgp_sub"], "Prevención de EVC/TVP sin sangrado"],
    ["rivaroxaban", "Rivaroxabán", "Inhibidor Directo del Factor Xa", "cv", "CYP3A4 + P-gp (36% renal)", "Bloqueo selectivo del Factor Xa cortando generación de trombina.", "FA: 20 mg VO c/24 h. TVP/TEP: 15 mg c/12 h x 21d, luego 20 mg c/24 h.", "FA con TFG 15-49 mL/min: bajar a 15 mg c/24 h; evitar si TFG <15 o Child B/C.", "TOMAR OBLIGATORIAMENTE CON ALIMENTOS (en ayuno pierde 35% de absorción).", ["bleed", "cyp3a4_sub", "pgp_sub"], "Anticoagulación eficaz con toma prandial"],
    ["dabigatran", "Dabigatrán Etexilato", "Inhibidor Directo de la Trombina (IIa)", "cv", "P-gp (80% excreción renal)", "Profármaco inhibidor competitivo reversible de la trombina.", "150 mg VO c/12 h (110 mg c/12 h en ≥80 años o alto riesgo de sangrado).", "CONTRAINDICADO si CrCl <30 mL/min por acumulación hemorrágica grave.", "Dispepsia frecuente; tragar cápsula ÍNTEGRA con agua (abrirla sube absorción 75%).", ["bleed", "pgp_sub", "renal_clear"], "CrCl >30 mL/min estable sin sangrado"],
    ["clopidogrel", "Clopidogrel", "Antiagregante Antagonista P2Y12", "cv", "Profármaco vía CYP2C19", "Requiere activación por CYP2C19 para bloquear irreversiblemente receptor plaquetario P2Y12.", "Carga SICA: 300-600 mg VO; mantenimiento: 75 mg VO c/24 h.", "Precaución en TFG <15 mL/min y hepatopatía severa.", "Evitar OMEPRAZOL/ESOMEPRAZOL (bloquean CYP2C19 anulando efecto antiagregante; usar pantoprazol).", ["bleed", "cyp2c19_prodrug"], "Prevención de trombosis de stent"],
    ["acido-acetilsalicilico", "Ácido Acetilsalicílico (AAS 100 mg)", "Antiagregante Inhibidor COX-1", "cv", "Hidrólisis hepática/plasmática", "Acetila irreversiblemente COX-1 plaquetaria suprimiendo Tromboxano A2 por 7-10 días.", "Prevención secundaria: 75-100 mg VO c/24 h (carga IAM: 150-300 mg masticados).", "Evitar dosis altas en TFG <30 mL/min y cirrosis portal.", "Riesgo de úlcera GI y broncoespasmo EREA; tomar tras alimentos en uso crónico.", ["bleed", "nsaid_like"], "Protección cardiovascular secundaria"],
    ["enalapril", "Enalapril / Lisinopril", "Inhibidor de la ECA (IECA)", "cv", "Excreción renal (enalaprilato)", "Inhibe conversión a Angiotensina II y dilata arteriola eferente reduciendo presión intraglomerular.", "HTA / IC-FEr: iniciar 2.5-5 mg VO c/12 h titulando a 10-20 mg c/12 h.", "TFG 10-30 mL/min: iniciar 2.5 mg/d; vigilar Cr y K+ a los 7-14 días (subida Cr ≤30% es aceptable).", "Tos seca (15%), hiperkalemia y angioedema; contraindicado en embarazo y estenosis renal bilateral.", ["hyperkalemia", "nephro_raas", "hypotension"], "PA <130/80 mmHg · K+ <5.0 mEq/L"],
    ["losartan", "Losartán / Valsartán", "Antagonista Receptor AT1 (ARA-II)", "cv", "CYP2C9 / CYP3A4 y biliar", "Bloquea selectivamente receptor AT1 sin acumular bradicinina.", "Losartán 50-100 mg/d; Valsartán IC: titular de 40 mg c/12 h a 160 mg c/12 h.", "Vigilar K+ y TFG; reducir dosis en Child-Pugh B.", "Hiperkalemia y teratogenicidad; prohibido combinar IECA + ARA-II.", ["hyperkalemia", "nephro_raas", "hypotension"], "PA en meta y descenso de albuminuria"],
    ["espironolactona", "Espironolactona / Eplerenona", "Antagonista Mineralocorticoide (ARM)", "cv", "Metabolismo hepático", "Bloquea aldosterona reduciendo fibrosis miocárdica y mortalidad en IC-FEr.", "IC-FEr: 12.5-25 mg VO c/24 h (máx 50 mg). Ascitis cirrótica: 100-400 mg/d.", "CONTRAINDICADA si K+ basal >5.0 mEq/L o TFG <30 mL/min.", "Hiperkalemia grave con IECA/ARA-II o TMP-SMX; ginecomastia (cambiar a eplerenona).", ["hyperkalemia", "hypotension"], "K+ sérico seguro 4.0–4.9 mEq/L"],
    ["furosemida", "Furosemida", "Diurético de Asa (Inhibidor NKCC2)", "cv", "Excreción tubular renal", "Inhibe reabsorción Na-K-2Cl en asa gruesa de Henle con potente efecto descongestivo.", "VO: 20-80 mg c/12-24 h; IV aguda: 1 a 2.5 veces la dosis oral domiciliaria.", "En ERC avanzada requiere dosis mayores para alcanzar el túbulo.", "Hipokalemia, hipomagnesemia, alcalosis metabólica y ototoxicidad en bolos rápidos.", ["hypokalemia", "nephro_diuretic", "ototoxic", "hypotension"], "Euvolemia sin hipokalemia"],
    ["hidroclorotiazida", "Clortalidona / Hidroclorotiazida", "Diurético Tiazídico", "cv", "Excreción tubular proximal", "Inhibe cotransportador Na-Cl distal y reduce calciuria.", "Clortalidona 12.5-25 mg VO matutina; HCTZ 12.5-25 mg/d.", "HCTZ pierde eficacia si TFG <30 mL/min.", "Hiponatremia (ancianas), hipokalemia, hiperuricemia/gota e hipercalcemia leve.", ["hypokalemia", "nephro_diuretic", "hypotension"], "PA controlada con Na+ y K+ normales"],
    ["amlodipino", "Amlodipino", "Calcioantagonista Dihidropiridínico", "cv", "CYP3A4 (vida media 40 h)", "Bloquea canales Ca2+ tipo L arteriales periféricos sin deprimir conducción AV.", "5 a 10 mg VO cada 24 horas.", "Sin ajuste renal; iniciar 2.5 mg en hepatopatía o fragilidad.", "Edema maleolar vasodilatador (mejora asociando IECA/ARA-II, no con furosemida).", ["cyp3a4_sub", "hypotension"], "PA <130/80 mmHg sostenida"],
    ["verapamilo", "Verapamilo / Diltiazem", "Calcioantagonista No Dihidropiridínico", "cv", "Inhibidor moderado CYP3A4 y P-gp", "Frena nodo sinusal y conducción AV; inotrópico negativo.", "Verapamilo LP 120-240 mg/d; Diltiazem LP 120-360 mg/d.", "Reducir dosis en cirrosis; precaución con verapamilo en falla renal severa.", "Contraindicado en IC-FEr (FEVI <40%), bloqueo AV y junto a betabloqueadores (riesgo de asistolia).", ["cyp3a4_inh", "pgp_inh", "bradycardia", "hypotension"], "FC 60–80 lpm sin bloqueo AV"],
    ["metoprolol-succinato", "Succinato de Metoprolol / Bisoprolol", "Betabloqueador Cardioselectivo Beta-1", "cv", "CYP2D6 hepático", "Frena remodelado adrenérgico y muerte súbita en IC-FEr y posinfarto.", "IC-FEr: iniciar bajo (Bisoprolol 1.25 mg/d; Metoprolol succinato 12.5-25 mg/d) duplicando c/2-4 sem.", "Bisoprolol tope 5 mg si TFG <20; ajustar metoprolol en Child B/C.", "No iniciar en choque/edema pulmonar agudo ni suspender de golpe (rebote isquémico).", ["bradycardia", "hypotension"], "FC reposo 55–65 lpm y mejora de FEVI"],
    ["amiodarona", "Clorhidrato de Amiodarona", "Antiarrítmico Clase III Multicanal", "cv", "Inhibidor potente CYP2C9, 2D6, 3A4 y P-gp", "Prolonga repolarización bloqueando canales K+, Na+, Ca2+ y receptores beta (t1/2 ~50 días).", "Mantenimiento oral: 200 mg VO c/24 h.", "Sin ajuste renal; vigilar PFH.", "Fibrosis pulmonar, disfunción tiroidea y hepatotoxicidad; DUPLICA niveles de warfarina y digoxina (bajar ambos 50%).", ["qt_prolong", "cyp2c9_inh", "cyp3a4_inh", "pgp_inh", "bradycardia"], "Ritmo sinusal · TSH/PFH/Rx c/6 meses"],
    ["digoxina", "Digoxina", "Glucósido Cardíaco", "cv", "Sustrato P-gp · 70% excreción renal", "Inhibe Na+/K+-ATPasa aumentando inotropismo y tono vagal nodal.", "0.125 mg VO c/24 h (0.0625 mg o c/48 h en ancianos/ERC).", "Ajuste renal estricto obligatorio (rango estrecho 0.5-0.9 ng/mL).", "Hipokalemia, amiodarona, verapamilo y claritromicina disparan intoxicación digitálica.", ["pgp_sub", "renal_clear", "bradycardia"], "Digoxinemia 0.5–0.9 ng/mL y K+ >4.0"],
    ["atorvastatina", "Atorvastatina / Rosuvastatina", "Estatinas de Alta Intensidad (HMG-CoA)", "cv", "Atorva: CYP3A4 · Rosuva: OATP1B1", "Reducen colesterol LDL ≥50% y estabilizan placa ateromatosa.", "Atorvastatina 40-80 mg/d; Rosuvastatina 20-40 mg/d.", "Atorvastatina sin ajuste renal; Rosuvastatina máx 10 mg/d si TFG <30 mL/min.", "Miopatía/rabdomiólisis con gemfibrozilo o claritromicina; evitar jugo de toronja abundante.", ["cyp3a4_sub", "myopathy"], "LDL <55–70 mg/dL a 90 días"],
    ["sacubitrilo-valsartan", "Sacubitrilo / Valsartán", "Inhibidor Dual Neprilisina/AT1 (ARNI)", "cv", "Hidrólisis + vía biliar", "Potencia péptidos natriuréticos mientras bloquea el receptor AT1.", "Iniciar 24/26 o 49/51 mg VO c/12 h titulando a meta 97/103 mg c/12 h.", "TFG <30 o Child B: iniciar 24/26 mg c/12 h; contraindicado Child C.", "LAVADO OBLIGATORIO DE 36 HORAS tras suspender IECA antes de la 1ª dosis (riesgo de angioedema letal).", ["hyperkalemia", "nephro_raas", "hypotension"], "Descenso NT-proBNP y mejora clase NYHA"],
    ["empagliflozina", "Empagliflozina / Dapagliflozina", "Inhibidor SGLT2 Cardio-Renoprotector", "cv", "Glucuronidación UGT", "Restaura retroalimentación tubuloglomerular frenando progresión de ERC e IC.", "10 mg VO una vez al día por la mañana.", "Indicada hasta TFG ≥20 mL/min (descenso inicial de 3-5 mL/min es fisiológico y protector).", "Micosis genital y rara CAD euglucémica (suspender 3 días antes de cirugía o ayuno agudo).", ["hypotension"], "Estabilización de pendiente TFG a 90d"],
    ["nitroglicerina-isosorbida", "Mononitrato / Dinitrato de Isosorbida", "Donador de Óxido Nítrico (Nitrato)", "cv", "Metabolismo hepático", "Venodilatación vía GMPc reduciendo precarga y consumo miocárdico de O2.", "Mononitrato 20 mg VO 2 veces al día con ventana libre de 10-12 h para evitar tolerancia.", "Sin ajuste renal.", "CONTRAINDICADO ABSOLUTO con sildenafilo/tadalafilo (causa choque hipotensivo mortal).", ["hypotension", "nitrate"], "Control anginoso sin taquifilaxia"],

    // 21-38: Antimicrobianos e Infectología
    ["vancomicina", "Clorhidrato de Vancomicina IV", "Glicopéptido Bactericida Anti-MRSA", "abx", "90% filtración glomerular", "Inhibe síntesis de pared celular uniéndose a D-Ala-D-Ala.", "Carga 20-25 mg/kg IV, luego 15-20 mg/kg c/8-12 h guiado por AUC/MIC 400-600.", "Ajuste renal estricto obligatorio según CrCl y niveles séricos.", "Infundir en ≥60 min (evita reacción histamínica) y vigilar nefrotoxicidad sinérgica con Pip-Tazo o aminoglucósidos.", ["nephrotoxic", "renal_clear", "ototoxic"], "AUC/MIC 400–600 con Cr estable"],
    ["gentamicina-amikacina", "Amikacina / Gentamicina", "Aminoglucósidos Concentración-Dependientes", "abx", "99% excreción renal", "Bloqueo ribosomal 30S bactericida frente a bacilos gramnegativos aerobios.", "Dosis única diaria extendida: Amikacina 15 mg/kg c/24 h; Gentamicina 5-7 mg/kg c/24 h.", "Espaciar intervalo según CrCl midiendo niveles valle.", "Nefrotoxicidad tubular y ototoxicidad irreversible; contraindicados en Miastenia Gravis.", ["nephrotoxic", "renal_clear", "ototoxic"], "Valle <1 mcg/mL sin lesión renal"],
    ["piperacilina-tazobactam", "Piperacilina / Tazobactam", "Penicilina Antipseudomónica + Inhibidor", "abx", "Excreción renal tubular", "Amplio espectro grampositivo, gramnegativo antipseudomónico y anaerobio.", "4.5 g IV c/6 h (preferir infusión extendida de 3-4 h en sepsis).", "CrCl 20-40: 2.25-3.375 g c/6 h; CrCl <20: 2.25 g c/8 h.", "Sinergia nefrotóxica documentada al combinarse con Vancomicina.", ["nephrotoxic", "renal_clear"], "Control séptico y desescalada"],
    ["meropenem", "Meropenem", "Carbapenémico Anti-BLEE", "abx", "70% excreción renal", "Bactericida estable frente a betalactamasas BLEE y AmpC.", "1 g IV c/8 h (2 g c/8 h en meningitis) en infusión extendida.", "CrCl 26-50: c/12 h; CrCl 10-25: 50% c/12 h; <10: 50% c/24 h.", "BORRA LOS NIVELES SÉRICOS DE ÁCIDO VALPROICO (>70% en 24h) precipitando convulsiones.", ["renal_clear", "valproate_drop"], "Resolución de infección grave BLEE"],
    ["claritromicina-azitromicina", "Claritromicina / Azitromicina", "Macrólidos Ribosomales 50S", "abx", "Claritromicina: INHIBIDOR POTENTE CYP3A4/P-gp", "Activos contra bacterias atípicas, Bordetella y micobacterias.", "Claritromicina 500 mg c/12 h; Azitromicina 500 mg d1, luego 250-500 mg/d.", "Claritromicina reducir 50% si CrCl <30 (Azitromicina no requiere ajuste ni inhibe CYP3A4).", "Prolongan el QTc; claritromicina intoxica usuarios de estatinas, colchicina, warfarina, digoxina y tacrolimus.", ["qt_prolong", "cyp3a4_inh", "pgp_inh"], "Resolución infecciosa con QTc <470 ms"],
    ["ciprofloxacino-levofloxacino", "Ciprofloxacino / Levofloxacino", "Fluoroquinolonas (ADN Girasa)", "abx", "Renal + Cipro inhibe CYP1A2", "Alta penetración tisular en hueso, próstata y quistes renales.", "Ciprofloxacino 500 mg VO c/12 h; Levofloxacino 500-750 mg c/24 h.", "Reducir 50% o espaciar a c/24-48 h si CrCl <30-50 mL/min.", "Ruptura tendinosa de Aquiles, QTc largo, aneurisma aórtico y quelación oral con leche/calcio/hierro (separar ≥2 h).", ["qt_prolong", "cyp1a2_inh", "renal_clear", "cation_chelate"], "Curación separando lácteos/cationes"],
    ["trimetoprima-sulfametoxazol", "Trimetoprima / Sulfametoxazol (TMP-SMX)", "Doble Bloqueo de Folatos Bacterianos", "abx", "INHIBIDOR POTENTE CYP2C9 + renal", "Activo frente a MRSA comunitario, Stenotrophomonas, Nocardia y Pneumocystis.", "160/800 mg VO c/12 h (PCP: 15-20 mg/kg/d de TMP).", "CrCl 15-30: bajar 50%; evitar si CrCl <15 mL/min.", "Bloquea canal ENaC causando HIPERKALEMIA GRAVE con IECA/ARA-II/espironolactona; dispara INR con warfarina.", ["hyperkalemia", "cyp2c9_inh", "renal_clear"], "Control de K+ e INR al día 3–5"],
    ["linezolid", "Linezolid", "Oxazolidinona Anti-MRSA / VRE", "abx", "INHIBIDOR REVERSIBLE DE LA MAO", "Inhibe inicio proteico 50S con biodisponibilidad oral del 100%.", "600 mg VO o IV cada 12 horas.", "No requiere ajuste renal ni hepático.", "Con ISRS, IRSN o tramadol desencadena SÍNDROME SEROTONINÉRGICO; vigilar trombocitopenia si se usa >14 días.", ["serotonin", "maoi"], "Biometría semanal si uso >10 días"],
    ["fluconazol-voriconazol", "Fluconazol / Voriconazol", "Antifúngicos Triazólicos", "abx", "INHIBIDORES POTENTES CYP2C9, 2C19 y 3A4", "Inhiben síntesis de ergosterol de membrana fúngica.", "Fluconazol 150-800 mg/d; Voriconazol 6 mg/kg c/12h d1, luego 4 mg/kg c/12h.", "Fluconazol reducir 50% si CrCl <50; Voriconazol preferir VO si CrCl <50.", "Prolongan QTc y elevan peligrosamente warfarina, tacrolimus, fenitoína, estatinas y sulfonilureas.", ["qt_prolong", "cyp2c9_inh", "cyp3a4_inh", "cyp2c19_inh"], "PFH y ajuste de co-medicación CYP"],
    ["rifampicina", "Rifampicina", "Rifamicina Antituberculosa Esterilizante", "abx", "INDUCTOR POTENTE CYP3A4, 2C9, 2C19 y P-gp", "Inhibe ARN polimerasa bacteriana dependiente de ADN.", "600 mg VO (10 mg/kg) una vez al día en ayuno.", "Sin ajuste renal; vigilar hepatotoxicidad.", "Anula eficacia de warfarina, ACODs, anticonceptivos, antirretrovirales y tacrolimus; tiñe secreciones de naranja.", ["cyp_inducer"], "Esputo negativo y vigilancia hepática"],
    ["metronidazol", "Metronidazol", "Nitroimidazol Anaerobicida y Antiprotozoario", "abx", "Hepático + inhibe CYP2C9", "Fragmenta ADN mediante radicales libres en anaerobios estrictos y Entamoeba/Giardia.", "500 mg VO/IV cada 8 horas.", "Reducir 50% en Child-Pugh C o CrCl <10 mL/min.", "Efecto DISULFIRAM severo con alcohol (evitar hasta 72 h post-tratamiento) y potencia warfarina.", ["cyp2c9_inh", "disulfiram"], "Cero alcohol durante y 72 h después"],
    ["doxiciclina", "Doxiciclina", "Tetraciclina Lipofílica (30S)", "abx", "Excreción intestinal/biliar", "Primera línea en Rickettsia, Chlamydia, Brucella y espiroquetas.", "100 mg VO cada 12 horas.", "Segura sin ajuste en cualquier estadio de ERC.", "Tomar con abundante agua permaneciendo sentado/erguido ≥30 min (evita úlcera esofágica); separar de calcio/hierro.", ["cation_chelate"], "Resolución clínica sin esofagitis"],
    ["amoxicilina-clavulanico", "Amoxicilina / Ácido Clavulánico", "Aminopenicilina + Inhibidor Betalactamasa", "abx", "Excreción renal", "Cubre vía respiratoria alta/baja, mordeduras (Pasteurella/Eikenella) y pie diabético leve.", "875/125 mg VO cada 12 horas.", "Si CrCl <30 mL/min usar 500/125 o 250/125 mg c/12 h (no usar tableta de 875 mg).", "Tomar al inicio de alimentos para reducir diarrea; vigilar colestasis idiosincrásica.", ["renal_clear"], "Curación con buena tolerancia GI"],
    ["ceftriaxona", "Ceftriaxona", "Cefalosporina Parenteral de 3ª Generación", "abx", "Eliminación dual renal (55%) y biliar (45%)", "Alta actividad frente a neumococo, meningococo y Enterobacterales comunitarios.", "1 a 2 g IV/IM c/24 h (2 g c/12 h en meningitis).", "No requiere ajuste en falla renal aislada.", "Contraindicada en neonatos con soluciones IV que contengan calcio; barro biliar reversible.", [], "Control infeccioso guiado por cultivo"],
    ["nitrofurantoina", "Nitrofurantoína Macrocristales", "Antiséptico Urinario Vesical", "abx", "Excreción urinaria activa obligada", "Alcanza niveles bactericidas únicamente en vejiga urinaria baja.", "Cistitis aguda: 100 mg VO c/12 h por 5 días.", "CONTRAINDICADA si CrCl <30 mL/min (ineficaz y neurotóxica) y nunca usar en pielonefritis.", "Tomar CON alimentos; contraindicada en déficit de G6PD.", ["renal_clear"], "Erradicación en cistitis no complicada"],
    ["aciclovir-valaciclovir", "Aciclovir IV / Valaciclovir VO", "Antiviral Análogo de Guanosina", "abx", "80% filtración y secreción renal", "Inhibe selectivamente ADN polimerasa de VHS-1/2 y VVZ.", "Encefalitis: 10 mg/kg IV c/8 h (peso ideal); Zóster: Valaciclovir 1 g VO c/8 h x 7d.", "Ajuste renal estricto (evita encefalopatía por aciclovir y cristaluria).", "Prehidratar siempre antes de aciclovir IV e infundir en ≥60 minutos.", ["nephrotoxic", "renal_clear"], "Cr conservada con hidratación previa"],
    ["isoniazida", "Isoniazida (INH)", "Antituberculoso Bactericida", "abx", "Acetilación NAT2 hepática", "Inhibe síntesis de ácidos micólicos de pared micobacteriana.", "300 mg VO c/24 h en ayuno + Piridoxina 25-50 mg/d.", "Vigilar ALT/AST mensual.", "Hepatotoxicidad (prohibido alcohol) y neuropatía periférica prevenible con vitamina B6.", [], "Conversión BAAR sin hepatotoxicidad"],
    ["dolutegravir-bictegravir", "Bictegravir / Emtricitabina / TAF", "Antirretroviral Completo (INSTI)", "abx", "UGT1A1 / CYP3A4", "Bloquea transferencia de hebra de la integrasa del VIH-1 con alta barrera genética.", "1 comprimido VO cada 24 horas.", "Permitido hasta CrCl ≥30 mL/min.", "Separar de hierro, calcio, magnesio y antiácidos (quelan la integrasa causando falla virológica); prohibida rifampicina.", ["cation_chelate", "cyp3a4_sub"], "Carga viral VIH indetectable (<50 copias)"],

    // 39-52: Endocrinología y Metabolismo
    ["metformina", "Clorhidrato de Metformina", "Biguanida Sensibilizadora (AMPK)", "endo", "100% excreción renal inalterada", "Frena gluconeogénesis hepática sin hipoglucemia ni aumento ponderal.", "Iniciar 500-850 mg VO con alimentos titulando a 1,000 mg c/12 h.", "TFG 30-44: máximo 1,000 mg/d; TFG <30 mL/min: CONTRAINDICADA (riesgo de acidosis láctica).", "Tomar con comidas; medir vitamina B12 anual y pausar en hipoxia/choque o contraste si TFG <60.", ["renal_clear"], "HbA1c <7.0% a 90 días"],
    ["semaglutida-liraglutida", "Semaglutida / Liraglutida", "Agonista del Receptor GLP-1", "endo", "Catabolismo proteolítico", "Secreción de insulina glucosa-dependiente, saciedad central y beneficio cardiovascular/renal.", "Semaglutida SC: 0.25 mg/sem x 4s -> 0.5 mg/sem -> 1.0 mg/sem.", "Sin ajuste en ERC (vigilar hidratación si náusea intensa).", "Náusea inicial y colelitiasis; contraindicado en historia de cáncer medular tiroideo o MEN-2.", [], "HbA1c <7% y reducción ponderal sostenida"],
    ["insulina-glargina", "Insulina Glargina / Degludec", "Insulina Basal de Acción Ultralarga", "endo", "Degradación tisular y 30% renal", "Controla producción hepática basal de glucosa durante 24 horas.", "Iniciar 10 UI SC nocturnas (0.1-0.2 UI/kg) titulando 2 UI c/3 días según glucosa de ayuno.", "Reducir dosis 25-50% si TFG <30 mL/min (disminuye aclaramiento renal de insulina!).", "Hipoglucemia y lipohipertrofia si no rota sitios de punción.", ["hypoglycemia"], "Glucemia de ayuno 80–130 mg/dL"],
    ["glibenclamida-glimepirida", "Glimepirida / Glibenclamida", "Sulfonilurea Secretagoga", "endo", "CYP2C9 -> metabolitos renales", "Cierra canales K-ATP pancreáticos liberando insulina independiente de la glucemia.", "Glimepirida 1-4 mg VO antes del desayuno.", "Glibenclamida CONTRAINDICADA en ancianos y TFG <60 mL/min.", "Hipoglucemia prolongada grave potenciada por fluconazol, TMP-SMX, alcohol y ERC.", ["hypoglycemia", "cyp2c9_sub"], "Evitar hipoglucemias · Migrar en ERC"],
    ["sitagliptina-linagliptina", "Linagliptina / Sitagliptina", "Inhibidor DPP-4", "endo", "Linagliptina: 90% biliar · Sitagliptina: renal", "Potencia incretinas endógenas sin causar hipoglucemia ni cambio de peso.", "Linagliptina 5 mg VO c/24 h; Sitagliptina 100 mg c/24 h.", "Linagliptina 5 mg en CUALQUIER estadio renal sin ajuste; Sitagliptina 25-50 mg si TFG <45.", "Bien tolerados; suspender ante sospecha de pancreatitis aguda.", [], "Control glucémico seguro en fragilidad/ERC"],
    ["levotiroxina", "Levotiroxina Sódica (L-T4)", "Hormona Tiroidea Sintética", "endo", "Desyodación periférica (t1/2 7 días)", "Sustitución hormonal en hipotiroidismo; estado estable a las 6 semanas.", "1.6 mcg/kg/d VO (en ancianos/cardiópatas iniciar 12.5-25 mcg/d).", "Sin ajuste renal.", "Tomar en AYUNO ESTRICTO con agua 30-60 min antes de desayunar y separada 4 h de hierro, calcio e IBP.", ["cation_chelate"], "TSH 0.5–4.0 mUI/L a las 6–8 semanas"],
    ["tiamazol-metimazol", "Tiamazol (Metimazol)", "Antitiroideo Inhibidor TPO", "endo", "Metabolismo hepático", "Bloquea síntesis de nueva hormona tiroidea en enfermedad de Graves.", "10 a 30 mg VO/día ajustado a T4 libre.", "Reducir en insuficiencia hepática.", "Riesgo de AGRANULOCITOSIS: ante fiebre u odinofagia suspender y tomar BH urgente ese mismo día.", [], "Eutiroidismo bioquímico y BH segura"],
    ["prednisona", "Prednisona", "Glucocorticoide Sistémico", "endo", "CYP3A4 hepático", "Potente efecto antiinflamatorio e inmunosupresor genómico.", "5 a 60 mg VO matutinos según indicación con pauta gradual de descenso.", "Sin ajuste renal.", "Hiperglucemia, HTA, osteoporosis (dar Ca+Vit D+bifosfonato si uso >3m), úlcera GI con AINEs y supresión adrenal.", ["bleed_gi", "cyp3a4_sub"], "Control inflamatorio con mínima dosis eficaz"],
    ["alopurinol-febuxostat", "Alopurinol", "Inhibidor de la Xantina Oxidasa", "endo", "Oxipurinol de excreción renal", "Disminuye síntesis de ácido úrico en gota crónica.", "Iniciar 100 mg/d VO (50 mg en ERC) titulando c/4 sem hasta ácido úrico <6.0 mg/dL.", "Titular lento en ERC vigilando reacciones cutáneas (DRESS/SSJ).", "PROHIBIDO COMBINAR CON AZATIOPRINA sin ajuste experto (bloquea su degradación causando aplasia medular mortal).", ["renal_clear", "azathioprine_tox"], "Ácido úrico <6.0 mg/dL a 90 días"],
    ["alendronato-zoledronico", "Alendronato Semanal", "Bifosfonato Antirresortivo Óseo", "endo", "Fijación ósea + excreción renal", "Inhibe osteoclastos reduciendo fracturas osteoporóticas.", "70 mg VO UNA VEZ POR SEMANA.", "Contraindicado si CrCl <30-35 mL/min.", "Tomar en ayuno con agua simple permaneciendo erguido 30 min sin acostarse ni comer (evita esofagitis).", ["cation_chelate", "renal_clear"], "Prevención de fracturas y DMO estable"],
    ["colchicina", "Colchicina", "Inhibidor Microtubular y NLRP3", "endo", "Sustrato estricto CYP3A4 y P-gp", "Antiinflamatorio específico en gota, pericarditis y fiebre mediterránea familiar.", "0.5–0.6 mg VO cada 12-24 h.", "Reducir o evitar repetición si TFG <30 mL/min.", "TOXICIDAD LETAL si se combina con claritromicina, ciclosporina o verapamilo en pacientes renales.", ["cyp3a4_sub", "pgp_sub", "myopathy"], "Remisión de gota/pericarditis sin diarrea"],
    ["hidrocortisona-fludrocortisona", "Hidrocortisona Oral Fisiológica", "Reemplazo Adrenal", "endo", "Metabolismo hepático/tisular", "Sustituye ritmo circadiano de cortisol en insuficiencia suprarrenal.", "15-25 mg/d divididos (ej. 10 mg mañana + 5 mg tarde).", "Sin ajuste renal.", "Duplicar o triplicar dosis durante fiebre/estrés ('regla de días de enfermedad') para prevenir crisis adrenal.", [], "Estabilidad tensional y electrolítica"],
    ["fenofibrato", "Fenofibrato", "Agonista PPAR-alfa Hipotrigliceridemiante", "endo", "Excreción renal", "Activa lipoproteína lipasa reduciendo triglicéridos severos.", "145-160 mg VO cada 24 horas.", "Reducir a ~48-54 mg si TFG 30-59; contraindicado si TFG <30 mL/min.", "Menor riesgo muscular con estatinas que el gemfibrozilo; potencia warfarina.", ["cyp2c9_inh", "myopathy", "renal_clear"], "Triglicéridos <150–500 mg/dL"],
    ["calcitriol-carbonato-ca", "Calcitriol", "Vitamina D3 Activa (1,25-OH2-D3)", "endo", "Hidroxilación hepática/renal", "Aumenta absorción de calcio y suprime PTH en enfermedad renal crónica.", "0.25–0.5 mcg VO al día.", "Indicado en ERC avanzada e hipoparatiroidismo.", "Vigilar calcio y fósforo mensuales para evitar hipercalcemia.", [], "Control de PTH secundaria y Ca normal"],

    // 53-68: Neurología, Psiquiatría y Analgesia
    ["sertralina-escitalopram", "Sertralina / Escitalopram", "Antidepresivo ISRS", "neuro", "CYP2C19 / CYP2D6 / CYP3A4", "Inhibición selectiva de recaptura de serotonina; latencia clínica de 2-4 semanas.", "Sertralina 50-200 mg/d; Escitalopram 10-20 mg/d (máx 10 mg en >65a).", "Reducir 50% en hepatopatía.", "Síndrome serotoninérgico con tramadol/linezolid, hiponatremia SIADH, sangrado GI con AINEs y QTc largo (escitalopram).", ["serotonin", "bleed_gi", "qt_prolong"], "Remisión afectiva/ansiosa a 8–12 sem"],
    ["amitriptilina", "Amitriptilina", "Antidepresivo Tricíclico (Neuropático)", "neuro", "CYP2D6 / CYP2C19", "Bloquea recaptura NA/5-HT pero también receptores M1, H1, alfa-1 y canales Na+.", "10-50 mg VO por la noche.", "Evitar en adultos mayores (criterios Beers: delirium, caídas, retención urinaria).", "Prolongación de QRS/QTc, sequedad bucal, ortostatismo y riesgo serotoninérgico.", ["serotonin", "qt_prolong", "anticholinergic"], "Control de dolor neuropático / migraña"],
    ["gabapentina-pregabalina", "Gabapentina / Pregabalina", "Gabapentinoide (Alfa-2-Delta)", "neuro", "100% EXCRECIÓN RENAL INALTERADA", "Reduce liberación excitatoria en dolor neuropático diabético y posherpético.", "Pregabalina 75-150 mg c/12 h; Gabapentina 300-600 mg c/8 h.", "AJUSTE RENAL OBLIGATORIO desde TFG <60 mL/min (en ERC causa mioclonías, ataxia y coma!).", "Sedación, mareo, edema y depresión respiratoria sinérgica con opioides.", ["renal_clear", "cns_depress"], "Alivio neuropático sin neurotoxicidad renal"],
    ["levetiracetam", "Levetiracetam", "Antiepiléptico (Proteína SV2A)", "neuro", "66% renal · Cero citocromo P450", "Anticonvulsivo de amplio espectro libre de interacciones enzimáticas CYP.", "500 a 1,500 mg VO/IV cada 12 horas.", "Ajustar dosis según CrCl (<50 mL/min reducir a 250-750 mg c/12 h).", "Irritabilidad o cambios conductuales (mejoran con piridoxina).", ["renal_clear"], "Control de crisis sin interacciones CYP"],
    ["acido-valproico", "Ácido Valproico (Valproato)", "Antiepiléptico y Estabilizador del Ánimo", "neuro", "INHIBIDOR CYP2C9 y UGT", "Potencia GABA y bloquea canales Na+ y Ca2+ T (rango 50-100 mcg/mL).", "15-20 mg/kg/día divididos cada 12 h.", "Contraindicado en hepatopatía severa.", "Teratogénico mayor (evitar en edad fértil), hepatotoxicidad, duplica niveles de lamotrigina y es borrado por meropenem.", ["cyp2c9_inh", "valproate_sub"], "Valproato 50–100 mcg/mL y PFH normales"],
    ["carbamazepina-fenitoina", "Carbamazepina / Fenitoína", "Antiepiléptico Bloqueador Na+", "neuro", "INDUCTORES POTENTES CYP3A4/2C9/P-gp", "Estabilizan canales de sodio en epilepsia focal y neuralgia trigeminal.", "Carbamazepina 200-400 mg c/12 h; Fenitoína 300 mg/d (cinética saturable!).", "Corregir fenitoína por albúmina (Sheiner-Tozer).", "Anulan warfarina, ACODs y anticonceptivos; riesgo de SSJ/DRESS, ataxia y SIADH (carbamazepina).", ["cyp_inducer"], "Control ictal vigilando niveles y Na+"],
    ["carbonato-litio", "Carbonato de Litio", "Estabilizador del Ánimo Antimaníaco", "neuro", "100% renal (compite con Na+ proximal)", "Pilar en trastorno bipolar (estrecho margen: 0.6-0.8 mEq/L mantenimiento).", "600-1,200 mg/d VO guiado por litemia 12 h post-dosis.", "Riesgo extremo en ERC y deshidratación.", "AINEs, IECA/ARA-II y tiazidas disparan intoxicación grave por litio (ataxia, temblor grueso, convulsiones).", ["lithium", "renal_clear"], "Litemia 0.6–0.8 mEq/L, TSH y Cr semestral"],
    ["quetiapina-haloperidol", "Haloperidol / Quetiapina", "Antipsicótico Antagonista D2/5-HT2A", "neuro", "CYP3A4 / CYP2D6", "Control de psicosis, manía y delirium hiperactivo refractario.", "Haloperidol 0.5-5 mg; Quetiapina 25-600 mg/d.", "Reducir en hepatopatía y ancianos.", "Prolongación del QTc, síndrome extrapiramidal y síndrome metabólico.", ["qt_prolong", "cyp3a4_sub", "cns_depress"], "Estabilidad clínica con QTc <470 ms"],
    ["clonazepam-lorazepam", "Lorazepam / Clonazepam", "Benzodiacepina GABA-A", "neuro", "Lorazepam: glucuronidación · Clonazepam: CYP3A4", "Ansiolítico agudo y anticonvulsivo.", "Uso restringido a corto plazo (<2-4 semanas).", "En cirrosis preferir Lorazepam (sin metabolitos activos acumulables).", "Dependencia, caídas en ancianos y depresión respiratoria letal con opioides o alcohol.", ["cns_depress"], "Uso breve con reducción escalonada"],
    ["levodopa-carbidopa", "Levodopa / Carbidopa", "Precursor Dopaminérgico Antiparkinsoniano", "neuro", "Descarboxilación central", "Tratamiento motor más eficaz en Enfermedad de Parkinson.", "100/25 mg VO 3 veces al día titulando respuesta.", "Precaución en glaucoma cerrado.", "Tomar 30-45 min antes de comidas (proteínas compiten con su absorción); prohibidos metoclopramida y haloperidol.", [], "Mejoría motora UPDRS sostenida"],
    ["naproxeno-ketorolaco", "Naproxeno / Ibuprofeno / Ketorolaco", "AINE Inhibidor COX-1/COX-2", "neuro", "CYP2C9", "Analgésico/antiinflamatorio que bloquea prostaglandinas renales y gástricas.", "Naproxeno 250-500 mg c/12 h; Ketorolaco máximo 5 días.", "CONTRAINDICADOS en ERC (TFG <30-45), IC, cirrosis y embarazo >20-30 SDG.", "Sangrado GI, HTA, toxicidad por litio y 'Triple Whammy' renal con IECA/ARA-II + diurético.", ["nsaid_like", "bleed", "bleed_gi", "nephro_nsaid"], "Ciclo ultracorto protegiendo riñón/estómago"],
    ["tramadol", "Clorhidrato de Tramadol", "Opioide Débil Dual (Mu + 5-HT/NA)", "neuro", "CYP2D6 + excreción renal", "Analgesia moderada mixta.", "50 mg VO c/6-8 h (máx 400 mg/d; ancianos/ERC máx 100-200 mg/d).", "Espaciar a c/12 h si CrCl <30 mL/min o cirrosis.", "Reduce umbral convulsivo y desencadena SÍNDROME SEROTONINÉRGICO con ISRS o linezolid.", ["serotonin", "cns_depress", "renal_clear"], "Control de dolor sin riesgo serotoninérgico"],
    ["morfina-buprenorfina", "Morfina / Buprenorfina", "Opioide Mayor Escalón III", "neuro", "Morfina: metabolitos renales · Buprenorfina: hepática", "Agonista mu potente para dolor severo/oncológico.", "Titulación individual + laxante profiláctico obligatorio desde el día 1.", "EVITAR MORFINA en TFG <30 mL/min (metabolito M6G se acumula causando apnea; usar fentanilo/buprenorfina).", "Depresión respiratoria sinérgica con benzodiacepinas y gabapentinoides.", ["cns_depress", "renal_clear"], "EVA <3 sin neurotoxicidad ni estreñimiento"],
    ["sumatriptan", "Sumatriptán", "Agonista 5-HT1B/1D Antimigrañoso", "neuro", "MAO-A hepática", "Abortivo específico de crisis migrañosa moderada-severa.", "50-100 mg VO al inicio del ataque (<10 días/mes).", "Contraindicado en hepatopatía severa.", "Contraindicado en cardiopatía isquémica, EVC previo, HTA no controlada y junto a ergotamina/IMAO.", ["serotonin"], "Alivio migrañoso en 2 h sin cefalea de rebote"],
    ["paracetamol-cronico", "Paracetamol (Acetaminofén)", "Analgésico / Antipirético Central", "neuro", "Glucuronidación/sulfatación + CYP2E1", "Analgésico seguro en ERC, úlcera péptica y anticoagulación.", "500-1,000 mg c/6-8 h (tope sano 4 g/d; en cirrosis/alcoholismo/bajo peso tope 2 g/d!).", "Seguro en ERC; reducir techo a ≤2 g/d en hepatopatía.", "Uso continuo >2 g/d por varios días puede elevar discretamente el INR en usuarios de warfarina.", [], "Analgesia eficaz respetando dosis tope diaria"],
    ["donepezilo-memantina", "Donepezilo", "Inhibidor Central Acetilcolinesterasa", "neuro", "CYP2D6 / CYP3A4", "Aumenta acetilcolina cortical en demencia tipo Alzheimer.", "5 mg VO nocturno x 4 sem, luego 10 mg/d.", "Sin ajuste renal.", "Bradicardia vagal y síncope (especialmente con betabloqueadores, digoxina o verapamilo).", ["bradycardia", "cyp3a4_sub"], "Seguimiento cognitivo y frecuencia cardíaca"],

    // 69-80: Neumología, Gastroenterología, Renal e Inmunología
    ["salbutamol-budesonida-formoterol", "Budesonida / Formoterol Inhalado", "Terapia MART Antiinflamatoria + Broncodilatadora", "other", "Tópica bronquial + CYP3A4", "Estrategia GINA preferida en asma: controla inflamación eosinofílica y alivia broncoespasmo.", "160/4.5 mcg 1-2 inhalaciones mantenimiento y rescate.", "Sin ajuste renal.", "Enjuagar boca tras cada uso (evita candidiasis); nunca usar agonista beta-2 solo sin esteroide inhalado en asma.", [], "Control de asma ACT ≥20 a 90 días"],
    ["tiotropio", "Bromuro de Tiotropio", "Antimuscarínico LAMA Inhalado", "other", "Excreción renal mínima", "Reduce atrapamiento aéreo y exacerbaciones en EPOC.", "Respimat 2.5 mcg (2 disparos) c/24 h.", "Precaución si CrCl <30 mL/min.", "Sequedad oral; precaución en retención urinaria prostática y glaucoma cerrado.", ["anticholinergic"], "Menor disnea mMRC y menos exacerbaciones"],
    ["omeprazol-pantoprazol", "Omeprazol / Pantoprazol", "Inhibidor de Bomba de Protones (IBP)", "other", "Omeprazol INHIBE CYP2C19 · Pantoprazol neutro", "Bloquea secreción ácida parietal gástrica.", "20-40 mg VO en ayuno 30 min antes del desayuno.", "Sin ajuste renal.", "Omeprazol interfiere con clopidogrel (preferir pantoprazol) y reduce absorción de hierro/levotiroxina.", ["cyp2c19_inh", "acid_suppress"], "Remisión ulcerosa/ERGE y desprescripción oportuna"],
    ["ondansetron", "Ondansetrón", "Antiemético Antagonista 5-HT3", "other", "CYP3A4 / 1A2 / 2D6", "Potente control de náusea y vómito central y vagal.", "4-8 mg IV/VO c/8 h (máx 16 mg dosis única IV).", "Máximo 8 mg/día totales en Child-Pugh C.", "Prolonga el intervalo QTc (riesgo de Torsades con hipokalemia, haloperidol o macrólidos).", ["qt_prolong", "serotonin"], "Control emético con QTc y K+ vigilados"],
    ["metoclopramida", "Metoclopramida", "Procinético Antagonista D2", "other", "80% excreción renal", "Acelera vaciamiento gástrico.", "10 mg VO/IV antes de comidas por cursos cortos (<5-14 días).", "Reducir 50% si CrCl <40 mL/min (evita distonía aguda severa).", "Contraindicada en obstrucción intestinal, Parkinson y feocromocitoma; discinesia tardía en uso crónico.", ["renal_clear"], "Alivio procinético corto sin extrapiramidalismo"],
    ["lactulosa", "Lactulosa Oral", "Disacárido Osmótico Reductor de Amonio", "other", "Microbiota colónica", "Acidifica el colon atrapando NH3 como NH4+ no absorbible en encefalopatía hepática.", "15-30 mL VO 2-4 veces/d titulado exactamente a 2-3 evacuaciones blandas/día.", "Segura en ERC.", "Exceso de dosis causa diarrea deshidratante e hipernatremia que agrava la encefalopatía.", [], "2–3 evacuaciones blandas/día sin asterixis"],
    ["metotrexato-semanal", "Metotrexato Dosis Baja Semanal", "FAME Ancla Antifolato/Adenosina", "other", "80-90% excreción renal tubular", "Pilar modificador en artritis reumatoide y psoriasis.", "10-25 mg VO/SC UNA SOLA VEZ POR SEMANA + Ácido Fólico semanal.", "Reducir 50% en CrCl 30-50; CONTRAINDICADO si CrCl <30, cirrosis o embarazo.", "PROHIBIDO combinar con TMP-SMX (pancitopenia letal); AINEs reducen su excreción renal.", ["renal_clear", "mtx_tox"], "Remisión articular DAS28 con BH/PFH seguras"],
    ["azatioprina-micofenolato", "Azatioprina / Micofenolato", "Inmunosupresor Antiproliferativo", "other", "Azatioprina metabolizada por TPMT y XO", "Mantenimiento en trasplante, lupus y vasculitis.", "Azatioprina 1.5-2.5 mg/kg/d; Micofenolato 500-1,500 mg c/12 h.", "Ajustar en ERC avanzada.", "INTERACCIÓN MORTAL entre Azatioprina y Alopurinol/Febuxostat (pancitopenia aplásica).", ["azathioprine_sub"], "Inmunosupresión estable con leucocitos >4,000"],
    ["tacrolimus-ciclosporina", "Tacrolimus", "Inhibidor de Calcineurina", "other", "Sustrato estrecho CYP3A4 y P-gp", "Previene rechazo de trasplante renal y hepático.", "Titulado estrictamente por niveles valle en sangre total (5-10 ng/mL).", "Intrínsecamente nefrotóxico vasoconstrictor aferente.", "Claritromicina, azoles y jugo de toronja disparan nefro/neurotoxicidad; rifampicina causa rechazo agudo del injerto.", ["cyp3a4_sub", "pgp_sub", "nephrotoxic", "hyperkalemia", "qt_prolong"], "Nivel valle en meta y creatinina del injerto estable"],
    ["tamsulosina", "Tamsulosina", "Alfa-1A Bloqueador Uroseletivo", "other", "CYP3A4 / CYP2D6", "Relaja cuello vesical, próstata y uréter distal.", "0.4 mg VO 30 min después de la misma comida diaria.", "Sin ajuste renal.", "Ortostatismo inicial y Síndrome de Iris Flácido en cirugía de catarata (avisar a oftalmólogo).", ["cyp3a4_sub", "hypotension"], "Mejoría miccional IPSS sin hipotensión"],
    ["sildenafilo-tadalafilo", "Sildenafilo / Tadalafilo", "Inhibidor PDE-5", "other", "CYP3A4 hepático", "Potencia GMPc en disfunción eréctil e hipertensión arterial pulmonar.", "Sildenafilo 50 mg PRN (20 mg c/8 h en HAP).", "Iniciar 25 mg si CrCl <30 o cirrosis.", "CONTRAINDICACIÓN ABSOLUTA MORTAL CON NITRATOS (isosorbida/nitroglicerina).", ["nitrate_contra", "cyp3a4_sub", "hypotension"], "Respuesta clínica segura sin nitratos"],
    ["eritropoyetina-hierro-iv", "Epoetina Alfa / Darbepoetina", "Estimulante de Eritropoyesis (ESA)", "other", "Vía reticuloendotelial", "Corrige anemia hipoproliferativa de la enfermedad renal crónica.", "SC/IV titulada para meta conservadora de Hb 10.0 a 11.5 g/dL.", "Reponer hierro previamente (ferritina >100 e IST >20%).", "Llevar Hb >13 g/dL en ERC aumenta EVC, infarto y trombosis de acceso vascular.", [], "Hb 10.0–11.5 g/dL sin eventos trombóticos"]
  ];

  const INTERACTION_RULES = [
    {
      id: "rule-nitrate-pde5",
      severity: "severe",
      title: "CONTRAINDICACIÓN ABSOLUTA: Nitrato + Inhibidor PDE-5 (Choque Hipotensivo Mortal)",
      check: (a, b) => (a.includes("nitrate") && b.includes("nitrate_contra")) || (b.includes("nitrate") && a.includes("nitrate_contra")),
      detail: "Sinergia masiva de GMPc con vasodilatación profunda refractaria, isquemia coronaria y paro cardíaco. Separar ≥24–48 h."
    },
    {
      id: "rule-aza-allopurinol",
      severity: "severe",
      title: "INTERACCIÓN LETAL: Azatioprina + Alopurinol (Pancitopenia Aplásica)",
      check: (a, b) => (a.includes("azathioprine_tox") && b.includes("azathioprine_sub")) || (b.includes("azathioprine_tox") && a.includes("azathioprine_sub")),
      detail: "El alopurinol inhibe la xantina oxidasa cuadruplicando metabolitos mielotóxicos de azatioprina. Evitar combinación o reducir azatioprina 75%."
    },
    {
      id: "rule-meropenem-valproate",
      severity: "severe",
      title: "INCOMPATIBILIDAD CRÍTICA: Meropenem + Ácido Valproico (Estatus Epiléptico)",
      check: (a, b) => (a.includes("valproate_drop") && b.includes("valproate_sub")) || (b.includes("valproate_drop") && a.includes("valproate_sub")),
      detail: "El carbapenémico reduce 65–80% el valproato sérico en <24 h desencadenando crisis convulsivas refractarias."
    },
    {
      id: "rule-serotonin",
      severity: "severe",
      title: "ALERTA GRAVE: Riesgo de Síndrome Serotoninérgico",
      check: (a, b) => a.includes("serotonin") && b.includes("serotonin"),
      detail: "Suma serotoninérgica central (crítica con Linezolid o Tramadol + ISRS): vigilar clonus, hiperreflexia, diaforesis, agitación e hipertermia."
    },
    {
      id: "rule-qtc",
      severity: "severe",
      title: "ALERTA ECG: Suma de Prolongación del QTc (Riesgo de Torsades de Pointes)",
      check: (a, b) => a.includes("qt_prolong") && b.includes("qt_prolong"),
      detail: "Bloqueo aditivo de canales hERG. Realizar ECG de control (suspender si QTc >500 ms) y mantener K+ >4.0 mEq/L y Mg2+ >2.0 mg/dL."
    },
    {
      id: "rule-cyp2c9",
      severity: "severe",
      title: "SOBREANTICOAGULACIÓN / HIPOGLUCEMIA POR INHIBICIÓN CYP2C9",
      check: (a, b) => (a.includes("cyp2c9_inh") && b.includes("cyp2c9_sub")) || (b.includes("cyp2c9_inh") && a.includes("cyp2c9_sub")),
      detail: "Amiodarona, TMP-SMX, fluconazol o metronidazol disparan el efecto de warfarina (INR >6) o sulfonilureas. Ajustar dosis 30–50% y medir INR al día 3–5."
    },
    {
      id: "rule-cyp3a4-pgp",
      severity: "severe",
      title: "TOXICIDAD POR INHIBICIÓN CYP3A4 / Glicoproteína-P",
      check: (a, b) =>
        (a.includes("cyp3a4_inh") && b.includes("cyp3a4_sub")) ||
        (b.includes("cyp3a4_inh") && a.includes("cyp3a4_sub")) ||
        (a.includes("pgp_inh") && b.includes("pgp_sub")) ||
        (b.includes("pgp_inh") && a.includes("pgp_sub")),
      detail: "Incrementa drásticamente niveles plasmáticos del sustrato (riesgo de rabdomiólisis en estatinas o toxicidad grave por colchicina, digoxina, tacrolimus o ACODs)."
    },
    {
      id: "rule-cyp-inducer",
      severity: "severe",
      title: "FALLA TERAPÉUTICA POR INDUCCIÓN ENZIMÁTICA (Rifampicina / Carbamazepina / Fenitoína)",
      check: (a, b) =>
        (a.includes("cyp_inducer") && (b.includes("cyp3a4_sub") || b.includes("cyp2c9_sub") || b.includes("pgp_sub"))) ||
        (b.includes("cyp_inducer") && (a.includes("cyp3a4_sub") || a.includes("cyp2c9_sub") || a.includes("pgp_sub"))),
      detail: "Acelera el metabolismo hepático dejando niveles subterapéuticos (riesgo de trombosis, rechazo de injerto o falla virológica)."
    },
    {
      id: "rule-clopidogrel-2c19",
      severity: "moderate",
      title: "INHIBICIÓN DE ACTIVACIÓN DE CLOPIDOGREL (CYP2C19)",
      check: (a, b) => (a.includes("cyp2c19_inh") && b.includes("cyp2c19_prodrug")) || (b.includes("cyp2c19_inh") && a.includes("cyp2c19_prodrug")),
      detail: "Omeprazol o fluconazol impiden bioactivar el clopidogrel aumentando riesgo de trombosis del stent. Cambiar a Pantoprazol."
    },
    {
      id: "rule-hyperkalemia",
      severity: "severe",
      title: "RIESGO DE HIPERKALEMIA GRAVE (>5.5–6.0 mEq/L)",
      check: (a, b) => a.includes("hyperkalemia") && b.includes("hyperkalemia"),
      detail: "Sinergia retenedora de potasio (IECA/ARA-II + Espironolactona o TMP-SMX). Medir K+ y creatinina en 3–7 días."
    },
    {
      id: "rule-bleed",
      severity: "moderate",
      title: "SINERGIA HEMORRÁGICA DIGESTIVA Y SISTÉMICA",
      check: (a, b) => (a.includes("bleed") && (b.includes("bleed") || b.includes("bleed_gi"))) || (b.includes("bleed") && (a.includes("bleed") || a.includes("bleed_gi"))),
      detail: "Suma de riesgo hemorrágico entre anticoagulantes, antiagregantes, AINEs, esteroides o ISRS. Evitar AINEs e indicar gastroprotección."
    },
    {
      id: "rule-lithium",
      severity: "severe",
      title: "INTOXICACIÓN NEUROLÓGICA POR LITIO",
      check: (a, b) =>
        (a.includes("lithium") && (b.includes("nephro_nsaid") || b.includes("nephro_raas") || b.includes("nephro_diuretic"))) ||
        (b.includes("lithium") && (a.includes("nephro_nsaid") || a.includes("nephro_raas") || a.includes("nephro_diuretic"))),
      detail: "AINEs, IECA/ARA-II y diuréticos reducen la excreción renal de litio precipitando ataxia, temblor grueso y convulsiones."
    },
    {
      id: "rule-brady",
      severity: "moderate",
      title: "BRADICARDIA SEVERA Y BLOQUEO AV ADITIVO",
      check: (a, b) => a.includes("bradycardia") && b.includes("bradycardia"),
      detail: "Freno sinérgico del nodo SA y AV (peligroso entre Verapamilo/Diltiazem + Betabloqueador o Digoxina + Amiodarona/Donepezilo)."
    },
    {
      id: "rule-cns",
      severity: "severe",
      title: "DEPRESIÓN RESPIRATORIA Y SEDACIÓN PROFUNDA",
      check: (a, b) => a.includes("cns_depress") && b.includes("cns_depress"),
      detail: "Potenciación depresora central entre opioides, benzodiacepinas, gabapentinoides o antipsicóticos sedantes."
    },
    {
      id: "rule-nephrotox",
      severity: "severe",
      title: "SINERGIA NEFROTÓXICA TUBULAR AGUDA",
      check: (a, b) => a.includes("nephrotoxic") && b.includes("nephrotoxic"),
      detail: "Incrementa marcadamente el riesgo de lesión renal aguda (ej. Vancomicina + Piperacilina-Tazobactam o Aminoglucósidos). Vigilar creatinina diaria."
    }
  ];

  function buildCatalog() {
    const base = RAW_DRUGS.map((row) => {
      const [
        id,
        name,
        drugClass,
        grpKey,
        metabolism,
        mechanism,
        standardDose,
        renalHepaticRule,
        adverseAndFood,
        tags,
        biomarkerTarget
      ] = row;

      return {
        id,
        name,
        drugClass,
        group: GROUPS[grpKey] || GROUPS.cv,
        metabolism,
        mechanism,
        standardDose,
        renalHepaticRule,
        adverseAndFood,
        tags: Array.isArray(tags) ? tags : [],
        biomarkerTarget: biomarkerTarget || "Control clínico sostenido",
        isCustom: false
      };
    });

    let custom = [];
    try {
      const raw = localStorage.getItem(CUSTOM_DRUGS_KEY);
      custom = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(custom)) custom = [];
    } catch (err) {
      custom = [];
    }

    return [...custom, ...base];
  }

  function evaluatePrescriptionInteractions(drugObjects) {
    const alerts = [];
    if (!Array.isArray(drugObjects) || drugObjects.length < 2) return alerts;

    const hasRaas = drugObjects.some((d) => (d.tags || []).includes("nephro_raas"));
    const hasDiuretic = drugObjects.some((d) => (d.tags || []).includes("nephro_diuretic"));
    const hasNsaid = drugObjects.some((d) => (d.tags || []).includes("nephro_nsaid") || (d.tags || []).includes("nsaid_like"));

    if (hasRaas && hasDiuretic && hasNsaid) {
      alerts.push({
        severity: "severe",
        pairLabel: "Combinación Triple Nefrotóxica",
        title: "🚨 'TRIPLE WHAMMY' RENAL DETECTADO (IECA/ARA-II + Diurético + AINE)",
        detail:
          "El diurético reduce volumen, el AINE contrae la arteriola aferente y el IECA/ARA-II dilata la eferente desplomando la filtración glomerular y causando Lesión Renal Aguda."
      });
    }

    for (let i = 0; i < drugObjects.length; i++) {
      for (let j = i + 1; j < drugObjects.length; j++) {
        const dA = drugObjects[i];
        const dB = drugObjects[j];
        INTERACTION_RULES.forEach((rule) => {
          if (rule.check(dA.tags || [], dB.tags || [])) {
            alerts.push({
              severity: rule.severity,
              pairLabel: `${dA.name}  +  ${dB.name}`,
              title: rule.title,
              detail: rule.detail
            });
          }
        });
      }
    }

    return alerts;
  }

  function addTeacherDrug(userSession, payload) {
    if (!userSession || userSession.role !== "teacher") {
      return { ok: false, message: "Solo un Catedrático puede incorporar fármacos oficiales al Vademécum." };
    }

    let custom = [];
    try {
      const raw = localStorage.getItem(CUSTOM_DRUGS_KEY);
      custom = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(custom)) custom = [];
    } catch (err) {
      custom = [];
    }

    const parsedTags = String(payload.tagsRaw || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const item = {
      id: "drug-doc-" + Date.now(),
      name: String(payload.name || "").trim(),
      drugClass: String(payload.drugClass || "").trim(),
      group: payload.group || "Cardiovascular y Antitrombóticos",
      metabolism: "Registro Docente MCME",
      mechanism: String(payload.mechanism || "").trim(),
      standardDose: String(payload.standardDose || "").trim(),
      renalHepaticRule: String(payload.renalHepaticRule || "").trim(),
      adverseAndFood: String(payload.adverseAndFood || "").trim(),
      tags: parsedTags,
      biomarkerTarget: "Seguimiento longitudinal clínico y paraclínico",
      isCustom: true
    };

    custom.unshift(item);
    localStorage.setItem(CUSTOM_DRUGS_KEY, JSON.stringify(custom));
    return { ok: true, drug: item };
  }

  window.MCME_FARMA_DATA = {
    getCatalog: buildCatalog,
    evaluatePrescriptionInteractions,
    addTeacherDrug
  };
})();