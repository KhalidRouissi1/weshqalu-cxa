import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { State, Session } from "../../domain/types";
import { applicationStatuses, applicationSummary, applicationTransitions, improvementReport, membershipPlans, MembershipApplication, Plan, ApplicationStatus } from "../../domain/membership";
import { demoEnabled, readState, transaction } from "../../lib/cxa/store";
import { rateLimit, safeEqual } from "../../lib/cxa/auth";

const json = (value: unknown, status = 200) => NextResponse.json(value, { status, headers: { "Cache-Control": "no-store" } });
export class JourneyError extends Error { constructor(public status: number, message: string, public field?: string) { super(message); } }
function fail(status: number, message: string, field?: string): never { throw new JourneyError(status, message, field); }
function text(value: unknown, field: string, min = 1, max = 120): string {
  if (typeof value !== "string" || value.trim().length < min || value.trim().length > max) fail(400, "أكمل هذا الحقل بقيمة صحيحة.", field);
  return (value as string).trim();
}
export async function body(request: NextRequest) {
  const raw = await limitedBytes(request, 40000);
  try { const data = JSON.parse(raw.toString()); if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error(); return data; }
  catch { return fail(400, "صيغة الطلب غير صحيحة."); }
}
async function limitedBytes(request: NextRequest, limit: number) {
  const reader = request.body?.getReader();
  if (!reader) fail(400, "أكمل بيانات الطلب.");
  let size = 0; const chunks: Uint8Array[] = [];
  while (true) {
    const result = await reader!.read(); if (result.done) break;
    size += result.value.length;
    if (size > limit) { await reader!.cancel(); fail(413, "حجم المستند كبير. الحد الأقصى ٢ ميجابايت.", "document"); }
    chunks.push(result.value);
  }
  return Buffer.concat(chunks);
}
export async function form(request: NextRequest) {
  const bytes = await limitedBytes(request, 3 * 1024 * 1024);
  try { return await new Response(bytes, { headers: { "Content-Type": request.headers.get("content-type") || "" } }).formData(); }
  catch { return fail(400, "تعذر قراءة نموذج الطلب."); }
}
export async function documentFrom(fields: FormData): Promise<MembershipApplication["document"]> {
  const file = fields.get("document");
  if (!file || typeof file === "string" || !file.size) fail(400, "أرفق المستند المطلوب.", "document");
  const upload = file as File;
  if (upload.size > 2 * 1024 * 1024) fail(413, "الحد الأقصى ٢ ميجابايت.", "document");
  const bytes = Buffer.from(await upload.arrayBuffer());
  const type = bytes.subarray(0, 5).toString() === "%PDF-" ? "application/pdf"
    : bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) ? "image/png"
    : bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 ? "image/jpeg" : null;
  if (!type) fail(400, "ارفع ملف PDF أو صورة PNG أو JPG صالحة.", "document");
  return { name: upload.name.replace(/[\r\n\\/]/g, "_").slice(0, 160), type: type!, data: bytes.toString("base64") };
}
function emailFrom(value: unknown) {
  const email = text(value, "email", 3, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, "أدخل بريدًا إلكترونيًا صحيحًا.", "email");
  return email;
}
function findApplication(rows: MembershipApplication[], reference: string, email: string) {
  const record = rows.find(a => a.reference === reference.toUpperCase() && safeEqual(a.email, email));
  if (!record) fail(404, "لم نعثر على طلب يطابق الرقم والبريد المسجّل.");
  return record!;
}
export function applicationFields(data: Record<string, unknown>) {
  const fullName = text(data.fullName, "fullName", 2);
  const email = emailFrom(data.email);
  const plan = data.plan;
  if (typeof plan !== "string" || !Object.hasOwn(membershipPlans, plan)) fail(400, "اختر نوع العضوية.", "plan");
  const kind = data.kind;
  if (kind !== "new" && kind !== "renewal") fail(400, "اختر تقديمًا جديدًا أو تجديدًا.", "kind");
  const membershipNumber = kind === "renewal" ? text(data.membershipNumber, "membershipNumber") : null;
  return { fullName, email, plan: plan as Plan, kind: kind as "new" | "renewal", membershipNumber };
}
export function insertApplication(state: State, session: Session, data: ReturnType<typeof applicationFields>, document: MembershipApplication["document"], formId: string) {
  if (session.role !== "member" || !session.demo || !demoEnabled()) fail(403, "التقديم التجريبي فقط متاح حتى ربط نظام الجمعية.");
  const start = state.formStarts.find(f => f.id === formId && f.memberId === session.memberId && f.demo === session.demo);
  if (!start || start.submitted) fail(409, "ابدأ نموذجًا جديدًا قبل إرسال الطلب.");
  if (data.kind === "renewal" && data.membershipNumber !== "DEMO-2026" && !state.applications.some(a => a.issuedMembershipNumber === data.membershipNumber && a.email === data.email && a.demo === session.demo && a.status === "active"))
    fail(400, "رقم العضوية غير موجود لهذا البريد. للتجربة استخدم DEMO-2026.", "membershipNumber");
  const now = new Date().toISOString();
  const item: MembershipApplication = {
    ...data, memberId: session.memberId!, document,
    id: randomUUID(), reference: `MEM-${randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase()}`,
    demo: true, status: "received", note: "استُلم طلبك. سيراجع فريق العضوية البيانات والمستند.",
    createdAt: now, updatedAt: now, activatedAt: null, expiresAt: null, issuedMembershipNumber: null,
    history: [{ status: "received", note: "استلام الطلب التجريبي والمستند.", at: now }],
  };
  state.applications.push(item); start!.submitted = true;
  return applicationSummary(item);
}
export async function handleJourney(request: NextRequest, path: string[], session: Session | null) {
  try {
    const route = path.join("/"); const method = request.method;
    const admin = session?.role === "admin";
    const requireAdmin = () => { if (!admin) fail(session ? 403 : 401, "هذه الخدمة لفريق العضوية فقط."); };
    if (method === "GET" && route === "catalogue") return json({ plans: membershipPlans, demo: true });
    if (method === "POST" && route === "track") {
      if (!rateLimit(`application-track:${request.headers.get("x-forwarded-for") || "local"}`, 60)) fail(429, "محاولات كثيرة. حاول لاحقًا.");
      const data = await body(request);
      const record = findApplication((await readState()).applications, text(data.reference, "reference"), emailFrom(data.email));
      return json(applicationSummary(record));
    }
    if (method === "POST" && route === "resubmit") {
      if (!rateLimit(`resubmit:${session?.memberId || "visitor"}`, 20)) fail(429, "طلبات كثيرة. حاول لاحقًا.");
      const fields = await form(request);
      const reference = text(fields.get("reference"), "reference"); const email = emailFrom(fields.get("email"));
      // Verify the two credentials before reading or retaining an attachment.
      findApplication((await readState()).applications, reference, email);
      const document = await documentFrom(fields);
      return json(await transaction(state => {
        const record = findApplication(state.applications, reference, email);
        if (record.status !== "missing_documents") fail(409, "يمكن استكمال المستندات عندما يطلبها فريق العضوية.");
        record.document = document; record.status = "reviewing"; record.note = "تم استكمال المستند. ينتظر مراجعة الفريق.";
        record.updatedAt = new Date().toISOString(); record.history.push({ status: record.status, note: record.note, at: record.updatedAt });
        return applicationSummary(record);
      }));
    }
    if (method === "POST" && route === "form-start") {
      if (!session || session.role !== "member") fail(401, "افتح مساحة العضو أولًا.");
      if (!session!.demo || !demoEnabled()) fail(403, "نموذج التقديم متاح للتجربة فقط.");
      if (!rateLimit(`form-start:${session!.memberId}`, 100)) fail(429, "طلبات كثيرة. حاول لاحقًا.");
      const start = { id: randomUUID(), memberId: session!.memberId!, demo: true, submitted: false, createdAt: new Date().toISOString() };
      await transaction(state => { state.formStarts.push(start); }); return json(start, 201);
    }
    if (method === "POST" && route === "applications") {
      if (!session || session.role !== "member") fail(401, "افتح مساحة العضو أولًا.");
      if (!session!.demo || !demoEnabled()) fail(403, "التقديم التجريبي فقط متاح حتى اعتماد محتوى الجمعية وربط نظامها.");
      if (!rateLimit(`applications:${session!.memberId}`, 30)) fail(429, "طلبات كثيرة. حاول لاحقًا.");
      const fields = await form(request);
      const data = applicationFields(Object.fromEntries(fields));
      const document = await documentFrom(fields);
      const formId = text(fields.get("formId"), "formId");
      const record = await transaction(state => insertApplication(state, session!, data, document, formId));
      return json(record, 201);
    }
    if (method === "POST" && path[0] === "questions" && path[2] === "rating" && path.length === 3) {
      if (session?.role !== "member") fail(401, "سجّل الدخول للمتابعة.");
      const data = await body(request); if (typeof data.helpful !== "boolean") fail(400, "اختر تقييمًا صحيحًا.");
      await transaction(state => {
        const question = state.questions.find(q => q.id === path[1] && q.memberId === session!.memberId);
        if (!question) fail(404, "السؤال غير موجود في جلستك."); question!.helpful = data.helpful;
      }); return json({ ok: true });
    }
    requireAdmin();
    if (method === "GET" && route === "improvement") return json(improvementReport(await readState()));
    if (method === "GET" && route === "applications") return json((await readState()).applications.map(applicationSummary).reverse());
    if (method === "GET" && path[0] === "applications" && path[2] === "document" && path.length === 3) {
      const item = (await readState()).applications.find(a => a.id === path[1]); if (!item) fail(404, "الطلب غير موجود.");
      return new NextResponse(Buffer.from(item!.document.data, "base64"), { headers: {
        "Content-Type": item!.document.type, "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(item!.document.name)}`,
        "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff",
      } });
    }
    if (method === "PATCH" && path[0] === "applications" && path.length === 2) {
      const data = await body(request); const status = data.status as ApplicationStatus;
      if (!Object.hasOwn(applicationStatuses, status)) fail(400, "حالة الطلب غير صالحة.");
      const note = text(data.note, "note", 3, 600);
      return json(await transaction(state => {
        const item = state.applications.find(a => a.id === path[1]); if (!item) fail(404, "الطلب غير موجود.");
        if (!applicationTransitions[item!.status].includes(status)) fail(409, "انتقال الحالة غير مسموح.");
        item!.status = status; item!.note = note; item!.updatedAt = new Date().toISOString();
        if (status === "active") {
          item!.activatedAt = item!.updatedAt;
          const expiry = new Date(item!.updatedAt); expiry.setUTCFullYear(expiry.getUTCFullYear() + 1); item!.expiresAt = expiry.toISOString();
          item!.issuedMembershipNumber = `DEMO-${item!.reference.slice(4)}`;
        }
        item!.history.push({ status, note, at: item!.updatedAt }); return applicationSummary(item!);
      }));
    }
    return json({ error: "المسار غير موجود." }, 404);
  } catch (error) {
    if (error instanceof JourneyError) return json({ error: error.message, field: error.field }, error.status);
    throw error;
  }
}
