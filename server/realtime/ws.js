// WebSocket server tối giản theo RFC 6455, không phụ thuộc thư viện ngoài.
// Có: giới hạn kích thước khung, ping/pong giữ kết nối, timeout khi im lặng, chống nghẽn (backpressure).
import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX_PAYLOAD = 8 * 1024;
const SOFT_BUFFER = 256 * 1024;    // vượt mức này thì bỏ qua gói "có thể mất" (snapshot)
const HARD_BUFFER = 4 * 1024 * 1024; // vượt mức này thì ngắt client quá chậm

export class Socket extends EventEmitter {
  constructor(sock, { idleMs, pingMs }) {
    super();
    this.sock = sock;
    this.buf = Buffer.alloc(0);
    this.frag = [];
    this.open = true;
    this.lastSeen = Date.now();
    sock.setNoDelay(true);
    sock.on('data', (d) => this.onData(d));
    sock.on('close', () => this.terminate());
    sock.on('error', () => this.terminate());
    this.heartbeat = setInterval(() => {
      if (Date.now() - this.lastSeen > idleMs) return this.close(1001);
      this.frame(0x9, Buffer.alloc(0));
    }, pingMs);
  }

  onData(chunk) {
    this.lastSeen = Date.now();
    this.buf = this.buf.length ? Buffer.concat([this.buf, chunk]) : chunk;
    while (this.buf.length >= 2) {
      const b0 = this.buf[0], b1 = this.buf[1];
      const fin = (b0 & 0x80) !== 0, op = b0 & 0x0f, masked = (b1 & 0x80) !== 0;
      let len = b1 & 0x7f, off = 2;
      if (len === 126) { if (this.buf.length < 4) return; len = this.buf.readUInt16BE(2); off = 4; }
      else if (len === 127) return this.close(1009);
      if (len > MAX_PAYLOAD) return this.close(1009);
      if (!masked) return this.close(1002);
      if (this.buf.length < off + 4 + len) return;
      const mask = this.buf.subarray(off, off + 4);
      const data = Buffer.from(this.buf.subarray(off + 4, off + 4 + len));
      for (let i = 0; i < data.length; i++) data[i] ^= mask[i & 3];
      this.buf = this.buf.subarray(off + 4 + len);

      if (op === 0x8) return this.close(1000);
      if (op === 0x9) { this.frame(0xa, data); continue; }
      if (op === 0xa) continue;
      if (op === 0x1 || op === 0x0) {
        this.frag.push(data);
        if (this.frag.reduce((a, b) => a + b.length, 0) > MAX_PAYLOAD) return this.close(1009);
        if (fin) {
          const msg = Buffer.concat(this.frag).toString('utf8');
          this.frag = [];
          this.emit('message', msg);
        }
      } else return this.close(1003);
    }
  }

  get buffered() { return this.sock.writableLength; }

  frame(op, payload) {
    if (!this.open) return false;
    if (this.buffered > HARD_BUFFER) { this.terminate(); return false; }
    const len = payload.length;
    let head;
    if (len < 126) head = Buffer.from([0x80 | op, len]);
    else if (len < 65536) { head = Buffer.alloc(4); head[0] = 0x80 | op; head[1] = 126; head.writeUInt16BE(len, 2); }
    else { head = Buffer.alloc(10); head[0] = 0x80 | op; head[1] = 127; head.writeBigUInt64BE(BigInt(len), 2); }
    this.sock.cork();
    this.sock.write(head);
    this.sock.write(payload);
    process.nextTick(() => this.sock.uncork());
    return true;
  }

  // Gửi tin quan trọng (luôn gửi).
  send(data) { return this.frame(0x1, Buffer.from(typeof data === 'string' ? data : JSON.stringify(data))); }

  // Gửi tin có thể bỏ qua khi client đang nghẽn (ví dụ snapshot vị trí).
  sendVolatile(data) {
    if (this.buffered > SOFT_BUFFER) return false;
    return this.send(data);
  }

  close(code = 1000) {
    if (!this.open) return;
    const p = Buffer.alloc(2); p.writeUInt16BE(code, 0);
    try { this.frame(0x8, p); } catch { /* bỏ qua */ }
    this.sock.end();
    this.terminate();
  }

  terminate() {
    if (!this.open) return;
    this.open = false;
    clearInterval(this.heartbeat);
    this.sock.destroy();
    this.emit('close');
  }
}

export function acceptUpgrade(req, sock, opts) {
  const key = req.headers['sec-websocket-key'];
  if (!key || (req.headers.upgrade || '').toLowerCase() !== 'websocket') { sock.destroy(); return null; }
  const accept = crypto.createHash('sha1').update(key + GUID).digest('base64');
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' + `Sec-WebSocket-Accept: ${accept}\r\n\r\n`);
  return new Socket(sock, opts);
}
