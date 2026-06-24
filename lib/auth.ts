import crypto from "node:crypto";

// Lightweight, dependency-free auth: HMAC-signed stateless tokens for both the
// email magic-link and the session cookie. No JWT library needed.

const SESSION_COOKIE = "cc_session";
const DEV_SECRET = "dev-only-insecure-secret-change-me";

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("SESSION_SECRET is required in production");
    }
    return DEV_SECRET;
  }
  return s;
}

function b64url(buf: Buffer | string): string {
  return Buffer.from(buf).toString("base64url");
}

function sign(payload: object, ttlMs: number): string {
  const body = b64url(JSON.stringify({ ...payload, exp: Date.now() + ttlMs }));
  const mac = crypto.createHmac("sha256", secret()).update(body).digest("base64url");
  return `${body}.${mac}`;
}

function verify<T>(token: string): T | null {
  const [body, mac] = token.split(".");
  if (!body || !mac) return null;
  const expected = crypto.createHmac("sha256", secret()).update(body).digest("base64url");
  if (!crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(expected))) return null;
  try {
    const data = JSON.parse(Buffer.from(body, "base64url").toString());
    if (typeof data.exp !== "number" || data.exp < Date.now()) return null;
    return data as T;
  } catch {
    return null;
  }
}

// ---- Magic-link tokens (15 min) ----
export function createMagicToken(email: string): string {
  return sign({ email: email.toLowerCase().trim(), kind: "magic" }, 15 * 60 * 1000);
}
export function verifyMagicToken(token: string): { email: string } | null {
  const d = verify<{ email: string; kind: string }>(token);
  return d && d.kind === "magic" ? { email: d.email } : null;
}

// ---- Session tokens (30 days) ----
export function createSessionToken(userId: string, email: string): string {
  return sign({ userId, email, kind: "session" }, 30 * 24 * 60 * 60 * 1000);
}

export interface Session {
  userId: string;
  email: string;
}

/** Read the session from a request's cookies, or null. */
export function getSession(req: Request): Session | null {
  const cookie = req.headers.get("cookie") ?? "";
  const match = cookie.match(new RegExp(`${SESSION_COOKIE}=([^;]+)`));
  if (!match) return null;
  const d = verify<{ userId: string; email: string; kind: string }>(decodeURIComponent(match[1]));
  return d && d.kind === "session" ? { userId: d.userId, email: d.email } : null;
}

export function sessionCookie(token: string): string {
  const secure = process.env.NODE_ENV === "production" ? " Secure;" : "";
  const maxAge = 30 * 24 * 60 * 60;
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax;${secure} Max-Age=${maxAge}`;
}

export function clearSessionCookie(): string {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}
