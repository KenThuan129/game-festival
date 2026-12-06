// Thế giới top-down: vẽ bản đồ, nhân vật, bong bóng chat, màn hình sân khấu; xử lý di chuyển.
import { T, W, H, F, SPEED, buildMap, blocked, zoneAt, boothRect, BOOTH_COUNT } from '/shared/map.js';
import { draw, SKINS } from './sprites.js';
import { stageNow, KIND } from './stage.js';

export const map = buildMap();
export const players = new Map(); // id -> { id, name, skin, x, y, rx, ry, dir, mv, bubble, bubbleUntil, emote, emoteUntil }
export const state = { myId: null, games: [], keys: new Set(), frozen: false, zone: null };

const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
let zoom = 3, bg = null;

const FLOOR_COLORS = {
  [F.EXPO]: ['#cfc8bb', '#c6bfb2'], [F.HALL]: ['#7a2e3a', '#712a35'], [F.STAGE]: ['#a26a3e', '#98613a'],
  [F.STORE]: ['#2f3c5a', '#2b3754'], [F.LOUNGE]: ['#5f8d50', '#59864b'], [F.MAT]: ['#d6a23b', '#cc9934'],
  [F.FORUM]: ['#6c5b8e', '#655485'],
};

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

// Vẽ phần tĩnh của bản đồ một lần ra canvas phụ.
export function buildBackground() {
  bg = document.createElement('canvas');
  bg.width = W * T; bg.height = H * T;
  const g = bg.getContext('2d');
  g.imageSmoothingEnabled = false;
  const gameBySlot = (s) => state.games.find((x) => x.slot === s);

  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const f = map.floor[y * W + x], px = x * T, py = y * T;
    if (f === F.WALL) {
      const below = y + 1 < H && map.floor[(y + 1) * W + x] !== F.WALL;
      draw(g, 'industrial', below ? 1 : 33, px, py);
      continue;
    }
    if (f === F.BOOTH || f === F.BACKDROP) {
      const gm = gameBySlot(map.boothOf[y * W + x]);
      const base = gm ? gm.color : '#888888';
      g.fillStyle = f === F.BACKDROP ? shade(base, 0.45) : shade(base, (x + y) % 2 ? 0.78 : 0.72);
      g.fillRect(px, py, T, T);
      continue;
    }
    if (f === F.SCREEN) { g.fillStyle = '#0b0a12'; g.fillRect(px, py, T, T); continue; }
    const [a, b] = FLOOR_COLORS[f] || ['#888', '#777'];
    g.fillStyle = (x + y) % 2 ? a : b;
    g.fillRect(px, py, T, T);
    g.fillStyle = '#00000014';
    g.fillRect(px, py + T - 1, T, 1); g.fillRect(px + T - 1, py, 1, T);
  }
  // viền thảm đỏ hội trường
  g.fillStyle = '#d9a640';
  g.fillRect(T * 18, T * 7, 2, T * 9); g.fillRect(T * 21 - 2, T * 7, 2, T * 9);

  for (const p of map.props) draw(g, p.s, p.i, p.x * T, p.y * T);

  // Băng rôn booth
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let s = 0; s < BOOTH_COUNT; s++) {
    const b = boothRect(s), gm = gameBySlot(s);
    if (!gm) continue;
    g.font = 'bold 9px monospace';
    g.fillStyle = '#fff';
    g.fillText(gm.title.toUpperCase(), (b.x + b.w / 2) * T, b.y * T + T / 2, b.w * T - 6);
    draw(g, gm.icon[0], gm.icon[1], (b.x + 4) * T, (b.y + 2) * T);
  }
  for (const l of map.labels) {
    g.font = 'bold 10px monospace';
    g.fillStyle = '#000a'; g.fillText(l.text, l.x * T + 1, l.y * T + 1);
    g.fillStyle = l.color; g.fillText(l.text, l.x * T, l.y * T);
  }
}

export function resize() {
  const dpr = window.devicePixelRatio || 1;
  cv.width = Math.floor(innerWidth * dpr); cv.height = Math.floor(innerHeight * dpr);
  zoom = Math.max(2, Math.round(Math.min(cv.width / (24 * T), cv.height / (14 * T))));
}

export function me() { return players.get(state.myId); }

// Trả về true nếu vị trí đã đổi (để gửi lên server)
export function updateLocal(dt) {
  const p = me();
  if (!p || state.frozen) { if (p) p.mv = 0; return false; }
  let dx = 0, dy = 0;
  const k = state.keys;
  if (k.has('ArrowLeft') || k.has('KeyA')) dx -= 1;
  if (k.has('ArrowRight') || k.has('KeyD')) dx += 1;
  if (k.has('ArrowUp') || k.has('KeyW')) dy -= 1;
  if (k.has('ArrowDown') || k.has('KeyS')) dy += 1;
  if (!dx && !dy) { const was = p.mv; p.mv = 0; return was === 1; }
  const len = Math.hypot(dx, dy), step = SPEED * Math.min(dt, 0.05);
  const nx = p.x + (dx / len) * step, ny = p.y + (dy / len) * step;
  if (!blocked(map, nx, p.y)) p.x = nx;
  if (!blocked(map, p.x, ny)) p.y = ny;
  if (dx) p.dir = dx < 0 ? -1 : 1;
  p.mv = 1; p.rx = p.x; p.ry = p.y;
  state.zone = zoneAt(map, p.x, p.y);
  return true;
}

