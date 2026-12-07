// Chương trình 4 sân khấu, mỗi sân khấu 15 sự kiện (tổng 60). Có thể thay bằng data/events.json.
import { rng, pick } from '../../../shared/rng.js';

const TALKS = [
  ['Solo dev: làm RPG một mình mà không kiệt sức', ['Bắt đầu từ vòng lặp 30 giây', 'Cắt scope không thương tiếc', 'Cộng đồng là người test tốt nhất', 'Hỏi đáp']],
  ['Netcode rollback cho game chiến thuật', ['Vì sao rollback?', 'Dự đoán input và sửa sai', 'Đo độ trễ thật', 'Demo trực tiếp']],
  ['Pixel art cho người không biết vẽ', ['Bảng màu 16 màu', 'Đổ bóng một hướng', 'Hoạt ảnh 2 khung hình', 'Chữa cháy bằng shader']],
  ['Live service cho studio nhỏ', ['Lịch nội dung 8 tuần', 'Đo D1, D7 đúng cách', 'Sự kiện theo mùa', 'Tránh burnout đội ngũ']],
  ['Âm thanh làm nên cảm giác game', ['Foley tự thu', 'Nhạc thích ứng', 'Trộn âm cho mobile', 'Nghe thử']],
  ['Thiết kế màn chơi dạy người chơi không cần chữ', ['Giới thiệu, thử, thử thách', 'Dẫn hướng bằng ánh sáng', 'Ví dụ thực tế', 'Hỏi đáp']],
  ['Gọi vốn và tìm publisher 2027', ['Pitch deck 10 trang', 'Số liệu publisher quan tâm', 'Đàm phán hợp đồng', 'Hỏi đáp']],
  ['Tối ưu game web cho điện thoại yếu', ['Đo trước, tối ưu sau', 'Chia chunk và culling', 'Giảm GC', 'Kết quả']],
  ['Kể chuyện bằng môi trường', ['Đồ vật biết nói', 'Nhịp độ khám phá', 'Ví dụ từ game indie', 'Hỏi đáp']],
  ['Cộng đồng Discord từ 0 đến 50.000', ['Kênh đầu tiên', 'Người kiểm duyệt', 'Sự kiện cộng đồng', 'Sai lầm cần tránh']],
];
const PANELS = [
  'Tọa đàm: Game Việt ra thế giới', 'Tọa đàm: AI trong quy trình làm game', 'Tọa đàm: Phụ nữ trong ngành game',
  'Tọa đàm: Esports học đường', 'Tọa đàm: Bảo tồn game cổ điển',
];
const SPEAKERS = ['Nhi · Paddy Pixel', 'Piotr · Mug & Meeple', 'Linh · Firefly Forge', 'Bia · Long Road Games', 'Yuki · Pulse Pond', 'Phong · Limestone Lab', 'Tú · Crunchy Bolt', 'Aria · Orbit Owl', 'Khoa · Indie Guild', 'Thảo · Pixel Press'];
const TEAMS = ['Saigon Sprites', 'Hanoi Hexes', 'Da Nang Dragons', 'Mekong Mages', 'Cyber Lotus', 'Team Bánh Bao', 'Neon Ninjas', 'Pixel Pirates'];

