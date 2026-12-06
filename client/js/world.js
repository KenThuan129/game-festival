// Thế giới top-down: vẽ khu phố, nhân vật, xe, người qua đường, biển neon; xử lý di chuyển và camera.
import { WORLD_W, WORLD_H, SPEED, buildMap, blocked, zoneAt } from '/shared/map.js';
import { draw, SKINS } from './sprites.js';
import { stageNow, KIND } from './stage.js';
import { paintCity, drawCar } from './city.js';

export const map = buildMap();
export const players = new Map(); // id -> { id, name, skin, x, y, rx, ry, dir, mv, bubble, bubbleUntil, emote, emoteUntil }
export const state = { myId: null, games: [], keys: new Set(), frozen: false, zone: null };

const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const mini = document.getElementById('minimap');
const mctx = mini?.getContext('2d');
let layers = null, miniBg = null;
let zoom = 2, zoomStep = 0, camX = WORLD_W / 2, camY = WORLD_H / 2;

export function buildBackground() {
  layers = paintCity(map, state.games);
  if (mini) {
    mini.width = 256; mini.height = Math.round(256 * WORLD_H / WORLD_W);
    miniBg = document.createElement('canvas');
    miniBg.width = mini.width; miniBg.height = mini.height;
    const m = miniBg.getContext('2d');
    m.imageSmoothingEnabled = true;
    m.drawImage(layers.bg, 0, 0, mini.width, mini.height);
    m.drawImage(layers.fg, 0, 0, mini.width, mini.height);
  }
}

export function resize() {
  const dpr = window.devicePixelRatio || 1;
  cv.width = Math.floor(innerWidth * dpr); cv.height = Math.floor(innerHeight * dpr);
  const base = Math.round(Math.min(cv.width / 640, cv.height / 400));
  zoom = Math.max(1, Math.min(6, Math.max(2, base) + zoomStep));
}
export function zoomBy(d) { zoomStep = Math.max(-2, Math.min(3, zoomStep + d)); resize(); }

export function me() { return players.get(state.myId); }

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

// ---------- Xe chạy trên đường ----------
const cars = [];
{
  const v = map.roads.find((r) => r.dir === 'v'), h = map.roads.find((r) => r.dir === 'h');
  for (let i = 0; i < 5; i++) cars.push({ lane: 'n', x: v.x + v.w / 2 + 6, y: Math.random() * WORLD_H, s: 60 + Math.random() * 40, c: i });
  for (let i = 0; i < 5; i++) cars.push({ lane: 's', x: v.x + 10, y: Math.random() * WORLD_H, s: 60 + Math.random() * 40, c: i + 2 });
  for (let i = 0; i < 6; i++) cars.push({ lane: 'e', x: Math.random() * WORLD_W, y: h.y + h.h / 2 + 3, s: 70 + Math.random() * 40, c: i + 1 });
  for (let i = 0; i < 6; i++) cars.push({ lane: 'w', x: Math.random() * WORLD_W, y: h.y + 4, s: 70 + Math.random() * 40, c: i + 3 });
}
function updateCars(dt) {
  for (const c of cars) {
    if (c.lane === 'n') { c.y -= c.s * dt; if (c.y < -40) c.y = WORLD_H + 20; }
    if (c.lane === 's') { c.y += c.s * dt; if (c.y > WORLD_H + 20) c.y = -40; }
    if (c.lane === 'e') { c.x += c.s * dt; if (c.x > WORLD_W + 20) c.x = -40; }
    if (c.lane === 'w') { c.x -= c.s * dt; if (c.x < -40) c.x = WORLD_W + 20; }
  }
}

// ---------- Người qua đường (chỉ hiển thị phía client) ----------
const NPC_SKINS = [[0, 1], [2, 3], [4, 5], [6, 7], [9, 10], [13, 14]];
const npcs = [];
{
  const lanes = map.walks.filter((w) => w.w > 60 || w.h > 60);
  for (let i = 0; i < 26; i++) {
    const w = lanes[i % lanes.length];
    const horiz = w.w > w.h;
    const n = { skin: NPC_SKINS[i % NPC_SKINS.length], horiz, w, dir: Math.random() < 0.5 ? -1 : 1, s: 22 + Math.random() * 18 };
    n.x = horiz ? w.x + Math.random() * w.w : w.x + 10 + Math.random() * (w.w - 20);
    n.y = horiz ? w.y + 10 + Math.random() * (w.h - 16) : w.y + Math.random() * w.h;
    if (!blocked(map, n.x, n.y)) npcs.push(n);
  }
}
function updateNpcs(dt) {
  for (const n of npcs) {
    const nx = n.horiz ? n.x + n.dir * n.s * dt : n.x, ny = n.horiz ? n.y : n.y + n.dir * n.s * dt;
    const out = n.horiz ? nx < n.w.x + 8 || nx > n.w.x + n.w.w - 8 : ny < n.w.y + 8 || ny > n.w.y + n.w.h - 8;
    if (out || blocked(map, nx, ny) || Math.random() < 0.002) n.dir *= -1;
    else { n.x = nx; n.y = ny; }
  }
}

