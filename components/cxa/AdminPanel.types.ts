import type { Dispatch, FormEvent, SetStateAction } from "react";
import type { DashboardReport } from "../../domain/report";
import type { Feedback, Filters, Knowledge } from "../../domain/types";
export type AdminTab =
  | "applications"
  | "improvement"
  | "tasks"
  | "analytics"
  | "overview"
  | "feedback"
  | "journey"
  | "recommendations"
  | "knowledge"
  | "reports";
export const defaultKnowledge = (): Partial<Knowledge> => ({
  title: "",
  content: "",
  topics: ["membership_clarity"],
  url: "",
  demo: true,
  approved: false,
});
export type AdminPanelProps = {
  report: DashboardReport;
  metrics: DashboardReport["metrics"];
  frequent: number;
  filters: Filters;
  filter: (change: Partial<Filters>) => void;
  setTab: Dispatch<SetStateAction<AdminTab>>;
  items: Feedback[];
  total: number;
  page: number;
  setPage: Dispatch<SetStateAction<number>>;
  selected: Feedback | null;
  setSelected: Dispatch<SetStateAction<Feedback | null>>;
  busy: boolean;
  mutate: (
    path: string,
    options: RequestInit,
    message: string,
  ) => Promise<void>;
  evidence: Feedback[];
  setEvidence: Dispatch<SetStateAction<Feedback[]>>;
  openEvidence: (id: string) => Promise<void>;
  draft: Partial<Knowledge>;
  setDraft: Dispatch<SetStateAction<Partial<Knowledge>>>;
  saveKnowledge: (event: FormEvent) => void;
  query: string;
};
