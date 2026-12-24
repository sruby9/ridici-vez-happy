import { store } from './store.js';
import { CHECKS, nbsp } from './texts.js';
import { createFire } from './fire.js';

const $ = (s) => document.querySelector(s);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const calmMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

let screen = '';
let flight = null;

function show(name) {
  screen = name;
  for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== name;
}

/* ---------- 1. dárek ---------- */
$('#giftBtn').addEventListener('click', () => {
  const g = $('#gift');
  if (g.classList.contains('open')) return;
  g.classList.add('open');
  if (!calmMotion) {
    const colors = ['#ffd23f', '#d8392b', '#fff', '#1fa64a', '#63c1ee'];
    for (let i = 0; i < 44; i++) {
      const c = document.createElement('i');
      c.className = 'conf';
      c.style.background = colors[i % 5];
      g.append(c);
      const a = Math.random() * 6.28, r = 90 + Math.random() * 230;
      c.animate([{ transform: 'translate(0,0)' },
        { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r - 120}px) rotate(400deg)`, offset: .5, easing: 'ease-in' },
        { transform: `translate(${Math.cos(a) * r * 1.2}px,${600}px) rotate(900deg)` }],
      { duration: 1500 + Math.random() * 500, easing: 'ease-out', fill: 'forwards' });
    }
  }
  setTimeout(() => {
    store.set({ gift: true });
    g.classList.remove('open');
    g.querySelectorAll('.conf').forEach((c) => c.remove());
    goHome();
  }, 1400);
});

/* ---------- 2. hlavní obrazovka ---------- */
function setColor(color) {
  store.set({ color });
  const red = color === 'red';
  $('#home').classList.toggle('red', red);
  $('#state').textContent = red ? 'Máme průšvih' : 'Všechno je OK';
  $('#bigLabel').innerHTML = red ? 'Jdu<br>hasit' : 'Jdu<br>létat';
}

function goHome() {
  flight?.stop();
  fire.stop();
  setColor(store.get().color);
  const s = store.get();
  const rec = [
    ['Přistání', s.flights],
    ['Nejblíž křížku', s.bestDist == null ? '–' : `${Math.round(s.bestDist)} m`],
    ['Uhašeno směn', s.saves],
  ];
  $('#records').innerHTML = rec.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  $('#toHangar').hidden = !s.flights;
  $('#audit').hidden = true;
  show('home');
  requestAnimationFrame(orbit);
}

// Letadlo krouží kolem štítku: vpředu před ním, vzadu za ním.
function orbit(t) {
  if (screen !== 'home') return;
  const a = calmMotion ? 0.9 : t / 1500;
  const el = $('#orbit');
  const r = Math.min(el.parentNode.clientWidth * .5 + 6, innerWidth / 2 - 30);
  const depth = Math.sin(a);
  const x = Math.cos(a) * r, y = depth * r * .95;
  const dir = -depth;
  const flip = Math.sign(dir || 1) * Math.max(.18, Math.min(1, Math.abs(dir) * 1.8));
  el.style.zIndex = depth > 0 ? 3 : 1;
  el.style.transform = `translate(${x}px,${y}px) scale(${.85 + depth * .22}) scaleX(${flip}) rotate(${Math.cos(a * 2) * -6}deg)`;
  if (!calmMotion) requestAnimationFrame(orbit);
}

let busy = false;
$('#big').addEventListener('click', () => {
  if (busy) return;
  busy = true;
  $('#big').classList.add('down');
  setTimeout(() => {
    busy = false;
    $('#big').classList.remove('down');
    if (store.get().color === 'red') startFire(); else startFlight();
  }, 180);
});

// Tajný přepínač: podržet název 1 s.
{
  const t = $('#title');
  let timer = 0;
  const off = () => clearTimeout(timer);
  t.addEventListener('pointerdown', () => {
    off();
    timer = setTimeout(() => setColor(store.get().color === 'red' ? 'green' : 'red'), 1000);
  });
  for (const e of ['pointerup', 'pointercancel', 'pointerleave']) t.addEventListener(e, off);
}

$('#check').addEventListener('click', () => {
  const list = $('#auditList'), v = $('#verdict');
  list.textContent = '';
  v.hidden = true;
  $('#audit').hidden = false;
  CHECKS.forEach(([name, lines], i) => setTimeout(() => {
    const li = document.createElement('li');
    const b = document.createElement('b'), s = document.createElement('span');
    b.textContent = name;
    s.textContent = nbsp(pick(lines));
    li.append(b, s);
    list.append(li);
  }, i * 320));
  setTimeout(() => {
    const red = Math.random() < .4;
    setColor(red ? 'red' : 'green');
    v.classList.toggle('bad', red);
    v.querySelector('strong').textContent = red ? 'Máme průšvih' : 'Všechno je OK';
    v.hidden = false;
  }, 3000);
});
$('#verdict button').addEventListener('click', () => { $('#audit').hidden = true; });

/* ---------- 5. hangár: po prvním přistání ---------- */
$('#photo').addEventListener('error', () => { $('#polaroid').hidden = true; });
function openHangar() {
  flight?.stop();
  store.set({ board: true });
  const img = $('#photo');
  if (!img.getAttribute('src')) img.src = 'tata.jpg';   // když chybí, zůstane jen vzkaz
  show('hangar');
}
$('#toHangar').addEventListener('click', openHangar);
$('#surprise').addEventListener('click', openHangar);

/* ---------- 3. a 4. hry ---------- */
async function startFlight() {
  show('flight');
  try {
    if (!flight) {
      const { createFlight } = await import('./flight.js');
      flight = createFlight({ onCall: () => setColor('red'), onFire: () => { flight.stop(); startFire(); } });
    }
    $('#load').hidden = true;
    if (screen === 'flight') flight.start();
  } catch (err) {
    console.warn(err);
    $('#load').hidden = false;
    $('#load').textContent = 'Letadlo tu nechce nastartovat. Zkus appku zavřít a otevřít znovu, nebo jiný prohlížeč.';
  }
}
const fire = createFire({ onWin: () => setColor('green'), onFly: startFlight });
function startFire() { show('fire'); fire.start(); }

for (const b of document.querySelectorAll('[data-home]')) b.addEventListener('click', goHome);
document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());

// Adresa s #darek ukáže dárek znovu zabalený.
if (location.hash === '#darek' || !store.get().gift) show('gift'); else goHome();

window.vez = { get flight() { return flight; }, fire, setColor };
