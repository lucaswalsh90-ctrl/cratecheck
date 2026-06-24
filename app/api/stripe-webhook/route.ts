import type Stripe from "stripe";
import { getStripe } from "@/lib/stripe";
import { store } from "@/lib/db";

export const runtime = "nodejs";

// Stripe is the source of truth for who's paid. This flips plan/period in the DB.
export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return Response.json({ error: "Webhook not configured" }, { status: 503 });

  const sig = request.headers.get("stripe-signature");
  const raw = await request.text();
  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(raw, sig ?? "", secret);
  } catch (err) {
    return Response.json(
      { error: `Signature verification failed: ${err instanceof Error ? err.message : ""}` },
      { status: 400 }
    );
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const s = event.data.object as Stripe.Checkout.Session;
        const userId = s.metadata?.userId;
        if (userId && s.customer) {
          await store.setStripeCustomer(userId, String(s.customer));
          await store.setSubscription(userId, "pro", periodEndFromSession(s));
        }
        break;
      }
      case "customer.subscription.updated":
      case "customer.subscription.created": {
        const sub = event.data.object as Stripe.Subscription;
        const user = await store.getUserByStripeCustomer(String(sub.customer));
        if (user) {
          const active = sub.status === "active" || sub.status === "trialing";
          await store.setSubscription(
            user.id,
            active ? "pro" : "free",
            sub.items.data[0]?.current_period_end ? sub.items.data[0].current_period_end * 1000 : null
          );
        }
        break;
      }
      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        const user = await store.getUserByStripeCustomer(String(sub.customer));
        if (user) await store.setSubscription(user.id, "free", null);
        break;
      }
    }
  } catch (err) {
    console.error("webhook handler error", err);
    return Response.json({ error: "handler error" }, { status: 500 });
  }

  return Response.json({ received: true });
}

function periodEndFromSession(s: Stripe.Checkout.Session): number | null {
  // Checkout completion doesn't always carry the period end; subscription.updated
  // will set it precisely. Default to ~31 days as an optimistic floor.
  return Date.now() + 31 * 24 * 60 * 60 * 1000;
}
