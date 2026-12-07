// Sinh bố cục thành phố từ số lượng booth của từng quận.
// Thuần dữ liệu, không phụ thuộc DOM: server dùng để kiểm tra va chạm, client dùng để vẽ.
//
// Lưới khối phố: trung tâm là các điểm mốc (cổng, hội trường, mall, công viên, sân khấu),
// các khối booth xếp quanh theo khoảng cách, chia quận theo góc (mỗi quận một "lát bánh"),
// các ô thừa ở rìa thành công viên/rừng cây để bao quanh thành phố.

import { WORLD } from '../config.js';
import { rng } from '../rng.js';
import { DISTRICTS, LANDMARKS, stageById } from '../districts.js';
import { SpatialGrid } from './spatial.js';

const { BLOCK_W: BW, BLOCK_H: BH, STREET: S, BOOTHS_PER_BLOCK: PER, CELL, CHUNK } = WORLD;

export function buildWorld({ seed = 2026, districts }) {
  const R = rng(seed);
  const need = districts
    .map((d) => ({ ...DISTRICTS.find((x) => x.id === d.id), count: d.count, blocks: Math.ceil(d.count / PER) }))
    .filter((d) => d.id && d.count > 0);
  const boothBlocks = need.reduce((a, d) => a + d.blocks, 0);
  const N = boothBlocks + LANDMARKS.length;
  const cols = Math.max(3, Math.ceil(Math.sqrt(N * 1.3)));
  const rows = Math.max(3, Math.ceil((N * 1.3) / cols));
  const cgx = Math.floor(cols / 2), cgy = Math.floor(rows / 2);

  const world = {
    seed, cols, rows,
    w: cols * (BW + S) + S, h: rows * (BH + S) + S,
    blocks: [], districts: [], roads: [], walks: [], plazas: [], grass: [],
    buildings: [], trees: [], props: [], zones: [], landmarks: [], stages: [], labels: [], slots: [],
    spawn: null,
  };

  // ---------- Gán vai trò cho từng ô ----------
  const cells = [];
  for (let gy = 0; gy < rows; gy++) for (let gx = 0; gx < cols; gx++) {
    const dx = (gx - cgx) * BW, dy = (gy - cgy) * BH;
    cells.push({ gx, gy, dist: Math.hypot(dx, dy), ang: Math.atan2(dy, dx) });
  }
  const at = (gx, gy) => cells.find((c) => c.gx === gx && c.gy === gy);
  for (const lm of LANDMARKS) {
    const c = at(cgx + lm.dx, cgy + lm.dy);
    c.kind = 'landmark'; c.landmark = lm;
  }
  const free = cells.filter((c) => !c.kind).sort((a, b) => a.dist - b.dist || a.ang - b.ang);
  const chosen = free.slice(0, boothBlocks).sort((a, b) => a.ang - b.ang || a.dist - b.dist);
  for (const c of free.slice(boothBlocks)) c.kind = 'nature';
  let k = 0, slot = 0;
  for (const d of need) {
    const dist = { id: d.id, name: d.name, short: d.short, color: d.color, blocks: [], slotStart: slot, count: d.count };
    let left = d.count;
    for (let i = 0; i < d.blocks; i++) {
      const c = chosen[k++];
      c.kind = 'booths'; c.district = d.id; c.slotStart = slot; c.slotCount = Math.min(PER, left); c.lot = i + 1;
      slot += c.slotCount; left -= c.slotCount;
      dist.blocks.push(c);
    }
    world.districts.push(dist);
  }

  // ---------- Đường phố ----------
  for (let i = 0; i <= cols; i++) {
    const x = i * (BW + S);
    (i % 2 === 1 && i < cols ? world.roads : world.walks).push({ x, y: 0, w: S, h: world.h, dir: 'v' });
  }
  for (let j = 0; j <= rows; j++) {
    const y = j * (BH + S);
    (j % 2 === 1 && j < rows ? world.roads : world.walks).push({ x: 0, y, w: world.w, h: S, dir: 'h' });
  }

  // ---------- Dựng từng khối ----------
  for (const c of cells) {
    const x0 = S + c.gx * (BW + S), y0 = S + c.gy * (BH + S);
    const block = { gx: c.gx, gy: c.gy, x: x0, y: y0, w: BW, h: BH, kind: c.kind, district: c.district || null, lot: c.lot || null };
    world.blocks.push(block);
    const BR = rng(seed * 31 + c.gx * 977 + c.gy * 131);
    if (c.kind === 'booths') boothBlock(world, block, c, BR);
    else if (c.kind === 'landmark') landmarkBlock(world, block, c.landmark, BR);
    else natureBlock(world, block, BR);
  }
  for (const d of world.districts) {
    const bx = d.blocks.reduce((a, c) => a + c.gx, 0) / d.blocks.length, by = d.blocks.reduce((a, c) => a + c.gy, 0) / d.blocks.length;
    d.cx = S + bx * (BW + S) + BW / 2; d.cy = S + by * (BH + S) + BH / 2;
    d.blocks = d.blocks.map((c) => ({ gx: c.gx, gy: c.gy, lot: c.lot }));
  }

  buildIndexes(world);
  return world;
}

