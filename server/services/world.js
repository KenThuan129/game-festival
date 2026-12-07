// Dựng thế giới từ danh mục: đếm game theo quận, sinh bố cục, gán mỗi game vào một booth.
import { buildWorld } from '../../shared/world/layout.js';
import { DISTRICTS } from '../../shared/districts.js';

export function createWorld(catalog, seed) {
  const groups = new Map(DISTRICTS.map((d) => [d.id, []]));
  for (const g of catalog.games) (groups.get(g.district) || groups.get(DISTRICTS[0].id)).push(g);
  for (const list of groups.values()) list.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || b.rating - a.rating || a.id.localeCompare(b.id));
  const layout = { seed, districts: DISTRICTS.map((d) => ({ id: d.id, count: groups.get(d.id).length })) };
  const world = buildWorld(layout);
  for (const d of world.districts) {
    groups.get(d.id).forEach((g, i) => { g.slot = d.slotStart + i; });
  }
  return { world, layout };
}
