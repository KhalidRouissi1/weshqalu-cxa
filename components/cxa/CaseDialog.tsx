"use client";
import { useEffect, useRef, useState } from "react";
import {
  Feedback,
  feedbackStatuses,
  services,
  urgencyLabels,
  Urgency,
} from "../../domain/types";
import { Icon, TopicTags, date } from "./Shared";
import { urgencyOf, isOverdue } from "../../domain/operations";
import { nextFeedback } from "./DashboardWidgets";
import type { AdminPanelProps } from "./AdminPanel.types";
export default function CaseDialog({
  record,
  onClose,
  mutate,
  busy,
}: {
  record: Feedback;
  onClose: () => void;
  mutate: AdminPanelProps["mutate"];
  busy: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [owner, setOwner] = useState(record.owner || "");
  const [note, setNote] = useState("");
  const [priority, setPriority] = useState<Urgency>(urgencyOf(record));
  const [service, setService] = useState(record.service);
  const [dueAt, setDueAt] = useState(record.dueAt?.slice(0, 10) || "");
  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    return () => element?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="case-dialog"
      aria-labelledby="case-title"
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="case-dialog-content">
        <header>
          <div>
            <small dir="ltr">{record.reference}</small>
            <h2 id="case-title">تفاصيل المتابعة</h2>
          </div>
          <button
            className="cxa-icon-button"
            onClick={onClose}
            aria-label="إغلاق تفاصيل الطلب"
          >
            ×
          </button>
        </header>
        <div className="cxa-row spread">
          <span className={`cxa-badge status-${record.status}`}>
            {feedbackStatuses[record.status]}
          </span>
          <span>{services[record.service]}</span>
        </div>
        <div className="restore-case-signals">
          <span className={`restore-priority priority-${urgencyOf(record)}`}>
            {urgencyLabels[urgencyOf(record)]} · مؤشر{" "}
            {record.priorityScore ?? "—"}
          </span>
          <span>تكرار الموضوع: {record.repeatCount || 1}</span>
          {isOverdue(record) && (
            <strong className="restore-overdue">موعد المتابعة متأخر</strong>
          )}
        </div>
        {record.details && (
          <dl className="restore-contact">
            {Object.entries(record.details).map(([key, value]) =>
              value ? (
                <div key={key}>
                  <dt>
                    {
                      {
                        fullName: "الاسم",
                        phone: "التواصل",
                        city: "المدينة",
                        district: "المنطقة",
                        neighborhood: "الموقع",
                      }[key]
                    }
                  </dt>
                  <dd>{value}</dd>
                </div>
              ) : null,
            )}
          </dl>
        )}
        <a
          className="cxa-button quiet small"
          href={`/api/cxa/feedback/${record.id}/pdf`}
        >
          <Icon name="download" size={16} />
          تنزيل تقرير الطلب PDF
        </a>
        <h3>ماذا قال العضو؟</h3>
        <p className="case-original">{record.text}</p>
        {record.context && (
          <details className="member-attached-context">
            <summary>الحديث المرفق مع المساعد</summary>
            <p className="case-original">{record.context}</p>
          </details>
        )}
        <TopicTags values={record.analysis.topics} />
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void mutate(
              `feedback/${record.id}`,
              {
                method: "PATCH",
                body: JSON.stringify({
                  status:
                    owner && record.status === "analyzed"
                      ? "assigned"
                      : record.status,
                  owner,
                  urgency: priority,
                  service,
                  dueAt: dueAt
                    ? new Date(`${dueAt}T12:00:00.000Z`).toISOString()
                    : null,
                  ...(note.trim() ? { note: note.trim() } : {}),
                }),
              },
              "حُفظت تفاصيل المتابعة.",
            );
          }}
        >
          <label htmlFor="case-owner">المسؤول عن المتابعة</label>
          <input
            id="case-owner"
            value={owner}
            minLength={2}
            maxLength={120}
            placeholder="اسم المسؤول أو الفريق"
            onChange={(e) => setOwner(e.target.value)}
          />
          <div className="restore-form-row">
            <label>
              الأولوية
              <select
                aria-label="أولوية الطلب"
                value={priority}
                onChange={(e) => setPriority(e.target.value as Urgency)}
              >
                {Object.entries(urgencyLabels).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              الفريق / الخدمة
              <select
                aria-label="توجيه الطلب إلى الخدمة"
                value={service}
                onChange={(e) =>
                  setService(e.target.value as Feedback["service"])
                }
              >
                {Object.entries(services).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label>
            موعد متابعة داخلي
            <input
              type="date"
              aria-label="موعد متابعة الطلب"
              value={dueAt}
              onChange={(e) => setDueAt(e.target.value)}
            />
            <small className="cxa-caption">
              موعد يحدده الفريق للمتابعة، وليس مدة خدمة رسمية.
            </small>
          </label>
          <label htmlFor="case-note">تحديث يظهر للعضو</label>
          <textarea
            id="case-note"
            value={note}
            maxLength={600}
            rows={3}
            placeholder="اكتب ما تم والخطوة التالية بوضوح…"
            onChange={(e) => setNote(e.target.value)}
          />
          <button
            className="cxa-button quiet"
            disabled={
              busy ||
              (owner === (record.owner || "") &&
                !note.trim() &&
                priority === urgencyOf(record) &&
                service === record.service &&
                dueAt === (record.dueAt?.slice(0, 10) || ""))
            }
          >
            حفظ المتابعة <Icon name="check" size={17} />
          </button>
        </form>
        <div className="case-next-action">
          <button
            className="cxa-button primary"
            disabled={busy}
            onClick={() =>
              mutate(
                `feedback/${record.id}`,
                {
                  method: "PATCH",
                  body: JSON.stringify({
                    status: nextFeedback[record.status],
                    ...(owner ? { owner } : {}),
                    ...(note.trim() ? { note: note.trim() } : {}),
                  }),
                },
                "تم تحديث الطلب.",
              )
            }
          >
            {record.status === "closed"
              ? "إعادة فتح المتابعة"
              : `نقل إلى: ${feedbackStatuses[nextFeedback[record.status]]}`}
            <Icon name="arrow" size={17} />
          </button>
        </div>
        <div className="restore-case-actions">
          {!["resolved", "closed", "received"].includes(record.status) && (
            <button
              className="cxa-button quiet"
              disabled={busy}
              onClick={() =>
                mutate(
                  `feedback/${record.id}`,
                  {
                    method: "PATCH",
                    body: JSON.stringify({
                      status: "resolved",
                      note: note.trim() || "تم حل الطلب بواسطة الفريق المختص.",
                    }),
                  },
                  "سُجّل حل الطلب.",
                )
              }
            >
              تسجيل حل الطلب <Icon name="check" size={17} />
            </button>
          )}
          <button
            className="cxa-text-button"
            disabled={busy}
            onClick={() =>
              mutate(
                `feedback/${record.id}`,
                record.archivedAt
                  ? {
                      method: "PATCH",
                      body: JSON.stringify({
                        status: record.status,
                        archived: false,
                      }),
                    }
                  : { method: "DELETE" },
                record.archivedAt
                  ? "استُعيد الطلب."
                  : "نُقل الطلب إلى الأرشيف.",
              )
            }
          >
            {record.archivedAt ? "استعادة من الأرشيف" : "نقل الطلب إلى الأرشيف"}
          </button>
        </div>
        <h3>سجل المتابعة</h3>
        <ol className="cxa-timeline">
          {record.history
            .slice()
            .reverse()
            .map((h, i) => (
              <li key={i}>
                <span className="cxa-timeline-dot" />
                <div>
                  <strong>{feedbackStatuses[h.status]}</strong>
                  <p>{h.note}</p>
                  <small>{date(h.at)}</small>
                </div>
              </li>
            ))}
        </ol>
      </div>
    </dialog>
  );
}
