// Lưu trữ JSON đơn giản cho MVP. Bản production thay bằng Postgres (xem docs/ARCHITECTURE.md).
import fs from 'node:fs';
import path from 'node:path';
import * as seed from './seed.js';

const FILE = process.env.DB_FILE || path.resolve(process.cwd(), 'data', 'db.json');

function fresh() {
  return {
    games: seed.games.map((g) => ({ ...g, wishlists: 0, owners: 0, reviews: [], leaderboard: [] })),
    threads: seed.threads,
    users: {},          // uid -> { name, wishlist: [], library: [] }
    announcements: [],
  };
}

let db;
try {
  db = JSON.parse(fs.readFileSync(FILE, 'utf8'));
} catch {
  db = fresh();
}

let timer = null;
export function save() {
  if (timer) return;
  timer = setTimeout(() => {
    timer = null;
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    fs.writeFileSync(FILE + '.tmp', JSON.stringify(db));
    fs.renameSync(FILE + '.tmp', FILE);
  }, 300);
}

export function user(uid) {
  if (!uid || typeof uid !== 'string' || uid.length > 64) return null;
  if (!db.users[uid]) db.users[uid] = { name: 'Khách', wishlist: [], library: [] };
  return db.users[uid];
}

export default () => db;
