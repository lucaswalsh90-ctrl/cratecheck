"use client";

import { useEffect, useState, useCallback } from "react";
import { RefreshCw, Download, Camera } from "lucide-react";
import Link from "next/link";
import TopBar from "@/components/TopBar";

interface Card {
  artist: string;
  title: string;
  sub: string;
  value: number | null;
  cover: string | null;
}

function imageUrl(kind: string, params: Record<string, string | number | null | undefined>): string {
  const qs = new URLSearchParams({ kind });
  for (const [k, v] of Object.entries(params)) if (v != null && v !== "") qs.set(k, String(v));
  return `/api/post-image?${qs.toString()}`;
}

export default function StudioPage() {
  const [cards, setCards] = useState<Card[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const generate = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/studio-set", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      setCards(data.cards ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to generate");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    generate();
  }, [generate]);

  // Build the full ordered slide list: title → records → cta
  const slides: { url: string; name: string }[] = [];
  if (cards && cards.length) {
    slides.push({ url: imageUrl("title", {}), name: "01-title.png" });
    cards.forEach((c, i) =>
      slides.push({
        url: imageUrl("record", {
          artist: c.artist,
          title: c.title,
          sub: c.sub,
          value: c.value,
          cover: c.cover,
          rank: i + 1,
          total: cards.length,
        }),
        name: `${String(i + 2).padStart(2, "0")}-${c.artist.replace(/\W+/g, "")}.png`,
      })
    );
    slides.push({ url: imageUrl("cta", {}), name: `${String(cards.length + 2).padStart(2, "0")}-cta.png` });
  }

  async function downloadAll() {
    for (const s of slides) {
      const a = document.createElement("a");
      a.href = s.url;
      a.download = s.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      await new Promise((r) => setTimeout(r, 400)); // stagger so the browser allows multiple
    }
  }

  return (
    <>
      <TopBar />
      <div className="flex-1 w-full max-w-md mx-auto px-5 py-6">
        <h1 className="font-display text-2xl font-bold">Post Studio</h1>
        <p className="text-muted text-sm mt-1">
          Auto-made image posts from real records + live values. Download the set, post as a
          TikTok Photo Mode / Instagram carousel, add a trending sound. No filming.
        </p>

        <div className="flex gap-2 mt-4">
          <button
            onClick={generate}
            disabled={loading}
            className="press flex-1 flex items-center justify-center gap-2 rounded-full bg-surface border border-border py-3 font-medium disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            {loading ? "Generating…" : "New set"}
          </button>
          {slides.length > 0 && (
            <button
              onClick={downloadAll}
              className="press flex-1 flex items-center justify-center gap-2 rounded-full bg-accent text-white py-3 font-semibold"
            >
              <Download className="w-4 h-4" /> Download all
            </button>
          )}
        </div>

        {error && <p className="text-down text-sm mt-4">{error}</p>}

        {loading && !cards && (
          <p className="text-muted text-sm mt-8 text-center">Pulling real records + values…</p>
        )}

        <div className="grid grid-cols-2 gap-3 mt-6">
          {slides.map((s) => (
            <a key={s.name} href={s.url} download={s.name} className="press block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={s.url}
                alt={s.name}
                className="w-full rounded-xl border border-border bg-surface"
                style={{ aspectRatio: "9 / 16", objectFit: "cover" }}
              />
            </a>
          ))}
        </div>

        {slides.length > 0 && (
          <div className="card p-4 mt-6 text-sm text-muted">
            <p className="font-medium text-foreground mb-1">How to post (2 min)</p>
            1. Tap <b>Download all</b> (saves the images).<br />
            2. TikTok → <b>+</b> → <b>Photo</b> → select them in order → add a trending sound → caption “which one shocked you?” → post.<br />
            3. Same images work as an Instagram <b>carousel</b>.<br />
            4. App link goes in your <b>bio</b>.
          </div>
        )}

        <Link href="/scan" className="mt-6 inline-flex items-center gap-2 text-sm text-accent">
          <Camera className="w-4 h-4" /> Back to scanning
        </Link>
      </div>
    </>
  );
}
