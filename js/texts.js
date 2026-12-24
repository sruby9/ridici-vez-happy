// Všechny vtipy na jednom místě, ať se dají snadno upravit.
// Třetí položka = hláška, která se ukáže hned při první kontrole.
export const CHECKS = [
  ['Obchod', ['Slíbil to do pátku. Neřekl kterého.', 'Zákazník je nadšený. Zatím nic nedostal.', 'Sleva byla výjimečná. Jako vždycky.'], 'B tým si máme odvézt. Chtějí A tým.'],
  ['Plánování', ['Plán sedí. Realita se opozdila.', 'Verze plánu: finální 7.', 'Kapacity jsou. Na papíře.']],
  ['Nákup', ['Šroubky na cestě. Od října.', 'Dodavatel to prý už odeslal.', 'Koupili jsme to levně. Dvakrát.']],
  ['Výroba', ['Jede. Neptej se co.', 'Stroje běží, lidi taky.', 'Norma splněna. Hluk taky.']],
  ['Kvalita', ['Zmetky mají vynikající kvalitu.', 'Prošlo to. Těsně, ale prošlo.', 'Měřili jsme dvakrát. Vyšlo to jinak.'], 'Prý drahá sračka. Na ceně pracujeme.'],
  ['Údržba', ['Drží to. Izolepa taky.', 'Klepalo to. Už neklepe nic.', 'WD-40 doplněno.']],
  ['Finance', ['Sedí to na korunu. Hledáme kterou.', 'Faktura je na cestě. Pěšky.', 'Rozpočet dýchá. Mělce.']],
  ['HR', ['Všichni jsou spokojení. V anketě.', 'Teambuilding přežili všichni.', 'Dovolené schváleny. Všechny naráz.'], 'B tým se ptá, kdo je v tom A týmu.'],
  ['AI', ['Prý už to umí samo. Prý.', 'Odpověděla sebejistě. A špatně.', 'Navrhla víc porad. Vypnuli jsme ji.']],
];

export const DEPTS = ['Sklad', 'Výroba', 'Nákup', 'Obchod', 'Finance', 'IT'];

// d = oddělení (index do DEPTS), big = nutno podržet, ok = hláška po vyřešení
// vip = historky ze života, přijdou v každé hře na řadu brzy
export const TROUBLES = [
  { d: 3, big: 1, vip: 1, t: 'Odvezte si ten B tým a pošlete mi sem A tým', ok: 'B tým přejmenován na A' },
  { d: 3, vip: 1, t: 'Zákazník křičí do telefonu', ok: '„Mami, proč ten pán tak křičí?“' },
  { d: 5, vip: 1, t: 'Prý je naše ERP drahá sračka', ok: 'Po slevě už není drahá' },
  { d: 0, big: 1, t: 'Sklad je v mínusu, ale palety tam stojí', ok: 'Palety přesvědčeny' },
  { d: 0, t: 'Inventura našla o ještěrku víc', ok: 'Necháme si ji' },
  { d: 0, t: 'Někdo zaparkoval před rampou', ok: 'Přeparkováno' },
  { d: 1, t: 'Došla káva', ok: 'Káva je na cestě' },
  { d: 1, big: 1, t: 'Stroj stojí a nikdo na nic nesahal', ok: 'Vypnout, zapnout' },
  { d: 1, t: 'Výkres platí. Ten druhý taky', ok: 'Platí ten třetí' },
  { d: 2, t: 'Přišlo 1000 šroubků. Chtěli jsme 100', ok: 'Máme zásobu' },
  { d: 2, big: 1, t: 'Dodavatel zdražil. Včera. Zpětně', ok: 'Usmlouváno' },
  { d: 2, t: 'Objednávka odešla faxem', ok: 'Fax vypnut' },
  { d: 3, t: 'Termín byl včera', ok: 'Dohodnuto na zítřek' },
  { d: 3, big: 1, t: 'Drobná úprava na 40 stran', ok: 'Zkráceno na 39' },
  { d: 3, t: 'Slíbili jsme to zdarma', ok: 'Zdarma, ale s DPH' },
  { d: 4, t: 'Chybí koruna. Už třetí den', ok: 'Byla pod stolem' },
  { d: 4, big: 1, t: 'Uzávěrka je dnes. Data budou zítra', ok: 'Uzavřeno' },
  { d: 4, t: 'Účtenka z myčky je za 900', ok: 'Schváleno mlčky' },
  { d: 5, big: 1, t: 'Go-live v pátek odpoledne', ok: 'Přesunuto na pondělí' },
  { d: 5, big: 1, t: 'Celé ERP je v Excelu', ok: 'Excel uzamčen' },
  { d: 5, t: 'Heslo je na monitoru', ok: 'Lísteček otočen' },
  { d: 5, t: 'Tiskárna chce azurovou', ok: 'Tiskneme černě' },
];
export const BONUS = 'Projekt je hotový na 90 %. Už třetí měsíc.';

// Jednopísmenné předložky nesmí zůstat na konci řádku.
export const nbsp = (t) => t.replace(/(^|\s)([kosuvzai])\s/gi, '$1$2\u00a0');

// Po odmítnutí prvního hovoru
export const SISTER = '„Mami, proč ten pán na tatínka tak křičí?“';

// Po třetím nezvednutém hovoru v řadě už se létat nedá
export const STINK = ['Zákazník už sedí v autě a jede k vám.', 'Zákazník našel tvoje soukromé číslo.', 'Zákazník svolal poradu. V tvojí kanceláři.', 'B tým to zkusil vyřešit sám.'];
