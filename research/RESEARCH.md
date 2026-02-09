# Health Tracker - Research Summary

## 1. Competitive Landscape

### Everlab (everlab.com.au) - Primary Reference
- **Australian AI-powered preventative health/longevity clinic** ($15M total raised, $10M seed July 2025 led by Left Lane Capital)
- **Data capture model**: Concierge/manual - staff contacts your previous healthcare providers with consent, collects 20+ years of records. New tests flow from 1,850+ partner diagnostic facilities.
- **New product: "Olivia"** (oliviahealth.ai) - AI health concierge app that connects to 1,000+ health systems via EHR integration, syncs wearable data, accepts manual uploads of up to 20 files at once (lab results, visit summaries, imaging reports, DICOM images). Reduces clinician review from ~10 hours to <10 minutes.
- **Tracks 100+ biomarkers across 50+ medical categories**, 65+ blood biomarkers across 12 categories, screens for 800+ conditions
- **UI approach**: Capacitor-based cross-platform app (iOS, Android, web). Uses atomic design system with modals/overlays for detail views ("flyover UI" - what we want to avoid)
- **Display features**: Biomarker wheel (radar chart), trend line charts, AI-translated visuals, color-coded status (Optimal/Suboptimal/Out of range), personalized reference ranges based on age/gender/ethnicity
- **Re-testing**: 6-month cadence with doctor-led trend analysis

### InsideTracker
- **PDF/PNG/JPEG upload** of existing lab results with automated scanning
- Also provides its own blood test kits
- Manual entry fallback + data team review (3-5 business days)
- Up to 30 data uploads per year on subscription
- Personalized "optimal zones" beyond standard lab ranges

### Function Health
- **Most comprehensive consumer blood testing**: 160+ lab tests (100+ initial, 60+ at 6-month retest)
- Lab partner: **Quest Diagnostics** (2,000+ US locations)
- Add-ons: Galleri cancer screening, MRI scans ($499+), CT scans
- Results: some in days, full set 3-4 weeks, clinician review 1-2 weeks
- Starting at $365/year

### Levels (CGM)
- Continuous glucose monitoring focus
- Real-time data from wearable CGM devices
- Metabolic health scoring

### SiPhox Health
- At-home blood testing with needleless EasyDraw kit, 50+ biomarkers
- **"Sai" AI tool**: Free AI-powered lab test analyzer that parses PDFs, photos, and screenshots from any provider; 60-second analysis
- Dashboard integrates Apple Watch, Oura Ring, Fitbit data
- Building a silicon photonic chip-based blood test device (research stage)

### Gyroscope
- **"Health OS"** aggregating food, fasting, mood, meditation, exercise, sleep, glucose, productivity
- Integrates: Apple Watch, Oura, Whoop, Garmin, Fitbit, Dexcom, Eight Sleep, wifi scales, and thousands more
- V8 (2025): AI coaching (OpenAI partnership), Health Camera for body composition, blood test integration
- Offers discounted blood tests for premium members (insulin, ApoB, CRP, Vitamin D)

### Fasten Health (Open Source)
- **Self-hosted personal/family electronic medical record aggregator**
- Integrates with 100,000s of insurances/hospitals/clinics
- Relevant open-source reference: https://github.com/fastenhealth/fasten-onprem

---

## 2. Health Data Standards

