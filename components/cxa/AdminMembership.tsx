"use client";
import { FormEvent, useEffect, useState } from "react";
import { applicationStatuses, applicationTransitions, ApplicationStatus, ApplicationSummary, ImprovementReport, membershipPlans } from "../../domain/membership";
import { api, send } from "../../services/cxa/client";
import { Notice, date } from "./Shared";

export default function AdminMembership({ mode, refreshToken = 0 }: { mode: "applications" | "improvement"; refreshToken?: number }) {
  const [items, setItems] = useState<ApplicationSummary[]>([]);
  const [report, setReport] = useState<ImprovementReport | null>(null);
  const [selected, setSelected] = useState<ApplicationSummary | null>(null);
  const [status, setStatus] = useState<ApplicationStatus>("reviewing");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadedMode, setLoadedMode] = useState<typeof mode | null>(null);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError("");
    const request = mode === "applications"
      ? api<ApplicationSummary[]>("journey/applications", { signal: controller.signal }).then(setItems)
      : api<ImprovementReport>("journey/improvement", { signal: controller.signal }).then(setReport);
    request.then(() => { if (!controller.signal.aborted) setLoadedMode(mode); }).catch(e => { if (e.name !== "AbortError") setError(e.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [mode, refresh, refreshToken]);
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); if (!selected) return;
    const note = new FormData(event.currentTarget).get("note"); setBusy(true); setError("");
    try { await api(`journey/applications/${selected.id}`, { ...send({ status, note }), method: "PATCH" }); setSelected(null); setRefresh(n => n + 1); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const percentage = (a: number, b: number) => b ? `${Math.round(a / b * 100)}٪` : "لا توجد بيانات";
  return <div className="journey-admin">
    <div className="cxa-row spread"><p>{mode === "applications" ? "طلبات التقديم والتجديد التجريبية، منفصلة عن ملاحظات الدعم." : "من الأسئلة الفعلية في النموذج وتقييماتها؛ لا تُخلط مع بيانات العرض المصطنعة."}</p><button className="cxa-button quiet" onClick={() => setRefresh(n => n + 1)}>تحديث</button></div>
    {error && <Notice error>{error}</Notice>}
    {loading && loadedMode !== mode ? <p role="status">جارٍ تحميل البيانات…</p> : mode === "applications" ? <>
      {!items.length && <section className="cxa-panel"><h2>لا توجد طلبات عضوية بعد</h2><p>افتح مساحة العضو، ثم «رحلة العضوية» وقدّم طلبًا تجريبيًا.</p></section>}
      <div className="journey-application-list">{items.map(item => <button key={item.id} className="cxa-panel journey-application-row" onClick={() => { setSelected(item); setStatus(applicationTransitions[item.status][0] || item.status); }}><span><strong>{item.fullName}</strong><small dir="ltr">{item.reference}</small></span><span>{membershipPlans[item.plan].name}<small>{item.kind === "renewal" ? "تجديد" : "تقديم جديد"}</small></span><span className="cxa-badge">{applicationStatuses[item.status]}</span><small>{date(item.createdAt)}</small></button>)}</div>
      {selected && <section className="cxa-panel journey-form"><div className="cxa-row spread"><h2>مراجعة {selected.reference}</h2><button className="cxa-text-button" onClick={() => setSelected(null)}>إغلاق</button></div><p>{selected.fullName} · <bdi>{selected.email}</bdi></p><p>{applicationStatuses[selected.status]} · {selected.note}</p><a className="cxa-button quiet" href={`/api/cxa/journey/applications/${selected.id}/document`}>تنزيل المستند: {selected.document.name}</a>
        {selected.status === "approved" && <Notice>التفعيل هنا يؤكد سدادًا تجريبيًا فقط. لا توجد بوابة دفع فعلية.</Notice>}
        {applicationTransitions[selected.status].length > 0 ? <form onSubmit={save}><label>الحالة التالية<select value={status} onChange={e => setStatus(e.target.value as ApplicationStatus)}>{applicationTransitions[selected.status].map(value => <option key={value} value={value}>{applicationStatuses[value]}</option>)}</select></label><label>السبب أو الخطوة التالية للمتقدّم<textarea name="note" required minLength={3} maxLength={600} rows={3} placeholder={status === "missing_documents" ? "حدد المستند الناقص بالاسم وما يلزم استكماله." : "اكتب تحديثًا واضحًا يظهر للمتقدّم."} /></label><button className="cxa-button primary" disabled={busy}>{busy ? "جارٍ الحفظ…" : "حفظ وإبلاغ المتقدّم داخل صفحة المتابعة"}</button></form> : <p>اكتملت مراجعة هذا الطلب.</p>}
      </section>}
    </> : report && <>
      {report.total < 20 && <Notice>{report.total ? `العينة صغيرة (${report.total} أسئلة). هذه مؤشرات أولية تحتاج مزيدًا من الاختبار.` : "لا توجد أسئلة بعد. اسأل المساعد لتبدأ مؤشرات التحسين بالظهور."}</Notice>}
      <div className="journey-metrics">{[["الإجابة من المصدر", percentage(report.answered, report.total), `${report.answered} من ${report.total} سؤال`], ["وضوح الإجابة", percentage(report.helpful, report.rated), `${report.helpful} تقييم مفيد من ${report.rated}`], ["إكمال النماذج", percentage(report.submitted, report.started), `${report.submitted} مرسل من ${report.started} نموذج بدأ`]].map(([label, value, detail]) => <article className="cxa-panel" key={label}><h2>{label}</h2><strong>{value}</strong><p>{detail}</p></article>)}</div>
      <section className="cxa-panel"><h2>الأسئلة المتكررة وفجوات المحتوى</h2><p className="cxa-caption">تُجمع الصيغ المتشابهة وفق موضوع السؤال. «فجوة» تعني إحالة لغياب إجابة موثقة كاملة.</p><div className="journey-table-wrap"><table className="journey-table"><thead><tr><th>الموضوع</th><th>الأسئلة</th><th>الفجوات</th><th>غير واضحة</th></tr></thead><tbody>{report.groups.map(group => <tr key={group.label}><td><strong>{group.label}</strong><small>{group.examples.join(" · ")}</small></td><td data-label="الأسئلة">{group.count}</td><td data-label="الفجوات">{group.gaps}</td><td data-label="غير واضحة">{group.unclear}</td></tr>)}</tbody></table></div></section>
      <div className="journey-form-grid"><section className="cxa-panel"><h2>تحتاج محتوى معتمدًا</h2>{report.gaps.length ? report.gaps.map(q => <p className="journey-log-item" key={q.id}>{q.text}<small>{date(q.createdAt)}</small></p>) : <p>لا توجد فجوات مسجّلة.</p>}</section><section className="cxa-panel"><h2>إجابات تحتاج توضيحًا</h2>{report.unclear.length ? report.unclear.map(q => <details className="journey-log-item" key={q.id}><summary>{q.text}</summary><p>{q.answer.text}</p></details>) : <p>لا توجد تقييمات «أحتاج مساعدة» بعد.</p>}</section></div>
    </>}
  </div>;
}
