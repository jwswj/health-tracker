"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getAppCalendarDate } from "@/lib/calendar-date";

type Props = {
  memberId: string;
  screeningSlug: string;
  screeningName: string;
};

export function CompleteScreeningButton({
  memberId,
  screeningSlug,
  screeningName,
}: Props) {
  const [saving, setSaving] = useState(false);

  async function markCompleted() {
    setSaving(true);
    try {
      const response = await fetch(`/api/members/${memberId}/screenings`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          slug: screeningSlug,
          completedAt: getAppCalendarDate(),
        }),
      });

      if (!response.ok) {
        const error = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(error.error ?? "Failed to save screening completion");
      }

      toast.success(`${screeningName} marked as completed`);
      window.location.reload();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save completion");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Button
      size="sm"
      variant="outline"
      onClick={markCompleted}
      disabled={saving}
    >
      {saving ? (
        <>
          <Loader2 className="mr-1.5 size-3 animate-spin" />
          Saving...
        </>
      ) : (
        "Mark completed"
      )}
    </Button>
  );
}
