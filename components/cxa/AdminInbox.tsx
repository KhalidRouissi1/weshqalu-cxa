"use client";
import type { AdminPanelProps } from "./AdminPanel.types";
import {
  FeedbackStatus,
  Stage,
  Topic,
  feedbackStatuses,
  services,
  stages,
  topics,
  urgencyLabels,
  Urgency,
} from "../../domain/types";
import { urgencyOf, isOverdue } from "../../domain/operations";
import { DemoBadge, Notice, TopicTags, date } from "./Shared";

export default function AdminInbox({
  filters,
  filter,
  items,
  total,
  page,
  setPage,
  setSelected,
  mutate,
  busy,
}: Pick<
  AdminPanelProps,
  | "filters"
  | "filter"
  | "items"
  | "total"
  | "page"
  | "setPage"
  | "selected"
  | "setSelected"
  | "busy"
  | "mutate"
>) {
  return (
    <section className="cxa-panel">
      <div className="cxa-panel-heading">
        <h2>
          الملاحظات والاستفسارات <span className="cxa-count">{total}</span>
        </h2>
      </div>
      <div className="cxa-inbox-filters">
        <input
          aria-label="البحث في الملاحظات"
          placeholder="ابحث في الملاحظة أو الرقم المرجعي…"
          value={filters.search || ""}
          onChange={(e) => filter({ search: e.target.value || undefined })}
        />
        <select
          aria-label="موضوع الملاحظة"
          value={filters.topic || ""}
          onChange={(e) =>
            filter({ topic: (e.target.value as Topic) || undefined })
          }
        >
          <option value="">كل الموضوعات</option>
          {Object.entries(topics).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
        <select
          aria-label="مرحلة الرحلة"
          value={filters.stage || ""}
          onChange={(e) =>
            filter({ stage: (e.target.value as Stage) || undefined })
          }
        >
          <option value="">كل المراحل</option>
          {Object.entries(stages).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
        <select
          aria-label="حالة الملاحظة"
          value={filters.status || ""}
          onChange={(e) =>
            filter({ status: (e.target.value as FeedbackStatus) || undefined })
          }
        >
          <option value="">كل الحالات</option>
          {Object.entries(feedbackStatuses).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <div className="restore-inbox-controls">
        <label>
          الأولوية
          <select
            aria-label="تصفية الأولوية"
            value={filters.priority || ""}
            onChange={(e) =>
              filter({ priority: (e.target.value as Urgency) || undefined })
            }
          >
            <option value="">كل الأولويات</option>
            {Object.entries(urgencyLabels).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          المدينة
          <input
            aria-label="تصفية المدينة"
            value={filters.city || ""}
            maxLength={120}
            placeholder="كل المدن"
            onChange={(e) => filter({ city: e.target.value || undefined })}
          />
        </label>
        <label>
          السجلات
          <select
            aria-label="عرض الأرشيف"
            value={filters.archive || "active"}
            onChange={(e) =>
              filter({
                archive: e.target.value as "active" | "archived" | "all",
              })
            }
          >
            <option value="active">النشطة</option>
            <option value="archived">المؤرشفة</option>
            <option value="all">الكل</option>
          </select>
        </label>
        <label className="restore-check">
          <input
            type="checkbox"
            checked={!!filters.repeated}
            onChange={(e) =>
              filter({ repeated: e.target.checked ? "true" : undefined })
            }
          />
          المتكررة فقط
        </label>
        <label className="restore-check">
          <input
            type="checkbox"
            checked={!!filters.overdue}
            onChange={(e) =>
              filter({ overdue: e.target.checked ? "true" : undefined })
            }
          />
          المتابعة المتأخرة
        </label>
      </div>
      <div className="cxa-table-scroll">
        <table>
          <thead>
            <tr>
              <th>الملاحظة</th>
              <th>الخدمة والمرحلة</th>
              <th>الحالة</th>
              <th>الأولوية والمتابعة</th>
              <th>المصدر</th>
              <th>التاريخ والإجراءات</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>
                  <button
                    className="cxa-table-text"
                    onClick={() => setSelected(item)}
                  >
                    <strong>{item.analysis.summary}</strong>
                    <small dir="ltr">{item.reference}</small>
                  </button>
                  <TopicTags values={item.analysis.topics} />
                </td>
                <td>
                  {services[item.service]}
                  <small>{stages[item.analysis.stage]}</small>
                </td>
                <td>
                  <span className={`cxa-badge status-${item.status}`}>
                    {feedbackStatuses[item.status]}
                  </span>
                </td>
                <td>
                  <span
                    className={`restore-priority priority-${urgencyOf(item)}`}
                  >
                    {urgencyLabels[urgencyOf(item)]}
                  </span>
                  <small>
                    مؤشر {item.priorityScore ?? "—"} · تكرار{" "}
                    {item.repeatCount || 1}
                  </small>
                  {item.dueAt && (
                    <small className={isOverdue(item) ? "restore-overdue" : ""}>
                      متابعة {date(item.dueAt)}
                    </small>
                  )}
                </td>
                <td>
                  <DemoBadge demo={item.demo} />
                  <small>
                    {item.analysis.method === "ai"
                      ? "تحليل آلي"
                      : "تصنيف إرشادي"}
                  </small>
                </td>
                <td className="cxa-nowrap">
                  {date(item.createdAt)}
                  <div className="restore-row-actions">
                    <a href={`/api/cxa/feedback/${item.id}/pdf`}>PDF ↓</a>
                    <button
                      disabled={busy}
                      onClick={() =>
                        mutate(
                          `feedback/${item.id}`,
                          item.archivedAt
                            ? {
                                method: "PATCH",
                                body: JSON.stringify({
                                  status: item.status,
                                  archived: false,
                                }),
                              }
                            : { method: "DELETE" },
                          item.archivedAt
                            ? "استُعيد الطلب."
                            : "نُقل الطلب إلى الأرشيف.",
                        )
                      }
                    >
                      {item.archivedAt ? "استعادة" : "أرشفة"}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!items.length && (
        <Notice>
          لا توجد ملاحظات مطابقة. جرّب توسيع الفترة أو إزالة الفلاتر.
        </Notice>
      )}
      <div className="cxa-pagination">
        <button disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
          السابق
        </button>
        <span>
          صفحة {page} · {total} ملاحظة
        </span>
        <button
          disabled={page * 10 >= total}
          onClick={() => setPage((p) => p + 1)}
        >
          التالي
        </button>
      </div>
    </section>
  );
}
