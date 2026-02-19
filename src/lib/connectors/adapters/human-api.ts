import type {
  ConnectorAdapter,
  ConnectorCallbackPayload,
  ConnectorLinkPayload,
  ConnectorSyncResult,
} from "@/lib/contracts";

function encodeToken(value: string) {
  return Buffer.from(value).toString("base64");
}

export class HumanApiAdapter implements ConnectorAdapter {
  readonly provider = "human_api" as const;

  async startLink(payload: ConnectorLinkPayload) {
    const state = crypto.randomUUID();
    const url = `${payload.redirectUri}?provider=human_api&state=${state}`;
    return { url, state };
  }

  async handleCallback(payload: ConnectorCallbackPayload) {
    return {
      externalAccountId: `human-${payload.userId}`,
      encryptedAccessToken: encodeToken(`human-access-${payload.code}`),
      encryptedRefreshToken: encodeToken(`human-refresh-${payload.code}`),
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
