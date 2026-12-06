// Khởi động: màn hình vào, kết nối realtime, vòng lặp game, phím tắt.
import { me, saveMe, api } from './api.js';
import { loadSprites, skinPreview } from './sprites.js';
import { syncClock, clock, stageNow, KIND } from './stage.js';
import { map, players, state, buildBackground, resize, updateLocal, render, zoomBy, me as myPlayer } from './world.js';
import * as ui from './ui.js';
import { zoneAt } from '/shared/map.js';

const $ = (id) => document.getElementById(id);
let ws = null, lastSent = 0, pendingMove = false, reconnectDelay = 1000;

function chatLine(html, cls = '') {
  const d = document.createElement('div');
  if (cls) d.className = cls;
  d.innerHTML = html;
  const log = $('chatlog');
  log.appendChild(d);
  while (log.children.length > 60) log.firstChild.remove();
  log.scrollTop = log.scrollHeight;
}
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function send(obj) { if (ws?.readyState === 1) ws.send(JSON.stringify(obj)); }

function connect() {
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  ws.onopen = () => { reconnectDelay = 1000; send({ t: 'join', name: me.name, skin: me.skin }); };
  ws.onclose = () => {
    chatLine('Mất kết nối, đang thử lại…', 'sys');
    setTimeout(connect, reconnectDelay);
    reconnectDelay = Math.min(10000, reconnectDelay * 2);
  };
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    switch (m.t) {
      case 'welcome': {
        state.myId = m.id;
        syncClock(m.now, m.epoch);
        players.clear();
        for (const p of m.players) players.set(p.id, { ...p, rx: p.x, ry: p.y });
        $('online').textContent = `● ${m.players.length} online`;
        chatLine('Chào mừng đến PixelCon! Đi tới cửa các tòa nhà studio và bấm E để xem, chơi thử game.', 'sys');
        break;
      }
      case 'join':
        players.set(m.p.id, { ...m.p, rx: m.p.x, ry: m.p.y });
        chatLine(`${esc(m.p.name)} vừa vào hội chợ`, 'sys');
        break;
      case 'leave': players.delete(m.id); break;
      case 'online': $('online').textContent = `● ${m.n} online`; break;
      case 'snap':
        for (const [id, x, y, dir, mv] of m.p) {
          const p = players.get(id);
          if (!p || id === state.myId) continue;
          p.x = x; p.y = y; p.dir = dir; p.mv = mv;
        }
        break;
      case 'correct': {
        const p = myPlayer();
        if (p) { p.x = p.rx = m.x; p.y = p.ry = m.y; }
        break;
      }
      case 'chat': {
        const p = players.get(m.id);
        if (p) { p.bubble = m.text; p.bubbleUntil = performance.now() + 5000; }
        chatLine(`<b>${esc(m.name)}:</b> ${esc(m.text)}`);
        break;
      }
      case 'react': {
        const p = players.get(m.id);
        if (p) { p.emote = m.e; p.emoteUntil = performance.now() + 1800; }
        const mine = myPlayer();
        if (p && mine && zoneAt(map, p.x, p.y)?.type === 'hall' && zoneAt(map, mine.x, mine.y)?.type === 'hall') ui.hallFloat(m.e);
        else if (p?.id === state.myId) ui.hallFloat(m.e);
        break;
      }
      case 'toast': ui.toast(m.text); break;
      case 'announce': {
        const a = $('announce');
        a.textContent = '📣 ' + m.text;
        a.classList.remove('hidden');
        clearTimeout(a._t);
        a._t = setTimeout(() => a.classList.add('hidden'), 8000);
        chatLine('📣 ' + esc(m.text), 'sys');
        break;
      }
      case 'full': chatLine('Server đang đầy, thử lại sau nhé.', 'sys'); break;
    }
  };
}

function react(e) { send({ t: 'react', e }); }
ui.setReactSender(react);

// ---------- Tương tác theo khu vực ----------
function interact() {
  const z = state.zone;
  if (!z) return;
  if (z.type === 'booth') {
    const g = state.games.find((x) => x.slot === z.slot);
    if (g) ui.openGame(g.id, true);
  } else if (z.type === 'store') ui.openStore();
  else if (z.type === 'forum') ui.openForum();
  else if (z.type === 'hall') ui.openHall();
  else if (z.type === 'lounge') { $('chatinput').focus(); }
}

