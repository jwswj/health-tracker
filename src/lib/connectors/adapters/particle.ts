import type {
  ConnectorAdapter,
  ConnectorCallbackPayload,
  ConnectorLinkPayload,
  ConnectorSyncResult,
} from "@/lib/contracts";

function encodeToken(value: string) {
  return Buffer.from(value).toString("base64");
}

export class ParticleAdapter implements ConnectorAdapter {
  readonly provider = "particle" as const;

  async startLink(payload: ConnectorLinkPayload) {
    const state = crypto.randomUUID();
    const url = `${payload.redirectUri}?provider=particle&state=${state}`;
    return { url, state };
  }

  async handleCallback(payload: ConnectorCallbackPayload) {
    return {
      externalAccountId: `particle-${payload.userId}`,
      encryptedAccessToken: encodeToken(`particle-access-${payload.code}`),
      encryptedRefreshToken: encodeToken(`particle-refresh-${payload.code}`),
      metadata: payload.metadata ?? {},
    };
  }

  async sync(): Promise<ConnectorSyncResult> {
    return {
      recordsFetched: 0,
      recordsUpserted: 0,
      observations: [],
    };
  }
}
