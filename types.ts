
export enum UserRole {
  CLIENT = 'CLIENT',
  ADMIN = 'ADMIN'
}

export enum UrgencyLevel {
  DANGEROUS = 'Dangerous',
  NORMAL = 'Normal',
  HIGH = 'High',
  LOW = 'Low'
}

export type ComplaintStatus =
  | 'received'
  | 'analyzed'
  | 'assigned'
  | 'in_progress'
  | 'resolved'
  | 'closed';

export interface ComplaintStatusEvent {
  id: number;
  status: ComplaintStatus;
  note: string | null;
  actor: string;
  created_at: string;
}


export type Authority = 
  | 'Government and Public Service Entities'
  | 'Municipalities'
  | 'Regional Municipal Authorities'
  | 'Community Engagement Platforms'
  | 'Water Utility'
  | 'Electricity Utility'
  | 'Other';

export type Category = 
  | 'SERVICES'
  | 'INFRASTRUCTURE'
  | 'DEVELOPMENT_SUGGESTIONS'
  | 'MUNICIPALITIES'      // البلديات
  | 'WATER'               // المياه
  | 'SECURITY'            // الامن
  | 'ELECTRICITY'         // الكهرباء
  | 'other';

export interface ComplaintAnalysis {
  original_text: string;
  detected_language: string;
  category: Category;
  urgency_level: UrgencyLevel;
  sentiment: string[];
  summary: string;
  key_points: string[];
}

export interface ComplaintRecord extends ComplaintAnalysis {
  id: string;
  timestamp: string;
  full_name?: string;
  district?: string;
  neighborhood?: string;
  phone_number?: string;
  authority?: Authority;
  reason_of_call?: string;
  transcript?: string;
  city?: string;
  tracking_code?: string;
  status?: ComplaintStatus;
  priority_score?: number;
  duplicate_group?: string | null;
  duplicate_count?: number;
  sla_due_at?: string | null;
}

export interface TrackedComplaint {
  tracking_code: string;
  status: ComplaintStatus;
  category: Category;
  urgency_level: UrgencyLevel;
  authority: Authority;
  summary: string;
  city: string | null;
  neighborhood: string | null;
  created_at: string;
  updated_at: string;
  sla_due_at: string | null;
  history: ComplaintStatusEvent[];
}

export interface ProblemInsight {
  group_key: string;
  category: Category;
  authority: Authority;
  city: string | null;
  occurrence_count: number;
  title: string;
  root_cause: string;
  recommendation: string;
  first_seen: string;
  last_seen: string;
  status: 'active' | 'monitoring' | 'resolved';
}

export interface DashboardStats {
  total: number;
  dangerous: number;
  repetitive: number;
  byCategory: Array<{ category: Category; count: number; dangerous: number; repetitive: number }>;
  byCity: Array<{ city: string; count: number }>;
  byStatus: Array<{ status: ComplaintStatus; count: number }>;
}

export interface Task {
  id: number;
  call_id: number | null;
  authority: Authority;
  title: string;
  description: string | null;
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  assigned_to: string | null;
  due_date: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}
