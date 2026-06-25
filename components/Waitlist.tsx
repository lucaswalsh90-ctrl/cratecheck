"use client";

import { useState } from "react";
import { track } from "@vercel/analytics";
import { Sparkles, Check } from "lucide-react";

// Pro waitlist — captures interest (the demand signal that tells us when to wire
// Stripe). Fires a Vercel Analytics 'waitlist_join' event so the count is visible
// in the dashboard, and POSTs the email (persisted once a DB is added).
export default function Waitlist() {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function join() {
    if (!email.includes("@")) {
      setErr("Enter a valid email");
      return;
    }
    setBusy(true);
    setErr("");
    try {
      await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      track("waitlist_join");
      setDone(true);
    } catch {
      setErr("Something went wrong — try again.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="flex flex-col items-center gap-3 text-center">
        <Check className="w-12 h-12 text-up" />
        <h1 className="font-display text-2xl font-bold">You&apos;re on the list 🎵</h1>
        <p className="text-muted">
          We&apos;ll email you the moment Pro — collection tracking + price alerts — is ready.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4 text-center w-full">
      <Sparkles className="w-12 h-12 text-accent" />
      <div>
        <h1 className="font-display text-2xl font-bold">Want CrateCheck Pro?</h1>
        <p className="text-muted mt-2">
          Track your whole collection&apos;s value over time and get price alerts when your
          records move. Coming soon — get early access.
        </p>
      </div>
      <div className="w-full flex flex-col gap-2">
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && join()}
          placeholder="you@email.com"
          className="rounded-lg bg-surface border border-border px-4 py-3 text-center"
        />
        <button
          onClick={join}
          disabled={busy}
          className="press rounded-full bg-accent text-white font-semibold py-3 disabled:opacity-60"
        >
          {busy ? "Joining…" : "Get early access"}
        </button>
        {err && <p className="text-down text-sm">{err}</p>}
      </div>
    </div>
  );
}
