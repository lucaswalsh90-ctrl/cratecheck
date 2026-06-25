// CrateCheck content engine — generates a fresh, ban-safe week of social posts.
// Free: uses your existing ANTHROPIC_API_KEY. No social accounts needed.
// Run:  npm run content              (a fresh 7-day pack)
//       npm run content -- --days 5  (custom length)
// Output: marketing/content-<timestamp>.md  (open it, copy-paste, post manually)

import { writeFileSync, mkdirSync } from "node:fs";

const APP_URL = process.env.APP_BASE_URL || "https://cratecheck-one.vercel.app";
const KEY = process.env.ANTHROPIC_API_KEY;
if (!KEY) {
  console.error("❌ ANTHROPIC_API_KEY not set. Run with: node --env-file=.env.local scripts/content-engine.mjs");
  process.exit(1);
}

let days = 7;
const dIdx = process.argv.findIndex((a) => a === "--days" || a.startsWith("--days="));
if (dIdx !== -1) {
  const raw = process.argv[dIdx].includes("=") ? process.argv[dIdx].split("=")[1] : process.argv[dIdx + 1];
  const n = Number(raw);
  if (Number.isFinite(n) && n > 0) days = Math.max(1, Math.min(14, n));
}

// Seed variety so every run is genuinely different (avoids duplicate-spam suppression).
const SETTINGS = ["thrift store", "estate sale", "record-store dollar bin", "garage sale", "flea market", "an inherited box", "a charity shop", "a yard sale"];
const ANGLES = ["the count-up value reveal", "the runout/matrix secret", "rating a stack by real value", "underdog record beats its price", "wrong pressing vs right pressing", "first-press vs reissue value gap", "guess-the-value cliffhanger", "5 secretly-valuable records", "Discogs is overwhelming, one photo fixes it", "almost left it in the bin"];
const shuffle = (a) => [...a].sort(() => Math.random() - 0.5);

const system = `You are a sharp short-form growth creator for CrateCheck (${APP_URL}) — a FREE web app: photograph a vinyl record, instantly get its exact pressing + real market value (Discogs data). Audience: crate diggers, thrifters, vinyl collectors.

Write a fresh content pack. HARD RULES:
- Every piece GENUINELY UNIQUE — vary records, settings, hooks, structure, captions, hashtags. (TikTok perceptual-hashes duplicates; template-spam gets shadowbanned.)
- App link lives in BIO, not captions (TikTok/IG throttle caption links). On-screen say "free, link in bio".
- Reddit posts are value-first / feedback-framed, NEVER "check out my app"; each a different subreddit.
- Honest, no overhype. The value reveal is the payoff.
- Hooks punchy (<8 words). Captions 1-2 sentences. ~6-8 niche hashtags, rotated.

Output ONLY valid minified JSON (no markdown, no prose) of shape:
{"tiktok":[{"day":1,"hook":"","shots":"shot-by-shot 15-30s beats","caption":"","hashtags":""}],
 "instagram":[{"format":"Reel|Carousel|Story","concept":"","caption":"","hashtags":""}],
 "reddit":[{"subreddit":"","title":"","body":""}]}
tiktok: exactly ${days} items (one per day, each a different angle+setting). instagram: 3. reddit: 2.`;

const user = `Generate the ${days}-day pack now. Seed variety — settings: ${shuffle(SETTINGS).slice(0, 4).join(", ")}; angles: ${shuffle(ANGLES).slice(0, 6).join(", ")}. JSON only.`;

console.log(`\n🎬 Generating a fresh ${days}-day CrateCheck content pack…\n`);

const res = await fetch("https://api.anthropic.com/v1/messages", {
  method: "POST",
  headers: { "x-api-key": KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
  body: JSON.stringify({
    model: "claude-sonnet-4-6",
    max_tokens: 5000,
    temperature: 1,
    system,
    messages: [{ role: "user", content: user }],
  }),
});

if (!res.ok) {
  console.error(`❌ Anthropic error ${res.status}: ${(await res.text()).slice(0, 200)}`);
  process.exit(1);
}

const data = await res.json();
const text = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("").trim();
let pack;
try {
  const s = text.indexOf("{"), e = text.lastIndexOf("}");
  pack = JSON.parse(text.slice(s, e + 1));
} catch {
  console.error("❌ Could not parse model output. Raw:\n", text.slice(0, 400));
  process.exit(1);
}

// Ban-safe posting calendar: 1 TikTok/day at a randomized daytime hour, IG every ~2-3 days,
// Reddit max 1-2/week (human-approved).
const HOURS = ["11:10am", "1:25pm", "4:40pm", "6:05pm", "7:50pm"];
const pick = (a) => a[Math.floor(Math.random() * a.length)];

let md = `# CrateCheck content pack\n\n`;
md += `Generated for ${days} days · app link in BIO (not captions) · one raw link per post.\n\n`;
md += `## 📅 Posting calendar (ban-safe cadence)\n\n| Day | TikTok | Instagram | Reddit |\n|---|---|---|---|\n`;
for (let i = 0; i < days; i++) {
  const tt = pack.tiktok?.[i];
  const ig = i % 3 === 1 ? pack.instagram?.[Math.floor(i / 3) % (pack.instagram?.length || 1)] : null;
  const rd = i === 2 ? "1 post (human-approve)" : "";
  md += `| Day ${i + 1} (${pick(HOURS)}) | ${tt ? `“${tt.hook}”` : "—"} | ${ig ? ig.format : ""} | ${rd} |\n`;
}
md += `\n_Randomize times day-to-day. Never post the same video twice. Reddit: warm the account first, value-first, ≤1-2 promo/week._\n\n`;

md += `## 🎬 TikTok (${pack.tiktok?.length || 0})\n`;
(pack.tiktok || []).forEach((t) => {
  md += `\n### Day ${t.day}: ${t.hook}\n**Shots:** ${t.shots}\n\n**Caption:** ${t.caption}\n\n**Hashtags:** ${t.hashtags}\n`;
});

md += `\n## 📸 Instagram (${pack.instagram?.length || 0})\n`;
(pack.instagram || []).forEach((g) => {
  md += `\n### ${g.format}\n${g.concept}\n\n**Caption:** ${g.caption}\n\n**Hashtags:** ${g.hashtags}\n`;
});

md += `\n## 👽 Reddit (${pack.reddit?.length || 0}) — value-first, human-approve before posting\n`;
(pack.reddit || []).forEach((r) => {
  md += `\n### r/${r.subreddit}\n**Title:** ${r.title}\n\n${r.body}\n`;
});

mkdirSync("marketing", { recursive: true });
const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
const file = `marketing/content-${stamp}.md`;
writeFileSync(file, md);

console.log(`✅ ${pack.tiktok?.length || 0} TikToks · ${pack.instagram?.length || 0} IG · ${pack.reddit?.length || 0} Reddit`);
console.log(`📄 Saved: ${file}`);
console.log(`\nOpen it, pick today's TikTok, shoot it, post it. Run "npm run content" anytime for a fresh batch.\n`);
