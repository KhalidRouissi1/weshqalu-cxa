import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createHmac } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSession, readSessionCookie, setSession } from "../lib/cxa/auth";

const originalEnv = { ...process.env };
before(() => {
  process.env.CXA_SESSION_SECRET = "bootstrap-test-secret";
  process.env.CXA_DEMO_MODE = "true";
});
after(() => { process.env = originalEnv; });
function signed(data: unknown) {
  const payload = Buffer.from(JSON.stringify(data)).toString("base64url");
  return `${payload}.${createHmac("sha256", process.env.CXA_SESSION_SECRET!).update(payload).digest("base64url")}`;
}
test("server bootstrap verifies the same signed session as API requests", () => {
  const response = NextResponse.json({ ok: true });
  const session = setSession(response, { role: "member", memberId: "member-a", demo: true });
  const token = response.cookies.get("cxa_session")!.value;
  assert.deepEqual(readSessionCookie(token), session);
  assert.deepEqual(getSession(new NextRequest("http://localhost/", {
    headers: { cookie: `cxa_session=${token}` },
  })), session);
});
test("missing, altered and expired cookies cannot bootstrap a signed-in screen", () => {
  assert.equal(readSessionCookie(undefined), null);
  assert.equal(readSessionCookie("malformed"), null);
  const token = signed({ role: "admin", demo: true, expires: Date.now() + 60000 });
  assert.equal(readSessionCookie(`${token}x`), null);
  assert.equal(readSessionCookie(`${token}.extra`), null);
  assert.equal(readSessionCookie(signed({ role: "admin", demo: true, expires: Date.now() - 1 })), null);
});
test("member identity and allowed role remain required during bootstrap", () => {
  assert.equal(readSessionCookie(signed({ role: "member", expires: Date.now() + 60000 })), null);
  assert.equal(readSessionCookie(signed({ role: "owner", expires: Date.now() + 60000 })), null);
});
test("disabling demo mode also rejects existing demo member cookies", () => {
  const token = signed({ role: "member", memberId: "member-demo", demo: true, expires: Date.now() + 60000 });
  process.env.CXA_DEMO_MODE = "false";
  assert.equal(readSessionCookie(token), null);
  process.env.CXA_DEMO_MODE = "true";
  assert.equal(readSessionCookie(token)?.memberId, "member-demo");
});
