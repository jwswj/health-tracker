import { PDF_EXTRACTION_PROMPT, PDF_EXTRACTION_SYSTEM } from "./prompt-templates";

export type ExtractionResult = {
  laboratory: string | null;
  report_date: string | null;
  patient_name: string | null;
  results: {
    name: string;
    value: number;
    unit: string;
    reference_range_text?: string;
    date?: string;
  }[];
};

export async function extractBiomarkersFromPdf(
  pdfBase64: string
): Promise<ExtractionResult> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY is not configured");
  }

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-5-20250929",
      max_tokens: 4096,
      system: PDF_EXTRACTION_SYSTEM,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "document",
              source: {
                type: "base64",
                media_type: "application/pdf",
                data: pdfBase64,
              },
            },
            {
              type: "text",
              text: PDF_EXTRACTION_PROMPT,
            },
          ],
        },
      ],
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Claude API error: ${response.status} - ${error}`);
  }

  const data = await response.json();
  const textContent = data.content?.find(
    (c: { type: string }) => c.type === "text"
  );

  if (!textContent?.text) {
    throw new Error("No text response from Claude API");
  }

  // Parse JSON response (handle potential markdown wrapping)
  let jsonStr = textContent.text.trim();
  if (jsonStr.startsWith("```")) {
    jsonStr = jsonStr.replace(/^```(?:json)?\n?/, "").replace(/\n?```$/, "");
  }

  return JSON.parse(jsonStr) as ExtractionResult;
}
