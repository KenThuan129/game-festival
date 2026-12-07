// Phục vụ file tĩnh từ bộ nhớ: nạp sẵn lúc khởi động, nén gzip/brotli, ETag, cache dài cho asset.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { SECURITY_HEADERS } from '../lib/http.js';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon',
};
const COMPRESS = new Set(['.html', '.js', '.css', '.json', '.svg', '.txt', '.webmanifest']);

function walk(dir, prefix, out) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name.startsWith('.')) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(full, prefix + ent.name + '/', out);
    else out.push({ url: prefix + ent.name, full });
  }
}

export function createStatic(mounts, { production }) {
  const files = new Map();
  const load = () => {
    files.clear();
    for (const [prefix, dir] of mounts) {
      const list = [];
      walk(dir, prefix, list);
      for (const f of list) {
        const ext = path.extname(f.full);
        const raw = fs.readFileSync(f.full);
        const etag = '"' + crypto.createHash('sha1').update(raw).digest('base64url').slice(0, 16) + '"';
        const entry = { raw, etag, type: MIME[ext] || 'application/octet-stream', ext, full: f.full };
        if (COMPRESS.has(ext) && raw.length > 512) {
          entry.br = zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9 } });
          entry.gz = zlib.gzipSync(raw, { level: 9 });
        }
        files.set(f.url, entry);
      }
    }
  };
  load();

  return {
    reload: load,
    serve(req, res, pathname) {
      if (pathname === '/') pathname = '/index.html';
      const f = files.get(pathname);
      if (!f) return false;
      if (!production) {   // dev: luôn đọc bản mới nhất từ đĩa, không nén
        let raw;
        try { raw = fs.readFileSync(f.full); } catch { return false; }
        res.writeHead(200, { 'content-type': f.type, 'cache-control': 'no-store', ...SECURITY_HEADERS });
        res.end(req.method === 'HEAD' ? undefined : raw);
        return true;
      }
      const headers = {
        'content-type': f.type,
        etag: f.etag,
        // HTML luôn kiểm tra lại; JS/CSS/ảnh được cache nhưng phải xác thực bằng ETag
        'cache-control': f.ext === '.html' ? 'no-cache' : production ? 'public, max-age=300, must-revalidate' : 'no-cache',
        vary: 'accept-encoding',
        ...SECURITY_HEADERS,
      };
      if (req.headers['if-none-match'] === f.etag) { res.writeHead(304, headers); return res.end(), true; }
      const ae = req.headers['accept-encoding'] || '';
      let body = f.raw;
      if (f.br && /\bbr\b/.test(ae)) { body = f.br; headers['content-encoding'] = 'br'; }
      else if (f.gz && /\bgzip\b/.test(ae)) { body = f.gz; headers['content-encoding'] = 'gzip'; }
      headers['content-length'] = body.length;
      res.writeHead(200, headers);
      res.end(req.method === 'HEAD' ? undefined : body);
      return true;
    },
  };
}
