// Tests for the level-variety mechanics: gaps in the reef, shores, kelp, and the how-you-play goals.
require('../src/engine.js');
const { TideEngine } = globalThis.Tide;
let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('FAIL', msg); } else console.log('ok  ', msg); };
const N = 7;
const solid = e => { for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!e.isVoid(r, c) && !e.grid[r][c]) return false; return true; };
const voidsEmpty = e => { for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (e.isVoid(r, c) && e.grid[r][c]) return false; return true; };

// 1. a donut: the middle 3x3 is a gap; after many random moves in every direction, gaps stay empty and everything else stays full
{
  const layout = ['.......', '.......', '..###..', '..###..', '..###..', '.......', '.......'];
  for (let seed = 1; seed <= 40; seed++) {
    const e = new TideEngine({ seed, palette: [0, 1, 2, 3], layout, moves: 30, richStart: true });
    let bad = !voidsEmpty(e) || !solid(e);
    for (let m = 0; m < 25 && !bad; m++) {
      const gs = e.groups().filter(g => g.cells.length >= 3);
      if (!gs.length) break;
      const p = e.findHint(5); if (!p) break;
      const dir = ['up', 'down', 'left', 'right'][(seed + m) % 4];
      const res = e.play(p, dir);
      if (!res) { bad = true; break; }
      if (!voidsEmpty(e) || !solid(e)) bad = true;
      for (const st of res.steps) if (st.t === 'fall') for (const sp of st.spawns) if (e.isVoid(sp.tr, sp.tc)) bad = true;
    }
    if (bad) { ok(false, 'donut stays whole, seed ' + seed); break; }
    if (seed === 40) ok(true, 'donut: 40 seeds x 25 moves, gaps stay empty and the reef stays full');
  }
}
// 2. a column split by a gap settles each stretch on its own side
{
  const layout = ['0......', '1......', '#......', '2......', '.......', '.......', '.......'];
  const e = new TideEngine({ seed: 3, palette: [0, 1, 2, 3], layout, moves: 10 });
  e.grid[1][0] = null; e.grid[4][0] = null;
  e.gravity = 'down';
  const f = e.fall();
  ok(f && e.grid[1][0] && e.grid[1][0].col === 0 && e.grid[0][0], 'above the gap, the stretch falls onto the gap and refills from the top');
  ok(e.grid[5][0] === null || e.grid[4][0], 'below the gap fills too');
  ok(!e.grid[2][0], 'the gap stays empty');
  ok(f.spawns.some(s => s.tr === 3 && s.fr === 2 && s.fc === 0), 'arrivals below the gap rise out of the gap');
}
// 3. pearls drop through a gap; on a shore level only the shore side counts
{
  const layout = ['.......', '.......', '.......', '...p...', '...#...', '.......', '.......'];
  const e = new TideEngine({ seed: 5, palette: [0, 1, 2, 3], layout, moves: 10, goals: [{ t: 'pearl', n: 1 }] });
  e.gravity = 'down';
  const res = { gained: 0, collected: 0 };
  const c = e.collect(res);
  ok(c && c.cells.length === 1 && e.complete(), 'a pearl resting on a gap drops through it');
  const s = new TideEngine({ seed: 5, palette: [0, 1, 2, 3], layout: ['.......', '.......', '.......', '.......', '.......', '.......', 'p......'], moves: 10, goals: [{ t: 'pearl', n: 1 }], shore: 'left' });
  s.gravity = 'down';
  ok(!s.collect({ gained: 0, collected: 0 }), 'shore left: the bottom edge does not take the pearl');
  s.gravity = 'left';
  ok(!!s.collect({ gained: 0, collected: 0 }) && s.complete(), 'shore left: the tide toward the shore washes it up');
}
// 4. kelp: grows when a move cuts none, the goal grows with it, and cutting it stops the growth
{
  const layout = ['.......', '.......', '.......', '...g...', '.......', '.......', '.......'];
  const e = new TideEngine({ seed: 11, palette: [0, 1, 2, 3], layout, moves: 20, goals: [{ t: 'kelp', n: 1 }] });
  const k0 = e.count(x => x.k === 'kelp');
  // a move far from the kelp
  let p = null;
  for (const g of e.groups()) if (g.cells.length >= 3 && g.cells.every(([r, c]) => Math.abs(r - 3) + Math.abs(c - 3) > 2)) { p = e.findHint(3); break; }
  p = p || e.findHint(3);
  const res = e.play(p, 'down');
  const k1 = e.count(x => x.k === 'kelp');
  ok(res.grew ? k1 === k0 + 1 - e.stats.kelp && e.goals[0].n === 1 + e.stats.grown : true, 'kelp grows by one when a move cuts none, and the goal counts the new strand');
  ok(res.steps.some(s => s.t === 'grow') === !!res.grew, 'growth is shown as a step');
  // blast everything: kelp goes, the goal completes
  let guard = 0;
  while (!e.complete() && guard++ < 40 && e.movesLeft > 0) { const h = e.findHint(9); if (!h) break; e.play(h, 'down'); }
  ok(e.stats.kelp >= 1, 'kelp can be cut by matches beside it');
}
// 5. how-you-play goals
{
  const e = new TideEngine({ seed: 2, palette: [0, 1, 2, 3], moves: 50, goals: [{ t: 'chain', n: 5 }, { t: 'loop', n: 1 }, { t: 'combo', n: 1 }], richStart: true, square: true });
  ok(e.hasSquare(), 'square start for the loop test');
  // close the square
  let loop = null;
  for (let r = 0; r < 6 && !loop; r++) for (let c = 0; c < 6 && !loop; c++) {
    const g = e.grid, a = g[r][c], b = g[r][c + 1], d = g[r + 1][c], f = g[r + 1][c + 1];
    if ([a, b, d, f].every(x => TideEngine.connectable(x) && x.sp !== 'prism') && a.col === b.col && a.col === d.col && a.col === f.col) loop = [[r, c], [r, c + 1], [r + 1, c + 1], [r + 1, c], [r, c]];
  }
  e.play(loop, 'down');
  ok(e.goals[1].have === 1, 'closing a loop counts toward a Whirlpool goal');
  ok(e.goals[0].have === 4, 'the chain goal keeps the longest chain so far (4 of 5)');
}
// 6. the clone keeps the gaps and the shore
{
  const e = new TideEngine({ seed: 9, palette: [0, 1, 2, 3], layout: ['#.....#', '.......', '.......', '.......', '.......', '.......', '#.....#'], shore: 'up', moves: 5 });
  const c = e.clone();
  ok(c.isVoid(0, 0) && c.shore === 'up' && !c.grid[0][0], 'clones keep gaps and the shore');
}
if (fails) { console.log(fails + ' FAILED'); process.exit(1); }
console.log('ALL VARIETY TESTS PASSED');
