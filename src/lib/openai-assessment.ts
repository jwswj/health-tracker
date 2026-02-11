import { BIOMARKER_ASSESSMENT_SYSTEM } from "@/lib/prompt-templates";

const assessmentSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "summary",
    "usefulness",
    "rangePosition",
    "trendAssessment",
    "longevityFocus",
    "actions",
    "followUpQuestions",
    "confidence",
  ],
  properties: {
    summary: { type: "string" },
    usefulness: { type: "string" },
    rangePosition: { type: "string" },
    trendAssessment: { type: "string" },
    longevityFocus: { type: "string" },
    actions: {
      type: "array",
      items: { type: "string" },
    },
    followUpQuestions: {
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

type RawAssessment = {
  summary: string;
  usefulness: string;
  rangePosition: string;
  trendAssessment: string;
  longevityFocus: string;
  actions: string[];
  followUpQuestions: string[];
  confidence: number;
};

export type BiomarkerAssessment = RawAssessment & {
  generatedAt: string;
  model: string;
};

export type BiomarkerAssessmentInput = {
  biomarker: {
    name: string;
    slug: string;
    category: string;
    defaultUnit: string;
    description: string | null;
    retestIntervalDays: number;
  };
  member: {
    ageYears: number | null;
    sex: string | null;
    genderIdentity: string | null;
    previousSurgeries: string | null;
    currentMedications: string | null;
    chronicConditions: string | null;
    allergies: string | null;
    surgeries: Array<{
      procedure: string;
      date: string;
      bodyPart: string | null;
      actionsTaken: string | null;
      surgeon: string | null;
      location: string | null;
      notes: string | null;
    }>;
    medications: Array<{
      name: string;
      startDate: string;
      endDate: string | null;
      isCurrent: boolean;
      dose: string | null;
      frequency: string | null;
      recommendedBy: string | null;
      recommendationSource: "clinician" | "self" | "unknown";
      recommendationLocation: string | null;
      notes: string | null;
    }>;
  };
  latest: {
    value: number;
    unit: string;
    recordedAt: string;
    status: "optimal" | "suboptimal" | "out-of-range" | null;
  };
  previous: {
    value: number;
    unit: string;
    recordedAt: string;
    status: "optimal" | "suboptimal" | "out-of-range" | null;
  } | null;
  trend: {
    direction: "up" | "down" | "flat" | "insufficient_data";
    delta: number | null;
    deltaPercent: number | null;
  };
  ranges: {
    conventionalLow: number | null;
    conventionalHigh: number | null;
    optimalLow: number | null;
    optimalHigh: number | null;
  } | null;
  history: Array<{
    recordedAt: string;
    value: number;
    unit: string;
    status: "optimal" | "suboptimal" | "out-of-range" | null;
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

async function getOpenAiErrorMessage(response: Response): Promise<string> {
  const fallback = `OpenAI assessment failed with status ${response.status}`;

  try {
    const payload = (await response.json()) as {
      error?: { message?: string; code?: string; param?: string };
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

export async function generateBiomarkerAssessment(
  input: BiomarkerAssessmentInput
): Promise<BiomarkerAssessment> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not configured");
  }

  const model = process.env.OPENAI_ASSESSMENT_MODEL ?? "gpt-5-mini";
  const userPrompt = [
    "Assess this biomarker for the patient using the provided context.",
    "Explain usefulness, current range position, trend interpretation, and practical next steps.",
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
          content: [{ type: "input_text", text: BIOMARKER_ASSESSMENT_SYSTEM }],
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
          name: "biomarker_assessment",
          strict: true,
          schema: assessmentSchema,
        },
      },
    }),
  });

  if (!response.ok) {
    throw new Error(await getOpenAiErrorMessage(response));
  }

  const payload = (await response.json()) as Record<string, unknown>;
  const content = parseResponsesText(payload);
  const parsed = JSON.parse(content) as RawAssessment;

  return {
    ...parsed,
    generatedAt: new Date().toISOString(),
    model,
  };
}