// ---------- Vẽ ----------
export function render(time, dt) {
  updateCars(dt); updateNpcs(dt);
  const p = me();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#10141c';
  ctx.fillRect(0, 0, cv.width, cv.height);
  if (!layers) return;
  const vw = cv.width / zoom, vh = cv.height / zoom;
  const tx = p ? p.rx : WORLD_W / 2, ty = p ? p.ry - 10 : WORLD_H / 2;
  camX += (tx - camX) * Math.min(1, dt * 8); camY += (ty - camY) * Math.min(1, dt * 8);
  if (Math.abs(tx - camX) > 400 || Math.abs(ty - camY) > 400) { camX = tx; camY = ty; }
  let cx = Math.max(vw / 2, Math.min(WORLD_W - vw / 2, camX));
  let cy = Math.max(vh / 2, Math.min(WORLD_H - vh / 2, camY));
  if (vw > WORLD_W) cx = WORLD_W / 2;
  if (vh > WORLD_H) cy = WORLD_H / 2;
  const ox = Math.round(vw / 2 - cx), oy = Math.round(vh / 2 - cy);
  const toScreen = (x, y) => [(x + ox) * zoom, (y + oy) * zoom];
  ctx.setTransform(zoom, 0, 0, zoom, ox * zoom, oy * zoom);

  // chỉ vẽ phần đang nhìn thấy của lớp nền
  const sx = Math.max(0, -ox), sy = Math.max(0, -oy), sw = Math.min(WORLD_W - sx, vw + 1), sh = Math.min(WORLD_H - sy, vh + 1);
  ctx.drawImage(layers.bg, sx, sy, sw, sh, sx, sy, sw, sh);

  drawHallScreenWorld(time);
  for (const c of cars) drawCar(ctx, Math.round(c.x), Math.round(c.y), c.lane, c.c);

  // nhân vật + NPC sắp theo y
  for (const o of players.values()) {
    if (o.id === state.myId) continue;
    const a = Math.min(1, dt * 12);
    o.rx += (o.x - o.rx) * a; o.ry += (o.y - o.ry) * a;
  }
  const actors = [
    ...[...players.values()].map((o) => ({ y: o.ry, draw: () => drawPlayer(o, time) })),
    ...npcs.filter((n) => Math.abs(n.x - cx) < vw && Math.abs(n.y - cy) < vh).map((n) => ({ y: n.y, draw: () => drawNpc(n, time) })),
  ].sort((a, b) => a.y - b.y);
  for (const a of actors) a.draw();

  ctx.drawImage(layers.fg, sx, sy, sw, sh, sx, sy, sw, sh);

  // vùng tương tác đang đứng
  if (p && state.zone) {
    const z = state.zone;
    ctx.strokeStyle = '#ffcf4a'; ctx.lineWidth = 1; ctx.setLineDash([3, 2]);
    ctx.strokeRect(z.x + 0.5, z.y + 0.5, z.w - 1, z.h - 1); ctx.setLineDash([]);
  }

  // ---------- Lớp chữ (độ phân giải màn hình, nét chữ sắc) ----------
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  const vis = (x, y, m = 200) => x > -m * zoom / 2 && y > -m * zoom / 2 && x < cv.width + m * zoom / 2 && y < cv.height + m * zoom / 2;
  for (const b of map.buildings) {
    const [bx, by] = toScreen(b.x + b.w / 2, b.y + b.h - b.facade);
    if (!vis(bx, by, b.w)) continue;
    drawBuildingSign(b, bx, by, time);
  }
  for (const l of map.labels) {
    const [lx, ly] = toScreen(l.x, l.y);
    if (!vis(lx, ly)) continue;
    ctx.font = `bold ${Math.round(5 * zoom)}px ui-monospace, monospace`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#0009'; ctx.fillText(l.text, lx + zoom, ly + zoom);
    ctx.fillStyle = '#e8f1f7'; ctx.fillText(l.text, lx, ly);
  }
  drawHallScreenText(toScreen, time);
  for (const o of players.values()) {
    const [x, y] = toScreen(o.rx, o.ry);
    if (vis(x, y)) drawPlayerLabels(o, x, y);
  }
  drawMinimap(cx, cy, vw, vh);
}

