"use client";
import { urgencyOf } from "../../domain/operations";
import type { AdminPanelProps } from "./AdminPanel.types";
import { Icon, Notice, date } from "./Shared";
import { percent } from "./DashboardWidgets";
import {
  feedbackStatuses,
  recommendationStatuses,
  services,
} from "../../domain/types";
export default function AdminOverview({
  report,
  metrics,
  filter,
  setTab,
  setSelected,
}: Pick<
  AdminPanelProps,
  "report" | "metrics" | "filter" | "setTab" | "setSelected"
>) {
  const queue = report.queue || [];
  const urgent = queue.filter((f) =>
    ["dangerous", "high"].includes(urgencyOf(f)),
  );
  const proposed = report.recommendations.filter(
    (r) => r.status === "proposed",
  );
  return (
    <>
      <div className="ops-summary">
        <button
          onClick={() => {
            filter({ status: undefined });
            setTab("feedback");
          }}
        >
          <span className="ops-summary-icon">
            <Icon name="message" />
          </span>
          <div>
            <strong>{queue.length}</strong>
            <span>طلبًا ينتظر المتابعة</span>
          </div>
          <Icon name="arrow" size={17} />
        </button>
        <button
          onClick={() => {
            if (urgent[0]) setSelected(urgent[0]);
          }}
          disabled={!urgent.length}
        >
          <span className="ops-summary-icon urgent">
            <Icon name="journey" />
          </span>
          <div>
            <strong>{urgent.length}</strong>
            <span>طلبات بأولوية مرتفعة</span>
          </div>
          <Icon name="arrow" size={17} />
        </button>
        <button onClick={() => setTab("recommendations")}>
          <span className="ops-summary-icon">
            <Icon name="bulb" />
          </span>
          <div>
            <strong>{proposed.length}</strong>
            <span>تحسينات تنتظر المراجعة</span>
          </div>
          <Icon name="arrow" size={17} />
        </button>
      </div>
      <div className="restore-quick-links">
        <button onClick={() => setTab("tasks")}>
          مهام مفتوحة{" "}
          <strong>
            {
              report.tasks.filter(
                (t) => !["completed", "cancelled"].includes(t.status),
              ).length
            }
          </strong>
          <Icon name="arrow" size={16} />
        </button>
        <button
          onClick={() => {
            filter({ repeated: "true" });
            setTab("feedback");
          }}
        >
          سجلات متكررة <strong>{metrics.repeated}</strong>
          <Icon name="arrow" size={16} />
        </button>
        <button
          onClick={() => {
            filter({ overdue: "true" });
            setTab("feedback");
          }}
        >
          متابعة متأخرة <strong>{metrics.overdue}</strong>
          <Icon name="arrow" size={16} />
        </button>
        <button onClick={() => setTab("analytics")}>
          التحليلات والتوزيعات <Icon name="chart" size={16} />
        </button>
      </div>
      <div className="ops-main-grid">
        <section className="cxa-panel ops-queue">
          <div className="cxa-panel-heading">
            <div>
              <p className="cxa-eyebrow">ابدأ من هنا</p>
              <h2>أعضاء ينتظرون مساعدتك</h2>
            </div>
            <button
              className="cxa-text-button"
              onClick={() => setTab("feedback")}
            >
              كل الطلبات <Icon name="arrow" size={16} />
            </button>
          </div>
          <p className="ops-explainer">
            الأولوية المرتفعة أولًا، ثم الطلبات الأقدم.
          </p>
          <div className="ops-queue-list">
            {queue.slice(0, 5).map((item) => (
              <button key={item.id} onClick={() => setSelected(item)}>
                <span
                  className={`ops-priority ${item.analysis.priority === "high" ? "high" : ""}`}
                />
                <div>
                  <div className="cxa-row spread">
                    <strong>{item.analysis.summary}</strong>
                    <span className="cxa-badge">
                      {feedbackStatuses[item.status]}
                    </span>
                  </div>
                  <p>
                    {services[item.service]} <span>·</span>{" "}
                    {item.owner || "لم يُعيّن مسؤول"}
                  </p>
                  <small>
                    منذ {date(item.createdAt)} {item.demo ? "· تجريبي" : ""}
                  </small>
                </div>
                <Icon name="arrow" size={18} />
              </button>
            ))}
          </div>
          {!queue.length && (
            <div className="member-empty">
              <Icon name="check" size={30} />
              <h3>كل الطلبات تمت متابعتها</h3>
              <p>ستظهر هنا الطلبات المفتوحة ضمن الفلاتر الحالية.</p>
            </div>
          )}
        </section>
        <aside className="ops-insight-column">
          <section className="cxa-panel ops-friction">
            <div className="cxa-panel-heading">
              <div>
                <p className="cxa-eyebrow">فرص التحسين</p>
                <h2>مشكلات تتكرر</h2>
              </div>
              <Icon name="journey" />
            </div>
            {metrics.byTopic.slice(0, 4).map((item) => (
              <button
                key={item.topic}
                onClick={() => {
                  filter({ topic: item.topic });
                  setTab("feedback");
                }}
              >
                <div>
                  <strong>{item.label}</strong>
                  <small>{item.count} ملاحظة داعمة</small>
                </div>
                <Icon name="arrow" size={17} />
              </button>
            ))}
            {!metrics.byTopic.length && (
              <Notice>تظهر الأنماط عندما تتوفر ملاحظات.</Notice>
            )}
          </section>
          <section className="ops-satisfaction">
            <span>رضا الأعضاء عن الخدمة</span>
            <strong>{percent(metrics.csat)}</strong>
            <p>
              {metrics.surveyCount
                ? `بناءً على ${metrics.surveyCount} تقييمًا صريحًا ضمن الفلاتر.`
                : "لا توجد تقييمات للخدمة ضمن الفلاتر الحالية."}
            </p>
            <button
              className="cxa-text-button"
              onClick={() => setTab("reports")}
            >
              عرض مؤشرات التجربة <Icon name="arrow" size={16} />
            </button>
          </section>
        </aside>
      </div>
      <section className="cxa-panel ops-improvements">
        <div className="cxa-panel-heading">
          <div>
            <p className="cxa-eyebrow">من الملاحظة إلى الأثر</p>
            <h2>خطوات تحسين التجربة</h2>
          </div>
          <button
            className="cxa-text-button"
            onClick={() => setTab("recommendations")}
          >
            إدارة التحسينات <Icon name="arrow" size={16} />
          </button>
        </div>
        <div className="ops-improvement-list">
          {report.recommendations.slice(0, 3).map((rec) => (
            <button key={rec.id} onClick={() => setTab("recommendations")}>
              <span className="cxa-badge">
                {recommendationStatuses[rec.status]}
              </span>
              <h3>{rec.title}</h3>
              <p>
                {rec.evidenceIds.length} ملاحظة داعمة ·{" "}
                {rec.owner || "بانتظار تعيين مسؤول"}
              </p>
              <span className="ops-improvement-link">
                مراجعة الأدلة والخطوة التالية <Icon name="arrow" size={16} />
              </span>
            </button>
          ))}
        </div>
        {!report.recommendations.length && (
          <Notice>لا توجد توصيات ضمن الفلاتر الحالية.</Notice>
        )}
      </section>
    </>
  );
}
