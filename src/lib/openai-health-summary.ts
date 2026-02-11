import { HEALTH_SUMMARY_SYSTEM } from "@/lib/prompt-templates";
import type { HealthSummaryContent } from "@/lib/types";

const healthSummarySchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "overview",
    "keyFindings",
    "areasOfConcern",
    "positiveNotes",
    "recommendations",
    "confidence",
  ],
  properties: {
    overview: { type: "string" },
    keyFindings: {
      type: "array",
      items: { type: "string" },
    },
    areasOfConcern: {
      type: "array",
      items: { type: "string" },
    },
    positiveNotes: {
      type: "array",
      items: { type: "string" },
    },
    recommendations: {
      type: "array",
      items: { type: "string" },
    },
    confidence: {
      type: "number",
      minimum: 0,
      maximum: 1,
    },
  },
} as const;

export type HealthSummaryInput = {
  readings: Array<{
    name: string;
    category: string;
    value: number;
    unit: string;
    recordedAt: string;
    status: "optimal" | "suboptimal" | "out-of-range" | null;
  }>;
  member: {
    ageYears: number | null;
    sex: string | null;
    genderIdentity: string | null;
    chronicConditions: string | null;
    allergies: string | null;
  };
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

export async function generateHealthSummary(
  input: HealthSummaryInput
): Promise<{ content: HealthSummaryContent; model: string }> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not configured");
  }

  const model = process.env.OPENAI_SUMMARY_MODEL ?? "gpt-5-mini";
  const userPrompt = [
    "Produce a holistic health summary for this patient based on all their latest biomarker readings.",
    "Context JSON:",
    JSON.stringify(input, null, 2),
  ].join("\n\n");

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
          content: [{ type: "input_text", text: HEALTH_SUMMARY_SYSTEM }],
        },
        {
          role: "user",
          content: [{ type: "input_text", text: userPrompt }],
        },
      ],
      reasoning: {
        effort: "medium",
      },
      text: {
        format: {
          type: "json_schema",
          name: "health_summary",
          strict: true,
          schema: healthSummarySchema,
        },
      },
    }),
  });

  if (!response.ok) {
    const fallback = `OpenAI health summary failed with status ${response.status}`;
    try {
      const payload = (await response.json()) as {
        error?: { message?: string };
      };
      throw new Error(payload.error?.message ? `${fallback}: ${payload.error.message}` : fallback);
    } catch (e) {
      if (e instanceof Error && e.message.startsWith("OpenAI")) throw e;
      throw new Error(fallback);
    }
  }

  const payload = (await response.json()) as Record<string, unknown>;
  const text = parseResponsesText(payload);
  const parsed = JSON.parse(text) as HealthSummaryContent;

  return { content: parsed, model };
}
