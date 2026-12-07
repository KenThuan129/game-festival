// Diễn đàn: danh sách chủ đề theo chuyên mục, tìm kiếm, tạo chủ đề, trả lời, upvote.
import { LIMITS } from '../../shared/config.js';
import { app } from '../core/store.js';
import { api, post, qs } from '../core/api.js';
import { html, ago, debounce, esc } from '../core/util.js';
import { modal, mount } from './modal.js';
import { toast } from './toast.js';

export function openForum(preset = {}) {
  const f = { cat: '', sort: 'new', q: '', ...preset };
  modal.open('💬 Diễn đàn cộng đồng', (body, { signal }) => {
    const bar = document.createElement('div'); bar.className = 'toolbar';
    mount(bar, html`<div class="row"><input class="grow" type="search" placeholder="Tìm chủ đề…" aria-label="Tìm chủ đề"><select aria-label="Sắp xếp"><option value="new">Mới hoạt động</option><option value="top">Nhiều vote</option></select><button class="primary" data-new>＋ Chủ đề mới</button></div>
      <div class="chips"><button class="chip" data-v="">Tất cả</button>${app.meta.categories.map((c) => html`<button class="chip" data-v="${c.id}">${c.name}</button>`)}</div>`);
    const list = document.createElement('div'); list.className = 'stack';
    const more = document.createElement('div'); more.className = 'more';
    body.append(bar, list, more);
    let page = 1;
    const load = async (reset) => {
      if (reset) { page = 1; list.innerHTML = '<div class="skeleton" style="height:70px"></div>'.repeat(4); }
      try {
        const r = await api('/forum' + qs({ ...f, page }), { signal });
        if (reset) list.replaceChildren();
        for (const t of r.items) {
          const b = document.createElement('button'); b.className = 'thread';
          const cat = app.meta.categories.find((c) => c.id === t.cat);
          mount(b, html`<div class="votes">▲<br>${t.votes}</div><div class="grow"><div class="t"><b>${t.title}</b></div><div class="small">${cat?.name || ''} · ${t.author} · ${t.replyCount} trả lời · ${ago(t.lastAt)}</div></div>`);
          b.onclick = () => openThread(t.id);
          list.append(b);
        }
        if (!r.total) list.innerHTML = '<div class="empty">Chưa có chủ đề nào</div>';
        more.replaceChildren();
        if (r.page < r.pages) { const m = document.createElement('button'); m.className = 'btn'; m.textContent = 'Xem thêm'; m.onclick = () => { page++; load(false); }; more.append(m); }
      } catch (e) { if (e.name !== 'AbortError') list.innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
    };
    const chips = bar.querySelector('.chips');
    const sync = () => { for (const c of chips.children) c.classList.toggle('on', c.dataset.v === f.cat); };
    chips.onclick = (e) => { const b = e.target.closest('.chip'); if (!b) return; f.cat = b.dataset.v; sync(); load(true); };
    bar.querySelector('input').oninput = debounce((e) => { f.q = e.target.value.trim(); load(true); }, 250);
    bar.querySelector('select').onchange = (e) => { f.sort = e.target.value; load(true); };
    bar.querySelector('[data-new]').onclick = () => newThread(f.cat);
    sync(); load(true);
  }, { key: 'forum' });
}

function newThread(cat) {
  modal.push('Chủ đề mới', (body) => {
    mount(body, html`<form class="stack"><select name="cat">${app.meta.categories.map((c) => html`<option value="${c.id}" ${c.id === cat ? 'selected' : ''}>${c.name}</option>`)}</select>
      <input name="title" maxlength="${LIMITS.THREAD_TITLE}" placeholder="Tiêu đề" required autofocus><textarea name="body" maxlength="${LIMITS.THREAD_BODY}" placeholder="Nội dung" rows="8" required></textarea>
      <button class="primary">Đăng chủ đề</button></form>`);
    const form = body.querySelector('form');
    form.onsubmit = async (e) => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(form));
      try { const t = await post('/forum', d); toast('Đã đăng chủ đề', 'ok'); modal.back(); openThread(t.id); }
      catch (err) { toast(err.message, 'error'); }
    };
  });
}

export function openThread(id) {
  modal.push('Chủ đề', (body, { signal, setTitle }) => {
    const draw = (t) => {
      setTitle(t.title);
      mount(body, html`<div class="stack"><div class="small">${t.author} · ${ago(t.createdAt)}</div><div class="post">${t.body}</div>
        <div class="row"><button class="btn" data-vote ${t.voted ? 'disabled' : ''}>▲ ${t.votes}</button></div>
        <h3>${t.replies.length} trả lời</h3>${t.replies.map((r) => html`<div class="reply"><div class="small"><b>${r.author}</b> · ${ago(r.createdAt)}</div><div class="post">${r.body}</div></div>`)}
        <form class="stack"><textarea maxlength="${LIMITS.REPLY}" placeholder="Viết trả lời…" required></textarea><button class="primary">Gửi trả lời</button></form></div>`);
      body.querySelector('[data-vote]').onclick = async (e) => { try { const r = await post(`/forum/${id}/vote`); e.target.textContent = '▲ ' + r.votes; e.target.disabled = true; } catch (err) { toast(err.message, 'error'); } };
      const form = body.querySelector('form');
      form.onsubmit = async (e) => {
        e.preventDefault();
        try { draw(await post(`/forum/${id}/replies`, { body: form.querySelector('textarea').value })); body.scrollTop = body.scrollHeight; }
        catch (err) { toast(err.message, 'error'); }
      };
    };
    body.innerHTML = '<div class="skeleton" style="height:200px"></div>';
    api('/forum/' + id, { signal }).then(draw).catch((e) => { if (e.name !== 'AbortError') body.innerHTML = `<div class="empty">${esc(e.message)}</div>`; });
  });
}
