// Postup v localStorage. Když není dostupný (soukromý režim), žije jen v paměti.
const KEY = 'ridici-vez-1';
const blank = () => ({
  gift: false, board: false, refused: 0, bestGlider: 0, bestAce: null, bestCandy: 0, quiet: false, sister: false, muted: false, model: 'trainer', mode: 'easy', color: 'green',
  flights: 0, bestDist: null, bestStars: 0, rings: 0, crashes: 0,
  saves: 0, bestCalm: 0,
});
let data = blank();
try { data = { ...data, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* nevadí */ }

export const store = {
  get: () => data,
  set(patch) {
    Object.assign(data, patch);
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* nevadí */ }
  },
};
