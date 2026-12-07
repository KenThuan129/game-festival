// Lịch sự kiện 4 sân khấu: đang diễn, sắp tới, nhắc lịch; màn hình xem trực tiếp có thả cảm xúc và công bố giải.
import { STAGES, stageById } from '../../shared/districts.js';
import { REACTIONS } from '../../shared/config.js';
import { EVENT_KIND } from '../../shared/schedule.js';
import { app, now, saveReminders } from '../core/store.js';
import { html, raw, hhmm, duration, esc } from '../core/util.js';
import { react } from '../game/session.js';
import { modal, mount } from './modal.js';
import { toast } from './toast.js';
import { navButtons, stageTo, teleport } from './nav.js';

const title = (id) => app.boothById.get(id)?.title || id;

export function openEvents(stage = '') {
  modal.open('🎤 Lịch sự kiện', (body) => {
    const live = document.createElement('div'); live.className = 'stage-live';
    const tabs = document.createElement('div'); tabs.className = 'tabs-row';
    const list = document.createElement('div'); list.className = 'ev-list';
    body.append(live, tabs, list);
    let filter = stage;
    mount(tabs, html`<button data-v="">Tất cả</button><button data-v="mine">⏰ Đã nhắc (${app.reminders.size})</button>${STAGES.map((s) => html`<button data-v="${s.id}">${s.name}</button>`)}`);
    tabs.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; filter = b.dataset.v; renderList(); };

    const renderLive = () => {
      const t = now();
      live.replaceChildren();
      for (const s of STAGES) {
        const o = app.schedule.at(s.id, t);
        const b = document.createElement('button');
        b.style.setProperty('--c', s.color);
        mount(b, o ? html`<span><span class="badge live">LIVE</span> <b>${s.name}</b></span><span class="ellipsis">${o.event.title}</span>
          <span class="small ellipsis">${o.headline}</span><div class="bar"><i style="width:${(o.progress * 100).toFixed(1)}%;background:${s.color}"></i></div>`
          : html`<b>${s.name}</b><span class="small">Đang nghỉ giữa giờ</span>`);
        b.onclick = () => openStage(s.id, true);
        live.append(b);
      }
    };
    const renderList = () => {
      for (const b of tabs.children) b.classList.toggle('on', b.dataset.v === filter);
      const t = now();
      let items = app.schedule.timeline(t, filter && filter !== 'mine' ? filter : '');
      if (filter === 'mine') items = items.filter((o) => app.reminders.has(o.event.id));
      list.replaceChildren();
      if (!items.length) { list.innerHTML = '<div class="empty">Chưa có sự kiện nào. Bấm ⏰ ở một sự kiện để được nhắc.</div>'; return; }
      for (const o of items) list.append(eventRow(o, t));
    };
    renderLive(); renderList();
    const iv = setInterval(renderLive, 1000);
    const iv2 = setInterval(renderList, 15000);
    return () => { clearInterval(iv); clearInterval(iv2); };
  }, { key: 'events' });
}

function eventRow(o, t) {
  const e = o.event, s = stageById(e.stage);
  const row = document.createElement('div');
  row.className = 'ev' + (o.live ? ' live' : '');
  row.style.setProperty('--c', s.color);
  const soon = o.start - t;
  mount(row, html`<div class="when">${o.live ? raw('<span class="badge live">LIVE</span>') : hhmm(o.start)}<small>${o.live ? 'còn ' + duration(o.end - t) : soon < 3600000 ? 'sau ' + duration(soon) : duration(o.end - o.start)}</small></div>
    <div class="grow"><div class="small"><span class="dot" style="background:${s.color}"></span> ${s.name} · ${EVENT_KIND[e.type]}</div>
      <div class="t">${e.title}</div><div class="small ellipsis">${e.speaker || (e.teams || []).join(' vs ')}</div></div>
    <div class="acts"></div>`);
  const acts = row.querySelector('.acts');
  const rem = document.createElement('button');
  const on = () => app.reminders.has(e.id);
  rem.className = 'btn'; rem.textContent = on() ? '⏰ Đã nhắc' : '⏰ Nhắc tôi';
  rem.onclick = () => {
    if (on()) app.reminders.delete(e.id); else { app.reminders.add(e.id); toast(`Sẽ nhắc bạn 1 phút trước "${e.title}"`, 'ok'); }
    saveReminders(); rem.textContent = on() ? '⏰ Đã nhắc' : '⏰ Nhắc tôi';
  };
  const view = document.createElement('button'); view.className = 'btn'; view.textContent = '📺 Xem';
  view.onclick = () => openStage(e.stage, true);
  acts.append(o.live ? view : rem, navButtons(stageTo(e.stage), s.name, { compact: true }));
  return row;
}

