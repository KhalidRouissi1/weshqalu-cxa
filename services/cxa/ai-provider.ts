/** Server-side provider selection. No credentials are returned to the browser. */
export type AIProvider = "openai" | "gemini";
export type AIConfig = { provider: AIProvider; key: string; model: string };
export function getAIConfig(): AIConfig | null {
  const selection = (process.env.CXA_AI_PROVIDER || "auto").trim().toLowerCase();
  if (!["auto", "openai", "gemini"].includes(selection)) return null;
  const openai = process.env.CXA_OPENAI_API_KEY?.trim();
  const gemini = process.env.CXA_GEMINI_API_KEY?.trim();
  if (selection !== "gemini" && openai)
    return { provider: "openai", key: openai, model: process.env.CXA_OPENAI_MODEL?.trim() || "gpt-4.1-mini" };
  if (selection !== "openai" && gemini)
    return { provider: "gemini", key: gemini, model: process.env.CXA_GEMINI_MODEL?.trim() || "gemini-4-hydrogen" };
  return null;
}

export type FunctionTool = {
  type: string; name: string; description: string; strict: boolean; parameters: Record<string, unknown>;
};
export type AIMessage = { role: "user" | "assistant"; content: string };
export type AIToolCall = { id: string; name: string; args: Record<string, unknown> };
export type AIToolResult = { id: string; name: string; output: unknown };
const OPENAI_URL = "https://api.openai.com/v1/responses";
const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";

async function post(config: AIConfig, body: Record<string, unknown>, signal: AbortSignal) {
  const response = await fetch(config.provider === "openai" ? OPENAI_URL : GEMINI_URL, {
    method: "POST", signal,
    headers: { Authorization: `Bearer ${config.key}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  // Provider bodies may contain sensitive prompt content; never expose them in errors.
  if (!response.ok) throw new Error(`AI provider returned ${response.status}`);
  return response.json();
}
function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function parseCall(id: unknown, name: unknown, encoded: unknown): AIToolCall {
  if (typeof id !== "string" || !id || typeof name !== "string" || !name || typeof encoded !== "string") throw new Error("Invalid AI tool call");
  const args: unknown = JSON.parse(encoded);
  if (!object(args)) throw new Error("Invalid AI tool arguments");
  return { id, name, args };
}
function openAIOutput(result: Record<string, unknown>): Record<string, unknown>[] {
  if ((result.status && result.status !== "completed") || !Array.isArray(result.output) || !result.output.every(object)) throw new Error("Incomplete AI response");
  return result.output;
}
function openAIText(output: Record<string, unknown>[]) {
  return output.filter(o => o.type === "message").flatMap(o => Array.isArray(o.content) ? o.content : [])
    .filter(c => object(c) && c.type === "output_text" && typeof c.text === "string").map(c => c.text).join("\n");
}
function geminiChoice(result: Record<string, unknown>) {
  const choice: unknown = Array.isArray(result.choices) ? result.choices[0] : null;
  if (!object(choice) || !["stop", "tool_calls"].includes(String(choice.finish_reason)) || !object(choice.message) || choice.message.role !== "assistant" || choice.message.refusal) throw new Error("Incomplete AI response");
  return choice.message;
}

/** Keeps provider-specific history, including reasoning/signature metadata, opaque to the task runner. */
export function createToolConversation(config: AIConfig, instructions: string, history: AIMessage[], tools: FunctionTool[], signal: AbortSignal) {
  const input: unknown[] = [...history];
  const messages: unknown[] = [{ role: "system", content: instructions }, ...history];
  let round = 0;
  let pending: AIToolCall[] = [];
  return {
    async next(): Promise<{ text: string; calls: AIToolCall[] }> {
      if (pending.length) throw new Error("Tool results are required before continuing");
      if (round >= 3) throw new Error("AI round limit");
      let calls: AIToolCall[], text: string;
      if (config.provider === "openai") {
        const result = await post(config, {
          model: config.model, store: false, instructions, input, tools,
          tool_choice: round === 0 ? "required" : "auto", parallel_tool_calls: false, max_output_tokens: 900,
        }, signal);
        const output = openAIOutput(result);
        calls = output.filter(o => o.type === "function_call").map(o => parseCall(o.call_id, o.name, o.arguments));
        text = openAIText(output);
        input.push(...output);
      } else {
        const result = await post(config, {
          model: config.model, messages,
          tools: tools.map(t => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.parameters } })),
          tool_choice: round === 0 ? "required" : "auto", parallel_tool_calls: false,
          max_tokens: 4096, reasoning_effort: "low",
        }, signal);
        const message = geminiChoice(result);
        if (message.tool_calls !== undefined && !Array.isArray(message.tool_calls)) throw new Error("Invalid AI tool calls");
        calls = (Array.isArray(message.tool_calls) ? message.tool_calls : []).map((call: unknown) => {
          if (!object(call) || call.type !== "function" || !object(call.function)) throw new Error("Invalid AI tool call");
          return parseCall(call.id, call.function.name, call.function.arguments);
        });
        text = typeof message.content === "string" ? message.content : "";
        // Preserve extra_content / thought signatures on the message AND its tool calls.
        messages.push(message);
      }
      if (calls.length > 6 || new Set(calls.map(c => c.id)).size !== calls.length) throw new Error("Invalid AI tool batch");
      round++;
      pending = calls;
      return { text, calls };
    },
    addResults(results: AIToolResult[]) {
      if (!pending.length || results.length !== pending.length || pending.some(call => results.filter(r => r.id === call.id && r.name === call.name).length !== 1)) throw new Error("Mismatched AI tool results");
      for (const call of pending) {
        const result = results.find(r => r.id === call.id)!;
        const content = JSON.stringify(result.output);
        if (config.provider === "openai") input.push({ type: "function_call_output", call_id: call.id, output: content });
        else messages.push({ role: "tool", tool_call_id: call.id, content });
      }
      pending = [];
    },
  };
}

export async function providerStructuredJSON<T>(config: AIConfig, name: string, system: string, input: string, schema: Record<string, unknown>): Promise<T> {
  const signal = AbortSignal.timeout(15000);
  let text: string;
  if (config.provider === "openai") {
    const result = await post(config, {
      model: config.model, store: false,
      input: [{ role: "system", content: system }, { role: "user", content: input }],
      text: { format: { type: "json_schema", name, strict: true, schema } },
    }, signal);
    if (result.status && result.status !== "completed") throw new Error("Incomplete AI response");
    text = typeof result.output_text === "string" ? result.output_text : openAIText(openAIOutput(result));
  } else {
    const result = await post(config, {
      model: config.model,
      messages: [{ role: "system", content: system }, { role: "user", content: input }],
      response_format: { type: "json_schema", json_schema: { name, strict: true, schema } },
      max_tokens: 4096, reasoning_effort: "low",
    }, signal);
    const message = geminiChoice(result);
    if (message.tool_calls || typeof message.content !== "string") throw new Error("Invalid structured AI response");
    text = message.content;
  }
  if (!text.trim()) throw new Error("Empty structured AI response");
  return JSON.parse(text) as T;
}
