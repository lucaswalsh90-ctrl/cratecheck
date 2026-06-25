import { getPriceSuggestions, getRelease } from "./discogs";
import {
  CONDITIONS,
  type Condition,
  type PriceResult,
  type PressingCandidate,
} from "./types";

/**
 * Build a credible price for a matched pressing, cascading through data sources
 * so the user ALWAYS sees a number (clearly labeled by source/quality).
 */
export async function priceForPressing(
  best: PressingCandidate,
  alternates: PressingCandidate[]
): Promise<PriceResult> {
  const suggestions = await getPriceSuggestions(best.releaseId);
  const byCondition: Partial<Record<Condition, number>> = {};
  let currency = "USD";
  for (const cond of CONDITIONS) {
    const s = suggestions[cond];
    if (s) {
      byCondition[cond] = round(s.value);
      currency = s.currency || currency;
    }
  }

  const values = Object.values(byCondition).filter((v): v is number => v != null);

  const provenance = {
    numForSale: best.numForSale,
    haveCount: best.haveCount,
    wantCount: best.wantCount,
    lowestPrice: best.lowestPrice,
  };

  if (values.length > 0) {
    return {
      byCondition,
      headline: {
        high: byCondition["Near Mint (NM or M-)"] ?? Math.max(...values),
        median: byCondition["Very Good Plus (VG+)"] ?? median(values),
        low: byCondition["Good (G)"] ?? Math.min(...values),
      },
      currency,
      source: "price_suggestions",
      note: null,
      provenance,
    };
  }

  // Fallback 1: live lowest asking price on the release.
  if (best.lowestPrice != null) {
    return {
      byCondition: {},
      headline: { low: round(best.lowestPrice), median: round(best.lowestPrice), high: null },
      currency,
      source: "lowest_price",
      note: `Lowest copy currently for sale (${best.numForSale} listed). Limited grading data.`,
      provenance,
    };
  }

  // Fallback 2: borrow a sibling pressing's lowest price as a proxy.
  const sibling = alternates.find((a) => a.lowestPrice != null);
  if (sibling?.lowestPrice != null) {
    return {
      byCondition: {},
      headline: { low: round(sibling.lowestPrice), median: round(sibling.lowestPrice), high: null },
      currency,
      source: "sibling_pressings",
      note: "Estimated from a similar pressing — no direct sales data for this exact one.",
      provenance,
    };
  }

  // Fallback 3: rarity signal only.
  return {
    byCondition: {},
    headline: { low: null, median: null, high: null },
    currency,
    source: best.haveCount > 0 || best.wantCount > 0 ? "rarity_estimate" : "none",
    note:
      best.haveCount > 0 || best.wantCount > 0
        ? `No recent sales — this one rarely trades. ${best.haveCount} own it, ${best.wantCount} want it.`
        : "No market data found for this release.",
    provenance,
  };
}

/** Price a single release by id (used when the user corrects the pressing). */
export async function priceByReleaseId(id: number): Promise<PriceResult> {
  const rel = await getRelease(id);
  const candidate: PressingCandidate = {
    releaseId: id,
    title: rel.title ?? "",
    artist: rel.artists?.map((a) => a.name).join(", ") ?? "",
    year: rel.year ?? null,
    country: rel.country ?? null,
    label: rel.labels?.[0]?.name ?? null,
    catno: rel.labels?.[0]?.catno ?? null,
    formats: (rel.formats ?? []).flatMap((f) => [f.name, ...(f.descriptions ?? [])]),
    thumb: rel.images?.[0]?.uri150 ?? rel.thumb ?? null,
    cover: rel.images?.[0]?.uri ?? rel.images?.[0]?.uri150 ?? rel.thumb ?? null,
    haveCount: rel.community?.have ?? 0,
    wantCount: rel.community?.want ?? 0,
    lowestPrice: rel.lowest_price ?? null,
    numForSale: rel.num_for_sale ?? 0,
    score: 0,
    matchedSignals: [],
  };
  return priceForPressing(candidate, []);
}

/** A single representative dollar value for a price result (for crate/portfolio). */
export function representativeValue(p: PriceResult): number | null {
  return (
    p.byCondition["Very Good Plus (VG+)"] ??
    p.headline.median ??
    p.headline.low ??
    p.headline.high ??
    null
  );
}

/** Value range across plausible candidate pressings (for ambiguous matches). */
export function valueRangeAcross(
  candidates: PressingCandidate[]
): { low: number; high: number } | null {
  const prices = candidates
    .map((c) => c.lowestPrice)
    .filter((v): v is number => v != null);
  if (prices.length < 2) return null;
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  if (high <= low) return null;
  return { low: round(low), high: round(high) };
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}
function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}
