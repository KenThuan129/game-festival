// Test tải: mở N kết nối WebSocket giả lập người chơi đi lại, chat, rồi in thống kê server.
// Cách dùng: node tools/loadtest.mjs [N=1000] [url=ws://localhost:3000/ws] [giây=30]
import { PROTOCOL_VERSION, C, S } from '../shared/protocol.js';

const N = +(process.argv[2] || 1000);
const URL = process.argv[3] || 'ws://localhost:3000/ws';
const SECS = +(process.argv[4] || 30);
const HTTP = URL.replace(/^ws/, 'http').replace(/\/ws$/, '');

let open = 0, msgs = 0, bytes = 0, corrections = 0, errors = 0;
const bots = [];

function bot(i) {
  const ws = new WebSocket(URL);
  const b = { ws, x: 0, y: 0, dx: 1, dy: 0 };
  ws.onopen = () => { open++; ws.send(JSON.stringify({ t: C.JOIN, v: PROTOCOL_VERSION, name: 'bot' + i, skin: i % 5, uid: 'loadtest-bot-' + i })); };
  ws.onmessage = (e) => {
    msgs++; bytes += e.data.length;
    const m = JSON.parse(e.data);
    if (m.t === S.WELCOME) { b.x = m.me[1]; b.y = m.me[2]; ws.send(JSON.stringify({ t: C.VIEW, w: 960, h: 600 })); }
    if (m.t === S.CORRECT) { corrections++; b.x = m.x; b.y = m.y; const a = Math.random() * 6.28; b.dx = Math.cos(a); b.dy = Math.sin(a); }
  };
  ws.onerror = () => { errors++; };
  ws.onclose = () => { open--; };
  bots.push(b);
}

for (let i = 0; i < N; i++) { bot(i); if (i % 50 === 49) await new Promise((r) => setTimeout(r, 250)); }

const step = setInterval(() => {
  for (const b of bots) {
    if (b.ws.readyState !== 1 || !b.x) continue;
    if (Math.random() < 0.02) { const a = Math.random() * 6.28; b.dx = Math.cos(a); b.dy = Math.sin(a); }
    b.x += b.dx * 7; b.y += b.dy * 7;
    b.ws.send(JSON.stringify({ t: C.MOVE, x: b.x, y: b.y, d: b.dx < 0 ? -1 : 1, mv: 1 }));
    if (Math.random() < 0.002) b.ws.send(JSON.stringify({ t: C.CHAT, ch: 'near', text: 'xin chào!' }));
  }
}, 66);

const t0 = Date.now();
const report = setInterval(async () => {
  const h = await fetch(HTTP + '/api/health').then((r) => r.json()).catch(() => ({}));
  console.log(`t=${Math.round((Date.now() - t0) / 1000)}s open=${open} online=${h.online} tick=${h.tickMs}ms max=${h.maxTickMs}ms rss=${h.rssMB}MB recv=${(bytes / 1048576).toFixed(1)}MB msgs=${msgs} corrections=${corrections} errors=${errors}`);
}, 5000);

setTimeout(() => { clearInterval(step); clearInterval(report); for (const b of bots) b.ws.close(); setTimeout(() => process.exit(0), 500); }, SECS * 1000);
