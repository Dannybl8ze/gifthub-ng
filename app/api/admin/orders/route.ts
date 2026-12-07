import { NextResponse, type NextRequest } from "next/server";
import { isAdminRequest } from "@/lib/admin-guard";
import { dbConfigured, logDbError } from "@/lib/db/client";
import { listOrders, updateOrderStatus } from "@/lib/db/orders";
import { sameOrigin } from "@/lib/http";
import type { Order } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STATUSES: Order["status"][] = ["pending", "confirmed", "fulfilled", "cancelled"];
const noStore = { headers: { "Cache-Control": "no-store" } };
const unauthorised = () => NextResponse.json({ error: "Please sign in." }, { status: 401 });
const unavailable = () => NextResponse.json({ error: "The database couldn't be reached." }, { status: 503 });

export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) return unauthorised();
  if (!dbConfigured()) return NextResponse.json({ configured: false, orders: [] }, noStore);
  try {
    return NextResponse.json({ configured: true, orders: await listOrders() }, noStore);
  } catch (err) {
    logDbError("listing orders", err);
    return unavailable();
  }
}

export async function PATCH(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  if (!(await isAdminRequest(req))) return unauthorised();
  const body = (await req.json().catch(() => null)) as { id?: unknown; status?: unknown } | null;
  if (typeof body?.id !== "string" || !STATUSES.includes(body.status as Order["status"])) {
    return NextResponse.json({ error: "Invalid update." }, { status: 400 });
  }
  if (!dbConfigured()) return NextResponse.json({ error: "No database is connected." }, { status: 409 });
  try {
    const found = await updateOrderStatus(body.id, body.status as Order["status"]);
    return found ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Order not found." }, { status: 404 });
  } catch (err) {
    logDbError("updating an order", err);
    return unavailable();
  }
}
