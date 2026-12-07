// Màn hình vào hội chợ: chọn tên + nhân vật. Trả về Promise khi người dùng bấm vào.
import { LIMITS } from '../../shared/config.js';
import { app, saveMe } from '../core/store.js';
import { $ } from '../core/util.js';
import { skinCanvas } from '../render/sprites.js';

export function showJoin() {
  const join = $('#join'), name = $('#name'), skins = $('#skins');
  const m = app.meta;
  $('#joinstats').innerHTML = [
    `🎮 ${m.totals.games} booth`, `🎤 ${m.totals.events} sự kiện`, `🏙️ ${app.world.districts.length} khu phố`, `● ${m.online} đang online`,
  ].map((s) => `<span class="chip">${s}</span>`).join('');
  name.value = app.me.name;
  skins.replaceChildren();
  for (let i = 0; i < LIMITS.SKINS; i++) {
    const b = document.createElement('button');
    b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', 'Nhân vật ' + (i + 1));
    b.setAttribute('aria-checked', String(i === app.me.skin));
    b.append(skinCanvas(i, 56));
    b.onclick = () => { app.me.skin = i; for (const x of skins.children) x.setAttribute('aria-checked', String(x === b)); };
    skins.append(b);
  }
  join.hidden = false;
  setTimeout(() => name.focus(), 50);
  return new Promise((ok) => {
    $('#joinform').onsubmit = (e) => {
      e.preventDefault();
      const n = name.value.trim().slice(0, LIMITS.NAME);
      if (!n) { name.focus(); return; }
      app.me.name = n;
      saveMe();
      join.hidden = true;
      ok();
    };
  });
}
