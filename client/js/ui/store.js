// Pixel Mall: danh sách game phân trang + cuộn vô hạn, lọc theo khu/thể loại, chi tiết game, thư viện.
import { DISTRICTS, districtById } from '../../shared/districts.js';
import { LIMITS } from '../../shared/config.js';
import { app } from '../core/store.js';
import { api, post, qs } from '../core/api.js';
import { html, raw, vnd, debounce, ago, esc } from '../core/util.js';
import { cover } from '../render/sprites.js';
import { modal, mount } from './modal.js';
import { toast } from './toast.js';
import { navButtons, boothTo } from './nav.js';
import { playDemo, DEMO_NAMES } from './minigames.js';

const SORTS = [['popular', 'Phổ biến'], ['rating', 'Đánh giá'], ['sale', 'Giảm giá'], ['price', 'Giá thấp'], ['new', 'Mới nhất'], ['name', 'Tên A-Z']];

const priceHtml = (g) => g.price === 0 ? html`<span class="price">Miễn phí</span>`
  : g.discount ? html`<span class="price"><span class="off">-${g.discount}%</span><s>${vnd(g.price)}</s>${vnd(g.final)}</span>` : html`<span class="price">${vnd(g.final)}</span>`;

function cardEl(g) {
  const b = document.createElement('button');
  b.className = 'card';
  mount(b, html`<img alt="" loading="lazy" src="${cover(g)}"><div class="info"><div class="t ellipsis">${g.title}</div>
    <div class="small ellipsis">${g.studio} · ⭐ ${g.rating}</div><div class="row">${priceHtml(g)}${g.owned ? raw('<span class="badge">ĐÃ CÓ</span>') : ''}</div></div>`);
  b.onclick = () => openGame(g.id, true);
  return b;
}

// Lưới có cuộn vô hạn dùng chung cho store và thư viện.
function pagedGrid(body, signal, params) {
  const grid = document.createElement('div'); grid.className = 'grid';
  const foot = document.createElement('div'); foot.className = 'more';
  body.append(grid, foot);
  let page = 0, pages = 1, loading = false, gen = 0;
  const load = async () => {
    if (loading || page >= pages) return;
    loading = true;
    const my = gen;
    const sk = Array.from({ length: page ? 4 : 8 }, () => { const d = document.createElement('div'); d.className = 'card sk skeleton'; grid.append(d); return d; });
    try {
      const r = await api('/games' + qs({ ...params(), page: page + 1, limit: LIMITS.PAGE_SIZE }), { signal });
      if (my !== gen) return;
      page = r.page; pages = r.pages;
      sk.forEach((s) => s.remove());
      for (const g of r.items) grid.append(cardEl(g));
      foot.textContent = r.total ? `${Math.min(r.total, page * LIMITS.PAGE_SIZE)} / ${r.total} game` : '';
      if (!r.total) grid.innerHTML = '<div class="empty">Không có game nào khớp bộ lọc</div>';
    } catch (e) { sk.forEach((s) => s.remove()); if (e.name !== 'AbortError') foot.textContent = e.message; }
    finally { loading = false; }
  };
  const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) load(); }, { root: body, rootMargin: '400px' });
  io.observe(foot);
  signal.addEventListener('abort', () => io.disconnect());
  return { reset() { gen++; page = 0; pages = 1; loading = false; grid.replaceChildren(); load(); } };
}

