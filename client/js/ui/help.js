// Hướng dẫn điều khiển và menu "Thêm" cho điện thoại.
import { html } from '../core/util.js';
import { bus } from '../core/store.js';
import { modal, mount } from './modal.js';

export function openHelp() {
  modal.open('❓ Hướng dẫn', (body) => {
    mount(body, html`<div class="helpgrid">
      <div class="box"><h3>Di chuyển</h3><dl><dt><kbd>WASD</kbd> <kbd>↑↓←→</kbd></dt><dd>Đi bộ</dd><dt><kbd>Shift</kbd></dt><dd>Chạy nhanh</dd><dt>📱</dt><dd>Kéo nửa trái màn hình để đi, kéo hết cỡ để chạy</dd></dl></div>
      <div class="box"><h3>Tương tác</h3><dl><dt><kbd>E</kbd></dt><dd>Vào booth, sân khấu, cửa hàng khi đứng trước cửa</dd><dt><kbd>Enter</kbd></dt><dd>Chat</dd><dt><kbd>1</kbd>-<kbd>6</kbd></dt><dd>Thả cảm xúc</dd></dl></div>
      <div class="box"><h3>Định vị</h3><dl><dt><kbd>Ctrl K</kbd> <kbd>/</kbd></dt><dd>Tìm booth, game, sự kiện</dd><dt><kbd>M</kbd></dt><dd>Bản đồ lớn</dd><dt>🧭</dt><dd>Chỉ đường: mũi tên vàng dẫn bạn đi</dd><dt>🚀</dt><dd>Tới ngay: dịch chuyển tức thời</dd></dl></div>
      <div class="box"><h3>Bảng</h3><dl><dt><kbd>J</kbd></dt><dd>Lịch sự kiện</dd><dt><kbd>B</kbd></dt><dd>Store</dd><dt><kbd>F</kbd></dt><dd>Diễn đàn</dd><dt><kbd>L</kbd></dt><dd>Thư viện</dd><dt><kbd>+</kbd> <kbd>−</kbd></dt><dd>Phóng to / thu nhỏ</dd><dt><kbd>Esc</kbd></dt><dd>Đóng bảng</dd></dl></div>
    </div><p class="small">Đồ hoạ: Kenney (CC0). Mọi game và studio trong hội chợ là hư cấu để trình diễn.</p>`);
  }, { size: 'narrow', key: 'help' });
}

export function openMore() {
  modal.open('Thêm', (body) => {
    const items = [['forum', '💬 Diễn đàn'], ['library', '📚 Thư viện'], ['help', '❓ Hướng dẫn'], ['zoomIn', '🔍 Phóng to'], ['zoomOut', '🔎 Thu nhỏ']];
    const list = document.createElement('div'); list.className = 'menu-list';
    for (const [a, label] of items) { const b = document.createElement('button'); b.className = 'btn'; b.textContent = label; b.onclick = () => { if (!a.startsWith('zoom')) modal.close(); bus.emit('action', a); }; list.append(b); }
    body.append(list);
  }, { size: 'narrow', key: 'more' });
}
