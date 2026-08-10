"use client";

import { useEffect, useState } from "react";
import { differenceInDays } from "date-fns";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import type {
  MedicationRecommendationSource,
  ProfileMedication,
  ProfileSmokingHistory,
  ProfileSubstanceUse,
  SmokingProductType,
  SubstanceType,
  SubstanceUsageStatus,
} from "@/lib/types";

type TriState = "unknown" | "yes" | "no";

type ProfileForm = {
  fullName: string;
  dateOfBirth: string;
  sex: "" | "male" | "female" | "other";
  hasCervix: TriState;
  sexuallyActive: TriState;
  ongoingStiRisk: boolean;
  postmenopausal: boolean;
  prostateCancerRisk: "average" | "moderate" | "high";
  diabetesDiagnosed: boolean;
  kidneyRiskFactors: boolean;
  highRiskLungCancer: boolean;
  skinCancerHighRisk: boolean;
};

type EditableMedication = {
  id: string;
  medication_name: string;
  dose: string;
  frequency: string;
  recommended_by: string;
  recommendation_source: MedicationRecommendationSource;
  recommendation_location: string;
  start_date: string;
  start_date_source: string;
  end_date: string;
  end_date_source: string;
  is_current: boolean;
  notes: string;
};

type EditableSmokingHistory = {
  id: string;
  product_type: SmokingProductType;
  started_on: string;
  ended_on: string;
  is_current: boolean;
  units_per_day: string;
  unit_label: string;
  notes: string;
};

type EditableSubstanceUse = {
  id: string;
  substance: SubstanceType;
  usage_status: SubstanceUsageStatus;
  frequency: string;
  started_on: string;
  ended_on: string;
  is_current: boolean;
  notes: string;
};

const smokingUnitDefaults: Record<SmokingProductType, string> = {
  cigarettes: "cigarettes/day",
  nicotine_pouches: "pouches/day",
  marijuana: "uses/day",
};

function boolToTriState(value: boolean | null | undefined): TriState {
  if (value === true) return "yes";
  if (value === false) return "no";
  return "unknown";
}

function triStateToBool(value: TriState): boolean | null {
  if (value === "yes") return true;
  if (value === "no") return false;
  return null;
}

