// Generate One Move puzzles: boards where one swipe is far better than the obvious ones.
// Every legal swipe (every path, every aim a finger can make) is scored exactly, so par is the true best.
// Usage: node tools/onemove_gen.js [--apply]
require('../src/engine.js');
const fs = require('fs');
const { TideEngine, RNG, hashString } = globalThis.Tide;
require('../src/levels.js');
// the move enumerator, scorer and board maker live in levels.js, so the game can solve the Daily One Move on the device
const K = globalThis.TideContent;
const allMoves = K.omAllMoves, scoreAll = K.omScoreAll, makeCandidate = K.omCandidate, toLayout = K.omLayout, TIERS = K.OM_TIERS;
function countLeft(e) { let n = 0; for (const row of e.grid) for (const x of row) if (x) n++; return n; }
const pct = (a, p) => a[Math.min(a.length - 1, Math.floor(p * a.length))];

function build(p) { return new TideEngine({ seed: p.seed, palette: p.palette, layout: p.layout, specials: p.sps || p.specials.filter(s => s.sp !== 'prism'), moves: 1, noRefill: true }); }

if (require.main === module) {
  const APPLY = process.argv.includes('--apply');
  const puzzles = [];
  const t0 = Date.now();
  TIERS.forEach((tier, ti) => {
    const found = [];
    for (let attempt = 0; found.length < tier.count * 3 && attempt < 6000; attempt++) {
      const seed = hashString(`onemove-${ti}-${attempt}`);
      const cand = makeCandidate(tier, seed);
      const puzzle = { tier: ti, seed, palette: tier.palette, layout: cand.layout, specials: cand.sps };
      const e = build(puzzle);
      if (e.findRuns().length || !e.hasValidMove()) continue;
      const { scored, capped } = scoreAll(e);
      if (capped || scored.length < 40) continue;
      const ss = scored.map(x => x.s).sort((a, b) => a - b);
      const best = scored.reduce((a, b) => b.s > a.s ? b : a);
      const par = best.s, p90 = pct(ss, 0.9), p75 = pct(ss, 0.75);
      const near = scored.filter(x => x.s >= par * 0.95).length;
      const ratio = par / Math.max(1, p90);
      if (ratio < tier.ratio || near > tier.near || best.p.length > 8 || (best.casc < 1 && best.trig < 1)) continue;
      const r10 = v => Math.max(10, Math.round(v / 10) * 10);
      found.push(Object.assign(puzzle, {
        par, stars: [r10(Math.max(p75, par * 0.3)), r10(par * 0.65), r10(par * 0.95)],
        sol: { path: best.p, dir: best.d }, moves: scored.length, ratio: +ratio.toFixed(2), near,
        info: { casc: best.casc, trig: best.trig, combo: best.combo, cleared: best.cleared },
      }));
    }
    // keep a spread: easiest first within the tier
    found.sort((a, b) => (a.ratio * Math.log(a.moves) / a.near) - (b.ratio * Math.log(b.moves) / b.near));
    const step = found.length / tier.count;
    const pick = [];
    for (let k = 0; k < tier.count && k * step < found.length; k++) pick.push(found[Math.floor(k * step)]);
    console.log(`${tier.name}: ${found.length} candidates, picked ${pick.length}`);
    pick.forEach((p, k) => console.log(`  #${puzzles.length + k + 1} par ${p.par} ratio ${p.ratio} near ${p.near} moves ${p.moves} sol ${p.sol.path.length}${p.sol.dir} ${JSON.stringify(p.info)}`));
    puzzles.push(...pick);
  });
  console.log(`generated ${puzzles.length} puzzles in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  const slim = puzzles.map(p => ({ tier: p.tier, seed: p.seed, palette: p.palette, layout: p.layout, specials: p.specials, par: p.par, stars: p.stars, sol: p.sol }));
  fs.writeFileSync(__dirname + '/onemove.json', JSON.stringify(slim));
  if (APPLY) {
    const file = __dirname + '/../src/levels.js';
    let src = fs.readFileSync(file, 'utf8');
    src = src.replace(/\/\*ONEMOVE\*\/[\s\S]*?\/\*ENDONEMOVE\*\//, '/*ONEMOVE*/' + JSON.stringify(slim) + '/*ENDONEMOVE*/');
    fs.writeFileSync(file, src);
    console.log('applied to src/levels.js');
  }
}
module.exports = { allMoves, scoreAll, build, TIERS, makeCandidate, toLayout };
