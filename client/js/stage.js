// Tính trạng thái sân khấu từ đồng hồ server: ai vào lúc nào cũng thấy cùng một khoảnh khắc.
export const clock = { offset: 0, epoch: Date.now(), stage: [] };

export function syncClock(serverNow, epoch) {
  clock.offset = serverNow - Date.now();
  clock.epoch = epoch;
}

export const AWARD_NOMINEES_S = 14;
export const AWARD_REVEAL_S = 7;

export function stageNow() {
  const segs = clock.stage;
  if (!segs.length) return null;
  const total = segs.reduce((a, s) => a + s.duration, 0);
  let t = (((Date.now() + clock.offset - clock.epoch) / 1000) % total + total) % total;
  let i = 0;
  while (t >= segs[i].duration) { t -= segs[i].duration; i++; }
  const seg = segs[i];
  const out = { i, seg, t, progress: t / seg.duration, next: segs[(i + 1) % segs.length], remain: seg.duration - t };
  if (seg.type === 'awards') {
    const per = AWARD_NOMINEES_S + AWARD_REVEAL_S;
    const ci = Math.min(seg.categories.length - 1, Math.floor(t / per));
    out.category = seg.categories[ci];
    out.revealed = t - ci * per >= AWARD_NOMINEES_S;
    out.headline = out.category.name;
  } else {
    const n = seg.slides.length;
    out.slide = seg.slides[Math.min(n - 1, Math.floor(out.progress * n))];
    out.headline = out.slide;
  }
  return out;
}

export const KIND = { talk: 'TALK', announce: 'CÔNG BỐ', awards: 'TRAO GIẢI' };