export function generateEvents(games, seed = 11) {
  const R = rng(seed);
  const top = [...games].sort((a, b) => b.rating - a.rating);
  const featured = games.filter((g) => g.featured);
  const events = [];
  let n = 0;
  const add = (stage, e) => events.push({ id: `${stage}-${String(++n).padStart(2, '0')}`, stage, ...e });

  // PixelCon Hall
  add('main', { type: 'talk', minutes: 30, title: 'Khai mạc PixelCon', speaker: 'Ban tổ chức', slides: ['Chào mừng đến PixelCon', `${games.length} booth · 4 sân khấu`, 'Bản đồ và cách di chuyển', 'Bắt đầu thôi!'] });
  for (const g of featured.slice(0, 4)) add('main', { type: 'showcase', minutes: 20, title: `Showcase: ${g.title}`, speaker: g.studio, gameId: g.id, slides: [g.short, `Phát hành ${g.release}`, `Chơi thử tại booth ${g.title}`] });
  add('main', { type: 'announce', minutes: 20, title: 'Công bố: Mecha Bánh Mì mở chế độ 4 người online', speaker: 'Crunchy Bolt', gameId: 'mecha-banh-mi', slides: ['Ngày ra mắt 20/11', 'Topping mới: Xíu Mại Laser', 'Chơi thử ngay hôm nay'] });
  add('main', { type: 'talk', minutes: 30, title: 'Keynote: Tương lai của game trên trình duyệt', speaker: 'Khoa · Indie Guild', slides: ['WebGPU đã sẵn sàng', 'Live service không cần cài đặt', 'Cộng đồng là nền tảng', 'Hỏi đáp'] });
  add('main', { type: 'panel', minutes: 40, title: PANELS[0], speaker: 'Nhiều diễn giả', slides: ['Thị trường quốc tế', 'Bản địa hoá', 'Câu chuyện thành công', 'Hỏi đáp'] });
  for (const g of featured.slice(4, 8)) add('main', { type: 'showcase', minutes: 20, title: `Showcase: ${g.title}`, speaker: g.studio, gameId: g.id, slides: [g.short, `Phát hành ${g.release}`, `Chơi thử tại booth ${g.title}`] });
  add('main', { type: 'announce', minutes: 20, title: 'Công bố: Pixel Pilgrim Season 5', speaker: 'Long Road Games', gameId: 'pixel-pilgrim', slides: ['Đảo mây mở rộng', 'Sự kiện cross-over PixelCon', 'Miễn phí cho mọi người'] });
  const cats = ['Game của năm', 'Âm nhạc xuất sắc', 'Live service hay nhất', 'Indie được yêu thích', 'Nghệ thuật pixel đẹp nhất'];
  add('main', {
    type: 'awards', minutes: 50, title: 'Lễ trao giải PixelCon Awards', speaker: 'PixelCon Awards',
    categories: cats.map((name, i) => {
      const nominees = top.slice(i * 3, i * 3 + 3).map((g) => g.id);
      return { name, nominees, winner: nominees[Math.floor(R() * nominees.length)] };
    }),
  });
  add('main', { type: 'talk', minutes: 20, title: 'Bế mạc và hẹn gặp lại', speaker: 'Ban tổ chức', slides: ['Cảm ơn các dev và người chơi', 'Kết quả bình chọn', 'Hẹn gặp năm sau'] });

  // Sân khấu Indie: spotlight các game nhỏ
  const indiePool = games.filter((g) => !g.featured && (g.district === 'indie' || g.price < 120000));
  for (let i = 0; i < 15; i++) {
    const g = indiePool[i % Math.max(1, indiePool.length)] || pick(R, games);
    if (i % 5 === 4) add('indie', { type: 'talk', minutes: 30, title: TALKS[(i + 2) % TALKS.length][0], speaker: pick(R, SPEAKERS), slides: TALKS[(i + 2) % TALKS.length][1] });
    else add('indie', { type: 'showcase', minutes: 20, title: `Indie Spotlight: ${g.title}`, speaker: g.studio, gameId: g.id, slides: [g.short, `Thể loại: ${g.tags.join(', ')}`, 'Ghé booth để chơi thử'] });
  }

  // Dev Talk Dome
  for (let i = 0; i < 15; i++) {
    if (i % 3 === 2) add('dev', { type: 'panel', minutes: 40, title: PANELS[(i / 3 | 0) % PANELS.length], speaker: 'Nhiều diễn giả', slides: ['Giới thiệu khách mời', 'Thảo luận', 'Câu hỏi từ khán giả'] });
    else { const [title, slides] = TALKS[i % TALKS.length]; add('dev', { type: 'talk', minutes: 35, title, speaker: SPEAKERS[i % SPEAKERS.length], slides }); }
  }

  // Esports Arena
  const titles = ['Tiny Tactics Tavern', 'Neon Koi', 'Mecha Bánh Mì'];
  for (let i = 0; i < 15; i++) {
    const a = TEAMS[(i * 2) % TEAMS.length], b = TEAMS[(i * 2 + 3) % TEAMS.length];
    const round = i < 8 ? 'Vòng bảng' : i < 12 ? 'Tứ kết' : i < 14 ? 'Bán kết' : 'Chung kết';
    add('arena', { type: 'match', minutes: 30, title: `${round} ${titles[i % 3]}: ${a} vs ${b}`, speaker: 'Bình luận: Sơn & Vy', teams: [a, b] });
  }
  return events;
}
