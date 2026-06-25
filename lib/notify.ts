// Best-effort phone push via ntfy.sh (free, no account). Set NTFY_TOPIC and
// subscribe to that topic in the ntfy app. Never blocks or throws the request.
export async function notify(
  title: string,
  message: string,
  opts?: { priority?: "min" | "low" | "default" | "high" | "urgent"; tags?: string }
): Promise<void> {
  const topic = process.env.NTFY_TOPIC;
  if (!topic) return;
  try {
    await fetch(`https://ntfy.sh/${topic}`, {
      method: "POST",
      headers: {
        Title: title,
        Priority: opts?.priority ?? "default",
        ...(opts?.tags ? { Tags: opts.tags } : {}),
      },
      body: message,
    });
  } catch {
    // notifications are non-critical — swallow errors
  }
}
