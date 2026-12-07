// Người dùng khách: định danh bằng uid lưu trên trình duyệt. Bản sau có thể thay bằng đăng nhập thật.
import { HttpError, clean, isUid } from '../lib/http.js';
import { LIMITS } from '../../shared/config.js';

export class Users {
  constructor(store) { this.store = store; }

  get(uid, create = true) {
    if (!isUid(uid)) return null;
    let u = this.store.data.users[uid];
    if (!u && create) { u = this.store.data.users[uid] = { name: 'Khách', wishlist: [], library: [], createdAt: Date.now() }; this.store.save(); }
    if (u) Object.defineProperty(u, 'uid', { value: uid, enumerable: false, configurable: true });
    return u || null;
  }

  require(req, body) {
    const u = this.get(req.headers['x-uid']);
    if (!u) throw new HttpError(401, 'Thiếu định danh người dùng');
    const name = clean(body?.name, LIMITS.NAME);
    if (name && name !== u.name) { u.name = name; this.store.save(); }
    return u;
  }
}
