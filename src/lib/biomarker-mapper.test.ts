import { describe, it, expect } from "vitest";
import { mapBiomarkerName, getAllAliasesForSlug } from "./biomarker-mapper";

describe("mapBiomarkerName", () => {
  it("maps exact Everlab names", () => {
    expect(mapBiomarkerName("Serum aspartate transaminase (AST)")).toBe("ast");
    expect(mapBiomarkerName("Serum alanine aminotransferase (ALT)")).toBe("alt");
    expect(mapBiomarkerName("Serum gamma-GT (GGT)")).toBe("ggt");
    expect(mapBiomarkerName("Total cholesterol to HDL ratio")).toBe(
      "tc-hdl-ratio"
    );
    expect(mapBiomarkerName("Haemoglobin (MCH)")).toBe("mch");
    expect(mapBiomarkerName("Haemoglobin conc. (MCHC)")).toBe("mchc");
    expect(mapBiomarkerName("Red cell distribution width (RDW)")).toBe("rdw");
    expect(mapBiomarkerName("Mean corpuscular volume (MCV)")).toBe("mcv");
    expect(mapBiomarkerName("Kidney filtration (eGFR)")).toBe("egfr");
    expect(mapBiomarkerName("Thyroid-stimulating hormone (TSH)")).toBe("tsh");
  });

  it("maps common abbreviations", () => {
    expect(mapBiomarkerName("HDL-C")).toBe("hdl-cholesterol");
    expect(mapBiomarkerName("HDL - C")).toBe("hdl-cholesterol");
    expect(mapBiomarkerName("LDL-C")).toBe("ldl-cholesterol");
    expect(mapBiomarkerName("LDL - C")).toBe("ldl-cholesterol");
    expect(mapBiomarkerName("HbA1c")).toBe("hba1c");
    expect(mapBiomarkerName("FT3")).toBe("free-t3");
    expect(mapBiomarkerName("FT4")).toBe("free-t4");
    expect(mapBiomarkerName("WCC")).toBe("wbc");
    expect(mapBiomarkerName("PLT")).toBe("platelets");
  });

  it("maps Australian pathology report names", () => {
    expect(mapBiomarkerName("Serum bilirubin")).toBe("bilirubin");
    expect(mapBiomarkerName("Serum albumin")).toBe("albumin");
    expect(mapBiomarkerName("Serum globulin")).toBe("globulin");
    expect(mapBiomarkerName("Serum iron")).toBe("serum-iron");
    expect(mapBiomarkerName("Serum ferritin")).toBe("ferritin");
    expect(mapBiomarkerName("Serum transferrin")).toBe("transferrin");
    expect(mapBiomarkerName("Serum sodium")).toBe("sodium");
    expect(mapBiomarkerName("Serum potassium")).toBe("potassium");
  });

  it('expands "S " prefix to "Serum " for Australian pathology labs', () => {
    expect(mapBiomarkerName("S Bicarbonate")).toBe("bicarbonate");
    expect(mapBiomarkerName("S Bilirubin")).toBe("bilirubin");
    expect(mapBiomarkerName("S Alkaline Phosphatase")).toBe("alp");
    expect(mapBiomarkerName("S Gamma-GT")).toBe("ggt");
    expect(mapBiomarkerName("S Total Protein")).toBe("total-protein");
    expect(mapBiomarkerName("S Sodium")).toBe("sodium");
    expect(mapBiomarkerName("S Globulin")).toBe("globulin");
    expect(mapBiomarkerName("S Albumin")).toBe("albumin");
    expect(mapBiomarkerName("S Urea")).toBe("urea");
    expect(mapBiomarkerName("S Creatinine")).toBe("creatinine");
    expect(mapBiomarkerName("S Chloride")).toBe("chloride");
    expect(mapBiomarkerName("S Potassium")).toBe("potassium");
  });

  it('strips "S " prefix and matches short aliases', () => {
    expect(mapBiomarkerName("S ALT")).toBe("alt");
    expect(mapBiomarkerName("S AST")).toBe("ast");
  });

  it("maps ANA", () => {
    expect(mapBiomarkerName("ANA")).toBe("ana");
    expect(mapBiomarkerName("Antinuclear antibody")).toBe("ana");
  });

  it("maps functional performance and wearable names", () => {
    expect(mapBiomarkerName("VO2 max")).toBe("vo2-max");
    expect(mapBiomarkerName("Resting HR")).toBe("resting-heart-rate");
    expect(mapBiomarkerName("HRV (RMSSD)")).toBe("hrv-rmssd");
    expect(mapBiomarkerName("Lean Mass")).toBe("lean-mass");
    expect(mapBiomarkerName("Body fat %")).toBe("body-fat-percentage");
    expect(mapBiomarkerName("Sleep efficiency")).toBe("sleep-efficiency");
    expect(mapBiomarkerName("WASO")).toBe("waso-minutes");
    expect(mapBiomarkerName("Grip strength")).toBe("grip-strength");
    expect(mapBiomarkerName("Sit to stand")).toBe("sit-to-stand-reps");
  });

  it("is case-insensitive", () => {
    expect(mapBiomarkerName("HAEMOGLOBIN")).toBe("haemoglobin");
    expect(mapBiomarkerName("hba1c")).toBe("hba1c");
    expect(mapBiomarkerName("Fasting Glucose")).toBe("fasting-glucose");
  });

  it("trims whitespace", () => {
    expect(mapBiomarkerName("  ALT  ")).toBe("alt");
  });

  it("handles punctuation and common variants", () => {
    expect(mapBiomarkerName("Creatinine.")).toBe("creatinine");
    expect(mapBiomarkerName("Anion Gap")).toBe("anion-gap");
    expect(mapBiomarkerName("Trop T (sensitive)")).toBe("troponin-t-sensitive");
    expect(mapBiomarkerName("TOTAL CHOL")).toBe("total-cholesterol");
    expect(mapBiomarkerName("CHOL/HDL")).toBe("tc-hdl-ratio");
    expect(mapBiomarkerName("TRIGLYCERIDE")).toBe("triglycerides");
    expect(mapBiomarkerName("NON HDL-C")).toBe("non-hdl-cholesterol");
    expect(mapBiomarkerName("EGFR(ML/MIN)")).toBe("egfr");
  });

  it("returns null for unknown names", () => {
    expect(mapBiomarkerName("unknown biomarker")).toBeNull();
    expect(mapBiomarkerName("")).toBeNull();
  });
});

describe("getAllAliasesForSlug", () => {
  it("returns all aliases for a slug", () => {
    const aliases = getAllAliasesForSlug("ast");
    expect(aliases).toContain("ast");
    expect(aliases).toContain("serum aspartate transaminase (ast)");
    expect(aliases).toContain("sgot");
    expect(aliases.length).toBeGreaterThanOrEqual(5);
  });
});
