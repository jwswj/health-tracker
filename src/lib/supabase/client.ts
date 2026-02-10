import { createBrowserClient } from "@supabase/ssr";
import {
  getSupabaseClientEnvError,
  getSupabasePublishableKey,
  getSupabaseUrl,
} from "@/lib/supabase/env";

export function createClient() {
  const supabaseUrl = getSupabaseUrl();
  const supabasePublishableKey = getSupabasePublishableKey();

  if (!supabaseUrl || !supabasePublishableKey) {
    throw new Error(getSupabaseClientEnvError());
  }

  return createBrowserClient(supabaseUrl, supabasePublishableKey);
}
