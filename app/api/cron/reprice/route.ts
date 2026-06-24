import { store } from "@/lib/db";
import { isPro } from "@/lib/db-helpers";
import { priceByReleaseId, representativeValue } from "@/lib/pricing";
import { sendEmail, alertEmail } from "@/lib/email";

export const runtime = "nodejs";
export const maxDuration = 300;

// Daily job (Vercel Cron) — re-prices every saved record, snapshots the new value,
// and raises an alert on a significant move. This is what makes Pro worth paying for.
const ALERT_THRESHOLD_PCT = 10;

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return process.env.NODE_ENV !== "production"; // dev: allow without a secret
  const url = new URL(request.url);
  const bearer = request.headers.get("authorization");
  return bearer === `Bearer ${secret}` || url.searchParams.get("secret") === secret;
}

async function run(request: Request) {
  if (!authorized(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Dev-only: ?simulatePct=15 forces a synthetic move so the alert flow is testable
  // without live Discogs pricing.
  const url = new URL(request.url);
  const simulate =
    process.env.NODE_ENV !== "production" ? Number(url.searchParams.get("simulatePct")) : NaN;

  const items = await store.allItems();
  const movesByUser = new Map<string, { artist: string; title: string; pct: number; newValue: number }[]>();
  let repriced = 0;
  let alertsRaised = 0;

  for (const item of items) {
    let newValue: number | null = null;
    try {
      if (!Number.isNaN(simulate) && simulate !== 0 && item.latestValue != null) {
        newValue = Math.round(item.latestValue * (1 + simulate / 100));
      } else {
        const price = await priceByReleaseId(item.releaseId);
        newValue = representativeValue(price);
      }
    } catch {
      continue; // skip on pricing/rate-limit error; try again next run
    }
    if (newValue == null) continue;

    const old = item.latestValue;
    await store.addSnapshot(item.id, newValue);
    repriced++;

    if (old != null && old > 0) {
      const pct = Math.round(((newValue - old) / old) * 1000) / 10;
      if (Math.abs(pct) >= ALERT_THRESHOLD_PCT) {
        await store.createAlert({
          userId: item.userId,
          crateItemId: item.id,
          artist: item.artist,
          title: item.title,
          kind: pct > 0 ? "spike" : "drop",
          oldValue: old,
          newValue,
          pct,
        });
        alertsRaised++;
        const arr = movesByUser.get(item.userId) ?? [];
        arr.push({ artist: item.artist, title: item.title, pct, newValue });
        movesByUser.set(item.userId, arr);
      }
    }
  }

  // Email Pro users a digest of their moves.
  for (const [userId, moves] of movesByUser) {
    const user = await store.getUserById(userId);
    if (user && isPro(user)) {
      const { subject, html, text } = alertEmail(moves);
      await sendEmail({ to: user.email, subject, html, text });
    }
  }

  return Response.json({ ok: true, items: items.length, repriced, alertsRaised });
}

export async function GET(request: Request) {
  return run(request);
}
export async function POST(request: Request) {
  return run(request);
}
