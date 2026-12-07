// Danh mục game mẫu: 8 game "nổi bật" viết tay + game sinh tự động cho đủ số booth.
// Tất cả game và studio đều là hư cấu. Khi có dữ liệu thật, đặt file data/catalog.json
// (mảng các object cùng cấu trúc) và server sẽ dùng file đó thay cho dữ liệu sinh.
import { rng, pick } from '../../../shared/rng.js';
import { DISTRICTS } from '../../../shared/districts.js';

const FEATURED = [
  { id: 'lantern-drift', title: 'Lantern Drift', studio: 'Firefly Forge', country: 'VN', district: 'indie', color: '#e8a33d', icon: ['food', 80], price: 189000, discount: 20, rating: 4.8, players: 'Solo', tags: ['Cozy', 'Khám phá', 'Indie'], demo: 'catch', release: '2027-03-14', short: 'Thả đèn lồng trôi dọc dòng sông ký ức, gom ánh sáng để thắp lại một thị trấn ven biển.', devs: ['Linh (Art)', 'Quân (Code)', 'Mai (Âm nhạc)'], devNote: 'Tụi mình làm game này trong 3 năm, cảm hứng từ Hội An mùa rằm.' },
  { id: 'mecha-banh-mi', title: 'Mecha Bánh Mì', studio: 'Crunchy Bolt', country: 'VN', district: 'action', color: '#d9534f', icon: ['food', 88], price: 249000, discount: 0, rating: 4.6, players: '1-4 Co-op', tags: ['Hành động', 'Roguelite', 'Co-op'], demo: 'dodge', release: '2026-11-20', short: 'Lái robot xe đẩy bánh mì, chiến đấu với đế chế đồ ăn nhanh trong Sài Gòn năm 2099.', devs: ['Tú (Director)', 'Hân (Gameplay)'], devNote: 'Co-op 4 người, mỗi người một topping với kỹ năng riêng.' },
  { id: 'starfold-courier', title: 'Starfold Courier', studio: 'Orbit Owl', country: 'SG', district: 'scifi', color: '#5b7cfa', icon: ['tiles', 67], price: 299000, discount: 35, rating: 4.7, players: 'Solo', tags: ['Sci-fi', 'Giải đố', 'Cốt truyện'], demo: 'snake', release: '2026-09-02', short: 'Giao hàng xuyên các thiên hà gấp khúc. Mỗi gói hàng là một câu đố về không gian.', devs: ['Aria (Design)', 'Ken (Engine)'], devNote: 'Mỗi màn là một mặt phẳng gấp như origami.' },
  { id: 'rune-and-rice', title: 'Rune & Rice', studio: 'Paddy Pixel', country: 'VN', district: 'sim', color: '#5cb85c', icon: ['tiles', 125], price: 159000, discount: 10, rating: 4.9, players: '1-2', tags: ['Nông trại', 'RPG', 'Cozy'], demo: 'catch', release: '2027-01-10', short: 'Trồng lúa bằng phép thuật cổ tự, mỗi mùa vụ mở ra một chương mới của làng.', devs: ['Nhi (Solo dev)'], devNote: 'Một mình làm từ A đến Z, hơn 400 câu thoại cho dân làng.' },
  { id: 'neon-koi', title: 'Neon Koi', studio: 'Pulse Pond', country: 'JP', district: 'music', color: '#c45bd9', icon: ['food', 13], price: 129000, discount: 0, rating: 4.5, players: 'Solo/Online', tags: ['Nhịp điệu', 'Âm nhạc', 'Thi đấu'], demo: 'catch', release: '2026-07-07', short: 'Game nhịp điệu nơi đàn cá koi neon bơi theo từng beat, có bảng xếp hạng toàn cầu.', devs: ['Yuki (Music)', 'Ren (Code)'], devNote: 'Mỗi tuần có một bài nhạc mới và giải đấu cuối tuần.' },
  { id: 'tiny-tactics-tavern', title: 'Tiny Tactics Tavern', studio: 'Mug & Meeple', country: 'PL', district: 'strategy', color: '#a0683c', icon: ['food', 82], price: 219000, discount: 25, rating: 4.4, players: '1-6 Online', tags: ['Chiến thuật', 'Theo lượt', 'Online'], demo: 'snake', release: '2026-05-30', short: 'Chiến thuật theo lượt trên mặt bàn quán rượu. Xếp đội lính bằng nút chai và đánh nhau vì một chiếc bánh.', devs: ['Ola (Design)', 'Piotr (Netcode)'], devNote: 'Netcode rollback cho trận 6 người, thử chế độ Tavern Brawl nhé.' },
  { id: 'pixel-pilgrim', title: 'Pixel Pilgrim', studio: 'Long Road Games', country: 'BR', district: 'rpg', color: '#3fb6b2', icon: ['tiles', 151], price: 0, discount: 0, rating: 4.3, players: 'MMO', tags: ['Miễn phí', 'MMO', 'Phiêu lưu'], demo: 'dodge', release: '2026-02-12', short: 'Hành hương xuyên thế giới pixel cùng hàng nghìn người chơi, mùa mới mỗi 8 tuần.', devs: ['Bia (Live Ops)', 'Caio (Server)'], devNote: 'Season 4 mở đảo mây, có sự kiện đặc biệt ngay tại PixelCon.' },
  { id: 'echoes-of-ha-long', title: 'Echoes of Hạ Long', studio: 'Limestone Lab', country: 'VN', district: 'puzzle', color: '#2f8fd6', icon: ['tiles', 53], price: 269000, discount: 15, rating: 4.8, players: 'Solo', tags: ['Phiêu lưu', 'Giải đố', 'Cốt truyện'], demo: 'snake', release: '2027-06-01', short: 'Chèo thuyền giữa các đảo đá vôi, giải mã tiếng vọng của những huyền thoại vịnh Hạ Long.', devs: ['Phong (Narrative)', 'Trang (Art)', 'Dũng (Audio)'], devNote: 'Âm thanh được thu thật tại các hang động ở vịnh.' },
];

