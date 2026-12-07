// Giới hạn tần suất dạng "xô token": mỗi khoá có `burst` lượt, hồi `perSec` lượt mỗi giây.

export class TokenBucket {
  constructor(perSec, burst) {
    this.perSec = perSec;
    this.burst = burst;
    this.tokens = burst;
    this.last = Date.now();
  }

  take(n = 1) {
    const now = Date.now();
    this.tokens = Math.min(this.burst, this.tokens + ((now - this.last) / 1000) * this.perSec);
    this.last = now;
    if (this.tokens < n) return false;
    this.tokens -= n;
    return true;
  }
}

// Nhiều khoá (ví dụ theo IP hoặc uid), tự dọn khoá cũ.
export class RateLimiter {
  constructor(perSec, burst, ttlMs = 10 * 60000) {
    this.perSec = perSec; this.burst = burst; this.ttl = ttlMs;
    this.map = new Map();
    this.timer = setInterval(() => this.sweep(), ttlMs).unref();
  }

  take(key, n = 1) {
    let b = this.map.get(key);
    if (!b) this.map.set(key, (b = new TokenBucket(this.perSec, this.burst)));
    return b.take(n);
  }

  sweep() {
    const cut = Date.now() - this.ttl;
    for (const [k, b] of this.map) if (b.last < cut) this.map.delete(k);
  }
}
