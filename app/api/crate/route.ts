import { getSession } from "@/lib/auth";
import { store, FREE_LIMIT_GUARD } from "@/lib/db-helpers";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const session = getSession(request);
  if (!session) return Response.json({ items: [] }, { status: 401 });
  const items = await store.listCrateItems(session.userId);
  return Response.json({ items });
}

export async function POST(request: Request) {
  const session = getSession(request);
  if (!session) return Response.json({ error: "Sign in to sync your crate" }, { status: 401 });

  let body: {
    releaseId?: number;
    artist?: string;
    title?: string;
    thumb?: string | null;
    value?: number | null;
    currency?: string;
  };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid body" }, { status: 400 });
  }
  if (!body.releaseId) return Response.json({ error: "Missing releaseId" }, { status: 400 });

  // Free-tier crate cap (Pro = unlimited). Gate is enforced server-side.
  const guard = await FREE_LIMIT_GUARD(session.userId, body.releaseId);
  if (!guard.ok) {
    return Response.json({ error: guard.message, code: "crate_full" }, { status: 402 });
  }

  const item = await store.saveCrateItem(session.userId, {
    releaseId: body.releaseId,
    artist: body.artist ?? "",
    title: body.title ?? "",
    thumb: body.thumb ?? null,
    value: body.value ?? null,
    currency: body.currency ?? "USD",
  });
  return Response.json({ item });
}
