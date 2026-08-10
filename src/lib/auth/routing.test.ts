import { describe, expect, it } from "vitest";

import { getAuthRedirect } from "@/lib/auth/routing";
import type { SessionUser } from "@/lib/auth/session";

const user: SessionUser = {
  id: "user-1",
  email: "person@example.com",
  full_name: "Example Person",
};

describe("getAuthRedirect", () => {
  it("sends unauthenticated app requests to login", () => {
    expect(getAuthRedirect("app", null)).toBe("/login");
  });

  it("allows authenticated app requests", () => {
    expect(getAuthRedirect("app", user)).toBeNull();
  });

  it("sends authenticated auth-page requests to the app", () => {
    expect(getAuthRedirect("auth", user)).toBe("/biomarkers");
  });

  it("allows unauthenticated auth-page requests", () => {
    expect(getAuthRedirect("auth", null)).toBeNull();
  });
});
