"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Trash2, Camera, ArrowUpDown } from "lucide-react";
import {
  getCrate,
  crateTotal,
  removeFromCrate,
  type CrateItem,
} from "@/lib/local";
import TopBar from "@/components/TopBar";

type Sort = "recent" | "value";

export default function CratePage() {
  const [items, setItems] = useState<CrateItem[]>([]);
  const [sort, setSort] = useState<Sort>("recent");

  function refresh() {
    setItems(getCrate());
  }
  useEffect(refresh, []);

  function remove(scanId: string) {
    removeFromCrate(scanId);
    refresh();
  }

  const sorted = [...items].sort((a, b) =>
    sort === "value" ? (b.value ?? 0) - (a.value ?? 0) : b.savedAt - a.savedAt
  );
  const total = crateTotal();

  return (
    <>
      <TopBar />
      <div className="flex-1 w-full max-w-md mx-auto px-5 py-6">
        <h1 className="font-display text-2xl font-bold mb-5">My Crate</h1>

        {items.length > 0 && (
          <div className="card p-5 mb-5">
            <p className="text-sm text-muted">Estimated total value</p>
            <p className="font-display text-4xl font-bold text-gold mt-1 tabular-nums">
              ${total.toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </p>
            <div className="flex items-center justify-between mt-2">
              <p className="text-xs text-muted">{items.length} records found</p>
              <button
                onClick={() => setSort((s) => (s === "recent" ? "value" : "recent"))}
                className="press flex items-center gap-1 text-xs text-muted"
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
                {sort === "recent" ? "Recent" : "Value"}
              </button>
            </div>
          </div>
        )}

        {items.length === 0 ? (
          <div className="text-center py-16 flex flex-col items-center gap-4">
            <p className="text-muted">No records saved yet.</p>
            <Link
              href="/scan"
              className="press flex items-center gap-2 rounded-full bg-accent text-black font-medium px-6 py-3"
            >
              <Camera className="w-4 h-4" /> Scan your first record
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {sorted.map((it) => (
              <div
                key={it.scanId}
                className="flex items-center gap-3 card p-3"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={it.thumb ?? "/vinyl-placeholder.svg"}
                  alt=""
                  className="w-12 h-12 rounded object-cover bg-surface-2"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate">{it.artist}</p>
                  <p className="text-xs text-muted truncate">{it.title}</p>
                </div>
                <span className="text-gold text-sm shrink-0 tabular-nums">
                  {it.value != null ? `$${it.value.toLocaleString()}` : "—"}
                </span>
                <button
                  onClick={() => remove(it.scanId)}
                  aria-label="Remove"
                  className="press text-muted hover:text-down p-1"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
