// Generate One Move puzzles: boards where one swipe is far better than the obvious ones.
// Every legal swipe (every path, every aim a finger can make) is scored exactly, so par is the true best.
// Usage: node tools/onemove_gen.js [--apply]
require('../src/engine.js');
const fs = require('fs');
const { TideEngine, RNG, hashString } = globalThis.Tide;
const N4 = [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]];   // chains link corner to corner too
const DIRV = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };

function allMoves(e, cap) {
  const out = [], seen = new Set();
  let capped = false;
  for (const gr of e.groups()) {
    if (gr.cells.length < 3) continue;
    const set = new Set(gr.cells.map(([r, c]) => r * 7 + c));
    for (const [r0, c0] of gr.cells) {
      const path = [r0 * 7 + c0], used = new Set(path);
      const dfs = () => {
        if (out.length > cap) { capped = true; return; }
        // a 4+ walk that ends beside its start can also be closed into a Whirlpool
        const closable = path.length >= 4 && (() => { const a = path[0], z = path[path.length - 1]; return Math.max(Math.abs(((a / 7) | 0) - ((z / 7) | 0)), Math.abs((a % 7) - (z % 7))) === 1; })();
        for (const closed of (path.length >= 3 ? (closable ? [false, true] : [false]) : [])) {
          const key = path.join(',') + (closed ? '@' : '');
          if (!seen.has(key)) {
            seen.add(key);
            const p = path.map(k => [(k / 7) | 0, k % 7]);
            if (closed) p.push(p[0]);
            const last = p[p.length - 1], prev = p[p.length - 2];
            const natural = globalThis.Tide.naturalAims(p);
            for (const d of Object.keys(DIRV)) {
              if (!natural.includes(d)) {
                const nr = last[0] + DIRV[d][0], nc = last[1] + DIRV[d][1];
                if (nr === prev[0] && nc === prev[1]) continue;      // a finger can't aim back over the previous tile
                if (e.canExtend(p, nr, nc)) continue;                // dragging that way would link the neighbour, not aim
              }
              out.push([p, d]);
            }
          }
        }
        if (path.length >= 12) return;
        const k = path[path.length - 1], r = (k / 7) | 0, c = k % 7;
        for (const [dr, dc] of N4) {
          const nr = r + dr, nc = c + dc;
          if (nr < 0 || nc < 0 || nr > 6 || nc > 6) continue;
          const nk = nr * 7 + nc;
          if (!set.has(nk) || used.has(nk)) continue;
          path.push(nk); used.add(nk); dfs(); path.pop(); used.delete(nk);
        }
      };
      dfs();
    }
  }
  return { moves: out, capped };
}
function scoreAll(e, cap) {
  const { moves, capped } = allMoves(e, cap || 250000);
  const scored = [];
  for (const [p, d] of moves) {
    const c = e.clone();
    const r = c.play(p, d);
    if (r) scored.push({ p, d, s: r.gained, casc: r.cascades, trig: r.triggered.length, combo: r.combo, cleared: 49 - countLeft(c) });
  }
  return { scored, capped };
}
function countLeft(e) { let n = 0; for (const row of e.grid) for (const x of row) if (x) n++; return n; }
function toLayout(e) {
  return e.grid.map(row => row.map(x => {
    if (!x) return '.';
    if (x.k === 'rock') return x.hp >= 3 ? 'K' : x.hp === 2 ? 'R' : 'r';
    if (x.k === 'pearl') return 'p';
    if (x.sp === 'prism') return 'w';
    if (x.bub) return String.fromCharCode(65 + x.col);
    return String(x.col);
  }).join(''));
}
const pct = (a, p) => a[Math.min(a.length - 1, Math.floor(p * a.length))];

const TIERS = [
  { name: 'Shallows', count: 10, palette: [0, 1, 2, 3, 4], specials: [2, 3], kinds: ['rh', 'rv', 'pulse'], bubbles: [0, 0], rocks: [0, 0], ratio: 2.0, near: 6 },
  { name: 'Currents', count: 10, palette: [0, 1, 2, 3, 4], specials: [3, 4], kinds: ['rh', 'rv', 'pulse', 'pulse', 'prism'], bubbles: [0, 4], rocks: [0, 0], ratio: 2.5, near: 4 },
  { name: 'Abyss', count: 10, palette: [0, 1, 2, 3, 4, 5], specials: [3, 5], kinds: ['rh', 'rv', 'pulse', 'prism', 'lev'], bubbles: [0, 4], rocks: [0, 4], ratio: 3.0, near: 3 },
];

function makeCandidate(tier, seed) {
  const rng = new RNG(seed ^ 0x9e3779b9);
  const base = new TideEngine({ seed, palette: tier.palette, avoidP: 1 });
  const cells = [];
  for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) cells.push([r, c]);
  rng.shuffle(cells);
  const nSp = tier.specials[0] + rng.int(tier.specials[1] - tier.specials[0] + 1);
  const nB = tier.bubbles[0] + rng.int(tier.bubbles[1] - tier.bubbles[0] + 1);
  const nR = tier.rocks[0] + rng.int(tier.rocks[1] - tier.rocks[0] + 1);
  let i = 0;
  const specials = [];
  for (let k = 0; k < nSp; k++) {
    const [r, c] = cells[i++]; const x = base.grid[r][c];
    const sp = tier.kinds[rng.int(tier.kinds.length)];
    if (sp === 'lev' && specials.some(s => s[2] === 'lev')) { k--; continue; }
    x.sp = sp; if (sp === 'prism') x.col = -1;
    specials.push([r, c, sp]);
  }
  for (let k = 0; k < nB; k++) { const [r, c] = cells[i++]; base.grid[r][c].bub = 1; }
  for (let k = 0; k < nR; k++) { const [r, c] = cells[i++]; base.grid[r][c] = { id: 9000 + k, k: 'rock', col: -1, sp: null, bub: 0, hp: 1 + rng.int(2) }; }
  const layout = toLayout(base);
  const sps = specials.filter(([r, c, sp]) => sp !== 'prism').map(([r, c, sp]) => ({ r, c, sp }));
  return { layout, sps, specials };
}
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
module.exports = { allMoves, scoreAll, build, TIERS };
