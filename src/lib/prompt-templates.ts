export const PDF_EXTRACTION_PROMPT = `You are analyzing a medical lab report PDF. Extract all biomarker/pathology test results.

For each result, provide:
- name: The test name exactly as shown on the report
- value: The numeric value (number only, no units or symbols like > or <)
- unit: The unit of measurement
- referenceRangeText: The reference range as shown on the report (null if missing)
- date: The date of the test in ISO format (YYYY-MM-DD) (null if missing)
- confidence: A confidence score between 0 and 1 for this extracted result

Important:
- Extract ALL test results, not just a subset
- For values like "> 90" or "< 1", use the numeric part (90 or 1)
- Preserve the exact test names from the report (e.g., "Serum aspartate transaminase (AST)")
- Use Australian/SI units as shown (mmol/L, g/L, IU/L, µmol/L, etc.)
- If the report date is shown, include it; otherwise set reportDate to null
- Include the laboratory name if visible
- If patient name is missing, set patientName to null
- Add any parsing caveats to issues (empty array if none)

Respond with JSON in this exact format:
{
  "schemaVersion": "v1",
  "laboratory": "string or null",
  "reportDate": "YYYY-MM-DD or null",
  "patientName": "string or null",
  "issues": [],
  "results": [
    {
      "name": "Test Name",
      "value": 123.4,
      "unit": "mmol/L",
      "referenceRangeText": "3.5-5.5 or null",
      "date": "2025-05-15 or null",
      "confidence": 0.95
    }
  ]
}`;

export const PDF_EXTRACTION_SYSTEM = `You are a medical lab report parser. You extract structured data from pathology report PDFs with high accuracy. Always respond with valid JSON only, no markdown or explanation.`;
