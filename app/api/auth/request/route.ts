import { createMagicToken } from "@/lib/auth";
import { sendEmail, magicLinkEmail } from "@/lib/email";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!checkRateLimit(getClientIp(request)).ok) {
    return Response.json({ error: "Too many requests" }, { status: 429 });
  }
  let email: string;
  try {
    email = (await request.json()).email;
  } catch {
    return Response.json({ error: "Invalid body" }, { status: 400 });
  }
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return Response.json({ error: "Enter a valid email" }, { status: 400 });
  }

  const token = createMagicToken(email);
  const base =
    process.env.APP_BASE_URL ?? new URL(request.url).origin;
  const link = `${base}/api/auth/verify?token=${encodeURIComponent(token)}`;

  const { subject, html, text } = magicLinkEmail(link);
  await sendEmail({ to: email, subject, html, text });

  // Always 200 (don't leak whether an email exists). Dev returns the link so the
  // flow is testable without an email provider.
  const devLink = process.env.NODE_ENV !== "production" && !process.env.RESEND_API_KEY;
  return Response.json({ ok: true, ...(devLink ? { devLink: link } : {}) });
}
