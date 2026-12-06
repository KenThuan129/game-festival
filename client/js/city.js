// Họa sĩ khu phố: vẽ toàn bộ bản đồ pixel art theo phong cách cyber-xanh nhìn từ trên xuống.
// Vẽ một lần ra 2 lớp: bg (mặt đất, tòa nhà, đồ vật) và fg (tán cây, ô dù) phủ lên nhân vật.
import { WORLD_W, WORLD_H } from '/shared/map.js';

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
const CAR_COLORS = ['#d94c5a', '#e8e8ee', '#3a84d6', '#f2b233', '#2f3540', '#46b39a'];
const TOWER_SIGNS = ['BYTE BANK', 'NOODLE.EXE', '8-BIT HOTEL', 'GLITCH GYM', 'SAVE POINT INN', 'RAMEN RAM', 'LOW-POLY LABS', 'CO-OP CAFÉ', 'PATCH NOTES', 'NEON ARCADE'];

function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rect = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
export function disc(g, cx, cy, r, c) {
  g.fillStyle = c;
  cx = Math.round(cx); cy = Math.round(cy);
  for (let dy = -r; dy <= r; dy++) {
    const w = Math.floor(Math.sqrt(r * r - dy * dy));
    g.fillRect(cx - w, cy + dy, w * 2 + 1, 1);
  }
}
function ellipse(g, cx, cy, rx, ry, c) {
  g.fillStyle = c;
  for (let dy = -ry; dy <= ry; dy++) {
    const w = Math.floor(rx * Math.sqrt(1 - (dy * dy) / (ry * ry)));
    g.fillRect(Math.round(cx - w), Math.round(cy + dy), w * 2 + 1, 1);
  }
}
function tiles(g, x0, y0, w, h, size, colors, grout, R) {
  for (let y = Math.floor(y0 / size) * size; y < y0 + h; y += size) {
    for (let x = Math.floor(x0 / size) * size; x < x0 + w; x += size) {
      const cx = Math.max(x, x0), cy = Math.max(y, y0);
      const cw = Math.min(x + size, x0 + w) - cx, ch = Math.min(y + size, y0 + h) - cy;
      if (cw <= 0 || ch <= 0) continue;
      rect(g, colors[Math.floor(R() * colors.length)], cx, cy, cw, ch);
      g.fillStyle = grout;
      if (y >= y0) g.fillRect(cx, y, cw, 1);
      if (x >= x0) g.fillRect(x, cy, 1, ch);
    }
  }
}
function speckle(g, x, y, w, h, colors, density, R, s = 1) {
  const n = Math.floor(w * h * density);
  for (let i = 0; i < n; i++) rect(g, colors[Math.floor(R() * colors.length)], x + R() * w, y + R() * h, s, s);
}

// ---------- Xe hơi nhìn từ trên ----------
export function drawCar(g, x, y, dir, colorIdx) {
  const c = CAR_COLORS[colorIdx % CAR_COLORS.length];
  const v = dir === 'v' || dir === 'n' || dir === 's';
  const w = v ? 20 : 36, h = v ? 36 : 20;
  rect(g, 'rgba(10,18,36,0.35)', x - 3, y + 3, w, h);
  rect(g, '#14181f', x - 1, y - 1, w + 2, h + 2);
  rect(g, c, x, y, w, h);
  if (v) {
    const up = dir !== 's';
    rect(g, '#ffffff33', x + 2, y + 1, 3, h - 2);
    rect(g, '#1a2738', x + 2, y + (up ? 7 : 22), w - 4, 7);   // kính trước
    rect(g, '#22324a', x + 3, y + (up ? 24 : 7), w - 6, 5);   // kính sau
    rect(g, '#00000022', x + 3, y + 14, w - 6, 9);
    rect(g, '#fff6c2', x + 2, y + (up ? 0 : h - 2), 4, 2); rect(g, '#fff6c2', x + w - 6, y + (up ? 0 : h - 2), 4, 2);
    rect(g, '#ff3a3a', x + 2, y + (up ? h - 2 : 0), 3, 2); rect(g, '#ff3a3a', x + w - 5, y + (up ? h - 2 : 0), 3, 2);
  } else {
    const right = dir !== 'w';
    rect(g, '#ffffff33', x + 1, y + 2, w - 2, 3);
    rect(g, '#1a2738', x + (right ? 22 : 7), y + 2, 7, h - 4);
    rect(g, '#22324a', x + (right ? 7 : 24), y + 3, 5, h - 6);
    rect(g, '#00000022', x + 13, y + 3, 9, h - 6);
    rect(g, '#fff6c2', x + (right ? w - 2 : 0), y + 2, 2, 4); rect(g, '#fff6c2', x + (right ? w - 2 : 0), y + h - 6, 2, 4);
    rect(g, '#ff3a3a', x + (right ? 0 : w - 2), y + 2, 2, 3); rect(g, '#ff3a3a', x + (right ? 0 : w - 2), y + h - 5, 2, 3);
  }
}

