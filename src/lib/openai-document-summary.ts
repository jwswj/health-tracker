type DocumentCategory = "lab_report" | "medical_report";

type SummaryResult = {
  title: string;
  summary: string;
};

const summarySchema = {
  type: "object",
  additionalProperties: false,
  required: ["title", "summary"],
  properties: {
    title: { type: "string" },
    summary: { type: "string" },
  },
} as const;

const DOCUMENT_SUMMARY_SYSTEM = `You summarize patient-uploaded medical text.

Return valid JSON only.
- title: short, specific, and useful for a document list (max 80 chars).
- summary: concise one-paragraph summary (max 320 chars).
- Do not invent details.
- If exact modality/type is unclear, use neutral clinical wording.`;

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

export async function generateDocumentSummary(
  content: string,
  category: DocumentCategory
): Promise<SummaryResult> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not configured");
  }

  const model = process.env.OPENAI_DOCUMENT_SUMMARY_MODEL ?? process.env.OPENAI_INTAKE_MODEL ?? "gpt-5-mini";
  const prompt = [
    `Category: ${category === "lab_report" ? "Lab report" : "Medical report"}`,
    "Generate a title and short summary for this uploaded text.",
    "Text:",
    content,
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
          content: [{ type: "input_text", text: DOCUMENT_SUMMARY_SYSTEM }],
        },
        {
          role: "user",
          content: [{ type: "input_text", text: prompt }],
        },
      ],
      reasoning: {
        effort: "low",
      },
      text: {
        format: {
          type: "json_schema",
          name: "document_summary",
          strict: true,
          schema: summarySchema,
        },
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`OpenAI document summary failed with status ${response.status}`);
  }

  const payload = (await response.json()) as Record<string, unknown>;
  const output = parseResponsesText(payload);
  const parsed = JSON.parse(output) as SummaryResult;

  return {
    title: parsed.title.trim(),
    summary: parsed.summary.trim(),
  };
}