export function openStore(preset = {}) {
  const f = { q: '', sort: 'popular', district: '', tag: '', ...preset };
  modal.open('🛒 Pixel Mall', (body, { signal }) => {
    const bar = document.createElement('div'); bar.className = 'toolbar';
    mount(bar, html`<div class="row"><input class="grow" type="search" placeholder="Tìm game, studio, thể loại…" value="${f.q}" aria-label="Tìm game">
      <select aria-label="Sắp xếp">${SORTS.map(([v, n]) => html`<option value="${v}" ${raw(v === f.sort ? 'selected' : '')}>${n}</option>`)}</select></div>
      <div class="chips" data-k="district"><button class="chip" data-v="">Tất cả khu</button>${DISTRICTS.map((d) => html`<button class="chip" data-v="${d.id}"><span class="dot" style="background:${d.color}"></span>${d.short}</button>`)}</div>
      <div class="chips" data-k="tag"><button class="chip" data-v="">Mọi thể loại</button>${app.meta.tags.map((t) => html`<button class="chip" data-v="${t}">${t}</button>`)}</div>`);
    body.append(bar);
    const grid = pagedGrid(body, signal, () => f);
    const sync = () => { for (const c of bar.querySelectorAll('.chips')) for (const b of c.children) b.classList.toggle('on', b.dataset.v === f[c.dataset.k]); };
    bar.querySelector('input').addEventListener('input', debounce((e) => { f.q = e.target.value.trim(); grid.reset(); }, 250));
    bar.querySelector('select').onchange = (e) => { f.sort = e.target.value; grid.reset(); };
    for (const c of bar.querySelectorAll('.chips')) c.addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (!b) return; f[c.dataset.k] = b.dataset.v; sync(); grid.reset(); });
    sync(); grid.reset();
  }, { key: 'store' });
}

export function openLibrary() {
  modal.open('📚 Thư viện của bạn', (body, { signal }) => {
    let which = 'owned';
    const tabs = document.createElement('div'); tabs.className = 'tabs-row';
    tabs.innerHTML = '<button data-v="owned" class="on">Đã sở hữu</button><button data-v="wished">Danh sách mong muốn</button>';
    body.append(tabs);
    const grid = pagedGrid(body, signal, () => ({ library: which, sort: 'name' }));
    tabs.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; which = b.dataset.v; for (const x of tabs.children) x.classList.toggle('on', x === b); grid.reset(); };
    grid.reset();
  }, { key: 'library' });
}

export function openGame(id, push = false) {
  const render = (body, { signal, setTitle }) => {
    body.innerHTML = '<div class="skeleton" style="height:320px"></div>';
    api('/games/' + encodeURIComponent(id), { signal }).then((g) => { setTitle(g.title); renderGame(body, g, signal); })
      .catch((e) => { if (e.name !== 'AbortError') body.innerHTML = `<div class="empty">${esc(e.message)}</div>`; });
  };
  if (push && modal.isOpen) modal.push('Đang tải…', render); else modal.open('Đang tải…', render, { key: 'game' });
}

