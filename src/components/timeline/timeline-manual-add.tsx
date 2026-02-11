"use client";

import { useState } from "react";
import { Loader2, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { TimelineEventType } from "@/lib/types";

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

export function TimelineManualAdd() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    eventType: "doctor_visit" as string,
    title: "",
    eventDate: "",
    endDate: "",
    providerName: "",
    providerSpecialty: "",
    facility: "",
    description: "",
    outcome: "",
  });

  function resetForm() {
    setForm({
      eventType: "doctor_visit",
      title: "",
      eventDate: "",
      endDate: "",
      providerName: "",
      providerSpecialty: "",
      facility: "",
      description: "",
      outcome: "",
    });
  }

  async function handleSave() {
    if (!form.title.trim() || !form.eventDate) {
      toast.error("Title and date are required");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch("/api/timeline/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventType: form.eventType,
          title: form.title,
          eventDate: form.eventDate,
          endDate: form.endDate || null,
          providerName: form.providerName || null,
          providerSpecialty: form.providerSpecialty || null,
          facility: form.facility || null,
          description: form.description || null,
          outcome: form.outcome || null,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to save");
      }

      toast.success("Event added");
      resetForm();
      setOpen(false);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  if (!open) {
    return (
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Plus className="mr-2 size-4" />
        Add Event
      </Button>
    );
  }

  return (
    <div className="rounded-lg border p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Add Event</h3>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => {
            resetForm();
            setOpen(false);
          }}
        >
          <X className="size-4" />
        </Button>
      </div>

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
            placeholder="e.g. GP annual check-up"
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
          <Label>End Date (optional)</Label>
          <Input
            type="date"
            value={form.endDate}
            onChange={(e) => setForm((p) => ({ ...p, endDate: e.target.value }))}
          />
        </div>
        <div className="space-y-1">
          <Label>Provider Name</Label>
          <Input
            placeholder="e.g. Dr Johnson"
            value={form.providerName}
            onChange={(e) => setForm((p) => ({ ...p, providerName: e.target.value }))}
          />
        </div>
        <div className="space-y-1">
          <Label>Specialty</Label>
          <Input
            placeholder="e.g. Orthopaedic Surgeon"
            value={form.providerSpecialty}
            onChange={(e) => setForm((p) => ({ ...p, providerSpecialty: e.target.value }))}
          />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label>Facility</Label>
          <Input
            placeholder="e.g. Melbourne Private Hospital"
            value={form.facility}
            onChange={(e) => setForm((p) => ({ ...p, facility: e.target.value }))}
          />
        </div>
      </div>

      <div className="space-y-1">
        <Label>Description</Label>
        <Textarea
          placeholder="Additional details..."
          value={form.description}
          onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
          className="min-h-16"
        />
      </div>

      <div className="space-y-1">
        <Label>Outcome</Label>
        <Input
          placeholder="e.g. Referred for MRI"
          value={form.outcome}
          onChange={(e) => setForm((p) => ({ ...p, outcome: e.target.value }))}
        />
      </div>

      <div className="flex gap-2">
        <Button onClick={handleSave} disabled={saving}>
          {saving ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" />
              Saving...
            </>
          ) : (
            "Save Event"
          )}
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            resetForm();
            setOpen(false);
          }}
        >
          Cancel
        </Button>
      </div>
    </div>
  );
}
