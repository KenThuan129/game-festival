// Bản đồ hội chợ dùng chung cho client (vẽ) và server (kiểm tra va chạm).
export const T = 18;           // kích thước tile (px, gốc của Kenney Pixel Platformer)
export const W = 64;           // số tile chiều ngang
export const H = 44;           // số tile chiều dọc
export const SPEED = 84;       // tốc độ đi bộ (px/giây, toạ độ thế giới)
export const SPAWN = { x: 32 * T + 9, y: 40 * T + 9 };

// Mã sàn
export const F = {
  WALL: 0, EXPO: 1, HALL: 2, STAGE: 3, STORE: 4, BOOTH: 5, LOUNGE: 6,
  MAT: 7, BACKDROP: 8, FORUM: 9, SCREEN: 10,
};

export const BOOTH_COUNT = 8;

export function boothRect(slot) {
  const c = slot % 4, r = slot < 4 ? 0 : 1;
  return { x: 3 + c * 12, y: r ? 30 : 19, w: 9, h: 7 };
}

export function buildMap() {
  const floor = new Uint8Array(W * H).fill(F.EXPO);
  const solid = new Uint8Array(W * H);
  const boothOf = new Int8Array(W * H).fill(-1);
  const props = [];   // { s: sheet, i: index, x, y (tile), solid }
  const zones = [];   // { id, type, name, x, y, w, h, slot? }
  const labels = [];  // { text, x, y (tile, tâm), color }

  const idx = (x, y) => y * W + x;
  const rect = (x0, y0, w, h, v) => {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) floor[idx(x, y)] = v;
  };
  const wall = (x, y) => { floor[idx(x, y)] = F.WALL; solid[idx(x, y)] = 1; };
  const prop = (s, i, x, y, isSolid = true) => {
    props.push({ s, i, x, y, solid: isSolid });
    if (isSolid) solid[idx(x, y)] = 1;
  };

  // Tường bao
  for (let x = 0; x < W; x++) { wall(x, 0); wall(x, H - 1); }
  for (let y = 0; y < H; y++) { wall(0, y); wall(W - 1, y); }

  // ---- Hội trường chính (trên trái) ----
  rect(1, 1, 37, 15, F.HALL);
  rect(10, 1, 19, 6, F.STAGE);
  rect(12, 1, 15, 2, F.SCREEN);
  for (let y = 1; y <= 2; y++) for (let x = 12; x < 27; x++) solid[idx(x, y)] = 1;
  for (let x = 0; x <= 38; x++) if (x < 17 || x > 21) wall(x, 16);
  for (let y = 0; y <= 16; y++) wall(38, y);
  prop('tiles', 28, 19, 4);               // rương vàng = bục trao giải
  prop('tiles', 111, 11, 3);              // cờ
  prop('tiles', 112, 27, 3);
  prop('chars', 13, 17, 4);               // MC (NPC)
  for (const row of [8, 10, 12]) {        // ghế khán giả
    for (let x = 4; x <= 15; x++) prop('tiles', 146, x, row, false);
    for (let x = 23; x <= 34; x++) prop('tiles', 146, x, row, false);
  }
  for (const [x, y] of [[2, 2], [36, 2], [2, 14], [36, 14]]) prop('tiles', 126, x, y);
  zones.push({ id: 'hall', type: 'hall', name: 'Hội trường chính', x: 1, y: 1, w: 37, h: 15 });
  labels.push({ text: 'HỘI TRƯỜNG CHÍNH', x: 19.5, y: 16.5, color: '#ffd76a' });

  // ---- Game Store (trên phải) ----
  rect(39, 1, 24, 15, F.STORE);
  for (let x = 38; x < W; x++) if (x < 48 || x > 52) wall(x, 16);
  const box = [9, 10, 11, 29, 30, 31];
  for (const row of [3, 7]) {
    for (let x = 41; x <= 60; x++) if (x !== 50 && x !== 51) prop('tiles', box[(x + row) % box.length], x, row);
  }
  for (const x of [42, 46, 50, 54, 58]) prop('industrial', 85, x, 11);   // kiosk
  prop('industrial', 28, 61, 13);                                          // máy bán hàng
  prop('tiles', 67, 50, 13, false);
  zones.push({ id: 'store', type: 'store', name: 'Game Store', x: 39, y: 1, w: 24, h: 15 });
  labels.push({ text: 'GAME STORE', x: 50.5, y: 16.5, color: '#7fd7ff' });

  // ---- Khu Expo: 8 booth ----
  for (let s = 0; s < BOOTH_COUNT; s++) {
    const b = boothRect(s);
    rect(b.x, b.y, b.w, 1, F.BACKDROP);
    rect(b.x, b.y + 1, b.w, b.h - 1, F.BOOTH);
    for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) boothOf[idx(x, y)] = s;
    for (let x = b.x; x < b.x + b.w; x++) solid[idx(x, b.y)] = 1;
    prop('industrial', 85, b.x + 2, b.y + 3);
    prop('industrial', 85, b.x + 6, b.y + 3);
    prop('tiles', 125, b.x, b.y + 1);
    prop('tiles', 125, b.x + b.w - 1, b.y + 1);
    prop('tiles', 84 + (s % 3), b.x + 4, b.y + 6, false);
    zones.push({ id: 'booth-' + s, type: 'booth', slot: s, name: 'Booth ' + (s + 1), x: b.x, y: b.y + 1, w: b.w, h: b.h - 1 });
  }

  // ---- Diễn đàn (phải giữa) ----
  rect(51, 18, 11, 10, F.FORUM);
  for (let x = 51; x <= 61; x++) prop(x % 2 ? 'tiles' : 'industrial', x % 2 ? 86 : 73, x, 18);
  prop('tiles', 145, 51, 27, false);
  prop('tiles', 145, 61, 27, false);
  zones.push({ id: 'forum', type: 'forum', name: 'Bảng diễn đàn', x: 51, y: 18, w: 11, h: 10 });
  labels.push({ text: 'DIỄN ĐÀN', x: 56.5, y: 17.3, color: '#e2c6ff' });

  // ---- Dev Lounge / food court (phải dưới) ----
  rect(51, 30, 11, 12, F.LOUNGE);
  const food = [88, 89, 90, 92, 104, 106, 107, 13, 14, 82];
  let k = 0;
  for (const [x, y] of [[53, 32], [57, 32], [53, 36], [57, 36], [53, 40], [57, 40]]) {
    prop('tiles', 147, x, y); prop('tiles', 147, x + 1, y);
    prop('food', food[k++ % food.length], x, y - 1, false);
    prop('food', food[k++ % food.length], x + 1, y - 1, false);
  }
  zones.push({ id: 'lounge', type: 'lounge', name: 'Dev Lounge', x: 51, y: 30, w: 11, h: 12 });
  labels.push({ text: 'DEV LOUNGE', x: 56.5, y: 29.4, color: '#b6f29b' });

  // ---- Cổng vào ----
  rect(28, 40, 9, 3, F.MAT);
  prop('tiles', 111, 27, 41);
  prop('tiles', 112, 37, 41);
  labels.push({ text: 'PIXELCON · CỔNG VÀO', x: 32.5, y: 39.3, color: '#ffe9a8' });

  // Cây trang trí rải rác khu expo
  for (const [x, y] of [[2, 18], [2, 28], [2, 38], [49, 18], [49, 28], [49, 38], [14, 28], [26, 28], [38, 28]]) prop('tiles', 126, x, y);

  return { floor, solid, boothOf, props, zones, labels };
}

export function isSolidAt(map, px, py) {
  const tx = Math.floor(px / T), ty = Math.floor(py / T);
  if (tx < 0 || ty < 0 || tx >= W || ty >= H) return true;
  return map.solid[ty * W + tx] === 1;
}

// Hộp va chạm ở chân nhân vật: (x, y) là điểm giữa chân.
export function blocked(map, x, y) {
  return isSolidAt(map, x - 5, y - 5) || isSolidAt(map, x + 5, y - 5) ||
         isSolidAt(map, x - 5, y) || isSolidAt(map, x + 5, y);
}

export function zoneAt(map, x, y) {
  const tx = x / T, ty = y / T;
  for (const z of map.zones) {
    if (tx >= z.x && tx < z.x + z.w && ty >= z.y && ty < z.y + z.h) return z;
  }
  return null;
}