// ---------- Khối booth: 2 hàng x 6 tòa nhà studio ----------
function boothBlock(world, b, c, R) {
  const { x: x0, y: y0 } = b;
  const pitch = (BW - 16) / 6;
  const dcolor = DISTRICTS.find((d) => d.id === c.district).color;
  let local = 0;
  for (let row = 0; row < 2; row++) {
    const bottom = y0 + (row === 0 ? 236 : 500);
    for (let k = 0; k < 6; k++) {
      const bw = 80 + Math.floor(R() * 12);
      const bh = row === 0 ? 176 + Math.floor(R() * 40) : 158 + Math.floor(R() * 40);
      const bx = Math.round(x0 + 8 + k * pitch + (pitch - bw) / 2);
      const isBooth = local < c.slotCount;
      const slot = c.slotStart + local;
      const bld = addBuilding(world, R, {
        kind: isBooth ? 'studio' : 'shop', x: bx, y: bottom - bh, w: bw, h: bh, facade: 46 + Math.floor(R() * 22),
        slot: isBooth ? slot : undefined, district: c.district,
      });
      if (isBooth) {
        world.slots[slot] = bld;
        const z = addZone(world, { type: 'booth', slot, district: c.district, x: bx + bw / 2 - 40, y: bottom - 2, w: 80, h: 40 });
        bld.zone = z;
        world.props.push({ type: 'mat', x: bx + bw / 2 - 12, y: bottom, w: 24, h: 7 });
      }
      local++;
    }
  }
  // làn đi bộ giữa hai hàng
  for (let k = 1; k < 6; k++) {
    const tx = Math.round(x0 + 8 + k * pitch);
    world.props.push({ type: 'pit', x: tx - 9, y: y0 + 258, w: 18, h: 18 });
    addTree(world, tx, y0 + 262, 17 + R() * 6);
  }
  for (const tx of [x0 + 2, x0 + BW - 18]) world.props.push({ type: 'hedge', x: tx, y: y0 + 246, w: 16, h: 40 });
  world.props.push({ type: 'banner', x: x0 + 20, y: y0 + 250, color: dcolor });
  world.props.push({ type: 'banner', x: x0 + BW - 30, y: y0 + 250, color: dcolor });
  world.labels.push({ kind: 'block', text: `${DISTRICTS.find((d) => d.id === c.district).short} · Lô ${c.lot}`, x: x0 + BW / 2, y: y0 + 290, color: dcolor });
  for (const k of [1, 3, 5]) world.props.push({ type: 'lamp', x: Math.round(x0 + 8 + k * pitch), y: y0 + 512 });
}

// ---------- Khối thiên nhiên ở rìa ----------
function natureBlock(world, b, R) {
  world.grass.push({ x: b.x + 6, y: b.y + 6, w: b.w - 12, h: b.h - 12 });
  if (R() < 0.35) {
    const p = { type: 'pond', x: b.x + 140 + R() * 220, y: b.y + 160 + R() * 160, rx: 70 + R() * 50, ry: 44 + R() * 30, solid: true };
    world.props.push(p);
  }
  const ponds = world.props.filter((p) => p.type === 'pond');
  for (let i = 0; i < 46; i++) {
    const tx = b.x + 20 + R() * (b.w - 40), ty = b.y + 20 + R() * (b.h - 40);
    if (ponds.some((p) => ((tx - p.x) / (p.rx + 20)) ** 2 + ((ty - p.y) / (p.ry + 20)) ** 2 < 1)) continue;
    addTree(world, tx, ty, 18 + R() * 16);
  }
}

