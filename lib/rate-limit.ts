// Server-side abuse guard for the paid endpoints. The client localStorage cap is
// just UX — this is what actually bounds API cost. In-memory works within a warm
// serverless instance; for production scale, back this with Upstash/Vercel KV.
//
// Two layers per IP: a short burst window and a hard daily ceiling.

const BURST_MAX = Number(process.env.RATE_BURST_MAX ?? 12); // per BURST_WINDOW
const BURST_WINDOW_MS = 60_000;
const DAILY_MAX = Number(process.env.RATE_DAILY_MAX ?? 60);

interface Entry {
  burstCount: number;
  burstStart: number;
  dayCount: number;
  day: string;
}

const store = new Map<string, Entry>();

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getClientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "unknown";
}

export interface RateVerdict {
  ok: boolean;
  reason?: "burst" | "daily";
  retryAfter?: number; // seconds
}

export function checkRateLimit(ip: string, now = Date.now()): RateVerdict {
  const day = today();
  let e = store.get(ip);
  if (!e || e.day !== day) {
    e = { burstCount: 0, burstStart: now, dayCount: 0, day };
    store.set(ip, e);
  }

  // Reset burst window if elapsed.
  if (now - e.burstStart >= BURST_WINDOW_MS) {
    e.burstCount = 0;
    e.burstStart = now;
  }

  if (e.dayCount >= DAILY_MAX) return { ok: false, reason: "daily", retryAfter: 3600 };
  if (e.burstCount >= BURST_MAX) {
    return {
      ok: false,
      reason: "burst",
      retryAfter: Math.ceil((BURST_WINDOW_MS - (now - e.burstStart)) / 1000),
    };
  }

  e.burstCount++;
  e.dayCount++;
  return { ok: true };
}
