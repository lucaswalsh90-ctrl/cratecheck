import { store, type CrateItem, type Snapshot } from "./db";

export interface PortfolioPoint {
  date: string; // YYYY-MM-DD
  total: number;
}
export interface Mover {
  item: CrateItem;
  changePct: number;
  changeAbs: number;
}
export interface Portfolio {
  totalNow: number;
  totalCost: number; // sum of first-seen values
  changeAbs: number;
  changePct: number;
  points: PortfolioPoint[];
  movers: Mover[];
}

const dayKey = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Step-function value of an item as of a given day (latest snapshot ≤ day). */
function valueAsOf(snaps: Snapshot[], dayMs: number): number {
  let v = 0;
  for (const s of snaps) {
    if (s.capturedAt <= dayMs + 86_399_999) v = s.value;
    else break;
  }
  return v;
}

export async function computePortfolio(userId: string): Promise<Portfolio> {
  const items = await store.listCrateItems(userId);
  const snapsByItem = new Map<string, Snapshot[]>();
  for (const it of items) snapsByItem.set(it.id, await store.getSnapshots(it.id));

  // Build the daily value series from the earliest snapshot to today.
  const allDates = new Set<string>();
  for (const snaps of snapsByItem.values())
    for (const s of snaps) allDates.add(dayKey(s.capturedAt));
  allDates.add(dayKey(Date.now()));
  const sortedDays = [...allDates].sort();

  const points: PortfolioPoint[] = sortedDays.map((d) => {
    const dayMs = new Date(d).getTime();
    let total = 0;
    for (const it of items) total += valueAsOf(snapsByItem.get(it.id) ?? [], dayMs);
    return { date: d, total: Math.round(total) };
  });

  const totalNow = items.reduce((s, i) => s + (i.latestValue ?? 0), 0);
  const totalCost = items.reduce((s, i) => s + (i.firstValue ?? 0), 0);
  const changeAbs = Math.round(totalNow - totalCost);
  const changePct = totalCost > 0 ? Math.round((changeAbs / totalCost) * 1000) / 10 : 0;

  const movers: Mover[] = items
    .map((it) => {
      const first = it.firstValue ?? 0;
      const last = it.latestValue ?? 0;
      const changeAbs = Math.round(last - first);
      const changePct = first > 0 ? Math.round((changeAbs / first) * 1000) / 10 : 0;
      return { item: it, changeAbs, changePct };
    })
    .filter((m) => m.changeAbs !== 0)
    .sort((a, b) => Math.abs(b.changeAbs) - Math.abs(a.changeAbs))
    .slice(0, 5);

  return {
    totalNow: Math.round(totalNow),
    totalCost: Math.round(totalCost),
    changeAbs,
    changePct,
    points,
    movers,
  };
}
