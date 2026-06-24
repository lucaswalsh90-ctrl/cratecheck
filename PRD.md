# CrateCheck — Product Requirements (v1)

> Take a photo of a vinyl record → instantly learn what it's worth.
> A mobile-web app for crate diggers, thrifters, estate-sale flippers, and collectors.

## Why this exists
Vinyl sales are booming, but a single album has dozens of pressings on Discogs whose
values differ by up to 100x (a 1991 first press vs a 2015 reissue). At a thrift store,
a buyer has 30 seconds to decide. CrateCheck closes that gap: snap → identify the exact
pressing → see its market value by condition.

This model is proven: CoinSnap does ~$400-500K/mo with the identical loop for coins
(photo → identify → value → collection). We adapt the loop to vinyl, where pressing
disambiguation is the real moat.

## The proven loop (from the reference app, adapted)
1. Onboarding (fast, passive — 2-3 swipes that sell the value)
2. Camera capture
3. AI recognition + **value result** (the wow)
4. Save to collection
5. Paywall after the free scans are used

## Core MVP features (v1 — build now)
### 1. Capture
- **Primary photo: front cover.** Gets us artist + title fast.
- **Optional second photo: the record label** (center of the disc). This carries the
  catalog number, label, and pressing-identifying text — the key to the *exact pressing*.
- Use the device camera via a file input with `capture="environment"` (works in iOS
  Safari, no native app needed). Allow choosing from library too.

### 2. Identify (the scan API)
Backend flow (`POST /api/scan`):
1. Receive image(s).
2. **Claude Vision** extracts a structured record: `artist, title, catalogNumber,
   label, country, year, barcode, format, colorVariant, runoutMatrix, confidence`.
3. **Discogs search** using the strongest signals first: `barcode` > `catno` >
   `artist + release_title (+ country + year)`.
4. **Disambiguate** the result list down to the most likely pressing (see Matching below).
5. **Price**: fetch `GET /marketplace/price_suggestions/{release_id}` — returns
   suggested prices **keyed by condition** (Mint, Near Mint, VG+, VG, Good…).
   Fallback to release `lowest_price` / community stats when suggestions are empty.
6. Return: matched pressing, confidence, price-by-condition map, Discogs URL, cover art.

### 3. Result screen (the wow moment)
- Big: **"Estimated value: $X – $Y"**.
- **Interactive condition slider / bar chart**: drag across M → NM → VG+ → VG → G and
  watch the price update. (This is the single most shareable, most convincing element —
  it's why CoinSnap converts. Discogs gives us this data for free.)
- Pressing details: label, catalog #, country, year, format, variant.
- A short **honesty line** when confidence is low: "Closest match — confirm the catalog
  number on the label" + a "this isn't right" button to pick among candidate pressings.
- "Save to My Crate" + "View on Discogs".

### 4. My Crate (collection)
- Saved scans with cover thumbnails.
- **Total estimated collection value** (sums the NM/median of each).
- Sort/filter by value, artist, year.
- (Gamification like set-completion is v2.)

### 5. History
- Recent scans, even if not saved. localStorage for v1.

### 6. Monetization
- **Free tier:** 3 scans/day.
- **Paid (CrateCheck Pro):** unlimited scans, full collection value tracking, price
  history/alerts (v2). Target **$7.99/mo** or **$39.99/yr** (matches comps; annual is
  where the money is, per the reference app).
- **Paywall trigger:** *after* the user's first successful wow scan and when free scans
  run out — never before the first result. (Web users don't have App-Store trust, so we
  earn the wow first, unlike the native app's immediate paywall.)
- Stripe Checkout for subscriptions.

## The hard problem: pressing-level matching (the moat)
Identifying the album is easy; identifying the **pressing** is everything.
- Rank Discogs candidates by how many extracted fields match (catno, country, year,
  barcode, label, format, variant).
- If a barcode is read, trust it most (barcodes are pressing-specific on modern records).
- If only the cover is photographed and many pressings exist, **return a value RANGE
  across the plausible pressings** and prompt the user to photograph the label to narrow
  it. Honest + still useful.
- Never silently present a reissue's price as an original's. Show the matched pressing's
  identifying details so the user can verify.

## Explicitly OUT of scope for v1 (defer to v2)
- Native iOS/Android app (we ship mobile web first).
- Accounts/login (collection lives in localStorage until we add auth with Pro).
- AI chat assistant, educational articles, price alerts, want-lists.
- Authentication/grading of the physical disc from photos (we guide, we don't grade).

## Success criteria for v1
- On a phone, a user can photograph a real record and get a credible, pressing-aware
  value with a working condition chart, end to end.
- Free→Pro paywall and Stripe checkout function.
- Deployed to Vercel on a public URL.

## Tech stack
Next.js 16 (App Router) · TypeScript · Tailwind · Anthropic SDK (Claude Vision) ·
Discogs API · Stripe · Vercel. Data: localStorage in v1; Supabase/Postgres when accounts land.
