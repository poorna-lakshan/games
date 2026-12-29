'use strict';
// Online play between two browsers. PeerJS's free public server only introduces the players.
(() => {
const PREFIX = 'teak-ball-lk-', LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const newCode = () => { const a = new Uint32Array(6); crypto.getRandomValues(a); return Array.from(a, n => LETTERS[n % LETTERS.length]).join(''); };
class Net {
  constructor(on) { this.on = on; this.peer = null; this.conn = null; this.closed = false; this.timer = 0; }
  fail(kind) { if (this.closed) return; this.close(); this.on.error(kind); }
  open(id) {
    if (typeof Peer === 'undefined' || !navigator.onLine) { setTimeout(() => this.fail('offline')); return false; }
    this.peer = id ? new Peer(id) : new Peer(); this.timer = setTimeout(() => this.fail('timeout'), 20000);
    this.peer.on('error', e => this.fail(e.type === 'peer-unavailable' ? 'noRoom' : 'offline')); return true;
  }
  host() { const code = newCode(); if (!this.open(PREFIX + code)) return; this.peer.on('open', () => { clearTimeout(this.timer); this.on.code(code); }); this.peer.on('connection', c => { if (this.conn) c.on('open', () => c.close()); else this.attach(c); }); }
  join(code) { if (!this.open()) return; this.peer.on('open', () => this.attach(this.peer.connect(PREFIX + code, { reliable: true }))); }
  attach(c) {
    this.conn = c; c.on('open', () => { clearTimeout(this.timer); this.heard = Date.now(); this.beat = setInterval(() => { this.send({ t: 'ping' }); if (Date.now() - this.heard > 12000) this.fail('left'); }, 2000); addEventListener('pagehide', () => this.send({ t: 'bye' })); this.on.connect(); });
    c.on('data', d => { this.heard = Date.now(); if (d && d.t === 'bye') { this.fail('left'); return; } if (d && typeof d === 'object' && typeof d.t === 'string') this.on.message(d); });
    c.on('close', () => this.fail('left')); c.on('error', () => this.fail('left'));
  }
  send(m) { if (this.conn && this.conn.open) this.conn.send(m); }
  close() { if (!this.closed) this.send({ t: 'bye' }); this.closed = true; clearTimeout(this.timer); clearInterval(this.beat); const p = this.peer; if (p) setTimeout(() => p.destroy(), 150); /* let the goodbye go out first */ }
}
TB.Net = Net;
})();
