"use client";

import { useRef, useState, useEffect } from "react";
import Link from "next/link";
import type { PressingCandidate, PriceResult, ScanResult } from "@/lib/types";
import {
  recordScan,
  scansRemaining,
  saveToCrate,
  saveInterestEmail,
} from "@/lib/local";
import PriceCard from "@/components/PriceCard";
import PressingPicker from "@/components/PressingPicker";
import { DEMO_RESULT } from "@/lib/demo";

type Phase = "idle" | "scanning" | "result" | "limit" | "error";

const TICKER = [
  "Reading the cover…",
  "Searching pressings on Discogs…",
  "Comparing catalog numbers…",
  "Pricing by condition…",
];

/** Downscale a captured photo to ~1024px JPEG base64 (faster + cheaper vision call). */
async function downscale(file: File, max = 1024): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(bitmap, 0, 0, w, h);
  const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
  return dataUrl.replace(/^data:image\/jpeg;base64,/, "");
}

function representativeValue(p: PriceResult): number | null {
  return (
    p.byCondition["Very Good Plus (VG+)"] ??
    p.headline.median ??
    p.headline.low ??
    p.headline.high ??
    null
  );
}

export default function ScanClient() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [tick, setTick] = useState(0);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [price, setPrice] = useState<PriceResult | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loadingPriceId, setLoadingPriceId] = useState<number | null>(null);
  const [repriceError, setRepriceError] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [saved, setSaved] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [email, setEmail] = useState("");
  const [emailDone, setEmailDone] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => setRemaining(scansRemaining()), []);

  useEffect(() => {
    if (phase !== "scanning") return;
    const id = setInterval(() => setTick((t) => (t + 1) % TICKER.length), 1400);
    return () => clearInterval(id);
  }, [phase]);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) handleScan(file);
    e.target.value = "";
  }

  async function handleScan(file: File) {
    if (scansRemaining() <= 0) {
      setPhase("limit");
      return;
    }
    setPhase("scanning");
    setTick(0);
    setSaved(false);
    try {
      const img = await downscale(file);
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ images: [img] }),
      });
      if (res.status === 402) {
        setPhase("limit");
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Scan failed");
      recordScan();
      setRemaining(scansRemaining());
      const scan = data as ScanResult;
      setResult(scan);
      setPrice(scan.price);
      setSelectedId(scan.bestMatch?.releaseId ?? null);
      setPhase("result");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setPhase("error");
    }
  }

  async function pickPressing(c: PressingCandidate) {
    if (c.releaseId === selectedId) return;
    setRepriceError("");
    // Demo mode: re-price locally, no API call.
    if (result?.scanId === DEMO_RESULT.scanId) {
      const isOriginal = c.releaseId === DEMO_RESULT.bestMatch?.releaseId;
      setPrice(
        isOriginal
          ? DEMO_RESULT.price
          : {
              byCondition: {},
              headline: { low: c.lowestPrice, median: c.lowestPrice, high: null },
              currency: "USD",
              source: "lowest_price",
              note: `Lowest copy currently for sale (${c.numForSale} listed).`,
            }
      );
      setSelectedId(c.releaseId);
      setSaved(false);
      return;
    }
    setLoadingPriceId(c.releaseId);
    try {
      const res = await fetch(`/api/price/${c.releaseId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't price that pressing");
      setPrice(data.price as PriceResult);
      setSelectedId(c.releaseId);
      setSaved(false);
    } catch {
      setRepriceError("Couldn't load that pressing's price — tap to retry.");
    } finally {
      setLoadingPriceId(null);
    }
  }

  function save() {
    if (result && price) {
      saveToCrate(result, representativeValue(price));
      setSaved(true);
    }
  }

  function loadDemo() {
    setResult(DEMO_RESULT);
    setPrice(DEMO_RESULT.price);
    setSelectedId(DEMO_RESULT.bestMatch?.releaseId ?? null);
    setSaved(false);
    setPhase("result");
  }

  function reset() {
    setResult(null);
    setPrice(null);
    setPhase("idle");
  }

  // ---- RENDER ----
  if (phase === "scanning") {
    return (
      <div className="flex flex-col items-center justify-center flex-1 gap-6 px-6">
        <div className="w-24 h-24 rounded-full bg-black border-4 border-surface-2 record-spin grid place-items-center">
          <div className="w-7 h-7 rounded-full bg-accent" />
        </div>
        <p className="text-lg text-foreground">{TICKER[tick]}</p>
      </div>
    );
  }

  if (phase === "limit") {
    return (
      <div className="flex flex-col items-center justify-center flex-1 gap-4 px-6 text-center max-w-sm mx-auto">
        <h2 className="text-2xl font-bold">You&apos;re out of free scans today</h2>
        <p className="text-muted">
          Free plan includes 3 scans a day. CrateCheck Pro (unlimited scans + full
          condition pricing) is coming soon — leave your email and we&apos;ll let you
          know.
        </p>
        {emailDone ? (
          <p className="text-accent">Thanks — you&apos;re on the list. 🎵</p>
        ) : (
          <div className="flex gap-2 w-full">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@email.com"
              className="flex-1 rounded-lg bg-surface border border-border px-3 py-2 text-sm"
            />
            <button
              onClick={() => {
                if (email.includes("@")) {
                  saveInterestEmail(email);
                  setEmailDone(true);
                }
              }}
              className="rounded-lg bg-accent text-black font-medium px-4 py-2 text-sm"
            >
              Notify me
            </button>
          </div>
        )}
        <Link href="/crate" className="text-sm text-muted underline mt-2">
          View my crate
        </Link>
      </div>
    );
  }

  if (phase === "error") {
    return (
      <div className="flex flex-col items-center justify-center flex-1 gap-4 px-6 text-center">
        <p className="text-lg">😕 {error}</p>
        <button onClick={reset} className="rounded-full bg-accent text-black font-medium px-6 py-3">
          Try again
        </button>
      </div>
    );
  }

  if (phase === "result" && result) {
    const b = result.bestMatch;
    return (
      <div className="flex-1 w-full max-w-md mx-auto px-5 py-6">
        {result.message && (
          <div className="rounded-xl bg-surface border border-border p-4 mb-4 text-sm text-muted">
            {result.message}
          </div>
        )}

        {b && (
          <>
            <div className="flex gap-4 items-center mb-5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={b.thumb ?? "/vinyl-placeholder.svg"}
                alt=""
                className="w-20 h-20 rounded-lg object-cover bg-surface-2"
              />
              <div className="min-w-0">
                <h1 className="text-xl font-bold truncate">{b.artist}</h1>
                <p className="text-muted truncate">{b.title}</p>
                <ConfidenceBadge confidence={result.confidence} />
              </div>
            </div>

            {result.valueRange && selectedId === b.releaseId && (
              <p className="text-sm text-muted mb-3">
                Across likely pressings: ${result.valueRange.low}–$
                {result.valueRange.high}
              </p>
            )}

            {price && <PriceCard price={price} />}

            <PressingPicker
              candidates={[b, ...result.alternates]}
              selectedId={selectedId}
              onSelect={pickPressing}
              loadingId={loadingPriceId}
            />

            {repriceError && (
              <p className="text-sm text-red-400 bg-surface border border-red-400/30 rounded-xl p-3 mt-3">
                {repriceError}
              </p>
            )}

            {result.narrowingPrompt && selectedId === b.releaseId && (
              <p className="text-sm text-accent/90 bg-surface border border-border rounded-xl p-3 mt-4">
                💡 {result.narrowingPrompt}
              </p>
            )}

            <div className="flex gap-3 mt-6">
              <button
                onClick={save}
                disabled={saved}
                className="flex-1 rounded-full border border-border py-3 font-medium disabled:opacity-60"
              >
                {saved ? "Saved ✓" : "Save to crate"}
              </button>
              <button
                onClick={reset}
                className="flex-1 rounded-full bg-accent text-black py-3 font-medium"
              >
                Scan another
              </button>
            </div>
          </>
        )}

        {!b && (
          <button onClick={reset} className="mt-4 rounded-full bg-accent text-black px-6 py-3 font-medium">
            Try another photo
          </button>
        )}
      </div>
    );
  }

  // idle
  return (
    <div className="flex flex-col items-center justify-center flex-1 gap-6 px-6 text-center">
      <div className="w-28 h-28 rounded-full bg-black border-4 border-surface-2 grid place-items-center">
        <div className="w-8 h-8 rounded-full bg-accent" />
      </div>
      <div>
        <h1 className="text-2xl font-bold">Scan a record</h1>
        <p className="text-muted mt-1 max-w-xs">
          Point at the cover. We&apos;ll find the exact pressing and what it&apos;s worth.
        </p>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={onFile}
        className="hidden"
      />
      <button
        onClick={() => fileRef.current?.click()}
        className="rounded-full bg-accent text-black font-semibold px-8 py-4 text-lg"
      >
        📷 Take photo
      </button>
      {remaining != null && (
        <p className="text-xs text-muted">{remaining} free scans left today</p>
      )}
      <button onClick={loadDemo} className="text-sm text-accent underline">
        See an example result
      </button>
      <Link href="/crate" className="text-sm text-muted underline">
        My crate
      </Link>
    </div>
  );
}

function ConfidenceBadge({ confidence }: { confidence: ScanResult["confidence"] }) {
  const map = {
    confirmed: { t: "Confirmed pressing", c: "text-green-400 border-green-400/40" },
    likely: { t: "Likely pressing", c: "text-accent border-accent/40" },
    album_only: { t: "Album match — pressing unconfirmed", c: "text-muted border-border" },
  } as const;
  const { t, c } = map[confidence];
  return (
    <span className={`inline-block mt-1 text-[11px] px-2 py-0.5 rounded-full border ${c}`}>
      {t}
    </span>
  );
}
