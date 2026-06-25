"use client";

import { useRef, useState, useEffect } from "react";
import Link from "next/link";
import {
  Camera,
  Plus,
  RotateCcw,
  ScanLine,
  Bookmark,
  BadgeCheck,
  Sparkles,
  HelpCircle,
  Lightbulb,
  ImageOff,
  Check,
} from "lucide-react";
import type { PressingCandidate, PriceResult, ScanResult } from "@/lib/types";
import {
  recordScan,
  scansRemaining,
  saveToCrate,
  saveInterestEmail,
  FREE_SCANS_PER_DAY,
} from "@/lib/local";
import { fetchMe, saveToServerCrate } from "@/lib/account-client";
import PriceCard from "@/components/PriceCard";
import PressingPicker from "@/components/PressingPicker";
import AffiliateLinks from "@/components/AffiliateLinks";
import RecordMark from "@/components/RecordMark";
import TopBar from "@/components/TopBar";
import { DEMO_RESULT } from "@/lib/demo";

type Phase = "idle" | "preview" | "scanning" | "result" | "limit" | "error";

const TICKER = [
  "Reading the cover…",
  "Searching pressings on Discogs…",
  "Comparing catalog numbers…",
  "Pricing by condition…",
];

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
  return canvas.toDataURL("image/jpeg", 0.85).replace(/^data:image\/jpeg;base64,/, "");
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
  const [photos, setPhotos] = useState<string[]>([]);
  const [tick, setTick] = useState(0);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [price, setPrice] = useState<PriceResult | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loadingPriceId, setLoadingPriceId] = useState<number | null>(null);
  const [repriceError, setRepriceError] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [saveNote, setSaveNote] = useState("");
  const [signedIn, setSignedIn] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [email, setEmail] = useState("");
  const [emailDone, setEmailDone] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setRemaining(scansRemaining());
    fetchMe().then((m) => setSignedIn(Boolean(m.user)));
  }, []);

  useEffect(() => {
    if (phase !== "scanning") return;
    const id = setInterval(() => setTick((t) => (t + 1) % TICKER.length), 1400);
    return () => clearInterval(id);
  }, [phase]);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const img = await downscale(file);
      setPhotos((p) => [...p, img].slice(0, 3));
      setPhase("preview");
    } catch {
      setError("Couldn't read that image — try another photo.");
      setPhase("error");
    }
  }

  async function handleScan() {
    if (photos.length === 0) return;
    if (scansRemaining() <= 0) {
      setPhase("limit");
      return;
    }
    setPhase("scanning");
    setTick(0);
    setSaved(false);
    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ images: photos }),
      });
      if (res.status === 402 || res.status === 429) {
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
      setPhotos([]);
      setPhase("result");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setPhase("error");
    }
  }

  async function pickPressing(c: PressingCandidate) {
    if (c.releaseId === selectedId) return;
    setRepriceError("");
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
              provenance: {
                numForSale: c.numForSale,
                haveCount: c.haveCount,
                wantCount: c.wantCount,
                lowestPrice: c.lowestPrice,
              },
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

  function loadDemo() {
    setResult(DEMO_RESULT);
    setPrice(DEMO_RESULT.price);
    setSelectedId(DEMO_RESULT.bestMatch?.releaseId ?? null);
    setSaved(false);
    setPhase("result");
  }

  async function save() {
    if (!result || !price) return;
    const value = representativeValue(price);
    setSaveNote("");
    if (signedIn && selectedCandidate) {
      const r = await saveToServerCrate({
        releaseId: selectedCandidate.releaseId,
        artist: selectedCandidate.artist,
        title: selectedCandidate.title,
        thumb: selectedCandidate.thumb,
        value,
        currency: price.currency,
      });
      if (!r.ok) {
        setSaveNote(r.error ?? "Couldn't save — try again.");
        return;
      }
    } else {
      saveToCrate(result, value);
    }
    setSaved(true);
  }

  function reset() {
    setResult(null);
    setPrice(null);
    setPhotos([]);
    setPhase("idle");
  }

  const selectedCandidate: PressingCandidate | null =
    result && result.bestMatch
      ? [result.bestMatch, ...result.alternates].find((c) => c.releaseId === selectedId) ??
        result.bestMatch
      : null;

  function renderContent() {
    if (phase === "scanning") {
      return (
        <div className="flex flex-col items-center justify-center flex-1 gap-6 px-6">
          <RecordMark size={104} spinning />
          <p className="text-lg shimmer">{TICKER[tick]}</p>
        </div>
      );
    }

    if (phase === "preview") {
      return (
        <div className="flex-1 w-full max-w-md mx-auto px-5 py-6 flex flex-col">
          <h2 className="font-display text-2xl font-bold">Ready to scan</h2>
          <div className="flex gap-3 mt-4">
            {photos.map((p, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={i}
                src={`data:image/jpeg;base64,${p}`}
                alt={i === 0 ? "cover" : "extra"}
                className="w-24 h-24 rounded-xl object-cover border border-border"
              />
            ))}
            {photos.length < 3 && (
              <button
                onClick={() => fileRef.current?.click()}
                className="press w-24 h-24 rounded-xl border border-dashed border-border flex flex-col items-center justify-center text-muted text-xs gap-1"
              >
                <Plus className="w-5 h-5" />
                {photos.length === 1 ? "Add label" : "Add"}
              </button>
            )}
          </div>

          <div className="card p-4 mt-5 flex gap-3 items-start">
            <Lightbulb className="w-5 h-5 text-accent shrink-0 mt-0.5" />
            <p className="text-sm text-muted">
              The cover identifies the album. For the <span className="text-foreground">exact pressing</span>{" "}
              (and its real value), also snap the <span className="text-foreground">label or catalog number</span>.
            </p>
          </div>

          <div className="flex-1" />

          <button
            onClick={handleScan}
            className="press flex items-center justify-center gap-2 rounded-full bg-accent text-white font-semibold py-4 text-lg mt-6"
          >
            <ScanLine className="w-5 h-5" /> Identify record
          </button>
          <button
            onClick={reset}
            className="press flex items-center justify-center gap-2 text-muted py-3 mt-1"
          >
            <RotateCcw className="w-4 h-4" /> Start over
          </button>
        </div>
      );
    }

    if (phase === "limit") {
      return (
        <div className="flex flex-col items-center justify-center flex-1 gap-4 px-6 text-center max-w-sm mx-auto">
          <Sparkles className="w-10 h-10 text-accent" />
          <h2 className="font-display text-2xl font-bold">That&apos;s your {FREE_SCANS_PER_DAY} free scans today</h2>
          <p className="text-muted">
            Scanning stays free. <span className="text-foreground font-medium">CrateCheck Pro</span>{" "}
            adds the stuff a free chatbot can&apos;t:
          </p>
          <ul className="text-sm text-left space-y-2 w-full">
            {[
              "Unlimited scans",
              "Your whole crate's value tracked over time",
              "Price-drop & spike alerts on your records",
              "Export your collection (CSV / Discogs)",
              "Batch crate-dig mode",
            ].map((b) => (
              <li key={b} className="flex items-center gap-2">
                <Check className="w-4 h-4 text-up shrink-0" /> {b}
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted">
            <span className="text-gold font-semibold text-base">$3.99/mo</span> · or $29/yr
          </p>
          {emailDone ? (
            <p className="text-accent">Thanks — you&apos;re on the early-access list. 🎵</p>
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
                className="press rounded-lg bg-accent text-white font-medium px-4 py-2 text-sm"
              >
                Get early access
              </button>
            </div>
          )}
          <Link href="/crate" className="text-sm text-muted underline mt-1">
            View my crate
          </Link>
        </div>
      );
    }

    if (phase === "error") {
      return (
        <div className="flex flex-col items-center justify-center flex-1 gap-4 px-6 text-center max-w-sm mx-auto">
          <ImageOff className="w-10 h-10 text-muted" />
          <p className="text-lg">{error}</p>
          <p className="text-sm text-muted">
            Tip: good light, fill the frame with the cover, and get the catalog number in shot.
          </p>
          <button
            onClick={reset}
            className="press rounded-full bg-accent text-white font-medium px-6 py-3"
          >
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
            <div className="card p-4 mb-4 text-sm text-muted reveal">{result.message}</div>
          )}

          {b && (
            <>
              <div className="relative overflow-hidden rounded-2xl mb-5 reveal border border-border">
                {/* blurred album-art backdrop (free Discogs image) */}
                {(b.cover ?? b.thumb) && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={b.cover ?? b.thumb ?? ""}
                    alt=""
                    aria-hidden
                    className="absolute inset-0 w-full h-full object-cover opacity-30 blur-2xl scale-125"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-background via-background/85 to-background/40" />
                <div className="relative flex gap-4 items-center p-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={b.cover ?? b.thumb ?? "/vinyl-placeholder.svg"}
                    alt={`${b.artist} — ${b.title}`}
                    className="w-24 h-24 rounded-lg object-cover bg-surface-2 shadow-2xl ring-1 ring-white/10 shrink-0"
                  />
                  <div className="min-w-0">
                    <h1 className="font-display text-xl font-bold truncate">{b.artist}</h1>
                    <p className="text-muted truncate">{b.title}</p>
                    <ConfidenceBadge confidence={result.confidence} />
                  </div>
                </div>
              </div>

              {result.valueRange && selectedId === b.releaseId && (
                <p className="text-sm text-muted mb-3 reveal reveal-1">
                  Across likely pressings: ${result.valueRange.low}–${result.valueRange.high}
                </p>
              )}

              <div className="reveal reveal-1">{price && <PriceCard price={price} />}</div>

              {selectedCandidate && (
                <div className="reveal reveal-2">
                  <AffiliateLinks candidate={selectedCandidate} />
                </div>
              )}

              <div className="reveal reveal-2">
                <PressingPicker
                  candidates={[b, ...result.alternates]}
                  selectedId={selectedId}
                  onSelect={pickPressing}
                  loadingId={loadingPriceId}
                />
              </div>

              {repriceError && (
                <p className="text-sm text-down bg-surface border border-down/30 rounded-xl p-3 mt-3">
                  {repriceError}
                </p>
              )}

              {result.narrowingPrompt && selectedId === b.releaseId && (
                <p className="text-sm text-accent/90 card p-3 mt-4 flex gap-2 items-start">
                  <Lightbulb className="w-4 h-4 shrink-0 mt-0.5" /> {result.narrowingPrompt}
                </p>
              )}

              {saveNote && (
                <p className="text-sm text-accent/90 card p-3 mt-4">{saveNote}</p>
              )}

              <div className="flex gap-3 mt-6">
                <button
                  onClick={save}
                  disabled={saved}
                  className="press flex-1 flex items-center justify-center gap-2 rounded-full bg-accent text-white py-3 font-semibold disabled:opacity-70"
                >
                  {saved ? (
                    <>
                      <Check className="w-4 h-4" /> Saved
                    </>
                  ) : (
                    <>
                      <Bookmark className="w-4 h-4" /> Save to crate
                    </>
                  )}
                </button>
                <button
                  onClick={reset}
                  className="press flex-1 rounded-full border border-border py-3 font-medium"
                >
                  Scan another
                </button>
              </div>
            </>
          )}

          {!b && (
            <button
              onClick={reset}
              className="mt-4 press rounded-full bg-accent text-white px-6 py-3 font-medium"
            >
              Try another photo
            </button>
          )}
        </div>
      );
    }

    // idle
    return (
      <div className="flex flex-col items-center justify-center flex-1 gap-6 px-6 text-center">
        <RecordMark size={120} />
        <div>
          <h1 className="font-display text-3xl font-bold">Scan a record</h1>
          <p className="text-muted mt-1 max-w-xs">
            Point at the cover. We&apos;ll find the exact pressing and what it&apos;s worth.
          </p>
        </div>
        <button
          onClick={() => fileRef.current?.click()}
          className="press flex items-center gap-2 rounded-full bg-accent text-white font-semibold px-8 py-4 text-lg"
        >
          <Camera className="w-5 h-5" /> Take photo
        </button>
        {remaining != null && (
          <p className="text-xs text-muted">{remaining} free scans left today</p>
        )}
        <button onClick={loadDemo} className="text-sm text-accent underline">
          See an example result
        </button>
      </div>
    );
  }

  return (
    <>
      {phase !== "scanning" && <TopBar />}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={onFile}
        className="hidden"
      />
      {renderContent()}
    </>
  );
}

function ConfidenceBadge({ confidence }: { confidence: ScanResult["confidence"] }) {
  const map = {
    confirmed: { t: "Confirmed pressing", c: "text-up border-up/40 bg-up/10", Icon: BadgeCheck },
    likely: { t: "Likely pressing", c: "text-accent border-accent/40 bg-accent/10", Icon: Sparkles },
    album_only: {
      t: "Album match — pressing unconfirmed",
      c: "text-muted border-border bg-surface",
      Icon: HelpCircle,
    },
  } as const;
  const { t, c, Icon } = map[confidence];
  return (
    <span
      className={`inline-flex items-center gap-1 mt-1.5 text-[11px] px-2 py-0.5 rounded-full border ${c}`}
    >
      <Icon className="w-3 h-3" /> {t}
    </span>
  );
}
