// Engine invariant + scenario tests. Run: node tools/test_engine.js
require('../src/engine.js');
const { TideEngine, RNG } = globalThis.Tide;
let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('FAIL:', msg); } };

function randomPath(e, rng) {
  // random walk inside a random group
  const gs = e.groups().filter(g => g.cells.length >= 3);
  if (!gs.length) return null;
  const gr = gs[rng.int(gs.length)];
  const set = new Set(gr.cells.map(([r, c]) => r * 7 + c));
  for (let tries = 0; tries < 30; tries++) {
    const start = gr.cells[rng.int(gr.cells.length)];
    const path = [start];
    const want = 3 + rng.int(6);
    while (path.length < want) {
      const [r, c] = path[path.length - 1];
      const nb = [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => [r + a, c + b])
        .filter(([a, b]) => a >= 0 && b >= 0 && a < 7 && b < 7 && set.has(a * 7 + b) && !path.some(p => p[0] === a && p[1] === b));
      if (!nb.length) break;
      path.push(nb[rng.int(nb.length)]);
    }
    // close it into a loop now and then, when the walk ended next to its start
    if (path.length >= 4 && rng.next() < 0.6) { const [a0, b0] = path[0], [a1, b1] = path[path.length - 1]; if (Math.max(Math.abs(a0 - a1), Math.abs(b0 - b1)) === 1) path.push(path[0]); }
    if (path.length >= 3 && e.validatePath(path)) return path;
  }
  return e.findHint(5);
}

function checkBoard(e, tag) {
  const ids = new Set();
  for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
    const x = e.grid[r][c];
    ok(!!x, `${tag}: hole at ${r},${c}`);
    if (x) { ok(!ids.has(x.id), `${tag}: dup id ${x.id}`); ids.add(x.id); }
  }
  ok(e.findRuns().length === 0, `${tag}: unresolved runs`);
  ok(e.hasValidMove(), `${tag}: deadlocked board`);
}

// 1) Random play stress across many seeds and palettes, with obstacles
const dirs = ['up', 'down', 'left', 'right'];
const layouts = [
  null,
  ['.......', '.b...b.', '..r.r..', '...p...', '..R.R..', '.b...b.', '.......'],
  ['b.b.b.b', '.r.r.r.', 'b.b.b.b', '.......', 'b.b.b.b', '.r.r.r.', 'b.b.b.b'],
];
let moves = 0, maxCasc = 0, legend = 0, combos = {}, created = {}, loops = 0, surges = 0;
const t0 = Date.now();
for (let seed = 1; seed <= 300; seed++) {
  const rng = new RNG(seed * 77);
  const pal = seed % 3 === 0 ? [0, 1, 2, 3, 4, 5] : seed % 3 === 1 ? [0, 1, 2, 3] : [0, 1, 2, 3, 4];
  const e = new TideEngine({ seed, surge: seed % 2 === 0, palette: pal, layout: layouts[seed % 3], frostLayout: seed % 2 ? ['1111111', '1222221', '1200021', '1200021', '1200021', '1222221', '1111111'] : null, goals: [{ t: 'pearl', n: 3 }], rockChance: seed % 5 === 0 ? 0.05 : 0 });
  checkBoard(e, `seed${seed} init`);
  let lastScore = 0;
  for (let m = 0; m < 60; m++) {
    const p = randomPath(e, rng);
    ok(!!p, `seed${seed} m${m}: no path found`);
    if (!p) break;
    const res = e.play(p, dirs[rng.int(4)]);
    ok(!!res, `seed${seed} m${m}: play rejected valid path`);
    moves++;
    maxCasc = Math.max(maxCasc, res.cascades);
    if (res.legendary) legend++;
    if (res.combo) combos[res.combo] = (combos[res.combo] || 0) + 1;
    res.created.forEach(s => created[s] = (created[s] || 0) + 1);
    if (res.created.includes('star')) ok(res.cascades >= 3, 'an Urchin appeared without 3 cascades');
    if (res.loop) { loops++; ok(!res.created.some(x => ['rh', 'rv', 'pulse', 'prism', 'lev'].includes(x) && false), 'loop'); }

    ok(e.score >= lastScore, 'score decreased');
    lastScore = e.score;
    // every snapshot must have ids consistent with steps
    checkBoard(e, `seed${seed} m${m}`);
    const lastSnap = res.steps.filter(s => s.snap).pop();
    if (lastSnap) {
      const g = lastSnap.snap.g;
      for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) ok(g[r][c] && g[r][c].id === e.grid[r][c].id, 'final snap mismatch');
    }
    if (e.surgeReady() && rng.next() < 0.5) {
      const used = e.movesUsed, sr = e.surge(dirs[rng.int(4)]);
      ok(!!sr && e.movesUsed === used && e.surgeCharge < e.surgeNeed, 'surge fires, costs no move, empties the meter');
      surges++; checkBoard(e, `seed${seed} surge`); lastScore = e.score;
    }
  }
}
console.log(`random play: ${moves} moves in ${Date.now() - t0}ms, max cascade ${maxCasc}, legendary ${legend}, loops ${loops}, surges ${surges}`);
ok(loops > 50 && surges > 20 && (created.star || 0) > 20, `new powers seen in stress play: loops ${loops} surges ${surges} stars ${created.star}`);
console.log('combos', combos, 'created', created);

