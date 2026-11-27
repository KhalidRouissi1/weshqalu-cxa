import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createHmac } from "node:crypto";
import { NextRequest } from "next/server";
import { GET, POST, PATCH, DELETE } from "../app/api/cxa/[...path]/route";
import { analyzeFeedback } from "../services/cxa/ai";
import { transaction } from "../lib/cxa/store";
import { Feedback, Knowledge } from "../domain/types";

let folder: string,
  memberCookie = "",
  adminCookie = "",
  liveCookie = "",
  otherCookie = "",
  record: Feedback;
const originalEnv = { ...process.env };
before(async () => {
  folder = await mkdtemp(path.join(tmpdir(), "cxa-test-"));
  process.env.CXA_DATA_FILE = path.join(folder, "state.json");
  process.env.CXA_DATABASE_URL = "";
  process.env.CXA_OPENAI_API_KEY = "";
  process.env.CXA_GEMINI_API_KEY = "";
  process.env.CXA_AI_PROVIDER = "auto";
  process.env.CXA_ADMIN_PASSWORD = "test-admin-secret";
  process.env.CXA_SESSION_SECRET = "test-session-secret-with-sufficient-length";
  process.env.CXA_MEMBER_AUTH_SECRET = "test-member-auth";
  process.env.CXA_WEBHOOK_SECRET = "test-webhook-secret";
  process.env.CXA_DEMO_MODE = "true";
  process.env.CXA_MEMBERSHIP_API_URL = "";
  process.env.CXA_HAMSA_VERSION_REF = "";
});
after(async () => {
  await rm(folder, { recursive: true, force: true });
  process.env = originalEnv;
});
async function request(
  route: string,
  method = "GET",
  body?: unknown,
  cookie = "",
  headers: Record<string, string> = {},
) {
  const [pathname] = route.split("?");
  const req = new NextRequest(`http://localhost:3011/api/cxa/${route}`, {
    method,
    headers: {
      ...(cookie ? { cookie } : {}),
      ...headers,
      "Content-Type": "application/json",
    },
    ...(body !== undefined
      ? { body: typeof body === "string" ? body : JSON.stringify(body) }
      : {}),
  });
  const handler = ({ GET, POST, PATCH, DELETE } as Record<string, typeof GET>)[
    method
  ];
  const response = await handler(req, {
    params: Promise.resolve({ path: pathname.split("/") }),
  });
  return {
    status: response.status,
    data: response.headers.get("content-type")?.includes("application/pdf")
      ? { pdfBytes: new Uint8Array(await response.arrayBuffer()) }
      : await response.json(),
    cookie: response.headers.get("set-cookie")?.split(";")[0] || "",
    headers: response.headers,
  };
}
function assertion(memberId: string) {
  const payload = Buffer.from(
    JSON.stringify({
      memberId,
      name: "عضو اختبار فعلي",
      expiresAt: Date.now() + 120000,
    }),
  ).toString("base64url");
  return `${payload}.${createHmac("sha256", process.env.CXA_MEMBER_AUTH_SECRET!).update(payload).digest("base64url")}`;
}
test("unauthenticated dashboard, report, tracking, and feedback reads are blocked", async () => {
  for (const route of ["dashboard", "report", "feedback", "track/CXA-DEMO-001"])
    assert.equal((await request(route)).status, 401);
});
test("prototype admin entry needs no password and cookies are HTTP-only", async () => {
  const result = await request("session", "POST", {
    role: "admin",
  });
  assert.equal(result.status, 200);
  adminCookie = result.cookie;
  assert.match(result.headers.get("set-cookie")!, /HttpOnly/i);
});
test("non-demo admin entry still requires the configured password", async () => {
  process.env.CXA_DEMO_MODE = "false";
  try {
    assert.equal((await request("session", "POST", { role: "admin" })).status, 401);
    assert.equal((await request("session", "POST", { role: "admin", password: "wrong" })).status, 401);
    assert.equal((await request("session", "POST", { role: "admin", password: "test-admin-secret" })).status, 200);
  } finally { process.env.CXA_DEMO_MODE = "true"; }
});
test("demo member session works but cannot read admin resources", async () => {
  const result = await request("session", "POST", {
    role: "member",
    demo: true,
  });
  memberCookie = result.cookie;
  assert.equal(result.status, 200);
  assert.equal(result.data.session.role, "member");
  assert.equal(result.data.session.memberId, "member-demo");
  assert.equal(result.data.demoEnabled, true);
  assert.deepEqual(result.data.session, (await request("session", "GET", undefined, memberCookie)).data.session);
  for (const route of ["dashboard", "report", "problems/any/evidence"])
    assert.equal(
      (await request(route, "GET", undefined, memberCookie)).status,
      403,
    );
});
test("the main example completes classification, guidance, persistence, and tracking", async () => {
  const result = await request(
    "feedback",
    "POST",
    {
      text: "سجلت في الجمعية، لكن ما عرفت الفرق بين أنواع العضويات، ولا أعرف متى يتم تفعيل عضويتي",
      service: "membership",
    },
    memberCookie,
  );
  assert.equal(result.status, 201);
  record = result.data;
  assert.deepEqual([...record.analysis.topics].sort(), [
    "activation",
    "membership_clarity",
  ]);
  assert.equal(record.answer.handoff, true);
  assert.ok(record.answer.citations.length);
  assert.equal(
    (await request(`track/${record.reference}`, "GET", undefined, memberCookie))
      .data.id,
    record.id,
  );
});
test("survey validation and update prevent duplicate response inflation", async () => {
  assert.equal(
    (
      await request(
        "surveys",
        "POST",
        { feedbackId: record.id, score: 6 },
        memberCookie,
      )
    ).status,
    400,
  );
  const first = await request(
    "surveys",
    "POST",
    { feedbackId: record.id, score: 4 },
    memberCookie,
  );
  const second = await request(
    "surveys",
    "POST",
    { feedbackId: record.id, score: 5 },
    memberCookie,
  );
  assert.equal(first.data.id, second.data.id);
  assert.equal(
    (await request("dashboard", "GET", undefined, adminCookie)).data.metrics
      .surveyCount,
    16,
  );
});
test("member cannot change processing status or recommendations", async () => {
  assert.equal(
    (
      await request(
        `feedback/${record.id}`,
        "PATCH",
        { status: "resolved" },
        memberCookie,
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await request(
        "recommendations/anything",
        "PATCH",
        { status: "approved" },
        memberCookie,
      )
    ).status,
    403,
  );
});
test("admin lifecycle updates are recorded and unsafe transitions rejected", async () => {
  assert.equal(
    (
      await request(
        `feedback/${record.id}`,
        "PATCH",
        { status: "closed" },
        adminCookie,
      )
    ).status,
    409,
  );
  assert.equal(
    (
      await request(
        `feedback/${record.id}`,
        "PATCH",
        { status: "assigned" },
        adminCookie,
      )
    ).status,
    200,
  );
  const tracked = (
    await request(`track/${record.reference}`, "GET", undefined, memberCookie)
  ).data;
  assert.equal(tracked.history.at(-1).status, "assigned");
});
test("membership reads use the mock and never invent a live status", async () => {
  const result = await request("membership", "GET", undefined, memberCookie);
  assert.equal(result.status, 200);
  assert.equal(result.data.source, "mock");
  assert.equal(result.data.demo, true);
});
test("filtering, paging, report export, and invalid filters have consistent contracts", async () => {
  const dashboard = (await request("dashboard", "GET", undefined, adminCookie))
    .data;
  const inbox = (
    await request("feedback?page=1", "GET", undefined, adminCookie)
  ).data;
  assert.equal(dashboard.metrics.total, inbox.total);
  assert.equal(inbox.items.length, 10);
  const report = await request(
    "report?service=events",
    "GET",
    undefined,
    adminCookie,
  );
  assert.match(report.headers.get("content-disposition")!, /attachment/);
  assert.equal(report.data.metrics.total, 6);
  for (const route of [
    "dashboard?service=invalid",
    "feedback?page=-1",
    "dashboard?from=invalid",
    "dashboard?from=2026-02-30",
    "dashboard?service=toString",
    "dashboard?from=2026-11-01&to=2026-01-01",
  ])
    assert.equal(
      (await request(route, "GET", undefined, adminCookie)).status,
      400,
    );
});
test("member pagination visits every distinct request and tracking returns the requested card", async () => {
  const first = await request("feedback?page=1", "GET", undefined, memberCookie);
  assert.equal(first.status, 200);
  const ids = new Set<string>();
  for (let page = 1; page <= Math.ceil(first.data.total / 10); page++) {
    const result = await request(`feedback?page=${page}`, "GET", undefined, memberCookie);
    assert.equal(result.status, 200);
    assert.equal(result.data.page, page);
    assert.ok(result.data.items.length > 0 && result.data.items.length <= 10);
    for (const item of result.data.items) {
      assert.equal(ids.has(item.id), false);
      ids.add(item.id);
    }
  }
  assert.equal(ids.size, first.data.total);
  const tracked = await request("track/CXA-DEMO-022", "GET", undefined, memberCookie);
  assert.equal(tracked.status, 200);
  assert.equal(tracked.data.reference, "CXA-DEMO-022");
  assert.ok(ids.has(tracked.data.id));
});
test("knowledge approval separates demo and live and rejects unsafe source URLs", async () => {
  const source: Partial<Knowledge> = {
    title: "مصدر فعلي للاختبار",
    content: "إجراءات العضوية الموثقة ضمن هذا الاختبار فقط.",
    topics: ["membership_clarity"],
    demo: false,
    approved: true,
  };
  assert.equal(
    (await request("knowledge", "POST", source, adminCookie)).status,
    400,
  );
  assert.equal(
    (
      await request(
        "knowledge",
        "POST",
        { ...source, url: "javascript:alert(1)" },
        adminCookie,
      )
    ).status,
    400,
  );
  const result = await request(
    "knowledge",
    "POST",
    { ...source, url: "https://example.org/membership" },
    adminCookie,
  );
  assert.equal(result.status, 201);
  assert.equal(
    (
      await request(
        `knowledge/${result.data.id}`,
        "GET",
        undefined,
        memberCookie,
      )
    ).status,
    404,
  );
});
test("signed member identity establishes ownership; another member cannot track or rate", async () => {
  liveCookie = (
    await request("session", "POST", {
      role: "member",
      assertion: assertion("live-member-a"),
    })
  ).cookie;
  otherCookie = (
    await request("session", "POST", {
      role: "member",
      assertion: assertion("live-member-b"),
    })
  ).cookie;
  assert.ok(liveCookie);
  assert.ok(otherCookie);
  const first = await request(
    "feedback",
    "POST",
    { text: "أحتاج مساعدة في تجديد العضوية", service: "membership" },
    liveCookie,
  );
  assert.equal(first.status, 201);
  assert.equal(first.data.demo, false);
  assert.equal(
    (
      await request(
        `track/${first.data.reference}`,
        "GET",
        undefined,
        otherCookie,
      )
    ).status,
    404,
  );
  assert.equal(
    (
      await request(
        "surveys",
        "POST",
        { feedbackId: first.data.id, score: 5 },
        otherCookie,
      )
    ).status,
    404,
  );
  assert.equal(
    (await request("membership", "GET", undefined, liveCookie)).data.status,
    null,
  );
});
test("forged session cookies and external form submissions are rejected", async () => {
  assert.equal(
    (await request("feedback", "GET", undefined, memberCookie + "tampered"))
      .status,
    401,
  );
  assert.equal(
    (
      await request(
        "feedback",
        "POST",
        { text: "اختبار مصدر خارجي", service: "support" },
        memberCookie,
        { origin: "https://evil.example" },
      )
    ).status,
    403,
  );
});
test("signed integration event retries are idempotent including concurrent deliveries", async () => {
  const raw = JSON.stringify({
    eventId: "integration-1",
    memberId: "live-member-a",
    service: "events",
    text: "لم يصلني تأكيد التسجيل في الفعالية",
  });
  const timestamp = String(Date.now()),
    signature = createHmac("sha256", process.env.CXA_WEBHOOK_SECRET!)
      .update(`${timestamp}.${raw}`)
      .digest("hex");
  assert.equal((await request("integration/events", "POST", raw)).status, 401);
  const headers = {
    "x-cxa-timestamp": timestamp,
    "x-cxa-signature": signature,
  };
  const responses = await Promise.all([
    request("integration/events", "POST", raw, "", headers),
    request("integration/events", "POST", raw, "", headers),
  ]);
  assert.equal(responses[0].data.feedbackId, responses[1].data.feedbackId);
  assert.ok(responses.some((r) => r.data.duplicate));
  assert.equal(
    await transaction(
      (s) =>
        s.integrationEvents.filter((e) => e.externalId === "integration-1")
          .length,
      false,
    ),
    1,
  );
});
test("recommendations cannot skip approval or mark a premature impact result", async () => {
  const dashboard = (await request("dashboard", "GET", undefined, adminCookie))
    .data;
  const rec = dashboard.recommendations.find(
    (r: { status: string }) => r.status === "proposed",
  );
  assert.ok(rec);
  assert.equal(
    (
      await request(
        `recommendations/${rec.id}`,
        "PATCH",
        { status: "monitoring" },
        adminCookie,
      )
    ).status,
    409,
  );
  for (const status of ["approved", "in_progress", "implemented", "monitoring"])
    assert.equal(
      (
        await request(
          `recommendations/${rec.id}`,
          "PATCH",
          { status },
          adminCookie,
        )
      ).status,
      200,
    );
  const updated = (
    await request("dashboard", "GET", undefined, adminCookie)
  ).data.recommendations.find((r: { id: string }) => r.id === rec.id);
  assert.equal(updated.impact.complete, false);
  assert.equal(updated.impact.changePoints, null);
});
test("provider failure falls back transparently and preserves the observation", async () => {
  const originalFetch = globalThis.fetch;
  process.env.CXA_OPENAI_API_KEY = "test-only-not-real";
  globalThis.fetch = async () => {
    throw new Error("Provider unavailable");
  };
  try {
    assert.equal(
      (await analyzeFeedback("أحتاج تجديد العضوية")).method,
      "rules",
    );
  } finally {
    globalThis.fetch = originalFetch;
    process.env.CXA_OPENAI_API_KEY = "";
  }
});
test("valid structured provider responses are marked AI, invalid enums fall back", async () => {
  const originalFetch = globalThis.fetch;
  process.env.CXA_OPENAI_API_KEY = "test-only-not-real";
  const analysis = {
    topics: ["activation"],
    stage: "activation",
    kind: "inquiry",
    sentiment: "neutral",
    priority: "normal",
    summary: "استفسار عن التفعيل",
  };
  try {
    globalThis.fetch = async () =>
      Response.json({
        status: "completed",
        output_text: JSON.stringify(analysis),
      });
    assert.equal((await analyzeFeedback("متى يتم تفعيل عضويتي؟")).method, "ai");
    globalThis.fetch = async () =>
      Response.json({
        status: "completed",
        output_text: JSON.stringify({ ...analysis, topics: ["toString"] }),
      });
    assert.equal(
      (await analyzeFeedback("متى يتم تفعيل عضويتي؟")).method,
      "rules",
    );
  } finally {
    globalThis.fetch = originalFetch;
    process.env.CXA_OPENAI_API_KEY = "";
  }
});
test("AI recommendation drafts persist provenance and retain the approval requirement", async () => {
  const originalFetch = globalThis.fetch;
  process.env.CXA_OPENAI_API_KEY = "test-only-not-real";
  const dashboard = (await request("dashboard", "GET", undefined, adminCookie))
    .data;
  const rec = dashboard.recommendations.find(
    (r: { status: string }) => r.status === "proposed",
  );
  assert.ok(rec);
  let sentEvidence = false;
  try {
    globalThis.fetch = async (_url, options) => {
      const input = JSON.parse(String(options?.body));
      sentEvidence = JSON.parse(input.input[1].content).length >= 2;
      return Response.json({
        status: "completed",
        output_text: JSON.stringify({
          action: "تحسين شرح الخطوات بعد مراجعة الملاحظات",
          hypothesis: "قد تكون التعليمات غير واضحة؛ تحتاج تحققًا",
        }),
      });
    };
    const generated = await request(
      "recommendations/generate",
      "POST",
      { id: rec.id },
      adminCookie,
    );
    assert.equal(generated.status, 200);
    assert.equal(sentEvidence, true);
    const saved = (
      await request("dashboard", "GET", undefined, adminCookie)
    ).data.recommendations.find((r: { id: string }) => r.id === rec.id);
    assert.equal(saved.method, "ai");
    assert.equal(saved.status, "proposed");
    assert.ok(saved.generatedAt);
    assert.ok(saved.sourceIds.length >= 2);
  } finally {
    globalThis.fetch = originalFetch;
    process.env.CXA_OPENAI_API_KEY = "";
  }
});
test("demo reset preserves real members, observations, and integration events", async () => {
  const before = await transaction(
    (s) => s.feedback.filter((f) => !f.demo).map((f) => f.id),
    false,
  );
  assert.ok(before.length > 0);
  assert.equal(
    (await request("demo/reset", "POST", {}, adminCookie)).status,
    200,
  );
  const after = await transaction(
    (s) => ({
      live: s.feedback.filter((f) => !f.demo).map((f) => f.id),
      demo: s.feedback.filter((f) => f.demo).length,
      events: s.integrationEvents.length,
    }),
    false,
  );
  assert.deepEqual(after.live, before);
  assert.equal(after.demo, 30);
  assert.equal(after.events, 1);
});
test("disabled demo mode cannot create public member sessions", async () => {
  process.env.CXA_DEMO_MODE = "false";
  assert.equal(
    (await request("session", "POST", { role: "member", demo: true })).status,
    403,
  );
  process.env.CXA_DEMO_MODE = "true";
});

test("assistant answers and contextual follow-ups never create tickets or surveys", async () => {
  const before = await transaction(
    (s) => ({ feedback: s.feedback.length, surveys: s.surveys.length }),
    false,
  );
  const answer = await request(
    "assistant",
    "POST",
    { text: "ما الفرق بين أنواع العضويات؟" },
    memberCookie,
  );
  assert.equal(answer.status, 200);
  assert.ok(answer.data.answer.citations.length);
  assert.equal(answer.data.reference, undefined);
  const followup = await request(
    "assistant",
    "POST",
    { text: "ومتى يتم التفعيل؟", context: "ما الفرق بين أنواع العضويات؟" },
    memberCookie,
  );
  assert.equal(followup.status, 200);
  assert.ok(followup.data.analysis.topics.includes("activation"));
  assert.ok(followup.data.analysis.topics.includes("membership_clarity"));
  assert.match(followup.data.answer.text, /موعد تفعيل موثق/);
  assert.deepEqual(
    await transaction(
      (s) => ({ feedback: s.feedback.length, surveys: s.surveys.length }),
      false,
    ),
    before,
  );
});
test("assistant rejects invalid context and access without a member session", async () => {
  assert.equal(
    (await request("assistant", "POST", { text: "العضويات" })).status,
    401,
  );
  assert.equal(
    (await request("assistant", "POST", { text: "العضويات" }, adminCookie))
      .status,
    403,
  );
  assert.equal(
    (
      await request(
        "assistant",
        "POST",
        { text: "العضويات", context: ["invalid"] },
        memberCookie,
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await request(
        "assistant",
        "POST",
        { text: "العضويات", context: "a".repeat(5001) },
        memberCookie,
      )
    ).status,
    400,
  );
});
test("explicit feedback infers the service and retains the conversation for follow-up", async () => {
  const text =
    "العضو: لم يصلني تأكيد التسجيل في الفعالية\nالمساعد: يمكنك طلب متابعة من الفريق";
  const result = await request(
    "feedback",
    "POST",
    { text: "لم يصلني تأكيد التسجيل في الفعالية", context: text },
    memberCookie,
  );
  assert.equal(result.status, 201);
  assert.equal(result.data.service, "events");
  assert.equal(result.data.text, "لم يصلني تأكيد التسجيل في الفعالية");
  assert.equal(result.data.context, text);
  const tracked = await request(
    `track/${result.data.reference}`,
    "GET",
    undefined,
    memberCookie,
  );
  assert.equal(tracked.data.id, result.data.id);
  assert.equal(
    (
      await request(
        "feedback",
        "POST",
        { text, service: "invalid" },
        memberCookie,
      )
    ).status,
    400,
  );
});
test("case assignment and member-visible updates persist even without a status change", async () => {
  const created = await request(
    "feedback",
    "POST",
    { text: "تأخر تفعيل عضويتي، أحتاج متابعة" },
    memberCookie,
  );
  const assigned = await request(
    `feedback/${created.data.id}`,
    "PATCH",
    {
      status: "assigned",
      owner: "فريق العضويات",
      note: "استلم فريق العضويات طلبك للمراجعة.",
    },
    adminCookie,
  );
  assert.equal(assigned.status, 200);
  assert.equal(assigned.data.owner, "فريق العضويات");
  const updated = await request(
    `feedback/${created.data.id}`,
    "PATCH",
    { status: "assigned", note: "نراجع تفاصيل التسجيل وسنحدّث الطلب هنا." },
    adminCookie,
  );
  assert.equal(updated.data.history.length, assigned.data.history.length + 1);
  const tracked = await request(
    `track/${created.data.reference}`,
    "GET",
    undefined,
    memberCookie,
  );
  assert.equal(
    tracked.data.history.at(-1).note,
    "نراجع تفاصيل التسجيل وسنحدّث الطلب هنا.",
  );
});
test("daily queue uses the active filters and excludes resolved cases", async () => {
  const dashboard = await request(
    "dashboard?service=events&dataset=demo",
    "GET",
    undefined,
    adminCookie,
  );
  assert.equal(dashboard.status, 200);
  assert.ok(dashboard.data.queue.length);
  for (const item of dashboard.data.queue) {
    assert.equal(item.service, "events");
    assert.equal(item.demo, true);
    assert.ok(!["resolved", "closed"].includes(item.status));
  }
  const empty = await request(
    "dashboard?dataset=live&from=2099-01-01",
    "GET",
    undefined,
    adminCookie,
  );
  assert.deepEqual(empty.data.queue, []);
});

test("voice configuration and call tokens require a member session and configured credentials", async () => {
  process.env.CXA_HAMSA_API_KEY = "";
  process.env.CXA_HAMSA_AGENT_ID = "";
  assert.equal((await request("voice/config")).status, 401);
  assert.equal((await request("voice/call-token", "POST")).status, 401);
  assert.equal((await request("voice/config", "GET", undefined, adminCookie)).status, 403);
  assert.equal((await request("voice/call-token", "POST", undefined, adminCookie)).status, 403);
  const config = await request("voice/config", "GET", undefined, memberCookie);
  assert.equal(config.data.enabled, false);
  assert.equal(config.data.agentId, undefined);
  assert.equal((await request("voice/call-token", "POST", undefined, memberCookie)).status, 503);
});
test("voice config exposes only the selected agent and approved member context", async () => {
  process.env.CXA_HAMSA_API_KEY = "private-test-voice-key";
  process.env.CXA_HAMSA_AGENT_ID = "configured-member-agent";
  const result = await request("voice/config", "GET", undefined, memberCookie);
  assert.equal(result.status, 200);
  assert.equal(result.data.enabled, true);
  assert.equal(result.data.agentId, "configured-member-agent");
  const context = JSON.parse(result.data.params.member_context);
  assert.equal(context.demo, true);
  assert.equal(context.membership.demo, true);
  assert.ok(context.knowledge.length);
  assert.ok(!JSON.stringify(result.data).includes("private-test-voice-key"));
  assert.equal(result.data.transport, "server_proxy");
  assert.equal(result.headers.get("cache-control"), "no-store");
});
test("call tokens use server-owned agent and caller identity and never expose the secret", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async (url, init) => {
    calls++;
    assert.equal(String(url), "https://api.tryhamsa.com/v1/voice-agents/call-token");
    const headers = init!.headers as Record<string, string>;
    assert.equal(headers.Authorization, "Token private-test-voice-key");
    assert.equal(headers.Origin, undefined);
    assert.equal(init!.cache, "no-store");
    assert.deepEqual(JSON.parse(String(init!.body)), {
      voiceAgentId: "configured-member-agent", callerKey: "member-demo",
    });
    return Response.json({ success: true, data: {
      callToken: "ct_single-use-test-token", apiKey: "never-return-this", resolved: { private: true },
    } }, { status: 201 });
  };
  try {
    const result = await request("voice/call-token", "POST", {
      voiceAgentId: "attacker-agent", callerKey: "another-member", projectId: "another-project",
      versionRef: "draft", environmentId: "attacker-environment",
    }, memberCookie);
    assert.equal(calls, 1);
    assert.equal(result.status, 200);
    assert.deepEqual(result.data, { callToken: "ct_single-use-test-token" });
    assert.equal(result.headers.get("cache-control"), "no-store");
    assert.equal((await request("voice/call-token", "GET", undefined, memberCookie)).status, 404);
    assert.equal((await request("voice/v1/voice-agents/room/destroy", "DELETE", {}, memberCookie)).status, 403);
    assert.equal(calls, 1);
  } finally { globalThis.fetch = originalFetch; }
});
test("a server-pinned Hamsa draft cannot be overridden by the caller", async () => {
  const originalFetch = globalThis.fetch;
  process.env.CXA_HAMSA_VERSION_REF = "draft:configured-draft";
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(String(init!.body));
    assert.equal(body.versionRef, "draft:configured-draft");
    assert.equal(body.environmentId, undefined);
    return Response.json({ data: { callToken: "ct_pinned" } });
  };
  try { assert.equal((await request("voice/call-token", "POST", { versionRef: "other", environmentId: "other" }, memberCookie)).status, 200); }
  finally { globalThis.fetch = originalFetch; process.env.CXA_HAMSA_VERSION_REF = ""; }
});
test("voice token requests reject cross-origin calls before contacting Hamsa", async () => {
  const result = await request("voice/call-token", "POST", {}, memberCookie, { origin: "https://attacker.example" });
  assert.equal(result.status, 403);
});
test("voice token errors are actionable and never return provider secrets or malformed tokens", async () => {
  const originalFetch = globalThis.fetch;
  try {
    for (const status of [401, 403, 429, 500]) {
      globalThis.fetch = async () => new Response("private provider details", { status });
      const result = await request("voice/call-token", "POST", undefined, memberCookie);
      assert.equal(result.status, 502);
      assert.ok(!JSON.stringify(result.data).includes("private"));
      assert.match(result.data.error, status === 401 || status === 403 ? /صلاحية/ : /أعد المحاولة/);
    }
    for (const data of [{}, { callToken: "sk_never-expose-a-secret" }]) {
      globalThis.fetch = async () => Response.json({ success: true, data });
      const result = await request("voice/call-token", "POST", undefined, memberCookie);
      assert.equal(result.status, 502);
      assert.ok(!JSON.stringify(result.data).includes("sk_"));
    }
    globalThis.fetch = async () => { throw new Error("private network details"); };
    assert.equal((await request("voice/call-token", "POST", undefined, memberCookie)).status, 502);
  } finally { globalThis.fetch = originalFetch; }
});
test("voice reconnects are not blocked by an app call-count cap", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls++; return Response.json({ data: { callToken: "ct_limited" } }); };
  try {
    for (let i = 0; i < 12; i++) await request("voice/call-token", "POST", undefined, memberCookie);
    const before = calls;
    assert.equal((await request("voice/call-token", "POST", undefined, memberCookie)).status, 200);
    assert.equal(calls, before + 1);
    assert.equal((await request("voice/call-token", "POST", undefined, otherCookie)).status, 200);
  } finally { globalThis.fetch = originalFetch; }
});

