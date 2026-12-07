// Họa sĩ khu phố theo chunk: vẽ một ô 512x512 px của thế giới thành 2 lớp:
//  - bg: mặt đất, đường, bóng đổ, tòa nhà, đồ vật (nằm dưới nhân vật)
//  - fg: tán cây, ô dù (phủ lên nhân vật)
// Mọi chi tiết đều xác định theo hạt giống nên các chunk ghép liền mạch với nhau.
import { WORLD } from '../../shared/config.js';
import { rng, hash2, pick } from '../../shared/rng.js';
import { districtById, stageById } from '../../shared/districts.js';
import { app } from '../core/store.js';
import { sprite } from './sprites.js';

export const PAL = {
  pave: ['#8597a5', '#8b9daa', '#8193a1'], grout: '#738593',
  walk: ['#a9b8c2', '#b1bfc8', '#a4b3bd'], walkGrout: '#93a2ad', curb: '#5d6b77',
  asph: '#363e4b', asphN: ['#3d4553', '#303743'], lineY: '#e8962c', lineW: '#d5dde3',
  grass: '#3b7536', grassL: '#4b8c41', grassD: '#2c5c2b',
  shadow: 'rgba(10,18,36,0.40)',
  neon: ['#ff4fb4', '#38e1ff', '#9dff5c', '#ffb02e', '#b57bff'],
};
const ROOFS = [
  { base: '#4b535f', light: '#626b78', dark: '#30363f' },
  { base: '#3e4552', light: '#545c6a', dark: '#272c35' },
  { base: '#4e5a57', light: '#66736f', dark: '#323b39' },
  { base: '#554f5e', light: '#6c6577', dark: '#37323e' },
  { base: '#5a6068', light: '#727982', dark: '#3a3f46' },
];
export const SHOP_SIGNS = ['BYTE BANK', 'NOODLE.EXE', '8-BIT HOTEL', 'GLITCH GYM', 'SAVE POINT', 'RAMEN RAM', 'LOW-POLY', 'CO-OP CAFÉ', 'PATCH NOTES', 'NEON ARCADE', 'LOOT BOX', 'PIXEL PHỞ', 'BOSS RUSH', 'RESPAWN'];
const CAR_COLORS = ['#d94c5a', '#e8e8ee', '#3a84d6', '#f2b233', '#2f3540', '#46b39a'];

// ---------- Nét vẽ cơ bản ----------
const rect = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
export function disc(g, cx, cy, r, c) {
  g.fillStyle = c;
  cx = Math.round(cx); cy = Math.round(cy); r = Math.round(r);
  for (let dy = -r; dy <= r; dy++) {
    const w = Math.floor(Math.sqrt(r * r - dy * dy));
    g.fillRect(cx - w, cy + dy, w * 2 + 1, 1);
  }
}
function ellipse(g, cx, cy, rx, ry, c) {
  g.fillStyle = c;
  rx = Math.round(rx); ry = Math.round(ry);
  for (let dy = -ry; dy <= ry; dy++) {
    const w = Math.floor(rx * Math.sqrt(1 - (dy * dy) / (ry * ry)));
    g.fillRect(Math.round(cx - w), Math.round(cy + dy), w * 2 + 1, 1);
  }
}
const inter = (a, b) => {
  const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y);
  const w = Math.min(a.x + a.w, b.x + b.w) - x, h = Math.min(a.y + a.h, b.y + b.h) - y;
  return w > 0 && h > 0 ? { x, y, w, h } : null;
};
// Lát gạch theo toạ độ tuyệt đối (băm theo ô) để liền mạch giữa các chunk.
function tiles(g, r, size, colors, grout, seed) {
  const tx0 = Math.floor(r.x / size), ty0 = Math.floor(r.y / size);
  const tx1 = Math.floor((r.x + r.w - 1) / size), ty1 = Math.floor((r.y + r.h - 1) / size);
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
    const x = tx * size, y = ty * size;
    const cx = Math.max(x, r.x), cy = Math.max(y, r.y);
    const cw = Math.min(x + size, r.x + r.w) - cx, ch = Math.min(y + size, r.y + r.h) - cy;
    g.fillStyle = colors[Math.floor(hash2(tx, ty, seed) * colors.length)];
    g.fillRect(cx, cy, cw, ch);
  }
  g.fillStyle = grout;
  for (let ty = ty0; ty <= ty1; ty++) { const y = ty * size; if (y >= r.y) g.fillRect(r.x, y, r.w, 1); }
  for (let tx = tx0; tx <= tx1; tx++) { const x = tx * size; if (x >= r.x) g.fillRect(x, r.y, 1, r.h); }
}
function speckle(g, r, colors, density, R, s = 1) {
  const n = Math.floor(r.w * r.h * density);
  for (let i = 0; i < n; i++) rect(g, colors[Math.floor(R() * colors.length)], r.x + R() * r.w, r.y + R() * r.h, s, s);
}

