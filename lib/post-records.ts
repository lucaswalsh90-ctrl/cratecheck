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
export async function buildPostSet(count = 5): Promise<PostCard[]> {
  const picks = shuffle(SEED).slice(0, Math.min(count + 4, SEED.length));
  const cards: PostCard[] = [];
  for (const p of picks) {
    if (cards.length >= count) break;
    try {
      const results = await searchReleases({ artist: p.artist, release_title: p.title });
      if (!results.length) continue;
      // Hydrate the few most-owned pressings (they have data + real cover scans),
      // then pick the priciest one that has a front cover.
      const candidates = [...results]
        .sort((a, b) => (b.community?.have ?? 0) - (a.community?.have ?? 0))
        .slice(0, 3);

      let best: PostCard | null = null;
      for (const cand of candidates) {
        const rel = await getRelease(cand.id);
        const primary = rel.images?.find((i) => i.type === "primary");
        const cover = cand.cover_image ?? primary?.uri ?? rel.images?.[0]?.uri ?? cand.thumb ?? null;
        if (!cover) continue;
        const value = rel.lowest_price ?? null;
        const subBits = [rel.year, rel.country, rel.labels?.[0]?.name].filter(Boolean);
        const card: PostCard = { artist: p.artist, title: p.title, sub: subBits.join(" · "), value, cover };
        // Prefer the highest real value; keep a covered fallback if none priced yet.
        if (value != null && (best == null || best.value == null || value > best.value)) best = card;
        else if (best == null) best = card;
      }
      if (best && best.value != null) cards.push(best);
    } catch {
      // skip on error; keep going
    }
  }
  return cards;
}
