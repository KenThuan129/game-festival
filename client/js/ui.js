// Các bảng giao diện: Store, chi tiết game/booth, Thư viện, Diễn đàn, Hội trường, Demo.
import { api, esc, vnd, ago, me } from './api.js';
import { cover } from './sprites.js';
import { stageNow, KIND, clock } from './stage.js';
import { runDemo } from './minigames.js';
import { state } from './world.js';

const modal = document.getElementById('modal');
const body = document.getElementById('panelbody');
let cleanup = null, ticker = null, categories = [];

export function setCategories(c) { categories = c; }
export const isOpen = () => !modal.classList.contains('hidden');

export function close() {
  cleanup?.(); cleanup = null;
  clearInterval(ticker); ticker = null;
  modal.classList.add('hidden');
  state.frozen = false;
}
document.getElementById('close').onclick = close;
modal.addEventListener('mousedown', (e) => { if (e.target === modal) close(); });

function show(html) {
  cleanup?.(); cleanup = null;
  clearInterval(ticker); ticker = null;
  body.innerHTML = html;
  body.scrollTop = 0;
  modal.classList.remove('hidden');
  state.frozen = true;
  state.keys.clear();
}

export function toast(text) {
  const el = document.createElement('div');
  el.className = 'toast'; el.textContent = text;
  const box = document.getElementById('toasts');
  box.prepend(el);
  while (box.children.length > 5) box.lastChild.remove();
  setTimeout(() => el.remove(), 6000);
}

const priceHtml = (g) => g.price === 0 ? '<span class="price">Miễn phí</span>'
  : g.discount ? `<span class="price"><span class="disc">-${g.discount}%</span><span class="old">${vnd(g.price)}</span>${vnd(Math.round(g.price * (100 - g.discount) / 100 / 1000) * 1000)}</span>`
  : `<span class="price">${vnd(g.price)}</span>`;

const card = (g) => `
  <div class="card" data-game="${g.id}">
    <img class="cover" src="${cover(g)}" alt="">
    <div class="info">
      <div class="row"><b class="grow">${esc(g.title)}</b><span class="stars">★ ${g.rating}</span></div>
      <div class="small">${g.tags.map(esc).join(' · ')}</div>
      <div class="row" style="margin-top:6px"><span class="grow small">Booth ${g.slot + 1}${g.wished ? ' · ♥' : ''}${g.owned ? ' · Đã có' : ''}</span>${priceHtml(g)}</div>
    </div>
  </div>`;

function bindCards() {
  body.querySelectorAll('[data-game]').forEach((el) => { el.onclick = () => openGame(el.dataset.game); });
}

async function refreshGames() {
  state.games = await api('/games');
  return state.games;
}

