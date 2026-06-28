import { notify } from "@/lib/notify";

export const runtime = "nodejs";

// Daily "go post" reminder, pushed to the phone via ntfy. Triggered by Vercel Cron
// (which sends a vercel-cron user-agent); also fire-able with ?secret=CRON_SECRET.
function authorized(request: Request): boolean {
  const ua = request.headers.get("user-agent") ?? "";
  if (ua.includes("vercel-cron")) return true;
  const secret = process.env.CRON_SECRET;
  if (secret && new URL(request.url).searchParams.get("secret") === secret) return true;
  return process.env.NODE_ENV !== "production";
}

async function run(request: Request) {
  if (!authorized(request)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  await notify(
    "🎬 Time to post your CrateCheck clip",
    "Open /reveal (or /studio) → screen-record → post with a trending sound. ~2 min. Keep the streak going.",
    { priority: "high", tags: "clapper" }
  );
  return Response.json({ ok: true });
}

export async function GET(request: Request) {
  return run(request);
}
export async function POST(request: Request) {
  return run(request);
}
