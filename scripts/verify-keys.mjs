// Verifies whichever keys are present in .env.local by making real (tiny) calls.
// Run: node --env-file=.env.local scripts/verify-keys.mjs

const ok = (m) => console.log(`  ✅ ${m}`);
const bad = (m) => console.log(`  ❌ ${m}`);
const warn = (m) => console.log(`  ⚠️  ${m}`);
const skip = (m) => console.log(`  ⬜ ${m}`);

console.log("\n=== CrateCheck key check ===\n");

// --- Anthropic ---
console.log("Anthropic (the scan):");
if (!process.env.ANTHROPIC_API_KEY) {
  skip("ANTHROPIC_API_KEY not set yet");
} else {
  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: "claude-haiku-4-5",
        max_tokens: 5,
        messages: [{ role: "user", content: "say ok" }],
      }),
    });
    if (r.ok) ok("ANTHROPIC_API_KEY works — scanning is ready");
    else {
      const e = await r.json().catch(() => ({}));
      if (r.status === 401) bad("ANTHROPIC_API_KEY rejected (401) — wrong/expired key");
      else if (r.status === 400 && /credit|balance/i.test(JSON.stringify(e)))
        warn("Key valid but account has no credits — add credits in Console → Billing");
      else bad(`Anthropic error ${r.status}: ${JSON.stringify(e).slice(0, 160)}`);
    }
  } catch (e) {
    bad(`Anthropic call failed: ${e.message}`);
  }
}

// --- Discogs ---
console.log("\nDiscogs (pricing):");
if (!process.env.DISCOGS_TOKEN) {
  skip("DISCOGS_TOKEN not set yet");
} else {
  const ua = process.env.DISCOGS_USER_AGENT || "CrateCheck/1.0";
  const headers = { "User-Agent": ua, Authorization: `Discogs token=${process.env.DISCOGS_TOKEN}` };
  // 1) search works?
  try {
    const s = await fetch("https://api.discogs.com/database/search?q=nirvana&type=release&per_page=1", { headers });
    if (s.ok) ok("Search + token work — basic identification ready");
    else bad(`Discogs search error ${s.status} (check token / user-agent)`);
  } catch (e) {
    bad(`Discogs search failed: ${e.message}`);
  }
  // 2) price_suggestions (the seller-settings gate)
  try {
    const p = await fetch("https://api.discogs.com/marketplace/price_suggestions/367788", { headers });
    const body = await p.json().catch(() => ({}));
    if (p.ok) {
      const n = Object.keys(body || {}).length;
      ok(`Condition pricing UNLOCKED (price_suggestions returned ${n} grades) — the value chart will show`);
    } else if (/seller settings/i.test(JSON.stringify(body))) {
      warn("Condition pricing locked — finish Discogs seller settings (discogs.com/settings/seller: link PayPal, address, a shipping policy, seller terms). App still works with the 'lowest price' fallback until then.");
    } else {
      warn(`price_suggestions returned ${p.status} — app will use the lowest-price fallback`);
    }
  } catch (e) {
    warn(`price_suggestions check failed: ${e.message}`);
  }
}

// --- Generated secrets ---
console.log("\nGenerated secrets:");
process.env.SESSION_SECRET?.length >= 32 ? ok("SESSION_SECRET set") : bad("SESSION_SECRET missing");
process.env.CRON_SECRET?.length >= 32 ? ok("CRON_SECRET set") : bad("CRON_SECRET missing");

// --- Optional services (presence only) ---
console.log("\nOptional (add later):");
const opt = [
  ["DATABASE_URL", "Postgres — accounts/portfolio persist in prod"],
  ["STRIPE_SECRET_KEY", "Stripe — Pro billing"],
  ["RESEND_API_KEY", "Resend — magic-link + alert emails"],
  ["NEXT_PUBLIC_EBAY_CAMPID", "eBay affiliate"],
  ["NEXT_PUBLIC_AMAZON_TAG", "Amazon affiliate"],
];
for (const [k, d] of opt) (process.env[k] ? ok : skip)(`${k} — ${d}`);

console.log("\nTip: re-run this after adding each key.\n");
