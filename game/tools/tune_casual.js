// Re-tunes move limits after a rules change, level by level, against the casual player.
// Each level keeps its old place on the difficulty curve: its new casual win rate targets the old one plus BONUS
// (players should feel the change), never below 40% or above 96%, while the thoughtful player still wins >= 95%.
// usage: node tools/tune_casual.js FROM TO BASE_LOG... --bonus=12 --out=file.json
require('../src/engine.js'); require('../src/levels.js');
const fs = require('fs');
const bot = require('./bot.js');
const C = globalThis.TideContent;
const args = process.argv.slice(2);
const FROM = +args[0], TO = +args[1];
const logs = args.filter(a => a.endsWith('.log'));
const BONUS = +((args.find(a => a.startsWith('--bonus=')) || '--bonus=12').slice(8));
const OUT = (args.find(a => a.startsWith('--out=')) || '--out=/tmp/tune.json').slice(6);
const base = {};
for (const f of logs) for (const l of fs.readFileSync(f, 'utf8').split('\n')) { try { const r = JSON.parse(l); base[r.i] = r; } catch (e) { /* skip */ } }
const MIN = [12, 14, 15, 15, 16, 16, 18];
const RUNS_C = 32, RUNS_T = 24;
const rate = (L, moves, policy, runs, seed0) => { let w = 0; for (let s = 0; s < runs; s++) if (bot.playLevel(Object.assign({}, L, { moves }), policy, seed0 + s).won) w++; return Math.round(w / runs * 100); };
const out = {};
for (let i = FROM; i < TO; i++) {
  const L = C.buildLevel(i), hiStart = L.moves;
  const target = Math.max(40, Math.min(96, (base[i] ? base[i].casual : 70) + BONUS));
  let lo = MIN[L.world], hi = hiStart;
  if (i <= 1) lo = hi;                                // the first two levels stay generous
  // smallest move count whose casual win rate reaches the target
  while (lo < hi) { const mid = (lo + hi) >> 1; if (rate(L, mid, 'casual', RUNS_C, 5000) >= target) hi = mid; else lo = mid + 1; }
  let moves = hi, t = rate(L, moves, 'medium', RUNS_T, 6000);
  while (t < 95 && moves < hiStart + 6) { moves++; t = rate(L, moves, 'medium', RUNS_T, 6000); }
  const c = rate(L, moves, 'casual', RUNS_C, 7000);
  out[i] = { moves, target, casual: c, thoughtful: t };
  console.log(JSON.stringify({ i, level: i + 1, from: hiStart, moves, target, casual: c, thoughtful: t }));
  fs.writeFileSync(OUT, JSON.stringify(out));
}