// ---------- Xe ----------
export function drawCar(g, x, y, dir, colorIdx) {
  const c = CAR_COLORS[colorIdx % CAR_COLORS.length];
  const v = dir === 'n' || dir === 's' || dir === 'v';
  const w = v ? 20 : 36, h = v ? 36 : 20;
  rect(g, 'rgba(10,18,36,0.35)', x - 3, y + 3, w, h);
  rect(g, '#14181f', x - 1, y - 1, w + 2, h + 2);
  rect(g, c, x, y, w, h);
  if (v) {
    const up = dir !== 's';
    rect(g, '#ffffff33', x + 2, y + 1, 3, h - 2);
    rect(g, '#1a2738', x + 2, y + (up ? 7 : 22), w - 4, 7);
    rect(g, '#22324a', x + 3, y + (up ? 24 : 7), w - 6, 5);
    rect(g, '#fff6c2', x + 2, y + (up ? 0 : h - 2), 4, 2); rect(g, '#fff6c2', x + w - 6, y + (up ? 0 : h - 2), 4, 2);
    rect(g, '#ff3a3a', x + 2, y + (up ? h - 2 : 0), 3, 2); rect(g, '#ff3a3a', x + w - 5, y + (up ? h - 2 : 0), 3, 2);
  } else {
    const right = dir !== 'w';
    rect(g, '#ffffff33', x + 1, y + 2, w - 2, 3);
    rect(g, '#1a2738', x + (right ? 22 : 7), y + 2, 7, h - 4);
    rect(g, '#22324a', x + (right ? 7 : 24), y + 3, 5, h - 6);
    rect(g, '#fff6c2', x + (right ? w - 2 : 0), y + 2, 2, 4); rect(g, '#fff6c2', x + (right ? w - 2 : 0), y + h - 6, 2, 4);
    rect(g, '#ff3a3a', x + (right ? 0 : w - 2), y + 2, 2, 3); rect(g, '#ff3a3a', x + (right ? 0 : w - 2), y + h - 5, 2, 3);
  }
}

// ---------- Cây ----------
function treeShadow(g, t) { ellipse(g, t.x - 10, t.y + 12, t.r, t.r * 0.8, PAL.shadow); }
function treeTrunk(g, t) { rect(g, '#4a3326', t.x - 2, t.y + t.r * 0.35, 5, 10); rect(g, '#6b4a36', t.x - 1, t.y + t.r * 0.35, 2, 10); }
function canopy(g, t) {
  const R = rng(t.x * 7919 + t.y * 104729);
  const r = t.r, blobs = [];
  const n = 5 + Math.floor(r / 5);
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2, d = R() * r * 0.5;
    blobs.push({ x: t.x + Math.cos(a) * d, y: t.y + Math.sin(a) * d * 0.85, r: Math.round(r * (0.45 + R() * 0.25)) });
  }
  blobs.push({ x: t.x, y: t.y, r: Math.round(r * 0.62) });
  for (const b of blobs) disc(g, b.x, b.y + 2, b.r + 1, '#1d4a22');
  for (const b of blobs) disc(g, b.x, b.y, b.r, '#2f6e2d');
  for (const b of blobs) disc(g, b.x + 1, b.y - 2, b.r * 0.82, '#3f8a36');
  for (const b of blobs) if (b.x >= t.x - r * 0.2 || b.y <= t.y) disc(g, b.x + 2, b.y - 3, b.r * 0.55, '#5aa944');
  for (const b of blobs) if (b.x > t.x && b.y < t.y + 2) disc(g, b.x + 3, b.y - 4, b.r * 0.28, '#86cf58');
  for (let i = 0; i < r * 5; i++) {
    const a = R() * Math.PI * 2, d = R() * r * 0.95;
    const x = t.x + Math.cos(a) * d, y = t.y + Math.sin(a) * d * 0.85;
    rect(g, (x - t.x) - (y - t.y) > 0 ? (R() < 0.5 ? '#9be06a' : '#6dbb4c') : '#24572a', x, y, 2, 2);
  }
}

