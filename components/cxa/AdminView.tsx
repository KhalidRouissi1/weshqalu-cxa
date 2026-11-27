"use client";
import { FormEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { DashboardReport } from "../../domain/report";
import { Feedback, Filters, Knowledge, services } from "../../domain/types";
import { api, send } from "../../services/cxa/client";
import { Brand, Icon, Notice } from "./Shared";
import { AdminTab, defaultKnowledge } from "./AdminPanel.types";
import CaseDialog from "./CaseDialog";
import AdminTasks from "./AdminTasks";
import AdminAnalytics from "./AdminAnalytics";
import AdminOverview from "./AdminOverview";
import AdminInbox from "./AdminInbox";
import AdminJourney from "./AdminJourney";
import AdminRecommendations from "./AdminRecommendations";
import AdminKnowledge from "./AdminKnowledge";
import AdminMembership from "./AdminMembership";
import AdminReports from "./AdminReports";

type Tab = AdminTab;
const tabs: [Tab, string, string][] = [
  ["applications", "طلبات العضوية", "book"],
  ["improvement", "الأسئلة والفجوات", "bulb"],
  ["overview", "نظرة اليوم", "chart"],
  ["feedback", "طلبات الأعضاء", "message"],
  ["tasks", "مهام الفريق", "check"],
  ["analytics", "التحليلات والتكرار", "chart"],
  ["journey", "مؤشرات الرحلة", "journey"],
  ["recommendations", "التحسينات", "bulb"],
  ["knowledge", "قاعدة المعرفة", "book"],
  ["reports", "التقارير", "download"],
];
export default function AdminView({ onLogout }: { onLogout: () => void }) {
  const [autoRefresh, setAutoRefresh] = useState(true);
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      if (
        !document.hidden &&
        !document.querySelector(
          "dialog[open], form:focus-within, input:focus, select:focus, textarea:focus",
        )
      )
        setRefresh((n) => n + 1);
    }, 10000);
    return () => clearInterval(interval);
  }, [autoRefresh]);
  const [tab, setTab] = useState<Tab>("overview"),
    [filters, setFilters] = useState<Filters>({ dataset: "all" }),
    [page, setPage] = useState(1);
  const [report, setReport] = useState<DashboardReport | null>(null),
    [items, setItems] = useState<Feedback[]>([]),
    [total, setTotal] = useState(0);
  const [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [refresh, setRefresh] = useState(0);
  const [selected, setSelected] = useState<Feedback | null>(null),
    [evidence, setEvidence] = useState<Feedback[]>([]),
    [draft, setDraft] = useState<Partial<Knowledge>>(defaultKnowledge);
  const refreshScroll = useRef<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    const position = refreshScroll.current;
    if (!position) return;
    refreshScroll.current = null;
    window.scrollTo({ left: position.x, top: position.y, behavior: "instant" });
  }, [report, items]);
  const query = new URLSearchParams(
    Object.entries(filters).filter(([, value]) => !!value) as [
      string,
      string,
    ][],
  ).toString();
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    Promise.all([
      api<DashboardReport>(`dashboard?${query}`, { signal: controller.signal }),
      api<{ items: Feedback[]; total: number }>(
        `feedback?${query}&page=${page}`,
        { signal: controller.signal },
      ),
    ])
      .then(([dashboard, feedback]) => {
        // Keep the reader's current position when shared dashboard data changes.
        // Capture at completion so scrolling during the request is respected.
        refreshScroll.current = { x: window.scrollX, y: window.scrollY };
        setReport(dashboard);
        setItems(feedback.items);
        setTotal(feedback.total);
        setLoading(false);
      })
      .catch((e) => {
        if (e.name !== "AbortError") {
          setError(e.message);
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [query, page, refresh]);
  const filter = (change: Partial<Filters>) => {
    setFilters((previous) => ({ ...previous, ...change }));
    setPage(1);
    setSelected(null);
    setEvidence([]);
  };
  const mutate = async (
    path: string,
    options: RequestInit,
    message: string,
  ) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api(path, options);
      setNotice(message);
      setSelected(null);
      setRefresh((n) => n + 1);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const saveKnowledge = (event: FormEvent) => {
    event.preventDefault();
    mutate(
      "knowledge",
      send(draft),
      "حُفظ المصدر. تُستخدم المصادر المعتمدة فقط في الإجابات.",
    );
  };
  const openEvidence = async (id: string) => {
    setError("");
    try {
      setEvidence(await api<Feedback[]>(`problems/${id}/evidence?${query}`));
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const membershipTab = tab === "applications" || tab === "improvement";
  const metrics = report?.metrics;
  const frequent =
    report?.problems.filter((p) => p.evidenceIds.length > 1).length || 0;
  const panelProps = {
    report: report!,
    metrics: metrics!,
    frequent,
    filters,
    filter,
    setTab,
    items,
    total,
    page,
    setPage,
    selected,
    setSelected,
    busy,
    mutate,
    evidence,
    setEvidence,
    openEvidence,
    draft,
    setDraft,
    saveKnowledge,
    query,
  };
  return (
    <div className="cxa-admin-shell">
      <aside className="cxa-sidebar">
        <Brand />
        <div className="cxa-sidebar-label">مساحة الإدارة</div>
        <nav aria-label="أقسام الإدارة">
          {tabs.map(([id, label, icon]) => (
            <button
              key={id}
              className={tab === id ? "active" : ""}
              aria-current={tab === id ? "page" : undefined}
              onClick={() => {
                setTab(id);
                setEvidence([]);
                setNotice("");
              }}
            >
              <Icon name={icon} />
              {label}
              {id === "feedback" && report && (
                <span className="cxa-nav-count">{metrics?.total}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="cxa-sidebar-bottom">
          <div className="cxa-team-avatar">ت</div>
          <div>
            <strong>فريق تجربة العضو</strong>
            <small>إدارة التحسين والمتابعة</small>
          </div>
          <button
            className="cxa-icon-button"
            onClick={onLogout}
            aria-label="تسجيل الخروج"
          >
            <Icon name="logout" size={18} />
          </button>
        </div>
      </aside>
      <div className="cxa-admin-content">
        <header className="cxa-admin-header">
          <div>
            <span className="cxa-breadcrumb">
              وشقالوا <span>/</span> {tabs.find((t) => t[0] === tab)?.[1]}
            </span>
            <h1>
              {tab === "overview"
                ? "ما الذي يحتاج انتباهنا اليوم؟"
                : tabs.find((t) => t[0] === tab)?.[1]}
            </h1>
          </div>
          <div className="cxa-row">
            {report?.demoEnabled && <button className="cxa-text-button" onClick={async () => {
              try { await api("session", send({ role: "member", demo: true })); window.location.assign("/"); }
              catch (e) { setError((e as Error).message); }
            }}>مساحة العضو</button>}
            <button
              className="cxa-icon-button ops-mobile-logout"
              onClick={onLogout}
              aria-label="تسجيل الخروج"
            >
              <Icon name="logout" size={18} />
            </button>
            <button
              className="cxa-text-button restore-auto-refresh"
              aria-pressed={autoRefresh}
              onClick={() => setAutoRefresh((value) => !value)}
            >
              {autoRefresh
                ? "التحديث التلقائي مفعّل"
                : "تفعيل التحديث التلقائي"}
            </button>
            {!membershipTab && <a
              className="cxa-button quiet"
              href={`/api/cxa/report/pdf?${query}`}
            >
              <Icon name="download" size={17} />
              تنزيل PDF
            </a>}
            <button
              className="cxa-icon-button"
              aria-label="تحديث البيانات"
              onClick={() => setRefresh((n) => n + 1)}
              disabled={loading}
            >
              ↻
            </button>
          </div>
        </header>
        <main className="cxa-admin-main">
          <div className="cxa-demo-banner compact-demo-banner">
            <div>
              <span className="cxa-dot" />
              <strong>نسخة تجريبية</strong>
              <span>بيانات العرض توضيحية ولا تمثل نتائج الجمعية.</span>
            </div>
            <a href="https://cxa.sa/home" target="_blank" rel="noreferrer">
              موقع الجمعية ↗
            </a>
          </div>
          {!membershipTab && <details className="ops-filter-details">
            <summary>
              تصفية العرض{" "}
              <span>
                {Object.entries(filters).filter(
                  ([k, v]) => v && !(k === "dataset" && v === "all"),
                ).length
                  ? "· توجد فلاتر مفعّلة"
                  : "كل الخدمات والفترات"}
              </span>
            </summary>
            <div className="cxa-filterbar">
              <div className="cxa-filter-dates">
                <label>
                  من
                  <input
                    type="date"
                    aria-label="من تاريخ"
                    value={filters.from || ""}
                    onChange={(e) =>
                      filter({ from: e.target.value || undefined })
                    }
                  />
                </label>
                <span>—</span>
                <label>
                  إلى
                  <input
                    type="date"
                    aria-label="إلى تاريخ"
                    value={filters.to || ""}
                    onChange={(e) =>
                      filter({ to: e.target.value || undefined })
                    }
                  />
                </label>
              </div>
              <label>
                الخدمة
                <select
                  aria-label="تصفية حسب الخدمة"
                  value={filters.service || ""}
                  onChange={(e) =>
                    filter({
                      service:
                        (e.target.value as Filters["service"]) || undefined,
                    })
                  }
                >
                  <option value="">كل الخدمات</option>
                  {Object.entries(services).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                البيانات
                <select
                  aria-label="نوع البيانات"
                  value={filters.dataset}
                  onChange={(e) =>
                    filter({ dataset: e.target.value as Filters["dataset"] })
                  }
                >
                  <option value="all">الكل</option>
                  <option value="demo">تجريبية</option>
                  <option value="live">فعلية</option>
                </select>
              </label>
              <button
                className="cxa-text-button"
                onClick={() => {
                  setFilters({ dataset: "all" });
                  setPage(1);
                }}
              >
                مسح الفلاتر
              </button>
              <span className="cxa-updated">
                {loading
                  ? "جارٍ تحديث البيانات…"
                  : report
                    ? `آخر تحديث ${new Date(report.generatedAt).toLocaleTimeString("ar-TN", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Tunis" })}`
                    : ""}
              </span>
            </div>
          </details>}
          {error && <Notice error>{error}</Notice>}
          {notice && <Notice>{notice}</Notice>}
          {!report && loading ? (
            <div
              className="cxa-skeleton-grid"
              aria-label="جارٍ تحميل لوحة التحكم"
            >
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="cxa-skeleton" />
              ))}
            </div>
          ) : !report ? (
            <button
              className="cxa-button primary"
              onClick={() => setRefresh((n) => n + 1)}
            >
              إعادة المحاولة
            </button>
          ) : (
            <>
              {(tab === "applications" || tab === "improvement") && <AdminMembership mode={tab} refreshToken={refresh} />}
              {tab === "overview" && <AdminOverview {...panelProps} />}
              {tab === "feedback" && <AdminInbox {...panelProps} />}
              {tab === "tasks" && (
                <AdminTasks
                  {...panelProps}
                  onChanged={() => setRefresh((n) => n + 1)}
                />
              )}
              {tab === "analytics" && <AdminAnalytics {...panelProps} />}
              {tab === "journey" && <AdminJourney {...panelProps} />}
              {tab === "recommendations" && (
                <AdminRecommendations {...panelProps} />
              )}
              {tab === "knowledge" && <AdminKnowledge {...panelProps} />}
              {tab === "reports" && <AdminReports {...panelProps} />}
            </>
          )}
        </main>
        <footer className="cxa-admin-footer">
          <span>وشقالوا · صوت العضو يتحول إلى تحسين.</span>
          <span>نموذج أولي مستقل · لا يدل على شراكة معتمدة</span>
        </footer>
      </div>
      {selected && (
        <CaseDialog
          key={selected.id}
          record={selected}
          onClose={() => setSelected(null)}
          mutate={mutate}
          busy={busy}
        />
      )}
    </div>
  );
}
