import { describe, expect, it } from "vitest";
import { getConnectorAdapter } from "@/lib/connectors";

describe("connector adapter registry", () => {
  it("returns adapter for human_api", async () => {
    const adapter = getConnectorAdapter("human_api");
    expect(adapter).not.toBeNull();
    expect(adapter?.provider).toBe("human_api");

    const link = await adapter!.startLink({
      userId: "user-1",
      redirectUri: "https://example.com/callback",
    });

    expect(link.url).toContain("provider=human_api");
    expect(link.state).toBeTruthy();
  });

  it("returns adapter for particle", async () => {
    const adapter = getConnectorAdapter("particle");
    expect(adapter).not.toBeNull();
    expect(adapter?.provider).toBe("particle");

    const callback = await adapter!.handleCallback({
      userId: "user-1",
      code: "auth-code",
    });

    expect(callback.externalAccountId).toContain("particle-user-1");
    expect(callback.encryptedAccessToken.length).toBeGreaterThan(0);
  });

  it("returns null for unsupported providers", () => {
    const adapter = getConnectorAdapter("unknown-provider");
    expect(adapter).toBeNull();
  });
});
