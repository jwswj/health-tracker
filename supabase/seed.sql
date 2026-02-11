-- Seed biomarker types and reference ranges
-- Australian SI units, RCPA conventional + Everlab optimal ranges

-- ============================================
-- HEART HEALTH
-- ============================================
INSERT INTO public.biomarker_types (name, slug, category, default_unit, loinc_code, description, retest_interval_days) VALUES
('Total Cholesterol', 'total-cholesterol', 'heart-health', 'mmol/L', '2093-3', 'Total blood cholesterol level', 365),
('HDL Cholesterol', 'hdl-cholesterol', 'heart-health', 'mmol/L', '2085-9', 'High-density lipoprotein (good) cholesterol', 365),
('LDL Cholesterol', 'ldl-cholesterol', 'heart-health', 'mmol/L', '2089-1', 'Low-density lipoprotein (bad) cholesterol', 365),
('Serum Triglycerides', 'triglycerides', 'heart-health', 'mmol/L', '2571-8', 'Blood triglyceride level', 365),
('Non HDL Cholesterol', 'non-hdl-cholesterol', 'heart-health', 'mmol/L', '43396-1', 'Total cholesterol minus HDL', 365),
('TC/HDL Ratio', 'tc-hdl-ratio', 'heart-health', '', '9830-1', 'Total cholesterol to HDL ratio', 365);

-- ADVANCED HEART
INSERT INTO public.biomarker_types (name, slug, category, default_unit, loinc_code, description, retest_interval_days) VALUES
('High-sensitivity CRP', 'hs-crp', 'advanced-heart', 'mg/L', '30522-7', 'High-sensitivity C-reactive protein for cardiac risk', 365),
('High-sensitivity Troponin T', 'troponin-t-sensitive', 'advanced-heart', 'ng/L', '67151-1', 'High-sensitivity cardiac troponin T', 365);

-- METABOLIC HEALTH
INSERT INTO public.biomarker_types (name, slug, category, default_unit, loinc_code, description, retest_interval_days) VALUES
('Fasting Glucose', 'fasting-glucose', 'metabolic-health', 'mmol/L', '1558-6', 'Fasting blood glucose level', 180),
('HbA1c', 'hba1c', 'metabolic-health', '%', '4548-4', 'Glycated haemoglobin (3-month glucose average)', 180),
('Fasting Insulin', 'fasting-insulin', 'metabolic-health', 'mIU/L', '1979-4', 'Fasting insulin level', 180);

-- LIVER HEALTH
INSERT INTO public.biomarker_types (name, slug, category, default_unit, loinc_code, description, retest_interval_days) VALUES
('AST', 'ast', 'liver-health', 'IU/L', '1920-8', 'Aspartate transaminase (liver enzyme)', 365),
('ALT', 'alt', 'liver-health', 'IU/L', '1742-6', 'Alanine aminotransferase (liver enzyme)', 365),
('ALP', 'alp', 'liver-health', 'IU/L', '6768-6', 'Alkaline phosphatase', 365),
('GGT', 'ggt', 'liver-health', 'IU/L', '2324-2', 'Gamma-glutamyl transferase', 365),
('Bilirubin', 'bilirubin', 'liver-health', 'µmol/L', '1975-2', 'Total bilirubin', 365),
('Albumin', 'albumin', 'liver-health', 'g/L', '1751-7', 'Serum albumin', 365),
('Globulin', 'globulin', 'liver-health', 'g/L', '10834-0', 'Serum globulin', 365),
('Total Protein', 'total-protein', 'liver-health', 'g/L', '2885-2', 'Serum total protein', 365);

-- KIDNEY FUNCTION
INSERT INTO public.biomarker_types (name, slug, category, default_unit, loinc_code, description, retest_interval_days) VALUES
('Creatinine', 'creatinine', 'kidney-function', 'µmol/L', '2160-0', 'Serum creatinine', 365),
('eGFR', 'egfr', 'kidney-function', 'mL/min/1.73m²', '33914-3', 'Estimated glomerular filtration rate', 365),
('Urea', 'urea', 'kidney-function', 'mmol/L', '3094-0', 'Blood urea nitrogen', 365);

