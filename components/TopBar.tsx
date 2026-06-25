"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Disc3, Layers, UserRound } from "lucide-react";
import { crateTotal, getCrate } from "@/lib/local";
import { fetchMe } from "@/lib/account-client";
import { ACCOUNTS_ENABLED } from "@/lib/flags";

export default function TopBar() {
  const [total, setTotal] = useState<number | null>(null);
  const [count, setCount] = useState(0);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    setTotal(crateTotal());
    setCount(getCrate().length);
    fetchMe().then((m) => setSignedIn(Boolean(m.user)));
  }, []);

  return (
    <header className="sticky top-0 z-20 backdrop-blur-md bg-background/70 border-b border-border">
      <div className="max-w-md mx-auto flex items-center justify-between px-4 h-14">
        <Link href="/" className="flex items-center gap-2 press">
          <Disc3 className="w-5 h-5 text-accent" />
          <span className="font-display font-bold text-lg tracking-tight">CrateCheck</span>
        </Link>
        <div className="flex items-center gap-2">
          <Link
            href="/crate"
            className="flex items-center gap-1.5 text-sm press rounded-full border border-border px-3 py-1.5"
          >
            <Layers className="w-4 h-4 text-muted" />
            {count > 0 ? (
              <span className="text-gold font-medium tabular-nums">
                ${(total ?? 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </span>
            ) : (
              <span className="text-muted">Crate</span>
            )}
          </Link>
          {ACCOUNTS_ENABLED && (
            <Link
              href="/account"
              aria-label="Account"
              className={`press rounded-full border p-1.5 ${
                signedIn ? "border-up/40 text-up" : "border-border text-muted"
              }`}
            >
              <UserRound className="w-4 h-4" />
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
