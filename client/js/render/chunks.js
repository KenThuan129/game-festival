// Bộ nhớ đệm chunk (LRU) với ngân sách vẽ mỗi khung hình để không gây giật.
import { WORLD } from '../../shared/config.js';
import { paintChunk } from './painter.js';

export class ChunkCache {
  constructor(world, { max = 40, budgetMs = 6 } = {}) {
    this.world = world;
    this.max = max;
    this.budgetMs = budgetMs;
    this.map = new Map();   // key -> { bg, fg }
    this.queue = [];
    this.cols = Math.ceil(world.w / WORLD.CHUNK);
    this.rows = Math.ceil(world.h / WORLD.CHUNK);
  }

  key(cx, cy) { return cy * 4096 + cx; }

  // Lấy chunk đã vẽ; nếu chưa có thì xếp hàng và trả về null.
  get(cx, cy) {
    if (cx < 0 || cy < 0 || cx >= this.cols || cy >= this.rows) return null;
    const k = this.key(cx, cy);
    const c = this.map.get(k);
    if (c) { this.map.delete(k); this.map.set(k, c); return c; }
    if (!this.queue.some((q) => q.k === k)) this.queue.push({ k, cx, cy });
    return null;
  }

  // Vẽ các chunk trong hàng đợi, ưu tiên gần tâm nhìn, trong giới hạn thời gian.
  pump(focusX, focusY, force = false) {
    if (!this.queue.length) return 0;
    const S = WORLD.CHUNK;
    this.queue.sort((a, b) => Math.hypot(a.cx * S + S / 2 - focusX, a.cy * S + S / 2 - focusY) - Math.hypot(b.cx * S + S / 2 - focusX, b.cy * S + S / 2 - focusY));
    const t0 = performance.now();
    let n = 0;
    while (this.queue.length && (force || n === 0 || performance.now() - t0 < this.budgetMs)) {
      const q = this.queue.shift();
      if (this.map.has(q.k)) continue;
      this.map.set(q.k, paintChunk(this.world, q.cx, q.cy));
      n++;
      if (force && n > 64) break;
    }
    while (this.map.size > this.max) this.map.delete(this.map.keys().next().value);
    return n;
  }

  // Xếp hàng trước các chunk quanh vùng nhìn để khi di chuyển không thấy chỗ trống.
  prefetch(x, y, w, h) {
    const S = WORLD.CHUNK;
    for (let cy = Math.floor((y - S / 2) / S); cy <= Math.floor((y + h + S / 2) / S); cy++)
      for (let cx = Math.floor((x - S / 2) / S); cx <= Math.floor((x + w + S / 2) / S); cx++) this.get(cx, cy);
  }

  clear() { this.map.clear(); this.queue = []; }
}
