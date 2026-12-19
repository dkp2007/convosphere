import type { CallQuality } from "../lib/appTypes";

export type CallQualitySnapshot = {
  quality: CallQuality;
  rttMs: number | null;
  jitterMs: number | null;
  packetLoss: number | null;
  audioLevel: number | null;
  networkType: string | null;
};

type BrowserNetworkInfo = {
  effectiveType?: string;
  type?: string;
};

function getNetworkType() {
  const connection = (navigator as Navigator & { connection?: BrowserNetworkInfo }).connection;
  return connection?.effectiveType ?? connection?.type ?? null;
}

function classifyQuality(rttMs: number | null, packetLoss: number | null, jitterMs: number | null): CallQuality {
  if (packetLoss !== null && packetLoss >= 0.08) return "poor";
  if (rttMs !== null && rttMs >= 650) return "poor";
  if (jitterMs !== null && jitterMs >= 80) return "poor";
  if (packetLoss !== null && packetLoss >= 0.03) return "fair";
  if (rttMs !== null && rttMs >= 300) return "fair";
  if (jitterMs !== null && jitterMs >= 35) return "fair";
  return "good";
}

export async function measureCallQuality(connection: RTCPeerConnection): Promise<CallQualitySnapshot> {
  const stats = await connection.getStats();
  let rttMs: number | null = null;
  let jitterMs: number | null = null;
  let lostPackets = 0;
  let receivedPackets = 0;
  let audioLevel: number | null = null;

  stats.forEach((report) => {
    const data = report as RTCStats & Record<string, unknown>;
    if (data.type === "candidate-pair" && (data.state === "succeeded" || data.nominated)) {
      if (typeof data.currentRoundTripTime === "number") {
        rttMs = Math.round(data.currentRoundTripTime * 1000);
      }
    }

    if (data.type === "inbound-rtp" && !data.isRemote) {
      if (typeof data.jitter === "number") {
        jitterMs = Math.max(jitterMs ?? 0, Math.round(data.jitter * 1000));
      }
      if (typeof data.packetsLost === "number") {
        lostPackets += Math.max(0, data.packetsLost);
      }
      if (typeof data.packetsReceived === "number") {
        receivedPackets += Math.max(0, data.packetsReceived);
      }
      if (typeof data.audioLevel === "number") {
        audioLevel = Math.max(audioLevel ?? 0, data.audioLevel);
      }
    }
  });

  const packetTotal = lostPackets + receivedPackets;
  const packetLoss = packetTotal > 0 ? Number((lostPackets / packetTotal).toFixed(4)) : null;

  return {
    quality: classifyQuality(rttMs, packetLoss, jitterMs),
    rttMs,
    jitterMs,
    packetLoss,
    audioLevel,
    networkType: getNetworkType(),
  };
}

export function qualityLabel(quality: CallQuality) {
  switch (quality) {
    case "good":
      return "Good";
    case "fair":
      return "Fair";
    case "poor":
      return "Poor";
    case "reconnecting":
      return "Reconnecting";
    default:
      return "Measuring";
  }
}
