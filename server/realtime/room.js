// Phòng realtime cho toàn bộ hội chợ.
//
// Thiết kế cho ~1000 người:
//  - Quản lý vùng quan tâm (AOI): người chơi được xếp vào lưới ô 256px; mỗi tick, client chỉ nhận
//    những người trong khung nhìn của mình (+ vùng đệm), tối đa NET.MAX_VISIBLE người gần nhất.
//  - Snapshot dạng chênh lệch: chỉ gửi người mới vào tầm nhìn (a), người vừa di chuyển (u), người rời đi (r).
//  - Server có quyền quyết định: kiểm tra tốc độ, va chạm, điểm dịch chuyển hợp lệ; sửa vị trí khi sai.
//  - Giới hạn tần suất theo từng loại tin; client nghẽn mạng sẽ bị bỏ bớt snapshot thay vì làm chậm cả server.
import { NET, MOVE, LIMITS, REACTIONS } from '../../shared/config.js';
import { C, S, ERR, PROTOCOL_VERSION } from '../../shared/protocol.js';
import { blocked, warpTarget } from '../../shared/world/layout.js';
import { TokenBucket } from '../lib/ratelimit.js';
import { clean, isUid } from '../lib/http.js';

const CELL = NET.AOI_CELL;
const cellKey = (x, y) => Math.floor(x / CELL) * 65536 + Math.floor(y / CELL);

export class Room {
  constructor({ world, log, maxPlayers }) {
    this.world = world;
    this.log = log;
    this.maxPlayers = maxPlayers;
    this.clients = new Map();   // id -> client
    this.grid = new Map();      // cellKey -> Set<client>
    this.nextId = 1;
    this.lastOnline = -1;
    this.globalToast = new TokenBucket(0.5, 3);
    this.stats = { tickMs: 0, maxTickMs: 0, sent: 0 };
    this.timer = setInterval(() => this.tick(), NET.TICK_MS);
    this.onlineTimer = setInterval(() => this.pushOnline(), 5000);
  }

  count() { return this.clients.size; }

  stop() { clearInterval(this.timer); clearInterval(this.onlineTimer); for (const c of this.clients.values()) c.sock.close(1001); }

  // ---------- Kết nối ----------
  connect(sock, ip) {
    const id = this.nextId++;
    const c = {
      id, sock, ip, joined: false, uid: null, p: null, cell: null,
      view: { w: 960, h: 600 }, known: new Map(), lastMoveAt: Date.now(), warpAt: 0,
      rl: {
        msg: new TokenBucket(60, 90), move: new TokenBucket(30, 45), chat: new TokenBucket(1, 4),
        global: new TokenBucket(1 / 6, 2), react: new TokenBucket(3, 6), view: new TokenBucket(2, 4),
      },
    };
    sock.on('message', (raw) => {
      if (!c.rl.msg.take()) return;
      let m;
      try { m = JSON.parse(raw); } catch { return; }
      if (!m || typeof m.t !== 'string') return;
      try { this.handle(c, m); } catch (e) { this.log.error('room.handle', { err: e.stack }); }
    });
    sock.on('close', () => this.leave(c));
  }

  handle(c, m) {
    if (!c.joined) {
      if (m.t !== C.JOIN) return;
      if (m.v !== PROTOCOL_VERSION) { c.sock.send({ t: S.ERROR, code: ERR.VERSION, text: 'Phiên bản mới đã có, vui lòng tải lại trang.' }); return c.sock.close(4000); }
      if (this.clients.size >= this.maxPlayers) { c.sock.send({ t: S.ERROR, code: ERR.FULL, text: 'Hội chợ đang đông, thử lại sau ít phút nhé.' }); return c.sock.close(4001); }
      return this.join(c, m);
    }
    switch (m.t) {
      case C.MOVE: return c.rl.move.take() && this.move(c, m);
      case C.VIEW: if (c.rl.view.take()) { c.view.w = Math.min(NET.MAX_VIEW_W, Math.max(200, +m.w || 0)); c.view.h = Math.min(NET.MAX_VIEW_H, Math.max(200, +m.h || 0)); } return;
      case C.CHAT: return this.chat(c, m);
      case C.REACT: if (c.rl.react.take() && REACTIONS.includes(m.e)) this.sendNear(c.p.x, c.p.y, NET.NEARBY_CHAT_RADIUS, { t: S.REACT, id: c.id, e: m.e }); return;
      case C.WARP: return this.warp(c, m);
      case C.PING: return c.sock.send({ t: S.PONG, n: m.n, now: Date.now() });
    }
  }

