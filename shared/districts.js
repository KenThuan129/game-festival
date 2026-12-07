// Các quận của PixelCon. Mỗi quận gom booth theo thể loại chính để người chơi dễ định vị.

export const DISTRICTS = Object.freeze([
  { id: 'indie', name: 'Phố Indie', short: 'Indie', color: '#ffb02e', tags: ['Indie', 'Cozy', 'Khám phá'] },
  { id: 'action', name: 'Đại lộ Hành động', short: 'Action', color: '#ff5d5d', tags: ['Hành động', 'Roguelite', 'Bắn súng'] },
  { id: 'rpg', name: 'Khu RPG', short: 'RPG', color: '#b57bff', tags: ['RPG', 'Fantasy', 'Cốt truyện'] },
  { id: 'strategy', name: 'Quảng trường Chiến thuật', short: 'Strategy', color: '#4fb3e0', tags: ['Chiến thuật', 'Theo lượt', 'Xây dựng'] },
  { id: 'puzzle', name: 'Ngõ Giải đố', short: 'Puzzle', color: '#9dff5c', tags: ['Giải đố', 'Logic', 'Thư giãn'] },
  { id: 'music', name: 'Phố Nhịp điệu', short: 'Music', color: '#ff4fb4', tags: ['Nhịp điệu', 'Âm nhạc', 'Thi đấu'] },
  { id: 'scifi', name: 'Khu Sci-fi', short: 'Sci-fi', color: '#38e1ff', tags: ['Sci-fi', 'Không gian', 'Cyberpunk'] },
  { id: 'horror', name: 'Hẻm Kinh dị', short: 'Horror', color: '#a3a3c2', tags: ['Kinh dị', 'Sinh tồn', 'Bí ẩn'] },
  { id: 'sports', name: 'Đường đua Thể thao', short: 'Sports', color: '#46d39a', tags: ['Thể thao', 'Đua xe', 'Party'] },
  { id: 'sim', name: 'Khu Mô phỏng', short: 'Sim', color: '#f2d16b', tags: ['Mô phỏng', 'Nông trại', 'Quản lý'] },
]);

export const districtById = (id) => DISTRICTS.find((d) => d.id === id) || DISTRICTS[0];

// Các điểm mốc đặc biệt ở trung tâm bản đồ (toạ độ khối tương đối so với tâm).
export const LANDMARKS = Object.freeze([
  { id: 'spawn', name: 'Cổng PixelCon', kind: 'spawn', dx: 0, dy: 0 },
  { id: 'main', name: 'PixelCon Hall', kind: 'stage', stage: 'main', dx: 0, dy: -1 },
  { id: 'mall', name: 'Pixel Mall (Store)', kind: 'mall', dx: 1, dy: 0 },
  { id: 'park', name: 'Công viên Cộng đồng', kind: 'park', dx: -1, dy: 0 },
  { id: 'indie-stage', name: 'Sân khấu Indie', kind: 'stage', stage: 'indie', dx: -1, dy: -1 },
  { id: 'dev-stage', name: 'Dev Talk Dome', kind: 'stage', stage: 'dev', dx: 1, dy: -1 },
  { id: 'arena', name: 'Esports Arena', kind: 'stage', stage: 'arena', dx: 0, dy: 1 },
]);

export const STAGES = Object.freeze([
  { id: 'main', name: 'PixelCon Hall', color: '#ff4fb4' },
  { id: 'indie', name: 'Sân khấu Indie', color: '#ffb02e' },
  { id: 'dev', name: 'Dev Talk Dome', color: '#38e1ff' },
  { id: 'arena', name: 'Esports Arena', color: '#9dff5c' },
]);
export const stageById = (id) => STAGES.find((s) => s.id === id);
