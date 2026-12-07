import type { NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "./admin-session";

/**
 * The middleware only guards /admin pages. Every /api/admin data route must call this
 * itself, because those routes return customer names, phone numbers and addresses.
 */
export function isAdminRequest(req: NextRequest): Promise<boolean> {
  return verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value, process.env.ADMIN_SESSION_SECRET);
}
