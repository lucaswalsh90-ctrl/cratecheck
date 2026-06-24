import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import type { ExtractedFields } from "./types";

const MODEL = "claude-sonnet-4-6";

let client: Anthropic | null = null;
function getClient(): Anthropic {
  if (!client) {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not set");
    client = new Anthropic({ apiKey });
  }
  return client;
}

// Zod schema mirrors ExtractedFields so we can trust Claude's JSON.
const extractedSchema = z.object({
  artist: z.string().nullable(),
  albumTitle: z.string().nullable(),
  catalogNumber: z.string().nullable(),
  label: z.string().nullable(),
  country: z.string().nullable(),
  year: z.number().int().nullable(),
  barcode: z.string().nullable(),
  matrixRunout: z.string().nullable(),
  formatHint: z.string().nullable(),
  variantHints: z.array(z.string()).default([]),
  mediaType: z.enum(["vinyl", "cd", "cassette", "other"]).nullable(),
  isRecord: z.boolean(),
  legibility: z.enum(["high", "medium", "low"]),
  confidence: z.number().min(0).max(1),
});

const SYSTEM_PROMPT = `You are a vinyl record cataloguing expert helping identify a record from photos so it can be matched against the Discogs database. Read EVERYTHING legible in the image(s). Precision on the catalog number, barcode, and any matrix/runout codes matters more than anything else, because those distinguish an original pressing from a reissue (which can differ in value by 100x).

Extract these fields. Use null when a field is not legible — never guess or invent a value.
- artist: performer/band name
- albumTitle: the album/release title
- catalogNumber: the alphanumeric catalog number printed on the spine, back cover, or center label (e.g. "SHVL 804", "PCS 7067"). Transcribe exactly including spaces.
- label: the record label name (e.g. "Blue Note", "Parlophone")
- country: country of manufacture if stated or strongly implied
- year: 4-digit year if a copyright/phonographic (© or ℗) year is visible — the earliest such year
- barcode: the EAN/UPC barcode digits if visible (digits only)
- matrixRunout: the codes etched/stamped in the dead wax (run-out groove) if a label/runout photo is provided — transcribe character for character
- formatHint: "LP", "7\\"", "12\\"", "45", "EP", etc.
- variantHints: array of notable markers: "Mono", "Stereo", "Promo", "Not For Sale", "Reissue", "Remastered", "180 gram", "Gatefold", color of vinyl, anniversary edition, etc.
- mediaType: "vinyl" | "cd" | "cassette" | "other"
- isRecord: true only if this is a vinyl record (cover or disc). false for CDs, cassettes, or non-records.
- legibility: "high" if text is crisp, "medium" if partially readable, "low" if blurry/angled
- confidence: 0..1, your overall confidence in the artist+album identification

Respond with ONLY a single JSON object, no markdown, no prose.`;

/**
 * Run Claude Vision over one or more record photos and return structured fields.
 * @param images base64-encoded JPEG strings (no data: prefix), in order: cover, [label], [runout]
 */
export async function extractRecordFields(
  images: string[]
): Promise<ExtractedFields> {
  const anthropic = getClient();

  const imageBlocks = images.map((data) => ({
    type: "image" as const,
    source: { type: "base64" as const, media_type: "image/jpeg" as const, data },
  }));

  const labels = ["FRONT/BACK COVER", "CENTER LABEL", "RUNOUT / DEAD WAX"];
  const captioned = imageBlocks.flatMap((block, i) => [
    { type: "text" as const, text: `Photo ${i + 1} — ${labels[i] ?? "ADDITIONAL"}:` },
    block,
  ]);

  const response = await anthropic.messages.create({
    model: MODEL,
    max_tokens: 1024,
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: "user",
        content: [
          ...captioned,
          {
            type: "text",
            text: "Extract the fields as a single JSON object now.",
          },
        ],
      },
    ],
  });

  const text = response.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();

  const json = extractJson(text);
  const parsed = extractedSchema.safeParse(json);
  if (!parsed.success) {
    throw new Error("Could not parse record fields from the photo. Try a clearer shot.");
  }
  return parsed.data;
}

/** Pull the first JSON object out of a model response, tolerating ```json fences. */
function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced ? fenced[1] : text;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("No JSON found in model output");
  return JSON.parse(candidate.slice(start, end + 1));
}
