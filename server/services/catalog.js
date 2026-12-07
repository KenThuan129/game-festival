// Danh mục game: tìm kiếm, lọc, sắp xếp, phân trang; wishlist, thư viện, đánh giá, bảng xếp hạng.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { generateCatalog } from '../data/seed/catalog.js';
import { HttpError, clean } from '../lib/http.js';
import { LIMITS } from '../../shared/config.js';

const fold = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
export const finalPrice = (g) => Math.round((g.price * (100 - g.discount)) / 100 / 1000) * 1000;

export class Catalog {
  constructor({ store, dataDir, total, log }) {
    this.store = store;
    const file = path.join(dataDir, 'catalog.json');
    let games;
    if (fs.existsSync(file)) { games = JSON.parse(fs.readFileSync(file, 'utf8')); log.info('catalog: dùng data/catalog.json', { n: games.length }); }
    else games = generateCatalog(total);
    this.games = games.map((g) => ({ ...g, _q: fold(`${g.title} ${g.studio} ${g.tags.join(' ')} ${g.district}`) }));
    this.byId = new Map(this.games.map((g) => [g.id, g]));
    this.tags = [...new Set(this.games.flatMap((g) => g.tags))].sort();
  }

  stats(id) {
    const s = this.store.data.stats;
    return s[id] || (s[id] = { wishlists: 0, owners: 0 });
  }

  get(id) {
    const g = this.byId.get(id);
    if (!g) throw new HttpError(404, 'Không tìm thấy game');
    return g;
  }

  // Bản tóm tắt dùng cho thẻ game.
  card(g, user) {
    const st = this.stats(g.id);
    return {
      id: g.id, title: g.title, studio: g.studio, country: g.country, district: g.district, slot: g.slot,
      color: g.color, icon: g.icon, price: g.price, discount: g.discount, final: finalPrice(g), rating: g.rating,
      tags: g.tags, featured: !!g.featured, wishlists: st.wishlists, owners: st.owners,
      wished: !!user && user.wishlist.includes(g.id), owned: !!user && user.library.includes(g.id),
    };
  }

  detail(id, user) {
    const g = this.get(id);
    const { _q, ...rest } = g;
    return {
      ...rest, ...this.card(g, user),
      reviews: (this.store.data.reviews[id] || []).slice(-30).reverse().map(({ author, text, stars, createdAt }) => ({ author, text, stars, createdAt })),
      reviewCount: (this.store.data.reviews[id] || []).length,
      leaderboard: (this.store.data.scores[id] || []).map(({ name, score }) => ({ name, score })),
    };
  }

  search({ q = '', tag = '', district = '', sort = 'popular', page = 1, limit = LIMITS.PAGE_SIZE, ids = null }, user) {
    let list = this.games;
    if (ids) { const set = new Set(ids); list = list.filter((g) => set.has(g.id)); }
    if (district) list = list.filter((g) => g.district === district);
    if (tag) list = list.filter((g) => g.tags.includes(tag));
    if (q) { const fq = fold(clean(q, 60)); list = list.filter((g) => g._q.includes(fq)); }
    const pop = (g) => { const s = this.stats(g.id); return s.wishlists + s.owners * 2 + (g.featured ? 1000 : 0); };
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
    const items = list.slice((page - 1) * limit, page * limit).map((g) => this.card(g, user));
    return { items, total: list.length, page, pages: Math.ceil(list.length / limit) };
  }

  // Danh sách booth gọn cho bản đồ (tên, màu, biểu tượng theo slot). Cache theo ETag.
  booths() {
    if (!this._booths) {
      const rows = this.games.filter((g) => g.slot != null).sort((a, b) => a.slot - b.slot)
        .map((g) => [g.slot, g.id, g.title, g.studio, g.color, g.icon[0], g.icon[1], g.district]);
      const body = JSON.stringify(rows);
      this._booths = { body, etag: '"' + crypto.createHash('sha1').update(body).digest('base64url').slice(0, 16) + '"' };
    }
    return this._booths;
  }

  toggleWishlist(id, user) {
    const g = this.get(id), st = this.stats(id);
    const i = user.wishlist.indexOf(id);
    if (i >= 0) { user.wishlist.splice(i, 1); st.wishlists = Math.max(0, st.wishlists - 1); }
    else { user.wishlist.push(id); st.wishlists++; }
    this.store.save();
    return this.card(g, user);
  }

  claim(id, user) {
    const g = this.get(id), st = this.stats(id);
    const added = !user.library.includes(id);
    if (added) { user.library.push(id); st.owners++; this.store.save(); }
    return { card: this.card(g, user), added };
  }

  review(id, user, text, stars) {
    this.get(id);
    text = clean(text, LIMITS.REVIEW, true);
    if (text.length < 2) throw new HttpError(400, 'Viết vài chữ nhé');
    stars = Math.max(1, Math.min(5, parseInt(stars, 10) || 5));
    const list = (this.store.data.reviews[id] ||= []);
    const prev = list.find((r) => r.uid === user.uid);
    if (prev) Object.assign(prev, { text, stars, author: user.name, createdAt: Date.now() });
    else list.push({ uid: user.uid, author: user.name, text, stars, createdAt: Date.now() });
    if (list.length > 500) list.splice(0, list.length - 500);
    this.store.save();
  }

  score(id, user, score) {
    this.get(id);
    score = Math.max(0, Math.min(99999, parseInt(score, 10) || 0));
    const lb = (this.store.data.scores[id] ||= []);
    const prev = lb.find((e) => e.uid === user.uid);
    if (prev) { if (score > prev.score) { prev.score = score; prev.name = user.name; } }
    else lb.push({ uid: user.uid, name: user.name, score });
    lb.sort((a, b) => b.score - a.score);
    lb.length = Math.min(lb.length, 10);
    this.store.save();
    const rank = lb.findIndex((e) => e.uid === user.uid) + 1;
    return { rank, leaderboard: lb.map(({ name, score: s }) => ({ name, score: s })) };
  }
}