const A = ['Neon', 'Pixel', 'Echo', 'Crimson', 'Lunar', 'Velvet', 'Iron', 'Paper', 'Hollow', 'Solar', 'Tiny', 'Silent', 'Wild', 'Clockwork', 'Frost', 'Golden', 'Moss', 'Static', 'Cosmic', 'Rusty', 'Sakura', 'Midnight', 'Bamboo', 'Quantum', 'Lucky', 'Shadow', 'Coral', 'Thunder', 'Velvet', 'Sugar', 'Monsoon', 'Lotus', 'Jade', 'Ember', 'Cloud'];
const B = ['Drift', 'Saga', 'Odyssey', 'Tactics', 'Garden', 'Runner', 'Legends', 'Protocol', 'Kingdom', 'Courier', 'Arcade', 'Rhapsody', 'Frontier', 'Harbor', 'Atlas', 'Hunters', 'Tales', 'Circuit', 'Bloom', 'Express', 'Dungeon', 'Rally', 'Siege', 'Lullaby', 'Vanguard', 'Mysteries', 'Market', 'Colony', 'Skies', 'Dojo'];
const STUDIO_A = ['Bright', 'Little', 'Brave', 'Pixel', 'Sleepy', 'Rocket', 'Lantern', 'Hidden', 'Mango', 'Copper', 'Kite', 'Lofi', 'Turtle', 'Nimbus', 'Pho', 'Owl'];
const STUDIO_B = ['Works', 'Studio', 'Games', 'Collective', 'Lab', 'Interactive', 'Forge', 'Bits', 'House', 'Garage'];
const COUNTRIES = ['VN', 'VN', 'VN', 'SG', 'JP', 'KR', 'TH', 'PH', 'ID', 'US', 'FR', 'PL', 'BR', 'DE', 'CA'];
const ICONS = [['tiles', 67], ['tiles', 151], ['tiles', 44], ['tiles', 27], ['tiles', 28], ['tiles', 125], ['tiles', 126], ['tiles', 9], ['food', 13], ['food', 88], ['food', 80], ['food', 82], ['food', 89], ['industrial', 85], ['industrial', 42], ['industrial', 64]];
const PLAYERS = ['Solo', '1-2', '1-4 Co-op', 'Online', 'MMO', 'Solo/Online', '2-8 Party'];
const DEMOS = ['catch', 'dodge', 'snake'];
const PITCH = {
  indie: 'một hành trình nhỏ, ấm áp về những điều giản dị',
  action: 'những trận đánh tốc độ cao với combo bùng nổ',
  rpg: 'một thế giới rộng lớn với nhân vật và lựa chọn đáng nhớ',
  strategy: 'chiến thuật sâu, mỗi lượt đi là một quyết định',
  puzzle: 'những câu đố khéo léo, càng chơi càng thông minh',
  music: 'âm nhạc và nhịp điệu dẫn dắt từng chuyển động',
  scifi: 'khoa học viễn tưởng giữa các vì sao và thành phố neon',
  horror: 'bóng tối, tiếng động lạ và nỗi sợ len lỏi',
  sports: 'tốc độ, đồng đội và những pha về đích nghẹt thở',
  sim: 'xây dựng, quản lý và chăm chút từng chi tiết',
};

