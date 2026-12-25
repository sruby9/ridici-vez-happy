import { store } from './store.js';
import { CHECKS, nbsp } from './texts.js';
import { sound } from './sound.js';
import { SKY, FIRM, rank } from './ranks.js';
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
  setTimeout(() => sound.play('gift'), 60);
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
  $('#state').textContent = red ? 'Máme průšvih' : store.get().quiet ? 'Firma má volno' : 'Všechno je OK';
  $('#bigLabel').innerHTML = red ? 'Jdu<br>hasit' : 'Jdu<br>létat';
}

function goHome() {
  flight?.stop();
  fire.stop();
  setColor(store.get().color);
  const s = store.get();
  const rec = [
    ['Na obloze', rank(SKY, s.flights), `Přistání: ${s.flights}`, s.bestDist == null ? '' : `Od křížku: ${Math.round(s.bestDist)}\u00a0m`],
    ['Ve firmě', rank(FIRM, s.saves), `Uhašeno: ${s.saves}`, s.saves ? `Klid: ${s.bestCalm}\u00a0%` : ''],
  ];
  $('#records').innerHTML = rec.map(([k, r, a, b]) => `<div><small>${k}</small><b>${r}</b><small>${a}${b ? `<br>${b}` : ''}</small></div>`).join('');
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
  sound.play('press');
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
    timer = setTimeout(() => { sound.play('press'); setColor(store.get().color === 'red' ? 'green' : 'red'); }, 1000);
  });
  for (const e of ['pointerup', 'pointercancel', 'pointerleave']) t.addEventListener(e, off);
}

$('#check').addEventListener('click', () => {
  const list = $('#auditList'), v = $('#verdict');
  list.textContent = '';
  v.hidden = true;
  $('#audit').hidden = false;
  const first = !store.get().checked;
  store.set({ checked: true });
  CHECKS.forEach(([name, lines, story], i) => setTimeout(() => {
    const li = document.createElement('li');
    const b = document.createElement('b'), s = document.createElement('span');
    b.textContent = name;
    s.textContent = nbsp(first && story ? story : pick(story ? [...lines, story] : lines));
    li.append(b, s);
    list.append(li);
    sound.play('tick');
  }, i * 320));
  setTimeout(() => {
    const red = !store.get().quiet && Math.random() < .4;   // když má firma volno, nic nehoří
    setColor(red ? 'red' : 'green');
    v.classList.toggle('bad', red);
    v.querySelector('strong').textContent = red ? 'Máme průšvih' : 'Všechno je OK';
    v.hidden = false;
    sound.play(red ? 'bad' : 'ok');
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

/* ---------- výběr letadla a režimu ---------- */
const MODE_TEXT = {
  easy: 'Zatáčíš, jako bys seděl v\u00a0kabině. Pustíš páku a letadlo se srovná. K\u00a0sobě = nahoru.',
  hard: 'Taky z\u00a0kabiny, ale bez pomoci: samo se nesrovná a pustí tě i\u00a0do přemetu.',
};
function drawPicker() {
  const s = store.get();
  for (const b of document.querySelectorAll('#models button')) b.setAttribute('aria-checked', b.dataset.model === s.model);
  for (const b of document.querySelectorAll('#modes button')) b.setAttribute('aria-checked', b.dataset.mode === s.mode);
  for (const b of document.querySelectorAll('#firm button')) b.setAttribute('aria-checked', !!b.dataset.quiet === !!s.quiet);
  $('#gliderText').textContent = s.bestGlider ? `Rekord ${s.bestGlider}\u00a0b.` : '2\u00a0minuty a\u00a0křížek.';
  $('#aceText').textContent = s.bestAce != null ? `Rekord ${s.bestAce}\u00a0b.` : 'Ustřihni jim stuhy.';
  $('#candyText').textContent = s.bestCandy ? `Rekord ${s.bestCandy}\u00a0bonbonů z\u00a060.` : 'Vysyp dětem bonbony z\u00a0letadla.';
  $('#modeText').textContent = MODE_TEXT[s.mode];
}
function openPicker() { drawPicker(); $('#picker').hidden = false; }
for (const b of document.querySelectorAll('#models button, #modes button')) b.addEventListener('click', () => {
  store.set(b.dataset.model ? { model: b.dataset.model } : { mode: b.dataset.mode });
  sound.play('tick');
  drawPicker();
});
for (const b of document.querySelectorAll('#firm button')) b.addEventListener('click', () => {
  const quiet = !!b.dataset.quiet;
  store.set({ quiet });
  if (quiet) { store.set({ refused: 0 }); setColor('green'); }   // staré průšvihy počkají, letí se
  sound.play('tick');
  drawPicker();
});
$('#choose').addEventListener('click', openPicker);
$('#setup').addEventListener('click', openPicker);
$('#pickGo').addEventListener('click', () => { $('#picker').hidden = true; startFlight(); });
$('#pickNo').addEventListener('click', () => { $('#picker').hidden = true; if (screen === 'flight') flight.start(); });

/* ---------- zvuk ---------- */
const drawSound = () => { for (const b of document.querySelectorAll('.snd')) { b.classList.toggle('off', sound.muted); b.setAttribute('aria-label', sound.muted ? 'Zapnout zvuk' : 'Vypnout zvuk'); } };
for (const b of document.querySelectorAll('.snd')) b.addEventListener('click', () => { sound.toggle(); drawSound(); sound.play('ok'); });
drawSound();

/* ---------- 3. a 4. hry ---------- */
async function startFlight() {
  show('flight');
  try {
    if (!flight) {
      const { createFlight } = await import('./flight.js');
      flight = createFlight({ onCall: () => setColor('red'), onFire: (hot) => { flight.stop(); startFire(hot); } });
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
function startFire(hot) { store.set({ refused: 0 }); show('fire'); fire.start(hot); }

for (const b of document.querySelectorAll('[data-home]')) b.addEventListener('click', goHome);
document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());

// Uložení do telefonu pro létání bez signálu
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));

// Adresa s #darek ukáže dárek znovu zabalený.
if (location.hash === '#darek' || !store.get().gift) show('gift'); else goHome();

window.vez = { sound, store, get flight() { return flight; }, fire, setColor };
