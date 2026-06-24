# CrateCheck 💿

Snap a photo of any vinyl record and instantly see what it's worth — the **exact
pressing**, priced by condition. A mobile-web app for crate diggers, thrifters, and
collectors.

> Identifying the album is easy. Identifying the *pressing* — a 1973 UK first press vs a
> 2016 reissue, up to 100× the value — is the product.

## How it works
1. Open on your phone, tap **Take photo**, snap the record cover.
2. Claude Vision reads the artist, title, catalog number, label, country, year.
3. Discogs is searched (barcode → catalog # → artist+title) and every candidate pressing
   is scored against the photo to pick the right one.
4. You get a value with an **interactive condition→price chart**, the matched pressing's
   details, a confidence badge, and a one-tap "pick another pressing" if it's wrong.
5. Save finds to **My Crate** (a running total of what you've found).

## Stack
Next.js 16 (App Router) · TypeScript · Tailwind v4 · `@anthropic-ai/sdk` (Claude Vision) ·
Discogs REST API · deployed on Vercel. v1 stores scan limits + crate in `localStorage`
(no accounts/DB yet — that comes with Pro).

## Local development
```bash
cp .env.local.example .env.local   # then fill in your keys
npm install
npm run dev                        # http://localhost:3000
```

You can try the full result UI without keys: go to `/scan` → **See an example result**.

### Required environment variables
| Var | Purpose | Where |
|-----|---------|-------|
| `ANTHROPIC_API_KEY` | Claude Vision (reads the record) | console.anthropic.com |
| `DISCOGS_TOKEN` | Search + pricing | discogs.com/settings/developers |
| `DISCOGS_USER_AGENT` | Required by Discogs policy | any descriptive UA string |

> **Pricing note:** Discogs `price_suggestions` (the condition-by-condition data behind
> the chart) may require the token's account to have **Marketplace seller settings
> completed**. If it returns nothing, the app falls back to live "lowest copy for sale"
> pricing automatically — you always get a number.

## Scripts
- `npm run dev` — local dev server
- `npm run build` — production build
- `node scripts/gen-icons.mjs` — regenerate app icons

## Deploy
See [DEPLOY.md](DEPLOY.md).

## Project docs
Product spec, business case, and design research live in the PM hub at
`~/Claude/Projects/Independent PM Project/`.
