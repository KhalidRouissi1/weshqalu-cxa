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

export type UrgencyLevel = 'Dangerous' | 'Normal' | 'High' | 'Low';

export type ComplaintStatus =
  | 'received'
  | 'analyzed'
  | 'assigned'
  | 'in_progress'
  | 'resolved'
  | 'closed';

export interface Call {
  id: number;
  full_name: string;
  district: string | null;
  neighborhood: string | null;
  city: string | null;
  phone_number: string;
  urgent_level: UrgencyLevel;
  reason_of_call: string;
  summary: string;
  transcript: string;
  authority: Authority;
  category: Category;
  created_at: string;
  updated_at: string;
  tracking_code: string;
  status: ComplaintStatus;
  priority_score: number;
  duplicate_group: string | null;
  sla_due_at: string | null;
}

export interface CreateCallInput {
  full_name: string;
  district?: string;
  neighborhood?: string;
  city?: string;
  phone_number: string;
  urgent_level: UrgencyLevel;
  reason_of_call: string;
  summary: string;
  transcript: string;
  authority: Authority;
  category: Category;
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

export interface CreateTaskInput {
  call_id?: number;
  authority: Authority;
  title: string;
  description?: string;
  priority?: 'low' | 'medium' | 'high' | 'urgent';
  assigned_to?: string;
  due_date?: string;
}
