import type { SupabaseClient } from "@supabase/supabase-js";

export async function canAccessMember(
  supabase: SupabaseClient,
  requesterId: string,
  memberId: string
): Promise<boolean> {
  if (requesterId === memberId) return true;

  const { data, error } = await supabase
    .from("household_members")
    .select("household_id")
    .eq("user_id", requesterId);

  if (error || !data?.length) {
    return false;
  }

  const householdIds = data.map((row) => row.household_id);
  const { data: shared, error: sharedError } = await supabase
    .from("household_members")
    .select("household_id")
    .eq("user_id", memberId)
    .in("household_id", householdIds)
    .limit(1);

  if (sharedError) {
    return false;
  }

  return Boolean(shared?.length);
}

export async function canManageMember(
  supabase: SupabaseClient,
  requesterId: string,
  memberId: string
): Promise<boolean> {
  if (requesterId === memberId) return true;

  const { data, error } = await supabase
    .from("household_members")
    .select("household_id")
    .eq("user_id", requesterId)
    .eq("role", "admin");

  if (error || !data?.length) {
    return false;
  }

  const householdIds = data.map((row) => row.household_id);
  const { data: shared, error: sharedError } = await supabase
    .from("household_members")
    .select("household_id")
    .eq("user_id", memberId)
    .in("household_id", householdIds)
    .limit(1);

  if (sharedError) {
    return false;
  }

  return Boolean(shared?.length);
}
