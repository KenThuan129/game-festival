// Ba demo 30 giây (hứng đồ, né vật cản, rắn săn mồi). Điều khiển: phím mũi tên/WASD, kéo chuột/ngón tay, hoặc nút cảm ứng.
const W = 160, H = 120, TIME = 30;

export function playDemo(canvas, kind, color, onEnd) {
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d');
  const keys = new Set();
  const st = { t: TIME, score: 0, over: false, px: W / 2, py: H - 12, items: [], dir: [1, 0], nextDir: [1, 0], snake: [[8, 6], [7, 6], [6, 6]], food: [12, 6], acc: 0, spawn: 0 };
  const kd = (e) => { if (/Arrow|Key[WASD]/.test(e.code)) { keys.add(e.code); e.preventDefault(); turn(e.code); } };
  const ku = (e) => keys.delete(e.code);
  addEventListener('keydown', kd); addEventListener('keyup', ku);
  const pointer = (e) => { const r = canvas.getBoundingClientRect(); st.px = ((e.clientX - r.left) / r.width) * W; st.py = ((e.clientY - r.top) / r.height) * H; st.pointer = true; };
  canvas.addEventListener('pointermove', pointer);
  canvas.addEventListener('pointerdown', pointer);

  function turn(code) {
    const m = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] }[code];
    if (m && (m[0] !== -st.dir[0] || m[1] !== -st.dir[1])) st.nextDir = m;
  }
  const axis = () => (keys.has('ArrowLeft') || keys.has('KeyA') ? -1 : 0) + (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0);
  const axisY = () => (keys.has('ArrowUp') || keys.has('KeyW') ? -1 : 0) + (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0);

  const step = {
    catch(dt) {
      if (axis()) { st.px += axis() * 110 * dt; st.pointer = false; }
      st.px = Math.max(10, Math.min(W - 10, st.px));
      st.spawn -= dt;
      if (st.spawn <= 0) { st.spawn = 0.55; st.items.push({ x: 8 + Math.random() * (W - 16), y: -4, v: 30 + Math.random() * 40 + (TIME - st.t) * 2, bad: Math.random() < 0.22 }); }
      for (const it of st.items) {
        it.y += it.v * dt;
        if (!it.done && it.y > H - 16 && it.y < H - 6 && Math.abs(it.x - st.px) < 13) { it.done = true; st.score = Math.max(0, st.score + (it.bad ? -3 : 1)); }
      }
      st.items = st.items.filter((i) => !i.done && i.y < H + 6);
    },
    dodge(dt) {
      if (axis() || axisY()) { st.px += axis() * 90 * dt; st.py += axisY() * 90 * dt; st.pointer = false; }
      st.px = Math.max(5, Math.min(W - 5, st.px)); st.py = Math.max(5, Math.min(H - 5, st.py));
      st.spawn -= dt;
      if (st.spawn <= 0) { st.spawn = Math.max(0.18, 0.6 - (TIME - st.t) * 0.015); const s = Math.random() * 4 | 0; const [x, y] = [[Math.random() * W, -4], [W + 4, Math.random() * H], [Math.random() * W, H + 4], [-4, Math.random() * H]][s]; const a = Math.atan2(st.py - y, st.px - x); st.items.push({ x, y, vx: Math.cos(a) * 50, vy: Math.sin(a) * 50 }); }
      for (const it of st.items) { it.x += it.vx * dt; it.y += it.vy * dt; if (Math.hypot(it.x - st.px, it.y - st.py) < 5) { st.over = true; } }
      st.items = st.items.filter((i) => i.x > -10 && i.x < W + 10 && i.y > -10 && i.y < H + 10);
      st.score = Math.floor((TIME - st.t) * 10);
    },
    snake(dt) {
      if (st.pointer) { const h = st.snake[0], dx = st.px / 8 - h[0] - 0.5, dy = st.py / 8 - h[1] - 0.5; if (Math.abs(dx) > Math.abs(dy)) turn(dx > 0 ? 'ArrowRight' : 'ArrowLeft'); else if (Math.abs(dy) > 0.6) turn(dy > 0 ? 'ArrowDown' : 'ArrowUp'); }
      st.acc += dt;
      if (st.acc < 0.11) return;
      st.acc = 0; st.dir = st.nextDir;
      const h = [(st.snake[0][0] + st.dir[0] + 20) % 20, (st.snake[0][1] + st.dir[1] + 15) % 15];
      if (st.snake.some((s) => s[0] === h[0] && s[1] === h[1])) { st.over = true; return; }
      st.snake.unshift(h);
      if (h[0] === st.food[0] && h[1] === st.food[1]) { st.score++; st.food = [Math.random() * 20 | 0, Math.random() * 15 | 0]; } else st.snake.pop();
    },
  }[kind] || (() => {});

  function draw() {
    g.fillStyle = '#0d0b16'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffffff08'; for (let y = 0; y < H; y += 8) for (let x = (y / 8) % 2 ? 0 : 8; x < W; x += 16) g.fillRect(x, y, 8, 8);
    if (kind === 'catch') {
      for (const it of st.items) { g.fillStyle = it.bad ? '#ff5d5d' : '#ffcf4a'; g.fillRect(it.x - 3, it.y - 3, 6, 6); }
      g.fillStyle = color; g.fillRect(st.px - 12, H - 10, 24, 5);
    } else if (kind === 'dodge') {
      g.fillStyle = '#ff5d5d'; for (const it of st.items) g.fillRect(it.x - 2, it.y - 2, 4, 4);
      g.fillStyle = color; g.fillRect(st.px - 3, st.py - 3, 6, 6);
    } else {
      g.fillStyle = '#ffcf4a'; g.fillRect(st.food[0] * 8 + 1, st.food[1] * 8 + 1, 6, 6);
      st.snake.forEach((s, i) => { g.fillStyle = i ? color : '#fff'; g.fillRect(s[0] * 8, s[1] * 8, 7, 7); });
    }
    g.fillStyle = '#fff'; g.font = '8px ui-monospace, monospace'; g.textBaseline = 'top';
    g.fillText(`Điểm ${st.score}`, 4, 3);
    g.fillText(`${Math.ceil(st.t)}s`, W - 18, 3);
  }

  let last = performance.now(), raf;
  const loop = (t) => {
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    st.t -= dt;
    if (st.t <= 0) st.over = true;
    if (!st.over) step(dt);
    draw();
    if (st.over) { stop(); onEnd(st.score); return; }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  function stop() { cancelAnimationFrame(raf); removeEventListener('keydown', kd); removeEventListener('keyup', ku); }
  return { stop, press: (code) => { keys.add(code); turn(code); setTimeout(() => keys.delete(code), 160); } };
}

export const DEMO_NAMES = { catch: 'Hứng quà', dodge: 'Né đạn', snake: 'Rắn săn mồi' };
