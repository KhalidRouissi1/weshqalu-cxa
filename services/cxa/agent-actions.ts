import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { AgentAction, AgentPayload, AgentResult, emptyAgentPayload } from "../../domain/agent";
import { applicationSummary, membershipPlans } from "../../domain/membership";
import { analyzeRules } from "../../domain/analysis";
import { Session, State, services } from "../../domain/types";
import { demoEnabled, readState, transaction } from "../../lib/cxa/store";
import { rateLimit } from "../../lib/cxa/auth";
import { insertFeedback } from "./feedback";
import { applicationFields, body, documentFrom, form, insertApplication, JourneyError } from "./journey";

const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
const fail = (status: number, message: string): never => { throw new JourneyError(status, message); };
export function agentPayload(input: Record<string, unknown>): AgentPayload {
  const result = emptyAgentPayload();
  for (const key of Object.keys(result) as (keyof AgentPayload)[]) {
    if (input[key] == null) continue;
    if (typeof input[key] !== "string" || (input[key] as string).length > (key === "text" ? 8000 : key === "email" ? 254 : 120))
      throw new JourneyError(400, "راجع بيانات المسودة.", key);
    Object.assign(result, { [key]: (input[key] as string).trim() });
  }
  if (!Object.hasOwn(membershipPlans, result.plan) || !["new", "renewal"].includes(result.kind) || !Object.hasOwn(services, result.service)) fail(400, "نوع الطلب غير صالح.");
  return result;
}
export async function prepareAgentAction(session: Session, type: AgentAction["type"], input: Record<string, unknown>) {
  if (session.role !== "member" || !session.memberId) fail(403, "هذه الخدمة لحساب العضو.");
  if (type !== "membership" && type !== "support") fail(400, "الإجراء غير متاح.");
  if (type === "membership" && (!session.demo || !demoEnabled())) fail(403, "التقديم من المساعد متاح للتجربة فقط حتى ربط نظام الجمعية.");
  const payload = agentPayload(input);
  return transaction(state => {
    // Expired drafts contain no files and are pruned from this member's workspace.
    state.agentActions = state.agentActions.filter(a => !(a.memberId === session.memberId && a.status === "draft" && a.expiresAt <= Date.now()));
    if (state.agentActions.filter(a => a.memberId === session.memberId && a.status === "draft").length >= 40) fail(429, "لديك مسودات كثيرة. أكمل أو ألغِ بعضها أولًا.");
    const action: AgentAction = {
      id: randomUUID(), memberId: session.memberId!, demo: session.demo, type, payload,
      status: "draft", reviewed: false, revision: 1, createdAt: new Date().toISOString(), expiresAt: Date.now() + 30 * 60000, confirmedAt: null, resultId: null,
    };
    state.agentActions.push(action);
    return action;
  });
}
function ownAction(state: State, id: string, session: Session) {
  const action = state.agentActions.find(a => a.id === id && a.memberId === session.memberId && a.demo === session.demo);
  if (!action) fail(404, "المسودة غير موجودة في حسابك.");
  if (action!.status === "draft" && action!.expiresAt <= Date.now()) fail(410, "انتهت مدة المسودة. اطلب تجهيز مسودة جديدة.");
  return action!;
}
function resultFor(state: State, action: AgentAction): AgentResult {
  if (action.type === "membership") {
    const application = state.applications.find(a => a.id === action.resultId && a.memberId === action.memberId && a.demo === action.demo);
    if (!application) fail(404, "تعذر العثور على نتيجة الإجراء.");
    return { type: "membership", application: applicationSummary(application!) };
  }
  const request = state.feedback.find(f => f.id === action.resultId && f.memberId === action.memberId && f.demo === action.demo);
  if (!request) fail(404, "تعذر العثور على نتيجة الإجراء.");
  return { type: "support", request: request! };
}
function reviewedPayload(type: AgentAction["type"], input: Record<string, unknown>) {
  const payload = agentPayload(input);
  if (type === "membership") {
    const fields = applicationFields(payload);
    return { ...payload, ...fields, membershipNumber: fields.membershipNumber || "" };
  }
  if (payload.text.length < 5 || payload.fullName.length < 2) throw new JourneyError(400, "أكمل الاسم ووصف الملاحظة.");
  if (payload.phone && !/^\+?\d[\d\s-]{7,23}$/.test(payload.phone)) throw new JourneyError(400, "رقم التواصل غير صالح.", "phone");
  return payload;
}
export async function handleAgentActions(request: NextRequest, path: string[], session: Session) {
  try {
    if (session.role !== "member") fail(403, "هذه الخدمة لحساب العضو.");
    if (request.method !== "GET" && !rateLimit(`agent-action:${session.memberId}`, 100)) fail(429, "طلبات كثيرة. حاول لاحقًا.");
    if (request.method === "POST" && path.length === 0) {
      const data = await body(request);
      if (!data.payload || typeof data.payload !== "object" || Array.isArray(data.payload)) fail(400, "راجع بيانات المسودة.");
      return json(await prepareAgentAction(session, data.type, data.payload), 201);
    }
    if (path.length === 1 && request.method === "GET") {
      const state = await readState(); const action = ownAction(state, path[0], session);
      return json({ action, ...(action.status === "confirmed" ? { result: resultFor(state, action) } : {}) });
    }
    if (path.length === 1 && request.method === "PATCH") {
      const data = await body(request);
      if (!data.payload || typeof data.payload !== "object" || Array.isArray(data.payload)) fail(400, "راجع بيانات المسودة.");
      return json(await transaction(state => {
        const action = ownAction(state, path[0], session);
        if (action.status !== "draft" || action.revision !== data.revision) fail(409, "تغيّرت المسودة. أعد فتحها قبل المتابعة.");
        action.payload = reviewedPayload(action.type, data.payload);
        action.reviewed = true; action.revision++;
        return { action };
      }));
    }
    if (path.length === 2 && path[1] === "cancel" && request.method === "POST") {
      return json(await transaction(state => {
        const action = ownAction(state, path[0], session);
        if (action.status === "confirmed") fail(409, "أُرسل هذا الطلب بالفعل؛ لا يمكن إلغاء إرساله هنا.");
        action.status = "cancelled"; return { action };
      }));
    }
    if (path.length === 2 && path[1] === "confirm" && request.method === "POST") {
      // This endpoint is intentionally absent from model tools. Only the review UI invokes it.
      const fields = await form(request);
      if (fields.get("confirmed") !== "true") fail(400, "أكد مراجعة البيانات قبل الإرسال.");
      const current = ownAction(await readState(), path[0], session);
      if (current.status === "confirmed") {
        const state = await readState(); return json({ action: current, result: resultFor(state, current), duplicate: true });
      }
      if (current.status !== "draft" || !current.reviewed || current.revision !== Number(fields.get("revision"))) fail(409, "راجع أحدث نسخة من البيانات قبل الإرسال.");
      const document = current.type === "membership" ? await documentFrom(fields) : null;
      const response = await transaction(state => {
        const action = ownAction(state, path[0], session);
        if (action.status === "confirmed") return { action, result: resultFor(state, action), duplicate: true };
        if (action.status !== "draft" || !action.reviewed || action.revision !== Number(fields.get("revision"))) fail(409, "تغيّرت المسودة. راجعها مجددًا.");
        const payload = reviewedPayload(action.type, action.payload);
        if (action.type === "membership") {
          const start = { id: randomUUID(), memberId: session.memberId!, demo: session.demo, submitted: false, createdAt: new Date().toISOString() };
          state.formStarts.push(start);
          const application = insertApplication(state, session, applicationFields(payload), document!, start.id);
          action.resultId = application.id;
        } else {
          const feedback = insertFeedback(state, {
            memberId: session.memberId!, demo: session.demo, text: payload.text, service: payload.service,
            analysis: analyzeRules(payload.text), details: { fullName: payload.fullName, ...(payload.phone ? { phone: payload.phone } : {}) },
          });
          action.resultId = feedback.id;
        }
        action.status = "confirmed"; action.confirmedAt = new Date().toISOString();
        return { action, result: resultFor(state, action), duplicate: false };
      });
      return json(response, response.duplicate ? 200 : 201);
    }
    return json({ error: "المسار غير موجود." }, 404);
  } catch (error) {
    if (error instanceof JourneyError) return json({ error: error.message, field: error.field }, error.status);
    throw error;
  }
}
