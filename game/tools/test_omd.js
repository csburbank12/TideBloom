#!/usr/bin/env node
// Daily One Move checks: each day's board is the first one its search accepts (so the hint table is only a shortcut),
// it starts clean, its best swipe scores exactly par and nothing beats it, its stars climb to par, the week climbs
// from the Shallows to the Abyss, and the numbering and boards are the same in every time zone, across daylight saving.
//   node tools/test_omd.js
const { execFileSync } = require('child_process');
const path = require('path');

if (process.argv[2] === '--child') {
  global.window = global;
  require(path.join(__dirname, '../src/engine.js'));
  require(path.join(__dirname, '../src/levels.js'));
  const C = TideContent, out = { tz: process.env.TZ, problems: [], boards: {} };
  const [y, m, d] = C.OMD_EPOCH.split('-').map(Number);
  for (let i = 0; i < 1200; i++) {
    const k = C.localDateKey(new Date(y, m - 1, d + i, 12));
    if (C.omdNumber(k) !== i + 1) { out.problems.push(`${k} is #${C.omdNumber(k)}, expected #${i + 1}`); break; }
  }
  for (const k of ['2026-12-07', '2027-03-14', '2027-11-07', '2028-02-29']) out.boards[k] = Tide.hashString(JSON.stringify(C.dailyOneMove(k)));
  console.log(JSON.stringify(out));
  process.exit(0);
}

global.window = global;
require(path.join(__dirname, '../src/engine.js'));
require(path.join(__dirname, '../src/levels.js'));
const C = TideContent;
let fails = 0;
const fail = msg => { fails++; console.log('FAIL ' + msg); };
const [y, m, d] = C.OMD_EPOCH.split('-').map(Number);
const keyAt = i => C.localDateKey(new Date(y, m - 1, d + i, 12));
const days = [];
for (let i = 0; i < 90; i++) days.push(i);
for (let i = 90; i < 1200; i += 13) days.push(i);
days.push(1199, 1200, 1460);   // the last day in the table, the first past it (searched on the device), and one far beyond
const t0 = Date.now();
for (const i of days) {
  const k = keyAt(i), P = C.dailyOneMove(k);
  for (let j = 0; j < P.k; j++) if (C.omdTry(k, j)) { fail(`${k}: attempt ${j} passes before the chosen ${P.k}`); break; }
  const e = C.oneMoveEngine(P);
  if (e.findRuns().length) fail(`${k}: starts with a match`);
  if (!e.hasValidMove()) fail(`${k}: no legal swipe`);
  const r = e.clone().play(P.sol.path, P.sol.dir);
  if (!r || r.gained !== P.par) fail(`${k}: the best swipe scores ${r && r.gained}, par ${P.par}`);
  const { scored, capped } = C.omScoreAll(e, 60000);
  if (capped || Math.max(...scored.map(x => x.s)) !== P.par) fail(`${k}: a swipe beats par`);
  if (!(P.stars[0] < P.stars[1] && P.stars[1] < P.stars[2] && P.stars[2] <= P.par)) fail(`${k}: stars out of order ${P.stars}`);
  if (P.number !== i + 1) fail(`${k}: numbered #${P.number}`);
  if (P.tier !== [1, 0, 0, 1, 1, 2, 2][new Date(y, m - 1, d + i, 12).getDay()]) fail(`${k}: wrong tier for its weekday`);
}
// the background solver must give exactly the board the one-go solver gives
const warmDays = [3, 40, 77, 300].map(keyAt), warmWait = [];
for (const k of warmDays) {
  const want = JSON.stringify(C.dailyOneMove(k));
  warmWait.push(new Promise(res => {
    const fresh = {}; for (const id of Object.keys(require.cache)) if (/levels\.js$/.test(id)) delete require.cache[id];
    require(path.join(__dirname, '../src/levels.js'));
    const C2 = TideContent;
    C2.warmDailyOneMove(k, () => { if (JSON.stringify(C2.dailyOneMove(k)) !== want) fail(`${k}: the background solver gives a different board`); res(); });
  }));
}
console.log(`${days.length} days checked in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
if (C.dailyOneMove(keyAt(0)).tier !== 0) fail('a Monday should be in the Shallows');

const zones = ['UTC', 'America/Los_Angeles', 'Europe/London', 'Australia/Sydney', 'Pacific/Chatham'];
let ref = null;
for (const tz of zones) {
  let o;
  try { o = JSON.parse(execFileSync(process.execPath, [__filename, '--child'], { env: Object.assign({}, process.env, { TZ: tz }) }).toString()); }
  catch (e) { fail(`${tz}: child crashed ${e.message}`); continue; }
  o.problems.forEach(p => fail(`${tz}: ${p}`));
  const sig = JSON.stringify(o.boards);
  if (ref === null) ref = sig; else if (sig !== ref) fail(`${tz}: different boards from ${zones[0]}`);
  console.log(`ok   ${tz}: numbering across 1200 days and the same boards`);
}
Promise.all(warmWait).then(() => {
  console.log('ok   the background solver matches on ' + warmDays.length + ' days');
  console.log(fails ? `${fails} DAILY ONE MOVE FAILURES` : 'ALL DAILY ONE MOVE TESTS PASSED');
  process.exit(fails ? 1 : 0);
});
