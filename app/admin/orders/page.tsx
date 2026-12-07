"use client";

import { useState } from "react";
import { DataSourceBanner } from "@/components/data-source-banner";
import { useAdminList } from "@/lib/admin-data";
import { useCart } from "@/lib/cart-context";
import { formatNaira, formatDateLong } from "@/lib/format";
import type { Order } from "@/lib/types";

const STATUS_LABEL: Record<Order["status"], { text: string; chip: string }> = {
  pending: { text: "Pending", chip: "bg-amber-100 text-amber-900 border-amber-200" },
  confirmed: { text: "Confirmed", chip: "bg-sky-100 text-sky-900 border-sky-200" },
  fulfilled: { text: "Fulfilled", chip: "bg-forest-soft text-forest border-forest/30" },
  cancelled: { text: "Cancelled", chip: "bg-red-100 text-red-900 border-red-200" },
};

const METHOD_LABEL: Record<Order["paymentMethod"], string> = {
  "card-placeholder": "Card",
  transfer: "Bank transfer",
  cod: "Cash on delivery",
};

export default function AdminOrdersPage() {
  const { orders: deviceOrders } = useCart();
  const { source, items: orders, reload, saveStatus, saving, saveError } = useAdminList<Order>(
    "/api/admin/orders",
    "orders",
    deviceOrders
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = orders.find((o) => o.id === selectedId) ?? null;

  const summary =
    source === "loading"
      ? "Loading orders…"
      : source === "error"
      ? "Orders are unavailable right now."
      : orders.length === 0
      ? "No orders yet."
      : `${orders.length} order${orders.length !== 1 ? "s" : ""}.`;

  return (
    <div>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold text-ink tracking-tight">Orders</h1>
          <p className="text-ink-muted mt-1">{summary}</p>
        </div>
        {source === "database" && (
          <button type="button" onClick={reload} className="btn-ghost">Refresh</button>
        )}
      </header>

      <DataSourceBanner source={source} onRetry={reload} />

      {orders.length > 0 && (
        <div className="card overflow-hidden">
          <div className="hidden sm:grid grid-cols-[minmax(0,1fr)_64px_100px_96px_56px] gap-4 px-5 py-3 text-xs uppercase tracking-wider text-ink-muted border-b border-line bg-bg-soft/50">
            <span>Order</span>
            <span>Items</span>
            <span>Total</span>
            <span>Status</span>
            <span></span>
          </div>
          <ul className="divide-y divide-line">
            {orders.map((o) => (
              <li key={o.id} className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_64px_100px_96px_56px] gap-2 sm:gap-4 px-5 py-4 items-center hover:bg-brand-50/30 transition-colors">
                <div className="min-w-0">
                  <p className="font-medium text-ink break-all">#{o.id}</p>
                  <p className="text-xs text-ink-muted break-words">
                    {o.customer.name} · {o.customer.phone}<br />
                    <span className="text-ink-muted/80">{formatDateLong(o.createdAt)}</span>
                  </p>
                </div>
                <p className="text-sm text-ink-soft">{o.items.length} item{o.items.length !== 1 ? "s" : ""}</p>
                <p className="font-semibold text-brand-900">{formatNaira(o.total)}</p>
                <span className={`inline-flex items-center justify-self-start text-xs font-medium px-2.5 py-1 rounded-full border ${STATUS_LABEL[o.status].chip}`}>
                  {STATUS_LABEL[o.status].text}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedId(o.id)}
                  className="text-xs text-brand-800 hover:underline cursor-pointer justify-self-start sm:justify-self-end"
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
            aria-label={`Order ${selected.id}`}
            className="bg-white rounded-2xl shadow-card max-w-xl w-full max-h-[90vh] overflow-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 border-b border-line flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs text-ink-muted">Order</p>
                <h2 className="font-display text-xl font-semibold text-ink break-all">#{selected.id}</h2>
                <p className="text-xs text-ink-muted mt-1">{formatDateLong(selected.createdAt)}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="text-ink-muted hover:text-ink cursor-pointer text-xs shrink-0"
              >
                Close ✕
              </button>
            </div>
            <div className="p-6 space-y-5">
              {source === "database" && (
                <div>
                  <label htmlFor="order-status" className="label">Status</label>
                  <select
                    id="order-status"
                    className="input cursor-pointer"
                    value={selected.status}
                    disabled={saving}
                    onChange={(e) => void saveStatus(selected.id, e.target.value as Order["status"])}
                  >
                    {Object.entries(STATUS_LABEL).map(([value, { text }]) => (
                      <option key={value} value={value}>{text}</option>
                    ))}
                  </select>
                  {saveError && <p role="alert" className="mt-1 text-xs text-red-800">{saveError}</p>}
                </div>
              )}

              <div>
                <p className="text-xs uppercase tracking-wider text-ink-muted">Customer</p>
                <p className="font-medium text-ink mt-1">{selected.customer.name}</p>
                <p className="text-sm text-ink-soft break-words">{selected.customer.email} · {selected.customer.phone}</p>
                <p className="text-sm text-ink-muted mt-1 break-words">
                  {selected.customer.address}, {selected.customer.city}, {selected.customer.state}
                </p>
                {selected.customer.notes && (
                  <p className="text-xs italic text-ink-muted mt-2 whitespace-pre-wrap break-words">"{selected.customer.notes}"</p>
                )}
                <p className="text-sm text-ink-soft mt-2">
                  Payment: {METHOD_LABEL[selected.paymentMethod]} · {selected.paymentStatus === "paid" ? "paid" : "not paid"}
                </p>
              </div>

              <div>
                <p className="text-xs uppercase tracking-wider text-ink-muted mb-2">Items</p>
                <ul className="divide-y divide-line border border-line rounded-xl">
                  {selected.items.map((i) => (
                    <li key={i.productId} className="flex justify-between gap-3 px-4 py-3 text-sm">
                      <span className="text-ink">{i.qty}× {i.name}</span>
                      <span className="font-medium text-brand-900">{formatNaira(i.price * i.qty)}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <dl className="text-sm space-y-1 border-t border-line pt-4">
                <div className="flex justify-between">
                  <dt className="text-ink-muted">Subtotal</dt>
                  <dd>{formatNaira(selected.subtotal)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-ink-muted">Delivery</dt>
                  <dd>{formatNaira(selected.deliveryFee)}</dd>
                </div>
                <div className="flex justify-between font-semibold text-base pt-2">
                  <dt>Total</dt>
                  <dd className="text-brand-900">{formatNaira(selected.total)}</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
