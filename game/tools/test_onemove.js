// Every One Move puzzle: loads clean, its stored solution scores exactly par, and no legal swipe beats par.
require('../src/engine.js'); require('../src/levels.js');
const { scoreAll } = require('./onemove_gen.js');
const C = globalThis.TideContent;
let fails = 0;
C.ONE_MOVE.forEach((p, i) => {
  const e = C.oneMoveEngine(p);
  const problems = [];
  if (e.findRuns().length) problems.push('starts with a match');
  if (!e.hasValidMove()) problems.push('no legal move');
  const r = e.clone().play(p.sol.path, p.sol.dir);
  if (!r || r.gained !== p.par) problems.push(`solution scores ${r && r.gained}, par ${p.par}`);
  const { scored, capped } = scoreAll(e);
  const max = Math.max(...scored.map(x => x.s));
  if (capped || max !== p.par) problems.push(`exhaustive best ${max} ≠ par ${p.par}`);
  if (!(p.stars[0] < p.stars[1] && p.stars[1] < p.stars[2] && p.stars[2] <= p.par)) problems.push('star thresholds out of order ' + p.stars);
  if (problems.length) { fails++; console.log(`#${i + 1} FAIL`, problems.join('; ')); }
});
console.log(fails ? `${fails} puzzle failures` : `all ${C.ONE_MOVE.length} One Move puzzles verified (par is the true best)`);
process.exit(fails ? 1 : 0);
