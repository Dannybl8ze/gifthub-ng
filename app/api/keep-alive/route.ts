import { NextResponse } from "next/server";
import { dbConfigured, logDbError, query } from "@/lib/db/client";
import { clientIp, createLimiter } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const tooMany = createLimiter({ windowMs: 60 * 60 * 1000, max: 10 });

/**
 * Supabase pauses a free project after a week without activity, and a paused database can't
 * save orders. Vercel calls this once a day (vercel.json). It returns no data.
 */
export async function GET(req: Request) {
  if (tooMany(clientIp(req))) return NextResponse.json({ ok: false }, { status: 429 });
  if (!dbConfigured()) return NextResponse.json({ ok: true, database: "not connected" });

  try {
    await query("SELECT 1 FROM shop.orders LIMIT 1");
  } catch (err) {
    logDbError("the daily check", err);
    return NextResponse.json({ ok: false }, { status: 503 });
  }
  return NextResponse.json({ ok: true, database: "connected" });
}
