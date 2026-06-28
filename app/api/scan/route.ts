import { nanoid } from "nanoid";
import { extractRecordFields } from "@/lib/anthropic";
import { identifyPressings, decideConfidence } from "@/lib/identify";
import { priceForPressing, valueRangeAcross } from "@/lib/pricing";
import type { ExtractedFields, ScanResult } from "@/lib/types";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { notify } from "@/lib/notify";

export const runtime = "nodejs";
export const maxDuration = 60;

// Throttle the "scans are failing" alert so a real outage pings once, not 1000x.
let lastErrorPing = 0;

export async function POST(request: Request) {
  // Abuse guard FIRST — before any Anthropic/Discogs spend.
  const verdict = checkRateLimit(getClientIp(request));
  if (!verdict.ok) {
    return Response.json(
      {
        error:
          verdict.reason === "daily"
            ? "Daily scan limit reached. Try again tomorrow."
            : "Slow down a moment — too many scans at once.",
      },
      { status: 429, headers: { "Retry-After": String(verdict.retryAfter ?? 60) } }
    );
  }

  let body: { images?: string[]; chosenReleaseId?: number };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body" }, { status: 400 });
  }

  const images = (body.images ?? [])
    .map((s) => s.replace(/^data:image\/\w+;base64,/, ""))
    .filter(Boolean);

  if (images.length === 0) {
    return Response.json({ error: "No photo provided" }, { status: 400 });
  }

  try {
    // 1. Read the record with Claude Vision.
    const extracted = await extractRecordFields(images);

    // 2. Short-circuit non-records.
    if (!extracted.isRecord || extracted.mediaType === "cd" || extracted.mediaType === "cassette") {
      return Response.json(emptyResult(extracted, mediaMessage(extracted)));
    }
    if (extracted.legibility === "low" && !extracted.artist) {
      return Response.json(
        emptyResult(extracted, "That photo was hard to read — try again in better light with the cover filling the frame."),
        { status: 200 }
      );
    }

    // 3. Identify candidate pressings and score them.
    const candidates = await identifyPressings(extracted);
    if (candidates.length === 0) {
      return Response.json(
        emptyResult(extracted, "Couldn't find this release on Discogs. Check the artist/album reading or try a clearer photo of the back cover."),
        { status: 200 }
      );
    }

    const { confidence, ambiguous } = decideConfidence(candidates);
    const best = candidates[0];
    const alternates = candidates.slice(1, 5);

    // 4. Price the best match.
    const price = await priceForPressing(best, alternates);

    // 5. Range + narrowing guidance when ambiguous.
    const valueRange = ambiguous ? valueRangeAcross(candidates) : null;
    const narrowingPrompt =
      ambiguous && (valueRange == null || valueRange.high / Math.max(valueRange.low, 1) > 2)
        ? narrowingFor(extracted)
        : null;

    const result: ScanResult = {
      scanId: nanoid(10),
      extracted,
      bestMatch: best,
      alternates,
      price,
      confidence,
      valueRange,
      narrowingPrompt,
      message: null,
    };
    await notify(
      "📸 Record scanned",
      `${best.artist} — ${best.title}`,
      { priority: "min", tags: "vinyl_record" }
    );
    return Response.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Scan failed";
    const status = /ANTHROPIC_API_KEY|DISCOGS_TOKEN/.test(msg) ? 503 : 500;
    // Founder alert: a scan broke (likely out of Anthropic credits or an API down).
    // Throttled to once / 30 min so an outage doesn't spam.
    if (Date.now() - lastErrorPing > 30 * 60 * 1000) {
      lastErrorPing = Date.now();
      await notify("⚠️ CrateCheck scans are failing", msg, { priority: "urgent", tags: "warning" });
    }
    return Response.json({ error: msg }, { status });
  }
}

function narrowingFor(ex: ExtractedFields): string {
  if (!ex.catalogNumber)
    return "Flip it over and photograph the spine or back — the catalog number tells originals from reissues.";
  if (!ex.matrixRunout)
    return "Photograph the dead wax (the smooth area between the last track and the label) — the etched code separates a first press from a reissue.";
  return "Photograph the center label to confirm the exact pressing.";
}

function mediaMessage(ex: ExtractedFields): string {
  if (ex.mediaType === "cd") return "That looks like a CD, not vinyl — CrateCheck values records.";
  if (ex.mediaType === "cassette") return "That looks like a cassette, not vinyl.";
  return "That doesn't look like a vinyl record. Point the camera at the cover or the disc label.";
}

function emptyResult(extracted: ExtractedFields, message: string): ScanResult {
  return {
    scanId: nanoid(10),
    extracted,
    bestMatch: null,
    alternates: [],
    price: { byCondition: {}, headline: { low: null, median: null, high: null }, currency: "USD", source: "none", note: null, provenance: null },
    confidence: "album_only",
    valueRange: null,
    narrowingPrompt: null,
    message,
  };
}
