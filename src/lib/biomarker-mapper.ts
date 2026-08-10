/**
 * Maps extracted biomarker names from lab reports to canonical slugs.
 * Handles common aliases used by Australian pathology labs
 * (Melbourne Pathology, Dorevitch, QML, etc.)
 */

const aliasMap: Record<string, string> = {
  // Heart Health
  "total cholesterol": "total-cholesterol",
  "total chol": "total-cholesterol",
  "cholesterol total": "total-cholesterol",
  "serum cholesterol": "total-cholesterol",
  "hdl cholesterol": "hdl-cholesterol",
  "hdl-cholesterol": "hdl-cholesterol",
  "hdl-c": "hdl-cholesterol",
  "hdl c": "hdl-cholesterol",
  "high density lipoprotein": "hdl-cholesterol",
  "ldl cholesterol": "ldl-cholesterol",
  "ldl-cholesterol": "ldl-cholesterol",
  "ldl-c": "ldl-cholesterol",
  "ldl c": "ldl-cholesterol",
  "low density lipoprotein": "ldl-cholesterol",
  "serum triglycerides": "triglycerides",
  triglycerides: "triglycerides",
  triglyceride: "triglycerides",
  trigs: "triglycerides",
  "non hdl cholesterol": "non-hdl-cholesterol",
  "non-hdl cholesterol": "non-hdl-cholesterol",
  "non hdl-c": "non-hdl-cholesterol",
  "non-hdl-c": "non-hdl-cholesterol",
  "non hdl c": "non-hdl-cholesterol",
  "total cholesterol to hdl ratio": "tc-hdl-ratio",
  "tc/hdl ratio": "tc-hdl-ratio",
  "tc/hdl": "tc-hdl-ratio",
  "chol/hdl ratio": "tc-hdl-ratio",
  "chol/hdl": "tc-hdl-ratio",

  // Advanced Heart
  "high-sensitivity crp": "hs-crp",
  "hs-crp": "hs-crp",
  "high sensitivity c-reactive protein": "hs-crp",
  "hs crp": "hs-crp",
  "cardiac crp": "hs-crp",

  // Metabolic Health
  "fasting glucose": "fasting-glucose",
  glucose: "fasting-glucose",
  "blood glucose": "fasting-glucose",
  "serum glucose": "fasting-glucose",
  hba1c: "hba1c",
  "glycated haemoglobin": "hba1c",
  "glycosylated haemoglobin": "hba1c",
  "haemoglobin a1c": "hba1c",
  "fasting insulin": "fasting-insulin",
  insulin: "fasting-insulin",
  "serum insulin": "fasting-insulin",

  // Liver Health
  ast: "ast",
  "serum aspartate transaminase (ast)": "ast",
  "serum aspartate transaminase": "ast",
  "aspartate transaminase": "ast",
  "aspartate aminotransferase": "ast",
  sgot: "ast",
  alt: "alt",
  "serum alanine aminotransferase (alt)": "alt",
  "serum alanine aminotransferase": "alt",
  "alanine aminotransferase": "alt",
  "alanine transaminase": "alt",
  sgpt: "alt",
  alp: "alp",
  "serum alkaline phosphatase (alp)": "alp",
  "serum alkaline phosphatase": "alp",
  "alkaline phosphatase": "alp",
  ggt: "ggt",
  "serum gamma-gt (ggt)": "ggt",
  "serum gamma-gt": "ggt",
  "gamma-gt": "ggt",
  "gamma glutamyl transferase": "ggt",
  "gamma-glutamyl transferase": "ggt",
  bilirubin: "bilirubin",
  "serum bilirubin": "bilirubin",
  "total bilirubin": "bilirubin",
  albumin: "albumin",
  "serum albumin": "albumin",
  globulin: "globulin",
  "serum globulin": "globulin",
  "total protein": "total-protein",
  "serum total protein": "total-protein",

  // Kidney Function
  creatinine: "creatinine",
  "serum creatinine": "creatinine",
  egfr: "egfr",
  "kidney filtration (egfr)": "egfr",
  "estimated gfr": "egfr",
  "glomerular filtration rate": "egfr",
  urea: "urea",
  "serum urea": "urea",
  "blood urea": "urea",
  bun: "urea",

  // Thyroid Function
  tsh: "tsh",
  "thyroid-stimulating hormone (tsh)": "tsh",
  "thyroid-stimulating hormone": "tsh",
  "thyroid stimulating hormone": "tsh",
  "free t3": "free-t3",
  "free triiodothyronine": "free-t3",
  ft3: "free-t3",
  "free t4": "free-t4",
  "free thyroxine": "free-t4",
  ft4: "free-t4",

  // Iron Levels
  "serum iron": "serum-iron",
  iron: "serum-iron",
  ferritin: "ferritin",
  "serum ferritin": "ferritin",
  transferrin: "transferrin",
  "serum transferrin": "transferrin",
  "transferrin saturation": "transferrin-saturation",
  "transferrin sat": "transferrin-saturation",
  "tsat": "transferrin-saturation",
  "iron saturation": "transferrin-saturation",

  // White Blood Cells
  "total white cell count": "wbc",
  "white cell count": "wbc",
  "white blood cell count": "wbc",
  wbc: "wbc",
  wcc: "wbc",
  "leucocyte count": "wbc",
  neutrophils: "neutrophils",
  "neutrophil count": "neutrophils",
  lymphocytes: "lymphocytes",
  "lymphocyte count": "lymphocytes",
  monocytes: "monocytes",
  "monocyte count": "monocytes",
  eosinophils: "eosinophils",
  "eosinophil count": "eosinophils",
  basophils: "basophils",
  "basophil count": "basophils",

  // Red Blood Cells
  haemoglobin: "haemoglobin",
  hemoglobin: "haemoglobin",
  hb: "haemoglobin",
  hgb: "haemoglobin",
  haematocrit: "haematocrit",
  hematocrit: "haematocrit",
  hct: "haematocrit",
  "red cell count": "rbc",
  "red blood cell count": "rbc",
  rbc: "rbc",
  "erythrocyte count": "rbc",
  mcv: "mcv",
  "mean corpuscular volume (mcv)": "mcv",
  "mean corpuscular volume": "mcv",
  "mean cell volume": "mcv",
  mch: "mch",
  "haemoglobin (mch)": "mch",
  "mean corpuscular haemoglobin": "mch",
  "mean cell haemoglobin": "mch",
  mchc: "mchc",
  "haemoglobin conc. (mchc)": "mchc",
  "haemoglobin conc (mchc)": "mchc",
  "mean corpuscular haemoglobin concentration": "mchc",
  rdw: "rdw",
  "red cell distribution width (rdw)": "rdw",
  "red cell distribution width": "rdw",

  // Blood Clotting
  platelets: "platelets",
  "platelet count": "platelets",
  plt: "platelets",

  // Electrolytes
  sodium: "sodium",
  "serum sodium": "sodium",
  na: "sodium",
  potassium: "potassium",
  "serum potassium": "potassium",
  k: "potassium",
  bicarbonate: "bicarbonate",
  "serum bicarbonate": "bicarbonate",
  hco3: "bicarbonate",
  chloride: "chloride",
  "serum chloride": "chloride",
  cl: "chloride",
  "anion gap": "anion-gap",

  // Hormonal
  testosterone: "testosterone",
  "total testosterone": "testosterone",
  "serum testosterone": "testosterone",
  oestradiol: "oestradiol",
  estradiol: "oestradiol",
  e2: "oestradiol",
  "dhea-s": "dhea-s",
  "dhea sulfate": "dhea-s",
  "dehydroepiandrosterone sulfate": "dhea-s",
  cortisol: "cortisol",
  "morning cortisol": "cortisol",
  "serum cortisol": "cortisol",

  // Cardiorespiratory fitness
  "vo2 max": "vo2-max",
  vo2max: "vo2-max",
  "max vo2": "vo2-max",
  "lt1 heart rate": "lactate-threshold-1-heart-rate",
  "lt2 heart rate": "lactate-threshold-2-heart-rate",
  "lactate threshold 1 heart rate": "lactate-threshold-1-heart-rate",
  "lactate threshold 2 heart rate": "lactate-threshold-2-heart-rate",
  "zone 2 power": "zone-2-power",
  "zone2 power": "zone-2-power",
  "zone 2 pace": "zone-2-pace",
  "zone2 pace": "zone-2-pace",
  "resting heart rate": "resting-heart-rate",
  "resting hr": "resting-heart-rate",
  "hrv rmssd": "hrv-rmssd",
  "hrv (rmssd)": "hrv-rmssd",

  // Body composition
  "lean mass": "lean-mass",
  "fat mass": "fat-mass",
  "body fat percentage": "body-fat-percentage",
  "body fat %": "body-fat-percentage",
  "visceral adipose tissue": "visceral-adipose-tissue-area",
  "visceral adipose tissue area": "visceral-adipose-tissue-area",
  "bone mineral density t-score": "bone-mineral-density-t-score",
  "bmd t-score": "bone-mineral-density-t-score",
  "appendicular lean mass index": "appendicular-lean-mass-index",
  "alm index": "appendicular-lean-mass-index",

  // Sleep and recovery
  "total sleep": "total-sleep-hours",
  "total sleep hours": "total-sleep-hours",
  "rem sleep %": "rem-sleep-percentage",
  "rem sleep percentage": "rem-sleep-percentage",
  "deep sleep %": "deep-sleep-percentage",
  "deep sleep percentage": "deep-sleep-percentage",
  "sleep efficiency": "sleep-efficiency",
  "sleep latency": "sleep-latency-minutes",
  waso: "waso-minutes",
  "waso minutes": "waso-minutes",
  "sleep hrv": "sleep-hrv-rmssd",
  "sleep hrv rmssd": "sleep-hrv-rmssd",
  "sleep respiratory rate": "sleep-respiratory-rate",

  // Strength and stability
  "grip strength": "grip-strength",
  "dead hang": "dead-hang-time",
  "dead hang time": "dead-hang-time",
  "farmer carry distance": "farmer-carry-distance",
  "sit-to-stand": "sit-to-stand-reps",
  "sit to stand": "sit-to-stand-reps",
  "single leg balance": "single-leg-balance-seconds",
  "single-leg balance time": "single-leg-balance-seconds",

  // Inflammation
  crp: "crp",
  "c-reactive protein": "crp",
  "c reactive protein": "crp",
  esr: "esr",
  "erythrocyte sedimentation rate": "esr",

  // Vitamins
  "vitamin d": "vitamin-d",
  "25-hydroxyvitamin d": "vitamin-d",
  "25-oh vitamin d": "vitamin-d",
  "vitamin b12": "vitamin-b12",
  b12: "vitamin-b12",
  cobalamin: "vitamin-b12",
  folate: "folate",
  "serum folate": "folate",
  "folic acid": "folate",

  // Cardiac
  "trop t (sensitive)": "troponin-t-sensitive",
  "troponin t (sensitive)": "troponin-t-sensitive",
  "troponin t": "troponin-t-sensitive",
  "hs-tnt": "troponin-t-sensitive",
  "high sensitivity troponin t": "troponin-t-sensitive",

  // Autoimmune
  ana: "ana",
  "antinuclear antibody": "ana",
  "antinuclear antibodies": "ana",
};

