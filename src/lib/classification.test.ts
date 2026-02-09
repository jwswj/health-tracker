import { describe, it, expect } from "vitest";
import {
  classifyBiomarker,
  getStatusLabel,
  getStatusColor,
  type ReferenceRange,
} from "./classification";

describe("classifyBiomarker", () => {
  const fullRange: ReferenceRange = {
    conventional_low: 3.5,
    conventional_high: 5.5,
    optimal_low: 4.0,
    optimal_high: 5.0,
  };

  it("classifies values within optimal range as optimal", () => {
    expect(classifyBiomarker(4.5, fullRange)).toBe("optimal");
    expect(classifyBiomarker(4.0, fullRange)).toBe("optimal");
    expect(classifyBiomarker(5.0, fullRange)).toBe("optimal");
  });

  it("classifies values between conventional and optimal as suboptimal", () => {
    expect(classifyBiomarker(3.8, fullRange)).toBe("suboptimal");
    expect(classifyBiomarker(5.3, fullRange)).toBe("suboptimal");
  });

  it("classifies values outside conventional range as out-of-range", () => {
    expect(classifyBiomarker(3.0, fullRange)).toBe("out-of-range");
    expect(classifyBiomarker(6.0, fullRange)).toBe("out-of-range");
  });

  it("handles ranges with only optimal_high (e.g., hs-CRP < 1)", () => {
    const range: ReferenceRange = {
      conventional_low: null,
      conventional_high: 10,
      optimal_low: null,
      optimal_high: 1,
    };
    expect(classifyBiomarker(0.5, range)).toBe("optimal");
    expect(classifyBiomarker(1.0, range)).toBe("optimal");
    expect(classifyBiomarker(3.0, range)).toBe("suboptimal");
    expect(classifyBiomarker(15, range)).toBe("out-of-range");
  });

  it("handles ranges with only optimal_low (e.g., eGFR > 90)", () => {
    const range: ReferenceRange = {
      conventional_low: 60,
      conventional_high: null,
      optimal_low: 90,
      optimal_high: null,
    };
    expect(classifyBiomarker(95, range)).toBe("optimal");
    expect(classifyBiomarker(90, range)).toBe("optimal");
    expect(classifyBiomarker(75, range)).toBe("suboptimal");
    expect(classifyBiomarker(50, range)).toBe("out-of-range");
  });

  it("handles boundary values exactly on range edges", () => {
    expect(classifyBiomarker(3.5, fullRange)).toBe("suboptimal");
    expect(classifyBiomarker(5.5, fullRange)).toBe("suboptimal");
  });

  it("handles no optimal range defined", () => {
    const range: ReferenceRange = {
      conventional_low: 3.5,
      conventional_high: 5.5,
      optimal_low: null,
      optimal_high: null,
    };
    expect(classifyBiomarker(4.5, range)).toBe("optimal");
    expect(classifyBiomarker(3.0, range)).toBe("out-of-range");
  });
});

describe("getStatusLabel", () => {
  it("returns correct labels", () => {
    expect(getStatusLabel("optimal")).toBe("Optimal");
    expect(getStatusLabel("suboptimal")).toBe("Suboptimal");
    expect(getStatusLabel("out-of-range")).toBe("Out of Range");
  });
});

describe("getStatusColor", () => {
  it("returns correct CSS classes", () => {
    expect(getStatusColor("optimal")).toContain("bg-optimal");
    expect(getStatusColor("suboptimal")).toContain("bg-suboptimal");
    expect(getStatusColor("out-of-range")).toContain("bg-out-of-range");
  });
});
