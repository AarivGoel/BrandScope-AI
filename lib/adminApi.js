// Admin API client. Uses a separate token key so the admin session never
// collides with a normal user session in the same browser.
const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
export const ADMIN_TOKEN_KEY = 'bs_admin_token';

export function getAdminToken() {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(ADMIN_TOKEN_KEY);
}

export function clearAdminToken() {
  if (typeof window !== 'undefined') localStorage.removeItem(ADMIN_TOKEN_KEY);
}

export class AdminAuthError extends Error {}

async function request(endpoint, options = {}) {
  const token = getAdminToken();
  const res = await fetch(`${API_BASE}/admin${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
      ...options.headers
    }
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 || res.status === 403) {
    if (!endpoint.startsWith('/auth/login')) clearAdminToken();
    throw new AdminAuthError(data.message || 'Admin session expired');
  }
  if (!res.ok) throw new Error(data.message || 'Request failed');
  return data;
}

const qs = (params = {}) => {
  const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''));
  const s = new URLSearchParams(clean).toString();
  return s ? `?${s}` : '';
};

export const adminApi = {
  login: (email, password) => request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  me: () => request('/me'),
  filters: () => request('/filters'),
  overview: (range) => request(`/overview${qs({ range })}`),
  companies: (params) => request(`/companies${qs(params)}`),
  company: (id) => request(`/companies/${id}`),
  users: (params) => request(`/users${qs(params)}`),
  user: (id) => request(`/users/${id}`),
  analytics: (range) => request(`/analytics${qs({ range })}`),
  models: (range) => request(`/models${qs({ range })}`),
  analyses: (params) => request(`/analyses${qs(params)}`),
  sessions: (params) => request(`/sessions${qs(params)}`),
  security: (params) => request(`/security${qs(params)}`)
};