// ---------- Đồ trên mái ----------
function acUnit(g, x, y) {
  rect(g, PAL.shadow, x - 3, y + 2, 14, 10);
  rect(g, '#5b6672', x, y, 13, 10); rect(g, '#a3aebb', x, y, 13, 8); rect(g, '#c3ccd6', x, y, 13, 1);
  disc(g, x + 6, y + 4, 3, '#3c4652'); rect(g, '#7f8b98', x + 6, y + 4, 1, 1);
}
function vent(g, x, y) { disc(g, x - 1, y + 1, 4, PAL.shadow); disc(g, x, y, 4, '#6b7682'); disc(g, x, y, 2, '#232931'); }
function solar(g, x, y, w, h) {
  rect(g, PAL.shadow, x - 3, y + 2, w, h);
  rect(g, '#c3ccd5', x - 1, y - 1, w + 2, h + 2); rect(g, '#284a7f', x, y, w, h);
  g.fillStyle = '#6f9bd6';
  for (let i = 5; i < w; i += 6) g.fillRect(x + i, y, 1, h);
  for (let j = 4; j < h; j += 5) g.fillRect(x, y + j, w, 1);
  rect(g, '#ffffff30', x + 1, y + 1, Math.floor(w / 3), 1);
}
function garden(g, x, y, w, h, R) {
  rect(g, '#2b3a2e', x - 1, y - 1, w + 2, h + 2);
  rect(g, PAL.grass, x, y, w, h);
  speckle(g, { x, y, w, h }, [PAL.grassL, PAL.grassD], 0.15, R, 2);
  for (let i = 0; i < Math.max(2, (w * h) / 250); i++) {
    const cx = x + 4 + R() * (w - 8), cy = y + 4 + R() * (h - 8);
    disc(g, cx, cy, 3, '#2f6e2d'); disc(g, cx + 1, cy - 1, 2, '#5aa944');
  }
  speckle(g, { x, y, w, h }, ['#ff7fbf', '#ffd1e8'], 0.01, R, 1);
}
function tank(g, x, y) { disc(g, x - 2, y + 2, 7, PAL.shadow); disc(g, x, y, 7, '#6f7c89'); disc(g, x + 1, y - 1, 5, '#94a1ad'); rect(g, '#c9d2da', x + 2, y - 3, 2, 2); }

// ---------- Mái nhà ----------
function roof(g, b, R, pal, accent) {
  const rh = b.h - b.facade, { x, y, w } = b;
  rect(g, pal.base, x, y, w, rh);
  rect(g, pal.light, x, y, w, 3); rect(g, pal.light, x + w - 3, y, 3, rh);
  rect(g, pal.dark, x, y + rh - 3, w, 3); rect(g, pal.dark, x, y, 3, rh);
  rect(g, '#00000022', x + 3, y + 3, w - 6, 2);
  speckle(g, { x: x + 4, y: y + 4, w: w - 8, h: rh - 8 }, ['#ffffff0d', '#0000001a'], 0.03, R, 2);

  if (b.kind === 'stage') return stageRoof(g, b, R, rh, accent);
  if (b.kind === 'mall') {
    for (let i = 0; i < 3; i++) {
      const sy = y + 18 + i * 52;
      if (sy + 30 > y + rh - 10) break;
      rect(g, PAL.shadow, x + 26, sy + 4, w - 150, 26);
      rect(g, '#2a3442', x + 30, sy, w - 150, 26);
      for (let xx = x + 32; xx < x + w - 122; xx += 12) { rect(g, '#5aaed2', xx, sy + 2, 10, 22); rect(g, '#a6ecff', xx + 1, sy + 3, 2, 8); }
    }
    garden(g, x + w - 104, y + 16, 88, rh - 40, R);
    for (let i = 0; i < 5; i++) acUnit(g, x + 30 + i * 18, y + rh - 22);
    return;
  }
  if (b.kind === 'cafe') {
    for (let xx = x + 3; xx < x + w - 3; xx += 8) rect(g, (xx - x) % 16 < 8 ? '#ff6fa8' : '#ffe1ec', xx, y + 3, Math.min(8, x + w - 3 - xx), rh - 6);
    rect(g, '#00000025', x + 3, y + rh - 8, w - 6, 5);
    return;
  }
  if (b.kind === 'kiosk' || b.kind === 'info') { solar(g, x + 10, y + 10, w - 20, rh - 22); return; }

  // studio / shop: tầng áp mái, vườn, pin mặt trời, máy lạnh...
  const inner = { x: x + 7, y: y + 7, w: w - 14, h: rh - 14 };
  const used = [];
  const free = (rx, ry, rw, rh2) => {
    if (rx < inner.x || ry < inner.y || rx + rw > inner.x + inner.w || ry + rh2 > inner.y + inner.h) return false;
    if (used.some((u) => rx < u.x + u.w + 3 && rx + rw + 3 > u.x && ry < u.y + u.h + 3 && ry + rh2 + 3 > u.y)) return false;
    used.push({ x: rx, y: ry, w: rw, h: rh2 }); return true;
  };
  if (R() < 0.6 && inner.w > 50 && inner.h > 60) {
    const pw = Math.floor(inner.w * (0.5 + R() * 0.25)), ph = Math.floor(inner.h * (0.35 + R() * 0.2));
    const px = inner.x + (R() < 0.5 ? 2 : inner.w - pw - 2), py = inner.y + 2;
    used.push({ x: px - 10, y: py, w: pw + 10, h: ph + 12 });
    rect(g, PAL.shadow, px - 10, py + 8, pw, ph);
    rect(g, pal.dark, px, py + ph - 8, pw, 10);
    for (let xx = px + 3; xx < px + pw - 5; xx += 7) rect(g, R() < 0.3 ? '#7fe0ff' : '#1b2538', xx, py + ph - 6, 4, 4);
    rect(g, pal.light, px, py, pw, ph - 8);
    rect(g, pal.base, px + 3, py + 3, pw - 6, ph - 14);
    if (ph > 34) acUnit(g, px + 6, py + 6);
    rect(g, '#2a2f37', px + pw - 6, py - 10, 2, 14); disc(g, px + pw - 5, py - 10, 2, accent);
  }
  if (R() < 0.45) {
    const gw = Math.floor(inner.w * (0.5 + R() * 0.3)), gh = Math.floor(inner.h * (0.25 + R() * 0.2));
    const gx = inner.x + (R() < 0.5 ? 0 : inner.w - gw), gy = inner.y + inner.h - gh;
    if (free(gx, gy, gw, gh)) garden(g, gx, gy, gw, gh, R);
  }
  if (R() < 0.45) {
    const sw = Math.min(inner.w - 8, 30 + Math.floor(R() * 30)), sh = 18 + Math.floor(R() * 14);
    for (let k = 0; k < 10; k++) { const sx = inner.x + R() * (inner.w - sw), sy = inner.y + R() * (inner.h - sh); if (free(sx, sy, sw, sh)) { solar(g, Math.round(sx), Math.round(sy), sw, sh); break; } }
  }
  for (let k = 0; k < 30; k++) {
    const t = R();
    const sx = Math.round(inner.x + R() * inner.w), sy = Math.round(inner.y + R() * inner.h);
    if (t < 0.5) { if (free(sx, sy, 13, 10)) acUnit(g, sx, sy); }
    else if (t < 0.8) { if (free(sx - 4, sy - 4, 8, 8)) vent(g, sx, sy); }
    else if (free(sx - 8, sy - 8, 16, 16)) tank(g, sx, sy);
  }
  g.fillStyle = '#8a96a2';
  for (let xx = x + 4; xx < x + w - 4; xx += 3) g.fillRect(xx, y + rh - 5, 1, 2);
  rect(g, accent, x + 3, y + rh - 3, w - 6, 1);
}

