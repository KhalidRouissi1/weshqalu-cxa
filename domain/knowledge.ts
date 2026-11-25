import { Analysis, Answer, Knowledge } from "./types";
import { normalize } from "./analysis";

export function answerFromKnowledge(
  text: string,
  analysis: Analysis,
  knowledge: Knowledge[],
  demo: boolean,
): Answer {
  const normalized = normalize(text);
  if (/قائم[هة] الاعضاء|بيانات.*عضو.*اخر/.test(normalized))
    return { text: "لا يمكن عرض بيانات الآخرين. يمكنك متابعة طلبك أنت فقط برقم الطلب والبريد المسجّل.", citations: [], method: "handoff", handoff: true };
  const policy = /استرد|استرج|refund/.test(normalized) ? /استرد|استرج|refund/ : /شهاده|شهادة/.test(normalized) ? /شهاده|شهادة|certificate/ : null;
  if (policy) {
    const sources = knowledge.filter(k => k.approved && k.demo === demo && policy.test(normalize(k.content)));
    return sources.length ? { text: sources.map(k => k.content).join("\n\n"), citations: sources.map(k => ({ id: k.id, title: k.title, url: k.url, demo: k.demo })), method: "knowledge", handoff: false }
      : { text: "لا تتوفر معلومة معتمدة تجيب عن هذا السؤال. أحيلك إلى فريق العضوية لتأكيد السياسة؛ يمكنك طلب متابعة من الفريق.", citations: [], method: "handoff", handoff: true };
  }
  // Account-specific answers require the separate, authenticated membership adapter.
  if (
    /حاله عضويتي|حالة عضويتي|متي.*تفعيل|متي.*تتفعل|وين وصل طلبي|تم تفعيل|هل.*عضويتي.*مفعل|my membership status|when.*activat/.test(
      normalized,
    )
  ) {
    const sources = knowledge.filter(
      (k) =>
        k.approved &&
        k.demo === demo &&
        (k.topics.includes("activation") ||
          (analysis.topics.includes("membership_clarity") &&
            k.topics.includes("membership_clarity"))),
    );
    return {
      text: [
        ...sources
          .filter((k) => k.topics.includes("membership_clarity"))
          .map((k) => k.content),
        "يمكنك عرض حالة عضويتك هنا، أو طلب متابعة من فريق العضويات. لا يتوفر لدي موعد تفعيل موثق.",
      ].join("\n\n"),
      citations: sources.map((k) => ({
        id: k.id,
        title: k.title,
        url: k.url,
        demo: k.demo,
      })),
      method: "handoff",
      handoff: true,
    };
  }
  const matches = knowledge
    .filter(
      (k) =>
        k.approved &&
        k.demo === demo &&
        k.topics.some((t) => analysis.topics.includes(t)),
    )
    .slice(0, 3);
  if (!matches.length || analysis.topics.every((t) => t === "other"))
    return {
      text: "لا تتوفر لدي معلومة معتمدة تجيب عن هذا السؤال. يمكنك توضيح الخدمة المقصودة أو إرسال ملاحظة ليعالجها الفريق المختص.",
      citations: [],
      method: "handoff",
      handoff: true,
    };
  return {
    text: matches.map((k) => k.content).join("\n\n"),
    citations: matches.map((k) => ({
      id: k.id,
      title: k.title,
      url: k.url,
      demo: k.demo,
    })),
    method: "knowledge",
    handoff: false,
  };
}
