// Router tối giản: route('GET', '/api/games/:id', handler). Handler nhận ctx và trả dữ liệu JSON.
import { HttpError, sendJson } from '../lib/http.js';

export class Router {
  constructor() { this.routes = []; }

  route(method, pattern, handler) {
    const keys = [];
    const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '/?$');
    this.routes.push({ method, re, keys, handler });
    return this;
  }

  get(p, h) { return this.route('GET', p, h); }
  post(p, h) { return this.route('POST', p, h); }

  async handle(req, res, url, base) {
    for (const r of this.routes) {
      if (r.method !== req.method) continue;
      const m = r.re.exec(url.pathname);
      if (!m) continue;
      const params = {};
      r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
      try {
        const out = await r.handler({ req, res, url, params, query: url.searchParams, ...base });
        if (out !== undefined && !res.headersSent) sendJson(res, 200, out);
      } catch (e) {
        if (e instanceof HttpError) sendJson(res, e.status, { error: e.message });
        else { base.log.error('api', { path: url.pathname, err: e.stack }); sendJson(res, 500, { error: 'Lỗi máy chủ' }); }
      }
      return true;
    }
    return false;
  }
}
