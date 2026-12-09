// Alle Änderungen laufen über die REST-API, immer als JSON (docs/architecture.md).
export type PostResult = { ok: true; data: unknown } | { ok: false; message: string };

export async function postJson(url: string, body: unknown = {}): Promise<PostResult> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) return { ok: true, data };
    return { ok: false, message: data?.error?.message ?? data?.message ?? "Das hat nicht geklappt." };
  } catch {
    return { ok: false, message: "Keine Verbindung zum Server." };
  }
}
