import type { computeMetrics, measureImpact } from "./metrics";
import type {
  Feedback,
  Filters,
  Knowledge,
  Problem,
  Recommendation,
  WorkTask,
} from "./types";
export type DashboardReport = {
  generatedAt: string;
  queue: Feedback[];
  records: Feedback[];
  tasks: WorkTask[];
  filters: Filters;
  metrics: ReturnType<typeof computeMetrics>;
  problems: Problem[];
  recommendations: (Recommendation & {
    evidenceIds: string[];
    impact: ReturnType<typeof measureImpact>;
  })[];
  knowledge: Knowledge[];
  storage: string;
  aiConfigured: boolean;
  integrationConfigured: boolean;
  demoEnabled: boolean;
  warning: string;
};
