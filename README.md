# Řídicí věž

Statická webová appka (HTML, CSS, JS, Three.js). Bez build kroku a bez backendu.

Spuštění na počítači: `python3 -m http.server` v této složce, pak `http://localhost:8000`.
Adresa s `#darek` na konci ukáže dárek znovu zabalený.

- `tata.jpg`: fotka na nástěnku v hangáru (když chybí, ukáže se jen vzkaz)
- `icon.svg`: předloha ikon v PNG
- `sw.js`: uloží appku do telefonu. **Po každé změně souborů zvedni v něm číslo verze.**
- `js/texts.js`: všechny hlášky a průšvihy
- `js/app.js`: dárek a hlavní obrazovka
- `js/flight.js`: létání (Three.js)
- `js/combat.js`: souboj stíhaček se stuhami
- `js/candy.js`: Den dětí, bonbony z letadla
- `js/fire.js`: hašení průšvihů
- `js/ranks.js`: hodnosti
- `js/sound.js`: zvuky skládané v prohlížeči
- `js/store.js`: postup v localStorage

Písma Barlow a Barlow Condensed (SIL OFL 1.1), Three.js 0.170 (MIT, `vendor/`).
