"""Compare Everlab biomarker data with current health-tracker ranges and descriptions."""
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side

# Everlab data from GraphQL API (warningLow=optimalLow, warningHigh=optimalHigh, dangerLow=convLow, dangerHigh=convHigh)
everlab = [
    # [title, wLow, wHigh, dLow, dHigh, unit_from_page]
    ["hs-CRP", None, 1.5, None, 6.1, "mg/L"],
    ["HDL Cholesterol (male)", 1.5, None, 1.0, None, "mmol/L"],
    ["LDL Cholesterol", None, 2.5, None, 3.0, "mmol/L"],
    ["Triglycerides", None, 0.9, None, 1.2, "mmol/L"],
    ["Total Cholesterol", 2.0, 4.0, None, 5.5, "mmol/L"],
    ["Non HDL Cholesterol", None, 2.8, None, 3.9, "mmol/L"],
    ["TC/HDL Ratio", None, None, None, 4.5, ""],
    ["Fasting Glucose", None, 5.4, 3.0, 7.0, "mmol/L"],
    ["AST (male)", None, 35, 5, 40, "IU/L"],
    ["ALT (male)", None, 30, 5, 40, "IU/L"],
    ["Bilirubin", None, None, None, 20, "µmol/L"],
    ["ALP", None, 110, 20, 120, "IU/L"],
    ["GGT (male)", None, None, 5, 50, "IU/L"],
    ["Total Protein", None, None, 60, 80, "g/L"],
    ["Albumin", 37, 45, 32, 48, "g/L"],
    ["Globulin", 25, 35, 23, 39, "g/L"],
    ["TSH", 0.5, 2.5, 0.4, 4.0, "mIU/L"],
    ["WBC", 4.0, None, 3.0, 11.0, "×10⁹/L"],
    ["Neutrophils", None, 7.5, 2.0, 8.25, "×10⁹/L"],
    ["Lymphocytes", 1.5, None, 1.0, 4.0, "×10⁹/L"],
    ["Monocytes", None, None, 0.2, 0.8, "×10⁹/L"],
    ["Eosinophils", None, None, None, 0.4, "×10⁹/L"],
    ["Basophils", None, None, None, 0.1, "×10⁹/L"],
    ["Haemoglobin (male)", 140, None, 130, 180, "g/L"],
    ["Haematocrit (male)", None, None, 0.4, 0.5, "L/L"],
    ["RBC", 4.5, 5.8, 3.8, 6.5, "×10¹²/L"],
    ["MCV", None, 98, 80, 100, "fL"],
    ["MCH", None, None, 27, 32, "pg"],
    ["MCHC", 330, 350, 300, 360, "g/L"],
    ["RDW", None, None, 9, 14.5, "%"],
    ["Serum Iron (male)", 5, 25, 3, 35, "µmol/L"],
    ["Ferritin (male)", 50, None, 30, 336, "ng/mL"],
    ["Transferrin", None, None, 2.0, 3.2, "g/L"],
    ["Transferrin Saturation", None, None, 20, 50, "%"],
    ["Platelets", None, 400, 150, 450, "×10⁹/L"],
    ["Sodium", 136, 145, 135, 146, "mmol/L"],
    ["Potassium", None, 5.0, 3.5, 5.2, "mmol/L"],
    ["Bicarbonate", 23, 28, 20, 32, "mmol/L"],
    ["Chloride", 98, 110, 95, 110, "mmol/L"],
    ["Urea", None, None, 3.0, 10.0, "mmol/L"],
    ["Creatinine (male)", 65, None, 45, 110, "µmol/L"],
    ["eGFR", 59, None, 30, None, "mL/min/1.73m²"],
]

