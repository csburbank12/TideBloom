// Re-proves every One Move puzzle after a rules change: same boards, new exhaustive best.
// Par, the shown solution and star thresholds are recomputed with the generator's own formula.
// Usage: node tools/onemove_repar.js [--apply]
require('../src/engine.js'); require('../src/levels.js');
const fs = require('fs');
const { scoreAll } = require('./onemove_gen.js');
const C = globalThis.TideContent;
const APPLY = process.argv.includes('--apply');
const pct = (a, p) => a[Math.min(a.length - 1, Math.floor(p * a.length))];
const r10 = v => Math.max(10, Math.round(v / 10) * 10);
const out = [];
let changed = 0, loops = 0;
C.ONE_MOVE.forEach((p, i) => {
  const e = C.oneMoveEngine(p);
  const { scored, capped } = scoreAll(e);
  if (capped) throw new Error(`#${i + 1}: search capped`);
  const ss = scored.map(x => x.s).sort((a, b) => a - b);
  // ties go to the shortest path, so the shown best tide is the simplest one
  const best = scored.reduce((a, b) => (b.s > a.s || (b.s === a.s && b.p.length < a.p.length)) ? b : a);
  const par = best.s, isLoop = globalThis.Tide.TideEngine.isLoop(best.p);
  const same = par === p.par;
  // an unchanged par keeps its thresholds; a new par gets the generator's formula, kept in strict order
  let stars = same ? p.stars.slice() : [r10(Math.max(pct(ss, 0.75), par * 0.3)), r10(par * 0.65), r10(par * 0.95)];
  if (!same) { stars[2] = Math.min(stars[2], par); stars[1] = Math.min(stars[1], stars[2] - 10); stars[0] = Math.min(stars[0], stars[1] - 10); }
  if (!same) changed++;
  if (isLoop) loops++;
  console.log(`#${String(i + 1).padStart(2)} ${C.ONE_MOVE_TIERS[p.tier].name.padEnd(9)} par ${p.par} -> ${par}${same ? '' : '  CHANGED'}${isLoop ? '  (best is a Whirlpool)' : ''}  moves ${scored.length}`);
  out.push(Object.assign({}, p, { par, stars, sol: { path: best.p, dir: best.d } }));
});
console.log(`${changed} pars changed, ${loops} puzzles now solved by a loop`);
if (APPLY) {
  const file = __dirname + '/../src/levels.js';
  let src = fs.readFileSync(file, 'utf8');
  const slim = out.map(p => ({ tier: p.tier, seed: p.seed, palette: p.palette, layout: p.layout, specials: p.specials, par: p.par, stars: p.stars, sol: p.sol }));
  src = src.replace(/\/\*ONEMOVE\*\/[\s\S]*?\/\*ENDONEMOVE\*\//, '/*ONEMOVE*/' + JSON.stringify(slim) + '/*ENDONEMOVE*/');
  fs.writeFileSync(file, src);
  fs.writeFileSync(__dirname + '/onemove.json', JSON.stringify(slim));
  console.log('applied to src/levels.js');
}
