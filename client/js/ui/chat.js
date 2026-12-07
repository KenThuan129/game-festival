// Chat 2 kênh: Gần đây (theo khoảng cách) và Toàn server (giới hạn tốc độ ở server).
import { LIMITS } from '../../shared/config.js';
import { bus } from '../core/store.js';
import { $, $$ } from '../core/util.js';
import { chat as sendChat } from '../game/session.js';

const MAX_LINES = 80;
let channel = 'near';

function line(name, text, cls = '') {
  const log = $('#chatlog');
  const el = document.createElement('div');
  el.className = 'm ' + cls;
  if (name) { const b = document.createElement('b'); b.textContent = name + ': '; el.append(b); }
  el.append(document.createTextNode(text));
  const atBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 30;
  log.append(el);
  while (log.children.length > MAX_LINES) log.firstElementChild.remove();
  if (atBottom) log.scrollTop = log.scrollHeight;
}
export const sysLine = (text) => line('', text, 'sys');

export function initChat() {
  const box = $('#chat'), input = $('#chatinput');
  if (innerWidth <= 720) box.classList.add('collapsed');
  for (const b of $$('#chat .tabs [data-ch]')) b.addEventListener('click', () => {
    channel = b.dataset.ch;
    for (const x of $$('#chat .tabs [data-ch]')) x.setAttribute('aria-selected', String(x === b));
    input.placeholder = channel === 'global' ? 'Gửi tới toàn server (6 giây/lần)…' : 'Chat với người gần bạn…';
  });
  $('#chat .collapse').addEventListener('click', () => box.classList.toggle('collapsed'));
  $('#chatform').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = input.value.trim().slice(0, LIMITS.CHAT);
    if (text) sendChat(text, channel);
    input.value = '';
    input.blur();
  });
  input.addEventListener('keydown', (e) => { if (e.key === 'Escape') input.blur(); e.stopPropagation(); });
  bus.on('chat', (m) => line(m.name, m.text, m.ch === 'global' ? 'g' : ''));
  sysLine('Chào mừng tới PixelCon! Nhấn Enter để chat, M mở bản đồ, Ctrl+K để tìm.');
}

export function focusChat() {
  const box = $('#chat');
  box.classList.remove('collapsed');
  $('#chatinput').focus();
}
export function toggleChat() {
  const box = $('#chat');
  if (box.classList.contains('collapsed')) focusChat(); else box.classList.add('collapsed');
}
