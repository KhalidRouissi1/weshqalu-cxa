"use client";
import { FormEvent, useState } from "react";
import { Feedback, services } from "../../domain/types";
import { api, send } from "../../services/cxa/client";
import { useVoiceFormTarget } from "./VoiceForms";
import { supportVoiceFields } from "../../services/cxa/voice-form";
import { Icon, Notice } from "./Shared";
export default function SubmissionForm({
  onSubmitted,
  onCancel,
  demo,
}: {
  onSubmitted: (record: Feedback) => void;
  onCancel: () => void;
  demo: boolean;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [draft, setDraft] = useState({ fullName: "", phone: "", text: "", service: "membership", city: "", district: "", neighborhood: "" });
  const voice = useVoiceFormTarget({ label: "ملاحظة للفريق", formType: "support", fields: supportVoiceFields, values: draft, enabled: !busy, apply: values => setDraft(previous => ({ ...previous,...values })) });
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    setBusy(true);
    setError("");
    try {
      const record = await api<Feedback>(
        "feedback",
        send({
          text: fields.text,
          service: fields.service,
          details: {
            fullName: fields.fullName,
            phone: fields.phone,
            city: fields.city,
            district: fields.district,
            neighborhood: fields.neighborhood,
          },
        }),
      );
      onSubmitted(record);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="member-submission">
      <button className="cxa-text-button" onClick={onCancel}>
        <Icon name="arrow" size={16} />
        العودة للمساعدة
      </button>
      <div className="member-page-heading">
        <p className="member-overline">ملاحظتك وتفاصيلها، في مكان واحد</p>
        <h1>إرسال ملاحظة جديدة</h1>
        <p>اكتب ما حدث، وحدد الخدمة ليصل الطلب إلى الفريق المناسب.</p>
      </div>
      {error && <Notice error>{error}</Notice>}
      <form ref={voice.formRef} onSubmit={submit} onFocusCapture={voice.focus}>{voice.button}{voice.status}
        <div className="restore-form-row">
          <label>
            الاسم
            <input
              {...voice.fieldProps("fullName")} value={draft.fullName} onChange={e => setDraft(previous => ({ ...previous, fullName: e.target.value }))}
              minLength={2}
              maxLength={120}
              placeholder="اسمك أو اسم تجريبي"
              required
              autoComplete="name"
            />
          </label>
          <label>
            رقم التواصل (اختياري)
            <input
              {...voice.fieldProps("phone")} value={draft.phone} onChange={e => setDraft(previous => ({ ...previous, phone: e.target.value }))}
              type="tel"
              maxLength={25}
              autoComplete="tel"
              dir="ltr"
              placeholder="05xxxxxxxx"
            />
          </label>
        </div>
        <label>
          الخدمة
          <select {...voice.fieldProps("service")} value={draft.service} onChange={e => setDraft(previous => ({ ...previous, service: e.target.value }))}>
            {Object.entries(services).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          وصف الملاحظة
          <textarea
            {...voice.fieldProps("text")} value={draft.text} onChange={e => setDraft(previous => ({ ...previous, text: e.target.value }))}
            minLength={5}
            maxLength={8000}
            rows={6}
            placeholder="اشرح المشكلة أو الاقتراح، وأي تفاصيل تساعد الفريق في متابعته…"
            required
          />
        </label>
        <details className="restore-location">
          <summary>إضافة مدينة وموقع (اختياري)</summary>
          <div className="restore-form-row">
            <label>
              المدينة
              <input {...voice.fieldProps("city")} value={draft.city} onChange={e => setDraft(previous => ({ ...previous, city: e.target.value }))} maxLength={120} />
            </label>
            <label>
              المنطقة / المحافظة
              <input {...voice.fieldProps("district")} value={draft.district} onChange={e => setDraft(previous => ({ ...previous, district: e.target.value }))} maxLength={120} />
            </label>
          </div>
          <label>
            الحي / الموقع
            <input {...voice.fieldProps("neighborhood")} value={draft.neighborhood} onChange={e => setDraft(previous => ({ ...previous, neighborhood: e.target.value }))} maxLength={120} />
          </label>
        </details>
        <div className="cxa-row spread">
          <p className="cxa-caption">
            {demo
              ? "طلب تجريبي؛ لا يُرسل إلى الجمعية. استخدم بيانات افتراضية."
              : "تُستخدم التفاصيل لمتابعة الملاحظة."}
          </p>
          <button className="cxa-button primary" disabled={busy}>
            {busy ? "جارٍ تسجيل الملاحظة…" : "إرسال الملاحظة"}
            <Icon name="arrow" size={18} />
          </button>
        </div>
      </form>
    </section>
  );
}
