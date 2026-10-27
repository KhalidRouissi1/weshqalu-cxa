"use client";
import { DashboardReport } from "../../domain/report";
import {
  Stage,
  RecommendationStatus,
  FeedbackStatus,
  stages,
} from "../../domain/types";
import { Icon } from "./Shared";
export const nextRecommendation: Record<
  RecommendationStatus,
  RecommendationStatus | null
> = {
  proposed: "approved",
  approved: "in_progress",
  in_progress: "implemented",
  implemented: "monitoring",
  monitoring: null,
};
export const nextFeedback: Record<FeedbackStatus, FeedbackStatus> = {
  received: "analyzed",
  analyzed: "assigned",
  assigned: "in_progress",
  in_progress: "resolved",
  resolved: "closed",
  closed: "in_progress",
};
export const percent = (value: number | null) =>
  value === null ? "—" : `${value}٪`;

export function KPI({
  label,
  value,
  detail,
  icon,
}: {
  label: string;
  value: string;
  detail: string;
  icon: string;
}) {
  return (
    <article className="cxa-kpi">
      <div className="cxa-row spread">
        <span>{label}</span>
        <span className="cxa-kpi-icon">
          <Icon name={icon} size={19} />
        </span>
      </div>
      <strong>{value}</strong>
      <small>{detail}</small>
    </article>
  );
}
export function Journey({
  items,
  onSelect,
}: {
  items: DashboardReport["metrics"]["journey"];
  onSelect: (stage: Stage) => void;
}) {
  return (
    <div className="cxa-journey">
      {items.map((item, index) => (
        <button key={item.stage} onClick={() => onSelect(item.stage as Stage)}>
          <div className="cxa-journey-marker">
            <span>{index + 1}</span>
          </div>
          <h3>{stages[item.stage as Stage]}</h3>
          <strong>
            {item.count}
            <small> ملاحظة</small>
          </strong>
          <div className="cxa-journey-rating">
            الرضا <b>{percent(item.csat)}</b>
          </div>
          <small>{item.surveyCount} تقييمًا</small>
        </button>
      ))}
    </div>
  );
}
export function SentimentChart({
  values,
}: {
  values: { positive: number; neutral: number; negative: number };
}) {
  const total = values.positive + values.neutral + values.negative;
  const a = total ? (values.positive / total) * 100 : 0,
    b = total ? ((values.positive + values.neutral) / total) * 100 : 0;
  return (
    <>
      <div
        className="cxa-donut"
        role="img"
        aria-label={`المشاعر: ${values.positive} إيجابية، ${values.neutral} محايدة، ${values.negative} سلبية`}
        style={{
          background: total
            ? `conic-gradient(#147D86 0% ${a}%, #CFD9E5 ${a}% ${b}%, #C78258 ${b}% 100%)`
            : "#CFD9E5",
        }}
      >
        <div>
          <strong>{total}</strong>
          <span>صوت مسموع</span>
        </div>
      </div>
      <div className="cxa-sentiment-legend">
        {[
          ["positive", "إيجابية"],
          ["neutral", "محايدة"],
          ["negative", "سلبية"],
        ].map(([key, label]) => (
          <div key={key}>
            <span className={`cxa-dot ${key}`} />
            <span>{label}</span>
            <b>{values[key as keyof typeof values]}</b>
          </div>
        ))}
      </div>
    </>
  );
}
