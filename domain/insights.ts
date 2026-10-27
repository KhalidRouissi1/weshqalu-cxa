import { randomUUID } from "node:crypto";
import { Feedback, Problem, State, Topic, topics } from "./types";

export const guidance: Record<
  Topic,
  { hypothesis: string; action: string; owner: string }
> = {
  membership_clarity: {
    hypothesis:
      "قد يكون شرح الفروق بين العضويات غير كافٍ؛ يلزم مراجعة المحتوى مع الأعضاء.",
    action:
      "إعداد مقارنة واضحة بين أنواع العضويات ومتطلباتها بعد اعتماد المعلومات من الجمعية.",
    owner: "فريق العضوية",
  },
  activation: {
    hypothesis:
      "قد تكون مراحل متابعة التفعيل غير واضحة، ولا يثبت تكرار السؤال وجود تأخير فعلي.",
    action: "توضيح مراحل تفعيل العضوية وطريقة متابعة الطلب في صفحة العضوية.",
    owner: "فريق العضوية",
  },
  renewal: {
    hypothesis: "قد يواجه الأعضاء صعوبة في العثور على إجراءات التجديد.",
    action: "مراجعة رحلة التجديد وإضافة شرح واضح وتنبيه قبل انتهاء العضوية.",
    owner: "فريق العضوية",
  },
  events: {
    hypothesis:
      "قد تكون تعليمات التسجيل في الفعاليات أو تأكيد الحضور غير واضحة.",
    action: "تحسين تعليمات التسجيل ورسائل التأكيد للفعاليات.",
    owner: "فريق الفعاليات",
  },
  services: {
    hypothesis: "قد توجد فجوة بين عرض الخدمات وتوقعات الأعضاء.",
    action: "مراجعة وصف الخدمات والمزايا مع عينة من الأعضاء.",
    owner: "فريق تجربة العضو",
  },
  support: {
    hypothesis: "قد تكون قنوات التواصل أو آلية متابعة الرد غير واضحة.",
    action: "توحيد قناة الاستفسارات وإظهار حالة المعالجة للعضو.",
    owner: "فريق الدعم",
  },
  other: {
    hypothesis: "الموضوع يحتاج تصنيفًا ومراجعة بشرية قبل اقتراح إجراء.",
    action: "مراجعة الملاحظات غير المصنفة وتحديد المسؤول المناسب.",
    owner: "فريق تجربة العضو",
  },
};
export function registerProblems(state: State, feedback: Feedback) {
  // Repeat observations remain independent evidence; they are never deleted as duplicates.
  for (const topic of feedback.analysis.topics) {
    if (feedback.analysis.kind === "praise") continue;
    let problem = state.problems.find(
      (p) => p.topic === topic && p.demo === feedback.demo,
    );
    if (!problem) {
      problem = {
        id: randomUUID(),
        topic,
        title: topics[topic],
        evidenceIds: [],
        hypothesis: guidance[topic].hypothesis,
        updatedAt: feedback.createdAt,
        demo: feedback.demo,
      };
      state.problems.push(problem);
    }
    if (!problem.evidenceIds.includes(feedback.id))
      problem.evidenceIds.push(feedback.id);
    problem.updatedAt = feedback.createdAt;
    if (
      problem.evidenceIds.length >= 2 &&
      !state.recommendations.some((r) => r.problemId === problem!.id)
    ) {
      state.recommendations.push({
        id: randomUUID(),
        problemId: problem.id,
        title: `تحسين ${topics[topic]}`,
        action: guidance[topic].action,
        owner: guidance[topic].owner,
        metric:
          "نسبة الملاحظات المرتبطة بالموضوع من جميع الملاحظات في فترتين متساويتين",
        status: "proposed",
        implementedAt: null,
        createdAt: feedback.createdAt,
        demo: feedback.demo,
        method: "rules",
        generatedAt: null,
        sourceIds: [],
      });
    }
  }
}
export function evidenceFor(problem: Problem, feedback: Feedback[]) {
  return feedback.filter((f) => problem.evidenceIds.includes(f.id));
}
