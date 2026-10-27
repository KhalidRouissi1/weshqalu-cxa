"use client";
import type { AdminPanelProps } from "./AdminPanel.types";
import { Topic, topics } from "../../domain/types";
import { DemoBadge, Icon, date } from "./Shared";
import { defaultKnowledge } from "./AdminPanel.types";
export default function AdminKnowledge({
  report,
  busy,
  draft,
  setDraft,
  saveKnowledge,
}: Pick<
  AdminPanelProps,
  "report" | "busy" | "draft" | "setDraft" | "saveKnowledge"
>) {
  return (
    <div className="cxa-knowledge-grid">
      <section className="cxa-panel">
        <div className="cxa-panel-heading">
          <h2>مصادر إجابات المساعد</h2>
          <button
            className="cxa-text-button"
            onClick={() => setDraft(defaultKnowledge())}
          >
            + مصدر جديد
          </button>
        </div>
        <p className="cxa-caption">
          تُستخدم المصادر المعتمدة فقط، ويُفصل المحتوى التجريبي عن الفعلي.
        </p>
        {report.knowledge.map((source) => (
          <button
            className={`cxa-knowledge-item ${draft.id === source.id ? "active" : ""}`}
            key={source.id}
            onClick={() => setDraft({ ...source, url: source.url || "" })}
          >
            <strong>{source.title}</strong>
            <div className="cxa-row">
              <DemoBadge demo={source.demo} />
              <span className="cxa-badge">
                {source.approved ? "معتمد" : "مسودة"}
              </span>
            </div>
            <small>آخر تحديث {date(source.updatedAt)}</small>
          </button>
        ))}
      </section>
      <form className="cxa-panel cxa-knowledge-form" onSubmit={saveKnowledge}>
        <h2>{draft.id ? "مراجعة المصدر" : "إضافة مصدر"}</h2>
        <label htmlFor="knowledge-title">عنوان المصدر</label>
        <input
          id="knowledge-title"
          required
          minLength={3}
          maxLength={160}
          value={draft.title}
          onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
        />
        <label htmlFor="knowledge-content">
          المحتوى الذي يمكن للمساعد استخدامه
        </label>
        <textarea
          id="knowledge-content"
          required
          minLength={10}
          maxLength={6000}
          rows={7}
          value={draft.content}
          onChange={(e) => setDraft((d) => ({ ...d, content: e.target.value }))}
        />
        <label htmlFor="knowledge-url">رابط المصدر المعتمد</label>
        <input
          id="knowledge-url"
          type="url"
          dir="ltr"
          placeholder="https://…"
          value={draft.url || ""}
          onChange={(e) => setDraft((d) => ({ ...d, url: e.target.value }))}
        />
        <fieldset>
          <legend>الموضوعات</legend>
          {Object.entries(topics).map(([id, label]) => (
            <label className="cxa-check" key={id}>
              <input
                type="checkbox"
                checked={draft.topics?.includes(id as Topic) || false}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    topics: e.target.checked
                      ? [...(d.topics || []), id as Topic]
                      : d.topics?.filter((t) => t !== id),
                  }))
                }
              />
              {label}
            </label>
          ))}
        </fieldset>
        <label className="cxa-check">
          <input
            type="checkbox"
            checked={draft.demo}
            onChange={(e) =>
              setDraft((d) => ({ ...d, demo: e.target.checked }))
            }
          />
          محتوى تجريبي
        </label>
        <label className="cxa-check">
          <input
            type="checkbox"
            checked={draft.approved}
            onChange={(e) =>
              setDraft((d) => ({ ...d, approved: e.target.checked }))
            }
          />
          اعتماد المحتوى للاستخدام في الإجابات
        </label>
        <button className="cxa-button primary" disabled={busy}>
          حفظ المصدر
          <Icon name="check" size={18} />
        </button>
      </form>
    </div>
  );
}
