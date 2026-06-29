import { searchReleases, getRelease } from "./discogs";

// Niche but genuinely collectible records — the "looks like nothing, secretly worth
// real money" finds that make the content surprising (per real TikTok feedback:
// famous albums aren't believable dollar-bin finds). Spiritual jazz, rare funk/soul,
// Brazilian, private-press psych/folk, krautrock, cult indie — stuff a digger could
// actually stumble on and not realize is valuable.
const SEED: { artist: string; title: string }[] = [
  { artist: "Pharoah Sanders", title: "Karma" },
  { artist: "Alice Coltrane", title: "Journey In Satchidananda" },
  { artist: "Don Cherry", title: "Brown Rice" },
  { artist: "Shuggie Otis", title: "Inspiration Information" },
  { artist: "Funkadelic", title: "Maggot Brain" },
  { artist: "Rodriguez", title: "Cold Fact" },
  { artist: "Os Mutantes", title: "Os Mutantes" },
  { artist: "Arthur Verocai", title: "Arthur Verocai" },
  { artist: "Silver Apples", title: "Silver Apples" },
  { artist: "Can", title: "Tago Mago" },
  { artist: "Slint", title: "Spiderland" },
  { artist: "Duster", title: "Stratosphere" },
  { artist: "Vashti Bunyan", title: "Just Another Diamond Day" },
  { artist: "Linda Perhacs", title: "Parallelograms" },
  { artist: "Sun Ra", title: "Lanquidity" },
  { artist: "Gal Costa", title: "Gal Costa" },
];

export interface PostCard {
  artist: string;
  title: string;
  sub: string; // pressing line, e.g. "1971 · US · Impulse!"
  value: number | null;
  cover: string | null;
}

function shuffle<T>(a: T[]): T[] {
  return [...a].sort(() => Math.random() - 0.5);
}

/**
 * Build a set of real record cards. For each seed, search Discogs and pick the
 * HIGHEST-value pressing that still has a proper cover — so the "worth a lot"
 * number is real and the surprise lands.
 */
// Only feature records whose best pressing is genuinely surprising — a $6 reissue
// kills the "secretly worth a fortune" hook.
const MIN_VALUE = 25;

export async function buildPostSet(count = 5): Promise<PostCard[]> {
  const picks = shuffle(SEED); // try the whole list until we get enough good ones
  const cards: PostCard[] = [];
  for (const p of picks) {
    if (cards.length >= count) break;
    try {
      const results = await searchReleases({ artist: p.artist, release_title: p.title });
      if (!results.length) continue;
      // Hydrate a mix: the most-owned pressings (good cover scans) AND the oldest
      // ones (originals are scarce + valuable, often missed by have-count alone).
      const byHave = [...results].sort((a, b) => (b.community?.have ?? 0) - (a.community?.have ?? 0)).slice(0, 3);
      const oldest = [...results].filter((r) => r.year).sort((a, b) => Number(a.year) - Number(b.year)).slice(0, 2);
      const seen = new Set<number>();
      const candidates = [...byHave, ...oldest].filter((c) => !seen.has(c.id) && seen.add(c.id)).slice(0, 5);

      let best: PostCard | null = null;
      for (const cand of candidates) {
        const rel = await getRelease(cand.id);
        const primary = rel.images?.find((i) => i.type === "primary");
        const cover = cand.cover_image ?? primary?.uri ?? rel.images?.[0]?.uri ?? cand.thumb ?? null;
        // Need a cover, a price, AND real supply (>=3 copies) so the value reflects
        // an actual market — not one inflated lone listing that we can't defend.
        if (!cover || rel.lowest_price == null || (rel.num_for_sale ?? 0) < 3) continue;
        const subBits = [rel.year, rel.country, rel.labels?.[0]?.name].filter(Boolean);
        const card: PostCard = { artist: p.artist, title: p.title, sub: subBits.join(" · "), value: rel.lowest_price, cover };
        if (best == null || (card.value ?? 0) > (best.value ?? 0)) best = card;
      }
      // Only keep records with a genuinely surprising value.
      if (best && best.value != null && best.value >= MIN_VALUE) cards.push(best);
    } catch {
      // skip on error; keep going
    }
  }
  return cards;
}
