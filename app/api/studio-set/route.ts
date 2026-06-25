import { buildPostSet } from "@/lib/post-records";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET() {
  try {
    const cards = await buildPostSet(5);
    return Response.json({ cards });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to build set";
    return Response.json({ error: msg }, { status: 500 });
  }
}
