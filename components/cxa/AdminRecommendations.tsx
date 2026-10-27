"use client";
import type { AdminPanelProps } from "./AdminPanel.types";
import { recommendationStatuses } from "../../domain/types";
import { send } from "../../services/cxa/client";
import { DemoBadge, Icon, Notice, date } from "./Shared";
import { nextRecommendation, percent } from "./DashboardWidgets";
export default function AdminRecommendations({
  report,
  busy,
  mutate,
  evidence,
  setEvidence,
  openEvidence,
}: Pick<
  AdminPanelProps,
  "report" | "busy" | "mutate" | "evidence" | "setEvidence" | "openEvidence"
>) {
  return (
    <>
      <div className="cxa-section-heading">
        <div>
          <h2>من الملاحظة إلى إجراء واضح</h2>
          <p>الأسباب فرضيات تحتاج تحققًا. راجع الأدلة قبل اعتماد الإجراء.</p>
        </div>
      </div>
      <div className="cxa-recommendation-grid">
        {report.recommendations.map((rec) => (
          <article key={rec.id} className="cxa-panel cxa-recommendation">
            <div className="cxa-row spread">
              <span className="cxa-badge">
                {recommendationStatuses[rec.status]}
              </span>
              <DemoBadge demo={rec.demo} />
            </div>
            <h3>{rec.title}</h3>
            <small>
              {rec.method === "ai"
                ? "صياغة بالذكاء الاصطناعي · تحتاج مراجعة"
                : "توصية إرشادية من نمط الموضوع"}
            </small>
            <p>{rec.action}</p>
            <div className="cxa-hypothesis">
              <strong>فرضية تحتاج تحققًا</strong>
              <p>
                {
                  report.problems.find((p) => p.id === rec.problemId)
                    ?.hypothesis
                }
              </p>
            </div>
            <dl>
              <div>
                <dt>المسؤول</dt>
                <dd>{rec.owner}</dd>
              </div>
              <div>
                <dt>مؤشر النجاح</dt>
                <dd>{rec.metric}</dd>
              </div>
            </dl>
            <form
              className="rec-owner-form"
              onSubmit={(event) => {
                event.preventDefault();
                const owner = String(
                  new FormData(event.currentTarget).get("owner") || "",
                ).trim();
                void mutate(
                  `recommendations/${rec.id}`,
                  {
                    method: "PATCH",
                    body: JSON.stringify({ status: rec.status, owner }),
                  },
                  "حُفظ المسؤول عن التحسين.",
                );
              }}
            >
              <label htmlFor={`owner-${rec.id}`}>المسؤول عن التنفيذ</label>
              <div>
                <input
                  key={rec.owner}
                  id={`owner-${rec.id}`}
                  name="owner"
                  defaultValue={rec.owner}
                  minLength={2}
                  maxLength={120}
                  required
                />
                <button className="cxa-button quiet small" disabled={busy}>
                  حفظ
                </button>
              </div>
            </form>
            <div className="cxa-row spread">
              <button
                className="cxa-text-button"
                onClick={() => openEvidence(rec.problemId)}
              >
                {rec.evidenceIds.length} ملاحظة داعمة
                <Icon name="arrow" size={15} />
              </button>
              {nextRecommendation[rec.status] && (
                <button
                  className="cxa-button primary small"
                  disabled={busy}
                  onClick={() =>
                    mutate(
                      `recommendations/${rec.id}`,
                      {
                        method: "PATCH",
                        body: JSON.stringify({
                          status: nextRecommendation[rec.status],
                        }),
                      },
                      "تم تحديث التوصية.",
                    )
                  }
                >
                  {
                    (
                      {
                        approved: "اعتماد التوصية",
                        in_progress: "بدء التنفيذ",
                        implemented: "تسجيل اكتمال التنفيذ",
                        monitoring: "بدء قياس الأثر",
                      } as Record<string, string>
                    )[nextRecommendation[rec.status]!]
                  }
                </button>
              )}
            </div>
            {rec.status === "proposed" && (
              <button
                className="cxa-text-button cxa-ai-button"
                disabled={busy || !report.aiConfigured}
                onClick={() =>
                  mutate(
                    "recommendations/generate",
                    send({ id: rec.id }),
                    "وُلّدت صياغة من الملاحظات الداعمة؛ راجعها قبل الاعتماد.",
                  )
                }
              >
                صياغة بالذكاء الاصطناعي
                {!report.aiConfigured && <small>الخدمة غير متصلة</small>}
              </button>
            )}
            {rec.impact && (
              <div className="cxa-impact">
                <strong>
                  مقارنة {rec.impact.days} يومًا قبل التنفيذ وبعده
                </strong>
                <div className="cxa-impact-numbers">
                  <div>
                    <small>قبل</small>
                    <b>{percent(rec.impact.before.rate)}</b>
                    <small>
                      {rec.impact.before.affected} من {rec.impact.before.total}{" "}
                      ملاحظة
                    </small>
                  </div>
                  <Icon name="arrow" />
                  <div>
                    <small>
                      بعد {rec.impact.complete ? "" : "· الفترة غير مكتملة"}
                    </small>
                    <b>{percent(rec.impact.after.rate)}</b>
                    <small>
                      {rec.impact.after.affected} من {rec.impact.after.total}{" "}
                      ملاحظة
                    </small>
                  </div>
                </div>
                <p>
                  {rec.impact.complete
                    ? rec.impact.changePoints === null
                      ? "البيانات غير كافية للمقارنة."
                      : `التغير: ${rec.impact.changePoints > 0 ? "+" : ""}${rec.impact.changePoints} نقطة مئوية.`
                    : `تكتمل الفترة في ${date(rec.impact.endsAt)}.`}
                </p>
                <small>{rec.impact.note}</small>
              </div>
            )}
          </article>
        ))}
      </div>
      {!report.recommendations.length && (
        <Notice>
          لا توجد توصيات مرتبطة بالفلاتر الحالية. تظهر عند وجود ملاحظتين حول
          موضوع واحد.
        </Notice>
      )}
      {!!evidence.length && (
        <section className="cxa-panel cxa-evidence">
          <div className="cxa-row spread">
            <h3>الملاحظات الداعمة</h3>
            <button className="cxa-text-button" onClick={() => setEvidence([])}>
              إغلاق ×
            </button>
          </div>
          {evidence.map((record) => (
            <blockquote key={record.id}>
              <DemoBadge demo={record.demo} />
              <p>{record.text}</p>
              <small dir="ltr">{record.reference}</small>
            </blockquote>
          ))}
        </section>
      )}
    </>
  );
}
