import { priceByReleaseId } from "@/lib/pricing";

export const runtime = "nodejs";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ releaseId: string }> }
) {
  const { releaseId } = await ctx.params;
  const id = Number(releaseId);
  if (!Number.isFinite(id)) {
    return Response.json({ error: "Invalid release id" }, { status: 400 });
  }
  try {
    const price = await priceByReleaseId(id);
    return Response.json({ price });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Pricing failed";
    return Response.json({ error: msg }, { status: 500 });
  }
}