// ---------- Các điểm mốc ----------
function landmarkBlock(world, b, lm, R) {
  const { x: x0, y: y0 } = b;
  const cx = x0 + BW / 2;
  const landmark = { id: lm.id, name: lm.name, kind: lm.kind, x: cx, y: y0 + BH - 60 };
  world.landmarks.push(landmark);

  if (lm.kind === 'spawn') {
    world.plazas.push({ x: x0, y: y0, w: BW, h: BH, style: 'spawn' });
    world.props.push({ type: 'logo', x: cx, y: y0 + 330 });
    world.props.push({ type: 'fountain', x: cx, y: y0 + 180, r: 46, solid: true });
    const info = addBuilding(world, R, { kind: 'info', x: cx - 70, y: y0 + 20, w: 140, h: 86, facade: 38 });
    landmark.zone = addZone(world, { type: 'info', x: cx - 60, y: y0 + 104, w: 120, h: 40 });
    info.zone = landmark.zone;
    for (const [tx, ty] of [[60, 60], [540, 60], [60, 460], [540, 460], [120, 250], [480, 250]]) addTree(world, x0 + tx, y0 + ty, 22 + R() * 6);
    for (const bx of [-160, -110, 90, 140]) world.props.push({ type: 'bench', x: cx + bx, y: y0 + 240 });
    world.spawn = { x: cx, y: y0 + 420 };
    landmark.y = y0 + 420;
  } else if (lm.kind === 'stage') {
    const st = stageById(lm.stage);
    const main = lm.stage === 'main';
    const w = main ? 540 : 440, h = main ? 330 : 290;
    const bld = addBuilding(world, R, {
      kind: 'stage', stage: lm.stage, style: { main: 'glass', indie: 'garden', dev: 'dome', arena: 'arena' }[lm.stage],
      x: cx - w / 2, y: y0 + 22, w, h, facade: main ? 108 : 98,
    });
    world.plazas.push({ x: x0, y: y0 + 22 + h, w: BW, h: BH - 22 - h, style: 'stage', color: st.color });
    const zone = addZone(world, { type: 'stage', stage: lm.stage, x: x0 + 10, y: y0 + 22 + h - 2, w: BW - 20, h: BH - 22 - h + 2 });
    bld.zone = zone; landmark.zone = zone; landmark.stage = lm.stage;
    const fy = bld.y + bld.h - bld.facade;
    world.stages.push({ id: lm.stage, name: st.name, color: st.color, buildingId: bld.id, zone, screen: { x: bld.x + 34, y: fy + 8, w: bld.w - 68, h: bld.facade - 38 } });
    for (const bx of [-200, -130, 110, 180]) world.props.push({ type: 'bench', x: cx + bx, y: y0 + BH - 70 });
    world.props.push({ type: 'planter', x: x0 + 14, y: y0 + h + 40, w: 22, h: 70 });
    world.props.push({ type: 'planter', x: x0 + BW - 36, y: y0 + h + 40, w: 22, h: 70 });
  } else if (lm.kind === 'mall') {
    const bld = addBuilding(world, R, { kind: 'mall', x: x0 + 30, y: y0 + 24, w: BW - 60, h: 330, facade: 84 });
    world.plazas.push({ x: x0, y: y0 + 354, w: BW, h: BH - 354, style: 'mall' });
    const zone = addZone(world, { type: 'store', x: cx - 110, y: y0 + 352, w: 220, h: 110 });
    bld.zone = zone; landmark.zone = zone;
    world.props.push({ type: 'vending', x: x0 + 40, y: y0 + 370, solid: true });
    world.props.push({ type: 'vending', x: x0 + 60, y: y0 + 370, solid: true });
    for (const bx of [440, 470, 500]) world.props.push({ type: 'bike', x: x0 + bx, y: y0 + 384 });
    for (const [tx, ty] of [[40, 480], [560, 480]]) addTree(world, x0 + tx, y0 + ty, 22);
  } else if (lm.kind === 'park') {
    world.grass.push({ x: x0, y: y0, w: BW, h: BH });
    world.props.push({ type: 'path', x: x0, y: y0 + 250, w: BW, h: 24 });
    world.props.push({ type: 'path', x: cx - 12, y: y0, w: 24, h: BH });
    world.props.push({ type: 'fountain', x: cx, y: y0 + 262, r: 40, solid: true });
    const forum = addBuilding(world, R, { kind: 'kiosk', x: x0 + 40, y: y0 + 26, w: 160, h: 100, facade: 40 });
    const fz = addZone(world, { type: 'forum', x: x0 + 40, y: y0 + 124, w: 160, h: 60 });
    forum.zone = fz;
    world.props.push({ type: 'board', x: x0 + 56, y: y0 + 150, solid: true }, { type: 'board', x: x0 + 160, y: y0 + 150, solid: true });
    const cafe = addBuilding(world, R, { kind: 'cafe', x: x0 + BW - 200, y: y0 + 26, w: 160, h: 96, facade: 40 });
    const lz = addZone(world, { type: 'lounge', x: x0 + BW - 210, y: y0 + 120, w: 180, h: 80 });
    cafe.zone = lz;
    for (const tx of [BW - 196, BW - 146, BW - 96]) world.props.push({ type: 'table', x: x0 + tx, y: y0 + 156, solid: true });
    landmark.zone = fz; landmark.y = y0 + 220; landmark.x = x0 + 120;
    world.landmarks.push({ id: 'lounge', name: 'Dev Lounge Café', kind: 'lounge', x: x0 + BW - 120, y: y0 + 220, zone: lz });
    for (let i = 0; i < 26; i++) {
      const tx = x0 + 20 + R() * (BW - 40), ty = y0 + 300 + R() * (BH - 320);
      if (Math.abs(tx - cx) < 30) continue;
      addTree(world, tx, ty, 16 + R() * 14);
    }
  }
}

