import { Answer, State } from "./types";
import { normalize } from "./analysis";

export const membershipPlans = {
  student: { name: "عضوية الطالب", fee: 100, audience: "للطلاب بإثبات قيد دراسي ساري", requirement: "إثبات القيد الدراسي" },
  professional: { name: "العضوية المهنية", fee: 500, audience: "للممارسين والمهتمين بتجربة العميل", requirement: "مستند تعريفي تجريبي" },
  organization: { name: "العضوية المؤسسية", fee: 5000, audience: "للجهات، وتشمل حتى ٥ منسوبين", requirement: "مستند تعريفي بالجهة تجريبي" },
} as const;
export type Plan = keyof typeof membershipPlans;
export const applicationStatuses = {
  received: "مستلم", reviewing: "قيد المراجعة", missing_documents: "مستندات ناقصة",
  approved: "مقبول - بانتظار السداد", rejected: "مرفوض", active: "عضوية مفعّلة",
} as const;
export type ApplicationStatus = keyof typeof applicationStatuses;
export const applicationTransitions: Record<ApplicationStatus, ApplicationStatus[]> = {
  received: ["reviewing"], reviewing: ["missing_documents", "approved", "rejected"],
  missing_documents: ["reviewing"], approved: ["active"], rejected: [], active: [],
};
export type MembershipApplication = {
  memberId?: string;
  id: string; reference: string; fullName: string; email: string; plan: Plan;
  kind: "new" | "renewal"; membershipNumber: string | null;
  document: { name: string; type: string; data: string }; demo: boolean;
  status: ApplicationStatus; note: string; createdAt: string; updatedAt: string;
  activatedAt: string | null; expiresAt: string | null; issuedMembershipNumber: string | null;
  history: { status: ApplicationStatus; note: string; at: string }[];
};
export type QuestionLog = {
  id: string; memberId: string; demo: boolean; text: string; group: string;
  answer: Answer; createdAt: string; helpful: boolean | null;
};
export type FormStart = { id: string; demo: boolean; memberId: string; submitted: boolean; createdAt: string };
export function questionGroup(text: string, topic: string) {
  const value = normalize(text);
  if (/استرد|استرج|refund/.test(value)) return "الاسترداد";
  if (/رسوم|سعر|تكلف|fees|price/.test(value)) return "رسوم العضوية";
  if (/متطلب|مستند|شروط|requirement/.test(value)) return "متطلبات العضوية";
  if (/تجديد|renew/.test(value)) return "تجديد العضوية";
  if (/تفعيل|حاله|حالة|وين.*طلب|status/.test(value)) return "حالة الطلب والتفعيل";
  return topic === "other" ? value.replace(/[؟?!.,،]/g, "").trim() : topic;
}
export function improvementReport(state: State) {
  const questions = state.questions;
  const groups = new Map<string, { label: string; count: number; gaps: number; unclear: number; examples: string[] }>();
  for (const q of questions) {
    const row = groups.get(q.group) || { label: q.group, count: 0, gaps: 0, unclear: 0, examples: [] };
    row.count++; row.gaps += Number(q.answer.handoff); row.unclear += Number(q.helpful === false);
    if (!row.examples.includes(q.text) && row.examples.length < 3) row.examples.push(q.text);
    groups.set(q.group, row);
  }
  const rated = questions.filter(q => q.helpful !== null);
  return {
    total: questions.length, answered: questions.filter(q => !q.answer.handoff && q.answer.citations.length).length,
    rated: rated.length, helpful: rated.filter(q => q.helpful).length,
    started: state.formStarts.length, submitted: state.formStarts.filter(f => f.submitted).length,
    groups: [...groups.values()].sort((a, b) => b.count - a.count),
    gaps: questions.filter(q => q.answer.handoff).slice(-30).reverse(),
    unclear: questions.filter(q => q.helpful === false).slice(-30).reverse(),
  };
}
export type ImprovementReport = ReturnType<typeof improvementReport>;
export function applicationSummary(record: MembershipApplication) {
  const { document, ...summary } = record;
  return { ...summary, document: { name: document.name, type: document.type } };
}
export type ApplicationSummary = ReturnType<typeof applicationSummary>;
