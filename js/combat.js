// Vzdušný souboj podle pravidel RC aircombatu (ACES / EPA), jen kolo je zkrácené ze 7 minut na 2.
import * as T from '../vendor/three.module.min.js';
import { sound } from './sound.js';

export const ROUND = 120;
const PTS = 13, STEP = 1;                    // stuha 12 m
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const FOES = [['Zákazník', '#d8392b', '#ffe07a'], ['Termín', '#2b3440', '#ff7a2f'], ['B tým', '#7a5bb5', '#ffffff']];
const LINE_Z = -5;                           // bezpečnostní čára, za ní stojí lidé

export function combatScore(air, cuts, whole, lines) {
  const time = Math.floor(Math.min(air, ROUND) / 3), tape = whole && air >= 10 ? 50 : 0;
  return { time, cut: cuts * 100, tape, line: lines * 200, sum: time + cuts * 100 + tape - lines * 200 };
}

class Ribbon {
  constructor(scene, color) {
    this.p = Array.from({ length: PTS }, () => new T.Vector3());
    this.n = PTS;
    this.pos = new Float32Array(PTS * 6);
    const g = new T.BufferGeometry(), ix = [];
    g.setAttribute('position', new T.BufferAttribute(this.pos, 3));
    for (let i = 0; i < PTS - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(ix);
    this.m = new T.Mesh(g, new T.MeshBasicMaterial({ color, side: T.DoubleSide }));
    this.m.frustumCulled = false;
    this.loose = false;
    scene.add(this.m);
  }
  reset(x, y, z, psi) {
    this.n = PTS; this.loose = false;
    this.p.forEach((q, i) => q.set(x - Math.cos(psi) * i * STEP, y, z - Math.sin(psi) * i * STEP));
  }
  follow(x, y, z) {
    this.p[0].set(x, y, z);
    for (let i = 1; i < this.n; i++) {
      const a = this.p[i - 1], b = this.p[i], d = b.distanceTo(a);
      if (d > STEP) b.lerp(a, (d - STEP) / d);
      b.y = Math.max(.15, b.y);
    }
  }
  fall(dt) {
    let up = false;
    for (let i = 0; i < this.n; i++) { const q = this.p[i]; if (q.y > .1) { q.y -= dt * 3.2; q.x += dt * (1 + Math.sin(i)); up = true; } }
    if (!up) this.n = 0;
  }
  draw(t) {
    this.m.visible = this.n > 1;
    if (!this.m.visible) return;
    for (let i = 0; i < this.n; i++) {
      const q = this.p[i], w = Math.sin(t * 9 - i * .9) * .04 * i;
      this.pos.set([q.x, q.y + w + .24, q.z, q.x, q.y + w - .24, q.z + .12], i * 6);
    }
    this.m.geometry.attributes.position.needsUpdate = true;
    this.m.geometry.setDrawRange(0, (this.n - 1) * 6);
  }
  near(x, y, z, r) {                         // index nejbližšího zasaženého místa, nebo -1
    let best = r, k = -1;
    for (let i = 1; i < this.n; i++) { const d = Math.hypot(this.p[i].x - x, this.p[i].y - y, this.p[i].z - z); if (d < best) { best = d; k = i; } }
    return k;
  }
}

export function createCombat(scene, buildFighter) {
  const group = new T.Group();
  scene.add(group);
  const line = new T.Mesh(new T.PlaneGeometry(150, .5), new T.MeshBasicMaterial({ color: '#d8392b' }));
  line.rotation.x = -Math.PI / 2; line.position.set(0, .045, LINE_Z);
  group.add(line);
  const foes = FOES.map(([name, color, nose]) => {
    const f = buildFighter(color, nose, false);
    f.group.rotation.order = 'YZX';
    group.add(f.group);
    return { name, color, ...f, tape: new Ribbon(group, '#ffffff'), x: 0, y: 12, z: -40, psi: 0, turn: 0, vy: 0, goal: null, left: 0, wait: 0 };
  });
  const own = new Ribbon(group, '#ffc81f');
  const scraps = Array.from({ length: 4 }, () => { const r = new Ribbon(group, '#ffffff'); r.n = 0; return r; });
  let scrap = 0, say = () => {};
  const st = { cuts: 0, whole: true, lines: 0, over: false, behind: false, target: null };

  function cut(r, k) {                       // oddělí konec stuhy a nechá ho spadnout
    const s = scraps[scrap++ % scraps.length];
    s.n = r.n - k;
    for (let i = 0; i < s.n; i++) s.p[i].copy(r.p[k + i]);
    s.m.material.color.copy(r.m.material.color);
    r.n = k < 4 ? 0 : k;
    sound.play('snip');
  }
  function goal(f) {
    const a = Math.random() * 1.8 - .9, r = 28 + Math.random() * 28;
    f.goal = [Math.sin(a) * r, 8 + Math.random() * 11, -Math.max(16, Math.cos(a) * r)];
    f.left = 5 + Math.random() * 3;
    f.hunt = Math.random() < .1;
  }

  return {
    st, foes,
    show(v) { group.visible = v; },
    reset(s, speak) {
      say = speak;
      Object.assign(st, { cuts: 0, whole: true, lines: 0, over: false, behind: false, target: null });
      foes.forEach((f, i) => {
        Object.assign(f, { x: -28 + i * 26, y: 10 + i * 3, z: -36 - i * 7, psi: i % 2 ? Math.PI : 0, turn: 0, vy: 0, wait: 0 });
        goal(f);
        f.tape.reset(f.x, f.y, f.z, f.psi);
      });
      own.reset(s.x - 2, s.y, s.z, s.psi);
      for (const r of scraps) r.n = 0;
    },
    // Soupeř, na kterého má smysl letět: nejblíž na obrazovce, přednost má ten ve směru letu.
    aim(s) {
      const th = Math.atan2(s.x, -s.z);
      let best = null, low = 1e9;
      for (const f of foes) {
        if (f.tape.n < 4) continue;
        const q = f.tape.p[Math.min(5, f.tape.n - 1)], d = wrap(Math.atan2(q.x, -q.z) - th) * 40;
        const c = (Math.abs(d) + Math.abs(q.y - s.y) + (d * s.cdir < 0 ? 18 : 0)) * (st.target === f ? .7 : 1);
        if (c < low) { low = c; best = f; }
      }
      st.target = best;
      return best && best.tape.p[Math.min(5, best.tape.n - 1)];
    },
    step(dt, s, easy) {
      const air = s.mode === 'air', live = air && s.air < ROUND;
      for (const f of foes) {
        f.left -= dt;
        const d0 = Math.hypot(f.goal[0] - f.x, f.goal[2] - f.z);
        if (f.left <= 0 || d0 < 7) goal(f);
        if (f.hunt && live && own.n > 6 && s.air > 12) { const q = own.p[Math.floor(own.n / 2)]; f.goal = [q.x, q.y, Math.min(-12, q.z)]; }
        const e = wrap(Math.atan2(f.goal[2] - f.z, f.goal[0] - f.x) - f.psi);
        f.turn += (clamp(e * 1.6, -1.05, 1.05) - f.turn) * Math.min(1, dt * 3);
        f.psi = wrap(f.psi + f.turn * dt);
        let vy = clamp((f.goal[1] - f.y) * .7, -3, 3);
        if (air && Math.hypot(f.x - s.x, f.y - s.y, f.z - s.z) < 5.5) vy = f.y >= s.y ? 5 : -4;   // vyhýbají se
        if (f.y < 6) vy = Math.max(vy, 1.5);
        f.vy += (vy - f.vy) * Math.min(1, dt * 4);
        f.x += Math.cos(f.psi) * 10.5 * dt; f.z += Math.sin(f.psi) * 10.5 * dt; f.y += f.vy * dt;
        if (f.tape.n) f.tape.follow(f.x - Math.cos(f.psi) * 2, f.y + .1, f.z - Math.sin(f.psi) * 2);
        f.wait -= dt;
        if (!live) continue;
        const k = f.wait > 0 ? -1 : f.tape.near(s.x, s.y, s.z, easy ? 1.9 : 2.2);
        if (k > 0) {
          cut(f.tape, k); f.wait = 1.4; st.cuts++;
          say(`Šmik! ${f.name} přišel o stuhu. +100`, 2.2);
          if (foes.every((x) => x.tape.n < 4)) say('Vystříháno! Už jen vydržet ve vzduchu', 3.4);
        }
        if (own.n && s.air > 8) {
          const o = own.near(f.x, f.y, f.z, 1);
          if (o > 1) { cut(own, o); own.n = 0; if (st.whole) { st.whole = false; say(`${f.name} ti ustřihl stuhu. Bez bonusu`, 2.8); } }
        }
        if (!easy && Math.hypot(f.x - s.x, f.y - s.y, f.z - s.z) < 1.3) return 'srážka';
      }
      if (own.n) own.follow(s.x - Math.cos(s.psi) * 2, s.y + .1, s.z - Math.sin(s.psi) * 2);
      const behind = air && s.z > LINE_Z;
      if (behind && !st.behind) { st.lines++; sound.play('horn'); say('Bezpečnostní čára! −200', 2.8); }
      st.behind = behind;
      if (air && s.air >= ROUND && !st.over) { st.over = true; sound.play('horn'); say('Konec kola! Stáhni plyn a přistaň', 3.6); }
      for (const r of scraps) if (r.n) r.fall(dt);
      return '';
    },
    draw(t, dt, crashed) {
      for (const f of foes) {
        f.group.position.set(f.x, f.y, f.z);
        f.group.rotation.set(clamp(f.turn * .8, -.9, .9), -f.psi, Math.atan2(f.vy, 10.5));
        f.prop.rotation.x += dt * 50; f.blade.visible = false;
        f.tape.draw(t + f.z);
      }
      own.draw(t);
      if (crashed) own.m.visible = false;
      for (const r of scraps) r.draw(t);
    },
  };
}
