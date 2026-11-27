import { handleLegacyVoice } from "./voice-legacy";
import { NextRequest, NextResponse } from "next/server";
import { Session } from "../../domain/types";
import { rateLimit } from "../../lib/cxa/auth";
import { readState } from "../../lib/cxa/store";
import { membershipStatus } from "./membership";

const json = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });

export async function handleVoice(
  request: NextRequest,
  path: string[],
  session: Session,
) {
  if (session.role !== "member")
    return json({ error: "المكالمة متاحة لحساب العضو." }, 403);
  const agentId = (process.env.CXA_HAMSA_AGENT_ID || process.env.HAMSA_AGENT_ID)?.trim();
  const key = (process.env.CXA_HAMSA_API_KEY || process.env.HAMSA_SECRET_KEY || process.env.HAMSA_API_KEY)?.trim();
  const enabled = !!(key && agentId && process.env.CXA_SESSION_SECRET);
  const route = path.join("/");
  if (route.startsWith("v1/") || route === "end") return handleLegacyVoice(request, path, session);
  if (request.method === "GET" && route === "config") {
    if (!enabled) return json({ enabled: false, provider: "hamsa", maxSeconds: 300 });
    const state = await readState();
    const membership = await membershipStatus(session, state).catch(() => ({
      status: null,
      note: "تعذر قراءة حالة العضوية.",
    }));
    return json({
      enabled: true, provider: "hamsa", maxSeconds: 300, agentId, transport: key!.startsWith("sk_") ? "call_token" : "server_proxy",
      params: { member_context: JSON.stringify({
        demo: session.demo, membership,
        knowledge: state.knowledge
          .filter((k) => k.approved && k.demo === session.demo)
          .slice(0, 20)
          .map((k) => ({ title: k.title, content: k.content, url: k.url })),
      }) },
    });
  }
  if (request.method !== "POST" || route !== "call-token")
    return json({ error: "خدمة المكالمة غير متاحة." }, 404);
  if (!enabled)
    return json({ error: "خدمة المكالمات غير مهيأة حاليًا. يمكنك متابعة المساعدة بالكتابة." }, 503);
  if (!rateLimit(`voice-token:${session.memberId}`, 12))
    return json({ error: "بدأت مكالمات كثيرة. حاول مجددًا بعد قليل." }, 429);
  try {
    // The key scopes the project. Never accept agent, version or caller overrides.
    const response = await fetch("https://api.tryhamsa.com/v1/voice-agents/call-token", {
      method: "POST",
      headers: { Authorization: `Token ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ voiceAgentId: agentId, callerKey: session.memberId,
        ...(process.env.CXA_HAMSA_VERSION_REF?.trim() ? { versionRef: process.env.CXA_HAMSA_VERSION_REF.trim() } : {}),
      }),
      signal: AbortSignal.timeout(20000),
      cache: "no-store",
    });
    if (!response.ok) {
      const error = response.status === 401 || response.status === 403
        ? "مفتاح همسة غير صالح أو لا يملك صلاحية الاتصال بهذا المساعد. راجع إعدادات المفتاح."
        : "تعذر الاتصال بالمساعد الصوتي. أعد المحاولة، أو تابع بالكتابة.";
      return json({ error }, 502);
    }
    const result = await response.json();
    const token = result?.data?.callToken;
    if (result?.success === false || typeof token !== "string" || !token.startsWith("ct_"))
      throw new Error("Invalid call token");
    // Return only the short-lived, single-use token; never provider credentials.
    return json({ callToken: token });
  } catch {
    return json({ error: "تعذر الاتصال بالمساعد الصوتي. أعد المحاولة، أو تابع بالكتابة." }, 502);
  }
}
