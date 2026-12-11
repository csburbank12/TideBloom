// Calibrate move limits + star thresholds. Usage: node tools/calibrate.js [runs] [from] [to] [--apply]
const fs = require('fs');
const bot = require('./bot.js');
const C = globalThis.TideContent;
const RUNS = +process.argv[2] || 16;
const FROM = +process.argv[3] || 0, TO = Math.min(+process.argv[4] || C.LEVEL_COUNT, C.LEVEL_COUNT);
const APPLY = process.argv.includes('--apply');
const JSON_OUT = (process.argv.find(a => a.startsWith('--json=')) || '').slice(7);
const pct = (arr, p) => { const a = arr.slice().sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(p * a.length))]; };
const round = (x, s) => Math.max(s, Math.round(x / s) * s);
// slack over the measured "typical player" moves, per world: generous early, tighter late
const SLACK_T = [2.0, 1.75, 1.65, 1.55, 1.45, 1.4, 1.35];   // over the thoughtful bot's slower games
const SLACK_C = [1.0, 0.9, 0.8, 0.7, 0.5, 0.55, 0.5];       // over the casual bot's median
const MIN_MOVES = [12, 14, 15, 15, 16, 16, 18];

const out = [];
const rows = [];
for (let i = FROM; i < TO; i++) {
  const L = C.buildLevel(i);
  const w = L.world;
  const g = [], c = [];
  for (let s = 0; s < RUNS; s++) {
    g.push(bot.playLevel(L, 'medium', 1000 + s, 200));
    c.push(bot.playLevel(L, 'casual', 2000 + s, 200));
  }
  const gu = g.map(x => x.won ? x.used : 999), cu = c.map(x => x.won ? x.used : 999);
  // typical player = the thoughtful bot's slower games
  const j = i % 10, tighten = 1 - 0.025 * j;   // levels get a little tighter through each world
  // pacing: a breather gets room to breathe, a spike asks for more, a guardian level is not squeezed by the world's tightening
  // shore levels ask for a new habit (aiming at the sand), so they get a little extra room while it is learned
  const pace = (L.pace === 'easy' ? 1.2 : L.pace === 'hard' ? 0.92 : L.boss ? 1 / tighten : 1) * (L.shore ? 1.25 : 1);
  const floor = MIN_MOVES[w] + (L.pace === 'easy' ? 3 : L.pace === 'hard' ? -2 : 0);
  const moves = Math.max(floor, Math.ceil(Math.max(pct(gu, 0.8) * SLACK_T[w], Math.min(pct(cu, 0.5), 150) * SLACK_C[w]) * tighten * pace));
  // re-run with the calibrated limit to set stars and measure win rates
  const g2 = [], c2 = [];
  for (let s = 0; s < RUNS; s++) {
    g2.push(bot.playLevel(Object.assign({}, L, { moves }), 'medium', 3000 + s));
    c2.push(bot.playLevel(Object.assign({}, L, { moves }), 'casual', 4000 + s));
  }
  const gw = g2.filter(x => x.won).length / RUNS, cw = c2.filter(x => x.won).length / RUNS;
  const winScores = g2.concat(c2).filter(x => x.won).map(x => x.score);
  const gScores = g2.filter(x => x.won).map(x => x.score);
  const s2 = winScores.length ? round(pct(winScores, 0.4), 100) : 3000;
  // three stars should take skill, not a lucky cascade: at least a quarter above two stars
  let s3 = gScores.length ? round(pct(gScores, 0.7), 100) : s2 * 2;
  s3 = Math.max(s3, round(s2 * 1.25, 100));
  out[i] = [moves, s2, s3];
  rows.push(`${String(i + 1).padStart(2)} w${w} goals=${L.goals.map(x => x.t + x.n).join(',').padEnd(34)} ${(L.pace || (L.boss ? 'boss' : '')).padEnd(4)} thoughtful p50=${pct(gu, .5)} p80=${pct(gu, .8)} | casual p50=${pct(cu, .5)} p80=${pct(cu, .8)} → moves ${moves} | win thoughtful ${(gw * 100).toFixed(0)}% casual ${(cw * 100).toFixed(0)}% | stars ${s2}/${s3}`);
  console.log(rows[rows.length - 1]);
}
if (JSON_OUT) { fs.writeFileSync(JSON_OUT, JSON.stringify({ from: FROM, to: TO, cal: out, rows }, null, 1)); console.log('wrote', JSON_OUT); }
if (APPLY) {
  const file = __dirname + '/../src/levels.js';
  let src = fs.readFileSync(file, 'utf8');
  let prev = null;
  const m = src.match(/\/\*CAL\*\/([\s\S]*?)\/\*END\*\//);
  try { prev = JSON.parse(m[1]); } catch (e) { prev = null; }
  const merged = [];
  for (let i = 0; i < C.LEVEL_COUNT; i++) merged[i] = out[i] || (prev && prev[i]) || [40, 3000, 6000];
  src = src.replace(/\/\*CAL\*\/[\s\S]*?\/\*END\*\//, '/*CAL*/' + JSON.stringify(merged) + '/*END*/');
  fs.writeFileSync(file, src);
  console.log('applied calibration to src/levels.js');
}
