import type { SessionUser } from "@/lib/auth/session";

type AuthSurface = "app" | "auth";

/**
 * Returns the destination needed to keep authenticated and public page groups
 * separated. API routes validate their own sessions and are not handled here.
 */
export function getAuthRedirect(
  surface: AuthSurface,
  user: SessionUser | null
): "/login" | "/biomarkers" | null {
  if (surface === "app" && !user) return "/login";
  if (surface === "auth" && user) return "/biomarkers";
  return null;
}
