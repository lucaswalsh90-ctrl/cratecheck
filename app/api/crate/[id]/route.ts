import { getSession } from "@/lib/auth";
import { store } from "@/lib/db";

export const runtime = "nodejs";

export async function DELETE(
  request: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const session = getSession(request);
  if (!session) return Response.json({ error: "Not signed in" }, { status: 401 });
  const { id } = await ctx.params;
  await store.deleteCrateItem(session.userId, id);
  return Response.json({ ok: true });
}
