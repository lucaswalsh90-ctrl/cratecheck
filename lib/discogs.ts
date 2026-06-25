import type { Condition } from "./types";

const BASE = "https://api.discogs.com";

function token(): string {
  const t = process.env.DISCOGS_TOKEN;
  if (!t) throw new Error("DISCOGS_TOKEN is not set");
  return t;
}

function userAgent(): string {
  return process.env.DISCOGS_USER_AGENT ?? "CrateCheck/1.0 +https://cratecheck.app";
}

// Simple in-process cache (release details + price suggestions rarely change intraday).
// Survives within a warm serverless instance; that's enough to stay under 60 req/min.
type CacheEntry = { value: unknown; expires: number };
const cache = new Map<string, CacheEntry>();
const DAY = 24 * 60 * 60 * 1000;

async function getJson<T>(path: string, ttl = 0): Promise<T> {
  const url = path.startsWith("http") ? path : `${BASE}${path}`;
  if (ttl > 0) {
    const hit = cache.get(url);
    if (hit && hit.expires > Date.now()) return hit.value as T;
  }
  const res = await fetch(url, {
    headers: {
      Authorization: `Discogs token=${token()}`,
      "User-Agent": userAgent(),
    },
  });
  if (!res.ok) {
    throw new Error(`Discogs ${res.status} for ${path}`);
  }
  const json = (await res.json()) as T;
  if (ttl > 0) cache.set(url, { value: json, expires: Date.now() + ttl });
  return json;
}

export interface DiscogsSearchResult {
  id: number;
  title: string; // "Artist - Album"
  year?: string;
  country?: string;
  label?: string[];
  catno?: string;
  format?: string[];
  barcode?: string[];
  thumb?: string;
  cover_image?: string;
  community?: { have: number; want: number };
}

export interface DiscogsRelease {
  id: number;
  title: string;
  artists?: { name: string }[];
  year?: number;
  country?: string;
  labels?: { name: string; catno: string }[];
  formats?: { name: string; descriptions?: string[] }[];
  identifiers?: { type: string; value: string; description?: string }[];
  community?: { have: number; want: number };
  lowest_price?: number | null;
  num_for_sale?: number;
  thumb?: string;
  images?: { uri: string; uri150: string; type?: string }[];
}

export interface DiscogsSearchParams {
  query?: string;
  artist?: string;
  release_title?: string;
  catno?: string;
  barcode?: string;
  country?: string;
  year?: string;
}

export async function searchReleases(
  params: DiscogsSearchParams
): Promise<DiscogsSearchResult[]> {
  const qs = new URLSearchParams({ type: "release", per_page: "20" });
  for (const [k, v] of Object.entries(params)) {
    if (!v) continue;
    // Discogs' free-text param is `q`, not `query`.
    qs.set(k === "query" ? "q" : k, String(v));
  }
  const data = await getJson<{ results: DiscogsSearchResult[] }>(
    `/database/search?${qs.toString()}`
  );
  return data.results ?? [];
}

export async function getRelease(id: number): Promise<DiscogsRelease> {
  return getJson<DiscogsRelease>(`/releases/${id}`, DAY);
}

export interface PriceSuggestions {
  [condition: string]: { currency: string; value: number };
}

/** Returns suggested price per condition. Requires the token; may be empty for obscure releases. */
export async function getPriceSuggestions(
  id: number
): Promise<Partial<Record<Condition, { currency: string; value: number }>>> {
  try {
    return await getJson<PriceSuggestions>(
      `/marketplace/price_suggestions/${id}`,
      DAY
    );
  } catch {
    return {};
  }
}
