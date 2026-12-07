// Đầu vào: bàn phím + cần điều khiển cảm ứng. Trả về vector di chuyển và phát các hành động.
import { app, bus } from './store.js';
import { $ } from './util.js';

const keys = new Set();
const joy = { active: false, id: null, ox: 0, oy: 0, dx: 0, dy: 0 };

const typing = () => ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);

// Phím tắt toàn cục: phím -> tên hành động
const SHORTCUTS = {
  KeyE: 'interact', Enter: 'chat', KeyM: 'map', KeyJ: 'events', KeyB: 'store', KeyF: 'forum', KeyL: 'library',
  Slash: 'search', Equal: 'zoomIn', NumpadAdd: 'zoomIn', Minus: 'zoomOut', NumpadSubtract: 'zoomOut', KeyH: 'help',
};

const PANEL_KEYS = new Set(['map', 'events', 'store', 'forum', 'library', 'help', 'search']);

export function initInput() {
  addEventListener('keydown', (e) => {
    if (e.defaultPrevented) return; // đã được ô nhập/bảng xử lý
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyK') { e.preventDefault(); bus.emit('action', 'search'); return; }
    if (e.key === 'Escape') { bus.emit('action', 'escape'); return; }
    if (typing()) return;
    if (app.panelOpen) {
      // khi đang mở bảng: chỉ cho phép phím tắt chuyển/đóng bảng
      const act = SHORTCUTS[e.code];
      if (act && PANEL_KEYS.has(act) && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); bus.emit('action', act); }
      return;
    }
    if (/^Digit[1-6]$/.test(e.code)) { bus.emit('action', 'react:' + (+e.code.slice(5) - 1)); return; }
    const act = SHORTCUTS[e.code];
    if (act && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); bus.emit('action', act); return; }
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  bus.on('panel', () => keys.clear());

  // Cần điều khiển ảo cho màn hình cảm ứng
  const pad = $('#joystick'), knob = $('#joystick .knob');
  const area = $('#touchzone');
  if (!area) return;
  const R = 46;
  area.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || joy.active) return;
    joy.active = true; joy.id = e.pointerId; joy.ox = e.clientX; joy.oy = e.clientY; joy.dx = joy.dy = 0;
    pad.style.left = e.clientX + 'px'; pad.style.top = e.clientY + 'px';
    pad.classList.add('on');
    area.setPointerCapture(e.pointerId);
  });
  area.addEventListener('pointermove', (e) => {
    if (!joy.active || e.pointerId !== joy.id) return;
    let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy;
    const d = Math.hypot(dx, dy);
    if (d > R) { dx = (dx / d) * R; dy = (dy / d) * R; }
    joy.dx = dx / R; joy.dy = dy / R;
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
  });
  const end = (e) => {
    if (e.pointerId !== joy.id) return;
    joy.active = false; joy.dx = joy.dy = 0;
    knob.style.transform = '';
    pad.classList.remove('on');
  };
  area.addEventListener('pointerup', end);
  area.addEventListener('pointercancel', end);
}

// Vector di chuyển chuẩn hoá + cờ chạy nhanh.
export function moveVector() {
  if (app.panelOpen || typing()) return { x: 0, y: 0, sprint: false };
  if (joy.active && (joy.dx || joy.dy)) {
    const m = Math.hypot(joy.dx, joy.dy);
    if (m < 0.15) return { x: 0, y: 0, sprint: false };
    return { x: joy.dx / m, y: joy.dy / m, sprint: m > 0.92 };
  }
  let x = 0, y = 0;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) x -= 1;
  if (keys.has('ArrowRight') || keys.has('KeyD')) x += 1;
  if (keys.has('ArrowUp') || keys.has('KeyW')) y -= 1;
  if (keys.has('ArrowDown') || keys.has('KeyS')) y += 1;
  const m = Math.hypot(x, y);
  return m ? { x: x / m, y: y / m, sprint: keys.has('ShiftLeft') || keys.has('ShiftRight') } : { x: 0, y: 0, sprint: false };
}
