// Phòng realtime: vị trí người chơi, chat, reaction, thông báo, đồng hồ sân khấu.
// Server là nguồn sự thật: kiểm tra tốc độ và va chạm, sửa vị trí khi client gian lận/lag.
import { buildMap, blocked, SPAWN, SPEED } from '../shared/map.js';

const map = buildMap();
const TICK_MS = 66;               // ~15 snapshot/giây
const MAX_PLAYERS = 200;
const SKINS = 5;

export const STAGE_EPOCH = Date.now();
const clients = new Map();        // id -> { sock, p, lastMove, chatAt[] }
let nextId = 1;
let dirty = false;

const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);

export function broadcast(msg, except) {
  const data = JSON.stringify(msg);
  for (const [id, c] of clients) if (id !== except) c.sock.send(data);
}

export const onlineCount = () => clients.size;

export function connect(sock) {
  if (clients.size >= MAX_PLAYERS) { sock.send({ t: 'full' }); return sock.close(1013); }
  const id = nextId++;
  let c = null;

  sock.on('message', (raw) => {
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m.t !== 'string') return;

    if (m.t === 'join' && !c) {
      const p = {
        id, name: clean(m.name, 16) || 'Khách ' + id,
        skin: Math.abs(parseInt(m.skin, 10) || 0) % SKINS,
        x: SPAWN.x + (Math.random() * 40 - 20) | 0, y: SPAWN.y, dir: 1, mv: 0,
      };
      if (blocked(map, p.x, p.y)) { p.x = SPAWN.x; p.y = SPAWN.y; }
      c = { sock, p, lastMove: Date.now(), chatAt: [] };
      clients.set(id, c);
      sock.send({
        t: 'welcome', id, now: Date.now(), epoch: STAGE_EPOCH,
        players: [...clients.values()].map((o) => o.p),
      });
      broadcast({ t: 'join', p }, id);
      broadcast({ t: 'online', n: clients.size });
      return;
    }
    if (!c) return;

    if (m.t === 'move') {
      const now = Date.now();
      const dt = Math.min(0.5, (now - c.lastMove) / 1000);
      c.lastMove = now;
      const x = +m.x, y = +m.y;
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      const dist = Math.hypot(x - c.p.x, y - c.p.y);
      // Cho phép sai số mạng; vượt quá thì từ chối và gửi vị trí đúng.
      if (dist > SPEED * dt * 1.6 + 6 || blocked(map, x, y)) {
        sock.send({ t: 'correct', x: c.p.x, y: c.p.y });
        return;
      }
      c.p.x = Math.round(x * 10) / 10; c.p.y = Math.round(y * 10) / 10;
      c.p.dir = m.dir < 0 ? -1 : 1; c.p.mv = m.mv ? 1 : 0;
      dirty = true;
      return;
    }

    if (m.t === 'chat') {
      const text = clean(m.text, 160);
      if (!text) return;
      const now = Date.now();
      c.chatAt = c.chatAt.filter((t) => now - t < 10000);
      if (c.chatAt.length >= 5) return sock.send({ t: 'toast', text: 'Bạn chat hơi nhanh, chờ chút nhé.' });
      c.chatAt.push(now);
      broadcast({ t: 'chat', id, name: c.p.name, text });
      return;
    }

    if (m.t === 'react') {
      const allowed = ['👏', '🔥', '❤️', '😂', '🎉', '😮'];
      if (allowed.includes(m.e)) broadcast({ t: 'react', id, e: m.e });
    }
  });

  sock.on('close', () => {
    if (!c) return;
    clients.delete(id);
    broadcast({ t: 'leave', id });
    broadcast({ t: 'online', n: clients.size });
  });
}

setInterval(() => {
  if (!dirty) return;
  dirty = false;
  const snap = [];
  for (const { p } of clients.values()) snap.push([p.id, p.x, p.y, p.dir, p.mv]);
  broadcast({ t: 'snap', p: snap });
}, TICK_MS);