// ---------- STORE ----------
export async function openStore(filter = { tag: null, q: '', sort: 'popular' }) {
  const games = await refreshGames();
  const tags = [...new Set(games.flatMap((g) => g.tags))];
  let list = games.filter((g) => (!filter.tag || g.tags.includes(filter.tag)) &&
    (!filter.q || (g.title + g.studio + g.tags.join()).toLowerCase().includes(filter.q.toLowerCase())));
  const finalPrice = (g) => g.price * (100 - g.discount) / 100;
  list.sort(filter.sort === 'rating' ? (a, b) => b.rating - a.rating
    : filter.sort === 'price' ? (a, b) => finalPrice(a) - finalPrice(b)
    : filter.sort === 'sale' ? (a, b) => b.discount - a.discount
    : (a, b) => (b.wishlists + b.owners * 2) - (a.wishlists + a.owners * 2) || b.rating - a.rating);
  const hero = [...games].sort((a, b) => b.rating - a.rating)[0];
  show(`
    <h1>🛒 PixelCon Store</h1>
    <div class="hero">
      <img class="cover" src="${cover(hero)}" data-game="${hero.id}" style="cursor:pointer;border-radius:6px">
      <div>
        <div class="chip">NỔI BẬT TUẦN NÀY</div>
        <h2>${esc(hero.title)}</h2>
        <p class="muted">${esc(hero.short)}</p>
        <div class="row">${priceHtml(hero)}<button class="primary" data-game="${hero.id}">Xem ngay</button></div>
      </div>
    </div>
    <div class="storehead">
      <input id="q" class="grow" placeholder="Tìm game, studio, thể loại…" value="${esc(filter.q)}">
      <select id="sort">
        ${[['popular', 'Phổ biến'], ['rating', 'Đánh giá cao'], ['sale', 'Giảm giá nhiều'], ['price', 'Giá thấp']]
          .map(([v, l]) => `<option value="${v}" ${filter.sort === v ? 'selected' : ''}>${l}</option>`).join('')}
      </select>
    </div>
    <div style="margin-bottom:12px">
      <button class="chip ${!filter.tag ? 'on' : ''}" data-tag="">Tất cả</button>
      ${tags.map((t) => `<button class="chip ${filter.tag === t ? 'on' : ''}" data-tag="${esc(t)}">${esc(t)}</button>`).join('')}
    </div>
    <div class="cards">${list.map(card).join('') || '<p class="muted">Không có game phù hợp.</p>'}</div>`);
  bindCards();
  body.querySelectorAll('[data-tag]').forEach((b) => { b.onclick = () => openStore({ ...filter, tag: b.dataset.tag || null }); });
  const q = body.querySelector('#q');
  q.onkeydown = (e) => { if (e.key === 'Enter') openStore({ ...filter, q: q.value }); };
  body.querySelector('#sort').onchange = (e) => openStore({ ...filter, sort: e.target.value });
}

// ---------- CHI TIẾT GAME / BOOTH ----------
export async function openGame(id, fromBooth = false) {
  const g = await api('/games/' + id);
  show(`
    ${fromBooth ? `<div class="chip">📍 BOOTH ${g.slot + 1} · ${esc(g.studio)}</div>` : '<button class="btn" id="back">← Store</button>'}
    <h1 style="margin-top:8px">${esc(g.title)}</h1>
    <div class="detail">
      <div>
        <img class="cover" src="${cover(g)}" style="border-radius:6px">
        <p>${esc(g.short)}</p>
        <div>${g.tags.map((t) => `<span class="chip">${esc(t)}</span>`).join('')}</div>
        <div class="box" style="margin-top:12px">
          <h3>💬 Lời nhắn từ đội ngũ phát triển</h3>
          <p>“${esc(g.devNote)}”</p>
          <div class="small">Đội ngũ: ${g.devs.map(esc).join(', ')}</div>
        </div>
        <div class="box">
          <h3>Đánh giá (${g.reviewCount})</h3>
          <form id="rv" class="stack">
            <div class="row"><select id="stars">${[5, 4, 3, 2, 1].map((s) => `<option value="${s}">${'★'.repeat(s)}</option>`).join('')}</select>
            <input id="rvtext" class="grow" maxlength="500" placeholder="Bạn nghĩ gì về game này?"><button class="btn">Gửi</button></div>
          </form>
          ${g.reviews.map((r) => `<div class="review"><span class="stars">${'★'.repeat(r.stars)}</span> <b>${esc(r.author)}</b> <span class="small">${ago(r.createdAt)}</span><div>${esc(r.text)}</div></div>`).join('') || '<p class="small">Chưa có đánh giá. Hãy là người đầu tiên!</p>'}
        </div>
      </div>
      <div>
        <div class="box">
          <div class="row"><span class="grow">${priceHtml(g)}</span><span class="stars">★ ${g.rating}</span></div>
          <div class="row" style="margin-top:10px">
            <button class="primary grow" id="own">${g.owned ? '✓ Đã có trong thư viện' : g.price === 0 ? 'Nhận miễn phí' : 'Mua (demo)'}</button>
            <button class="btn" id="wish">${g.wished ? '♥ Đã wishlist' : '♡ Wishlist'}</button>
          </div>
          <button class="btn" id="play" style="width:100%;margin-top:8px">🎮 Chơi thử demo (30 giây)</button>
          <div class="small" style="margin-top:8px">Studio: ${esc(g.studio)} (${esc(g.country)}) · ${esc(g.players)}<br>Phát hành: ${esc(g.release)} · ♥ ${g.wishlists} wishlist · ${g.owners} người sở hữu</div>
        </div>
        <div class="box">
          <h3>🏆 Bảng xếp hạng demo</h3>
          <ol class="lb">${g.leaderboard.map((e) => `<li>${esc(e.name)} · <b>${e.score}</b></li>`).join('') || '<li class="small">Chưa ai chơi. Lập kỷ lục đầu tiên nào!</li>'}</ol>
        </div>
      </div>
    </div>`);
  body.querySelector('#back')?.addEventListener('click', () => openStore());
  body.querySelector('#own').onclick = async () => { if (!g.owned) { await api(`/games/${id}/library`, 'POST'); openGame(id, fromBooth); } };
  body.querySelector('#wish').onclick = async () => { await api(`/games/${id}/wishlist`, 'POST'); openGame(id, fromBooth); };
  body.querySelector('#play').onclick = () => openDemo(g, fromBooth);
  body.querySelector('#rv').onsubmit = async (e) => {
    e.preventDefault();
    try { await api(`/games/${id}/reviews`, 'POST', { text: body.querySelector('#rvtext').value, stars: body.querySelector('#stars').value }); openGame(id, fromBooth); }
    catch (err) { toast(err.message); }
  };
}

