// Ba demo chơi thử 30 giây, dùng sprite Kenney. Trả điểm qua onEnd(score).
import { draw, SKINS } from './sprites.js';
import { me } from './api.js';

const DURATION = 30;

export function runDemo(canvas, game, onEnd) {
  const ctx = canvas.getContext('2d');
  canvas.width = 288; canvas.height = 216;            // 16x12 tile
  ctx.imageSmoothingEnabled = false;
  const keys = new Set();
  const kd = (e) => { keys.add(e.code); if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault(); };
  const ku = (e) => keys.delete(e.code);
  addEventListener('keydown', kd); addEventListener('keyup', ku);

  const mode = { catch: catchGame, dodge: dodgeGame, snake: snakeGame }[game.demo] || catchGame;
  const g = mode(game);
  let score = 0, left = DURATION, last = performance.now(), raf = 0, over = false;

  const stop = () => { cancelAnimationFrame(raf); removeEventListener('keydown', kd); removeEventListener('keyup', ku); };
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!over) {
      left -= dt;
      const r = g.update(dt, keys);
      score += r.gain || 0;
      if (r.dead || left <= 0) { over = true; left = Math.max(0, left); stop(); onEnd(Math.round(score)); }
    }
    ctx.fillStyle = '#14121f'; ctx.fillRect(0, 0, 288, 216);
    ctx.fillStyle = game.color + '33'; for (let x = 0; x < 288; x += 36) ctx.fillRect(x, 0, 18, 216);
    g.draw(ctx, now);
    ctx.fillStyle = '#000a'; ctx.fillRect(0, 0, 288, 14);
    ctx.fillStyle = '#ffcf4a'; ctx.font = 'bold 10px monospace'; ctx.textBaseline = 'top';
    ctx.textAlign = 'left'; ctx.fillText('ĐIỂM ' + Math.round(score), 4, 2);
    ctx.textAlign = 'right'; ctx.fillText('⏱ ' + Math.ceil(left) + 's', 284, 2);
    if (over) {
      ctx.fillStyle = '#000b'; ctx.fillRect(0, 80, 288, 50);
      ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = 'bold 14px monospace';
      ctx.fillText('KẾT THÚC · ' + Math.round(score) + ' điểm', 144, 98);
      return;
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return stop;
}

// Hứng đồ rơi: ←/→ hứng xu và đá quý, tránh bom.
function catchGame() {
  const p = { x: 136 };
  let items = [], spawn = 0;
  return {
    update(dt, k) {
      if (k.has('ArrowLeft') || k.has('KeyA')) p.x -= 150 * dt;
      if (k.has('ArrowRight') || k.has('KeyD')) p.x += 150 * dt;
      p.x = Math.max(0, Math.min(264, p.x));
      spawn -= dt;
      if (spawn <= 0) {
        spawn = 0.45;
        const r = Math.random();
        items.push({ x: Math.random() * 270, y: 10, v: 60 + Math.random() * 60, kind: r < 0.2 ? 'bad' : r < 0.35 ? 'gem' : 'coin' });
      }
      let gain = 0;
      for (const it of items) {
        it.y += it.v * dt;
        if (it.y > 176 && it.y < 200 && Math.abs(it.x - p.x) < 18) {
          it.dead = true;
          gain += it.kind === 'coin' ? 10 : it.kind === 'gem' ? 30 : -25;
        }
      }
      items = items.filter((it) => !it.dead && it.y < 220);
      return { gain };
    },
    draw(ctx, now) {
      for (const it of items) {
        if (it.kind === 'coin') draw(ctx, 'tiles', 151, it.x, it.y);
        else if (it.kind === 'gem') draw(ctx, 'tiles', 67, it.x, it.y);
        else draw(ctx, 'industrial', 42, it.x, it.y);
      }
      draw(ctx, 'chars', SKINS[me.skin][Math.floor(now / 150) % 2], p.x, 180);
    },
  };
}

// Né vật cản: di chuyển 4 hướng, sống càng lâu càng nhiều điểm.
function dodgeGame() {
  const p = { x: 136, y: 160 };
  let rocks = [], spawn = 0, t = 0;
  return {
    update(dt, k) {
      t += dt;
      const v = 120 * dt;
      if (k.has('ArrowLeft') || k.has('KeyA')) p.x -= v;
      if (k.has('ArrowRight') || k.has('KeyD')) p.x += v;
      if (k.has('ArrowUp') || k.has('KeyW')) p.y -= v;
      if (k.has('ArrowDown') || k.has('KeyS')) p.y += v;
      p.x = Math.max(0, Math.min(264, p.x)); p.y = Math.max(16, Math.min(192, p.y));
      spawn -= dt;
      if (spawn <= 0) {
        spawn = Math.max(0.15, 0.5 - t * 0.012);
        rocks.push({ x: Math.random() * 270, y: -18, v: 70 + t * 4 + Math.random() * 60 });
      }
      let dead = false;
      for (const r of rocks) {
        r.y += r.v * dt;
        if (Math.abs(r.x + 9 - (p.x + 12)) < 12 && Math.abs(r.y + 9 - (p.y + 14)) < 12) dead = true;
      }
      rocks = rocks.filter((r) => r.y < 230);
      return { gain: dt * 10, dead };
    },
    draw(ctx, now) {
      for (const r of rocks) draw(ctx, 'tiles', 26, r.x, r.y);
      draw(ctx, 'chars', SKINS[me.skin][Math.floor(now / 150) % 2], p.x, p.y);
    },
  };
}

// Rắn săn đá quý trên lưới 16x11.
function snakeGame() {
  const C = 16, R = 11;
  let body = [{ x: 8, y: 6 }, { x: 7, y: 6 }, { x: 6, y: 6 }], dir = { x: 1, y: 0 }, nextDir = dir, acc = 0;
  const place = () => {
    let f;
    do f = { x: Math.floor(Math.random() * C), y: Math.floor(Math.random() * R) };
    while (body.some((b) => b.x === f.x && b.y === f.y));
    return f;
  };
  let food = place();
  return {
    update(dt, k) {
      if ((k.has('ArrowLeft') || k.has('KeyA')) && dir.x === 0) nextDir = { x: -1, y: 0 };
      if ((k.has('ArrowRight') || k.has('KeyD')) && dir.x === 0) nextDir = { x: 1, y: 0 };
      if ((k.has('ArrowUp') || k.has('KeyW')) && dir.y === 0) nextDir = { x: 0, y: -1 };
      if ((k.has('ArrowDown') || k.has('KeyS')) && dir.y === 0) nextDir = { x: 0, y: 1 };
      acc += dt;
      if (acc < 0.14) return {};
      acc = 0; dir = nextDir;
      const h = { x: body[0].x + dir.x, y: body[0].y + dir.y };
      if (h.x < 0 || h.y < 0 || h.x >= C || h.y >= R || body.some((b) => b.x === h.x && b.y === h.y)) return { dead: true };
      body.unshift(h);
      if (h.x === food.x && h.y === food.y) { food = place(); return { gain: 15 }; }
      body.pop();
      return {};
    },
    draw(ctx) {
      draw(ctx, 'tiles', 67, food.x * 18, 18 + food.y * 18);
      body.forEach((b, i) => draw(ctx, 'tiles', i === 0 ? 11 : 31, b.x * 18, 18 + b.y * 18));
    },
  };
}
