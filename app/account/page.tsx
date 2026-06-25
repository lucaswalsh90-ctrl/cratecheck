"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Mail, LogOut, BadgeCheck, Sparkles, Camera } from "lucide-react";
import TopBar from "@/components/TopBar";
import { fetchMe, requestMagicLink, logout, startCheckout, type Me } from "@/lib/account-client";
import { ACCOUNTS_ENABLED } from "@/lib/flags";

export default function AccountPage() {
  const [me, setMe] = useState<Me | null>(null);
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [devLink, setDevLink] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchMe().then(setMe);
  }, []);

  async function submit() {
    setError("");
    setBusy(true);
    const r = await requestMagicLink(email);
    setBusy(false);
    if (r.error) return setError(r.error);
    setSent(true);
    if (r.devLink) setDevLink(r.devLink);
  }

  async function upgrade() {
    const url = await startCheckout();
    if (url) window.location.href = url;
    else setError("Billing isn't configured yet — add Stripe keys to enable Pro.");
  }

  if (!ACCOUNTS_ENABLED) {
    return (
      <>
        <TopBar />
        <div className="flex-1 w-full max-w-md mx-auto px-5 py-16 flex flex-col items-center text-center gap-5">
          <Sparkles className="w-12 h-12 text-accent" />
          <div>
            <h1 className="font-display text-2xl font-bold">Accounts coming soon</h1>
            <p className="text-muted mt-2">
              Sign-in, cross-device sync, and Pro price alerts are on the way. For now your
              crate saves right on this device — no account needed.
            </p>
          </div>
          <Link
            href="/scan"
            className="press flex items-center gap-2 rounded-full bg-accent text-white font-semibold px-6 py-3"
          >
            <Camera className="w-4 h-4" /> Scan a record
          </Link>
        </div>
      </>
    );
  }

  return (
    <>
      <TopBar />
      <div className="flex-1 w-full max-w-md mx-auto px-5 py-10 flex flex-col items-center text-center gap-5">
        {me?.user ? (
          <>
            <BadgeCheck className="w-12 h-12 text-up" />
            <div>
              <h1 className="font-display text-2xl font-bold">You&apos;re signed in</h1>
              <p className="text-muted mt-1">{me.user.email}</p>
              <p className="text-sm mt-2">
                Plan:{" "}
                <span className={me.user.plan === "pro" ? "text-gold font-semibold" : "text-muted"}>
                  {me.user.plan === "pro" ? "Pro" : "Free"}
                </span>
              </p>
            </div>
            {me.user.plan !== "pro" && (
              <button
                onClick={upgrade}
                className="press rounded-full bg-accent text-white font-semibold px-8 py-3"
              >
                Upgrade to Pro — $3.99/mo
              </button>
            )}
            <Link href="/crate" className="text-sm text-accent underline">
              Go to my crate
            </Link>
            <button
              onClick={() => logout().then(() => location.reload())}
              className="press flex items-center gap-2 text-sm text-muted mt-4"
            >
              <LogOut className="w-4 h-4" /> Sign out
            </button>
            {error && <p className="text-sm text-down">{error}</p>}
          </>
        ) : sent ? (
          <>
            <Mail className="w-12 h-12 text-accent" />
            <h1 className="font-display text-2xl font-bold">Check your email</h1>
            <p className="text-muted">
              We sent a sign-in link to <span className="text-foreground">{email}</span>. It
              expires in 15 minutes.
            </p>
            {devLink && (
              <a href={devLink} className="text-sm text-accent underline break-all px-4">
                Dev mode: tap here to sign in
              </a>
            )}
          </>
        ) : (
          <>
            <Mail className="w-12 h-12 text-accent" />
            <div>
              <h1 className="font-display text-2xl font-bold">Sign in to CrateCheck</h1>
              <p className="text-muted mt-1">
                Track your crate&apos;s value over time and get price alerts. No password — we
                email you a link.
              </p>
            </div>
            <div className="w-full flex flex-col gap-2">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && submit()}
                placeholder="you@email.com"
                className="rounded-lg bg-surface border border-border px-4 py-3"
              />
              <button
                onClick={submit}
                disabled={busy}
                className="press rounded-full bg-accent text-white font-semibold py-3 disabled:opacity-60"
              >
                {busy ? "Sending…" : "Email me a sign-in link"}
              </button>
              {error && <p className="text-sm text-down">{error}</p>}
            </div>
          </>
        )}
      </div>
    </>
  );
}
