// Khai báo toàn bộ REST API. Mỗi handler nhận ctx = { req, res, query, params, ...services }.
import { readJson, HttpError, sendJson, clean } from '../lib/http.js';
import { LIMITS } from '../../shared/config.js';
import { PROTOCOL_VERSION } from '../../shared/protocol.js';
import { Router } from '../http/router.js';

export function createRouter({ catalog, users, forum, schedule, layout, room, store, config, limiter }) {
  const r = new Router();
  const q = (ctx, k, d = '') => ctx.query.get(k) ?? d;
  const write = (ctx) => {
    // giới hạn thao tác ghi theo IP để chống spam
    if (!limiter.take(ctx.ip)) throw new HttpError(429, 'Bạn thao tác quá nhanh, thử lại sau giây lát');
  };

  r.get('/api/health', () => ({ ok: true, online: room.count(), uptime: Math.round(process.uptime()), tickMs: +room.stats.tickMs.toFixed(2), maxTickMs: +room.stats.maxTickMs.toFixed(2), rssMB: Math.round(process.memoryUsage().rss / 1048576) }));

  r.get('/api/meta', () => ({
    now: Date.now(),
    protocol: PROTOCOL_VERSION,
    layout,
    schedule: { mode: config.schedule.mode, epoch: schedule.epoch, loopScale: config.schedule.loopScale, tzOffsetMin: config.schedule.tzOffsetMin, dayStartMin: config.schedule.dayStartMin },
    categories: forum.categories,
    tags: catalog.tags,
    online: room.count(),
    totals: { games: catalog.games.length, events: schedule.events.length },
  }));

  r.get('/api/events', () => schedule.events);

  r.get('/api/booths', (ctx) => {
    const b = catalog.booths();
    if (ctx.req.headers['if-none-match'] === b.etag) { ctx.res.writeHead(304, { etag: b.etag }); ctx.res.end(); return; }
    ctx.res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', etag: b.etag, 'cache-control': 'no-cache' });
    ctx.res.end(b.body);
  });

  // ---------- Game ----------
  r.get('/api/games', (ctx) => {
    const user = users.get(ctx.req.headers['x-uid'], false);
    const lib = q(ctx, 'library');
    return catalog.search({
      q: q(ctx, 'q'), tag: q(ctx, 'tag'), district: q(ctx, 'district'), sort: q(ctx, 'sort', 'popular'),
      page: +q(ctx, 'page', 1), limit: +q(ctx, 'limit', LIMITS.PAGE_SIZE),
      ids: lib === 'owned' ? user?.library || [] : lib === 'wished' ? user?.wishlist || [] : null,
    }, user);
  });
  r.get('/api/games/:id', (ctx) => catalog.detail(ctx.params.id, users.get(ctx.req.headers['x-uid'], false)));
  r.post('/api/games/:id/wishlist', async (ctx) => { write(ctx); const u = users.require(ctx.req, await readJson(ctx.req)); return catalog.toggleWishlist(ctx.params.id, u); });
  r.post('/api/games/:id/library', async (ctx) => {
    write(ctx);
    const u = users.require(ctx.req, await readJson(ctx.req));
    const { card, added } = catalog.claim(ctx.params.id, u);
    if (added) room.toastNear(u.uid, `${u.name} vừa thêm ${card.title} vào thư viện 🎮`);
    return card;
  });
  r.post('/api/games/:id/reviews', async (ctx) => {
    write(ctx);
    const body = await readJson(ctx.req);
    const u = users.require(ctx.req, body);
    catalog.review(ctx.params.id, u, body.text, body.stars);
    return { ok: true };
  });
  r.post('/api/games/:id/score', async (ctx) => {
    write(ctx);
    const body = await readJson(ctx.req);
    const u = users.require(ctx.req, body);
    const res = catalog.score(ctx.params.id, u, body.score);
    if (res.rank === 1 && body.score > 0) room.broadcastToast(`🏆 ${u.name} đứng top 1 demo ${catalog.get(ctx.params.id).title}!`);
    return res;
  });

  r.get('/api/me', (ctx) => {
    const u = users.get(ctx.req.headers['x-uid'], false);
    return u ? { name: u.name, wishlist: u.wishlist, library: u.library } : { wishlist: [], library: [] };
  });

  // ---------- Diễn đàn ----------
  r.get('/api/forum', (ctx) => forum.list({ cat: q(ctx, 'cat'), sort: q(ctx, 'sort', 'new'), q: q(ctx, 'q'), page: +q(ctx, 'page', 1) }));
  r.post('/api/forum', async (ctx) => {
    write(ctx);
    const body = await readJson(ctx.req, 32 * 1024);
    const u = users.require(ctx.req, body);
    const t = forum.create(u, body);
    room.broadcastToast(`💬 Chủ đề mới: ${t.title}`);
    return forum.view(t.id, u);
  });
  r.get('/api/forum/:id', (ctx) => forum.view(ctx.params.id, users.get(ctx.req.headers['x-uid'], false)));
  r.post('/api/forum/:id/replies', async (ctx) => { write(ctx); const body = await readJson(ctx.req, 32 * 1024); return forum.reply(ctx.params.id, users.require(ctx.req, body), body.body); });
  r.post('/api/forum/:id/vote', async (ctx) => { write(ctx); return forum.vote(ctx.params.id, users.require(ctx.req, await readJson(ctx.req))); });

  // ---------- Thông báo & quản trị ----------
  r.get('/api/announcements', () => store.data.announcements.slice(-20).reverse());
  r.post('/api/admin/announce', async (ctx) => {
    const body = await readJson(ctx.req);
    const token = ctx.req.headers.authorization?.replace(/^Bearer\s+/i, '') || body.token;
    if (!config.adminToken || token !== config.adminToken) throw new HttpError(403, 'Không có quyền');
    const text = clean(body.text, 200);
    if (!text) throw new HttpError(400, 'Nội dung trống');
    store.data.announcements.push({ text, createdAt: Date.now() });
    if (store.data.announcements.length > 200) store.data.announcements.splice(0, 50);
    store.save();
    room.announce(text);
    return { ok: true, delivered: room.count() };
  });

  return r;
}

export { sendJson };
