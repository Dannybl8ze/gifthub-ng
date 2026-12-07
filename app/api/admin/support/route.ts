import { NextResponse, type NextRequest } from "next/server";
import { isAdminRequest } from "@/lib/admin-guard";
import { dbConfigured, logDbError } from "@/lib/db/client";
import { listMessages, updateMessageStatus } from "@/lib/db/support";
import { sameOrigin } from "@/lib/http";
import type { SupportMessage } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STATUSES: SupportMessage["status"][] = ["new", "resolved"];
const noStore = { headers: { "Cache-Control": "no-store" } };
const unauthorised = () => NextResponse.json({ error: "Please sign in." }, { status: 401 });
const unavailable = () => NextResponse.json({ error: "The database couldn't be reached." }, { status: 503 });

export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) return unauthorised();
  if (!dbConfigured()) return NextResponse.json({ configured: false, messages: [] }, noStore);
  try {
    return NextResponse.json({ configured: true, messages: await listMessages() }, noStore);
  } catch (err) {
    logDbError("listing support messages", err);
    return unavailable();
  }
}

export async function PATCH(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  if (!(await isAdminRequest(req))) return unauthorised();
  const body = (await req.json().catch(() => null)) as { id?: unknown; status?: unknown } | null;
  if (typeof body?.id !== "string" || !STATUSES.includes(body.status as SupportMessage["status"])) {
    return NextResponse.json({ error: "Invalid update." }, { status: 400 });
  }
  if (!dbConfigured()) return NextResponse.json({ error: "No database is connected." }, { status: 409 });
  try {
    const found = await updateMessageStatus(body.id, body.status as SupportMessage["status"]);
    return found ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Message not found." }, { status: 404 });
  } catch (err) {
    logDbError("updating a support message", err);
    return unavailable();
  }
}
