import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { notify } from "@/lib/notify";

export const runtime = "nodejs";

// Pro waitlist capture. The count of signups is the signal for when to wire Stripe.
// For now it logs (visible in Vercel logs) + the client fires a 'waitlist_join'
// analytics event for the dashboard count. Persist to a DB once DATABASE_URL is set.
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
  const clean = email.toLowerCase().trim();
  console.log(`[waitlist] ${clean}`);
  await notify("🎵 New CrateCheck Pro signup", clean, { priority: "high", tags: "tada" });
  return Response.json({ ok: true });
}
