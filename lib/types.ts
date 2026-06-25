// Shared types for the CrateCheck scan pipeline.

/** Vinyl condition grades (Goldmine standard, as used by Discogs price suggestions). */
export const CONDITIONS = [
  "Mint (M)",
  "Near Mint (NM or M-)",
  "Very Good Plus (VG+)",
  "Very Good (VG)",
  "Good Plus (G+)",
  "Good (G)",
] as const;
export type Condition = (typeof CONDITIONS)[number];

/** Short labels for the condition slider UI. */
export const CONDITION_SHORT: Record<Condition, string> = {
  "Mint (M)": "M",
  "Near Mint (NM or M-)": "NM",
  "Very Good Plus (VG+)": "VG+",
  "Very Good (VG)": "VG",
  "Good Plus (G+)": "G+",
  "Good (G)": "G",
};

/** What Claude Vision extracts from the record photo(s). */
export interface ExtractedFields {
  artist: string | null;
  albumTitle: string | null;
  catalogNumber: string | null;
  label: string | null;
  country: string | null;
  year: number | null;
  barcode: string | null;
  matrixRunout: string | null;
  formatHint: string | null; // "LP", "7\"", "12\"", "45", etc.
  variantHints: string[]; // ["180 gram", "Mono", "Promo", "Reissue", color, ...]
  mediaType: "vinyl" | "cd" | "cassette" | "other" | null;
  isRecord: boolean;
  legibility: "high" | "medium" | "low";
  confidence: number; // 0..1 self-reported
}

/** A scored Discogs pressing candidate. */
export interface PressingCandidate {
  releaseId: number;
  title: string;
  artist: string;
  year: number | null;
  country: string | null;
  label: string | null;
  catno: string | null;
  formats: string[];
  thumb: string | null;
  cover: string | null; // larger cover image for the hero (free, from Discogs)
  haveCount: number;
  wantCount: number;
  lowestPrice: number | null;
  numForSale: number;
  score: number;
  matchedSignals: string[]; // human-readable reasons, e.g. "catalog # match"
}

/** Price keyed by condition, with provenance. */
export interface PriceResult {
  byCondition: Partial<Record<Condition, number>>;
  headline: { low: number | null; median: number | null; high: number | null };
  currency: string;
  source:
    | "price_suggestions"
    | "lowest_price"
    | "sibling_pressings"
    | "rarity_estimate"
    | "none";
  note: string | null; // honesty line about data quality
  /** Provenance for the trust panel — real Discogs supply/demand behind the number. */
  provenance: {
    numForSale: number;
    haveCount: number;
    wantCount: number;
    lowestPrice: number | null;
  } | null;
}

export type MatchConfidence = "confirmed" | "likely" | "album_only";

/** The full result returned by /api/scan. */
export interface ScanResult {
  scanId: string;
  extracted: ExtractedFields;
  bestMatch: PressingCandidate | null;
  alternates: PressingCandidate[];
  price: PriceResult;
  confidence: MatchConfidence;
  /** When album is identified but pressing is ambiguous, the value range across candidates. */
  valueRange: { low: number; high: number } | null;
  /** Concrete next action to narrow an ambiguous match (e.g. photograph the label). */
  narrowingPrompt: string | null;
  message: string | null; // user-facing note (e.g. "this looks like a CD, not vinyl")
}
