@AGENTS.md

# CrateCheck

Mobile-web app: photograph a vinyl record → get its market value (pressing-aware).
See `PRD.md` for the full product spec. Proven on the CoinSnap model ($400K/mo, same loop).

## The core loop
camera → `POST /api/scan` (Claude Vision extracts record fields → Discogs search →
disambiguate to the exact pressing → price by condition) → result screen with an
**interactive condition→price chart** (the wow moment) → save to "My Crate".

## Non-negotiables
- **Pressing accuracy is the product.** Never present a reissue's price as an original's.
  When unsure, show a value RANGE across candidate pressings and ask the user to photo the
  label. Always show the matched pressing's identifying details so they can verify.
- **Wow before paywall.** Free = 3 scans/day. Paywall appears only after the first
  successful result and once free scans are exhausted.
- **Condition matters.** Discogs `price_suggestions/{id}` returns prices keyed by
  condition (M/NM/VG+/VG/G). That data drives the result chart — use it.
- Mobile-first. Test as if on an iPhone in Safari. Camera = `<input capture="environment">`.

## Stack
Next.js 16 App Router · TS · Tailwind · `@anthropic-ai/sdk` · Discogs REST · Stripe · Vercel.
v1 stores collection/history in localStorage (no accounts yet).

## Env vars
- `ANTHROPIC_API_KEY` — Claude Vision
- `DISCOGS_TOKEN` — Discogs user token (60 req/min)
- `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID`, `NEXT_PUBLIC_STRIPE_*` — billing (wire later)

## Important: Next.js 16
This Next.js diverges from training data. Before writing routes/components, read the
relevant guide under `node_modules/next/dist/docs/`. Heed deprecation notices.

## Build order (video's lesson: skeleton + deploy before features)
1. PRD + CLAUDE.md (done).
2. Skeleton: routes/components stubbed, builds clean, deploys to Vercel.
3. Scan API with Claude Vision + Discogs (the core).
4. Result screen + condition chart (the wow).
5. My Crate + history (localStorage).
6. Paywall + Stripe.