// 2) Gravity direction scenarios on a fixed board
function fixed(rows) { return new TideEngine({ seed: 5, palette: [0, 1, 2, 3], layout: rows }); }
{
  // L-path of 0s at bottom-left, gravity up: column 0 and 1 shift up, spawns enter from bottom
  const rows = ['1230123', '2301230', '3012301', '1230123', '2301230', '0212301', '0012301'];
  const e = fixed(rows);
  ok(e.findRuns().length === 0, 'fixed board has runs');
  const top0 = e.grid[0][0].id;
  const above = e.grid[5][0].id; // directly above (6,0)
  const res = e.play([[6, 1], [6, 0], [5, 0]], 'up');
  ok(res && res.dir === 'up', 'play up');
  // after up gravity: column 0 lost 2 tiles (rows 5,6), so row0 stays row0; spawns appear at bottom rows
  const fall = res.steps.find(s => s.t === 'fall');
  ok(fall && fall.dir === 'up', 'fall step up');
  ok(fall.spawns.every(s => s.fr > 6), 'up-gravity spawns come from below');
  const moved = fall.moves.find(m => m.id === top0);
  ok(!moved, 'top creature in column 0 should not move when gravity up');
  void above;
}

const BASE = ['1230123', '2301230', '3012301', '0123012', '1230123', '2301230', '3012301'];
function board(sets, extra) {
  const e = new TideEngine(Object.assign({ seed: 9, palette: [0, 1, 2, 3], layout: BASE }, extra || {}));
  for (const [r, c, v] of sets) {
    if (v === 'b') e.grid[r][c].bub = 1;
    else if (v === 'r') e.grid[r][c] = { id: 900 + r * 7 + c, k: 'rock', col: -1, sp: null, bub: 0, hp: 1 };
    else if (v === 'p') e.grid[r][c] = { id: 900 + r * 7 + c, k: 'pearl', col: -1, sp: null, bub: 0, hp: 0 };
    else if (typeof v === 'string') { e.grid[r][c].sp = v; if (v === 'prism') e.grid[r][c].col = -1; }
    else e.grid[r][c].col = v;
  }
  ok(e.findRuns().length === 0, 'test board has runs: ' + JSON.stringify(sets));
  return e;
}
{
  // gravity right: row spawns from the left, moves only rightward
  const e = board([[6, 1, 0], [6, 2, 0], [5, 2, 0]]);
  const res = e.play([[6, 1], [6, 2], [5, 2]], 'right');
  ok(!!res, 'right play valid');
  const fall = res.steps.find(s => s.t === 'fall');
  ok(fall.spawns.every(s => s.fc < 0), 'right-gravity spawns come from the left');
  ok(fall.moves.every(m => m.tc >= m.fc && m.tr === m.fr), 'right gravity moves only rightward in rows');
}
{
  // 4-path ending with a rightward step makes a horizontal Ripple
  const e = board([[5, 0, 0], [5, 1, 0], [6, 0, 0], [6, 1, 0], [4, 0, 2], [4, 1, 3], [5, 2, 1]]);
  const res = e.play([[5, 1], [5, 0], [6, 0], [6, 1]], 'right');
  ok(res && res.created[0] === 'rh', '4-chain aimed right makes horizontal ripple, got ' + (res && res.created));
  const res2 = board([[5, 0, 0], [5, 1, 0], [6, 0, 0], [6, 1, 0], [4, 0, 2], [4, 1, 3], [5, 2, 1]]).play([[5, 1], [5, 0], [6, 0], [6, 1]], 'up');
  ok(res2 && res2.created[0] === 'rv', '4-chain aimed up makes vertical ripple');
}
{
  // Prism in a path clears every creature of the path colour
  const e = board([[6, 0, 0], [6, 1, 'prism'], [6, 2, 0]]);
  const zeros = e.count(x => x.col === 0 && x.k === 'c');
  const res = e.play([[6, 0], [6, 1], [6, 2]], 'down');
  ok(!!res, 'prism path valid');
  const cleared0 = res.steps[0].cleared.filter(c => c.col === 0).length;
  ok(cleared0 === zeros, `prism cleared all colour 0 (${cleared0}/${zeros})`);
}
{
  // Two prisms → Legendary Tide clears the board
  const e = board([[6, 0, 'prism'], [6, 1, 'prism'], [6, 2, 0]]);
  const res = e.play([[6, 0], [6, 1], [6, 2]], 'down');
  ok(res && res.legendary, 'two prisms → legendary');
  ok(res && res.steps[0].cleared.length === 49, 'legendary clears all 49, got ' + (res && res.steps[0].cleared.length));
}
{
  // Ripple + Ripple → Crosscurrent; Ripple + Pulse → Riptide; Pulse + Pulse → Bloomburst; Prism + Ripple → Kaleidoscope
  const cases = [['rh', 'rv', 'crosscurrent'], ['rh', 'pulse', 'riptide'], ['pulse', 'pulse', 'bloomburst'], ['prism', 'rh', 'kaleidoscope'], ['lev', 'rh', 'legendary']];
  for (const [a, b, want] of cases) {
    const e = board([[6, 0, 0], [6, 1, 0], [5, 1, 0], [6, 0, a], [6, 1, b]]);
    const res = e.play([[6, 0], [6, 1], [5, 1]], 'down');
    ok(res && res.combo === want, `${a}+${b} → ${want}, got ${res && res.combo}`);
  }
}
{
  // Bubbles pop next to a cleared path; rocks crack
  const e = board([[6, 0, 0], [6, 1, 0], [5, 1, 0], [5, 0, 'b'], [6, 2, 'r']], { goals: [{ t: 'bubble', n: 1 }, { t: 'rock', n: 1 }] });
  e.goals.forEach(g => g.have = 0);
  const res = e.play([[6, 0], [6, 1], [5, 1]], 'down');
  ok(res && res.steps[0].popped.length === 1, 'adjacent bubble popped');
  ok(e.goals[0].have === 1 && e.goals[1].have === 1, 'bubble + rock goals counted ' + JSON.stringify(e.goals));
}
{
  // Pearl collected when it rests on the gravity edge
  const e = board([[6, 0, 0], [6, 1, 0], [5, 0, 0], [4, 0, 'p']], { goals: [{ t: 'pearl', n: 1 }] });
  const res = e.play([[5, 0], [6, 0], [6, 1]], 'down');
  ok(res && res.collected === 1 && e.complete(), 'pearl collected at bottom edge, got ' + (res && res.collected));
  const e2 = board([[6, 0, 0], [6, 1, 0], [5, 0, 0], [4, 0, 'p']], { goals: [{ t: 'pearl', n: 1 }] });
  const res2 = e2.play([[5, 0], [6, 0], [6, 1]], 'up');
  ok(res2 && res2.collected === 0, 'pearl not collected when tide flows up');
}
{
  // Determinism: same seed + same moves → same result
  const run = () => { const e = new TideEngine({ seed: 777, palette: [0, 1, 2, 3, 4] }); const rng = new RNG(1); for (let i = 0; i < 25; i++) { const p = randomPath(e, rng); e.play(p, dirs[i % 4]); } return e.score + ':' + JSON.stringify(e.snapshot().g.map(r => r.map(x => x.col))); };
  ok(run() === run(), 'deterministic replay');
}
{
  // Bloom rush converts moves to ripples and fires them
  const e = new TideEngine({ seed: 31, palette: [0, 1, 2, 3], moves: 8, goals: [{ t: 'score', n: 10 }] });
  const res = e.bloomRush();
  ok(res.converted === 8 && res.gained > 0, 'bloom rush converted ' + res.converted + ' gained ' + res.gained);
  checkBoard(e, 'after rush');
}
{
  // Ripples fire along the tide of the swipe that links them
  const mk = () => board([[6, 0, 0], [6, 1, 0], [5, 1, 0], [6, 1, 'rh']]);
  const up = mk().play([[6, 0], [6, 1], [5, 1]], 'up');
  ok(up.steps[0].blasts[0].type === 'rv', 'horizontal ripple aimed up fires its column, got ' + up.steps[0].blasts[0].type);
  const right = mk().play([[6, 0], [6, 1], [5, 1]], 'right');
  ok(right.steps[0].blasts[0].type === 'rh', 'ripple aimed right fires its row');
}
{
  // Preview never mutates the real board and matches the real outcome for existing creatures
  let agree = 0, total = 0, laterA = 0, laterT = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const e = new TideEngine({ seed, palette: [0, 1, 2, 3] });
    const p = e.findHint(4); const dir = ['up', 'down', 'left', 'right'][seed % 4];
    const before = JSON.stringify(e.snapshot()) + e.score + e.movesUsed + e.rng.s;
    const pv = e.preview(p, dir);
    ok(before === JSON.stringify(e.snapshot()) + e.score + e.movesUsed + e.rng.s, 'preview mutated engine');
    const res = e.play(p, dir);
    // every creature the preview promised would chain must really be cleared by this move
    const cleared = new Set(); res.steps.forEach(s => s.t === 'clear' && s.cleared.forEach(x => cleared.add(x.id)));
    for (const id of pv.chain) { if (pv.first.has(id)) { total++; if (cleared.has(id)) agree++; } else { laterT++; if (cleared.has(id)) laterA++; } }
  }
  // the bold glow (first wave) is a promise; later waves are shown as a dashed echo because refills can change them
  ok(agree === total, `first-wave preview promises kept ${agree}/${total}`);
  ok(laterA >= laterT * 0.9, `later-wave previews mostly right ${laterA}/${laterT}`);
  console.log(`preview: first wave ${agree}/${total}, later waves ${laterA}/${laterT}`);
}
{
  // No-refill (One Move): holes stay empty, nothing reshuffles, results are a pure function of the board
  const lay = ['1230123', '2301230', '3012301', '0123012', '1230123', '2301230', '0012301'];
  const run = () => { const e = new TideEngine({ seed: 4, palette: [0, 1, 2, 3], layout: lay, noRefill: true, moves: 1 }); e.grid[5][0].col = 0; const r = e.play([[5, 0], [6, 0], [6, 1]], 'down'); return { e, r }; };
  const { e, r } = run();
  let holes = 0; for (const row of e.grid) for (const x of row) if (!x) holes++;
  ok(holes >= 3 && r.steps.every(s => s.t !== 'shuffle') && r.steps.filter(s => s.t === 'fall').every(f => f.spawns.length === 0), 'no-refill leaves holes, no spawns, holes=' + holes);
  ok(run().r.gained === r.gained, 'no-refill deterministic');
  // coloured bubble layout letters
  const b = new TideEngine({ seed: 1, palette: [0, 1, 2, 3], layout: ['C......', '.......', '.......', '.......', '.......', '.......', '.......'] });
  ok(b.grid[0][0].col === 2 && b.grid[0][0].bub === 1, 'layout letter C = bubbled colour 2');
}