// ---------- Tiện ích ----------
function addBuilding(world, R, o) {
  const b = { id: world.buildings.length, seed: Math.floor(R() * 1e9), ...o };
  world.buildings.push(b);
  return b;
}
function addZone(world, z) {
  const zone = { id: world.zones.length, ...z };
  world.zones.push(zone);
  return zone;
}
function addTree(world, x, y, r) { world.trees.push({ x: Math.round(x), y: Math.round(y), r: Math.round(r) }); }

const SOLID_PROPS = { fountain: 1, pond: 1, vending: 1, board: 1, table: 1, hedge: 1 };

export function propBounds(p) {
  switch (p.type) {
    case 'fountain': return { x: p.x - p.r - 12, y: p.y - p.r, w: p.r * 2 + 12, h: p.r * 2 };
    case 'pond': return { x: p.x - p.rx - 12, y: p.y - p.ry, w: p.rx * 2 + 12, h: p.ry * 2 + 12 };
    case 'logo': return { x: p.x - 150, y: p.y - 50, w: 300, h: 100 };
    case 'lamp': return { x: p.x - 12, y: p.y - 18, w: 24, h: 26 };
    case 'banner': return { x: p.x - 8, y: p.y - 30, w: 20, h: 36 };
    case 'board': return { x: p.x - 4, y: p.y - 14, w: 30, h: 26 };
    case 'table': return { x: p.x - 4, y: p.y - 18, w: 30, h: 34 };
    case 'vending': return { x: p.x - 4, y: p.y, w: 20, h: 20 };
    case 'bench': return { x: p.x - 4, y: p.y, w: 26, h: 12 };
    case 'bike': return { x: p.x - 4, y: p.y - 6, w: 18, h: 10 };
    default: return { x: p.x - 8, y: p.y - 8, w: (p.w || 0) + 16, h: (p.h || 0) + 16 };
  }
}

