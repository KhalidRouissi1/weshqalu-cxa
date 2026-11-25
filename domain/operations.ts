import { normalize } from "./analysis";
import { Feedback, State, Urgency, WorkTask } from "./types";
export function urgencyOf(record: Feedback): Urgency {
  if (record.urgency) return record.urgency;
  if (
    /خطر.*(حياه|حياة|مباشر)|حريق|اصابه|اصابة|تهديد.*سلامه|تهديد.*سلامة/.test(
      normalize(record.text),
    )
  )
    return "dangerous";
  return record.analysis.priority;
}
export function isOverdue(record: Feedback, now = Date.now()) {
  return (
    !!record.dueAt &&
    !record.archivedAt &&
    !["resolved", "closed"].includes(record.status) &&
    Date.parse(record.dueAt) < now
  );
}
export function repeatCounts(records: Feedback[]) {
  // A repeated topic is a signal for review, not a claim that submissions are identical.
  const groups = new Map<string, number>();
  const key = (f: Feedback) =>
    `${f.demo}:${f.service}:${[...f.analysis.topics].sort().join(",")}:${normalize(f.details?.city || "")}`;
  for (const record of records)
    if (record.analysis.kind !== "praise")
      groups.set(key(record), (groups.get(key(record)) || 0) + 1);
  return new Map(
    records.map((f) => [
      f.id,
      f.analysis.kind === "praise" ? 1 : groups.get(key(f)) || 1,
    ]),
  );
}
export function priorityScore(
  record: Feedback,
  records: Feedback[],
  now = Date.now(),
) {
  const base = { dangerous: 80, high: 60, normal: 30, low: 10 }[
    urgencyOf(record)
  ];
  return Math.min(
    100,
    base +
      Math.min(10, (repeatCounts(records).get(record.id) || 1) - 1) +
      (isOverdue(record, now) ? 10 : 0),
  );
}
export function taskForFeedback(record: Feedback): WorkTask {
  return {
    id: `task-${record.id}`,
    feedbackId: record.id,
    title: record.analysis.summary.slice(0, 180),
    description: record.text,
    service: record.service,
    owner: record.owner || "",
    status: ["resolved", "closed"].includes(record.status)
      ? "completed"
      : ["assigned", "in_progress"].includes(record.status)
        ? "in_progress"
        : "pending",
    priority: urgencyOf(record),
    dueAt: record.dueAt || null,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    completedAt: ["resolved", "closed"].includes(record.status)
      ? record.updatedAt
      : null,
    demo: record.demo,
    archivedAt: record.archivedAt || null,
  };
}
export function restoreOperationalState(state: State, backfill = false) {
  state.applications ??= [];
  state.questions ??= [];
  state.formStarts ??= [];
  if (!Array.isArray(state.tasks))
    state.tasks = state.feedback.map(taskForFeedback);
  else if (backfill) {
    const linked = new Set(state.tasks.map((t) => t.feedbackId));
    state.tasks.push(
      ...state.feedback.filter((f) => !linked.has(f.id)).map(taskForFeedback),
    );
  }
}
export function syncTaskFromFeedback(state: State, record: Feedback) {
  const task = state.tasks.find(
    (t) => t.feedbackId === record.id && !t.archivedAt,
  );
  if (!task) return;
  task.owner = record.owner || task.owner;
  task.service = record.service;
  task.priority = urgencyOf(record);
  task.dueAt = record.dueAt || null;
  task.status = ["resolved", "closed"].includes(record.status)
    ? "completed"
    : ["assigned", "in_progress"].includes(record.status)
      ? "in_progress"
      : "pending";
  task.completedAt =
    task.status === "completed" ? task.completedAt || record.updatedAt : null;
  task.updatedAt = record.updatedAt;
}
export function decorateFeedback(records: Feedback[], all: Feedback[]) {
  const repeats = repeatCounts(all.filter((f) => !f.archivedAt));
  return records.map((f) => ({
    ...f,
    repeatCount: repeats.get(f.id) || 1,
    priorityScore: Math.min(
      100,
      { dangerous: 80, high: 60, normal: 30, low: 10 }[urgencyOf(f)] +
        Math.min(10, (repeats.get(f.id) || 1) - 1) +
        (isOverdue(f) ? 10 : 0),
    ),
  }));
}
