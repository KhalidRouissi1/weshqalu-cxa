import type { VoiceFormSnapshot } from "./voice-form";
export const voiceDestinations = ["membership_apply", "membership_renewal", "membership_choose", "support_form", "my_requests", "assistant"] as const;
export type VoiceDestination = (typeof voiceDestinations)[number];
export function voiceDestination(value: unknown): VoiceDestination | null {
  return typeof value === "string" && (voiceDestinations as readonly string[]).includes(value) ? value as VoiceDestination : null;
}
export function destinationForm(destination: VoiceDestination): "membership" | "support" | null {
  return destination === "membership_apply" || destination === "membership_renewal" ? "membership" : destination === "support_form" ? "support" : null;
}

/** A conservative page fallback for clear spoken tasks, never for form submission. */
export function voiceTaskIntent(text: string, formOpen = false, focusedField?: string | null): VoiceDestination | null {
  const value = text.toLowerCase().normalize("NFKC").replace(/[\u064B-\u065F\u0670]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").trim();
  if (/(?:لا اريد|لا ابي|لا ابغي|لا تفتح|لا تسجل|لا تقدم|ما ابي|don't|do not|not now|cancel)/.test(value)) return null;
  const open = /افتح|ودني|خذني|انتقل|ادخلني|وريني|open|take me|show me|switch to/.test(value);
  if (!open && /^(?:ما هي|ما انواع|ما الفرق|وش|شو|كم|كيف|اشرح|هل|what|which|how|explain|tell me)(?:\s|[؟?،,.]|$)/.test(value)) return null;
  const wants = open || /اريد|ابغي|ابغا|ابي|اود|نبي|نحب|بدي|عايز|عاوز|ودي|جهز|سجلني|جدد|i want|i would like|i'd like|please|can you|could you|sign (?:me )?up|help me/.test(value);
  // A dictated issue may itself mention renewal or registration. Preserve it.
  if (formOpen && focusedField === "text" && !open && !/بدل|غير النموذج|switch|instead/.test(value)) return null;
  const explicitTask = /(?:اريد|ابغي|ابغا|ابي|اود|نبي|نحب|بدي|عايز|عاوز|ودي|جهز).*(?:تقديم|اقدم|اسجل|نسجل|نتسجل|طلب عضوي|نموذج|تجديد|اجدد|شكوي|شكوى|اقتراح|ملاحظه|ملاحظة)|سجلني|جدد عضويتي|(?:i want|i would like|i'd like|please|can you|could you).*(?:apply|register|sign (?:me )?up|renew|report|complaint|suggestion|feedback|form)|renew my membership/.test(value);
  if (formOpen && !open && !explicitTask) return null;
  const report = /ابلغ|تسجيل|اسجل|تقديم|اقدم|report|file|submit/.test(value);
  const support = /شكوي|شكوى|اقتراح|ملاحظه|ملاحظة|complaint|suggestion|feedback/.test(value) || ((open || report) && /مشكله|مشكلة|problem|issue/.test(value));
  if ((wants && support) || (!formOpen && /عندي (?:مشكله|مشكلة|اقتراح|ملاحظه|ملاحظة)|i have (?:an? )?(?:issue|problem)/.test(value))) return "support_form";
  if (wants && /طلباتي|متابعه طلبي|متابعة طلبي|تتبع طلبي|my requests|my applications|track my/.test(value)) return "my_requests";
  if (open && /انواع العضوي|اختيار العضوي|خيارات العضوي|membership (?:types|options)/.test(value)) return "membership_choose";
  if (wants && /تجديد|اجدد|جدد|renew/.test(value)) return "membership_renewal";
  if (wants && /تقديم|اقدم|اسجل|نسجل|نتسجل|تسجيل|سجلني|طلب عضوي|apply|register|sign (?:me )?up|membership application|membership form|application form|نموذج.*عضوي/.test(value)) return "membership_apply";
  if (open && /المساعد|المحادثه|المحادثة|assistant|chat/.test(value)) return "assistant";
  return null;
}


export function voiceFormMatchesDestination(form: Pick<VoiceFormSnapshot, "formType" | "values"> | null, destination: VoiceDestination): boolean {
  const expected = destinationForm(destination);
  if (!expected) return true;
  if (!form || form.formType !== expected) return false;
  if (destination === "membership_apply") return form.values.kind === "new";
  if (destination === "membership_renewal") return form.values.kind === "renewal";
  return true;
}
