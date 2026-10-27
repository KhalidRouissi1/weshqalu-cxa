"use client";
import type { AdminPanelProps } from "./AdminPanel.types";
import {
  FeedbackStatus,
  Service,
  feedbackStatuses,
  services,
} from "../../domain/types";
import { KPI, SentimentChart } from "./DashboardWidgets";
import { Icon, Notice } from "./Shared";
export default function AdminAnalytics({
  report,
  metrics,
  filter,
  setTab,
  openEvidence,
  evidence,
  setSelected,
}: Pick<
  AdminPanelProps,
  | "report"
  | "metrics"
  | "filter"
  | "setTab"
  | "openEvidence"
  | "evidence"
  | "setSelected"
>) {
  return (
    <>
      <div className="cxa-kpi-grid">
        <KPI
          label="السجلات"
          value={String(metrics.total)}
          detail="ضمن الفلاتر الحالية"
          icon="message"
        />
        <KPI
          label="مرتفعة وحرجة"
          value={String(metrics.urgent)}
          detail="تحتاج مراجعة الأولوية"
          icon="journey"
        />
        <KPI
          label="موضوعات متكررة"
          value={String(metrics.repeated)}
          detail="سجلات تشترك في الموضوع والخدمة والموقع"
          icon="bulb"
        />
        <KPI
          label="متابعة متأخرة"
          value={String(metrics.overdue)}
          detail="مواعيد داخلية حددها الفريق"
          icon="chart"
        />
      </div>
      <div className="restore-analytics-grid">
        <section className="cxa-panel">
          <h2>التوزيع حسب الفريق / الخدمة</h2>
          {metrics.byService.map((item) => (
            <button
              className="restore-distribution-row"
              key={item.service}
              onClick={() => {
                filter({ service: item.service as Service });
                setTab("feedback");
              }}
            >
              <span>{services[item.service as Service]}</span>
              <strong>{item.count}</strong>
              <Icon name="arrow" size={16} />
            </button>
          ))}
        </section>
        <section className="cxa-panel">
          <h2>حالات المعالجة</h2>
          {metrics.byStatus.map((item) => (
            <button
              className="restore-distribution-row"
              key={item.status}
              onClick={() => {
                filter({ status: item.status as FeedbackStatus });
                setTab("feedback");
              }}
            >
              <span>{feedbackStatuses[item.status as FeedbackStatus]}</span>
              <strong>{item.count}</strong>
            </button>
          ))}
        </section>
        <section className="cxa-panel">
          <h2>نبرة الحديث</h2>
          <SentimentChart values={metrics.sentiment} />
          <p className="cxa-caption">تحليل المشاعر مستقل عن تقييم الخدمة.</p>
        </section>
        <section className="cxa-panel">
          <h2>المدن والمواقع المسجلة</h2>
          {metrics.byCity.map((item) => (
            <button
              className="restore-distribution-row"
              key={item.city}
              onClick={() => {
                filter({ city: item.city });
                setTab("feedback");
              }}
            >
              <span>{item.city}</span>
              <strong>{item.count}</strong>
              <Icon name="arrow" size={16} />
            </button>
          ))}
          {!metrics.byCity.length && (
            <Notice>
              لم تُسجّل مواقع ضمن هذه البيانات. تظهر هنا عند إضافتها مع
              الملاحظات.
            </Notice>
          )}
        </section>
      </div>
      <section className="cxa-panel restore-repeated-panel">
        <div className="cxa-panel-heading">
          <div>
            <h2>المشكلات المتكررة والأسباب المحتملة</h2>
            <p>راجع الأدلة قبل اعتماد سبب أو إجراء.</p>
          </div>
          <button
            className="cxa-text-button"
            onClick={() => {
              filter({ repeated: "true" });
              setTab("feedback");
            }}
          >
            عرض السجلات المتكررة <Icon name="arrow" size={16} />
          </button>
        </div>
        {report.problems
          .filter((p) => p.evidenceIds.length > 1)
          .map((problem) => (
            <article key={problem.id} className="restore-problem">
              <div>
                <h3>{problem.title}</h3>
                <p>{problem.hypothesis}</p>
              </div>
              <button
                className="cxa-button quiet small"
                onClick={() => openEvidence(problem.id)}
              >
                مراجعة {problem.evidenceIds.length} ملاحظة
              </button>
            </article>
          ))}
        {!!evidence.length && (
          <div className="restore-evidence-list">
            <h3>الأدلة المرتبطة</h3>
            {evidence.map((record) => (
              <button
                className="restore-distribution-row"
                key={record.id}
                onClick={() => setSelected(record)}
              >
                <span>{record.text}</span>
                <Icon name="arrow" size={16} />
              </button>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
