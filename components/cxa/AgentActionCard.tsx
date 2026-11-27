"use client";
import { FormEvent, useEffect, useId, useRef, useState } from "react";
import { AgentAction, AgentPayload, AgentResult } from "../../domain/agent";
import { applicationStatuses, membershipPlans } from "../../domain/membership";
import { services } from "../../domain/types";
import { api, send } from "../../services/cxa/client";
import { useVoiceFormTarget } from "./VoiceForms";
import { membershipVoiceFields, supportVoiceFields } from "../../services/cxa/voice-form";
import { Icon, Notice } from "./Shared";

export default function AgentActionCard({ initial, initialResult, onChange, onOpen }: {
  initial: AgentAction;
  initialResult?: AgentResult;
  onChange: (action: AgentAction, result?: AgentResult) => void;
  onOpen: (result: AgentResult) => void;
}) {
  const [action, setAction] = useState(initial);
  const [payload, setPayload] = useState(initial.payload);
  const [result, setResult] = useState(initialResult);
  const [reviewing, setReviewing] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [syncing, setSyncing] = useState(true);
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const id = useId();
  const card = useRef<HTMLElement>(null);
  useEffect(() => {
    if (reviewing || result) card.current?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [reviewing, result]);
  const membership = action.type === "membership";
  useEffect(() => {
    let active = true;
    api<{ action: AgentAction; result?: AgentResult }>(`agent/actions/${initial.id}`)
      .then(r => { if (active) { setAction(r.action); setPayload(r.action.payload); setResult(r.result); } })
      .catch(e => { if (active) setError(e.message); })
      .finally(() => { if (active) setSyncing(false); });
    return () => { active = false; };
  }, [initial.id]);
  const voice = useVoiceFormTarget({
    label: membership ? "طلب العضوية" : "ملاحظة للفريق", formType: action.type,
    fields: membership ? membershipVoiceFields.filter(f => f.key !== "membershipNumber" || payload.kind === "renewal") : supportVoiceFields.filter(f => ["fullName","phone","text","service"].includes(f.key)),
    values: payload,
    enabled: action.status === "draft" && !reviewing && !busy && !syncing,
    apply: values => setPayload(previous => ({ ...previous, ...values })),
  });
  const update = (key: keyof AgentPayload, value: string) => setPayload(p => ({ ...p, [key]: value }));
  const review = async (event: FormEvent) => {
    event.preventDefault(); if (busy) return;
    if (membership && (!file || file.size > 2 * 1024 * 1024)) { setError("أرفق مستندًا حتى ٢ ميجابايت."); return; }
    setBusy(true); setError("");
    try {
      const next = await api<{ action: AgentAction }>(`agent/actions/${action.id}`, { method: "PATCH", body: JSON.stringify({ revision: action.revision, payload }) });
      setAction(next.action); setPayload(next.action.payload); setReviewing(true); onChange(next.action);
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };
  const confirm = async () => {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const fields = new FormData(); fields.set("confirmed", "true"); fields.set("revision", String(action.revision));
      if (membership && file) fields.set("document", file);
      const controller = AbortSignal.timeout(25000);
      const response = await fetch(`/api/cxa/agent/actions/${action.id}/confirm`, { method: "POST", body: fields, signal: controller });
      const next = await response.json();
      if (!response.ok) throw new Error(next.error || "تعذر إكمال الإرسال.");
      setAction(next.action); setResult(next.result); setFile(null); onChange(next.action, next.result);
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };
  const cancel = async () => {
    setBusy(true); setError("");
    try { const next = await api<{ action: AgentAction }>(`agent/actions/${action.id}/cancel`, send({})); setAction(next.action); setFile(null); onChange(next.action); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };
  const reference = result?.type === "membership" ? result.application.reference : result?.request.reference;
  return <section ref={card} className="agent-action-card" aria-labelledby={`${id}-title`} aria-busy={busy}>
    <div className="agent-action-heading"><Icon name={membership ? "book" : "message"} /><h3 id={`${id}-title`}>{membership ? "نجهّز طلب عضويتك هنا" : "نجهّز متابعتك مع الفريق"}</h3></div>
    {error && <Notice error>{error}</Notice>}
    {action.status === "cancelled" ? <p role="status">أُلغيت المسودة. لم يُرسل أي طلب.</p> : result ? <div className="agent-action-result" role="status">
      <strong>{action.demo ? "أُرسل الطلب التجريبي بنجاح" : "أُرسل طلبك بنجاح"}</strong>
      <label htmlFor={`${id}-reference`}>رقم الطلب</label>
      <div className="journey-reference-controls"><input id={`${id}-reference`} readOnly value={reference || ""} dir="ltr" onFocus={e => e.currentTarget.select()} /><button className="cxa-button quiet" onClick={async () => { try { await navigator.clipboard.writeText(reference!); setCopied(true); } catch { setError("يمكنك تحديد الرقم ونسخه يدويًا."); } }}>{copied ? "تم النسخ" : "نسخ الرقم"}</button></div>
      <p>{result.type === "membership" ? `${applicationStatuses[result.application.status]} · ${result.application.note}` : "استلمنا الملاحظة للمتابعة. ستجد تحديثات الفريق في طلباتك."}</p>
      <button className="cxa-button primary" onClick={() => onOpen(result)}>عرض حالة الطلب <Icon name="arrow" size={16} /></button>
    </div> : action.status === "confirmed" ? <p role="status">أُرسل الطلب بالفعل. جارٍ استعادة نتيجته…</p> : reviewing ? <div className="agent-review">
      <p className="agent-draft-state">٢ · راجع التفاصيل قبل الإرسال</p>
      <dl>
        <div><dt>الاسم</dt><dd>{payload.fullName}</dd></div>
        {membership ? <><div><dt>البريد</dt><dd><bdi>{payload.email}</bdi></dd></div><div><dt>العضوية</dt><dd>{membershipPlans[payload.plan].name} · {payload.kind === "renewal" ? "تجديد" : "طلب جديد"}</dd></div>{payload.kind === "renewal" && <div><dt>رقم العضوية</dt><dd><bdi>{payload.membershipNumber}</bdi></dd></div>}<div><dt>المستند</dt><dd>{file?.name}</dd></div><div><dt>الرسوم التجريبية</dt><dd>{membershipPlans[payload.plan].fee.toLocaleString("ar-SA")} ريال · لا يتم تحصيل مبلغ</dd></div></> : <><div><dt>الخدمة</dt><dd>{services[payload.service]}</dd></div>{payload.phone && <div><dt>التواصل</dt><dd><bdi>{payload.phone}</bdi></dd></div>}<div><dt>الملاحظة</dt><dd>{payload.text}</dd></div></>}
      </dl>
      <p>لم يُرسل الطلب بعد. {action.demo ? "هذا طلب تجريبي لا يُرسل إلى الجمعية؛ استخدم بيانات افتراضية." : "سيُسجل للفريق بعد تأكيدك."}</p>
      <div className="agent-action-buttons"><button className="cxa-button primary" disabled={busy} onClick={() => void confirm()}>{busy ? "جارٍ تأكيد الإرسال…" : action.demo ? "أؤكد البيانات وأرسل الطلب التجريبي" : "أؤكد البيانات وأرسل الطلب"}</button><button className="cxa-button quiet" disabled={busy} onClick={() => setReviewing(false)}>تعديل البيانات</button><button className="cxa-text-button" disabled={busy} onClick={() => void cancel()}>إلغاء المسودة</button></div>
    </div> : <form ref={voice.formRef} className="agent-action-form" onSubmit={review} onFocusCapture={voice.focus}>{voice.button}{voice.status}<fieldset className="agent-fields" disabled={busy || syncing}>
      <p className="agent-draft-state">١ · مسودة قابلة للتعديل — لم تُرسل</p>
      {membership && <div className="restore-form-row"><label>نوع العضوية<select {...voice.fieldProps("plan")} value={payload.plan} onChange={e => update("plan", e.target.value)}>{Object.entries(membershipPlans).map(([key,p]) => <option value={key} key={key}>{p.name}</option>)}</select></label><label>نوع الطلب<select {...voice.fieldProps("kind")} value={payload.kind} onChange={e => update("kind",e.target.value)}><option value="new">طلب جديد</option><option value="renewal">تجديد العضوية</option></select></label></div>}
      <div className="restore-form-row"><label>الاسم الكامل<input required minLength={2} maxLength={120} autoComplete="name" {...voice.fieldProps("fullName")} value={payload.fullName} onChange={e => update("fullName",e.target.value)} /></label>{membership ? <label>البريد الإلكتروني<input required type="email" maxLength={254} autoComplete="email" dir="ltr" {...voice.fieldProps("email")} value={payload.email} onChange={e => update("email",e.target.value)} /></label> : <label>رقم التواصل (اختياري)<input type="tel" maxLength={25} dir="ltr" {...voice.fieldProps("phone")} value={payload.phone} onChange={e => update("phone",e.target.value)} /></label>}</div>
      {membership ? <>
        {payload.kind === "renewal" && <label>رقم العضوية<input required maxLength={120} dir="ltr" {...voice.fieldProps("membershipNumber")} value={payload.membershipNumber} onChange={e => update("membershipNumber",e.target.value)} /><small>للتجربة: DEMO-2026، أو رقم عضوية سبق تفعيلها لهذا البريد.</small></label>}
        <label>{membershipPlans[payload.plan].requirement}<input type="file" required={!file} accept="application/pdf,image/png,image/jpeg" onChange={e => setFile(e.target.files?.[0] || null)} /><small>PDF أو JPG أو PNG، حتى ٢ ميجابايت. المستند لا يُرفع إلا بعد تأكيد الإرسال.{file ? ` المحدد: ${file.name}` : ""}</small></label>
        <p className="cxa-caption">رسوم تجريبية: {membershipPlans[payload.plan].fee.toLocaleString("ar-SA")} ريال. لا يتم تحصيل أي مبلغ.</p>
      </> : <><label>الخدمة<select {...voice.fieldProps("service")} value={payload.service} onChange={e => update("service",e.target.value)}>{Object.entries(services).map(([key,label]) => <option value={key} key={key}>{label}</option>)}</select></label><label>وصف الملاحظة<textarea required minLength={5} maxLength={8000} rows={4} {...voice.fieldProps("text")} value={payload.text} onChange={e => update("text",e.target.value)} /></label></>}
      <div className="agent-action-buttons"><button className="cxa-button primary" disabled={busy}>{busy ? "جارٍ تجهيز المراجعة…" : "مراجعة الطلب"}</button><button type="button" className="cxa-text-button" disabled={busy} onClick={() => void cancel()}>إلغاء المسودة</button></div>
    </fieldset></form>}
  </section>;
}
