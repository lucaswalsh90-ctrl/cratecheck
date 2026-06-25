// Best-effort phone push via ntfy.sh (free, no account). Set NTFY_TOPIC and
// subscribe to that topic in the ntfy app. Never blocks or throws the request.
//
// Uses ntfy's JSON publish endpoint (not header-based) so emoji/UTF-8 in the
// title work — non-ASCII HTTP headers throw, which silently broke header mode.

const PRIORITY: Record<string, number> = { min: 1, low: 2, default: 3, high: 4, urgent: 5 };

export async function notify(
  title: string,
  message: string,
  opts?: { priority?: "min" | "low" | "default" | "high" | "urgent"; tags?: string }
): Promise<void> {
  // Obscure default topic so it works without env config; override via NTFY_TOPIC.
  // Not secret-sensitive — it only carries low-stakes activity pings.
  const topic = process.env.NTFY_TOPIC || "cratecheck-198613333968";
  try {
    await fetch("https://ntfy.sh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        topic,
        title,
        message,
        priority: PRIORITY[opts?.priority ?? "default"],
        ...(opts?.tags ? { tags: [opts.tags] } : {}),
      }),
    });
  } catch {
    // notifications are non-critical — swallow errors
  }
}
