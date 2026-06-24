// Email sending. In production, set RESEND_API_KEY (resend.com — free tier) and
// EMAIL_FROM. In local dev with no key, links/alerts are logged to the server
// console so the full flow is verifiable without an email provider.

interface SendArgs {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export async function sendEmail({ to, subject, html, text }: SendArgs): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM ?? "CrateCheck <onboarding@resend.dev>";
  if (!key) {
    // Dev fallback — no email provider configured.
    console.log(`\n[email → ${to}] ${subject}\n${text}\n`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to, subject, html }),
  });
  if (!res.ok) {
    console.error("Resend send failed", res.status, await res.text());
  }
}

export function magicLinkEmail(link: string) {
  return {
    subject: "Your CrateCheck sign-in link",
    text: `Sign in to CrateCheck:\n${link}\n\nThis link expires in 15 minutes.`,
    html: `<p>Tap to sign in to CrateCheck:</p><p><a href="${link}">Sign in</a></p><p style="color:#888">This link expires in 15 minutes.</p>`,
  };
}

export function alertEmail(records: { artist: string; title: string; pct: number; newValue: number }[]) {
  const lines = records
    .map((r) => `${r.artist} — ${r.title}: ${r.pct > 0 ? "▲" : "▼"} ${Math.abs(r.pct)}% (now $${r.newValue})`)
    .join("\n");
  const htmlLines = records
    .map(
      (r) =>
        `<li><b>${r.artist}</b> — ${r.title}: <span style="color:${r.pct > 0 ? "#16a34a" : "#dc2626"}">${r.pct > 0 ? "▲" : "▼"} ${Math.abs(r.pct)}%</span> (now $${r.newValue})</li>`
    )
    .join("");
  return {
    subject: `CrateCheck: ${records.length} record${records.length > 1 ? "s" : ""} changed value`,
    text: `Price moves in your crate:\n${lines}`,
    html: `<p>Price moves in your crate:</p><ul>${htmlLines}</ul>`,
  };
}
