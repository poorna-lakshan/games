'use strict';
// All sounds are made in code, so there are no audio files to load.
(() => {
let c = null, out, amb, buf, birdTimer = 0; const vol = { fx: 1, amb: 1 }; const R = (a, b) => a + Math.random() * (b - a);
function init() {
  if (c) { if (c.state === 'suspended') c.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  try { c = new AC(); } catch { c = null; return; }
  out = c.createGain(); amb = c.createGain(); out.gain.value = vol.fx; amb.gain.value = vol.amb; out.connect(c.destination); amb.connect(c.destination);
  buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(); // breeze in the palms
  s.buffer = buf; s.loop = true; f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 0.5; g.gain.value = 0.02; l.frequency.value = 0.13; lg.gain.value = 0.012; l.connect(lg).connect(g.gain); s.connect(f).connect(g).connect(amb); s.start(); l.start();
}
function hiss(type, freq, v, dur, delay = 0, q = 0.8, to = out, end = freq) {
  if (!c) return; const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + delay; s.buffer = buf; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(end, t + dur);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(f).connect(g).connect(to); s.start(t, Math.random()); s.stop(t + dur);
}
function tone(freq, v, dur, delay = 0, end = freq, type = 'sine', to = out) {
  if (!c) return; const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + delay; o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(end, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.connect(g).connect(to); o.start(t); o.stop(t + dur);
}
const raban = (low, d, v = 0.35) => { tone(low ? 125 : 270, v, 0.2, d, low ? 70 : 190); hiss('lowpass', low ? 500 : 1500, v * 0.4, 0.06, d); };
const sound = {
  init, suspend: () => c && c.suspend(), resume: () => c && c.resume(),
  volume(fx, a) { vol.fx = fx; vol.amb = a; if (c) { out.gain.value = fx; amb.gain.value = a; } },
  throwBall: p => hiss('bandpass', 500, 0.18 + p * 0.15, 0.32, 0, 1, out, 1700),
  hit(type, speed) {
    const v = Math.min(0.5, 0.06 + speed * 0.045);
    if (type === 'ground') { tone(95, v, 0.13, 0, 55); hiss('lowpass', 420, v * 0.7, 0.09); }
    else if (type === 'coconut') { tone(230, v, 0.11, 0, 150); hiss('lowpass', 900, v * 0.4, 0.05); }
    else { tone(R(620, 700), v * 0.8, 0.09, 0, 520, 'triangle'); tone(R(1080, 1200), v * 0.3, 0.05); hiss('bandpass', 1900, v * 0.4, 0.03); }
  },
  smash() { hiss('highpass', 2300, 0.4, 0.2); for (let i = 0; i < 6; i++) tone(R(1300, 3300), 0.07, R(0.05, 0.16), R(0, 0.16), undefined, 'triangle'); },
  cheer(big) { for (let i = 0; i < (big ? 22 : 8); i++) { const f = R(420, 800), d = R(0, big ? 1.1 : 0.4); tone(f, 0.035, R(0.2, 0.45), d, f * R(1.2, 1.5), 'sawtooth'); hiss('bandpass', R(1200, 2600), 0.05, 0.06, R(0, big ? 1.6 : 0.6)); } },
  win() { [0, 0.2, 0.3, 0.4, 0.6, 0.8, 0.9, 1, 1.2, 1.3, 1.4, 1.6].forEach((t, i) => raban(i % 3 === 0, t)); this.cheer(true); },
  turn() { raban(true, 0, 0.25); raban(false, 0.13, 0.2); }, click() { raban(false, 0, 0.13); },
  update(dt) { // village birds, at random
    if (!c || (birdTimer -= dt) > 0) return; birdTimer = R(1.2, 4.5); const f = R(1700, 3400), n = 1 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) tone(f * R(0.95, 1.05), 0.018, 0.12, i * 0.16, f * R(1.1, 1.4), 'sine', amb);
    if (Math.random() < 0.08) [[620, 0], [760, 0.16], [900, 0.3], [700, 0.62]].forEach(([a, d], i) => tone(a, 0.016, i === 3 ? 0.5 : 0.17, d, a * (i === 3 ? 0.75 : 1.05), 'sawtooth', amb)); // rooster far away
  },
};
TB.sound = sound;
})();
