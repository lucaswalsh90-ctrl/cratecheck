"use client";

import { useState } from "react";
import { Info, TrendingUp } from "lucide-react";
import {
  CONDITIONS,
  CONDITION_SHORT,
  type Condition,
  type PriceResult,
} from "@/lib/types";
import CountUp from "./CountUp";

const SOURCE_LABEL: Record<PriceResult["source"], string> = {
  price_suggestions: "Discogs sales-history estimate, by condition",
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
  const graded = CONDITIONS.filter((c) => price.byCondition[c] != null);
  const hasChart = graded.length >= 2;

  const defaultIdx = Math.max(
    0,
    graded.findIndex((c) => c === "Very Good Plus (VG+)")
  );
  const [idx, setIdx] = useState(defaultIdx === -1 ? 0 : defaultIdx);
  const maxVal = Math.max(...graded.map((c) => price.byCondition[c] ?? 0), 1);

  const prov = price.provenance;
  const provenanceLine = prov ? (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted mt-3 pt-3 border-t border-border">
      <span className="inline-flex items-center gap-1">
        <Info className="w-3.5 h-3.5" /> {SOURCE_LABEL[price.source]}
      </span>
      {prov.numForSale > 0 && (
        <span>
          {prov.numForSale} for sale
          {prov.lowestPrice != null ? ` from $${prov.lowestPrice}` : ""}
        </span>
      )}
      {(prov.haveCount > 0 || prov.wantCount > 0) && (
        <span>
          {prov.haveCount.toLocaleString()} own · {prov.wantCount.toLocaleString()} want
        </span>
      )}
    </div>
  ) : (
    <p className="text-xs text-muted mt-3">{SOURCE_LABEL[price.source]}</p>
  );

  if (!hasChart) {
    const headline = price.headline.median ?? price.headline.low ?? price.headline.high;
    return (
      <div className="card p-5 reveal">
        <p className="text-muted text-sm">Estimated value</p>
        <p className="font-display text-5xl font-bold text-gold mt-1">
          <CountUp value={headline} prefix="$" />
        </p>
        {price.note && <p className="text-xs text-muted mt-2">{price.note}</p>}
        {provenanceLine}
      </div>
    );
  }

  const selected = graded[idx];
  const selectedVal = price.byCondition[selected] ?? null;

  return (
    <div className="card p-5 reveal">
      <div className="flex items-baseline justify-between">
        <p className="text-muted text-sm">
          Value at <span className="text-foreground font-medium">{selected}</span>
        </p>
        <span className="inline-flex items-center gap-1 text-xs text-up">
          <TrendingUp className="w-3.5 h-3.5" /> live
        </span>
      </div>
      <p className="font-display text-6xl font-bold text-gold mt-1 leading-none">
        <CountUp value={selectedVal} prefix="$" />
      </p>

      {/* Bar chart with baseline + gridline */}
      <div className="relative flex items-stretch gap-1.5 h-28 mt-5">
        <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-border/60" />
        {graded.map((c, i) => {
          const v = price.byCondition[c] ?? 0;
          const h = Math.max(6, (v / maxVal) * 100);
          const active = i === idx;
          return (
            <button
              key={c}
              onClick={() => setIdx(i)}
              className="relative flex-1 h-full flex flex-col items-center gap-1 group"
              aria-label={`${c}: ${money(v, price.currency)}`}
            >
              <span className="flex-1 w-full flex items-end">
                <span
                  className={`w-full rounded-t-md transition-all ${
                    active
                      ? "bg-gradient-to-t from-accent to-accent-2"
                      : "bg-surface-2 group-hover:bg-border"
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
      {price.note && <p className="text-xs text-muted mt-3">{price.note}</p>}
      {provenanceLine}
    </div>
  );
}
