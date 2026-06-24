import { getSession } from "@/lib/auth";
import { store } from "@/lib/db";
import { isPro } from "@/lib/db-helpers";
import { computePortfolio } from "@/lib/portfolio";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const session = getSession(request);
  if (!session) return Response.json({ error: "Not signed in" }, { status: 401 });
  const user = await store.getUserById(session.userId);
  if (!user) return Response.json({ error: "Account not found" }, { status: 404 });

  const portfolio = await computePortfolio(user.id);
  const alerts = await store.listAlerts(user.id);
  // Portfolio history + alerts are a Pro feature; free users see the totals only.
  const pro = isPro(user);
  return Response.json({
    pro,
    totalNow: portfolio.totalNow,
    changeAbs: pro ? portfolio.changeAbs : null,
    changePct: pro ? portfolio.changePct : null,
    points: pro ? portfolio.points : [],
    movers: pro ? portfolio.movers : [],
    alerts: pro ? alerts : [],
  });
}