let restoredRecord: Feedback;
test("structured submissions retain contact/location and automatically create a persistent task", async () => {
  const result = await request(
    "feedback",
    "POST",
    {
      text: "لم يصلني تأكيد تسجيل الفعالية",
      service: "events",
      details: {
        fullName: "عضو تجربة",
        phone: "0500000000",
        city: "تبوك",
        district: "منطقة تبوك",
        neighborhood: "موقع تجريبي",
      },
    },
    memberCookie,
  );
  assert.equal(result.status, 201);
  restoredRecord = result.data;
  assert.equal(restoredRecord.details!.city, "تبوك");
  const tasks = await request("tasks", "GET", undefined, adminCookie);
  const task = tasks.data.find(
    (t: { feedbackId: string }) => t.feedbackId === restoredRecord.id,
  );
  assert.ok(task);
  assert.equal(task.status, "pending");
  assert.equal(task.service, "events");
  assert.equal(
    (await request("tasks", "GET", undefined, memberCookie)).status,
    403,
  );
  assert.equal(
    (
      await request(
        "feedback",
        "POST",
        { text: "وصف تجريبي للمشكلة", details: { phone: "not-a-phone" } },
        memberCookie,
      )
    ).status,
    400,
  );
});
test("restored task creation and editing retain ownership, deadlines, priority and completion", async () => {
  assert.equal(
    (
      await request(
        "tasks",
        "POST",
        { title: "مهمة اختبار", service: "events", demo: true },
        memberCookie,
      )
    ).status,
    403,
  );
  const created = await request(
    "tasks",
    "POST",
    {
      title: "مراجعة رسائل تأكيد الفعاليات",
      description: "اختبار مستقل",
      service: "events",
      demo: true,
      priority: "high",
      owner: "فريق الفعاليات",
      dueAt: "2026-11-01T12:00:00.000Z",
    },
    adminCookie,
  );
  assert.equal(created.status, 201);
  const updated = await request(
    `tasks/${created.data.id}`,
    "PATCH",
    {
      status: "completed",
      owner: "مسؤول الاختبار",
      priority: "dangerous",
      dueAt: null,
    },
    adminCookie,
  );
  assert.equal(updated.status, 200);
  assert.equal(updated.data.owner, "مسؤول الاختبار");
  assert.ok(updated.data.completedAt);
  assert.equal(updated.data.dueAt, null);
  assert.equal(
    (
      await request(
        `tasks/${created.data.id}`,
        "PATCH",
        { status: "made-up" },
        adminCookie,
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await request(
        `tasks/${created.data.id}`,
        "PATCH",
        { dueAt: "invalid" },
        adminCookie,
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await request(
        `tasks/${created.data.id}`,
        "DELETE",
        undefined,
        adminCookie,
      )
    ).status,
    200,
  );
  const active = await request("tasks", "GET", undefined, adminCookie);
  assert.ok(!active.data.some((t: { id: string }) => t.id === created.data.id));
  const archived = await request(
    "tasks?taskArchive=archived",
    "GET",
    undefined,
    adminCookie,
  );
  assert.ok(
    archived.data.some((t: { id: string }) => t.id === created.data.id),
  );
  assert.equal(
    (
      await request(
        `tasks/${created.data.id}`,
        "PATCH",
        { archived: false },
        adminCookie,
      )
    ).status,
    200,
  );
});
test("case assignment, urgency, deadline and resolution synchronize its linked task", async () => {
  const result = await request(
    `feedback/${restoredRecord.id}`,
    "PATCH",
    {
      status: "assigned",
      owner: "فريق التجربة",
      urgency: "high",
      dueAt: "2020-01-01T12:00:00.000Z",
    },
    adminCookie,
  );
  assert.equal(result.status, 200);
  const tasks = await request("tasks", "GET", undefined, adminCookie);
  const linked = tasks.data.find(
    (t: { feedbackId: string }) => t.feedbackId === restoredRecord.id,
  );
  assert.equal(linked.owner, "فريق التجربة");
  assert.equal(linked.priority, "high");
  assert.equal(linked.status, "in_progress");
  assert.ok(linked.dueAt);
  const overdue = await request(
    "feedback?priority=high&overdue=true&city=تبوك",
    "GET",
    undefined,
    adminCookie,
  );
  assert.ok(
    overdue.data.items.some((f: Feedback) => f.id === restoredRecord.id),
  );
  assert.equal(
    (
      await request(
        `feedback/${restoredRecord.id}`,
        "PATCH",
        { status: "resolved" },
        adminCookie,
      )
    ).status,
    200,
  );
  const completed = await request(
    "tasks?taskStatus=completed",
    "GET",
    undefined,
    adminCookie,
  );
  assert.ok(
    completed.data.some(
      (t: { feedbackId: string }) => t.feedbackId === restoredRecord.id,
    ),
  );
});
test("archiving feedback removes it from active analytics and work without deleting its history", async () => {
  const before = await request("dashboard", "GET", undefined, adminCookie);
  assert.equal(
    (
      await request(
        `feedback/${restoredRecord.id}`,
        "DELETE",
        undefined,
        memberCookie,
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await request(
        `feedback/${restoredRecord.id}`,
        "DELETE",
        undefined,
        adminCookie,
      )
    ).status,
    200,
  );
  const after = await request("dashboard", "GET", undefined, adminCookie);
  assert.equal(after.data.metrics.total, before.data.metrics.total - 1);
  assert.ok(
    !after.data.tasks.some(
      (t: { feedbackId: string }) => t.feedbackId === restoredRecord.id,
    ),
  );
  const archived = await request(
    "feedback?archive=archived",
    "GET",
    undefined,
    adminCookie,
  );
  assert.ok(
    archived.data.items.some((f: Feedback) => f.id === restoredRecord.id),
  );
  const tracked = await request(
    `track/${restoredRecord.reference}`,
    "GET",
    undefined,
    memberCookie,
  );
  assert.ok(tracked.data.history.length >= restoredRecord.history.length);
  assert.equal(
    (
      await request(
        `feedback/${restoredRecord.id}`,
        "PATCH",
        { status: "resolved", archived: false },
        adminCookie,
      )
    ).status,
    200,
  );
  const restored = await request("dashboard", "GET", undefined, adminCookie);
  assert.equal(restored.data.metrics.total, before.data.metrics.total);
});
test("PDF exports are authenticated, ownership checked, and include every filtered report record", async () => {
  assert.equal((await request("report/pdf")).status, 401);
  assert.equal(
    (await request("report/pdf", "GET", undefined, memberCookie)).status,
    403,
  );
  assert.equal(
    (
      await request(
        `feedback/${restoredRecord.id}/pdf`,
        "GET",
        undefined,
        otherCookie,
      )
    ).status,
    404,
  );
  const own = await request(
    `feedback/${restoredRecord.id}/pdf`,
    "GET",
    undefined,
    memberCookie,
  );
  assert.equal(own.status, 200);
  assert.equal(own.headers.get("content-type"), "application/pdf");
  assert.equal(
    Buffer.from(own.data.pdfBytes).subarray(0, 5).toString(),
    "%PDF-",
  );
  assert.ok(own.data.pdfBytes.length > 10000);
  const report = await request(
    "report/pdf?dataset=demo",
    "GET",
    undefined,
    adminCookie,
  );
  assert.equal(report.status, 200);
  const pages = Buffer.from(report.data.pdfBytes)
    .toString("latin1")
    .match(/\/Type \/Page\b/g);
  assert.ok(pages && pages.length > 2);
  const dashboard = await request(
    "dashboard?dataset=demo",
    "GET",
    undefined,
    adminCookie,
  );
  assert.equal(dashboard.data.records.length, dashboard.data.metrics.total);
  assert.ok(dashboard.data.records.length > 10);
});
test("restored operational filters validate unknown priorities and archive modes", async () => {
  for (const query of [
    "priority=invalid",
    "archive=invalid",
    "overdue=yes",
    "repeated=yes",
  ])
    assert.equal(
      (await request(`feedback?${query}`, "GET", undefined, adminCookie))
        .status,
      400,
    );
});


test("legacy Hamsa server proxy binds the room to its member and retains form tools", async () => {
  const originalFetch = globalThis.fetch;
  let destroyCalls = 0;
  const claims = {video:{room:"test-room"},roomConfig:{agents:[{metadata:JSON.stringify({jobId:"test-job"})}]}};
  const token = `header.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.signature`;
  globalThis.fetch = async (url, options) => {
    const body = JSON.parse(String(options?.body));
    if (String(url).endsWith("destroy")) { assert.equal(body.roomName,"test-room"); destroyCalls++; return Response.json({success:destroyCalls !== 1},{status:destroyCalls === 1 ? 404 : 200}); }
    assert.equal(body.voiceAgentId, "configured-member-agent");
    if (String(url).endsWith("participant-token")) return Response.json({success:true,data:{liveKitAccessToken:token,jobId:"test-job"}});
    assert.ok(String(url).endsWith("conversation-init"));
    assert.equal(body.jobId,"test-job");
    assert.deepEqual(body.tools.map((t: {function:{name:string}}) => t.function.name), ["open_member_page"]);
    return Response.json({success:true});
  };
  try {
    const result = await request("voice/v1/voice-agents/room/participant-token", "POST", {params:{callId:"11111111-1111-1111-1111-111111111111"},voiceAgentId:"attacker"}, memberCookie);
    assert.equal(result.status,200);
    assert.equal(result.data.data.liveKitAccessToken,token);
    const cookie = `${memberCookie}; ${result.cookie}`;
    const init = await request("voice/v1/voice-agents/room/conversation-init", "POST", {jobId:"test-job",tools:[{function:{name:"open_member_page"}},{function:{name:"unsafe_tool"}}]},cookie);
    assert.equal(init.status,200);
    assert.equal((await request("voice/v1/voice-agents/room/conversation-init","POST",{jobId:"other-job"},cookie)).status,403);
    const replacement = await request("voice/v1/voice-agents/room/participant-token", "POST", {params:{callId:"22222222-2222-2222-2222-222222222222"}},cookie);
    assert.equal(replacement.status,200); // A leftover cookie must never lock out a new call.
    const replacementCookie = `${memberCookie}; ${replacement.cookie}`;
    assert.equal((await request("voice/end","POST",{callId:"11111111-1111-1111-1111-111111111111"},replacementCookie)).status,403);
    const ended = await request("voice/end","POST",{callId:"22222222-2222-2222-2222-222222222222"},replacementCookie);
    assert.equal(ended.status,200);
    assert.equal(ended.headers.get("set-cookie"),null); // Late cleanup cannot clear a new call cookie.
  } finally {globalThis.fetch = originalFetch;}
});


test("new Hamsa secrets select call tokens while legacy environment aliases stay supported", async () => {
  const before = {...process.env};
  try {
    process.env.CXA_HAMSA_API_KEY = "sk_test-not-a-real-key";
    assert.equal((await request("voice/config", "GET", undefined, memberCookie)).data.transport,"call_token");
    delete process.env.CXA_HAMSA_API_KEY; delete process.env.CXA_HAMSA_AGENT_ID;
    process.env.HAMSA_SECRET_KEY = "legacy-test-only"; process.env.HAMSA_AGENT_ID = "configured-member-agent";
    const result = await request("voice/config", "GET", undefined, memberCookie);
    assert.equal(result.data.enabled,true);
    assert.equal(result.data.transport,"server_proxy");
    assert.equal(result.data.agentId,"configured-member-agent");
    assert.ok(!JSON.stringify(result.data).includes("legacy-test-only"));
  } finally {process.env = before;}
});


test("call-token rooms forward ephemeral authorization, terminate only owned calls, and preserve capacity errors", async () => {
  const previousKey = process.env.CXA_HAMSA_API_KEY;
  const originalFetch = globalThis.fetch;
  const callId = "33333333-3333-3333-3333-333333333333";
  const claims = {video:{room:"owned-room"},roomConfig:{agents:[{metadata:JSON.stringify({jobId:"owned-job"})}]}};
  const token = `header.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.signature`;
  let busy = false, terminated = 0;
  process.env.CXA_HAMSA_API_KEY = "sk_server-test";
  globalThis.fetch = async (url, options) => {
    const authorization = (options?.headers as Record<string,string>).Authorization;
    if (String(url).endsWith("/terminate")) {
      assert.ok(String(url).endsWith("/conversation/owned-job/terminate"));
      assert.equal(options?.method,"GET");
      assert.equal(authorization,"Token sk_server-test");
      terminated++;
      return Response.json({success:true});
    }
    assert.equal(authorization,"CallToken ct_ephemeral-test");
    if (busy) return Response.json({messageKey:"ConcurrencyLimitReached"},{status:429});
    return Response.json({success:true,data:{liveKitAccessToken:token,jobId:"owned-job"}});
  };
  try {
    const route = "voice/v1/voice-agents/room/participant-token";
    assert.equal((await request(route,"POST",{params:{callId}},memberCookie)).status,403);
    const headers = {authorization:"CallToken ct_ephemeral-test"};
    const started = await request(route,"POST",{params:{callId}},memberCookie,headers);
    assert.equal(started.status,200);
    const cookie = `${memberCookie}; ${started.cookie}`;
    assert.equal((await request("voice/end","POST",{callId:"someone-else"},cookie)).status,403);
    assert.equal(terminated,0);
    assert.equal((await request("voice/end","POST",{callId},cookie)).status,200);
    assert.equal(terminated,1);
    busy = true;
    const limited = await request(route,"POST",{params:{callId}},memberCookie,headers);
    assert.equal(limited.status,429);
    assert.match(limited.data.error,/مشغول/);
  } finally {
    globalThis.fetch = originalFetch;
    if (previousKey === undefined) delete process.env.CXA_HAMSA_API_KEY;
    else process.env.CXA_HAMSA_API_KEY = previousKey;
  }
});
