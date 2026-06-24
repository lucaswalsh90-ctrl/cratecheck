import { store, type User } from "./db";

export { store };

export const FREE_CRATE_CAP = 25;

export function isPro(user: User): boolean {
  return (
    user.plan === "pro" &&
    (user.currentPeriodEnd == null || user.currentPeriodEnd > Date.now())
  );
}

/** Enforce the free-tier crate cap server-side. Pro users are unlimited. */
export async function FREE_LIMIT_GUARD(
  userId: string,
  releaseId: number
): Promise<{ ok: boolean; message?: string }> {
  const user = await store.getUserById(userId);
  if (!user) return { ok: false, message: "Account not found" };
  if (isPro(user)) return { ok: true };

  const items = await store.listCrateItems(userId);
  // Re-saving an item already in the crate is always allowed (it just snapshots).
  if (items.some((i) => i.releaseId === releaseId)) return { ok: true };
  if (items.length >= FREE_CRATE_CAP) {
    return {
      ok: false,
      message: `Free crates hold ${FREE_CRATE_CAP} records. Go Pro for unlimited + price alerts.`,
    };
  }
  return { ok: true };
}
