import * as T from '../vendor/three.module.min.js';
import { sound } from './sound.js';
import { SKY, progress } from './ranks.js';
import { createCombat, combatScore, ROUND } from './combat.js';
import { createCandy, TOTAL, ZONE } from './candy.js';
import { store } from './store.js';
import { DEPTS, TROUBLES, SISTER, STINK, nbsp } from './texts.js';

const $ = (s) => document.querySelector(s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (k, dt) => 1 - Math.exp(-k * dt);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/* Svět: pilot stojí v počátku a kouká k −Z. Dráha leží před ním podél osy X. */
const RUNWAY_Z = -16, RUNWAY_LEN = 84, RUNWAY_W = 11;
let GEAR = .72;              // výška trupu nad zemí na kolech (podle modelu)
const G = 7;                 // herní gravitace pro režim Modelář
// v0/vg = rychlost bez plynu a s plynem, up = start; T, c, vt, roll, k = fyzika režimu Modelář
const MODELS = {
  trainer: { name: 'Hornoplošník', gear: .72, v0: 8.6, vg: 7.5, turn: 1.15, climb: 6, sink: 3.2, up: 7.6, T: 6, c: .021, vt: 8.5, roll: 2.1, k: 2.6, calm: .5, tone: 1 },
  acro: { name: 'Akrobat', gear: .72, v0: 9.6, vg: 11.5, turn: 1.9, climb: 10, sink: 3.6, up: 8.6, T: 15, c: .031, vt: 9.2, roll: 4.2, k: 4.6, calm: 0, tone: 1.45 },
  fighter: { name: 'Stíhačka', gear: .72, v0: 9.5, vg: 6.5, turn: 1.75, climb: 8, sink: 3.4, up: 8.4, T: 12, c: .03, vt: 9, roll: 3.4, k: 3.8, calm: .15, tone: .8 },
  candy: { name: 'Den dětí', gear: .72, v0: 8.6, vg: 5, turn: 1.35, climb: 6, sink: 3.2, up: 7.6, T: 6, c: .021, vt: 8.5, roll: 2.1, k: 2.6, calm: .5, tone: 1 },
  glider: { name: 'Větroň', gear: .42, v0: 8, vg: 1, turn: 1.25, climb: 0, sink: 2.8, up: 7, T: 0, c: .011, vt: 7.6, roll: 1.8, k: 2, calm: .35, tone: 1 },
};
// Soutěž větroňů zjednodušeně podle F3J: bod za vteřinu do limitu, za přetažení bod dolů, k tomu body za přesnost
const TASK = 120;
const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
export function gliderScore(time, dist) {
  const t = Math.floor(time), air = Math.max(0, t <= TASK ? t : 2 * TASK - t), spot = Math.max(0, 100 - 5 * Math.floor(dist));
  return { air, spot, sum: air + spot };
}
const THERMALS = [[32, -40], [-36, -34], [32, 30]], TH_R = 12;
const FENCE = 68;            // odtud se letadlo samo vrací
const HOME_R = 40;           // poloměr kroužení kolem pilota
const EYE = new T.Vector3(0, 2.3, 2);
const HANGAR = { x: -50, z: 34, r: 11, h: 9 };

const mat = (color, o = {}) => new T.MeshLambertMaterial({ color, flatShading: true, ...o });
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); return o; };

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const sign = (text, w, h, size, color) => new T.MeshBasicMaterial({
  transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
  map: canvasTex(w, h, (g) => {
    g.font = `800 ${size}px BC, "Arial Narrow", sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color;
    g.fillText(text, w / 2, h / 2 + size * .04);
  }),
});

/* ---------- letadla, čumák míří k +X ---------- */
function buildTrainer() {
  const root = new T.Group();
  const white = mat('#ffffff'), red = mat('#d8392b'), yel = mat('#ffc81f'), dark = mat('#1c2b38'), glass = mat('#7cc7ee');
  const part = (...m) => { const g = new T.Group(); if (m.length) g.add(...m); root.add(g); return g; };

  // trup: kvádr se zúženým ocasem
  const fus = new T.BoxGeometry(2.9, .52, .46, 3);
  const p = fus.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    if (x < -1.4) { p.setZ(i, p.getZ(i) * .3); p.setY(i, p.getY(i) * .4 + .12); }
    if (x > 1.4) { p.setY(i, p.getY(i) * .75 - .03); p.setZ(i, p.getZ(i) * .8); }
  }
  fus.computeVertexNormals();
  const ok = sign('OK-SRUB', 512, 128, 118, '#d8392b');
  const yr = sign('2008', 256, 128, 110, '#16324a');
  const side = (s) => {
    const a = mesh(new T.PlaneGeometry(1.1, .28), ok, -.02, .02, s * .236), b = mesh(new T.PlaneGeometry(.46, .24), yr, .82, .0, s * .236);
    if (s < 0) { a.rotation.y = b.rotation.y = Math.PI; }
    return [a, b];
  };
  const body = part(mesh(fus, white), mesh(new T.BoxGeometry(.3, .44, .42), red, 1.52, -.03), ...side(1), ...side(-1),
    mesh(new T.BoxGeometry(.75, .3, .42), glass, .42, .38));
  const prop = new T.Group();
  const blade = mesh(new T.BoxGeometry(.04, 1.15, .1), dark);
  const disc = mesh(new T.CircleGeometry(.6, 20), new T.MeshBasicMaterial({ color: '#1c2b38', transparent: true, opacity: .22, side: T.DoubleSide, depthWrite: false }));
  disc.rotation.y = Math.PI / 2;
  prop.add(blade, disc, mesh(new T.SphereGeometry(.12, 8, 6), yel));
  prop.position.set(1.72, -.03, 0);
  body.add(prop);
  const legs = part();
  for (const s of [-1, 1]) {
    const leg = mesh(new T.BoxGeometry(.07, .5, .07), dark, .55, -.38, s * .34); leg.rotation.x = -s * .5;
    const w = mesh(new T.CylinderGeometry(.17, .17, .1, 12), dark, .55, -.55, s * .48); w.rotation.x = Math.PI / 2;
    legs.add(leg, w);
  }
  legs.add(mesh(new T.BoxGeometry(.05, .3, .05), dark, -1.3, -.12, 0));

  const wing = part();
  wing.position.set(.38, .56, 0);
  wing.add(mesh(new T.BoxGeometry(.78, .09, 2.5), yel));
  for (const s of [-1, 1]) {
    const tip = mesh(new T.BoxGeometry(.78, .09, .75), red, 0, .05, s * 1.6);
    tip.rotation.x = -s * .13;
    wing.add(tip);
  }
  const under = mesh(new T.PlaneGeometry(2.3, .6).rotateZ(Math.PI / 2), sign('OK-SRUB', 512, 134, 128, '#16324a'), 0, -.05, 0);
  under.rotation.x = Math.PI / 2;
  wing.add(under);

  const tail = part(mesh(new T.BoxGeometry(.5, .06, 1.35), red, -1.4, .2, 0));
  const finShape = new T.Shape([[0, 0], [.62, 0], [.25, .72], [0, .72]].map(([x, y]) => new T.Vector2(x, y)));
  tail.add(mesh(new T.ExtrudeGeometry(finShape, { depth: .06, bevelEnabled: false }), red, -1.66, .18, -.03));

  root.scale.setScalar(1.15);
  const inner = new T.Group();
  inner.add(root);
  return { group: inner, prop, blade, parts: [body, legs, wing, tail] };
}


function marks(color, x1, x2, y, z, scale = 1) {   // OK-SRUB a rok na obou bocích
  const ok = sign('OK-SRUB', 512, 128, 118, color), yr = sign('2008', 256, 128, 110, color), out = [];
  for (const s of [-1, 1]) {
    const a = mesh(new T.PlaneGeometry(1.1 * scale, .28 * scale), ok, x1, y, s * z), b = mesh(new T.PlaneGeometry(.46 * scale, .24 * scale), yr, x2, y, s * z);
    if (s < 0) a.rotation.y = b.rotation.y = Math.PI;
    out.push(a, b);
  }
  return out;
}
function belly(len, w, color, y) {                 // nápis zespodu křídla
  const m = mesh(new T.PlaneGeometry(len, w).rotateZ(Math.PI / 2), sign('OK-SRUB', 512, 134, 128, color), 0, y, 0);
  m.rotation.x = Math.PI / 2;
  return m;
}

function buildAcro() {
  const root = new T.Group();
  const white = mat('#ffffff'), red = mat('#d8392b'), yel = mat('#ffc81f'), dark = mat('#1c2b38'), glass = mat('#7cc7ee'), navy = mat('#24508a');
  const part = (...m) => { const g = new T.Group(); if (m.length) g.add(...m); root.add(g); return g; };
  const fus = new T.BoxGeometry(2.6, .56, .48, 4), p = fus.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    if (x < -1.2) { p.setZ(i, p.getZ(i) * .22); p.setY(i, p.getY(i) * .35 + .08); }
    else if (x < -.6) { p.setZ(i, p.getZ(i) * .7); p.setY(i, p.getY(i) * .8 + .03); }
    if (x > 1.2) { p.setY(i, p.getY(i) * .8); p.setZ(i, p.getZ(i) * .85); }
  }
  fus.computeVertexNormals();
  const canopy = mesh(new T.SphereGeometry(.34, 12, 8), glass, .12, .27, 0); canopy.scale.set(1.5, .75, .6);
  const body = part(mesh(fus, red), mesh(new T.CylinderGeometry(.27, .27, .34, 12).rotateZ(Math.PI / 2), yel, 1.42, 0, 0), canopy, ...marks('#ffffff', .1, .98, -.03, .246, .95));
  const prop = new T.Group(), blade = mesh(new T.BoxGeometry(.04, 1.3, .1), dark);
  const disc = mesh(new T.CircleGeometry(.66, 20), new T.MeshBasicMaterial({ color: '#1c2b38', transparent: true, opacity: .22, side: T.DoubleSide, depthWrite: false }));
  disc.rotation.y = Math.PI / 2;
  prop.add(blade, disc, mesh(new T.ConeGeometry(.14, .3, 10).rotateZ(-Math.PI / 2), white, .1));
  prop.position.set(1.62, 0, 0);
  body.add(prop);
  const legs = part();
  for (const s of [-1, 1]) {
    const w = mesh(new T.CylinderGeometry(.17, .17, .1, 12).rotateX(Math.PI / 2), dark, .5, -.55, s * .52);
    const spat = mesh(new T.BoxGeometry(.42, .16, .16), yel, .46, -.46, s * .52), leg = mesh(new T.BoxGeometry(.08, .36, .07), red, .45, -.33, s * .4);
    leg.rotation.x = -s * .7;
    legs.add(w, spat, leg);
  }
  const wing = part(mesh(new T.BoxGeometry(.8, .1, 2.2), white), belly(2.1, .6, '#d8392b', -.056));
  wing.position.set(.3, -.14, 0);
  for (const s of [-1, 1]) wing.add(mesh(new T.BoxGeometry(.72, .1, .32), navy, -.03, 0, s * 1.26), mesh(new T.BoxGeometry(.64, .1, .3), yel, -.06, 0, s * 1.57));
  const tail = part(mesh(new T.BoxGeometry(.48, .07, 1.2), white, -1.2, .1, 0));
  const fin = new T.Shape([[0, 0], [.66, 0], [.4, .8], [-.06, .8]].map(([x, y]) => new T.Vector2(x, y)));
  tail.add(mesh(new T.ExtrudeGeometry(fin, { depth: .06, bevelEnabled: false }), yel, -1.5, .1, -.03));
  root.scale.setScalar(1.15);
  const inner = new T.Group(); inner.add(root);
  return { group: inner, prop, blade, parts: [body, legs, wing, tail] };
}

function buildGlider() {
  const root = new T.Group();
  const white = mat('#ffffff'), red = mat('#d8392b'), yel = mat('#ffc81f'), dark = mat('#1c2b38'), glass = mat('#7cc7ee');
  const part = (...m) => { const g = new T.Group(); if (m.length) g.add(...m); root.add(g); return g; };
  const prof = [[.01, -2.1], [.07, -2], [.09, -1], [.2, -.4], [.25, .2], [.25, .9], [.17, 1.45], [.02, 1.75]].map(([x, y]) => new T.Vector2(x, y));
  const fus = new T.LatheGeometry(prof, 12).rotateZ(-Math.PI / 2);
  const canopy = mesh(new T.SphereGeometry(.24, 12, 8), glass, .95, .12, 0); canopy.scale.set(1.9, .8, .8);
  const body = part(mesh(fus, white), canopy, ...marks('#d8392b', .1, .86, -.02, .256, .72));
  const legs = part(mesh(new T.CylinderGeometry(.14, .14, .1, 12).rotateX(Math.PI / 2), dark, .35, -.23, 0));
  const wing = part(mesh(new T.BoxGeometry(.58, .07, 3.4), yel), belly(2.6, .52, '#16324a', -.04));
  wing.position.set(.22, .24, 0);
  for (const s of [-1, 1]) {
    const o = mesh(new T.BoxGeometry(.46, .06, 1.3), white, -.02, .1, s * 2.32), t = mesh(new T.BoxGeometry(.38, .06, .5), red, -.04, .27, s * 3.18);
    o.rotation.x = -s * .15; t.rotation.x = -s * .22;
    wing.add(o, t);
  }
  const fin = new T.Shape([[0, 0], [.5, 0], [.28, .72], [-.04, .72]].map(([x, y]) => new T.Vector2(x, y)));
  const tail = part(mesh(new T.ExtrudeGeometry(fin, { depth: .05, bevelEnabled: false }), red, -2.05, .04, -.025), mesh(new T.BoxGeometry(.34, .05, 1.3), white, -1.95, .78, 0));
  root.scale.setScalar(1.15);
  const inner = new T.Group(); inner.add(root);
  return { group: inner, parts: [body, legs, wing, tail] };
}
function buildFighter(color = '#5d7148', nose = '#ffc81f', mine = true) {
  const root = new T.Group();
  const top = mat(color), low = mat(mine ? '#a9d3e6' : color), tipM = mat(nose), dark = mat('#1c2b38'), glass = mat('#7cc7ee');
  const part = (...m) => { const g = new T.Group(); if (m.length) g.add(...m); root.add(g); return g; };
  const prof = [[.01, -1.75], [.09, -1.7], [.17, -.9], [.29, -.1], [.31, .6], [.25, 1.3], [.2, 1.42]].map(([x, y]) => new T.Vector2(x, y));
  const canopy = mesh(new T.SphereGeometry(.26, 10, 8), glass, .02, .27, 0); canopy.scale.set(1.7, .8, .75);
  const body = part(mesh(new T.LatheGeometry(prof, 10).rotateZ(-Math.PI / 2), top), canopy);
  if (mine) body.add(...marks('#ffffff', -.02, .82, -.03, .318, .8));
  const prop = new T.Group(), blade = mesh(new T.BoxGeometry(.04, 1.35, .11), dark);
  const disc = mesh(new T.CircleGeometry(.68, 20), new T.MeshBasicMaterial({ color: '#1c2b38', transparent: true, opacity: .22, side: T.DoubleSide, depthWrite: false }));
  disc.rotation.y = Math.PI / 2;
  prop.add(blade, disc, mesh(new T.ConeGeometry(.2, .42, 10).rotateZ(-Math.PI / 2), tipM, .16));
  prop.position.x = 1.46;
  body.add(prop);
  const legs = part();
  for (const s of mine ? [-1, 1] : []) {
    const leg = mesh(new T.BoxGeometry(.07, .4, .07), dark, .5, -.36, s * .5); leg.rotation.x = -s * .15;
    legs.add(leg, mesh(new T.CylinderGeometry(.17, .17, .1, 12).rotateX(Math.PI / 2), dark, .5, -.55, s * .54));
  }
  // eliptické křídlo a výsostné kruhy
  const oval = (rx, rz, m, x, y, z) => { const o = mesh(new T.CylinderGeometry(1, 1, .08, 22), m, x, y, z); o.scale.set(rx, 1, rz); return o; };
  const wing = part(oval(.5, 1.75, top, 0, .02, 0), oval(.49, 1.73, low, 0, -.03, 0));
  wing.position.set(.32, -.14, 0);
  if (mine) for (const s of [-1, 1]) [['#24508a', .27], ['#ffffff', .18], ['#d8392b', .09]].forEach(([c, q], i) => {
    for (const side of [-1, 1]) {
      const o = mesh(new T.CircleGeometry(q, 18).rotateX(-side * Math.PI / 2), new T.MeshBasicMaterial({ color: c }), 0, (side > 0 ? .066 : -.076) + side * i * .008, s * 1.05);
      wing.add(o);
    }
  });
  const tail = part(oval(.24, .62, top, -1.45, .06, 0));
  const fin = new T.Shape([[0, 0], [.56, 0], [.34, .56], [.06, .62]].map(([x, y]) => new T.Vector2(x, y)));
  tail.add(mesh(new T.ExtrudeGeometry(fin, { depth: .06, bevelEnabled: false }), mine ? top : tipM, -1.76, .08, -.03));
  root.scale.setScalar(1.15);
  const inner = new T.Group(); inner.add(root);
  return { group: inner, prop, blade, parts: [body, legs, wing, tail] };
}
const BUILD = { trainer: buildTrainer, acro: buildAcro, glider: buildGlider, fighter: buildFighter, candy: buildTrainer };

/* ---------- krajina ---------- */
function buildWorld(scene) {
  scene.background = canvasTex(4, 256, (g) => {
    const s = g.createLinearGradient(0, 0, 0, 256);
    s.addColorStop(0, '#3fa9e3'); s.addColorStop(1, '#bfe7f7');
    g.fillStyle = s; g.fillRect(0, 0, 4, 256);
  });
  scene.fog = new T.Fog('#bfe7f7', 130, 420);
  scene.add(new T.HemisphereLight('#ffffff', '#86b56a', 2.1));
  const sun = new T.DirectionalLight('#fff2d0', 2);
  sun.position.set(40, 70, 40);
  scene.add(sun);

  const grass = canvasTex(256, 256, (g) => {
    g.fillStyle = '#62b84f'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 500; i++) {
      g.fillStyle = ['#57ab46', '#6fc45a', '#7ccd64'][i % 3];
      g.fillRect(Math.random() * 256, Math.random() * 256, 5, 3);
    }
    for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#fff' : '#ffe07a'; g.fillRect(Math.random() * 250, Math.random() * 250, 3, 3); }
  });
  grass.wrapS = grass.wrapT = T.RepeatWrapping;
  grass.repeat.set(50, 50);
  const ground = mesh(new T.CircleGeometry(450, 40), new T.MeshLambertMaterial({ map: grass }));
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  // posekaná dráha s křížkem uprostřed
  const strip = canvasTex(1024, 128, (g, w, h) => {
    for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#a3df7c' : '#93d26d'; g.fillRect(i * 64, 0, 64, h); }
    g.fillStyle = '#fff';
    g.fillRect(0, 0, w, 4); g.fillRect(0, h - 4, w, 4);
    g.save(); g.translate(w / 2, h / 2); g.rotate(Math.PI / 4);
    g.fillRect(-46, -7, 92, 14); g.fillRect(-7, -46, 14, 92); g.restore();
  });
  const runway = mesh(new T.PlaneGeometry(RUNWAY_LEN, RUNWAY_W), new T.MeshLambertMaterial({ map: strip }), 0, .03, RUNWAY_Z);
  runway.rotation.x = -Math.PI / 2;
  scene.add(runway);
  const coneG = new T.ConeGeometry(.35, .8, 8), coneM = mat('#ff7a2f');
  for (let x = -42; x <= 42; x += 14) for (const s of [-1, 1]) scene.add(mesh(coneG, coneM, x, .4, RUNWAY_Z + s * (RUNWAY_W / 2 + .6)));

  // stromy
  const N = 170, m4 = new T.Matrix4(), q = new T.Quaternion(), v = new T.Vector3(), sc = new T.Vector3(), col = new T.Color();
  const crown = new T.InstancedMesh(new T.IcosahedronGeometry(3.4, 0), mat('#ffffff'), N);
  const trunk = new T.InstancedMesh(new T.CylinderGeometry(.5, .6, 4, 6), mat('#7a5230'), N);
  for (let i = 0; i < N; i++) {
    const a = Math.random() * 6.28, r = 104 + Math.random() * 70, s = .8 + Math.random() * 1.1;
    v.set(Math.cos(a) * r, 5 * s, Math.sin(a) * r);
    crown.setMatrixAt(i, m4.compose(v, q, sc.set(s, s * 1.2, s)));
    crown.setColorAt(i, col.set(['#3b8f45', '#4aa34c', '#2f7d4a', '#6bb04a'][i % 4]));
    v.y = 1.8 * s;
    trunk.setMatrixAt(i, m4.compose(v, q, sc.set(s, s, s)));
  }
  crown.frustumCulled = trunk.frustumCulled = false;
  scene.add(crown, trunk);

  // kopce a mraky
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * 6.28, h = mesh(new T.IcosahedronGeometry(60, 2), mat(i % 2 ? '#6db56a' : '#5aa56b'), Math.cos(a) * 290, -14, Math.sin(a) * 290);
    h.scale.set(1.5, .5 + (i * 7 % 5) * .1, 1.5);
    scene.add(h);
  }
  const cm = new T.MeshLambertMaterial({ color: '#fff', emissive: '#8fb5c8', emissiveIntensity: .5, fog: false });
  const cg = new T.IcosahedronGeometry(1, 2);
  for (let i = 0; i < 13; i++) {
    const a = i / 13 * 6.28 + .2, c = new T.Group(), r = 230 + (i * 37 % 60);
    [[0, 0, 15], [15, -3, 11], [-15, -3, 11], [27, -6, 7]].forEach(([x, y, s]) => { const b = mesh(cg, cm, x, y, 0); b.scale.set(s, s * .62, s); c.add(b); });
    c.position.set(Math.cos(a) * r, 62 + (i * 23 % 60), Math.sin(a) * r);
    c.rotation.y = -a + Math.PI / 2;
    scene.add(c);
  }

  // hangár, větrný rukáv, stůl
  const hg = new T.Group();
  const roof = mesh(new T.CylinderGeometry(8, 8, 14, 20, 1, false, 0, Math.PI), mat('#d8392b', { side: T.DoubleSide }), 0, 1, 0);
  roof.rotation.set(0, 0, Math.PI / 2);
  hg.add(roof, mesh(new T.BoxGeometry(14, 1.2, 16), mat('#e8eef2'), 0, .6, 0), mesh(new T.BoxGeometry(.4, 5.4, 9), mat('#24435c'), 7, 2.7, 0));
  hg.position.set(HANGAR.x, 0, HANGAR.z);
  hg.rotation.y = .55;
  scene.add(hg);
  scene.add(mesh(new T.CylinderGeometry(.1, .14, 7, 8), mat('#ffffff'), 22, 3.5, -26));
  const sock = mesh(new T.CylinderGeometry(.55, .28, 3, 10, 1, true).rotateZ(Math.PI / 2).translate(-1.5, 0, 0), mat('#ff7a2f', { side: T.DoubleSide }), 22, 6.7, -26);
  scene.add(sock);
  // cedule za dráhou
  scene.add(mesh(new T.BoxGeometry(8.6, 2.3, .15), mat('#16324a'), 9, 2.6, -29), mesh(new T.PlaneGeometry(8, 2), sign('LKSO', 512, 128, 118, '#ffffff'), 9, 2.6, -28.9));
  for (const x of [5.6, 12.4]) scene.add(mesh(new T.BoxGeometry(.2, 1.6, .2), mat('#7a5230'), x, .8, -29));
  return { sock };
}

export function createFlight({ onCall, onFire }) {
  const canvas = $('#gl');
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(45, 1, .5, 900);
  cam.position.copy(EYE);
  const world = buildWorld(scene);
  let plane = null, M = MODELS.trainer, kind = 'trainer', hard = false;
  const hangar = {};
  function usePlane(k) {
    if (plane) plane.group.visible = false;
    kind = MODELS[k] ? k : 'trainer';
    M = MODELS[kind];
    GEAR = M.gear;
    if (!hangar[kind]) {
      const p = hangar[kind] = BUILD[kind]();
      p.group.rotation.order = 'YZX';
      for (const x of p.parts) x.userData.home = x.position.clone();
      scene.add(p.group);
    }
    plane = hangar[kind];
    plane.group.visible = true;
  }

  // stoupáky: listí točící se vzhůru, jen pro větroně
  const thermal = new T.Group();
  const LEAF = 30, leaves = new T.InstancedMesh(new T.PlaneGeometry(.75, .5), new T.MeshBasicMaterial({ color: '#fff', side: T.DoubleSide }), LEAF * THERMALS.length);
  leaves.frustumCulled = false;
  { const c = new T.Color(); for (let i = 0; i < leaves.count; i++) leaves.setColorAt(i, c.set(['#ffc81f', '#ff7a2f', '#ffffff'][i % 3])); }
  thermal.add(leaves);
  for (const [x, z] of THERMALS) {
    const d = mesh(new T.CircleGeometry(TH_R * .8, 28), new T.MeshBasicMaterial({ color: '#ffe07a', transparent: true, opacity: .4, depthWrite: false }), x, .05, z);
    d.rotation.x = -Math.PI / 2;
    thermal.add(d);
  }
  scene.add(thermal);
  const lm = new T.Matrix4(), lq = new T.Quaternion(), lp = new T.Vector3(), le = new T.Euler(), one = new T.Vector3(1, 1, 1);
  function swirl(t) {
    for (let i = 0; i < leaves.count; i++) {
      const [x, z] = THERMALS[Math.floor(i / LEAF)], n = i % LEAF, y = (n * 1.7 + t * 3.2) % 51, a = n * 2.4 + t * 1.1, q = 3 + (n * 7 % 11) * .55;
      lq.setFromEuler(le.set(t * 2 + n, a, n));
      leaves.setMatrixAt(i, lm.compose(lp.set(x + Math.cos(a) * q, y, z + Math.sin(a) * q), lq, one));
    }
    leaves.instanceMatrix.needsUpdate = true;
  }
  /* ---------- požár letiště po havárii (podle skutečné události) ---------- */
  const FLAMES = 34, SMOKE = 16, BURN = 16;
  const instanced = (g, m, n) => { const o = new T.InstancedMesh(g, m, n); o.frustumCulled = false; o.visible = false; scene.add(o); return o; };
  const flames = instanced(new T.ConeGeometry(.55, 1.7, 6).translate(0, .85, 0), new T.MeshBasicMaterial({ color: '#fff' }), FLAMES);
  const smoke = instanced(new T.IcosahedronGeometry(1, 1), new T.MeshBasicMaterial({ color: '#4a4f55', transparent: true, opacity: .38, depthWrite: false }), SMOKE);
  { const c = new T.Color(); for (let i = 0; i < FLAMES; i++) flames.setColorAt(i, c.set(['#ff5a1f', '#ffc81f', '#ff8a1f'][i % 3])); }
  const scorches = Array.from({ length: 6 }, () => {
    const o = mesh(new T.CircleGeometry(1, 18), new T.MeshBasicMaterial({ color: '#1d1a14', transparent: true, opacity: .8, depthWrite: false }), 0, .055, 0);
    o.rotation.x = -Math.PI / 2; o.visible = false; scene.add(o);
    return o;
  });
  const blaze = { age: 99, x: 0, z: 0, n: 0, snd: 0, spot: scorches[0] };
  function ignite(x, z) {
    const dx = x - HANGAR.x, dz = z - HANGAR.z, d = Math.hypot(dx, dz) || 1;
    if (d < 17) { x = HANGAR.x + dx / d * 17; z = HANGAR.z + dz / d * 17; }   // hangár s nástěnkou nehoří
    Object.assign(blaze, { age: 0, x, z, snd: 0, spot: scorches[blaze.n++ % scorches.length] });
    blaze.spot.position.set(x, .055 + (blaze.n % 6) * .002, z);
    blaze.spot.visible = true;
  }
  function burn(dt) {
    blaze.age += dt;
    const a = blaze.age, live = a < BURN, t = performance.now() / 1000;
    flames.visible = smoke.visible = live;
    if (!live) return;
    const wide = 1 + 5 * Math.min(1, a / 5), power = Math.min(1, a * 2.5) * Math.min(1, (BURN - a) / 5);
    blaze.spot.scale.setScalar(wide + .8);
    for (let i = 0; i < FLAMES; i++) {
      const r = Math.sqrt((i + .5) / FLAMES), an = i * 2.4, k = power * (1.25 - r * .6) * (.75 + .4 * Math.sin(t * (9 + i % 5) + i * 1.7));
      lq.setFromEuler(le.set(Math.sin(t * 5 + i) * .18, an, Math.cos(t * 4 + i) * .18));
      flames.setMatrixAt(i, lm.compose(lp.set(blaze.x + Math.cos(an) * r * wide, 0, blaze.z + Math.sin(an) * r * wide), lq, fs.set(k, k * 1.25, k)));
    }
    for (let i = 0; i < SMOKE; i++) {
      const u = (i / SMOKE + t * .16) % 1, k = power * (.5 + u * 2.6);
      smoke.setMatrixAt(i, lm.compose(lp.set(blaze.x + Math.sin(i * 5 + t * .5) * (1 + u * 2) + u * 5, 1.5 + u * 15, blaze.z + Math.cos(i * 3) * 2), lq.identity(), fs.set(k, k, k)));
    }
    flames.instanceMatrix.needsUpdate = smoke.instanceMatrix.needsUpdate = true;
    if (a < 6 && (blaze.snd -= dt) <= 0) { sound.play('fire'); blaze.snd = .28; }
  }
  const fs = new T.Vector3();
  function liftAt(x, z) {
    let l = 0;
    if (kind === 'glider') for (const [a, b] of THERMALS) l = Math.max(l, 3.6 * (1 - (Math.hypot(x - a, z - b) / TH_R) ** 2));
    return l;
  }
  const shadow = mesh(new T.PlaneGeometry(5, 5), new T.MeshBasicMaterial({
    transparent: true, depthWrite: false,
    map: canvasTex(128, 128, (g) => { g.fillStyle = '#12351d'; g.fillRect(20, 58, 88, 12); g.fillRect(62, 14, 22, 100); g.fillRect(22, 44, 12, 40); }),
  }));
  shadow.geometry.rotateX(-Math.PI / 2);
  shadow.position.y = .07;
  scene.add(shadow);

  // dobrovolné kruhy na trase kolem pilota
  const ringG = new T.TorusGeometry(4.4, .32, 8, 28);
  const rings = [-150, -120, -88, -55, -25].map((deg, i) => {
    const a = deg * Math.PI / 180;
    const m = mesh(ringG, new T.MeshLambertMaterial({ color: '#ffc81f', emissive: '#7a5200', transparent: true }), Math.cos(a) * HOME_R, 10 + (i % 2) * 3, Math.sin(a) * HOME_R);
    m.rotation.y = -a;
    scene.add(m);
    return { m, got: false, fade: 0 };
  });

  let candy = null;
  let combat = null;                 // vznikne až s první stíhačkou
  const input = { thr: 0, x: 0, y: 0 };
  const s = {};                      // stav letadla
  let calls = 0;
  let callIn = 6 + Math.random() * 6; // odpočítává se napříč lety, ať hovor jednou přijde
  let paused = false, trouble = null;
  let on = false, raf = 0, last = 0, W = 0, H = 0;
  const look = new T.Vector3();
  let fov = 45;

  const front = () => kind === 'fighter' || kind === 'candy';   // létá se jen před pilotem
  const overKids = (m = 4) => kind === 'candy' && Math.hypot(s.x - ZONE.x, s.z - ZONE.z) < ZONE.r + m;
  function reset() {
    usePlane(store.get().model);
    hard = store.get().mode === 'hard';
    thermal.visible = kind === 'glider';
    if (kind === 'fighter' && !combat) combat = createCombat(scene, buildFighter);
    combat?.show(kind === 'fighter');
    if (kind === 'candy' && !candy) candy = createCandy(scene, sign('DEN DĚTÍ', 1024, 190, 170, '#ffffff'));
    candy?.show(kind === 'candy');
    $('#drop').hidden = true;
    $('#thrName').textContent = kind === 'glider' ? 'Naviják a brzdy' : 'Plyn';
    Object.assign(s, {
      free: false, helped: 0, loose: 9, idle: 0, cdir: 0, back: false, glide: 0, call1: false, call2: false, touchGo: false, thDir: 0, beep: 0, far: 0, toMe: 0,
      mode: 'ground', x: -20, y: GEAR, z: RUNWAY_Z, psi: 0, v: 0, vy: 0, turn: 0, pitch: 0,
      air: 0, climbTo: 0, appDir: 0, side: 0, touch: null, wait: 0, got: 0, usedStick: false,
      callLeft: 0, t: 0, warned: 0, bits: null,
    });
    setThrottle(0);
    setStick(0, 0);
    for (const p of plane.parts) { p.position.copy(p.userData.home); p.rotation.set(0, 0, 0); }
    plane.group.visible = true;
    for (const r of rings) { r.got = false; r.fade = 0; r.m.visible = !front(); r.m.scale.setScalar(1); r.m.material.opacity = 1; }
    $('#phone').hidden = true;
    $('#alarm').hidden = true;
    paused = false;
    $('#flightEnd').hidden = true;
    $('#tx').className = 't-up';
    say('');
    look.set(s.x, s.y, s.z);
    if (kind === 'fighter') combat.reset(s, say);
    if (kind === 'candy') candy.reset(say);
  }

  /* ---------- hlášky ---------- */
  let sayT = 0;
  function say(text, sec = 2.6) { const m = $('#msg'); if (text) m.textContent = text; m.classList.toggle('on', !!text); sayT = sec; }
  function hint(t) { const h = $('#hint'); if (h.textContent !== t) h.textContent = t; }

  /* ---------- ovládání ---------- */
  const thrEl = $('#throttle'), stEl = $('#stick');
  function setThrottle(v) {
    input.thr = clamp(v, 0, 1);
    const travel = thrEl.clientHeight - 40;
    thrEl.querySelector('.knob').style.transform = `translateY(${-input.thr * travel}px)`;
    thrEl.querySelector('.fill').style.transform = `scaleY(${.13 + input.thr * .87})`;
    thrEl.setAttribute('aria-valuenow', Math.round(input.thr * 100));
  }
  function setStick(x, y) {
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    input.x = Math.abs(x) < .12 ? 0 : x;
    // Jako na vysílačce: páka k sobě (dolů) = letadlo stoupá. Začátečník počítá s + = stoupat.
    input.y = Math.abs(y) < .16 ? 0 : hard ? y : -y;
    stEl.querySelector('.knob').style.transform = `translate(${x * 42}px,${-y * 42}px)`;
    if (l > .3 && s.mode === 'air') s.usedStick = true;
  }
  function track(el, move, end) {
    let id = null;
    el.addEventListener('pointerdown', (e) => {
      if (id !== null) return;
      e.preventDefault();
      id = e.pointerId;
      try { el.setPointerCapture(id); } catch { /* nevadí */ }
      move(e);
    });
    el.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
    const up = (e) => { if (e.pointerId === id) { id = null; end?.(); } };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, up);
  }
  track(thrEl, (e) => {
    const b = thrEl.getBoundingClientRect();
    setThrottle((b.bottom - 20 - e.clientY) / (b.height - 40));
  });
  track(stEl, (e) => {
    const b = stEl.getBoundingClientRect(), r = b.width / 2 - 24;
    setStick((e.clientX - b.left - b.width / 2) / r, -(e.clientY - b.top - b.height / 2) / r);
  }, () => setStick(0, 0));
  // klávesnice pro zkoušení na počítači
  const keys = new Set();
  const onKey = (e) => {
    if (!on || !/^(Arrow|Key[WS])/.test(e.code)) return;
    e.preventDefault();
    e.type === 'keydown' ? keys.add(e.code) : keys.delete(e.code);
    if (e.code.startsWith('Arrow')) setStick(keys.has('ArrowRight') - keys.has('ArrowLeft'), keys.has('ArrowUp') - keys.has('ArrowDown'));
  };
  addEventListener('keydown', onKey);
  addEventListener('keyup', onKey);
  addEventListener('blur', () => { keys.clear(); setStick(0, 0); });
  $('#drop').addEventListener('pointerdown', (e) => { e.preventDefault(); if (candy?.drop(s)) navigator.vibrate?.(30); });
  $('#decline').addEventListener('click', () => { $('#phone').hidden = true; s.callLeft = 0; refuse('Odmítnuto. Ve věži to počká.'); });
  // Nezvednuté hovory se sčítají i mezi lety. Vynuluje je až hašení.
  function refuse(text) {
    const n = store.get().refused + 1;
    store.set({ refused: n });
    hush = performance.now() + 3600;
    if (n >= 3) return alarm(true);
    if (n === 2) return say(nbsp('Podruhé nic. Začíná to smrdět průšvihem.'), 3.6);
    if (store.get().sister) return say(text, 2.6);
    store.set({ sister: true });
    say(nbsp(SISTER), 4.5);
  }
  let hot = false, hush = 0;         // hush: do kdy hlášky o kruzích nepřebíjejí telefon
  function alarm(stink) {
    hot = stink;
    paused = true;
    setStick(0, 0);
    say('');
    $('#alarm h2').textContent = stink ? 'Tohle už smrdí průšvihem' : 'Máme průšvih';
    $('#alarm p').textContent = nbsp(stink ? `Třikrát jsi to nevzal. ${STINK[Math.floor(Math.random() * STINK.length)]}` : `${DEPTS[trouble.d]} hlásí: ${trouble.t}.`);
    $('#alarmNo').hidden = stink;
    $('#alarm').hidden = false;
    sound.play('bad');
  }
  $('#answer').addEventListener('click', () => {
    $('#phone').hidden = true; s.callLeft = 0;
    alarm(false);
  });
  $('#alarmBtn').addEventListener('click', () => { store.set({ refused: 0 }); onFire(hot); });
  $('#alarmNo').addEventListener('click', () => { $('#alarm').hidden = true; paused = false; refuse('Počkají. Ve věži to zůstalo ležet.'); });
  $('#flightEnd [data-again]').addEventListener('click', () => reset());

  /* ---------- let: režim Začátečník ---------- */
  // Kam má letadlo mířit samo? Páku má hráč: ta zatáčí z pohledu letadla (viz fly).
  function wantedHeading() {
    // V souboji a na Den dětí pomocník nepustí letadlo za bezpečnostní čáru.
    if (front() && s.y - GEAR > 1.5 && s.z + Math.sin(s.psi) * s.v * .75 > -12.5) return { a: Math.atan2(-14, (Math.cos(s.psi) < 0 ? -1 : 1) * 9), k: 1.35 };
    const dist = Math.hypot(s.x, s.z) || 1, rx = s.x / dist, rz = s.z / dist;
    // Hráčova páka má přednost, dokud letadlo není opravdu daleko.
    if (input.x ? dist > FENCE + 14 : dist > FENCE + (s.side === 9 ? -26 : 0)) {
      if (s.side !== 9 && s.warned < 2) { say('Dál ne, vracím ho k tobě'); s.warned++; }
      s.side = 9;
      return { a: Math.atan2(-28 - s.z, -s.x * .3 - s.x), k: 1 };
    }
    s.side = 0;
    if (front() && input.thr >= .15) {
      // Souboj: hráč volí vlevo/vpravo a výšku, na správnou vzdálenost navede pomocník.
      const th = Math.atan2(s.x, -s.z), rx = Math.sin(th), rz = -Math.cos(th);
      if (input.x || !s.cdir) { s.cdir = Math.sign(rx * Math.sin(s.psi) - rz * Math.cos(s.psi)) || 1; s.back = false; }
      if (kind === 'fighter') combat.aim(s);
      if (s.loose < (kind === 'fighter' ? .5 : 1.5)) return null;   // pomocník převezme až chvíli po puštění páky
      if (Math.abs(th) > 1.02 && Math.sign(th) === s.cdir) { s.cdir = -s.cdir; s.back = true; }   // u kraje se otočí samo
      if (Math.abs(th) < .8) s.back = false;
      const q = kind === 'fighter' && combat.aim(s), R = clamp(q && s.idle < 2 ? Math.hypot(q.x, q.z) : 42, 24, 60), pull = clamp((R - dist) / 12, -1.1, 1.1);
      return { a: Math.atan2(rx * s.cdir + rz * pull, -rz * s.cdir + rx * pull), k: 1 };
    }
    if (input.x) { s.thDir = 0; return null; }
    if (kind === 'glider' && !s.climbTo && input.thr >= .15) {   // ve stoupáku krouží samo
      const th = THERMALS.find(([a, b]) => Math.hypot(s.x - a, s.z - b) < TH_R - 1);
      if (th) {
        const x = s.x - th[0], z = s.z - th[1], r = Math.hypot(x, z) || 1;
        if (!s.thDir) { s.thDir = Math.sign(x * Math.sin(s.psi) - z * Math.cos(s.psi)) || 1; say('Stoupák! Nech ho kroužit'); }
        const pull = clamp((6.5 - r) / 4, -1, 1);
        return { a: Math.atan2(x / r * s.thDir + z / r * pull, -z / r * s.thDir + x / r * pull), k: 1.25 };
      }
      s.thDir = 0;
    }
    if (input.thr < .15) {           // stažený plyn: navést na dráhu
      if (s.z > -4) return { a: Math.atan2(RUNWAY_Z - 8 - s.z, (s.x < 0 ? -1 : 1) * 34 - s.x), k: 1 };
      const c = Math.cos(s.psi);
      if (!s.appDir) s.appDir = Math.abs(s.x) > 28 ? -Math.sign(s.x) : Math.sign(c) || 1;
      if (s.x * s.appDir > 34 && s.y > 4) s.appDir *= -1;
      return { a: Math.atan2(clamp((RUNWAY_Z - s.z) * .09, -1.3, 1.3), s.appDir), k: 1 };
    }
    s.appDir = 0;
    return null;
  }

  function fly(dt) {
    s.air += dt;
    const h = s.y - GEAR, low = input.thr < .15;
    s.v += (M.v0 + M.vg * input.thr - s.v) * ease(1.1, dt);
    const glider = kind === 'glider';
    if (glider && !s.climbTo && !low && h < 5) { setThrottle(0); say('Došla výška, jde na přistání'); }

    const w = wantedHeading();
    let turn = 0, err = 0;
    if (w) {
      err = wrap(w.a - s.psi);
      // Při skoro opačném směru drž jednu stranu, ať necuká.
      if (Math.abs(err) > 2.3 && Math.abs(s.turn) > .15) err = Math.abs(err) * Math.sign(s.turn);
      const max = s.side === 9 ? Math.max(1.6, M.turn) : M.turn;
      turn = clamp(err * 1.9, -max, max) * w.k;
    } else turn = input.x * M.turn;    // vpravo = pravé křídlo, ať letí kamkoli
    turn *= clamp(h / 2.5, .25, 1);
    s.turn += (turn - s.turn) * ease(4, dt);
    s.psi = wrap(s.psi + s.turn * dt);

    // svisle
    let vy;
    if (input.y && !glider) s.climbTo = 0;
    if (low) {
      s.climbTo = 0;
      vy = -M.sink + input.y * 3;
      if (s.z > -6 && input.y >= 0) vy = h < 10 ? 1.5 : 0;                      // nad pilotem a hangárem neklesat
      else if (!input.x && Math.abs(err) > .7 && h < 8 && input.y >= 0) vy = -.4;  // nejdřív dotočit
      if (h < 3.2 && input.y > -.75) vy = Math.max(vy, -(1.25 + h * .62));      // jemné podrovnání
      vy = Math.min(vy, input.y > 0 ? -.55 : -.4);
      if (!store.get().flights && !input.x && !input.y) {   // úplně první přistání: navést na křížek
        if (!s.appDir || s.side === 9 || s.touchGo) s.v += (15 - s.v) * ease(3, dt);   // zpátky svižně
        if (!s.appDir || s.side === 9) vy = h < 8 ? 1.5 : h > 11 ? -1.5 : 0;   // nejdřív se vrátit k dráze
        else {
        const go = -s.x * s.appDir - 7, need = h * s.v / Math.max(go, .1);
        const lined = Math.abs(err) < .5 && Math.abs(s.z - RUNWAY_Z) < Math.max(3, h * 1.5);
        if (s.touchGo && s.x * s.appDir < -20) s.touchGo = false;
        if (h > 3 && (go < 1 || need > 4.2)) s.touchGo = true;   // moc vysoko: ještě jedno kolečko
        vy = s.touchGo || !lined && h < 6 ? (h < 6 ? 1 : h > 9 ? -2.5 : 0) : h < 1.2 ? -.85 : -clamp(need, .85, 4.2);
        }
      }
      if (s.z > -6 && h < 10 && input.y >= 0) vy = 1.5;
    } else {
      vy = glider ? -.7 - (1 - input.thr) * 1.4 + (input.y > 0 ? input.y * .35 : input.y * 4) + liftAt(s.x, s.z) : input.y * M.climb;
      if (s.climbTo && h < s.climbTo) vy = glider ? 9 : 3.6;
      else { if (glider && s.climbTo) say(nbsp('Čas běží! Leť 2 minuty a tref křížek'), 3.6); s.climbTo = 0; }
      if (!glider && input.thr < .35 && !s.climbTo) vy -= (.35 - input.thr) * 6;
      const foe = kind === 'fighter' && s.idle < 2 && !input.y && !s.climbTo && combat.st.target;
      if (foe && foe.tape.n > 3) { const q = foe.tape.p[Math.min(5, foe.tape.n - 1)]; vy = clamp((q.y - s.y) * .5, -1.6, 1.6); }
      if (h < 3 && input.y > -.75) vy = Math.max(vy, -.5 * h);
    }
    // Začátečníkovi letadlo samo přeskočí hangár a stromy, pokud ho naplno netlačí dolů.
    const obstacle = Math.hypot(s.x - HANGAR.x, s.z - HANGAR.z) < 27 || Math.hypot(s.x, s.z) > 80;
    if (obstacle && h < 13 && input.y > -.75) vy = Math.max(vy, 5);
    const top = glider ? 54 : 34;
    if (h > top) vy = Math.min(vy, (top + 6 - h) * .6);
    const kidsNear = overKids(14) && h < 9 && s.z < -23;   // nad dětmi nikdy nízko
    if (kidsNear) vy = Math.max(vy, 5);
    if (hard && glider && !s.climbTo && s.air > .5) return goFree();   // naviják pustil, dál už sám
    s.vy += (vy - s.vy) * ease(kidsNear ? 9 : h < 3 ? 6 : 3, dt);

    s.x += Math.cos(s.psi) * s.v * dt;
    s.z += Math.sin(s.psi) * s.v * dt;
    s.y += s.vy * dt;

    if (hitThings()) return;
    if (s.y <= GEAR && s.vy <= 0) {
      const sink = -s.vy;
      s.y = GEAR; s.vy = 0;
      if (sink > 4) return crash('zem');
      if (low || input.y < 0 || s.v < 11) touchdown(sink);
    }
    hoops();
  }
  function hitThings() {
    if (Math.hypot(s.x - HANGAR.x, s.z - HANGAR.z) < HANGAR.r && s.y < HANGAR.h) { crash('hangár'); return true; }
    const r = Math.hypot(s.x, s.z);
    if (r > 103 && r < 178 && s.y < 9) { crash('strom'); return true; }
    return false;
  }
  function touchdown(sink) {
    s.touch = { sink, dist: Math.hypot(s.x, s.z - RUNWAY_Z), off: Math.abs(s.z - RUNWAY_Z) > RUNWAY_W / 2 + 1 || Math.abs(s.x) > RUNWAY_LEN / 2, air: s.air };
    s.mode = 'ground';
    s.free = false;
    sound.play('touch');
    if (kind === 'glider') setThrottle(0);
    if (s.air > 2) say(sink < 1 ? 'Ani to nedrnclo' : 'Dosedl');
  }

  /* ---------- let: režim Modelář ----------
     Žádná pomoc. Páka naklání letadlo z jeho pohledu, takže při letu k pilotovi
     zatáčí na obrazovce obráceně. Páka k sobě = čumák nahoru, jako na vysílačce. */
  const q = new T.Quaternion(), dq = new T.Quaternion(), D = new T.Vector3(), U = new T.Vector3(), R = new T.Vector3(), A = new T.Vector3(), X = new T.Vector3(1, 0, 0);
  function goFree() {
    s.free = true;
    q.setFromEuler(new T.Euler(0, -s.psi, kind === 'glider' ? 0 : .14, 'YZX'));
  }
  // Expo jako na vysílačce: kolem středu jemně, krajní výchylka zůstává plná. Větší EXPO = jemnější střed.
  const EXPO = .65;
  const expo = (v, dead) => { const a = Math.max(0, Math.abs(v) - dead) / (1 - dead); return Math.sign(v) * ((1 - EXPO) * a + EXPO * a ** 3); };
  function flyFree(dt) {
    s.air += dt;
    const h = s.y - GEAR, glider = kind === 'glider', pull = expo(-input.y, .16);
    D.set(1, 0, 0).applyQuaternion(q); U.set(0, 1, 0).applyQuaternion(q); R.set(0, 0, 1).applyQuaternion(q);
    const brake = glider ? 1 + (1 - input.thr) * 3.5 : 1;
    s.v = Math.max(3, s.v + (M.T * input.thr - M.c * brake * s.v * s.v - G * D.y) * dt);
    // vztlak: v klidu drží směr letu, v náklonu zatáčí a čumák mírně padá
    const grip = Math.min(1, (s.v / M.vt) ** 2);
    const load = grip * (Math.sqrt(Math.max(0, 1 - D.y * D.y)) + M.k * (pull > 0 ? pull : pull * .7));
    A.copy(U).multiplyScalar(G * load); A.y -= G;
    A.addScaledVector(D, -A.dot(D));
    A.crossVectors(D, A).divideScalar(s.v);
    const w = Math.min(A.length(), 3.4);
    if (w > 1e-5) q.premultiply(dq.setFromAxisAngle(A.normalize(), w * dt));
    let roll = expo(input.x, .12) * M.roll * Math.max(.35, grip);
    if (!input.x && U.y > 0) roll += R.y * M.calm * 1.6;       // vzepětí křídla, akrobat ho nemá
    q.multiply(dq.setFromAxisAngle(X, roll * dt)).normalize();

    // Nad dětmi nikdy nízko: instruktor na druhé vysílačce převezme řízení.
    if (overKids(9) && h < 8 + Math.max(0, -s.vy) * .9) {
      q.slerp(dq.setFromEuler(new T.Euler(0, -s.psi, .4, 'YZX')), ease(7, dt));
      s.v = Math.max(s.v, 11);
      if (s.helped <= 0) say('Nad dětmi ne tak nízko! Beru si to', 2.4);
      s.helped = 3;
    } else s.helped -= dt;
    D.set(1, 0, 0).applyQuaternion(q); U.set(0, 1, 0).applyQuaternion(q);
    s.vy = s.v * D.y + liftAt(s.x, s.z) * (glider && h < 55 ? 1 : 0);
    s.x += D.x * s.v * dt; s.z += D.z * s.v * dt; s.y += s.vy * dt;
    if (overKids(2)) s.y = Math.max(s.y, 4.5);
    s.psi = Math.atan2(D.z, D.x);
    if (hitThings()) return;
    const dist = Math.hypot(s.x, s.z);
    if (dist > 190 || s.y > 150) return crash('signál');
    if (dist > 112 && (s.far -= dt) <= 0) { say('Vrať ho, ztrácíš signál'); s.far = 4; }
    if (s.y <= GEAR && s.vy <= 0) {
      const sink = -s.vy;
      s.y = GEAR;
      if (sink > 3.8 || U.y < .7 || D.y < -.4) return crash('zem');
      touchdown(sink);
      s.vy = 0;
    }
    hoops();
  }
  function hoops() {
    if (front()) return;
    for (const r of rings) {
      if (!r.got && r.m.position.distanceTo(plane.group.position) < 4.6) {
        r.got = true; s.got++;
        store.set({ rings: store.get().rings + 1 });
        sound.play('hoop');
        if (performance.now() > hush) say(s.got === rings.length ? 'Všechny kruhy! Kdo to tu řídí?' : `Kruh ${s.got} z ${rings.length}`);
      }
    }
  }

  function roll(dt) {
    const go = input.thr > .06;
    const target = go ? 5 + 11 * input.thr : 0;
    s.v += clamp(target - s.v, -(5 + s.v * .25) * dt, 7 * dt);
    let turn = clamp(input.x * 1.1, -1, 1) * clamp(s.v / 5, 0, 1);
    if (!input.x && s.v > 1) {       // samo se drží v ose dráhy
      const d = Math.sign(Math.cos(s.psi)) || 1;
      const dir = go && s.x * d > 45 ? -d : d;
      turn = clamp(wrap(Math.atan2(clamp((RUNWAY_Z - s.z) * .06, -.5, .5), dir) - s.psi) * 1.5, -1, 1);
    }
    s.turn += (turn - s.turn) * ease(5, dt);
    s.psi = wrap(s.psi + s.turn * dt);
    s.x += Math.cos(s.psi) * s.v * dt;
    s.z += Math.sin(s.psi) * s.v * dt;
    if (Math.hypot(s.x, s.z) > 100 || Math.hypot(s.x - HANGAR.x, s.z - HANGAR.z) < HANGAR.r - 2) return crash('pojíždění');
    const manual = hard && kind !== 'glider';
    if (go && (manual ? s.v > M.vt && (input.y < -.2 || s.v > M.vt * 1.4) : s.v > M.up)) {
      s.mode = 'air'; s.air = 0; s.glide = 0; s.call1 = s.call2 = false; s.climbTo = kind === 'glider' ? 28 : 9; s.vy = 1.5;
      if (manual) { s.climbTo = 0; s.y += .05; goFree(); } s.touch = null; s.appDir = 0;
      s.t = 0;
      say(kind === 'fighter' ? 'Vzdušný souboj! Stříhej jim stuhy' : kind === 'candy' ? 'Den dětí! Telefon má dnes volno' : 'Letíš!', front() ? 2.8 : 1.6);
      if (kind === 'fighter') sound.play('horn');
    } else if (!go && s.touch && s.v < .3) {
      if (s.touch.air > 2) land(); else s.touch = null;
    }
  }

  function land() {
    s.mode = 'done';
    $('#phone').hidden = true;
    const { sink, dist, off } = s.touch, soft = sink < 1, near = !off && dist < 14;
    const d = store.get(), pts = kind === 'glider' ? gliderScore(s.glide, dist) : null;
    const ace = kind === 'fighter' ? combatScore(s.touch.air, combat.st.cuts, combat.st.whole, combat.st.lines) : null;
    const sweet = kind === 'candy' ? candy.st.safe : null;
    const stars = sweet != null ? 1 + (sweet >= 30) + (sweet >= 48) : ace ? 1 + (ace.sum >= 400) + (ace.sum >= 800) : pts ? 1 + (pts.sum >= 110) + (pts.sum >= 175) : 1 + (soft ? 1 : 0) + (near ? 1 : 0);
    store.set({ flights: d.flights + 1, bestDist: off ? d.bestDist : Math.min(d.bestDist ?? 1e9, dist), bestStars: Math.max(stars, d.bestStars) });
    const box = $('#flightEnd');
    const star = (f) => `<svg viewBox="0 0 48 46" aria-hidden="true"><path d="M24 2l6.6 14.6L46 18 34.500 28.600 38 44 24 36 10 44l3.500-15.400L2 18l15.400-1.400z" fill="${f ? '#ffc81f' : '#e0d8c6'}" stroke="${f ? '#d99a10' : '#c9bfa8'}" stroke-width="2.500" stroke-linejoin="round"/></svg>`;
    box.querySelector('.stars').innerHTML = [0, 1, 2].map((i) => star(i < stars)).join('');
    box.querySelector('h2').textContent = stars === 3 ? 'Učebnicové přistání' : soft ? 'Jako do peřin' : near ? 'Přesně, i když s dupnutím' : 'Letadlo je celé, to stačí';
    const where = off ? 'Dráha je kousek vedle, louka to nevadí.' : `Od křížku ${Math.round(dist)} m.`;
    const tip = stars === 3 ? 'Firma mezitím přežila.' : !soft ? 'Těsně nad zemí zkus páku lehce k\u00a0sobě.' : 'Křížek je uprostřed dráhy.';
    box.querySelector('p').textContent = `${where} ${tip}`;
    if (pts) {
      const n = pts.sum, best = n > d.bestGlider;
      if (best) store.set({ bestGlider: n });
      box.querySelector('h2').textContent = `${n} ${n === 1 ? 'bod' : n > 1 && n < 5 ? 'body' : 'bodů'} z\u00a0${TASK + 100}`;
      box.querySelector('p').textContent = `Čas ${clock(s.glide)} = ${pts.air}\u00a0b. Křížek ${Math.floor(dist)}\u00a0m = ${pts.spot}\u00a0b. `
        + (best ? 'Nový rekord!' : `Rekord: ${d.bestGlider}\u00a0b.`);
    }
    $('#surprise').hidden = store.get().board;   // dokud nástěnku neviděl
    if (ace) {
      const n = ace.sum, best = d.bestAce == null || n > d.bestAce, a = Math.abs(n);
      if (best) store.set({ bestAce: n });
      box.querySelector('h2').textContent = `${n < 0 ? '−' : ''}${a} ${a === 1 ? 'bod' : a > 1 && a < 5 ? 'body' : 'bodů'}`;
      box.querySelector('p').textContent = `Let ${ace.time}, ústřižky ${combat.st.cuts}\u00a0×\u00a0100, vlastní stuha ${ace.tape}${ace.line ? `, čára −${ace.line}` : ''}. ` + (best ? 'Nový rekord!' : `Rekord: ${d.bestAce}\u00a0b.`);
    }
    if (sweet != null) {
      const best = sweet > d.bestCandy;
      if (best) store.set({ bestCandy: sweet });
      box.querySelector('h2').textContent = `${sweet} z\u00a0${TOTAL} bonbonů`;
      box.querySelector('p').textContent = (candy.st.left === 5 ? 'Bonbony zůstaly v\u00a0letadle. Děti to viděly. ' : stars === 3 ? 'Plné kapsy a zubař má o\u00a0práci postaráno. ' : stars === 2 ? 'Děti chtějí ještě jedno kolo. ' : 'Zbytek sezobou srnky. ') + (best ? 'Nový rekord!' : `Rekord: ${d.bestCandy}.`);
    }
    const pr = progress(SKY, store.get().flights), rk = box.querySelector('.rank');
    rk.textContent = pr.text;
    rk.classList.toggle('up', pr.up);
    sound.play('land');
    if (pr.up) sound.play('up');
    box.hidden = false;
  }

  function crash(why) {
    s.why = why;
    s.mode = 'crash'; s.wait = 3.6; s.y = Math.max(s.y, .5);
    $('#phone').hidden = true;
    store.set({ crashes: store.get().crashes + 1 });
    if (why !== 'signál') ignite(s.x, s.z);
    say(why === 'signál' ? 'Našel ho houbař. Lepidlo máme.' : why === 'srážka' ? 'Srážka! Kdo měl přednost, se neví. Lepidlo spraví obě.' : 'Letiště zase hoří! Nic, co by nespravilo lepidlo.', 3.8);
    sound.play('crash');
    hint(why === 'signál' ? 'Lepím…' : 'Hasím a lepím…');
    $('#tx').className = '';
    navigator.vibrate?.(80);
    s.bits = plane.parts.map(() => ({ v: new T.Vector3(1 + Math.random() * 4, 4 + Math.random() * 4, Math.random() * 6 - 3), w: new T.Vector3(Math.random() * 8 - 4, Math.random() * 8 - 4, Math.random() * 8 - 4) }));
  }
  function tumble(dt) {
    s.wait -= dt;
    s.turn = 0; s.pitch *= .9;
    plane.parts.forEach((p, i) => {
      const b = s.bits[i];
      b.v.y -= 14 * dt;
      p.position.addScaledVector(b.v, dt);
      p.rotation.x += b.w.x * dt; p.rotation.y += b.w.y * dt; p.rotation.z += b.w.z * dt;
      const floorY = .25 - s.y;
      if (p.position.y < floorY) { p.position.y = floorY; b.v.y *= -.35; b.v.x *= .6; b.v.z *= .6; b.w.multiplyScalar(.55); }
    });
    if (s.wait <= 0) reset();
  }

  function phone(dt) {
    if (kind === 'candy' || store.get().quiet) return;   // na Den dětí a když má firma volno se nevolá
    if (s.mode !== 'air' || !store.get().flights) return;   // první let nikdo neruší
    if (s.callLeft > 0) {
      if (Math.ceil(s.callLeft / 1.6) !== Math.ceil((s.callLeft - dt) / 1.6)) sound.play('ring');
      s.callLeft -= dt;
      if (s.callLeft <= 0) { $('#phone').hidden = true; refuse('Zavolá znovu. Určitě.'); }
    } else if ((callIn -= dt) <= 0 && input.thr > .15) {   // při přistání nerušit
      callIn = 35 + Math.random() * 35;
      s.callLeft = 8;
      const vip = TROUBLES.filter((t) => t.vip);
      trouble = calls < 3 ? vip[(calls + 1) % 3] : TROUBLES[Math.floor(Math.random() * TROUBLES.length)];
      calls++;
      sound.play('ring');
      onCall();                        // od téhle chvíle je tlačítko ve věži červené
      $('#caller').textContent = `Volá: ${DEPTS[trouble.d]}`;
      $('#phone').hidden = false;
    }
  }

  function hints() {
    const tx = $('#tx');
    let c = '', t = '';
    const glider = kind === 'glider', toMe = -(s.x * Math.cos(s.psi) + s.z * Math.sin(s.psi)) / (Math.hypot(s.x, s.z) || 1);
    if (s.mode === 'ground' && !s.touch) {
      if (input.thr <= .25) { c = 't-up'; t = glider ? 'Páčku nahoru, naviják tě vytáhne' : hard ? 'Plyn nahoru a pak páku k\u00a0sobě' : 'Přidej plyn nahoru'; }
      else t = hard && !glider ? 'Páku k\u00a0sobě!' : 'Rozjíždí se…';
    } else if (s.mode === 'ground') t = input.thr > .06 ? 'Ještě jedno kolo?' : 'Dojíždí…';
    else if (s.mode === 'air' && kind === 'fighter' && s.air > 3 && input.thr >= .15) t = combat.st.over ? 'Stáhni plyn a přistaň' : combat.st.target ? (hard ? 'Proleť mu stuhou' : 'Zatoč za bílou stuhou') : 'Drž se ve vzduchu';
    else if (s.mode === 'air' && kind === 'candy' && s.air > 3 && input.thr >= .15) t = candy.st.left ? 'Nad dětmi klepni na Bonbony' : 'Rozdáno! Stáhni plyn a přistaň';
    else if (s.mode === 'air' && s.free) {
      if (s.air < 5) t = glider ? 'Teď už řídíš ty' : 'Páka k\u00a0sobě = nahoru';
      else if (toMe > .6) t = 'Letí k\u00a0tobě: zatáčení je obráceně';
      else if (glider && liftAt(s.x, s.z) > .5) t = 'Stoupák! Kroužit!';
    } else if (s.mode === 'air') {
      if (glider && s.climbTo) t = 'Naviják táhne…';
      else if (input.thr < .15) t = s.y - GEAR < 4 ? 'Páku lehce k\u00a0sobě = jemnější dosednutí' : 'Klesá na dráhu';
      else if (!s.usedStick && s.air > (glider ? 5 : 2)) { c = 't-stick'; t = glider ? 'Zatoč do točícího se listí' : 'Zatáčej, jako bys seděl v\u00a0kabině'; }
      else if (toMe > .6 && !s.thDir && s.side !== 9) t = 'Letí k\u00a0tobě: zatáčení je obráceně';
      else if (glider && s.thDir) t = 'Stoupá samo. Ven? Zatoč';
      else if (s.air > 7) t = glider ? 'Přistát? Páčku dolů' : 'Přistát? Stáhni plyn dolů';
    }
    const drop = $('#drop'), can = kind === 'candy' && s.mode === 'air' && candy.st.left > 0;
    if (drop.hidden === can) drop.hidden = !can;
    if (can) { const n = `${candy.st.left}×`, b = drop.lastElementChild; if (b.textContent !== n) b.textContent = n; drop.classList.toggle('now', !hard && s.y > 5 && candy.ready(s)); }
    const setup = $('#setup'), offer = s.mode === 'ground' && !s.touch && s.v < .5 && input.thr < .06 && store.get().flights > 0;
    if (setup.hidden === offer) setup.hidden = !offer;
    const label = `${M.name} · ${hard ? 'Modelář' : 'Začátečník'}`;
    if (setup.textContent !== label) setup.textContent = label;
    if (tx.className !== c) tx.className = c;
    if (s.mode !== 'crash') hint(t);
  }

  /* ---------- kamera a obraz ---------- */
  const tmp = new T.Vector3();
  function render(dt) {
    const w = canvas.clientWidth, hgt = canvas.clientHeight;
    if (w !== W || hgt !== H) {
      W = w; H = hgt;
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
      renderer.setSize(w, hgt, false);
      cam.aspect = w / Math.max(1, hgt);
    }
    const g = plane.group;
    g.position.set(s.x, s.y, s.z);
    const pitchTo = s.mode === 'air' ? clamp(Math.atan2(s.vy, s.v) + (input.thr < .15 && s.y < 4 ? .12 : 0), -.7, .6) : .07;
    s.pitch += (pitchTo - s.pitch) * ease(7, dt);
    const wob = s.mode === 'air' ? Math.sin(s.t * 2.3) * .03 : 0;
    if (s.free) g.quaternion.copy(q);
    else g.rotation.set(s.mode === 'air' ? clamp(s.turn * .85, -.95, .95) + wob : 0, -s.psi, s.pitch);
    if (plane.prop) {
      plane.prop.rotation.x += dt * (s.mode === 'crash' ? 0 : 6 + input.thr * 60);
      plane.blade.visible = input.thr < .5;
    }
    burn(dt);
    if (kind === 'fighter') combat.draw(performance.now() / 1000, paused ? 0 : dt, s.mode === 'crash');
    if (kind === 'candy') candy.draw(performance.now() / 1000, s);
    if (thermal.visible) swirl(performance.now() / 1000);
    if (s.mode === 'crash' || s.mode === 'done' || paused) sound.quiet();
    else sound.engine(input.thr, s.v, Math.hypot(s.x, s.y, s.z), kind === 'glider', M.tone);

    shadow.position.set(s.x, .07, s.z);
    shadow.rotation.y = -s.psi;
    shadow.visible = s.mode !== 'crash';
    shadow.material.opacity = clamp(.6 - s.y * .012, .22, .6);
    shadow.scale.setScalar(1 + s.y * .012);

    for (const r of rings) if (r.got && r.fade < 1) {
      r.fade += dt * 2;
      r.m.scale.setScalar(1 + r.fade * .7);
      r.m.material.opacity = 1 - r.fade;
      r.m.visible = r.fade < 1;
    }
    world.sock.rotation.z = Math.sin(performance.now() / 600) * .08 - .12;
    world.sock.rotation.y = Math.sin(performance.now() / 1900) * .2;

    // Pilot stojí, jen otáčí hlavou; dál od něj se obraz přiblíží.
    // Po vysypání se Začátečníkovi kamera na chvíli podívá, jak děti sbírají. Letadlo se zatím vede samo.
    const watch = kind === 'candy' && !hard && s.mode === 'air' && candy.st.since > .7 && candy.st.since < 4.2 && input.thr >= .15;
    look.lerp(watch ? tmp.set(ZONE.x, 3, ZONE.z) : tmp.set(s.x, Math.max(1.2, s.y * (kind === 'candy' ? .62 : .97)), s.z), ease(watch ? 5 : 9, dt));
    cam.position.copy(EYE);
    const flat = Math.hypot(look.x - EYE.x, look.z - EYE.z);
    if (flat < 5) cam.position.z += 5 - flat;
    cam.lookAt(look);
    const d = cam.position.distanceTo(look), span = 7.5 + d * (s.free ? .06 : .1) + (kind === 'glider' ? 3 : kind === 'fighter' ? 9 : kind === 'candy' && s.mode === 'air' ? 8 : 0);
    const f = clamp(2 * Math.atan(span / 2 / d / cam.aspect) * 180 / Math.PI, 13, 62);
    fov += (f - fov) * ease(4, dt);
    cam.fov = fov;
    cam.updateProjectionMatrix();
    renderer.render(scene, cam);
    // šipka k soupeři, který není v záběru
    const wh = $('#where'), foe = kind === 'fighter' && s.mode === 'air' && !combat.st.over && !paused && $('#phone').hidden ? combat.st.target : null;
    let off = 0;
    if (foe) { tmp.set(foe.x, foe.y, foe.z).project(cam); if (tmp.z > 1) off = -Math.sign(tmp.x); else if (Math.abs(tmp.x) > 1) off = Math.sign(tmp.x); }
    if (wh.hidden === !!off) wh.hidden = !off;
    if (off) { wh.style.cssText = `--c:${foe.color};${off < 0 ? 'left' : 'right'}:10px`; const l = off < 0 ? `‹ ${foe.name}` : `${foe.name} ›`; if (wh.textContent !== l) wh.textContent = l; }
    radar();
    const alt = s.mode === 'air' && kind === 'candy' ? `${Math.max(0, Math.round(s.y - GEAR))} m\n${candy.st.got} ks` : s.mode === 'air' && kind === 'fighter' ? `${clock(Math.max(0, ROUND - s.air))}\n${combatScore(s.air, combat.st.cuts, combat.st.whole, combat.st.lines).sum} b.` : s.mode === 'air' ? `${Math.max(0, Math.round(s.y - GEAR))} m${kind === 'glider' && !s.climbTo ? `\n${clock(s.glide)}` : ''}` : '';
    if ($('#alt').textContent !== alt) $('#alt').textContent = alt;
  }

  const rc = $('#radar').getContext('2d');
  function radar() {
    const k = 84 / 88, X = (x) => 84 + x * k, Y = (z) => 96 + z * k;
    rc.clearRect(0, 0, 168, 168);
    rc.fillStyle = '#d6f5bd';
    rc.fillRect(X(-RUNWAY_LEN / 2), Y(RUNWAY_Z) - 6, RUNWAY_LEN * k, 12);
    if (thermal.visible) { rc.fillStyle = '#ffffffb0'; for (const [x, z] of THERMALS) { rc.beginPath(); rc.arc(X(x), Y(z), TH_R * k, 0, 7); rc.fill(); } }
    rc.fillStyle = '#ffc81f';
    if (kind === 'fighter') for (const f of combat.foes) { rc.fillStyle = f.tape.n > 3 ? '#fff' : '#16324a'; rc.beginPath(); rc.arc(X(f.x), Y(f.z), 7, 0, 7); rc.fill(); rc.fillStyle = f.color; rc.beginPath(); rc.arc(X(f.x), Y(f.z), 5, 0, 7); rc.fill(); }
    rc.fillStyle = '#ffc81f';
    if (kind === 'candy') { rc.fillStyle = '#ef6fa8'; rc.beginPath(); rc.arc(X(ZONE.x), Y(ZONE.z), ZONE.r * k, 0, 7); rc.fill(); }
    if (!front()) for (const r of rings) if (!r.got) { rc.beginPath(); rc.arc(X(r.m.position.x), Y(r.m.position.z), 4, 0, 7); rc.fill(); }
    rc.fillStyle = '#16324a';
    rc.beginPath(); rc.arc(84, 96, 6, 0, 7); rc.fill();
    rc.save();
    const far = Math.min(1, 74 / (Math.hypot(s.x, s.z) || 1));   // dál než mapka = šipka na okraji
    rc.translate(X(s.x * far), Y(s.z * far)); rc.rotate(s.psi);
    rc.fillStyle = '#d8392b'; rc.strokeStyle = '#fff'; rc.lineWidth = 3;
    rc.beginPath(); rc.moveTo(15, 0); rc.lineTo(-10, -10); rc.lineTo(-5, 0); rc.lineTo(-10, 10); rc.closePath(); rc.stroke(); rc.fill();
    rc.restore();
  }

  function step(dt) {
    s.t += dt;
    s.loose = input.x ? 0 : s.loose + dt;
    s.idle = input.x || input.y ? 0 : s.idle + dt;   // kdo na páku nesahá, tomu pomocník nestříhá
    if (keys.has('KeyW')) setThrottle(input.thr + dt * 1.2);
    if (keys.has('KeyS')) setThrottle(input.thr - dt * 1.2);
    if (s.mode === 'air') s.free ? flyFree(dt) : fly(dt);
    else if (s.mode === 'ground') roll(dt);
    else if (s.mode === 'crash') tumble(dt);
    if (kind === 'fighter' && s.mode !== 'crash' && s.mode !== 'done' && combat.step(dt, s, !hard)) crash('srážka');
    if (kind === 'candy') candy.step(dt, s);
    if (kind === 'glider' && s.mode === 'air' && !s.climbTo) {
      s.glide += dt;
      if (!s.call1 && s.glide > TASK - 25) { s.call1 = true; if (input.thr >= .15) say(nbsp('Zbývá 25 s. Páčku dolů a na křížek'), 4); }
      if (!s.call2 && s.glide > TASK) { s.call2 = true; say('Dvě minuty! Teď už se body odečítají', 3); }
    }
    phone(dt);
    if (kind === 'glider' && s.mode === 'air' && !s.climbTo && s.vy > .6 && (s.beep -= dt) <= 0) { sound.vario(s.vy); s.beep = clamp(.75 - s.vy * .15, .22, .7); }
    if (sayT > 0 && (sayT -= dt) <= 0) say('');
  }
  function tick(now) {
    if (!on) return;
    const dt = clamp((now - last) / 1000, 0, .1);
    last = now;
    // Pomalejší telefon dostane víc kroků, ne pomalejší let.
    const n = Math.ceil(dt / .02);
    for (let i = 0; i < n && !paused; i++) step(dt / n);
    hints();
    render(dt);
    raf = requestAnimationFrame(tick);
  }

  return {
    start() { this.stop(); on = true; reset(); last = performance.now(); raf = requestAnimationFrame(tick); },
    stop() { on = false; cancelAnimationFrame(raf); sound.quiet(); },
    // poloha v režimu Modelář (náklon vpravo +, up = 1 je vzpřímeně)
    att() { return { bank: Math.asin(clamp(-R.set(0, 0, 1).applyQuaternion(q).y, -1, 1)), up: U.set(0, 1, 0).applyQuaternion(q).y }; },
    get combat() { return combat; }, get candy() { return candy; }, q, state: s, input, step, reset, setThrottle, setStick, ring() { callIn = 0; },
  };
}
