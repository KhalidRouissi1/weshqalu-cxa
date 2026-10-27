'use client';

import React, { FormEvent, useRef, useState } from 'react';
import { HamsaVoiceService } from '@/services/hamsaVoiceService';
import { trackComplaint } from '@/services/apiService';
import { TrackedComplaint } from '@/types';
import {
  statusDescriptions,
  statusLabels,
  statusOrder,
  authorityLabels,
  categoryLabels,
  formatDateTime,
} from '@/lib/design';
import MasarRail from '@/components/MasarRail';

interface ClientViewProps {
  onSubmission: (data: any) => Promise<any>;
}

type Door = 'report' | 'voice' | 'track';

const doors: Array<{ value: Door; label: string; hint: string }> = [
  { value: 'report', label: 'بلاغ جديد', hint: 'اكتب التفاصيل' },
  { value: 'voice', label: 'بلاغ صوتي', hint: 'تحدّث مع المساعد' },
  { value: 'track', label: 'متابعة بلاغ', hint: 'أين وصل بلاغك' },
];

/** A diamond bullet — the same mark the rail uses where the weave's threads cross. */
const Diamond: React.FC<{ className?: string }> = ({ className = '' }) => (
  <span className={`inline-block w-1.5 h-1.5 rotate-45 flex-shrink-0 ${className}`} />
);

