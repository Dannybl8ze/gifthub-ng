// Server only. Orders table (db/schema.sql).

import type { Order } from "@/lib/types";
import { query } from "./client";

interface OrderRow {
  id: string;
  created_at: Date;
  status: Order["status"];
  payment_method: Order["paymentMethod"];
  payment_status: NonNullable<Order["paymentStatus"]>;
  subtotal: number;
  delivery_fee: number;
  total: number;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  address: string;
  city: string;
  state: string;
  notes: string | null;
  items: string;
}

function toOrder(r: OrderRow): Order {
  return {
    id: r.id,
    createdAt: new Date(r.created_at).toISOString(),
    status: r.status,
    paymentMethod: r.payment_method,
    paymentStatus: r.payment_status,
    subtotal: r.subtotal,
    deliveryFee: r.delivery_fee,
    total: r.total,
    customer: {
      name: r.customer_name,
      email: r.customer_email,
      phone: r.customer_phone,
      address: r.address,
      city: r.city,
      state: r.state,
      notes: r.notes ?? undefined,
    },
    items: JSON.parse(r.items) as Order["items"],
  };
}

export async function insertOrder(o: Order): Promise<void> {
  await query(
    `INSERT INTO shop.orders (
       id, created_at, status, payment_method, payment_status, subtotal, delivery_fee, total,
       customer_name, customer_email, customer_phone, address, city, state, notes, items
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
    [
      o.id, o.createdAt, o.status, o.paymentMethod, o.paymentStatus ?? "unpaid", o.subtotal, o.deliveryFee, o.total,
      o.customer.name, o.customer.email, o.customer.phone, o.customer.address, o.customer.city, o.customer.state,
      o.customer.notes ?? null, JSON.stringify(o.items),
    ]
  );
}

export async function listOrders(limit = 200): Promise<Order[]> {
  const res = await query<OrderRow>("SELECT * FROM shop.orders ORDER BY created_at DESC LIMIT $1", [limit]);
  return res.rows.map(toOrder);
}

export async function updateOrderStatus(id: string, status: Order["status"]): Promise<boolean> {
  const res = await query("UPDATE shop.orders SET status = $2 WHERE id = $1", [id, status]);
  return (res.rowCount ?? 0) > 0;
}