// ---------- Cây ----------
function treeShadow(g, t) { ellipse(g, t.x - 10, t.y + 12, t.r, Math.round(t.r * 0.8), PAL.shadow); }
function treeTrunk(g, t) { rect(g, '#4a3326', t.x - 2, t.y + t.r * 0.35, 5, 10); rect(g, '#6b4a36', t.x - 1, t.y + t.r * 0.35, 2, 10); }
function canopy(g, t, R) {
  const r = Math.round(t.r);
  const blobs = [];
  const n = 5 + Math.floor(r / 5);
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2, d = R() * r * 0.5;
    blobs.push({ x: t.x + Math.cos(a) * d, y: t.y + Math.sin(a) * d * 0.85, r: Math.round(r * (0.45 + R() * 0.25)) });
  }
  blobs.push({ x: t.x, y: t.y, r: Math.round(r * 0.62) });
  for (const b of blobs) disc(g, b.x, b.y + 2, b.r + 1, '#1d4a22');
  for (const b of blobs) disc(g, b.x, b.y, b.r, '#2f6e2d');
  for (const b of blobs) disc(g, b.x + 1, b.y - 2, Math.round(b.r * 0.82), '#3f8a36');
  for (const b of blobs) if (b.x >= t.x - r * 0.2 || b.y <= t.y) disc(g, b.x + 2, b.y - 3, Math.round(b.r * 0.55), '#5aa944');
  for (const b of blobs) if (b.x > t.x && b.y < t.y + 2) disc(g, b.x + 3, b.y - 4, Math.round(b.r * 0.28), '#86cf58');
  // kết cấu lá
  for (let i = 0; i < r * 5; i++) {
    const a = R() * Math.PI * 2, d = R() * r * 0.95;
    const x = t.x + Math.cos(a) * d, y = t.y + Math.sin(a) * d * 0.85;
    const light = (x - t.x) - (y - t.y) > 0;
    rect(g, light ? (R() < 0.5 ? '#9be06a' : '#6dbb4c') : '#24572a', x, y, 2, 2);
  }
}

// ---------- Mái nhà ----------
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
  speckle(g, x, y, w, h, [PAL.grassL, PAL.grassD], 0.15, R, 2);
  for (let i = 0; i < Math.max(2, (w * h) / 250); i++) {
    const cx = x + 4 + R() * (w - 8), cy = y + 4 + R() * (h - 8);
    disc(g, cx, cy, 3, '#2f6e2d'); disc(g, cx + 1, cy - 1, 2, '#5aa944');
  }
  speckle(g, x, y, w, h, ['#ff7fbf', '#ffd1e8'], 0.01, R, 1);
}
function tank(g, x, y) { disc(g, x - 2, y + 2, 7, PAL.shadow); disc(g, x, y, 7, '#6f7c89'); disc(g, x + 1, y - 1, 5, '#94a1ad'); rect(g, '#c9d2da', x + 2, y - 3, 2, 2); }

