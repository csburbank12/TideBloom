// Bots that play Tidebloom levels: a 1-ply "skilled" greedy bot and a "casual" bot.
require('../src/engine.js');
require('../src/levels.js');
const { RNG } = globalThis.Tide;
const N4 = [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]];   // chains link corner to corner too
const DIRS = ['up', 'down', 'left', 'right'];
const DV = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };
// aims a finger can actually make: the natural end, or a drag past the end that doesn't link a neighbour or backtrack
function aims(e, p) {
  const last = p[p.length - 1], prev = p[p.length - 2];
  const nat = globalThis.Tide.naturalAims(p);
  return DIRS.filter(d => { if (nat.includes(d)) return true; const r = last[0] + DV[d][0], c = last[1] + DV[d][1]; return !(r === prev[0] && c === prev[1]) && !e.canExtend(p, r, c); });
}

function enumeratePaths(e, rng, cap, maxLen) {
  const out = [];
  const gs = e.groups().filter(g => g.cells.length >= 3);
  for (const gr of gs) {
    const set = new Set(gr.cells.map(([r, c]) => r * 7 + c));
    let budget = 260;
    const starts = rng.shuffle(gr.cells.slice()).slice(0, 8);
    for (const [r, c] of starts) {
      const path = [r * 7 + c], used = new Set(path);
      const dfs = () => {
        if (--budget < 0) return;
        if (path.length >= 3) out.push(path.slice());
        // close it into a Whirlpool when the walk ends next to its start
        if (path.length >= 4) { const a = path[0], z = path[path.length - 1]; if (Math.max(Math.abs(((a / 7) | 0) - ((z / 7) | 0)), Math.abs((a % 7) - (z % 7))) === 1) out.push(path.concat([a])); }
        if (path.length >= maxLen) return;
        const k = path[path.length - 1], pr = (k / 7) | 0, pc = k % 7;
        const nb = rng.shuffle(N4.slice());
        for (const [dr, dc] of nb) {
          const nr = pr + dr, nc = pc + dc;
          if (nr < 0 || nc < 0 || nr > 6 || nc > 6) continue;
          const nk = nr * 7 + nc;
          if (!set.has(nk) || used.has(nk)) continue;
          path.push(nk); used.add(nk); dfs(); path.pop(); used.delete(nk);
        }
      };
      dfs();
    }
  }
  // keep longest few plus a random sample
  out.sort((a, b) => b.length - a.length);
  const top = out.slice(0, Math.ceil(cap / 3));
  const rest = rng.shuffle(out.slice(Math.ceil(cap / 3))).slice(0, cap - top.length);
  return top.concat(rest).map(p => p.map(k => [(k / 7) | 0, k % 7]));
}

const SP_VALUE = { rh: 140, rv: 140, pulse: 260, prism: 420, lev: 600, star: 220 };
function pearlDist(e) {
  let d = 0;
  const S = e.shore;
  for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
    const x = e.grid[r][c]; if (!x || x.k !== 'pearl') continue;
    d += S === 'up' ? r : S === 'down' ? 6 - r : S === 'left' ? c : S === 'right' ? 6 - c : Math.min(r, c, 6 - r, 6 - c);
  }
  return d;
}
function evaluate(before, after, res) {
  if (after.complete()) return 1e7 + after.movesLeft;
  let v = res.gained * 0.15;
  after.goals.forEach((g, i) => {
    if (g.t === 'score') { v += (Math.min(g.n, after.score) - Math.min(g.n, before.score)) / g.n * 2500; return; }
    const d = g.have - before.goals[i].have;
    v += d / g.n * 4000 + d * 40;
  });
  for (const sp of res.created) v += SP_VALUE[sp] || 0;
  if (after.goals.some(g => g.t === 'pearl')) v += (pearlDist(before) - pearlDist(after)) * 120;
  if (res.grew) v -= 250;   // letting kelp spread costs a move later
  // specials still on board are potential
  return v;
}

function greedyMove(e, rng) {
  const paths = enumeratePaths(e, rng, 42, 9);
  let best = null, bestV = -Infinity;
  for (const p of paths) {
    for (const d of aims(e, p)) {
      const c = e.clone();
      const res = c.play(p, d);
      if (!res) continue;
      const v = evaluate(e, c, res) + rng.next();
      if (v > bestV) { bestV = v; best = [p, d]; }
    }
  }
  return best;
}
// "Thoughtful player": sees shifts and cascades from the current board but not future spawns,
// considers fewer options, and sometimes settles for a good-but-not-best move.
function mediumMove(e, rng) {
  const paths = enumeratePaths(e, rng, 22, 8);
  const scored = [];
  for (const p of paths) {
    for (const d of aims(e, p)) {
      const c = e.clone();
      c.rng = new RNG(rng.int(1e9) + 1);
      const res = c.play(p, d);
      if (!res) continue;
      scored.push([evaluate(e, c, res) + rng.next(), p, d]);
    }
  }
  if (!scored.length) return null;
  scored.sort((a, b) => b[0] - a[0]);
  const pick = rng.next() < 0.3 ? scored[rng.int(Math.min(6, scored.length))] : scored[0];
  return [pick[1], pick[2]];
}
function casualMove(e, rng) {
  // picks a reasonable-looking long chain, aims the tide at random
  const paths = enumeratePaths(e, rng, 30, 7);
  if (!paths.length) return null;
  let tot = 0; const w = paths.map(p => { const x = p.length * p.length; tot += x; return x; });
  let t = rng.next() * tot, i = 0;
  while (t > w[i]) { t -= w[i]; i++; }
  const pick = paths[Math.min(i, paths.length - 1)], ok = aims(e, pick);
  // the sand is right there on screen: a casual player still aims at it about half the time when it can
  if (e.shore && ok.includes(e.shore) && e.count(x => x.k === 'pearl') && rng.next() < 0.5) return [pick, e.shore];
  return [pick, ok[rng.int(ok.length)]];
}

// Tide Surge: careful players send it where it does the most good; casual ones pick a side and go
function surgeSide(e, policy, rng) {
  if (policy === 'casual') return rng.next() < 0.75 ? DIRS[rng.int(4)] : null;
  let best = null, bestV = -Infinity;
  for (const d of DIRS) {
    const c = e.clone(); c.rng = new RNG(rng.int(1e9) + 1);
    const res = c.surge(d); if (!res) continue;
    const v = evaluate(e, c, res) + rng.next();
    if (v > bestV) { bestV = v; best = d; }
  }
  return best;
}

function playLevel(level, policy, botSeed, movesOverride) {
  const e = globalThis.TideContent.engineFor(level, movesOverride != null ? { moves: movesOverride } : null);
  const rng = new RNG(botSeed);
  let safety = 0;
  while (!e.complete() && e.movesLeft > 0 && safety++ < 400) {
    if (e.surgeReady()) { const side = surgeSide(e, policy, rng); if (side) { e.surge(side); if (e.complete()) break; } }
    const mv = policy === 'casual' ? casualMove(e, rng) : policy === 'medium' ? mediumMove(e, rng) : greedyMove(e, rng);
    if (!mv) break;
    e.play(mv[0], mv[1]);
  }
  const won = e.complete();
  const used = e.movesUsed;
  if (won) e.bloomRush();
  return { won, used, score: e.score, stats: { loops: e.stats.loops, stars: e.stats.stars, surges: e.stats.surges } };
}

module.exports = { aims, enumeratePaths, greedyMove, mediumMove, casualMove, playLevel, evaluate, surgeSide };
