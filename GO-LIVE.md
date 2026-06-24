# CrateCheck — Go-Live Checklist

Work straight down this list. **Two rules apply to every step:**
1. All secrets go in **Vercel → Settings → Environment Variables**, never in code or GitHub.
2. After adding/changing ANY env var in Vercel, you **must redeploy** — running deploys don't pick up new vars.

---

## The 60-second version
- **Stages 1–4 = the whole requirement to be live and useful.** Free app, **$0/month**, ~1–1.5 hrs of work.
- **Stages 5–8 are optional add-ons** (affiliate money, Pro billing, email, faster alerts) you bolt on *after* launch, in any order, without taking the site down.
- **Do first, right now:** create the Anthropic key (Stage 1) and start Discogs seller settings (Stage 2) — the Discogs part has a wait, so kick it off early.

---

## ✅ STAGE 1 — Anthropic key *(required — the scan)*
The one thing the scan literally can't run without. New accounts get ~$5 free (~450+ test scans). ~$0.01/scan after.
1. Sign up at **console.anthropic.com** → verify email + phone. Pick the **Developer/API** path (NOT a Claude.ai chat plan — they're different).
2. Check free credits at console.anthropic.com/settings/billing. Optionally set a spend cap.
3. console.anthropic.com/settings/keys → **Create Key** → name `cratecheck-prod` → **copy it now** (shown once, starts `sk-ant-`).
4. Later, for real traffic: Billing → Add payment method → Buy credits ($20 ≈ 2,000–5,000 scans).

→ **`ANTHROPIC_API_KEY`**

## ✅ STAGE 2 — Discogs token + pricing unlock *(required — the values)*
Free. **The #1 silent failure for this app lives here**, so do it early (it needs time to propagate).
1. Log in at **discogs.com** (use a dedicated account). Go to discogs.com/settings/developers → **Generate new token** → copy it. (Use the **personal access token**, NOT Consumer Key/Secret — those don't work for pricing.)
2. **Unlock condition-by-condition pricing** (`price_suggestions`): go to **discogs.com/settings/seller** and complete **all four**: (1) link a **PayPal** account, (2) set hobby/business + ship-from address, (3) create at least one **shipping policy**, (4) fill in **seller terms**. *You never have to list or sell anything* — but a partially-filled page returns a `401 fill in seller settings` error. Allow minutes–hours to take effect.
   - *If you skip this, the app still works — it just falls back to "lowest copy for sale" pricing instead of the condition chart.*
3. Decide your **user-agent** string, e.g. `CrateCheck/1.0 +https://your-domain.com` (Discogs requires a unique one or returns 403).
4. Verify (optional): `curl -A 'CrateCheck/1.0' 'https://api.discogs.com/marketplace/price_suggestions/1?token=YOUR_TOKEN'` → JSON of condition→price = working.

→ **`DISCOGS_TOKEN`**, **`DISCOGS_USER_AGENT`**

## ✅ STAGE 3 — Database + session secret *(required — accounts/crate)*
Use **Neon** (its free tier doesn't pause on inactivity, unlike some others). Easiest via Vercel.
1. In your Vercel project → **Storage** tab → **Create Database** → **Neon (Serverless Postgres)** → Free plan → nearby region → connect to the project. Vercel **auto-injects `DATABASE_URL`** (don't also add it by hand).
2. Generate the cookie-signing secret: in Terminal run `openssl rand -hex 32`, copy the 64-char output → add as **`SESSION_SECRET`** in Vercel.

→ **`DATABASE_URL`** (auto), **`SESSION_SECRET`**

## ✅ STAGE 4 — Deploy *(required — go live)*
1. Put the code on GitHub: create a **private** repo `cratecheck` and push. (Non-coder path: **GitHub Desktop** → Add Existing Repository → Publish.) Never commit real keys.
2. **vercel.com/signup** → Continue with GitHub → **Add New → Project** → import `cratecheck` (Framework = Next.js).
3. **Before clicking Deploy**, expand Environment Variables and paste Stages 1–3 keys: `ANTHROPIC_API_KEY`, `DISCOGS_TOKEN`, `DISCOGS_USER_AGENT`, `SESSION_SECRET`. Also generate and add **`CRON_SECRET`** = `openssl rand -hex 32`.
4. **Deploy** (~2 min) → copy the live URL → add **`APP_BASE_URL`** = that URL (with `https://`, **no trailing slash**) → **Redeploy**.
5. Optional: add a custom domain (Project → Settings → Domains). Free if you own one; ~$12–20/yr to buy. Update `APP_BASE_URL` if you do.

→ **`CRON_SECRET`**, **`APP_BASE_URL`** — **and your app is LIVE.** 🎉

---

## Optional add-ons (after launch, any order)

## 💵 STAGE 5 — Affiliate revenue *(Amazon + eBay)*
Buy/sell links already work — these just make them *earn*.
- **eBay Partner Network** (partnernetwork.ebay.com): sign up with an eBay account, enter your live URL, get approved → Campaigns tab → copy the **10-digit Campaign ID** → **`NEXT_PUBLIC_EBAY_CAMPID`**.
- **Amazon Associates** (affiliate-program.amazon.com): ⚠️ **wait until you have real traffic** — approval requires 3 qualifying sales within 180 days of signup and the clock starts when you apply. Then get your Store ID (e.g. `cratecheck-20`) → **`NEXT_PUBLIC_AMAZON_TAG`**.
- These are `NEXT_PUBLIC_` (baked in at build) → **redeploy** for them to take effect.

## 💳 STAGE 6 — Pro billing *(Stripe)*
Build in **TEST mode** first; only activate (bank/identity) when ready to charge.
1. dashboard.stripe.com → Product catalog → add **CrateCheck Pro** with a recurring **$3.99/mo** price *and* a **$29/yr** price on the same product. Copy the monthly price ID.
2. Developers → API keys → copy the **test secret key** (`sk_test_`).
3. Developers → **Webhooks** → Add endpoint → **`https://YOUR-APP/api/stripe-webhook`** → select exactly: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted` → copy the **signing secret** (`whsec_`).
4. Add all three to Vercel, redeploy, test with card `4242 4242 4242 4242`. Going live = recreate product/keys/webhook in LIVE mode and swap the vars.

→ **`STRIPE_SECRET_KEY`**, **`STRIPE_PRICE_ID`**, **`STRIPE_WEBHOOK_SECRET`**

## 📧 STAGE 7 — Email *(Resend)*
For magic-link sign-in + price-alert emails.
1. resend.com → create an **API key** (`re_`, shown once) → **`RESEND_API_KEY`**.
2. **Verify a sending subdomain** (e.g. `send.yourdomain.com`) via DNS records, or you can only email *yourself*. Until verified, leave it unset (dev logs links to console).
3. Add **`EMAIL_FROM`** = `CrateCheck <noreply@send.yourdomain.com>`, redeploy, test a sign-in.

→ **`RESEND_API_KEY`**, **`EMAIL_FROM`**

## ⏰ STAGE 8 — Price-alert cadence *(Vercel Cron)*
The daily cron (`vercel.json`) activates automatically. **Free Hobby = once/day** at a Vercel-chosen time (fine to start). Only upgrade to **Vercel Pro ($20/mo)** if you need more frequent alerts or longer function runs — defer until you have paying subscribers.

---

## Env var checklist
| Var | Required? | Where it comes from |
|---|---|---|
| `ANTHROPIC_API_KEY` | ✅ | Anthropic Console → API Keys |
| `DISCOGS_TOKEN` | ✅ | Discogs → Settings → Developers |
| `DISCOGS_USER_AGENT` | ✅ | You pick it (`CrateCheck/1.0 +https://…`) |
| `DATABASE_URL` | ✅ | Neon (auto via Vercel Storage) |
| `SESSION_SECRET` | ✅ | `openssl rand -hex 32` |
| `APP_BASE_URL` | ✅ | Your live Vercel URL (no trailing slash) |
| `CRON_SECRET` | ✅ | `openssl rand -hex 32` |
| `NEXT_PUBLIC_EBAY_CAMPID` | optional | eBay Partner Network → Campaigns |
| `NEXT_PUBLIC_AMAZON_TAG` | optional | Amazon Associates (after traffic) |
| `STRIPE_SECRET_KEY` / `STRIPE_PRICE_ID` / `STRIPE_WEBHOOK_SECRET` | optional | Stripe |
| `RESEND_API_KEY` / `EMAIL_FROM` | optional | Resend (after domain verify) |

**Total to launch:** ~1–1.5 hrs, **$0/month**. Full build incl. optional stages: +~2 hrs, spread across sessions.
