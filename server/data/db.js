// Lưu trữ bền vững dạng file JSON (ghi nguyên tử, gom ghi). Đủ cho một máy chủ;
// khi cần nhiều máy chủ, thay lớp này bằng Postgres với cùng các hàm (xem docs/ARCHITECTURE.md).
import fs from 'node:fs';
import path from 'node:path';

const SCHEMA_VERSION = 2;

function empty() {
  return { version: SCHEMA_VERSION, users: {}, stats: {}, reviews: {}, scores: {}, threads: null, announcements: [] };
}

export class JsonStore {
  constructor(file, log) {
    this.file = file;
    this.log = log;
    this.timer = null;
    this.data = empty();
    try {
      const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (raw.version === SCHEMA_VERSION) this.data = { ...empty(), ...raw };
      else log.warn('db: khác phiên bản schema, bắt đầu dữ liệu mới', { found: raw.version });
    } catch (e) {
      if (e.code !== 'ENOENT') log.error('db: không đọc được file', { err: e.message });
    }
  }

  // Gom nhiều thay đổi trong 500ms thành một lần ghi.
  save() {
    if (this.timer) return;
    this.timer = setTimeout(() => { this.timer = null; this.flush(); }, 500);
  }

  flush() {
    clearTimeout(this.timer); this.timer = null;
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      const tmp = this.file + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(this.data));
      fs.renameSync(tmp, this.file);
    } catch (e) {
      this.log.error('db: ghi thất bại', { err: e.message });
    }
  }
}
