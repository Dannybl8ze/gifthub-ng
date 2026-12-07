import { NextResponse } from "next/server";
import { dbConfigured, logDbError } from "@/lib/db/client";
import { insertOrder } from "@/lib/db/orders";
import { clientIp, createLimiter, sameOrigin } from "@/lib/http";
import { buildOrder } from "@/lib/order-builder";
import { parseOrderInput } from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const tooMany = createLimiter({ windowMs: 60 * 60 * 1000, max: 10 });

/**
 * Places an order. `stored: true` means it is in the database and the team can see it;
 * `stored: false` means no database is connected yet, and the page tells the customer so.
 * If a database is connected but the write fails, this returns an error — never a false success.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "Not allowed." }, { status: 403 });

  const body = await req.json().catch(() => null);
  const parsed = parseOrderInput(body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  if (tooMany(clientIp(req))) {
    return NextResponse.json(
      { error: "Too many orders from this connection. Please wait a while or order on WhatsApp." },
      { status: 429, headers: { "Retry-After": "600" } }
    );
  }

  const order = buildOrder(parsed.value);
  if (!dbConfigured()) return NextResponse.json({ order, stored: false });

  try {
    await insertOrder(order);
  } catch (err) {
    logDbError("saving an order", err);
    return NextResponse.json(
      { error: "We couldn't save your order just now. Your cart is safe — please try again, or order on WhatsApp." },
      { status: 503 }
    );
  }
  return NextResponse.json({ order, stored: true }, { status: 201 });
}
