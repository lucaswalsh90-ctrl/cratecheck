import { getSession } from "@/lib/auth";
import { store } from "@/lib/db";
import { getStripe, stripeConfigured, PRICE_ID } from "@/lib/stripe";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const session = getSession(request);
  if (!session) return Response.json({ error: "Sign in first" }, { status: 401 });
  if (!stripeConfigured()) {
    return Response.json(
      { error: "Billing isn't configured yet (set STRIPE_SECRET_KEY + STRIPE_PRICE_ID)." },
      { status: 503 }
    );
  }

  const user = await store.getUserById(session.userId);
  if (!user) return Response.json({ error: "Account not found" }, { status: 404 });

  const stripe = getStripe();
  const origin = process.env.APP_BASE_URL ?? new URL(request.url).origin;

  // Reuse or create the Stripe customer for this user.
  let customerId = user.stripeCustomerId;
  if (!customerId) {
    const customer = await stripe.customers.create({
      email: user.email,
      metadata: { userId: user.id },
    });
    customerId = customer.id;
    await store.setStripeCustomer(user.id, customerId);
  }

  const checkout = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer: customerId,
    line_items: [{ price: PRICE_ID(), quantity: 1 }],
    success_url: `${origin}/crate?upgraded=1`,
    cancel_url: `${origin}/crate`,
    allow_promotion_codes: true,
    metadata: { userId: user.id },
  });

  return Response.json({ url: checkout.url });
}
