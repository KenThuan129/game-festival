// Diễn đàn: chủ đề, trả lời, upvote, phân trang.
import { HttpError, clean } from '../lib/http.js';
import { LIMITS } from '../../shared/config.js';
import { FORUM_CATEGORIES, seedThreads } from '../data/seed/forum.js';

export class Forum {
  constructor(store) {
    this.store = store;
    if (!Array.isArray(store.data.threads)) { store.data.threads = seedThreads(); store.save(); }
    this.categories = FORUM_CATEGORIES;
  }

  get threads() { return this.store.data.threads; }

  list({ cat = '', sort = 'new', q = '', page = 1, limit = 20 }) {
    let list = this.threads;
    if (cat) list = list.filter((t) => t.cat === cat);
    if (q) { const s = clean(q, 60).toLowerCase(); list = list.filter((t) => t.title.toLowerCase().includes(s)); }
    const last = (t) => (t.replies.length ? t.replies[t.replies.length - 1].createdAt : t.createdAt);
    list = [...list].sort(sort === 'top' ? (a, b) => b.votes - a.votes : (a, b) => last(b) - last(a));
    limit = Math.max(1, Math.min(50, limit | 0)); page = Math.max(1, page | 0);
    const items = list.slice((page - 1) * limit, page * limit)
      .map(({ replies, voters, uid, ...t }) => ({ ...t, replyCount: replies.length, lastAt: last({ replies, createdAt: t.createdAt }) }));
    return { items, total: list.length, page, pages: Math.ceil(list.length / limit) };
  }

  get(id) {
    const t = this.threads.find((x) => x.id === id);
    if (!t) throw new HttpError(404, 'Không tìm thấy chủ đề');
    return t;
  }

  view(id, user) {
    const { voters, uid, ...t } = this.get(id);
    return { ...t, voted: !!user && voters.includes(user.uid) };
  }

  create(user, { cat, title, body }) {
    title = clean(title, LIMITS.THREAD_TITLE);
    body = clean(body, LIMITS.THREAD_BODY, true);
    if (title.length < 4 || body.length < 4) throw new HttpError(400, 'Tiêu đề và nội dung cần ít nhất 4 ký tự');
    const t = {
      id: 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      cat: this.categories.some((c) => c.id === cat) ? cat : 'general',
      title, body, author: user.name, uid: user.uid, votes: 0, voters: [], createdAt: Date.now(), replies: [],
    };
    this.threads.push(t);
    this.store.save();
    return t;
  }

  reply(id, user, body) {
    const t = this.get(id);
    body = clean(body, LIMITS.REPLY, true);
    if (body.length < 2) throw new HttpError(400, 'Trả lời trống');
    t.replies.push({ author: user.name, body, createdAt: Date.now() });
    this.store.save();
    return this.view(id, user);
  }

  vote(id, user) {
    const t = this.get(id);
    if (!t.voters.includes(user.uid)) { t.voters.push(user.uid); t.votes++; this.store.save(); }
    return { votes: t.votes, voted: true };
  }
}
