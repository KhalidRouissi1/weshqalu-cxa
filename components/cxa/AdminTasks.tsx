"use client";
import { FormEvent, useEffect, useState } from "react";
import {
  WorkTask,
  services,
  taskStatuses,
  urgencyLabels,
} from "../../domain/types";
import { api, send } from "../../services/cxa/client";
import type { AdminPanelProps } from "./AdminPanel.types";
import { Icon, Notice, date } from "./Shared";
function TaskFields({ task }: { task?: WorkTask }) {
  return (
    <>
      <label>
        عنوان المهمة
        <input
          name="title"
          defaultValue={task?.title}
          minLength={3}
          maxLength={180}
          required
        />
      </label>
      <label>
        التفاصيل
        <textarea
          name="description"
          defaultValue={task?.description}
          maxLength={4000}
          rows={3}
        />
      </label>
      <label>
        المسؤول
        <input
          name="owner"
          defaultValue={task?.owner}
          maxLength={120}
          placeholder="اسم المسؤول أو الفريق"
        />
      </label>
      <div className="restore-form-row">
        <label>
          الأولوية
          <select name="priority" defaultValue={task?.priority || "normal"}>
            {Object.entries(urgencyLabels).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          موعد متابعة داخلي
          <input
            type="date"
            name="dueAt"
            defaultValue={task?.dueAt?.slice(0, 10) || ""}
          />
        </label>
      </div>
      {task && (
        <label>
          حالة المهمة
          <select name="status" defaultValue={task.status}>
            {Object.entries(taskStatuses).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}
export default function AdminTasks({
  query,
  report,
  setSelected,
  onChanged,
}: Pick<AdminPanelProps, "query" | "report" | "setSelected"> & {
  onChanged: () => void;
}) {
  const [tasks, setTasks] = useState<WorkTask[]>([]),
    [status, setStatus] = useState(""),
    [archived, setArchived] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    api<WorkTask[]>(
      `tasks?${query}&taskStatus=${status}&taskArchive=${archived ? "archived" : "active"}`,
      { signal: controller.signal },
    )
      .then(setTasks)
      .catch((e) => {
        if (e.name !== "AbortError") setError(e.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [query, status, archived, report.generatedAt]);
  const save = async (event: FormEvent<HTMLFormElement>, task?: WorkTask) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const body = {
        ...data,
        dueAt: data.dueAt
          ? new Date(`${data.dueAt}T12:00:00.000Z`).toISOString()
          : null,
        ...(!task ? { demo: data.demo === "demo" } : {}),
      };
      await api(task ? `tasks/${task.id}` : "tasks", {
        ...send(body),
        method: task ? "PATCH" : "POST",
      });
      if (!task) form.reset();
      setNotice(task ? "حُفظت المهمة." : "أُنشئت المهمة.");
      onChanged();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const archive = async (task: WorkTask) => {
    setBusy(true);
    setError("");
    try {
      await api(
        `tasks/${task.id}`,
        task.archivedAt
          ? { ...send({ archived: false }), method: "PATCH" }
          : { method: "DELETE" },
      );
      setNotice(task.archivedAt ? "استُعيدت المهمة." : "نُقلت المهمة للأرشيف.");
      onChanged();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <section className="cxa-panel restore-task-intro">
        <div className="cxa-panel-heading">
          <div>
            <h2>مهام الفريق</h2>
            <p>تُنشأ مهمة لكل ملاحظة. يمكنك أيضًا إضافة مهمة مستقلة.</p>
          </div>
          <span className="cxa-count">{tasks.length}</span>
        </div>
        <div className="restore-task-toolbar">
          <label>
            عرض الحالة
            <select
              aria-label="تصفية حالة المهام"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">كل الحالات</option>
              {Object.entries(taskStatuses).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <button
            className="cxa-button quiet"
            aria-pressed={archived}
            onClick={() => setArchived((v) => !v)}
          >
            {archived ? "عرض المهام النشطة" : "أرشيف المهام"}
          </button>
        </div>
        <details className="restore-new-task">
          <summary>＋ مهمة جديدة</summary>
          <form onSubmit={(event) => save(event)}>
            <TaskFields />
            <div className="restore-form-row">
              <label>
                الفريق / الخدمة
                <select name="service">
                  {Object.entries(services).map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                نوع البيانات
                <select name="demo" defaultValue="demo">
                  <option value="demo">تجريبية</option>
                  <option value="live">فعلية</option>
                </select>
              </label>
            </div>
            <label>
              طلب مرتبط (اختياري)
              <select name="feedbackId">
                <option value="">مهمة مستقلة</option>
                {report.records.map((record) => (
                  <option key={record.id} value={record.id}>
                    {record.reference} · {record.analysis.summary.slice(0, 70)}
                  </option>
                ))}
              </select>
            </label>
            <button className="cxa-button primary" disabled={busy}>
              إنشاء المهمة <Icon name="check" size={17} />
            </button>
          </form>
        </details>
      </section>
      {error && <Notice error>{error}</Notice>}
      {notice && <Notice>{notice}</Notice>}
      {loading && <p role="status">جارٍ تحديث المهام…</p>}
      <div className="restore-task-grid">
        {tasks.map((task) => (
          <article
            key={`${task.id}:${task.updatedAt}`}
            className="cxa-panel restore-task-card"
          >
            <div className="cxa-row spread">
              <span className="cxa-badge">{taskStatuses[task.status]}</span>
              <span className={`restore-priority priority-${task.priority}`}>
                {urgencyLabels[task.priority]}
              </span>
            </div>
            <h3>{task.title}</h3>
            <p className="restore-task-description">{task.description}</p>
            <dl>
              <div>
                <dt>المسؤول</dt>
                <dd>{task.owner || "لم يُعيّن"}</dd>
              </div>
              <div>
                <dt>الفريق</dt>
                <dd>{services[task.service]}</dd>
              </div>
              <div>
                <dt>المتابعة الداخلية</dt>
                <dd
                  className={
                    task.dueAt &&
                    Date.parse(task.dueAt) < Date.now() &&
                    !["completed", "cancelled"].includes(task.status)
                      ? "restore-overdue"
                      : ""
                  }
                >
                  {task.dueAt ? date(task.dueAt) : "لم يُحدد موعد"}
                </dd>
              </div>
            </dl>
            {task.feedbackId && (
              <button
                className="cxa-text-button"
                onClick={() => {
                  const record = report.records.find(
                    (f) => f.id === task.feedbackId,
                  );
                  if (record) setSelected(record);
                }}
              >
                فتح الطلب المرتبط <Icon name="arrow" size={16} />
              </button>
            )}
            <details className="restore-task-edit">
              <summary>تعديل المهمة</summary>
              <form onSubmit={(event) => save(event, task)}>
                <TaskFields task={task} />
                <button className="cxa-button primary" disabled={busy}>
                  حفظ التعديلات
                </button>
              </form>
            </details>
            <div className="cxa-row spread">
              <small>{task.demo ? "مهمة تجريبية" : "مهمة فعلية"}</small>
              <button
                className="cxa-text-button"
                disabled={busy}
                onClick={() => archive(task)}
              >
                {task.archivedAt ? "استعادة المهمة" : "نقل للأرشيف"}
              </button>
            </div>
          </article>
        ))}
      </div>
      {!tasks.length && !loading && (
        <Notice>
          لا توجد مهام مطابقة. جرّب تغيير الفلاتر أو أنشئ مهمة جديدة.
        </Notice>
      )}
    </>
  );
}
