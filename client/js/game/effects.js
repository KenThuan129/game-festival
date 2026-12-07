// Hạt hiệu ứng trong thế giới (dịch chuyển, vào vùng tương tác...). Số lượng có giới hạn.
import { reducedMotion } from '../core/util.js';

const parts = [];
const MAX = 400;

export function burst(x, y, colors, n = 36, speed = 70) {
  if (reducedMotion()) n = Math.min(n, 8);
  for (let i = 0; i < n && parts.length < MAX; i++) {
    const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.8);
    parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.7 - 20, life: 0.6 + Math.random() * 0.6, t: 0, c: colors[i % colors.length], s: 1 + (Math.random() * 2 | 0) });
  }
}

export function sparkle(x, y, color) {
  if (parts.length >= MAX) return;
  parts.push({ x: x + (Math.random() - 0.5) * 20, y, vx: 0, vy: -18 - Math.random() * 10, life: 0.9, t: 0, c: color, s: 1 });
}

export function updateEffects(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.t += dt;
    if (p.t >= p.life) { parts.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 40 * dt; p.vx *= 0.98;
  }
}

export function drawEffects(ctx) {
  for (const p of parts) {
    ctx.globalAlpha = 1 - p.t / p.life;
    ctx.fillStyle = p.c;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s);
  }
  ctx.globalAlpha = 1;
}
