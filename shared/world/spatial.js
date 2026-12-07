// Chỉ mục không gian dạng lưới: tra nhanh vật thể trong một vùng (chunk, khung nhìn, điểm).

export class SpatialGrid {
  constructor(cell) {
    this.cell = cell;
    this.cells = new Map();
  }

  key(cx, cy) { return cx * 65536 + cy; }

  insert(item, x, y, w, h) {
    const c = this.cell;
    const x0 = Math.floor(x / c), y0 = Math.floor(y / c);
    const x1 = Math.floor((x + Math.max(w, 1) - 1) / c), y1 = Math.floor((y + Math.max(h, 1) - 1) / c);
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const k = this.key(cx, cy);
      let arr = this.cells.get(k);
      if (!arr) this.cells.set(k, (arr = []));
      arr.push(item);
    }
  }

  // Trả về các vật thể giao với hình chữ nhật, không trùng lặp, giữ thứ tự chèn.
  query(x, y, w, h) {
    const c = this.cell, out = [], seen = new Set();
    const x0 = Math.floor(x / c), y0 = Math.floor(y / c);
    const x1 = Math.floor((x + w) / c), y1 = Math.floor((y + h) / c);
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const arr = this.cells.get(this.key(cx, cy));
      if (!arr) continue;
      for (const it of arr) if (!seen.has(it)) { seen.add(it); out.push(it); }
    }
    return out;
  }
}
