// Sprite Kenney (CC0): nạp tilesheet, vẽ theo chỉ số, sinh ảnh bìa game có cache.
const SHEETS = {
  tiles: { src: '/assets/tiles.png', ts: 18, cols: 20 },
  chars: { src: '/assets/chars.png', ts: 24, cols: 9 },
  food: { src: '/assets/food.png', ts: 18, cols: 16 },
  industrial: { src: '/assets/industrial.png', ts: 18, cols: 16 },
};

// Cặp khung hình đi bộ cho 5 skin người chơi
export const SKINS = [[0, 1], [2, 3], [4, 5], [6, 7], [9, 10]];
export const NPC_SKINS = [[0, 1], [2, 3], [4, 5], [6, 7], [9, 10], [13, 14], [15, 16]];

export async function loadSprites() {
  await Promise.all(Object.values(SHEETS).map((s) => new Promise((ok, fail) => {
    s.img = new Image();
    s.img.onload = ok; s.img.onerror = () => fail(new Error('Không tải được ' + s.src));
    s.img.src = s.src;
  })));
}

export function sprite(ctx, name, i, x, y, scale = 1, flip = false) {
  const s = SHEETS[name];
  if (!s?.img) return;
  const sx = (i % s.cols) * s.ts, sy = Math.floor(i / s.cols) * s.ts, d = s.ts * scale;
  if (flip) {
    ctx.save(); ctx.translate(x + d, y); ctx.scale(-1, 1);
    ctx.drawImage(s.img, sx, sy, s.ts, s.ts, 0, 0, d, d);
    ctx.restore();
  } else ctx.drawImage(s.img, sx, sy, s.ts, s.ts, x, y, d, d);
}

// Ảnh bìa pixel: gradient màu game + icon + tên. Giữ tối đa 300 ảnh trong bộ nhớ.
const covers = new Map();
export function cover(g) {
  if (covers.has(g.id)) { const v = covers.get(g.id); covers.delete(g.id); covers.set(g.id, v); return v; }
  const c = document.createElement('canvas');
  c.width = 320; c.height = 180;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const grd = ctx.createLinearGradient(0, 0, 320, 180);
  grd.addColorStop(0, g.color); grd.addColorStop(1, '#12101c');
  ctx.fillStyle = grd; ctx.fillRect(0, 0, 320, 180);
  ctx.fillStyle = '#ffffff10';
  for (let y = 0; y < 180; y += 12) for (let x = (y / 12) % 2 ? 0 : 12; x < 320; x += 24) ctx.fillRect(x, y, 12, 12);
  let seed = [...g.id].reduce((a, ch) => a + ch.charCodeAt(0), 0);
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  ctx.globalAlpha = 0.3;
  for (let k = 0; k < 6; k++) sprite(ctx, g.icon[0], g.icon[1], rnd() * 290, rnd() * 120, 1.5);
  ctx.globalAlpha = 1;
  sprite(ctx, g.icon[0], g.icon[1], 214, 30, 5);
  ctx.fillStyle = '#000000b0'; ctx.fillRect(0, 126, 320, 54);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 22px ui-monospace, monospace'; ctx.textBaseline = 'top';
  ctx.fillText(g.title, 12, 134, 296);
  ctx.fillStyle = '#ffffffb0'; ctx.font = '12px ui-monospace, monospace';
  ctx.fillText(`${g.studio} · ${g.country || ''}`, 12, 160, 296);
  const url = c.toDataURL();
  covers.set(g.id, url);
  if (covers.size > 300) covers.delete(covers.keys().next().value);
  return url;
}

export function skinCanvas(skin, size = 64) {
  const c = document.createElement('canvas');
  c.width = 24; c.height = 24;
  sprite(c.getContext('2d'), 'chars', SKINS[skin][0], 0, 0);
  c.style.width = c.style.height = size + 'px';
  return c;
}

export function iconCanvas(icon, size = 24) {
  const c = document.createElement('canvas');
  c.width = 18; c.height = 18;
  sprite(c.getContext('2d'), icon[0], icon[1], 0, 0);
  c.style.width = c.style.height = size + 'px';
  c.className = 'px';
  return c;
}