function normalizeAlias(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[.,;:]/g, "")
    .replace(/\s*-\s*/g, "-")
    .replace(/\s*\/\s*/g, "/")
    .replace(/\s+/g, " ");
}

/**
 * Australian pathology labs commonly prefix test names with a single letter
 * indicating specimen type: "S " (Serum), "P " (Plasma), "B " (Blood), "U " (Urine).
 * We try expanding and stripping these prefixes to improve matching.
 */
const specimenPrefixes: Record<string, string> = {
  "s ": "serum ",
  "p ": "plasma ",
  "b ": "blood ",
  "u ": "urine ",
};

export function mapBiomarkerName(name: string): string | null {
  const normalized = normalizeAlias(name);

  // Direct match
  if (aliasMap[normalized] !== undefined) return aliasMap[normalized];

  // Handle variants where units/extra text are included in parentheses.
  const withoutParenthetical = normalized.replace(/\([^)]*\)/g, "").trim();
  if (
    withoutParenthetical.length > 0 &&
    aliasMap[withoutParenthetical] !== undefined
  ) {
    return aliasMap[withoutParenthetical];
  }

  // eGFR labels often include units, e.g. "eGFR(ml/min)".
  if (withoutParenthetical.startsWith("egfr") || normalized.startsWith("egfr")) {
    return "egfr";
  }

  // Try expanding or stripping specimen-type prefixes
  for (const [prefix, expansion] of Object.entries(specimenPrefixes)) {
    if (normalized.startsWith(prefix)) {
      const rest = normalized.slice(prefix.length);
      // "s bicarbonate" → "serum bicarbonate"
      const expanded = expansion + rest;
      if (aliasMap[expanded] !== undefined) return aliasMap[expanded];
      // "s alt" → "alt"
      if (aliasMap[rest] !== undefined) return aliasMap[rest];
    }
  }

  return null;
}

export function getAllAliasesForSlug(slug: string): string[] {
  return Object.entries(aliasMap)
    .filter(([, s]) => s === slug)
    .map(([alias]) => alias);
}
