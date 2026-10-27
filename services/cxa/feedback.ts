import { taskForFeedback } from "../../domain/operations";
import { randomBytes, randomUUID } from "node:crypto";
import { registerProblems } from "../../domain/insights";
import { answerFromKnowledge } from "../../domain/knowledge";
import {
  Analysis,
  Feedback,
  Service,
  State,
  SubmissionDetails,
} from "../../domain/types";

export function insertFeedback(
  state: State,
  data: {
    memberId: string;
    text: string;
    service: Service;
    analysis: Analysis;
    demo: boolean;
    channel?: "web" | "replit";
    context?: string;
    details?: SubmissionDetails;
  },
) {
  const now = new Date().toISOString();
  const feedback: Feedback = {
    id: randomUUID(),
    reference: `CXA-${randomBytes(6).toString("hex").toUpperCase()}`,
    memberId: data.memberId,
    text: data.text,
    ...(data.details ? { details: data.details } : {}),
    ...(data.context ? { context: data.context } : {}),
    service: data.service,
    channel: data.channel || "web",
    demo: data.demo,
    createdAt: now,
    updatedAt: now,
    status: "analyzed",
    analysis: data.analysis,
    answer: answerFromKnowledge(
      data.text,
      data.analysis,
      state.knowledge,
      data.demo,
    ),
    history: [
      { status: "received", at: now, note: "تم استلام ملاحظتك" },
      {
        status: "analyzed",
        at: now,
        note: "تم التصنيف وإعداد الإجابة أو التوجيه",
      },
    ],
  };
  state.feedback.push(feedback);
  state.tasks.push(taskForFeedback(feedback));
  registerProblems(state, feedback);
  return feedback;
}
