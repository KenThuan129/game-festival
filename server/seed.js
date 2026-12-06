// Dữ liệu mẫu: game, dev, diễn đàn, lịch sân khấu. Tất cả là game/studio hư cấu.
export const games = [
  {
    id: 'lantern-drift', slot: 0, title: 'Lantern Drift', studio: 'Firefly Forge', country: 'VN',
    color: '#e8a33d', icon: ['food', 80], price: 189000, discount: 20, rating: 4.8, players: 'Solo',
    tags: ['Cozy', 'Khám phá', 'Indie'], demo: 'catch', release: '2027-03-14',
    short: 'Thả đèn lồng trôi dọc dòng sông ký ức, gom ánh sáng để thắp lại một thị trấn ven biển.',
    devs: ['Linh (Art)', 'Quân (Code)', 'Mai (Âm nhạc)'],
    devNote: 'Tụi mình làm game này trong 3 năm, cảm hứng từ Hội An mùa rằm.',
  },
  {
    id: 'mecha-banh-mi', slot: 1, title: 'Mecha Bánh Mì', studio: 'Crunchy Bolt', country: 'VN',
    color: '#d9534f', icon: ['food', 88], price: 249000, discount: 0, rating: 4.6, players: '1-4 Co-op',
    tags: ['Hành động', 'Roguelite', 'Co-op'], demo: 'dodge', release: '2026-11-20',
    short: 'Lái robot xe đẩy bánh mì, chiến đấu với đế chế đồ ăn nhanh trong Sài Gòn năm 2099.',
    devs: ['Tú (Director)', 'Hân (Gameplay)'],
    devNote: 'Co-op 4 người, mỗi người một topping với kỹ năng riêng.',
  },
  {
    id: 'starfold-courier', slot: 2, title: 'Starfold Courier', studio: 'Orbit Owl', country: 'SG',
    color: '#5b7cfa', icon: ['tiles', 67], price: 299000, discount: 35, rating: 4.7, players: 'Solo',
    tags: ['Sci-fi', 'Giải đố', 'Cốt truyện'], demo: 'snake', release: '2026-09-02',
    short: 'Giao hàng xuyên các thiên hà gấp khúc. Mỗi gói hàng là một câu đố về không gian.',
    devs: ['Aria (Design)', 'Ken (Engine)'],
    devNote: 'Mỗi màn là một mặt phẳng gấp như origami.',
  },
  {
    id: 'rune-and-rice', slot: 3, title: 'Rune & Rice', studio: 'Paddy Pixel', country: 'VN',
    color: '#5cb85c', icon: ['tiles', 125], price: 159000, discount: 10, rating: 4.9, players: '1-2',
    tags: ['Nông trại', 'RPG', 'Cozy'], demo: 'catch', release: '2027-01-10',
    short: 'Trồng lúa bằng phép thuật cổ tự, mỗi mùa vụ mở ra một chương mới của làng.',
    devs: ['Nhi (Solo dev)'],
    devNote: 'Một mình làm từ A đến Z, hơn 400 câu thoại cho dân làng.',
  },
  {
    id: 'neon-koi', slot: 4, title: 'Neon Koi', studio: 'Pulse Pond', country: 'JP',
    color: '#c45bd9', icon: ['food', 13], price: 129000, discount: 0, rating: 4.5, players: 'Solo/Online',
    tags: ['Nhịp điệu', 'Âm nhạc', 'Thi đấu'], demo: 'catch', release: '2026-07-07',
    short: 'Game nhịp điệu nơi đàn cá koi neon bơi theo từng beat, có bảng xếp hạng toàn cầu.',
    devs: ['Yuki (Music)', 'Ren (Code)'],
    devNote: 'Mỗi tuần có một bài nhạc mới và giải đấu cuối tuần.',
  },
  {
    id: 'tiny-tactics-tavern', slot: 5, title: 'Tiny Tactics Tavern', studio: 'Mug & Meeple', country: 'PL',
    color: '#a0683c', icon: ['food', 82], price: 219000, discount: 25, rating: 4.4, players: '1-6 Online',
    tags: ['Chiến thuật', 'Theo lượt', 'Online'], demo: 'snake', release: '2026-05-30',
    short: 'Chiến thuật theo lượt trên mặt bàn quán rượu. Xếp đội lính bằng nút chai và đánh nhau vì một chiếc bánh.',
    devs: ['Ola (Design)', 'Piotr (Netcode)'],
    devNote: 'Netcode rollback cho trận 6 người, thử chế độ Tavern Brawl nhé.',
  },
  {
    id: 'pixel-pilgrim', slot: 6, title: 'Pixel Pilgrim', studio: 'Long Road Games', country: 'BR',
    color: '#3fb6b2', icon: ['tiles', 151], price: 0, discount: 0, rating: 4.3, players: 'MMO',
    tags: ['Miễn phí', 'MMO', 'Phiêu lưu'], demo: 'dodge', release: '2026-02-12',
    short: 'Hành hương xuyên thế giới pixel cùng hàng nghìn người chơi, mùa mới mỗi 8 tuần.',
    devs: ['Bia (Live Ops)', 'Caio (Server)'],
    devNote: 'Season 4 mở đảo mây, có sự kiện đặc biệt ngay tại PixelCon.',
  },
  {
    id: 'echoes-of-ha-long', slot: 7, title: 'Echoes of Hạ Long', studio: 'Limestone Lab', country: 'VN',
    color: '#2f8fd6', icon: ['tiles', 53], price: 269000, discount: 15, rating: 4.8, players: 'Solo',
    tags: ['Phiêu lưu', 'Giải đố', 'Cốt truyện'], demo: 'snake', release: '2027-06-01',
    short: 'Chèo thuyền giữa các đảo đá vôi, giải mã tiếng vọng của những huyền thoại vịnh Hạ Long.',
    devs: ['Phong (Narrative)', 'Trang (Art)', 'Dũng (Audio)'],
    devNote: 'Âm thanh được thu thật tại các hang động ở vịnh.',
  },
];

