import { Analysis, Stage, Topic } from "./types";

export function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي");
}
const patterns: Record<Topic, RegExp> = {
  membership_clarity:
    /انواع|نوع العضوي|الفرق|فئات|رسوم|سعر|متطلبات|شروط|عضويه الطالب|عضوية الطالب|المؤسسيه|المؤسسية|المهنيه|المهنية|membership types|difference|fees/,
  activation:
    /تفعيل|تتفعل|يفعل|تفعيلها|حاله الطلب|حالة الطلب|طلب العضوي|activation|activate|pending/,
  renewal: /تجديد|انتهت|انتهاء|renew|expir/,
  events: /فعالي|ورشه|ورشة|مؤتمر|لقاء|event|workshop|conference/,
  services: /مزايا|ميز[هة]|خدمات|خدمه|خدمة|benefit|service/,
  support: /دعم|تواصل|يرد|ردوا|استجاب|support|contact|reply/,
  other: /$^/,
};
export function analyzeRules(text: string): Analysis {
  const value = normalize(text);
  const found = (Object.keys(patterns) as Topic[]).filter((t) =>
    patterns[t].test(value),
  );
  const selected: Topic[] = found.length ? found : ["other"];
  let stage: Stage = "usage";
  if (selected.includes("membership_clarity")) stage = "discovery";
  if (/تسجيل|سجلت|register|registration/.test(value)) stage = "registration";
  if (selected.includes("activation")) stage = "activation";
  if (selected.includes("renewal")) stage = "renewal";
  const negative =
    /تاخر|تأخر|لم |ما عرفت|لا اعرف|لا تعمل|سيئ|مشكله|مشكلة|صعب|استياء|غير واضح|تتعطل|لم اجد|waiting|delay|bad|confus|cannot|can't|not working/.test(
      value,
    );
  const positive = /شكرا|شكرًا|ممتاز|رائع|سعيد|thank|great|excellent/.test(
    value,
  );
  const suggestion = /اقترح|اقتراح|اتمني|نقترح|suggest|recommend/.test(value);
  return {
    topics: selected,
    stage,
    kind: suggestion
      ? "suggestion"
      : negative
        ? "complaint"
        : positive
          ? "praise"
          : "inquiry",
    sentiment: negative ? "negative" : positive ? "positive" : "neutral",
    priority: /عاجل|متوقف|لا استطيع|urgent|blocked/.test(value)
      ? "high"
      : suggestion || positive
        ? "low"
        : "normal",
    summary: text.length > 180 ? `${text.slice(0, 177)}…` : text,
    method: "rules",
    needsReview: selected.includes("other"),
  };
}
