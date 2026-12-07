// Bản tĩnh (GitHub Pages, không có backend): chạy dữ liệu hội chợ, store, diễn đàn và phòng chơi ngay trong trình duyệt.
// Dùng lại đúng mã sinh dữ liệu của server, nên bản tĩnh và bản có server hiển thị cùng thế giới, cùng lịch sự kiện.
// Dữ liệu người dùng (thư viện, đánh giá, diễn đàn, điểm demo) lưu trong localStorage của máy đó.
import { generateCatalog } from '../../server/data/seed/catalog.js';
import { generateEvents } from '../../server/data/seed/events.js';
import { FORUM_CATEGORIES, seedThreads } from '../../server/data/seed/forum.js';
import { createWorld } from '../../server/services/world.js';
import { LIMITS, REACTIONS } from '../../shared/config.js';
import { C, S, PROTOCOL_VERSION } from '../../shared/protocol.js';
import { warpTarget, blocked } from '../../shared/world/layout.js';
import { rng } from '../../shared/rng.js';
import { fold } from './util.js';

// Cấu hình giống mặc định của server (server/config.js)
const CFG = { seed: 2026, booths: 520, schedule: { mode: 'loop', epoch: Date.UTC(2026, 0, 1), loopScale: 0.12, tzOffsetMin: 420, dayStartMin: 540 } };
const KEY = 'pc_local_v1';

class HttpError extends Error {}
const clean = (s, max, nl = false) => String(s ?? '').replace(nl ? /[^\S\n]+/g : /\s+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);
const finalPrice = (g) => Math.round((g.price * (100 - g.discount)) / 100 / 1000) * 1000;

// ---------- Dữ liệu ----------
const games = generateCatalog(CFG.booths).map((g) => ({ ...g, _q: fold(`${g.title} ${g.studio} ${g.tags.join(' ')} ${g.district}`) }));
const byId = new Map(games.map((g) => [g.id, g]));
const { world, layout } = createWorld({ games }, CFG.seed);
const events = generateEvents(games);
const tags = [...new Set(games.flatMap((g) => g.tags))].sort();

const db = load();
function load() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(KEY)); } catch { /* dữ liệu hỏng: tạo mới */ }
  if (!d || d.v !== 1) d = { v: 1, wishlist: [], library: [], reviews: {}, scores: {}, threads: seedThreads() };
  return d;
}
let saveT;
const save = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* hết dung lượng */ } }, 300); };

// Số liệu "cộng đồng" mẫu, tất định theo game để store trông sống động
function stats(g) {
  const R = rng([...g.id].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7));
  const base = g.featured ? 400 : 20;
  return { wishlists: Math.floor(base + R() * base * 2) + (db.wishlist.includes(g.id) ? 1 : 0), owners: Math.floor(base / 2 + R() * base) + (db.library.includes(g.id) ? 1 : 0) };
}
function seededBoard(g) {
  const R = rng(g.title.length * 977 + g.rating * 100);
  const names = ['Mai', 'Tú', 'Linh', 'Khoa', 'Vy', 'Phong', 'Nhi', 'Quân'];
  return [0, 1, 2].map(() => ({ name: names[Math.floor(R() * names.length)], score: Math.floor(3 + R() * 25) })).sort((a, b) => b.score - a.score);
}
const board = (id) => (db.scores[id] ||= seededBoard(byId.get(id)));

function card(g) {
  const st = stats(g);
  return {
    id: g.id, title: g.title, studio: g.studio, country: g.country, district: g.district, slot: g.slot,
    color: g.color, icon: g.icon, price: g.price, discount: g.discount, final: finalPrice(g), rating: g.rating,
    tags: g.tags, featured: !!g.featured, wishlists: st.wishlists, owners: st.owners,
    wished: db.wishlist.includes(g.id), owned: db.library.includes(g.id),
  };
}
function getGame(id) { const g = byId.get(id); if (!g) throw new HttpError('Không tìm thấy game'); return g; }

