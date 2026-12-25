// Same-origin by default: Vite (dev) and Vercel (prod) forward /api to the Python server,
// so the admin session cookie stays first-party, HttpOnly and SameSite=Strict.
const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const CSRF_HEADER = { 'X-Requested-With': 'ryz-admin' };

export class ApiError extends Error {
  constructor(message, status, fields = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

function readError(status, body) {
  const detail = body?.detail;
  if (Array.isArray(detail)) {
    const fields = {};
    detail.forEach((d) => {
      const key = d.loc?.[d.loc.length - 1];
      if (key) fields[key] = String(d.msg || '').replace(/^Value error, /, '');
    });
    return new ApiError('Please check the highlighted fields.', status, fields);
  }
  if (typeof detail === 'string') return new ApiError(detail, status);
  if (status === 429) return new ApiError('Too many attempts. Please wait a few minutes and try again.', status);
  return new ApiError('Something went wrong. Please try again.', status);
}

export async function request(path, { method = 'GET', body, admin = false, raw = false } = {}) {
  const headers = { ...(admin ? CSRF_HEADER : {}) };
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      credentials: API_URL ? 'include' : 'same-origin',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Could not reach the RYZ server. Check your connection and try again.', 0);
  }

  if (res.status === 401 && admin && !path.endsWith('/login') && !path.endsWith('/session')) {
    window.dispatchEvent(new Event('ryz:logout'));
  }
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw readError(res.status, data);
  }
  if (raw) return res;
  if (res.status === 204) return null;
  return res.json();
}

/** Standard REST client for one resource, matching the backend's crud_router. */
export function resource(basePath, { admin = false } = {}) {
  return {
    list: () => request(basePath, { admin }),
    get: (id) => request(`${basePath}/${encodeURIComponent(id)}`, { admin }),
    create: (data) => request(basePath, { method: 'POST', body: data, admin }),
    update: (id, data) => request(`${basePath}/${encodeURIComponent(id)}`, { method: 'PATCH', body: data, admin }),
    remove: (id) => request(`${basePath}/${encodeURIComponent(id)}`, { method: 'DELETE', admin }),
    exportCsv: () => request(`${basePath}.csv`, { admin, raw: true }),
  };
}

export const publicApi = {
  roles: () => request('/api/roles'),
  news: () => request('/api/news'),
  register: (data) => request('/api/registrations', { method: 'POST', body: data }),
  ticket: (code) => request(`/api/tickets/${encodeURIComponent(code)}`),
  availability: () => request('/api/availability'),
  link: (token) => request(`/api/links/${encodeURIComponent(token)}`),
  lookup: (email, payment_reference) => request('/api/tickets/lookup', { method: 'POST', body: { email, payment_reference } }),
};

const TICKETS = '/api/admin/tickets';
const byCode = (code) => `${TICKETS}/code/${encodeURIComponent(code)}`;

export const adminApi = {
  login: (password) => request('/api/admin/login', { method: 'POST', body: { password }, admin: true }),
  logout: () => request('/api/admin/logout', { method: 'POST', admin: true }),
  session: () => request('/api/admin/session', { admin: true }),
  summary: () => request('/api/admin/summary', { admin: true }),
  registrations: resource('/api/admin/registrations', { admin: true }),
  news: resource('/api/admin/news', { admin: true }),
  links: resource('/api/admin/links', { admin: true }),
  paymentProof: (registrationId) =>
    request(`/api/admin/registrations/${encodeURIComponent(registrationId)}/payment-proof`, { admin: true, raw: true }),
  tickets: {
    ...resource(TICKETS, { admin: true }),
    scan: (code) => request(byCode(code), { admin: true }),
    checkIn: (code) => request(`${byCode(code)}/check-in`, { method: 'POST', admin: true }),
    approve: (code) => request(`${byCode(code)}/approve`, { method: 'POST', admin: true }),
    decline: (code) => request(`${byCode(code)}/decline`, { method: 'POST', admin: true }),
    approveMany: (codes) => request(`${TICKETS}/approve-many`, { method: 'POST', body: { codes }, admin: true }),
    setStatus: (code, status) => request(`${byCode(code)}/status`, { method: 'POST', body: { status }, admin: true }),
    issueMissing: () => request(`${TICKETS}/issue-missing`, { method: 'POST', admin: true }),
    stats: () => request(`${TICKETS}/stats`, { admin: true }),
    setCapacity: (data) => request(`${TICKETS}/capacity`, { method: 'PUT', body: data, admin: true }),
  },
};
