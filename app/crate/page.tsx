"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getCrate, crateTotal, type CrateItem } from "@/lib/local";

export default function CratePage() {
  const [items, setItems] = useState<CrateItem[]>([]);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    setItems(getCrate());
    setTotal(crateTotal());
  }, []);

  return (
    <div className="flex-1 w-full max-w-md mx-auto px-5 py-6">
      <div className="flex items-center justify-between mb-5">
        <h1 className="text-2xl font-bold">My Crate</h1>
        <Link href="/scan" className="text-sm text-accent">
          + Scan
        </Link>
      </div>

      {items.length > 0 && (
        <div className="rounded-2xl bg-surface border border-border p-5 mb-5">
          <p className="text-sm text-muted">Estimated total value</p>
          <p className="text-3xl font-bold text-accent mt-1">
            ${total.toLocaleString(undefined, { maximumFractionDigits: 0 })}
          </p>
          <p className="text-xs text-muted mt-1">{items.length} records found</p>
        </div>
      )}

      {items.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-muted mb-4">No records saved yet.</p>
          <Link
            href="/scan"
            className="rounded-full bg-accent text-black font-medium px-6 py-3 inline-block"
          >
            Scan your first record
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {items.map((it) => (
            <div
              key={it.scanId}
              className="flex items-center gap-3 rounded-xl bg-surface border border-border p-3"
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
              <span className="text-accent text-sm shrink-0">
                {it.value != null ? `$${it.value.toLocaleString()}` : "—"}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
