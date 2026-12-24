// Všechny zvuky se skládají přímo v prohlížeči, žádné soubory. Začnou až po prvním klepnutí.
import { store } from './store.js';

let ctx = null, out = null, eng = null, noise = null;
const AC = window.AudioContext || window.webkitAudioContext;

function unlock() {
  if (!AC) return;
  try {
    if (!ctx) {
      ctx = new AC();
      out = ctx.createGain();
      const comp = ctx.createDynamicsCompressor();
      out.connect(comp); comp.connect(ctx.destination);
      out.gain.value = store.get().muted ? 0 : .8;
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {});
  } catch { ctx = null; }
}
for (const e of ['pointerdown', 'pointerup', 'click']) addEventListener(e, unlock, true);
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {});
});

function tone(f, at, len, { type = 'triangle', vol = .25, to = f } = {}) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + .012);
  g.gain.exponentialRampToValueAtTime(.0001, t + len);
  o.connect(g); g.connect(out);
  o.start(t); o.stop(t + len + .03);
}
function hiss(at, len, freq, vol, q = 1) {
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; s.loop = true;
  f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(.0001, t + len);
  s.connect(f); f.connect(g); g.connect(out);
  s.start(t); s.stop(t + len + .03);
}
const bell = (f, at, len = .5) => { tone(f, at, len, { vol: .2 }); tone(f * 2.01, at, len * .6, { type: 'sine', vol: .09 }); };

const FX = {
  press() { tone(150, 0, .16, { type: 'square', vol: .2, to: 60 }); hiss(0, .06, 1800, .25); },
  tick() { tone(900, 0, .05, { type: 'square', vol: .05 }); },
  gift() {
    hiss(0, .5, 3000, .25, .6);
    // Rolničky, rolničky (lidovka z roku 1857)
    const E = 659, G = 784, C = 523, D = 587, b = .23;
    [[E, 0], [E, 1], [E, 2], [E, 4], [E, 5], [E, 6], [E, 8], [G, 9], [C, 10], [D, 11.5], [E, 12]].forEach(([f, i]) => bell(f, .25 + i * b, i === 12 ? 1.2 : .5));
  },
  ok() { bell(784, 0, .25); bell(1047, .1, .4); },
  bad() { tone(196, 0, .28, { type: 'sawtooth', vol: .14 }); tone(147, .22, .45, { type: 'sawtooth', vol: .14 }); },
  ring() { for (let i = 0; i < 8; i++) tone(i % 2 ? 1320 : 1050, i * .06, .07, { type: 'square', vol: .06 }); },
  hoop() { bell(1047, 0, .3); bell(1568, .08, .5); },
  touch() { hiss(0, .22, 260, .7); tone(90, 0, .16, { vol: .35, to: 50 }); },
  crash() { hiss(0, .5, 500, .9, .5); hiss(.12, .3, 1700, .5); tone(120, 0, .4, { type: 'square', vol: .2, to: 35 }); tone(420, .5, .5, { vol: .12, to: 180 }); },
  snip() { hiss(0, .05, 5200, .5); hiss(.08, .07, 3800, .5); bell(1175, .12, .3); bell(1568, .2, .5); },
  candy() { [1319, 1175, 1047, 880, 784].forEach((f, i) => tone(f, i * .05, .09, { vol: .16 })); hiss(0, .25, 4200, .15); },
  yay() { for (let i = 0; i < 6; i++) tone(520 + Math.random() * 380, i * .05, .4, { type: 'sine', vol: .07, to: 900 + Math.random() * 500 }); },
  horn() { tone(311, 0, .7, { type: 'sawtooth', vol: .13 }); tone(392, 0, .7, { type: 'sawtooth', vol: .1 }); },
  fire() { hiss(0, .3, 420, .16, .5); for (let i = 0; i < 3; i++) hiss(Math.random() * .25, .03, 1500 + Math.random() * 2500, .4); },
  land() { [523, 659, 784].forEach((f, i) => bell(f, i * .13, .5)); },
  pop() { tone(420, 0, .1, { vol: .28, to: 880 }); },
  no() { tone(180, 0, .16, { type: 'square', vol: .1, to: 140 }); },
  spread() { tone(520, 0, .14, { type: 'sawtooth', vol: .1, to: 260 }); tone(520, .15, .18, { type: 'sawtooth', vol: .1, to: 220 }); },
  blah() { for (let i = 0; i < 9; i++) tone(170 + Math.random() * 130, i * .2, .15, { type: 'sawtooth', vol: .07, to: 150 + Math.random() * 90 }); },
  win() { [523, 523, 523, 659, 784, 1047].forEach((f, i) => bell(f, [0, .12, .24, .38, .52, .7][i], i === 5 ? 1 : .35)); },
  lose() { [294, 277, 262, 247].forEach((f, i) => tone(f, i * .32, i === 3 ? .9 : .3, { type: 'sawtooth', vol: .12, to: i === 3 ? 220 : f })); },
  up() { [523, 659, 784, 1047, 1319].forEach((f, i) => bell(f, .5 + i * .09, .6)); },
};

export const sound = {
  play(name) {
    if (!ctx || ctx.state !== 'running' || store.get().muted) return;
    try { FX[name](); } catch { /* bez zvuku to jde taky */ }
  },
  get muted() { return !!store.get().muted; },
  toggle() {
    store.set({ muted: !store.get().muted });
    if (out) out.gain.value = store.get().muted ? 0 : .8;
  },
  vario(up) { if (ctx?.state === 'running' && !this.muted) tone(620 + up * 130, 0, .09, { type: 'square', vol: .05 }); },
  // Motor (nebo svist větroně); volá se každý snímek.
  engine(thr, speed, dist, glider, pitch = 1) {
    if (!ctx || ctx.state !== 'running') return;
    if (!eng) {
      const a = ctx.createOscillator(), b = ctx.createOscillator(), n = ctx.createBufferSource();
      const lp = ctx.createBiquadFilter(), g = ctx.createGain(), nf = ctx.createBiquadFilter(), ng = ctx.createGain();
      a.type = 'sawtooth'; b.type = 'square'; lp.type = 'lowpass';
      n.buffer = noise; n.loop = true; nf.type = 'bandpass'; nf.Q.value = .8;
      g.gain.value = ng.gain.value = 0;
      a.connect(lp); b.connect(lp); lp.connect(g); g.connect(out);
      n.connect(nf); nf.connect(ng); ng.connect(out);
      a.start(); b.start(); n.start();
      eng = { a, b, lp, g, nf, ng };
    }
    const t = ctx.currentTime, near = Math.min(1, 26 / Math.max(8, dist)), f = (48 + thr * 82 + speed * 1.2) * pitch;
    eng.a.frequency.setTargetAtTime(f, t, .08);
    eng.b.frequency.setTargetAtTime(f * 1.507, t, .08);
    eng.lp.frequency.setTargetAtTime(350 + thr * 1100, t, .1);
    eng.g.gain.setTargetAtTime(glider ? 0 : (.035 + thr * .06) * (.35 + near * .65), t, .1);
    eng.nf.frequency.setTargetAtTime(300 + speed * 55, t, .1);
    eng.ng.gain.setTargetAtTime(Math.min(.12, speed * (glider ? .007 : .002)) * near, t, .1);
  },
  quiet() {
    if (!eng) return;
    eng.g.gain.setTargetAtTime(0, ctx.currentTime, .05);
    eng.ng.gain.setTargetAtTime(0, ctx.currentTime, .05);
  },
};
