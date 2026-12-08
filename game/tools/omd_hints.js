// Daily One Move: finds which attempt each day's board search stops at and writes the list into src/levels.js,
// so a phone scores one board a day instead of several. The game searches anyway when a day has no entry,
// and the answer is the same either way (tools/test_omd.js checks that).
// Usage: node tools/omd_hints.js [days=1200] [--apply]
require('../src/engine.js'); require('../src/levels.js');
const fs = require('fs');
const C = globalThis.TideContent;
const days = +process.argv.find(a => /^\d+$/.test(a)) || 1200;
const APPLY = process.argv.includes('--apply');
const [y, m, d] = C.OMD_EPOCH.split('-').map(Number);
const out = [], t0 = Date.now();
for (let i = 0; i < days; i++) {
  const key = C.localDateKey(new Date(y, m - 1, d + i, 12));
  let k = 0;
  while (!C.omdTry(key, k) && k < 600) k++;
  out.push(k < 600 ? k.toString(36) : '');
  if (i % 100 === 99) console.log(`${i + 1} days, ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
const table = out.join(',');
console.log(`${days} days from ${C.OMD_EPOCH}, ${table.length} characters, longest search ${Math.max(...out.map(x => parseInt(x || 'gk', 36)))}`);
if (APPLY) {
  const file = __dirname + '/../src/levels.js';
  const src = fs.readFileSync(file, 'utf8').replace(/\/\*OMDHINTS\*\/[\s\S]*?\/\*ENDOMDHINTS\*\//, `/*OMDHINTS*/'${table}'/*ENDOMDHINTS*/`);
  fs.writeFileSync(file, src);
  console.log('applied to src/levels.js');
}
