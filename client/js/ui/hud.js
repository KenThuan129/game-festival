// HUD: số người online, vị trí hiện tại, thẻ sự kiện live, nút tương tác theo vùng, minimap.
import { districtAt } from '../../shared/world/layout.js';
import { districtById, stageById } from '../../shared/districts.js';
import { EVENT_KIND } from '../../shared/schedule.js';
import { app, bus, now } from '../core/store.js';
import { $, esc, duration, isTouch } from '../core/util.js';
import { me } from '../game/session.js';
import { renderOverview } from '../render/overview.js';
import { iconCanvas } from '../render/sprites.js';

const online = $('#online'), loc = $('#loc'), live = $('#live'), prompt = $('#prompt'), actbtn = $('#actbtn');
let miniBase = null, miniCv = null, miniG = null;

export function zoneInfo(z) {
  if (!z) return null;
  switch (z.type) {
    case 'booth': {
      const b = app.booths[z.slot];
      return b ? { title: b.title, sub: `${b.studio} · Xem game, chơi demo`, icon: b.icon } : { title: 'Booth trống', sub: '' };
    }
    case 'stage': {
      const st = stageById(z.stage), ev = app.schedule.at(z.stage, now());
      return { title: st.name, sub: ev ? `Đang diễn: ${ev.event.title}` : 'Xem lịch sân khấu' };
    }
    case 'store': return { title: 'Pixel Mall', sub: `Cửa hàng ${app.meta.totals.games} game` };
    case 'forum': return { title: 'Bảng tin cộng đồng', sub: 'Diễn đàn, devlog, tìm đồng đội' };
    case 'lounge': return { title: 'Dev Lounge Café', sub: 'Trò chuyện cùng các nhà phát triển' };
    case 'info': return { title: 'Quầy thông tin', sub: 'Bản đồ, hướng dẫn, lịch sự kiện' };
    default: return null;
  }
}

function renderPrompt(z) {
  const info = zoneInfo(z);
  actbtn?.classList.toggle('idle', !info);
  if (!info) { prompt.hidden = true; return; }
  prompt.replaceChildren();
  const key = document.createElement('span'); key.className = 'key'; key.textContent = 'E';
  prompt.append(key);
  if (info.icon) prompt.append(iconCanvas(info.icon, 28));
  const t = document.createElement('span');
  t.innerHTML = `<div class="ttl">${esc(info.title)}</div><div class="sub">${esc(info.sub)}${isTouch() ? '' : ' · nhấn E'}</div>`;
  prompt.append(t);
  prompt.hidden = false;
}

function renderLoc() {
  const p = me();
  if (!p) return;
  let text = '';
  const lm = app.world.landmarks.find((l) => Math.abs(l.x - p.x) < 300 && Math.abs(l.y - p.y) < 300);
  const blk = districtAt(app.world, p.x, p.y);
  if (blk?.kind === 'booths') text = `📍 ${districtById(blk.district).name} · Lô ${blk.lot ?? ''}`;
  else if (lm) text = `📍 ${lm.name}`;
  else if (blk?.district) text = `📍 ${districtById(blk.district).name}`;
  else text = '📍 Đường phố PixelCon';
  if (loc.textContent !== text) loc.textContent = text;
}

function renderLive() {
  const t = now();
  const lives = app.schedule.live(t);
  // ưu tiên lễ trao giải / công bố, sau đó sân khấu chính
  const pickOrder = ['awards', 'announce', 'match', 'showcase', 'panel', 'talk'];
  lives.sort((a, b) => pickOrder.indexOf(a.event.type) - pickOrder.indexOf(b.event.type) || (a.event.stage === 'main' ? -1 : 1));
  const ev = lives[0];
  if (!ev) { live.hidden = true; return; }
  const st = stageById(ev.event.stage);
  live.hidden = false;
  live.style.borderColor = st.color;
  live.innerHTML = `<div class="head"><span class="ellipsis"><span class="badge live">LIVE</span> ${esc(st.name)}${lives.length > 1 ? ` <span class="small">+${lives.length - 1} sân khấu</span>` : ''}</span><span>còn ${esc(duration(ev.remain))}</span></div>
    <div class="ttl ellipsis">${esc(EVENT_KIND[ev.event.type])} · ${esc(ev.event.title)}</div>
    <div class="sub muted ellipsis">${esc(ev.headline || '')}</div>
    <div class="bar"><i style="width:${(ev.progress * 100).toFixed(1)}%;background:${st.color}"></i></div>`;
}

// ---------- Minimap ----------
function initMini() {
  miniCv = $('#minimap');
  const css = innerWidth <= 720 ? 96 : 220;
  const dpr = Math.min(2, devicePixelRatio || 1);
  miniBase = renderOverview(app.world, Math.round(css * dpr));
  miniCv.width = miniBase.canvas.width; miniCv.height = miniBase.canvas.height;
  miniG = miniCv.getContext('2d');
  miniBase.dpr = dpr;
}
export function drawMini(view) {
  if (!miniG) return;
  const { canvas, k, dpr } = miniBase;
  miniG.drawImage(canvas, 0, 0);
  if (view) { miniG.strokeStyle = '#ffffffaa'; miniG.lineWidth = dpr; miniG.strokeRect(view.x * k, view.y * k, view.w * k, view.h * k); }
  const w = app.waypoint;
  if (w) { miniG.fillStyle = '#ffcf4a'; miniG.beginPath(); miniG.arc(w.x * k, w.y * k, 3.5 * dpr, 0, 7); miniG.fill(); }
  const p = me();
  if (p) {
    miniG.fillStyle = '#fff'; miniG.beginPath(); miniG.arc(p.x * k, p.y * k, 3.5 * dpr, 0, 7); miniG.fill();
    miniG.fillStyle = '#ff4fb4'; miniG.beginPath(); miniG.arc(p.x * k, p.y * k, 2.2 * dpr, 0, 7); miniG.fill();
  }
}

export function initHud() {
  $('#hud').hidden = false;
  bus.on('online', (n) => (online.textContent = `● ${n.toLocaleString('vi-VN')} online`));
  bus.on('zone', renderPrompt);
  prompt.addEventListener('click', () => bus.emit('action', 'interact'));
  $('#mini').addEventListener('click', (e) => { if (!e.target.closest('button')) bus.emit('action', 'map'); });
  bus.on('net:close', () => ($('#netstatus').hidden = false));
  bus.on('welcome', () => ($('#netstatus').hidden = true));
  // Đánh dấu nút nav của bảng đang mở
  bus.on('panel', (key) => { for (const b of document.querySelectorAll('#topbar .nav button, #tabbar button')) b.classList.toggle('on', !!key && b.dataset.action === key); });
  initMini();
  let lastW = innerWidth;
  addEventListener('resize', () => { if ((lastW <= 720) !== (innerWidth <= 720)) initMini(); lastW = innerWidth; });
  renderLive(); renderPrompt(null);
  setInterval(() => { renderLive(); renderLoc(); if (app.zone?.type === 'stage') renderPrompt(app.zone); }, 1000);
}
