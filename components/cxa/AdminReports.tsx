"use client";
import type { AdminPanelProps } from "./AdminPanel.types";
import { send } from "../../services/cxa/client";
import { Icon, Notice } from "./Shared";
import { KPI, percent } from "./DashboardWidgets";
export default function AdminReports({
  report,
  metrics,
  busy,
  mutate,
  query,
}: Pick<AdminPanelProps, "report" | "metrics" | "busy" | "mutate" | "query">) {
  return (
    <div className="cxa-reports-grid">
      <section className="cxa-panel">
        <p className="cxa-eyebrow">تقرير قابل للمراجعة</p>
        <h2>صورة موثقة عن صوت العضو</h2>
        <p>
          يشمل التقرير مؤشرات الفترة، والمشكلات المتكررة، والتوصيات، والأدلة
          المرتبطة بها، والمقارنة قبل التنفيذ وبعده.
        </p>
        <Notice>{report.warning}</Notice>
        <a className="cxa-button primary" href={`/api/cxa/report/pdf?${query}`}>
          <Icon name="download" />
          تنزيل التقرير PDF
        </a>
        <a className="cxa-button quiet" href={`/api/cxa/report?${query}`}>
          <Icon name="download" />
          تنزيل التقرير (JSON)
        </a>
        <button className="cxa-button quiet" onClick={() => window.print()}>
          طباعة التقرير
        </button>
        <div className="cxa-print-metrics">
          <KPI
            label="إجمالي الملاحظات"
            value={String(metrics!.total)}
            detail="ضمن الفلاتر"
            icon="message"
          />
          <KPI
            label="الرضا"
            value={percent(metrics!.csat)}
            detail={`${metrics!.surveyCount} تقييمًا صريحًا`}
            icon="chart"
          />
        </div>
        <table>
          <thead>
            <tr>
              <th>الموضوع</th>
              <th>عدد الملاحظات</th>
            </tr>
          </thead>
          <tbody>
            {metrics!.byTopic.map((t) => (
              <tr key={t.topic}>
                <td>{t.label}</td>
                <td>{t.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="cxa-panel">
        <h2>جاهزية النموذج</h2>
        <dl className="cxa-readiness">
          <div>
            <dt>مصدر البيانات</dt>
            <dd>
              {report.storage === "postgres"
                ? "PostgreSQL مستقل"
                : "تخزين محلي للنموذج الأولي"}
            </dd>
          </div>
          <div>
            <dt>تحليل الذكاء الاصطناعي</dt>
            <dd>
              {report.aiConfigured
                ? "مُهيأ · يُستخدم البديل عند التعطل"
                : "تصنيف إرشادي بالكلمات المفتاحية"}
            </dd>
          </div>
          <div>
            <dt>قراءة حالة العضوية</dt>
            <dd>
              {report.integrationConfigured
                ? "مُهيأ · يتطلب اختبار اتصال فعلي"
                : "محاكي تجريبي؛ لا يوجد ربط فعلي"}
            </dd>
          </div>
          <div>
            <dt>بيانات الجمعية الفعلية</dt>
            <dd>تحتاج محتوى معتمدًا وربطًا مصرحًا به</dd>
          </div>
        </dl>
        {report.demoEnabled && (
          <div className="cxa-reset">
            <h3>إعادة تهيئة العرض</h3>
            <p>تستبدل الحالات التجريبية فقط. تبقى البيانات الفعلية محفوظة.</p>
            <button
              className="cxa-button quiet"
              disabled={busy}
              onClick={() => {
                if (
                  window.confirm(
                    "إعادة إنشاء الحالات التجريبية؟ ستُحذف تعديلات العرض التجريبية فقط.",
                  )
                )
                  mutate(
                    "demo/reset",
                    send({}),
                    "أعيد تجهيز البيانات التجريبية.",
                  );
              }}
            >
              إعادة البيانات التجريبية
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
