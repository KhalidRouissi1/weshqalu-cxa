"use client";
import { useEffect, useState } from "react";
import { Session } from "../../domain/types";
import { api, send, waitForMemberSession } from "../../services/cxa/client";
import { Brand, Icon, Notice } from "./Shared";
import MemberView from "./MemberView";
import dynamic from "next/dynamic";
import type { AppBootstrap } from "../../lib/cxa/bootstrap";
const AdminView = dynamic(() => import("./AdminView"), { loading: () => <div className="cxa-loading">جارٍ فتح مساحة الإدارة…</div> });
type SessionResult = { session: Session | null; demoEnabled: boolean };

export default function CXAApp({
  adminEntry = false,
  bootstrap,
}: {
  adminEntry?: boolean;
  bootstrap: AppBootstrap;
}) {
  const [session, setSession] = useState<Session | null>(bootstrap.session);
  const [demo, setDemo] = useState(bootstrap.demoEnabled),
    admin = adminEntry;
  const [password, setPassword] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(!admin && !bootstrap.session && demo);
  useEffect(() => {
    if (admin || bootstrap.session || !bootstrap.demoEnabled) return;
    // A first visit needs one session write; returning visits render immediately.
    let active = true;
    const pending = api<SessionResult>("session", send({ role: "member", demo: true }));
    waitForMemberSession(pending);
    pending
      .then(result => {
        if (active) { setSession(result.session); setDemo(result.demoEnabled); }
      })
      .catch(e => { if (active) setError((e as Error).message); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [admin, bootstrap.session, bootstrap.demoEnabled]);
  const login = async (role: "member" | "admin") => {
    setBusy(true);
    setError("");
    try {
      const result = await api<SessionResult>(
        "session",
        send(role === "admin" ? { role, password } : { role, demo: true }),
      );
      setPassword("");
      setSession(result.session);
      setDemo(result.demoEnabled);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const logout = async () => {
    setError("");
    try {
      await api("session", { method: "DELETE" });
      setSession(null);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const visibleSession: Session | null = session || (!admin && demo && busy && !bootstrap.session ? { role: "member", memberId: "member-demo", demo: true, expires: 0 } : null);
  if (visibleSession && (!admin || visibleSession.role === "admin"))
    return (
      <>
        {error && <Notice error>{error}</Notice>}
        {visibleSession.role === "admin" ? (
          <AdminView onLogout={logout} />
        ) : (
          <MemberView session={visibleSession} onLogout={logout} voiceEnabled={bootstrap.voiceEnabled} agentMode={bootstrap.agentMode} />
        )}
      </>
    );
  return (
    <div className="access-page">
      <header className="member-topbar">
        <Brand />
        <a className="cxa-text-button" href={admin ? "/" : "/admin"}>
          {admin ? "مساعدة الأعضاء" : "دخول الإدارة"}
          <Icon name="arrow" size={17} />
        </a>
      </header>
      <main className="access-layout">
        <section className="access-form">
          <p className="member-overline">
            {admin ? "مساحة فريق تجربة العضو" : "وشقالوا، معك خطوة بخطوة"}
          </p>
          <h1>{admin ? "كل صوت، يستحق متابعة." : "كيف نقدر نساعدك؟"}</h1>
          <p>
            {admin
              ? "تابع طلبات الأعضاء، افهم المشكلات المتكررة، وحوّلها إلى خطوات تحسين واضحة."
              : "اسأل عن عضويتك، شارك تجربتك، وتابع طلباتك من مكان واحد."}
          </p>
          {error && <Notice error>{error}</Notice>}
          {admin ? (
            <form
              className="cxa-login"
              onSubmit={(e) => {
                e.preventDefault();
                void login("admin");
              }}
            >
              {!demo && <><label htmlFor="admin-password">كلمة مرور الإدارة</label>
              <input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              /></>}
              <button className="cxa-button primary" disabled={busy}>
                {busy ? "جارٍ التحقق…" : "دخول مساحة الإدارة"}
                <Icon name="arrow" />
              </button>
            </form>
          ) : demo ? (
            <button
              className="cxa-button primary"
              onClick={() => login("member")}
              disabled={busy}
            >
              {busy ? "جارٍ الدخول…" : "فتح مساحة المساعدة"}
              <Icon name="arrow" />
            </button>
          ) : (
            <Notice>افتح وشقالوا من حسابك في بوابة الجمعية للمتابعة.</Notice>
          )}
          <small>
            نموذج أولي مستقل ببيانات تجريبية، لا يمثل خدمة رسمية للجمعية.
          </small>
        </section>
        <aside className="access-preview">
          <span className="member-presence" />
          <p>
            تجربة تبدأ بسؤال.
            <br />
            <strong>وتصل إلى خطوة واضحة.</strong>
          </p>
          <div className="access-preview-question">
            «سجلت في الجمعية، وين وصل طلب عضويتي؟»
          </div>
          <div className="access-preview-answer">
            <Icon name="book" />
            <div>
              <small>حالة العضوية · مثال تجريبي</small>
              <strong>بانتظار التفعيل</strong>
              <span>عرض الحالة وطلب المتابعة في مكان واحد.</span>
            </div>
          </div>
          <div className="member-progress">
            <div className="complete">
              <span>
                <Icon name="check" size={16} />
              </span>
              <strong>تم الاستلام</strong>
            </div>
            <div>
              <span>2</span>
              <strong>قيد المتابعة</strong>
            </div>
            <div>
              <span>3</span>
              <strong>تم الحل</strong>
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}
