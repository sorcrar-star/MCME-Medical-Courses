/* ==========================================================================
   MCME Medical Courses - Base Médica de 102 Especies Venenosas (BioTox 3D)
   Archivo: apps/biotox-3d/biotox-data.js
   Versión: v1.3.0
   Propósito: Proveer 102 fichas toxinológicas clínicas reales y permitir
              alta persistente de nuevas especies por catedráticos.
   ========================================================================== */

(function initBiotoxMedicalDatabase() {
  const CUSTOM_SPECIES_KEY = "mcme_biotox_custom_species_v1";

  // Plantillas clínicas de familia para enriquecer cada especie con rigor médico real
  const FAMILY_CLINICAL_PROFILES = {
    bothrops: {
      group: "Serpientes Vipéridas",
      archetype: "viper",
      mechanism:
        "Metaloproteinasas hemorrágicas (SVMP), fosfolipasas A2 miotóxicas y serinoproteinasas tipo trombina (consumo de fibrinógeno, desfibrinación, hemorragia local/sistémica, mionecrosis y lesión renal aguda).",
      timeline:
        "0–30 min: dolor urente inmediato, marcas de colmillos y edema progresivo. 1–6 h: equimosis, flictenas hemorrágicas, gingivorragia y prolongación de TP/TTPa. >6 h: coagulopatía por consumo, choque hipovolémico y necrosis tisular.",
      antidote:
        "Faboterápico polivalente antiviperino IV (ej. Antivipmyn / suero antibothrópico): Grado I: 3–4 viales IV; Grado II: 5–8 viales IV; Grado III: 10–15 viales IV diluidos en SSN 0.9% en 30–60 min.",
      action:
        "Inmovilización funcional sin comprimir, canalizar 2 vías periféricas, solicitar BH, plaquetas, TP, TTPa, fibrinógeno, CPK, creatinina cada 6 h y profilaxis antitetánica.",
      contra:
        "Contraindicado aplicar torniquete, crioterapia, incisiones, succión o fasciotomía profiláctica sin medir presión intracompartimental (>30–40 mmHg tras corregir coagulopatía).",
      vialsBase: [4, 8, 12]
    },
    crotalus: {
      group: "Serpientes Vipéridas",
      archetype: "viper",
      mechanism:
        "Fosfolipasa A2 neurotóxica/miotóxica (crotoxina en especies sudamericanas/neotropicales), metaloproteinasas y miotoxina-a: genera rabdomiólisis intensa, coagulopatía de consumo, fasciculaciones y parálisis de pares craneales (facies neurotóxica en C. durissus/scutulatus).",
      timeline:
        "0–30 min: dolor punzante, parestesias peribucales/locales y edema variable. 1–6 h: mialgias generalizadas, ptosis palpebral (especies neurotóxicas), hipofibrinogenemia y mioglobinuria. >6 h: insuficiencia renal aguda pigmentaria y depresión respiratoria.",
      antidote:
        "Faboterápico polivalente antiviperino / anticrotálico (Antivipmyn o CroFab): carga inicial de 4 a 12 viales IV según grado clínico, repitiendo bolos de 4–5 viales si persiste coagulopatía o progresión de edema a las 4–6 h.",
      action:
        "Vía aérea segura si hay neurotoxicidad bulbar, hidratación IV vigorosa con cristaloides para mantener diuresis >1.5–2 mL/kg/h ante rabdomiólisis, CPK y coagulación seriadas.",
      contra:
        "No usar AINEs (riesgo hemorrágico y nefrotoxicidad sumada a mioglobinuria), no aplicar hielo directo ni torniquetes arteriales.",
      vialsBase: [5, 10, 15]
    },
    oldworld_viper: {
      group: "Serpientes Vipéridas",
      archetype: "viper",
      mechanism:
        "Activadores potentes de protrombina (ecarina en Echis, activador factor X/V en Daboia russelii), hemorraginas endoteliales y nefrotoxinas directas que desencadenan CID/VICC (coagulopatía por consumo inducida por veneno) y microangiopatía trombótica.",
      timeline:
        "0–30 min: dolor local intenso y sangrado persistente por orificios de colmillos. 1–6 h: prueba de coagulación en tubo seco >20 min (sangre incoagulable), hematuria y epistaxis. >6 h: hemorragia intracraneal/digestiva, falla renal aguda e hipopituitarismo (síndrome de Sheehan-like en Daboia).",
      antidote:
        "Antiveneno específico regional IV (ej. suero polivalente SAW, ViperaTAb, Fav-Afrique o Polyvalent Anti-Snake Venom de India) 5 a 10+ viales IV según restablecimiento de coagulación a las 6 horas.",
      action:
        "Prueba de coagulación en sangre total de 20 minutos (WBCT20), reposición cautelosa de volumen, control estricto de sangrado y monitoreo neurológico y renal.",
      contra:
        "No administrar heparina (ineficaz frente a procoagulantes directos del veneno) ni plasma fresco antes de neutralizar toxinas circulantes con antiveneno.",
      vialsBase: [4, 8, 12]
    },
    elapid: {
      group: "Serpientes Elápidas y Marinas",
      archetype: "elapid",
      mechanism:
        "Alfa-neurotoxinas postsinápticas (bloqueo competitivo de receptores nicotínicos de acetilcolina en placa motora) y/o beta-neurotoxinas presinápticas (fosfolipasa A2 que destruye vesículas sinápticas), produciendo parálisis flácida descendente aguda; citotoxinas/cardiotoxinas en cobras escupidoras.",
      timeline:
        "0–60 min: dolor mínimo o moderado (excepto cobras citotóxicas), parestesias locales, diplopía y ptosis palpebral bilateral. 1–6 h: disartria, disfagia, sialorrea y debilidad cervical/intercostal. >6 h: parálisis diafragmática e insuficiencia respiratoria hipercápnica.",
      antidote:
        "Faboterápico / Antiveneno antielápido específico IV (ej. Coralmyn en América para Micrurus: 2–5–8 viales; suero antielápido polivalente / monovalente para Naja, Dendroaspis, Bungarus u Oxyuranus).",
      action:
        "Prioridad absoluta ABC: intubación endotraqueal temprana ante caída de capacidad vital o disfagia; prueba terapéutica con anticolinesterásico (neostigmina 0.02 mg/kg IV precedida de atropina) útil en bloqueo postsináptico puro (Micrurus / Naja).",
      contra:
        "No retrasar ventilación mecánica esperando cianosis (la hipoxemia es tardía en falla ventilatoria neuromuscular); evitar sedantes depresores sin vía aérea asegurada.",
      vialsBase: [2, 5, 9]
    },
    loxosceles: {
      group: "Arañas de Importancia Médica",
      archetype: "spider",
      mechanism:
        "Esfingomielinasa D (fosfolipasa D dermonecrótica y hemolítica): activa complemento, neutrófilos y agregación plaquetaria microvascular generando trombosis dérmica (placa livedoide) y hemólisis intravascular mediada por complemento.",
      timeline:
        "0–2 h: punzada leve o indolora inicial. 2–8 h: dolor urente creciente, eritema y signo de la placa livedoide (rojo-blanco-azul). 24–72 h: escara necrótica gravitacional; en 10–15% loxoscelismo viscerocutáneo (fiebre, ictericia, hemoglobinuria, CID y falla renal).",
      antidote:
        "Faboterápico anti-Loxosceles IV (Reclusmyn: 1 vial cutáneo leve, 2 viales moderado, 4 viales en forma viscerocutánea sistémica) idealmente en las primeras 24–36 horas.",
      action:
        "Frío local intermitente indirecto (inactiva parcialmente esfingomielinasa D), elevación de extremidad, BH/DHL/bilirrubinas/EGO cada 12–24 h, hidratación alcalinizante si hay hemoglobinuria y analgesia.",
      contra:
        "Prohibido aplicar calor local (aumenta necrosis), prohibido desbridamiento quirúrgico en fase aguda inflamatoria (esperar delimitación de escara 2–4 semanas).",
      vialsBase: [1, 2, 4]
    },
    neuro_spider: {
      group: "Arañas de Importancia Médica",
      archetype: "spider",
      mechanism:
        "Neurotoxinas excitatorias presinápticas (alfa-latrotoxina en Latrodectus forma poros de Ca2+ liberando masivamente ACh y catecolaminas; delta-atracotoxina o fonetruxina activan canales Nav provocando tormenta autonómica adrenérgica/colinérgica).",
      timeline:
        "0–30 min: dolor punzante local con halo pálido y piloerección/diaforesis localizada. 1–4 h: espasmos musculares dolorosos ascendentes, vientre en madera (simula abdomen agudo), facies latrodectísmica, hipertensión grave, taquicardia y priapismo (Phoneutria).",
      antidote:
        "Faboterápico específico IV (Aracmyn Plus 1–3 viales en Latrodectus; suero antiaracnídico Butantan en Phoneutria; Funnel-web antivenom urgente en Atrax robustus).",
      action:
        "Control analgésico potente (opioides IV) y benzodiacepinas para espasmo muscular/descarga simpática, monitorización cardíaca y control de crisis hipertensiva.",
      contra:
        "Evitar laparotomía exploradora errónea confundiendo rigidez abdominal neurotóxica con perforación visceral; el gluconato de calcio aislado tiene eficacia transitoria inferior al faboterápico.",
      vialsBase: [1, 2, 3]
    },
    scorpion: {
      group: "Escorpiones / Alacranes",
      archetype: "scorpion",
      mechanism:
        "Neurotoxinas alfa y beta de cadena corta/larga sobre canales de sodio dependientes de voltaje (Nav) y bloqueo de canales de potasio (Kv): despolarización repetitiva axonal con tormenta autonómica mixta (parasimpática inicial y simpática masiva con miocarditis catecolaminérgica y edema agudo pulmonar).",
      timeline:
        "0–20 min: dolor urente intenso hiperestésico en sitio de picadura (signo del tapiraje/parestesias). 30–120 min: sialorrea profusa, sensación de cuerpo extraño faríngeo, fasciculaciones linguales, nistagmo, vómito. >2 h (Grado III): hipertensión/hipotensión, arritmias, edema pulmonar cardiogénico y pancreatitis (Tityus).",
      antidote:
        "Faboterápico polivalente antialacrán IV (Alacramyn / Anascorp en Centruroides; suero antiescorpiónico específico en Tityus/Leiurus/Androctonus): Grado I: 1 vial (niños <5 años o ancianos); Grado II: 2–3 viales IV; Grado III: 4–6 viales IV inmediatos.",
      action:
        "Aplicación inmediata de faboterápico IV en bolo lento (20–30 min), aspiración de secreciones orofaríngeas, oxigenoterapia, monitoreo ECG; prazosin/dobutamina útiles en disfunción miocárdica grave por escorpiones del Viejo Mundo/Tityus.",
      contra:
        "Contraindicada atropina de rutina (potencia descarga adrenérgica, íleo e hipertensión grave), morfina/meperidina y gluconato de calcio.",
      vialsBase: [1, 3, 5]
    },
    marine: {
      group: "Fauna Marina Venenosa",
      archetype: "jellyfish",
      mechanism:
        "Porinas citolíticas cardiotóxicas de acción ultrarrápida (cnidarios como Chironex), catecolaminometría masiva (síndrome de Irukandji), verrucotoxinas termolábiles vasodepresoras (pez piedra/pez león) o tetrodotoxina/conotoxinas bloqueadoras de canales Nav1.4 (pulpo de anillos azules / caracol cono).",
      timeline:
        "0–15 min: dolor lancinante extremo o parestesias peribucales rápidas (tetrodotoxina). 15–60 min: latigazos dérmicos necróticos, colapso cardiovascular (avispa de mar), parálisis flácida arrefléctica con paciente consciente (Hapalochlaena/Conus) o edema local severo.",
      antidote:
        "Antiveneno específico cuando existe (CSL Box Jellyfish Antivenom 1–3 ampollas IV/IM; CSL Stonefish Antivenom). Para tetrodotoxina y conotoxinas NO existe antídoto: el soporte ventilatorio mecánico salva el 100% si es oportuno.",
      action:
        "En cnidarios (Chironex/Carukia): ácido acético (vinagre 5%) para inactivar nematocistos no descargados (evitar agua dulce). En peces venenosos (Synanceia/Pterois/Dasyatis): inmersión en agua caliente tolerada (42–45 °C por 30–90 min) para desnaturalizar toxina termolábil + analgesia IV.",
      contra:
        "Nunca frotar arena ni aplicar agua dulce o alcohol sobre tentáculos de medusas (dispara descarga masiva de cnidocistos); no usar vinagre en Physalia physalis atlántica si aumenta descarga según guía local.",
      vialsBase: [1, 2, 3]
    },
    insect_arthropod: {
      group: "Himenópteros, Miriápodos y Lepidópteros",
      archetype: "insect",
      mechanism:
        "Fosfolipasa A2, melitina, hialuronidasa y mastoparán (abejas/avispas: anafilaxia IgE o rabdomiólisis/hemólisis por enjambre >50–100 picaduras); alcaloides piperidínicos (Solenopsis); activadores protrombina/fibrinolíticos letales (oruga Lonomia obliqua).",
      timeline:
        "0–30 min: habón doloroso o anafilaxia sistémica (urticaria, estridor laríngeo, broncoespasmo y choque distributivo). 6–48 h (ataque masivo o Lonomia): síndrome hemorrágico severo (Lonomia), rabdomiólisis, hemólisis y lesión renal aguda.",
      antidote:
        "En anafilaxia: Epinefrina IM 0.01 mg/kg (máx 0.5 mg adulto) en cara anterolateral del muslo cada 5–15 min (tratamiento de primera línea). En Lonomia obliqua: Suero Antilonómico (SALon, Instituto Butantan) 5–10 ampollas IV.",
      action:
        "Retirar aguijones por raspado sin exprimir saco venenoso, adrenalina IM inmediata ante compromiso respiratorio/hemodinámico, cristaloides IV, antihistamínicos H1/H2, corticoide para fase bifásica y salbutamol inhalado.",
      contra:
        "Jamás retrasar la epinefrina IM sustituyéndola solo por antihistamínicos o esteroides en anafilaxia; en Lonomia están contraindicados antifibrinolíticos aislados sin suero específico.",
      vialsBase: [1, 2, 5]
    },
    amphibian_other: {
      group: "Anfibios, Saurios y Mamíferos",
      archetype: "amphibian",
      mechanism:
        "Batraciotoxinas irreversibles sobre canales Nav (Phyllobates: arritmias ventriculares letales), bufadienólidos cardioactivos tipo digoxina (sapos Rhinella/Bufo), gilotoxina/exendina calicreínica hipotensora (Heloderma) o péptidos tipo defensina hiperalgésicos (Ornithorhynchus).",
      timeline:
        "0–30 min: dolor urente desproporcionado (Heloderma/Ornithorhynchus) o sialorrea, vómito e hiperkalemia con bloqueo AV/taquicardia ventricular bidireccional tras contacto mucoso/ingesta de toxinas de sapo (Rhinella).",
      antidote:
        "En intoxicación por bufadienólidos (Rhinella marina): Fragmentos Fab antidigoxina IV (2–10 viales según gravedad arrítmica e hiperkalemia). En Heloderma y Phyllobates: soporte hemodinámico/antiarrítmico dirigido (sin antiveneno comercial).",
      action:
        "Lavado profuso de mucosas, monitoreo ECG continuo, revisión de herida en busca de dientes retenidos (Heloderma), bloqueo nervioso regional para dolor refractario (Ornithorhynchus) y manejo de hiperkalemia sin calcio IV si hay toxicidad digitálica/bufadienólida.",
      contra:
        "En cardiotoxicidad por bufadienólidos de sapo evitar sales de calcio IV rápidas (riesgo teórico de corazón en piedra / sobrecarga intracelular de Ca2+).",
      vialsBase: [0, 2, 5]
    }
  };

  // Lista maestra de 102 especies venenosas reales de importancia médica
  const RAW_SPECIES_LIST = [
    // 1-16: Serpientes Vipéridas de América
    ["bothrops-asper", "Nauyaca / Terciopelo / Cuatro Narices", "Bothrops asper", "bothrops", "Sureste de México, Centroamérica y norte de Colombia/Ecuador", "Tobillo y tercio distal de pierna (75%), mano en labores agrícolas"],
    ["bothrops-atrox", "Barba Amarilla / Jergón / Mapana", "Bothrops atrox", "bothrops", "Cuenca Amazónica (Colombia, Venezuela, Brasil, Perú, Ecuador)", "Pie descalzo, maléolos y antebrazo en zonas selváticas e inundables"],
    ["bothrops-jararaca", "Jararaca", "Bothrops jararaca", "bothrops", "Sureste y sur de Brasil, Paraguay y noreste de Argentina", "Extremidades inferiores bajo rodilla en plantaciones y bordes de bosque"],
    ["bothrops-alternatus", "Yarará Grande / Víbora de la Cruz", "Bothrops alternatus", "bothrops", "Argentina, Uruguay, Paraguay y sur de Brasil", "Pierna distal y dorso del pie en pastizales y zonas húmedas"],
    ["bothrops-moojeni", "Caiçaca / Lancehead Brasileña", "Bothrops moojeni", "bothrops", "Cerrado central de Brasil y noreste de Paraguay/Argentina", "Tercio inferior de pierna y tobillo en riberas de ríos"],
    ["bothrops-jararacussu", "Jararacussu", "Bothrops jararacussu", "bothrops", "Mata Atlántica de Brasil, Paraguay, Bolivia y Misiones (Argentina)", "Pantorrilla y muslo (colmillos largos con gran volumen de veneno miotóxico)"],
    ["bothrops-lanceolatus", "Fer-de-Lance de Martinica", "Bothrops lanceolatus", "bothrops", "Endémica de la isla de Martinica (Caribe); causa trombosis arteriales sistémicas", "Tobillos y manos en cañaverales; produce infartos cerebrales/miocárdicos"],
    ["lachesis-muta", "Verrugosa / Surucucú / Rieca", "Lachesis muta", "bothrops", "Selvas primarias de Centroamérica (L. stenophrys) y Amazonía", "Pierna media/alta; añade síndrome vagal intenso (bradicardia, diarrea, choque)"],
    ["crotalus-atrox", "Cascabel Diamantina del Oeste", "Crotalus atrox", "crotalus", "Norte de México y suroeste/sur de Estados Unidos", "Tobillo, pie y mano/dedos (manipulación imprudente)"],
    ["crotalus-adamanteus", "Cascabel Diamantina del Este", "Crotalus adamanteus", "crotalus", "Sureste de Estados Unidos (Florida, Georgia, Carolinas)", "Extremidad inferior con inoculación masiva de veneno hemotóxico"],
    ["crotalus-durissus", "Cascabel Tropical / Sudamericana", "Crotalus durissus", "crotalus", "Sur de México, sabanas de Sudamérica hasta Argentina", "Pie y tobillo; predomina neurotoxicidad (facies miasténica) y rabdomiólisis"],
    ["crotalus-scutulatus", "Cascabel de Mojave", "Crotalus scutulatus", "crotalus", "Desiertos de Sonora/Chihuahua (México) y suroeste de EE. UU.", "Tobillo y mano; potente toxina Mojave neurotóxica con mínimo edema local"],
    ["crotalus-molossus", "Cascabel de Cola Negra", "Crotalus molossus", "crotalus", "Altiplano mexicano, sierras madres y suroeste de EE. UU.", "Tobillo y pierna en zonas rocosas y boscosas de montaña"],
    ["crotalus-basiliscus", "Cascabel del Pacífico Mexicano", "Crotalus basiliscus", "crotalus", "Costa occidental de México (Sonora a Michoacán)", "Extremidades inferiores en campos de cultivo costeros"],
    ["agkistrodon-contortrix", "Cabeza de Cobre (Copperhead)", "Agkistrodon contortrix", "crotalus", "Este y sur de Estados Unidos, extremo norte de Chihuahua/Coahuila", "Dedos del pie, tobillo y mano al recoger leña"],
    ["agkistrodon-piscivorus", "Mocasin de Agua (Cottonmouth)", "Agkistrodon piscivorus", "crotalus", "Pantanos y ríos del sureste de Estados Unidos", "Pie, pierna y mano cerca de cuerpos de agua dulce"],
    ["agkistrodon-bilineatus", "Cantil / Zolcuate", "Agkistrodon bilineatus", "bothrops", "Vertiente del Pacífico de México a Centroamérica", "Pie y tobillo en zonas riparias; severa dermonecrosis"],
    ["porthidium-nasutum", "Nauyaca Chata / Tamagás Nariz de Cerdo", "Porthidium nasutum", "bothrops", "Chiapas/Veracruz (México) hasta Ecuador occidental", "Dedos de la mano (cafetales) y tobillo"],

    // 19-28: Serpientes Vipéridas del Viejo Mundo y Asia
    ["daboia-russelii", "Víbora de Russell", "Daboia russelii", "oldworld_viper", "India, Sri Lanka, Myanmar, Tailandia y sur de Asia", "Pie y tobillo en arrozales al anochecer"],
    ["echis-carinatus", "Víbora Escamosa (Saw-scaled Viper)", "Echis carinatus", "oldworld_viper", "Medio Oriente, subcontinente indio y Asia Central", "Pie descalzo y tobillo en zonas áridas pedregosas"],
    ["echis-ocellatus", "Víbora de Alfombra Africana", "Echis ocellatus", "oldworld_viper", "Sabana de África Occidental (Nigeria, Ghana, Camerún, Malí)", "Pie y pierna en trabajadores rurales (mayor letalidad en África)"],
    ["bitis-arietans", "Víbora Bufadora (Puff Adder)", "Bitis arietans", "oldworld_viper", "África subsahariana y península arábiga", "Pierna y pie al pisarla accidentalmente por su camuflaje inmóvil"],
    ["bitis-gabonica", "Víbora del Gabón", "Bitis gabonica", "oldworld_viper", "Selvas lluviosas de África Central y Occidental", "Pierna profunda (colmillos de hasta 5 cm, mayor rendimiento de veneno)"],
    ["vipera-berus", "Víbora Europea Común", "Vipera berus", "oldworld_viper", "Europa occidental/norte (Reino Unido, Escandinavia) hasta norte de Asia", "Tobillo y mano en senderistas"],
    ["vipera-aspis", "Víbora Áspid", "Vipera aspis", "oldworld_viper", "Francia, Italia, Suiza y noreste de España", "Mano y tobillo en laderas soleadas pedregosas"],
    ["vipera-ammodytes", "Víbora Cornuda Europea", "Vipera ammodytes", "oldworld_viper", "Balcanes, Italia nororiental, Grecia y Turquía", "Extremidades inferiores y manos; asocia neurotoxicidad leve a hemotoxicidad"],
    ["calloselasma-rhodostoma", "Víbora Malasia de Fosa", "Calloselasma rhodostoma", "oldworld_viper", "Tailandia, Malasia, Camboya, Vietnam y Java", "Pie y tobillo en plantaciones de caucho"],
    ["trimeresurus-albolabris", "Víbora Verde de Labios Blancos", "Trimeresurus albolabris", "oldworld_viper", "Sudeste Asiático y sur de China", "Mano, brazo y hombro (hábito arborícola en arbustos y jardines)"],
    ["protobothrops-flavoviridis", "Habu de Okinawa", "Protobothrops flavoviridis", "oldworld_viper", "Islas Ryukyu y Amami (Japón)", "Extremidad inferior y mano cerca de viviendas rurales"],
    ["deinagkistrodon-acutus", "Víbora de Cien Pasos", "Deinagkistrodon acutus", "oldworld_viper", "Sur de China, Taiwán y norte de Vietnam", "Pierna y tobillo en bosques montañosos húmedos"],

    // 31-48: Serpientes Elápidas y Marinas
    ["micrurus-fulvius", "Coralillo del Este / Arlequín", "Micrurus fulvius", "elapid", "Sureste de Estados Unidos y noreste de México (afines M. tener)", "Dedos de la mano y espacios interdigitales (mordedura retenida)"],
    ["micrurus-nigrocinctus", "Coralillo Centroamericana", "Micrurus nigrocinctus", "elapid", "Chiapas/Yucatán (México) hasta Colombia", "Dedos de manos y pies entre hojarasca húmeda"],
    ["micrurus-lemniscatus", "Coral Amazónica de Cintas", "Micrurus lemniscatus", "elapid", "Cuenca amazónica sudamericana", "Pie y mano en áreas rurales lluviosas"],
    ["micrurus-frontalis", "Coral del Sur / Coral Verdadera", "Micrurus frontalis", "elapid", "Brasil central/sur, Paraguay y norte de Argentina", "Manos al manipular tierra o troncos"],
    ["naja-naja", "Cobra de Anteojos India", "Naja naja", "elapid", "India, Pakistán, Bangladesh, Sri Lanka y Nepal", "Pie, tobillo y mano cerca de graneros y cultivos"],
    ["naja-kaouthia", "Cobra Monocelada", "Naja kaouthia", "elapid", "Tailandia, Myanmar, Camboya, Malasia y noreste de India", "Extremidad inferior en humedales y arrozales"],
    ["naja-nigricollis", "Cobra Escupidora de Cuello Negro", "Naja nigricollis", "elapid", "África subsahariana (sabanas y zonas periurbanas)", "Pierna (necrosis citotóxica) y córnea/conjuntiva (oftalmía por veneno proyectado)"],
    ["naja-mossambica", "Cobra Escupidora de Mozambique", "Naja mossambica", "elapid", "Sudáfrica, Mozambique, Zimbabue y Zambia", "Extremidades inferiores durante el sueño en viviendas y ojos"],
    ["naja-haje", "Cobra Egipcia", "Naja haje", "elapid", "Norte de África (Egipto, Marruecos) y franja saheliana", "Tobillo y pierna; neurotoxicidad pura predominante"],
    ["ophiophagus-hannah", "Cobra Real (King Cobra)", "Ophiophagus hannah", "elapid", "India, sur de China, Malasia, Indonesia y Filipinas", "Antebrazo, pierna o tronco (enorme volumen de veneno neurotóxico)"],
    ["dendroaspis-polylepis", "Mamba Negra", "Dendroaspis polylepis", "elapid", "África Oriental y Austral (Kenia, Tanzania, Sudáfrica)", "Pierna, tronco o brazo (mordeduras múltiples rápidas con dendrotoxinas)"],
    ["dendroaspis-angusticeps", "Mamba Verde Oriental", "Dendroaspis angusticeps", "elapid", "Bosques costeros de Kenia, Tanzania, Mozambique y natal", "Manos y hombros en recolectores arborícolas"],
    ["bungarus-caeruleus", "Krait Común Indio", "Bungarus caeruleus", "elapid", "India, Sri Lanka, Pakistán y Bangladesh", "Tronco, cuello o extremidades mientras la víctima duerme en el suelo (indolora)"],
    ["bungarus-multicinctus", "Krait Bandado (Many-banded Krait)", "Bungarus multicinctus", "elapid", "Sur de China, Taiwán, Myanmar, Laos y Vietnam", "Pie y extremidades durante la noche (alfa y beta-bungarotoxinas)"],
    ["oxyuranus-microlepidotus", "Taipán del Interior (Fierce Snake)", "Oxyuranus microlepidotus", "elapid", "Regiones áridas del centro-este de Australia", "Extremidades inferiores; veneno de serpiente terrestre más potente conocido"],
    ["oxyuranus-scutellatus", "Taipán Costero", "Oxyuranus scutellatus", "elapid", "Costa norte y noreste de Australia y Papúa Nueva Guinea", "Pierna en cañaverales; neurotoxicidad presináptica + procoagulación"],
    ["pseudonaja-textilis", "Serpiente Marrón Oriental", "Pseudonaja textilis", "elapid", "Mitad oriental de Australia", "Tobillo y pie; principal causa de muerte ofídica en Australia (CID fulminante)"],
    ["notechis-scutatus", "Serpiente Tigre Australiana", "Notechis scutatus", "elapid", "Sur y sureste de Australia, incluida Tasmania", "Tobillo y pie en humedales; neurotoxicidad + rabdomiólisis + coagulopatía"],
    ["acanthophis-antarcticus", "Víbora de la Muerte Común (Elápido)", "Acanthophis antarcticus", "elapid", "Este y sur de Australia", "Pie y tobillo al pisarla entre hojarasca"],
    ["hydrophis-platurus", "Serpiente Marina de Vientre Amarillo", "Hydrophis platurus", "elapid", "Océano Pacífico tropical (costa mexicana a Centro/Sudamérica) e Índico", "Manos de pescadores al limpiar redes y pies en playas tras tormentas"],

    // 51-65: Arañas de Importancia Médica
    ["loxosceles-reclusa", "Araña Violinista / Reclusa Parda", "Loxosceles reclusa", "loxosceles", "Centro-sur de Estados Unidos y norte de México", "Muslo interno, flanco abdominal y brazo al vestirse o dormir"],
    ["loxosceles-laeta", "Araña de Rincón Sudamericana", "Loxosceles laeta", "loxosceles", "Chile, Perú, Argentina, Uruguay, Ecuador y sur de Brasil", "Cara, cuello, tórax y muslo en dormitorios detrás de cuadros/muebles"],
    ["loxosceles-boneti", "Araña Violinista del Pacífico/Centro", "Loxosceles boneti", "loxosceles", "Centro y occidente de México (Guerrero, Morelos, Puebla, Jalisco)", "Extremidad superior y tronco al sacudir ropa guardada"],
    ["loxosceles-intermedia", "Araña Marrón de Curitiba", "Loxosceles intermedia", "loxosceles", "Sur de Brasil y noreste de Argentina", "Muslo, hombro y abdomen intradomiciliario"],
    ["loxosceles-gaucho", "Araña Marrón Gaucha", "Loxosceles gaucho", "loxosceles", "Sureste de Brasil (São Paulo) y zonas aledañas", " Tronco y extremidades proximales por compresión contra la piel"],
    ["latrodectus-mactans", "Viuda Negra Americana (Capulina)", "Latrodectus mactans", "neuro_spider", "México, Estados Unidos, Caribe y Sudamérica templada", "Manos (jardinería/letrinas), glúteos, pies dentro de calzado"],
    ["latrodectus-hesperus", "Viuda Negra Occidental", "Latrodectus hesperus", "neuro_spider", "Noroeste de México, oeste de EE. UU. y suroeste de Canadá", "Mano, antebrazo y tobillo en garajes, pilas de madera y viñedos"],
    ["latrodectus-hasselti", "Araña de Espalda Roja (Redback)", "Latrodectus hasselti", "neuro_spider", "Toda Australia, introducida en Japón y Nueva Zelanda", "Manos, pies y extremidades en mobiliario exterior"],
    ["latrodectus-geometricus", "Viuda Marrón / Geométrica", "Latrodectus geometricus", "neuro_spider", "Cosmopolita tropical y subtropical (muy común en zonas urbanas)", "Dedos y antebrazo; cuadro de latrodectismo generalmente leve a moderado"],
    ["latrodectus-tredecimguttatus", "Viuda Negra Mediterránea (Malmignatte)", "Latrodectus tredecimguttatus", "neuro_spider", "Cuenca mediterránea europea, norte de África y Asia Central", "Piernas y manos durante cosecha de cereales"],
    ["phoneutria-nigriventer", "Araña Banano / Armadeira", "Phoneutria nigriventer", "neuro_spider", "Brasil, norte de Argentina, Paraguay y Uruguay (ocasional en cargas de fruta)", "Manos y pies dentro de zapatos o racimos de plátano"],
    ["phoneutria-fera", "Araña Errante Amazónica", "Phoneutria fera", "neuro_spider", "Amazonía de Brasil, Perú, Ecuador, Colombia y Guayanas", "Manos y extremidades inferiores en selva baja"],
    ["atrax-robustus", "Araña de Tela en Embudo de Sídney", "Atrax robustus", "neuro_spider", "Región de Sídney y Nueva Gales del Sur (Australia)", "Dedos de manos y pies; emergencia médica hiperaguda en primates/humanos"],
    ["hadronyche-formidabilis", "Funnel-Web Arborícola del Norte", "Hadronyche formidabilis", "neuro_spider", "Este de Australia (Queensland y Nueva Gales del Sur)", "Extremidad superior y tronco con envenenamiento neurotóxico grave"],
    ["sicarius-terrosus", "Araña Arenera de Seis Ojos", "Sicarius ornatus / Hexophthalma", "loxosceles", "Desiertos áridos de Sudáfrica y Sudamérica árida", "Pie o mano en arena seca; potente esfingomielinasa D dermonecrótica/CID"],

    // 66-78: Escorpiones / Alacranes de Importancia Médica
    ["centruroides-limpidus", "Alacrán de Morelos / Cuenca del Balsas", "Centruroides limpidus", "scorpion", "Morelos, Guerrero, Estado de México, Puebla y Michoacán (México)", "Manos, pies (al calzarse) y espalda/cuello en cama"],
    ["centruroides-noxius", "Alacrán Rojizo de Nayarit", "Centruroides noxius", "scorpion", "Nayarit y Sinaloa (México); uno de los venenos más potentes del género", "Dedos de manos, pies y tronco intradomiciliario"],
    ["centruroides-suffusus", "Alacrán de Durango", "Centruroides suffusus", "scorpion", "Durango y Zacatecas (México)", "Extremidades y cuello al caer de techos de madera/teja"],
    ["centruroides-sculpturatus", "Alacrán de Corteza de Arizona", "Centruroides sculpturatus", "scorpion", "Sonora/Chihuahua (México) y Arizona/Nuevo México (EE. UU.)", "Palma de la mano y planta del pie"],
    ["centruroides-infamatus", "Alacrán del Bajío", "Centruroides infamatus", "scorpion", "Jalisco, Guanajuato, Aguascalientes y Michoacán (México)", "Extremidades superiores e inferiores dentro de viviendas"],
    ["centruroides-elegans", "Alacrán Costero de Jalisco", "Centruroides elegans", "scorpion", "Costa de Jalisco, Colima y Guerrero (México)", "Pies y manos en zonas cálidas costeras"],
    ["tityus-serrulatus", "Escorpión Amarillo Brasileño", "Tityus serrulatus", "scorpion", "Brasil urbano y periurbano (reproducción partenogenética)", "Manos y pies; alto riesgo de edema agudo pulmonar en niños"],
    ["tityus-trivittatus", "Escorpión de Tres Bandas", "Tityus trivittatus", "scorpion", "Argentina (centro y norte), Uruguay, Paraguay y sur de Brasil", "Pies y manos en desagües y mampostería domiciliaria"],
    ["tityus-discrepans", "Escorpión Venezolano de Montaña", "Tityus discrepans", "scorpion", "Cordillera de la Costa y Caracas (Venezuela)", "Extremidades; destaca alta incidencia de pancreatitis aguda tóxica"],
    ["leiurus-quinquestriatus", "Escorpión Acechador de la Muerte (Deathstalker)", "Leiurus quinquestriatus", "scorpion", "Norte de África (Egipto, Sudán) y Medio Oriente", "Pies y manos bajo rocas desérticas; cardiotoxicidad severa"],
    ["androctonus-australis", "Escorpión de Cola Gruesa Norteafricano", "Androctonus australis", "scorpion", "Argelia, Túnez, Libia, Egipto y Medio Oriente", "Extremidad inferior; causa principal de choque cardiogénico escorpiónico en Magreb"],
    ["hottentotta-tamulus", "Escorpión Rojo de la India", "Hottentotta tamulus", "scorpion", "India oriental/occidental y Nepal", "Dedos y pies en áreas rurales; tormenta autonómica con miocarditis aguda"],
    ["heiscorpius-lepturus", "Escorpión Gadim (Citotóxico/Hemolítico)", "Hemiscorpius lepturus", "loxosceles", "Irán e Irak (único escorpión con esfingomielinasa D-like no neurotóxico puro)", "Extremidades y tronco; produce dermonecrosis indolora y hemólisis grave en niños"],

    // 79-90: Fauna Marina Venenosa
    ["chironex-fleckeri", "Avispa de Mar Australiana", "Chironex fleckeri", "marine", "Costas tropicales del norte de Australia e Indo-Pacífico", "Piernas, muslos y tórax de bañistas (paro cardiorrespiratorio en minutos si es extenso)"],
    ["carukia-barnesi", "Medusa Irukandji", "Carukia barnesi", "marine", "Norte de Australia y aguas cálidas del Indo-Pacífico", "Tronco y brazos; picadura mínima seguida en 30 min de dolor lumbar, HTA severa y miocardiopatía"],
    ["physalia-physalis", "Carabela Portuguesa / Fragata", "Physalia physalis", "marine", "Océano Atlántico, Golfo de México, Caribe y Pacífico subtropical", "Antebrazos, piernas y espalda de nadadores y surfistas"],
    ["pelagia-noctiluca", "Medusa Luminiscente Violeta", "Pelagia noctiluca", "marine", "Mar Mediterráneo y Atlántico templado", "Extremidades y tronco con lesiones urticariformes vesiculosas"],
    ["synanceia-verrucosa", "Pez Piedra de Arrecife", "Synanceia verrucosa", "marine", "Mar Rojo y región Indo-Pacífica tropical", "Planta del pie al pisar sus 13 espinas dorsales camufladas en arrecifes"],
    ["pterois-volitans", "Pez León Rojo (Invasor en Caribe/Golfo)", "Pterois volitans", "marine", "Indo-Pacífico nativo; establecido en Golfo de México, Caribe y Atlántico occidental", "Manos y dedos de buzos y pescadores"],
    ["trachinus-draco", "Pez Araña / Escorpión Europeo (Weever)", "Trachinus draco", "marine", "Costas del Mediterráneo, Atlántico europeo y Mar del Norte", "Planta del pie enterrado en arena somera"],
    ["dasyatis-pastinaca", "Mantarraya / Raya de Espina", "Bathytoshia / Urobatis / Potamotrygon", "marine", "Costas marinas templadas/tropicales y ríos sudamericanos (Potamotrygon)", "Dorso del pie, maléolo y pantorrilla (laceración traumática + veneno termolábil)"],
    ["hapalochlaena-lunulata", "Pulpo de Anillos Azules", "Hapalochlaena lunulata / maculosa", "marine", "Pozas de marea de Australia, Indonesia, Filipinas y Japón", "Mano al recogerlo; mordedura indolora con tetrodotoxina paralizante"],
    ["conus-geographus", "Caracol Cono Geógrafo", "Conus geographus", "marine", "Arrecifes coralinos del Indo-Pacífico", "Mano de coleccionistas de conchas (dardo radular con conotoxinas bloqueadoras)"],
    ["acanthaster-planci", "Estrella de Mar Corona de Espinas", "Acanthaster planci", "marine", "Arrecifes del Indo-Pacífico y Mar Pacífico oriental (Golfo de California)", "Manos, rodillas y pies con saponinas plancitoxinas hepatotóxicas/dolorosas"],
    ["toxopneustes-pileolus", "Erizo de Mar Flor", "Toxopneustes pileolus", "marine", "Indo-Pacífico occidental (Japón, Okinawa, Australia)", "Dedos de buzos a través de pedicelarios venenosos neurotóxicos"],

    // 91-97: Himenópteros, Miriápodos y Lepidópteros
    ["apis-mellifera-scutellata", "Abeja Africanizada", "Apis mellifera scutellata (híbrido)", "insect_arthropod", "Toda América tropical/subtropical (Brasil, México, sur de EE. UU.)", "Cabeza, cuello, cara y extremidades superiores (ataques masivos en enjambre)"],
    ["vespa-mandarinia", "Avispón Gigante Asiático", "Vespa mandarinia", "insect_arthropod", "Japón, Corea, China, Taiwán y focos controlados del Pacífico", "Cabeza, tronco y brazos; veneno citolítico y miotóxico potente"],
    ["solenopsis-invicta", "Hormiga de Fuego Roja Importada", "Solenopsis invicta", "insect_arthropod", "Sudamérica nativa, sur de EE. UU., noreste de México, Australia y China", "Pies y tobillos con pústulas estériles múltiples en anillo y riesgo de anafilaxia"],
    ["paraponera-clavata", "Hormiga Bala (24 Horas)", "Paraponera clavata", "insect_arthropod", "Selvas húmedas desde Honduras/Nicaragua hasta la Amazonía", "Manos y extremidades; poneratoxina agonista de canales Nav con dolor 24 h"],
    ["scolopendra-gigantea", "Escolopendra / Ciempiés Gigante", "Scolopendra gigantea / subspinipes", "insect_arthropod", "Norte de Sudamérica, Caribe y regiones tropicales asiáticas", "Pies y manos (forcípulas venenosas con dolor urente, edema y linfangitis)"],
    ["lonomia-obliqua", "Oruga Taturana Asesina", "Lonomia obliqua", "insect_arthropod", "Sur de Brasil, Misiones (Argentina), Paraguay y Uruguay", "Palma de la mano y antebrazo al apoyarse en troncos de árboles frutales"],
    ["megalopyge-opercularis", "Oruga Peluche / Azotador (Asp)", "Megalopyge opercularis", "insect_arthropod", "México, Centroamérica y sur/sureste de Estados Unidos", "Antebrazo, cuello y pierna con dolor lancinante irradiado a axila/ingle"],

    // 98-102: Anfibios, Saurios y Mamíferos Venenosos
    ["phyllobates-terribilis", "Rana Dardo Dorada", "Phyllobates terribilis", "amphibian_other", "Selva pluvial del Pacífico caucano (Colombia)", "Absorción por microabrasiones cutáneas o mucosas al contacto con ejemplares silvestres"],
    ["rhinella-marina", "Sapo de Caña / Sapo Gigante", "Rhinella marina (Bufo marinus)", "amphibian_other", "México a Sudamérica, introducido en Florida, Caribe y Australia", "Contacto oral/ocular con secreción parotídea lechosa o ingesta accidental"],
    ["heloderma-suspectum", "Monstruo de Gila", "Heloderma suspectum", "amphibian_other", "Sonora/Sinaloa (México) y Arizona/Nevada/Nuevo México (EE. UU.)", "Dedos y mano por manipulación (mordedura tenaz con dientes acanalados mandibulares)"],
    ["heloderma-horridum", "Lagarto Escorpión Mexicano", "Heloderma horridum", "amphibian_other", "Vertiente del Pacífico mexicano hasta Chiapas y Guatemala", "Mano y antebrazo; edema intenso, hipotensión mediada por gilotoxina y angioedema"],
    ["ornithorhynchus-anatinus", "Ornitorrinco (Macho con Espolón Crural)", "Ornithorhynchus anatinus", "amphibian_other", "Ríos y arroyos del este de Australia y Tasmania", "Mano y muñeca al sujetarlo; espolón posterior produce hiperalgesia refractaria a morfina"]
  ];

  function buildFullSpeciesCatalog() {
    const baseCatalog = RAW_SPECIES_LIST.map((row) => {
      const [id, commonName, scientificName, profileKey, originZones, biteSites] = row;
      const prof = FAMILY_CLINICAL_PROFILES[profileKey] || FAMILY_CLINICAL_PROFILES.bothrops;
      return {
        id,
        commonName,
        scientificName,
        group: prof.group,
        archetype: prof.archetype,
        originZones,
        biteSites,
        mechanism: prof.mechanism,
        timeline: prof.timeline,
        antidote: prof.antidote,
        action: prof.action,
        contra: prof.contra,
        vialsBase: prof.vialsBase,
        isCustom: false
      };
    });

    let customSpecies = [];
    try {
      const raw = localStorage.getItem(CUSTOM_SPECIES_KEY);
      customSpecies = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(customSpecies)) customSpecies = [];
    } catch (err) {
      customSpecies = [];
    }

    return [...customSpecies, ...baseCatalog];
  }

  function addTeacherSpecies(userSession, payload) {
    if (!userSession || userSession.role !== "teacher") {
      return { ok: false, message: "Solo una cuenta de Catedrático puede agregar nuevas especies al catálogo oficial." };
    }

    let customSpecies = [];
    try {
      const raw = localStorage.getItem(CUSTOM_SPECIES_KEY);
      customSpecies = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(customSpecies)) customSpecies = [];
    } catch (err) {
      customSpecies = [];
    }

    const newItem = {
      id: "sp-doc-" + Date.now(),
      commonName: String(payload.commonName || "").trim(),
      scientificName: String(payload.scientificName || "").trim(),
      group: payload.group || "Serpientes Vipéridas",
      archetype: payload.archetype || "viper",
      originZones: String(payload.originZones || "").trim(),
      biteSites: String(payload.biteSites || "").trim(),
      mechanism: String(payload.mechanism || "").trim(),
      timeline:
        payload.timeline ||
        "0–30 min: signos locales iniciales en el sitio de inoculación. 1–6 h: progresión regional y manifestaciones sistémicas. >6 h: riesgo de compromiso orgánico sin tratamiento oportuno.",
      antidote: String(payload.antidote || "").trim(),
      action: String(payload.action || "").trim(),
      contra:
        payload.contra ||
        "Contraindicados torniquetes, incisiones locales, succión y medidas empíricas no validadas.",
      vialsBase: [2, 4, 8],
      addedBy: userSession.names || userSession.email,
      isCustom: true
    };

    customSpecies.unshift(newItem);
    localStorage.setItem(CUSTOM_SPECIES_KEY, JSON.stringify(customSpecies));
    return { ok: true, species: newItem };
  }

  window.MCME_BIOTOX_DATA = {
    getCatalog: buildFullSpeciesCatalog,
    addTeacherSpecies
  };
})();