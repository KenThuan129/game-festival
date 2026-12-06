// PixelCon District: bản đồ khu phố dùng chung cho client (vẽ) và server (va chạm).
// Toạ độ tính bằng pixel gốc (trước khi phóng to). Bố cục lấy cảm hứng từ khu phố
// cyber xanh nhìn từ trên xuống: đại lộ, quảng trường lát gạch, công viên rợp cây, tòa nhà studio.

export const WORLD_W = 2048;
export const WORLD_H = 1408;
export const CELL = 8;                     // ô lưới va chạm
export const SPEED = 110;                  // px/giây
export const SPAWN = { x: 1004, y: 690 };
export const BOOTH_COUNT = 8;

function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildMap() {
  const R = rng(20261206);
  const roads = [];      // đường nhựa có xe chạy { x, y, w, h, dir: 'h'|'v' }
  const walks = [];      // vỉa hè / phố đi bộ { x, y, w, h }
  const plazas = [];     // quảng trường lát đá đặc biệt { x, y, w, h, style }
  const grass = [];      // bãi cỏ { x, y, w, h }
  const buildings = [];  // { id, kind, x, y, w, h, facade, slot?, sign?, seed }
  const trees = [];      // { x, y, r }
  const props = [];      // { type, x, y, ... }
  const zones = [];      // { id, type, name, x, y, w, h, slot? }
  const labels = [];     // { text, x, y }

  // ---------- Đường ----------
  roads.push({ x: 968, y: 0, w: 72, h: WORLD_H, dir: 'v' });          // Đại lộ Pixel (dọc)
  roads.push({ x: 0, y: 1120, w: WORLD_W, h: 48, dir: 'h' });         // Phố Sprite (ngang dưới)
  // Phố đi bộ
  walks.push({ x: 0, y: 580, w: WORLD_W, h: 112 });                    // Đại lộ đi bộ trung tâm
  walks.push({ x: 420, y: 0, w: 88, h: WORLD_H });
  walks.push({ x: 1500, y: 0, w: 88, h: WORLD_H });
  walks.push({ x: 940, y: 0, w: 28, h: WORLD_H });
  walks.push({ x: 1040, y: 0, w: 28, h: WORLD_H });
  walks.push({ x: 0, y: 1096, w: WORLD_W, h: 24 });
  walks.push({ x: 0, y: 1168, w: WORLD_W, h: 24 });

  const B = (o) => { const b = { seed: Math.floor(R() * 1e9), ...o }; buildings.push(b); return b; };
  const tree = (x, y, r) => trees.push({ x, y, r });
  const forest = (x0, y0, w, h, n, rmin = 16, rmax = 30) => {
    for (let i = 0; i < n * 2; i++) tree(x0 + R() * w, y0 + R() * h, rmin * 1.15 + R() * (rmax - rmin) * 1.2);
  };
  const studio = (slot, x, y, w, h, facade = 56) => {
    const b = B({ id: 'studio-' + slot, kind: 'studio', slot, x, y, w, h, facade });
    const dx = x + w / 2;
    zones.push({ id: 'booth-' + slot, type: 'booth', slot, name: 'Studio ' + (slot + 1), x: dx - 44, y: y + h - 4, w: 88, h: 44 });
    props.push({ type: 'mat', x: dx - 14, y: y + h, w: 28, h: 8 });
    return b;
  };

  // ---------- Khối A1 (tây bắc) ----------
  B({ id: 'tower-a1', kind: 'tower', x: 24, y: 20, w: 160, h: 210, facade: 90 });
  forest(200, 10, 210, 220, 16, 18, 32);
  studio(0, 30, 290, 170, 270);
  studio(1, 236, 250, 176, 310, 64);

  // ---------- Khối B1: Trung tâm hội nghị ----------
  forest(516, 0, 420, 110, 14, 18, 30);
  B({ id: 'hall', kind: 'hall', x: 528, y: 128, w: 400, h: 342, facade: 96 });
  plazas.push({ x: 508, y: 470, w: 432, h: 110, style: 'hall' });
  zones.push({ id: 'hall', type: 'hall', name: 'Trung tâm hội nghị', x: 520, y: 466, w: 416, h: 120 });
  for (const x of [560, 640, 816, 896]) props.push({ type: 'bench', x, y: 540 });
  for (const x of [536, 908]) props.push({ type: 'planter', x, y: 500, w: 24, h: 60 });
  labels.push({ text: 'PIXELCON CONVENTION CENTER', x: 728, y: 118 });

  // ---------- Khối C1: Pixel Mall (Store) ----------
  B({ id: 'tower-c1', kind: 'tower', x: 1076, y: 16, w: 170, h: 170, facade: 80 });
  forest(1262, 0, 230, 170, 10, 18, 30);
  B({ id: 'mall', kind: 'mall', x: 1076, y: 204, w: 416, h: 290, facade: 78 });
  plazas.push({ x: 1068, y: 494, w: 432, h: 86, style: 'mall' });
  zones.push({ id: 'store', type: 'store', name: 'Pixel Mall', x: 1200, y: 488, w: 170, h: 100 });
  props.push({ type: 'vending', x: 1096, y: 504 });
  props.push({ type: 'vending', x: 1116, y: 504 });
  for (const x of [1420, 1460]) props.push({ type: 'bike', x, y: 520 });

  // ---------- Khối D1 ----------
  B({ id: 'tower-d1', kind: 'tower', x: 1596, y: 16, w: 170, h: 210, facade: 96 });
  forest(1780, 0, 260, 200, 12, 18, 32);
  studio(2, 1600, 262, 196, 298);
  studio(3, 1828, 232, 200, 328, 64);

  // ---------- Khối A2 ----------
  forest(10, 700, 400, 80, 9, 16, 26);
  studio(4, 24, 820, 180, 260);
  studio(5, 232, 786, 180, 294, 64);

  // ---------- Khối B2: Công viên (Diễn đàn + Dev Lounge) ----------
  grass.push({ x: 508, y: 692, w: 432, h: 404 });
  props.push({ type: 'path', x: 508, y: 880, w: 432, h: 24 });
  props.push({ type: 'path', x: 712, y: 692, w: 24, h: 404 });
  props.push({ type: 'fountain', x: 724, y: 892, r: 40 });
  B({ id: 'forum', kind: 'kiosk', x: 548, y: 716, w: 136, h: 96, facade: 40 });
  zones.push({ id: 'forum', type: 'forum', name: 'Quảng trường diễn đàn', x: 548, y: 808, w: 136, h: 70 });
  props.push({ type: 'board', x: 560, y: 830 }); props.push({ type: 'board', x: 648, y: 830 });
  B({ id: 'cafe', kind: 'cafe', x: 776, y: 716, w: 140, h: 92, facade: 40 });
  zones.push({ id: 'lounge', type: 'lounge', name: 'Dev Lounge Café', x: 760, y: 806, w: 172, h: 72 });
  for (const [x, y] of [[788, 836], [836, 836], [884, 836]]) props.push({ type: 'table', x, y });
  forest(520, 920, 180, 170, 10, 16, 28);
  forest(752, 920, 180, 170, 10, 16, 28);
  for (const [x, y] of [[520, 700], [930, 700], [520, 860], [700, 760], [748, 760]]) tree(x, y, 18);
  labels.push({ text: 'CÔNG VIÊN CỘNG ĐỒNG', x: 724, y: 950 });

  // ---------- Khối C2 ----------
  forest(1076, 700, 420, 70, 8, 16, 26);
  studio(6, 1076, 790, 196, 290);
  studio(7, 1300, 820, 196, 260);

  // ---------- Khối D2: bãi đỗ xe + tháp ----------
  props.push({ type: 'parking', x: 1600, y: 712, w: 210, h: 370 });
  for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) {
    if (R() < 0.75) props.push({ type: 'car', x: 1622 + j * 110, y: 736 + i * 58, dir: 'v', color: Math.floor(R() * 6), solid: true });
  }
  B({ id: 'tower-d2', kind: 'tower', x: 1832, y: 712, w: 196, h: 370, facade: 120 });

  // ---------- Hàng dưới (sau phố Sprite) ----------
  let x = 8;
  while (x < WORLD_W - 60) {
    if (x > 930 && x < 1070) { x = 1076; continue; }
    if (R() < 0.3) { forest(x, 1200, 70, 200, 3, 18, 28); x += 80; continue; }
    const w = 120 + Math.floor(R() * 110);
    const ww = Math.min(w, WORLD_W - 8 - x);
    if (ww < 60) break;
    B({ id: 'filler-' + x, kind: R() < 0.5 ? 'tower' : 'block', x, y: 1200 + Math.floor(R() * 30), w: ww, h: 210, facade: 70 + Math.floor(R() * 40) });
    x += ww + 16 + Math.floor(R() * 24);
  }

  // Đèn đường dọc đại lộ đi bộ
  for (let lx = 40; lx < WORLD_W; lx += 150) {
    if (Math.abs(lx - 1004) < 60) continue;
    props.push({ type: 'lamp', x: lx, y: 588 });
    props.push({ type: 'lamp', x: lx + 70, y: 684 });
  }

  labels.push({ text: 'ĐẠI LỘ PIXEL', x: 1004, y: 1060 });

  // Dải cây + bồn hoa giữa đại lộ đi bộ
  for (let mx = 60; mx < WORLD_W - 40; mx += 120) {
    if (mx > 900 && mx < 1110) continue;
    props.push({ type: 'pit', x: mx - 10, y: 626, w: 20, h: 20 });
    tree(mx, 628, 22 + R() * 6);
    if (mx + 60 < WORLD_W - 40 && !(mx + 60 > 900 && mx + 60 < 1110)) props.push({ type: 'hedge', x: mx + 38, y: 630, w: 44, h: 12 });
  }
  // Hàng cây dọc phố đi bộ
  for (const vx of [464, 1544]) {
    for (let vy = 40; vy < WORLD_H - 20; vy += 96) {
      if ((vy > 560 && vy < 710) || (vy > 1080 && vy < 1210)) continue;
      props.push({ type: 'pit', x: vx - 10, y: vy - 2, w: 20, h: 20 });
      tree(vx, vy, 20 + R() * 8);
      if (vy + 48 < WORLD_H - 20 && !(vy + 48 > 560 && vy + 48 < 710) && !(vy + 48 > 1080 && vy + 48 < 1210)) props.push({ type: 'hedge', x: vx - 6, y: vy + 30, w: 12, h: 36 });
    }
  }

  // ---------- Lưới va chạm ----------
  const cols = WORLD_W / CELL, rows = WORLD_H / CELL;
  const solid = new Uint8Array(cols * rows);
  const block = (x0, y0, w, h) => {
    const c0 = Math.max(0, Math.floor(x0 / CELL)), r0 = Math.max(0, Math.floor(y0 / CELL));
    const c1 = Math.min(cols - 1, Math.floor((x0 + w - 1) / CELL)), r1 = Math.min(rows - 1, Math.floor((y0 + h - 1) / CELL));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) solid[r * cols + c] = 1;
  };
  for (const b of buildings) block(b.x, b.y, b.w, b.h - 2);
  for (const t of trees) block(t.x - 4, t.y + t.r * 0.45, 8, 8);
  for (const p of props) {
    if (p.type === 'fountain') block(p.x - p.r, p.y - p.r * 0.7, p.r * 2, p.r * 1.4);
    if (p.type === 'car' && p.solid) block(p.x, p.y, 22, 38);
    if (p.type === 'vending') block(p.x, p.y, 16, 14);
    if (p.type === 'board') block(p.x, p.y, 24, 8);
    if (p.type === 'table') block(p.x, p.y, 20, 12);
    if (p.type === 'hedge') block(p.x, p.y, p.w, p.h);
  }
  block(0, 0, WORLD_W, 4); block(0, WORLD_H - 4, WORLD_W, 4);
  block(0, 0, 4, WORLD_H); block(WORLD_W - 4, 0, 4, WORLD_H);

  return { roads, walks, plazas, grass, buildings, trees, props, zones, labels, solid, cols, rows };
}

export function isSolidAt(map, px, py) {
  const c = Math.floor(px / CELL), r = Math.floor(py / CELL);
  if (c < 0 || r < 0 || c >= map.cols || r >= map.rows) return true;
  return map.solid[r * map.cols + c] === 1;
}

// Hộp va chạm ở chân nhân vật: (x, y) là điểm giữa chân.
export function blocked(map, x, y) {
  return isSolidAt(map, x - 5, y - 4) || isSolidAt(map, x + 5, y - 4) ||
         isSolidAt(map, x - 5, y) || isSolidAt(map, x + 5, y);
}

export function zoneAt(map, x, y) {
  for (const z of map.zones) if (x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h) return z;
  return null;
}
