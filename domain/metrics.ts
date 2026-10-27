import { repeatCounts, urgencyOf, isOverdue } from "./operations";
import {
  Feedback,
  Filters,
  Recommendation,
  State,
  Topic,
  topics,
} from "./types";
export function filterFeedback(feedback: Feedback[], filters: Filters = {}) {
  const repeats = repeatCounts(feedback.filter((f) => !f.archivedAt));
  return feedback.filter(
    (f) =>
      (filters.archive === "all" ||
        (filters.archive === "archived" ? !!f.archivedAt : !f.archivedAt)) &&
      (!filters.priority || urgencyOf(f) === filters.priority) &&
      (!filters.city || f.details?.city === filters.city) &&
      (!filters.repeated || (repeats.get(f.id) || 1) > 1) &&
      (!filters.overdue || isOverdue(f)) &&
      (!filters.from || f.createdAt >= `${filters.from}T00:00:00.000Z`) &&
      (!filters.to || f.createdAt <= `${filters.to}T23:59:59.999Z`) &&
      (!filters.service || f.service === filters.service) &&
      (!filters.stage || f.analysis.stage === filters.stage) &&
      (!filters.topic || f.analysis.topics.includes(filters.topic)) &&
      (!filters.status || f.status === filters.status) &&
      (!filters.search ||
        `${f.text} ${f.reference} ${f.analysis.summary} ${f.owner || ""} ${Object.values(f.details || {}).join(" ")}`
          .toLowerCase()
          .includes(filters.search.toLowerCase())) &&
      (!filters.dataset ||
        filters.dataset === "all" ||
        f.demo === (filters.dataset === "demo")),
  );
}
export function computeMetrics(state: State, filters: Filters = {}) {
  const feedback = filterFeedback(state.feedback, filters);
  const ids = new Set(feedback.map((f) => f.id));
  const surveys = state.surveys.filter((s) => ids.has(s.feedbackId));
  const byTopic = (Object.keys(topics) as Topic[])
    .map((topic) => ({
      topic,
      label: topics[topic],
      count: feedback.filter(
        (f) =>
          f.analysis.topics.includes(topic) && f.analysis.kind !== "praise",
      ).length,
    }))
    .filter((t) => t.count)
    .sort((a, b) => b.count - a.count);
  const repeated = repeatCounts(feedback);
  return {
    urgent: feedback.filter((f) => ["dangerous", "high"].includes(urgencyOf(f)))
      .length,
    overdue: feedback.filter(isOverdue).length,
    repeated: feedback.filter((f) => (repeated.get(f.id) || 1) > 1).length,
    byService: ["membership", "events", "services", "support"].map(
      (service) => ({
        service,
        count: feedback.filter((f) => f.service === service).length,
      }),
    ),
    byStatus: [
      "received",
      "analyzed",
      "assigned",
      "in_progress",
      "resolved",
      "closed",
    ].map((status) => ({
      status,
      count: feedback.filter((f) => f.status === status).length,
    })),
    byCity: [
      ...new Set(feedback.map((f) => f.details?.city).filter(Boolean)),
    ].map((city) => ({
      city: city!,
      count: feedback.filter((f) => f.details?.city === city).length,
    })),
    total: feedback.length,
    resolved: feedback.filter((f) => ["resolved", "closed"].includes(f.status))
      .length,
    csat: surveys.length
      ? Math.round(
          (surveys.filter((s) => s.score >= 4).length / surveys.length) * 100,
        )
      : null,
    surveyCount: surveys.length,
    averageRating: surveys.length
      ? Number(
          (surveys.reduce((n, s) => n + s.score, 0) / surveys.length).toFixed(
            1,
          ),
        )
      : null,
    sentiment: {
      positive: feedback.filter((f) => f.analysis.sentiment === "positive")
        .length,
      neutral: feedback.filter((f) => f.analysis.sentiment === "neutral")
        .length,
      negative: feedback.filter((f) => f.analysis.sentiment === "negative")
        .length,
    },
    byTopic,
    topQuestions: byTopic
      .filter((t) =>
        feedback.some(
          (f) =>
            f.analysis.kind === "inquiry" &&
            f.analysis.topics.includes(t.topic),
        ),
      )
      .map((t) => ({
        ...t,
        count: feedback.filter(
          (f) =>
            f.analysis.kind === "inquiry" &&
            f.analysis.topics.includes(t.topic),
        ).length,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5),
    journey: [
      "discovery",
      "registration",
      "activation",
      "usage",
      "renewal",
    ].map((stage) => {
      const entries = feedback.filter((f) => f.analysis.stage === stage);
      const entryIds = new Set(entries.map((f) => f.id));
      const ratings = surveys.filter((s) => entryIds.has(s.feedbackId));
      return {
        stage,
        count: entries.length,
        csat: ratings.length
          ? Math.round(
              (ratings.filter((s) => s.score >= 4).length / ratings.length) *
                100,
            )
          : null,
        surveyCount: ratings.length,
      };
    }),
    rulesCount: feedback.filter((f) => f.analysis.method === "rules").length,
  };
}
export function measureImpact(
  state: State,
  recommendation: Recommendation,
  filters: Filters = {},
  now = new Date(),
) {
  const problem = state.problems.find((p) => p.id === recommendation.problemId);
  if (!recommendation.implementedAt || !problem) return null;
  const boundary = new Date(recommendation.implementedAt).getTime();
  const days = 14;
  const span = days * 86400000;
  const window = (start: number, end: number) => {
    // Date filters describe the inbox, not the fixed impact windows. Other filters remain applicable.
    const rows = filterFeedback(state.feedback, {
      ...filters,
      from: undefined,
      to: undefined,
      topic: undefined,
    }).filter(
      (f) =>
        f.demo === recommendation.demo &&
        Date.parse(f.createdAt) >= start &&
        Date.parse(f.createdAt) < end,
    );
    const affected = rows.filter(
      (f) =>
        f.analysis.topics.includes(problem.topic) &&
        f.analysis.kind !== "praise",
    ).length;
    return {
      total: rows.length,
      affected,
      rate: rows.length
        ? Number(((affected / rows.length) * 100).toFixed(1))
        : null,
    };
  };
  const before = window(boundary - span, boundary);
  const after = window(boundary, boundary + span);
  const complete = now.getTime() >= boundary + span;
  return {
    days,
    implementedAt: recommendation.implementedAt,
    endsAt: new Date(boundary + span).toISOString(),
    complete,
    before,
    after,
    changePoints:
      complete && before.rate !== null && after.rate !== null
        ? Number((after.rate - before.rate).toFixed(1))
        : null,
    note: "المؤشر هو حصة الموضوع من الملاحظات، وليس معدلًا لكل الأعضاء أو إثباتًا لسببية التحسن.",
  };
}
