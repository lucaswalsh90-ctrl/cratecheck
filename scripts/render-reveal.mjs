// Renders the live /reveal animation to a vertical (1080x1920) MP4 — no phone needed.
// Free: Playwright (headless Chrome) records it, ffmpeg trims/encodes. Silent by design
// (add a trending sound in TikTok). Run: node scripts/render-reveal.mjs
import { chromium } from "playwright";
import ffmpegPath from "ffmpeg-static";
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, rmSync, statSync } from "node:fs";

const URL = "https://cratecheck-one.vercel.app/reveal?clean=1";
const W = 1080, H = 1920;
const TMP = "/tmp/reveal-rec";
rmSync(TMP, { recursive: true, force: true });
mkdirSync(TMP, { recursive: true });

console.log("launching headless chrome…");
const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: { width: W, height: H },
  recordVideo: { dir: TMP, size: { width: W, height: H } },
  deviceScaleFactor: 1,
});
const page = await ctx.newPage();
const t0 = Date.now();
await page.goto(URL, { waitUntil: "domcontentloaded" });
console.log("waiting for the record to load + animation to start…");
await page.waitForSelector("img", { timeout: 40000 }); // cover image = animation running
const tImg = Date.now();
await page.waitForTimeout(15000); // capture a full cycle (cover → guess → value → cta)
await ctx.close(); // finalizes the .webm
await browser.close();

const webm = readdirSync(TMP).find((f) => f.endsWith(".webm"));
if (!webm) throw new Error("no video captured");
// Start ~1.5s before the cover appeared (catches the hook), grab 14s = one clean cycle.
const start = Math.max(0, (tImg - t0) / 1000 - 1.5);

mkdirSync("public", { recursive: true });
const out = "public/reveal-clip.mp4";
console.log(`encoding ${out} (start ${start.toFixed(1)}s, 14s)…`);
execFileSync(
  ffmpegPath,
  [
    "-y",
    "-ss", start.toFixed(2),
    "-i", `${TMP}/${webm}`,
    "-t", "14",
    "-vf", `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1,format=yuv420p`,
    "-r", "30",
    "-c:v", "libx264",
    "-preset", "medium",
    "-crf", "20",
    "-an",
    "-movflags", "+faststart",
    out,
  ],
  { stdio: "inherit" }
);

const kb = Math.round(statSync(out).size / 1024);
// grab a mid frame to eyeball
execFileSync(ffmpegPath, ["-y", "-ss", "7", "-i", out, "-frames:v", "1", "/tmp/reveal-frame.png"], { stdio: "ignore" });
console.log(`\n✅ done: ${out} (${kb} KB) · preview frame: /tmp/reveal-frame.png`);
