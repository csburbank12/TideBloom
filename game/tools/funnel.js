#!/usr/bin/env node
// Turns collected events (tools/collector.js output) into the launch numbers that matter.
//   node tools/funnel.js events.jsonl
const fs = require('fs');
const file = process.argv[2] || 'events.jsonl';
const evs = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean);
const by = new Map();
for (const ev of evs) { if (!by.has(ev.install)) by.set(ev.install, []); by.get(ev.install).push(ev); }
const installs = [...by.values()].map(a => a.sort((x, y) => x.t - y.t));
const n = installs.length;
const pct = (k, of = n) => of ? `${k}/${of} (${Math.round(k / of * 100)}%)` : '0';
const med = a => { if (!a.length) return '-'; const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
const has = (a, e, f) => a.some(x => x.e === e && (!f || f(x)));
const day = t => Math.floor(t / 864e5);

console.log(`TIDEBLOOM FUNNEL  ${evs.length} events, ${n} installs, builds: ${[...new Set(evs.map(e => e.build))].join(', ')}\n`);
console.log('FIRST FIVE MINUTES');
console.log('  opened the app            ', pct(installs.filter(a => has(a, 'app_open')).length));
console.log('  started the tutorial      ', pct(installs.filter(a => has(a, 'tutorial_start')).length));
console.log('  skipped the tutorial      ', pct(installs.filter(a => has(a, 'tutorial_skip')).length));
console.log('  finished the tutorial     ', pct(installs.filter(a => has(a, 'tutorial_done')).length));
console.log('  made a first chain        ', pct(installs.filter(a => has(a, 'first_chain')).length), ' median seconds:', med(evs.filter(e => e.e === 'first_chain').map(e => e.sec)));
for (const L of [1, 2, 3, 5, 10]) console.log(`  won level ${String(L).padEnd(16)}`, pct(installs.filter(a => has(a, 'level_win', x => x.n === L)).length));

console.log('\nRETENTION (by first day seen)');
const returned = k => installs.filter(a => { const d0 = day(a[0].t); return a.some(x => day(x.t) - d0 >= k); }).length;
const eligible = k => installs.filter(a => day(Date.now()) - day(a[0].t) >= k).length;
for (const k of [1, 7, 30]) console.log(`  D${k}+ return`.padEnd(28), pct(returned(k), eligible(k)), eligible(k) ? '' : '(no installs old enough yet)');
const sessions = installs.map(a => new Set(a.map(x => x.s)).size);
console.log('  sessions per install (median)', med(sessions));

console.log('\nLEVELS  started / won / lost / quit / median moves on a win');
const levels = [...new Set(evs.filter(e => e.e === 'level_start').map(e => e.n))].sort((a, b) => a - b);
for (const L of levels) {
  const c = e => evs.filter(x => x.e === e && x.n === L);
  const st = c('level_start').length, w = c('level_win'), lo = c('level_lose').length, q = c('level_quit').length;
  const flag = st >= 10 && w.length / st < 0.5 ? '  <- check difficulty' : '';
  console.log(`  ${String(L).padStart(2)}  ${String(st).padStart(5)} ${String(w.length).padStart(5)} ${String(lo).padStart(5)} ${String(q).padStart(5)}   ${med(w.map(x => x.used))}${flag}`);
}

console.log('\nWHERE SESSIONS ENDED');
const ends = {};
for (const e of evs.filter(e => e.e === 'session_end')) { const k = `${e.screen}${e.mode ? ' / ' + e.mode : ''}${e.level ? ' ' + e.level : ''}`; ends[k] = (ends[k] || 0) + 1; }
Object.entries(ends).sort((a, b) => b[1] - a[1]).slice(0, 12).forEach(([k, v]) => console.log(`  ${String(v).padStart(5)}  ${k}`));

console.log('\nERRORS (top 10)');
const errs = {};
for (const e of evs.filter(e => e.e === 'error')) errs[e.msg] = (errs[e.msg] || 0) + 1;
const top = Object.entries(errs).sort((a, b) => b[1] - a[1]).slice(0, 10);
if (!top.length) console.log('  none');
top.forEach(([k, v]) => console.log(`  ${String(v).padStart(5)}  ${k}`));
console.log(`\nAUTO BATTERY SAVER switched on for ${pct(installs.filter(a => has(a, 'auto_lite')).length)} installs; stuck-board recoveries: ${evs.filter(e => e.e === 'stuck_recovered').length}`);
