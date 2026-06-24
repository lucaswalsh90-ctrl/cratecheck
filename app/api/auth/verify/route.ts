import { verifyMagicToken, createSessionToken, sessionCookie } from "@/lib/auth";
import { store } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get("token");
  const valid = token ? verifyMagicToken(token) : null;
  if (!valid) {
    return Response.redirect(new URL("/account?error=expired", url.origin), 302);
  }
  const user = await store.getOrCreateUser(valid.email);
  const session = createSessionToken(user.id, user.email);
  return new Response(null, {
    status: 302,
    headers: {
      Location: new URL("/crate", url.origin).toString(),
      "Set-Cookie": sessionCookie(session),
    },
  });
}
