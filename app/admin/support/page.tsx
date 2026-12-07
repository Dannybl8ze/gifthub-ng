"use client";

import { useState } from "react";
import { DataSourceBanner } from "@/components/data-source-banner";
import { useAdminList } from "@/lib/admin-data";
import { useSupportMessages } from "@/lib/support-store";
import { formatDateLong } from "@/lib/format";
import type { SupportMessage } from "@/lib/types";

export default function AdminSupportPage() {
  const device = useSupportMessages();
  const { source, items: messages, reload, saveStatus, saving, saveError } = useAdminList<SupportMessage>(
    "/api/admin/support",
    "messages",
    device.messages
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = messages.find((m) => m.id === selectedId) ?? null;

  const newCount = messages.filter((m) => m.status === "new").length;

  const summary =
    source === "loading"
      ? "Loading messages…"
      : source === "error"
      ? "Messages are unavailable right now."
      : messages.length === 0
      ? "No messages yet."
      : `${messages.length} message${messages.length !== 1 ? "s" : ""} · ${newCount} new`;

  async function changeStatus(id: string, status: SupportMessage["status"]) {
    if (source === "database") {
      if (await saveStatus(id, status)) setSelectedId(null);
    } else {
      device.setStatus(id, status);
      setSelectedId(null);
    }
  }

  return (
    <div>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold text-ink tracking-tight">Support inbox</h1>
          <p className="text-ink-muted mt-1">{summary}</p>
        </div>
        {source === "database" && (
          <button type="button" onClick={reload} className="btn-ghost">Refresh</button>
        )}
      </header>

      <DataSourceBanner source={source} onRetry={reload} />

      {messages.length > 0 && (
        <div className="card overflow-hidden">
          <ul className="divide-y divide-line">
            {messages.map((m) => (
              <li
                key={m.id}
                className="flex items-center gap-4 px-5 py-4 hover:bg-brand-50/40 transition-colors"
              >
                <span
                  className={`h-2 w-2 rounded-full shrink-0 ${
                    m.status === "new" ? "bg-gold" : "bg-line"
                  }`}
                  aria-hidden="true"
                />
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-ink truncate">
                    {m.name} <span className="text-ink-muted font-normal">· {m.topic}</span>
                  </p>
                  <p className="text-xs text-ink-muted truncate">{m.message}</p>
                </div>
                <p className="hidden sm:block text-xs text-ink-muted shrink-0">
                  {formatDateLong(m.createdAt)}
                </p>
                <button
                  type="button"
                  onClick={() => setSelectedId(m.id)}
                  className="text-xs text-brand-800 hover:underline cursor-pointer shrink-0"
                >
                  View →
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/40 backdrop-blur-sm"
          onClick={() => setSelectedId(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Message from ${selected.name}`}
            className="bg-white rounded-2xl shadow-card max-w-lg w-full max-h-[90vh] overflow-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 border-b border-line flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs text-ink-muted">
                  {selected.topic}
                  {selected.orderId && ` · Order ${selected.orderId}`}
                </p>
                <h2 className="font-display text-xl font-semibold text-ink break-words">{selected.name}</h2>
                <p className="text-xs text-ink-muted mt-1 break-words">
                  {selected.email} · {formatDateLong(selected.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="text-ink-muted hover:text-ink cursor-pointer text-xs shrink-0"
              >
                Close ✕
              </button>
            </div>
            <div className="p-6">
              <p className="text-sm text-ink-soft leading-relaxed whitespace-pre-wrap break-words">
                {selected.message}
              </p>
              {saveError && <p role="alert" className="mt-3 text-xs text-red-800">{saveError}</p>}
            </div>
            <div className="p-6 pt-0 flex gap-3">
              {selected.status === "new" ? (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void changeStatus(selected.id, "resolved")}
                  className="btn-primary flex-1"
                >
                  Mark resolved
                </button>
              ) : (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void changeStatus(selected.id, "new")}
                  className="btn-ghost flex-1"
                >
                  Reopen
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
