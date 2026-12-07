// Hằng số dùng chung cho client và server. Mọi con số "ma thuật" nằm ở đây.

export const WORLD = Object.freeze({
  CELL: 8,            // ô lưới va chạm (px)
  CHUNK: 512,         // kích thước chunk vẽ và chỉ mục không gian (px)
  BLOCK_W: 600,       // kích thước một khối phố
  BLOCK_H: 520,
  STREET: 64,         // bề rộng đường giữa các khối
  BOOTHS_PER_BLOCK: 12,
});

export const MOVE = Object.freeze({
  SPEED: 110,         // px/giây
  SPRINT: 1.7,        // hệ số chạy nhanh (giữ Shift)
  HITBOX_W: 10,
  HITBOX_H: 5,
});

export const NET = Object.freeze({
  TICK_MS: 66,        // ~15 snapshot/giây
  MOVE_SEND_MS: 66,
  AOI_CELL: 256,      // ô lưới quản lý vùng quan tâm
  AOI_MARGIN: 200,    // vùng đệm quanh khung nhìn
  MAX_VIEW_W: 2400,
  MAX_VIEW_H: 1600,
  MAX_VISIBLE: 120,   // tối đa số người chơi gửi cho một client mỗi tick
  NEARBY_CHAT_RADIUS: 700,
  WARP_COOLDOWN_MS: 2500,
  IDLE_TIMEOUT_MS: 60000,
  PING_MS: 20000,
});

export const LIMITS = Object.freeze({
  NAME: 16,
  CHAT: 160,
  REVIEW: 500,
  THREAD_TITLE: 120,
  THREAD_BODY: 4000,
  REPLY: 2000,
  SKINS: 5,
  PAGE_SIZE: 24,
  PAGE_MAX: 60,
});

export const REACTIONS = Object.freeze(['👏', '🔥', '❤️', '😂', '🎉', '😮']);