// Xem trực tiếp một sân khấu (đồng bộ với màn hình lớn trong thế giới).
export function openStage(stage, push = false) {
  const s = stageById(stage);
  const render = (body) => {
    body.style.setProperty('--c', s.color);
    const screen = document.createElement('div'); screen.className = 'screen'; screen.style.setProperty('--c', s.color);
    const reacts = document.createElement('div'); reacts.className = 'row'; reacts.style.justifyContent = 'center'; reacts.style.margin = '12px 0';
    REACTIONS.forEach((r, i) => { const b = document.createElement('button'); b.className = 'btn'; b.textContent = r; b.title = 'Thả cảm xúc (' + (i + 1) + ')'; b.onclick = () => react(i); reacts.append(b); });
    const nav = document.createElement('div'); nav.className = 'row'; nav.style.justifyContent = 'center';
    const go = document.createElement('button'); go.className = 'primary'; go.textContent = `🚀 Tới ${s.name} xem cùng mọi người`;
    go.onclick = () => teleport(stageTo(stage), s.name);
    nav.append(go);
    const next = document.createElement('div'); next.className = 'ev-list'; next.style.marginTop = '16px';
    body.append(screen, reacts, nav, next);
    let lastKey = '';
    const tick = () => {
      const t = now(), o = app.schedule.at(stage, t);
      const key = o ? `${o.event.id}|${o.headline}|${o.revealed}` : 'idle';
      if (key !== lastKey) {
        lastKey = key;
        if (!o) mount(screen, html`<div class="big">${s.name}</div><div class="muted">Nghỉ giữa giờ, chương trình tiếp theo sắp bắt đầu</div>`);
        else if (o.event.type === 'awards') {
          const c = o.category;
          mount(screen, html`<div class="small">🏆 ${o.event.title} · Hạng mục ${o.categoryIndex + 1}/${o.event.categories.length}</div><div class="big">${c.name}</div>
            <div class="nominees">${c.nominees.map((id) => html`<span class="${o.revealed && id === c.winner ? 'win' : ''}">${title(id)}</span>`)}</div>
            <div class="muted">${o.revealed ? '🎉 Xin chúc mừng ' + title(c.winner) + '!' : 'Và người chiến thắng là…'}</div>`);
        } else if (o.event.type === 'match') {
          mount(screen, html`<div class="small">⚔️ ${o.event.title}</div><div class="big">${o.event.teams[0]} ${o.score[0]} : ${o.score[1]} ${o.event.teams[1]}</div><div class="muted">Bình luận trực tiếp tại Esports Arena</div>`);
        } else {
          mount(screen, html`<div class="small">${EVENT_KIND[o.event.type]} · ${o.event.speaker || ''}</div><div class="big">${o.slide}</div><div class="muted">${o.event.title}</div>`);
        }
      }
      const bar = screen.querySelector('.bar i') || (() => { const b = document.createElement('div'); b.className = 'bar'; b.style.width = '100%'; b.innerHTML = '<i></i>'; screen.append(b); return b.firstChild; })();
      bar.style.width = o ? (o.progress * 100).toFixed(1) + '%' : '0'; bar.style.background = s.color;
    };
    const renderNext = () => {
      const t = now();
      next.replaceChildren();
      const h = document.createElement('h3'); h.textContent = 'Tiếp theo tại ' + s.name; next.append(h);
      for (const o of app.schedule.timeline(t, stage).filter((x) => !x.live).slice(0, 4)) next.append(eventRow(o, t));
    };
    tick(); renderNext();
    const iv = setInterval(tick, 500), iv2 = setInterval(renderNext, 15000);
    return () => { clearInterval(iv); clearInterval(iv2); };
  };
  if (push && modal.isOpen) modal.push('📺 ' + s.name, render); else modal.open('📺 ' + s.name, render, { key: 'stage' });
}

// Kiểm tra nhắc lịch mỗi 5 giây: báo 60 giây trước giờ diễn, kèm nút dịch chuyển.
export function initReminders() {
  const fired = new Map();
  setInterval(() => {
    const t = now();
    for (const id of app.reminders) {
      const o = app.schedule.next(id, t);
      if (!o) { app.reminders.delete(id); continue; }
      const lead = o.start - t;
      if (lead > 0 && lead <= 60000 && fired.get(id) !== o.start) {
        fired.set(id, o.start);
        const s = stageById(o.event.stage);
        toast(`⏰ "${o.event.title}" bắt đầu sau ${Math.ceil(lead / 1000)} giây tại ${s.name}`, 'warn', { action: { label: 'Tới ngay', fn: () => teleport(stageTo(o.event.stage), s.name) } });
      }
    }
  }, 5000);
}
export { esc };
