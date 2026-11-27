import { createHmac } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { Session } from "../../domain/types";
import { rateLimit, safeEqual } from "../../lib/cxa/auth";
import { readState } from "../../lib/cxa/store";
import { membershipStatus } from "./membership";

const cookieName = "cxa_voice";
const cookieOptions = () => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.CXA_SECURE_COOKIE === "true",
  path: "/api/cxa/voice",
});
type Grant = {
  callId: string;
  memberId: string;
  jobId: string;
  room: string;
  expires: number;
};
const json = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
function sign(value: string) {
  const secret = process.env.CXA_SESSION_SECRET;
  if (!secret) throw new Error("Voice session signing is not configured");
  return createHmac("sha256", secret)
    .update(`voice:${value}`)
    .digest("base64url");
}
function readGrant(request: NextRequest, session: Session): Grant | null {
  try {
    const [payload, signature, extra] = (
      request.cookies.get(cookieName)?.value || ""
    ).split(".");
    if (!payload || !signature || extra || !safeEqual(sign(payload), signature))
      return null;
    const grant = JSON.parse(
      Buffer.from(payload, "base64url").toString(),
    ) as Grant;
    return grant.memberId === session.memberId && grant.expires > Date.now()
      ? grant
      : null;
  } catch {
    return null;
  }
}
async function provider(path: string, method: string, body: unknown) {
  const response = await fetch(
    `https://api.tryhamsa.com/v1/voice-agents/room/${path}`,
    {
      method,
      headers: {
        Authorization: `Token ${(process.env.CXA_HAMSA_API_KEY || process.env.HAMSA_SECRET_KEY || process.env.HAMSA_API_KEY)}`,
        "Content-Type": "application/json",
        "User-Agent": "Mozilla/5.0",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
      cache: "no-store",
    },
  );
  if (!response.ok) throw new Error("Voice provider unavailable");
  return response.json();
}
async function context(session: Session) {
  const state = await readState();
  const membership = await membershipStatus(session, state).catch(() => ({
    status: null,
    note: "تعذر قراءة حالة العضوية.",
  }));
  return {
    member_context: JSON.stringify({
      demo: session.demo,
      membership,
      knowledge: state.knowledge
        .filter((k) => k.approved && k.demo === session.demo)
        .map((k) => ({ title: k.title, content: k.content, url: k.url }))
        .slice(0, 20),
    }),
  };
}
export async function handleLegacyVoice(
  request: NextRequest,
  path: string[],
  session: Session,
) {
  if (session.role !== "member")
    return json({ error: "المكالمة متاحة لحساب العضو." }, 403);
  const configured = !!(
    (process.env.CXA_HAMSA_API_KEY || process.env.HAMSA_SECRET_KEY || process.env.HAMSA_API_KEY) &&
    (process.env.CXA_HAMSA_AGENT_ID || process.env.HAMSA_AGENT_ID) &&
    process.env.CXA_SESSION_SECRET
  );
  const route = path.join("/");
  if (request.method === "GET" && route === "config")
    return json({ enabled: configured, provider: "hamsa", maxSeconds: 300 });
  if (!configured)
    return json(
      {
        error:
          "خدمة المكالمات غير مهيأة حاليًا. يمكنك متابعة المساعدة بالكتابة.",
      },
      503,
    );
  const tokenRoute =
    route === "v1/voice-agents/room/participant-token" &&
    request.method === "POST";
  const initRoute =
    route === "v1/voice-agents/room/conversation-init" &&
    request.method === "POST";
  const destroyRoute =
    route === "v1/voice-agents/room/destroy" && request.method === "DELETE";
  const endRoute = route === "end" && request.method === "POST";
  if (!tokenRoute && !initRoute && !destroyRoute && !endRoute)
    return json({ error: "خدمة المكالمة غير متاحة." }, 404);
  try {
    const raw = await request.text();
    if (Buffer.byteLength(raw) > 16000)
      return json({ error: "حجم الطلب كبير." }, 413);
    let body: Record<string, unknown>;
    try {
      const parsed = JSON.parse(raw || "{}");
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
        throw new Error();
      body = parsed;
    } catch {
      return json({ error: "طلب المكالمة غير صالح." }, 400);
    }
    if (tokenRoute) {
      if (!rateLimit(`voice:${session.memberId}`, 12))
        return json(
          { error: "بدأت مكالمات كثيرة. حاول مجددًا بعد قليل." },
          429,
        );
      const params = body.params as Record<string, unknown> | undefined;
      const callId = params?.callId;
      if (typeof callId !== "string" || !/^[a-z0-9-]{36}$/i.test(callId))
        return json({ error: "معرّف المكالمة غير صالح." }, 400);
      const existing = readGrant(request, session);
      if (existing)
        return json(
          { error: "أنهِ المكالمة الحالية قبل بدء مكالمة جديدة." },
          409,
        );
      const result = await provider("participant-token", "POST", {
        voiceAgentId: (process.env.CXA_HAMSA_AGENT_ID || process.env.HAMSA_AGENT_ID),
        params: { ...await context(session), ...(body.params && typeof body.params === "object" ? body.params : {}) },
        ...(process.env.CXA_HAMSA_VERSION_REF ? { versionRef: process.env.CXA_HAMSA_VERSION_REF } : {}),
      });
      const token = result?.data?.liveKitAccessToken;
      if (typeof token !== "string")
        throw new Error("Missing participant token");
      // Decode only the trusted provider response; these fields bind subsequent operations.
      const claims = JSON.parse(
        Buffer.from(token.split(".")[1], "base64url").toString(),
      );
      const metadata = claims.roomConfig?.agents?.[0]?.metadata;
      const jobId =
        typeof metadata === "string"
          ? JSON.parse(metadata).jobId || result.data.jobId
          : result.data.jobId;
      const room = claims.video?.room;
      if (
        typeof jobId !== "string" ||
        typeof room !== "string" ||
        !jobId ||
        !room
      )
        throw new Error("Missing voice ownership fields");
      const grant: Grant = {
        callId,
        memberId: session.memberId!,
        jobId,
        room,
        expires: Date.now() + 10 * 60000,
      };
      const payload = Buffer.from(JSON.stringify(grant)).toString("base64url");
      const response = json({
        success: true,
        data: { liveKitAccessToken: token, jobId },
      });
      response.cookies.set(cookieName, `${payload}.${sign(payload)}`, {
        ...cookieOptions(),
        maxAge: 600,
      });
      return response;
    }
    const grant = readGrant(request, session);
    if (!grant)
      return endRoute
        ? json({ success: true })
        : json({ error: "انتهت جلسة المكالمة. ابدأ مكالمة جديدة." }, 403);
    if (endRoute && body.callId !== grant.callId)
      return json({ error: "لا يمكن إنهاء مكالمة أخرى." }, 403);
    if (initRoute) {
      if (body.jobId !== grant.jobId)
        return json({ error: "جلسة المكالمة غير صالحة." }, 403);
      if (!rateLimit(`voice-init:${grant.jobId}`, 2))
        return json({ error: "تم تجهيز هذه المكالمة بالفعل." }, 409);
      const result = await provider("conversation-init", "POST", {
        voiceAgentId: (process.env.CXA_HAMSA_AGENT_ID || process.env.HAMSA_AGENT_ID),
        jobId: grant.jobId,
        voiceEnablement: true,
        tools: Array.isArray(body.tools) ? body.tools.filter((tool: {function?: {name?: string}}) => ["open_member_page", "get_current_form", "fill_form_field"].includes(tool?.function?.name || "")) : [],
        params: { ...await context(session), ...(body.params && typeof body.params === "object" ? body.params : {}) },
        ...(process.env.CXA_HAMSA_VERSION_REF ? { versionRef: process.env.CXA_HAMSA_VERSION_REF } : {}),
        channelType: "Web",
      });
      if (result?.success === false)
        throw new Error("Voice initialization failed");
      return json({ success: true });
    }
    if (destroyRoute && body.roomName !== grant.room)
      return json({ error: "لا يمكن إنهاء مكالمة أخرى." }, 403);
    await provider("destroy", "DELETE", { roomName: grant.room });
    const response = json({ success: true });
    response.cookies.set(cookieName, "", { ...cookieOptions(), maxAge: 0 });
    return response;
  } catch {
    return json(
      {
        error: "تعذر الاتصال بالمساعد الصوتي. أعد المحاولة، أو تابع بالكتابة.",
      },
      502,
    );
  }
}
