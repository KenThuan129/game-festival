// Điều hướng trong thế giới: chỉ đường (mũi tên dẫn) hoặc dịch chuyển tức thời. Dùng chung cho mọi bảng.
import { app } from '../core/store.js';
import { setWaypoint, warp } from '../game/session.js';
import { modal } from './modal.js';
import { toast } from './toast.js';

export const STAGE_LANDMARK = { main: 'main', indie: 'indie-stage', dev: 'dev-stage', arena: 'arena' };
export const boothTo = (slot) => 'booth:' + slot;
export const stageTo = (stage) => 'landmark:' + STAGE_LANDMARK[stage];

export function guide(to, label) {
  setWaypoint(to, label);
  modal.close();
  if (app.waypoint) toast(`🧭 Đang chỉ đường tới ${label}. Đi theo mũi tên vàng.`, 'ok');
}

export function teleport(to, label) {
  modal.close();
  warp(to);
  toast(`✨ Dịch chuyển tới ${label}`, 'ok', { ms: 2000 });
}

// Hai nút "Chỉ đường" + "Tới ngay" dùng lại ở nhiều nơi.
export function navButtons(to, label, { compact = false } = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'row';
  const g = document.createElement('button');
  g.className = 'btn'; g.textContent = compact ? '🧭' : '🧭 Chỉ đường'; g.title = 'Chỉ đường';
  g.onclick = (e) => { e.stopPropagation(); guide(to, label); };
  const w = document.createElement('button');
  w.className = 'primary'; w.textContent = compact ? '🚀' : '🚀 Tới ngay'; w.title = 'Dịch chuyển tới ngay';
  w.onclick = (e) => { e.stopPropagation(); teleport(to, label); };
  wrap.append(g, w);
  return wrap;
}
