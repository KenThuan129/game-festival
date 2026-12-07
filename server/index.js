// Điểm khởi động PixelCon: nạp dữ liệu, dựng thế giới, mở HTTP + WebSocket.
import http from 'node:http';
import path from 'node:path';
import { config } from './config.js';
import { log } from './lib/log.js';
import { clientIp, sendJson, SECURITY_HEADERS } from './lib/http.js';
import { RateLimiter } from './lib/ratelimit.js';
import { JsonStore } from './data/db.js';
import { generateEvents } from './data/seed/events.js';
import { Catalog } from './services/catalog.js';
import { Users } from './services/users.js';
import { Forum } from './services/forum.js';
import { createWorld } from './services/world.js';
import { createRouter } from './api/routes.js';
import { createStatic } from './http/static.js';
import { acceptUpgrade } from './realtime/ws.js';
import { Room } from './realtime/room.js';
import { createSchedule } from '../shared/schedule.js';
import { NET } from '../shared/config.js';

export function createServer(overrides = {}) {
  const cfg = { ...config, ...overrides, schedule: { ...config.schedule, ...(overrides.schedule || {}) } };
  const store = new JsonStore(path.join(cfg.dataDir, 'db.json'), log);
  const catalog = new Catalog({ store, dataDir: cfg.dataDir, total: cfg.boothCount, log });
  const { world, layout } = createWorld(catalog, cfg.worldSeed);
  const users = new Users(store);
  const forum = new Forum(store);
  const epoch = Date.UTC(2026, 0, 1);
  const schedule = createSchedule({ events: generateEvents(catalog.games), epoch, ...cfg.schedule });
  schedule.epoch = epoch;
  const room = new Room({ world, log, maxPlayers: cfg.maxPlayers });
  const limiter = new RateLimiter(3, 20);
  const router = createRouter({ catalog, users, forum, schedule, layout, room, store, config: cfg, limiter });
  const statics = createStatic([['/', path.join(cfg.root, 'client')], ['/shared/', path.join(cfg.root, 'shared')]], cfg);
  const wsLimiter = new RateLimiter(cfg.wsConnPerSec, cfg.wsConnBurst);

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    const ip = clientIp(req, cfg.trustProxy);
    if (url.pathname.startsWith('/api/')) {
      if (!(await router.handle(req, res, url, { ip, log }))) sendJson(res, 404, { error: 'Không có API này' });
      return;
    }
    if ((req.method === 'GET' || req.method === 'HEAD') && statics.serve(req, res, url.pathname)) return;
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8', ...SECURITY_HEADERS });
    res.end('Không tìm thấy');
  });

  server.on('upgrade', (req, sock) => {
    const url = new URL(req.url, 'http://x');
    const ip = clientIp(req, cfg.trustProxy);
    if (url.pathname !== '/ws' || !wsLimiter.take(ip)) return sock.destroy();
    const ws = acceptUpgrade(req, sock, { idleMs: NET.IDLE_TIMEOUT_MS, pingMs: NET.PING_MS });
    if (ws) room.connect(ws, ip);
  });

  const stop = () => new Promise((resolve) => {
    room.stop();
    store.flush();
    server.close(() => resolve());
    setTimeout(resolve, 2000).unref();
  });

  return { server, stop, world, catalog, schedule, room, store, config: cfg };
}

// Chạy trực tiếp: node server/index.js
if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('server/index.js')) {
  const app = createServer();
  app.server.listen(config.port, config.host, () => {
    log.info('PixelCon sẵn sàng', {
      url: `http://localhost:${config.port}`, booths: app.catalog.games.length, events: app.schedule.events.length,
      world: `${app.world.w}x${app.world.h}`, schedule: config.schedule.mode, admin: config.production ? '(ẩn)' : config.adminToken,
    });
  });
  const shutdown = async (sig) => { log.info('Đang tắt', { sig }); await app.stop(); process.exit(0); };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
