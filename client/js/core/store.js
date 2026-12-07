// Trạng thái dùng chung của ứng dụng + bus sự kiện. Mọi module đọc/ghi qua `app`.
import { Emitter } from './util.js';

const uid = localStorage.getItem('pc_uid') || (crypto.randomUUID?.() || 'u' + Math.random().toString(36).slice(2) + Date.now().toString(36));
localStorage.setItem('pc_uid', uid);

export const bus = new Emitter();

export const app = {
  // Bản tĩnh (GitHub Pages): không có server, dữ liệu và phòng chơi chạy ngay trong trình duyệt
  offline: document.querySelector('meta[name="pixelcon-mode"]')?.content === 'static',
  me: {
    uid,
    name: localStorage.getItem('pc_name') || '',
    skin: +(localStorage.getItem('pc_skin') || 0),
  },
  meta: null,        // /api/meta
  world: null,       // thế giới dựng từ layout
  booths: [],        // theo slot: { slot, id, title, studio, color, icon, district }
  boothById: new Map(),
  schedule: null,
  clock: { offset: 0 },
  myId: null,
  zone: null,        // vùng tương tác đang đứng
  waypoint: null,    // { x, y, label }
  online: 0,
  panelOpen: false,
  settings: JSON.parse(localStorage.getItem('pc_settings') || '{}'),
  reminders: new Set(JSON.parse(localStorage.getItem('pc_reminders') || '[]')),
  library: { wishlist: new Set(), library: new Set() },
};

export const now = () => Date.now() + app.clock.offset;

export function saveMe() {
  localStorage.setItem('pc_name', app.me.name);
  localStorage.setItem('pc_skin', String(app.me.skin));
}
export function saveReminders() { localStorage.setItem('pc_reminders', JSON.stringify([...app.reminders])); }
export function saveSettings() { localStorage.setItem('pc_settings', JSON.stringify(app.settings)); }
