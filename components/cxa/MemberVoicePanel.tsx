"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { HamsaVoiceAgent } from "@hamsa-ai/voice-agents-sdk";
import { api, send } from "../../services/cxa/client";
import {
  mergeVoiceLine,
  VoiceLine,
} from "../../services/cxa/voice-transcript";
import { Icon, Notice } from "./Shared";
import VoiceTranscript from "./VoiceTranscript";
import { useVoiceForms } from "./VoiceForms";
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
function endCall(agent: HamsaVoiceAgent | null) {
  try { const ending = agent?.end(); void Promise.resolve(ending).catch(() => undefined); } catch { /* A dropped connection may already be closed. */ }
}
// Survives closing and reopening the panel while server cleanup is pending.
let pendingCleanup: Promise<unknown> = Promise.resolve();
const voiceError = (error: unknown) => /429|ConcurrencyLimitReached|concurrency limit|مشغول بمكالمة/i.test(String((error as Error)?.message || error))
  ? "المساعد مشغول بمكالمة أخرى حاليًا. انتظر انتهاءها ثم أعد المحاولة، أو تابع بالكتابة."
  : "تعذر إكمال المكالمة. أعد المحاولة أو تابع بالكتابة.";
type VoiceConfig = { enabled: boolean; transport?: "server_proxy" | "call_token"; agentId?: string; params?: Record<string, unknown> };
export default function MemberVoicePanel({
  lines,
  onLines,
  onClose,
  demo,
}: {
  lines: VoiceLine[];
  onLines: (lines: VoiceLine[]) => void;
  onClose: () => void;
  demo: boolean;
}) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [error, setError] = useState("");
  const [configAttempt, setConfigAttempt] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const forms = useVoiceForms();
  const formsRef = useRef(forms); formsRef.current = forms;
  const revealForm = forms.reveal;
  useEffect(() => { revealForm(); }, [revealForm]);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const activeMilliseconds = useRef(0);
  const agent = useRef<HamsaVoiceAgent | null>(null);
  const paused = useRef(false);
  const currentLines = useRef(lines);
  const updateLines = useRef(onLines);
  updateLines.current = onLines;
  const generation = useRef(0);
  const autoStarted = useRef(false);
  const callId = useRef<string | null>(null);
  const starting = useRef<Promise<void> | null>(null);
  const voiceConfig = useRef<VoiceConfig | null>(null);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const live = ["connecting", "listening", "speaking", "paused"].includes(
    phase,
  );
  const releaseLegacy = useCallback(() => {
    const id = callId.current;
    callId.current = null;
    if (id) {
      // If closed during startup, wait for the ownership cookie before ending
      // the provider call. Otherwise a late token response leaves an orphan.
      pendingCleanup = Promise.resolve(starting.current).catch(() => undefined).then(() =>
        api("voice/end", { ...send({ callId: id }), signal: AbortSignal.timeout(6000), keepalive: true })
      ).catch(() => undefined);
    }
  }, []);
  const stop = useCallback(() => {
    generation.current += 1;
    paused.current = false;
    if (timeout.current) clearTimeout(timeout.current);
    const active = agent.current;
    agent.current = null;
    endCall(active);
    releaseLegacy();
    setPhase("ended");
    setStartedAt(null);
  }, [releaseLegacy]);
  useEffect(() => {
    const controller = new AbortController();
    api<VoiceConfig>("voice/config", { signal: controller.signal })
      .then((result) => {
        voiceConfig.current = result;
        setConfigured(result.enabled);
      })
      .catch((e) => {
        if (e.name !== "AbortError") {
          setError(e.message);
          setConfigured(false);
          setPhase("error");
        }
      });
    return () => {
      controller.abort();
      generation.current += 1;
      if (timeout.current) clearTimeout(timeout.current);
      endCall(agent.current);
      agent.current = null;
      releaseLegacy();
    };
  }, [releaseLegacy, configAttempt]);
  useEffect(() => {
    const leave = () => stop();
    window.addEventListener("pagehide", leave);
    return () => window.removeEventListener("pagehide", leave);
  }, [stop]);
  useEffect(() => {
    if (!startedAt) return;
    const interval = setInterval(() => {
      const seconds = Math.floor((activeMilliseconds.current + Date.now() - startedAt) / 1000);
      setElapsed(seconds);

    }, 1000);
    return () => clearInterval(interval);
  }, [startedAt, stop]);
  const start = useCallback(async () => {
    if (live || !configured) return;
    const current = ++generation.current;
    setError("");
    paused.current = false;
    setPhase("connecting");
    setElapsed(0);
    activeMilliseconds.current = 0;
    currentLines.current = [];
    updateLines.current([]);
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("unsupported");
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      if (current !== generation.current) return;
      await pendingCleanup;
      const { HamsaVoiceAgent } = await import("@hamsa-ai/voice-agents-sdk");
      if (current !== generation.current) return;
      const config = voiceConfig.current;
      if (!config?.agentId) throw new Error("Voice agent unavailable");
      const call = config.transport === "server_proxy" ? new HamsaVoiceAgent("server-proxy", { API_URL: `${window.location.origin}/api/cxa/voice` }) : new HamsaVoiceAgent({ API_URL: `${window.location.origin}/api/cxa/voice` });
      agent.current = call;
      callId.current = crypto.randomUUID();
      const append = (speaker: VoiceLine["speaker"], text: string) => {
        if (current !== generation.current || paused.current) return;
        currentLines.current = mergeVoiceLine(currentLines.current, {
          speaker,
          text,
        });
        updateLines.current(currentLines.current);
        formsRef.current.hear(speaker, text);
      };
      call.on("callStarted", () => {
        if (current !== generation.current) {
          endCall(call);
          return;
        }
        if (timeout.current) clearTimeout(timeout.current);
        setPhase("listening");
        setStartedAt(Date.now());
      });
      call.on("transcriptionReceived", (text) => append("member", text));
      call.on("answerReceived", (text) => append("assistant", text));
      call.on("speaking", () => {
        if (current === generation.current && !paused.current) setPhase("speaking");
      });
      call.on("listening", () => {
        if (current === generation.current && !paused.current) setPhase("listening");
      });
      call.on("callEnded", () => {
        if (current !== generation.current) return;
        generation.current += 1;
        agent.current = null;
        if (timeout.current) clearTimeout(timeout.current);
        releaseLegacy();
        setPhase("ended");
        setStartedAt(null);
      });
      call.on("error", (error) => {
        if (current !== generation.current) return;
        stop();
        setError(voiceError(error));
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
      starting.current = call.start({
        agentId: config.agentId,
        voiceEnablement: true,
        params: {
          ...config.params, callId: callId.current,
          member_context: JSON.stringify({ ...JSON.parse(String(config.params?.member_context || "{}")), current_form: formsRef.current.snapshot() }),
        },
        tools: [
          { function_name: "open_member_page", description: "Open the member page matching the caller's requested task, without ending the voice call or submitting anything.", parameters: [{ name: "destination", type: "string", description: "membership_apply, membership_renewal, membership_choose, support_form, my_requests, assistant" }], required: ["destination"], fn: (...args: unknown[]) => {
            if (current !== generation.current) return { ok: false, reason: "Call ended" };
            const details = args[args.length-1] as { payload?: string };
            return formsRef.current.navigate(JSON.parse(details?.payload || "{}").destination);
          } },
          { function_name: "get_current_form", description: "Read the currently visible editable form. Never navigate or submit.", fn: () => current === generation.current ? formsRef.current.snapshot() || { available: false } : { available: false } },
          { function_name: "fill_form_field", description: "Fill one visible form field after the caller supplies its value. Never submit.", parameters: [{ name: "form_id", type: "string", description: "ID returned by get_current_form" }, { name: "field", type: "string", description: "Editable field key" }, { name: "value", type: "string", description: "Value supplied by the caller" }], required: ["form_id", "field", "value"], fn: (...args: unknown[]) => {
            if (current !== generation.current) return { ok: false, reason: "Call ended" };
            const call = args[args.length-1] as { payload?: string };
            const input = JSON.parse(call?.payload || "{}");
            return formsRef.current.fill(input.form_id, { [input.field]: input.value });
          } },
        ],
        callToken: config.transport === "server_proxy" ? undefined : async () => {
          if (current !== generation.current) throw new Error("Call cancelled");
          const result = await api<{ callToken: string }>("voice/call-token", { method: "POST" });
          if (current !== generation.current) throw new Error("Call cancelled");
          return result.callToken;
        },
      });
      await starting.current;
      starting.current = null;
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
              : voiceError(e),
      );
    }
  }, [live, configured, stop, releaseLegacy]);
  useEffect(() => {
    if (configured && !autoStarted.current) {
      autoStarted.current = true;
      void start();
    }
  }, [configured, start]);
  return (
    <section className="member-voice-toolbar" aria-label="المساعد الصوتي داخل الصفحة">
      <div className="voice-toolbar-heading">
        <Icon name="mic" size={23} />
        <div><strong>{forms.activeLabel ? `نعبّئ معًا: ${forms.activeLabel}` : "تحدّث مع وشقالوا هنا"}</strong><span role="status">{labels[phase]}{live ? ` · ${String(Math.floor(elapsed / 60)).padStart(2,"0")}:${String(elapsed % 60).padStart(2,"0")}` : ""}</span></div>
        <button type="button" className="cxa-text-button" onClick={onClose} aria-label="إغلاق المساعد الصوتي">إغلاق ×</button>
      </div>
      {forms.activeLabel && <p>قل بياناتك لتظهر في النموذج أمامك، ثم راجعها قبل الإرسال.</p>}
      {error && <Notice error>{error}</Notice>}
      {configured === false && !error && <Notice>خدمة الصوت غير مهيأة حاليًا.</Notice>}
      <div className="voice-toolbar-controls">
        {!live && phase !== "idle" ? <button type="button" className="cxa-button primary" onClick={() => { if (configured === false) { autoStarted.current = false; setConfigured(null); setError(""); setConfigAttempt(n => n + 1); } else void start(); }}><Icon name="phone" size={18} />إعادة الاتصال</button> : live ? <>
          <button type="button" className="cxa-button quiet" disabled={phase === "connecting"} onClick={() => { if (paused.current) {
            paused.current = false;
            setStartedAt(Date.now());
            agent.current?.resume();
            setPhase("listening");
          } else {
            paused.current = true;
            if (startedAt !== null) activeMilliseconds.current += Date.now() - startedAt;
            setElapsed(Math.floor(activeMilliseconds.current / 1000));
            setStartedAt(null);
            agent.current?.pause();
            setPhase("paused");
          } }}>{phase === "paused" ? "استئناف" : "إيقاف مؤقت"}</button>
          <button type="button" className="cxa-button voice-end-call" onClick={stop}>إنهاء المكالمة</button>
        </> : <p role="status">جارٍ تجهيز الاتصال…</p>}
        <small>يبدأ الميكروفون بعد موافقتك · همسة{demo ? " · بيانات تجريبية" : ""}</small>
      </div>
      {forms.lastUpdate && <p className="voice-form-update" role="status">تمت تعبئة: {forms.lastUpdate.label}</p>}
      <VoiceTranscript lines={lines} connecting={phase === "connecting" || phase === "idle"} />
    </section>
  );
}
