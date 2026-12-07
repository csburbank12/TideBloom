// Verify each tutorial lesson board: no starting matches, guided path valid, intended outcome happens.
require('../src/engine.js'); require('../src/levels.js');
const { TideEngine } = globalThis.Tide;
const src = require('fs').readFileSync(__dirname + '/../src/ui.js', 'utf8');
const LESSONS = eval(src.match(/const LESSONS = (\[[\s\S]*?\n\]);/)[1]);
let fails = 0;
LESSONS.forEach((L, i) => {
  const e = new TideEngine({ seed: L.seed, palette: [0, 1, 2, 3], layout: L.layout, specials: L.specials, stars: false });
  const runs = e.findRuns().length;
  const valid = e.validatePath(L.path);
  // the overshoot cell for aim lessons must not be a valid continuation
  const last = L.path[L.path.length - 1];
  const p2 = L.path[L.path.length - 2];
  const natural = last[0] > p2[0] ? 'down' : last[0] < p2[0] ? 'up' : last[1] > p2[1] ? 'right' : 'left';
  const dir = L.dir || natural;
  const res = e.play(L.path, dir);
  const info = { lesson: i + 1, runs, valid, dir, created: res && res.created, cascades: res && res.cascades, combo: res && res.combo, triggered: res && res.triggered };
  const pv = new TideEngine({ seed: L.seed, palette: [0, 1, 2, 3], layout: L.layout, specials: L.specials, stars: false }).preview(L.path, dir);
  info.preview = pv.cascades;
  const ok = runs === 0 && valid && res &&
    (i !== 0 || (res.cascades >= 3 && res.created.includes('rh') && pv.cascades >= 1)) &&   // first swipe = big chain, visible in the glow
    (i !== 1 || (res.cascades >= 2 && pv.chain.size > 0)) &&                                  // aiming pays off
    (i !== 2 || res.triggered.length === 1);                                                  // the Ripple fires
  if (!ok) fails++;
  console.log(ok ? 'ok  ' : 'FAIL', JSON.stringify(info));
});
process.exit(fails ? 1 : 0);
