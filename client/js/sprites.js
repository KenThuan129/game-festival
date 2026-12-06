// Nạp tilesheet Kenney và vẽ sprite theo chỉ số.
const SHEETS = {
  tiles: { src: '/assets/tiles.png', ts: 18, cols: 20 },
  chars: { src: '/assets/chars.png', ts: 24, cols: 9 },
  food: { src: '/assets/food.png', ts: 18, cols: 16 },
  industrial: { src: '/assets/industrial.png', ts: 18, cols: 16 },
};

// Cặp khung hình đi bộ cho 5 skin nhân vật
export const SKINS = [[0, 1], [2, 3], [4, 5], [6, 7], [9, 10]];

export async function loadSprites() {
  await Promise.all(Object.values(SHEETS).map((s) => new Promise((ok, fail) => {
    s.img = new Image();
    s.img.onload = ok; s.img.onerror = fail;
    s.img.src = s.src;
  })));
}

export function sheet(name) { return SHEETS[name]; }

export function draw(ctx, name, i, x, y, scale = 1, flip = false) {
  const s = SHEETS[name];
  const sx = (i % s.cols) * s.ts, sy = Math.floor(i / s.cols) * s.ts, d = s.ts * scale;
  if (flip) {
    ctx.save(); ctx.translate(x + d, y); ctx.scale(-1, 1);
    ctx.drawImage(s.img, sx, sy, s.ts, s.ts, 0, 0, d, d);
    ctx.restore();
  } else ctx.drawImage(s.img, sx, sy, s.ts, s.ts, x, y, d, d);
}

// Ảnh bìa game vẽ bằng pixel art: nền gradient theo màu game + icon + tên.
const coverCache = new Map();
export function cover(g) {
  if (coverCache.has(g.id)) return coverCache.get(g.id);
  const c = document.createElement('canvas');
  c.width = 320; c.height = 180;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const grd = ctx.createLinearGradient(0, 0, 320, 180);
  grd.addColorStop(0, g.color); grd.addColorStop(1, '#14121f');
  ctx.fillStyle = grd; ctx.fillRect(0, 0, 320, 180);
  // hoạ tiết ô vuông
  ctx.fillStyle = '#ffffff10';
  for (let y = 0; y < 180; y += 12) for (let x = (y / 12) % 2 ? 0 : 12; x < 320; x += 24) ctx.fillRect(x, y, 12, 12);
  // vài sprite trang trí cố định theo id
  let seed = [...g.id].reduce((a, ch) => a + ch.charCodeAt(0), 0);
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  ctx.globalAlpha = 0.35;
  for (let k = 0; k < 6; k++) draw(ctx, g.icon[0], g.icon[1], rnd() * 290, rnd() * 150, 1.5);
  ctx.globalAlpha = 1;
  draw(ctx, g.icon[0], g.icon[1], 210, 40, 5);
  ctx.fillStyle = '#000a'; ctx.fillRect(0, 128, 320, 52);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 22px monospace'; ctx.textBaseline = 'top';
  ctx.fillText(g.title, 12, 136, 296);
  ctx.fillStyle = '#ffffffaa'; ctx.font = '12px monospace';
  ctx.fillText(g.studio + ' · ' + g.country, 12, 162);
  const url = c.toDataURL();
  coverCache.set(g.id, url);
  return url;
}

export function skinPreview(skin, size = 64) {
  const c = document.createElement('canvas');
  c.width = 24; c.height = 24;
  const ctx = c.getContext('2d');
  draw(ctx, 'chars', SKINS[skin][0], 0, 0);
  c.style.width = c.style.height = size + 'px';
  return c;
}
