# Turning on the Pro layer (accounts, portfolio, alerts, billing)

The Pro features are **built and working**. Locally they run on an in-memory store
with magic-links printed to the server console — no setup needed to try them. To run
Pro for real in production, add four things. Each is independent; add what you need.

> Without any of this, the app still works fully in "free mode": scanning, local crate,
> and affiliate links. The Pro pieces just stay dormant until configured.

## 0. Session secret (required for accounts in prod)
```bash
openssl rand -hex 32        # paste as SESSION_SECRET
```

## 1. Database — Postgres (accounts, crate, portfolio history)
Use **Neon** (neon.tech) or **Supabase** — both free, both just give you a connection string.
1. Create a project, copy the `postgres://…` connection string.
2. Set `DATABASE_URL` to it.
That's it — tables are created automatically on first use. (No `DATABASE_URL` = in-memory dev store.)

## 2. Email — Resend (magic-link sign-in + alert emails)
1. Sign up at resend.com (free tier), create an API key.
2. Set `RESEND_API_KEY` and `EMAIL_FROM` (e.g. `CrateCheck <hi@yourdomain.com>`; verify your domain for custom senders).
Without this, sign-in links are logged to the server console (fine for testing).

## 3. Billing — Stripe ($3.99/mo or $29/yr subscription)
1. In the Stripe dashboard, create a **Product** "CrateCheck Pro" with a **recurring Price**
   ($3.99/month and/or $29/year). Copy the Price ID (`price_…`).
2. Set `STRIPE_SECRET_KEY` and `STRIPE_PRICE_ID`.
3. Add a webhook endpoint → `https://YOUR_DOMAIN/api/stripe-webhook`, subscribe to
   `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`.
   Copy the signing secret → `STRIPE_WEBHOOK_SECRET`.
4. Use Stripe **test mode** keys first; flip to live when ready.

## 4. Price alerts cron
`vercel.json` already schedules `/api/cron/reprice` daily at 09:00 UTC. Protect it:
```bash
openssl rand -hex 32        # paste as CRON_SECRET
```
Vercel Cron automatically authorizes; the endpoint also accepts `?secret=CRON_SECRET`.

## How the pieces fit
- **Sign in:** email → magic link → session cookie (30 days). No passwords.
- **Crate:** signed-in users save to the DB (synced across devices); anonymous users use localStorage.
- **Portfolio (Pro):** every save snapshots a timestamped value; the portfolio shows total
  value over time + biggest movers.
- **Alerts (Pro):** the daily cron re-prices each saved record, snapshots it, and raises an
  alert + emails you when a record moves ≥10%.
- **Free vs Pro:** free = scanning + 25-record crate; Pro = unlimited + portfolio history + alerts + export.

## Verify locally (no external services)
```
npm run dev
# 1. /account → enter email → click the dev "tap here to sign in" link
# 2. visit /api/dev/grant-pro  (dev-only: makes you Pro)
# 3. /scan → See an example → Save  (saves to your server crate)
# 4. visit /api/cron/reprice?simulatePct=20   (simulates a price move)
# 5. /crate → see portfolio value, movers, and a price alert
```