function stageRoof(g, b, R, rh, accent) {
  const { x, y, w } = b;
  if (b.style === 'dome' || b.style === 'arena') {
    const cx = x + w / 2, cy = y + rh / 2 + 2, rx = w / 2 - 24, ry = rh / 2 - 16;
    ellipse(g, cx - 10, cy + 8, rx, ry, PAL.shadow);
    ellipse(g, cx, cy, rx, ry, b.style === 'arena' ? '#3a414c' : '#4a6f8c');
    ellipse(g, cx, cy, rx - 6, ry - 6, b.style === 'arena' ? '#2a3038' : '#5fa3c9');
    if (b.style === 'arena') {
      ellipse(g, cx, cy, rx - 26, ry - 22, '#3b7536');
      g.fillStyle = '#e4e9ee'; g.fillRect(cx - 1, cy - ry + 26, 2, (ry - 26) * 2);
      for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; rect(g, PAL.neon[i % 5], cx + Math.cos(a) * (rx - 14), cy + Math.sin(a) * (ry - 12), 3, 3); }
    } else {
      for (let i = -3; i <= 3; i++) { g.fillStyle = '#9fe3ff66'; g.fillRect(cx + i * (rx / 4), cy - ry + 8, 1, (ry - 8) * 2); }
      ellipse(g, cx + rx * 0.25, cy - ry * 0.35, rx * 0.25, ry * 0.18, '#bfefff55');
    }
    rect(g, accent, x + 8, y + rh - 8, w - 16, 2);
    return;
  }
  if (b.style === 'garden') {
    garden(g, x + 14, y + 14, w - 28, rh - 44, R);
    for (let i = 0; i < 6; i++) solar(g, x + 20 + i * ((w - 50) / 6), y + rh - 26, (w - 70) / 6, 14);
    rect(g, accent, x + 8, y + rh - 8, w - 16, 2);
    return;
  }
  // glass: giếng trời kính lớn
  const sx = x + 40, sy = y + 28, sw = w - 80, sh = rh - 66;
  rect(g, PAL.shadow, sx - 6, sy + 4, sw, sh);
  rect(g, '#2a3442', sx - 2, sy - 2, sw + 4, sh + 4);
  for (let yy = sy; yy < sy + sh - 2; yy += 14) for (let xx = sx; xx < sx + sw - 2; xx += 20) {
    rect(g, ((xx + yy) / 2) % 3 < 1 ? '#5fb7d9' : '#4a9cc4', xx + 1, yy + 1, Math.min(18, sx + sw - xx - 2), Math.min(12, sy + sh - yy - 2));
    rect(g, '#9fe3ff', xx + 2, yy + 2, 6, 1);
  }
  rect(g, accent, sx - 2, sy + sh + 8, sw + 4, 2);
  rect(g, '#38e1ff', sx - 2, sy - 10, sw + 4, 2);
  for (let i = 0; i < 6; i++) acUnit(g, x + 12 + i * 18, y + rh - 22);
}

