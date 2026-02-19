-- Fix custom slugs created from common pathology panel abbreviations.
-- Examples: LDL-C, HDL-C, NON HDL-C, TOTAL CHOL, CHOL/HDL, TRIGLYCERIDE, EGFR(ML/MIN)

-- ============================================
-- Step 1: Ensure canonical biomarker types exist
-- ============================================
INSERT INTO public.biomarker_types (name, slug, category, default_unit, loinc_code, description, retest_interval_days) VALUES
  ('Total Cholesterol', 'total-cholesterol', 'heart-health', 'mmol/L', '2093-3', 'Total blood cholesterol level', 365),
  ('HDL Cholesterol', 'hdl-cholesterol', 'heart-health', 'mmol/L', '2085-9', 'High-density lipoprotein (good) cholesterol', 365),
  ('LDL Cholesterol', 'ldl-cholesterol', 'heart-health', 'mmol/L', '2089-1', 'Low-density lipoprotein (bad) cholesterol', 365),
  ('Serum Triglycerides', 'triglycerides', 'heart-health', 'mmol/L', '2571-8', 'Blood triglyceride level', 365),
  ('Non HDL Cholesterol', 'non-hdl-cholesterol', 'heart-health', 'mmol/L', '43396-1', 'Total cholesterol minus HDL', 365),
  ('TC/HDL Ratio', 'tc-hdl-ratio', 'heart-health', '', '9830-1', 'Total cholesterol to HDL ratio', 365),
  ('eGFR', 'egfr', 'kidney-function', 'mL/min/1.73m²', '33914-3', 'Estimated glomerular filtration rate', 365)
ON CONFLICT (slug) DO UPDATE SET
  category = EXCLUDED.category,
  name = EXCLUDED.name,
  default_unit = EXCLUDED.default_unit,
  loinc_code = EXCLUDED.loinc_code,
  description = EXCLUDED.description;

-- ============================================
-- Step 2: Migrate readings from custom slugs to canonical types
-- ============================================
WITH slug_mapping(custom_slug, canonical_slug) AS (VALUES
  ('ldl-c', 'ldl-cholesterol'),
  ('hdl-c', 'hdl-cholesterol'),
  ('non-hdl-c', 'non-hdl-cholesterol'),
  ('total-chol', 'total-cholesterol'),
  ('chol-hdl', 'tc-hdl-ratio'),
  ('chol-hdl-ratio', 'tc-hdl-ratio'),
  ('triglyceride', 'triglycerides'),
  ('egfr-ml-min', 'egfr'),
  ('egfr-ml-min-1-73m2', 'egfr')
)
UPDATE public.biomarker_readings r
SET biomarker_type_id = canonical.id
FROM slug_mapping m
JOIN public.biomarker_types custom_type ON custom_type.slug = m.custom_slug
JOIN public.biomarker_types canonical ON canonical.slug = m.canonical_slug
WHERE r.biomarker_type_id = custom_type.id;

-- ============================================
-- Step 3: Delete orphaned custom types after migration
-- ============================================
DELETE FROM public.biomarker_types
WHERE slug IN (
  'ldl-c',
  'hdl-c',
  'non-hdl-c',
  'total-chol',
  'chol-hdl',
  'chol-hdl-ratio',
  'triglyceride',
  'egfr-ml-min',
  'egfr-ml-min-1-73m2'
)
AND category = 'custom'
AND NOT EXISTS (
  SELECT 1 FROM public.biomarker_readings
  WHERE biomarker_type_id = biomarker_types.id
);