  join(c, m) {
    const spawn = this.world.spawn;
    let x = spawn.x + Math.round(Math.random() * 80 - 40), y = spawn.y + Math.round(Math.random() * 30 - 15);
    if (blocked(this.world, x, y)) { x = spawn.x; y = spawn.y; }
    c.uid = isUid(m.uid) ? m.uid : null;
    c.p = { id: c.id, name: clean(m.name, LIMITS.NAME) || 'Khách ' + c.id, skin: Math.abs(parseInt(m.skin, 10) || 0) % LIMITS.SKINS, x, y, d: 1, mv: 0, ver: 1 };
    c.joined = true;
    this.clients.set(c.id, c);
    this.place(c);
    c.sock.send({ t: S.WELCOME, id: c.id, now: Date.now(), me: this.pub(c.p), online: this.clients.size });
  }

  leave(c) {
    if (!c.joined) return;
    c.joined = false;
    this.clients.delete(c.id);
    this.grid.get(c.cell)?.delete(c);
  }

  place(c) {
    const k = cellKey(c.p.x, c.p.y);
    if (k === c.cell) return;
    this.grid.get(c.cell)?.delete(c);
    let set = this.grid.get(k);
    if (!set) this.grid.set(k, (set = new Set()));
    set.add(c);
    c.cell = k;
  }

  pub(p) { return [p.id, Math.round(p.x), Math.round(p.y), p.d, p.mv, p.skin, p.name]; }

  // ---------- Di chuyển ----------
  move(c, m) {
    const x = +m.x, y = +m.y, now = Date.now();
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const dt = Math.min(0.5, Math.max(0.016, (now - c.lastMoveAt) / 1000));
    c.lastMoveAt = now;
    const dist = Math.hypot(x - c.p.x, y - c.p.y);
    if (dist > MOVE.SPEED * MOVE.SPRINT * dt * 1.5 + 8 || blocked(this.world, x, y)) {
      c.sock.send({ t: S.CORRECT, x: Math.round(c.p.x), y: Math.round(c.p.y) });
      return;
    }
    c.p.x = x; c.p.y = y; c.p.d = m.d < 0 ? -1 : 1; c.p.mv = m.mv ? 1 : 0; c.p.ver++;
    this.place(c);
  }

  warp(c, m) {
    const now = Date.now();
    if (now - c.warpAt < NET.WARP_COOLDOWN_MS) return;
    const target = warpTarget(this.world, m.to);
    if (!target || blocked(this.world, target.x, target.y)) return c.sock.send({ t: S.ERROR, code: ERR.BAD, text: 'Không dịch chuyển tới đó được.' });
    c.warpAt = now;
    c.p.x = target.x + Math.round(Math.random() * 16 - 8); c.p.y = target.y; c.p.mv = 0; c.p.ver++;
    if (blocked(this.world, c.p.x, c.p.y)) c.p.x = target.x;
    this.place(c);
    c.lastMoveAt = now;
    c.sock.send({ t: S.CORRECT, x: c.p.x, y: c.p.y, warp: 1 });
  }

  // ---------- Chat ----------
  chat(c, m) {
    const text = clean(m.text, LIMITS.CHAT);
    if (!text) return;
    const global = m.ch === 'global';
    if (!c.rl.chat.take() || (global && !c.rl.global.take())) {
      return c.sock.send({ t: S.TOAST, kind: 'warn', text: global ? 'Kênh toàn server: tối đa 1 tin mỗi 6 giây.' : 'Bạn chat hơi nhanh, chờ chút nhé.' });
    }
    const msg = JSON.stringify({ t: S.CHAT, id: c.id, name: c.p.name, ch: global ? 'global' : 'near', text });
    if (global) for (const o of this.clients.values()) o.sock.send(msg);
    else this.sendNear(c.p.x, c.p.y, NET.NEARBY_CHAT_RADIUS, msg);
  }

  // Gửi cho mọi người trong bán kính r quanh (x, y).
  sendNear(x, y, r, msg) {
    const data = typeof msg === 'string' ? msg : JSON.stringify(msg);
    for (const o of this.query(x - r, y - r, r * 2, r * 2)) {
      if (Math.hypot(o.p.x - x, o.p.y - y) <= r) o.sock.send(data);
    }
  }

