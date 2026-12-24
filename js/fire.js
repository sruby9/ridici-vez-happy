import { sound } from './sound.js';
import { FIRM, progress } from './ranks.js';
import { store } from './store.js';
import { DEPTS, TROUBLES, BONUS, nbsp } from './texts.js';

const $ = (s) => document.querySelector(s);
const LENGTH = 60, HOLD = .8, BUSY = 5, CHAT = 2.2;
// Sousedé v půdorysu 2 × 3
const NEXT = [[1, 2], [0, 3], [0, 3, 4], [1, 2, 5], [2, 5], [3, 4]];
const FLOORS = ['#f0c98b', '#b9d3df', '#c7e2a4', '#ffd98a', '#e4c3dd', '#a9dcd0'];
const CREW = [['Projekťák', '#ff7a2f', '#5b3a21'], ['Konzultantka', '#1fa64a', '#c98b2b'], ['Vývojář', '#6a59c9', '#24303b']];

// Zařízení místností při pohledu shora
const box = (x, y, w, h, c, r = 4) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
const desk = (x, y, c = '#a9713c') => box(x, y, 52, 26, c) + box(x + 15, y + 4, 22, 5, '#1c2b38', 2) + box(x + 13, y + 13, 26, 7, '#e8eef2', 2) + `<circle cx="${x + 26}" cy="${y + 37}" r="9" fill="#24435c"/>`;
const person = (x, y, c, h) => `<g><ellipse cx="${x}" cy="${y}" rx="15" ry="9" fill="${c}"/><circle cx="${x}" cy="${y}" r="7.5" fill="${h}"/></g>`;
const ART = [
  [0, 1, 2].map((i) => box(14 + i * 48, 38, 38, 38, '#b07a3f') + box(18 + i * 48, 42, 14, 14, '#d9a566', 2) + box(34 + i * 48, 42, 14, 14, '#c98f4d', 2) + box(18 + i * 48, 58, 30, 14, '#e3b679', 2)).join('') + box(18, 96, 42, 22, '#ff9f1c') + box(60, 100, 22, 4, '#1c2b38', 1) + box(60, 110, 22, 4, '#1c2b38', 1) + person(116, 106, '#ff7a2f', '#5b3a21'),
  box(16, 40, 120, 28, '#5d7484') + [0, 1, 2, 3].map((i) => `<circle cx="${32 + i * 29}" cy="54" r="9" fill="#ffc81f"/><circle cx="${32 + i * 29}" cy="54" r="4" fill="#5d7484"/>`).join('') + box(20, 90, 46, 32, '#3d5565') + box(26, 96, 20, 20, '#8fa5b5') + person(100, 104, '#24435c', '#c98b2b'),
  desk(16, 42) + desk(88, 42) + box(18, 104, 30, 20, '#d9a566') + box(52, 108, 20, 16, '#c98f4d') + person(110, 112, '#d8392b', '#24303b'),
  `<ellipse cx="76" cy="66" rx="42" ry="22" fill="#a9713c"/>` + [[34, 48], [76, 36], [118, 48], [118, 86], [34, 86]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8" fill="#24435c"/>`).join('') + person(76, 106, '#1fa64a', '#5b3a21'),
  desk(20, 42, '#8b6bb0') + box(100, 38, 36, 36, '#5e6b75') + `<circle cx="118" cy="56" r="8" fill="#c4ced5"/>` + person(108, 108, '#8f2f6f', '#c4ced5') + box(20, 104, 26, 18, '#fff', 2),
  [0, 1, 2].map((i) => box(10 + i * 26, 38, 22, 44, '#24435c') + box(14 + i * 26, 44, 14, 3, '#4fd077', 1) + box(14 + i * 26, 52, 14, 3, '#4fd077', 1) + box(14 + i * 26, 60, 14, 3, '#ffc81f', 1)).join('') + desk(94, 42, '#4d8f84') + person(50, 108, '#6a59c9', '#24303b'),
];

export function createFire({ onWin, onFly }) {
  const floor = $('#floor'), crewEl = $('#crew');
  floor.innerHTML = DEPTS.map((d, i) => `<div class="room" style="--f:${FLOORS[i]}"><svg viewBox="0 0 152 130" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${ART[i]}</svg><h3>${d}</h3></div>`).join('');
  const rooms = [...floor.children].map((el, i) => ({ el, i, inc: null }));
  crewEl.innerHTML = CREW.map(([n, c, h]) => `<div class="mate"><svg viewBox="0 0 70 60" aria-hidden="true"><path d="M9 60q0-24 26-24t26 24z" fill="${c}"/><circle cx="35" cy="24" r="17" fill="#f4c79c"/><path d="M17 23Q18 4 35 4t18 19q-10-9-18-9t-18 9z" fill="${h}"/><circle cx="29" cy="25" r="2.4" fill="#1c2b38"/><circle cx="41" cy="25" r="2.4" fill="#1c2b38"/><path d="M29 32q6 4 12 0" stroke="#8a4c2b" stroke-width="2" fill="none"/></svg><span>${n}</span><i></i></div>`).join('');
  const crew = [...crewEl.children].map((el, i) => ({ el, bar: el.querySelector('i'), label: el.querySelector('span'), name: CREW[i][0], busy: 0 }));

  let on = false, raf = 0, last = 0, time, calm, nextSpawn, chat, solved, dealt, bonusAt, askAt, bag, drag = null;
  let losses = 0;                    // každá prohra příští pokus trochu zlehčí

  const shuffle = (a) => a.map((v) => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map((v) => v[1]);

  let hot = false;                   // nebral telefon: horší start prvního pokusu
  function start(late = false) {
    stop();
    hot = late;
    $('#fireEnd').hidden = true;
    $('#fireIntro').hidden = false;
    reset();
    draw();
  }
  function reset() {
    for (const r of rooms) clear(r);
    floor.querySelectorAll('.done').forEach((e) => e.remove());
    for (const m of crew) { m.busy = 0; }
    time = 0; calm = hot ? 45 : 70; nextSpawn = .4; chat = 0; solved = 0; bag = []; dealt = false;
    bonusAt = Math.random() < .35 ? 18 + Math.random() * 30 : 999;
    askAt = 8 + Math.random() * 4;
    $('#chat').hidden = true;
  }
  function run() {
    reset();
    if (hot) { spawn(); spawn(); hot = false; }
    $('#fireIntro').hidden = true;
    $('#fireEnd').hidden = true;
    on = true;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  }
  function stop() {
    on = false;
    cancelAnimationFrame(raf);
    endDrag();
  }

  function clear(r) {
    if (!r.inc) return;
    if (drag?.inc === r.inc) endDrag();
    r.inc.el.remove();
    r.inc = null;
    r.el.classList.remove('hot');
  }
  function note(r, text, bad) {
    r.el.querySelector('.done')?.remove();
    const p = document.createElement('p');
    p.className = 'done' + (bad ? ' bad' : '');
    p.textContent = text;
    p.addEventListener('animationend', () => p.remove());
    r.el.append(p);
  }

  function put(r, type, tr) {
    const pace = time / LENGTH;
    const life = type === 'ask' ? 4 : type === 'bonus' ? 5 : (tr.big ? 7 : 6) - pace * 2.2;
    const el = document.createElement('button');
    el.className = 'inc ' + (type === 'job' ? (tr.big ? 'big' : '') : type);
    const text = type === 'ask' ? 'Jen se ptám…' : type === 'bonus' ? BONUS : tr.t;
    el.innerHTML = '<div class="h"></div><span></span>' + (type === 'job' && tr.big ? '<small>Podrž</small>' : '') + '<div class="t"></div>';
    el.querySelector('span').textContent = nbsp(text);
    const inc = { el, type, tr, life, left: life, hold: 0, room: r, bar: el.querySelector('.t'), fill: el.querySelector('.h') };
    el.addEventListener('pointerdown', (e) => grab(e, inc));
    r.inc = inc;
    r.el.append(el);
  }

  function spawn() {
    const free = rooms.filter((r) => !r.inc);
    if (!free.length) return;
    const anyRoom = free[Math.floor(Math.random() * free.length)];
    if (time > bonusAt) { bonusAt = 999; return put(anyRoom, 'bonus'); }
    if (time > askAt) { askAt = time + 9 + Math.random() * 6; return put(anyRoom, 'ask'); }
    // Každý vtip se ukáže jednou, než se začnou opakovat.
    if (!bag.some((t) => !rooms[t.d].inc)) {
      bag = shuffle(TROUBLES);
      if (!dealt) {                  // historky ze života mezi prvními
        const vip = bag.filter((t) => t.vip), rest = bag.filter((t) => !t.vip);
        bag = [...rest.slice(0, 2), ...vip, ...rest.slice(2)];
        dealt = true;
      }
    }
    const k = bag.findIndex((t) => !rooms[t.d].inc && !(time < 6 && t.big));
    if (k < 0) return;
    const [t] = bag.splice(k, 1);
    put(rooms[t.d], 'job', t);
  }

  function solve(inc, how) {
    const r = inc.room;
    clear(r);
    solved++;
    calm = Math.min(100, calm + (inc.type === 'bonus' ? 15 : inc.tr.big ? 4 : 2));
    note(r, how || (inc.type === 'bonus' ? 'Zbývá doladit detaily' : inc.tr.ok));
    sound.play('pop');
    navigator.vibrate?.(15);
  }
  function expire(inc) {
    const r = inc.room;
    if (inc.type !== 'job') return clear(r);
    calm -= 11;
    sound.play('spread');
    clear(r);
    note(r, 'Šíří se to!', true);
    put(r, 'job', inc.tr);
    const free = NEXT[r.i].map((i) => rooms[i]).filter((x) => !x.inc);
    if (free.length) put(free[Math.floor(Math.random() * free.length)], 'job', inc.tr);
    else calm -= 4;
  }

  /* klepnutí / podržení / přetažení */
  function grab(e, inc) {
    if (!on || chat > 0 || drag) return;
    e.preventDefault();
    drag = { inc, id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, over: null };
    try { inc.el.setPointerCapture(e.pointerId); } catch { /* starší prohlížeč */ }
  }
  addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y, { inc } = drag;
    if (!drag.moved && Math.hypot(dx, dy) > 14) {
      drag.moved = true;
      inc.hold = 0;
      inc.el.classList.add('drag');
      inc.room.el.classList.add('dragging');
    }
    if (!drag.moved) return;
    inc.el.style.transform = `translate(${dx}px,${dy}px) scale(.8)`;
    const top = crewEl.getBoundingClientRect();
    drag.over = null;
    for (const m of crew) {
      const b = m.el.getBoundingClientRect();
      const hit = e.clientY > top.top - 26 && e.clientX >= b.left - 4 && e.clientX < b.right + 4;
      if (hit) drag.over = m;
      m.el.classList.toggle('over', hit && m.busy <= 0);
    }
  });
  function endDrag() {
    if (!drag) return;
    const { inc } = drag;
    drag = null;
    inc.hold = 0;
    inc.el.classList.remove('drag');
    inc.el.style.transform = '';
    inc.room.el.classList.remove('dragging');
    for (const m of crew) m.el.classList.remove('over');
  }
  addEventListener('pointerup', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { inc, moved, over } = drag;
    endDrag();
    if (!on) return;
    if (moved) {
      if (!over) return;
      if (over.busy > 0) {
        over.el.classList.remove('no'); void over.el.offsetWidth; over.el.classList.add('no');
        sound.play('no');
        return;
      }
      over.busy = BUSY;
      if (inc.type === 'ask') { clear(inc.room); note(inc.room, 'Ať se ptá jeho'); } else solve(inc, 'Delegováno');
    } else if (inc.type === 'ask') {
      clear(inc.room);
      chat = CHAT;
      sound.play('blah');
      $('#chat').hidden = false;
    } else if (inc.type === 'bonus' || !inc.tr.big) solve(inc);
  });
  addEventListener('pointercancel', (e) => { if (drag?.id === e.pointerId) endDrag(); });

  function tick(now) {
    if (!on) return;
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    step(dt);
    draw();
    if (on) raf = requestAnimationFrame(tick);
  }
  function step(dt) {
    time += dt;
    nextSpawn -= dt;
    if (chat > 0 && (chat -= dt) <= 0) $('#chat').hidden = true;
    if (nextSpawn <= 0) { spawn(); nextSpawn = (1.65 - .95 * (time / LENGTH) + Math.random() * .3) * (1 + Math.min(3, losses) * .15); }
    for (const m of crew) m.busy = Math.max(0, m.busy - dt);
    const now = rooms.map((r) => r.inc).filter(Boolean);
    for (const inc of now) {
      if (inc.room.inc !== inc) continue;
      if (drag?.inc === inc && !drag.moved && inc.type === 'job' && inc.tr.big) {
        inc.hold += dt / HOLD;            // při držení se čas průšvihu zastaví
        if (inc.hold >= 1) solve(inc);
        continue;
      }
      if (drag?.inc === inc) continue;    // stejně tak při přetahování
      inc.left -= dt;
      if (inc.left <= 0) expire(inc);
    }
    if (calm <= 0) end(false);
    else if (time >= LENGTH) end(true);
  }
  function draw() {
    $('#clock').textContent = Math.max(0, Math.ceil(LENGTH - time));
    const c = Math.max(0, calm) / 100, bar = $('.calm i');
    bar.style.transform = `scaleX(${c})`;
    bar.style.background = c > .5 ? '#2fbf5d' : c > .25 ? '#ffc81f' : '#ff5a48';
    for (const r of rooms) {
      if (!r.inc) continue;
      r.inc.bar.style.transform = `scaleX(${Math.max(0, r.inc.left / r.inc.life)})`;
      r.inc.fill.style.transform = `scaleX(${r.inc.hold})`;
      r.el.classList.toggle('hot', r.inc.type === 'job' && r.inc.left < 2);
    }
    for (const m of crew) {
      m.el.classList.toggle('busy', m.busy > 0);
      m.bar.style.transform = `scaleX(${m.busy / BUSY})`;
      const label = m.busy > 0 ? 'Řeší to' : m.name;
      if (m.label.textContent !== label) m.label.textContent = label;
    }
  }

  function end(win) {
    stop();
    for (const r of rooms) clear(r);
    $('#chat').hidden = true;
    const s = store.get(), box = $('#fireEnd');
    losses = win ? 0 : losses + 1;
    if (win) {
      store.set({ saves: s.saves + 1, bestCalm: Math.max(s.bestCalm, Math.round(calm)) });
      onWin();
    }
    box.querySelector('h2').textContent = win ? 'Zasloužíš si letět' : 'Svoláváme mimořádnou poradu';
    box.querySelector('p').textContent = win
      ? `Vyřešených průšvihů: ${solved}. Klid firmy: ${Math.round(calm)}\u00a0%. Tlačítko je zase zelené.`
      : `Vydrželo to ${Math.round(time)} s. Program porady: proč máme tolik porad.`;
    sound.play(win ? 'win' : 'lose');
    const pr = progress(FIRM, store.get().saves), rk = box.querySelector('.rank');
    rk.hidden = !win;
    rk.textContent = pr.text;
    rk.classList.toggle('up', pr.up);
    if (win && pr.up) sound.play('up');
    const b = box.querySelector('[data-main]');
    b.textContent = win ? 'Jdu létat' : 'Zkusit znovu';
    b.onclick = win ? onFly : run;
    box.hidden = false;
  }

  $('#fireIntro .btn').addEventListener('click', run);
  return { start, stop, run, step, solve, get state() { return { on, time, calm, solved, rooms, crew }; } };
}