function openDemo(g, fromBooth) {
  show(`
    <button class="btn" id="back">← ${esc(g.title)}</button>
    <div class="mg">
      <h1>🎮 Demo: ${esc(g.title)}</h1>
      <div class="muted">${{ catch: '←/→ hứng xu và đá quý, tránh biển cảnh báo', dodge: 'WASD/↑↓←→ né thùng rơi, sống càng lâu càng nhiều điểm', snake: 'WASD/↑↓←→ điều khiển, ăn đá quý, đừng cắn đuôi' }[g.demo]}</div>
      <canvas id="mg" style="width:576px;height:432px"></canvas>
      <div id="mgres" class="row"></div>
    </div>`);
  const stop = runDemo(body.querySelector('#mg'), g, async (score) => {
    const r = await api(`/games/${g.id}/score`, 'POST', { score });
    body.querySelector('#mgres').innerHTML = `<b>${score} điểm · hạng ${r.rank || '-'}</b>
      <button class="primary" id="again">Chơi lại</button><button class="btn" id="tolb">Xem bảng xếp hạng</button>`;
    body.querySelector('#again').onclick = () => openDemo(g, fromBooth);
    body.querySelector('#tolb').onclick = () => openGame(g.id, fromBooth);
  });
  cleanup = stop;
  body.querySelector('#back').onclick = () => openGame(g.id, fromBooth);
}

// ---------- THƯ VIỆN ----------
export async function openLibrary() {
  const games = await refreshGames();
  const owned = games.filter((g) => g.owned), wished = games.filter((g) => g.wished);
  show(`
    <h1>📚 Thư viện của ${esc(me.name)}</h1>
    <h2>Đã sở hữu (${owned.length})</h2>
    <div class="cards">${owned.map(card).join('') || '<p class="muted">Chưa có game nào. Ghé Store hoặc các booth nhé!</p>'}</div>
    <h2 style="margin-top:18px">Wishlist (${wished.length})</h2>
    <div class="cards">${wished.map(card).join('') || '<p class="muted">Wishlist trống.</p>'}</div>`);
  bindCards();
}