function search({ q = '', tag = '', district = '', sort = 'popular', page = 1, limit = LIMITS.PAGE_SIZE, library = '' }) {
  let list = games;
  if (library === 'owned') list = list.filter((g) => db.library.includes(g.id));
  if (library === 'wished') list = list.filter((g) => db.wishlist.includes(g.id));
  if (district) list = list.filter((g) => g.district === district);
  if (tag) list = list.filter((g) => g.tags.includes(tag));
  if (q) { const fq = fold(clean(q, 60)); list = list.filter((g) => g._q.includes(fq)); }
  const pop = (g) => { const s = stats(g); return s.wishlists + s.owners * 2 + (g.featured ? 1000 : 0); };
  const sorters = {
    popular: (a, b) => pop(b) - pop(a) || b.rating - a.rating,
    rating: (a, b) => b.rating - a.rating,
    sale: (a, b) => b.discount - a.discount || b.rating - a.rating,
    price: (a, b) => finalPrice(a) - finalPrice(b),
    new: (a, b) => (b.release > a.release ? 1 : -1),
    name: (a, b) => a.title.localeCompare(b.title),
  };
  list = [...list].sort(sorters[sort] || sorters.popular);
  limit = Math.max(1, Math.min(LIMITS.PAGE_MAX, limit | 0));
  page = Math.max(1, page | 0);
  return { items: list.slice((page - 1) * limit, page * limit).map(card), total: list.length, page, pages: Math.ceil(list.length / limit) };
}

// ---------- Diễn đàn ----------
const lastAt = (t) => (t.replies.length ? t.replies[t.replies.length - 1].createdAt : t.createdAt);
function forumList({ cat = '', sort = 'new', q = '', page = 1 }) {
  let list = db.threads;
  if (cat) list = list.filter((t) => t.cat === cat);
  if (q) { const s = fold(clean(q, 60)); list = list.filter((t) => fold(t.title).includes(s)); }
  list = [...list].sort(sort === 'top' ? (a, b) => b.votes - a.votes : (a, b) => lastAt(b) - lastAt(a));
  const limit = 20; page = Math.max(1, page | 0);
  return { items: list.slice((page - 1) * limit, page * limit).map(({ replies, voters, ...t }) => ({ ...t, replyCount: replies.length, lastAt: lastAt({ replies, createdAt: t.createdAt }) })), total: list.length, page, pages: Math.ceil(list.length / limit) };
}
function thread(id) { const t = db.threads.find((x) => x.id === id); if (!t) throw new HttpError('Không tìm thấy chủ đề'); return t; }
const view = (t) => { const { voters, ...rest } = t; return { ...rest, voted: !!t.votedLocal }; };

// ---------- REST giả lập ----------
const ROUTES = [
  ['GET', /^\/meta$/, () => ({ now: Date.now(), protocol: PROTOCOL_VERSION, layout, schedule: CFG.schedule, categories: FORUM_CATEGORIES, tags, online: 1, totals: { games: games.length, events: events.length } })],
  ['GET', /^\/booths$/, () => games.filter((g) => g.slot != null).sort((a, b) => a.slot - b.slot).map((g) => [g.slot, g.id, g.title, g.studio, g.color, g.icon[0], g.icon[1], g.district])],
  ['GET', /^\/events$/, () => events],
  ['GET', /^\/games$/, (_, q) => search(q)],
  ['GET', /^\/games\/([^/]+)$/, ([id]) => {
    const { _q, ...g } = getGame(id);
    const reviews = db.reviews[id] || [];
    return { ...g, ...card(g), reviews: reviews.slice(-30).reverse(), reviewCount: reviews.length, leaderboard: board(id).map(({ name, score }) => ({ name, score })) };
  }],
  ['POST', /^\/games\/([^/]+)\/wishlist$/, ([id]) => {
    getGame(id);
    const i = db.wishlist.indexOf(id);
    if (i >= 0) db.wishlist.splice(i, 1); else db.wishlist.push(id);
    save(); return card(byId.get(id));
  }],
  ['POST', /^\/games\/([^/]+)\/library$/, ([id]) => { getGame(id); if (!db.library.includes(id)) db.library.push(id); save(); return card(byId.get(id)); }],
  ['POST', /^\/games\/([^/]+)\/reviews$/, ([id], _, b) => {
    getGame(id);
    const text = clean(b.text, LIMITS.REVIEW, true);
    if (text.length < 2) throw new HttpError('Viết vài chữ nhé');
    const stars = Math.max(1, Math.min(5, parseInt(b.stars, 10) || 5));
    const list = (db.reviews[id] ||= []);
    const prev = list.find((r) => r.mine);
    if (prev) Object.assign(prev, { text, stars, author: b.name, createdAt: Date.now() });
    else list.push({ mine: true, author: b.name, text, stars, createdAt: Date.now() });
    save(); return { ok: true };
  }],
  ['POST', /^\/games\/([^/]+)\/score$/, ([id], _, b) => {
    getGame(id);
    const score = Math.max(0, Math.min(99999, parseInt(b.score, 10) || 0));
    const lb = board(id);
    const prev = lb.find((e) => e.mine);
    if (prev) { if (score > prev.score) Object.assign(prev, { score, name: b.name }); } else lb.push({ mine: true, name: b.name, score });
    lb.sort((a, c) => c.score - a.score); lb.length = Math.min(lb.length, 10);
    save();
    return { rank: lb.findIndex((e) => e.mine) + 1, leaderboard: lb.map(({ name, score: s }) => ({ name, score: s })) };
  }],
  ['GET', /^\/me$/, () => ({ wishlist: db.wishlist, library: db.library })],
  ['GET', /^\/forum$/, (_, q) => forumList(q)],
  ['POST', /^\/forum$/, (_, __, b) => {
    const title = clean(b.title, LIMITS.THREAD_TITLE), body = clean(b.body, LIMITS.THREAD_BODY, true);
    if (title.length < 4 || body.length < 4) throw new HttpError('Tiêu đề và nội dung cần ít nhất 4 ký tự');
    const t = { id: 'l' + Date.now().toString(36), cat: FORUM_CATEGORIES.some((c) => c.id === b.cat) ? b.cat : 'general', title, body, author: b.name, votes: 0, voters: [], createdAt: Date.now(), replies: [] };
    db.threads.push(t); save(); return view(t);
  }],
  ['GET', /^\/forum\/([^/]+)$/, ([id]) => view(thread(id))],
  ['POST', /^\/forum\/([^/]+)\/replies$/, ([id], _, b) => {
    const t = thread(id), body = clean(b.body, LIMITS.REPLY, true);
    if (body.length < 2) throw new HttpError('Trả lời trống');
    t.replies.push({ author: b.name, body, createdAt: Date.now() }); save(); return view(t);
  }],
  ['POST', /^\/forum\/([^/]+)\/vote$/, ([id]) => { const t = thread(id); if (!t.votedLocal) { t.votedLocal = true; t.votes++; save(); } return { votes: t.votes, voted: true }; }],
  ['GET', /^\/announcements$/, () => []],
];

