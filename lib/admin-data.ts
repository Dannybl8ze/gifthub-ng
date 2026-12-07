"use client";

import { useCallback, useEffect, useState } from "react";

export type DataSource = "loading" | "database" | "device" | "error";

function toLogin() {
  window.location.assign(`/admin/login?next=${encodeURIComponent(window.location.pathname)}`);
}

/**
 * An admin list read from the database or — only when no database is connected — from
 * this browser. A failed load is reported as an error, never quietly swapped for local data.
 */
export function useAdminList<T extends { id: string; status: string }>(
  url: string,
  key: "orders" | "messages",
  deviceItems: T[]
) {
  const [state, setState] = useState<{ source: DataSource; items: T[] }>({ source: "loading", items: [] });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  const reload = useCallback(async () => {
    setState({ source: "loading", items: [] });
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (res.status === 401) return toLogin();
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      setState(data.configured ? { source: "database", items: data[key] as T[] } : { source: "device", items: [] });
    } catch {
      setState({ source: "error", items: [] });
    }
  }, [url, key]);

  useEffect(() => {
    void reload();
  }, [reload]);

  /** Saves a status change to the database. Resolves true once it is stored. */
  const saveStatus = useCallback(
    async (id: string, status: T["status"]): Promise<boolean> => {
      setSaving(true);
      setSaveError("");
      try {
        const res = await fetch(url, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, status }),
        });
        if (res.status === 401) {
          toLogin();
          return false;
        }
        if (!res.ok) throw new Error(String(res.status));
        setState((s) => ({ ...s, items: s.items.map((i) => (i.id === id ? { ...i, status } : i)) }));
        return true;
      } catch {
        setSaveError("Couldn't save that change. Please try again.");
        return false;
      } finally {
        setSaving(false);
      }
    },
    [url]
  );

  return {
    source: state.source,
    items: state.source === "device" ? deviceItems : state.items,
    reload,
    saveStatus,
    saving,
    saveError,
  };
}
