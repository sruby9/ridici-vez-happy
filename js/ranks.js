// [od kolika, název]
export const SKY = [[0, 'Žák'], [3, 'Pilot'], [8, 'Kapitán'], [18, 'Generální ředitel oblohy']];
export const FIRM = [[0, 'Trainee'], [1, 'Projekťák'], [3, 'Krizový manažer'], [6, '18 let praxe']];
export const rank = (list, n) => list.filter(([k]) => n >= k).at(-1)[1];
// Text po odehrané hře: povýšení, nebo kolik zbývá.
export function progress(list, n) {
  const hit = list.find(([k]) => k === n && k > 0), next = list.find(([k]) => k > n);
  return { up: !!hit, text: hit ? `Povýšení: ${hit[1]}` : next ? `Další hodnost: ${next[1]} (${n} z\u00a0${next[0]})` : `Hodnost: ${list.at(-1)[1]}` };
}
