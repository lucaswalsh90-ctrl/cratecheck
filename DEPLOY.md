# Deploying CrateCheck

CrateCheck is a standard Next.js 16 app — Vercel is the easiest host (free Hobby tier
works for launch).

## 1. Get your two keys
- **Anthropic:** https://console.anthropic.com → API Keys → Create Key (`sk-ant-...`)
- **Discogs:** https://www.discogs.com/settings/developers → Generate new token

Test them locally first:
```bash
cp .env.local.example .env.local   # paste both keys
npm run dev
```
Open http://localhost:3000/scan and scan a record you own. Confirm you get a value.
If the condition chart is empty (only a single "lowest price" number shows), complete
your Discogs **Marketplace seller settings** so `price_suggestions` returns data.

## 2. Push to GitHub
```bash
git add -A
git commit -m "CrateCheck v1"
gh repo create cratecheck --private --source=. --push   # or create on github.com and push
```

## 3. Deploy on Vercel
1. Go to https://vercel.com/new and import the `cratecheck` repo.
2. Framework preset: **Next.js** (auto-detected). No build config needed.
3. Add Environment Variables (same names as `.env.local`):
   - `ANTHROPIC_API_KEY`
   - `DISCOGS_TOKEN`
   - `DISCOGS_USER_AGENT` → `CrateCheck/1.0 +https://<your-domain>`
   - `APP_BASE_URL` → your Vercel URL (e.g. `https://cratecheck.vercel.app`)
4. Deploy. You'll get a public URL — open it on your phone and **Add to Home Screen**.

> The `/api/scan` route is set to `maxDuration = 60`. Vercel Hobby allows up to 60s, so a
> slow scan won't be cut off.

## 4. (Optional) Custom domain
Buy a domain (e.g. `cratecheck.app`) and add it under Vercel → Project → Domains. Update
`APP_BASE_URL` and `DISCOGS_USER_AGENT` to match.

## What's NOT in v1 (deferred by design)
Accounts, a database, and Stripe billing are intentionally **not** built yet — the v1 goal
is to prove the scan loop wows real users. The paywall is currently an email-capture wall
("Pro coming soon"). Wire Stripe + accounts once people are asking to pay. See the PM hub's
PRD/BUSINESS-CASE for the v2 plan.
