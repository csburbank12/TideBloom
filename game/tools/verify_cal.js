// Plays every level at its shipped move limit and reports bot win rates.
// usage: node tools/verify_cal.js RUNS FROM TO [--cal=file.json]
require('../src/engine.js'); require('../src/levels.js');
const fs = require('fs');
const bot = require('./bot.js');
const C = globalThis.TideContent;
const RUNS = +process.argv[2] || 24, FROM = +process.argv[3] || 0, TO = Math.min(+process.argv[4] || C.LEVEL_COUNT, C.LEVEL_COUNT);
const calArg = process.argv.find(a => a.startsWith('--cal='));
if (calArg) C.setCal(JSON.parse(fs.readFileSync(calArg.slice(6), 'utf8')));
for (let i = FROM; i < TO; i++) {
  const L = C.buildLevel(i);
  let gw = 0, cw = 0, left = [];
  const gScores = [], allScores = [], use = { loops: 0, stars: 0, surges: 0, games: 0 };
  for (let s = 0; s < RUNS; s++) {
    const g = bot.playLevel(L, 'medium', 7000 + s); if (g.won) { gw++; left.push(L.moves - g.used); gScores.push(g.score); allScores.push(g.score); }
    const c = bot.playLevel(L, 'casual', 8000 + s); if (c.won) { cw++; allScores.push(c.score); }
    for (const k of ['loops', 'stars', 'surges']) use[k] += g.stats[k];
    use.games++;
  }
  left.sort((a, b) => a - b);
  const pct = (arr, p) => { const a = arr.slice().sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(p * a.length))] : null; };
  const per = k => +(use[k] / use.games).toFixed(2);
  console.log(JSON.stringify({ i, level: i + 1, world: L.world, moves: L.moves, thoughtful: Math.round(gw / RUNS * 100), casual: Math.round(cw / RUNS * 100), spareMedian: left[left.length >> 1] ?? null,
    stars: L.stars, p40all: pct(allScores, 0.4), p70thoughtful: pct(gScores, 0.7), perGame: { loops: per('loops'), urchins: per('stars'), surges: per('surges') } }));
}
