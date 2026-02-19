"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { TimelineEntry, TimelineEventType } from "@/lib/types";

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

type Props = {
  entry: TimelineEntry;
  onCancel: () => void;
  onSaved: () => void;
};

export function TimelineEditForm({ entry, onCancel, onSaved }: Props) {
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    eventType: entry.eventType,
    title: entry.title,
    eventDate: entry.date,
    endDate: entry.endDate ?? "",
    description: entry.description ?? "",
    outcome: entry.outcome ?? "",
  });

  async function handleSave() {
    if (!form.title.trim() || !form.eventDate) {
      toast.error("Title and date are required");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch(
        `/api/timeline/events/${entry.sourceRecordId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            eventType: form.eventType,
            title: form.title,
            eventDate: form.eventDate,
            endDate: form.endDate || null,
            description: form.description || null,
            outcome: form.outcome || null,
          }),
        }
      );

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to update");
      }

      toast.success("Event updated");
      onSaved();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="relative flex gap-4 pb-6">
      <div className="relative flex flex-col items-center">
        <div className="z-10 size-8 shrink-0 rounded-full bg-primary/20" />
      </div>
      <div className="flex-1 space-y-3 rounded-md border p-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label>Event Type</Label>
            <select
              value={form.eventType}
              onChange={(e) => setForm((p) => ({ ...p, eventType: e.target.value }))}
              className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
            >
              {EVENT_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label>Title</Label>
            <Input
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
            />
          </div>
          <div className="space-y-1">
            <Label>Date</Label>
            <Input
              type="date"
              value={form.eventDate}
              onChange={(e) => setForm((p) => ({ ...p, eventDate: e.target.value }))}
            />
          </div>
          <div className="space-y-1">
            <Label>End Date</Label>
            <Input
              type="date"
              value={form.endDate}
              onChange={(e) => setForm((p) => ({ ...p, endDate: e.target.value }))}
            />
          </div>
        </div>
        <div className="space-y-1">
          <Label>Description</Label>
          <Textarea
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            className="min-h-16"
          />
        </div>
        <div className="space-y-1">
          <Label>Outcome</Label>
          <Input
            value={form.outcome}
            onChange={(e) => setForm((p) => ({ ...p, outcome: e.target.value }))}
          />
        </div>
        <div className="flex gap-2">
          <Button onClick={handleSave} disabled={saving} size="sm">
            {saving ? (
              <>
                <Loader2 className="mr-1.5 size-3 animate-spin" />
                Saving...
              </>
            ) : (
              "Save"
            )}
          </Button>
          <Button variant="outline" size="sm" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </div>
    </div>
  );
}
