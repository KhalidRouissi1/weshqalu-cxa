"use client";
import { FormEvent, useEffect, useRef, useState } from "react";
import {
  Analysis,
  Answer,
  Feedback,
  Knowledge,
  Session,
} from "../../domain/types";
import { api, send } from "../../services/cxa/client";
import { Brand, Icon, Notice, date } from "./Shared";
import SubmissionForm from "./SubmissionForm";
import dynamic from "next/dynamic";
const MemberVoicePanel = dynamic(() => import("./MemberVoicePanel"), { loading: () => <p role="status">جارٍ فتح المحادثة الصوتية…</p> });
import type { VoiceDestination } from "../../services/cxa/voice-navigation";
import type { VoiceLine } from "../../services/cxa/voice-transcript";
const MembershipJourney = dynamic(() => import("./MembershipJourney"), { loading: () => <p role="status">جارٍ فتح رحلة العضوية…</p> });
import type { AgentAction, AgentResult, AgentRun } from "../../domain/agent";
import type { ApplicationSummary } from "../../domain/membership";
const AgentActionCard = dynamic(() => import("./AgentActionCard"), { loading: () => <p role="status">جارٍ فتح مسودة الطلب…</p> });
import { VoiceFormsProvider } from "./VoiceForms";
const AnswerMarkdown = dynamic(() => import("./AnswerMarkdown"));
import SourceDialog from "./SourceDialog";

type Membership = {
  status: string | null;
  note: string;
  demo: boolean;
  updatedAt?: string;
};
type Request = Feedback & { rating?: number | null };
type Turn = {
  id: string;
  question: string;
  answer?: Answer;
  analysis?: Analysis;
  membership?: Membership;
  request?: Request;
  helpful?: boolean;
  questionId?: string;
  agent?: AgentRun;
  agentResults?: Record<string, AgentResult>;
};
const statusLabel = (status: string) =>
  ["resolved", "closed"].includes(status)
    ? "تم الحل"
    : status === "in_progress" || status === "assigned"
      ? "قيد المتابعة"
      : "تم الاستلام";
const membershipLabel: Record<string, string> = {
  pending: "بانتظار التفعيل",
  active: "عضويتك فعّالة",
  expired: "تحتاج إلى التجديد",
};

