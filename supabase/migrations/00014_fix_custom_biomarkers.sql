-- Fix misclassified biomarkers caused by:
-- 1. "S " prefix (Serum abbreviation) not being recognised by the mapper
-- 2. Missing biomarker types for anion-gap, troponin-t-sensitive, ana

-- ============================================
-- Step 1: Add missing biomarker types (upsert so existing custom entries get fixed)
-- ============================================

INSERT INTO public.biomarker_types (name, slug, category, default_unit, loinc_code, description, retest_interval_days) VALUES
  ('Anion Gap', 'anion-gap', 'electrolytes', 'mmol/L', '33037-3', 'Calculated electrolyte gap', 365),
  ('High-sensitivity Troponin T', 'troponin-t-sensitive', 'advanced-heart', 'ng/L', '67151-1', 'High-sensitivity cardiac troponin T', 365),
  ('ANA', 'ana', 'inflammation', '', '8061-4', 'Antinuclear antibody screen', 365)
ON CONFLICT (slug) DO UPDATE SET
  category = EXCLUDED.category,
  name = EXCLUDED.name,
  default_unit = EXCLUDED.default_unit,
  loinc_code = EXCLUDED.loinc_code,
  description = EXCLUDED.description;

-- ============================================
-- Step 2: Add reference ranges for new types (skip if already exist)
-- ============================================

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 8, 16, 10, 14, 'mmol/L', 'RCPA + Everlab'
FROM public.biomarker_types WHERE slug = 'anion-gap'
AND NOT EXISTS (
  SELECT 1 FROM public.reference_ranges rr
  JOIN public.biomarker_types bt ON bt.id = rr.biomarker_type_id
  WHERE bt.slug = 'anion-gap'
);

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', NULL, 14, NULL, 5, 'ng/L', 'RCPA'
FROM public.biomarker_types WHERE slug = 'troponin-t-sensitive'
AND NOT EXISTS (
  SELECT 1 FROM public.reference_ranges rr
  JOIN public.biomarker_types bt ON bt.id = rr.biomarker_type_id
  WHERE bt.slug = 'troponin-t-sensitive'
);

-- ============================================
-- Step 3: Migrate readings from "s-*" custom types to canonical types
-- ============================================

-- Update readings to point to the correct canonical biomarker type
WITH slug_mapping(custom_slug, canonical_slug) AS (VALUES
  ('s-bicarbonate', 'bicarbonate'),
  ('s-bilirubin', 'bilirubin'),
  ('s-alkaline-phosphatase', 'alp'),
  ('s-gamma-gt', 'ggt'),
  ('s-total-protein', 'total-protein'),
  ('s-sodium', 'sodium'),
  ('s-globulin', 'globulin'),
  ('s-albumin', 'albumin'),
  ('s-urea', 'urea'),
  ('s-alt', 'alt'),
  ('s-creatinine', 'creatinine'),
  ('s-ast', 'ast'),
  ('s-potassium', 'potassium'),
  ('s-chloride', 'chloride')
)
UPDATE public.biomarker_readings r
SET biomarker_type_id = canonical.id
FROM slug_mapping m
JOIN public.biomarker_types custom_type ON custom_type.slug = m.custom_slug
JOIN public.biomarker_types canonical ON canonical.slug = m.canonical_slug
WHERE r.biomarker_type_id = custom_type.id;

-- ============================================
-- Step 4: Delete orphaned "s-*" custom types (only if no readings remain)
-- ============================================

DELETE FROM public.biomarker_types
WHERE slug IN (
  's-bicarbonate', 's-bilirubin', 's-alkaline-phosphatase', 's-gamma-gt',
  's-total-protein', 's-sodium', 's-globulin', 's-albumin', 's-urea',
  's-alt', 's-creatinine', 's-ast', 's-potassium', 's-chloride'
)
AND category = 'custom'
AND NOT EXISTS (
  SELECT 1 FROM public.biomarker_readings
  WHERE biomarker_type_id = biomarker_types.id
);
