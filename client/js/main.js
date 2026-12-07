// Khởi động PixelCon: tải dữ liệu, dựng thế giới, màn hình vào, kết nối realtime, vòng lặp game, định tuyến hành động.
import { REACTIONS } from '../shared/config.js';
import { buildWorld } from '../shared/world/layout.js';
import { createSchedule } from '../shared/schedule.js';
import { app, bus } from './core/store.js';
import { api } from './core/api.js';
import { net } from './core/net.js';
import { initInput } from './core/input.js';
import { $ } from './core/util.js';
import { loadSprites } from './render/sprites.js';
import { Renderer } from './render/renderer.js';
import { initSession, update, sendView, react } from './game/session.js';
import { modal } from './ui/modal.js';
import { toast, announce } from './ui/toast.js';
import { initHud, drawMini } from './ui/hud.js';
import { initChat, focusChat, toggleChat } from './ui/chat.js';
import { showJoin } from './ui/join.js';
import { openPalette } from './ui/palette.js';
import { openMap } from './ui/bigmap.js';
import { openStore, openGame, openLibrary } from './ui/store.js';
import { openEvents, openStage, initReminders } from './ui/events.js';
import { openForum } from './ui/forum.js';
import { openHelp, openMore } from './ui/help.js';

const loadBar = $('#loading .bar i'), loadMsg = $('#loadmsg');
const progress = (p, msg) => { loadBar.style.width = p + '%'; if (msg) loadMsg.textContent = msg; };

let renderer;

async function boot() {
  progress(10, 'Đang tải dữ liệu hội chợ…');
  const [meta, rows, events] = await Promise.all([api('/meta'), api('/booths'), api('/events'), loadSprites()]);
  app.meta = meta;
  app.clock.offset = meta.now - Date.now();
  progress(45, 'Đang dựng bản đồ…');
  app.world = buildWorld(meta.layout);
  app.schedule = createSchedule({ events, ...meta.schedule });
  for (const [slot, id, title, studio, color, sheet, idx, district] of rows) {
    const b = { slot, id, title, studio, color, icon: [sheet, idx], district };
    app.booths[slot] = b;
    app.boothById.set(id, b);
  }
  progress(70, 'Đang vẽ khu phố…');
  await new Promise(requestAnimationFrame);
  renderer = new Renderer($('#game'), app.world);
  renderer.warmup(app.world.spawn.x, app.world.spawn.y);
  progress(100, 'Sẵn sàng!');
  requestAnimationFrame(loop);
  setTimeout(() => $('#loading').classList.add('done'), 150);

  await showJoin();
  start();
}

function start() {
  initSession();
  initInput();
  initHud();
  initChat();
  initReminders();
  setupReacts();
  wireActions();
  bus.on('welcome', () => sendView(renderer.view.w, renderer.view.h));
  bus.on('toast', (t) => toast(t.text, t.kind));
  bus.on('announce', announce);
  bus.on('msg:E', (m) => {
    if (m.code === 'version') toast('PixelCon vừa cập nhật phiên bản mới.', 'warn', { action: { label: 'Tải lại', fn: () => location.reload() }, ms: 60000 });
    if (m.code === 'full') toast('Hội chợ đang đầy người, vui lòng thử lại sau ít phút.', 'error', { ms: 15000 });
  });
  addEventListener('resize', onResize);
  net.connect();
  api('/me').then((m) => { app.library.wishlist = new Set(m.wishlist); app.library.library = new Set(m.library); }).catch(() => {});
}

let resizeT;
function onResize() {
  renderer.resize();
  clearTimeout(resizeT);
  resizeT = setTimeout(() => sendView(renderer.view.w, renderer.view.h), 200);
}

function setupReacts() {
  const box = $('#reacts');
  REACTIONS.forEach((e, i) => {
    const b = document.createElement('button');
    b.textContent = e; b.title = `Thả cảm xúc (${i + 1})`;
    b.onclick = () => { react(i); box.classList.remove('on'); };
    box.append(b);
  });
}

// Tương tác theo vùng đang đứng.
function interact() {
  const z = app.zone;
  if (!z) { toast('Đi tới trước cửa booth, sân khấu hoặc cửa hàng để tương tác. Nhấn M để xem bản đồ.'); return; }
  switch (z.type) {
    case 'booth': { const b = app.booths[z.slot]; if (b) openGame(b.id); break; }
    case 'stage': openStage(z.stage); break;
    case 'store': openStore(); break;
    case 'forum': openForum(); break;
    case 'lounge': openForum({ cat: 'devlog' }); break;
    case 'info': openHelp(); break;
  }
}

const ACTIONS = {
  interact: () => (modal.isOpen ? null : interact()),
  map: () => modal.toggle('map', openMap),
  events: () => modal.toggle('events', () => openEvents()),
  store: () => modal.toggle('store', () => openStore()),
  forum: () => modal.toggle('forum', () => openForum()),
  library: () => modal.toggle('library', openLibrary),
  search: () => modal.toggle('search', () => openPalette()),
  help: () => modal.toggle('help', openHelp),
  more: () => modal.toggle('more', openMore),
  chat: () => (innerWidth <= 720 ? toggleChat() : focusChat()),
  reacts: () => $('#reacts').classList.toggle('on'),
  zoomIn: () => { renderer.zoomBy(1); onResize(); },
  zoomOut: () => { renderer.zoomBy(-1); onResize(); },
  escape: () => {
    if (modal.isOpen) modal.back();
    else if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    else $('#reacts').classList.remove('on');
  },
};

function wireActions() {
  bus.on('action', (a) => {
    if (a.startsWith('react:')) return react(+a.slice(6));
    ACTIONS[a]?.();
  });
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    e.preventDefault();
    bus.emit('action', el.dataset.action);
  });
}

let last = performance.now(), miniT = 0;
function loop(t) {
  const dt = Math.min(0.1, (t - last) / 1000);
  last = t;
  if (app.myId) update(dt);
  renderer.frame(t, dt);
  if (app.myId && t - miniT > 200) { miniT = t; drawMini(renderer.view); }
  requestAnimationFrame(loop);
}

boot().catch((e) => {
  console.error(e);
  progress(100, 'Không tải được PixelCon: ' + e.message + '. Hãy tải lại trang.');
  $('#loading .bar i').style.background = 'var(--bad)';
});