function drawPlayer(o, time) {
  const frames = SKINS[o.skin] || SKINS[0];
  const f = o.mv ? frames[Math.floor(time / 160) % 2] : frames[0];
  const x = Math.round(o.rx), y = Math.round(o.ry);
  ctx.fillStyle = 'rgba(10,18,36,0.45)';
  ctx.beginPath(); ctx.ellipse(x - 2, y + 1, 7, 2.5, 0, 0, Math.PI * 2); ctx.fill();
  const bob = o.mv ? (Math.floor(time / 160) % 2) : 0;
  draw(ctx, 'chars', f, x - 12, y - 23 - bob, 1, o.dir < 0);
}
function drawNpc(n, time) {
  const x = Math.round(n.x), y = Math.round(n.y);
  ctx.fillStyle = 'rgba(10,18,36,0.4)';
  ctx.beginPath(); ctx.ellipse(x - 1, y + 1, 5, 2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(x, y); ctx.scale(0.66, 0.66);
  draw(ctx, 'chars', n.skin[Math.floor(time / 200) % 2], -12, -23, 1, n.horiz && n.dir < 0);
  ctx.restore();
}

function drawPlayerLabels(o, x, y) {
  const z = zoom, mine = o.id === state.myId;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `bold ${Math.round(4.5 * z)}px ui-monospace, monospace`;
  const ny = y - 30 * z;
  const tw = ctx.measureText(o.name).width + 4 * z + (mine ? 0 : 5 * z);
  ctx.fillStyle = mine ? '#ffcf4ae6' : '#11151ccc';
  roundRect(x - tw / 2, ny - 3.5 * z, tw, 7 * z, 3 * z); ctx.fill();
  if (!mine) { ctx.fillStyle = '#3ee07a'; ctx.beginPath(); ctx.arc(x - tw / 2 + 3.5 * z, ny, 1.4 * z, 0, 7); ctx.fill(); }
  ctx.fillStyle = mine ? '#2a1b00' : '#fff';
  ctx.fillText(o.name, x + (mine ? 0 : 2.5 * z), ny + 0.3 * z);

  const now = performance.now();
  if (o.bubble && now < o.bubbleUntil) {
    ctx.font = `${Math.round(4.5 * z)}px ui-monospace, monospace`;
    const text = o.bubble.length > 48 ? o.bubble.slice(0, 47) + '…' : o.bubble;
    const bw = ctx.measureText(text).width + 6 * z, by = ny - 11 * z;
    ctx.fillStyle = '#fff'; roundRect(x - bw / 2, by - 4 * z, bw, 8 * z, 2 * z); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - 2 * z, by + 4 * z); ctx.lineTo(x + 2 * z, by + 4 * z); ctx.lineTo(x, by + 6.5 * z); ctx.fill();
    ctx.fillStyle = '#111'; ctx.fillText(text, x, by + 0.3 * z);
  }
  if (o.emote && now < o.emoteUntil) {
    const k = 1 - (o.emoteUntil - now) / 1800;
    ctx.font = `${Math.round(9 * z)}px sans-serif`;
    ctx.globalAlpha = 1 - k;
    ctx.fillText(o.emote, x + 10 * z, y - (36 + k * 16) * z);
    ctx.globalAlpha = 1;
  }
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// Biển hiệu neon trên mặt tiền tòa nhà
function neonBoard(cxs, cys, text, color, sub, icon, scale = 1) {
  const z = zoom * scale;
  ctx.font = `bold ${Math.round(7 * z)}px ui-monospace, monospace`;
  const tw = ctx.measureText(text).width;
  const iw = icon ? 12 * z : 0;
  const w = tw + iw + 10 * z, h = (sub ? 19 : 13) * z;
  const x = cxs - w / 2, y = cys;
  ctx.fillStyle = '#0b0e14f0';
  roundRect(x, y, w, h, 2 * z); ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = Math.max(1, z * 0.8);
  ctx.shadowColor = color; ctx.shadowBlur = 6 * z;
  ctx.stroke();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  ctx.fillText(text, x + 5 * z + iw, y + 6.8 * z);
  ctx.shadowBlur = 0;
  if (icon) draw(ctx, icon[0], icon[1], x + 3 * z, y + 2 * z, (9 * z) / 18);
  if (sub) {
    ctx.font = `${Math.round(4 * z)}px ui-monospace, monospace`;
    ctx.fillStyle = color; ctx.textAlign = 'center';
    ctx.fillText(sub, cxs, y + 14.5 * z);
  }
}

function drawBuildingSign(b, bx, by, time) {
  const z = zoom;
  if (b.kind === 'studio') {
    const g = state.games.find((x) => x.slot === b.slot);
    if (!g) return;
    neonBoard(bx, by + 6 * z, g.title, g.color, g.studio.toUpperCase() + ' · STUDIO ' + (b.slot + 1), g.icon);
  } else if (b.kind === 'mall') {
    neonBoard(bx, by + 8 * z, 'PIXEL MALL', '#38e1ff', 'GAME STORE · MỞ CỬA 24/7', ['tiles', 67], 1.3);
  } else if (b.kind === 'kiosk') {
    neonBoard(bx, by + 4 * z, 'DIỄN ĐÀN', '#b57bff', null, null, 0.9);
  } else if (b.kind === 'cafe') {
    neonBoard(bx, by + 4 * z, 'DEV LOUNGE', '#ff6fa8', null, ['food', 89], 0.9);
  } else if (b.kind === 'hall') {
    // biển trên nóc mặt tiền
    neonBoard(bx, by - 12 * z, 'PIXELCON HALL', '#ff4fb4', null, null, 1.3);
  } else if (b.signText) {
    const blink = Math.floor(time / 700 + b.x) % 7 === 0;
    if (!blink) neonBoard(bx, by + 6 * z, b.signText, b.accent, null, null, 0.75);
  }
}

// Màn hình LED khổng lồ trên mặt tiền hội trường
const hall = map.buildings.find((b) => b.kind === 'hall');
const HS = { x: hall.x + 36, y: hall.y + hall.h - hall.facade + 8, w: hall.w - 72, h: hall.facade - 38 };
function drawHallScreenWorld(time) {
  ctx.fillStyle = '#0a0c12'; ctx.fillRect(HS.x - 3, HS.y - 3, HS.w + 6, HS.h + 6);
  ctx.fillStyle = '#121828'; ctx.fillRect(HS.x, HS.y, HS.w, HS.h);
  const s = stageNow();
  const hue = (time / 40) % 360;
  const grd = ctx.createLinearGradient(HS.x, 0, HS.x + HS.w, 0);
  grd.addColorStop(0, `hsla(${hue},80%,45%,0.35)`); grd.addColorStop(1, `hsla(${hue + 120},80%,45%,0.35)`);
  ctx.fillStyle = grd; ctx.fillRect(HS.x, HS.y, HS.w, HS.h);
  ctx.fillStyle = '#00000040';
  for (let y = HS.y; y < HS.y + HS.h; y += 2) ctx.fillRect(HS.x, y, HS.w, 1);
  if (s) { ctx.fillStyle = '#ffcf4a'; ctx.fillRect(HS.x, HS.y + HS.h - 2, HS.w * s.progress, 2); }
  // cột lối vào
  const ey = HS.y + HS.h + 4;
  for (let x = hall.x + 30; x < hall.x + hall.w - 30; x += 40) { ctx.fillStyle = '#c9d3db'; ctx.fillRect(x, ey, 4, hall.y + hall.h - ey); }
}
function drawHallScreenText(toScreen, time) {
  const s = stageNow();
  const [x, y] = toScreen(HS.x + HS.w / 2, HS.y);
  if (x < -HS.w * zoom || x > cv.width + HS.w * zoom || y < -200 || y > cv.height + 100) return;
  const z = zoom;
  if (!s) return;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `bold ${Math.round(4.5 * z)}px ui-monospace, monospace`;
  ctx.fillStyle = Math.floor(time / 500) % 2 ? '#ff5d5d' : '#ff9a9a';
  ctx.fillText('● LIVE · ' + KIND[s.seg.type] + ' · ' + s.seg.speaker, x, y + 7 * z);
  let line = s.headline;
  if (s.seg.type === 'awards' && s.revealed) {
    const g = state.games.find((q) => q.id === s.category.winner);
    line = '🏆 ' + (g ? g.title : '');
  }
  ctx.font = `bold ${Math.round(8 * z)}px ui-monospace, monospace`;
  ctx.fillStyle = '#ffffff'; ctx.shadowColor = '#38e1ff'; ctx.shadowBlur = 8 * z;
  ctx.fillText(line, x, y + 19 * z, HS.w * z - 10 * z);
  ctx.shadowBlur = 0;
  ctx.font = `${Math.round(4.5 * z)}px ui-monospace, monospace`;
  ctx.fillStyle = '#cfe9ff';
  ctx.fillText(s.seg.title, x, y + 31 * z, HS.w * z - 10 * z);
}

function drawMinimap(cx, cy, vw, vh) {
  if (!mctx || !miniBg) return;
  const k = mini.width / WORLD_W;
  mctx.drawImage(miniBg, 0, 0);
  mctx.strokeStyle = '#ffffffaa'; mctx.lineWidth = 1;
  mctx.strokeRect((cx - vw / 2) * k + 0.5, (cy - vh / 2) * k + 0.5, vw * k, vh * k);
  for (const o of players.values()) {
    mctx.fillStyle = o.id === state.myId ? '#ffcf4a' : '#3ee07a';
    mctx.fillRect(Math.round(o.rx * k) - 2, Math.round(o.ry * k) - 2, o.id === state.myId ? 5 : 3, o.id === state.myId ? 5 : 3);
  }
}
export const debugLayers = () => layers;
