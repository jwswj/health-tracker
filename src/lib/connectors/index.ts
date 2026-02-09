import type { ConnectorAdapter, ConnectorProvider } from "@/lib/contracts";
import { HumanApiAdapter } from "@/lib/connectors/adapters/human-api";
import { ParticleAdapter } from "@/lib/connectors/adapters/particle";

const adapterRegistry: Record<ConnectorProvider, ConnectorAdapter> = {
  human_api: new HumanApiAdapter(),
  particle: new ParticleAdapter(),
};

export function getConnectorAdapter(provider: string): ConnectorAdapter | null {
  if (provider === "human_api" || provider === "particle") {
    return adapterRegistry[provider];
  }

  return null;
}
