"use client";
import { FormEvent, useState } from "react";
import { Feedback, services } from "../../domain/types";
import { api, send } from "../../services/cxa/client";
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
      <form onSubmit={submit}>
        <div className="restore-form-row">
          <label>
            الاسم
            <input
              name="fullName"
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
              name="phone"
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
          <select name="service">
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
            name="text"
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
              <input name="city" maxLength={120} />
            </label>
            <label>
              المنطقة / المحافظة
              <input name="district" maxLength={120} />
            </label>
          </div>
          <label>
            الحي / الموقع
            <input name="neighborhood" maxLength={120} />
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