-- THYROID FUNCTION
INSERT INTO public.biomarker_types (name, slug, category, default_unit, loinc_code, description, retest_interval_days) VALUES
('TSH', 'tsh', 'thyroid-function', 'mIU/L', '3016-3', 'Thyroid-stimulating hormone', 365),
('Free T3', 'free-t3', 'thyroid-function', 'pmol/L', '3051-0', 'Free triiodothyronine', 365),
('Free T4', 'free-t4', 'thyroid-function', 'pmol/L', '3024-7', 'Free thyroxine', 365);

-- IRON LEVELS
INSERT INTO public.biomarker_types (name, slug, category, default_unit, loinc_code, description, retest_interval_days) VALUES
('Serum Iron', 'serum-iron', 'iron-levels', 'µmol/L', '2498-4', 'Serum iron level', 180),
('Ferritin', 'ferritin', 'iron-levels', 'ng/mL', '2276-4', 'Serum ferritin (iron stores)', 180),
('Transferrin', 'transferrin', 'iron-levels', 'g/L', '3034-6', 'Serum transferrin', 180),
('Transferrin Saturation', 'transferrin-saturation', 'iron-levels', '%', '2502-3', 'Iron saturation of transferrin', 180);

-- WHITE BLOOD CELLS
INSERT INTO public.biomarker_types (name, slug, category, default_unit, loinc_code, description, retest_interval_days) VALUES
('Total White Cell Count', 'wbc', 'white-blood-cells', '×10⁹/L', '6690-2', 'Total white blood cell count', 365),
('Neutrophils', 'neutrophils', 'white-blood-cells', '×10⁹/L', '751-8', 'Neutrophil count', 365),
('Lymphocytes', 'lymphocytes', 'white-blood-cells', '×10⁹/L', '731-0', 'Lymphocyte count', 365),
('Monocytes', 'monocytes', 'white-blood-cells', '×10⁹/L', '742-7', 'Monocyte count', 365),
('Eosinophils', 'eosinophils', 'white-blood-cells', '×10⁹/L', '711-2', 'Eosinophil count', 365),
('Basophils', 'basophils', 'white-blood-cells', '×10⁹/L', '704-7', 'Basophil count', 365);

-- RED BLOOD CELLS
INSERT INTO public.biomarker_types (name, slug, category, default_unit, loinc_code, description, retest_interval_days) VALUES
('Haemoglobin', 'haemoglobin', 'red-blood-cells', 'g/L', '718-7', 'Blood haemoglobin concentration', 365),
('Haematocrit', 'haematocrit', 'red-blood-cells', 'L/L', '4544-3', 'Haematocrit (packed cell volume)', 365),
('Red Cell Count', 'rbc', 'red-blood-cells', '×10¹²/L', '789-8', 'Red blood cell count', 365),
('MCV', 'mcv', 'red-blood-cells', 'fL', '787-2', 'Mean corpuscular volume', 365),
('MCH', 'mch', 'red-blood-cells', 'pg', '785-6', 'Mean corpuscular haemoglobin', 365),
('MCHC', 'mchc', 'red-blood-cells', 'g/L', '786-4', 'Mean corpuscular haemoglobin concentration', 365),
('RDW', 'rdw', 'red-blood-cells', '%', '788-0', 'Red cell distribution width', 365);

-- BLOOD CLOTTING
INSERT INTO public.biomarker_types (name, slug, category, default_unit, loinc_code, description, retest_interval_days) VALUES
('Platelets', 'platelets', 'blood-clotting', '×10⁹/L', '777-3', 'Platelet count', 365);

-- ELECTROLYTES
INSERT INTO public.biomarker_types (name, slug, category, default_unit, loinc_code, description, retest_interval_days) VALUES
('Sodium', 'sodium', 'electrolytes', 'mmol/L', '2951-2', 'Serum sodium', 365),
('Potassium', 'potassium', 'electrolytes', 'mmol/L', '2823-3', 'Serum potassium', 365),
('Bicarbonate', 'bicarbonate', 'electrolytes', 'mmol/L', '1963-8', 'Serum bicarbonate', 365),
('Chloride', 'chloride', 'electrolytes', 'mmol/L', '2075-0', 'Serum chloride', 365),
('Anion Gap', 'anion-gap', 'electrolytes', 'mmol/L', '33037-3', 'Calculated electrolyte gap', 365);