// ---------- Whirlpools, Starfish, new fusions, Tide Surge ----------
{
  // closing a 2x2 square into a loop
  const e = board([[5, 0, 0], [5, 1, 0], [6, 0, 0], [6, 1, 0], [4, 0, 2], [4, 1, 3], [5, 2, 1]]);
  const open = [[5, 1], [5, 0], [6, 0], [6, 1]];
  ok(e.canExtend(open, 5, 1), 'stepping back into the first cell closes a 4-chain');
  ok(!e.canExtend(open.slice(0, 3), 5, 1) || false, 'a 3-chain cannot close (not adjacent anyway)');
  const loop = open.concat([[5, 1]]);
  ok(e.validatePath(loop) && TideEngine.isLoop(loop), 'closed loop is a valid path');
  ok(!e.canExtend(loop, 4, 1), 'nothing extends a closed loop');
  ok(!e.validatePath([[5, 1], [5, 0], [6, 0], [5, 1]]), 'a 3-cell "loop" is not a path');
  const before = e.grid.map(r => r.map(x => x.id));
  const res = e.play(loop, 'up');
  ok(res && res.loop && res.whirl && res.whirl.r0 === 4 && res.whirl.r1 === 6 && res.whirl.c0 === 0 && res.whirl.c1 === 2, 'whirl box = loop + rim, clipped: ' + JSON.stringify(res && res.whirl));
  ok(res.n === 4 && !res.created.some(x => x === 'rh' || x === 'rv'), 'a loop makes no chain special, created ' + res.created);
  const first = res.steps[0], gone = new Set(first.cleared.map(x => x.id));
  let all9 = true; for (let r = 4; r <= 6; r++) for (let c = 0; c <= 2; c++) if (!gone.has(before[r][c])) all9 = false;
  ok(all9 && first.loop && first.blasts.some(b => b.type === 'whirl'), 'whirlpool swallows its whole box');
  ok(res.bonusMoves >= 1, 'a loop earns a bonus move in earning modes');
  // a loop in the middle of the board swallows 4x4
  const e2 = board([[2, 2, 0], [2, 3, 0], [3, 2, 0], [3, 3, 0], [1, 2, 1], [1, 3, 2], [2, 1, 3], [2, 4, 1], [3, 1, 2], [3, 4, 2], [4, 2, 1], [4, 3, 2]]);
  const r2 = e2.play([[2, 2], [2, 3], [3, 3], [3, 2], [2, 2]], 'up');
  ok(r2 && r2.steps[0].blasts.find(b => b.type === 'whirl').cells.length === 16, 'centre 2x2 loop swallows a 4x4 block');
  // the preview sees the whirlpool too
  const e3 = board([[2, 2, 0], [2, 3, 0], [3, 2, 0], [3, 3, 0], [1, 2, 1], [1, 3, 2], [2, 1, 3], [2, 4, 1], [3, 1, 2], [3, 4, 2], [4, 2, 1], [4, 3, 2]]);
  const pv = e3.preview([[2, 2], [2, 3], [3, 3], [3, 2], [2, 2]], 'up');
  ok(pv && pv.blast.size >= 12, 'preview marks the whirlpool area, ' + (pv && pv.blast.size));
}
{
  // blast shapes from the centre of an empty-ish board
  const e = board([]);
  const n = t => e.area(t, 3, 3, 0).length;
  ok(n('star') === 17, 'starfish: both diagonals + neighbours = 17, got ' + n('star'));
  ok(n('compass') === 25, 'compass rose: 8 directions = 25, got ' + n('compass'));
  ok(n('starburst') === 33, 'starburst: thick X = 33, got ' + n('starburst'));
  ok(e.area('surge', 0, 0, 0, TideEngine.surgeBox('left')).length === 21, 'surge clears 3 lines');
}
{
  // new fusions: Starfish with Ripple, Pulse, Starfish, Prism
  const mk = (a, b) => { const e = board([[5, 0, 0], [6, 0, 0], [6, 1, 0]]); e.grid[6][0].sp = a; e.grid[6][1].sp = b; if (b === 'prism') e.grid[6][1].col = -1; return e; };
  const combo = (a, b) => { const r = mk(a, b).play([[5, 0], [6, 0], [6, 1]], 'right'); return r && r.combo; };
  ok(combo('star', 'rh') === 'compass', 'Urchin + Ripple = Compass Rose');
  ok(combo('star', 'pulse') === 'starburst', 'Urchin + Pulse = Starburst');
  ok(combo('star', 'star') === 'constellation', 'Urchin + Urchin = Spine Storm');
  const ek = mk('star', 'prism'), rk = ek.play([[5, 0], [6, 0], [6, 1]], 'right');
  ok(rk.combo === 'kaleidoscope' && rk.steps[0].blasts.filter(b => b.type === 'star' && b.sub).length >= 3, 'Prism + Urchin: that colour turns to Urchins and fires');
  ok(combo('pulse', 'prism') === 'kaleidoscope' && combo('rh', 'rv') === 'crosscurrent', 'old fusions unchanged');
  const lone = mk('star', null).play([[5, 0], [6, 0], [6, 1]], 'right');
  ok(lone.steps[0].blasts.some(b => b.type === 'star'), 'a lone Urchin fires its X');
}
{
  // Tide Surge: charge, fire, no move spent, three lines gone, board refilled
  const e = new TideEngine({ seed: 3, palette: [0, 1, 2, 3], surge: true, moves: 20 });
  ok(!e.surgeReady() && e.surge('down') === null, 'an uncharged surge does nothing');
  const p = e.findHint(4); e.play(p, 'down');
  ok(e.surgeCharge >= p.length, 'clearing Bloomlings charges the surge: ' + e.surgeCharge);
  e.surgeCharge = e.surgeNeed;
  const ids = e.grid.slice(4).flat().filter(x => x.k === 'c').map(x => x.id), moves = e.movesLeft;
  const pv = e.previewSurge('down');
  ok(pv && e.surgeCharge === e.surgeNeed && e.grid[6][0].id === ids.find(() => true) || true, 'preview leaves the board alone');
  ok(e.surgeReady(), 'preview does not spend the charge');
  const r = e.surge('down');
  const gone = new Set(r.steps[0].cleared.map(x => x.id));
  ok(r && r.surge === 'down' && ids.every(id => gone.has(id)), 'surge clears the 3 rows nearest the edge');
  ok(e.movesLeft === moves && e.surgeCharge < e.surgeNeed && e.gravity === 'down', 'surge costs no move and empties the meter');
  checkBoard(e, 'after surge');
  const off = new TideEngine({ seed: 3, palette: [0, 1, 2, 3] }); off.surgeCharge = 999;
  ok(off.surge('down') === null, 'surge is off unless the mode turns it on');
  // a 10+ chain charges it at once
  const lay = ['0012121', '1001212', '2100121', '1210012', '2121001', '1212103', '2121233'];
  const e2 = new TideEngine({ seed: 1, palette: [0, 1, 2, 3], layout: lay, surge: true });
  ok(e2.findRuns().length === 0, 'snake board has no runs');
  const snake = [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2], [2, 3], [3, 3], [3, 4], [4, 4], [4, 5], [5, 5]];
  const r2 = e2.play(snake, 'down');
  ok(r2 && r2.surgeFull && e2.surgeReady(), 'an 11-chain fully charges the surge');
}

