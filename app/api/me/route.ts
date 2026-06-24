import { getSession } from "@/lib/auth";
import { store } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const session = getSession(request);
  if (!session) return Response.json({ user: null });
  const user = await store.getUserById(session.userId);
  if (!user) return Response.json({ user: null });
  const alerts = await store.listAlerts(user.id);
  const isPro =
    user.plan === "pro" &&
    (user.currentPeriodEnd == null || user.currentPeriodEnd > Date.now());
  return Response.json({
    user: { id: user.id, email: user.email, plan: isPro ? "pro" : "free" },
    unreadAlerts: alerts.filter((a) => !a.read).length,
  });
}