// ---------- Mặt tiền ----------
function facade(g, b, R, accent) {
  const fy = b.y + b.h - b.facade, fh = b.facade, { x, w } = b;
  rect(g, b.kind === 'stage' ? '#2a2f3b' : '#2d333e', x, fy, w, fh);
  rect(g, '#46505e', x, fy, w, 1);
  rect(g, '#1b1f27', x, fy + 1, w, 2);
  rect(g, '#ffffff10', x + w - 3, fy, 3, fh);
  const shop = 24;
  if (b.kind !== 'stage') {
    for (let yy = fy + 6; yy < fy + fh - shop - 8; yy += 12) {
      rect(g, '#353c48', x, yy + 9, w, 1);
      for (let xx = x + 5; xx < x + w - 9; xx += 9) {
        const lit = R();
        rect(g, lit < 0.18 ? '#ffd27a' : lit < 0.3 ? '#7fe0ff' : lit < 0.33 ? '#ff7fc8' : '#1b2538', xx, yy, 6, 7);
      }
    }
  }
  const sy = fy + fh - shop;
  rect(g, accent, x, sy - 3, w, 3);
  rect(g, '#1d3450', x + 2, sy + 2, w - 4, shop - 4);
  for (let xx = x + 2; xx < x + w - 2; xx += 16) rect(g, '#121821', xx, sy + 2, 2, shop - 4);
  for (let k = 0; k < w / 14; k++) { const xx = x + 4 + R() * (w - 12); rect(g, '#3a6288', xx, sy + 4, 2, shop - 10); }
  for (let xx = x + 8; xx < x + w - 10; xx += 22) if (R() < 0.6) rect(g, pick(R, PAL.neon) + '88', xx, sy + shop - 9, 6, 4);
  const dx = Math.round(x + w / 2 - 9);
  rect(g, '#0e131a', dx, sy + 3, 18, shop - 3);
  rect(g, '#7fe0ff', dx, sy + 3, 18, 1); rect(g, '#7fe0ff', dx + 8, sy + 4, 2, shop - 4);
  rect(g, '#000', x, b.y + b.h - 1, w, 1);
  if (b.kind === 'stage') {
    for (let xx = x + 30; xx < x + w - 30; xx += 40) rect(g, '#c9d3db', xx, sy - 2, 4, shop + 2);
  }
}