### FHIR (Fast Healthcare Interoperability Resources)
- Modern REST-based standard replacing HL7 v2
- Resources: AllergyIntolerance, Condition, DiagnosticReport, Immunization, MedicationRequest, Observation, Procedure, Coverage
- Apple HealthKit supports FHIR clinical records on-device
- **HealthKitOnFHIR** (Stanford): Swift library converting HealthKit data to FHIR (https://github.com/StanfordBDHG/HealthKitOnFHIR)

### LOINC (Logical Observation Identifiers Names and Codes)
- Standard codes for lab tests and clinical observations
- Essential for mapping biomarker results from different labs to a unified system
- Use LOINC codes as the canonical identifier for each biomarker type

### SNOMED CT
- ~370,934 clinical concepts covering findings, symptoms, diagnoses, procedures, substances
- Useful for categorizing conditions and clinical findings

### C-CDA (Consolidated Clinical Document Architecture)
- XML-based format for health information exchange
- Default export format from US EHRs since 2014
- Being phased out in favor of FHIR but still widely available

---

## 3. Document Processing Strategy

### PDF Lab Reports (Primary Input)
Best approach: **LLM-based extraction** with structured output

| Tool | Accuracy | Cost | Notes |
|------|----------|------|-------|
| **Mistral OCR 3** | ~94.9% overall, 96.6% on tables | $2/1000 pages | Best-in-class for structured documents |
| **Claude API** (PDF vision) | Excellent reasoning over layout | Per-token | Best for understanding context + extracting structured data |
| **Google Document AI** | 83.4% | Pay per page | Good but lower accuracy on medical docs |

**Recommended pipeline**:
1. Upload PDF to Supabase Storage
2. Send to Claude API with structured extraction prompt (biomarker name, value, unit, reference range, date)
3. Map extracted biomarkers to LOINC codes via lookup table
4. Store structured results in Postgres
5. Human review step for confidence < threshold

### DICOM (MRI/CT from CDs)
- **Cornerstone3D** (https://cornerstonejs.org/) - Full-featured medical imaging in browser
- **DWV** (npm: `dwv`) - Lightweight zero-footprint DICOM viewer, framework-agnostic
- **OHIF Viewer** - Open-source web medical imaging platform built on Cornerstone3D
- DICOM files contain rich metadata (patient info, study details, series info, acquisition parameters)
- Store DICOM files in Supabase Storage, extract metadata for indexing

### Apple Health Data
Two approaches:
1. **XML Export** (web-friendly): User exports from iPhone Health app -> uploads ZIP -> server parses XML
   - Export contains `export.xml` with `<Record>` elements
   - Attributes: `type`, `sourceName`, `unit`, `value`, `creationDate`, `startDate`, `endDate`
   - Types: `HKQuantityTypeIdentifierStepCount`, `HKQuantityTypeIdentifierHeartRate`, `HKQuantityTypeIdentifierBodyMass`, etc.
   - Categories: steps, heart rate, sleep, blood oxygen, body measurements, workouts, nutrition

2. **HealthKit API** (requires iOS companion app): Direct HealthKit access via native code
   - More real-time but requires building an iOS app
   - Libraries: `react-native-health`, `react-native-healthkit`

**For MVP**: XML export approach (no iOS app needed). User exports from Health app, uploads to web app.

---

## 4. Data Wearable APIs (Future)

| Platform | What It Does | Pricing |
|----------|-------------|---------|
| **Terra API** | Unified API for 300+ wearables (Garmin, Fitbit, Apple, Oura, WHOOP, etc.) | Per-user pricing |
| **Vital** | Universal API for wearables + lab ordering (Quest, LabCorp) | Per-user pricing |
| **Sahha** | Health scores + biomarkers from smartphone/wearable data | Per-user pricing |

These could be phase 2 integrations for live wearable sync.

---

## 5. Biomarker Categories & Reference Ranges

### Standard Categories (from Everlab + industry research)

| Category | Example Biomarkers | Re-test Frequency |
|----------|-------------------|-------------------|
| **Heart Health** | Total Cholesterol, LDL, HDL, Triglycerides, ApoB, Lp(a), TC/HDL ratio | 6-12 months |
| **Advanced Heart** | hs-CRP | 6-12 months |
| **Metabolic Health** | Fasting Glucose, HbA1c, Fasting Insulin | 3-6 months |
| **Liver Health** | AST, ALT, ALP, GGT, Bilirubin, Albumin, Globulin, Total Protein | 6-12 months |
| **Kidney Function** | Creatinine, eGFR, Urea | 6-12 months |
| **Thyroid Function** | TSH, Free T3, Free T4 | 6-12 months |
| **Iron Levels** | Serum Iron, Ferritin, Transferrin, Transferrin Saturation | 3-6 months |
| **White Blood Cells** | WBC, Neutrophils, Lymphocytes, Monocytes, Eosinophils, Basophils | 12 months |
| **Red Blood Cells** | Haemoglobin, Haematocrit, RBC, MCV, MCH, MCHC, RDW | 12 months |
| **Blood Clotting** | Platelets | 12 months |
| **Electrolytes** | Sodium, Potassium, Bicarbonate, Chloride | 6-12 months |
| **Hormonal** | Testosterone, Oestradiol, DHEA-S, Cortisol | 6-12 months |
| **Inflammation** | CRP, ESR | 3-6 months |
| **Vitamins** | Vitamin D, B12, Folate | 6-12 months |

### Three-Tier Classification System
- **Optimal**: Within evidence-based optimal ranges (not just lab "normal")
- **Suboptimal**: Within lab normal but outside optimal
- **Out of Range**: Outside lab reference range

---

## 6. UI Design Decisions

### What to Avoid ("Flyover UI")
From the Everlab screenshots, these are the patterns the user dislikes:
- **Modal overlays** for biomarker detail (Haemoglobin MCH screenshot shows a slide-over panel with X close button)
- **Slide-over panels** for lab report details (SE-IRON STUDIES screenshot shows a flyover panel)
- These obscure the main content, lose context, and make comparison difficult

### Better Alternatives
1. **Dedicated detail pages**: Full-page view for each biomarker with URL routing (`/biomarkers/hdl-cholesterol`) - enables deep-linking, back-button navigation, full screen
2. **Inline expansion**: Expand biomarker rows in-place to show trend chart + details while keeping surrounding biomarkers visible
3. **Master-detail split view** (desktop): List on left, details on right
4. **Dashboard drill-down**: Category cards -> category page -> biomarker detail page

### Reference: awesome-biomarkers
https://github.com/markwk/awesome-biomarkers - Curated list of biomarker resources, blood tests, and health indicators

---

## 7. Recommended Tech Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Runtime** | mise | Tool version management |
| **Framework** | Next.js 15 (App Router) | Full-stack React framework |
| **Language** | TypeScript | Type safety |
| **Testing** | Vitest | Unit/integration testing |
| **Auth** | Supabase Auth | Multi-user authentication |
| **Database** | Supabase (PostgreSQL) | Structured data storage |
| **File Storage** | Supabase Storage | PDFs, DICOM files, Apple Health exports |
| **UI** | Tailwind CSS + shadcn/ui | Component library (no flyover patterns) |
| **Charts** | Recharts or Tremor | Time-series biomarker visualization |
| **PDF Processing** | Claude API (vision) | Extract structured data from lab PDFs |
| **DICOM Viewing** | Cornerstone3D or DWV | Browser-based medical image viewing |
| **Apple Health** | Custom XML parser | Parse Apple Health export.xml |

---

## 8. Key Open Source References

- **Fasten Health**: https://github.com/fastenhealth/fasten-onprem (self-hosted family health record aggregator)
- **awesome-biomarkers**: https://github.com/markwk/awesome-biomarkers (biomarker reference data)
- **awesome-healthcare**: https://github.com/kakoni/awesome-healthcare (healthcare software/tools list)
- **Cornerstone3D**: https://cornerstonejs.org/ (DICOM viewing)
- **DWV**: https://github.com/ivmartel/dwv (lightweight DICOM viewer)
- **HealthKitOnFHIR**: https://github.com/StanfordBDHG/HealthKitOnFHIR (HealthKit to FHIR)
