"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { RefreshCw } from "lucide-react";
import CountUp from "@/components/CountUp";
import RecordMark from "@/components/RecordMark";

// Full-screen, screen-record-optimized "scan -> value reveal" for short-form video.
// Open on your phone, hit screen record, let one cycle play, post with a trending sound.

interface Card {
  artist: string;
  title: string;
  sub: string;
  value: number | null;
  cover: string | null;
}

type Step = "hook" | "cover" | "scan" | "guess" | "value" | "cta";
const HOOKS = [
  "I almost left this in the dollar bin",
  "$1 bin. Watch this.",
  "Don't skip this record.",
  "Checked a thrift-store record…",
];

export default function RevealPage() {
  const [card, setCard] = useState<Card | null>(null);
  const [step, setStep] = useState<Step>("hook");
  const [hook, setHook] = useState(HOOKS[0]);
  const [loading, setLoading] = useState(true);
  const [clean, setClean] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setClean(new URLSearchParams(window.location.search).has("clean"));
    }
  }, []);

  const loadHighValue = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/studio-set", { cache: "no-store" });
      const data = await res.json();
      const cards: Card[] = (data.cards ?? []).filter((c: Card) => c.value != null);
      cards.sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
      setCard(cards[0] ?? null);
      setHook(HOOKS[Math.floor(Math.random() * HOOKS.length)]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHighValue();
  }, [loadHighValue]);

  // Run the timed sequence (and loop it) once a card is loaded.
  const runSequence = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setStep("hook");
    const at = (ms: number, s: Step) => timers.current.push(setTimeout(() => setStep(s), ms));
    at(1600, "cover");
    at(3200, "scan");
    at(5000, "guess");
    at(7600, "value");
    at(10800, "cta");
    timers.current.push(setTimeout(() => runSequence(), 13800)); // loop
  }, []);

  useEffect(() => {
    if (card) runSequence();
    return () => timers.current.forEach(clearTimeout);
  }, [card, runSequence]);

  if (loading || !card) {
    return (
      <div className="fixed inset-0 bg-background flex items-center justify-center">
        <RecordMark size={100} spinning />
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-background overflow-hidden flex flex-col items-center justify-center text-center px-8">
      {/* Replay / new record (hidden in ?clean recording mode) */}
      {!clean && (
        <button
          onClick={loadHighValue}
          className="absolute top-5 right-5 z-30 text-muted/60 press"
          aria-label="New record"
        >
          <RefreshCw className="w-5 h-5" />
        </button>
      )}

      {step === "hook" && (
        <p key="hook" className="reveal font-display text-5xl font-bold leading-tight max-w-md">
          {hook}
        </p>
      )}

      {(step === "cover" || step === "scan") && (
        <div key="cover" className="reveal flex flex-col items-center gap-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={card.cover ?? "/vinyl-placeholder.svg"}
            alt=""
            className="w-72 h-72 rounded-2xl object-cover shadow-2xl ring-1 ring-white/10"
            style={{ animation: "reveal-up 0.5s cubic-bezier(0.22,1,0.36,1) both" }}
          />
          {step === "scan" ? (
            <div className="flex flex-col items-center gap-3">
              <RecordMark size={44} spinning />
              <p className="text-lg shimmer text-muted">reading the pressing…</p>
            </div>
          ) : (
            <p className="font-display text-2xl font-bold">{card.artist}</p>
          )}
        </div>
      )}

      {step === "guess" && (
        <div key="guess" className="reveal flex flex-col items-center gap-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={card.cover ?? "/vinyl-placeholder.svg"}
            alt=""
            className="w-56 h-56 rounded-2xl object-cover shadow-2xl ring-1 ring-white/10"
          />
          <p className="font-display text-2xl font-bold">{card.artist}</p>
          <p className="font-display text-4xl font-bold text-accent leading-tight max-w-xs">
            What&apos;s it worth?
          </p>
          <p className="text-lg text-muted">drop your guess 👇</p>
        </div>
      )}

      {(step === "value" || step === "cta") && (
        <div key="value" className="reveal flex flex-col items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={card.cover ?? "/vinyl-placeholder.svg"}
            alt=""
            className="w-40 h-40 rounded-xl object-cover shadow-2xl ring-1 ring-white/10 mb-3"
          />
          <p className="font-display text-2xl font-bold">{card.artist}</p>
          <p className="text-muted">{card.title}</p>
          <p className="text-sm text-muted">{card.sub}</p>
          <p className="text-muted mt-4 text-lg">worth from</p>
          <p className="font-display font-extrabold text-gold leading-none" style={{ fontSize: 110 }}>
            <CountUp value={card.value} prefix="$" duration={1400} />
          </p>
          {step === "cta" && (
            <div className="reveal mt-8 flex flex-col items-center gap-2">
              <div className="h-px w-32 bg-border my-2" />
              <p className="font-display text-2xl font-bold">What&apos;s YOUR record worth?</p>
              <p className="text-accent text-lg">CrateCheck — free, link in bio</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