export const forumCategories = [
  { id: 'general', name: 'Thảo luận chung' },
  { id: 'devlog', name: 'Devlog' },
  { id: 'lfg', name: 'Tìm đồng đội' },
  { id: 'feedback', name: 'Góp ý cho PixelCon' },
];

export const threads = [
  {
    id: 't1', cat: 'general', title: 'Booth nào ở PixelCon năm nay đáng thử nhất?', author: 'Ban tổ chức',
    body: 'Mọi người chơi thử demo nào rồi? Kể nhanh cảm nhận nhé!', votes: 12, createdAt: Date.now() - 864e5,
    replies: [{ author: 'Mai', body: 'Lantern Drift chill cực, nhạc hay.', createdAt: Date.now() - 5e7 }],
  },
  {
    id: 't2', cat: 'devlog', title: '[Devlog] Rune & Rice: làm hệ thống mùa vụ một mình', author: 'Nhi',
    body: 'Chia sẻ cách mình thiết kế vòng lặp 4 mùa và cách mỗi mùa mở khoá cốt truyện.', votes: 30,
    createdAt: Date.now() - 2 * 864e5, replies: [],
  },
  {
    id: 't3', cat: 'lfg', title: 'Tìm 3 bạn co-op Mecha Bánh Mì tối nay', author: 'Tú',
    body: 'Mình chơi topping pate, cần 1 tank chả lụa nữa.', votes: 5, createdAt: Date.now() - 3e6, replies: [],
  },
];

// Lịch sân khấu chạy vòng lặp, đồng bộ theo đồng hồ server.
export const stage = [
  {
    type: 'talk', duration: 90, speaker: 'Nhi · Paddy Pixel', title: 'Solo dev: làm RPG một mình mà không kiệt sức',
    slides: ['Bắt đầu từ vòng lặp 30 giây', 'Cắt scope không thương tiếc', 'Cộng đồng là người test tốt nhất', 'Hỏi đáp'],
  },
  {
    type: 'announce', duration: 45, speaker: 'Crunchy Bolt', title: 'Công bố: Mecha Bánh Mì mở chế độ 4 người online',
    slides: ['Ngày ra mắt: 20/11', 'Topping mới: Xíu Mại Laser', 'Chơi thử ngay ở Booth 2'],
  },
  {
    type: 'talk', duration: 90, speaker: 'Piotr · Mug & Meeple', title: 'Netcode rollback cho game chiến thuật',
    slides: ['Tại sao rollback, không phải lockstep?', 'Dự đoán input và sửa sai', 'Đo độ trễ thật của người chơi', 'Demo trực tiếp'],
  },
  {
    type: 'awards', duration: 84, speaker: 'PixelCon Awards', title: 'Lễ trao giải PixelCon',
    categories: [
      { name: 'Game của năm', nominees: ['lantern-drift', 'echoes-of-ha-long', 'rune-and-rice'], winner: 'echoes-of-ha-long' },
      { name: 'Âm nhạc xuất sắc', nominees: ['neon-koi', 'lantern-drift', 'echoes-of-ha-long'], winner: 'neon-koi' },
      { name: 'Live service hay nhất', nominees: ['pixel-pilgrim', 'tiny-tactics-tavern', 'neon-koi'], winner: 'pixel-pilgrim' },
      { name: 'Indie được yêu thích', nominees: ['rune-and-rice', 'mecha-banh-mi', 'starfold-courier'], winner: 'rune-and-rice' },
    ],
  },
];
