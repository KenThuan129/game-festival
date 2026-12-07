// Không khí đô thị chỉ chạy phía client: xe cộ (tính theo thời gian, không tốn trạng thái)
// và người qua đường (một nhóm nhỏ luôn được tái sinh quanh camera).
import { blocked } from '../../shared/world/layout.js';
import { NPC_SKINS } from '../render/sprites.js';

const CAR_GAP = 340;

// Vị trí xe trên các đường nằm trong khung nhìn tại thời điểm t (giây).
export function carsInView(world, t, view) {
  const out = [];
  world.roads.forEach((rd, ri) => {
    if (rd.x > view.x + view.w + 40 || rd.x + rd.w < view.x - 40 || rd.y > view.y + view.h + 40 || rd.y + rd.h < view.y - 40) return;
    const len = rd.dir === 'v' ? rd.h : rd.w;
    const n = Math.floor(len / CAR_GAP);
    for (let lane = 0; lane < 2; lane++) {
      const speed = 55 + ((ri * 13 + lane * 7) % 5) * 9;
      for (let i = 0; i < n; i++) {
        const off = (i * CAR_GAP + ri * 97 + lane * 170 + ((i * 7919) % 120)) % len;
        let p = (off + t * speed) % len;
        if (lane === 1) p = len - p;
        const car = rd.dir === 'v'
          ? { x: rd.x + (lane ? 8 : rd.w - 28), y: rd.y + p - 18, dir: lane ? 's' : 'n', c: i + ri + lane }
          : { x: rd.x + p - 18, y: rd.y + (lane ? 8 : rd.h - 28), dir: lane ? 'w' : 'e', c: i + ri + lane };
        if (car.x > view.x - 40 && car.x < view.x + view.w + 40 && car.y > view.y - 40 && car.y < view.y + view.h + 40) out.push(car);
      }
    }
  });
  return out;
}

export class Crowd {
  constructor(world, n = 28) {
    this.world = world;
    this.n = n;
    this.list = [];
  }

  spawn(view) {
    for (let tries = 0; tries < 20; tries++) {
      const x = view.x + Math.random() * view.w, y = view.y + Math.random() * view.h;
      if (blocked(this.world, x, y)) continue;
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      const [dx, dy] = dirs[Math.floor(Math.random() * 4)];
      return { x, y, dx, dy, s: 20 + Math.random() * 18, skin: NPC_SKINS[Math.floor(Math.random() * NPC_SKINS.length)], phase: Math.random() * 1000, pause: 0 };
    }
    return null;
  }

  update(dt, view) {
    const margin = 300;
    const far = (n) => n.x < view.x - margin || n.x > view.x + view.w + margin || n.y < view.y - margin || n.y > view.y + view.h + margin;
    this.list = this.list.filter((n) => !far(n));
    while (this.list.length < this.n) { const n = this.spawn({ x: view.x - 100, y: view.y - 100, w: view.w + 200, h: view.h + 200 }); if (!n) break; this.list.push(n); }
    for (const n of this.list) {
      if (n.pause > 0) { n.pause -= dt; continue; }
      const nx = n.x + n.dx * n.s * dt, ny = n.y + n.dy * n.s * dt;
      if (blocked(this.world, nx, ny) || Math.random() < 0.003) {
        const turn = Math.random() < 0.5;
        [n.dx, n.dy] = turn ? [n.dy, -n.dx] : [-n.dy, n.dx];
        if (Math.random() < 0.3) n.pause = 1 + Math.random() * 2;
      } else { n.x = nx; n.y = ny; }
    }
  }
}
