-- Production-safe D1 data migration for functional biomarker catalog entries.
-- The screening/profile tables and columns are already part of db/schema.sql.

-- Functional performance, body composition, sleep/recovery, and stability
INSERT INTO biomarker_types (
  name, slug, category, default_unit, loinc_code, description, retest_interval_days
) VALUES
  ('VO2 Max', 'vo2-max', 'cardiorespiratory-fitness', 'mL/kg/min', NULL, 'Maximal oxygen uptake; central cardiorespiratory fitness marker associated with longevity and all-cause mortality risk.', 180),
  ('Lactate Threshold 1 Heart Rate', 'lactate-threshold-1-heart-rate', 'cardiorespiratory-fitness', 'bpm', NULL, 'Heart rate at first lactate threshold (LT1); useful for aerobic base training and endurance progression.', 180),
  ('Lactate Threshold 2 Heart Rate', 'lactate-threshold-2-heart-rate', 'cardiorespiratory-fitness', 'bpm', NULL, 'Heart rate at second lactate threshold (LT2); high-intensity threshold marker.', 180),
  ('Zone 2 Power', 'zone-2-power', 'cardiorespiratory-fitness', 'W', NULL, 'Sustainable power output in Zone 2 used to track aerobic efficiency over time.', 90),
  ('Zone 2 Pace', 'zone-2-pace', 'cardiorespiratory-fitness', 'min/km', NULL, 'Sustainable pace in Zone 2 used to track aerobic efficiency over time.', 90),
  ('Resting Heart Rate', 'resting-heart-rate', 'cardiorespiratory-fitness', 'bpm', '8867-4', 'Lowest stable daily heart rate; lower values are generally associated with better cardiovascular fitness.', 30),
  ('HRV (RMSSD)', 'hrv-rmssd', 'cardiorespiratory-fitness', 'ms', NULL, 'Heart rate variability RMSSD metric from wearables; higher values generally indicate better autonomic recovery.', 30),
  ('Lean Mass', 'lean-mass', 'body-composition', 'kg', NULL, 'Total non-fat body mass from DEXA or equivalent body composition assessment.', 180),
  ('Fat Mass', 'fat-mass', 'body-composition', 'kg', NULL, 'Total body fat mass from DEXA or equivalent body composition assessment.', 180),
  ('Body Fat Percentage', 'body-fat-percentage', 'body-composition', '%', NULL, 'Percentage of total body weight composed of fat tissue.', 180),
  ('Visceral Adipose Tissue Area', 'visceral-adipose-tissue-area', 'body-composition', 'cm2', NULL, 'Visceral adipose tissue estimate from DEXA/imaging; excess VAT is associated with cardiometabolic risk.', 180),
  ('Bone Mineral Density T-Score', 'bone-mineral-density-t-score', 'body-composition', 'score', NULL, 'DEXA T-score reference against young-adult peak bone mass.', 365),
  ('Appendicular Lean Mass Index', 'appendicular-lean-mass-index', 'body-composition', 'kg/m2', NULL, 'Appendicular lean mass normalized to height squared; sarcopenia-related metric.', 365),
  ('Total Sleep', 'total-sleep-hours', 'sleep-recovery', 'hours', NULL, 'Total overnight sleep duration.', 7),
  ('REM Sleep Percentage', 'rem-sleep-percentage', 'sleep-recovery', '%', NULL, 'Share of sleep spent in REM stage.', 7),
  ('Deep Sleep Percentage', 'deep-sleep-percentage', 'sleep-recovery', '%', NULL, 'Share of sleep spent in deep sleep stage.', 7),
  ('Sleep Efficiency', 'sleep-efficiency', 'sleep-recovery', '%', NULL, 'Ratio of time asleep to time in bed.', 7),
  ('Sleep Latency', 'sleep-latency-minutes', 'sleep-recovery', 'minutes', NULL, 'Time taken to fall asleep after going to bed.', 7),
  ('Wake After Sleep Onset', 'waso-minutes', 'sleep-recovery', 'minutes', NULL, 'Total time awake after initial sleep onset.', 7),
  ('Sleep HRV (RMSSD)', 'sleep-hrv-rmssd', 'sleep-recovery', 'ms', NULL, 'Sleep-specific HRV from wearable sleep windows.', 7),
  ('Sleep Respiratory Rate', 'sleep-respiratory-rate', 'sleep-recovery', 'breaths/min', NULL, 'Average respiratory rate during sleep.', 7),
  ('Grip Strength', 'grip-strength', 'strength-stability', 'kg', NULL, 'Maximal hand grip strength from dynamometer assessment.', 90),
  ('Dead Hang Time', 'dead-hang-time', 'strength-stability', 'seconds', NULL, 'Maximum dead-hang duration from overhead bar.', 90),
  ('Farmer Carry Distance', 'farmer-carry-distance', 'strength-stability', 'm', NULL, 'Maximum or test-standardized farmer carry distance.', 90),
  ('Sit-to-Stand Repetitions', 'sit-to-stand-reps', 'strength-stability', 'count', NULL, 'Repetitions in sit-to-stand functional strength test.', 90),
  ('Single-leg Balance Time', 'single-leg-balance-seconds', 'strength-stability', 'seconds', NULL, 'Single-leg static balance duration.', 90)
