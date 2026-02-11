import { PROFILE_BACKGROUND_INTAKE_SYSTEM } from "@/lib/prompt-templates";

const backgroundSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "summary",
    "sex",
    "genderIdentity",
    "dateOfBirth",
    "surgeries",
    "medications",
    "conditions",
    "allergies",
    "unknowns",
  ],
  properties: {
    summary: { type: "string" },
    sex: { type: ["string", "null"], enum: ["male", "female", "other", null] },
    genderIdentity: { type: ["string", "null"] },
    dateOfBirth: { type: ["string", "null"] },
    surgeries: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "procedure",
          "bodyPart",
          "actionsTaken",
          "date",
          "surgeon",
          "location",
          "notes",
        ],
        properties: {
          procedure: { type: "string" },
          bodyPart: { type: ["string", "null"] },
          actionsTaken: { type: ["string", "null"] },
          date: { type: ["string", "null"] },
          surgeon: { type: ["string", "null"] },
          location: { type: ["string", "null"] },
          notes: { type: ["string", "null"] },
        },
      },
    },
    medications: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "name",
          "dose",
          "frequency",
          "recommendedBy",
          "recommendationSource",
          "recommendationLocation",
          "startDate",
          "endDate",
          "isCurrent",
          "notes",
        ],
        properties: {
          name: { type: "string" },
          dose: { type: ["string", "null"] },
          frequency: { type: ["string", "null"] },
          recommendedBy: { type: ["string", "null"] },
          recommendationSource: {
            type: "string",
            enum: ["clinician", "self", "unknown"],
          },
          recommendationLocation: { type: ["string", "null"] },
          startDate: { type: ["string", "null"] },
          endDate: { type: ["string", "null"] },
          isCurrent: { type: "boolean" },
          notes: { type: ["string", "null"] },
        },
      },
    },
    conditions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "notes"],
        properties: {
          name: { type: "string" },
          notes: { type: ["string", "null"] },
        },
      },
    },
    allergies: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["allergen", "reaction", "severity"],
        properties: {
          allergen: { type: "string" },
          reaction: { type: ["string", "null"] },
          severity: { type: ["string", "null"] },
        },
      },
    },
    unknowns: {
      type: "array",
      items: { type: "string" },
    },
  },
} as const;

export type BackgroundIntakeResult = {
  summary: string;
  sex: "male" | "female" | "other" | null;
  genderIdentity: string | null;
  dateOfBirth: string | null;
  surgeries: Array<{
    procedure: string;
    bodyPart: string | null;
    actionsTaken: string | null;
    date: string | null;
    surgeon: string | null;
    location: string | null;
    notes: string | null;
  }>;
  medications: Array<{
    name: string;
    dose: string | null;
    frequency: string | null;
    recommendedBy: string | null;
    recommendationSource: "clinician" | "self" | "unknown";
    recommendationLocation: string | null;
    startDate: string | null;
    endDate: string | null;
    isCurrent: boolean;
    notes: string | null;
  }>;
  conditions: Array<{
    name: string;
    notes: string | null;
  }>;
  allergies: Array<{
    allergen: string;
    reaction: string | null;
    severity: string | null;
  }>;
  unknowns: string[];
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
  const fallback = `OpenAI background intake failed with status ${response.status}`;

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

export async function parseBackgroundIntake(backgroundText: string) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not configured");
  }

  const model = process.env.OPENAI_INTAKE_MODEL ?? "gpt-5-mini";
  const userPrompt = [
    "Parse this patient-provided background text into structured clinical context.",
    "Input text:",
    backgroundText,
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
          content: [{ type: "input_text", text: PROFILE_BACKGROUND_INTAKE_SYSTEM }],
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
          name: "profile_background_intake",
          strict: true,
          schema: backgroundSchema,
        },
      },
    }),
  });

  if (!response.ok) {
    throw new Error(await getOpenAiErrorMessage(response));
  }

  const payload = (await response.json()) as Record<string, unknown>;
  const content = parseResponsesText(payload);
  return JSON.parse(content) as BackgroundIntakeResult;
}
