"use client";
import { FormEvent, useEffect, useRef, useState } from "react";
import { applicationStatuses, ApplicationSummary, membershipPlans, Plan } from "../../domain/membership";
import { api, send } from "../../services/cxa/client";
import { useVoiceFormTarget } from "./VoiceForms";
import { membershipVoiceFields } from "../../services/cxa/voice-form";
import { Notice, date } from "./Shared";

type Step = "choose" | "apply" | "track";
export default function MembershipJourney({ initialStep = "choose", initialKind = "new", initialRecord, demo, onBack }: { initialStep?: Step; initialKind?: "new" | "renewal"; initialRecord?: ApplicationSummary; demo: boolean; onBack: () => void }) {
  const [step, setStep] = useState<Step>(initialRecord ? "track" : initialStep);
  const [answers, setAnswers] = useState({ organization: "", student: "", goal: "" });
  const [plan, setPlan] = useState<Plan>("professional");
  const [kind, setKind] = useState<string>(initialKind);
  const [draft, setDraft] = useState({ fullName: "", email: "", membershipNumber: "" });
  const [formId, setFormId] = useState("");
  const [error, setError] = useState("");
  const [field, setField] = useState("");
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [checkMessage, setCheckMessage] = useState("");
  const [checkedAt, setCheckedAt] = useState("");
  const [record, setRecord] = useState<ApplicationSummary | null>(initialRecord || null);
  const [reference, setReference] = useState(initialRecord?.reference || "");
  const [email, setEmail] = useState(initialRecord?.email || "");
  const [copiedReference, setCopiedReference] = useState("");
  const [copyError, setCopyError] = useState("");
  const startRequest = useRef<Promise<{ id: string }> | null>(null);
  useEffect(() => {
    if (step !== "apply" || !demo || formId) return;
    startRequest.current ??= api<{ id: string }>("journey/form-start", send({}));
    startRequest.current.then(r => setFormId(r.id)).catch(e => { setError(e.message); startRequest.current = null; });
  }, [step, demo, formId]);
  const recommended: Plan = answers.organization === "yes" ? "organization" : answers.student === "yes" ? "student" : "professional";
  const complete = Object.values(answers).every(Boolean);
  const switchStep = (next: Step) => { setStep(next); setError(""); setField(""); };
  const upload = async (event: FormEvent<HTMLFormElement>, resubmit = false) => {
    event.preventDefault(); setBusy(true); setError(""); setField(""); setCheckMessage(""); setCheckedAt("");
    const data = new FormData(event.currentTarget);
    if (resubmit) { data.set("reference", reference); data.set("email", email); }
    else { data.set("formId", formId); data.set("plan", plan); data.set("kind", kind); }
    try {
      const response = await fetch(`/api/cxa/journey/${resubmit ? "resubmit" : "applications"}`, { method: "POST", body: data });
      const result = await response.json();
      if (!response.ok) { setField(result.field || ""); throw new Error(result.error); }
      setRecord(result); setReference(result.reference); setEmail(result.email); setStep("track");
      if (!resubmit) { setFormId(""); startRequest.current = null; }
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const lookup = async (event?: FormEvent) => {
    event?.preventDefault();
    if (busy) return;
    setBusy(true); setChecking(true); setError(""); setCheckMessage("");
    try {
      const updated = await api<ApplicationSummary>("journey/track", {
        ...send({ reference, email }), signal: AbortSignal.timeout(10000),
      });
      setRecord(updated);
      setCheckedAt(new Date().toLocaleTimeString("ar-TN", { hour: "2-digit", minute: "2-digit" }));
      setCheckMessage(record && record.updatedAt === updated.updatedAt
        ? "تم التحقق من الحالة؛ لا توجد تحديثات جديدة."
        : record ? "تم تحديث عرض حالة الطلب." : "تم العثور على طلبك وعرض آخر حالة مسجّلة.");
    } catch (e) {
      setError(["TimeoutError", "AbortError"].includes((e as Error).name)
        ? "استغرق التحقق وقتًا أطول من المتوقع. حاول مرة أخرى."
        : (e as Error).message);
    } finally { setBusy(false); setChecking(false); }
  };
  const copyReference = async () => {
    if (!record) return;
    setCopyError("");
    try { await navigator.clipboard.writeText(record.reference); setCopiedReference(record.reference); }
    catch { setCopyError("تعذر النسخ تلقائيًا. يمكنك تحديد الرقم ونسخه يدويًا."); }
  };
  const trackAnother = () => {
    setRecord(null); setReference(""); setEmail(""); setCopiedReference(""); setCopyError(""); setError(""); setCheckMessage(""); setCheckedAt("");
  };
  const voice = useVoiceFormTarget({
    label: "طلب العضوية", formType: "membership", fields: membershipVoiceFields.filter(f => f.key !== "membershipNumber" || kind === "renewal"),
    values: { ...draft, plan, kind }, enabled: step === "apply" && !busy && demo,
    apply: values => {
      setDraft(previous => ({ ...previous, ...Object.fromEntries(Object.entries(values).filter(([key]) => ["fullName","email","membershipNumber"].includes(key))) }));
      if (values.plan) setPlan(values.plan as Plan);
      if (values.kind) setKind(values.kind);
    },
  });
  const inlineError = (name: string) => field === name ? <small className="journey-field-error" role="alert">{error}</small> : null;
  const fileField = <label>المستند المطلوب <span className="cxa-caption">PDF أو JPG أو PNG، حتى ٢ ميجابايت</span>
    <input name="document" type="file" accept="application/pdf,image/png,image/jpeg" required aria-invalid={field === "document"} />{inlineError("document")}</label>;
  return <section className="membership-journey">
    <div className="member-page-heading"><p className="member-overline">رحلة العضوية</p><h1>من أول سؤال، إلى الخطوة التالية.</h1><p>اختر العضوية المناسبة، قدّم طلبك، وتابع حالته بوضوح.</p></div>
    <div className="journey-tabs" aria-label="خطوات العضوية">
      {([["choose", "اختر عضويتك"], ["apply", "التقديم والتجديد"], ["track", "متابعة الطلب"]] as const).map(([id, label]) => <button key={id} onClick={() => switchStep(id)} aria-pressed={step === id} className={step === id ? "active" : ""}>{label}</button>)}
    </div>
    <p className="journey-demo-note">نموذج تجريبي مستقل. الرسوم للاختبار من العرض المرفق؛ لا تمثل رسوم الجمعية. استخدم بيانات ومستندات افتراضية.</p>
    {error && !field && <Notice error>{error}</Notice>}
    {step === "choose" && <>
      <div className="journey-quiz cxa-panel"><h2>ثلاثة أسئلة تساعدك تختار</h2>
        {([
          ["organization", "هل تقدّم باسم جهة أو فريق؟", [["yes", "نعم، باسم جهة"], ["no", "لا، بصفتي فردًا"]]],
          ["student", "هل لديك قيد دراسي ساري؟", [["yes", "نعم، أنا طالب"], ["no", "لا"]]],
          ["goal", "ما هدفك من العضوية؟", [["learn", "التعلّم والتعرّف على المجال"], ["practice", "تطوير الممارسة المهنية"], ["team", "مشاركة المعرفة مع فريقي"]]],
        ] as const).map(([key, label, options]) => <fieldset key={key}><legend>{label}</legend><div className="journey-choices">{options.map(([value, title]) => <label key={value}><input type="radio" name={key} value={value} checked={answers[key] === value} onChange={() => setAnswers(a => ({ ...a, [key]: value }))} /><span>{title}</span></label>)}</div></fieldset>)}
        {complete && <div className="journey-recommendation" role="status"><strong>الخيار المقترح: {membershipPlans[recommended].name}</strong><p>{answers.organization === "yes" ? "لأنك تقدّم باسم جهة؛ تشمل العضوية حتى خمسة منسوبين." : answers.student === "yes" ? "لأن لديك قيدًا دراسيًا ساريًا، وتبدأ برسوم الطالب التجريبية." : "لأنك تنضم كفرد مهتم أو ممارس في مجال تجربة العميل."} {answers.goal === "team" && answers.organization === "no" ? "إذا كان فريقك هو المتقدّم، قارن الخيار المؤسسي أيضًا." : "يمكنك مقارنة الخيارات قبل التقديم."}</p><button className="cxa-button primary" onClick={() => { setPlan(recommended); switchStep("apply"); }}>التقديم بهذا الخيار</button></div>}
      </div>
      <div className="journey-plans">{Object.entries(membershipPlans).map(([id, item]) => <article key={id} className={`cxa-panel ${complete && recommended === id ? "recommended" : ""}`}><h2>{item.name}</h2><p className="journey-price">{item.fee.toLocaleString("ar-SA")} <span>ريال / سنة</span></p><p>{item.audience}</p><small>سنة من تاريخ التفعيل · رسوم تجريبية</small><button className="cxa-button quiet" onClick={() => { setPlan(id as Plan); switchStep("apply"); }}>اختيار العضوية</button></article>)}</div>
    </>}
    {step === "apply" && <form ref={voice.formRef} className="journey-form cxa-panel" onSubmit={e => void upload(e)} onFocusCapture={voice.focus}>
      <h2>طلب عضوية تجريبي</h2>{voice.button}{voice.status}
      {!demo && <Notice>التقديم متاح للعرض التجريبي حاليًا حتى اعتماد المحتوى والربط بنظام الجمعية.</Notice>}
      <div className="journey-form-grid"><label>نوع الطلب<select {...voice.fieldProps("kind")} value={kind} onChange={e => setKind(e.target.value)}><option value="new">طلب جديد</option><option value="renewal">تجديد العضوية</option></select></label>
      <label>نوع العضوية<select {...voice.fieldProps("plan")} value={plan} onChange={e => setPlan(e.target.value as Plan)}>{Object.entries(membershipPlans).map(([id, p]) => <option key={id} value={id}>{p.name}</option>)}</select></label>
      <label>الاسم الكامل<input {...voice.fieldProps("fullName")} value={draft.fullName} onChange={e => setDraft(previous => ({ ...previous, fullName: e.target.value }))} required minLength={2} maxLength={120} autoComplete="name" aria-invalid={field === "fullName"} />{inlineError("fullName")}</label>
      <label>البريد الإلكتروني<input {...voice.fieldProps("email")} value={draft.email} onChange={e => setDraft(previous => ({ ...previous, email: e.target.value }))} type="email" required maxLength={254} dir="ltr" autoComplete="email" aria-invalid={field === "email"} />{inlineError("email")}</label></div>
      {kind === "renewal" && <label>رقم العضوية<input {...voice.fieldProps("membershipNumber")} value={draft.membershipNumber} onChange={e => setDraft(previous => ({ ...previous, membershipNumber: e.target.value }))} required maxLength={120} dir="ltr" placeholder="DEMO-2026" aria-invalid={field === "membershipNumber"} /><small>للتجربة: DEMO-2026، أو رقم عضوية سبق تفعيلها لهذا البريد.</small>{inlineError("membershipNumber")}</label>}
      <p>{membershipPlans[plan].requirement}{plan === "student" ? " مطلوب لعضوية الطالب." : " — متطلب للنموذج فقط، ويحتاج اعتماد الجمعية."}</p>
      {fileField}
      {field === "formId" && inlineError("formId")}
      <div className="cxa-row spread"><span>الرسوم التجريبية: {membershipPlans[plan].fee.toLocaleString("ar-SA")} ريال. لا يتم تحصيل أي مبلغ.</span><button className="cxa-button primary" disabled={busy || !formId || !demo}>{busy ? "جارٍ إرسال الطلب…" : "إرسال الطلب"}</button></div>
    </form>}
    {step === "track" && <>
      {!record && <form className="journey-form cxa-panel" onSubmit={lookup}><h2>اعرف أين وصل طلبك</h2><p>أدخل رقم الطلب والبريد الذي سجلت به معًا.</p><div className="journey-form-grid"><label>رقم الطلب<input required value={reference} onChange={e => { setReference(e.target.value); setRecord(null); }} placeholder="MEM-…" dir="ltr" /></label><label>البريد المسجّل<input required type="email" value={email} onChange={e => { setEmail(e.target.value); setRecord(null); }} dir="ltr" /></label></div><button className="cxa-button primary" disabled={busy}>{busy ? "جارٍ البحث…" : "عرض حالة الطلب"}</button></form>}
      {record && <article className="journey-form cxa-panel" aria-live="polite"><div className="cxa-row spread"><h2>{applicationStatuses[record.status]}</h2><button className="cxa-text-button" onClick={trackAnother}>متابعة طلب آخر</button></div>
        <div className="journey-reference">
          <label htmlFor="application-reference">رقم الطلب</label>
          <div className="journey-reference-controls">
            <input id="application-reference" value={record.reference} readOnly dir="ltr" onFocus={e => e.currentTarget.select()} aria-describedby="application-reference-hint" />
            <button type="button" className="cxa-button quiet" onClick={() => void copyReference()}>{copiedReference === record.reference ? "تم نسخ الرقم" : "نسخ رقم الطلب"}</button>
          </div>
          <small id="application-reference-hint">رقم صادر من النظام، ثابت لهذا الطلب. احتفظ به للمتابعة.</small>
          <span className="journey-copy-status" role="status">{copyError || (copiedReference === record.reference ? "تم نسخ رقم الطلب." : "")}</span>
        </div>
        <p>البريد المسجّل: <bdi>{record.email}</bdi></p>
        <div className="journey-status-check">
          <button type="button" className="cxa-button quiet journey-refresh" disabled={busy} aria-busy={checking} onClick={() => void lookup()}>{checking ? "جارٍ التحقق من الحالة…" : "التحقق من آخر حالة"}</button>
          <p className="cxa-caption">يعرض هذا الزر آخر تحديث من فريق العضوية.</p>
          <div className="journey-check-result" role="status" aria-live="polite">
            {checking ? "نتحقق من آخر حالة مسجّلة لطلبك…" : checkMessage}
            {!checking && checkedAt && <small>آخر تحقق: {checkedAt}</small>}
          </div>
        </div>
        <p>{membershipPlans[record.plan].name} · {record.fullName}</p><div className="journey-recommendation"><strong>الخطوة التالية</strong><p>{record.note}</p>{record.status === "approved" && <p>السداد الإلكتروني مؤجّل في هذا النموذج؛ يفعّل الموظف العضوية بعد تأكيد السداد التجريبي.</p>}</div>
        {record.issuedMembershipNumber && <p>رقم العضوية: <bdi>{record.issuedMembershipNumber}</bdi> · تنتهي في {date(record.expiresAt!)}</p>}
        <ol className="journey-timeline">{record.history.map((item, i) => <li key={i}><strong>{applicationStatuses[item.status]}</strong><p>{item.note}</p><small>{date(item.at)}</small></li>)}</ol>
        {record.status === "missing_documents" && <form onSubmit={e => void upload(e, true)}><h3>استكمال المستند المطلوب</h3>{fileField}<button className="cxa-button primary" disabled={busy}>إرسال المستند للمراجعة</button></form>}
        <div className="journey-completion-actions">
          <button type="button" className="cxa-button primary" onClick={onBack}>العودة للمساعدة</button>
          <button type="button" className="cxa-button quiet" disabled={busy} onClick={trackAnother}>متابعة طلب آخر</button>
        </div>
      </article>}
    </>}
  </section>;
}
