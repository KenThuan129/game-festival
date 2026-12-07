// Kiểm thử tích hợp: REST API + WebSocket trên server thật (cổng ngẫu nhiên, dữ liệu tạm).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer } from '../server/index.js';
import { C, S, PROTOCOL_VERSION } from '../shared/protocol.js';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pixelcon-test-'));
const app = createServer({ dataDir, port: 0, boothCount: 520, wsConnPerSec: 100, wsConnBurst: 100 });
await new Promise((ok) => app.server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${app.server.address().port}`;
const H = { 'x-uid': 'test-user-0001', 'content-type': 'application/json' };
const get = async (p) => { const r = await fetch(base + p, { headers: H }); return [r.status, await r.json()]; };
const post = async (p, body = {}) => { const r = await fetch(base + p, { method: 'POST', headers: H, body: JSON.stringify({ name: 'Tester', ...body }) }); return [r.status, await r.json()]; };

test.after(async () => { await app.stop(); fs.rmSync(dataDir, { recursive: true, force: true }); });

test('meta, booths và events', async () => {
  const [, meta] = await get('/api/meta');
  assert.equal(meta.protocol, PROTOCOL_VERSION);
  assert.equal(meta.totals.games, 520);
  assert.equal(meta.totals.events, 60);
  const [, booths] = await get('/api/booths');
  assert.equal(booths.length, 520);
  const r = await fetch(base + '/api/booths', { headers: { 'if-none-match': (await fetch(base + '/api/booths')).headers.get('etag') } });
  assert.equal(r.status, 304);
});

test('tìm game có phân trang và lọc', async () => {
  const [, p1] = await get('/api/games?limit=24&page=1');
  assert.equal(p1.items.length, 24);
  assert.equal(p1.total, 520);
  const [, p2] = await get('/api/games?limit=24&page=2');
  assert.notEqual(p1.items[0].id, p2.items[0].id);
  const [, f] = await get('/api/games?district=indie&q=lantern');
  assert.ok(f.items.every((g) => g.district === 'indie'));
  const [, big] = await get('/api/games?limit=9999');
  assert.ok(big.items.length <= 60, 'giới hạn kích thước trang');
});

test('wishlist, thư viện, đánh giá, điểm demo', async () => {
  const id = 'lantern-drift';
  assert.equal((await post(`/api/games/${id}/wishlist`))[1].wished, true);
  assert.equal((await post(`/api/games/${id}/library`))[1].owned, true);
  assert.equal((await post(`/api/games/${id}/reviews`, { text: 'Rất hay', stars: 5 }))[0], 200);
  const [, sc] = await post(`/api/games/${id}/score`, { score: 42 });
  assert.equal(sc.rank, 1);
  const [, d] = await get(`/api/games/${id}`);
  assert.equal(d.reviews[0].author, 'Tester');
  assert.equal(d.reviews[0].uid, undefined, 'không lộ uid');
  const [, lib] = await get('/api/games?library=owned');
  assert.deepEqual(lib.items.map((g) => g.id), [id]);
});

test('diễn đàn: tạo, trả lời, vote, không lộ uid', async () => {
  const [st, t] = await post('/api/forum', { cat: 'general', title: 'Chủ đề kiểm thử', body: 'Nội dung kiểm thử' });
  assert.equal(st, 200);
  assert.equal(t.uid, undefined);
  const [, r] = await post(`/api/forum/${t.id}/replies`, { body: 'Trả lời' });
  assert.equal(r.replies.length, 1);
  assert.equal((await post(`/api/forum/${t.id}/vote`))[1].votes, 1);
  const [bad] = await post('/api/forum', { title: 'x', body: 'y' });
  assert.equal(bad, 400);
});

test('quản trị cần token', async () => {
  const [st] = await post('/api/admin/announce', { text: 'hi', token: 'sai' });
  assert.equal(st, 403);
});

function client() {
  const ws = new WebSocket(base.replace('http', 'ws') + '/ws');
  const q = [];
  let wake = null;
  ws.onmessage = (e) => { q.push(JSON.parse(e.data)); wake?.(); };
  const next = async (t, ms = 3000) => {
    const end = Date.now() + ms;
    for (;;) {
      const i = q.findIndex((m) => m.t === t);
      if (i >= 0) return q.splice(i, 1)[0];
      if (Date.now() > end) throw new Error('hết giờ chờ ' + t);
      await new Promise((ok) => { wake = ok; setTimeout(ok, 50); });
    }
  };
  return { ws, next, send: (m) => ws.send(JSON.stringify(m)), open: new Promise((ok) => (ws.onopen = ok)) };
}

test('websocket: vào phòng, thấy nhau, chặn đi xuyên tường, dịch chuyển hợp lệ', async () => {
  const a = client(), b = client();
  await Promise.all([a.open, b.open]);
  a.send({ t: C.JOIN, v: PROTOCOL_VERSION, name: 'A', skin: 0, uid: 'ws-test-a-0001' });
  b.send({ t: C.JOIN, v: PROTOCOL_VERSION, name: 'B', skin: 1, uid: 'ws-test-b-0001' });
  const wa = await a.next(S.WELCOME), wb = await b.next(S.WELCOME);
  a.send({ t: C.VIEW, w: 960, h: 600 });
  let seen = false;
  for (let i = 0; i < 10 && !seen; i++) { const s = await a.next(S.SNAP); seen = (s.a || []).some((p) => p[0] === wb.id); }
  assert.ok(seen, 'A phải thấy B ở cổng');
  // dịch chuyển xa bằng move -> bị sửa
  a.send({ t: C.MOVE, x: wa.me[1] + 2000, y: wa.me[2], d: 1, mv: 1 });
  const fix = await a.next(S.CORRECT);
  assert.ok(Math.abs(fix.x - wa.me[1]) < 50);
  // warp hợp lệ
  a.send({ t: C.WARP, to: 'booth:10' });
  const w = await a.next(S.CORRECT);
  assert.equal(w.warp, 1);
  const t = (await import('../shared/world/layout.js')).warpTarget(app.world, 'booth:10');
  assert.ok(Math.abs(w.x - t.x) <= 8 && w.y === t.y, 'tới đúng booth (lệch ngẫu nhiên ≤ 8px để không chồng người)');
  // phiên bản cũ bị từ chối
  const c = client(); await c.open;
  c.send({ t: C.JOIN, v: 0, name: 'C', uid: 'ws-test-c-0001' });
  assert.equal((await c.next(S.ERROR)).code, 'version');
  a.ws.close(); b.ws.close(); c.ws.close();
});