// ---------- Đồ vật ----------
function prop(g, p, R) {
  switch (p.type) {
    case 'bench':
      rect(g, PAL.shadow, p.x - 3, p.y + 3, 22, 7);
      rect(g, '#2d333d', p.x + 1, p.y + 6, 2, 3); rect(g, '#2d333d', p.x + 15, p.y + 6, 2, 3);
      rect(g, '#7c5133', p.x, p.y, 18, 6); rect(g, '#a06d45', p.x, p.y, 18, 2); rect(g, '#5e3c26', p.x, p.y + 3, 18, 1);
      break;
    case 'planter':
      rect(g, PAL.shadow, p.x - 4, p.y + 3, p.w, p.h);
      rect(g, '#5d6873', p.x, p.y, p.w, p.h); rect(g, '#8e9aa5', p.x, p.y, p.w, 2);
      rect(g, '#2f5a2c', p.x + 2, p.y + 3, p.w - 4, p.h - 5);
      speckle(g, { x: p.x + 2, y: p.y + 3, w: p.w - 4, h: p.h - 5 }, ['#4f9a40', '#6dbb4c'], 0.35, R, 2);
      speckle(g, { x: p.x + 2, y: p.y + 3, w: p.w - 4, h: p.h - 5 }, ['#ff6fb0', '#ffc2df'], 0.06, R, 2);
      break;
    case 'hedge':
      rect(g, PAL.shadow, p.x - 6, p.y + 4, p.w, p.h);
      rect(g, '#5d6873', p.x - 1, p.y - 1, p.w + 2, p.h + 2);
      rect(g, '#2c5c2b', p.x, p.y, p.w, p.h);
      speckle(g, p, ['#3f8a36', '#5aa944', '#86cf58'], 0.4, R, 2);
      speckle(g, p, ['#ff6fb0', '#ffc2df', '#ff4f8f'], 0.09, R, 2);
      break;
    case 'lamp':
      ellipse(g, p.x + 4, p.y + 6, 10, 4, 'rgba(255,214,140,0.10)');
      rect(g, PAL.shadow, p.x - 8, p.y + 2, 10, 2);
      rect(g, '#262b33', p.x, p.y - 14, 2, 16);
      rect(g, '#3a414c', p.x - 2, p.y - 16, 8, 3); rect(g, '#ffe7a8', p.x - 1, p.y - 13, 6, 1);
      break;
    case 'banner':
      rect(g, PAL.shadow, p.x - 6, p.y + 2, 8, 3);
      rect(g, '#262b33', p.x, p.y - 28, 2, 32);
      rect(g, p.color, p.x + 2, p.y - 27, 10, 14); rect(g, '#ffffff55', p.x + 2, p.y - 27, 10, 2);
      rect(g, p.color, p.x + 2, p.y - 13, 5, 3);
      break;
    case 'vending':
      rect(g, PAL.shadow, p.x - 4, p.y + 3, 16, 14);
      rect(g, '#c23a5a', p.x, p.y, 16, 16); rect(g, '#2a3a52', p.x + 2, p.y + 6, 12, 8);
      rect(g, '#8fe7ff', p.x + 3, p.y + 7, 3, 2); rect(g, '#ffd27a', p.x + 8, p.y + 10, 3, 2); rect(g, '#ffffff66', p.x, p.y, 16, 2);
      break;
    case 'bike':
      disc(g, p.x, p.y, 3, '#20252c'); disc(g, p.x + 10, p.y, 3, '#20252c');
      rect(g, '#38e1ff', p.x, p.y - 2, 10, 1); rect(g, '#38e1ff', p.x + 4, p.y - 4, 1, 3);
      break;
    case 'fountain':
      ellipse(g, p.x - 10, p.y + 10, p.r, p.r * 0.7, PAL.shadow);
      ellipse(g, p.x, p.y, p.r, p.r * 0.7, '#8e9aa5');
      ellipse(g, p.x, p.y - 1, p.r - 2, p.r * 0.7 - 2, '#c2ccd4');
      ellipse(g, p.x, p.y, p.r - 6, p.r * 0.7 - 6, '#2f86b8');
      ellipse(g, p.x + 2, p.y - 2, p.r - 10, p.r * 0.7 - 9, '#4fb3e0');
      for (let i = 0; i < 14; i++) { const a = R() * 6.28, d = R() * (p.r - 12); rect(g, '#a6ecff', p.x + Math.cos(a) * d, p.y + Math.sin(a) * d * 0.6, 3, 1); }
      disc(g, p.x, p.y - 2, 5, '#b8c3cc'); disc(g, p.x, p.y - 4, 3, '#e9f7ff');
      break;
    case 'pond':
      ellipse(g, p.x, p.y, p.rx + 4, p.ry + 4, '#6f8a5a');
      ellipse(g, p.x, p.y, p.rx, p.ry, '#2d7fa8');
      ellipse(g, p.x + 4, p.y - 3, p.rx - 8, p.ry - 7, '#3f98c4');
      for (let i = 0; i < 18; i++) { const a = R() * 6.28, d = R() * 0.8; rect(g, '#a6ecff', p.x + Math.cos(a) * p.rx * d, p.y + Math.sin(a) * p.ry * d, 4, 1); }
      for (let i = 0; i < 5; i++) { const a = R() * 6.28, d = 0.3 + R() * 0.5; disc(g, p.x + Math.cos(a) * p.rx * d, p.y + Math.sin(a) * p.ry * d, 3, '#4f9a40'); }
      break;
    case 'board':
      rect(g, PAL.shadow, p.x - 4, p.y + 2, 26, 8);
      rect(g, '#5e3c26', p.x + 2, p.y + 4, 2, 6); rect(g, '#5e3c26', p.x + 20, p.y + 4, 2, 6);
      rect(g, '#7c5133', p.x, p.y - 12, 24, 16); rect(g, '#c9a27a', p.x + 1, p.y - 11, 22, 14);
      for (let i = 0; i < 5; i++) rect(g, ['#ffe08a', '#9fe3ff', '#ffb3d6', '#c8ff9a', '#ffffff'][i], p.x + 2 + (i % 3) * 7, p.y - 10 + Math.floor(i / 3) * 6, 6, 5);
      break;
    case 'table':
      rect(g, PAL.shadow, p.x - 3, p.y + 3, 20, 10);
      disc(g, p.x + 10, p.y + 5, 6, '#e8e1d6'); disc(g, p.x + 10, p.y + 5, 4, '#f6f2ea');
      rect(g, '#7c5133', p.x - 2, p.y + 3, 3, 5); rect(g, '#7c5133', p.x + 19, p.y + 3, 3, 5);
      break;
    case 'path':
      tiles(g, p, 8, ['#b9b0a0', '#c3baa9', '#b1a897'], '#a1988a', 3);
      break;
    case 'pit':
      rect(g, '#5d6b77', p.x - 1, p.y - 1, p.w + 2, p.h + 2); rect(g, '#3a2e26', p.x, p.y, p.w, p.h);
      g.fillStyle = '#6f7d89'; for (let i = 3; i < p.w; i += 4) g.fillRect(p.x + i, p.y + 1, 1, p.h - 2);
      break;
    case 'mat':
      rect(g, '#1d222a', p.x, p.y, p.w, p.h); rect(g, '#38e1ff66', p.x + 2, p.y + 2, p.w - 4, 1);
      break;
    case 'logo': {
      ellipse(g, p.x, p.y, 150, 46, '#9aa9b5'); ellipse(g, p.x, p.y, 142, 40, '#c9d3db');
      ellipse(g, p.x, p.y, 120, 30, '#2a2f3b');
      g.font = 'bold 26px ui-monospace, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#a3561b'; g.fillText('PIXELCON', p.x + 2, p.y + 2);
      g.fillStyle = '#ffcf4a'; g.fillText('PIXELCON', p.x, p.y);
      rect(g, '#ff4fb4', p.x - 100, p.y + 18, 200, 2); rect(g, '#38e1ff', p.x - 70, p.y - 20, 140, 2);
      break;
    }
  }
}
function umbrella(g, p) {
  disc(g, p.x + 10, p.y - 4, 11, '#00000030');
  disc(g, p.x + 10, p.y - 6, 10, '#ff5d9e');
  for (let a = 0; a < 8; a += 2) {
    const ang = (a / 8) * Math.PI * 2;
    for (let d = 2; d < 10; d++) rect(g, '#ffe1ec', p.x + 10 + Math.cos(ang) * d, p.y - 6 + Math.sin(ang) * d, 1, 1);
  }
  disc(g, p.x + 10, p.y - 6, 2, '#fff');
}

