"use client";
import { ReactNode } from "react";
import { Feedback, feedbackStatuses, topics } from "../../domain/types";
export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const paths: Record<string, ReactNode> = {
    mic: (
      <>
        <rect x="9" y="2" width="6" height="13" rx="3" />
        <path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8" />
      </>
    ),
    phone: (
      <path d="M6 3 3 6c0 7 8 15 15 15l3-3-5-4-2 2c-3-1-5-3-6-6l2-2-4-5Z" />
    ),
    message: (
      <>
        <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l-2 2V11.5A8.5 8.5 0 0 1 10.5 3H13a8 8 0 0 1 8 8.5Z" />
        <path d="M7 9h9M7 13h6" />
      </>
    ),
    chart: (
      <>
        <path d="M4 3v18h17M8 16v-5m5 5V7m5 9v-5" />
      </>
    ),
    journey: (
      <>
        <circle cx="5" cy="6" r="2" />
        <circle cx="19" cy="18" r="2" />
        <path d="M7 6h7a4 4 0 0 1 0 8H9a4 4 0 0 0 0 4h8" />
      </>
    ),
    bulb: (
      <>
        <path d="M9 18h6m-5 3h4M8 14a6 6 0 1 1 8 0l-1 3H9l-1-3Z" />
      </>
    ),
    book: (
      <>
        <path d="M12 5v16M3 3l9 2 9-2v16l-9 2-9-2V3Z" />
      </>
    ),
    arrow: <path d="m14 6-6 6 6 6M8 12h13" />,
    download: (
      <>
        <path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    logout: (
      <>
        <path d="M9 3H3v18h6M10 12h11m-4-4 4 4-4 4" />
      </>
    ),
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name] || paths.message}
    </svg>
  );
}
export function Brand() {
  return (
    <div className="cxa-brand">
      <span className="cxa-brand-mark">
        <Icon name="message" size={26} />
      </span>
      <div>
        <strong>وشقالوا</strong>
        <small>تجربة العضو، أوضح.</small>
      </div>
    </div>
  );
}
export function DemoBadge({ demo = true }: { demo?: boolean }) {
  return (
    <span className={`cxa-badge ${demo ? "demo" : "live"}`}>
      {demo ? "بيانات تجريبية" : "بيانات فعلية"}
    </span>
  );
}
export function Notice({
  children,
  error = false,
}: {
  children: ReactNode;
  error?: boolean;
}) {
  return (
    <div
      className={`cxa-notice ${error ? "error" : ""}`}
      role={error ? "alert" : "status"}
    >
      {children}
    </div>
  );
}
export const date = (value: string) =>
  new Date(value).toLocaleDateString("ar-TN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Africa/Tunis",
  });
export function TopicTags({ values }: { values: (keyof typeof topics)[] }) {
  return (
    <div className="cxa-tags">
      {values.map((t) => (
        <span className="cxa-tag" key={t}>
          {topics[t]}
        </span>
      ))}
    </div>
  );
}
export function AnswerCard({
  feedback,
  onRate,
  onSource,
}: {
  feedback: Feedback & { rating?: number | null };
  onRate?: (score: number) => void;
  onSource?: (id: string) => void;
}) {
  return (
    <article className="cxa-answer">
      <div className="cxa-row">
        <span className="cxa-avatar">
          <Icon name="message" />
        </span>
        <strong>وشقالوا</strong>
        <DemoBadge demo={feedback.demo} />
      </div>
      <p className="cxa-answer-text">{feedback.answer.text}</p>
      <div className="cxa-sources">
        {feedback.answer.citations.map((c) => (
          <button
            className="cxa-source"
            key={c.id}
            onClick={() => onSource?.(c.id)}
          >
            <Icon name="book" size={14} />
            {c.title}
          </button>
        ))}
      </div>
      <TopicTags values={feedback.analysis.topics} />
      <div className="cxa-answer-meta">
        <span>
          مرجع الملاحظة <b dir="ltr">{feedback.reference}</b>
        </span>
        <span>{feedbackStatuses[feedback.status]}</span>
        <span>
          {feedback.analysis.method === "ai"
            ? "تحليل بالذكاء الاصطناعي"
            : "تصنيف إرشادي بالكلمات المفتاحية"}
        </span>
      </div>
      {onRate && (
        <div className="cxa-rating">
          <span>كيف تقيّم المساعدة؟</span>
          <div role="group" aria-label="تقييم المساعدة من 1 إلى 5">
            {[1, 2, 3, 4, 5].map((score) => (
              <button
                key={score}
                aria-label={`تقييم ${score} من 5`}
                aria-pressed={feedback.rating === score}
                className={feedback.rating === score ? "selected" : ""}
                onClick={() => onRate(score)}
              >
                {score}
              </button>
            ))}
          </div>
          <small>1 غير راضٍ · 5 راضٍ جدًا</small>
        </div>
      )}
    </article>
  );
}
