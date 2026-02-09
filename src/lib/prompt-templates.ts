export const PDF_EXTRACTION_PROMPT = `You are analyzing a medical lab report PDF. Extract all biomarker/pathology test results.

For each result, provide:
- name: The test name exactly as shown on the report
- value: The numeric value (number only, no units or symbols like > or <)
- unit: The unit of measurement
- reference_range_text: The reference range as shown on the report (optional)
- date: The date of the test in ISO format (YYYY-MM-DD) if visible

Important:
- Extract ALL test results, not just a subset
- For values like "> 90" or "< 1", use the numeric part (90 or 1)
- Preserve the exact test names from the report (e.g., "Serum aspartate transaminase (AST)")
- Use Australian/SI units as shown (mmol/L, g/L, IU/L, µmol/L, etc.)
- If the report date is shown, include it; otherwise omit the date field
- Include the laboratory name if visible

Respond with JSON in this exact format:
{
  "laboratory": "string or null",
  "report_date": "YYYY-MM-DD or null",
  "patient_name": "string or null",
  "results": [
    {
      "name": "Test Name",
      "value": 123.4,
      "unit": "mmol/L",
      "reference_range_text": "3.5-5.5",
      "date": "2025-05-15"
    }
  ]
}`;

export const PDF_EXTRACTION_SYSTEM = `You are a medical lab report parser. You extract structured data from pathology report PDFs with high accuracy. Always respond with valid JSON only, no markdown or explanation.`;
