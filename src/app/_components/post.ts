// Alle Änderungen laufen über die REST-API, immer als JSON (docs/architecture.md).
export type PostResult = { ok: true; data: unknown } | { ok: false; status: number; message: string };

export async function postJson(url: string, body: unknown = {}): Promise<PostResult> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) return { ok: true, data };
    // Better Auth antwortet beim Rate-Limit auf Englisch
    if (res.status === 429) return { ok: false, status: 429, message: data?.error?.message ?? "Zu viele Versuche. Bitte warten Sie etwas und versuchen Sie es dann noch einmal." };
    return { ok: false, status: res.status, message: data?.error?.message ?? data?.message ?? "Das hat nicht geklappt." };
  } catch {
    return { ok: false, status: 0, message: "Keine Verbindung zum Server." };
  }
}
