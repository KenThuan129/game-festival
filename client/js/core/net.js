// Kết nối realtime: tự kết nối lại với backoff, đo độ trễ, phát sự kiện theo mã tin nhắn.
import { C, S, PROTOCOL_VERSION } from '../../shared/protocol.js';
import { app, bus } from './store.js';

export class Net {
  constructor() {
    this.ws = null;
    this.delay = 1000;
    this.rtt = 0;
    this.pingN = 0;
    this.closedByUser = false;
    this.fatal = false;
  }

  // Nhận một tin từ server (hoặc phòng giả lập ở bản tĩnh) và phát lên bus.
  dispatch(m) {
    if (m.t === S.PONG) { this.rtt = Date.now() - this.pingAt; app.clock.offset = m.now + this.rtt / 2 - Date.now(); return; }
    if (m.t === S.ERROR && (m.code === 'version' || m.code === 'full')) this.fatal = true;
    bus.emit('msg:' + m.t, m);
  }

  async connect() {
    if (app.offline) {
      const { LocalRoom } = await import('./local.js');
      this.local = new LocalRoom((m) => this.dispatch(m));
      bus.emit('net:open');
      this.send({ t: C.JOIN, v: PROTOCOL_VERSION, name: app.me.name, skin: app.me.skin, uid: app.me.uid });
      return;
    }
    const url = new URL('ws', location.href.replace(/[^/]*$/, ''));
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = (this.ws = new WebSocket(url));
    ws.onopen = () => {
      this.delay = 1000;
      this.send({ t: C.JOIN, v: PROTOCOL_VERSION, name: app.me.name, skin: app.me.skin, uid: app.me.uid });
      bus.emit('net:open');
    };
    ws.onmessage = (e) => {
      let m;
      try { m = JSON.parse(e.data); } catch { return; }
      this.dispatch(m);
    };
    ws.onclose = () => {
      bus.emit('net:close');
      if (this.closedByUser || this.fatal) return;
      setTimeout(() => this.connect(), this.delay);
      this.delay = Math.min(15000, this.delay * 1.8);
    };
    clearInterval(this.pinger);
    this.pinger = setInterval(() => this.ping(), 10000);
  }

  ping() { this.pingAt = Date.now(); this.send({ t: C.PING, n: ++this.pingN }); }

  get ready() { return !!this.local || this.ws?.readyState === 1; }

  send(obj) {
    if (this.local) this.local.handle(obj);
    else if (this.ready) this.ws.send(JSON.stringify(obj));
  }
}

export const net = new Net();
