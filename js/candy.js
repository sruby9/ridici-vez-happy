// Den dětí: letadlo vyhazuje bonbony a děti je na louce sbírají.
import * as T from '../vendor/three.module.min.js';
import { sound } from './sound.js';

export const ZONE = { x: -12, z: -42, r: 15 };
const HANDFULS = 5, EACH = 12;
export const TOTAL = HANDFULS * EACH;
const EDGE_Z = -25;                          // blíž k dráze děti nesmí
const COLORS = ['#d8392b', '#ffc81f', '#7a5bb5', '#ff7a2f', '#ffffff', '#ef6fa8'];
const YAY = ['Hurá, prší bonbony!', '„Ještě! Ještě!“', '„Ten karamel je můj!“', '„Mami, ono to fakt prší!“', 'Kapsy praskají ve švech'];
const MISS = ['Tyhle sezobou srnky', 'Mimo. Mravenci děkují', 'Vedle. Ani děti tak rychle neběhají'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const reach = (x, z) => z < EDGE_Z && Math.hypot(x - ZONE.x, z - ZONE.z) < ZONE.r + 4;
const DRAG = .9, GRAV = 9;

export function createCandy(scene, banner) {
  const lam = (color) => new T.MeshLambertMaterial({ color, flatShading: true });
  const group = new T.Group();
  scene.add(group);
  const lawn = new T.Mesh(new T.CircleGeometry(ZONE.r, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#a6dc74' }));
  lawn.position.set(ZONE.x, .045, ZONE.z);
  const board = new T.Mesh(new T.BoxGeometry(15, 3, .2), lam('#d8392b')), text = new T.Mesh(new T.PlaneGeometry(14, 2.6), banner);
  board.position.set(ZONE.x, 3.6, ZONE.z - 17); text.position.set(ZONE.x, 3.6, ZONE.z - 16.85);
  group.add(lawn, board, text);
  for (const s of [-6.5, 6.5]) { const p = new T.Mesh(new T.BoxGeometry(.3, 2.2, .3), lam('#7a5230')); p.position.set(ZONE.x + s, 1.1, ZONE.z - 17); group.add(p); }

  const skin = lam('#f2c49b'), kids = Array.from({ length: 8 }, (_, i) => {
    const g = new T.Group(), shirt = lam(['#d8392b', '#2f7fd1', '#ffc81f', '#7a5bb5', '#ff7a2f', '#1f8f8a', '#ef6fa8', '#ffffff'][i]);
    const add = (geo, m, x, y, z = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
    add(new T.CylinderGeometry(.2, .42, .85, 7), shirt, 0, .85);
    add(new T.SphereGeometry(.34, 9, 7), skin, 0, 1.58);
    add(new T.SphereGeometry(.36, 9, 5, 0, 6.3, 0, 1.4), lam(['#5b3a20', '#e0b04a', '#2a1d14', '#a4501f'][i % 4]), 0, 1.63);
    const limb = new T.BoxGeometry(.13, .5, .13).translate(0, -.22, 0), pants = lam('#24435c');
    const legs = [-.15, .15].map((x) => add(limb, pants, x, .5)), arms = [-.34, .34].map((x) => add(limb, skin, x, 1.2));
    g.scale.setScalar(1.15);
    group.add(g);
    const a = i / 8 * 6.28;
    return { g, legs, arms, hx: ZONE.x + Math.cos(a) * 7, hz: ZONE.z + Math.sin(a) * 6, x: 0, z: 0, run: 0, target: null, face: 0, ph: i };
  });

  const sweets = Array.from({ length: TOTAL }, () => ({ on: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, lot: 0, owner: null }));
  const mesh = new T.InstancedMesh(new T.OctahedronGeometry(.36), new T.MeshLambertMaterial({ flatShading: true }), TOTAL);
  mesh.frustumCulled = false;
  sweets.forEach((c, i) => mesh.setColorAt(i, new T.Color(COLORS[i % COLORS.length])));
  group.add(mesh);
  const m4 = new T.Matrix4(), v3 = new T.Vector3(), qt = new T.Quaternion(), eu = new T.Euler(), sc = new T.Vector3();
  let say = () => {};
  const st = { left: HANDFULS, got: 0, safe: 0, lots: [], scare: null, pop: 0, since: 99 };

  // Kam dopadne hrst vysypaná teď?
  function predict(s) {
    let y = s.y, vy = s.vy, x = s.x, z = s.z, vx = Math.cos(s.psi) * s.v, vz = Math.sin(s.psi) * s.v;
    for (let i = 0; i < 200 && y > .2; i++) { const k = 1 - DRAG * .04; vx *= k; vz *= k; vy = vy * k - GRAV * .04; x += vx * .04; z += vz * .04; y += vy * .04; }
    return { x, z };
  }

  return {
    st, kids, sweets, predict,
    show(v) { group.visible = v; },
    reset(speak) {
      say = speak;
      Object.assign(st, { left: HANDFULS, got: 0, safe: 0, lots: [], scare: null, pop: 0, since: 99 });
      for (const c of sweets) { c.on = 0; c.owner = null; }
      for (const k of kids) Object.assign(k, { x: k.hx, z: k.hz, target: null, run: 0, face: 0 });
    },
    ready(s) { const p = predict(s); return Math.hypot(p.x - ZONE.x, p.z - ZONE.z) < ZONE.r - 4; },
    drop(s) {
      if (!st.left || s.mode !== 'air') return false;
      if (s.y < 5) { say('Výš! Ať bonbony trochu letí', 2); return false; }
      const lot = HANDFULS - st.left--;
      st.lots[lot] = { fall: EACH, safe: 0 };
      for (let i = 0; i < EACH; i++) {
        const c = sweets[lot * EACH + i], r = () => (Math.random() - .5) * 11;
        Object.assign(c, { on: 1, lot, x: s.x, y: s.y - .5, z: s.z, vx: Math.cos(s.psi) * s.v + r(), vy: s.vy + r() * .25, vz: Math.sin(s.psi) * s.v + r(), owner: null });
      }
      st.since = 0;
      sound.play('candy');
      return true;
    },
    step(dt, s) {
      const kd = 1 - DRAG * dt;
      st.since += dt;
      for (const c of sweets) if (c.on === 1) {
        c.vx *= kd; c.vz *= kd; c.vy = c.vy * kd - GRAV * dt;
        c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
        if (c.y > .3) continue;
        c.y = .3;
        const lot = st.lots[c.lot], ok = reach(c.x, c.z);
        c.on = ok ? 2 : 3;                   // 2 = děti dosáhnou, 3 = ztraceno
        if (ok) { st.safe++; lot.safe++; }
        if (!--lot.fall) { say(lot.safe > EACH / 2 ? pick(YAY) : lot.safe ? 'Půlka vedle, půlka v kapse' : pick(MISS), 2.4); if (lot.safe > EACH / 2) sound.play('yay'); }
      }
      if (s.mode === 'crash' && !st.scare) st.scare = { x: s.x, z: s.z };
      const low = s.mode === 'air' && s.y < 4.5 ? s : st.scare;
      st.pop -= dt;
      for (const k of kids) {
        let gx = k.hx, gz = k.hz, sp = 2.6;
        if (low && Math.hypot(low.x - k.x, low.z - k.z) < 16) {   // od letadla vždycky pryč
          const a = Math.atan2(k.z - low.z, k.x - low.x); gx = k.x + Math.cos(a) * 5; gz = k.z + Math.sin(a) * 5; sp = 7;
        } else {
          if (!k.target || k.target.on !== 2) {
            k.target = null;
            let best = 1e9;
            for (const c of sweets) if (c.on === 2 && (!c.owner || c.owner === k)) { const d = Math.hypot(c.x - k.x, c.z - k.z); if (d < best) { best = d; k.target = c; } }
            if (k.target) k.target.owner = k;
          }
          if (k.target) { gx = k.target.x; gz = k.target.z; sp = 6; }
        }
        const dx = gx - k.x, dz = gz - k.z, d = Math.hypot(dx, dz);
        if (k.target && d < .7 && k.target.on === 2) {
          k.target.on = 0; k.target = null; st.got++;
          if (st.pop <= 0) { sound.play('pop'); st.pop = .12; }
        } else if (d > .3) {
          const w = Math.min(d, sp * dt);
          k.x += dx / d * w; k.z += dz / d * w; k.run = sp; k.face = Math.atan2(dx, dz);
          if (k.z > EDGE_Z) k.z = EDGE_Z;
        } else { k.run = 0; k.face = Math.atan2(s.x - k.x, s.z - k.z); }
      }
    },
    draw(t, s) {
      for (const k of kids) {
        const near = !k.run && s.mode === 'air' && Math.hypot(s.x - k.x, s.z - k.z) < 24;
        const sw = k.run ? Math.sin(t * k.run * 2.6 + k.ph) * .9 : 0;
        k.g.position.set(k.x, near ? Math.abs(Math.sin(t * 6 + k.ph)) * .5 : 0, k.z);
        k.g.rotation.y = k.face;
        k.legs[0].rotation.x = sw; k.legs[1].rotation.x = -sw;
        k.arms.forEach((a, i) => { a.rotation.x = near ? 0 : i ? sw : -sw; a.rotation.z = near ? (i ? 1 : -1) * (2.6 + Math.sin(t * 9 + k.ph) * .3) : (i ? .25 : -.25); });
      }
      sweets.forEach((c, i) => {
        const k = c.on ? 1 : 0;
        eu.set(c.on === 1 ? t * 7 + i : i, c.on === 1 ? t * 5 : i, 0);
        mesh.setMatrixAt(i, m4.compose(v3.set(c.x, c.y, c.z), qt.setFromEuler(eu), sc.set(k * 1.35, k * .8, k * .8)));
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
