#!/usr/bin/env node
// Daily Tide calendar checks: the same local date gives everyone the same board in every time zone,
// midnight rolls the date over in the player's own zone, and weeks (for weekly pearls) never skip or
// repeat a day across daylight-saving changes.
//   node tools/test_daily.js
const { execFileSync } = require('child_process');
const path = require('path');

if (process.argv[2] === '--child') {
  // runs inside one time zone (TZ is set by the parent)
  global.window = global;
  require(path.join(__dirname, '../src/engine.js'));
  require(path.join(__dirname, '../src/levels.js'));
  const C = TideContent;
  const out = { tz: process.env.TZ, configs: {}, weeks: {}, problems: [] };
  for (const k of ['2026-12-07', '2026-03-08', '2026-11-01', '2026-12-31', '2027-01-01', '2028-02-29']) {
    out.configs[k] = Tide.hashString(JSON.stringify(C.dailyConfig(k)));
  }
  // walk every day from Monday 29 Dec 2025 to the end of 2028 at local noon and check the calendar maths
  const d = new Date(2025, 11, 29, 12);
  let prevKey = null, prevWeek = null, weekLen = 0;
  while (d.getFullYear() < 2029 || d.getDay() !== 1) {
    const k = C.localDateKey(d), wk = C.weekKey(k), days = C.weekDays(k);
    if (prevKey && k === prevKey) out.problems.push('repeated day ' + k);
    if (days.length !== 7 || new Set(days).size !== 7) out.problems.push('bad week for ' + k);
    if (days[0] !== wk) out.problems.push('week does not start on its Monday for ' + k);
    if (!days.includes(k)) out.problems.push(k + ' missing from its own week');
    if (new Date(...wk.split('-').map((v, i) => i === 1 ? v - 1 : +v), 12).getDay() !== 1) out.problems.push('week key not a Monday: ' + wk);
    if (wk !== prevWeek) { if (prevWeek && weekLen !== 7) out.problems.push(`week ${prevWeek} had ${weekLen} days`); prevWeek = wk; weekLen = 0; }
    weekLen++;
    out.weeks[k] = wk;
    prevKey = k;
    d.setDate(d.getDate() + 1);
  }
  // midnight: one second before and after local midnight on a DST-change day and an ordinary day
  for (const [y, m, dd] of [[2026, 2, 8], [2026, 10, 1], [2026, 11, 7]]) {
    const before = new Date(y, m, dd - 1, 23, 59, 59), after = new Date(y, m, dd, 0, 0, 1);
    const kb = C.localDateKey(before), ka = C.localDateKey(after);
    if (kb === ka) out.problems.push(`midnight did not roll over: ${kb}`);
  }
  // weekly pearls
  const P = C.dailyPearls;
  const cases = [
    [{}, 0],
    [{ '2026-12-07': 1, '2026-12-08': 1 }, 0],
    [{ '2026-12-07': 1, '2026-12-09': 1, '2026-12-13': 1 }, 1],                     // Mon, Wed, Sun
    [{ '2026-12-13': 1, '2026-12-14': 1, '2026-12-15': 1 }, 0],                     // Sun + Mon + Tue spans two weeks
    [{ '2026-03-02': 1, '2026-03-05': 1, '2026-03-08': 1, '2026-03-09': 1 }, 1],   // DST Sunday stays in its week
    [{ '2026-12-28': 1, '2027-01-01': 1, '2027-01-03': 1 }, 1],                     // across the new year
    [{ 'bad-key': 5, '2026-12-07': 1 }, 0],
  ];
  cases.forEach(([daily, want], i) => { const got = P(daily); if (got !== want) out.problems.push(`pearl case ${i}: got ${got}, want ${want}`); });
  process.stdout.write(JSON.stringify(out));
  process.exit(0);
}

const ZONES = ['UTC', 'America/Chicago', 'America/Los_Angeles', 'America/St_Johns', 'Europe/London', 'Asia/Kolkata',
  'Australia/Lord_Howe', 'Pacific/Kiritimati', 'Pacific/Pago_Pago', 'Pacific/Chatham'];
let fail = 0, base = null;
for (const tz of ZONES) {
  const r = JSON.parse(execFileSync(process.execPath, [__filename, '--child'], { env: Object.assign({}, process.env, { TZ: tz }) }).toString());
  if (r.problems.length) { fail++; console.log(`FAIL ${tz}:`, r.problems.slice(0, 6).join('; ')); }
  if (!base) base = r;
  else {
    for (const k in base.configs) if (base.configs[k] !== r.configs[k]) { fail++; console.log(`FAIL ${tz}: Daily board for ${k} differs from ${base.tz}`); }
    let diff = 0; for (const k in base.weeks) if (base.weeks[k] !== r.weeks[k]) diff++;
    if (diff) { fail++; console.log(`FAIL ${tz}: ${diff} dates fall in a different week than in ${base.tz}`); }
  }
  if (!r.problems.length) console.log(`ok   ${tz}: same boards, 3 years of weeks, midnight rollover, pearls`);
}
// a player in Chicago and a player in London on the same local date get the same board
console.log(fail ? `${fail} DAILY CHECKS FAILED` : 'ALL DAILY CALENDAR TESTS PASSED');
process.exit(fail ? 1 : 0);
