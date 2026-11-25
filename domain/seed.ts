import { restoreOperationalState, taskForFeedback } from "./operations";
import { analyzeRules } from "./analysis";
import { registerProblems } from "./insights";
import { answerFromKnowledge } from "./knowledge";
import { Feedback, Service, State } from "./types";

export const sampleCases: { text: string; service: Service }[] = [
  {
    text: "سجلت في الجمعية، لكن ما عرفت الفرق بين أنواع العضويات، ولا أعرف متى يتم تفعيل عضويتي",
    service: "membership",
  },
  {
    text: "ما الفرق بين أنواع العضويات وما المزايا التي تشملها؟",
    service: "membership",
  },
  { text: "لم أجد شرحًا واضحًا لفئات العضوية والرسوم", service: "membership" },
  {
    text: "لا أعرف حالة الطلب بعد التسجيل، متى يتم تفعيل عضويتي؟",
    service: "membership",
  },
  { text: "تأخر تفعيل العضوية ولم أجد طريقة للمتابعة", service: "membership" },
  { text: "كيف أتابع حالة طلب العضوية والتفعيل؟", service: "membership" },
  {
    text: "اقترح عرض خطوات تفعيل العضوية في صفحة واحدة",
    service: "membership",
  },
  {
    text: "لا أعرف خطوات تجديد العضوية بعد انتهاء صلاحيتها",
    service: "membership",
  },
  { text: "أين أجد رابط تجديد العضوية؟", service: "membership" },
  {
    text: "اقترح إرسال تنبيه قبل انتهاء العضوية لتسهيل التجديد",
    service: "membership",
  },
  { text: "لم يصلني تأكيد التسجيل في الفعالية", service: "events" },
  { text: "أين أجد مواعيد ورش العمل والفعاليات؟", service: "events" },
  { text: "التسجيل في المؤتمر لا يعمل لدي", service: "events" },
  { text: "اقترح توضيح مكان الفعالية قبل التسجيل", service: "events" },
  { text: "شكرًا على الورشة، التنظيم ممتاز", service: "events" },
  { text: "لا أعرف كيف أستفيد من الخدمات والمزايا", service: "services" },
  { text: "كيف أصل إلى الخدمات المتاحة للعضو؟", service: "services" },
  { text: "اقترح دليلًا موحدًا للخدمات والمزايا", service: "services" },
  { text: "الخدمات ممتازة وشكرًا لفريق الجمعية", service: "services" },
  { text: "الدعم لم يرد على استفساري عن العضوية", service: "support" },
  { text: "كيف أتواصل مع فريق الدعم؟", service: "support" },
  { text: "اقترح إظهار حالة التواصل مع الدعم", service: "support" },
  { text: "شكرًا لفريق الدعم على الاستجابة الممتازة", service: "support" },
  {
    text: "ما الفرق بين العضويات وهل أحتاج تجديد العضوية سنويًا؟",
    service: "membership",
  },
  {
    text: "My membership activation is pending and I cannot see the application status",
    service: "membership",
  },
  { text: "Where can I renew my membership?", service: "membership" },
  { text: "The workshop registration is confusing", service: "events" },
  { text: "Thank you for the excellent support", service: "support" },
  {
    text: "ما عرفت الفرق بين أنواع العضويات بعد التسجيل",
    service: "membership",
  },
  { text: "لدي سؤال حول موضوع يحتاج توضيحًا إضافيًا", service: "support" },
];
export function seedState(now = new Date()): State {
  const iso = now.toISOString();
  const state: State = {
    version: 1, agentActions: [],
    applications: [], questions: [], formStarts: [],
    members: [
      {
        id: "member-demo",
        name: "عضو تجريبي",
        demo: true,
        membershipStatus: "pending",
        updatedAt: iso,
      },
    ],
    feedback: [],
    knowledge: [],
    problems: [],
    recommendations: [],
    surveys: [],
    integrationEvents: [],
    tasks: [],
  };
  state.knowledge = [
    {
      id: "demo-membership",
      title: "دليل مقارنة العضويات — محتوى تجريبي",
      topics: ["membership_clarity"],
      content:
        "مقارنة العضويات — أرقام للاختبار فقط من عرض وشقالوا: عضوية الطالب ١٠٠ ريال سنويًا، للطلاب بإثبات قيد دراسي ساري. العضوية المهنية ٥٠٠ ريال سنويًا، للممارسين والمهتمين بتجربة العميل. العضوية المؤسسية ٥٬٠٠٠ ريال سنويًا وتشمل حتى ٥ منسوبين. المدة سنة من تاريخ التفعيل. هذه رسوم تجريبية وليست رسوم الجمعية المعتمدة. اختر عضويتك ثم أكمل نموذج التقديم التجريبي.",
      url: null,
      approved: true,
      demo: true,
      updatedAt: iso,
    },
    {
      id: "demo-activation",
      title: "إرشاد متابعة التفعيل — محتوى تجريبي",
      topics: ["activation"],
      content:
        "لمتابعة التفعيل، استخدم قسم «حالة عضويتي» أو أرسل ملاحظة إلى فريق العضوية. في هذا العرض تُقرأ الحالة من محاكي تجريبي؛ لا توجد مدة تفعيل رسمية معتمدة في قاعدة المعرفة.",
      url: null,
      approved: true,
      demo: true,
      updatedAt: iso,
    },
    {
      id: "demo-renewal",
      title: "إرشاد التجديد — محتوى تجريبي",
      topics: ["renewal"],
      content:
        "قبل تجديد العضوية، تحقّق من حالة العضوية وبيانات الحساب، ثم اتبع إجراءات التجديد المعتمدة لدى الجمعية. إذا لم يظهر خيار التجديد، أرسل ملاحظة إلى فريق العضوية. لا ينفذ المساعد عملية دفع أو تجديد.",
      url: null,
      approved: true,
      demo: true,
      updatedAt: iso,
    },
    {
      id: "demo-events",
      title: "إرشاد الفعاليات — محتوى تجريبي",
      topics: ["events"],
      content:
        "راجع وصف الفعالية ومتطلبات التسجيل ورسالة التأكيد. إذا لم يصلك التأكيد، أرسل اسم الفعالية وتاريخ التسجيل في ملاحظة لفريق الفعاليات. لا يتضمن هذا النموذج جدول فعاليات رسميًا.",
      url: null,
      approved: true,
      demo: true,
      updatedAt: iso,
    },
    {
      id: "demo-services",
      title: "إرشاد الخدمات — محتوى تجريبي",
      topics: ["services"],
      content:
        "حدّد الخدمة أو الميزة التي تبحث عنها ليتمكن الفريق من توجيهك. لا يتضمن النموذج قائمة مزايا رسمية؛ يُضاف المحتوى المعتمد من إدارة الجمعية قبل الاستخدام الفعلي.",
      url: null,
      approved: true,
      demo: true,
      updatedAt: iso,
    },
    {
      id: "demo-support",
      title: "إرشاد الدعم — محتوى تجريبي",
      topics: ["support"],
      content:
        "يمكنك إرسال ملاحظة من تبويب «شاركنا تجربتك»، ثم متابعة معالجتها بالرقم المرجعي داخل حسابك. هذا الإجراء يعمل داخل النموذج التجريبي ولا يرسل طلبًا إلى الجمعية فعليًا.",
      url: null,
      approved: true,
      demo: true,
      updatedAt: iso,
    },
  ];
  sampleCases.forEach((item, index) => {
    const at = new Date(now.getTime() - (29 - index) * 86400000).toISOString();
    const analysis = analyzeRules(item.text);
    const status =
      index % 5 === 0
        ? "resolved"
        : index % 3 === 0
          ? "in_progress"
          : "analyzed";
    const record: Feedback = {
      id: `demo-feedback-${index + 1}`,
      reference: `CXA-DEMO-${String(index + 1).padStart(3, "0")}`,
      memberId: "member-demo",
      text: item.text,
      service: item.service,
      channel: "web",
      demo: true,
      createdAt: at,
      updatedAt: at,
      status,
      analysis,
      answer: answerFromKnowledge(item.text, analysis, state.knowledge, true),
      history: [
        { status: "received", at, note: "حالة اختبار مولّدة للنموذج الأولي" },
        { status, at, note: "تقدم تجريبي للحالة" },
      ],
    };
    state.feedback.push(record);
    registerProblems(state, record);
    if (index % 2 === 0)
      state.surveys.push({
        id: `demo-survey-${index}`,
        feedbackId: record.id,
        memberId: record.memberId,
        score: [2, 4, 3, 5, 4, 2, 5][index % 7],
        createdAt: at,
        demo: true,
      });
  });
  // One explicitly synthetic implementation lets reviewers inspect a complete measurement window.
  const activation = state.problems.find((p) => p.topic === "activation");
  const recommendation = state.recommendations.find(
    (r) => r.problemId === activation?.id,
  );
  if (recommendation) {
    recommendation.status = "monitoring";
    recommendation.implementedAt = new Date(
      now.getTime() - 15 * 86400000,
    ).toISOString();
  }
  state.tasks = state.feedback.map(taskForFeedback);
  restoreOperationalState(state);
  return state;
}