ON CONFLICT(slug) DO UPDATE SET
  name = excluded.name,
  category = excluded.category,
  default_unit = excluded.default_unit,
  loinc_code = excluded.loinc_code,
  description = excluded.description,
  retest_interval_days = excluded.retest_interval_days;

INSERT INTO reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 20, 85, 35, 55, 'mL/kg/min', 'Global preventive guidance'
FROM biomarker_types WHERE slug = 'vo2-max'
  AND NOT EXISTS (SELECT 1 FROM reference_ranges rr WHERE rr.biomarker_type_id = biomarker_types.id AND rr.sex = 'all' AND rr.unit = 'mL/kg/min');

INSERT INTO reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 40, 100, 50, 65, 'bpm', 'Global preventive guidance'
FROM biomarker_types WHERE slug = 'resting-heart-rate'
  AND NOT EXISTS (SELECT 1 FROM reference_ranges rr WHERE rr.biomarker_type_id = biomarker_types.id AND rr.sex = 'all' AND rr.unit = 'bpm');

INSERT INTO reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 15, 150, 40, 90, 'ms', 'Global preventive guidance'
FROM biomarker_types WHERE slug = 'hrv-rmssd'
  AND NOT EXISTS (SELECT 1 FROM reference_ranges rr WHERE rr.biomarker_type_id = biomarker_types.id AND rr.sex = 'all' AND rr.unit = 'ms');

INSERT INTO reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 4, 12, 7, 9, 'hours', 'Global preventive guidance'
FROM biomarker_types WHERE slug = 'total-sleep-hours'
  AND NOT EXISTS (SELECT 1 FROM reference_ranges rr WHERE rr.biomarker_type_id = biomarker_types.id AND rr.sex = 'all' AND rr.unit = 'hours');

INSERT INTO reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 70, 100, 85, 95, '%', 'Global preventive guidance'
FROM biomarker_types WHERE slug = 'sleep-efficiency'
  AND NOT EXISTS (SELECT 1 FROM reference_ranges rr WHERE rr.biomarker_type_id = biomarker_types.id AND rr.sex = 'all' AND rr.unit = '%');

INSERT INTO reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 10, 35, 18, 27, '%', 'Global preventive guidance'
FROM biomarker_types WHERE slug = 'rem-sleep-percentage'
  AND NOT EXISTS (SELECT 1 FROM reference_ranges rr WHERE rr.biomarker_type_id = biomarker_types.id AND rr.sex = 'all' AND rr.unit = '%');

INSERT INTO reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 5, 30, 13, 23, '%', 'Global preventive guidance'
FROM biomarker_types WHERE slug = 'deep-sleep-percentage'
  AND NOT EXISTS (SELECT 1 FROM reference_ranges rr WHERE rr.biomarker_type_id = biomarker_types.id AND rr.sex = 'all' AND rr.unit = '%');

INSERT INTO reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 10, 20, 12, 17, 'breaths/min', 'Global preventive guidance'
FROM biomarker_types WHERE slug = 'sleep-respiratory-rate'
  AND NOT EXISTS (SELECT 1 FROM reference_ranges rr WHERE rr.biomarker_type_id = biomarker_types.id AND rr.sex = 'all' AND rr.unit = 'breaths/min');

INSERT INTO reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'male', 20, 80, 35, 60, 'kg', 'Global preventive guidance'
FROM biomarker_types WHERE slug = 'grip-strength'
  AND NOT EXISTS (SELECT 1 FROM reference_ranges rr WHERE rr.biomarker_type_id = biomarker_types.id AND rr.sex = 'male' AND rr.unit = 'kg');

INSERT INTO reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'female', 10, 55, 22, 40, 'kg', 'Global preventive guidance'
FROM biomarker_types WHERE slug = 'grip-strength'
  AND NOT EXISTS (SELECT 1 FROM reference_ranges rr WHERE rr.biomarker_type_id = biomarker_types.id AND rr.sex = 'female' AND rr.unit = 'kg');
