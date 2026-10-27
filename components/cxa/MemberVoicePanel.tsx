"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { HamsaVoiceAgent } from "@hamsa-ai/voice-agents-sdk";
import { api, send } from "../../services/cxa/client";
import {
  mergeVoiceLine,
  VoiceLine,
  voiceTranscript,
} from "../../services/cxa/voice-transcript";
import { Icon, Notice } from "./Shared";
type Phase =
  | "idle"
  | "connecting"
  | "listening"
  | "speaking"
  | "paused"
  | "ended"
  | "error";
const labels: Record<Phase, string> = {
  idle: "جاهز نسمعك",
  connecting: "جارٍ الاتصال…",
  listening: "أسمعك، خذ راحتك",
  speaking: "وشقالوا يتحدث",
  paused: "المكالمة متوقفة مؤقتًا",
  ended: "انتهت المكالمة",
  error: "لم تكتمل المكالمة",
};
function endCall(agent: HamsaVoiceAgent | null, callId: string) {
  const hasRoom = !!agent?.getRoom()?.name;
  agent?.end();
  if (!hasRoom && callId)
    void api("voice/end", send({ callId })).catch(() => {});
}
export default function MemberVoicePanel({
  lines,
  onLines,
  onClose,
  onRequest,
  demo,
}: {
  lines: VoiceLine[];
  onLines: (lines: VoiceLine[]) => void;
  onClose: () => void;
  onRequest: (question: string, transcript: string) => Promise<void>;
  demo: boolean;
}) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [error, setError] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [saving, setSaving] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const agent = useRef<HamsaVoiceAgent | null>(null);
  const currentLines = useRef(lines);
  const updateLines = useRef(onLines);
  updateLines.current = onLines;
  const generation = useRef(0);
  const callId = useRef("");
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const live = ["connecting", "listening", "speaking", "paused"].includes(
    phase,
  );
  const transcriptEnd = useRef<HTMLDivElement>(null);
  const stop = useCallback(() => {
    generation.current += 1;
    if (timeout.current) clearTimeout(timeout.current);
    const active = agent.current;
    agent.current = null;
    endCall(active, callId.current);
    setPhase("ended");
    setStartedAt(null);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    api<{ enabled: boolean }>("voice/config", { signal: controller.signal })
      .then((result) => setConfigured(result.enabled))
      .catch((e) => {
        if (e.name !== "AbortError") {
          setError(e.message);
          setConfigured(false);
        }
      });
    return () => {
      controller.abort();
      generation.current += 1;
      if (timeout.current) clearTimeout(timeout.current);
      endCall(agent.current, callId.current);
      agent.current = null;
    };
  }, []);
  useEffect(() => {
    if (!startedAt) return;
    const interval = setInterval(() => {
      const seconds = Math.floor((Date.now() - startedAt) / 1000);
      setElapsed(seconds);
      if (seconds >= 300) stop();
    }, 1000);
    return () => clearInterval(interval);
  }, [startedAt, stop]);
  useEffect(() => {
    transcriptEnd.current?.scrollIntoView({
      block: "nearest",
      behavior: "instant",
    });
  }, [lines]);
  const start = async () => {
    if (live || !configured) return;
    const current = ++generation.current;
    const sessionCallId = crypto.randomUUID();
    callId.current = sessionCallId;
    setError("");
    setPhase("connecting");
    setElapsed(0);
    currentLines.current = [];
    updateLines.current([]);
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("unsupported");
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      if (current !== generation.current) return;
      const { HamsaVoiceAgent } = await import("@hamsa-ai/voice-agents-sdk");
      if (current !== generation.current) return;
      const call = new HamsaVoiceAgent("cxa-session", {
        API_URL: `${window.location.origin}/api/cxa/voice`,
      });
      agent.current = call;
      const append = (speaker: VoiceLine["speaker"], text: string) => {
        if (current !== generation.current) return;
        currentLines.current = mergeVoiceLine(currentLines.current, {
          speaker,
          text,
        });
        updateLines.current(currentLines.current);
      };
      call.on("callStarted", () => {
        if (current !== generation.current) {
          endCall(call, sessionCallId);
          return;
        }
        if (timeout.current) clearTimeout(timeout.current);
        setPhase("listening");
        setStartedAt(Date.now());
      });
      call.on("transcriptionReceived", (text) => append("member", text));
      call.on("answerReceived", (text) => append("assistant", text));
      call.on("speaking", () => {
        if (current === generation.current) setPhase("speaking");
      });
      call.on("listening", () => {
        if (current === generation.current) setPhase("listening");
      });
      call.on("callEnded", () => {
        if (current !== generation.current) return;
        generation.current += 1;
        agent.current = null;
        if (timeout.current) clearTimeout(timeout.current);
        setPhase("ended");
        setStartedAt(null);
        void api("voice/end", send({ callId: sessionCallId })).catch(() => {});
      });
      call.on("error", () => {
        if (current !== generation.current) return;
        stop();
        setError("تعذر إكمال المكالمة. أعد المحاولة أو تابع بالكتابة.");
        setPhase("error");
      });
      timeout.current = setTimeout(() => {
        if (current !== generation.current) return;
        stop();
        setError(
          "استغرق الاتصال وقتًا طويلًا. تحقق من اتصالك ثم أعد المحاولة.",
        );
        setPhase("error");
      }, 45000);
      await call.start({
        agentId: "cxa-member",
        voiceEnablement: true,
        params: { callId: sessionCallId },
      });
      if (current !== generation.current) call.end();
    } catch (e) {
      if (current !== generation.current) return;
      stop();
      setPhase("error");
      const name = (e as Error).name;
      setError(
        name === "NotAllowedError" || name === "PermissionDeniedError"
          ? "الميكروفون غير مسموح. اسمح باستخدامه من إعدادات المتصفح ثم أعد المحاولة."
          : name === "NotFoundError"
            ? "لم نعثر على ميكروفون. وصّل ميكروفونًا ثم أعد المحاولة."
            : (e as Error).message === "unsupported"
              ? "المكالمات تحتاج متصفحًا يدعم الميكروفون واتصالًا آمنًا. افتح الصفحة في Chrome أو Safari، أو تابع بالكتابة."
              : "تعذر بدء المكالمة. أعد المحاولة أو تابع بالكتابة.",
      );
    }
  };
  return (
    <section className="member-voice-panel" aria-labelledby="voice-title">
      <header>
        <button className="cxa-text-button" onClick={onClose}>
          <Icon name="arrow" size={17} />
          العودة للكتابة
        </button>
        <span className="voice-provider-label">مكالمة صوتية · همسة</span>
      </header>
      <div className="voice-stage">
        <p className="member-overline">قلها بصوتك، نسمعك</p>
        <h1 id="voice-title">تحدّث مع وشقالوا</h1>
        <p>
          اسأل عن عضويتك أو احكِ لنا تجربتك.
          <br />
          نسمعك ونرد عليك بالصوت.
        </p>
        <div className={`voice-orb phase-${phase}`} aria-hidden="true">
          <Icon name="mic" size={42} />
          {live && (
            <div className="voice-wave">
              {[1, 2, 3, 4, 5].map((i) => (
                <i key={i} style={{ animationDelay: `${i * 120}ms` }} />
              ))}
            </div>
          )}
        </div>
        <strong className="voice-phase" role="status">
          {labels[phase]}
        </strong>
        {live && (
          <span className="voice-time" dir="ltr">
            {String(Math.floor(elapsed / 60)).padStart(2, "0")}:
            {String(elapsed % 60).padStart(2, "0")}
          </span>
        )}
        {error && <Notice error>{error}</Notice>}
        {configured === false && !error && (
          <Notice>
            خدمة الصوت غير مهيأة حاليًا. يمكنك متابعة المساعدة بالكتابة.
          </Notice>
        )}
        <div className="voice-controls">
          {!live ? (
            <button
              className="cxa-button primary"
              disabled={configured !== true || saving}
              onClick={start}
            >
              <Icon name="phone" size={20} />
              {configured === null
                ? "جارٍ التحقق من الخدمة…"
                : phase === "ended" || phase === "error"
                  ? "بدء مكالمة جديدة"
                  : "بدء المكالمة"}
            </button>
          ) : (
            <>
              <button
                className="cxa-button quiet"
                disabled={phase === "connecting"}
                onClick={() => {
                  if (phase === "paused") {
                    agent.current?.resume();
                    setPhase("listening");
                  } else {
                    agent.current?.pause();
                    setPhase("paused");
                  }
                }}
              >
                {phase === "paused" ? "استئناف المكالمة" : "إيقاف مؤقت"}
              </button>
              <button className="cxa-button voice-end-call" onClick={stop}>
                <Icon name="phone" size={19} />
                {phase === "connecting" ? "إلغاء الاتصال" : "إنهاء المكالمة"}
              </button>
            </>
          )}
        </div>
        <small className="voice-call-note">
          يبدأ الميكروفون بعد موافقتك. تتم معالجة الصوت عبر همسة.
          <br />
          {demo
            ? "حالة العضوية والمعلومات في هذا العرض تجريبية."
            : "نعتمد على المعلومات المتاحة في حسابك ومصادر الجمعية."}
        </small>
      </div>
      {!!lines.length && (
        <section className="voice-live-transcript">
          <div className="cxa-row spread">
            <h2>نص المكالمة</h2>
            <span>
              {live ? "يُحدّث أثناء الحديث" : "يمكنك مراجعة الحديث هنا"}
            </span>
          </div>
          <div
            className="voice-transcript-lines"
            role="log"
            aria-label="نص المكالمة الصوتية"
            aria-live="polite"
          >
            {lines.map((line, i) => (
              <div key={i} className={`voice-line ${line.speaker}`}>
                <strong>{line.speaker === "member" ? "أنت" : "وشقالوا"}</strong>
                <p>{line.text}</p>
              </div>
            ))}
            <div ref={transcriptEnd} />
          </div>
          {!live && lines.some((l) => l.speaker === "member") && (
            <div className="voice-followup">
              <div>
                <strong>تحتاج متابعة من الفريق؟</strong>
                <p>نرفق نص الحديث مع طلبك، دون إعادة كتابته.</p>
              </div>
              <button
                className="cxa-button quiet"
                disabled={saving}
                onClick={async () => {
                  setSaving(true);
                  setError("");
                  try {
                    await onRequest(
                      lines
                        .filter((l) => l.speaker === "member")
                        .map((l) => l.text)
                        .join(" ")
                        .slice(0, 2000),
                      voiceTranscript(lines).slice(-7800),
                    );
                  } catch (e) {
                    setError((e as Error).message);
                  } finally {
                    setSaving(false);
                  }
                }}
              >
                {saving ? "جارٍ إرسال الطلب…" : "طلب متابعة من الفريق"}
                <Icon name="arrow" size={17} />
              </button>
            </div>
          )}
        </section>
      )}
    </section>
  );
}
