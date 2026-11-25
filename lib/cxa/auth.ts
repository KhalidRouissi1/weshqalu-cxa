import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { Session } from "../../domain/types";

const globals = globalThis as unknown as {
  cxaSessionSecret?: string;
  cxaAttempts?: Map<string, { count: number; until: number }>;
};
const cookieName = "cxa_session";
function secret() {
  if (process.env.CXA_SESSION_SECRET) return process.env.CXA_SESSION_SECRET;
  if (process.env.NODE_ENV === "production")
    throw new Error("Set CXA_SESSION_SECRET before production use");
  return (globals.cxaSessionSecret ??= randomBytes(32).toString("hex"));
}
function signature(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}
export function safeEqual(a: string, b: string) {
  const left = Buffer.from(a),
    right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
export function getSession(request: NextRequest): Session | null {
  return readSessionCookie(request.cookies.get(cookieName)?.value);
}
export function readSessionCookie(token: string | undefined): Session | null {
  if (!token) return null;
  try {
    const [payload, sig, extra] = token.split(".");
    if (!payload || !sig || extra || !safeEqual(signature(payload), sig))
      return null;
    const session = JSON.parse(
      Buffer.from(payload, "base64url").toString(),
    ) as Session;
    if (
      !["admin", "member"].includes(session.role) ||
      session.expires <= Date.now()
    )
      return null;
    if (session.role === "member" && !session.memberId) return null;
    if (
      session.role === "member" &&
      session.demo &&
      process.env.CXA_DEMO_MODE === "false"
    )
      return null;
    return session;
  } catch {
    return null;
  }
}
export function setSession(
  response: NextResponse,
  data: Omit<Session, "expires">,
) {
  const session: Session = { ...data, expires: Date.now() + 8 * 3600000 };
  const payload = Buffer.from(JSON.stringify(session)).toString("base64url");
  response.cookies.set(cookieName, `${payload}.${signature(payload)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.CXA_SECURE_COOKIE === "true",
    path: "/",
    maxAge: 8 * 3600,
  });
  return session;
}
export function clearSession(response: NextResponse) {
  response.cookies.set(cookieName, "", { path: "/", maxAge: 0 });
}
export function checkOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  return (
    !origin ||
    origin === new URL(request.url).origin ||
    origin === process.env.CXA_PUBLIC_ORIGIN
  );
}
export function rateLimit(key: string, limit = 30) {
  globals.cxaAttempts ??= new Map();
  const now = Date.now();
  if (globals.cxaAttempts.size > 10000)
    for (const [id, entry] of globals.cxaAttempts)
      if (entry.until <= now) globals.cxaAttempts.delete(id);
  const entry = globals.cxaAttempts.get(key);
  if (!entry || entry.until <= now) {
    globals.cxaAttempts.set(key, { count: 1, until: now + 600000 });
    return true;
  }
  entry.count += 1;
  return entry.count <= limit;
}
