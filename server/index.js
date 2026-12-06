// PixelCon server: file tĩnh + REST API (store, diễn đàn) + WebSocket realtime.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import getDb, { save, user } from './db.js';
import { forumCategories, stage } from './seed.js';
import { handleUpgrade } from './ws.js';
import { connect, broadcast, onlineCount, STAGE_EPOCH } from './realtime.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = +process.env.PORT || 3000;
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || 'pixelcon-admin';
const STATIC = { '/': path.join(ROOT, 'client'), '/shared/': path.join(ROOT, 'shared') };
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml',
};

const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, n);
const json = (res, code, obj) => {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(obj));
};
const body = (req) => new Promise((resolve) => {
  let s = '';
  req.on('data', (d) => { s += d; if (s.length > 20000) req.destroy(); });
  req.on('end', () => { try { resolve(JSON.parse(s || '{}')); } catch { resolve({}); } });
});

function publicGame(g, u) {
  const { reviews, leaderboard, ...rest } = g;
  return {
    ...rest, reviewCount: reviews.length,
    wished: !!u && u.wishlist.includes(g.id), owned: !!u && u.library.includes(g.id),
  };
}

async function api(req, res, url) {
  const db = getDb();
  const uid = req.headers['x-uid'];
  const u = user(uid);
  const parts = url.pathname.split('/').filter(Boolean).slice(1); // bỏ "api"
  const M = req.method;

  if (M === 'GET' && parts[0] === 'meta') {
    return json(res, 200, { now: Date.now(), epoch: STAGE_EPOCH, stage, categories: forumCategories, online: onlineCount() });
  }

  if (parts[0] === 'games') {
    if (M === 'GET' && parts.length === 1) return json(res, 200, db.games.map((g) => publicGame(g, u)));
    const g = db.games.find((x) => x.id === parts[1]);
    if (!g) return json(res, 404, { error: 'Không tìm thấy game' });
    if (M === 'GET' && parts.length === 2) {
      return json(res, 200, { ...publicGame(g, u), reviews: g.reviews.slice(-30).reverse(), leaderboard: g.leaderboard });
    }
    if (!u) return json(res, 400, { error: 'Thiếu uid' });
    const b = await body(req);
    if (b.name) u.name = clean(b.name, 16);
    if (M === 'POST' && parts[2] === 'wishlist') {
      const i = u.wishlist.indexOf(g.id);
      if (i >= 0) { u.wishlist.splice(i, 1); g.wishlists--; } else { u.wishlist.push(g.id); g.wishlists++; }
      save();
      return json(res, 200, publicGame(g, u));
    }
    if (M === 'POST' && parts[2] === 'library') {
      if (!u.library.includes(g.id)) {
        u.library.push(g.id); g.owners++;
        broadcast({ t: 'toast', text: `${u.name} vừa thêm ${g.title} vào thư viện 🎮` });
      }
      save();
      return json(res, 200, publicGame(g, u));
    }
    if (M === 'POST' && parts[2] === 'reviews') {
      const text = clean(b.text, 500), stars = Math.max(1, Math.min(5, parseInt(b.stars, 10) || 5));
      if (!text) return json(res, 400, { error: 'Viết vài chữ nhé' });
      g.reviews.push({ author: u.name, text, stars, createdAt: Date.now() });
      save();
      return json(res, 200, { ok: true });
    }
    if (M === 'POST' && parts[2] === 'score') {
      const score = Math.max(0, Math.min(99999, parseInt(b.score, 10) || 0));
      const lb = g.leaderboard;
      const prev = lb.find((e) => e.uid === uid);
      if (prev) { if (score > prev.score) { prev.score = score; prev.name = u.name; } }
      else lb.push({ uid, name: u.name, score });
      lb.sort((a, c) => c.score - a.score);
      lb.length = Math.min(lb.length, 10);
      const rank = lb.findIndex((e) => e.uid === uid) + 1;
      if (rank === 1 && score > 0) broadcast({ t: 'toast', text: `🏆 ${u.name} đứng top 1 demo ${g.title} với ${score} điểm!` });
      save();
      return json(res, 200, { rank, leaderboard: lb.map(({ name, score: s }) => ({ name, score: s })) });
    }
  }

  if (parts[0] === 'me' && M === 'GET') return json(res, 200, u || {});

  if (parts[0] === 'forum') {
    if (M === 'GET' && parts.length === 1) {
      return json(res, 200, db.threads.map(({ replies, ...t }) => ({ ...t, replyCount: replies.length }))
        .sort((a, b) => b.createdAt - a.createdAt));
    }
    if (M === 'POST' && parts.length === 1) {
      if (!u) return json(res, 400, { error: 'Thiếu uid' });
      const b = await body(req);
      if (b.name) u.name = clean(b.name, 16);
      const title = clean(b.title, 120), text = clean(b.body, 4000);
      const cat = forumCategories.some((c) => c.id === b.cat) ? b.cat : 'general';
      if (!title || !text) return json(res, 400, { error: 'Cần tiêu đề và nội dung' });
      const t = { id: 't' + Date.now().toString(36), cat, title, author: u.name, body: text, votes: 0, createdAt: Date.now(), replies: [] };
      db.threads.push(t);
      save();
      broadcast({ t: 'toast', text: `💬 Chủ đề mới: ${title}` });
      return json(res, 200, t);
    }
    const t = db.threads.find((x) => x.id === parts[1]);
    if (!t) return json(res, 404, { error: 'Không tìm thấy chủ đề' });
    if (M === 'GET') return json(res, 200, t);
    if (!u) return json(res, 400, { error: 'Thiếu uid' });
    const b = await body(req);
    if (b.name) u.name = clean(b.name, 16);
    if (M === 'POST' && parts[2] === 'replies') {
      const text = clean(b.body, 2000);
      if (!text) return json(res, 400, { error: 'Trả lời trống' });
      t.replies.push({ author: u.name, body: text, createdAt: Date.now() });
      save();
      return json(res, 200, t);
    }
    if (M === 'POST' && parts[2] === 'vote') {
      t.voters ||= [];
      if (!t.voters.includes(uid)) { t.voters.push(uid); t.votes++; save(); }
      return json(res, 200, { votes: t.votes });
    }
  }

  if (parts[0] === 'announcements' && M === 'GET') return json(res, 200, db.announcements.slice(-20).reverse());
  if (parts[0] === 'admin' && parts[1] === 'announce' && M === 'POST') {
    const b = await body(req);
    if (b.token !== ADMIN_TOKEN) return json(res, 403, { error: 'Sai token' });
    const text = clean(b.text, 200);
    if (!text) return json(res, 400, { error: 'Trống' });
    db.announcements.push({ text, createdAt: Date.now() });
    save();
    broadcast({ t: 'announce', text });
    return json(res, 200, { ok: true });
  }

  return json(res, 404, { error: 'Không có API này' });
}

function serveStatic(req, res, url) {
  let pathname = decodeURIComponent(url.pathname);
  const base = pathname.startsWith('/shared/') ? '/shared/' : '/';
  const dir = STATIC[base];
  if (pathname === '/') pathname = '/index.html';
  const file = path.resolve(dir, '.' + pathname.slice(base.length - 1));
  if (!file.startsWith(dir + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname.startsWith('/api/')) {
    api(req, res, url).catch((e) => { console.error(e); json(res, 500, { error: 'Lỗi server' }); });
  } else serveStatic(req, res, url);
});

server.on('upgrade', (req, sock) => {
  if (new URL(req.url, 'http://x').pathname !== '/ws') return sock.destroy();
  handleUpgrade(req, sock, connect);
});

server.listen(PORT, () => {
  console.log(`🎮 PixelCon đang chạy: http://localhost:${PORT}`);
  console.log(`   Token admin (gửi thông báo toàn server): ${ADMIN_TOKEN}`);
});
