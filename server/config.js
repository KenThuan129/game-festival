// Cấu hình server, đọc từ biến môi trường. Xem .env.example để biết mô tả từng biến.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = process.env;
const int = (v, d) => (Number.isFinite(parseInt(v, 10)) ? parseInt(v, 10) : d);
const num = (v, d) => (Number.isFinite(parseFloat(v)) ? parseFloat(v) : d);

const production = env.NODE_ENV === 'production';

export const config = Object.freeze({
  root: ROOT,
  production,
  host: env.HOST || '0.0.0.0',
  port: int(env.PORT, 3000),
  dataDir: path.resolve(ROOT, env.DATA_DIR || 'data'),
  adminToken: env.ADMIN_TOKEN || (production ? '' : 'pixelcon-admin'),
  worldSeed: int(env.WORLD_SEED, 2026),
  boothCount: Math.max(8, Math.min(2000, int(env.BOOTH_COUNT, 520))),
  maxPlayers: int(env.MAX_PLAYERS, 1000),
  schedule: {
    mode: env.SCHEDULE_MODE === 'daily' ? 'daily' : 'loop',
    loopScale: num(env.LOOP_SCALE, 0.12),
    tzOffsetMin: int(env.TZ_OFFSET_MIN, 420),
    dayStartMin: int(env.DAY_START_MIN, 540),
  },
  trustProxy: env.TRUST_PROXY === '1',
  wsConnPerSec: num(env.WS_CONN_PER_SEC, 5),
  wsConnBurst: int(env.WS_CONN_BURST, 60),
  logLevel: env.LOG_LEVEL || (production ? 'info' : 'debug'),
});

if (production && !config.adminToken) {
  console.warn('[config] ADMIN_TOKEN chưa được đặt: API quản trị bị tắt.');
}