  query(x, y, w, h) {
    const out = [];
    const x0 = Math.floor(x / CELL), y0 = Math.floor(y / CELL), x1 = Math.floor((x + w) / CELL), y1 = Math.floor((y + h) / CELL);
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const set = this.grid.get(cx * 65536 + cy);
      if (set) for (const o of set) out.push(o);
    }
    return out;
  }

  // ---------- Thông báo ----------
  broadcastToast(text) {
    if (!this.globalToast.take()) return;
    const msg = JSON.stringify({ t: S.TOAST, text });
    for (const o of this.clients.values()) o.sock.send(msg);
  }

  toastNear(uid, text) {
    for (const o of this.clients.values()) {
      if (o.uid === uid) return this.sendNear(o.p.x, o.p.y, NET.NEARBY_CHAT_RADIUS, { t: S.TOAST, text });
    }
  }

  announce(text) {
    const msg = JSON.stringify({ t: S.ANNOUNCE, text });
    for (const o of this.clients.values()) o.sock.send(msg);
  }

  pushOnline() {
    const n = this.clients.size;
    if (n === this.lastOnline) return;
    this.lastOnline = n;
    const msg = JSON.stringify({ t: S.ONLINE, n });
    for (const o of this.clients.values()) o.sock.sendVolatile(msg);
  }

  // Người chơi gần nhất trong khung nhìn: duyệt ô theo vòng từ tâm ra, dừng khi đủ MAX_VISIBLE.
  visibleFor(c) {
    const vw = c.view.w / 2 + NET.AOI_MARGIN, vh = c.view.h / 2 + NET.AOI_MARGIN;
    const px = c.p.x, py = c.p.y;
    const cx = Math.floor(px / CELL), cy = Math.floor(py / CELL);
    const x0 = Math.floor((px - vw) / CELL), x1 = Math.floor((px + vw) / CELL);
    const y0 = Math.floor((py - vh) / CELL), y1 = Math.floor((py + vh) / CELL);
    const maxRing = Math.max(cx - x0, x1 - cx, cy - y0, y1 - cy);
    const out = [], cap = this.visibleCap;
    for (let k = 0; k <= maxRing && out.length < cap; k++) {
      for (let gy = cy - k; gy <= cy + k; gy++) {
        if (gy < y0 || gy > y1) continue;
        const edge = gy === cy - k || gy === cy + k;
        for (let gx = cx - k; gx <= cx + k; gx += edge ? 1 : 2 * k || 1) {
          if (gx < x0 || gx > x1) continue;
          const set = this.grid.get(gx * 65536 + gy);
          if (!set) continue;
          for (const o of set) {
            if (Math.abs(o.p.x - px) <= vw && Math.abs(o.p.y - py) <= vh) out.push(o);
          }
        }
      }
    }
    if (out.length > cap) out.length = cap;
    return out;
  }

  // Chuỗi JSON của người chơi được cache theo phiên bản để không stringify lặp lại cho mỗi client.
  enc(p) {
    if (p._ev !== p.ver) {
      p._ev = p.ver;
      const x = Math.round(p.x), y = Math.round(p.y);
      p._u = `[${p.id},${x},${y},${p.d},${p.mv}]`;
      p._a = `[${p.id},${x},${y},${p.d},${p.mv},${p.skin},${JSON.stringify(p.name)}]`;
    }
    return p;
  }

  // ---------- Vòng lặp snapshot ----------
  tick() {
    const t0 = performance.now();
    let sent = 0;
    // Tải cao: giảm số người hiển thị và gửi snapshot xen kẽ (mỗi client 1/2 số tick).
    this.visibleCap = Math.max(40, Math.min(NET.MAX_VISIBLE, Math.floor(70000 / Math.max(1, this.clients.size))));
    const stagger = this.stats.tickMs > NET.TICK_MS * 0.5 ? 2 : 1;
    this.tickNo = (this.tickNo || 0) + 1;
    for (const c of this.clients.values()) {
      if (stagger > 1 && (c.id + this.tickNo) % stagger) continue;
      const near = this.visibleFor(c);
      const a = [], u = [], r = [], aIds = [];
      const seen = new Set();
      for (const o of near) {
        const p = o.p;
        seen.add(p.id);
        const ver = c.known.get(p.id);
        if (ver === p.ver) continue;
        this.enc(p);
        if (ver === undefined) { a.push(p._a); aIds.push(p.id); } else u.push(p._u);
        c.known.set(p.id, p.ver);
      }
      if (c.known.size > seen.size) for (const id of c.known.keys()) if (!seen.has(id)) { r.push(id); c.known.delete(id); }
      if (!a.length && !u.length && !r.length) continue;
      let msg = `{"t":"${S.SNAP}"`;
      if (a.length) msg += `,"a":[${a.join(',')}]`;
      if (u.length) msg += `,"u":[${u.join(',')}]`;
      if (r.length) msg += `,"r":[${r.join(',')}]`;
      msg += '}';
      // client nghẽn: đánh dấu cần gửi lại ở tick sau
      if (!c.sock.sendVolatile(msg)) {
        for (const id of seen) if (c.known.has(id)) c.known.set(id, -1);
        for (const id of aIds) c.known.delete(id);
      }
      else sent++;
    }
    const ms = performance.now() - t0;
    this.stats.tickMs = stagger > 1 ? ms * 2 * 0.5 + this.stats.tickMs * 0.5 : ms; this.stats.maxTickMs = Math.max(this.stats.maxTickMs * 0.98, ms); this.stats.sent = sent;
    if (ms > NET.TICK_MS * 0.8 && this.tickNo % 30 === 0) this.log.warn('room: tick chậm', { ms: Math.round(ms), players: this.clients.size });
  }
}
