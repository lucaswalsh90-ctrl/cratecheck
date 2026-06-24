"use client";

import { useState } from "react";
import {
  CONDITIONS,
  CONDITION_SHORT,
  type Condition,
  type PriceResult,
} from "@/lib/types";

const SOURCE_LABEL: Record<PriceResult["source"], string> = {
  price_suggestions: "Based on Discogs sales history, by condition",
  lowest_price: "Lowest copy currently for sale",
  sibling_pressings: "Estimated from a similar pressing",
  rarity_estimate: "Rarity estimate — limited sales data",
  none: "No market data",
};

function money(v: number | null, currency: string): string {
  if (v == null) return "—";
  const sym = currency === "USD" ? "$" : currency + " ";
  return sym + v.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

export default function PriceCard({ price }: { price: PriceResult }) {
  // Conditions we actually have data for, in grade order.
  const graded = CONDITIONS.filter((c) => price.byCondition[c] != null);
  const hasChart = graded.length >= 2;

  // Default the slider to VG+ if present, else the middle grade.
  const defaultIdx = Math.max(
    0,
    graded.findIndex((c) => c === "Very Good Plus (VG+)")
  );
  const [idx, setIdx] = useState(defaultIdx === -1 ? 0 : defaultIdx);

  const maxVal = Math.max(...graded.map((c) => price.byCondition[c] ?? 0), 1);

  if (!hasChart) {
    // No per-condition data — show the cascade headline + honest source note.
    const headline = price.headline.median ?? price.headline.low ?? price.headline.high;
    return (
      <div className="rounded-2xl bg-surface border border-border p-5">
        <p className="text-muted text-sm">Estimated value</p>
        <p className="text-4xl font-bold text-accent mt-1">
          {money(headline, price.currency)}
        </p>
        <p className="text-xs text-muted mt-2">{SOURCE_LABEL[price.source]}</p>
        {price.note && <p className="text-xs text-muted mt-1">{price.note}</p>}
      </div>
    );
  }

  const selected = graded[idx];
  const selectedVal = price.byCondition[selected] ?? null;

  return (
    <div className="rounded-2xl bg-surface border border-border p-5">
      <div className="flex items-baseline justify-between">
        <p className="text-muted text-sm">
          Value at <span className="text-foreground font-medium">{selected}</span>
        </p>
        <p className="text-xs text-muted">{CONDITION_SHORT[selected]}</p>
      </div>
      <p className="text-5xl font-bold text-accent mt-1 tabular-nums">
        {money(selectedVal, price.currency)}
      </p>

      {/* Bar chart across conditions */}
      <div className="flex items-stretch gap-1.5 h-28 mt-4">
        {graded.map((c, i) => {
          const v = price.byCondition[c] ?? 0;
          const h = Math.max(6, (v / maxVal) * 100);
          const active = i === idx;
          return (
            <button
              key={c}
              onClick={() => setIdx(i)}
              className="flex-1 h-full flex flex-col items-center gap-1 group"
              aria-label={`${c}: ${money(v, price.currency)}`}
            >
              <span className="flex-1 w-full flex items-end">
                <span
                  className={`w-full rounded-t-md transition-all ${
                    active ? "bg-accent" : "bg-surface-2 group-hover:bg-border"
                  }`}
                  style={{ height: `${h}%` }}
                />
              </span>
              <span
                className={`text-[10px] ${active ? "text-accent font-semibold" : "text-muted"}`}
              >
                {CONDITION_SHORT[c]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Slider — drag to scrub conditions */}
      <input
        type="range"
        className="cond-slider w-full mt-4"
        min={0}
        max={graded.length - 1}
        step={1}
        value={idx}
        onChange={(e) => setIdx(Number(e.target.value))}
        aria-label="Condition"
      />
      <p className="text-xs text-muted mt-3">{SOURCE_LABEL[price.source]}</p>
      {price.note && <p className="text-xs text-muted mt-1">{price.note}</p>}
    </div>
  );
}