// ---------- DIỄN ĐÀN ----------
export async function openForum(cat = null) {
  const threads = await api('/forum');
  const list = threads.filter((t) => !cat || t.cat === cat);
  const catName = (id) => categories.find((c) => c.id === id)?.name || id;
  show(`
    <h1>💬 Diễn đàn PixelCon</h1>
    <div class="forum">
      <div class="cats">
        <button class="btn ${!cat ? 'on' : ''}" data-cat="">Tất cả</button>
        ${categories.map((c) => `<button class="btn ${cat === c.id ? 'on' : ''}" data-cat="${c.id}">${esc(c.name)}</button>`).join('')}
        <button class="primary" id="new" style="width:100%;margin-top:10px">+ Chủ đề mới</button>
      </div>
      <div>${list.map((t) => `
        <div class="thread" data-thread="${t.id}">
          <div class="votes">▲<br>${t.votes}</div>
          <div class="grow"><b>${esc(t.title)}</b>
            <div class="small">${esc(catName(t.cat))} · ${esc(t.author)} · ${ago(t.createdAt)} · ${t.replyCount} trả lời</div></div>
        </div>`).join('') || '<p class="muted">Chưa có chủ đề nào.</p>'}</div>
    </div>`);
  body.querySelectorAll('[data-cat]').forEach((b) => { b.onclick = () => openForum(b.dataset.cat || null); });
  body.querySelectorAll('[data-thread]').forEach((b) => { b.onclick = () => openThread(b.dataset.thread); });
  body.querySelector('#new').onclick = () => newThread(cat);
}

async function openThread(id) {
  const t = await api('/forum/' + id);
  show(`
    <button class="btn" id="back">← Diễn đàn</button>
    <h1 style="margin-top:8px">${esc(t.title)}</h1>
    <div class="post"><div class="small">${esc(t.author)} · ${ago(t.createdAt)}</div>${esc(t.body)}</div>
    <button class="btn" id="vote">▲ Upvote (${t.votes})</button>
    <h2 style="margin-top:14px">${t.replies.length} trả lời</h2>
    ${t.replies.map((r) => `<div class="post"><div class="small">${esc(r.author)} · ${ago(r.createdAt)}</div>${esc(r.body)}</div>`).join('')}
    <form id="reply" class="stack"><textarea id="rtext" rows="3" maxlength="2000" placeholder="Viết trả lời…"></textarea><button class="primary">Gửi trả lời</button></form>`);
  body.querySelector('#back').onclick = () => openForum();
  body.querySelector('#vote').onclick = async () => { await api(`/forum/${id}/vote`, 'POST'); openThread(id); };
  body.querySelector('#reply').onsubmit = async (e) => {
    e.preventDefault();
    try { await api(`/forum/${id}/replies`, 'POST', { body: body.querySelector('#rtext').value }); openThread(id); }
    catch (err) { toast(err.message); }
  };
}