-- HORMONAL
INSERT INTO public.biomarker_types (name, slug, category, default_unit, loinc_code, description, retest_interval_days) VALUES
('Testosterone', 'testosterone', 'hormonal', 'nmol/L', '2986-8', 'Total testosterone', 365),
('Oestradiol', 'oestradiol', 'hormonal', 'pmol/L', '2243-4', 'Oestradiol (E2)', 365),
('DHEA-S', 'dhea-s', 'hormonal', 'µmol/L', '2191-5', 'Dehydroepiandrosterone sulfate', 365),
('Cortisol', 'cortisol', 'hormonal', 'nmol/L', '2143-6', 'Morning cortisol', 365);

-- INFLAMMATION
INSERT INTO public.biomarker_types (name, slug, category, default_unit, loinc_code, description, retest_interval_days) VALUES
('CRP', 'crp', 'inflammation', 'mg/L', '1988-5', 'C-reactive protein', 180),
('ESR', 'esr', 'inflammation', 'mm/hr', '4537-7', 'Erythrocyte sedimentation rate', 180),
('ANA', 'ana', 'inflammation', '', '8061-4', 'Antinuclear antibody screen', 365);

-- VITAMINS
INSERT INTO public.biomarker_types (name, slug, category, default_unit, loinc_code, description, retest_interval_days) VALUES
('Vitamin D', 'vitamin-d', 'vitamins', 'nmol/L', '1989-3', '25-hydroxyvitamin D', 365),
('Vitamin B12', 'vitamin-b12', 'vitamins', 'pmol/L', '2132-9', 'Serum vitamin B12', 365),
('Folate', 'folate', 'vitamins', 'nmol/L', '2284-8', 'Serum folate', 365);


-- ============================================
-- REFERENCE RANGES (Australian SI units)
-- Conventional: RCPA / Australian pathology labs
-- Optimal: Everlab / evidence-based longevity ranges
-- ============================================

-- Heart Health
INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 3.5, 5.5, 3.5, 5.0, 'mmol/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'total-cholesterol';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'male', 1.0, NULL, 1.5, NULL, 'mmol/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'hdl-cholesterol';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'female', 1.2, NULL, 1.7, NULL, 'mmol/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'hdl-cholesterol';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', NULL, 3.4, NULL, 2.6, 'mmol/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'ldl-cholesterol';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', NULL, 2.0, NULL, 1.0, 'mmol/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'triglycerides';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', NULL, 4.0, NULL, 3.4, 'mmol/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'non-hdl-cholesterol';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', NULL, 5.0, NULL, 3.5, '', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'tc-hdl-ratio';

-- Advanced Heart
INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', NULL, 5.0, NULL, 1.0, 'mg/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'hs-crp';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', NULL, 14, NULL, 5, 'ng/L', 'RCPA' FROM public.biomarker_types WHERE slug = 'troponin-t-sensitive';

-- Metabolic Health
INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 3.0, 5.4, 3.9, 4.9, 'mmol/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'fasting-glucose';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', NULL, 6.0, NULL, 5.4, '%', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'hba1c';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 2.0, 25.0, 2.0, 10.0, 'mIU/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'fasting-insulin';

-- Liver Health
INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'male', 10, 40, 10, 30, 'IU/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'ast';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'female', 10, 35, 10, 25, 'IU/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'ast';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'male', 10, 50, 10, 30, 'IU/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'alt';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'female', 10, 35, 10, 25, 'IU/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'alt';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'male', 30, 110, 40, 90, 'IU/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'alp';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'female', 30, 110, 35, 85, 'IU/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'alp';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'male', NULL, 60, NULL, 30, 'IU/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'ggt';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'female', NULL, 35, NULL, 25, 'IU/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'ggt';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 4, 20, 5, 17, 'µmol/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'bilirubin';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 35, 50, 40, 50, 'g/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'albumin';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 25, 40, 25, 35, 'g/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'globulin';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 60, 80, 65, 75, 'g/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'total-protein';