# Current health-tracker ranges (from seed.sql)
current = [
    # [title, conv_low, conv_high, opt_low, opt_high, unit]
    ["hs-CRP", None, 5.0, None, 1.0, "mg/L"],
    ["HDL Cholesterol (male)", 1.0, None, 1.5, None, "mmol/L"],
    ["LDL Cholesterol", None, 3.4, None, 2.6, "mmol/L"],
    ["Triglycerides", None, 2.0, None, 1.0, "mmol/L"],
    ["Total Cholesterol", 3.5, 5.5, 3.5, 5.0, "mmol/L"],
    ["Non HDL Cholesterol", None, 4.0, None, 3.4, "mmol/L"],
    ["TC/HDL Ratio", None, 5.0, None, 3.5, ""],
    ["Fasting Glucose", 3.0, 5.4, 3.9, 4.9, "mmol/L"],
    ["AST (male)", 10, 40, 10, 30, "IU/L"],
    ["ALT (male)", 10, 50, 10, 30, "IU/L"],
    ["Bilirubin", 4, 20, 5, 17, "µmol/L"],
    ["ALP (male)", 30, 110, 40, 90, "IU/L"],
    ["GGT (male)", None, 60, None, 30, "IU/L"],
    ["Total Protein", 60, 80, 65, 75, "g/L"],
    ["Albumin", 35, 50, 40, 50, "g/L"],
    ["Globulin", 25, 40, 25, 35, "g/L"],
    ["TSH", 0.4, 4.0, 0.5, 2.5, "mIU/L"],
    ["WBC", 4.0, 11.0, 4.5, 8.0, "×10⁹/L"],
    ["Neutrophils", 2.0, 7.5, 2.0, 5.5, "×10⁹/L"],
    ["Lymphocytes", 1.0, 4.0, 1.5, 3.5, "×10⁹/L"],
    ["Monocytes", 0.2, 0.8, 0.2, 0.6, "×10⁹/L"],
    ["Eosinophils", 0.0, 0.5, 0.0, 0.3, "×10⁹/L"],
    ["Basophils", 0.0, 0.1, 0.0, 0.1, "×10⁹/L"],
    ["Haemoglobin (male)", 130, 175, 140, 165, "g/L"],
    ["Haematocrit (male)", 0.38, 0.52, 0.40, 0.50, "L/L"],
    ["RBC (male)", 4.5, 6.5, 4.5, 5.5, "×10¹²/L"],
    ["MCV", 80, 100, 82, 96, "fL"],
    ["MCH", 27, 33, 28, 32, "pg"],
    ["MCHC", 310, 360, 320, 355, "g/L"],
    ["RDW", 11.0, 15.0, 11.5, 14.0, "%"],
    ["Serum Iron (male)", 10, 30, 14, 25, "µmol/L"],
    ["Ferritin (male)", 30, 300, 50, 200, "ng/mL"],
    ["Transferrin", 2.0, 3.6, 2.2, 3.2, "g/L"],
    ["Transferrin Saturation", 15, 50, 20, 45, "%"],
    ["Platelets", 150, 400, 175, 350, "×10⁹/L"],
    ["Sodium", 135, 145, 137, 143, "mmol/L"],
    ["Potassium", 3.5, 5.2, 3.8, 4.8, "mmol/L"],
    ["Bicarbonate", 22, 32, 23, 29, "mmol/L"],
    ["Chloride", 95, 110, 99, 107, "mmol/L"],
    ["Urea", 2.5, 7.8, 3.0, 7.0, "mmol/L"],
    ["Creatinine (male)", 60, 110, 70, 100, "µmol/L"],
    ["eGFR", 60, None, 90, None, "mL/min/1.73m²"],
]