export function render(time, dt) {
  const p = me();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#0d0b16';
  ctx.fillRect(0, 0, cv.width, cv.height);
  if (!bg) return;
  const vw = cv.width / zoom, vh = cv.height / zoom;
  let cx = p ? p.rx : W * T / 2, cy = p ? p.ry : H * T / 2;
  cx = Math.max(vw / 2, Math.min(W * T - vw / 2, cx));
  cy = Math.max(vh / 2, Math.min(H * T - vh / 2, cy));
  if (vw > W * T) cx = W * T / 2;
  if (vh > H * T) cy = H * T / 2;
  const ox = Math.round((vw / 2 - cx) * zoom), oy = Math.round((vh / 2 - cy) * zoom);
  ctx.setTransform(zoom, 0, 0, zoom, ox, oy);
  ctx.drawImage(bg, 0, 0);

  drawStageScreen(time);

  // Nội suy người chơi khác, sắp xếp theo y để che khuất đúng
  const list = [...players.values()];
  for (const o of list) {
    if (o.id === state.myId) continue;
    const a = Math.min(1, dt * 12);
    o.rx += (o.x - o.rx) * a; o.ry += (o.y - o.ry) * a;
  }
  list.sort((a, b) => a.ry - b.ry);
  for (const o of list) drawPlayer(o, time);

  // Gợi ý booth đang đứng
  if (p && state.zone?.type === 'booth') {
    const z = state.zone;
    ctx.strokeStyle = '#ffcf4a'; ctx.lineWidth = 1;
    ctx.strokeRect(z.x * T + 0.5, z.y * T + 0.5, z.w * T - 1, z.h * T - 1);
  }
}

function drawStageScreen(time) {
  const s = stageNow();
  const x0 = 12 * T, y0 = 1 * T, w = 15 * T, h = 2 * T;
  ctx.fillStyle = '#0b0a12'; ctx.fillRect(x0, y0, w, h);
  ctx.strokeStyle = '#4a3f78'; ctx.strokeRect(x0 + 0.5, y0 + 0.5, w - 1, h - 1);
  if (!s) return;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = Math.floor(time / 500) % 2 ? '#ff5d5d' : '#a33';
  ctx.font = 'bold 7px monospace';
  ctx.fillText('● LIVE · ' + KIND[s.seg.type], x0 + w / 2, y0 + 7);
  ctx.fillStyle = '#ffcf4a'; ctx.font = 'bold 8px monospace';
  let line = s.headline;
  if (s.seg.type === 'awards' && s.revealed) {
    const g = state.games.find((x) => x.id === s.category.winner);
    line = '🏆 ' + (g ? g.title : s.category.winner);
  }
  ctx.fillText(line, x0 + w / 2, y0 + 21, w - 8);
  ctx.fillStyle = '#ffcf4a55';
  ctx.fillRect(x0 + 2, y0 + h - 4, (w - 4) * s.progress, 2);
}

function drawPlayer(o, time) {
  const frames = SKINS[o.skin] || SKINS[0];
  const f = o.mv ? frames[Math.floor(time / 160) % 2] : frames[0];
  const x = Math.round(o.rx), y = Math.round(o.ry);
  ctx.fillStyle = '#0005';
  ctx.beginPath(); ctx.ellipse(x, y, 7, 2.5, 0, 0, Math.PI * 2); ctx.fill();
  const bob = o.mv ? (Math.floor(time / 160) % 2) : 0;
  draw(ctx, 'chars', f, x - 12, y - 23 - bob, 1, o.dir < 0);

  ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
  ctx.font = 'bold 6px monospace';
  const tw = ctx.measureText(o.name).width + 6;
  ctx.fillStyle = o.id === state.myId ? '#ffcf4acc' : '#000a';
  ctx.fillRect(x - tw / 2, y - 33, tw, 8);
  ctx.fillStyle = o.id === state.myId ? '#2a1b00' : '#fff';
  ctx.fillText(o.name, x, y - 25.5);

  const now = performance.now();
  if (o.bubble && now < o.bubbleUntil) {
    ctx.font = '6px monospace';
    const text = o.bubble.length > 40 ? o.bubble.slice(0, 39) + '…' : o.bubble;
    const bw = ctx.measureText(text).width + 8;
    ctx.fillStyle = '#fff'; ctx.fillRect(x - bw / 2, y - 46, bw, 11);
    ctx.fillRect(x - 1, y - 35, 2, 2);
    ctx.fillStyle = '#111'; ctx.fillText(text, x, y - 37);
  }
  if (o.emote && now < o.emoteUntil) {
    const k = 1 - (o.emoteUntil - now) / 1800;
    ctx.font = '10px sans-serif';
    ctx.globalAlpha = 1 - k;
    ctx.fillText(o.emote, x + 9, y - 34 - k * 14);
    ctx.globalAlpha = 1;
  }
}
