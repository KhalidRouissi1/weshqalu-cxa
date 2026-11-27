import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { AIConfig, createToolConversation, getAIConfig, providerStructuredJSON } from "../services/cxa/ai-provider";
import { analyzeFeedback } from "../services/cxa/ai";

const originalEnv = { ...process.env }, originalFetch = globalThis.fetch;
const openai: AIConfig = { provider: "openai", key: "openai-test-key", model: "openai-test-model" };
const gemini: AIConfig = { provider: "gemini", key: "gemini-test-key", model: "gemini-test-model" };
const tools = [{ type: "function", name: "read_status", description: "Read account status", strict: true, parameters: { type: "object", properties: {}, required: [], additionalProperties: false } }];
const schema = { type: "object", properties: { status: { type: "string" } }, required: ["status"], additionalProperties: false };
before(() => { process.env.CXA_AI_PROVIDER = "auto"; process.env.CXA_OPENAI_API_KEY = ""; process.env.CXA_GEMINI_API_KEY = ""; delete process.env.CXA_OPENAI_MODEL; delete process.env.CXA_GEMINI_MODEL; });
after(() => { process.env = originalEnv; globalThis.fetch = originalFetch; });

test("auto selects OpenAI first, Gemini if only its key exists, and guided mode with no key", () => {
  assert.equal(getAIConfig(), null);
  process.env.CXA_GEMINI_API_KEY = "  gemini-only  ";
  assert.equal(getAIConfig()?.provider, "gemini"); assert.equal(getAIConfig()?.key, "gemini-only");
  process.env.CXA_OPENAI_API_KEY = "openai-primary";
  assert.equal(getAIConfig()?.provider, "openai");
  process.env.CXA_AI_PROVIDER = "gemini";
  process.env.CXA_GEMINI_MODEL = "chosen-gemini-model";
  assert.equal(getAIConfig()?.model, "chosen-gemini-model");
  process.env.CXA_GEMINI_API_KEY = " ";
  assert.equal(getAIConfig(), null); // Explicit Gemini never takes the OpenAI key.
  process.env.CXA_AI_PROVIDER = "invalid-provider";
  assert.equal(getAIConfig(), null);
  process.env.CXA_AI_PROVIDER = "openai";
  process.env.CXA_OPENAI_API_KEY = " "; process.env.CXA_GEMINI_API_KEY = "gemini-secondary";
  assert.equal(getAIConfig(), null); // Explicit OpenAI never changes providers silently.
  process.env.CXA_AI_PROVIDER = "auto"; process.env.CXA_GEMINI_API_KEY = "";
});

test("OpenAI preserves response items and sends matching tool outputs with server-only credentials", async () => {
  const bodies: Record<string, unknown>[] = [];
  const output = [{ type: "reasoning", id: "r1", encrypted_content: "opaque-reasoning" }, { type: "function_call", name: "read_status", arguments: "{}", call_id: "openai-call" }];
  globalThis.fetch = async (url, init) => {
    assert.equal(url, "https://api.openai.com/v1/responses");
    assert.equal((init!.headers as Record<string,string>).Authorization, "Bearer openai-test-key");
    const body = JSON.parse(String(init?.body)); bodies.push(body);
    assert.equal(body.store, false); assert.equal(body.model, "openai-test-model");
    return Response.json({ status: "completed", output: bodies.length === 1 ? output : [{ type: "message", content: [{ type: "output_text", text: "Membership is active." }] }] });
  };
  const conversation = createToolConversation(openai, "Use account tools", [{ role: "user", content: "Check my status" }], tools, AbortSignal.timeout(1000));
  const first = await conversation.next(); assert.equal(first.calls[0].id, "openai-call");
  await assert.rejects(conversation.next(), /results are required/);
  assert.throws(() => conversation.addResults([{ id: "wrong", name: "read_status", output: {} }]), /Mismatched/);
  conversation.addResults([{ id: "openai-call", name: "read_status", output: { status: "active" } }]);
  assert.equal((await conversation.next()).text, "Membership is active.");
  assert.deepEqual((bodies[1].input as unknown[]).slice(1,3), output);
  assert.deepEqual((bodies[1].input as unknown[]).at(-1), { type: "function_call_output", call_id: "openai-call", output: '{"status":"active"}' });
  assert.equal(bodies[0].tool_choice, "required"); assert.equal(bodies[1].tool_choice, "auto");
});