function zoneHint() {
  const z = state.zone, el = $('zonehint');
  if (!z || ui.isOpen()) return el.classList.add('hidden');
  let text = '';
  if (z.type === 'booth') {
    const g = state.games.find((x) => x.slot === z.slot);
    text = g ? `Studio ${z.slot + 1}: <b>${esc(g.title)}</b> · ${esc(g.studio)} · <b>E</b> xem & chơi thử` : '';
  } else if (z.type === 'store') text = 'Pixel Mall: <b>E</b> mở Game Store';
  else if (z.type === 'forum') text = '<b>E</b> mở Diễn đàn';
  else if (z.type === 'hall') text = 'PixelCon Hall: <b>E</b> xem sân khấu trực tiếp · phím <b>1-6</b> để reaction';
  else if (z.type === 'lounge') text = 'Dev Lounge: <b>E</b> để chat với mọi người';
  el.innerHTML = text;
  el.classList.toggle('hidden', !text);
}

function miniLive() {
  const s = stageNow(), el = $('minilive');
  if (!s) return;
  el.classList.remove('hidden');
  let line = s.headline;
  if (s.seg.type === 'awards' && s.revealed) line = '🏆 ' + (state.games.find((g) => g.id === s.category.winner)?.title || '');
  el.innerHTML = `<span class="live">● LIVE</span> · ${KIND[s.seg.type]} · <span class="muted">Hội trường</span>
    <div class="ttl">${esc(s.seg.title)}</div><div class="muted">${esc(line)}</div>
    <div class="bar"><i style="width:${s.progress * 100}%"></i></div>`;
}

// ---------- Vòng lặp ----------
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (updateLocal(dt)) pendingMove = true;
  if (pendingMove && now - lastSent > 60) {
    const p = myPlayer();
    if (p) send({ t: 'move', x: p.x, y: p.y, dir: p.dir, mv: p.mv });
    lastSent = now; pendingMove = false;
  }
  render(now, dt);
  requestAnimationFrame(loop);
}

// ---------- Phím ----------
addEventListener('keydown', (e) => {
  const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
  if (e.key === 'Escape') {
    if (ui.isOpen()) ui.close();
    document.activeElement?.blur();
    return;
  }
  if (typing || ui.isOpen() || !$('join').classList.contains('hidden')) return;
  if (e.key === 'Enter') { e.preventDefault(); $('chatinput').focus(); state.keys.clear(); return; }
  if (e.code === 'KeyE') return interact();
  if (e.key === '+' || e.key === '=') return zoomBy(1);
  if (e.key === '-') return zoomBy(-1);
  if (/^Digit[1-6]$/.test(e.code)) return react(ui.REACTS[+e.code.slice(5) - 1]);
  state.keys.add(e.code);
  if (e.code.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', (e) => state.keys.delete(e.code));
addEventListener('blur', () => state.keys.clear());
addEventListener('resize', resize);
document.getElementById('game').addEventListener('wheel', (e) => { e.preventDefault(); zoomBy(e.deltaY < 0 ? 1 : -1); }, { passive: false });

$('chatform').onsubmit = (e) => {
  e.preventDefault();
  const v = $('chatinput').value.trim();
  if (v) send({ t: 'chat', text: v });
  $('chatinput').value = '';
  $('chatinput').blur();
};

document.querySelectorAll('[data-open]').forEach((b) => {
  b.onclick = () => ({ hall: ui.openHall, store: () => ui.openStore(), forum: () => ui.openForum(), library: ui.openLibrary }[b.dataset.open]());
});
$('minilive').onclick = () => ui.openHall();

// ---------- Màn hình vào ----------
async function boot() {
  await loadSprites();
  const [meta, games] = await Promise.all([api('/meta'), api('/games')]);
  clock.stage = meta.stage;
  syncClock(meta.now, meta.epoch);
  ui.setCategories(meta.categories);
  state.games = games;
  buildBackground();
  resize();
  requestAnimationFrame(loop);

  const skins = $('skins');
  for (let i = 0; i < 5; i++) {
    const c = skinPreview(i);
    c.classList.toggle('on', i === me.skin);
    c.onclick = () => { me.skin = i; skins.querySelectorAll('canvas').forEach((x, j) => x.classList.toggle('on', j === i)); };
    skins.appendChild(c);
  }
  $('name').value = me.name;
  const enter = () => {
    me.name = $('name').value.trim().slice(0, 16) || 'Khách' + Math.floor(Math.random() * 1000);
    saveMe();
    $('join').classList.add('hidden');
    ['topbar', 'chat', 'help', 'minimap'].forEach((id) => $(id).classList.remove('hidden'));
    connect();
    setInterval(() => { zoneHint(); miniLive(); }, 200);
  };
  $('enter').onclick = enter;
  $('name').onkeydown = (e) => { if (e.key === 'Enter') enter(); };
  $('name').focus();
}

boot().catch((e) => { document.body.insertAdjacentHTML('beforeend', `<pre style="color:#f88;position:fixed;top:0">${esc(e.stack || e)}</pre>`); });