# Proposed ranges (my recommendation combining both sources)
proposed = [
    # [title, conv_low, conv_high, opt_low, opt_high, notes]
    ["hs-CRP", None, 5.0, None, 1.0, "Keep current. Everlab conv (6.1) too lenient; 5.0 is standard. Opt 1.0 is Peter Attia's target."],
    ["HDL Cholesterol (male)", 1.0, None, 1.5, None, "Keep current. Matches Everlab."],
    ["LDL Cholesterol", None, 3.4, None, 2.5, "Tighten optimal from 2.6→2.5 per Everlab. Conv 3.4 is RCPA standard, keep it."],
    ["Triglycerides", None, 2.0, None, 0.9, "Tighten optimal from 1.0→0.9 per Everlab. Keep conv 2.0 (RCPA)."],
    ["Total Cholesterol", 3.5, 5.5, 3.5, 5.0, "Keep current. Everlab opt 4.0 is too tight for general use."],
    ["Non HDL Cholesterol", None, 4.0, None, 2.8, "Tighten optimal from 3.4→2.8 per Everlab. Keep conv 4.0 (close to Everlab 3.9)."],
    ["TC/HDL Ratio", None, 5.0, None, 3.5, "Keep current. Everlab only has conv 4.5, no optimal. Your ranges are more informative."],
    ["Fasting Glucose", 3.0, 5.4, 3.9, 4.9, "Keep current. Your optimal (3.9-4.9) is tighter than Everlab and evidence-based."],
    ["AST (male)", 10, 40, 10, 30, "Keep current. Everlab conv 5-40 but 10 is more standard lower bound."],
    ["ALT (male)", 10, 40, 10, 30, "Tighten conv high from 50→40 per Everlab. More protective of liver health."],
    ["Bilirubin", 4, 20, 5, 17, "Keep current. Everlab has no optimal; your ranges are better."],
    ["ALP (male)", 30, 110, 40, 90, "Keep current. Everlab conv 20-120 is wider; your optimal 40-90 is more evidence-based."],
    ["GGT (male)", None, 50, None, 30, "Tighten conv high from 60→50 per Everlab. GGT >50 often clinically significant."],
    ["Total Protein", 60, 80, 65, 75, "Keep current. Everlab has no optimal; your ranges add value."],
    ["Albumin", 35, 48, 37, 45, "Update to Everlab's approach: conv 35-48, opt 37-45. Better evidence-based."],
    ["Globulin", 23, 39, 25, 35, "Widen conventional per Everlab (23-39 vs 25-40). Keep optimal."],
    ["TSH", 0.4, 4.0, 0.5, 2.5, "Keep current. Matches Everlab exactly."],
    ["WBC", 4.0, 11.0, 4.5, 8.0, "Keep current. Your optimal range is tighter than Everlab's."],
    ["Neutrophils", 2.0, 7.5, 2.0, 5.5, "Keep current. Your optimal (5.5) is tighter than Everlab (7.5). Better for health monitoring."],
    ["Lymphocytes", 1.0, 4.0, 1.5, 3.5, "Keep current. Matches Everlab."],
    ["Monocytes", 0.2, 0.8, 0.2, 0.6, "Keep current. Matches Everlab conv; your optimal adds value."],
    ["Eosinophils", 0.0, 0.4, 0.0, 0.3, "Tighten conv high from 0.5→0.4 per Everlab."],
    ["Basophils", 0.0, 0.1, 0.0, 0.1, "Keep current. Matches Everlab."],
    ["Haemoglobin (male)", 130, 180, 140, 165, "Widen conv high from 175→180 per Everlab. More inclusive."],
    ["Haematocrit (male)", 0.38, 0.52, 0.40, 0.50, "Keep current. Everlab only has conv; your optimal adds value."],
    ["RBC (male)", 4.5, 6.5, 4.5, 5.5, "Keep current. Matches Everlab closely."],
    ["MCV", 80, 100, 82, 98, "Widen optimal high from 96→98 per Everlab. Still within conv range."],
    ["MCH", 27, 33, 28, 32, "Keep current. Matches Everlab conv. Your optimal adds value."],
    ["MCHC", 310, 360, 330, 350, "Tighten optimal from 320-355→330-350 per Everlab. More precise."],
    ["RDW", 11.0, 14.5, 11.5, 14.0, "Tighten conv high from 15.0→14.5 per Everlab."],
    ["Serum Iron (male)", 10, 30, 14, 25, "Keep current. Everlab conv (3-35) is too wide. Your ranges are more clinically useful."],
    ["Ferritin (male)", 30, 300, 50, 200, "Keep current. Everlab conv high (336) is slightly higher but your 300 is standard."],
    ["Transferrin", 2.0, 3.2, 2.2, 3.2, "Tighten conv high from 3.6→3.2 per Everlab."],
    ["Transferrin Saturation", 15, 50, 20, 45, "Keep current. Matches Everlab closely."],
    ["Platelets", 150, 400, 175, 350, "Keep current. Your optimal (175-350) is tighter than Everlab. Better for monitoring."],
    ["Sodium", 135, 145, 136, 143, "Tighten optimal low from 137→136 per Everlab."],
    ["Potassium", 3.5, 5.2, 3.8, 4.8, "Keep current. Close to Everlab."],
    ["Bicarbonate", 22, 32, 23, 29, "Keep current. Matches Everlab closely."],
    ["Chloride", 95, 110, 99, 107, "Keep current. Close to Everlab."],
    ["Urea", 2.5, 7.8, 3.0, 7.0, "Keep current. Everlab conv high (10.0) is too lenient."],
    ["Creatinine (male)", 60, 110, 70, 100, "Keep current. Everlab conv low (45) is too low; 60 is RCPA standard."],
    ["eGFR", 60, None, 90, None, "Keep current. Everlab opt (>59) is far too lenient. >90 is the longevity target."],
]

