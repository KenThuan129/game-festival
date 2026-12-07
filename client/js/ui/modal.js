// Modal có ngăn xếp: mỗi màn hình là { title, render, size }. render(body, ctx) có thể trả về hàm dọn dẹp.
// ctx.signal huỷ các request đang chạy khi rời màn hình. Trên điện thoại modal thành sheet toàn màn hình.
import { $ } from '../core/util.js';
import { app, bus } from '../core/store.js';

const root = $('#modal'), sheet = $('#modal .sheet'), body = $('#modal .sheet-body');
const titleEl = $('#modaltitle'), backBtn = $('#modal .back'), closeBtn = $('#modal .close');
const stack = [];
let current = null; // { cleanup, ctrl }
let lastFocus = null;

function teardown() {
  if (!current) return;
  current.ctrl.abort();
  try { current.cleanup?.(); } catch (e) { console.error(e); }
  current = null;
}

function show() {
  teardown();
  const v = stack[stack.length - 1];
  titleEl.textContent = v.title;
  sheet.className = 'sheet' + (v.size ? ' ' + v.size : '');
  backBtn.hidden = stack.length < 2;
  body.replaceChildren();
  body.scrollTop = 0;
  const ctrl = new AbortController();
  const ctx = { signal: ctrl.signal, setTitle: (t) => { v.title = t; titleEl.textContent = t; } };
  let cleanup;
  try { cleanup = v.render(body, ctx); } catch (e) { console.error(e); body.textContent = 'Có lỗi khi hiển thị.'; }
  current = { cleanup: typeof cleanup === 'function' ? cleanup : null, ctrl };
}

export const modal = {
  get isOpen() { return !root.hidden; },
  get top() { return stack[stack.length - 1]?.key; },
  // Mở màn hình gốc mới (xoá ngăn xếp cũ). key giúp bật/tắt cùng một bảng bằng phím tắt.
  open(title, render, { size = '', key = '' } = {}) {
    if (root.hidden) lastFocus = document.activeElement;
    stack.length = 0;
    stack.push({ title, render, size, key });
    root.hidden = false;
    app.panelOpen = true;
    bus.emit('panel', key);
    show();
    requestAnimationFrame(() => (body.querySelector('[autofocus]') || closeBtn).focus({ preventScroll: true }));
  },
  push(title, render, { size } = {}) {
    if (root.hidden) return this.open(title, render, { size });
    stack.push({ title, render, size: size ?? stack[stack.length - 1].size, key: this.top });
    show();
  },
  back() { if (stack.length > 1) { stack.pop(); show(); } else this.close(); },
  close() {
    if (root.hidden) return;
    teardown();
    stack.length = 0;
    root.hidden = true;
    body.replaceChildren();
    app.panelOpen = false;
    bus.emit('panel', null);
    lastFocus?.focus?.({ preventScroll: true });
  },
  toggle(key, open) { if (this.isOpen && this.top === key) this.close(); else open(); },
};

closeBtn.addEventListener('click', () => modal.close());
backBtn.addEventListener('click', () => modal.back());
root.addEventListener('pointerdown', (e) => { if (e.target === root) modal.close(); });
// Giữ focus trong modal khi dùng Tab
root.addEventListener('keydown', (e) => {
  if (e.key !== 'Tab') return;
  const f = [...sheet.querySelectorAll('button, input, textarea, select, a[href], [tabindex]:not([tabindex="-1"])')].filter((x) => !x.disabled && x.offsetParent);
  if (!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
});

// Gắn HTML an toàn (từ html``) vào phần tử.
export function mount(el, h) { el.innerHTML = h.s ?? h; return el; }
