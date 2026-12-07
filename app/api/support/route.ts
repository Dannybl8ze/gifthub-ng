import { NextResponse } from "next/server";
import { dbConfigured, logDbError } from "@/lib/db/client";
import { insertMessage } from "@/lib/db/support";
import { clientIp, createLimiter, sameOrigin } from "@/lib/http";
import { buildSupportMessage } from "@/lib/order-builder";
import { parseSupportInput } from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const tooMany = createLimiter({ windowMs: 10 * 60 * 1000, max: 5 });

export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "Not allowed." }, { status: 403 });

  const body = await req.json().catch(() => null);
  const parsed = parseSupportInput(body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  if (tooMany(clientIp(req))) {
    return NextResponse.json(
      { error: "You've sent several messages already. Please wait a few minutes or use WhatsApp." },
      { status: 429, headers: { "Retry-After": "600" } }
    );
  }

  const message = buildSupportMessage(parsed.value);
  if (!dbConfigured()) return NextResponse.json({ message, stored: false });

  try {
    await insertMessage(message);
  } catch (err) {
    logDbError("saving a support message", err);
    return NextResponse.json(
      { error: "We couldn't send your message just now. Please try again, or use WhatsApp." },
      { status: 503 }
    );
  }
  return NextResponse.json({ message, stored: true }, { status: 201 });
}
