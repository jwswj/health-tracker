/**
 * Maps Apple Health HKQuantityType identifiers to metric types and units
 */

type MetricMapping = {
  metricType: string;
  defaultUnit: string;
};

const hkTypeMap: Record<string, MetricMapping> = {
  HKQuantityTypeIdentifierStepCount: { metricType: "steps", defaultUnit: "count" },
  HKQuantityTypeIdentifierHeartRate: { metricType: "heart_rate", defaultUnit: "bpm" },
  HKQuantityTypeIdentifierRestingHeartRate: { metricType: "resting_heart_rate", defaultUnit: "bpm" },
  HKQuantityTypeIdentifierHeartRateVariabilitySDNN: { metricType: "hrv", defaultUnit: "ms" },
  HKQuantityTypeIdentifierBodyMass: { metricType: "body_mass", defaultUnit: "kg" },
  HKQuantityTypeIdentifierBodyMassIndex: { metricType: "bmi", defaultUnit: "count" },
  HKQuantityTypeIdentifierBodyFatPercentage: { metricType: "body_fat", defaultUnit: "%" },
  HKQuantityTypeIdentifierBloodPressureSystolic: { metricType: "blood_pressure_systolic", defaultUnit: "mmHg" },
  HKQuantityTypeIdentifierBloodPressureDiastolic: { metricType: "blood_pressure_diastolic", defaultUnit: "mmHg" },
  HKQuantityTypeIdentifierOxygenSaturation: { metricType: "spo2", defaultUnit: "%" },
  HKQuantityTypeIdentifierBloodGlucose: { metricType: "blood_glucose", defaultUnit: "mmol/L" },
  HKQuantityTypeIdentifierVO2Max: { metricType: "vo2_max", defaultUnit: "mL/min/kg" },
  HKQuantityTypeIdentifierRespiratoryRate: { metricType: "respiratory_rate", defaultUnit: "breaths/min" },
  HKQuantityTypeIdentifierBodyTemperature: { metricType: "body_temperature", defaultUnit: "°C" },
  HKQuantityTypeIdentifierActiveEnergyBurned: { metricType: "active_energy", defaultUnit: "kcal" },
  HKQuantityTypeIdentifierBasalEnergyBurned: { metricType: "basal_energy", defaultUnit: "kcal" },
  HKQuantityTypeIdentifierDistanceWalkingRunning: { metricType: "distance_walking", defaultUnit: "km" },
  HKQuantityTypeIdentifierFlightsClimbed: { metricType: "flights_climbed", defaultUnit: "count" },
  HKQuantityTypeIdentifierAppleExerciseTime: { metricType: "exercise_time", defaultUnit: "min" },
  HKQuantityTypeIdentifierAppleStandTime: { metricType: "stand_time", defaultUnit: "min" },
  HKQuantityTypeIdentifierDietaryWater: { metricType: "water_intake", defaultUnit: "mL" },
  HKQuantityTypeIdentifierDietaryEnergyConsumed: { metricType: "dietary_energy", defaultUnit: "kcal" },
};

export const SUPPORTED_HK_TYPES = new Set(Object.keys(hkTypeMap));

export function mapHKType(hkType: string): MetricMapping | null {
  return hkTypeMap[hkType] ?? null;
}

export function getSupportedMetricTypes(): string[] {
  return [...new Set(Object.values(hkTypeMap).map((m) => m.metricType))];
}
