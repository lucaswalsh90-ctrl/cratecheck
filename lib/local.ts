// Client-side persistence for v1: scan limiting + saved "crate".
// Deliberately localStorage-only — bypassable, but the MVP risk is "does anyone
// want this," not losing pennies to a storage-clearer. Server-auth comes with Pro.

import type { ScanResult } from "./types";

// The scan is the funnel, not the product — keep the free cap generous (it only
// bounds API cost). Money comes from affiliate links + the Pro portfolio, not gating scans.
export const FREE_SCANS_PER_DAY = 6;
export const FREE_CRATE_LIMIT = 25;

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

interface ScanCounter {
  date: string;
  count: number;
}

export function scansUsedToday(): number {
  if (typeof window === "undefined") return 0;
  try {
    const raw = localStorage.getItem("cc_scan_counter");
    if (!raw) return 0;
    const c = JSON.parse(raw) as ScanCounter;
    return c.date === today() ? c.count : 0;
  } catch {
    return 0;
  }
}

export function scansRemaining(): number {
  return Math.max(0, FREE_SCANS_PER_DAY - scansUsedToday());
}

export function recordScan(): void {
  if (typeof window === "undefined") return;
  const count = scansUsedToday() + 1;
  localStorage.setItem(
    "cc_scan_counter",
    JSON.stringify({ date: today(), count })
  );
}

export interface CrateItem {
  scanId: string;
  artist: string;
  title: string;
  thumb: string | null;
  value: number | null;
  savedAt: number;
}

export function getCrate(): CrateItem[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem("cc_crate") ?? "[]") as CrateItem[];
  } catch {
    return [];
  }
}

export function saveToCrate(result: ScanResult, value: number | null): void {
  if (typeof window === "undefined" || !result.bestMatch) return;
  const item: CrateItem = {
    scanId: result.scanId,
    artist: result.bestMatch.artist,
    title: result.bestMatch.title,
    thumb: result.bestMatch.thumb,
    value,
    savedAt: Date.now(),
  };
  const crate = getCrate().filter((c) => c.scanId !== item.scanId);
  crate.unshift(item);
  localStorage.setItem("cc_crate", JSON.stringify(crate.slice(0, 200)));
}

export function removeFromCrate(scanId: string): void {
  if (typeof window === "undefined") return;
  const crate = getCrate().filter((c) => c.scanId !== scanId);
  localStorage.setItem("cc_crate", JSON.stringify(crate));
}

export function crateTotal(): number {
  return getCrate().reduce((sum, c) => sum + (c.value ?? 0), 0);
}

export function saveInterestEmail(email: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem("cc_pro_interest_email", email);
}
