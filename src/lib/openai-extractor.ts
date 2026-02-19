import type { ExtractionResult } from "@/lib/contracts";
import {
  PDF_EXTRACTION_PROMPT,
  PDF_EXTRACTION_SYSTEM,
  TEXT_EXTRACTION_PROMPT,
  TEXT_EXTRACTION_SYSTEM,
} from "@/lib/prompt-templates";

const extractionSchema = {
  type: "object",
  additionalProperties: false,
  required: ["schemaVersion", "laboratory", "reportDate", "patientName", "results", "issues"],
  properties: {
    schemaVersion: { type: "string", enum: ["v1"] },
    laboratory: { type: ["string", "null"] },
    reportDate: { type: ["string", "null"] },
    patientName: { type: ["string", "null"] },
    issues: {
      type: "array",
      items: { type: "string" },
    },
    results: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "value", "unit", "date", "referenceRangeText", "confidence"],
        properties: {
          name: { type: "string" },
          value: { type: "number" },
          unit: { type: "string" },
          date: { type: ["string", "null"] },
          referenceRangeText: { type: ["string", "null"] },
          confidence: { type: "number", minimum: 0, maximum: 1 },
        },
      },
    },
  },
} as const;

type RawExtractionResult = {
  schemaVersion: "v1";
  laboratory: string | null;
  reportDate: string | null;
  patientName: string | null;
  issues: string[];
  results: Array<{
    name: string;
    value: number;
    unit: string;
    date: string | null;
    referenceRangeText: string | null;
    confidence: number;
  }>;
};

function parseResponsesText(payload: Record<string, unknown>) {
  if (typeof payload.output_text === "string") {
    return payload.output_text;
  }

  const output = payload.output;
  if (!Array.isArray(output)) {
    throw new Error("OpenAI response missing output payload");
  }

  for (const entry of output) {
    if (!entry || typeof entry !== "object") continue;
    const content = (entry as { content?: unknown }).content;
    if (!Array.isArray(content)) continue;

    for (const part of content) {
      if (!part || typeof part !== "object") continue;
      const maybePart = part as { type?: string; text?: string };
      if (maybePart.type === "output_text" && typeof maybePart.text === "string") {
        return maybePart.text;
      }
    }
  }

  throw new Error("OpenAI response did not include structured text output");
}

function normalizeExtraction(raw: RawExtractionResult): ExtractionResult {
  const confidenceValues = raw.results
    .map((result) => result.confidence)
    .filter((value) => Number.isFinite(value));

  const avgConfidence =
    confidenceValues.length > 0
      ? confidenceValues.reduce((sum, value) => sum + value, 0) / confidenceValues.length
      : 0;

  const requiresReview = avgConfidence < 0.8 || raw.results.some((result) => result.confidence < 0.7);

  return {
    schemaVersion: "v1",
    laboratory: raw.laboratory,
    reportDate: raw.reportDate,
    patientName: raw.patientName,
    confidence: Number(avgConfidence.toFixed(4)),
    requiresReview,
    issues: raw.issues,
    rawEvidence: { extractedAt: new Date().toISOString() },
    results: raw.results.map((result) => ({
      name: result.name,
      value: result.value,
      unit: result.unit,
      date: result.date ?? undefined,
      referenceRangeText: result.referenceRangeText ?? undefined,
      confidence: result.confidence,
    })),
  };
}

async function getOpenAiErrorMessage(response: Response): Promise<string> {
  const fallback = `OpenAI extraction failed with status ${response.status}`;

  try {
    const payload = (await response.json()) as {
      error?: { message?: string; type?: string; code?: string; param?: string };
    };
    const message = payload.error?.message;
    const code = payload.error?.code;
    const param = payload.error?.param;

    if (!message) {
      return fallback;
    }

    const details = [code, param].filter(Boolean).join(", ");
    return details ? `${fallback}: ${message} (${details})` : `${fallback}: ${message}`;
  } catch {
    return fallback;
  }
}

export async function extractBiomarkersFromPdf(pdfBase64: string): Promise<ExtractionResult> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not configured");
  }

  const model = process.env.OPENAI_EXTRACTION_MODEL ?? "gpt-4.1-mini";

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      input: [
        {
          role: "system",
          content: [{ type: "input_text", text: PDF_EXTRACTION_SYSTEM }],
        },
        {
          role: "user",
          content: [
            { type: "input_text", text: PDF_EXTRACTION_PROMPT },
            {
              type: "input_file",
              filename: "lab-report.pdf",
              file_data: `data:application/pdf;base64,${pdfBase64}`,
            },
          ],
        },
      ],
      text: {
        format: {
          type: "json_schema",
          name: "pdf_extraction_result",
          strict: true,
          schema: extractionSchema,
        },
      },
    }),
  });

  if (!response.ok) {
    throw new Error(await getOpenAiErrorMessage(response));
  }

  const payload = (await response.json()) as Record<string, unknown>;
  const content = parseResponsesText(payload);
  const parsed = JSON.parse(content) as RawExtractionResult;
  return normalizeExtraction(parsed);
}

export async function extractBiomarkersFromText(text: string): Promise<ExtractionResult> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not configured");
  }

  const model = process.env.OPENAI_EXTRACTION_MODEL ?? "gpt-4.1-mini";

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      input: [
        {
          role: "system",
          content: [{ type: "input_text", text: TEXT_EXTRACTION_SYSTEM }],
        },
        {
          role: "user",
          content: [
            { type: "input_text", text: TEXT_EXTRACTION_PROMPT },
            { type: "input_text", text },
          ],
        },
      ],
      text: {
        format: {
          type: "json_schema",
          name: "text_extraction_result",
          strict: true,
          schema: extractionSchema,
        },
      },
    }),
  });

  if (!response.ok) {
    throw new Error(await getOpenAiErrorMessage(response));
  }

  const payload = (await response.json()) as Record<string, unknown>;
  const content = parseResponsesText(payload);
  const parsed = JSON.parse(content) as RawExtractionResult;
  return normalizeExtraction(parsed);
}
