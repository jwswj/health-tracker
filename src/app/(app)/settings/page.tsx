"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import type {
  MedicationRecommendationSource,
  ProfileMedication,
} from "@/lib/types";

type ProfileForm = {
  fullName: string;
  dateOfBirth: string;
  sex: "" | "male" | "female" | "other";
  genderIdentity: string;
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

export default function SettingsPage() {
  const supabase = useMemo(() => createClient(), []);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingMedications, setSavingMedications] = useState(false);
  const [editableMedications, setEditableMedications] = useState<EditableMedication[]>(
    []
  );
  const [form, setForm] = useState<ProfileForm>({
    fullName: "",
    dateOfBirth: "",
    sex: "",
    genderIdentity: "",
  });

  useEffect(() => {
    async function loadSettings() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setLoading(false);
        return;
      }
      setUserId(user.id);

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("full_name, date_of_birth, sex, gender_identity")
        .eq("id", user.id)
        .single();

      if (!profileError && profile) {
        setForm({
          fullName: profile.full_name ?? "",
          dateOfBirth: profile.date_of_birth ?? "",
          sex: profile.sex ?? "",
          genderIdentity: profile.gender_identity ?? "",
        });
      }

      const { data: medicationsData, error: medicationsError } = await supabase
        .from("profile_medications")
        .select("*")
        .eq("user_id", user.id)
        .order("start_date", { ascending: false });

      if (!medicationsError || medicationsError.code !== "42P01") {
        const rows = (medicationsData ?? []) as ProfileMedication[];
        setEditableMedications(toEditableMedications(rows));
      }

      setLoading(false);
    }

    void loadSettings();
  }, [supabase]);

  async function persistBasicProfile() {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      throw new Error("You must be signed in.");
    }

    const updatePayload: Record<string, unknown> = {
      full_name: form.fullName.trim() || null,
      date_of_birth: form.dateOfBirth || null,
      sex: form.sex || null,
      gender_identity: form.genderIdentity.trim() || null,
    };

    const { error } = await supabase
      .from("profiles")
      .update(updatePayload)
      .eq("id", user.id);

    if (error) {
      throw new Error(error.message);
    }
  }

  async function saveBasicProfile() {
    setSavingProfile(true);
    try {
      await persistBasicProfile();
      toast.success("Profile saved");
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
    if (!userId) {
      throw new Error("You must be signed in.");
    }

    const rows = editableMedications
      .map((row) => {
        const name = row.medication_name.trim();
        const startDate = row.start_date || firstOfCurrentMonth();
        const endDate = row.is_current ? null : row.end_date || firstOfCurrentMonth();

        return {
          user_id: userId,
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

    const { error: deleteError } = await supabase
      .from("profile_medications")
      .delete()
      .eq("user_id", userId);

    if (deleteError) {
      throw new Error(deleteError.message);
    }

    if (rows.length > 0) {
      const { error: insertError } = await supabase
        .from("profile_medications")
        .insert(rows);

      if (insertError) {
        throw new Error(insertError.message);
      }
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
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground">
          Manage profile context and medication history. Surgery/background intake now
          lives in the Timeline page.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Personal Details</CardTitle>
          <CardDescription>
            These fields help contextualize biomarker interpretation.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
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
            <Label htmlFor="genderIdentity">Gender Identity</Label>
            <Input
              id="genderIdentity"
              placeholder="Optional"
              value={form.genderIdentity}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, genderIdentity: event.target.value }))
              }
            />
          </div>
          <div className="md:col-span-2">
            <Button onClick={saveBasicProfile} disabled={savingProfile}>
              {savingProfile ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save Personal Details"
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
