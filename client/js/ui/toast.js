// Thông báo nổi góc màn hình, tối đa 4 cái, có nút hành động tuỳ chọn.
import { $ } from '../core/util.js';

const box = $('#toasts');
const MAX = 4;

export function toast(text, kind = '', { action, ms = 4200 } = {}) {
  const el = document.createElement('div');
  el.className = 'toast ' + (kind || '');
  const span = document.createElement('span');
  span.textContent = text;
  el.append(span);
  if (action) {
    const b = document.createElement('button');
    b.className = 'btn'; b.textContent = action.label;
    b.onclick = () => { action.fn(); dismiss(); };
    el.append(b);
  }
  box.append(el);
  while (box.children.length > MAX) box.firstElementChild.remove();
  let gone = false;
  function dismiss() {
    if (gone) return; gone = true;
    el.classList.add('out');
    setTimeout(() => el.remove(), 250);
  }
  setTimeout(dismiss, action ? ms * 2 : ms);
  return dismiss;
}

let annTimer;
export function announce(text) {
  const el = $('#announce');
  el.textContent = '📢 ' + text;
  el.hidden = false;
  clearTimeout(annTimer);
  annTimer = setTimeout(() => (el.hidden = true), 9000);
}
