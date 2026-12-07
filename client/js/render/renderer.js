// Bộ vẽ chính: camera, các lớp chunk, nhân vật, xe, người qua đường, màn hình sân khấu,
// và lớp chữ ở độ phân giải màn hình (biển neon, tên, bong bóng chat, mũi tên chỉ đường).
import { WORLD } from '../../shared/config.js';
import { EVENT_KIND } from '../../shared/schedule.js';
import { districtById } from '../../shared/districts.js';
import { app, now } from '../core/store.js';
import { clamp } from '../core/util.js';
import { ChunkCache } from './chunks.js';
import { drawCar, accentOf, SHOP_SIGNS } from './painter.js';
import { sprite, SKINS } from './sprites.js';
import { players } from '../game/session.js';
import { carsInView, Crowd } from '../game/ambient.js';
import { drawEffects, updateEffects } from '../game/effects.js';

const FONT = 'ui-monospace, "Cascadia Mono", Menlo, Consolas, monospace';

export class Renderer {
  constructor(canvas, world) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.world = world;
    this.chunks = new ChunkCache(world, { max: 48 });
    this.crowd = new Crowd(world, 26);
    this.zoom = 3; this.zoomStep = 0;
    this.cam = { x: world.spawn.x, y: world.spawn.y };
    this.view = { x: 0, y: 0, w: 0, h: 0 };
    this.signCache = new Map();
    this.tagCache = new Map();
    this.stats = { fps: 0, frames: 0, last: performance.now(), chunks: 0 };
    this.resize();
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.dpr = dpr;
    this.cv.width = Math.floor(innerWidth * dpr);
    this.cv.height = Math.floor(innerHeight * dpr);
    const base = Math.round(Math.min(this.cv.width / 620, this.cv.height / 380));
    const z = clamp(Math.max(2, base) + this.zoomStep, 1, 7);
    if (z !== this.zoom) { this.signCache.clear(); this.tagCache.clear(); }
    this.zoom = z;
    this.view.w = this.cv.width / z; this.view.h = this.cv.height / z;
  }

  zoomBy(d) { this.zoomStep = clamp(this.zoomStep + d, -3, 3); this.resize(); }

  // Màn hình chờ: vẽ đồng bộ các chunk quanh điểm xuất phát.
  warmup(x, y) {
    this.chunks.prefetch(x - this.view.w / 2, y - this.view.h / 2, this.view.w, this.view.h);
    this.chunks.pump(x, y, true);
  }

  frame(time, dt) {
    const { ctx, world, zoom } = this;
    const me = players.get(app.myId);
    const tx = me ? me.rx : this.cam.x, ty = me ? me.ry - 12 : this.cam.y;
    const k = 1 - Math.exp(-dt * 10);
    this.cam.x += (tx - this.cam.x) * k; this.cam.y += (ty - this.cam.y) * k;
    if (Math.hypot(tx - this.cam.x, ty - this.cam.y) > 500) { this.cam.x = tx; this.cam.y = ty; }
    const vw = this.view.w, vh = this.view.h;
    const cx = vw > world.w ? world.w / 2 : clamp(this.cam.x, vw / 2, world.w - vw / 2);
    const cy = vh > world.h ? world.h / 2 : clamp(this.cam.y, vh / 2, world.h - vh / 2);
    // làm tròn theo pixel màn hình để ảnh pixel không bị nhoè
    const ox = Math.round((vw / 2 - cx) * zoom) / zoom, oy = Math.round((vh / 2 - cy) * zoom) / zoom;
    const view = this.view;
    view.x = -ox; view.y = -oy;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#7f919f';
    ctx.fillRect(0, 0, this.cv.width, this.cv.height);
    ctx.setTransform(zoom, 0, 0, zoom, ox * zoom, oy * zoom);

    // ---- lớp nền theo chunk ----
    const S = WORLD.CHUNK;
    const c0 = Math.floor(view.x / S), c1 = Math.floor((view.x + vw) / S);
    const r0 = Math.floor(view.y / S), r1 = Math.floor((view.y + vh) / S);
    const visible = [];
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const ch = this.chunks.get(c, r);
      if (ch) { ctx.drawImage(ch.bg, c * S, r * S); visible.push([c, r, ch]); }
    }
    this.chunks.prefetch(view.x, view.y, vw, vh);
    this.stats.chunks = this.chunks.pump(cx, cy);

    // ---- vật thể động ----
    const t = now();
    for (const st of world.stages) if (this.inView(st.screen, 40)) this.drawScreen(st, t, time);
    for (const car of carsInView(world, time / 1000, view)) drawCar(ctx, Math.round(car.x), Math.round(car.y), car.dir, car.c);
    if (app.zone) this.drawZoneMarker(app.zone, time);
    if (app.waypoint && this.inView({ x: app.waypoint.x - 20, y: app.waypoint.y - 20, w: 40, h: 40 })) this.drawWaypointMarker(app.waypoint, time);

    this.crowd.update(dt, view);
    const actors = [];
    for (const p of players.values()) if (this.inViewPt(p.rx, p.ry, 40)) actors.push(p);
    for (const n of this.crowd.list) if (this.inViewPt(n.x, n.y, 30)) actors.push({ npc: n, ry: n.y });
    actors.sort((a, b) => a.ry - b.ry);
    for (const a of actors) a.npc ? this.drawNpc(a.npc, time) : this.drawPlayer(a, time);

    for (const [c, r, ch] of visible) if (ch.fg) ctx.drawImage(ch.fg, c * S, r * S);
    updateEffects(dt);
    drawEffects(ctx);

    // ---- lớp chữ, độ phân giải màn hình ----
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const toS = (x, y) => [(x + ox) * zoom, (y + oy) * zoom];
    const items = world.index.query(view.x - 60, view.y - 60, vw + 120, vh + 120);
    for (const it of items) if (it.k === 'b') this.drawSign(it.o, toS);
    for (const l of world.labels) {
      if (!this.inViewPt(l.x, l.y, 80)) continue;
      const [sx, sy] = toS(l.x, l.y);
      this.text(l.text, sx, sy, 4.5, l.color, '#000a', true);
    }
    if (zoom <= 2) for (const d of world.districts) {
      if (!this.inViewPt(d.cx, d.cy, 400)) continue;
      const [sx, sy] = toS(d.cx, d.cy);
      ctx.globalAlpha = 0.85; this.text(d.name.toUpperCase(), sx, sy, 9, d.color, '#000c', true); ctx.globalAlpha = 1;
    }
    for (const st of world.stages) if (this.inView(st.screen, 40)) this.drawScreenText(st, toS, t, time);
    // Đông người: chỉ hiện tên người ở gần mình để màn hình gọn (bong bóng chat, cảm xúc vẫn hiện đủ)
    const people = actors.filter((a) => !a.npc);
    const crowded = people.length > 24;
    for (const p of people) {
      const showName = !crowded || p.id === app.myId || (me && Math.abs(p.rx - me.rx) < 70 && Math.abs(p.ry - me.ry) < 50);
      this.drawLabels(p, toS, showName);
    }
    if (app.waypoint) this.drawWaypointArrow(app.waypoint, toS, me);

    this.stats.frames++;
    if (time - this.stats.last > 1000) { this.stats.fps = this.stats.frames; this.stats.frames = 0; this.stats.last = time; }
  }

  inView(r, m = 0) { const v = this.view; return r.x + r.w > v.x - m && r.x < v.x + v.w + m && r.y + r.h > v.y - m && r.y < v.y + v.h + m; }
  inViewPt(x, y, m = 0) { const v = this.view; return x > v.x - m && x < v.x + v.w + m && y > v.y - m && y < v.y + v.h + m; }

  // ---------- Nhân vật ----------
  drawPlayer(p, time) {
    const { ctx } = this;
    const frames = SKINS[p.skin] || SKINS[0];
    const f = p.mv ? frames[Math.floor(time / 150) % 2] : frames[0];
    const x = Math.round(p.rx), y = Math.round(p.ry);
    ctx.fillStyle = 'rgba(10,18,36,0.45)';
    ctx.fillRect(x - 8, y - 1, 14, 3); ctx.fillRect(x - 6, y - 2, 10, 5);
    if (p.id === app.myId) { ctx.fillStyle = '#ffcf4a88'; ctx.fillRect(x - 7, y + 2, 14, 1); }
    const bob = p.mv ? Math.floor(time / 150) % 2 : 0;
    sprite(ctx, 'chars', f, x - 12, y - 23 - bob, 1, p.d < 0);
  }

  drawNpc(n, time) {
    const { ctx } = this;
    const x = Math.round(n.x), y = Math.round(n.y);
    ctx.fillStyle = 'rgba(10,18,36,0.4)';
    ctx.fillRect(x - 5, y - 1, 9, 2);
    ctx.save(); ctx.translate(x, y); ctx.scale(0.66, 0.66);
    sprite(ctx, 'chars', n.skin[n.pause > 0 ? 0 : Math.floor((time + n.phase) / 200) % 2], -12, -23, 1, n.dx < 0);
    ctx.restore();
  }

  drawLabels(p, toS, showName = true) {
    const { ctx, zoom: z } = this;
    const [x, y] = toS(p.rx, p.ry);
    const mine = p.id === app.myId;
    const ty = y - 31 * z;
    const t = performance.now();
    if (!showName && !(p.bubble && t < p.bubbleUntil) && !(p.emote && t < p.emoteUntil)) return;
    const key = `${p.name}|${mine}`;
    let tag = this.tagCache.get(key);
    if (!tag) {
      tag = document.createElement('canvas');
      const g = tag.getContext('2d');
      const fs = Math.round(4.5 * z);
      g.font = `bold ${fs}px ${FONT}`;
      const w = Math.ceil(g.measureText(p.name).width + 6 * z + (mine ? 0 : 4 * z)), h = Math.round(7.5 * z);
      tag.width = w; tag.height = h;
      g.font = `bold ${fs}px ${FONT}`;
      g.fillStyle = mine ? '#ffcf4af0' : '#11151cd0';
      roundRect(g, 0, 0, w, h, 3 * z); g.fill();
      if (!mine) { g.fillStyle = '#3ee07a'; g.beginPath(); g.arc(3.5 * z, h / 2, 1.4 * z, 0, 7); g.fill(); }
      g.fillStyle = mine ? '#2a1b00' : '#fff'; g.textBaseline = 'middle'; g.textAlign = 'center';
      g.fillText(p.name, w / 2 + (mine ? 0 : 2 * z), h / 2 + 0.5);
      this.tagCache.set(key, tag);
      if (this.tagCache.size > 400) this.tagCache.delete(this.tagCache.keys().next().value);
    }
    if (showName) ctx.drawImage(tag, Math.round(x - tag.width / 2), Math.round(ty - tag.height / 2));
    if (p.bubble && t < p.bubbleUntil) {
      ctx.font = `${Math.round(4.5 * z)}px ${FONT}`;
      const text = p.bubble.length > 48 ? p.bubble.slice(0, 47) + '…' : p.bubble;
      const bw = ctx.measureText(text).width + 6 * z, by = ty - 11 * z;
      ctx.globalAlpha = Math.min(1, (p.bubbleUntil - t) / 400);
      ctx.fillStyle = '#fff'; roundRect(ctx, x - bw / 2, by - 4 * z, bw, 8 * z, 2 * z); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x - 2 * z, by + 4 * z); ctx.lineTo(x + 2 * z, by + 4 * z); ctx.lineTo(x, by + 6.5 * z); ctx.fill();
      ctx.fillStyle = '#111'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, by + 0.3 * z);
      ctx.globalAlpha = 1;
    }
    if (p.emote && t < p.emoteUntil) {
      const k = 1 - (p.emoteUntil - t) / 1800;
      ctx.font = `${Math.round(9 * z)}px sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.globalAlpha = 1 - k;
      ctx.fillText(p.emote, x + 10 * z, y - (36 + k * 16) * z);
      ctx.globalAlpha = 1;
    }
  }

  // ---------- Biển hiệu ----------
  signSpec(b) {
    if (b.kind === 'studio') { const bt = app.booths[b.slot]; return bt ? { text: bt.title, sub: `${bt.studio.toUpperCase()}`, color: bt.color, icon: bt.icon, scale: 0.8 } : null; }
    if (b.kind === 'shop') return { text: SHOP_SIGNS[b.seed % SHOP_SIGNS.length], color: accentOf(b), scale: 0.6 };
    if (b.kind === 'mall') return { text: 'PIXEL MALL', sub: 'GAME STORE · MỞ 24/7', color: '#38e1ff', icon: ['tiles', 67], scale: 1.4 };
    if (b.kind === 'kiosk') return { text: 'DIỄN ĐÀN', color: '#b57bff', scale: 0.9 };
    if (b.kind === 'cafe') return { text: 'DEV LOUNGE', color: '#ff6fa8', icon: ['food', 89], scale: 0.9 };
    if (b.kind === 'info') return { text: 'THÔNG TIN', sub: 'HƯỚNG DẪN · BẢN ĐỒ', color: '#ffcf4a', scale: 0.9 };
    if (b.kind === 'stage') { const st = this.world.stages.find((s) => s.buildingId === b.id); return { text: st.name.toUpperCase(), color: st.color, scale: 1.3, top: true }; }
    return null;
  }

  drawSign(b, toS) {
    const key = b.id;
    let c = this.signCache.get(key);
    if (c === undefined) {
      const spec = this.signSpec(b);
      c = spec ? renderSign(spec, this.zoom, b.w) : null;
      this.signCache.set(key, c);
      if (this.signCache.size > 600) this.signCache.delete(this.signCache.keys().next().value);
    }
    if (!c) return;
    const fy = b.y + b.h - b.facade;
    const [sx, sy] = toS(b.x + b.w / 2, c.top ? b.y + b.h - b.facade - 4 : fy + 5);
    this.ctx.drawImage(c, Math.round(sx - c.width / 2), Math.round(c.top ? sy - c.height : sy));
  }

  // ---------- Màn hình LED sân khấu ----------
  drawScreen(st, t, time) {
    const { ctx } = this, s = st.screen;
    ctx.fillStyle = '#0a0c12'; ctx.fillRect(s.x - 3, s.y - 3, s.w + 6, s.h + 6);
    ctx.fillStyle = '#121828'; ctx.fillRect(s.x, s.y, s.w, s.h);
    const hue = (time / 40) % 360;
    const grd = ctx.createLinearGradient(s.x, 0, s.x + s.w, 0);
    grd.addColorStop(0, `hsla(${hue},80%,45%,0.35)`); grd.addColorStop(1, `hsla(${hue + 120},80%,45%,0.35)`);
    ctx.fillStyle = grd; ctx.fillRect(s.x, s.y, s.w, s.h);
    ctx.fillStyle = '#00000040';
    for (let y = s.y; y < s.y + s.h; y += 2) ctx.fillRect(s.x, y, s.w, 1);
    const live = app.schedule?.at(st.id, t);
    if (live) { ctx.fillStyle = st.color; ctx.fillRect(s.x, s.y + s.h - 2, s.w * live.progress, 2); }
  }

  drawScreenText(st, toS, t, time) {
    const { ctx, zoom: z } = this, s = st.screen;
    const [x, y] = toS(s.x + s.w / 2, s.y);
    const live = app.schedule?.at(st.id, t);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (!live) { this.text('Sân khấu đang nghỉ · xem lịch sự kiện (J)', x, y + (s.h / 2) * z, 5, '#cfe9ff'); return; }
    ctx.font = `bold ${Math.round(4.5 * z)}px ${FONT}`;
    ctx.fillStyle = Math.floor(time / 500) % 2 ? '#ff5d5d' : '#ff9a9a';
    ctx.fillText(`● LIVE · ${EVENT_KIND[live.event.type]} · ${live.event.speaker}`, x, y + 7 * z, s.w * z - 10 * z);
    let line = live.headline;
    if (live.event.type === 'awards' && live.revealed) line = '🏆 ' + (app.boothById.get(live.category.winner)?.title || '');
    ctx.font = `bold ${Math.round(8 * z)}px ${FONT}`;
    ctx.fillStyle = '#fff'; ctx.shadowColor = st.color; ctx.shadowBlur = 6 * z;
    ctx.fillText(line, x, y + 19 * z, s.w * z - 12 * z);
    ctx.shadowBlur = 0;
    ctx.font = `${Math.round(4.5 * z)}px ${FONT}`;
    ctx.fillStyle = '#cfe9ff';
    ctx.fillText(live.event.title, x, y + 31 * z, s.w * z - 12 * z);
  }

  // ---------- Dẫn hướng ----------
  drawZoneMarker(z, time) {
    const { ctx } = this;
    const pulse = (Math.sin(time / 180) + 1) / 2;
    ctx.strokeStyle = `rgba(255,207,74,${0.45 + pulse * 0.4})`;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 2]); ctx.lineDashOffset = -time / 60;
    ctx.strokeRect(z.x + 0.5, z.y + 0.5, z.w - 1, z.h - 1);
    ctx.setLineDash([]);
    const ax = Math.round(z.x + z.w / 2), ay = Math.round(z.y - 14 - pulse * 4);
    ctx.fillStyle = '#ffcf4a';
    ctx.fillRect(ax - 4, ay, 9, 2); ctx.fillRect(ax - 3, ay + 2, 7, 2); ctx.fillRect(ax - 2, ay + 4, 5, 2); ctx.fillRect(ax - 1, ay + 6, 3, 2);
  }

  drawWaypointMarker(w, time) {
    const { ctx } = this;
    const r = 8 + ((time / 60) % 14);
    ctx.strokeStyle = `rgba(56,225,255,${1 - (r - 8) / 14})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(w.x, w.y, r, r * 0.55, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = '#38e1ff'; ctx.fillRect(w.x - 1, w.y - 26, 2, 24); ctx.fillRect(w.x + 1, w.y - 26, 10, 7);
  }

  drawWaypointArrow(w, toS, me) {
    if (!me) return;
    const { ctx, zoom: z, cv } = this;
    const [sx, sy] = toS(w.x, w.y);
    const dist = Math.round(Math.hypot(w.x - me.x, w.y - me.y) / 10);
    const m = 40 * (this.dpr || 1);
    const onScreen = sx > m && sx < cv.width - m && sy > m && sy < cv.height - m;
    let ax = sx, ay = sy;
    if (!onScreen) {
      const cxs = cv.width / 2, cys = cv.height / 2;
      const ang = Math.atan2(sy - cys, sx - cxs);
      const k = Math.min((cv.width / 2 - m) / Math.abs(Math.cos(ang) || 1e-6), (cv.height / 2 - m) / Math.abs(Math.sin(ang) || 1e-6));
      ax = cxs + Math.cos(ang) * k; ay = cys + Math.sin(ang) * k;
      ctx.save(); ctx.translate(ax, ay); ctx.rotate(ang);
      ctx.fillStyle = '#38e1ff'; ctx.strokeStyle = '#06202c'; ctx.lineWidth = 2;
      const s = 7 * this.dpr;
      ctx.beginPath(); ctx.moveTo(s * 1.6, 0); ctx.lineTo(-s, -s); ctx.lineTo(-s * 0.4, 0); ctx.lineTo(-s, s); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    const label = `${w.label} · ${dist}m`;
    this.text(label, ax, ay + (onScreen ? -34 * z : 18 * this.dpr), 4.2, '#bff4ff', '#06202ccc', true);
  }

  text(s, x, y, size, color, bg, box = false) {
    const { ctx } = this;
    const fs = Math.max(10, Math.round(size * Math.min(this.zoom, 4) * (this.zoom < 2 ? 1.4 : 1)));
    ctx.font = `bold ${fs}px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (box && bg) {
      const w = ctx.measureText(s).width + fs;
      ctx.fillStyle = bg; roundRect(ctx, x - w / 2, y - fs * 0.75, w, fs * 1.5, fs * 0.4); ctx.fill();
    } else if (bg) { ctx.fillStyle = bg; ctx.fillText(s, x + 1, y + 1); }
    ctx.fillStyle = color; ctx.fillText(s, x, y);
  }
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

// Vẽ sẵn một biển neon thành ảnh nhỏ (vẽ shadowBlur một lần thay vì mỗi khung hình).
function renderSign(spec, zoom, maxW) {
  const z = zoom * spec.scale;
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  const fs = Math.max(9, Math.round(7 * z));
  g.font = `bold ${fs}px ${FONT}`;
  let text = spec.text;
  const limit = maxW * zoom * 1.35;
  while (g.measureText(text).width > limit && text.length > 4) text = text.slice(0, -2) + '…';
  const tw = g.measureText(text).width;
  const iw = spec.icon ? 11 * z : 0;
  const pad = 5 * z, glow = 6 * z;
  const w = Math.ceil(tw + iw + pad * 2), h = Math.ceil((spec.sub ? 19 : 13) * z);
  c.width = w + glow * 2; c.height = h + glow * 2;
  g.translate(glow, glow);
  g.fillStyle = '#0b0e14f0';
  roundRect(g, 0, 0, w, h, 2 * z); g.fill();
  g.strokeStyle = spec.color; g.lineWidth = Math.max(1, z * 0.8);
  g.shadowColor = spec.color; g.shadowBlur = glow;
  g.stroke();
  g.shadowBlur = 0;
  g.font = `bold ${fs}px ${FONT}`;
  g.textBaseline = 'middle'; g.fillStyle = '#fff';
  g.fillText(text, pad + iw, 6.8 * z);
  if (spec.icon) { g.imageSmoothingEnabled = false; sprite(g, spec.icon[0], spec.icon[1], 3 * z, 2 * z, (9 * z) / 18); }
  if (spec.sub) {
    g.font = `${Math.max(8, Math.round(4 * z))}px ${FONT}`;
    g.fillStyle = spec.color; g.textAlign = 'center';
    g.fillText(spec.sub, w / 2, 14.8 * z, w - 4);
  }
  c.top = !!spec.top;
  return c;
}

export { districtById };