function firstOfCurrentMonth() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${now.getFullYear()}-${month}-01`;
}

function toEditableMedications(rows: ProfileMedication[]) {
  return rows.map((row) => ({
    id: row.id,
    medication_name: row.medication_name ?? "",
    dose: row.dose ?? "",
    frequency: row.frequency ?? "",
    recommended_by: row.recommended_by ?? "",
    recommendation_source: row.recommendation_source ?? "unknown",
    recommendation_location: row.recommendation_location ?? "",
    start_date: row.start_date ?? "",
    start_date_source: "exact",
    end_date: row.end_date ?? "",
    end_date_source: row.end_date ? "exact" : "current",
    is_current: row.is_current ?? false,
    notes: row.notes ?? "",
  }));
}

function toEditableSmokingHistory(rows: ProfileSmokingHistory[]) {
  return rows.map((row) => ({
    id: row.id,
    product_type: row.product_type,
    started_on: row.started_on ?? "",
    ended_on: row.ended_on ?? "",
    is_current: row.is_current,
    units_per_day: row.units_per_day != null ? String(row.units_per_day) : "",
    unit_label: row.unit_label ?? smokingUnitDefaults[row.product_type],
    notes: row.notes ?? "",
  }));
}

function toEditableSubstanceUse(rows: ProfileSubstanceUse[]) {
  return rows.map((row) => ({
    id: row.id,
    substance: row.substance,
    usage_status: row.usage_status,
    frequency: row.frequency ?? "",
    started_on: row.started_on ?? "",
    ended_on: row.ended_on ?? "",
    is_current: row.is_current,
    notes: row.notes ?? "",
  }));
}

function getDurationLabel(start: string, end: string, isCurrent: boolean) {
  if (!start) return null;
  const started = new Date(`${start}T00:00:00Z`);
  const finished = isCurrent
    ? new Date()
    : end
      ? new Date(`${end}T00:00:00Z`)
      : null;

  if (Number.isNaN(started.getTime()) || !finished || Number.isNaN(finished.getTime())) {
    return null;
  }

  const days = Math.max(0, differenceInDays(finished, started));
  const years = days / 365.25;
  if (years < 1) {
    return `${Math.round(days / 30)} months`;
  }
  return `${years.toFixed(1)} years`;
}

export default function DetailsPage() {
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingMedications, setSavingMedications] = useState(false);
  const [savingSmoking, setSavingSmoking] = useState(false);
  const [savingSubstanceUse, setSavingSubstanceUse] = useState(false);
  const [editableMedications, setEditableMedications] = useState<EditableMedication[]>([]);
  const [editableSmokingHistory, setEditableSmokingHistory] = useState<EditableSmokingHistory[]>([]);
  const [editableSubstanceUse, setEditableSubstanceUse] = useState<EditableSubstanceUse[]>([]);
  const [form, setForm] = useState<ProfileForm>({
    fullName: "",
    dateOfBirth: "",
    sex: "",
    hasCervix: "unknown",
    sexuallyActive: "unknown",
    ongoingStiRisk: false,
    postmenopausal: false,
    prostateCancerRisk: "average",
    diabetesDiagnosed: false,
    kidneyRiskFactors: false,
    highRiskLungCancer: false,
    skinCancerHighRisk: false,
  });

  useEffect(() => {
    async function loadDetails() {
      try {
        const response = await fetch("/api/profile/details");
        if (!response.ok) {
          throw new Error("Failed to load profile details");
        }

        const { profile, medications, smokingHistory, substanceUse } =
          (await response.json()) as {
            profile: {
              full_name: string | null;
              date_of_birth: string | null;
              sex: "male" | "female" | "other" | null;
              has_cervix: boolean | null;
              sexually_active: boolean | null;
              ongoing_sti_risk: boolean;
              postmenopausal: boolean;
              prostate_cancer_risk: "average" | "moderate" | "high";
              diabetes_diagnosed: boolean;
              kidney_risk_factors: boolean;
              high_risk_lung_cancer: boolean;
              skin_cancer_high_risk: boolean;
            };
            medications: ProfileMedication[];
            smokingHistory: ProfileSmokingHistory[];
            substanceUse: ProfileSubstanceUse[];
          };

        setForm({
          fullName: profile.full_name ?? "",
          dateOfBirth: profile.date_of_birth ?? "",
          sex: profile.sex ?? "",
          hasCervix: boolToTriState(profile.has_cervix),
          sexuallyActive: boolToTriState(profile.sexually_active),
          ongoingStiRisk: profile.ongoing_sti_risk ?? false,
          postmenopausal: profile.postmenopausal ?? false,
          prostateCancerRisk: profile.prostate_cancer_risk ?? "average",
          diabetesDiagnosed: profile.diabetes_diagnosed ?? false,
          kidneyRiskFactors: profile.kidney_risk_factors ?? false,
          highRiskLungCancer: profile.high_risk_lung_cancer ?? false,
          skinCancerHighRisk: profile.skin_cancer_high_risk ?? false,
        });
        setEditableMedications(toEditableMedications(medications ?? []));
        setEditableSmokingHistory(toEditableSmokingHistory(smokingHistory ?? []));
        setEditableSubstanceUse(toEditableSubstanceUse(substanceUse ?? []));
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Failed to load profile");
      } finally {
        setLoading(false);
      }
    }

    void loadDetails();
  }, []);

  async function persistBasicProfile() {
    const response = await fetch("/api/profile/details", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: form.fullName.trim() || null,
        dateOfBirth: form.dateOfBirth || null,
        sex: form.sex || null,
        hasCervix: triStateToBool(form.hasCervix),
        sexuallyActive: triStateToBool(form.sexuallyActive),
        ongoingStiRisk: form.ongoingStiRisk,
        postmenopausal: form.postmenopausal,
        prostateCancerRisk: form.prostateCancerRisk,
        diabetesDiagnosed: form.diabetesDiagnosed,
        kidneyRiskFactors: form.kidneyRiskFactors,
        highRiskLungCancer: form.highRiskLungCancer,
        skinCancerHighRisk: form.skinCancerHighRisk,
      }),
    });

    if (!response.ok) {
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      throw new Error(data.error ?? "Failed to save profile");
    }
  }

  async function saveBasicProfile() {
    setSavingProfile(true);
    try {
      await persistBasicProfile();
      toast.success("Profile and risk details saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save profile");
    } finally {
      setSavingProfile(false);
    }
  }

  function addMedication() {
    setEditableMedications((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        medication_name: "",
        dose: "",
        frequency: "",
        recommended_by: "",
        recommendation_source: "unknown",
        recommendation_location: "",
        start_date: firstOfCurrentMonth(),
        start_date_source: "manual",
        end_date: "",
        end_date_source: "current",
        is_current: true,
        notes: "",
      },
    ]);
  }

  function removeMedication(id: string) {
    setEditableMedications((prev) => prev.filter((row) => row.id !== id));
  }

  function updateMedication(id: string, patch: Partial<EditableMedication>) {
    setEditableMedications((prev) =>
      prev.map((row) => (row.id === id ? { ...row, ...patch } : row))
    );
  }

  async function persistMedications() {
    const rows = editableMedications
      .map((row) => {
        const name = row.medication_name.trim();
        const startDate = row.start_date || firstOfCurrentMonth();
        const endDate = row.is_current ? null : row.end_date || firstOfCurrentMonth();

        return {
          medication_name: name,
          dose: row.dose.trim() || null,
          frequency: row.frequency.trim() || null,
          recommended_by: row.recommended_by.trim() || null,
          recommendation_source: row.recommendation_source,
          recommendation_location: row.recommendation_location.trim() || null,
          start_date: startDate,
          end_date: endDate,
          is_current: row.is_current,
          notes: row.notes.trim() || null,
        };
      })
      .filter((row) => row.medication_name.length > 0);

    const response = await fetch("/api/profile/details", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ medications: rows }),
    });
    if (!response.ok) {
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      throw new Error(data.error ?? "Failed to save medications");
    }
  }

  async function saveMedications() {
    setSavingMedications(true);
    try {
      await persistMedications();
      toast.success("Medication history saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save medications");
    } finally {
      setSavingMedications(false);
    }
  }

  function addSmokingEntry() {
    setEditableSmokingHistory((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        product_type: "cigarettes",
        started_on: firstOfCurrentMonth(),
        ended_on: "",
        is_current: true,
        units_per_day: "",
        unit_label: smokingUnitDefaults.cigarettes,
        notes: "",
      },
    ]);
  }

  function updateSmokingEntry(id: string, patch: Partial<EditableSmokingHistory>) {
    setEditableSmokingHistory((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        const next = { ...row, ...patch };
        if (patch.product_type) {
          next.unit_label = smokingUnitDefaults[patch.product_type];
        }
        return next;
      })
    );
  }

  function removeSmokingEntry(id: string) {
    setEditableSmokingHistory((prev) => prev.filter((row) => row.id !== id));
  }

  async function persistSmokingHistory() {
    const rows = editableSmokingHistory
      .map((row) => {
        const unitsPerDay = Number.parseFloat(row.units_per_day);
        return {
          product_type: row.product_type,
          started_on: row.started_on,
          ended_on: row.is_current ? null : row.ended_on || null,
          is_current: row.is_current,
          units_per_day: Number.isFinite(unitsPerDay) ? unitsPerDay : null,
          unit_label: row.unit_label.trim() || smokingUnitDefaults[row.product_type],
          notes: row.notes.trim() || null,
        };
      })
      .filter((row) => row.started_on);

    const response = await fetch("/api/profile/details", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ smokingHistory: rows }),
    });
    if (!response.ok) {
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      throw new Error(data.error ?? "Failed to save smoking history");
    }
  }

  async function saveSmokingHistory() {
    setSavingSmoking(true);
    try {
      await persistSmokingHistory();
      toast.success("Smoking history saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save smoking history");
    } finally {
      setSavingSmoking(false);
    }
  }

  function addSubstanceEntry() {
    setEditableSubstanceUse((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        substance: "alcohol",
        usage_status: "current",
        frequency: "",
        started_on: firstOfCurrentMonth(),
        ended_on: "",
        is_current: true,
        notes: "",
      },
    ]);
  }

  function updateSubstanceEntry(id: string, patch: Partial<EditableSubstanceUse>) {
    setEditableSubstanceUse((prev) =>
      prev.map((row) => (row.id === id ? { ...row, ...patch } : row))
    );
  }

  function removeSubstanceEntry(id: string) {
    setEditableSubstanceUse((prev) => prev.filter((row) => row.id !== id));
  }

  async function persistSubstanceUse() {
    const rows = editableSubstanceUse.map((row) => ({
      substance: row.substance,
      usage_status: row.usage_status,
      frequency: row.frequency.trim() || null,
      started_on: row.started_on || null,
      ended_on: row.is_current ? null : row.ended_on || null,
      is_current: row.is_current,
      notes: row.notes.trim() || null,
    }));

    const response = await fetch("/api/profile/details", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ substanceUse: rows }),
    });
    if (!response.ok) {
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      throw new Error(data.error ?? "Failed to save substance use");
    }
  }

  async function saveSubstanceUse() {
    setSavingSubstanceUse(true);
    try {
      await persistSubstanceUse();
      toast.success("Substance use saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save substance use");
    } finally {
      setSavingSubstanceUse(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <Loader2 className="size-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Details</h1>
        <p className="text-muted-foreground">
          Manage profile, global screening risk flags, smoking durations, medications, and substance usage.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Personal Details & Screening Risk Profile</CardTitle>
          <CardDescription>
            These fields power global screening eligibility and personalized reminders.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="fullName">Full Name</Label>
              <Input
                id="fullName"
                value={form.fullName}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, fullName: event.target.value }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="dob">Date of Birth</Label>
              <Input
                id="dob"
                type="date"
                value={form.dateOfBirth}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, dateOfBirth: event.target.value }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sex">Sex</Label>
              <select
                id="sex"
                value={form.sex}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    sex: event.target.value as ProfileForm["sex"],
                  }))
                }
                className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
              >
                <option value="">Select</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="prostateRisk">Prostate Cancer Risk</Label>
              <select
                id="prostateRisk"
                value={form.prostateCancerRisk}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    prostateCancerRisk: event.target.value as ProfileForm["prostateCancerRisk"],
                  }))
                }
                className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
              >
                <option value="average">Average risk</option>
                <option value="moderate">Moderate risk</option>
                <option value="high">High risk</option>
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="hasCervix">Has Cervix</Label>
              <select
                id="hasCervix"
                value={form.hasCervix}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    hasCervix: event.target.value as TriState,
                  }))
                }
                className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
              >
                <option value="unknown">Unknown / prefer not to say</option>
                <option value="yes">Yes</option>
                <option value="no">No</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="sexuallyActive">Sexually Active</Label>
              <select
                id="sexuallyActive"
                value={form.sexuallyActive}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    sexuallyActive: event.target.value as TriState,
                  }))
                }
                className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
              >
                <option value="unknown">Unknown / prefer not to say</option>
                <option value="yes">Yes</option>
                <option value="no">No</option>
              </select>
            </div>
          </div>

          <div className="grid gap-2 md:grid-cols-3">
            <label className="inline-flex items-center gap-2 text-sm text-muted-foreground">
              <input
                type="checkbox"
                checked={form.ongoingStiRisk}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, ongoingStiRisk: event.target.checked }))
                }
              />
              Ongoing STI risk
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-muted-foreground">
              <input
                type="checkbox"
                checked={form.postmenopausal}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, postmenopausal: event.target.checked }))
                }
              />
              Postmenopausal
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-muted-foreground">
              <input
                type="checkbox"
                checked={form.diabetesDiagnosed}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, diabetesDiagnosed: event.target.checked }))
                }
              />
              Diabetes diagnosed
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-muted-foreground">
              <input
                type="checkbox"
                checked={form.kidneyRiskFactors}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, kidneyRiskFactors: event.target.checked }))
                }
              />
              Kidney risk factors
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-muted-foreground">
              <input
                type="checkbox"
                checked={form.highRiskLungCancer}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, highRiskLungCancer: event.target.checked }))
                }
              />
              High-risk lung cancer profile
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-muted-foreground">
              <input
                type="checkbox"
                checked={form.skinCancerHighRisk}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, skinCancerHighRisk: event.target.checked }))
                }
              />
              Higher-risk skin cancer profile
            </label>
          </div>

          <Button onClick={saveBasicProfile} disabled={savingProfile}>
            {savingProfile ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" />
                Saving...
              </>
            ) : (
              "Save Profile & Risk Settings"
            )}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Smoking History</CardTitle>
          <CardDescription>
            Track categories and durations: cigarettes, nicotine mouth pouches, and marijuana.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {editableSmokingHistory.map((entry) => {
            const duration = getDurationLabel(entry.started_on, entry.ended_on, entry.is_current);

            return (
              <div key={entry.id} className="rounded-md border p-3 space-y-2">
                <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
                  <select
                    value={entry.product_type}
                    onChange={(event) =>
                      updateSmokingEntry(entry.id, {
                        product_type: event.target.value as SmokingProductType,
                      })
                    }
                    className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
                  >
                    <option value="cigarettes">Cigarettes</option>
                    <option value="nicotine_pouches">Nicotine mouth pouches</option>
                    <option value="marijuana">Marijuana</option>
                  </select>
                  <Input
                    type="date"
                    value={entry.started_on}
                    onChange={(event) =>
                      updateSmokingEntry(entry.id, { started_on: event.target.value })
                    }
                  />
                  <Input
                    type="date"
                    value={entry.ended_on}
                    disabled={entry.is_current}
                    onChange={(event) =>
                      updateSmokingEntry(entry.id, { ended_on: event.target.value })
                    }
                  />
                  <Input
                    type="number"
                    step="0.1"
                    min="0"
                    placeholder="Units/day"
                    value={entry.units_per_day}
                    onChange={(event) =>
                      updateSmokingEntry(entry.id, { units_per_day: event.target.value })
                    }
                  />
                </div>
                <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                  <Input
                    placeholder="Unit label (e.g. cigarettes/day)"
                    value={entry.unit_label}
                    onChange={(event) =>
                      updateSmokingEntry(entry.id, { unit_label: event.target.value })
                    }
                  />
                  <Input
                    placeholder="Notes"
                    value={entry.notes}
                    onChange={(event) =>
                      updateSmokingEntry(entry.id, { notes: event.target.value })
                    }
                  />
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                      <input
                        type="checkbox"
                        checked={entry.is_current}
                        onChange={(event) =>
                          updateSmokingEntry(entry.id, {
                            is_current: event.target.checked,
                            ended_on: event.target.checked ? "" : entry.ended_on,
                          })
                        }
                      />
                      Currently using
                    </label>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => removeSmokingEntry(entry.id)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
                {duration && (
                  <Badge variant="outline" className="text-xs">
                    Duration: {duration}
                  </Badge>
                )}
              </div>
            );
          })}
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" onClick={addSmokingEntry}>
              <Plus className="mr-2 size-4" />
              Add Smoking Entry
            </Button>
            <Button onClick={saveSmokingHistory} disabled={savingSmoking}>
              {savingSmoking ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save Smoking History"
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Substance Use</CardTitle>
          <CardDescription>
            Track drug and alcohol usage over time: cocaine, alcohol, MDMA, ketamine, psychedelics, peptides.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {editableSubstanceUse.map((entry) => {
            const duration = getDurationLabel(entry.started_on, entry.ended_on, entry.is_current);

            return (
              <div key={entry.id} className="rounded-md border p-3 space-y-2">
                <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
                  <select
                    value={entry.substance}
                    onChange={(event) =>
                      updateSubstanceEntry(entry.id, {
                        substance: event.target.value as SubstanceType,
                      })
                    }
                    className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
                  >
                    <option value="alcohol">Alcohol</option>
                    <option value="cocaine">Cocaine</option>
                    <option value="mdma">MDMA</option>
                    <option value="ketamine">Ketamine</option>
                    <option value="psychedelics">Psychedelics</option>
                    <option value="peptides">Peptides</option>
                  </select>
                  <select
                    value={entry.usage_status}
                    onChange={(event) =>
                      updateSubstanceEntry(entry.id, {
                        usage_status: event.target.value as SubstanceUsageStatus,
                      })
                    }
                    className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
                  >
                    <option value="current">Current</option>
                    <option value="occasional">Occasional</option>
                    <option value="former">Former</option>
                    <option value="never">Never</option>
                  </select>
                  <Input
                    type="date"
                    value={entry.started_on}
                    onChange={(event) =>
                      updateSubstanceEntry(entry.id, { started_on: event.target.value })
                    }
                  />
                  <Input
                    type="date"
                    value={entry.ended_on}
                    disabled={entry.is_current}
                    onChange={(event) =>
                      updateSubstanceEntry(entry.id, { ended_on: event.target.value })
                    }
                  />
                </div>
                <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                  <Input
                    placeholder="Frequency (e.g. weekly, monthly)"
                    value={entry.frequency}
                    onChange={(event) =>
                      updateSubstanceEntry(entry.id, { frequency: event.target.value })
                    }
                  />
                  <Input
                    placeholder="Notes"
                    value={entry.notes}
                    onChange={(event) =>
                      updateSubstanceEntry(entry.id, { notes: event.target.value })
                    }
                  />
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                      <input
                        type="checkbox"
                        checked={entry.is_current}
                        onChange={(event) =>
                          updateSubstanceEntry(entry.id, {
                            is_current: event.target.checked,
                            ended_on: event.target.checked ? "" : entry.ended_on,
                          })
                        }
                      />
                      Current
                    </label>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => removeSubstanceEntry(entry.id)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
                {duration && (
                  <Badge variant="outline" className="text-xs">
                    Duration: {duration}
                  </Badge>
                )}
              </div>
            );
          })}
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" onClick={addSubstanceEntry}>
              <Plus className="mr-2 size-4" />
              Add Substance Entry
            </Button>
            <Button onClick={saveSubstanceUse} disabled={savingSubstanceUse}>
              {savingSubstanceUse ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save Substance Use"
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Medications</CardTitle>
          <CardDescription>
            Track medication source, recommender, and dates. Start and end dates
            default to the first of the current month when missing.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {editableMedications.map((medication) => (
            <div key={medication.id} className="rounded-md border p-3 space-y-2">
              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                <Input
                  placeholder="Medication"
                  value={medication.medication_name}
                  onChange={(event) =>
                    updateMedication(medication.id, {
                      medication_name: event.target.value,
                    })
                  }
                />
                <Input
                  placeholder="Dose"
                  value={medication.dose}
                  onChange={(event) =>
                    updateMedication(medication.id, { dose: event.target.value })
                  }
                />
              </div>
              <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                <Input
                  placeholder="Recommended by (optional)"
                  value={medication.recommended_by}
                  onChange={(event) =>
                    updateMedication(medication.id, {
                      recommended_by: event.target.value,
                    })
                  }
                />
                <select
                  value={medication.recommendation_source}
                  onChange={(event) =>
                    updateMedication(medication.id, {
                      recommendation_source:
                        event.target.value as MedicationRecommendationSource,
                    })
                  }
                  className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
                >
                  <option value="unknown">Recommendation source unknown</option>
                  <option value="clinician">Clinician recommended</option>
                  <option value="self">Self-managed / self-medication</option>
                </select>
                <Input
                  placeholder="Clinic / pharmacy / source location"
                  value={medication.recommendation_location}
                  onChange={(event) =>
                    updateMedication(medication.id, {
                      recommendation_location: event.target.value,
                    })
                  }
                />
              </div>
              <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                <Input
                  placeholder="Frequency"
                  value={medication.frequency}
                  onChange={(event) =>
                    updateMedication(medication.id, { frequency: event.target.value })
                  }
                />
                <Input
                  type="date"
                  value={medication.start_date}
                  onChange={(event) =>
                    updateMedication(medication.id, {
                      start_date: event.target.value,
                      start_date_source: "manual",
                    })
                  }
                />
                <Input
                  type="date"
                  value={medication.end_date}
                  disabled={medication.is_current}
                  onChange={(event) =>
                    updateMedication(medication.id, {
                      end_date: event.target.value,
                      end_date_source: "manual",
                    })
                  }
                />
              </div>
              <div className="flex flex-wrap gap-2">
                {medication.start_date_source !== "exact" && (
                  <Badge variant="outline" className="text-xs">
                    Start date source: {medication.start_date_source.replaceAll("_", " ")}
                  </Badge>
                )}
                {!medication.is_current &&
                  medication.end_date_source &&
                  medication.end_date_source !== "exact" && (
                    <Badge variant="outline" className="text-xs">
                      End date source: {medication.end_date_source.replaceAll("_", " ")}
                    </Badge>
                  )}
              </div>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={medication.is_current}
                    onChange={(event) =>
                      updateMedication(medication.id, {
                        is_current: event.target.checked,
                        end_date: event.target.checked ? "" : medication.end_date,
                        end_date_source: event.target.checked
                          ? "current"
                          : medication.end_date_source || "manual",
                      })
                    }
                  />
                  Current medication
                </label>
                <Input
                  placeholder="Notes (optional)"
                  value={medication.notes}
                  onChange={(event) =>
                    updateMedication(medication.id, { notes: event.target.value })
                  }
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => removeMedication(medication.id)}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </div>
          ))}
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" onClick={addMedication}>
              <Plus className="mr-2 size-4" />
              Add Medication
            </Button>
            <Button onClick={saveMedications} disabled={savingMedications}>
              {savingMedications ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save Medications"
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
