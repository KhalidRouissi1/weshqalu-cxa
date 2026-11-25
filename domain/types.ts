import type { AgentAction } from "./agent";
import type { MembershipApplication, QuestionLog, FormStart } from "./membership";
export const topics = {
  membership_clarity: "وضوح معلومات العضوية",
  activation: "تفعيل العضوية ومتابعة الطلب",
  renewal: "تجديد العضوية",
  events: "الفعاليات والتسجيل",
  services: "الخدمات والمزايا",
  support: "التواصل والدعم",
  other: "موضوع آخر",
} as const;
export const stages = {
  discovery: "التعرّف",
  registration: "التسجيل",
  activation: "التفعيل",
  usage: "الاستفادة",
  renewal: "التجديد",
} as const;
export const feedbackStatuses = {
  received: "تم الاستلام",
  analyzed: "تم التحليل",
  assigned: "تم التوجيه",
  in_progress: "قيد المعالجة",
  resolved: "تم الحل",
  closed: "مغلق",
} as const;
export const recommendationStatuses = {
  proposed: "مقترحة",
  approved: "معتمدة",
  in_progress: "قيد التنفيذ",
  implemented: "تم التنفيذ",
  monitoring: "قياس الأثر",
} as const;
export type Topic = keyof typeof topics;
export type Stage = keyof typeof stages;
export type FeedbackStatus = keyof typeof feedbackStatuses;
export type RecommendationStatus = keyof typeof recommendationStatuses;
export type Service = "membership" | "events" | "services" | "support";
export const services: Record<Service, string> = {
  membership: "العضوية",
  events: "الفعاليات",
  services: "الخدمات والمزايا",
  support: "الدعم",
};
export type Analysis = {
  topics: Topic[];
  stage: Stage;
  kind: "inquiry" | "complaint" | "suggestion" | "praise";
  sentiment: "positive" | "neutral" | "negative";
  priority: "low" | "normal" | "high";
  summary: string;
  method: "ai" | "rules";
  needsReview: boolean;
};
export type Citation = {
  id: string;
  title: string;
  url: string | null;
  demo: boolean;
};
export type Answer = {
  text: string;
  citations: Citation[];
  method: "ai" | "knowledge" | "handoff";
  handoff: boolean;
};
export type Member = {
  id: string;
  name: string;
  demo: boolean;
  membershipStatus: "pending" | "active" | "expired";
  updatedAt: string;
};
export const urgencyLabels = {
  dangerous: "حرجة",
  high: "مرتفعة",
  normal: "عادية",
  low: "منخفضة",
} as const;
export type Urgency = keyof typeof urgencyLabels;
export type SubmissionDetails = {
  fullName?: string;
  phone?: string;
  city?: string;
  district?: string;
  neighborhood?: string;
};
export const taskStatuses = {
  pending: "بانتظار التنفيذ",
  in_progress: "قيد التنفيذ",
  completed: "مكتملة",
  cancelled: "ملغاة",
} as const;
export type WorkTask = {
  id: string;
  feedbackId: string | null;
  title: string;
  description: string;
  service: Service;
  owner: string;
  status: keyof typeof taskStatuses;
  priority: Urgency;
  dueAt: string | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  demo: boolean;
  archivedAt?: string | null;
};
export type Feedback = {
  id: string;
  reference: string;
  memberId: string;
  text: string;
  service: Service;
  channel: "web" | "replit";
  owner?: string;
  context?: string;
  details?: SubmissionDetails;
  urgency?: Urgency;
  dueAt?: string | null;
  archivedAt?: string | null;
  repeatCount?: number;
  priorityScore?: number;
  demo: boolean;
  createdAt: string;
  updatedAt: string;
  status: FeedbackStatus;
  analysis: Analysis;
  answer: Answer;
  history: { status: FeedbackStatus; at: string; note: string }[];
};
export type Knowledge = {
  id: string;
  title: string;
  content: string;
  topics: Topic[];
  url: string | null;
  approved: boolean;
  demo: boolean;
  updatedAt: string;
};
export type Problem = {
  id: string;
  topic: Topic;
  title: string;
  evidenceIds: string[];
  hypothesis: string;
  updatedAt: string;
  demo: boolean;
};
export type Recommendation = {
  id: string;
  problemId: string;
  title: string;
  action: string;
  owner: string;
  metric: string;
  status: RecommendationStatus;
  implementedAt: string | null;
  createdAt: string;
  demo: boolean;
  method: "rules" | "ai";
  generatedAt: string | null;
  sourceIds: string[];
};
export type Survey = {
  id: string;
  feedbackId: string;
  memberId: string;
  score: number;
  createdAt: string;
  demo: boolean;
};
export type IntegrationEvent = {
  id: string;
  externalId: string;
  feedbackId: string;
  at: string;
  demo: boolean;
};
export type State = {
  version: 1;
  agentActions: AgentAction[];
  applications: MembershipApplication[];
  questions: QuestionLog[];
  formStarts: FormStart[];
  members: Member[];
  feedback: Feedback[];
  knowledge: Knowledge[];
  problems: Problem[];
  recommendations: Recommendation[];
  surveys: Survey[];
  integrationEvents: IntegrationEvent[];
  tasks: WorkTask[];
};
export type Filters = {
  priority?: Urgency;
  city?: string;
  repeated?: "true";
  archive?: "active" | "archived" | "all";
  overdue?: "true";
  from?: string;
  to?: string;
  service?: Service;
  stage?: Stage;
  topic?: Topic;
  status?: FeedbackStatus;
  search?: string;
  dataset?: "all" | "demo" | "live";
};
export type Session = {
  role: "admin" | "member";
  memberId?: string;
  demo: boolean;
  expires: number;
};
