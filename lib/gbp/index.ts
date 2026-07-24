import { simulatedConnector } from "./simulated";
import type { GbpConnector } from "./types";

// Swap point for a real Google Business Profile connector later. The rest of
// the app only depends on the GbpConnector interface + CaptureEnvelope.
export function getConnector(): GbpConnector {
  return simulatedConnector;
}

export * from "./types";
