import { searchReleases, getRelease } from "./discogs";

// Seed set of recognizable / collectible albums for auto-generated "what's it worth"
// photo posts. We search Discogs live for each, so we always get a real cover + value.
const SEED: { artist: string; title: string }[] = [
  { artist: "Pink Floyd", title: "The Dark Side Of The Moon" },
  { artist: "Fleetwood Mac", title: "Rumours" },
  { artist: "The Beatles", title: "Abbey Road" },
  { artist: "Nirvana", title: "Nevermind" },
  { artist: "Miles Davis", title: "Kind Of Blue" },
  { artist: "Led Zeppelin", title: "Led Zeppelin IV" },
  { artist: "Michael Jackson", title: "Thriller" },
  { artist: "Prince", title: "Purple Rain" },
  { artist: "David Bowie", title: "The Rise And Fall Of Ziggy Stardust" },
  { artist: "Radiohead", title: "OK Computer" },
  { artist: "The Velvet Underground", title: "The Velvet Underground & Nico" },
  { artist: "Kendrick Lamar", title: "good kid, m.A.A.d city" },
  { artist: "Daft Punk", title: "Discovery" },
  { artist: "Amy Winehouse", title: "Back To Black" },
];

export interface PostCard {
  artist: string;
  title: string;
  sub: string; // pressing line, e.g. "1973 · UK · Harvest"
  value: number | null;
  cover: string | null;
}

function shuffle<T>(a: T[]): T[] {
  return [...a].sort(() => Math.random() - 0.5);
}

/** Build a set of real record cards (cover + value) for a photo post. */
export async function buildPostSet(count = 5): Promise<PostCard[]> {
  const picks = shuffle(SEED).slice(0, Math.min(count + 3, SEED.length));
  const cards: PostCard[] = [];
  for (const p of picks) {
    if (cards.length >= count) break;
    try {
      const results = await searchReleases({
        artist: p.artist,
        release_title: p.title,
      });
      if (!results.length) continue;
      // Pick the MOST-OWNED pressing (highest community.have) — that's the standard
      // album with the iconic front cover, not a test-pressing/promo whose only scan
      // is a label. Search relevance alone often surfaces odd pressings.
      const top = [...results].sort(
        (a, b) => (b.community?.have ?? 0) - (a.community?.have ?? 0)
      )[0];
      const rel = await getRelease(top.id);
      const primary = rel.images?.find((i) => i.type === "primary");
      const cover = top.cover_image ?? primary?.uri ?? rel.images?.[0]?.uri ?? top.thumb ?? null;
      const value = rel.lowest_price ?? null;
      if (!cover) continue;
      const subBits = [rel.year, rel.country, rel.labels?.[0]?.name].filter(Boolean);
      cards.push({
        artist: p.artist,
        title: p.title,
        sub: subBits.join(" · "),
        value,
        cover,
      });
    } catch {
      // skip on error; keep going
    }
  }
  return cards;
}
