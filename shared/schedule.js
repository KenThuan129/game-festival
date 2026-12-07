// Lịch sự kiện dùng chung: client và server tính cùng một trạng thái từ đồng hồ server,
// nên 1000 người vào lúc nào cũng thấy cùng một khoảnh khắc trên sân khấu.
//
// Hai chế độ:
//  - 'loop':  chương trình của mỗi sân khấu lặp liên tục từ thời điểm epoch, thời lượng nhân loopScale
//             (phù hợp demo, chạy thử).
//  - 'daily': mỗi ngày bắt đầu lúc dayStartMin (giờ địa phương theo tzOffsetMin), hết chương trình là đóng cửa.

import { hashStr } from './rng.js';

const DAY = 86400000;

export function createSchedule({ events, mode = 'loop', epoch = 0, loopScale = 0.15, tzOffsetMin = 420, dayStartMin = 540 }) {
  const scale = mode === 'loop' ? loopScale : 1;
  const byStage = new Map();
  const items = events.map((e) => ({ ...e, dur: Math.round(e.minutes * 60000 * scale) }));
  for (const e of items) {
    if (!byStage.has(e.stage)) byStage.set(e.stage, []);
    const list = byStage.get(e.stage);
    e.offset = list.reduce((a, x) => a + x.dur, 0);
    list.push(e);
  }
  const cycle = Math.max(...[...byStage.values()].map((l) => l.reduce((a, x) => a + x.dur, 0)), 1);
  const tz = tzOffsetMin * 60000;

  function base(t) {
    if (mode === 'loop') return epoch + Math.floor((t - epoch) / cycle) * cycle;
    let b = Math.floor((t + tz) / DAY) * DAY - tz + dayStartMin * 60000;
    if (b > t) b -= DAY;
    return b;
  }
  const period = mode === 'loop' ? cycle : DAY;

  function occurrence(e, t) {
    let start = base(t) + e.offset;
    if (start + e.dur <= t) start += period;
    return { event: e, start, end: start + e.dur };
  }

  return {
    mode, cycle, events: items,
    stages: [...byStage.keys()],

    // Sự kiện đang diễn ra ở một sân khấu (hoặc null).
    at(stage, t) {
      const list = byStage.get(stage);
      if (!list) return null;
      const b = base(t);
      for (const e of list) {
        const start = b + e.offset;
        if (t >= start && t < start + e.dur) return derive({ event: e, start, end: start + e.dur }, t);
      }
      return null;
    },

    // Lần diễn ra hiện tại hoặc sắp tới của mọi sự kiện, sắp theo thời gian.
    timeline(t, stage) {
      return items
        .filter((e) => !stage || e.stage === stage)
        .map((e) => {
          const o = occurrence(e, t);
          return { ...o, live: t >= o.start && t < o.end };
        })
        .sort((a, b) => a.start - b.start);
    },

    live(t) { return this.stages.map((s) => this.at(s, t)).filter(Boolean); },
    byId(id) { return items.find((e) => e.id === id) || null; },
    next(id, t) { const e = items.find((x) => x.id === id); return e ? occurrence(e, t) : null; },
  };
}

// Trạng thái hiển thị chi tiết của sự kiện tại thời điểm t.
export function derive(occ, t) {
  const e = occ.event;
  const progress = Math.min(1, Math.max(0, (t - occ.start) / (occ.end - occ.start)));
  const out = { ...occ, progress, remain: Math.max(0, occ.end - t) };
  if (e.type === 'awards') {
    const n = e.categories.length, per = 1 / n;
    const i = Math.min(n - 1, Math.floor(progress / per));
    out.category = e.categories[i];
    out.categoryIndex = i;
    out.revealed = (progress - i * per) / per >= 0.62;
    out.headline = out.category.name;
  } else if (e.type === 'match') {
    const seed = hashStr(e.id);
    const finalA = 2 + (seed % 3), finalB = (seed >> 3) % 3;
    const aWins = (seed >> 6) % 2 === 0;
    const [fa, fb] = aWins ? [finalA, Math.min(finalB, finalA - 1)] : [Math.min(finalB, finalA - 1), finalA];
    out.score = [Math.floor(fa * Math.min(1, progress * 1.1)), Math.floor(fb * Math.min(1, progress * 1.15))];
    out.headline = `${e.teams[0]} ${out.score[0]} - ${out.score[1]} ${e.teams[1]}`;
  } else {
    const slides = e.slides || [e.title];
    out.slide = slides[Math.min(slides.length - 1, Math.floor(progress * slides.length))];
    out.headline = out.slide;
  }
  return out;
}

export const EVENT_KIND = Object.freeze({
  talk: 'TALK', showcase: 'SHOWCASE', announce: 'CÔNG BỐ', awards: 'TRAO GIẢI', match: 'THI ĐẤU', panel: 'TỌA ĐÀM',
});