const ClientView: React.FC<ClientViewProps> = ({ onSubmission }) => {
  const [activeDoor, setActiveDoor] = useState<Door>('report');
  const [text, setText] = useState('');
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [submitting, setSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState('');
  const [trackingCode, setTrackingCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [form, setForm] = useState({ full_name: '', phone_number: '', district: '', neighborhood: '', complaint: '' });
  const [trackingForm, setTrackingForm] = useState({ code: '', phoneLast4: '' });
  const [trackedComplaint, setTrackedComplaint] = useState<TrackedComplaint | null>(null);
  const [trackingError, setTrackingError] = useState('');
  const [trackingLoading, setTrackingLoading] = useState(false);

  const [isCallActive, setIsCallActive] = useState(false);
  const [isCallConnecting, setIsCallConnecting] = useState(false);
  const voiceServiceRef = useRef<HamsaVoiceService | null>(null);

  const handleMicClick = async () => {
    if (isCallActive) {
      voiceServiceRef.current?.endCall();
      setIsCallActive(false);
      return;
    }

    try {
      await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      alert('المتصفح يحتاج إذن الميكروفون لبدء المكالمة. اسمح بالوصول ثم أعد المحاولة.');
      return;
    }

    setIsCallConnecting(true);
    try {
      const voiceService = new HamsaVoiceService({
        onCallStarted: () => {
          setIsCallActive(true);
          setIsCallConnecting(false);
          setText('');
        },
        onCallEnded: () => {
          setIsCallActive(false);
          setIsCallConnecting(false);
          setStatus('success');
        },
        onTranscription: (transcriptText: string) => {
          setText((previous) => {
            const lines = previous ? previous.split('\n').filter(Boolean) : [];
            const last = lines[lines.length - 1] || '';
            const lastContent = last.startsWith('المستخدم') ? last.replace(/^المستخدم: ?/, '') : '';
            if (lastContent && transcriptText.startsWith(lastContent)) {
              lines[lines.length - 1] = `المستخدم: ${transcriptText}`;
            } else {
              lines.push(`المستخدم: ${transcriptText}`);
            }
            return lines.join('\n');
          });
        },
        onAgentAnswer: (answerText: string) => {
          setText((previous) => {
            const lines = previous ? previous.split('\n').filter(Boolean) : [];
            const last = lines[lines.length - 1] || '';
            const lastContent = last.startsWith('المساعد') ? last.replace(/^المساعد: ?/, '') : '';
            if (lastContent && answerText.startsWith(lastContent)) {
              lines[lines.length - 1] = `المساعد: ${answerText}`;
            } else {
              lines.push(`المساعد: ${answerText}`);
            }
            return lines.join('\n');
          });
        },
        onError: () => {
          setStatus('error');
          setIsCallActive(false);
          setIsCallConnecting(false);
        },
      });
      voiceServiceRef.current = voiceService;
      await voiceService.startCall();
    } catch {
      setStatus('error');
      setIsCallConnecting(false);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmissionError('');
    setSubmitting(true);
    try {
      const call = await onSubmission({
        full_name: form.full_name,
        phone_number: form.phone_number,
        district: form.district,
        neighborhood: form.neighborhood,
        reason_of_call: form.complaint,
        transcript: form.complaint,
      });
      setTrackingCode(call.tracking_code);
      setTrackingForm({ code: call.tracking_code, phoneLast4: form.phone_number.replace(/\D/g, '').slice(-4) });
      setForm({ full_name: '', phone_number: '', district: '', neighborhood: '', complaint: '' });
      setStatus('success');
    } catch (error) {
      setSubmissionError(error instanceof Error ? error.message : 'لم يُرسل البلاغ. أعد المحاولة.');
      setStatus('error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrack = async (event: FormEvent) => {
    event.preventDefault();
    setTrackingError('');
    setTrackedComplaint(null);
    setTrackingLoading(true);
    try {
      setTrackedComplaint(await trackComplaint(trackingForm.code.trim(), trackingForm.phoneLast4.trim()));
    } catch (error) {
      setTrackingError(error instanceof Error ? error.message : 'لم يُعرَض البلاغ. تأكّد من رقم التتبع وآخر أربعة أرقام.');
    } finally {
      setTrackingLoading(false);
    }
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(trackingCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const transcriptLines = text.split('\n').filter(Boolean);

  return (
    <div dir="rtl">
      {/* ---------------------------------------------------------------
          Hero. The thesis: one report, one visible path. The Masar rail
          draws itself in across the slab once on load.
          --------------------------------------------------------------- */}
      <section className="relative bg-basalt text-paper-lift overflow-hidden">
        <div className="absolute inset-0 text-saudi-lift opacity-[0.06] weave" aria-hidden />
        <div
          className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-basalt to-transparent"
          aria-hidden
        />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-28 sm:pt-16 sm:pb-32">
          <p className="eyebrow text-saudi-lift">برمجان المدينه · بلاغات المواطنين</p>
          <h1 className="font-kufi text-4xl sm:text-6xl leading-[1.15] mt-4 max-w-2xl">
            بلاغ واحد.
            <br />
            <span className="text-saudi-lift">مسار واضح.</span>
          </h1>
          <p className="mt-5 max-w-xl text-paper-lift/70 leading-relaxed text-base sm:text-lg font-light">
            اكتب بلاغك أو تحدّث به صوتًا. نحلّله، نوجّهه إلى الجهة المختصة، ونعطيك رقم تتبع
            تشاهد به كل خطوة حتى الإغلاق.
          </p>

          {/* Full width on purpose: the rail bridges the empty left of the slab
              and anchors a composition the right-aligned text alone can't. */}
          <div className="mt-10 sm:mt-12">
            <p className="eyebrow text-paper-lift/40 mb-5">الخطوات الست التي يمر بها كل بلاغ</p>
            <MasarRail activeIndex={-1} tone="dark" diagram animate />
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------
          Three doors into the same pipeline — alternatives, not steps,
          so they carry no ordinals.
          --------------------------------------------------------------- */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 -mt-24 relative z-10 pb-16">
        <div className="panel shadow-lifted overflow-hidden">
          <div className="grid grid-cols-3 border-b border-line" role="tablist" aria-label="طريقة تقديم البلاغ">
            {doors.map((door) => {
              const active = activeDoor === door.value;
              return (
                <button
                  key={door.value}
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveDoor(door.value)}
                  className={`relative px-3 py-4 text-center transition-colors ${
                    active ? 'bg-paper-lift' : 'bg-paper/60 hover:bg-paper-lift'
                  }`}
                >
                  <span
                    className={`block text-sm sm:text-base ${active ? 'text-ink font-medium' : 'text-ink-muted'}`}
                  >
                    {door.label}
                  </span>
                  <span className="hidden sm:block text-xs text-ink-faint mt-0.5">{door.hint}</span>
                  <span
                    className={`absolute bottom-0 inset-x-0 h-[2px] transition-colors ${
                      active ? 'bg-saudi' : 'bg-transparent'
                    }`}
                    aria-hidden
                  />
                </button>
              );
            })}
          </div>

          <div className="p-5 sm:p-9">
            {/* ---------------- New report ---------------- */}
            {activeDoor === 'report' && (
              <form onSubmit={handleSubmit} className="space-y-6">
                <div>
                  <h2 className="text-xl">تفاصيل البلاغ</h2>
                  <p className="text-sm text-ink-muted mt-1.5 leading-relaxed">
                    نحدّد الفئة والأولوية والجهة المختصة تلقائيًا من وصفك.
                  </p>
                </div>

                <div className="grid md:grid-cols-2 gap-4 sm:gap-5">
                  <div>
                    <label htmlFor="full_name" className="field-label">الاسم الكامل</label>
                    <input
                      id="full_name"
                      required
                      minLength={2}
                      maxLength={120}
                      value={form.full_name}
                      onChange={(event) => setForm({ ...form, full_name: event.target.value })}
                      className="field"
                      placeholder="الاسم كما في الهوية"
                    />
                  </div>
                  <div>
                    <label htmlFor="phone_number" className="field-label">رقم الجوال</label>
                    <input
                      id="phone_number"
                      required
                      dir="ltr"
                      inputMode="tel"
                      value={form.phone_number}
                      onChange={(event) => setForm({ ...form, phone_number: event.target.value })}
                      className="field font-mono text-right"
                      placeholder="05XXXXXXXX"
                    />
                    <p className="text-xs text-ink-faint mt-1.5">يربط رقم التتبع بك، ويُستخدم للمتابعة.</p>
                  </div>
                  <div>
                    <label htmlFor="district" className="field-label">المدينة أو المحافظة</label>
                    <input
                      id="district"
                      required
                      maxLength={120}
                      value={form.district}
                      onChange={(event) => setForm({ ...form, district: event.target.value })}
                      className="field"
                      placeholder="اسم المدينة أو المحافظة"
                    />
                  </div>
                  <div>
                    <label htmlFor="neighborhood" className="field-label">
                      الحي <span className="text-ink-faint font-light">— اختياري</span>
                    </label>
                    <input
                      id="neighborhood"
                      maxLength={120}
                      value={form.neighborhood}
                      onChange={(event) => setForm({ ...form, neighborhood: event.target.value })}
                      className="field"
                      placeholder="اسم الحي"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="complaint" className="field-label">وصف المشكلة</label>
                  <textarea
                    id="complaint"
                    required
                    minLength={10}
                    maxLength={8000}
                    rows={6}
                    value={form.complaint}
                    onChange={(event) => setForm({ ...form, complaint: event.target.value })}
                    className="field resize-y leading-relaxed"
                    placeholder="ما المشكلة، وأين بالتحديد، ومتى بدأت؟"
                  />
                  <p className="text-xs text-ink-faint mt-1.5">
                    الموقع والوقت يختصران على الجهة المختصة وقت الوصول.
                  </p>
                </div>

                {submissionError && (
                  <p className="border-r-2 border-r-sandstone bg-sandstone-wash px-4 py-3 text-sm text-sandstone rounded">
                    {submissionError}
                  </p>
                )}

                {/* The receipt. The most important object a citizen leaves with. */}
                {trackingCode && (
                  <div
                    className="rounded-lg border border-saudi/25 bg-saudi-wash overflow-hidden"
                    style={{ animation: 'rise 0.6s cubic-bezier(0.22, 1, 0.36, 1) both' }}
                  >
                    <div className="px-5 pt-5 pb-4 text-center">
                      <p className="eyebrow text-saudi">تم استلام البلاغ</p>
                      <p
                        dir="ltr"
                        className="font-mono text-2xl sm:text-3xl font-semibold text-saudi-deep mt-3 tracking-tight tabular"
                      >
                        {trackingCode}
                      </p>
                    </div>
                    <div className="border-t border-dashed border-saudi/25 px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-3">
                      <p className="text-xs text-saudi-deep/80 text-center sm:text-right">
                        احتفظ بالرقم — تحتاجه مع آخر أربعة أرقام من جوالك للمتابعة.
                      </p>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <button type="button" onClick={copyCode} className="btn btn-quiet py-2 px-3 text-xs">
                          {copied ? 'تم النسخ' : 'نسخ الرقم'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveDoor('track')}
                          className="btn btn-primary py-2 px-3 text-xs"
                        >
                          تابع البلاغ
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <button disabled={submitting} className="btn btn-primary w-full py-4">
                  {submitting ? 'جارٍ التحليل والتوجيه…' : 'أرسل البلاغ'}
                </button>
              </form>
            )}

            {/* ---------------- Voice report ---------------- */}
            {activeDoor === 'voice' && (
              <div className="min-h-[420px] flex flex-col items-center justify-center text-center py-4">
                <h2 className="text-xl">تحدّث، ونحن نكتب</h2>
                <p className="text-sm text-ink-muted mt-1.5 max-w-sm leading-relaxed">
                  يسألك المساعد عن التفاصيل الناقصة، ثم يرسل البلاغ للتحليل والتوجيه.
                </p>

                <button
                  type="button"
                  onClick={handleMicClick}
                  disabled={isCallConnecting}
                  aria-label={isCallActive ? 'إنهاء المكالمة' : 'بدء المكالمة'}
                  className={`relative mt-10 w-32 h-32 rounded-full grid place-items-center overflow-hidden transition-transform duration-300 ${
                    isCallActive ? 'bg-sandstone' : 'bg-basalt hover:scale-[1.03]'
                  } ${isCallConnecting ? 'opacity-70' : ''}`}
                >
                  <span className="absolute inset-0 text-saudi-lift opacity-[0.12] weave" aria-hidden />
                  {isCallActive ? (
                    <span className="relative flex items-end gap-[4px] h-8" aria-hidden>
                      {[0, 1, 2, 3, 4].map((index) => (
                        <span
                          key={index}
                          className="listen-bar h-full bg-paper-lift"
                          style={{ animationDelay: `${index * 110}ms` }}
                        />
                      ))}
                    </span>
                  ) : (
                    <svg className="relative w-11 h-11 text-paper-lift" fill="currentColor" viewBox="0 0 20 20" aria-hidden>
                      <path
                        fillRule="evenodd"
                        d="M7 4a3 3 0 016 0v4a3 3 0 11-6 0V4zm4 10.93A7.001 7.001 0 0017 8a1 1 0 10-2 0A5 5 0 015 8a1 1 0 00-2 0 7.001 7.001 0 006 6.93V17H6a1 1 0 100 2h8a1 1 0 100-2h-3v-2.07z"
                        clipRule="evenodd"
                      />
                    </svg>
                  )}
                </button>

                <p className="mt-7 text-sm">
                  {isCallConnecting ? (
                    <span className="text-ink-muted">جارٍ الاتصال…</span>
                  ) : isCallActive ? (
                    <span className="text-sandstone font-medium">المكالمة جارية — اضغط للإنهاء</span>
                  ) : (
                    <span className="text-ink-muted">اضغط لبدء المكالمة</span>
                  )}
                </p>

                {status === 'error' && !isCallActive && (
                  <p className="mt-4 text-sm text-sandstone">
                    انقطعت المكالمة. اضغط لبدء مكالمة جديدة، أو اكتب بلاغك من تبويب «بلاغ جديد».
                  </p>
                )}

                {/* Live transcript: proof the agent heard what you said. */}
                {transcriptLines.length > 0 && (
                  <div className="mt-8 w-full max-w-lg text-right">
                    <p className="eyebrow text-ink-faint mb-3">نص المحادثة</p>
                    <div className="panel bg-paper/70 p-4 max-h-56 overflow-y-auto scroll-slim space-y-2.5">
                      {transcriptLines.map((line, index) => {
                        const isAgent = line.startsWith('المساعد:');
                        return (
                          <p
                            key={index}
                            className={`text-sm leading-relaxed ${isAgent ? 'text-saudi' : 'text-ink'}`}
                          >
                            <span className="eyebrow text-ink-faint me-2">
                              {isAgent ? 'المساعد' : 'أنت'}
                            </span>
                            {line.replace(/^(المساعد|المستخدم):\s*/, '')}
                          </p>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ---------------- Track ---------------- */}
            {activeDoor === 'track' && (
              <div className="space-y-7">
                <div>
                  <h2 className="text-xl">متابعة بلاغ</h2>
                  <p className="text-sm text-ink-muted mt-1.5 leading-relaxed">
                    رقم التتبع وآخر أربعة أرقام من جوالك — هذا ما يفتح البلاغ لك وحدك.
                  </p>
                </div>

                <form onSubmit={handleTrack} className="grid md:grid-cols-[1fr_180px_auto] gap-4 items-end">
                  <div>
                    <label htmlFor="track_code" className="field-label">رقم التتبع</label>
                    <input
                      id="track_code"
                      required
                      dir="ltr"
                      value={trackingForm.code}
                      onChange={(event) => setTrackingForm({ ...trackingForm, code: event.target.value.toUpperCase() })}
                      className="field font-mono text-right"
                      placeholder="TBK-260820-ABC123"
                    />
                  </div>
                  <div>
                    <label htmlFor="track_phone" className="field-label">آخر 4 أرقام</label>
                    <input
                      id="track_phone"
                      required
                      dir="ltr"
                      inputMode="numeric"
                      pattern="\d{4}"
                      maxLength={4}
                      value={trackingForm.phoneLast4}
                      onChange={(event) =>
                        setTrackingForm({ ...trackingForm, phoneLast4: event.target.value.replace(/\D/g, '').slice(0, 4) })
                      }
                      className="field font-mono text-right tracking-[0.3em]"
                      placeholder="1234"
                    />
                  </div>
                  <button disabled={trackingLoading} className="btn btn-primary h-[46px] px-6">
                    {trackingLoading ? 'جارٍ البحث…' : 'اعرض الحالة'}
                  </button>
                </form>

                {trackingError && (
                  <p className="border-r-2 border-r-sandstone bg-sandstone-wash px-4 py-3 text-sm text-sandstone rounded">
                    {trackingError}
                  </p>
                )}

                {trackedComplaint && (
                  <div
                    className="rounded-lg border border-line overflow-hidden"
                    style={{ animation: 'rise 0.5s cubic-bezier(0.22, 1, 0.36, 1) both' }}
                  >
                    {/* Header: the record's identity */}
                    <div className="bg-basalt text-paper-lift px-5 py-4 relative overflow-hidden">
                      <div className="absolute inset-0 text-saudi-lift opacity-[0.07] weave" aria-hidden />
                      <div className="relative grid sm:grid-cols-3 gap-4">
                        <div>
                          <p className="eyebrow text-paper-lift/45">رقم البلاغ</p>
                          <p dir="ltr" className="font-mono text-base mt-1 tabular">{trackedComplaint.tracking_code}</p>
                        </div>
                        <div>
                          <p className="eyebrow text-paper-lift/45">الحالة</p>
                          <p className="text-base mt-1 text-saudi-lift">{statusLabels[trackedComplaint.status]}</p>
                        </div>
                        <div>
                          <p className="eyebrow text-paper-lift/45">الجهة المختصة</p>
                          <p className="text-sm mt-1.5 leading-snug">
                            {authorityLabels[trackedComplaint.authority] ?? trackedComplaint.authority}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Signature use #2: the rail, showing where this report stands. */}
                    <div className="px-5 py-7 border-b border-line bg-paper-lift">
                      <MasarRail
                        activeIndex={statusOrder.indexOf(trackedComplaint.status)}
                        animate
                      />
                      <p className="text-center text-xs text-ink-muted mt-6">
                        {statusDescriptions[trackedComplaint.status]}
                      </p>
                    </div>

                    <div className="p-5 bg-paper-lift">
                      <div className="flex flex-wrap items-center gap-2 mb-4">
                        <span className="pill bg-paper-sunk text-ink-muted">
                          {categoryLabels[trackedComplaint.category] ?? trackedComplaint.category}
                        </span>
                        {trackedComplaint.city && (
                          <span className="pill bg-paper-sunk text-ink-muted">{trackedComplaint.city}</span>
                        )}
                      </div>
                      <p className="text-[15px] leading-relaxed mb-6">{trackedComplaint.summary}</p>

                      <p className="eyebrow text-ink-faint mb-4">سجل الإجراءات</p>
                      <ol>
                        {trackedComplaint.history.map((event, index) => {
                          const isLast = index === trackedComplaint.history.length - 1;
                          return (
                            <li key={event.id} className="flex gap-3.5">
                              <div className="flex flex-col items-center pt-1">
                                <Diamond className="bg-saudi" />
                                {!isLast && <span className="w-px flex-1 bg-line" style={{ minHeight: 34 }} />}
                              </div>
                              <div className={isLast ? '' : 'pb-5'}>
                                <p className="text-sm font-medium">{statusLabels[event.status]}</p>
                                {event.note && (
                                  <p className="text-sm text-ink-muted mt-0.5 leading-relaxed">{event.note}</p>
                                )}
                                <p className="eyebrow text-ink-faint mt-1.5">
                                  {formatDateTime(event.created_at)}
                                </p>
                              </div>
                            </li>
                          );
                        })}
                      </ol>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Three facts, hairline-divided. No icons, no emoji — the diamond is enough. */}
        <div className="mt-12 grid sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-line border-t border-line pt-8">
          {[
            { title: 'المتابعة لك وحدك', body: 'رقم التتبع لا يفتح البلاغ إلا مع جوال مقدّمه.' },
            { title: 'توجيه فوري', body: 'تصنيف وأولوية وجهة مختصة تُحدَّد لحظة الإرسال.' },
            { title: 'برمجان المدينه', body: 'المدن والمحافظات في رؤية واحدة موحّدة.' },
          ].map((item) => (
            <div key={item.title} className="px-0 sm:px-6 py-4 sm:py-0 first:sm:pr-0 last:sm:pl-0">
              <p className="flex items-center gap-2 text-sm font-medium">
                <Diamond className="bg-saudi" />
                {item.title}
              </p>
              <p className="text-sm text-ink-muted mt-2 leading-relaxed">{item.body}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default ClientView;