test("Gemini uses Google's endpoint and preserves tool IDs and opaque thought signatures", async () => {
  const bodies: Record<string,unknown>[] = [];
  const message = {
    role: "assistant", content: null, extra_content: { google: { thought_signature: "opaque-message-signature" } },
    tool_calls: [{ id: "gemini-call", type: "function", function: { name: "read_status", arguments: "{}" }, extra_content: { google: { thought_signature: "opaque-call-signature" } } }],
  };
  globalThis.fetch = async (url, init) => {
    assert.equal(url, "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions");
    assert.equal((init!.headers as Record<string,string>).Authorization, "Bearer gemini-test-key");
    assert.doesNotMatch(String(url), /gemini-test-key/);
    const body = JSON.parse(String(init?.body)); bodies.push(body);
    assert.equal(body.model, "gemini-test-model");
    assert.deepEqual(body.tools, [{ type: "function", function: { name: "read_status", description: "Read account status", parameters: tools[0].parameters } }]);
    return Response.json({ choices: [{ finish_reason: bodies.length === 1 ? "tool_calls" : "stop", message: bodies.length === 1 ? message : { role: "assistant", content: "عضويتك فعّالة." } }] });
  };
  const conversation = createToolConversation(gemini, "Read status only", [{ role: "user", content: "تحقق من عضويتي" }], tools, AbortSignal.timeout(1000));
  assert.equal((await conversation.next()).calls[0].name, "read_status");
  conversation.addResults([{ id: "gemini-call", name: "read_status", output: { status: "active" } }]);
  assert.equal((await conversation.next()).text, "عضويتك فعّالة.");
  assert.deepEqual((bodies[1].messages as unknown[])[2], message);
  assert.deepEqual((bodies[1].messages as unknown[]).at(-1), { role: "tool", tool_call_id: "gemini-call", content: '{"status":"active"}' });
});

test("both providers produce structured JSON for classification and recommendations", async () => {
  for (const config of [openai,gemini]) {
    globalThis.fetch = async (_url, init) => {
      const body = JSON.parse(String(init?.body));
      if (config.provider === "openai") {
        assert.deepEqual(body.text.format.schema, schema);
        return Response.json({ status: "completed", output: [{ type: "message", content: [{ type: "output_text", text: '{"status":"active"}' }] }] });
      }
      assert.deepEqual(body.response_format.json_schema.schema, schema);
      assert.equal(body.response_format.json_schema.strict, true);
      return Response.json({ choices: [{ finish_reason: "stop", message: { role: "assistant", content: '{"status":"active"}' } }] });
    };
    assert.deepEqual(await providerStructuredJSON(config, "status", "Return status", "Check account", schema), { status: "active" });
  }
});

test("truncated, refused and malformed outputs never become usable tool calls", async () => {
  for (const [config, result] of [
    [openai, { status: "incomplete", output: [] }],
    [openai, { status: "completed", output: [{ type: "function_call", call_id: "x", name: "read_status", arguments: "null" }] }],
    [gemini, { choices: [{ finish_reason: "length", message: { role: "assistant", content: "Incomplete" } }] }],
    [gemini, { choices: [{ finish_reason: "stop", message: { role: "assistant", refusal: "Blocked" } }] }],
    [gemini, { choices: [{ finish_reason: "tool_calls", message: { role: "assistant", tool_calls: [{ id: "x", type: "function", function: { name: "read_status", arguments: "[]" } }] } }] }],
  ] as const) {
    globalThis.fetch = async () => Response.json(result);
    await assert.rejects(createToolConversation(config, "Use tools", [], tools, AbortSignal.timeout(1000)).next());
  }
});

test("provider HTTP errors expose no key or raw provider body and do not switch destinations", async () => {
  for (const config of [openai,gemini]) {
    let requests = 0;
    globalThis.fetch = async () => { requests++; return new Response("Sensitive provider body and prompt", { status: 429 }); };
    await assert.rejects(createToolConversation(config, "Use tools", [], tools, AbortSignal.timeout(1000)).next(), error => {
      assert.equal((error as Error).message, "AI provider returned 429"); return true;
    });
    assert.equal(requests, 1);
  }
});

test("Gemini classification retains application validation and falls back on invalid enums", async () => {
  process.env.CXA_AI_PROVIDER = "gemini"; process.env.CXA_GEMINI_API_KEY = "test-only-key";
  const analysis = { topics: ["activation"], stage: "activation", kind: "inquiry", sentiment: "neutral", priority: "normal", summary: "استفسار عن تفعيل العضوية" };
  try {
    globalThis.fetch = async () => Response.json({ choices: [{ finish_reason: "stop", message: { role: "assistant", content: JSON.stringify(analysis) } }] });
    assert.equal((await analyzeFeedback("متى تفعيل عضويتي؟")).method, "ai");
    globalThis.fetch = async () => Response.json({ choices: [{ finish_reason: "stop", message: { role: "assistant", content: JSON.stringify({ ...analysis, topics: ["invalid-topic"] }) } }] });
    assert.equal((await analyzeFeedback("متى تفعيل عضويتي؟")).method, "rules");
  } finally { process.env.CXA_AI_PROVIDER = "auto"; process.env.CXA_GEMINI_API_KEY = ""; globalThis.fetch = originalFetch; }
});