wb = openpyxl.Workbook()

# -- Sheet 1: Range Comparison --
ws = wb.active
ws.title = "Range Comparison"

header_font = Font(name="Arial", bold=True, color="FFFFFF", size=11)
header_fill = PatternFill("solid", fgColor="2D5F8A")
subheader_fill = PatternFill("solid", fgColor="4A90C4")
diff_fill = PatternFill("solid", fgColor="FFF3CD")  # yellow for differences
same_fill = PatternFill("solid", fgColor="D4EDDA")  # green for matches
border = Border(
    left=Side(style="thin", color="CCCCCC"),
    right=Side(style="thin", color="CCCCCC"),
    top=Side(style="thin", color="CCCCCC"),
    bottom=Side(style="thin", color="CCCCCC"),
)

headers = [
    "Biomarker", "Unit",
    "Your Conv Low", "Your Conv High", "Your Opt Low", "Your Opt High",
    "Everlab Conv Low", "Everlab Conv High", "Everlab Opt Low", "Everlab Opt High",
    "Proposed Conv Low", "Proposed Conv High", "Proposed Opt Low", "Proposed Opt High",
    "Changed?", "Notes"
]

for col, h in enumerate(headers, 1):
    cell = ws.cell(row=1, column=col, value=h)
    cell.font = header_font
    cell.fill = header_fill
    cell.alignment = Alignment(horizontal="center", wrap_text=True)
    cell.border = border

for i, (ev, cur, prop) in enumerate(zip(everlab, current, proposed)):
    row = i + 2
    ws.cell(row=row, column=1, value=cur[0]).border = border
    ws.cell(row=row, column=2, value=cur[5]).border = border

    # Current ranges
    for c, v in zip([3,4,5,6], cur[1:5]):
        cell = ws.cell(row=row, column=c, value=v)
        cell.border = border
        cell.number_format = '0.0##'

    # Everlab ranges (dangerLow=conv_low, dangerHigh=conv_high, warningLow=opt_low, warningHigh=opt_high)
    ev_conv_low, ev_conv_high, ev_opt_low, ev_opt_high = ev[3], ev[4], ev[1], ev[2]
    for c, v in zip([7,8,9,10], [ev_conv_low, ev_conv_high, ev_opt_low, ev_opt_high]):
        cell = ws.cell(row=row, column=c, value=v)
        cell.border = border
        cell.number_format = '0.0##'

    # Proposed
    for c, v in zip([11,12,13,14], prop[1:5]):
        cell = ws.cell(row=row, column=c, value=v)
        cell.border = border
        cell.number_format = '0.0##'
        cell.font = Font(name="Arial", bold=True)

    # Changed?
    changed = (prop[1:5] != list(cur[1:5]))
    ws.cell(row=row, column=15, value="YES" if changed else "No").border = border
    ws.cell(row=row, column=16, value=prop[5]).border = border
    ws.cell(row=row, column=16).alignment = Alignment(wrap_text=True)

    if changed:
        for c in range(1, 17):
            ws.cell(row=row, column=c).fill = diff_fill

ws.column_dimensions['A'].width = 28
ws.column_dimensions['B'].width = 16
for col_letter in ['C','D','E','F','G','H','I','J','K','L','M','N']:
    ws.column_dimensions[col_letter].width = 14
ws.column_dimensions['O'].width = 10
ws.column_dimensions['P'].width = 55
ws.freeze_panes = "A2"

# -- Sheet 2: Description Comparison --
ws2 = wb.create_sheet("Descriptions")

desc_headers = ["Biomarker", "Current Description (Your Tool)", "Everlab Description", "Proposed Action"]
for col, h in enumerate(desc_headers, 1):
    cell = ws2.cell(row=1, column=col, value=h)
    cell.font = header_font
    cell.fill = header_fill
    cell.alignment = Alignment(horizontal="center", wrap_text=True)
    cell.border = border

