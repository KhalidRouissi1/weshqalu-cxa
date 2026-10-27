"use client";
import type { AdminPanelProps } from "./AdminPanel.types";
import { Notice } from "./Shared";
import { Journey } from "./DashboardWidgets";
export default function AdminJourney({
  metrics,
  filter,
  setTab,
}: Pick<AdminPanelProps, "metrics" | "filter" | "setTab">) {
  return (
    <section className="cxa-panel">
      <div className="cxa-panel-heading">
        <div>
          <p className="cxa-eyebrow">أين تتعثر الرحلة؟</p>
          <h2>تجربة العضو في كل مرحلة</h2>
        </div>
      </div>
      <Journey
        items={metrics!.journey}
        onSelect={(stage) => {
          filter({ stage });
          setTab("feedback");
        }}
      />
      <Notice>
        الرضا في كل مرحلة من التقييمات الصريحة المرتبطة بملاحظاتها. «—» تعني عدم
        وجود تقييمات؛ عدد الملاحظات لا يمثل جميع مستخدمي الخدمة.
      </Notice>
    </section>
  );
}
