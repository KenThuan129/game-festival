// Phiên chơi: người chơi trong tầm nhìn, di chuyển dự đoán phía client, xử lý tin realtime,
// vùng tương tác, dịch chuyển và điểm chỉ đường.
import { MOVE, NET, REACTIONS } from '../../shared/config.js';
import { C, S } from '../../shared/protocol.js';
import { blocked, zoneAt, warpTarget } from '../../shared/world/layout.js';
import { app, bus } from '../core/store.js';
import { net } from '../core/net.js';
import { moveVector } from '../core/input.js';
import { burst, sparkle } from './effects.js';

export const players = new Map(); // id -> người chơi hiển thị
let lastSent = 0, dirty = false, lastZoneId = null;

export const me = () => players.get(app.myId);

function upsert(id, x, y, d, mv, skin, name) {
  let p = players.get(id);
  if (!p) { p = { id, x, y, rx: x, ry: y, d, mv, skin, name }; players.set(id, p); return p; }
  if (Math.hypot(x - p.rx, y - p.ry) > 300) { p.rx = x; p.ry = y; }  // dịch chuyển xa: nhảy ngay
  p.x = x; p.y = y; p.d = d; p.mv = mv;
  if (skin !== undefined) { p.skin = skin; p.name = name; }
  return p;
}

export function initSession() {
  bus.on('msg:' + S.WELCOME, (m) => {
    app.myId = m.id;
    app.clock.offset = m.now - Date.now();
    players.clear();
    const [id, x, y, d, mv, skin, name] = m.me;
    upsert(id, x, y, d, mv, skin, name);
    app.online = m.online;
    bus.emit('online', m.online);
    bus.emit('welcome');
    net.ping();
  });
  bus.on('msg:' + S.SNAP, (m) => {
    if (m.a) for (const [id, x, y, d, mv, skin, name] of m.a) if (id !== app.myId) upsert(id, x, y, d, mv, skin, name);
    if (m.u) for (const [id, x, y, d, mv] of m.u) if (id !== app.myId && players.has(id)) upsert(id, x, y, d, mv);
    if (m.r) for (const id of m.r) if (id !== app.myId) players.delete(id);
  });
  bus.on('msg:' + S.CORRECT, (m) => {
    const p = me();
    if (!p) return;
    if (m.warp) burst(p.x, p.y - 10, ['#38e1ff', '#ff4fb4', '#ffffff'], 30);
    p.x = p.rx = m.x; p.y = p.ry = m.y;
    if (m.warp) { burst(p.x, p.y - 10, ['#38e1ff', '#ffcf4a', '#ffffff'], 46, 90); bus.emit('warped'); }
    checkZone(p);
  });
  bus.on('msg:' + S.CHAT, (m) => {
    const p = players.get(m.id);
    if (p) { p.bubble = m.text; p.bubbleUntil = performance.now() + 5500; }
    bus.emit('chat', m);
  });
  bus.on('msg:' + S.REACT, (m) => {
    const p = players.get(m.id);
    if (p) { p.emote = m.e; p.emoteUntil = performance.now() + 1800; }
    bus.emit('react', m);
  });
  bus.on('msg:' + S.ONLINE, (m) => { app.online = m.n; bus.emit('online', m.n); });
  bus.on('msg:' + S.TOAST, (m) => bus.emit('toast', { text: m.text, kind: m.kind }));
  bus.on('msg:' + S.ANNOUNCE, (m) => bus.emit('announce', m.text));
  bus.on('msg:' + S.ERROR, (m) => bus.emit('toast', { text: m.text, kind: 'error' }));
}

export function sendView(w, h) { net.send({ t: C.VIEW, w: Math.round(w), h: Math.round(h) }); }
export function react(i) { const e = REACTIONS[i]; if (e) net.send({ t: C.REACT, e }); }
export function chat(text, ch) { net.send({ t: C.CHAT, text, ch }); }

// Dịch chuyển tức thời tới booth/điểm mốc (server kiểm tra hợp lệ).
export function warp(to) {
  const p = me();
  if (p) burst(p.x, p.y - 10, ['#38e1ff', '#ff4fb4'], 24);
  net.send({ t: C.WARP, to });
  app.waypoint = null;
  bus.emit('waypoint', null);
}

// Đặt điểm chỉ đường (mũi tên dẫn hướng trên màn hình).
export function setWaypoint(to, label) {
  const t = typeof to === 'string' ? warpTarget(app.world, to) : to;
  app.waypoint = t ? { ...t, label } : null;
  bus.emit('waypoint', app.waypoint);
}

function checkZone(p) {
  const z = zoneAt(app.world, p.x, p.y);
  app.zone = z;
  const id = z ? z.id : null;
  if (id !== lastZoneId) {
    lastZoneId = id;
    bus.emit('zone', z);
    if (z) for (let i = 0; i < 6; i++) sparkle(z.x + z.w / 2, z.y + 4, '#ffcf4a');
  }
}

export function update(dt) {
  const p = me();
  if (p) {
    const v = moveVector();
    if (v.x || v.y) {
      const speed = MOVE.SPEED * (v.sprint ? MOVE.SPRINT : 1) * Math.min(dt, 0.05);
      const nx = p.x + v.x * speed, ny = p.y + v.y * speed;
      if (!blocked(app.world, nx, p.y)) p.x = nx;
      if (!blocked(app.world, p.x, ny)) p.y = ny;
      if (v.x) p.d = v.x < 0 ? -1 : 1;
      p.mv = 1; dirty = true;
      checkZone(p);
    } else if (p.mv) { p.mv = 0; dirty = true; }
    p.rx = p.x; p.ry = p.y;
    const now = performance.now();
    if (dirty && now - lastSent >= NET.MOVE_SEND_MS) {
      net.send({ t: C.MOVE, x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, d: p.d, mv: p.mv });
      lastSent = now; dirty = false;
    }
    if (app.waypoint && Math.hypot(app.waypoint.x - p.x, app.waypoint.y - p.y) < 40) {
      bus.emit('toast', { text: `Đã tới: ${app.waypoint.label}`, kind: 'ok' });
      app.waypoint = null;
      bus.emit('waypoint', null);
    }
  }
  const a = Math.min(1, dt * 12);
  for (const o of players.values()) {
    if (o.id === app.myId) continue;
    o.rx += (o.x - o.rx) * a; o.ry += (o.y - o.ry) * a;
  }
}
