"use client";

import { Check } from "lucide-react";
import type { PressingCandidate } from "@/lib/types";

function pressingTag(c: PressingCandidate): string {
  const bits = [c.country, c.year ? String(c.year) : null].filter(Boolean);
  const isReissue = c.formats.some((f) => /reissue|repress|re-?master/i.test(f));
  if (isReissue) bits.push("Reissue");
  return bits.join(" · ") || "Pressing";
}

export default function PressingPicker({
  candidates,
  selectedId,
  onSelect,
  loadingId,
}: {
  candidates: PressingCandidate[];
  selectedId: number | null;
  onSelect: (c: PressingCandidate) => void;
  loadingId: number | null;
}) {
  if (candidates.length <= 1) return null;
  return (
    <div className="mt-5">
      <p className="text-sm text-muted mb-2">
        Not the right one? Pick your pressing:
      </p>
      <div className="flex flex-col gap-2">
        {candidates.map((c) => {
          const active = c.releaseId === selectedId;
          return (
            <button
              key={c.releaseId}
              onClick={() => onSelect(c)}
              disabled={loadingId != null}
              className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-colors ${
                active
                  ? "border-accent bg-surface-2"
                  : "border-border bg-surface hover:border-muted"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={c.thumb ?? "/vinyl-placeholder.svg"}
                alt=""
                className="w-12 h-12 rounded object-cover bg-surface-2 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium truncate">{pressingTag(c)}</p>
                <p className="text-xs text-muted truncate">
                  {c.label ?? "Unknown label"}
                  {c.catno ? ` · ${c.catno}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {loadingId === c.releaseId ? (
                  <span className="text-xs text-muted">…</span>
                ) : c.lowestPrice != null ? (
                  <span className="text-sm text-gold tabular-nums">
                    ${c.lowestPrice.toLocaleString()}
                  </span>
                ) : (
                  <span className="text-xs text-muted">—</span>
                )}
                {active && <Check className="w-4 h-4 text-accent" />}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
