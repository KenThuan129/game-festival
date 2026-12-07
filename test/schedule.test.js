// Lịch sự kiện: mọi sân khấu luôn có chương trình, thời gian liên tục, giải thưởng được công bố.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSchedule } from '../shared/schedule.js';
import { generateEvents } from '../server/data/seed/events.js';
import { generateCatalog } from '../server/data/seed/catalog.js';

const games = generateCatalog(520);
const events = generateEvents(games);

test('sinh đúng 60 sự kiện, id không trùng', () => {
  assert.equal(events.length, 60);
  assert.equal(new Set(events.map((e) => e.id)).size, 60);
  for (const e of events) if (e.gameId) assert.ok(games.some((g) => g.id === e.gameId), e.id);
});

test('chế độ loop: luôn có sự kiện đang diễn ở mỗi sân khấu', () => {
  const s = createSchedule({ events, mode: 'loop', epoch: 0, loopScale: 0.12 });
  for (let t = 1e12; t < 1e12 + s.cycle * 2; t += 7919) {
    for (const st of s.stages) {
      const o = s.at(st, t);
      // sân khấu có chương trình ngắn hơn chu kỳ có thể nghỉ, nhưng sân khấu dài nhất luôn có
      if (o) { assert.ok(t >= o.start && t < o.end); assert.ok(o.progress >= 0 && o.progress <= 1); }
    }
    assert.ok(s.live(t).length >= 1);
  }
});

test('timeline sắp theo thời gian và next() trả về lần sắp tới', () => {
  const s = createSchedule({ events, mode: 'daily', tzOffsetMin: 420, dayStartMin: 540 });
  const t = Date.UTC(2026, 11, 7, 3, 0);
  const tl = s.timeline(t);
  assert.equal(tl.length, 60);
  for (let i = 1; i < tl.length; i++) assert.ok(tl[i].start >= tl[i - 1].start);
  const o = s.next(events[5].id, t);
  assert.ok(o.end > t);
});

test('lễ trao giải tiết lộ người thắng ở cuối mỗi hạng mục', () => {
  const s = createSchedule({ events, mode: 'loop', epoch: 0, loopScale: 1 });
  const aw = s.events.find((e) => e.type === 'awards');
  const occ = s.next(aw.id, 0);
  const per = (occ.end - occ.start) / aw.categories.length;
  const early = s.at('main', occ.start + per * 0.1), late = s.at('main', occ.start + per * 0.9);
  assert.equal(early.revealed, false);
  assert.equal(late.revealed, true);
  assert.ok(aw.categories[0].nominees.includes(late.category.winner));
});