-- Kidney Function
INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'male', 60, 110, 70, 100, 'µmol/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'creatinine';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'female', 45, 90, 50, 80, 'µmol/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'creatinine';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 60, NULL, 90, NULL, 'mL/min/1.73m²', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'egfr';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 2.5, 7.8, 3.0, 7.0, 'mmol/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'urea';

-- Thyroid Function
INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 0.4, 4.0, 0.5, 2.5, 'mIU/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'tsh';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 3.5, 6.5, 4.5, 6.0, 'pmol/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'free-t3';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 10, 22, 13, 18, 'pmol/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'free-t4';

-- Iron Levels
INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'male', 10, 30, 14, 25, 'µmol/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'serum-iron';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'female', 8, 30, 10, 25, 'µmol/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'serum-iron';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'male', 30, 300, 50, 200, 'ng/mL', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'ferritin';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'female', 15, 200, 30, 150, 'ng/mL', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'ferritin';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 2.0, 3.6, 2.2, 3.2, 'g/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'transferrin';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 15, 50, 20, 45, '%', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'transferrin-saturation';

-- White Blood Cells
INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 4.0, 11.0, 4.5, 8.0, '×10⁹/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'wbc';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 2.0, 7.5, 2.0, 5.5, '×10⁹/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'neutrophils';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 1.0, 4.0, 1.5, 3.5, '×10⁹/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'lymphocytes';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 0.2, 0.8, 0.2, 0.6, '×10⁹/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'monocytes';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 0.0, 0.5, 0.0, 0.3, '×10⁹/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'eosinophils';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 0.0, 0.1, 0.0, 0.1, '×10⁹/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'basophils';

-- Red Blood Cells
INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'male', 130, 175, 140, 165, 'g/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'haemoglobin';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'female', 115, 160, 125, 150, 'g/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'haemoglobin';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'male', 0.38, 0.52, 0.40, 0.50, 'L/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'haematocrit';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'female', 0.36, 0.46, 0.37, 0.44, 'L/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'haematocrit';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'male', 4.5, 6.5, 4.5, 5.5, '×10¹²/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'rbc';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'female', 3.8, 5.8, 4.0, 5.0, '×10¹²/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'rbc';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 80, 100, 82, 96, 'fL', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'mcv';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 27, 33, 28, 32, 'pg', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'mch';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 310, 360, 320, 355, 'g/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'mchc';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 11.0, 15.0, 11.5, 14.0, '%', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'rdw';

-- Blood Clotting
INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 150, 400, 175, 350, '×10⁹/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'platelets';

-- Electrolytes
INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 135, 145, 137, 143, 'mmol/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'sodium';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 3.5, 5.2, 3.8, 4.8, 'mmol/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'potassium';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 22, 32, 23, 29, 'mmol/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'bicarbonate';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 95, 110, 99, 107, 'mmol/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'chloride';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 8, 16, 10, 14, 'mmol/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'anion-gap';

-- Hormonal
INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'male', 8.0, 30.0, 15.0, 25.0, 'nmol/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'testosterone';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'female', 0.5, 2.6, 0.7, 2.0, 'nmol/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'testosterone';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'male', NULL, 150, NULL, 110, 'pmol/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'oestradiol';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'male', 4.3, 12.2, 5.0, 10.0, 'µmol/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'dhea-s';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'female', 1.8, 7.7, 2.5, 6.0, 'µmol/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'dhea-s';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 140, 690, 200, 500, 'nmol/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'cortisol';

-- Inflammation
INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', NULL, 5.0, NULL, 1.0, 'mg/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'crp';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'male', NULL, 10, NULL, 5, 'mm/hr', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'esr';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'female', NULL, 20, NULL, 10, 'mm/hr', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'esr';

-- Vitamins
INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 50, NULL, 75, 150, 'nmol/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'vitamin-d';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 150, NULL, 300, 600, 'pmol/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'vitamin-b12';

INSERT INTO public.reference_ranges (biomarker_type_id, sex, conventional_low, conventional_high, optimal_low, optimal_high, unit, source)
SELECT id, 'all', 7, NULL, 15, 40, 'nmol/L', 'RCPA + Everlab' FROM public.biomarker_types WHERE slug = 'folate';
