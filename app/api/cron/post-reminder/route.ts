import { notify } from "@/lib/notify";
import { generateDailyPost } from "@/lib/agent";

export const runtime = "nodejs";
export const maxDuration = 60;

// Daily content agent: generates the day's post (format + niche record + copy) and
// pushes the whole ready-to-execute plan to the phone via ntfy. Triggered by Vercel
// Cron (vercel-cron user-agent); also fire-able with ?secret=CRON_SECRET.
function authorized(request: Request): boolean {
  const ua = request.headers.get("user-agent") ?? "";
  if (ua.includes("vercel-cron")) return true;
  const secret = process.env.CRON_SECRET;
  if (secret && new URL(request.url).searchParams.get("secret") === secret) return true;
  return process.env.NODE_ENV !== "production";
}

async function run(request: Request) {
  if (!authorized(request)) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const p = await generateDailyPost();
  const rec = p.record ? `${p.record.artist} — ${p.record.title} ($${p.record.value})` : "tap ↻ for a record";
  const app = process.env.APP_BASE_URL || "https://cratecheck-one.vercel.app";

  // Sunday = weekly performance check-in (folded into the daily push to stay within
  // the free-plan cron limit). UTC day 0 = Sunday.
  const weekly =
    new Date().getUTCDay() === 0
      ? `\n\n———\n📊 WEEKLY CHECK-IN: reply to Claude with this week's views / likes / comments and I'll analyze what's working + adjust the plan (or pivot if it's flat).`
      : "";

  const message =
    `Format: ${p.format}\n` +
    `🎥 Ready video: ${app}/reveal-clip.mp4\n` +
    `(or screen-record ${p.link})\n` +
    `Record: ${rec}\n\n` +
    `Caption: ${p.caption}\n\n` +
    `Hashtags: ${p.hashtags}\n\n` +
    `Pin this comment: ${p.pin}` +
    weekly;

  await notify("🎬 Today's CrateCheck post is ready", message, { priority: "high", tags: "clapper" });
  return Response.json({ ok: true, post: p });
}

export async function GET(request: Request) {
  return run(request);
}
export async function POST(request: Request) {
  return run(request);
}
