import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { api, send } from "../services/cxa/client";
const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; });

test("a disconnected service gives a usable error without replaying a write", async () => {
  let calls = 0;
  globalThis.fetch = async () => { calls++; throw new TypeError("Failed to fetch"); };
  await assert.rejects(api("assistant", send({ text: "كم رسوم الطالب؟" })), /الخدمة غير متاحة مؤقتًا/);
  assert.equal(calls, 1);
});
test("caller cancellation remains cancellation rather than a service failure", async () => {
  const controller = new AbortController();
  controller.abort();
  globalThis.fetch = async () => { throw controller.signal.reason; };
  await assert.rejects(api("feedback?page=2", { signal: controller.signal }), error => (error as Error).name === "AbortError");
});
test("a malformed success response is rejected instead of displaying an empty record", async () => {
  globalThis.fetch = async () => new Response("<html>service starting</html>", { status: 200 });
  await assert.rejects(api("track/CXA-DEMO-022"), /تعذر قراءة استجابة الخدمة/);
});
test("server authorization errors retain their explanation", async () => {
  globalThis.fetch = async () => Response.json({ error: "سجّل الدخول للمتابعة." }, { status: 401 });
  await assert.rejects(api("feedback?page=1"), /سجّل الدخول/);
});
test("a successful paginated response preserves page and record identity", async () => {
  const result = { items: [{ id: "second-page-request" }], page: 2, total: 11 };
  globalThis.fetch = async () => Response.json(result);
  assert.deepEqual(await api("feedback?page=2"), result);
});