function renderGame(body, g, signal) {
  const d = districtById(g.district);
  mount(body, html`<div class="detail"><div class="stack">
      <img class="hero" alt="" src="${cover(g)}">
      <div class="row">${g.tags.map((t) => html`<span class="chip">${t}</span>`)}<span class="chip"><span class="dot" style="background:${d.color}"></span>${d.name}</span></div>
      <p>${g.short || ''}</p>
      ${g.devNote ? html`<div class="box"><h3>💬 Lời nhà phát triển</h3><p>${g.devNote}</p>${g.devs ? html`<p class="small">${g.devs.join(' · ')}</p>` : ''}</div>` : ''}
      <div class="box"><h3>⭐ Đánh giá (${g.reviewCount})</h3>
        <form class="stack" data-review><div class="stars" role="radiogroup" aria-label="Số sao">${[1, 2, 3, 4, 5].map((n) => html`<button type="button" data-n="${n}" class="${n <= 5 ? 'on' : ''}">★</button>`)}</div>
        <textarea maxlength="${LIMITS.REVIEW}" placeholder="Bạn thấy game thế nào?" required></textarea><button class="btn">Gửi đánh giá</button></form>
        <div data-reviews>${g.reviews.length ? g.reviews.map((r) => html`<div class="review"><b>${r.author}</b> ${'★'.repeat(r.stars)} <span class="small">${ago(r.createdAt)}</span><div>${r.text}</div></div>`) : raw('<p class="muted">Chưa có đánh giá, hãy là người đầu tiên!</p>')}</div>
      </div></div>
    <aside>
      <div class="box stack"><div class="small">${g.studio} · ${g.country || ''} · ${g.players || ''}</div>
        <div class="row">${priceHtml(g)}<span class="small">⭐ ${g.rating} · ${g.owners} người sở hữu</span></div>
        <button class="primary big" data-act="own">${g.owned ? '✓ Đã có trong thư viện' : g.price === 0 ? 'Nhận miễn phí' : 'Thêm vào thư viện'}</button>
        <button class="btn" data-act="wish">${g.wished ? '♥ Đã thêm mong muốn' : '♡ Thêm vào mong muốn'}</button>
        <p class="small">Đây là bản demo hội chợ, không thanh toán thật.</p></div>
      <div class="box stack"><h3>📍 Booth tại hội chợ</h3><p class="small">${d.name}${g.release ? ` · Phát hành ${g.release}` : ''}</p><div data-nav></div></div>
      ${g.demo ? html`<div class="box stack"><h3>🎮 Chơi thử: ${DEMO_NAMES[g.demo]}</h3><div class="mg"><canvas class="px"></canvas>
        <div class="pad"><button class="btn" data-k="ArrowLeft">◀</button><button class="btn" data-k="ArrowUp">▲</button><button class="btn" data-k="ArrowDown">▼</button><button class="btn" data-k="ArrowRight">▶</button></div>
        <button class="primary" data-act="play">▶ Chơi 30 giây</button></div>
        <h3>🏆 Bảng xếp hạng</h3><ol class="lb" data-lb></ol></div>` : ''}
    </aside></div>`);

  if (g.slot != null) body.querySelector('[data-nav]').append(navButtons(boothTo(g.slot), g.title));
  const lb = body.querySelector('[data-lb]');
  const drawLb = (rows) => { if (lb) lb.innerHTML = rows.length ? rows.map((r) => `<li>${esc(r.name)} · <b>${r.score}</b></li>`).join('') : '<li class="muted">Chưa có ai chơi</li>'; };
  drawLb(g.leaderboard);

  body.querySelector('[data-act="own"]').onclick = async (e) => {
    if (g.owned) return;
    try { const c = await post(`/games/${g.id}/library`); g.owned = c.owned; e.target.textContent = '✓ Đã có trong thư viện'; toast(`Đã thêm ${g.title} vào thư viện`, 'ok'); }
    catch (err) { toast(err.message, 'error'); }
  };
  body.querySelector('[data-act="wish"]').onclick = async (e) => {
    try { const c = await post(`/games/${g.id}/wishlist`); g.wished = c.wished; e.target.textContent = c.wished ? '♥ Đã thêm mong muốn' : '♡ Thêm vào mong muốn'; }
    catch (err) { toast(err.message, 'error'); }
  };
  let stars = 5;
  const form = body.querySelector('[data-review]');
  form.querySelector('.stars').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; stars = +b.dataset.n; for (const x of form.querySelectorAll('.stars button')) x.classList.toggle('on', +x.dataset.n <= stars); };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const text = form.querySelector('textarea').value.trim();
    if (!text) return;
    try {
      await post(`/games/${g.id}/reviews`, { text, stars });
      const el = document.createElement('div'); el.className = 'review';
      mount(el, html`<b>${app.me.name}</b> ${'★'.repeat(stars)} <span class="small">vừa xong</span><div>${text}</div>`);
      body.querySelector('[data-reviews]').prepend(el);
      form.reset(); toast('Cảm ơn bạn đã đánh giá!', 'ok');
    } catch (err) { toast(err.message, 'error'); }
  };

  const playBtn = body.querySelector('[data-act="play"]');
  if (playBtn) {
    let game = null;
    const cv = body.querySelector('.mg canvas');
    for (const b of body.querySelectorAll('.pad button')) b.onpointerdown = () => game?.press(b.dataset.k);
    playBtn.onclick = () => {
      playBtn.disabled = true; playBtn.textContent = 'Đang chơi…';
      game?.stop();
      game = playDemo(cv, g.demo, g.color, async (score) => {
        playBtn.disabled = false; playBtn.textContent = `Điểm ${score} · Chơi lại`;
        try { const r = await post(`/games/${g.id}/score`, { score }); drawLb(r.leaderboard); if (r.rank) toast(`Bạn xếp hạng ${r.rank} với ${score} điểm`, 'ok'); }
        catch (err) { toast(err.message, 'error'); }
      });
    };
    signal.addEventListener('abort', () => game?.stop());
  }
}
