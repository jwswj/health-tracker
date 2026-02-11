"use client";

import { useState } from "react";
import { format } from "date-fns";
import {
  Stethoscope,
  UserRound,
  Siren,
  BedDouble,
  ScanLine,
  Scissors,
  Syringe,
  Pill,
  TestTubes,
  FileText,
  Calendar,
  ChevronDown,
  ChevronUp,
  Pencil,
  Trash2,
  Loader2,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { TimelineEntry } from "@/lib/types";
import { TimelineEditForm } from "./timeline-edit-form";

const iconMap: Record<string, typeof Calendar> = {
  doctor_visit: Stethoscope,
  specialist_visit: UserRound,
  er_visit: Siren,
  hospital_admission: BedDouble,
  imaging: ScanLine,
  procedure: Scissors,
  vaccination: Syringe,
  surgery: Scissors,
  medication_start: Pill,
  medication_end: Pill,
  lab_report: TestTubes,
  medical_report: FileText,
  health_summary: Sparkles,
  other: Calendar,
};

const colorMap: Record<string, string> = {
  doctor_visit: "bg-blue-500",
  specialist_visit: "bg-purple-500",
  er_visit: "bg-red-500",
  hospital_admission: "bg-red-400",
  imaging: "bg-cyan-500",
  procedure: "bg-orange-500",
  vaccination: "bg-green-500",
  surgery: "bg-orange-600",
  medication_start: "bg-emerald-500",
  medication_end: "bg-amber-500",
  lab_report: "bg-indigo-500",
  medical_report: "bg-slate-500",
  health_summary: "bg-amber-500",
  other: "bg-gray-500",
};

const labelMap: Record<string, string> = {
  doctor_visit: "Doctor Visit",
  specialist_visit: "Specialist",
  er_visit: "ER Visit",
  hospital_admission: "Hospital",
  imaging: "Imaging",
  procedure: "Procedure",
  vaccination: "Vaccination",
  surgery: "Surgery",
  medication_start: "Medication",
  medication_end: "Medication",
  lab_report: "Lab Report",
  medical_report: "Medical Report",
  health_summary: "Health Summary",
  other: "Other",
};

export function TimelineEntryCard({ entry }: { entry: TimelineEntry }) {
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const router = useRouter();

  const Icon = iconMap[entry.eventType] ?? Calendar;
  const dotColor = colorMap[entry.eventType] ?? "bg-gray-500";
  const label = labelMap[entry.eventType] ?? entry.eventType;
  const isEditable = entry.source === "timeline_event";

  async function handleDelete() {
    if (!confirm("Delete this event?")) return;
    setDeleting(true);
    try {
      const response = await fetch(`/api/timeline/events/${entry.sourceRecordId}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to delete");
      }
      toast.success("Event deleted");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to delete");
    } finally {
      setDeleting(false);
    }
  }

  const formattedDate = (() => {
    try {
      return format(new Date(entry.date + "T00:00:00"), "d MMM yyyy");
    } catch {
      return entry.date;
    }
  })();

  if (editing && isEditable) {
    return (
      <TimelineEditForm
        entry={entry}
        onCancel={() => setEditing(false)}
        onSaved={() => {
          setEditing(false);
          router.refresh();
        }}
      />
    );
  }

  return (
    <div className="relative flex gap-4 pb-6">
      {/* Dot on the vertical line */}
      <div className="relative flex flex-col items-center">
        <div
          className={cn(
            "z-10 flex size-8 shrink-0 items-center justify-center rounded-full text-white",
            dotColor
          )}
        >
          <Icon className="size-4" />
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          className="flex w-full items-start gap-2 text-left"
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs text-muted-foreground font-mono">
                {formattedDate}
              </span>
              <Badge variant="outline" className="text-xs">
                {label}
              </Badge>
            </div>
            <p className="mt-0.5 text-sm font-medium leading-snug truncate">
              {entry.title}
            </p>
            {entry.subtitle && (
              <p className="text-xs text-muted-foreground truncate">
                {entry.subtitle}
              </p>
            )}
          </div>
          <div className="shrink-0 pt-1 text-muted-foreground">
            {expanded ? (
              <ChevronUp className="size-4" />
            ) : (
              <ChevronDown className="size-4" />
            )}
          </div>
        </button>

        {expanded && (
          <div className="mt-2 space-y-2 rounded-md border bg-muted/30 p-3 text-sm">
            {entry.description && (
              <div>
                <span className="font-medium text-muted-foreground">Description: </span>
                {entry.description}
              </div>
            )}
            {entry.outcome && (
              <div>
                <span className="font-medium text-muted-foreground">Outcome: </span>
                {entry.outcome}
              </div>
            )}
            {entry.endDate && (
              <div>
                <span className="font-medium text-muted-foreground">End date: </span>
                {(() => {
                  try {
                    return format(new Date(entry.endDate + "T00:00:00"), "d MMM yyyy");
                  } catch {
                    return entry.endDate;
                  }
                })()}
              </div>
            )}
            {entry.documentId && (
              <div>
                <Link
                  href={`/documents/${entry.documentId}`}
                  className="text-primary underline text-xs"
                >
                  View linked document
                </Link>
              </div>
            )}
            {isEditable && (
              <div className="flex gap-2 pt-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setEditing(true)}
                >
                  <Pencil className="mr-1.5 size-3" />
                  Edit
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleDelete}
                  disabled={deleting}
                >
                  {deleting ? (
                    <Loader2 className="mr-1.5 size-3 animate-spin" />
                  ) : (
                    <Trash2 className="mr-1.5 size-3" />
                  )}
                  Delete
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
