import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import { GET, POST, PATCH } from "../app/api/cxa/[...path]/route";
import { readState, transaction } from "../lib/cxa/store";
import { ApplicationSummary } from "../domain/membership";

const original = { ...process.env };
let folder: string, member = "", admin = "", application: ApplicationSummary;
before(async () => {
  folder = await mkdtemp(path.join(tmpdir(), "membership-test-"));
  Object.assign(process.env, { CXA_DATA_FILE: path.join(folder, "state.json"), CXA_DATABASE_URL: "", CXA_DEMO_MODE: "true", CXA_OPENAI_API_KEY: "", CXA_GEMINI_API_KEY: "", CXA_AI_PROVIDER: "auto", CXA_ADMIN_PASSWORD: "test-admin", CXA_SESSION_SECRET: "isolated-journey-tests-session-signing-secret" });
});
after(async () => { process.env = original; await rm(folder, { recursive: true, force: true }); });
async function call(route: string, method = "GET", data?: unknown, cookie = "") {
  const multipart = data instanceof FormData;
  const request = new NextRequest(`http://localhost:3011/api/cxa/${route}`, {
    method, headers: { ...(cookie ? { cookie } : {}), ...(!multipart ? { "Content-Type": "application/json" } : {}) },
    ...(data !== undefined ? { body: multipart ? data : JSON.stringify(data) } : {}),
  });
  const response = await ({ GET, POST, PATCH } as Record<string, typeof GET>)[method](request, { params: Promise.resolve({ path: route.split("/") }) });
  return { status: response.status, data: response.headers.get("content-type")?.includes("application/json") ? await response.json() : await response.text(), cookie: response.headers.get("set-cookie")?.split(";")[0] || "" };
}
async function fields(options: { file?: string; kind?: string; number?: string; formId?: string } = {}) {
  const start = options.formId || (await call("journey/form-start", "POST", {}, member)).data.id;
  const form = new FormData();
  for (const [key, value] of Object.entries({ fullName: "طالب تجريبي", email: "student@example.test", plan: "student", kind: options.kind || "new", formId: start, membershipNumber: options.number || "" })) form.set(key, value);
  if (options.file !== "missing") form.set("document", new Blob([options.file || "%PDF-1.7\nDemo document"], { type: "application/pdf" }), "demo-proof.pdf");
  return form;
}
test("journey requires staff access and signed demo submissions", async () => {
  assert.equal((await call("journey/applications")).status, 401);
  assert.equal((await call("journey/form-start", "POST", {})).status, 401);
  member = (await call("session", "POST", { role: "member", demo: true })).cookie;
  admin = (await call("session", "POST", { role: "admin", password: "test-admin" })).cookie;
  assert.equal((await call("journey/applications", "GET", undefined, member)).status, 403);
});
test("invalid or missing document, email, and renewal number are rejected at the field", async () => {
  let result = await call("journey/applications", "POST", await fields({ file: "missing" }), member);
  assert.equal(result.status, 400); assert.equal(result.data.field, "document");
  result = await call("journey/applications", "POST", await fields({ file: "not actually a PDF" }), member);
  assert.equal(result.status, 400); assert.equal(result.data.field, "document");
  const form = await fields(); form.set("email", "invalid");
  result = await call("journey/applications", "POST", form, member);
  assert.equal(result.data.field, "email");
  result = await call("journey/applications", "POST", await fields({ kind: "renewal", number: "wrong-number" }), member);
  assert.equal(result.status, 400); assert.equal(result.data.field, "membershipNumber");
});
test("valid application persists document, returns a reference, and cannot submit the same form twice", async () => {
  const form = await fields(); const formId = String(form.get("formId"));
  const result = await call("journey/applications", "POST", form, member);
  assert.equal(result.status, 201); application = result.data;
  assert.match(application.reference, /^MEM-/); assert.equal(application.status, "received"); assert.equal("data" in application.document, false);
  assert.match((await readState()).applications[0].document.data, /^[A-Za-z0-9+/=]+$/);
  assert.equal((await call("journey/applications", "POST", await fields({ formId }), member)).status, 409);
});
test("tracking needs both credentials and never exposes attachment bytes; staff can download", async () => {
  const result = await call("journey/track", "POST", { reference: application.reference.toLowerCase(), email: "STUDENT@example.test" });
  assert.equal(result.status, 200); assert.equal(result.data.id, application.id); assert.equal(result.data.document.data, undefined);
  assert.equal((await call("journey/track", "POST", { reference: application.reference, email: "other@example.test" })).status, 404);
  assert.equal((await call(`journey/applications/${application.id}/document`)).status, 401);
  const file = await call(`journey/applications/${application.id}/document`, "GET", undefined, admin);
  assert.equal(file.status, 200); assert.match(file.data, /^%PDF-/);
});
test("only staff can advance the review; missing documents can be replaced with both credentials", async () => {
  assert.equal((await call(`journey/applications/${application.id}`, "PATCH", { status: "reviewing", note: "بدأت المراجعة" }, member)).status, 403);
  assert.equal((await call(`journey/applications/${application.id}`, "PATCH", { status: "active", note: "محاولة تخطي" }, admin)).status, 409);
  for (const status of ["reviewing", "missing_documents"]) assert.equal((await call(`journey/applications/${application.id}`, "PATCH", { status, note: "نحتاج إثبات قيد دراسي ساري" }, admin)).status, 200);
  const form = new FormData(); form.set("reference", application.reference); form.set("email", application.email); form.set("document", new Blob(["%PDF-1.7\nUpdated proof"]), "new-proof.pdf");
  const result = await call("journey/resubmit", "POST", form);
  assert.equal(result.status, 200); assert.equal(result.data.status, "reviewing"); assert.equal(result.data.document.name, "new-proof.pdf");
});
test("approval and simulated activation issue a number and one-year membership", async () => {
  for (const status of ["approved", "active"]) {
    const result = await call(`journey/applications/${application.id}`, "PATCH", { status, note: "تحديث تجريبي واضح للمتقدّم" }, admin);
    assert.equal(result.status, 200); application = result.data;
  }
  assert.ok(application.issuedMembershipNumber);
  assert.equal(new Date(application.expiresAt!).getUTCFullYear(), new Date(application.activatedAt!).getUTCFullYear() + 1);
  assert.equal((await call("journey/applications", "POST", await fields({ kind: "renewal", number: application.issuedMembershipNumber! }), member)).status, 201);
});
test("questions and helpfulness are saved, deduplicated by intent, and exposed only to staff", async () => {
  const first = await call("assistant", "POST", { text: "كم رسوم عضوية الطالب؟" }, member);
  assert.equal(first.status, 200); assert.ok(first.data.questionId); assert.match(first.data.answer.text, /١٠٠/);
  await call("assistant", "POST", { text: "وش رسوم العضوية المهنية؟" }, member);
  const gap = await call("assistant", "POST", { text: "هل أقدر أسترد رسوم العضوية؟" }, member);
  assert.equal(gap.data.answer.handoff, true); assert.equal(gap.data.answer.citations.length, 0);
  assert.equal((await call(`journey/questions/${first.data.questionId}/rating`, "POST", { helpful: false }, member)).status, 200);
  await call(`journey/questions/${first.data.questionId}/rating`, "POST", { helpful: true }, member);
  const report = (await call("journey/improvement", "GET", undefined, admin)).data;
  assert.equal(report.total, 3); assert.equal(report.rated, 1); assert.equal(report.helpful, 1);
  assert.equal(report.groups.find((g: { label: string }) => g.label === "رسوم العضوية").count, 2);
  assert.equal(report.gaps.length, 1); assert.equal(report.submitted, 2);
  assert.equal((await call("journey/improvement", "GET", undefined, member)).status, 403);
});
test("a newly approved refund policy answers future questions while preserving past answer text", async () => {
  await transaction(state => { state.knowledge.push({ id: "refund-test", title: "سياسة استرداد تجريبية", content: "الاسترداد في هذا الاختبار فقط متاح وفق مراجعة الفريق.", topics: ["membership_clarity"], approved: true, demo: true, url: null, updatedAt: new Date().toISOString() }); });
  const result = await call("assistant", "POST", { text: "هل أقدر أسترد الرسوم؟" }, member);
  assert.equal(result.data.answer.handoff, false); assert.equal(result.data.answer.citations[0].id, "refund-test");
  assert.equal((await readState()).questions.find(q => q.text === "هل أقدر أسترد رسوم العضوية؟")!.answer.handoff, true);
});
