"use client";
import React, { useEffect, useRef } from "react";
import type { VoiceLine } from "../../services/cxa/voice-transcript";

export default function VoiceTranscript({ lines, connecting }: { lines: VoiceLine[]; connecting: boolean }) {
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Scroll this transcript only; keep the member's form and page in place.
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [lines]);
  return <section className="voice-toolbar-transcript" aria-label="نص الحديث">
    <h2>المحادثة الصوتية</h2>
    <div ref={log} role="log" aria-label="نص المكالمة الصوتية" aria-live="polite" aria-relevant="additions text">
      {lines.length ? lines.map((line, i) => <p className={`voice-line voice-line-${line.speaker}`} key={i}><strong>{line.speaker === "member" ? "أنت" : "وشقالوا"}</strong><span dir="auto">{line.text}</span></p>) : <p className="voice-transcript-empty">{connecting ? "لحظات، نتصل بالمساعد…" : "ابدأ الكلام، وسيظهر حديثكما هنا."}</p>}
    </div>
  </section>;
}
