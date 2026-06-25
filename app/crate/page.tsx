"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Trash2,
  Camera,
  TrendingUp,
  TrendingDown,
  Bell,
  Lock,
  Sparkles,
  UserPlus,
} from "lucide-react";
import {
  getCrate,
  crateTotal,
  removeFromCrate,
  type CrateItem as LocalItem,
} from "@/lib/local";
import { fetchMe, startCheckout, type Me } from "@/lib/account-client";
import { ACCOUNTS_ENABLED } from "@/lib/flags";
import TopBar from "@/components/TopBar";
import Sparkline from "@/components/Sparkline";

interface ServerItem {
  id: string;
  releaseId: number;
  artist: string;
  title: string;
  thumb: string | null;
  firstValue: number | null;
  latestValue: number | null;
}
interface Mover {
  item: ServerItem;
  changeAbs: number;
  changePct: number;
}
interface AlertRow {
  id: string;
  artist: string;
  title: string;
  kind: "drop" | "spike";
  pct: number;
  newValue: number;
}
interface PortfolioResp {
  pro: boolean;
  totalNow: number;
  changeAbs: number | null;
  changePct: number | null;
  points: { date: string; total: number }[];
  movers: Mover[];
  alerts: AlertRow[];
}

function money(n: number | null | undefined) {
  return `$${(n ?? 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}

export default function CratePage() {
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [local, setLocal] = useState<LocalItem[]>([]);
  const [server, setServer] = useState<ServerItem[]>([]);
  const [pf, setPf] = useState<PortfolioResp | null>(null);
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    const m = await fetchMe();
    setMe(m);
    if (m.user) {
      const [c, p] = await Promise.all([
        fetch("/api/crate", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/portfolio", { cache: "no-store" }).then((r) => r.json()),
      ]);
      setServer(c.items ?? []);
      setPf(p);
    } else {
      setLocal(getCrate());
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function removeServer(id: string) {
    await fetch(`/api/crate/${id}`, { method: "DELETE" });
    load();
  }
  function removeLocal(scanId: string) {
    removeFromCrate(scanId);
    setLocal(getCrate());
  }
  async function upgrade() {
    const url = await startCheckout();
    if (url) window.location.href = url;
    else setNotice("Billing isn't live yet — Pro unlocks once Stripe keys are added.");
  }

  const signedIn = Boolean(me && me.user);
  const isPro = pf?.pro ?? false;

  return (
    <>
      <TopBar />
      <div className="flex-1 w-full max-w-md mx-auto px-5 py-6">
        <h1 className="font-display text-2xl font-bold mb-5">My Crate</h1>

        {/* ---- PRO portfolio ---- */}
        {signedIn && isPro && pf && (
          <div className="card p-5 mb-5 reveal">
            <p className="text-sm text-muted">Collection value</p>
            <p className="font-display text-4xl font-bold text-gold mt-1 tabular-nums">
              {money(pf.totalNow)}
            </p>
            {pf.changeAbs != null && pf.changePct != null && (
              <span
                className={`inline-flex items-center gap-1 text-sm mt-1 ${
                  pf.changeAbs >= 0 ? "text-up" : "text-down"
                }`}
              >
                {pf.changeAbs >= 0 ? (
                  <TrendingUp className="w-4 h-4" />
                ) : (
                  <TrendingDown className="w-4 h-4" />
                )}
                {pf.changeAbs >= 0 ? "+" : ""}
                {money(pf.changeAbs)} ({pf.changePct}%) all time
              </span>
            )}
            {pf.points.length >= 2 && (
              <Sparkline
                points={pf.points.map((p) => p.total)}
                up={(pf.changeAbs ?? 0) >= 0}
              />
            )}
          </div>
        )}

        {/* ---- PRO alerts ---- */}
        {signedIn && isPro && pf && pf.alerts.length > 0 && (
          <div className="card p-4 mb-5 reveal">
            <p className="flex items-center gap-2 text-sm font-medium mb-2">
              <Bell className="w-4 h-4 text-accent" /> Price alerts
            </p>
            <div className="flex flex-col gap-2">
              {pf.alerts.slice(0, 5).map((a) => (
                <div key={a.id} className="flex items-center justify-between text-sm">
                  <span className="truncate mr-2">
                    {a.artist} — {a.title}
                  </span>
                  <span className={a.kind === "spike" ? "text-up" : "text-down"}>
                    {a.kind === "spike" ? "▲" : "▼"} {Math.abs(a.pct)}% → {money(a.newValue)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ---- PRO movers ---- */}
        {signedIn && isPro && pf && pf.movers.length > 0 && (
          <div className="card p-4 mb-5 reveal">
            <p className="text-sm font-medium mb-2">Biggest movers</p>
            <div className="flex flex-col gap-2">
              {pf.movers.map((m) => (
                <div key={m.item.id} className="flex items-center justify-between text-sm">
                  <span className="truncate mr-2">
                    {m.item.artist} — {m.item.title}
                  </span>
                  <span className={m.changeAbs >= 0 ? "text-up" : "text-down"}>
                    {m.changeAbs >= 0 ? "+" : ""}
                    {money(m.changeAbs)} ({m.changePct}%)
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ---- Free signed-in: total + Pro upsell ---- */}
        {signedIn && !isPro && (
          <>
            <div className="card p-5 mb-4">
              <p className="text-sm text-muted">Estimated total value</p>
              <p className="font-display text-4xl font-bold text-gold mt-1 tabular-nums">
                {money(server.reduce((s, i) => s + (i.latestValue ?? 0), 0))}
              </p>
              <p className="text-xs text-muted mt-1">{server.length} records</p>
            </div>
            <button
              onClick={upgrade}
              className="press w-full card p-4 mb-5 text-left flex items-center gap-3 border-accent/40"
            >
              <Sparkles className="w-6 h-6 text-accent shrink-0" />
              <div className="flex-1">
                <p className="font-medium">Go Pro — $3.99/mo</p>
                <p className="text-xs text-muted">
                  Value over time, biggest movers, and price alerts when your records move.
                </p>
              </div>
              <Lock className="w-4 h-4 text-muted" />
            </button>
          </>
        )}

        {/* ---- Anonymous: total + sign-in CTA ---- */}
        {me !== undefined && !signedIn && (
          <>
            {local.length > 0 && (
              <div className="card p-5 mb-4">
                <p className="text-sm text-muted">Estimated total value</p>
                <p className="font-display text-4xl font-bold text-gold mt-1 tabular-nums">
                  {money(crateTotal())}
                </p>
                <p className="text-xs text-muted mt-1">{local.length} records on this device</p>
              </div>
            )}
            {ACCOUNTS_ENABLED ? (
              <Link
                href="/account"
                className="press w-full card p-4 mb-5 flex items-center gap-3 border-accent/40"
              >
                <UserPlus className="w-6 h-6 text-accent shrink-0" />
                <div className="flex-1">
                  <p className="font-medium">Sign in to track value over time</p>
                  <p className="text-xs text-muted">
                    Free — sync your crate across devices and unlock price alerts with Pro.
                  </p>
                </div>
              </Link>
            ) : (
              <Link
                href="/account"
                className="press w-full card p-4 mb-5 flex items-center gap-3 border-accent/40"
              >
                <Sparkles className="w-6 h-6 text-accent shrink-0" />
                <div className="flex-1">
                  <p className="font-medium">Want price alerts on your records?</p>
                  <p className="text-xs text-muted">
                    Join the CrateCheck Pro waitlist — collection value tracking + alerts.
                  </p>
                </div>
              </Link>
            )}
          </>
        )}

        {notice && <p className="text-sm text-muted mb-4">{notice}</p>}

        {/* ---- The list (server when signed in, local otherwise) ---- */}
        {signedIn ? (
          server.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="flex flex-col gap-2">
              {server.map((it) => {
                const change =
                  it.firstValue != null && it.latestValue != null
                    ? it.latestValue - it.firstValue
                    : 0;
                return (
                  <div key={it.id} className="flex items-center gap-3 card p-3">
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
                    <div className="text-right shrink-0">
                      <p className="text-gold text-sm tabular-nums">{money(it.latestValue)}</p>
                      {isPro && change !== 0 && (
                        <p className={`text-[11px] ${change > 0 ? "text-up" : "text-down"}`}>
                          {change > 0 ? "+" : ""}
                          {money(change)}
                        </p>
                      )}
                    </div>
                    <button
                      onClick={() => removeServer(it.id)}
                      aria-label="Remove"
                      className="press text-muted hover:text-down p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )
        ) : me !== undefined && local.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="flex flex-col gap-2">
            {local.map((it) => (
              <div key={it.scanId} className="flex items-center gap-3 card p-3">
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
                <span className="text-gold text-sm shrink-0 tabular-nums">{money(it.value)}</span>
                <button
                  onClick={() => removeLocal(it.scanId)}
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

function EmptyState() {
  return (
    <div className="text-center py-16 flex flex-col items-center gap-4">
      <p className="text-muted">No records saved yet.</p>
      <Link
        href="/scan"
        className="press flex items-center gap-2 rounded-full bg-accent text-white font-medium px-6 py-3"
      >
        <Camera className="w-4 h-4" /> Scan your first record
      </Link>
    </div>
  );
}
