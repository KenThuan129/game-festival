// Gọi REST API với định danh khách và xử lý lỗi thống nhất.
import { app } from './store.js';

export class ApiError extends Error {}

export async function api(path, { method = 'GET', body, signal } = {}) {
  if (app.offline) {
    const { localApi } = await import('./local.js');
    try { return localApi(method, path, { ...(body || {}), name: app.me.name }); }
    catch (e) { throw new ApiError(e.message); }
  }
  const opts = { method, headers: { 'x-uid': app.me.uid }, signal };
  if (method !== 'GET') {
    opts.headers['content-type'] = 'application/json';
    opts.body = JSON.stringify({ ...(body || {}), name: app.me.name });
  }
  let res;
  try { res = await fetch('api' + path, opts); }
  catch (e) { if (e.name === 'AbortError') throw e; throw new ApiError('Mất kết nối tới máy chủ'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error || 'Có lỗi xảy ra');
  return data;
}

export const post = (path, body) => api(path, { method: 'POST', body });

export const qs = (obj) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(obj)) if (v !== '' && v != null) p.set(k, v);
  const s = p.toString();
  return s ? '?' + s : '';
};
