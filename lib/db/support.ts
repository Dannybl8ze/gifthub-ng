// Server only. Support messages table (db/schema.sql).

import type { SupportMessage } from "@/lib/types";
import { query } from "./client";

interface MessageRow {
  id: string;
  created_at: Date;
  name: string;
  email: string;
  topic: string;
  order_id: string | null;
  message: string;
  status: SupportMessage["status"];
}

export async function insertMessage(m: SupportMessage): Promise<void> {
  await query(
    `INSERT INTO shop.support_messages (id, created_at, name, email, topic, order_id, message, status)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [m.id, m.createdAt, m.name, m.email, m.topic, m.orderId ?? null, m.message, m.status]
  );
}

export async function listMessages(limit = 200): Promise<SupportMessage[]> {
  const res = await query<MessageRow>("SELECT * FROM shop.support_messages ORDER BY created_at DESC LIMIT $1", [limit]);
  return res.rows.map((r) => ({
    id: r.id,
    createdAt: new Date(r.created_at).toISOString(),
    name: r.name,
    email: r.email,
    topic: r.topic,
    orderId: r.order_id ?? undefined,
    message: r.message,
    status: r.status,
  }));
}

export async function updateMessageStatus(id: string, status: SupportMessage["status"]): Promise<boolean> {
  const res = await query("UPDATE shop.support_messages SET status = $2 WHERE id = $1", [id, status]);
  return (res.rowCount ?? 0) > 0;
}
