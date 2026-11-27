export type VoiceField = {
  key: string;
  label: string;
  type: "text" | "email" | "tel" | "select";
  maxLength?: number;
  options?: { value: string; label: string; aliases?: string[] }[];
};
export type VoiceFormSnapshot = { id: string; label: string; formType: "membership" | "support"; fields: VoiceField[]; values: Record<string, string> };
const digits = (text: string) => text.replace(/[٠-٩۰-۹]/g, c => String("٠١٢٣٤٥٦٧٨٩".indexOf(c) >= 0 ? "٠١٢٣٤٥٦٧٨٩".indexOf(c) : "۰۱۲۳۴۵۶۷۸۹".indexOf(c)));
export function voiceFieldValue(field: VoiceField, raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  let value = raw.trim().replace(/[،,؛;.!؟?]+$/, "").trim();
  // Normalize every input path, including direct page-tool updates, before it reaches React state.
  const introductions: Record<string,string> = {
    fullName: "(?:(?:أنا|انا)\\s+)?(?:اسمي|اسمى|الاسم(?:\\s+الكامل)?(?:\\s+هو)?)|(?:my\\s+)?(?:full\\s+)?name(?:\\s+is)?|i(?:['’]m|\\s+am)",
    text: "(?:my\\s+)?(?:issue|problem|feedback)(?:\\s+is)?|(?:مشكلتي|المشكلة|ملاحظتي|الملاحظة)(?:\\s+هي)?|وصف\\s+الملاحظة",
  };
  if (introductions[field.key]) {
    const prefix = introductions[field.key];
    if (new RegExp(`^(?:${prefix})[\\s:：،,.-]*$`, "i").test(value)) return null;
    value = value.replace(new RegExp(`^(?:${prefix})[\\s:：،,.-]+`, "i"), "").trim();
    // Do not show an incomplete streaming introduction as a field value.
    if (/^(?:my|my full|my name|my full name|i|i am|i'm|انا|أنا)$/i.test(value)) return null;
  }
  if (!value || value.length > (field.maxLength || 120)) return null;
  if (field.type === "select") {
    const normalized = value.toLowerCase();
    const option = field.options?.find(o => [o.value, o.label, ...(o.aliases || [])].some(a => a.toLowerCase() === normalized));
    return option?.value || null;
  }
  if (field.type === "email") {
    value = digits(value).toLowerCase().replace(/\b(?:at)\b|آت|ات ساين|علامة آت/gi, "@").replace(/\b(?:dot|point)\b|دوت|نقطة/gi, ".").replace(/\s+/g, "");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return null;
  }
  if (field.type === "tel") {
    value = digits(value).replace(/[^\d+]/g, "");
    if (!/^\+?\d{8,15}$/.test(value)) return null;
  }
  return value;
}
const labels: Record<string, string> = {
  fullName: "my (?:full )?name is|(?:full )?name(?: is)?|اسمي|اسمى|الاسم(?: الكامل)?(?: هو)?",
  email: "my email(?: address)?(?: is)?|email(?: address)?(?: is)?|بريدي(?: الإلكتروني| الالكتروني)?(?: هو)?|البريد(?: الإلكتروني| الالكتروني)?(?: هو)?|ايميلي|إيميلي|ايميل(?:ي)?",
  phone: "my (?:phone|mobile)(?: number)?(?: is)?|(?:phone|mobile)(?: number)?(?: is)?|رقم(?:ي| جوالي| هاتفي| التواصل)(?: هو)?|جوالي",
  membershipNumber: "my membership number(?: is)?|membership number(?: is)?|رقم العضوية(?: هو)?",
  text: "my (?:issue|problem|feedback)(?: is)?|(?:issue|problem|feedback)(?: is)?|مشكلتي(?: هي)?|المشكلة(?: هي)?|ملاحظتي(?: هي)?|وصف الملاحظة",
  city: "my city(?: is)?|city(?: is)?|مدينتي|المدينة(?: هي)?",
  district: "district(?: is)?|region(?: is)?|المنطقة(?: هي)?|المحافظة(?: هي)?",
  neighborhood: "neighbou?rhood(?: is)?|الحي(?: هو)?",
  service: "service(?: is)?|الخدمة(?: هي)?",
  plan: "membership (?:type|plan)(?: is)?|نوع العضوية(?: هو)?|عضويتي",
  kind: "application type(?: is)?|نوع الطلب(?: هو)?",
};
export function fieldAskedAbout(text: string, fields: VoiceField[]): string | null {
  if (!/[?؟]|\b(?:what|which|please|tell|could)\b|(?:^|\s)(?:ما|وش|اذكر|قل|أعطني|اعطني|اختر|هل|كم)(?:\s|$)/i.test(text)) return null;
  const mentions = fields.flatMap(field => {
    const extra = ({ fullName: "اسمك", email: "بريدك|ايميلك|إيميلك", phone: "جوالك|رقمك" } as Record<string,string>)[field.key] || field.label;
    return [...text.matchAll(new RegExp(`${labels[field.key] || field.label}|${extra}`, "ig"))].map(match => ({ key: field.key, at: match.index! }));
  }).sort((a,b) => a.at-b.at);
  return mentions.at(-1)?.key || null;
}
export function extractVoiceFields(text: string, fields: VoiceField[], focusedKey?: string | null): Record<string, string> {
  const updates: Record<string, string> = {};
  // Explicit labels win over the focused field, including several fields in one utterance.
  const patterns = fields.filter(f => labels[f.key]).map(f => ({ field: f, regex: new RegExp(`(?:^|[\\s،,;؛])(?:و)?(?:${labels[f.key]})\\s*[:：]?\\s*`, "ig") }));
  const markers = patterns.flatMap(({ field, regex }) => [...text.matchAll(regex)].map(m => ({ field, start: m.index!, end: m.index! + m[0].length }))).sort((a,b) => a.start-b.start);
  for (let i=0; i<markers.length; i++) {
    const marker = markers[i];
    const raw = text.slice(marker.end, markers[i+1]?.start ?? text.length).replace(/\s*(?:and|و)\s*$/i, "");
    const value = voiceFieldValue(marker.field, raw);
    if (value !== null) updates[marker.field.key] = value;
  }
  const email = fields.find(f => f.type === "email");
  const emailMatch = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  if (email && emailMatch) updates[email.key] = emailMatch[0].toLowerCase();
  const question = /[?؟]$|\b(?:what|which|how|explain)\b|(?:^|\s)(?:وش|ايش|إيش|ما هي|ما هو|ماهي|ماهو|كيف|هل|اشرح)(?:\s|$)/i.test(text);
  if (!question && !Object.keys(updates).length && focusedKey && !markers.length && !/^(?:نعم|لا|تمام|شكرا|شكراً|yes|no|okay|ok|thank you|submit|send|إرسال|ارسل|أرسل)[.!؟?\s]*$/i.test(text)) {
    const field = fields.find(f => f.key === focusedKey);
    const value = field && voiceFieldValue(field, text);
    if (field && value != null && !(field.key === "fullName" && /[?؟]$/.test(text))) updates[field.key] = value;
  }
  return updates;
}
export const membershipVoiceFields: VoiceField[] = [
  { key: "fullName", label: "الاسم الكامل", type: "text" },
  { key: "email", label: "البريد الإلكتروني", type: "email", maxLength: 254 },
  { key: "plan", label: "نوع العضوية", type: "select", options: [
    { value: "student", label: "عضوية الطالب", aliases: ["student", "طالب", "أنا طالب", "i am a student", "i'm a student"] },
    { value: "professional", label: "العضوية المهنية", aliases: ["professional", "مهني", "مهنية"] },
    { value: "organization", label: "العضوية المؤسسية", aliases: ["organization", "organisation", "مؤسسية", "جهة", "شركة"] },
  ] },
  { key: "kind", label: "نوع الطلب", type: "select", options: [{ value: "new", label: "طلب جديد", aliases: ["new", "جديد"] }, { value: "renewal", label: "تجديد العضوية", aliases: ["renewal", "renew", "تجديد"] }] },
  { key: "membershipNumber", label: "رقم العضوية", type: "text" },
];
export const supportVoiceFields: VoiceField[] = [
  { key: "service", label: "الخدمة", type: "select", options: [{value:"membership",label:"العضوية",aliases:["membership"]},{value:"events",label:"الفعاليات",aliases:["events"]},{value:"services",label:"الخدمات والمزايا",aliases:["services"]},{value:"support",label:"الدعم",aliases:["support"]}] },
  { key: "fullName", label: "الاسم الكامل", type: "text" },
  { key: "phone", label: "رقم التواصل", type: "tel", maxLength: 30 },
  { key: "text", label: "وصف الملاحظة", type: "text", maxLength: 8000 },
  { key: "city", label: "المدينة", type: "text" },
  { key: "district", label: "المنطقة", type: "text" },
  { key: "neighborhood", label: "الحي", type: "text" },
];
