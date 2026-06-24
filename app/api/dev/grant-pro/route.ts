import { getSession } from "@/lib/auth";
import { store, usingMemoryStore } from "@/lib/db";

export const runtime = "nodejs";

// DEV ONLY: flips the signed-in user to Pro so the portfolio/alerts UI can be
// tested without Stripe. Hard-disabled in production and when a real DB is set.
export async function GET(request: Request) {
  if (process.env.NODE_ENV === "production" || !usingMemoryStore) {
    return new Response("Not found", { status: 404 });
  }
  const session = getSession(request);
  if (!session) return Response.json({ error: "Sign in first" }, { status: 401 });
  await store.setSubscription(session.userId, "pro", Date.now() + 30 * 24 * 60 * 60 * 1000);
  return Response.redirect(new URL("/crate?upgraded=1", new URL(request.url).origin), 302);
}
