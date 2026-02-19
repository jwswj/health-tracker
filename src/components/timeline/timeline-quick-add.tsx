"use client";

import { useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import type { TimelineEventType } from "@/lib/types";

type ParsedEvent = {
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

type IntakeResponse = {
  ok: boolean;
  parsed: {
    events: ParsedEvent[];
    unknowns: string[];
  };
  saved: { events: number };
  warnings: string[];
  error?: string;
};

const EVENT_TYPE_OPTIONS: { value: TimelineEventType; label: string }[] = [
  { value: "doctor_visit", label: "Doctor Visit" },
  { value: "specialist_visit", label: "Specialist Visit" },
  { value: "er_visit", label: "ER Visit" },
  { value: "hospital_admission", label: "Hospital Admission" },
  { value: "imaging", label: "Imaging" },
  { value: "procedure", label: "Procedure" },
  { value: "vaccination", label: "Vaccination" },
  { value: "other", label: "Other" },
];

export function TimelineQuickAdd() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [parsing, setParsing] = useState(false);
  const [result, setResult] = useState<IntakeResponse | null>(null);

  async function handleParse() {
    if (!text.trim()) {
      toast.error("Enter some text to parse");
      return;
    }

    setParsing(true);
    setResult(null);

    try {
      const response = await fetch("/api/timeline/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: text.trim() }),
      });

      const data = (await response.json()) as IntakeResponse;
      if (!response.ok || !data.ok) {
        throw new Error(data.error || "Failed to parse");
      }

      setResult(data);
      setText("");
      toast.success(`Parsed and saved ${data.saved.events} event(s)`);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to parse");
    } finally {
      setParsing(false);
    }
  }

  return (
    <div className="w-full space-y-3">
      <div className="flex items-center gap-2">
        <Sparkles className="size-4 text-muted-foreground" />
        <h3 className="text-sm font-semibold">Add events</h3>
        <span className="text-xs text-muted-foreground">
          Describe doctor visits, procedures, imaging, ER visits, vaccinations — AI will parse them
        </span>
      </div>

      <Textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Saw Dr Johnson (orthopaedic surgeon) at Melbourne Private on 15 Nov 2025 about right knee. Referred for MRI.&#10;ER visit Royal Melbourne 3 Jan 2026, chest pain, discharged same day, all clear.&#10;Flu vaccination at pharmacy 1 March 2025."
        className="min-h-28 w-full"
        disabled={parsing}
      />

      <Button onClick={handleParse} disabled={parsing || !text.trim()}>
        {parsing ? (
          <>
            <Loader2 className="mr-2 size-4 animate-spin" />
            Parsing...
          </>
        ) : (
          <>
            <Sparkles className="mr-2 size-4" />
            Parse and Save
          </>
        )}
      </Button>

      {result && (
        <div className="space-y-3 rounded-lg border bg-muted/20 p-4">
          {result.warnings.length > 0 && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">Warnings:</p>
              <div className="flex flex-wrap gap-1">
                {result.warnings.map((warning) => (
                  <Badge key={warning} variant="outline" className="text-xs">
                    {warning}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          <p className="text-sm font-medium">
            Saved {result.saved.events} event{result.saved.events !== 1 ? "s" : ""}
          </p>
          <div className="space-y-2">
            {result.parsed.events.map((event, i) => (
              <div
                key={i}
                className="rounded-md border bg-background p-3 text-sm space-y-1"
              >
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="text-xs">
                    {EVENT_TYPE_OPTIONS.find((o) => o.value === event.eventType)?.label ?? event.eventType}
                  </Badge>
                  <span className="font-medium">{event.title}</span>
                </div>
                {event.eventDate && (
                  <p className="text-xs text-muted-foreground">
                    Date: {event.eventDate}
                    {event.endDate ? ` to ${event.endDate}` : ""}
                  </p>
                )}
                {event.providerName && (
                  <p className="text-xs text-muted-foreground">
                    Provider: {event.providerName}
                    {event.providerSpecialty ? ` (${event.providerSpecialty})` : ""}
                  </p>
                )}
                {event.facility && (
                  <p className="text-xs text-muted-foreground">
                    Facility: {event.facility}
                  </p>
                )}
                {event.description && (
                  <p className="text-xs">{event.description}</p>
                )}
                {event.outcome && (
                  <p className="text-xs text-muted-foreground">
                    Outcome: {event.outcome}
                  </p>
                )}
              </div>
            ))}
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => setResult(null)}
          >
            Dismiss
          </Button>
        </div>
      )}
    </div>
  );
}
