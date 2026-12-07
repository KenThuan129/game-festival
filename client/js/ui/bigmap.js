// Bản đồ lớn: kéo để di chuyển, cuộn/pinch hoặc nút để phóng to; chạm vào booth để chỉ đường.
import { districtById } from '../../shared/districts.js';
import { app } from '../core/store.js';
import { clamp } from '../core/util.js';
import { me } from '../game/session.js';
import { renderOverview } from '../render/overview.js';
import { modal } from './modal.js';
import { guide, teleport, boothTo } from './nav.js';

let base = null;

export function openMap() {
  modal.open('Bản đồ PixelCon', (body) => {
    body.parentElement.classList.add('full');
    const W = app.world;
    if (!base) base = renderOverview(W, 1600);
    const k0 = base.k;
    body.innerHTML = `<div class="bigmap"><div class="mapwrap"><canvas></canvas><div class="hint">Kéo để xem · cuộn để zoom · chạm booth để chỉ đường</div></div><aside></aside></div>`;
    const wrap = body.querySelector('.mapwrap'), cv = wrap.querySelector('canvas'), aside = body.querySelector('aside');
    const g = cv.getContext('2d');
    const dpr = Math.min(2, devicePixelRatio || 1);
    const p = me();
    let scale = 1, cx = p ? p.x : W.spawn.x, cy = p ? p.y : W.spawn.y, fit = 1;

    const size = () => {
      const r = wrap.getBoundingClientRect();
      cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
      cv.style.width = r.width + 'px'; cv.style.height = r.height + 'px';
      fit = Math.min(cv.width / W.w, cv.height / W.h);
      draw();
    };
    const zoom = () => fit * scale;
    const toWorld = (sx, sy) => [cx + (sx * dpr - cv.width / 2) / zoom(), cy + (sy * dpr - cv.height / 2) / zoom()];
    const label = (text, x, y, color, px, maxW = Infinity) => {
      g.font = `bold ${px * dpr}px ui-monospace, monospace`; g.textAlign = 'center'; g.textBaseline = 'middle';
      const w = Math.min(maxW, g.measureText(text).width) + 8 * dpr;
      g.fillStyle = '#000b'; g.fillRect(x - w / 2, y - px * dpr * 0.75, w, px * dpr * 1.5);
      g.fillStyle = color; g.fillText(text, x, y, w - 8 * dpr);
    };
    function draw() {
      const z = zoom();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = '#10141c'; g.fillRect(0, 0, cv.width, cv.height);
      g.imageSmoothingEnabled = z / k0 < 1;
      const ox = cv.width / 2 - cx * z, oy = cv.height / 2 - cy * z;
      g.drawImage(base.canvas, ox, oy, W.w * z, W.h * z);
      const S = (x, y) => [ox + x * z, oy + y * z];
      if (scale >= 2.5) for (const b of W.buildings) if (b.slot != null) {
        const bo = app.booths[b.slot]; if (!bo) continue;
        const [x, y] = S(b.x + b.w / 2, b.y + b.h / 2);
        if (x < -50 || y < -20 || x > cv.width + 50 || y > cv.height + 20) continue;
        g.font = `${9 * dpr}px ui-monospace, monospace`; g.textAlign = 'center'; g.fillStyle = '#fff';
        g.fillText(bo.title.length > 14 ? bo.title.slice(0, 13) + '…' : bo.title, x, y);
      }
      for (const d of W.districts) { const [x, y] = S(d.cx, d.cy); label(d.short, x, y, d.color, scale >= 2.5 ? 13 : 11); }
      for (const l of W.landmarks) if (l.id !== 'lounge') { const [x, y] = S(l.x, l.y - 80); label(l.name.replace(/ \(.*\)/, ''), x, y, '#fff', 11, 560 * z); }
      if (app.waypoint) { const [x, y] = S(app.waypoint.x, app.waypoint.y); g.fillStyle = '#ffcf4a'; g.beginPath(); g.arc(x, y, 6 * dpr, 0, 7); g.fill(); }
      const m = me();
      if (m) {
        const [x, y] = S(m.x, m.y);
        g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 7 * dpr, 0, 7); g.fill();
        g.fillStyle = '#ff4fb4'; g.beginPath(); g.arc(x, y, 4.5 * dpr, 0, 7); g.fill();
      }
    }
    const setZoom = (s, ax, ay) => {
      const before = ax != null ? toWorld(ax, ay) : null;
      scale = clamp(s, 1, 8);
      if (before) { const after = toWorld(ax, ay); cx += before[0] - after[0]; cy += before[1] - after[1]; }
      draw();
    };

    // Kéo, pinch, chạm
    const pts = new Map();
    let moved = 0, pinch0 = 0, scale0 = 1;
    cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); scale0 = scale; } });
    cv.addEventListener('pointermove', (e) => {
      const prev = pts.get(e.pointerId); if (!prev) return;
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) { const [a, b] = [...pts.values()]; setZoom(scale0 * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch0); moved = 99; return; }
      const dx = e.clientX - prev[0], dy = e.clientY - prev[1];
      moved += Math.abs(dx) + Math.abs(dy);
      cx -= (dx * dpr) / zoom(); cy -= (dy * dpr) / zoom();
      draw();
    });
    const up = (e) => {
      const had = pts.delete(e.pointerId);
      if (!had || moved > 6 || pts.size) return;
      const r = cv.getBoundingClientRect();
      const [wx, wy] = toWorld(e.clientX - r.left, e.clientY - r.top);
      const hit = W.buildings.find((b) => b.slot != null && wx >= b.x - 6 && wx < b.x + b.w + 6 && wy >= b.y - 6 && wy < b.y + b.h + 50);
      if (hit && app.booths[hit.slot]) guide(boothTo(hit.slot), app.booths[hit.slot].title);
      else if (scale < 2.5) setZoom(scale * 2, e.clientX - r.left, e.clientY - r.top);
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', (e) => pts.delete(e.pointerId));
    cv.addEventListener('wheel', (e) => { e.preventDefault(); const r = cv.getBoundingClientRect(); setZoom(scale * (e.deltaY < 0 ? 1.25 : 0.8), e.clientX - r.left, e.clientY - r.top); }, { passive: false });

    // Thanh bên: điểm mốc + khu phố
    const btn = (html, title, onGo, to) => {
      const b = document.createElement('button');
      b.innerHTML = html; b.title = title;
      b.onclick = onGo;
      if (to) b.ondblclick = () => teleport(to, title);
      aside.append(b);
    };
    const h = (t) => { const d = document.createElement('div'); d.className = 'group'; d.textContent = t; aside.append(d); };
    const zoomRow = document.createElement('div'); zoomRow.className = 'row';
    for (const [t, f] of [['−', () => setZoom(scale / 1.5)], ['+', () => setZoom(scale * 1.5)], ['📍 Tôi', () => { const m = me(); if (m) { cx = m.x; cy = m.y; setZoom(Math.max(scale, 3)); } }]]) {
      const b = document.createElement('button'); b.className = 'btn'; b.textContent = t; b.onclick = f; zoomRow.append(b);
    }
    aside.append(zoomRow);
    h('Điểm mốc · nhấn đúp để tới ngay');
    for (const l of W.landmarks) btn(`<span>📍</span><span class="grow ellipsis"></span>`, l.name, () => guide('landmark:' + l.id, l.name), 'landmark:' + l.id);
    for (const [i, l] of W.landmarks.entries()) aside.children[i + 2].querySelector('.grow').textContent = l.name;
    h('Khu phố');
    for (const d of W.districts) {
      btn(`<span class="dot" style="background:${d.color}"></span><span class="grow">${districtById(d.id).name}</span><span class="small">${d.count}</span>`, d.name,
        () => { cx = d.cx; cy = d.cy; setZoom(2.6); });
    }

    const ro = new ResizeObserver(size);
    ro.observe(wrap);
    setZoom(2);
    return () => ro.disconnect();
  }, { key: 'map' });
}
