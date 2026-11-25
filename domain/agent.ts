import type { ApplicationSummary, Plan } from "./membership";
import type { Feedback, Service } from "./types";

export type AgentPayload = {
  plan: Plan;
  kind: "new" | "renewal";
  fullName: string;
  email: string;
  membershipNumber: string;
  text: string;
  service: Service;
  phone: string;
};
export type AgentAction = {
  id: string;
  memberId: string;
  demo: boolean;
  type: "membership" | "support";
  payload: AgentPayload;
  revision: number;
  status: "draft" | "confirmed" | "cancelled";
  reviewed: boolean;
  createdAt: string;
  expiresAt: number;
  confirmedAt: string | null;
  resultId: string | null;
};
export type AgentStep = { tool: string; label: string };
export type AgentResult = { type: "membership"; application: ApplicationSummary } | { type: "support"; request: Feedback };
export type AgentRun = {
  mode: "ai" | "guided";
  actions: AgentAction[];
  steps: AgentStep[];
  notice?: string;
  membership?: { status: string | null; note: string; demo: boolean; updatedAt?: string };
};
export const emptyAgentPayload = (): AgentPayload => ({
  plan: "professional", kind: "new", fullName: "", email: "", membershipNumber: "", text: "", service: "membership", phone: "",
});
