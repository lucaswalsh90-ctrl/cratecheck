import { buildPostSet, type PostCard } from "./post-records";

// The content agent's brain: each day it picks a format, pulls a surprising niche
// record, and writes the post copy. Delivered to the phone by the daily cron.
// (Auto-publishing is the paid Ayrshare leg, added later — this is the generator.)

const APP = process.env.APP_BASE_URL || "https://cratecheck-one.vercel.app";

interface Format {
  label: string;
  medium: "reveal" | "studio";
  brief: string;
}

// One per weekday — rotates so the feed isn't repetitive.
const FORMATS: Format[] = [
  { label: "Guess-the-value reveal", medium: "reveal", brief: "screen-record /reveal; it holds on 'what's it worth? guess 👇' before the price drops. Caption must bait a comment guess." },
  { label: "Is this price a scam?", medium: "studio", brief: "carousel; show the record + its value and ask if it's actually worth that — invite hot takes/opinions." },
  { label: "Tier list", medium: "studio", brief: "rank the records by flip value (S/A/B). Ask viewers if they agree — opinion bait." },
  { label: "Sleeper finds", medium: "reveal", brief: "'records that look worthless but aren't' — lean into how unremarkable it looks vs the real value." },
  { label: "Stitch bait", medium: "reveal", brief: "invite people to stitch/duet with THEIR best wild find — turns viewers into creators pointing back." },
  { label: "POV crate dig", medium: "reveal", brief: "'POV: you almost left this in the dollar bin' — first-person discovery + surprise value." },
  { label: "Don't get robbed", medium: "studio", brief: "education angle: never pay/sell without checking the pressing first — saves + shares." },
];

export interface DailyPost {
  format: string;
  medium: "reveal" | "studio";
  link: string;
  record: PostCard | null;
  caption: string;
  hashtags: string;
  pin: string;
}

async function generateCopy(
  format: Format,
  record: PostCard | null
): Promise<{ caption: string; hashtags: string; pin: string }> {
  const fallback = {
    caption: record
      ? `${record.artist} — ${record.title}… worth more than you'd think 👀 guess before you check`
      : `you'd never guess what this dollar-bin record is worth 👀`,
    hashtags: "#vinyl #crateDigging #vinylcommunity #recordcollector #thrifthaul #fyp",
    pin: "check your own records free — link in bio 🎶",
  };
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return fallback;
  try {
    const sys = `You write short-form TikTok copy for CrateCheck (free app: photo a vinyl record, get its real value). Punchy, native, never ad-like. Output ONLY JSON: {"caption","hashtags","pin"}. caption: <120 chars, hook-y, no link (link is in bio). hashtags: 6-7 niche tags. pin: a pinned first-comment that drives the next action.`;
    const user = `Format: ${format.label} — ${format.brief}\nRecord: ${record ? `${record.artist} — ${record.title}, worth ~$${record.value}` : "a surprising niche record"}\nWrite the copy. JSON only.`;
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        max_tokens: 400,
        temperature: 1,
        system: sys,
        messages: [{ role: "user", content: user }],
      }),
    });
    if (!res.ok) return fallback;
    const data = await res.json();
    const text = (data.content || []).filter((b: { type: string }) => b.type === "text").map((b: { text: string }) => b.text).join("");
    const s = text.indexOf("{"), e = text.lastIndexOf("}");
    const parsed = JSON.parse(text.slice(s, e + 1));
    return {
      caption: parsed.caption || fallback.caption,
      hashtags: parsed.hashtags || fallback.hashtags,
      pin: parsed.pin || fallback.pin,
    };
  } catch {
    return fallback;
  }
}

export async function generateDailyPost(): Promise<DailyPost> {
  const format = FORMATS[new Date().getUTCDay() % FORMATS.length];
  let record: PostCard | null = null;
  try {
    const cards = await buildPostSet(3);
    record = [...cards].sort((a, b) => (b.value ?? 0) - (a.value ?? 0))[0] ?? null;
  } catch {
    // no record — copy still works generically
  }
  const copy = await generateCopy(format, record);
  return {
    format: format.label,
    medium: format.medium,
    link: `${APP}/${format.medium}`,
    record,
    ...copy,
  };
}
