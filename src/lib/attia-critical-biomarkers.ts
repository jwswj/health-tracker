export type CriticalBiomarker = {
  name: string;
  slug: string;
  category: string;
  defaultUnit: string;
  description: string;
  sources: Array<{
    label: string;
    url: string;
  }>;
};

// Curated from Peter Attia content that emphasizes ApoB/Lp(a) and related risk labs.
// Sources:
// - https://peterattiamd.com/tomdayspring7/ (published February 3, 2025)
// - https://peterattiamd.com/high-lpa-risk-factors/ (published June 1, 2024)
// - https://peterattiamd.com/heart-disease-labs-diagnostic-tests/
// - https://peterattiamd.com/ama14/
export const ATTIA_CRITICAL_BIOMARKERS: CriticalBiomarker[] = [
  {
    name: "Apolipoprotein B (ApoB)",
    slug: "apob",
    category: "advanced-heart",
    defaultUnit: "mg/dL",
    description:
      "Attia frequently emphasizes ApoB as a core atherosclerotic risk marker because it reflects circulating atherogenic particle burden.",
    sources: [
      { label: "Tom Dayspring #7 (2025)", url: "https://peterattiamd.com/tomdayspring7/" },
      {
        label: "Heart Disease Labs and Diagnostic Tests",
        url: "https://peterattiamd.com/heart-disease-labs-diagnostic-tests/",
      },
    ],
  },
  {
    name: "Lipoprotein(a) [Lp(a)]",
    slug: "lipoprotein-a",
    category: "advanced-heart",
    defaultUnit: "nmol/L",
    description:
      "Attia treats Lp(a) as a high-impact inherited risk factor that should be measured directly, especially for cardiovascular risk stratification.",
    sources: [
      {
        label: "High Lp(a) Risk Factors (2024)",
        url: "https://peterattiamd.com/high-lpa-risk-factors/",
      },
      {
        label: "Heart Disease Labs and Diagnostic Tests",
        url: "https://peterattiamd.com/heart-disease-labs-diagnostic-tests/",
      },
    ],
  },
  {
    name: "LDL Particle Number (LDL-P)",
    slug: "ldl-particle-number",
    category: "advanced-heart",
    defaultUnit: "nmol/L",
    description:
      "Attia and lipidology-focused discussions in his content use LDL-P as a particle-level risk measure complementary to LDL-C.",
    sources: [{ label: "Tom Dayspring #7 (2025)", url: "https://peterattiamd.com/tomdayspring7/" }],
  },
  {
    name: "Homocysteine",
    slug: "homocysteine",
    category: "inflammation",
    defaultUnit: "umol/L",
    description:
      "Attia frequently includes homocysteine in broader preventive lab panels to assess vascular and metabolic context.",
    sources: [{ label: "AMA #14", url: "https://peterattiamd.com/ama14/" }],
  },
  {
    name: "Uric Acid",
    slug: "uric-acid",
    category: "metabolic-health",
    defaultUnit: "mg/dL",
    description:
      "Attia discusses uric acid as part of metabolic and cardiometabolic risk context, especially alongside insulin resistance markers.",
    sources: [{ label: "AMA #14", url: "https://peterattiamd.com/ama14/" }],
  },
];

export function getAttiaCriticalBiomarkerBySlug(slug: string): CriticalBiomarker | null {
  return ATTIA_CRITICAL_BIOMARKERS.find((biomarker) => biomarker.slug === slug) ?? null;
}
