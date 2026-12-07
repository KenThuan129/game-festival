// Tìm kiếm nhanh (Ctrl+K hoặc /): booth, game, sự kiện, sân khấu, khu phố. Mọi kết quả đều có Chỉ đường / Tới ngay.
import { districtById, STAGES } from '../../shared/districts.js';
import { EVENT_KIND } from '../../shared/schedule.js';
import { app, now } from '../core/store.js';
import { fold, hhmm, debounce } from '../core/util.js';
import { modal } from './modal.js';
import { guide, teleport, boothTo, stageTo } from './nav.js';
import { iconCanvas } from '../render/sprites.js';

let index = null;
function buildIndex() {
  const items = [];
  for (const l of app.world.landmarks) items.push({ kind: 'place', ico: l.kind === 'stage' ? '🎤' : l.kind === 'mall' ? '🛒' : l.kind === 'park' ? '🌳' : l.kind === 'lounge' ? '☕' : '📍', title: l.name, sub: 'Điểm mốc', to: 'landmark:' + l.id, q: fold(l.name) });
  for (const d of app.world.districts) {
    const first = d.blocks[0];
    if (!first) continue;
    items.push({ kind: 'district', ico: '🏙️', title: d.name, sub: `${d.count} booth · ${districtById(d.id).tags.join(', ')}`, to: 'booth:' + d.slotStart, color: d.color, district: d.id, q: fold(`${d.name} ${d.short} ${districtById(d.id).tags.join(' ')}`) });
  }
  for (const b of app.booths) if (b) items.push({ kind: 'booth', icon: b.icon, t: fold(b.title), title: b.title, sub: `${b.studio} · ${districtById(b.district).short}`, to: boothTo(b.slot), id: b.id, q: fold(`${b.title} ${b.studio} ${b.district}`) });
  for (const e of app.schedule.events) items.push({ kind: 'event', ico: '🗓️', title: e.title, sub: '', ev: e, to: stageTo(e.stage), q: fold(`${e.title} ${e.speaker || ''} ${(e.teams || []).join(' ')}`) });
  index = items;
}

function search(q) {
  const f = fold(q.trim());
  const t = now();
  const decorate = (it) => {
    if (it.kind !== 'event') return it;
    const o = app.schedule.next(it.ev.id, t);
    const st = STAGES.find((s) => s.id === it.ev.stage);
    return { ...it, sub: `${EVENT_KIND[it.ev.type]} · ${st.name} · ${t >= o.start ? 'ĐANG DIỄN' : hhmm(o.start)}`, start: o.start };
  };
  if (!f) {
    const live = app.schedule.live(t).map((o) => decorate(index.find((i) => i.ev?.id === o.event.id)));
    return [
      ['Đang diễn ra', live],
      ['Điểm mốc', index.filter((i) => i.kind === 'place')],
      ['Khu phố', index.filter((i) => i.kind === 'district')],
    ];
  }
  const words = f.split(/\s+/);
  const scored = [];
  for (const it of index) {
    if (!words.every((w) => it.q.includes(w))) continue;
    const tq = it.t || it.q;
    const s = (tq.startsWith(f) ? 0 : tq.includes(f) ? 5 : 10) + ({ place: 0, district: 1, event: 2, booth: 3 }[it.kind]);
    scored.push([s, it]);
  }
  scored.sort((a, b) => a[0] - b[0]);
  const top = scored.slice(0, 40).map(([, it]) => decorate(it));
  const groups = [
    ['Địa điểm', top.filter((i) => i.kind === 'place' || i.kind === 'district')],
    ['Sự kiện', top.filter((i) => i.kind === 'event').sort((a, b) => a.start - b.start)],
    ['Booth / Game', top.filter((i) => i.kind === 'booth')],
  ];
  return groups;
}

export function openPalette(initial = '') {
  if (!index) buildIndex();
  modal.open('Tìm kiếm', (body) => {
    body.parentElement.classList.add('palette');
    const input = document.createElement('input');
    input.className = 'q'; input.placeholder = 'Tên game, studio, sự kiện, khu phố…'; input.autofocus = true;
    input.value = initial; input.setAttribute('aria-label', 'Tìm kiếm'); input.enterKeyHint = 'go';
    const hint = document.createElement('p');
    hint.className = 'small'; hint.textContent = '↑↓ chọn · Enter: chỉ đường · Shift+Enter: tới ngay · Esc: đóng';
    const list = document.createElement('div'); list.className = 'results'; list.setAttribute('role', 'listbox');
    body.append(input, hint, list);
    let flat = [], sel = 0;

    const render = () => {
      list.replaceChildren(); flat = [];
      for (const [name, items] of search(input.value)) {
        if (!items.length) continue;
        const h = document.createElement('div'); h.className = 'group'; h.textContent = name; list.append(h);
        for (const it of items) {
          const i = flat.length; flat.push(it);
          const row = document.createElement('div'); row.className = 'res'; row.setAttribute('role', 'option');
          const ico = document.createElement('span'); ico.className = 'ico';
          if (it.icon) ico.append(iconCanvas(it.icon, 24)); else ico.textContent = it.ico;
          const txt = document.createElement('div'); txt.className = 'grow';
          txt.innerHTML = '<div class="ellipsis"></div><div class="small ellipsis"></div>';
          txt.children[0].textContent = it.title; txt.children[1].textContent = it.sub;
          if (it.color) ico.style.color = it.color;
          const acts = document.createElement('div'); acts.className = 'acts';
          const mk = (label, cls, fn) => { const b = document.createElement('button'); b.className = cls; b.textContent = label; b.onclick = (e) => { e.stopPropagation(); fn(); }; return b; };
          if (it.kind === 'booth') acts.append(mk('Xem', 'btn sec', () => import('./store.js').then((m) => m.openGame(it.id))));
          if (it.kind === 'event') acts.append(mk('Xem', 'btn sec', () => import('./events.js').then((m) => m.openStage(it.ev.stage))));
          acts.append(mk('🧭', 'btn', () => guide(it.to, it.title)), mk('🚀 Tới', 'primary', () => teleport(it.to, it.title)));
          row.append(ico, txt, acts);
          row.onclick = () => guide(it.to, it.title);
          row.onpointerenter = () => { sel = i; mark(); };
          list.append(row);
        }
      }
      if (!flat.length) list.innerHTML = '<div class="empty">Không tìm thấy kết quả</div>';
      sel = 0; mark();
    };
    const mark = () => {
      const rows = list.querySelectorAll('.res');
      rows.forEach((r, i) => r.classList.toggle('sel', i === sel));
      rows[sel]?.scrollIntoView({ block: 'nearest' });
    };
    input.addEventListener('input', debounce(render, 80));
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { sel = Math.min(flat.length - 1, sel + 1); mark(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); mark(); e.preventDefault(); }
      else if (e.key === 'Enter') { const it = flat[sel]; if (it) (e.shiftKey ? teleport : guide)(it.to, it.title); e.preventDefault(); }
    });
    render();
  }, { size: 'palette', key: 'search' });
}
