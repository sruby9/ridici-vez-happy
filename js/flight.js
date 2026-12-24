import * as T from '../vendor/three.module.min.js';
import { store } from './store.js';
import { DEPTS, TROUBLES, nbsp } from './texts.js';

const $ = (s) => document.querySelector(s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (k, dt) => 1 - Math.exp(-k * dt);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/* Svět: pilot stojí v počátku a kouká k −Z. Dráha leží před ním podél osy X. */
const RUNWAY_Z = -16, RUNWAY_LEN = 84, RUNWAY_W = 11;
const GEAR = .72;            // výška trupu nad zemí na kolech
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

/* ---------- letadlo: hornoplošník, čumák míří k +X ---------- */
function buildPlane() {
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
  return { sock };
}

export function createFlight({ onCall, onFire }) {
  const canvas = $('#gl');
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(45, 1, .5, 900);
  cam.position.copy(EYE);
  const world = buildWorld(scene);
  const plane = buildPlane();
  plane.group.rotation.order = 'YZX';
  scene.add(plane.group);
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

  const input = { thr: 0, x: 0, y: 0 };
  const s = {};                      // stav letadla
  let callIn = 14 + Math.random() * 6; // odpočítává se napříč lety, ať hovor jednou přijde
  let paused = false, trouble = null;
  let on = false, raf = 0, last = 0, W = 0, H = 0;
  const look = new T.Vector3();
  let fov = 45;

  function reset() {
    Object.assign(s, {
      mode: 'ground', x: -20, y: GEAR, z: RUNWAY_Z, psi: 0, v: 0, vy: 0, turn: 0, pitch: 0,
      air: 0, climbTo: 0, appDir: 0, side: 0, touch: null, wait: 0, got: 0, usedStick: false,
      callLeft: 0, t: 0, warned: 0, bits: null,
    });
    setThrottle(0);
    setStick(0, 0);
    for (const p of plane.parts) { p.position.copy(p.userData.home); p.rotation.set(0, 0, 0); }
    plane.group.visible = true;
    for (const r of rings) { r.got = false; r.fade = 0; r.m.visible = true; r.m.scale.setScalar(1); r.m.material.opacity = 1; }
    $('#phone').hidden = true;
    $('#alarm').hidden = true;
    paused = false;
    $('#flightEnd').hidden = true;
    $('#tx').className = 't-up';
    hint('Přidej plyn nahoru');
    say('');
    look.set(s.x, s.y, s.z);
  }
  for (const p of plane.parts) p.userData.home = p.position.clone();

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
    input.y = Math.abs(y) < .16 ? 0 : y;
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
  $('#decline').addEventListener('click', () => { $('#phone').hidden = true; s.callLeft = 0; say('Odmítnuto. Ve věži to počká.', 2.4); });
  $('#answer').addEventListener('click', () => {
    $('#phone').hidden = true; s.callLeft = 0;
    paused = true;
    setStick(0, 0);
    $('#alarm p').textContent = nbsp(`${DEPTS[trouble.d]} hlásí: ${trouble.t}.`);
    $('#alarm').hidden = false;
  });
  $('#alarmBtn').addEventListener('click', () => onFire());
  $('#alarmNo').addEventListener('click', () => { $('#alarm').hidden = true; paused = false; });
  $('#flightEnd [data-again]').addEventListener('click', reset);

  /* ---------- let: režim Začátečník ---------- */
  // Kam má letadlo mířit? Páka doleva = na obrazovce doleva, ať letí odkudkoli.
  function wantedHeading() {
    const dist = Math.hypot(s.x, s.z) || 1, rx = s.x / dist, rz = s.z / dist;
    // Hráčova páka má přednost, dokud letadlo není opravdu daleko.
    if (input.x ? dist > FENCE + 14 : dist > FENCE + (s.side === 9 ? -26 : 0)) {
      if (s.side !== 9 && s.warned < 2) { say('Dál ne, vracím ho k tobě'); s.warned++; }
      s.side = 9;
      return { a: Math.atan2(-28 - s.z, -s.x * .3 - s.x), k: 1 };
    }
    s.side = 0;
    if (input.x) {
      const d = Math.sign(input.x), pull = clamp((HOME_R - dist) / 26, -1.1, .9);
      return { a: Math.atan2(rx * d + rz * pull, -rz * d + rx * pull), k: Math.abs(input.x) };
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
    s.v += (8.6 + 7.5 * input.thr - s.v) * ease(1.1, dt);

    const w = wantedHeading();
    let turn = 0, err = 0;
    if (w) {
      err = wrap(w.a - s.psi);
      // Při skoro opačném směru drž jednu stranu, ať necuká.
      if (Math.abs(err) > 2.3 && Math.abs(s.turn) > .15) err = Math.abs(err) * Math.sign(s.turn);
      const max = s.side === 9 ? 1.6 : 1.15;
      turn = clamp(err * 1.9, -max, max) * w.k;
    }
    turn *= clamp(h / 2.5, .25, 1);
    s.turn += (turn - s.turn) * ease(4, dt);
    s.psi = wrap(s.psi + s.turn * dt);

    // svisle
    let vy;
    if (input.y) s.climbTo = 0;
    if (low) {
      s.climbTo = 0;
      vy = -3.2 + input.y * 3;
      if (s.z > -6 && input.y >= 0) vy = h < 10 ? 1.5 : 0;                      // nad pilotem a hangárem neklesat
      else if (!input.x && Math.abs(err) > .7 && h < 8 && input.y >= 0) vy = -.4;  // nejdřív dotočit
      if (h < 3.2 && input.y > -.75) vy = Math.max(vy, -(1.25 + h * .62));      // jemné podrovnání
      vy = Math.min(vy, input.y > 0 ? -.55 : -.4);
      if (s.z > -6 && h < 10 && input.y >= 0) vy = 1.5;
    } else {
      vy = input.y * 6;
      if (s.climbTo && h < s.climbTo) vy = 3.6; else s.climbTo = 0;
      if (input.thr < .35 && !s.climbTo) vy -= (.35 - input.thr) * 6;
      if (h < 3 && input.y > -.75) vy = Math.max(vy, -.5 * h);
    }
    // Začátečníkovi letadlo samo přeskočí hangár a stromy, pokud ho naplno netlačí dolů.
    const obstacle = Math.hypot(s.x - HANGAR.x, s.z - HANGAR.z) < 27 || Math.hypot(s.x, s.z) > 80;
    if (obstacle && h < 13 && input.y > -.75) vy = Math.max(vy, 5);
    if (h > 34) vy = Math.min(vy, (40 - h) * .6);
    s.vy += (vy - s.vy) * ease(h < 3 ? 6 : 3, dt);

    s.x += Math.cos(s.psi) * s.v * dt;
    s.z += Math.sin(s.psi) * s.v * dt;
    s.y += s.vy * dt;

    if (Math.hypot(s.x - HANGAR.x, s.z - HANGAR.z) < HANGAR.r && s.y < HANGAR.h) return crash('hangár');
    if (Math.hypot(s.x, s.z) > 103 && s.y < 9) return crash('strom');
    if (s.y <= GEAR && s.vy <= 0) {
      const sink = -s.vy;
      s.y = GEAR; s.vy = 0;
      if (sink > 4) return crash('zem');
      if (low || input.y < 0 || s.v < 11) {
        s.touch = { sink, dist: Math.hypot(s.x, s.z - RUNWAY_Z), off: Math.abs(s.z - RUNWAY_Z) > RUNWAY_W / 2 + 1 || Math.abs(s.x) > RUNWAY_LEN / 2, air: s.air };
        s.mode = 'ground';
        if (s.air > 2) say(sink < 1 ? 'Ani to nedrnclo' : 'Dosedl');
      }
    }
    for (const r of rings) {
      if (!r.got && r.m.position.distanceTo(plane.group.position) < 4.6) {
        r.got = true; s.got++;
        store.set({ rings: store.get().rings + 1 });
        say(s.got === rings.length ? 'Všechny kruhy! Kdo to tu řídí?' : `Kruh ${s.got} z ${rings.length}`);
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
    if (go && s.v > 7.6) {
      s.mode = 'air'; s.air = 0; s.climbTo = 9; s.vy = 1.5; s.touch = null; s.appDir = 0;
      s.t = 0;
      say('Letíš!', 1.6);
    } else if (!go && s.touch && s.v < .3) {
      if (s.touch.air > 2) land(); else s.touch = null;
    }
  }

  function land() {
    s.mode = 'done';
    $('#phone').hidden = true;
    const { sink, dist, off } = s.touch, soft = sink < 1, near = !off && dist < 14;
    const stars = 1 + (soft ? 1 : 0) + (near ? 1 : 0), d = store.get();
    store.set({ flights: d.flights + 1, bestDist: off ? d.bestDist : Math.min(d.bestDist ?? 1e9, dist), bestStars: Math.max(stars, d.bestStars) });
    const box = $('#flightEnd');
    const star = (f) => `<svg viewBox="0 0 48 46" aria-hidden="true"><path d="M24 2l6.6 14.6L46 18 34.500 28.600 38 44 24 36 10 44l3.500-15.400L2 18l15.400-1.400z" fill="${f ? '#ffc81f' : '#e0d8c6'}" stroke="${f ? '#d99a10' : '#c9bfa8'}" stroke-width="2.500" stroke-linejoin="round"/></svg>`;
    box.querySelector('.stars').innerHTML = [0, 1, 2].map((i) => star(i < stars)).join('');
    box.querySelector('h2').textContent = stars === 3 ? 'Učebnicové přistání' : soft ? 'Jako do peřin' : near ? 'Přesně, i když s dupnutím' : 'Letadlo je celé, to stačí';
    const where = off ? 'Dráha je kousek vedle, louka to nevadí.' : `Od křížku ${Math.round(dist)} m.`;
    const tip = stars === 3 ? 'Firma mezitím přežila.' : !soft ? 'Těsně nad zemí zkus páku lehce nahoru.' : 'Křížek je uprostřed dráhy.';
    box.querySelector('p').textContent = `${where} ${tip}`;
    $('#surprise').hidden = store.get().board;   // dokud nástěnku neviděl
    box.hidden = false;
  }

  function crash(why) {
    s.why = why;
    s.mode = 'crash'; s.wait = 2.6; s.y = Math.max(s.y, .5);
    $('#phone').hidden = true;
    store.set({ crashes: store.get().crashes + 1 });
    say('Nic, co by nespravilo lepidlo.', 3);
    hint('Lepím…');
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
    if (s.mode !== 'air') return;
    if (s.callLeft > 0) {
      s.callLeft -= dt;
      if (s.callLeft <= 0) { $('#phone').hidden = true; say('Zavolá znovu. Určitě.', 2); }
    } else if ((callIn -= dt) <= 0 && input.thr > .15) {   // při přistání nerušit
      callIn = 35 + Math.random() * 35;
      s.callLeft = 8;
      trouble = TROUBLES[Math.floor(Math.random() * TROUBLES.length)];
      onCall();                        // od téhle chvíle je tlačítko ve věži červené
      $('#caller').textContent = `Volá: ${DEPTS[trouble.d]}`;
      $('#phone').hidden = false;
    }
  }

  function hints() {
    const tx = $('#tx');
    let c = '', t = '';
    if (s.mode === 'ground' && !s.touch) { if (input.thr <= .25) { c = 't-up'; t = 'Přidej plyn nahoru'; } else t = 'Rozjíždí se…'; }
    else if (s.mode === 'ground') t = input.thr > .06 ? 'Ještě jedno kolo?' : 'Dojíždí…';
    else if (s.mode === 'air') {
      if (input.thr < .15) t = s.y - GEAR < 4 ? 'Páka lehce nahoru = jemnější dosednutí' : 'Klesá na dráhu';
      else if (!s.usedStick && s.air > 2) { c = 't-stick'; t = 'Tady zatáčíš a stoupáš'; }
      else if (s.air > 7) t = 'Přistát? Stáhni plyn dolů';
    }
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
    g.rotation.set(s.mode === 'air' ? clamp(s.turn * .85, -.95, .95) + wob : 0, -s.psi, s.pitch);
    plane.prop.rotation.x += dt * (s.mode === 'crash' ? 0 : 6 + input.thr * 60);
    plane.blade.visible = input.thr < .5;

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
    look.lerp(tmp.set(s.x, Math.max(1.2, s.y * .97), s.z), ease(9, dt));
    cam.position.copy(EYE);
    const flat = Math.hypot(look.x - EYE.x, look.z - EYE.z);
    if (flat < 5) cam.position.z += 5 - flat;
    cam.lookAt(look);
    const d = cam.position.distanceTo(look), span = 7.5 + d * .1;
    const f = clamp(2 * Math.atan(span / 2 / d / cam.aspect) * 180 / Math.PI, 13, 62);
    fov += (f - fov) * ease(4, dt);
    cam.fov = fov;
    cam.updateProjectionMatrix();
    renderer.render(scene, cam);
    radar();
    const alt = s.mode === 'air' ? `${Math.max(0, Math.round(s.y - GEAR))} m` : '';
    if ($('#alt').textContent !== alt) $('#alt').textContent = alt;
  }

  const rc = $('#radar').getContext('2d');
  function radar() {
    const k = 84 / 88, X = (x) => 84 + x * k, Y = (z) => 96 + z * k;
    rc.clearRect(0, 0, 168, 168);
    rc.fillStyle = '#d6f5bd';
    rc.fillRect(X(-RUNWAY_LEN / 2), Y(RUNWAY_Z) - 6, RUNWAY_LEN * k, 12);
    rc.fillStyle = '#ffc81f';
    for (const r of rings) if (!r.got) { rc.beginPath(); rc.arc(X(r.m.position.x), Y(r.m.position.z), 4, 0, 7); rc.fill(); }
    rc.fillStyle = '#16324a';
    rc.beginPath(); rc.arc(84, 96, 6, 0, 7); rc.fill();
    rc.save();
    rc.translate(X(s.x), Y(s.z)); rc.rotate(s.psi);
    rc.fillStyle = '#d8392b'; rc.strokeStyle = '#fff'; rc.lineWidth = 3;
    rc.beginPath(); rc.moveTo(15, 0); rc.lineTo(-10, -10); rc.lineTo(-5, 0); rc.lineTo(-10, 10); rc.closePath(); rc.stroke(); rc.fill();
    rc.restore();
  }

  function step(dt) {
    s.t += dt;
    if (keys.has('KeyW')) setThrottle(input.thr + dt * 1.2);
    if (keys.has('KeyS')) setThrottle(input.thr - dt * 1.2);
    if (s.mode === 'air') fly(dt);
    else if (s.mode === 'ground') roll(dt);
    else if (s.mode === 'crash') tumble(dt);
    phone(dt);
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
    stop() { on = false; cancelAnimationFrame(raf); },
    state: s, input, step, reset, setThrottle, setStick, ring() { callIn = 0; },
  };
}