function newThread(cat) {
  show(`
    <button class="btn" id="back">← Diễn đàn</button>
    <h1 style="margin-top:8px">Chủ đề mới</h1>
    <form id="nt" class="stack">
      <select id="ncat">${categories.map((c) => `<option value="${c.id}" ${cat === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
      <input id="ntitle" maxlength="120" placeholder="Tiêu đề">
      <textarea id="nbody" rows="8" maxlength="4000" placeholder="Nội dung…"></textarea>
      <button class="primary">Đăng</button>
    </form>`);
  body.querySelector('#back').onclick = () => openForum(cat);
  body.querySelector('#nt').onsubmit = async (e) => {
    e.preventDefault();
    try {
      const t = await api('/forum', 'POST', { cat: body.querySelector('#ncat').value, title: body.querySelector('#ntitle').value, body: body.querySelector('#nbody').value });
      openThread(t.id);
    } catch (err) { toast(err.message); }
  };
}

// ---------- HỘI TRƯỜNG ----------
const REACTS = ['👏', '🔥', '❤️', '😂', '🎉', '😮'];
let sendReact = () => {};
export function setReactSender(fn) { sendReact = fn; }

export function openHall() {
  show(`
    <h1>🎤 Hội trường chính · Sân khấu trực tiếp</h1>
    <div class="stagebox" id="stagebox"></div>
    <div class="row reacts" style="margin:10px 0">${REACTS.map((e, i) => `<button data-e="${e}" title="Phím ${i + 1}">${e}</button>`).join('')}
      <span class="small grow">Reaction hiện cho mọi người trong hội trường</span></div>
    <div class="detail">
      <div class="box"><h3>Lịch sân khấu (lặp lại)</h3><ol class="sched" id="sched"></ol></div>
      <div class="box"><h3>📣 Thông báo gần đây</h3><div id="anns" class="small">Đang tải…</div></div>
    </div>`);
  body.querySelectorAll('[data-e]').forEach((b) => { b.onclick = () => sendReact(b.dataset.e); });
  api('/announcements').then((a) => {
    const el = body.querySelector('#anns');
    if (el) el.innerHTML = a.map((x) => `<div>• ${esc(x.text)} <span class="muted">(${ago(x.createdAt)})</span></div>`).join('') || 'Chưa có thông báo.';
  });
  let lastKey = '';
  const tick = () => {
    const s = stageNow();
    if (!s) return;
    const key = s.i + '|' + s.headline + '|' + s.revealed;
    const bar = body.querySelector('#stagebar');
    if (bar) bar.style.width = (s.progress * 100) + '%';
    const rem = body.querySelector('#remain');
    if (rem) rem.textContent = Math.ceil(s.remain) + 's';
    if (key === lastKey) return;
    lastKey = key;
    const box = body.querySelector('#stagebox');
    const gameTitle = (id) => state.games.find((g) => g.id === id)?.title || id;
    let inner;
    if (s.seg.type === 'awards') {
      inner = `<div class="slide">🏆 ${esc(s.category.name)}</div>
        <div class="nominees">${s.category.nominees.map((id) => {
          const g = state.games.find((x) => x.id === id);
          const cls = s.revealed ? (id === s.category.winner ? 'win' : 'lose') : '';
          return `<div class="nominee ${cls}">${g ? `<img class="cover" src="${cover(g)}">` : ''}<b>${esc(gameTitle(id))}</b></div>`;
        }).join('')}</div>
        <div class="muted">${s.revealed ? '🎉 Xin chúc mừng ' + esc(gameTitle(s.category.winner)) + '!' : 'Và người chiến thắng là…'}</div>`;
    } else {
      inner = `<div class="slide">${esc(s.slide)}</div>`;
    }
    box.innerHTML = `<div class="kind">● LIVE · ${KIND[s.seg.type]}</div>
      <h2>${esc(s.seg.title)}</h2><div class="muted">${esc(s.seg.speaker)}</div>
      ${inner}
      <div class="row"><div class="bar grow"><i id="stagebar" style="width:${s.progress * 100}%"></i></div><span class="small" id="remain"></span></div>`;
    const sched = body.querySelector('#sched');
    sched.innerHTML = clock.stage.map((seg, i) => `<li class="${i === s.i ? 'now' : ''}">${i === s.i ? '▶ ' : ''}[${KIND[seg.type]}] ${esc(seg.title)} <span class="muted">· ${Math.round(seg.duration / 60 * 10) / 10} phút</span></li>`).join('');
  };
  tick();
  ticker = setInterval(tick, 250);
}

export function hallFloat(e) {
  const box = document.getElementById('stagebox');
  if (!box || !isOpen()) return;
  const el = document.createElement('div');
  el.className = 'floaty'; el.textContent = e;
  el.style.left = (10 + Math.random() * 80) + '%';
  box.appendChild(el);
  setTimeout(() => el.remove(), 2300);
}

export { REACTS };