function roof(g, b, R, pal) {
  const rh = b.h - b.facade;
  const { x, y, w } = b;
  rect(g, pal.base, x, y, w, rh);
  // viền tường mái: sáng phía trên-phải, tối phía dưới-trái (nắng từ góc trên phải)
  rect(g, pal.light, x, y, w, 3); rect(g, pal.light, x + w - 3, y, 3, rh);
  rect(g, pal.dark, x, y + rh - 3, w, 3); rect(g, pal.dark, x, y, 3, rh);
  rect(g, '#00000022', x + 3, y + 3, w - 6, 2);
  speckle(g, x + 4, y + 4, w - 8, rh - 8, ['#ffffff0d', '#0000001a'], 0.03, R, 2);

  const inner = { x: x + 8, y: y + 8, w: w - 16, h: rh - 16 };
  if (b.kind === 'hall') {
    // giếng trời kính lớn + dải neon
    const sx = x + 40, sy = y + 30, sw = w - 80, sh = rh - 70;
    rect(g, PAL.shadow, sx - 6, sy + 4, sw, sh);
    rect(g, '#2a3442', sx - 2, sy - 2, sw + 4, sh + 4);
    for (let yy = sy; yy < sy + sh; yy += 14) for (let xx = sx; xx < sx + sw; xx += 20) {
      rect(g, ((xx + yy) / 2) % 3 < 1 ? '#5fb7d9' : '#4a9cc4', xx + 1, yy + 1, 18, 12);
      rect(g, '#9fe3ff', xx + 2, yy + 2, 6, 1);
    }
    rect(g, '#ff4fb4', sx - 2, sy + sh + 8, sw + 4, 2);
    rect(g, '#38e1ff', sx - 2, sy - 10, sw + 4, 2);
    for (let i = 0; i < 6; i++) acUnit(g, x + 12 + i * 18, y + rh - 22);
    for (let i = 0; i < 4; i++) vent(g, x + w - 20 - i * 14, y + 16);
    return;
  }
  if (b.kind === 'mall') {
    for (let i = 0; i < 3; i++) {
      const sy = y + 18 + i * 52;
      if (sy + 30 > y + rh - 10) break;
      rect(g, PAL.shadow, x + 26, sy + 4, w - 140, 26);
      rect(g, '#2a3442', x + 30, sy, w - 140, 26);
      for (let xx = x + 32; xx < x + w - 112; xx += 12) { rect(g, '#5aaed2', xx, sy + 2, 10, 22); rect(g, '#a6ecff', xx + 1, sy + 3, 2, 8); }
    }
    garden(g, x + w - 96, y + 16, 80, rh - 40, R);
    for (let i = 0; i < 4; i++) acUnit(g, x + 30 + i * 18, y + rh - 22);
    return;
  }
  if (b.kind === 'cafe') {
    // mái bạt sọc
    for (let xx = x + 3; xx < x + w - 3; xx += 8) rect(g, (xx - x) % 16 < 8 ? '#ff6fa8' : '#ffe1ec', xx, y + 3, Math.min(8, x + w - 3 - xx), rh - 6);
    rect(g, '#00000025', x + 3, y + rh - 8, w - 6, 5);
    return;
  }
  if (b.kind === 'kiosk') {
    solar(g, x + 10, y + 10, w - 20, rh - 22);
    return;
  }
  if (b.kind === 'tower') {
    // khối nâng tầng
    const ix = x + 14, iy = y + 14, iw = w - 34, ih = rh - 40;
    if (iw > 30 && ih > 30) {
      rect(g, PAL.shadow, ix - 8, iy + 8, iw, ih);
      rect(g, pal.dark, ix, iy + ih - 6, iw, 8);
      rect(g, pal.light, ix, iy, iw, ih - 6);
      rect(g, pal.base, ix + 3, iy + 3, iw - 6, ih - 12);
      if (R() < 0.5) {
        const cx = ix + iw / 2, cy = iy + ih / 2 - 3, rr = Math.min(iw, ih) / 2 - 8;
        if (rr > 8) {
          disc(g, cx, cy, Math.round(rr), '#3a404b'); disc(g, cx, cy, Math.round(rr) - 2, '#4a515d');
          rect(g, '#f0c040', cx - 5, cy - 6, 2, 12); rect(g, '#f0c040', cx + 3, cy - 6, 2, 12); rect(g, '#f0c040', cx - 3, cy - 1, 6, 2);
        }
      } else {
        for (let yy = iy + 8; yy < iy + ih - 18; yy += 14) for (let xx = ix + 6; xx < ix + iw - 16; xx += 18) acUnit(g, xx, yy);
      }
      // ăng-ten
      rect(g, '#2a2f37', x + w - 14, y + 6, 2, 16); disc(g, x + w - 13, y + 6, 2, '#ff4f6a');
    }
    const neon = PAL.neon[Math.floor(R() * PAL.neon.length)];
    rect(g, neon, x + 3, y + rh - 4, w - 6, 1);
    return;
  }
  // studio / block: đồ trên mái ngẫu nhiên
  const used = [];
  const free = (rx, ry, rw, rh2) => {
    if (rx < inner.x || ry < inner.y || rx + rw > inner.x + inner.w || ry + rh2 > inner.y + inner.h) return false;
    if (used.some((u) => rx < u.x + u.w + 3 && rx + rw + 3 > u.x && ry < u.y + u.h + 3 && ry + rh2 + 3 > u.y)) return false;
    used.push({ x: rx, y: ry, w: rw, h: rh2 }); return true;
  };
  if (R() < 0.6 && inner.w > 70 && inner.h > 70) {
    const pw = Math.floor(inner.w * (0.4 + R() * 0.2)), ph = Math.floor(inner.h * (0.35 + R() * 0.2));
    const px = inner.x + (R() < 0.5 ? 4 : inner.w - pw - 4), py = inner.y + 4;
    used.push({ x: px - 10, y: py, w: pw + 10, h: ph + 12 });
    rect(g, PAL.shadow, px - 10, py + 8, pw, ph);
    rect(g, pal.dark, px, py + ph - 8, pw, 10);
    for (let xx = px + 3; xx < px + pw - 5; xx += 7) rect(g, R() < 0.3 ? '#7fe0ff' : '#1b2538', xx, py + ph - 6, 4, 4);
    rect(g, pal.light, px, py, pw, ph - 8);
    rect(g, pal.base, px + 3, py + 3, pw - 6, ph - 14);
    for (let k = 0; k < 3; k++) { const ax = px + 6 + R() * (pw - 22), ay = py + 6 + R() * (ph - 28); if (ay > py + 4) acUnit(g, Math.round(ax), Math.round(ay)); }
    // lan can
    g.fillStyle = '#8a96a2';
    for (let xx = x + 4; xx < x + w - 4; xx += 3) g.fillRect(xx, y + rh - 5, 1, 2);
  }
  if (R() < 0.55) {
    const gw = Math.floor(inner.w * (0.35 + R() * 0.3)), gh = Math.floor(inner.h * (0.3 + R() * 0.25));
    const gx = inner.x + (R() < 0.5 ? 0 : inner.w - gw), gy = inner.y + (R() < 0.5 ? 0 : inner.h - gh);
    if (free(gx, gy, gw, gh)) garden(g, gx, gy, gw, gh, R);
  }
  if (R() < 0.5) {
    const sw = Math.min(inner.w - 10, 40 + Math.floor(R() * 40)), sh = 20 + Math.floor(R() * 16);
    for (let k = 0; k < 10; k++) { const sx = inner.x + R() * (inner.w - sw), sy = inner.y + R() * (inner.h - sh); if (free(sx, sy, sw, sh)) { solar(g, Math.round(sx), Math.round(sy), sw, sh); break; } }
  }
  for (let k = 0; k < 40; k++) {
    const t = R();
    const sx = Math.round(inner.x + R() * inner.w), sy = Math.round(inner.y + R() * inner.h);
    if (t < 0.5) { if (free(sx, sy, 13, 10)) acUnit(g, sx, sy); }
    else if (t < 0.8) { if (free(sx - 4, sy - 4, 8, 8)) vent(g, sx, sy); }
    else if (free(sx - 8, sy - 8, 16, 16)) tank(g, sx, sy);
  }
}

