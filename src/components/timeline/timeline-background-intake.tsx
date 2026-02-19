"use client";

import { useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

type IntakeResponse = {
  ok: boolean;
  parsed: { summary: string };
  suggested?: { profile?: { summary?: string | null } };
  autoSaved?: boolean;
  requiresReview?: boolean;
  confidence?: number;
  followUpQuestions?: string[];
  saved: {
    surgeries: number;
    medications: number;
  } | null;
  warnings: string[];
  error?: string;
};

type TimelineIntakeResponse = {
  ok: boolean;
  parsed: {
    events: Array<{
      eventType: string;
      title: string;
      eventDate: string | null;
      endDate: string | null;
      providerName: string | null;
      providerSpecialty: string | null;
      facility: string | null;
      description: string | null;
      outcome: string | null;
    }>;
    unknowns: string[];
  };
  saved: { events: number };
  warnings: string[];
  error?: string;
};

type ClarificationMessage = {
  id: string;
  role: "assistant" | "user";
  content: string;
};

function composeBackgroundForParse(
  baseBackground: string,
  messages: ClarificationMessage[]
) {
  const replies = messages
    .filter((message) => message.role === "user")
    .map((message) => message.content.trim())
    .filter((reply) => reply.length > 0);

  if (replies.length === 0) {
    return baseBackground.trim();
  }

  const context = replies.map((reply, index) => `${index + 1}. ${reply}`).join("\n");
  return `${baseBackground.trim()}\n\nClarifications provided by patient:\n${context}`;
}

export function TimelineBackgroundIntake() {
  const router = useRouter();
  const [backgroundText, setBackgroundText] = useState("");
  const [parsing, setParsing] = useState(false);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [requiresReview, setRequiresReview] = useState(false);
  const [parseConfidence, setParseConfidence] = useState<number | null>(null);
  const [lastSummary, setLastSummary] = useState<string | null>(null);
  const [lastAutoSaved, setLastAutoSaved] = useState(false);
  const [lastEventCount, setLastEventCount] = useState<number | null>(null);
  const [clarificationMessages, setClarificationMessages] = useState<
    ClarificationMessage[]
  >([]);
  const [clarificationInput, setClarificationInput] = useState("");

  async function runParse(options?: {
    clarificationReply?: string;
    forceSave?: boolean;
    resetConversation?: boolean;
  }) {
    if (!backgroundText.trim()) {
      toast.error("Enter your medical background first.");
      return;
    }

    const resetConversation = options?.resetConversation ?? false;
    const forceSave = options?.forceSave ?? false;
    const trimmedReply = options?.clarificationReply?.trim() ?? "";

    const baseMessages = resetConversation ? [] : clarificationMessages;
    const nextMessages = trimmedReply
      ? [
          ...baseMessages,
          { id: crypto.randomUUID(), role: "user" as const, content: trimmedReply },
        ]
      : baseMessages;

    if (resetConversation) {
      setWarnings([]);
      setRequiresReview(false);
      setLastAutoSaved(false);
      setClarificationMessages([]);
      setClarificationInput("");
    }

    if (trimmedReply) {
      setClarificationMessages(nextMessages);
      setClarificationInput("");
    }

    setParsing(true);

    try {
      const parsePayloadText = composeBackgroundForParse(backgroundText, nextMessages);
      const response = await fetch("/api/profile/background/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          backgroundText: parsePayloadText,
          autoSaveIfConfident: true,
          previewOnly: false,
          forceSave,
        }),
      });

      const data = (await response.json()) as IntakeResponse;
      if (!response.ok || !data.ok) {
        throw new Error(data.error || "Failed to parse background");
      }

      setLastSummary(data.suggested?.profile?.summary ?? data.parsed.summary ?? null);
      setWarnings(data.warnings ?? []);
      setParseConfidence(data.confidence ?? null);

      if (data.autoSaved) {
        let timelineSavedEvents = 0;
        let timelineWarnings: string[] = [];

        try {
          const timelineResponse = await fetch("/api/timeline/intake", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              text: parsePayloadText,
              skipSurgeryLikeProcedures: true,
            }),
          });

          const timelineData = (await timelineResponse.json()) as TimelineIntakeResponse;
          if (!timelineResponse.ok || !timelineData.ok) {
            throw new Error(
              timelineData.error || "Failed to parse timeline events from intake text"
            );
          }

          timelineSavedEvents = timelineData.saved.events ?? 0;
          timelineWarnings = timelineData.warnings ?? [];
          setLastEventCount(timelineSavedEvents);
        } catch (timelineError) {
          timelineWarnings.push(
            timelineError instanceof Error
              ? timelineError.message
              : "Timeline event parsing failed after background save"
          );
          setLastEventCount(0);
        }

        setWarnings([...(data.warnings ?? []), ...timelineWarnings]);
        setRequiresReview(false);
        setLastAutoSaved(true);
        setClarificationMessages([]);
        setClarificationInput("");
        toast.success(
          `Saved ${data.saved?.surgeries ?? 0} surgery record(s), ${data.saved?.medications ?? 0} medication record(s), and ${timelineSavedEvents} timeline event(s)`
        );
        router.refresh();
        return;
      }

      setRequiresReview(Boolean(data.requiresReview));
      setLastAutoSaved(false);
      setLastEventCount(null);

      const shouldAskClarifyingQuestions =
        (data.confidence ?? 1) < 0.8 &&
        Boolean(data.requiresReview) &&
        (data.followUpQuestions?.length ?? 0) > 0;

      if (shouldAskClarifyingQuestions) {
        const existingAssistant = new Set(
          nextMessages
            .filter((message) => message.role === "assistant")
            .map((message) => message.content)
        );
        const assistantMessages = (data.followUpQuestions ?? [])
          .filter((question) => !existingAssistant.has(question))
          .map((question) => ({
            id: crypto.randomUUID(),
            role: "assistant" as const,
            content: question,
          }));
        setClarificationMessages([...nextMessages, ...assistantMessages]);
        toast.message("More detail needed", {
          description:
            "Answer the follow-up questions below and I will re-parse your history.",
        });
      } else {
        setClarificationMessages(nextMessages);
        toast.message("Parsed", {
          description: "Review was required. You can continue clarifying or save anyway.",
        });
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to parse background");
    } finally {
      setParsing(false);
    }
  }

  async function submitClarification() {
    const text = clarificationInput.trim();
    if (!text) return;
    await runParse({ clarificationReply: text });
  }

  const showClarificationChat =
    requiresReview &&
    (parseConfidence ?? 1) < 0.8 &&
    clarificationMessages.length > 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Add to Timeline (AI Intake)</CardTitle>
        <CardDescription>
          Describe surgeries, medications, visits, imaging, and other medical events in
          one place. Confidence and follow-up questions are used before saving.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Textarea
          value={backgroundText}
          onChange={(event) => setBackgroundText(event.target.value)}
          placeholder="Example: 2020 June 8 ACL revision surgery, mosaicplasty and LM root repair; surgeon Dr Jones at UCSF. Saw cardiologist on 2024-11-02 for chest pain, ECG normal. MRI lumbar spine Jan 2025."
          className="min-h-32"
          disabled={parsing}
        />

        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() => void runParse({ resetConversation: true })}
            disabled={parsing}
          >
            {parsing ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" />
                Parsing...
              </>
            ) : (
              <>
                <Sparkles className="mr-2 size-4" />
                Parse and Save All
              </>
            )}
          </Button>
          {requiresReview && (
            <Button
              variant="outline"
              onClick={() => void runParse({ forceSave: true })}
              disabled={parsing}
            >
              Save Anyway
            </Button>
          )}
        </div>

        {(parseConfidence !== null || lastAutoSaved || requiresReview) && (
          <div className="flex flex-wrap items-center gap-2">
            {parseConfidence !== null && (
              <Badge variant="outline">
                Confidence {(parseConfidence * 100).toFixed(0)}%
              </Badge>
            )}
            {lastAutoSaved && <Badge variant="secondary">Auto-saved</Badge>}
            {requiresReview && <Badge variant="destructive">Needs review</Badge>}
            {lastEventCount !== null && (
              <Badge variant="outline">
                Timeline events saved: {lastEventCount}
              </Badge>
            )}
          </div>
        )}

        {lastSummary && (
          <p className="text-sm text-muted-foreground">{lastSummary}</p>
        )}

        {warnings.length > 0 && (
          <ul className="space-y-1 text-sm text-muted-foreground">
            {warnings.map((warning) => (
              <li key={warning}>- {warning}</li>
            ))}
          </ul>
        )}

        {showClarificationChat && (
          <div className="space-y-3">
            <div className="max-h-72 space-y-3 overflow-y-auto rounded-md border bg-muted/20 p-3">
              {clarificationMessages.map((message) => (
                <div
                  key={message.id}
                  className={
                    message.role === "user"
                      ? "flex justify-end"
                      : "flex justify-start"
                  }
                >
                  <div
                    className={
                      message.role === "user"
                        ? "max-w-[85%] rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground"
                        : "max-w-[85%] rounded-lg border bg-background px-3 py-2 text-sm"
                    }
                  >
                    {message.content}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              <Input
                placeholder="Type your clarification..."
                value={clarificationInput}
                onChange={(event) => setClarificationInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void submitClarification();
                  }
                }}
                disabled={parsing}
              />
              <Button
                onClick={() => void submitClarification()}
                disabled={parsing || !clarificationInput.trim()}
              >
                {parsing ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Re-parsing...
                  </>
                ) : (
                  "Send"
                )}
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