current_descs = {
    "Total Cholesterol": "Total blood cholesterol level",
    "HDL Cholesterol": "High-density lipoprotein (good) cholesterol",
    "LDL Cholesterol": "Low-density lipoprotein (bad) cholesterol",
    "Serum Triglycerides": "Blood triglyceride level",
    "Non HDL Cholesterol": "Total cholesterol minus HDL",
    "TC/HDL Ratio": "Total cholesterol to HDL ratio",
    "hs-CRP": "High-sensitivity C-reactive protein for cardiac risk",
    "Troponin T": "High-sensitivity cardiac troponin T",
    "Fasting Glucose": "Fasting blood glucose level",
    "HbA1c": "Glycated haemoglobin (3-month glucose average)",
    "Fasting Insulin": "Fasting insulin level",
    "AST": "Aspartate transaminase (liver enzyme)",
    "ALT": "Alanine aminotransferase (liver enzyme)",
    "ALP": "Alkaline phosphatase",
    "GGT": "Gamma-glutamyl transferase",
    "Bilirubin": "Total bilirubin",
    "Albumin": "Serum albumin",
    "Globulin": "Serum globulin",
    "Total Protein": "Serum total protein",
    "Creatinine": "Serum creatinine",
    "eGFR": "Estimated glomerular filtration rate",
    "Urea": "Blood urea nitrogen",
    "TSH": "Thyroid-stimulating hormone",
    "Free T3": "Free triiodothyronine",
    "Free T4": "Free thyroxine",
    "Serum Iron": "Serum iron level",
    "Ferritin": "Serum ferritin (iron stores)",
    "Transferrin": "Serum transferrin",
    "Transferrin Saturation": "Iron saturation of transferrin",
    "WBC": "Total white blood cell count",
    "Neutrophils": "Neutrophil count",
    "Lymphocytes": "Lymphocyte count",
    "Monocytes": "Monocyte count",
    "Eosinophils": "Eosinophil count",
    "Basophils": "Basophil count",
    "Haemoglobin": "Blood haemoglobin concentration",
    "Haematocrit": "Haematocrit (packed cell volume)",
    "RBC": "Red blood cell count",
    "MCV": "Mean corpuscular volume",
    "MCH": "Mean corpuscular haemoglobin",
    "MCHC": "Mean corpuscular haemoglobin concentration",
    "RDW": "Red cell distribution width",
    "Platelets": "Platelet count",
    "Sodium": "Serum sodium",
    "Potassium": "Serum potassium",
    "Bicarbonate": "Serum bicarbonate",
    "Chloride": "Serum chloride",
    "Anion Gap": "Calculated electrolyte gap",
}

