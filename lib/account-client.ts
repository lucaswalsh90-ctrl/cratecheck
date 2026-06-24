// Thin client helpers for the account/billing API. Used by client components.

export interface Me {
  user: { id: string; email: string; plan: "free" | "pro" } | null;
  unreadAlerts?: number;
}

export async function fetchMe(): Promise<Me> {
  try {
    const r = await fetch("/api/me", { cache: "no-store" });
    return (await r.json()) as Me;
  } catch {
    return { user: null };
  }
}

export async function requestMagicLink(
  email: string
): Promise<{ ok?: boolean; devLink?: string; error?: string }> {
  const r = await fetch("/api/auth/request", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  return r.json();
}

export async function logout(): Promise<void> {
  await fetch("/api/auth/logout", { method: "POST" });
}

export interface ServerSaveInput {
  releaseId: number;
  artist: string;
  title: string;
  thumb: string | null;
  value: number | null;
  currency: string;
}

export async function saveToServerCrate(
  item: ServerSaveInput
): Promise<{ ok: boolean; code?: string; error?: string }> {
  const r = await fetch("/api/crate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(item),
  });
  if (r.ok) return { ok: true };
  const d = await r.json().catch(() => ({}));
  return { ok: false, code: d.code, error: d.error };
}

export async function startCheckout(): Promise<string | null> {
  const r = await fetch("/api/checkout", { method: "POST" });
  const d = await r.json().catch(() => ({}));
  if (d.url) return d.url as string;
  return null;
}