// ---------- Mặt tiền ----------
function facade(g, b, R, accent) {
  const fy = b.y + b.h - b.facade, fh = b.facade, { x, w } = b;
  const wall = b.kind === 'tower' ? '#252a33' : b.kind === 'hall' ? '#2a2f3b' : '#2d333e';
  rect(g, wall, x, fy, w, fh);
  rect(g, '#46505e', x, fy, w, 1);
  rect(g, '#1b1f27', x, fy + 1, w, 2);
  rect(g, '#ffffff10', x + w - 3, fy, 3, fh);
  const shop = b.kind === 'tower' || b.kind === 'block' ? 20 : 24;
  // các tầng cửa sổ
  if (b.kind !== 'hall') {
    for (let yy = fy + 6; yy < fy + fh - shop - 8; yy += 12) {
      rect(g, '#353c48', x, yy + 9, w, 1);
      for (let xx = x + 5; xx < x + w - 9; xx += 9) {
        const lit = R();
        rect(g, lit < 0.18 ? '#ffd27a' : lit < 0.3 ? '#7fe0ff' : lit < 0.33 ? '#ff7fc8' : '#1b2538', xx, yy, 6, 7);
        if (lit >= 0.33) rect(g, '#2c3d58', xx, yy, 6, 1);
      }
    }
  }
  // tầng trệt: kính + cửa
  const sy = fy + fh - shop;
  rect(g, accent, x, sy - 3, w, 3);
  rect(g, '#0000004a', x, sy, w, 2);
  rect(g, '#1d3450', x + 2, sy + 2, w - 4, shop - 4);
  for (let xx = x + 2; xx < x + w - 2; xx += 16) rect(g, '#121821', xx, sy + 2, 2, shop - 4);
  for (let k = 0; k < w / 14; k++) { const xx = x + 4 + R() * (w - 12); rect(g, '#3a6288', xx, sy + 4, 2, shop - 10); rect(g, '#3a6288', xx + 3, sy + 4, 1, shop - 10); }
  // đồ trong cửa kính
  for (let xx = x + 8; xx < x + w - 10; xx += 22) if (R() < 0.6) rect(g, PAL.neon[Math.floor(R() * 5)] + '88', xx, sy + shop - 9, 6, 4);
  const dx = Math.round(x + w / 2 - 9);
  rect(g, '#0e131a', dx, sy + 3, 18, shop - 3);
  rect(g, '#7fe0ff', dx, sy + 3, 18, 1); rect(g, '#7fe0ff', dx + 8, sy + 4, 2, shop - 4);
  rect(g, '#000', x, b.y + b.h - 1, w, 1);
  // dải neon dọc cho tháp
  if (b.kind === 'tower' && w > 80) {
    const c = PAL.neon[Math.floor(R() * PAL.neon.length)];
    rect(g, c, x + 6, fy + 6, 2, fh - shop - 12);
    for (let yy = fy + 8; yy < fy + fh - shop - 8; yy += 6) rect(g, '#ffffffaa', x + 6, yy, 2, 1);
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
      speckle(g, p.x + 2, p.y + 3, p.w - 4, p.h - 5, ['#4f9a40', '#6dbb4c'], 0.35, R, 2);
      speckle(g, p.x + 2, p.y + 3, p.w - 4, p.h - 5, ['#ff6fb0', '#ffc2df'], 0.06, R, 2);
      break;
    case 'lamp':
      ellipse(g, p.x + 4, p.y + 6, 10, 4, 'rgba(255,214,140,0.10)');
      rect(g, PAL.shadow, p.x - 8, p.y + 2, 10, 2);
      rect(g, '#262b33', p.x, p.y - 14, 2, 16);
      rect(g, '#3a414c', p.x - 2, p.y - 16, 8, 3); rect(g, '#ffe7a8', p.x - 1, p.y - 13, 6, 1);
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
      ellipse(g, p.x - 10, p.y + 10, p.r, Math.round(p.r * 0.7), PAL.shadow);
      ellipse(g, p.x, p.y, p.r, Math.round(p.r * 0.7), '#8e9aa5');
      ellipse(g, p.x, p.y - 1, p.r - 2, Math.round(p.r * 0.7) - 2, '#c2ccd4');
      ellipse(g, p.x, p.y, p.r - 6, Math.round(p.r * 0.7) - 6, '#2f86b8');
      ellipse(g, p.x + 2, p.y - 2, p.r - 10, Math.round(p.r * 0.7) - 9, '#4fb3e0');
      for (let i = 0; i < 14; i++) { const a = R() * 6.28, d = R() * (p.r - 12); rect(g, '#a6ecff', p.x + Math.cos(a) * d, p.y + Math.sin(a) * d * 0.6, 3, 1); }
      disc(g, p.x, p.y - 2, 5, '#b8c3cc'); disc(g, p.x, p.y - 4, 3, '#e9f7ff');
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
    case 'car': drawCar(g, p.x, p.y, p.dir, p.color); break;
    case 'path':
      tiles(g, p.x, p.y, p.w, p.h, 8, ['#b9b0a0', '#c3baa9', '#b1a897'], '#a1988a', R);
      break;
    case 'parking':
      rect(g, PAL.asph, p.x, p.y, p.w, p.h);
      speckle(g, p.x, p.y, p.w, p.h, PAL.asphN, 0.05, R);
      g.fillStyle = PAL.lineW;
      for (let yy = p.y + 18; yy < p.y + p.h - 10; yy += 58) { g.fillRect(p.x + 12, yy, 40, 1); g.fillRect(p.x + 122, yy, 40, 1); }
      rect(g, PAL.curb, p.x, p.y, p.w, 2); rect(g, PAL.curb, p.x, p.y + p.h - 2, p.w, 2);
      break;
    case 'pit':
      rect(g, '#5d6b77', p.x - 1, p.y - 1, p.w + 2, p.h + 2); rect(g, '#3a2e26', p.x, p.y, p.w, p.h);
      g.fillStyle = '#6f7d89'; for (let i = 3; i < p.w; i += 4) g.fillRect(p.x + i, p.y + 1, 1, p.h - 2);
      break;
    case 'hedge':
      rect(g, PAL.shadow, p.x - 6, p.y + 4, p.w, p.h);
      rect(g, '#5d6873', p.x - 1, p.y - 1, p.w + 2, p.h + 2);
      rect(g, '#2c5c2b', p.x, p.y, p.w, p.h);
      speckle(g, p.x, p.y, p.w, p.h, ['#3f8a36', '#5aa944', '#86cf58'], 0.4, R, 2);
      speckle(g, p.x, p.y, p.w, p.h, ['#ff6fb0', '#ffc2df', '#ff4f8f'], 0.09, R, 2);
      break;
    case 'mat':
      rect(g, '#1d222a', p.x, p.y, p.w, p.h); rect(g, '#38e1ff55', p.x + 2, p.y + 2, p.w - 4, 1);
      break;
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

// ---------- Vẽ tổng ----------
export function paintCity(map, games) {
  const bg = document.createElement('canvas'), fg = document.createElement('canvas');
  bg.width = fg.width = WORLD_W; bg.height = fg.height = WORLD_H;
  const g = bg.getContext('2d'), f = fg.getContext('2d');
  const R = rng(42);

  // Mặt đất
  tiles(g, 0, 0, WORLD_W, WORLD_H, 16, PAL.pave, PAL.grout, R);
  speckle(g, 0, 0, WORLD_W, WORLD_H, ['#ffffff10', '#00000014'], 0.004, R, 2);
  for (const w of map.walks) tiles(g, w.x, w.y, w.w, w.h, 12, PAL.walk, PAL.walkGrout, R);
  for (const p of map.plazas) {
    tiles(g, p.x, p.y, p.w, p.h, 24, p.style === 'hall' ? ['#b4c1cb', '#bcc8d1'] : ['#a7bccb', '#afc3d1'], '#94a5b2', R);
    const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
    if (p.style === 'hall') {
      for (let i = 0; i < 5; i++) { rect(g, '#ff4fb455', cx - 160 + i * 80, cy - 2, 40, 4); }
      ellipse(g, cx, cy + 6, 46, 18, '#9aa9b5'); ellipse(g, cx, cy + 6, 40, 14, '#c9d3db');
      rect(g, '#ff4fb4', cx - 30, cy + 5, 60, 2); rect(g, '#38e1ff', cx - 20, cy + 9, 40, 1);
    } else {
      for (let xx = p.x + 10; xx < p.x + p.w - 10; xx += 30) rect(g, '#38e1ff44', xx, p.y + 6, 14, 2);
    }
  }
  for (const gr of map.grass) {
    rect(g, PAL.grass, gr.x, gr.y, gr.w, gr.h);
    speckle(g, gr.x, gr.y, gr.w, gr.h, [PAL.grassL, PAL.grassD, '#58a04a'], 0.06, R, 2);
    speckle(g, gr.x, gr.y, gr.w, gr.h, ['#ff7fbf', '#ffe0ef', '#ffd86b'], 0.002, R, 2);
    rect(g, '#5d6b77', gr.x, gr.y, gr.w, 2); rect(g, '#5d6b77', gr.x, gr.y + gr.h - 2, gr.w, 2);
  }
  // Đường nhựa
  for (const r of map.roads) {
    rect(g, PAL.asph, r.x, r.y, r.w, r.h);
    speckle(g, r.x, r.y, r.w, r.h, PAL.asphN, 0.06, R);
    if (r.dir === 'v') {
      rect(g, PAL.curb, r.x, r.y, 2, r.h); rect(g, PAL.curb, r.x + r.w - 2, r.y, 2, r.h);
      const cx = r.x + r.w / 2;
      rect(g, PAL.lineY, cx - 3, r.y, 2, r.h); rect(g, PAL.lineY, cx + 1, r.y, 2, r.h);
      g.fillStyle = PAL.lineW;
      for (let y = r.y; y < r.y + r.h; y += 24) { g.fillRect(r.x + 17, y, 1, 12); g.fillRect(r.x + r.w - 18, y, 1, 12); }
    } else {
      rect(g, PAL.curb, r.x, r.y, r.w, 2); rect(g, PAL.curb, r.x, r.y + r.h - 2, r.w, 2);
      g.fillStyle = PAL.lineY;
      for (let x = r.x; x < r.x + r.w; x += 28) g.fillRect(x, r.y + r.h / 2 - 1, 14, 2);
    }
  }
  // Vạch qua đường
  const zebra = (x, y, w, h, vertical) => {
    g.fillStyle = '#e4e9ee';
    if (vertical) for (let yy = y; yy < y + h; yy += 8) g.fillRect(x, yy, w, 4);
    else for (let xx = x; xx < x + w; xx += 8) g.fillRect(xx, y, 4, h);
  };
  zebra(970, 584, 68, 14, false); zebra(970, 674, 68, 14, false);
  zebra(970, 1098, 68, 14, false); zebra(970, 1170, 68, 14, false);
  zebra(424, 1122, 14, 44, true); zebra(492, 1122, 14, 44, true);
  zebra(1504, 1122, 14, 44, true); zebra(1572, 1122, 14, 44, true);

  for (const p of map.props) if (['path', 'parking', 'mat', 'pit'].includes(p.type)) prop(g, p, R);

  // Bóng đổ
  for (const b of map.buildings) {
    g.fillStyle = PAL.shadow;
    g.beginPath();
    g.moveTo(b.x, b.y + 6); g.lineTo(b.x - 22, b.y + 22); g.lineTo(b.x - 22, b.y + b.h + 16);
    g.lineTo(b.x + b.w - 22, b.y + b.h + 16); g.lineTo(b.x + b.w, b.y + b.h); g.lineTo(b.x, b.y + b.h);
    g.closePath(); g.fill();
  }
  for (const t of map.trees) treeShadow(g, t);

  // Tòa nhà
  let signIdx = 0;
  for (const b of map.buildings) {
    const BR = rng(b.seed);
    const pal = ROOFS[Math.floor(BR() * ROOFS.length)];
    const game = b.kind === 'studio' ? games.find((x) => x.slot === b.slot) : null;
    const accent = game ? game.color : b.kind === 'hall' ? '#ff4fb4' : b.kind === 'mall' ? '#38e1ff' : b.kind === 'cafe' ? '#ff6fa8' : PAL.neon[Math.floor(BR() * 5)];
    roof(g, b, BR, pal);
    facade(g, b, BR, accent);
    b.accent = accent;
    if (b.kind === 'tower' || b.kind === 'block') b.signText = BR() < 0.75 ? TOWER_SIGNS[signIdx++ % TOWER_SIGNS.length] : null;
  }

  for (const p of map.props) if (!['path', 'parking', 'mat', 'pit'].includes(p.type)) prop(g, p, R);
  for (const t of map.trees) treeTrunk(g, t);

  // Lớp trên: tán cây, ô dù
  const TR = rng(7);
  for (const t of [...map.trees].sort((a, b) => a.y - b.y)) canopy(f, t, TR);
  for (const p of map.props) if (p.type === 'table') umbrella(f, p);

  return { bg, fg };
}