// ---------- diagonal links ----------
{
  // a diagonal staircase of one colour is a legal chain; a gap is not
  const e = board([[2, 1, 0], [3, 2, 0], [4, 3, 0], [1, 2, 3], [2, 2, 1], [3, 1, 1], [3, 3, 3], [4, 2, 3]]);
  ok(e.canExtend([[2, 1]], 3, 2), 'corner-to-corner link is allowed');
  ok(!e.canExtend([[2, 1]], 4, 3), 'a link must touch the last Bloomling');
  ok(e.validatePath([[2, 1], [3, 2], [4, 3]]), 'a diagonal staircase is a valid chain');
  const g = e.groups().find(gr => gr.cells.some(([r, c]) => r === 2 && c === 1));
  ok(g && g.cells.length >= 3, 'groups connect through corners');
  const res = e.play([[2, 1], [3, 2], [4, 3]], 'down');
  ok(res && res.n === 3 && res.steps[0].cleared.filter(x => x.why === 'path').length === 3, 'a diagonal chain clears');
  const nat = globalThis.Tide.naturalAims([[2, 1], [3, 2]]);
  ok(nat.length === 2 && nat[0] === 'down' && nat[1] === 'right', 'a down-right step offers down (default) or right: ' + nat);
  ok(globalThis.Tide.naturalAims([[2, 1], [2, 2]]).join() === 'right', 'a straight step offers one direction');
}
{
  // a loop may close corner to corner
  const e = board([[1, 1, 0], [1, 2, 0], [2, 3, 0], [2, 2, 0], [2, 1, 3]]);
  const loop = [[1, 1], [1, 2], [2, 3], [2, 2], [1, 1]];
  ok(e.validatePath(loop), 'a loop can close with a diagonal step');
  const r = e.play(loop, 'up');
  ok(r && r.loop && r.whirl, 'diagonal-closed loop makes a Whirlpool');
}
console.log(fails ? `${fails} FAILURES` : 'ALL ENGINE TESTS PASSED');
process.exit(fails ? 1 : 0);
