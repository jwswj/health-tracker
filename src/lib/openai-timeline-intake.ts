import { TIMELINE_EVENT_INTAKE_SYSTEM } from "@/lib/prompt-templates";

const timelineIntakeSchema = {
  type: "object",
  additionalProperties: false,
  required: ["events", "unknowns"],
  properties: {
    events: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "eventType",
          "title",
          "eventDate",
          "endDate",
          "providerName",
          "providerSpecialty",
          "facility",
          "description",
          "outcome",
        ],
        properties: {
          eventType: {
            type: "string",
            enum: [
              "doctor_visit",
              "specialist_visit",
              "er_visit",
              "hospital_admission",
              "imaging",
              "procedure",
              "vaccination",
              "other",
            ],
          },
          title: { type: "string" },
          eventDate: { type: ["string", "null"] },
          endDate: { type: ["string", "null"] },
          providerName: { type: ["string", "null"] },
          providerSpecialty: { type: ["string", "null"] },
          facility: { type: ["string", "null"] },
          description: { type: ["string", "null"] },
          outcome: { type: ["string", "null"] },
        },
      },
    },
    unknowns: {
      type: "array",
      items: { type: "string" },
    },
  },
} as const;

export type TimelineIntakeEvent = {
  eventType: string;
  title: string;
  eventDate: string | null;
  endDate: string | null;
  providerName: string | null;
  providerSpecialty: string | null;
  facility: string | null;
  description: string | null;
  outcome: string | null;
};

export type TimelineIntakeResult = {
  events: TimelineIntakeEvent[];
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
  const fallback = `OpenAI timeline intake failed with status ${response.status}`;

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

export async function parseTimelineIntake(text: string): Promise<TimelineIntakeResult> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not configured");
  }

  const model = process.env.OPENAI_INTAKE_MODEL ?? "gpt-5-mini";
  const userPrompt = [
    "Parse these medical events into structured timeline entries.",
    "Input text:",
    text,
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
          content: [{ type: "input_text", text: TIMELINE_EVENT_INTAKE_SYSTEM }],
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
          name: "timeline_event_intake",
          strict: true,
          schema: timelineIntakeSchema,
        },
      },
    }),
  });

  if (!response.ok) {
    throw new Error(await getOpenAiErrorMessage(response));
  }

  const payload = (await response.json()) as Record<string, unknown>;
  const content = parseResponsesText(payload);
  return JSON.parse(content) as TimelineIntakeResult;
}