// Lưới va chạm + chỉ mục không gian cho truy vấn nhanh.
function buildIndexes(world) {
  const gc = Math.ceil(world.w / CELL), gr = Math.ceil(world.h / CELL);
  const solid = new Uint8Array(gc * gr);
  const fill = (x, y, w, h) => {
    const c0 = Math.max(0, Math.floor(x / CELL)), r0 = Math.max(0, Math.floor(y / CELL));
    const c1 = Math.min(gc - 1, Math.floor((x + w - 1) / CELL)), r1 = Math.min(gr - 1, Math.floor((y + h - 1) / CELL));
    for (let r = r0; r <= r1; r++) solid.fill(1, r * gc + c0, r * gc + c1 + 1);
  };
  for (const b of world.buildings) fill(b.x, b.y, b.w, b.h - 2);
  for (const t of world.trees) fill(t.x - 3, t.y + Math.round(t.r * 0.35), 6, 8);
  for (const p of world.props) {
    if (!SOLID_PROPS[p.type] && !p.solid) continue;
    if (p.type === 'fountain') fill(p.x - p.r, p.y - Math.round(p.r * 0.7), p.r * 2, Math.round(p.r * 1.4));
    else if (p.type === 'pond') fill(p.x - p.rx, p.y - p.ry, p.rx * 2, p.ry * 2);
    else if (p.type === 'vending') fill(p.x, p.y, 16, 14);
    else if (p.type === 'board') fill(p.x, p.y, 24, 8);
    else if (p.type === 'table') fill(p.x, p.y, 20, 12);
    else fill(p.x, p.y, p.w || 8, p.h || 8);
  }
  fill(0, 0, world.w, 4); fill(0, world.h - 4, world.w, 4); fill(0, 0, 4, world.h); fill(world.w - 4, 0, 4, world.h);
  world.solid = solid; world.gridCols = gc; world.gridRows = gr;

  // chỉ mục cho vẽ chunk và truy vấn
  const idx = new SpatialGrid(CHUNK);
  for (const b of world.buildings) idx.insert({ k: 'b', o: b }, b.x - 30, b.y - 30, b.w + 60, b.h + 60);
  for (const t of world.trees) idx.insert({ k: 't', o: t }, t.x - t.r - 16, t.y - t.r - 8, t.r * 2 + 28, t.r * 2 + 24);
  for (const p of world.props) { const r = propBounds(p); idx.insert({ k: 'p', o: p }, r.x, r.y, r.w, r.h); }
  const zidx = new SpatialGrid(256);
  for (const z of world.zones) zidx.insert(z, z.x, z.y, z.w, z.h);
  Object.defineProperty(world, 'index', { value: idx, enumerable: false });
  Object.defineProperty(world, 'zoneIndex', { value: zidx, enumerable: false });
}

export function isSolidAt(world, px, py) {
  const c = Math.floor(px / CELL), r = Math.floor(py / CELL);
  if (c < 0 || r < 0 || c >= world.gridCols || r >= world.gridRows) return true;
  return world.solid[r * world.gridCols + c] === 1;
}

// Hộp va chạm ở chân nhân vật; (x, y) là điểm giữa chân.
export function blocked(world, x, y) {
  return isSolidAt(world, x - 5, y - 4) || isSolidAt(world, x + 5, y - 4) || isSolidAt(world, x - 5, y) || isSolidAt(world, x + 5, y);
}

export function zoneAt(world, x, y) {
  for (const z of world.zoneIndex.query(x, y, 0, 0)) if (x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h) return z;
  return null;
}

// Điểm đến khi dịch chuyển: 'booth:<slot>' hoặc 'landmark:<id>'.
export function warpTarget(world, to) {
  if (typeof to !== 'string') return null;
  const [kind, id] = to.split(':');
  if (kind === 'booth') {
    const b = world.slots[+id];
    if (!b || !b.zone) return null;
    return { x: b.zone.x + b.zone.w / 2, y: b.zone.y + 24 };
  }
  if (kind === 'landmark') {
    const lm = world.landmarks.find((l) => l.id === id);
    return lm ? { x: lm.x, y: lm.y } : null;
  }
  return null;
}

export function districtAt(world, x, y) {
  const gx = Math.floor((x - S / 2) / (BW + S)), gy = Math.floor((y - S / 2) / (BH + S));
  const b = world.blocks.find((q) => q.gx === gx && q.gy === gy);
  return b || null;
}
