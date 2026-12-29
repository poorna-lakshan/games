'use strict';
// Online play. Both devices connect out to public relay servers, so it works even when a phone or
// home network blocks direct connections. Every message goes through all servers; copies are dropped.
(() => {
const SERVERS = [['wss://broker.emqx.io:8084/mqtt'], ['wss://broker.hivemq.com:8884/mqtt'], ['wss://public.cloud.shiftr.io:443', { username: 'public', password: 'public' }]];
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', LOOSE = new Set(['aim']); // "aim" may be lost, everything else is re-sent until it arrives
const WAIT = { server: 15000, join: 40000, weak: 7000, left: 60000 };
const random = n => Array.from(crypto.getRandomValues(new Uint32Array(n)), v => LETTERS[v % LETTERS.length]).join('');
const enc = new TextEncoder(), dec = new TextDecoder(), sha = s => crypto.subtle.digest('SHA-256', enc.encode(s));
class Net {
  constructor(on) { this.on = on; this.id = random(12); this.links = []; this.other = null; this.closed = false; this.out = []; this.seq = 0; this.got = 0; this.n = 0; this.last = 0; this.isWeak = false; this.timers = []; }
  host() { this.isHost = true; this.open(random(6)); }
  join(code) { this.open(code); }
  async open(code) {
    try {
      if (typeof mqtt === 'undefined' || !crypto.subtle || !navigator.onLine) throw new Error('offline');
      this.topic = 'teakball/' + Array.from(new Uint8Array(await sha('teak-ball v3 topic ' + code)).slice(0, 12), b => b.toString(16).padStart(2, '0')).join('');
      this.key = await crypto.subtle.importKey('raw', await sha('teak-ball key ' + code), 'AES-GCM', false, ['encrypt', 'decrypt']);
    } catch { this.fail('offline'); return; }
    if (this.closed) return; let ready = false;
    this.limit = setTimeout(() => this.fail('offline'), WAIT.server);
    for (const [url, o] of SERVERS) {
      const c = mqtt.connect(url, { ...o, connectTimeout: 9000, reconnectPeriod: 1500, keepalive: 20, clean: true }); this.links.push(c);
      c.on('error', () => {}); c.on('message', (t, d) => this.receive(d));
      c.on('connect', () => c.subscribe(this.topic, e => {
        if (e || this.closed) return; if (!this.other && !this.isHost) this.post({ k: 'join' }); if (ready) return; ready = true; clearTimeout(this.limit);
        if (this.isHost) this.on.code(code); else this.limit = setTimeout(() => this.fail('noRoom'), WAIT.join);
      }));
    }
    let beat = Date.now();
    this.timers.push(setInterval(() => {
      const now = Date.now(); if (now - beat > 5000) this.heard = now; beat = now; // this device was asleep: give the other side time
      if (!this.other) { if (!this.isHost && ready) this.post({ k: 'join' }); return; }
      if (this.out.length) for (const m of this.out) this.post(m); else this.post({ k: 'ping' });
      const quiet = now - this.heard, weak = quiet > WAIT.weak; if (weak !== this.isWeak) { this.isWeak = weak; this.on.weak(weak); } if (quiet > WAIT.left) this.fail('left');
    }, 1500));
    this.wake = () => { if (document.visibilityState === 'visible') for (const c of this.links) if (!c.connected && !c.disconnecting) c.reconnect(); };
    this.gone = () => this.post({ k: 'bye' }); document.addEventListener('visibilitychange', this.wake); addEventListener('pagehide', this.gone);
  }
  async post(m) { // encrypt and send through every server that is connected
    if (!this.key) return; const iv = crypto.getRandomValues(new Uint8Array(12)), n = ++this.n;
    const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, enc.encode(JSON.stringify({ ...m, f: this.id, to: m.to || this.other, a: this.got, n })))), d = new Uint8Array(12 + body.length); d.set(iv); d.set(body, 12);
    for (const c of this.links) if (c.connected) c.publish(this.topic, d);
  }
  async receive(d) {
    let m; try { if (d.length > 20000) return; m = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: d.slice(0, 12) }, this.key, d.slice(12)))); } catch { return; }
    if (this.closed || !m || typeof m.f !== 'string' || m.f === this.id) return;
    if (m.k === 'join' && this.isHost) { if (!this.other) this.pair(m.f); if (this.other === m.f) this.post({ k: 'ok' }); else this.post({ k: 'full', to: m.f }); return; }
    if (m.to !== this.id) return; if (m.k === 'ok' && !this.isHost && !this.other) this.pair(m.f); if (m.k === 'full' && !this.other) { this.fail('full'); return; }
    if (m.f !== this.other) return; this.heard = Date.now();
    if (Number.isInteger(m.a)) this.out = this.out.filter(o => o.s > m.a);
    if (m.k === 'bye') { this.fail('left'); return; } const x = m.m, good = x && typeof x === 'object' && typeof x.t === 'string';
    if (m.k === 'loose' && good && m.n > this.last) { this.last = m.n; this.on.message(x); }
    if (m.k === 'data' && good) { const fresh = m.s === this.got + 1; if (fresh) this.got = m.s; this.post({ k: 'ping' }); if (fresh) this.on.message(x); }
  }
  pair(id) { this.other = id; this.heard = Date.now(); clearTimeout(this.limit); this.on.connect(); }
  send(x) { if (this.closed || !this.other) return; if (LOOSE.has(x.t)) { this.post({ k: 'loose', m: x }); return; } const m = { k: 'data', s: ++this.seq, m: x }; this.out.push(m); this.post(m); }
  fail(kind) { if (this.closed) return; this.close(kind === 'left'); this.on.error(kind); }
  close(quiet) {
    if (this.closed) return; if (!quiet && this.other) this.post({ k: 'bye' }); this.closed = true; clearTimeout(this.limit); this.timers.forEach(clearInterval);
    document.removeEventListener('visibilitychange', this.wake); removeEventListener('pagehide', this.gone); setTimeout(() => this.links.forEach(c => c.end(true)), 400); // let the goodbye go out first
  }
}
TB.Net = Net;
})();