function hslHex(h, s, l) {
  s /= 100; l /= 100;
  const f = (n) => { const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(c * 255).toString(16).padStart(2, '0'); };
  return '#' + f(0) + f(8) + f(4);
}

const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function generateCatalog(total, seed = 7) {
  const R = rng(seed);
  const games = FEATURED.map((g) => ({ ...g, featured: true }));
  const used = new Set(games.map((g) => g.title));
  let i = 0;
  while (games.length < total && i < total * 20) {
    i++;
    const title = `${pick(R, A)} ${pick(R, B)}`;
    if (used.has(title)) continue;
    used.add(title);
    const d = DISTRICTS[games.length % DISTRICTS.length];
    const free = R() < 0.08;
    const price = free ? 0 : (59 + Math.floor(R() * 25) * 10) * 1000;
    const hue = Math.floor(R() * 360);
    const tag2 = pick(R, DISTRICTS.filter((x) => x.id !== d.id)).tags[0];
    games.push({
      id: slug(title),
      title,
      studio: `${pick(R, STUDIO_A)} ${pick(R, STUDIO_B)}`,
      country: pick(R, COUNTRIES),
      district: d.id,
      color: hslHex(hue, 62, 52),
      icon: pick(R, ICONS),
      price,
      discount: free || R() < 0.6 ? 0 : [10, 15, 20, 25, 30, 40, 50][Math.floor(R() * 7)],
      rating: Math.round((3.6 + R() * 1.4) * 10) / 10,
      players: pick(R, PLAYERS),
      tags: free ? [d.tags[0], d.tags[1], 'Miễn phí'] : [d.tags[0], d.tags[1 + Math.floor(R() * 2)], tag2],
      demo: pick(R, DEMOS),
      release: `202${6 + Math.floor(R() * 2)}-${String(1 + Math.floor(R() * 12)).padStart(2, '0')}-${String(1 + Math.floor(R() * 28)).padStart(2, '0')}`,
      short: `${title}: ${PITCH[d.id]}.`,
      devs: [`${pick(R, ['An', 'Bình', 'Chi', 'Dương', 'Hà', 'Khoa', 'Lan', 'Minh', 'Nam', 'Oanh', 'Phúc', 'Sơn', 'Thảo', 'Vy'])} (Lead)`],
      devNote: 'Ghé booth chơi thử demo và để lại góp ý cho tụi mình nhé!',
      featured: false,
    });
  }
  return games;
}
