import type {
  AuthResponse,
  User,
  Tool,
  ToolWithOwner,
  ToolCondition,
  BorrowRequest,
  BorrowRequestDetailed,
  Rating,
  RatingWithRater,
} from '../types';

const API_BASE = import.meta.env.VITE_API_BASE || '/api';
const TOKEN_KEY = 'tool_library_token';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export class ApiClientError extends Error {
  status: number;
  details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
    this.name = 'ApiClientError';
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new ApiClientError(res.status, data.error || res.statusText, data.details);
  }

  return data as T;
}

// ============ AUTH ============

export const auth = {
  register: (body: { email: string; password: string; name: string; neighborhood: string }) =>
    request<AuthResponse>('/auth/register', { method: 'POST', body: JSON.stringify(body) }),

  login: (body: { email: string; password: string }) =>
    request<AuthResponse>('/auth/login', { method: 'POST', body: JSON.stringify(body) }),

  me: () => request<{ user: User }>('/auth/me'),
};

// ============ TOOLS ============

export interface ToolSearchParams {
  q?: string;
  category?: string;
  neighborhood?: string;
  condition?: string;
  availableOnly?: boolean;
  limit?: number;
  offset?: number;
}

export interface ToolInput {
  name: string;
  description?: string | null;
  category: string;
  condition: ToolCondition;
  neighborhood: string;
  deposit?: number | null;
  image_url?: string | null;
  is_available?: boolean;
}

export const tools = {
  search: (params: ToolSearchParams = {}) => {
    const query = new URLSearchParams();
    if (params.q) query.set('q', params.q);
    if (params.category) query.set('category', params.category);
    if (params.neighborhood) query.set('neighborhood', params.neighborhood);
    if (params.condition) query.set('condition', params.condition);
    if (params.availableOnly) query.set('availableOnly', 'true');
    if (params.limit !== undefined) query.set('limit', String(params.limit));
    if (params.offset !== undefined) query.set('offset', String(params.offset));
    const qs = query.toString();
    return request<{ tools: ToolWithOwner[]; total: number }>(`/tools${qs ? `?${qs}` : ''}`);
  },

  meta: () => request<{ categories: string[]; neighborhoods: string[] }>('/tools/meta'),

  mine: () => request<{ tools: Tool[] }>('/tools/mine'),

  get: (id: number) => request<{ tool: ToolWithOwner }>(`/tools/${id}`),

  create: (body: ToolInput) =>
    request<{ tool: Tool }>('/tools', { method: 'POST', body: JSON.stringify(body) }),

  update: (id: number, body: ToolInput) =>
    request<{ tool: Tool }>(`/tools/${id}`, { method: 'PUT', body: JSON.stringify(body) }),

  delete: (id: number) => request<void>(`/tools/${id}`, { method: 'DELETE' }),
};

// ============ REQUESTS ============

export const requests = {
  outgoing: () => request<{ requests: BorrowRequestDetailed[] }>('/requests/outgoing'),
  incoming: () => request<{ requests: BorrowRequestDetailed[] }>('/requests/incoming'),
  overdue: () => request<{ requests: BorrowRequestDetailed[] }>('/requests/overdue'),

  get: (id: number) => request<{ request: BorrowRequestDetailed }>(`/requests/${id}`),

  create: (body: { tool_id: number; start_date: string; end_date: string; message?: string | null }) =>
    request<{ request: BorrowRequest }>('/requests', { method: 'POST', body: JSON.stringify(body) }),

  approve: (id: number) =>
    request<{ request: BorrowRequestDetailed }>(`/requests/${id}/approve`, { method: 'POST' }),

  reject: (id: number) =>
    request<{ request: BorrowRequestDetailed }>(`/requests/${id}/reject`, { method: 'POST' }),

  cancel: (id: number) =>
    request<{ request: BorrowRequestDetailed }>(`/requests/${id}/cancel`, { method: 'POST' }),

  markReturned: (id: number) =>
    request<{ request: BorrowRequestDetailed }>(`/requests/${id}/return`, { method: 'POST' }),
};

// ============ RATINGS ============

export const ratings = {
  create: (body: { request_id: number; stars: number; comment?: string | null }) =>
    request<{ rating: Rating }>('/ratings', { method: 'POST', body: JSON.stringify(body) }),

  forUser: (userId: number) =>
    request<{ ratings: RatingWithRater[] }>(`/ratings/user/${userId}`),
};

// ============ USERS ============

export const users = {
  profile: (id: number) =>
    request<{ user: User; ratings: RatingWithRater[]; tools: Tool[] }>(`/users/${id}`),
};

// ============ ADMIN ============

export const admin = {
  users: () => request<{ users: User[] }>('/admin/users'),

  setSuspended: (userId: number, suspended: boolean) =>
    request<{ user: User }>(`/admin/users/${userId}/suspend`, {
      method: 'PATCH',
      body: JSON.stringify({ suspended }),
    }),

  tools: () => request<{ tools: ToolWithOwner[] }>('/admin/tools'),

  deleteTool: (id: number) => request<void>(`/admin/tools/${id}`, { method: 'DELETE' }),

  overdue: () => request<{ requests: BorrowRequestDetailed[] }>('/admin/overdue'),
};