export default function MemberView({
  session,
  onLogout,
  voiceEnabled,
  agentMode,
}: {
  session: Session;
  onLogout: () => void;
  voiceEnabled: boolean;
  agentMode: "ai" | "guided";
}) {
  const [mobileMenu, setMobileMenu] = useState(false);
  useEffect(() => {
    if (!mobileMenu) return;
    const previous = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => { document.documentElement.style.overflow = previous; };
  }, [mobileMenu]);
  const [journeyRecord, setJourneyRecord] = useState<ApplicationSummary>();
  const [journeyStep, setJourneyStep] = useState<"choose" | "apply">("choose");
  const [journeyKind, setJourneyKind] = useState<"new" | "renewal">("new");
  const navigateByVoice = (destination: VoiceDestination) => {
    if (destination.startsWith("membership_")) {
      setJourneyRecord(undefined);
      setJourneyStep(destination === "membership_choose" ? "choose" : "apply");
      setJourneyKind(destination === "membership_renewal" ? "renewal" : "new");
      setView("membership");
    } else if (destination === "support_form") setView("submission");
    else if (destination === "my_requests") { setSelected(null); setView("requests"); }
    else setView("conversation");
  };
  const [lookup, setLookup] = useState("");
  const [copiedRef, setCopiedRef] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [activeFormType, setActiveFormType] = useState<"membership" | "support" | null>(null);
  const [voiceLines, setVoiceLines] = useState<VoiceLine[]>([]);
  const [view, setView] = useState<"conversation" | "requests" | "submission" | "membership">(
    "conversation",
  );
  const [turns, setTurns] = useState<Turn[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [text, setText] = useState("");
  const [mode, setMode] = useState<"question" | "feedback">("question");
  const [busy, setBusy] = useState(false);
  const pendingQuestion = useRef<AbortController | null>(null);
  useEffect(() => () => pendingQuestion.current?.abort(), []);
  const [error, setError] = useState("");
  const [requestError, setRequestError] = useState("");
  const [listError, setListError] = useState("");
  const [tracking, setTracking] = useState(false);
  const [records, setRecords] = useState<Request[]>([]);
  const [total, setTotal] = useState(0);
  const [requestsLoaded, setRequestsLoaded] = useState(false);
  const [page, setPage] = useState(1);
  const [requestedPage, setRequestedPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  const [selected, setSelected] = useState<Request | null>(null);
  const [source, setSource] = useState<Knowledge | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const requestDetails = useRef<HTMLElement>(null);
  const requestsHeading = useRef<HTMLDivElement>(null);
  const pageScrollPending = useRef(false);
  const selectedId = selected?.id;
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [view]);
  useEffect(() => {
    if (view === "requests" && selectedId) requestDetails.current?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [view, selectedId]);
  const storageKey = `cxa-conversation-v2:${session.memberId}`;
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) || "[]");
      if (Array.isArray(saved)) setTurns(saved.slice(-30));
    } catch {
      /* A fresh conversation remains available. */
    }
    setHydrated(true);
  }, [storageKey]);
  useEffect(() => {
    if (hydrated) {
      try {
        sessionStorage.setItem(storageKey, JSON.stringify(turns));
      } catch {
        /* Storage is optional. */
      }
    }
  }, [turns, hydrated, storageKey]);
  useEffect(() => {
    if (view === "conversation" && turns.length)
      end.current?.scrollIntoView({ block: "end", behavior: "instant" });
  }, [turns.length, busy, view]);
  useEffect(() => {
    if (view !== "requests") return;
    const controller = new AbortController();
    setLoading(true);
    setListError("");
    api<{ items: Request[]; total: number; page: number }>(`feedback?page=${requestedPage}`, {
      signal: controller.signal,
    })
      .then((r) => {
        if (controller.signal.aborted) return;
        setRecords(r.items);
        setTotal(r.total);
        setRequestsLoaded(true);
        setPage(r.page);
        setListError("");
        if (pageScrollPending.current) {
          requestsHeading.current?.scrollIntoView({ block: "start", behavior: "instant" });
          pageScrollPending.current = false;
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) setListError(e.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [view, requestedPage, refresh]);
  const changePage = (next: number) => {
    if (loading || next < 1 || next > Math.ceil(total / 10)) return;
    pageScrollPending.current = true;
    setRequestError(""); setSelected(null); setRequestedPage(next); setRefresh(n => n + 1);
  };
  const findRequest = async (reference: string) => {
    if (tracking) return;
    setTracking(true); setRequestError("");
    try {
      const result = await api<Request>(`track/${encodeURIComponent(reference.trim().toUpperCase())}`);
      setSelected(result); setCopiedRef(false); setListError("");
    } catch (e) { setRequestError((e as Error).message); }
    finally { setTracking(false); }
  };
  const ask = async (question: string, feedback = false) => {
    if (busy || question.trim().length < (feedback ? 5 : 2)) return;
    const controller = new AbortController();
    pendingQuestion.current = controller;
    setBusy(true);
    setError("");
    setView("conversation");
    const id = crypto.randomUUID();
    const turn: Turn = { id, question: question.trim() };
    setTurns((previous) => [...previous, turn]);
    setText("");
    try {
      if (feedback) {
        const request = await api<Request>(
          "feedback",
          { ...send({ text: question }), signal: controller.signal },
        );
        setTurns((previous) =>
          previous.map((t) => (t.id === id ? { ...t, request } : t)),
        );
        setRefresh((n) => n + 1);
        setMode("question");
      } else {
        const context = turns
          .filter((t) => t.answer)
          .slice(-3)
          .map((t) => t.question)
          .join("\n")
          .slice(-4500);
        const history = turns.slice(-3).flatMap(t => [{ role: "user", content: t.question.slice(0, 1000) }, ...(t.answer ? [{ role: "assistant", content: t.answer.text.slice(0, 1000) }] : [])]);
        const result = await api<{ answer: Answer; analysis: Analysis; questionId: string; agent: AgentRun }>(
          "assistant",
          { ...send({ text: question, context, history, formType: activeFormType }), signal: controller.signal },
        );
        if (controller.signal.aborted) return;
        const membership: Membership | undefined = result.agent.membership;
        setTurns((previous) =>
          previous.map((t) =>
            t.id === id ? { ...t, ...result, membership } : t,
          ),
        );
      }
    } catch (e) {
      if (controller.signal.aborted) return;
      setTurns((previous) => previous.filter((t) => t.id !== id));
      setText(question);
      setError((e as Error).message);
    } finally {
      if (pendingQuestion.current === controller) { pendingQuestion.current = null; setBusy(false); }
    }
  };
  const resetConversation = () => {
    pendingQuestion.current?.abort(); pendingQuestion.current = null;
    setBusy(false); setTurns([]); setText(""); setMode("question"); setError(""); setView("conversation"); setMobileMenu(false);
  };
  const showMembership = async () => {
    setBusy(true);
    setError("");
    setView("conversation");
    try {
      const membership = await api<Membership>("membership");
      setTurns((previous) => [
        ...previous,
        { id: crypto.randomUUID(), question: "ما حالة عضويتي؟", membership },
      ]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const escalate = async (turn: Turn) => {
    setBusy(true); setError("");
    try {
      const transcript = turns.slice(0, turns.findIndex(t => t.id === turn.id) + 1).slice(-6)
        .map(t => `العضو: ${t.question}${t.answer ? `\nالمساعد: ${t.answer.text}` : ""}`).join("\n\n").slice(-7800);
      const action = await api<AgentAction>("agent/actions", send({ type: "support", payload: { text: transcript || turn.question, service: turn.analysis?.topics.some(t => ["membership_clarity", "activation", "renewal"].includes(t)) ? "membership" : "support" } }));
      setTurns(previous => previous.map(t => t.id === turn.id ? { ...t, agent: { mode: t.agent?.mode || "guided", steps: [...(t.agent?.steps || []), { tool: "prepare_support_request", label: "جهزت مسودة المتابعة للمراجعة" }], actions: [...(t.agent?.actions || []), action] } } : t));
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };
  const openSource = async (id: string) => {
    try {
      setSource(await api<Knowledge>(`knowledge/${encodeURIComponent(id)}`));
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const rate = async (record: Request, score: number) => {
    setBusy(true);
    setRequestError("");
    try {
      await api("surveys", send({ feedbackId: record.id, score }));
      setSelected({ ...record, rating: score });
      setRefresh((n) => n + 1);
    } catch (e) {
      setRequestError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const rateAnswer = async (turn: Turn, helpful: boolean) => {
    if (!turn.questionId) return;
    try {
      await api(`journey/questions/${turn.questionId}/rating`, send({ helpful }));
      setTurns(previous => previous.map(t => t.id === turn.id ? { ...t, helpful } : t));
    } catch (e) { setError((e as Error).message); }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void ask(text, mode === "feedback");
  };
  const statusCard = (membership: Membership) => (
    <div className="member-status-card">
      <span className="member-status-icon">
        <Icon name="book" size={24} />
      </span>
      <div>
        <small>حالة العضوية {membership.demo ? "· تجريبية" : ""}</small>
        <h3>
          {membershipLabel[membership.status || ""] ||
            "الحالة غير متاحة حاليًا"}
        </h3>
        <p>{membership.note}</p>
        {membership.updatedAt && (
          <small>آخر تحديث {date(membership.updatedAt)}</small>
        )}
      </div>
    </div>
  );
  const requestCard = (request: Request) => (
    <div className="member-request-confirmation">
      <span className="member-status-icon">
        <Icon name="check" />
      </span>
      <div>
        <strong>
          {session.demo
            ? "سُجّل طلب تجريبي للمتابعة"
            : "وصل طلبك إلى فريق المتابعة"}
        </strong>
        <p>أرفقنا تفاصيل حديثك. يمكنك متابعة المستجدات من طلباتك.</p>
        <button
          className="cxa-text-button"
          onClick={async () => {
            setSelected(request);
            setView("requests");
            try {
              setSelected(
                await api<Request>(
                  `track/${encodeURIComponent(request.reference)}`,
                ),
              );
            } catch (e) {
              setRequestError((e as Error).message);
            }
          }}
        >
          عرض الطلب <Icon name="arrow" size={16} />
        </button>
      </div>
    </div>
  );
  return (
    <VoiceFormsProvider enabled={voiceEnabled} onOpen={() => setVoiceOpen(true)} onFormTypeChange={setActiveFormType} onNavigate={navigateByVoice}>
    <div className={`member-app member-view-${view} ${mobileMenu ? "member-menu-open" : ""} ${voiceOpen ? "is-voice-open" : ""}`}>
      <header className="member-topbar">
        <button type="button" className="member-menu-toggle cxa-icon-button" aria-label="القائمة" aria-expanded={mobileMenu} onClick={() => setMobileMenu(v => !v)}>☰</button>
        <Brand />
        <div className="cxa-row">
          <button className="member-mobile-new cxa-icon-button" aria-label="محادثة جديدة" onClick={resetConversation}>＋</button>
          {session.demo && (
            <span
              className="member-demo-indicator"
              title="حساب عرض مشترك؛ استخدم بيانات افتراضية. الطلبات لا تُرسل إلى الجمعية."
            >
              نسخة تجريبية
            </span>
          )}
          <a className="cxa-text-button member-admin-link" href="/admin" aria-label="دخول فريق العضوية"><span className="member-admin-desktop">دخول فريق العضوية</span><span className="member-admin-mobile">الإدارة</span></a>
          <button
            className="cxa-icon-button"
            onClick={onLogout}
            aria-label="تسجيل الخروج"
          >
            <Icon name="logout" />
          </button>
        </div>
      </header>
      {mobileMenu && <button className="member-menu-backdrop" aria-label="إغلاق القائمة" onClick={() => setMobileMenu(false)} />}
      <div className="member-layout">
        <aside className="member-sidebar">
          <div className="member-drawer-heading"><strong>مساحتك</strong><button type="button" aria-label="إغلاق القائمة" onClick={() => setMobileMenu(false)}>×</button></div>
          <p className="member-nav-label">مساحتك</p>
          <nav aria-label="خدمات العضو" onClick={() => setMobileMenu(false)}>
            <button
              className={view === "conversation" ? "active" : ""}
              aria-current={view === "conversation" ? "page" : undefined}
              onClick={() => {
                setView("conversation");
                setError("");
              }}
            >
              <Icon name="message" />
              المساعدة
            </button>
            <button
              className={view === "requests" ? "active" : ""}
              aria-current={view === "requests" ? "page" : undefined}
              onClick={() => {
                setView("requests");
                setSelected(null);
                setRefresh((n) => n + 1);
                setRequestError("");
              }}
            >
              <Icon name="journey" />
              طلباتي {requestsLoaded && <span>{total}</span>}
            </button>
            <button className={view === "membership" ? "active" : ""} aria-current={view === "membership" ? "page" : undefined} onClick={() => { setJourneyRecord(undefined); setJourneyStep("choose"); setJourneyKind("new"); setView("membership"); }}><Icon name="book" />رحلة العضوية</button>
            <button
              className={view === "submission" ? "active" : ""}
              aria-current={view === "submission" ? "page" : undefined}
              onClick={() => setView("submission")}
            >
              <Icon name="bulb" />
              ملاحظة جديدة
            </button>
          </nav>
          <div className="member-sidebar-note">
            <span className="member-presence" />
            مكان واحد لسؤالك ومتابعته.
            <p>
              نستخدم المعلومات المتاحة لتوجيهك، ونوضح لك متى تحتاج مساعدة
              الفريق.
            </p>
          </div>
          <div className="member-mobile-account"><a href="/admin">مساحة الفريق</a><button onClick={onLogout}>تسجيل الخروج</button></div>
          {session.demo && (
            <small className="member-demo-copy">
              نموذج مستقل بمحتوى تجريبي. حساب العرض مشترك؛ استخدم بيانات
              افتراضية.
            </small>
          )}
        </aside>
        <main
          className={`member-workspace ${turns.length ? "has-conversation" : ""}`}
        >
          {voiceOpen && <MemberVoicePanel
            lines={voiceLines} onLines={setVoiceLines} demo={session.demo}
            onClose={() => setVoiceOpen(false)}
          />}
          {view === "membership" ? <MembershipJourney key={journeyRecord?.reference || `${journeyStep}:${journeyKind}`} initialStep={journeyStep} initialKind={journeyKind} initialRecord={journeyRecord} demo={session.demo} onBack={() => { setView("conversation"); window.scrollTo({ top: 0, behavior: "instant" }); }} /> : view === "submission" ? (
            <SubmissionForm
              demo={session.demo}
              onCancel={() => setView("conversation")}
              onSubmitted={(record) => {
                setSelected(record);
                setRefresh((n) => n + 1);
                setView("requests");
              }}
            />
          ) : view === "conversation" ? (
            <>
              <>
                  {!turns.length ? (
                    <section className="member-welcome">
                      <span className="member-welcome-mark">
                        <Icon name="message" size={32} />
                      </span>
                      <p className="member-overline">وشقالوا، نساعدك وننجز معك</p>
                      <h1>
                        أهلًا بك،
                        <br />
                        <span>كيف نقدر نساعدك؟</span>
                      </h1>
                      <p>
                        اسأل عن عضويتك، أو شاركنا مشكلة واجهتك.
                        <br />
                        نجهّز طلبك هنا، وتراجعه قبل الإرسال.
                      </p>
                      {voiceEnabled && <button
                        className="member-voice-entry"
                        disabled={busy || !voiceEnabled}
                        onClick={() => setVoiceOpen(true)}
                      >
                        <Icon name="mic" size={22} />
                        <span>تحدّث مع وشقالوا</span>
                        <small>مكالمة صوتية مباشرة</small>
                        <span className="voice-entry-wave" aria-hidden="true">
                          ▂ ▅ ▃ ▆ ▂
                        </span>
                      </button>
                      }
                      <div className="member-task-grid">
                        <button onClick={() => void ask("جهّز طلب عضوية جديد")} disabled={busy}>
                          <Icon name="book" />
                          <strong>قدّم طلبك مع المساعد</strong>
                          <span>نجهّزه معك داخل المحادثة</span>
                          <Icon name="arrow" size={16} />
                        </button>
                        <button
                          onClick={() => void ask("قارن لي أنواع العضوية ومتطلباتها هنا في المحادثة، واسألني ما تحتاج لمساعدتي أختار النوع المناسب.")}
                          disabled={busy}
                        >
                          <Icon name="journey" />
                          <strong>اختر عضويتك</strong>
                          <span>افهم الخيارات المتاحة</span>
                          <Icon name="arrow" size={16} />
                        </button>
                        <button
                          onClick={() => void ask("أريد تجهيز ملاحظة للفريق")}
                          disabled={busy}
                        >
                          <Icon name="message" />
                          <strong>مشكلة أو اقتراح</strong>
                          <span>خلّنا نسمع تجربتك</span>
                          <Icon name="arrow" size={16} />
                        </button>
                      </div>
                    </section>
                  ) : (
                    <div className="member-conversation-heading">
                      <div>
                        <span className="member-presence" />
                        <strong>وشقالوا</strong>
                        <small>معك للوصول إلى خطوة واضحة</small>
                      </div>
                      <button
                        className="cxa-text-button"
                        onClick={() => {
                          resetConversation();
                        }}
                      >
                        محادثة جديدة <span aria-hidden="true">＋</span>
                      </button>
                    </div>
                  )}
                  <p className="member-agent-mode">{agentMode === "ai" ? "مساعد ذكي بالإجراءات · لا يُرسل طلبًا قبل تأكيدك" : "مساعد موجّه بالإجراءات · جهّز طلبك وراجعه هنا"}</p>
                  <div
                    className="member-thread"
                    role="log"
                    aria-label="المحادثة"
                    aria-live="polite"
                  >
                    {turns.map((turn) => (
                      <article className="member-turn" key={turn.id}>
                        <div className="member-question">
                          <span>أنت</span>
                          <p>{turn.question}</p>
                        </div>
                        {(turn.answer || turn.membership || turn.request) && (
                          <div className="member-response">
                            <div className="member-response-label">
                              <span className="member-presence" />
                              وشقالوا
                            </div>
                            {turn.answer && (
                              <>
                                <AnswerMarkdown text={turn.answer.text} />
                                {!!turn.answer.citations.length && (
                                  <details className="member-sources">
                                    <summary>
                                      المصادر · {turn.answer.citations.length}
                                    </summary>
                                    <div>
                                      {turn.answer.citations.map((c) => (
                                        <button
                                          key={c.id}
                                          onClick={() => openSource(c.id)}
                                        >
                                          <Icon name="book" size={15} />
                                          {c.title}
                                        </button>
                                      ))}
                                    </div>
                                  </details>
                                )}
                              </>
                            )}
                            {turn.agent?.notice && <Notice>{turn.agent.notice}</Notice>}
                            {!!turn.agent?.steps.length && <details className="agent-steps"><summary>ما أنجزه المساعد · {turn.agent.steps.length}</summary><ul>{turn.agent.steps.map((step,i) => <li key={i}>{step.label}</li>)}</ul></details>}
                            {turn.agent?.actions.map(action => <AgentActionCard key={action.id} initial={action} initialResult={turn.agentResults?.[action.id]}
                              onChange={(updated: AgentAction, result?: AgentResult) => {
                                setTurns(previous => previous.map(t => t.id === turn.id ? { ...t, agent: t.agent ? { ...t.agent, actions: t.agent.actions.map(a => a.id === updated.id ? updated : a) } : undefined, agentResults: result ? { ...t.agentResults, [updated.id]: result } : t.agentResults } : t));
                                if (result) setRefresh(n => n + 1);
                              }}
                              onOpen={result => {
                                if (result.type === "membership") { setJourneyRecord(result.application); setView("membership"); }
                                else { setSelected(result.request); setView("requests"); }
                              }} />)}
                            {turn.membership && statusCard(turn.membership)}
                            {turn.request ? (
                              requestCard(turn.request)
                            ) : (
                              <div className="member-answer-actions">
                                {turn.answer?.citations.length && !turn.agent?.actions.length ? <button disabled={busy} onClick={() => void ask("جهّز طلب عضوية لي هنا")}>جهّز طلب العضوية هنا</button> : null}
                                {turn.answer && (
                                  <>
                                    <span>هل أجاب هذا عن سؤالك؟</span>
                                    <button
                                      aria-pressed={turn.helpful === true}
                                      onClick={() => void rateAnswer(turn, true)}
                                    >
                                      {turn.helpful === true
                                        ? "شكرًا، سعدنا بمساعدتك"
                                        : "نعم"}
                                    </button>
                                    <button
                                      aria-pressed={turn.helpful === false}
                                      onClick={() => {
                                        void rateAnswer(turn, false);
                                      }}
                                    >
                                      أحتاج مساعدة
                                    </button>
                                  </>
                                )}
                                {(turn.helpful === false ||
                                  turn.answer?.handoff ||
                                  turn.membership) && (
                                  <button
                                    className="member-escalate"
                                    disabled={busy}
                                    onClick={() => escalate(turn)}
                                  >
                                    تجهيز متابعة مع الفريق{" "}
                                    <Icon name="arrow" size={16} />
                                  </button>
                                )}
                                {turn.analysis?.topics.includes("activation") &&
                                  !turn.membership && (
                                    <button
                                      disabled={busy}
                                      onClick={showMembership}
                                    >
                                      عرض حالة عضويتي
                                    </button>
                                  )}
                              </div>
                            )}
                          </div>
                        )}
                      </article>
                    ))}
                    {busy && (
                      <div className="member-thinking" role="status">
                        <span className="member-presence" />
                        جارٍ تجهيز المساعدة…
                      </div>
                    )}
                    <div ref={end} className="member-thread-end" />
                  </div>
                  <div className="member-composer-dock">
                    {error && <Notice error>{error}</Notice>}
                    {mode === "feedback" && (
                      <div className="member-compose-mode">
                        <span>مشكلة أو اقتراح · ستُسجّل كطلب للمتابعة</span>
                        <button onClick={() => setMode("question")}>
                          العودة للسؤال ×
                        </button>
                      </div>
                    )}
                    <form className="member-composer" onSubmit={submit}>
                      <textarea
                        ref={composer}
                        aria-label={
                          mode === "feedback"
                            ? "وصف المشكلة أو الاقتراح"
                            : "رسالتك إلى وشقالوا"
                        }
                        placeholder={
                          mode === "feedback"
                            ? "وش صار معك؟ اكتب التفاصيل هنا…"
                            : "اكتب سؤالك أو وصف المشكلة…"
                        }
                        value={text}
                        maxLength={mode === "feedback" ? 8000 : 2000}
                        rows={2}
                        onChange={(e) => setText(e.target.value)}
                        onKeyDown={(e) => {
                          if (
                            e.key === "Enter" &&
                            !e.shiftKey &&
                            !e.nativeEvent.isComposing
                          ) {
                            e.preventDefault();
                            void ask(text, mode === "feedback");
                          }
                        }}
                      />
                      <button
                        className="member-composer-mic"
                        type="button"
                        aria-label="بدء محادثة صوتية"
                        title={voiceEnabled ? "تحدّث مع وشقالوا" : "المحادثة الصوتية تحتاج إعداد خدمة الصوت"}
                        disabled={busy || !voiceEnabled}
                        onClick={() => setVoiceOpen(true)}
                      >
                        <Icon name="mic" size={23} />
                      </button>
                      <button
                        type="submit"
                        aria-label={
                          mode === "feedback"
                            ? "إرسال الملاحظة"
                            : "إرسال السؤال"
                        }
                        disabled={
                          busy ||
                          text.trim().length < (mode === "feedback" ? 5 : 2)
                        }
                      >
                        <Icon name="arrow" size={23} />
                      </button>
                    </form>
                    <p className="member-composer-hint">
                      {session.demo
                        ? "تجربة توضيحية · معلومات وطلبات افتراضية، لا تُرسل إلى الجمعية"
                        : "قد تحتاج بعض الاستفسارات إلى مراجعة فريق الجمعية"}
                    </p>
                  </div>
              </>
            </>
          ) : (
            <section className="member-requests">
              <div className="member-page-heading" ref={requestsHeading}>
                <p className="member-overline">كل المستجدات في مكان واحد</p>
                <h1>طلباتك، خطوة بخطوة.</h1>
                <p>اختر طلبًا للاطلاع على آخر تحديث ومسار المتابعة.</p>
                <button
                  className="cxa-text-button"
                  disabled={loading}
                  onClick={async () => {
                    setRequestError("");
                    setRequestedPage(page);
                    setRefresh((n) => n + 1);
                    if (selected) {
                      try {
                        setSelected(
                          await api<Request>(
                            `track/${encodeURIComponent(selected.reference)}`,
                          ),
                        );
                      } catch (e) {
                        setRequestError((e as Error).message);
                      }
                    }
                  }}
                >
                  تحديث الطلبات ↻
                </button>
              </div>
              <form
                className="restore-member-tracking"
                onSubmit={async (event) => {
                  event.preventDefault();
                  await findRequest(lookup);
                }}
              >
                <label htmlFor="member-reference">البحث برقم الطلب</label>
                <div>
                  <input
                    id="member-reference"
                    value={lookup}
                    onChange={(e) => setLookup(e.target.value)}
                    placeholder="CXA-…"
                    dir="ltr"
                    maxLength={120}
                    required
                  />
                  <button className="cxa-button quiet restore-lookup-button" disabled={tracking} aria-busy={tracking}>
                    {tracking ? "جارٍ البحث…" : "عرض الطلب"}
                  </button>
                </div>
              </form>
              <div className="member-request-status">
                {(requestError || (!selected && listError)) && <Notice error>{requestError || listError}</Notice>}
                {loading && !selected && !requestError && <p role="status">جارٍ تحميل طلباتك…</p>}
                {listError && !selected && <button className="cxa-text-button" disabled={loading} onClick={() => setRefresh(n => n + 1)}>إعادة تحميل الطلبات</button>}
              </div>
              {selected ? (
                <>
                  <button
                    className="cxa-text-button"
                    onClick={() => { setSelected(null); setRequestError(""); }}
                  >
                    العودة إلى طلباتي
                  </button>
                  <article className="member-request-detail" ref={requestDetails}>
                    <div className="cxa-row spread">
                      <span className="cxa-badge">
                        {statusLabel(selected.status)}
                      </span>
                      <button
                        className="cxa-text-button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(
                              selected.reference,
                            );
                            setCopiedRef(true);
                          } catch {
                            setRequestError(
                              "تعذر النسخ. يمكنك تحديد رقم الطلب ونسخه يدويًا.",
                            );
                          }
                        }}
                      >
                        {copiedRef ? "نُسخ رقم الطلب" : selected.reference}
                      </button>
                    </div>
                    <h2>{selected.analysis.summary}</h2>
                    {!selected.context && selected.text !== selected.analysis.summary && (
                      <details className="member-attached-context">
                        <summary>تفاصيل الملاحظة</summary>
                        <p className="member-request-body">{selected.text}</p>
                      </details>
                    )}
                    {selected.context && (
                      <details className="member-attached-context">
                        <summary>تفاصيل الحديث المرفق بالطلب</summary>
                        <p className="member-request-body">
                          {selected.context}
                        </p>
                      </details>
                    )}
                    <div className="member-progress" aria-label="مراحل الطلب">
                      {["تم الاستلام", "قيد المتابعة", "تم الحل"].map(
                        (label, index) => {
                          const current = statusLabel(selected.status);
                          const step =
                            current === "تم الحل"
                              ? 2
                              : current === "قيد المتابعة"
                                ? 1
                                : 0;
                          return (
                            <div
                              key={label}
                              className={index <= step ? "complete" : ""}
                            >
                              <span>
                                {index < step ? (
                                  <Icon name="check" size={16} />
                                ) : (
                                  index + 1
                                )}
                              </span>
                              <strong>{label}</strong>
                            </div>
                          );
                        },
                      )}
                    </div>
                    <a
                      className="cxa-button quiet small"
                      href={`/api/cxa/feedback/${selected.id}/pdf`}
                    >
                      <Icon name="download" size={16} />
                      تنزيل تقرير الطلب PDF
                    </a>
                    {selected.dueAt && (
                      <p className="member-next-step">
                        موعد متابعة داخلي: {date(selected.dueAt)} · حدده الفريق
                        للمتابعة.
                      </p>
                    )}
                    <h3>آخر المستجدات</h3>
                    <ol className="cxa-timeline">
                      {selected.history
                        .filter(
                          (h) =>
                            !(
                              h.status === "analyzed" &&
                              h.note === "تم التصنيف وإعداد الإجابة أو التوجيه"
                            ),
                        )
                        .slice()
                        .reverse()
                        .map((h, i) => (
                          <li key={i}>
                            <span className="cxa-timeline-dot" />
                            <div>
                              <strong>{statusLabel(h.status)}</strong>
                              <p>{h.note}</p>
                              <small>{date(h.at)}</small>
                            </div>
                          </li>
                        ))}
                    </ol>
                    {!["resolved", "closed"].includes(selected.status) ? (
                      <p className="member-next-step">
                        الخطوة التالية: متابعة الفريق المختص. ستجد أي تحديث هنا.
                      </p>
                    ) : (
                      <div className="member-service-rating">
                        <strong>كيف كانت تجربتك بعد حل الطلب؟</strong>
                        <div>
                          {[1, 2, 3, 4, 5].map((score) => (
                            <button
                              key={score}
                              disabled={busy}
                              aria-label={`تقييم الخدمة ${score} من 5`}
                              aria-pressed={selected.rating === score}
                              onClick={() => rate(selected, score)}
                            >
                              {score}
                            </button>
                          ))}
                        </div>
                        <small>
                          {selected.rating
                            ? "تم حفظ تقييم الخدمة، شكرًا لك."
                            : "1 غير راضٍ · 5 راضٍ جدًا"}
                        </small>
                      </div>
                    )}
                  </article>
                </>
              ) : (
                <>
                  {records.length ? (
                    <div className="member-request-list" aria-busy={loading}>
                      {records.map((record) => (
                        <button
                          key={record.id}
                          disabled={loading || tracking}
                          onClick={() => { setSelected(record); setRequestError(""); }}
                        >
                          <span className="member-request-list-icon">
                            <Icon name="message" />
                          </span>
                          <div>
                            <div className="cxa-row spread">
                              <strong>{record.analysis.summary}</strong>
                              <span className="cxa-badge">
                                {statusLabel(record.status)}
                              </span>
                            </div>
                            <p>
                              {record.history.at(-1)?.note ===
                              "تم التصنيف وإعداد الإجابة أو التوجيه"
                                ? "استلمنا طلبك. الخطوة التالية: متابعة الفريق المختص."
                                : record.history.at(-1)?.note}
                            </p>
                            <small>{date(record.updatedAt)}</small>
                          </div>
                          <Icon name="arrow" size={18} />
                        </button>
                      ))}
                    </div>
                  ) : loading || listError ? null : (
                    <div className="member-empty">
                      <Icon name="journey" size={36} />
                      <h2>ما عندك طلبات متابعة حتى الآن</h2>
                      <p>
                        إذا احتجت مساعدة من الفريق، سجّل طلبك وسنتابع تفاصيله
                        هنا.
                      </p>
                      <button
                        className="cxa-button primary"
                        onClick={() => {
                          setView("submission");
                        }}
                      >
                        مشاركة مشكلة أو اقتراح
                      </button>
                    </div>
                  )}
                  {total > 10 && (
                    <div className="cxa-pagination">
                      <button
                        disabled={page === 1 || loading}
                        onClick={() => changePage(page - 1)}
                      >
                        السابق
                      </button>
                      <span aria-live="polite">{loading ? "جارٍ تحميل الصفحة…" : `صفحة ${page} من ${Math.max(1, Math.ceil(total / 10))}`}</span>
                      <button
                        disabled={page * 10 >= total || loading}
                        onClick={() => changePage(page + 1)}
                      >
                        التالي
                      </button>
                    </div>
                  )}
                </>
              )}
            </section>
          )}
        </main>
      </div>
      {source && (
        <SourceDialog source={source} onClose={() => setSource(null)} />
      )}
    </div>
    </VoiceFormsProvider>
  );
}
