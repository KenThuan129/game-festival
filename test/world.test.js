// Bố cục thế giới: tất định, đủ booth, mọi điểm dịch chuyển đều hợp lệ, không bị kẹt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWorld, blocked, warpTarget, zoneAt, districtAt } from '../shared/world/layout.js';
import { DISTRICTS } from '../shared/districts.js';

const layout = { seed: 2026, districts: DISTRICTS.map((d, i) => ({ id: d.id, count: 52 + (i < 5 ? 1 : 0) })) };
const total = layout.districts.reduce((a, d) => a + d.count, 0);
const world = buildWorld(layout);

test('dựng thế giới tất định với cùng seed', () => {
  const again = buildWorld(layout);
  assert.equal(again.w, world.w);
  assert.equal(again.buildings.length, world.buildings.length);
  assert.deepEqual(again.trees.slice(0, 50), world.trees.slice(0, 50));
});

test('mỗi booth có 1 slot, 1 vùng tương tác và điểm dịch chuyển không bị chặn', () => {
  assert.equal(world.slots.filter(Boolean).length, total);
  for (let s = 0; s < total; s++) {
    const t = warpTarget(world, 'booth:' + s);
    assert.ok(t, 'thiếu điểm tới cho slot ' + s);
    assert.equal(blocked(world, t.x, t.y), false, 'slot ' + s + ' bị chặn');
    const z = zoneAt(world, t.x, t.y);
    assert.ok(z && z.type === 'booth' && z.slot === s, 'slot ' + s + ' không đứng trong vùng booth');
    assert.equal(districtAt(world, t.x, t.y)?.district, world.slots[s].district);
  }
});

test('điểm mốc và điểm xuất phát đi được', () => {
  assert.equal(blocked(world, world.spawn.x, world.spawn.y), false);
  for (const l of world.landmarks) {
    const t = warpTarget(world, 'landmark:' + l.id);
    assert.equal(blocked(world, t.x, t.y), false, l.id);
  }
  assert.equal(world.stages.length, 4);
});

test('từ chối điểm dịch chuyển không hợp lệ', () => {
  assert.equal(warpTarget(world, 'booth:999999'), null);
  assert.equal(warpTarget(world, 'landmark:nope'), null);
  assert.equal(warpTarget(world, 42), null);
});
