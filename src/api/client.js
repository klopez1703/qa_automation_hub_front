const API_URL = import.meta.env.VITE_API_URL || '/api';

/** @param {string} path @param {{ method?: string, body?: unknown, token?: string, signal?: AbortSignal, responseType?: 'blob' }} [options] */
async function request(path, { method = 'GET', body, token, signal, responseType } = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal,
  });

  if (res.status === 204) return null;
  if (res.ok && responseType === 'blob') return res.blob();

  // 1. Parsear la respuesta ANTES de evaluar res.status o data?.code
  const isJson = res.headers.get('content-type')?.includes('application/json');
  let data;
  try {
    data = isJson ? await res.json() : await res.text();
  } catch (error) {
    if (res.ok) throw error;
  }
  signal?.throwIfAborted();

  // 2. Detección de sesión expirada o cuenta desactivada (solo fuera de /auth/login)
  if (!path.includes('/auth/login')) {
    if (res.status === 401 && data?.code === 'ACCOUNT_INACTIVE') {
      localStorage.removeItem('qa-hub-auth');
      window.location.href = '/login?inactive=1';
      throw new Error(data.error || 'Tu cuenta ha sido desactivada.');
    }

    if (res.status === 401) {
      localStorage.removeItem('qa-hub-auth');
      window.location.href = '/login?expired=1';
      throw new Error('Su sesión ha expirado. Por favor, inicie sesión nuevamente.');
    }
  }

  // 3. Manejo estándar de errores (incluye el 403 de cuenta inactiva en /auth/login)
  if (!res.ok) {
    const message =
      (isJson && (data?.error || data?.message)) ||
      (typeof data === 'string' && data) ||
      'Ocurrió un error inesperado.';
    throw Object.assign(new Error(message), { status: res.status });
  }

  return data;
}

export const api = {
  /** @param {string} path @param {string} [token] @param {AbortSignal} [signal] */
  get: (path, token, signal) => request(path, { token, signal }),
  /** @param {string} path @param {string} [token] @param {AbortSignal} [signal] */
  getBlob: (path, token, signal) => request(path, { token, signal, responseType: 'blob' }),
  /** @param {string} path @param {unknown} body @param {string} [token] @param {AbortSignal} [signal] */
  post: (path, body, token, signal) => request(path, { method: 'POST', body, token, signal }),
  put: (path, body, token) => request(path, { method: 'PUT', body, token }),
  patch: (path, body, token) => request(path, { method: 'PATCH', body, token }),
  del: (path, token) => request(path, { method: 'DELETE', token }),
};