export function localApi(method, fullPath, body) {
  const [path, qs = ''] = fullPath.split('?');
  const q = Object.fromEntries(new URLSearchParams(qs));
  for (const [m, re, fn] of ROUTES) {
    if (m !== method) continue;
    const hit = path.match(re);
    if (hit) return structuredClone(fn(hit.slice(1).map(decodeURIComponent), q, body || {}));
  }
  throw new HttpError('Bản tĩnh không hỗ trợ chức năng này');
}

// ---------- Phòng chơi giả lập (một người) ----------
export class LocalRoom {
  constructor(emit) { this.emit = (m) => setTimeout(() => emit(m), 0); this.p = null; this.warpAt = 0; }
  handle(m) {
    switch (m.t) {
      case C.JOIN: {
        const s = world.spawn;
        this.p = { id: 1, name: clean(m.name, LIMITS.NAME) || 'Khách', skin: Math.abs(m.skin | 0) % LIMITS.SKINS, x: s.x, y: s.y };
        this.emit({ t: S.WELCOME, id: 1, now: Date.now(), me: [1, s.x, s.y, 1, 0, this.p.skin, this.p.name], online: 1 });
        this.emit({ t: S.TOAST, kind: 'warn', text: 'Bản thử nghiệm tĩnh: chưa có người chơi khác online, dữ liệu lưu trên máy bạn.' });
        return;
      }
      case C.MOVE: if (this.p) { this.p.x = +m.x; this.p.y = +m.y; } return;
      case C.CHAT: {
        const text = clean(m.text, LIMITS.CHAT);
        if (text && this.p) this.emit({ t: S.CHAT, id: 1, name: this.p.name, ch: m.ch === 'global' ? 'global' : 'near', text });
        return;
      }
      case C.REACT: if (REACTIONS.includes(m.e)) this.emit({ t: S.REACT, id: 1, e: m.e }); return;
      case C.WARP: {
        const now = Date.now();
        if (now - this.warpAt < 1000) return;
        const t = warpTarget(world, m.to);
        if (!t || blocked(world, t.x, t.y)) return this.emit({ t: S.ERROR, code: 'bad', text: 'Không dịch chuyển tới đó được.' });
        this.warpAt = now;
        this.emit({ t: S.CORRECT, x: t.x, y: t.y, warp: 1 });
        return;
      }
      case C.PING: this.emit({ t: S.PONG, n: m.n, now: Date.now() }); return;
    }
  }
}
