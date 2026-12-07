// Bản đồ tổng quan vẽ từ dữ liệu bố cục (không cần vẽ chi tiết): dùng cho minimap và bản đồ lớn.
import { districtById, stageById } from '../../shared/districts.js';
import { alpha } from '../core/util.js';

export function renderOverview(world, width) {
  const k = width / world.w;
  const c = document.createElement('canvas');
  c.width = Math.round(world.w * k); c.height = Math.round(world.h * k);
  const g = c.getContext('2d');
  g.fillStyle = '#7d8f9c'; g.fillRect(0, 0, c.width, c.height);
  const R = (r, col) => { g.fillStyle = col; g.fillRect(r.x * k, r.y * k, Math.max(1, r.w * k), Math.max(1, r.h * k)); };
  for (const b of world.blocks) {
    if (b.kind === 'booths') R(b, alpha(districtById(b.district).color, 0.28));
    else if (b.kind === 'landmark') R(b, '#b9c4cd');
  }
  for (const w of world.walks) R(w, '#a9b8c2');
  for (const r of world.roads) R(r, '#3a424f');
  for (const gr of world.grass) R(gr, '#3f7a3a');
  for (const p of world.plazas) R(p, '#b4c1cb');
  for (const t of world.trees) { g.fillStyle = '#2f6e2d'; g.beginPath(); g.arc(t.x * k, t.y * k, Math.max(1, t.r * k), 0, 7); g.fill(); }
  for (const b of world.buildings) {
    const col = b.kind === 'stage' ? stageById(b.stage).color : b.kind === 'studio' ? '#2b313b' : b.kind === 'mall' ? '#38e1ff' : '#3a404b';
    R(b, col);
    if (b.kind === 'studio') { g.fillStyle = districtById(b.district).color; g.fillRect(b.x * k, (b.y + b.h - 3) * k, b.w * k, Math.max(1, 3 * k)); }
  }
  return { canvas: c, k };
}
