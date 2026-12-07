#!/usr/bin/env node
// Minimal analytics receiver for Tidebloom's optional telemetry beacon.
//   node tools/collector.js [port=8790] [file=events.jsonl]
// Point the game at it with <meta name="tidebloom-telemetry" content="https://your-host/t"> (HTTPS in production;
// put this behind any HTTPS proxy, or port the 20 lines below to a serverless function).
// Each POST body is {app, build, install, events:[{t, s, e, ...}]}; one JSON line per event is appended to the file.
const http = require('http'), fs = require('fs');
const PORT = +process.argv[2] || 8790, FILE = process.argv[3] || 'events.jsonl';
const MAX = 64 * 1024;
http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'content-type');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  if (req.method !== 'POST') { res.writeHead(405); return res.end(); }
  let body = '';
  req.on('data', d => { body += d; if (body.length > MAX) req.destroy(); });
  req.on('end', () => {
    try {
      const b = JSON.parse(body);
      if (b.app !== 'tidebloom' || !Array.isArray(b.events)) throw new Error('not a tidebloom batch');
      const lines = b.events.slice(0, 200).map(ev => JSON.stringify(Object.assign({ install: String(b.install).slice(0, 40), build: String(b.build).slice(0, 40) }, ev))).join('\n');
      fs.appendFileSync(FILE, lines + '\n');
      res.writeHead(204); res.end();
    } catch (e) { res.writeHead(400); res.end(); }
  });
}).listen(PORT, () => console.log(`collecting Tidebloom events on :${PORT} -> ${FILE}`));
