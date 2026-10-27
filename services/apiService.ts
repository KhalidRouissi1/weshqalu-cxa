import {
  Task,
  Authority,
  Category,
  UrgencyLevel,
  ComplaintStatus,
  ProblemInsight,
  TrackedComplaint,
  DashboardStats,
} from '@/types';

const API_BASE_URL = '/api';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Retries idempotent GET requests on transient network failures
 * (e.g. ERR_NETWORK_CHANGED when the connection switches mid-request).
 */
const fetchWithRetry = async (url: string, init?: RequestInit, retries = 3): Promise<Response> => {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fetch(url, init);
    } catch (error) {
      lastError = error;
      if (attempt < retries) await sleep(300 * (attempt + 1));
    }
  }
  throw lastError;
};

export interface CreateCallData {
  full_name: string;
  district?: string;
  neighborhood?: string;
  phone_number?: string | null; // Optional, API will generate random if null
  reason_of_call?: string; // Optional, will use transcript if not provided
  transcript: string; // Required - the call transcript
}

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
  duplicate_count: number;
  sla_due_at: string | null;
}

export const createCall = async (data: CreateCallData): Promise<Call> => {
  const response = await fetch(`${API_BASE_URL}/calls`, {
    method: 'POST',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-cache',
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to create call' }));
    throw new Error(error.error || 'Failed to create call');
  }

  return response.json();
};

export interface PaginatedCalls {
  calls: Call[];
  total: number;
  page: number;
  totalPages: number;
}

export interface CallFilters {
  page?: number;
  limit?: number;
  authority?: string;
  category?: string;
  urgency?: string;
  search?: string;
}

export const getCalls = async (filters: CallFilters = {}): Promise<PaginatedCalls> => {
  const params = new URLSearchParams();
  if (filters.page) params.append('page', filters.page.toString());
  if (filters.limit) params.append('limit', filters.limit.toString());
  if (filters.authority && filters.authority !== 'All') params.append('authority', filters.authority);
  if (filters.category && filters.category !== 'All') params.append('category', filters.category);
  if (filters.urgency && filters.urgency !== 'All') params.append('urgency', filters.urgency);
  if (filters.search) params.append('search', filters.search);

  const response = await fetchWithRetry(`${API_BASE_URL}/calls?${params.toString()}`, {
    cache: 'no-store',
    headers: {
      'Cache-Control': 'no-cache',
    },
  });

  if (!response.ok) {
    throw new Error('Failed to fetch calls');
  }

  return response.json();
};


export const deleteCall = async (id: number): Promise<void> => {
  const response = await fetch(`${API_BASE_URL}/calls/${id}`, {
    method: 'DELETE',
    cache: 'no-store',
    headers: {
      'Cache-Control': 'no-cache',
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to delete call' }));
    throw new Error(error.error || 'Failed to delete call');
  }
};

export const updateCallStatus = async (
  id: number,
  status: ComplaintStatus,
  note?: string
): Promise<Call> => {
  const response = await fetch(`${API_BASE_URL}/calls/${id}`, {
    method: 'PATCH',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' },
    body: JSON.stringify({ status, note }),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to update call status' }));
    throw new Error(error.error || 'Failed to update call status');
  }
  return response.json();
};

export const trackComplaint = async (trackingCode: string, phoneLast4: string): Promise<TrackedComplaint> => {
  const response = await fetchWithRetry(
    `${API_BASE_URL}/track/${encodeURIComponent(trackingCode)}?phoneLast4=${encodeURIComponent(phoneLast4)}`,
    { cache: 'no-store' }
  );
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'تعذر جلب حالة البلاغ');
  return data.complaint;
};

export const getProblemInsights = async (): Promise<ProblemInsight[]> => {
  const response = await fetchWithRetry(`${API_BASE_URL}/insights`, { cache: 'no-store' });
  if (!response.ok) throw new Error('Failed to fetch problem insights');
  const data = await response.json();
  return data.insights;
};

export const getTasks = async (authority?: Authority): Promise<Task[]> => {
  const url = authority
    ? `${API_BASE_URL}/tasks?authority=${encodeURIComponent(authority)}`
    : `${API_BASE_URL}/tasks`;

  const response = await fetchWithRetry(url, {
    cache: 'no-store',
    headers: {
      'Cache-Control': 'no-cache',
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to fetch tasks' }));
    throw new Error(error.error || 'Failed to fetch tasks');
  }

  const tasks = await response.json();
  // Ensure authority is properly typed
  return tasks.map((task: any) => ({
    ...task,
    authority: task.authority as Authority
  }));
};

export const updateTask = async (id: number, updates: Partial<Task>): Promise<Task> => {
  const response = await fetch(`${API_BASE_URL}/tasks/${id}`, {
    method: 'PATCH',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-cache',
    },
    body: JSON.stringify(updates),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to update task' }));
    throw new Error(error.error || 'Failed to update task');
  }

  return response.json();
};

export const deleteTask = async (id: number): Promise<void> => {
  const response = await fetch(`${API_BASE_URL}/tasks/${id}`, {
    method: 'DELETE',
    cache: 'no-store',
    headers: {
      'Cache-Control': 'no-cache',
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to delete task' }));
    throw new Error(error.error || 'Failed to delete task');
  }
};

export const getStats = async (): Promise<DashboardStats> => {
  const response = await fetchWithRetry(`${API_BASE_URL}/stats`, {
    cache: 'no-store',
    headers: {
      'Cache-Control': 'no-cache',
    },
  });

  if (!response.ok) {
    throw new Error('Failed to fetch stats');
  }

  const data = await response.json();
  return data.stats;
};
