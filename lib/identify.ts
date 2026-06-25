import {
  searchReleases,
  getRelease,
  type DiscogsRelease,
  type DiscogsSearchResult,
} from "./discogs";
import type {
  ExtractedFields,
  PressingCandidate,
  MatchConfidence,
} from "./types";

/** Uppercase + strip spaces/punctuation. Discogs stores catnos inconsistently. */
function norm(s: string | null | undefined): string {
  return (s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

// Cap release lookups: Discogs allows 60 req/min on one token, and each scan
// also makes search + price calls. 5 keeps a scan well under the ceiling.
const MAX_HYDRATE = 5;

/**
 * Two-stage funnel: search Discogs for the album, then deterministically score
 * every candidate pressing against the visual evidence. We do NOT trust search rank.
 */
export async function identifyPressings(
  ex: ExtractedFields
): Promise<PressingCandidate[]> {
  const seen = new Set<number>();
  const results: DiscogsSearchResult[] = [];

  const add = (rs: DiscogsSearchResult[]) => {
    for (const r of rs) {
      if (!seen.has(r.id)) {
        seen.add(r.id);
        results.push(r);
      }
    }
  };

  // Build candidate set, strongest signal first.
  if (ex.barcode) {
    add(await searchReleases({ barcode: ex.barcode.replace(/\D/g, "") }));
  }
  if (results.length < MAX_HYDRATE && ex.catalogNumber) {
    add(
      await searchReleases({
        catno: ex.catalogNumber,
        artist: ex.artist ?? undefined,
      })
    );
  }
  if (results.length < MAX_HYDRATE && ex.artist && ex.albumTitle) {
    add(
      await searchReleases({
        artist: ex.artist,
        release_title: ex.albumTitle,
      })
    );
  }
  if (results.length === 0 && ex.albumTitle) {
    add(await searchReleases({ query: ex.albumTitle }));
  }

  if (results.length === 0) return [];

  // Hydrate the top N and score each.
  const toHydrate = results.slice(0, MAX_HYDRATE);
  const releases = await Promise.all(
    toHydrate.map((r) => getRelease(r.id).catch(() => null))
  );

  const candidates: PressingCandidate[] = [];
  for (let i = 0; i < releases.length; i++) {
    const rel = releases[i];
    if (!rel) continue;
    candidates.push(scoreCandidate(ex, rel, toHydrate[i]));
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates;
}

function scoreCandidate(
  ex: ExtractedFields,
  rel: DiscogsRelease,
  search: DiscogsSearchResult
): PressingCandidate {
  let score = 0;
  const signals: string[] = [];

  const ids = rel.identifiers ?? [];
  const relBarcodes = ids
    .filter((x) => x.type?.toLowerCase() === "barcode")
    .map((x) => norm(x.value));
  const relMatrix = ids
    .filter((x) => /matrix|runout/i.test(x.type ?? ""))
    .map((x) => norm(x.value));
  const relCatnos = (rel.labels ?? []).map((l) => norm(l.catno));
  const relFormats = (rel.formats ?? []).flatMap((f) => [
    f.name,
    ...(f.descriptions ?? []),
  ]);

  // Barcode — near decisive.
  if (ex.barcode && relBarcodes.includes(norm(ex.barcode))) {
    score += 50;
    signals.push("barcode match");
  }
  // Catalog number — high signal.
  if (ex.catalogNumber && relCatnos.includes(norm(ex.catalogNumber))) {
    score += 30;
    signals.push("catalog # match");
  }
  // Matrix/runout — a corroborating signal only, NOT decisive in v1.
  // Vision models hallucinate tiny etched dead-wax glyphs in poor light; a wrong
  // string that happens to substring-match the wrong pressing would yield a
  // confident wrong high value. Keep the weight modest until we trust the read.
  if (ex.matrixRunout) {
    const m = norm(ex.matrixRunout);
    // Require both strings to be substantial before accepting a containment match,
    // so a hallucinated runout can't pick up a short real fragment from a wrong pressing.
    if (
      m.length >= 6 &&
      relMatrix.some((rm) => rm.length >= 6 && (rm.includes(m) || m.includes(rm)))
    ) {
      score += 12;
      signals.push("runout hint");
    }
  }
  // Country.
  if (ex.country && rel.country && norm(ex.country) === norm(rel.country)) {
    score += 10;
    signals.push("country match");
  }
  // Year ±1.
  if (ex.year && rel.year && Math.abs(ex.year - rel.year) <= 1) {
    score += 8;
    signals.push("year match");
  }
  // Format / media type.
  if (ex.formatHint && relFormats.some((f) => norm(f).includes(norm(ex.formatHint)))) {
    score += 6;
  }
  // Variant text (Promo / Mono / Stereo / Reissue / 180 gram ...).
  for (const v of ex.variantHints) {
    if (relFormats.some((f) => norm(f).includes(norm(v)))) {
      score += 5;
      signals.push(`${v} match`);
    }
  }
  // Penalize format mismatch (user has vinyl, candidate is CD/cassette).
  if (
    ex.mediaType === "vinyl" &&
    relFormats.some((f) => /CD|Cassette|File|DVD/i.test(f)) &&
    !relFormats.some((f) => /Vinyl|LP/i.test(f))
  ) {
    score -= 40;
  }

  const artistName =
    rel.artists?.map((a) => a.name).join(", ") ||
    search.title.split(" - ")[0] ||
    ex.artist ||
    "Unknown";

  return {
    releaseId: rel.id,
    title: rel.title ?? search.title,
    artist: artistName,
    year: rel.year ?? (search.year ? Number(search.year) : null),
    country: rel.country ?? search.country ?? null,
    label: rel.labels?.[0]?.name ?? search.label?.[0] ?? null,
    catno: rel.labels?.[0]?.catno ?? search.catno ?? null,
    formats: relFormats,
    thumb: rel.images?.[0]?.uri150 ?? rel.thumb ?? search.thumb ?? null,
    cover: rel.images?.[0]?.uri ?? rel.images?.[0]?.uri150 ?? search.cover_image ?? rel.thumb ?? null,
    haveCount: rel.community?.have ?? search.community?.have ?? 0,
    wantCount: rel.community?.want ?? search.community?.want ?? 0,
    lowestPrice: rel.lowest_price ?? null,
    numForSale: rel.num_for_sale ?? 0,
    score,
    matchedSignals: signals,
  };
}

/** Decide how sure we are, given the scored candidates. */
export function decideConfidence(candidates: PressingCandidate[]): {
  confidence: MatchConfidence;
  ambiguous: boolean;
} {
  if (candidates.length === 0) return { confidence: "album_only", ambiguous: true };
  const top = candidates[0];
  const second = candidates[1];

  // Only barcode and catalog number are trusted as decisive in v1 (runout is a
  // hint, not a confirmer — see scoreCandidate).
  const decisive = top.matchedSignals.some((s) => /barcode|catalog/.test(s));
  const hasBarcode = top.matchedSignals.includes("barcode match");

  if (second) {
    const delta = top.score - second.score;
    if (decisive && delta >= 25) return { confidence: "confirmed", ambiguous: false };
    if (decisive || top.score >= 20) return { confidence: "likely", ambiguous: delta < 25 };
    return { confidence: "album_only", ambiguous: true };
  }

  // No runner-up to separate from: a lone catalog number is NOT unique (shared across
  // regional pressings/reissues), so only a barcode is trustworthy enough to confirm.
  if (hasBarcode) return { confidence: "confirmed", ambiguous: false };
  if (decisive || top.score >= 20) return { confidence: "likely", ambiguous: true };
  return { confidence: "album_only", ambiguous: true };
}
