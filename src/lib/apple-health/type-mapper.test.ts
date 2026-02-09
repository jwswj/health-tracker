import { describe, it, expect } from "vitest";
import { mapHKType, SUPPORTED_HK_TYPES, getSupportedMetricTypes } from "./type-mapper";

describe("mapHKType", () => {
  it("maps step count", () => {
    const result = mapHKType("HKQuantityTypeIdentifierStepCount");
    expect(result).toEqual({ metricType: "steps", defaultUnit: "count" });
  });

  it("maps heart rate", () => {
    const result = mapHKType("HKQuantityTypeIdentifierHeartRate");
    expect(result).toEqual({ metricType: "heart_rate", defaultUnit: "bpm" });
  });

  it("maps body mass", () => {
    const result = mapHKType("HKQuantityTypeIdentifierBodyMass");
    expect(result).toEqual({ metricType: "body_mass", defaultUnit: "kg" });
  });

  it("maps blood glucose", () => {
    const result = mapHKType("HKQuantityTypeIdentifierBloodGlucose");
    expect(result).toEqual({ metricType: "blood_glucose", defaultUnit: "mmol/L" });
  });

  it("returns null for unsupported types", () => {
    expect(mapHKType("HKQuantityTypeIdentifierDietaryProtein")).toBeNull();
    expect(mapHKType("unknown")).toBeNull();
  });
});

describe("SUPPORTED_HK_TYPES", () => {
  it("contains expected types", () => {
    expect(SUPPORTED_HK_TYPES.has("HKQuantityTypeIdentifierStepCount")).toBe(true);
    expect(SUPPORTED_HK_TYPES.has("HKQuantityTypeIdentifierHeartRate")).toBe(true);
    expect(SUPPORTED_HK_TYPES.has("HKQuantityTypeIdentifierVO2Max")).toBe(true);
  });

  it("has at least 20 supported types", () => {
    expect(SUPPORTED_HK_TYPES.size).toBeGreaterThanOrEqual(20);
  });
});

describe("getSupportedMetricTypes", () => {
  it("returns unique metric types", () => {
    const types = getSupportedMetricTypes();
    expect(types.length).toBeGreaterThan(0);
    expect(new Set(types).size).toBe(types.length);
    expect(types).toContain("steps");
    expect(types).toContain("heart_rate");
  });
});