everlab_descs = {
    "hs-CRP": "A protein made by your liver that acts as a marker of inflammation. It plays a role in your body's defence system, helping identify and respond to injury or infection. The high-sensitivity version detects very small amounts in your blood.",
    "HDL Cholesterol": "A fat and protein particle that helps remove other forms of cholesterol from your bloodstream. It collects excess cholesterol from tissues and carries it back to your liver for processing and removal. Known as 'good' cholesterol for its artery-protective role.",
    "LDL Cholesterol": "A fat-carrying particle that transports cholesterol from your liver to cells throughout your body to support cell wall building, hormone and vitamin D production. Known as 'bad' cholesterol because it can stick to artery walls, laying down plaque.",
    "Serum Triglycerides": "The most common type of fat in your blood, created when your body converts excess calories into stored energy. They travel through your bloodstream to fat cells for storage, providing energy between meals.",
    "Total Cholesterol": "A combined measure of all types of cholesterol circulating in your blood, including HDL, LDL, and other forms. It provides an overall snapshot of blood fat levels.",
    "Non HDL Cholesterol": "All cholesterol that is not HDL, including LDL and other atherogenic particles. Calculated by subtracting HDL from total cholesterol, it gives a broader picture of cardiovascular risk than LDL alone.",
    "TC/HDL Ratio": "The ratio of total cholesterol to HDL cholesterol. It reflects the balance between potentially harmful and protective cholesterol in your blood, providing a useful cardiovascular risk indicator.",
    "Fasting Glucose": "The level of sugar in your blood after an overnight fast. Glucose is your body's primary source of energy, and fasting levels indicate how well your body manages blood sugar without the influence of recent meals.",
    "HbA1c": "Glycated haemoglobin measures the percentage of haemoglobin with attached sugar molecules, reflecting your average blood sugar over the past 2-3 months. It provides a longer-term view of glucose control than a single fasting glucose test.",
    "Fasting Insulin": "The level of insulin in your blood after fasting. Insulin is a hormone that helps cells absorb glucose. Elevated fasting insulin can be an early indicator of insulin resistance, often appearing before blood glucose rises.",
    "AST": "An enzyme found mainly in your liver, heart, and muscles. When these tissues are damaged, AST is released into your blood. While not specific to the liver alone, it helps assess liver health alongside other markers.",
    "ALT": "An enzyme primarily found in your liver. When liver cells are damaged or inflamed, ALT leaks into the bloodstream. It is more specific to the liver than AST, making it a key indicator of liver health.",
    "ALP": "An enzyme found throughout your body, particularly in your liver, bones, kidneys, and digestive system. It plays a role in breaking down proteins and is used to assess liver and bone health.",
    "GGT": "An enzyme found mainly in your liver that helps transport amino acids and peptides across cell membranes. Elevated levels often indicate liver stress and are particularly sensitive to alcohol-related liver effects.",
    "Bilirubin": "A yellow compound produced when red blood cells break down naturally. Your liver processes bilirubin to be excreted in bile. It reflects both red blood cell turnover and liver function.",
    "Albumin": "A protein made by your liver that carries hormones, vitamins, and other substances through your blood. It also keeps fluid properly balanced by preventing leakage from blood vessels into surrounding tissues.",
    "Globulin": "Proteins made by your liver and immune system that transport nutrients through your bloodstream and help defend against infections. They include antibodies that target specific threats to your body.",
    "Total Protein": "The combined measure of albumin and globulin in your blood. Albumin transports substances and maintains fluid balance, while globulins fight infection and move nutrients. Together they reflect liver and immune function.",
    "Creatinine": "A waste product from the natural breakdown of muscle tissue. Your kidneys filter creatinine from your blood and remove it through urine. Its level reflects how well your kidneys are filtering waste.",
    "eGFR": "An estimate of how well your kidneys filter waste from your blood, calculated from your creatinine level, age, and sex. It is the primary measure used to assess kidney function and detect early kidney disease.",
    "Urea": "A waste product created when your body breaks down proteins from food. It travels through your bloodstream to your kidneys, where it is filtered and removed through urine. Levels reflect both protein intake and kidney function.",
    "TSH": "A hormone produced by your pituitary gland that controls your thyroid. When thyroid hormones are low, TSH rises to stimulate production; when they are high, TSH drops. It is the most sensitive marker for thyroid disorders.",
    "Free T3": "The active form of thyroid hormone that directly influences your cells' metabolism. Only a small fraction circulates freely in the blood, but this unbound form is what your cells actually use for energy regulation.",
    "Free T4": "The main hormone produced by your thyroid gland. Most T4 is bound to proteins, but the free form is available for conversion to the active T3 hormone. It reflects your thyroid's actual hormone output.",
    "Serum Iron": "The amount of iron circulating in your blood bound to the transport protein transferrin. Iron is essential for making haemoglobin in red blood cells and supporting energy production in your muscles and organs.",
    "Ferritin": "A protein that stores iron inside your cells and releases it when needed. Your ferritin level is the best single indicator of your body's total iron reserves, reflecting long-term iron status rather than day-to-day fluctuations.",
    "Transferrin": "A protein made by your liver that carries iron through your bloodstream to where it is needed, particularly to your bone marrow for red blood cell production. Levels reflect your body's iron transport capacity.",
    "Transferrin Saturation": "The percentage of transferrin that is currently carrying iron. It indicates whether your iron transport system is adequately loaded, helping distinguish between different types of iron disorders.",
    "WBC": "The total number of white blood cells in your blood. These cells form your immune system's front line, defending against bacteria, viruses, and other threats. The count reflects overall immune system activity.",
    "Neutrophils": "The most abundant type of white blood cell, forming your immune system's first response to bacterial infections. They patrol your bloodstream and quickly migrate to sites of infection or injury.",
    "Lymphocytes": "White blood cells that coordinate your immune response and create long-term immunity. They include T cells that destroy infected cells, B cells that produce antibodies, and natural killer cells that target abnormal cells.",
    "Monocytes": "White blood cells that patrol your bloodstream seeking out harmful bacteria, viruses, and dead cells. They can move into tissues and transform into macrophages or dendritic cells to fight infection and clean up debris.",
    "Eosinophils": "Specialised white blood cells that defend against parasites and respond to allergic reactions. They release specific proteins that target and neutralise harmful substances in your body.",
    "Basophils": "The rarest type of white blood cell, involved in allergic reactions and inflammation. They release histamine and other chemicals that help direct other immune cells to problem areas in your body.",
    "Haemoglobin": "The iron-containing protein in red blood cells that carries oxygen from your lungs to every tissue in your body, and returns carbon dioxide back to your lungs for exhalation. It gives blood its red colour.",
    "Haematocrit": "The proportion of your blood volume that is made up of red blood cells. It reflects your blood's oxygen-carrying capacity and can indicate dehydration, anaemia, or other conditions affecting red blood cell production.",
    "RBC": "The number of red blood cells in your blood. These cells are responsible for carrying oxygen from your lungs to your tissues and returning carbon dioxide for exhalation. Your body produces millions of new ones every second.",
    "MCV": "The average size of your red blood cells. Cell size affects how efficiently they carry oxygen. Abnormally small cells may indicate iron deficiency, while large cells can suggest vitamin B12 or folate deficiency.",
    "MCH": "The average amount of haemoglobin in each red blood cell. It indicates how much oxygen each cell can carry. Low MCH often accompanies iron deficiency, while high MCH may suggest B12 or folate issues.",
    "MCHC": "The average concentration of haemoglobin packed into your red blood cells. It measures how densely haemoglobin is concentrated within each cell, reflecting the efficiency of haemoglobin production.",
    "RDW": "A measure of how much your red blood cells vary in size. A higher RDW means more variation, which can indicate nutritional deficiencies, mixed anaemias, or early changes in red blood cell production.",
    "Platelets": "Small cell fragments that help your blood clot when you are injured. They gather at wound sites and form a plug to stop bleeding. Your platelet count reflects your bone marrow's production capacity and overall clotting ability.",
    "Sodium": "An essential mineral that helps regulate fluid balance, nerve signals, and muscle contractions. Your kidneys carefully control sodium levels, and imbalances can affect blood pressure, hydration, and cellular function.",
    "Potassium": "A mineral vital for proper nerve signalling, muscle contraction, and heart rhythm. Your body maintains potassium within a narrow range, as even small deviations can affect heart function.",
    "Bicarbonate": "A chemical buffer that helps maintain your blood's acid-base balance (pH). Your kidneys and lungs work together to regulate bicarbonate levels, ensuring your blood stays within its narrow optimal pH range.",
    "Chloride": "A mineral that works alongside sodium and bicarbonate to maintain fluid balance and acid-base equilibrium. It helps regulate the amount of fluid inside and outside your cells.",
    "Anion Gap": "A calculated value from your electrolyte levels (sodium, chloride, bicarbonate) that helps identify the cause of metabolic acidosis. It reflects unmeasured charged particles in your blood.",
}

row = 2
for name, cur_desc in current_descs.items():
    ev_desc = everlab_descs.get(name, "")
    action = "Update with richer description" if ev_desc else "No Everlab equivalent"
    ws2.cell(row=row, column=1, value=name).border = border
    c = ws2.cell(row=row, column=2, value=cur_desc)
    c.border = border
    c.alignment = Alignment(wrap_text=True)
    c = ws2.cell(row=row, column=3, value=ev_desc)
    c.border = border
    c.alignment = Alignment(wrap_text=True)
    ws2.cell(row=row, column=4, value=action).border = border
    if ev_desc:
        ws2.cell(row=row, column=4).fill = diff_fill
    row += 1

ws2.column_dimensions['A'].width = 22
ws2.column_dimensions['B'].width = 45
ws2.column_dimensions['C'].width = 80
ws2.column_dimensions['D'].width = 25
ws2.freeze_panes = "A2"

outpath = "/sessions/amazing-ecstatic-brahmagupta/mnt/health-tracker/research/everlab_comparison.xlsx"
wb.save(outpath)
print(f"Saved to {outpath}")