const GROUND_PROPS = new Set(['path', 'pit', 'mat', 'logo', 'pond']);

export function accentOf(b) {
  if (b.kind === 'studio') return app.booths[b.slot]?.color || '#888888';
  if (b.kind === 'stage') return stageById(b.stage).color;
  if (b.kind === 'mall') return '#38e1ff';
  if (b.kind === 'cafe') return '#ff6fa8';
  if (b.kind === 'kiosk') return '#b57bff';
  if (b.kind === 'info') return '#ffcf4a';
  return districtById(b.district).color;
}

// ---------- Vẽ một chunk ----------
export function paintChunk(world, cx, cy) {
  const S = WORLD.CHUNK;
  const box = { x: cx * S, y: cy * S, w: S, h: S };
  const bg = document.createElement('canvas');
  bg.width = bg.height = S;
  const g = bg.getContext('2d');
  g.translate(-box.x, -box.y);
  const R = rng(cx * 92821 + cy * 68917 + 7);

  tiles(g, box, 16, PAL.pave, PAL.grout, 1);
  speckle(g, box, ['#ffffff10', '#00000014'], 0.004, R, 2);
  for (const w of world.walks) { const r = inter(w, box); if (r) tiles(g, r, 12, PAL.walk, PAL.walkGrout, 2); }
  for (const p of world.plazas) {
    const r = inter(p, box);
    if (!r) continue;
    tiles(g, r, 24, p.style === 'mall' ? ['#a7bccb', '#afc3d1'] : p.style === 'spawn' ? ['#b9c4cd', '#c2ccd4'] : ['#b4c1cb', '#bcc8d1'], '#94a5b2', 4);
    if (p.style === 'stage') for (let x = p.x + 30; x < p.x + p.w - 30; x += 60) rect(g, (p.color || '#ff4fb4') + '55', x, p.y + 10, 30, 3);
    if (p.style === 'mall') for (let x = p.x + 10; x < p.x + p.w - 10; x += 30) rect(g, '#38e1ff44', x, p.y + 6, 14, 2);
  }
  for (const gr of world.grass) {
    const r = inter(gr, box);
    if (!r) continue;
    rect(g, PAL.grass, r.x, r.y, r.w, r.h);
    speckle(g, r, [PAL.grassL, PAL.grassD, '#58a04a'], 0.06, R, 2);
    speckle(g, r, ['#ff7fbf', '#ffe0ef', '#ffd86b'], 0.002, R, 2);
  }
  for (const rd of world.roads) {
    const r = inter(rd, box);
    if (!r) continue;
    rect(g, PAL.asph, r.x, r.y, r.w, r.h);
    speckle(g, r, PAL.asphN, 0.06, R);
    if (rd.dir === 'v') {
      rect(g, PAL.curb, rd.x, r.y, 2, r.h); rect(g, PAL.curb, rd.x + rd.w - 2, r.y, 2, r.h);
      const mx = rd.x + rd.w / 2;
      rect(g, PAL.lineY, mx - 3, r.y, 2, r.h); rect(g, PAL.lineY, mx + 1, r.y, 2, r.h);
      g.fillStyle = PAL.lineW;
      for (let y = Math.floor(r.y / 24) * 24; y < r.y + r.h; y += 24) { g.fillRect(rd.x + 15, y, 1, 12); g.fillRect(rd.x + rd.w - 16, y, 1, 12); }
    } else {
      rect(g, PAL.curb, r.x, rd.y, r.w, 2); rect(g, PAL.curb, r.x, rd.y + rd.h - 2, r.w, 2);
      const my = rd.y + rd.h / 2;
      rect(g, PAL.lineY, r.x, my - 3, r.w, 2); rect(g, PAL.lineY, r.x, my + 1, r.w, 2);
      g.fillStyle = PAL.lineW;
      for (let x = Math.floor(r.x / 24) * 24; x < r.x + r.w; x += 24) { g.fillRect(x, rd.y + 15, 12, 1); g.fillRect(x, rd.y + rd.h - 16, 12, 1); }
    }
  }
  // giao lộ: đường-đường để trống, đường-phố đi bộ có vạch qua đường
  for (const a of world.roads) for (const b of [...world.roads, ...world.walks]) {
    if (a.dir === b.dir) continue;
    const r = inter(a, b);
    if (!r || !inter(r, box)) continue;
    if (world.roads.includes(b)) { rect(g, PAL.asph, r.x + 2, r.y + 2, r.w - 4, r.h - 4); continue; }
    g.fillStyle = '#e4e9ee';
    if (a.dir === 'v') for (let x = r.x + 4; x < r.x + r.w - 4; x += 8) { g.fillRect(x, r.y + 4, 4, 14); g.fillRect(x, r.y + r.h - 18, 4, 14); }
    else for (let y = r.y + 4; y < r.y + r.h - 4; y += 8) { g.fillRect(r.x + 4, y, 14, 4); g.fillRect(r.x + r.w - 18, y, 14, 4); }
  }

  const items = world.index.query(box.x, box.y, S, S);
  const blds = [], trees = [], props = [];
  for (const it of items) (it.k === 'b' ? blds : it.k === 't' ? trees : props).push(it.o);

  for (const p of props) if (GROUND_PROPS.has(p.type)) prop(g, p, rng(p.x * 31 + p.y));
  for (const b of blds) {
    g.fillStyle = PAL.shadow;
    g.beginPath();
    g.moveTo(b.x, b.y + 6); g.lineTo(b.x - 22, b.y + 22); g.lineTo(b.x - 22, b.y + b.h + 16);
    g.lineTo(b.x + b.w - 22, b.y + b.h + 16); g.lineTo(b.x + b.w, b.y + b.h); g.lineTo(b.x, b.y + b.h);
    g.closePath(); g.fill();
  }
  for (const t of trees) treeShadow(g, t);
  for (const b of blds) {
    const BR = rng(b.seed);
    const pal = ROOFS[Math.floor(BR() * ROOFS.length)];
    const accent = accentOf(b);
    roof(g, b, BR, pal, accent);
    facade(g, b, BR, accent);
  }
  for (const p of props) if (!GROUND_PROPS.has(p.type)) prop(g, p, rng(p.x * 31 + p.y));
  for (const t of trees) treeTrunk(g, t);

  // lớp trên
  let fg = null;
  const tops = trees.length || props.some((p) => p.type === 'table');
  if (tops) {
    fg = document.createElement('canvas');
    fg.width = fg.height = S;
    const f = fg.getContext('2d');
    f.translate(-box.x, -box.y);
    for (const t of trees.sort((a, b) => a.y - b.y)) canopy(f, t);
    for (const p of props) if (p.type === 'table') umbrella(f, p);
  }
  return { bg, fg };
}

export { sprite };
