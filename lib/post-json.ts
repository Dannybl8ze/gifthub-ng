"use client";

export type PostResult<T> = { ok: true; data: T } | { ok: false; error: string };

/** POSTs JSON and returns either the data or a message that is safe to show the visitor. */
export async function postJson<T>(url: string, body: unknown, fallbackError: string): Promise<PostResult<T>> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data) return { ok: true, data: data as T };
    // Only ever show wording our own API wrote.
    return { ok: false, error: typeof data?.error === "string" ? data.error : fallbackError };
  } catch {
    return { ok: false, error: fallbackError };
  }
}
