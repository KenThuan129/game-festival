// Giao thức realtime (JSON qua WebSocket). Mỗi tin nhắn là { t: <mã>, ...dữ liệu }.
// Khi đổi giao thức, tăng PROTOCOL_VERSION để client cũ được yêu cầu tải lại trang.

export const PROTOCOL_VERSION = 3;

// Client -> Server
export const C = Object.freeze({
  JOIN: 'j',    // { v, name, skin, uid }
  MOVE: 'm',    // { x, y, d: -1|1, mv: 0|1 }
  VIEW: 'v',    // { w, h } kích thước khung nhìn (px thế giới) để tính vùng quan tâm
  CHAT: 'c',    // { ch: 'near'|'global', text }
  REACT: 'r',   // { e }
  WARP: 'w',    // { to: 'booth:<slot>' | 'landmark:<id>' }
  PING: 'p',    // { n }
});

// Server -> Client
export const S = Object.freeze({
  WELCOME: 'W', // { id, now, me: player, online }
  SNAP: 'S',    // { a: [[id,x,y,d,mv,skin,name]] vào tầm nhìn, u: [[id,x,y,d,mv]] cập nhật, r: [id] rời tầm nhìn }
  CHAT: 'C',    // { id, name, ch, text }
  REACT: 'R',   // { id, e }
  TOAST: 'T',   // { text, kind }
  ANNOUNCE: 'A',// { text }
  CORRECT: 'X', // { x, y } máy chủ sửa vị trí
  ONLINE: 'O',  // { n }
  PONG: 'P',    // { n, now }
  ERROR: 'E',   // { code, text }
});

export const ERR = Object.freeze({
  FULL: 'full',
  VERSION: 'version',
  RATE: 'rate',
  BAD: 'bad',
});
