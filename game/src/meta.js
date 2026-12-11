/* ============================================================
   REEFTURN META — telemetry & playtest report, crash capture,
   cloud save + merge + backup codes, device check, performance
   governor, screen-reader announcements.
   Loaded before ui.js; touches Save/UI only at run time.
   ============================================================ */

/* ---------------- screen-reader announcements ---------------- */
const Speak = {
  el: null, t: 0,
  say(text) {
    if (!this.el) this.el = document.getElementById('sr');
    if (!this.el || !text) return;
    clearTimeout(this.t);
    this.el.textContent = '';
    this.t = setTimeout(() => { this.el.textContent = text; }, 60);
  },
};

/* ---------------- telemetry: local-first funnel events ---------------- */
const Telemetry = {
  key: 'tidebloom.telemetry.v1', max: 800, events: [], session: '', saveT: 0, endpoint: null, outbox: [], shipT: 0, install: '', build: 'TIDEBLOOM_BUILD',
  init() {
    try { const raw = localStorage.getItem(this.key); this.events = raw ? JSON.parse(raw) : []; } catch (e) { this.events = []; }
    if (!Array.isArray(this.events)) this.events = [];
    this.session = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    // anonymous install id (random, never tied to a person): lets a self-hosted sink measure D1/D7 return
    try { this.install = localStorage.getItem('tidebloom.install') || ''; if (!this.install) { this.install = 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); localStorage.setItem('tidebloom.install', this.install); } } catch (e) { this.install = 'nostore'; }
    const meta = document.querySelector('meta[name="tidebloom-telemetry"]');
    if (meta && /^https:\/\//.test(meta.content)) this.endpoint = meta.content;
    this.track('app_open', { w: innerWidth, h: innerHeight, dpr: +(window.devicePixelRatio || 1).toFixed(2), touch: 'ontouchstart' in window || navigator.maxTouchPoints > 0, ua: (navigator.userAgent || '').slice(0, 160) });
    const end = () => {
      const s = window.__tide && window.__tide.App && window.__tide.App.cur;
      this.track('session_end', { screen: window.__tide ? window.__tide.UI.cur : '', mode: s ? s.mode : null, level: s && s.level ? s.level.number : s && s.puzzle ? s.puzzle : null, used: s && s.engine ? s.engine.movesUsed : null });
      this.flush(); this.ship();
    };
    window.addEventListener('pagehide', end);
    document.addEventListener('visibilitychange', () => { if (document.hidden) end(); });
  },
  track(e, props) {
    const ev = Object.assign({ t: Date.now(), s: this.session, e }, props || {});
    this.events.push(ev);
    if (this.events.length > this.max) this.events.splice(0, this.events.length - this.max);
    clearTimeout(this.saveT); this.saveT = setTimeout(() => this.flush(), 1200);
    // optional sinks for a self-hosted build: window.TIDEBLOOM_TELEMETRY(ev) or <meta name="tidebloom-telemetry" content="https://…">
    try { if (typeof window.TIDEBLOOM_TELEMETRY === 'function') window.TIDEBLOOM_TELEMETRY(ev); } catch (err) { /* sink failed */ }
    if (this.endpoint) {   // batched: one small beacon per 20 events or 15 s, plus one when the app is hidden
      this.outbox.push(ev);
      if (this.outbox.length >= 20) this.ship();
      else if (!this.shipT) this.shipT = setTimeout(() => this.ship(), 15000);
    }
    return ev;
  },
  ship() {
    clearTimeout(this.shipT); this.shipT = 0;
    if (!this.endpoint || !this.outbox.length) return;
    const batch = this.outbox.splice(0, this.outbox.length);
    const body = JSON.stringify({ app: 'tidebloom', build: this.build, install: this.install, events: batch });
    try { if (!(navigator.sendBeacon && navigator.sendBeacon(this.endpoint, body))) fetch(this.endpoint, { method: 'POST', body, keepalive: true, headers: { 'content-type': 'text/plain' } }).catch(() => {}); } catch (err) { /* blocked */ }
  },
  flush() { try { localStorage.setItem(this.key, JSON.stringify(this.events)); } catch (e) { /* storage unavailable */ } },
  clear() { this.events = []; this.flush(); },
  report() {
    const ev = this.events, L = [];
    const by = name => ev.filter(x => x.e === name);
    const sessions = new Set(ev.map(x => x.s)).size;
    const first = ev[0], last = ev[ev.length - 1];
    L.push('REEFTURN PLAYTEST REPORT');
    L.push(`Recorded ${ev.length} events over ${sessions} session${sessions === 1 ? '' : 's'}` + (first ? `, ${new Date(first.t).toLocaleString()} to ${new Date(last.t).toLocaleString()}` : ''));
    // time played per session (first to last event)
    const spans = {};
    for (const x of ev) { const s = spans[x.s] || (spans[x.s] = [x.t, x.t]); s[0] = Math.min(s[0], x.t); s[1] = Math.max(s[1], x.t); }
    const mins = Object.values(spans).map(([a, b]) => (b - a) / 60000);
    if (mins.length) L.push(`Session length: median ${median(mins).toFixed(1)} min, longest ${Math.max(...mins).toFixed(1)} min`);
    L.push('');
    L.push('ONBOARDING');
    const ts = by('tutorial_start').length, td = by('tutorial_done'), sk = by('tutorial_skip');
    L.push(`Tutorial started ${ts}×, finished ${td.length}×, skipped ${sk.length}×` + (td.length ? `; median ${median(td.map(x => x.sec)).toFixed(0)} s to finish` : ''));
    if (sk.length) L.push(`Skipped at lesson: ${sk.map(x => x.i + 1).join(', ')}`);
    const fc = by('first_chain'); if (fc.length) L.push(`First chain reaction after ${median(fc.map(x => x.sec)).toFixed(1)} s (median)`);
    L.push('');
    L.push('LEVELS (starts / wins / losses / quits)');
    const lv = {};
    for (const x of ev) {
      if (!/^level_/.test(x.e) || x.n == null) continue;
      const o = lv[x.n] || (lv[x.n] = { start: 0, win: 0, lose: 0, quit: 0, stars: 0 });
      if (x.e === 'level_start') o.start++; else if (x.e === 'level_win') o.win++; else if (x.e === 'level_result') o.stars = Math.max(o.stars, x.stars || 0); else if (x.e === 'level_lose') o.lose++; else if (x.e === 'level_quit') o.quit++;
    }
    const nums = Object.keys(lv).map(Number).sort((a, b) => a - b);
    for (const n of nums) { const o = lv[n]; L.push(`  Level ${String(n).padStart(2)}: ${o.start} / ${o.win} / ${o.lose} / ${o.quit}${o.win ? '  best ' + '★'.repeat(o.stars) : ''}${o.lose + o.quit >= 2 && !o.win ? '  ← stuck here' : ''}`); }
    if (!nums.length) L.push('  none played yet');
    const losses = by('level_lose');
    if (losses.length) { L.push('Losses, what was left:'); losses.slice(-6).forEach(x => L.push(`  Level ${x.n}: ${x.left}`)); }
    L.push('');
    L.push('WHERE SESSIONS ENDED');
    const ends = by('session_end');
    const endCount = {};
    for (const x of ends) { const k = x.mode ? `${x.mode}${x.level ? ' ' + x.level : ''}` : (x.screen || 'title'); endCount[k] = (endCount[k] || 0) + 1; }
    Object.entries(endCount).sort((a, b) => b[1] - a[1]).slice(0, 8).forEach(([k, v]) => L.push(`  ${k}: ${v}`));
    if (!ends.length) L.push('  no session has ended yet');
    L.push('');
    L.push('OTHER MODES');
    for (const m of ['endless', 'daily', 'zen']) {
      const st = by('mode_start').filter(x => x.mode === m).length, en = by('mode_end').filter(x => x.mode === m);
      if (st) L.push(`  ${m}: played ${st}×` + (en.length ? `, best ${Math.max(...en.map(x => x.score || 0)).toLocaleString('en-US')}` : ''));
    }
    const om = by('onemove_result');
    if (om.length) L.push(`  One Move: ${om.length} attempts, ${new Set(om.filter(x => x.stars > 0).map(x => x.n)).size} puzzles solved, ${om.filter(x => x.pct >= 100).length} at par`);
    const omd = by('omd_result'), off = omd.filter(x => x.official);
    if (omd.length) L.push(`  Daily One Move: ${off.length} days played, ${omd.length - off.length} practice tries` + (off.length ? `, median ${median(off.map(x => x.pct)).toFixed(0)}% of par` : '') + `, ${by('share').filter(x => x.kind === 'omdaily').length} shared`);
    L.push('');
    L.push('REEF LIFE');
    const rf = by('rare_found'), bu = by('bond_up'), rs = by('reef_stage'), sp = by('spectacle');
    L.push(`  Rare finds: ${rf.length}${rf.length ? ' (' + rf.map(x => x.v + ' ' + x.k).slice(-5).join(', ') + ')' : ''}; new hearts: ${bu.length}; reef grew ${rs.length}×${rs.length ? ', to stage ' + Math.max(...rs.map(x => x.s)) : ''}`);
    const tiers = {}; sp.forEach(x => { tiers[x.tier] = (tiers[x.tier] || 0) + 1; });
    L.push(`  Big moments: ${Object.keys(tiers).length ? Object.entries(tiers).map(([k, v]) => `${k} ${v}`).join(', ') : 'none yet'}; gifts opened: ${by('pool_gift').length}; seasons collected: ${by('season_collected').length}`);
    L.push('');
    const errs = by('error'), stuck = by('stuck_recovered');
    L.push(`ERRORS: ${errs.length}` + (stuck.length ? `, stalled boards recovered: ${stuck.length}` : ''));
    errs.slice(-4).forEach(x => L.push(`  ${new Date(x.t).toLocaleTimeString()} ${x.msg}${x.at ? ' @' + x.at : ''}`));
    const dev = by('app_open').pop();
    if (dev) { L.push(''); L.push(`DEVICE: ${dev.w}×${dev.h} @${dev.dpr}x, touch ${dev.touch ? 'yes' : 'no'}`); L.push(dev.ua); }
    L.push(`BUILD: ${this.build}`);
    return L.join('\n');
  },
};
function median(a) { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }

/* crash capture: every uncaught error is recorded (and the frame loop survives them) */
window.addEventListener('error', e => { try { Telemetry.track('error', { msg: String(e.message || (e.error && e.error.message) || 'error').slice(0, 200), at: String(e.filename || '').split('/').pop().slice(0, 40) + ':' + (e.lineno || 0) }); } catch (err) { /* ignore */ } });
window.addEventListener('unhandledrejection', e => { try { const r = e.reason; Telemetry.track('error', { msg: 'promise: ' + String((r && r.message) || r).slice(0, 200) }); } catch (err) { /* ignore */ } });

/* ---------------- progress merge + backup codes ---------------- */
const PROGRESS_SKIP = { settings: 1 };
function progressOf(d) { const o = {}; for (const k in d) if (!PROGRESS_SKIP[k]) o[k] = d[k]; return o; }
function mergeProgress(a, b) {
  const o = JSON.parse(JSON.stringify(a));
  if (!b || typeof b !== 'object') return o;
  const mx = (x, y) => { x = Array.isArray(x) ? x : []; y = Array.isArray(y) ? y : []; const r = []; for (let i = 0; i < Math.max(x.length, y.length); i++) r[i] = Math.max(+x[i] || 0, +y[i] || 0); return r; };
  o.stars = mx(a.stars, b.stars); o.best = mx(a.best, b.best);
  const ao = a.oneMove || {}, bo = b.oneMove || {};
  // One Move records only merge when both were saved against the same set of boards
  o.oneMove = a.omSet === b.omSet ? { stars: mx(ao.stars, bo.stars), best: mx(ao.best, bo.best) } : { stars: (ao.stars || []).slice(), best: (ao.best || []).slice() };
  o.omSet = a.omSet;
  for (const k of ['endlessBest', 'endlessDepth', 'zenMoves']) o[k] = Math.max(+a[k] || 0, +b[k] || 0);
  o.daily = Object.assign({}, b.daily || {}, a.daily || {});
  for (const k in (b.daily || {})) o.daily[k] = Math.max(+(a.daily || {})[k] || 0, +b.daily[k] || 0);
  o.found = Object.assign({}, b.found || {}, a.found || {});
  o.tips = Object.assign({}, b.tips || {}, a.tips || {});
  o.ach = {};
  for (const k of new Set(Object.keys(a.ach || {}).concat(Object.keys(b.ach || {})))) {
    const x = (a.ach || {})[k], y = (b.ach || {})[k];
    o.ach[k] = x && y ? Math.min(x, y) : (x || y);
  }
  const key = v => typeof v === 'number' ? TideContent.CLASSIC[v] : v;   // older saves used colour numbers
  o.seen = [...new Set((a.seen || []).concat(b.seen || []).map(key))].filter(k => typeof k === 'string' && TideContent.CAST.some(c => c.key === k)).sort();
  o.tutorial = !!(a.tutorial || b.tutorial);
  o.mastery = mx(a.mastery, b.mastery);
  o.weekly = Object.assign({}, b.weekly || {}, a.weekly || {});
  for (const k in (b.weekly || {})) o.weekly[k] = Math.max(+(a.weekly || {})[k] || 0, +b.weekly[k] || 0);
  o.duels = Math.max(+a.duels || 0, +b.duels || 0);
  o.name = a.name || b.name || '';
  o.pool = a.pool && Object.keys(a.pool.d || {}).length ? a.pool : (b.pool || a.pool || {});
  // Daily One Move: per day, the better score for the day, the best practice and the most tries
  const ao2 = a.omd || {}, bo2 = b.omd || {};
  o.omd = {};
  for (const k of new Set(Object.keys(ao2).concat(Object.keys(bo2)))) {
    const x = ao2[k] || {}, y = bo2[k] || {}, pick = (x.s != null && (y.s == null || x.s >= y.s)) ? x : y;
    o.omd[k] = Object.assign({}, pick, { b: Math.max(+x.b || 0, +y.b || 0), n: Math.max(+x.n || 0, +y.n || 0) });
  }
  // friendships and finds only ever grow
  const maxMap = (x, y) => { const r = {}; for (const k of new Set(Object.keys(x || {}).concat(Object.keys(y || {})))) r[k] = Math.max(+(x || {})[k] || 0, +(y || {})[k] || 0); return r; };
  o.bond = maxMap(a.bond, b.bond);
  o.rares = maxMap(a.rares, b.rares);
  o.looks = Object.assign({}, b.looks || {}, a.looks || {});
  o.sea = a.sea || b.sea || 'world';
  o.seasons = {};
  for (const k of new Set(Object.keys(a.seasons || {}).concat(Object.keys(b.seasons || {})))) {
    const x = (a.seasons || {})[k], y = (b.seasons || {})[k];
    o.seasons[k] = Array.isArray(x) || Array.isArray(y) ? [...new Set((x || []).concat(y || []))].sort() : (x && y ? Math.min(x, y) : (x || y));
  }
  const as = a.spect || {}, bs = b.spect || {};
  o.spect = Object.assign({}, bs, as, maxMap(Object.fromEntries(Object.entries(as).filter(e => typeof e[1] === 'number')), Object.fromEntries(Object.entries(bs).filter(e => typeof e[1] === 'number'))));
  o.spect.combos = maxMap(as.combos, bs.combos);
  if (as.last || bs.last) o.spect.last = (as.last && bs.last ? (as.last.t >= bs.last.t ? as.last : bs.last) : (as.last || bs.last));
  o.life = Object.assign({}, b.life || {}, a.life || {});
  o.life.tides = Math.max(+(a.life || {}).tides || 0, +(b.life || {}).tides || 0);
  // spare shells and the days they covered; today's little tides keep the further-along count of each goal
  o.shells = Math.max(+a.shells || 0, +b.shells || 0);
  // levels cleared in a row: the longest ever only grows; the current run comes from this device
  o.runBest = Math.max(+a.runBest || 0, +b.runBest || 0);
  o.run = +a.run || 0;
  o.omdSaved = Object.assign({}, b.omdSaved || {}, a.omdSaved || {});
  const aq = a.quests, bq = b.quests;
  if (aq && bq && aq.d === bq.d && Array.isArray(aq.g) && Array.isArray(bq.g)) o.quests = Object.assign({}, aq, { g: aq.g.map((g, i) => Object.assign({}, g, { have: Math.max(+g.have || 0, +((bq.g[i] || {}).have) || 0) })), all: aq.all || bq.all || 0 });
  else o.quests = aq && bq ? (aq.d >= bq.d ? aq : bq) : (aq || bq || null);
  o.life.waved = (a.life || {}).waved || (b.life || {}).waved || 0;
  o.life.stageSeen = Math.max(+(a.life || {}).stageSeen || 0, +(b.life || {}).stageSeen || 0);
  return o;
}
const Codes = {
  b64(bytes) { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
  unb64(str) { const s = atob(str.replace(/-/g, '+').replace(/_/g, '/')); const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; },
  async pipe(bytes, Stream, fmt) { const out = new Blob([bytes]).stream().pipeThrough(new Stream(fmt)); return new Uint8Array(await new Response(out).arrayBuffer()); },
  async encode(obj) {
    const raw = new TextEncoder().encode(JSON.stringify(obj));
    let tag = 'TIDE1', body = raw;
    if (typeof CompressionStream === 'function') { try { body = await this.pipe(raw, CompressionStream, 'deflate-raw'); tag = 'TIDE1z'; } catch (e) { body = raw; } }
    const payload = this.b64(body);
    const check = Tide.hashString(payload).toString(36).slice(0, 4);
    return `${tag}.${payload}.${check}`;
  },
  async decode(code) {
    const m = String(code || '').trim().replace(/\s+/g, '').match(/^(TIDE1z?)\.([A-Za-z0-9_-]+)\.([a-z0-9]{1,4})$/);
    if (!m) throw new Error('That doesn’t look like a Reefturn backup code.');
    if (Tide.hashString(m[2]).toString(36).slice(0, 4) !== m[3]) throw new Error('The code is incomplete. Copy the whole thing and try again.');
    let bytes = this.unb64(m[2]);
    if (m[1] === 'TIDE1z') {
      if (typeof DecompressionStream !== 'function') throw new Error('This browser can’t read compressed codes. Update it and try again.');
      bytes = await this.pipe(bytes, DecompressionStream, 'deflate-raw');
    }
    const obj = JSON.parse(new TextDecoder().decode(bytes));
    if (!obj || typeof obj !== 'object' || obj.v !== 1) throw new Error('That backup is from a different version.');
    return obj;
  },
};

/* ---------------- cloud save: one private document per player ---------------- */
const Cloud = {
  state: 'off', ref: null, lastJSON: '', writing: false, pending: false, timer: 0, onChange: null,
  label() {
    return ({
      off: 'Progress is saved on this device.',
      connecting: 'Connecting to your Claude account…',
      on: 'Progress syncs to your Claude account, so it follows you to other devices.',
      local: 'Progress is saved on this device. Sign in to Claude to sync it across devices.',
      readonly: 'Progress is saved on this device. Your access to this page can’t save to your account.',
      error: 'Couldn’t reach your account just now. Progress is safe on this device and will sync later.',
    })[this.state] || '';
  },
  set(st) { this.state = st; if (this.onChange) this.onChange(st); },
  timed(p, ms) { return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej({ code: 'timeout' }), ms))]); },
  async init() {
    const cl = window.claude;
    if (!cl || typeof cl.use !== 'function') { this.set('off'); return; }   // web or native build: there is no Claude account here
    this.set('connecting');
    try {
      const [db, user] = await this.timed(Promise.all([cl.use('db'), cl.use('user')]), 10000);
      if (!db || !user) { this.set('local'); return; }
      const id = await this.timed(user.id(), 10000);
      if (!id) { this.set('local'); return; }
      try { this.ref = db.doc('data/users/' + id + '/save'); } catch (e) { this.set('local'); return; }
      await this.pull(true);
      document.addEventListener('visibilitychange', () => { if (!document.hidden && this.ref) this.pull(false); });
    } catch (e) { this.set(e && e.code === 'timeout' ? 'local' : 'error'); }
  },
  async pull(first) {
    try {
      const snap = await this.timed(this.ref.get(), 10000);
      if (snap && snap.exists) {
        const body = snap.data() || {};
        let remote = null;
        try { remote = typeof body.save === 'string' ? JSON.parse(body.save) : null; } catch (e) { remote = null; }
        if (remote && remote.v === 1) {
          const before = JSON.stringify(progressOf(Save.data));
          const merged = mergeProgress(Save.data, remote);
          merged.settings = Save.data.settings;
          if (JSON.stringify(progressOf(merged)) !== before) {
            Save.data = merged; Save.saveLocal();
            Telemetry.track('cloud_merge', { first: !!first });
            if (window.__tide && window.__tide.onCloudMerge) window.__tide.onCloudMerge();
          }
          this.lastJSON = JSON.stringify(progressOf(remote));
        }
      }
      this.set('on');
      this.schedule(400);
    } catch (e) {
      if (e && (e.code === 'revoked' || e.code === 'not_granted' || e.code === 'capability_disabled' || e.code === 'capability_removed')) this.set('local');
      else this.set('error');
    }
  },
  schedule(ms) {
    if (!this.ref || this.state === 'readonly' || this.state === 'local') return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.push(), ms == null ? 2500 : ms);
  },
  async push(retry) {
    if (!this.ref) return;
    if (this.writing) { this.pending = true; return; }
    const json = JSON.stringify(progressOf(Save.data));
    if (json === this.lastJSON) return;
    this.writing = true;
    try {
      await this.timed(this.ref.set({ v: 1, save: json, at: Date.now() }), 15000);
      this.lastJSON = json;
      if (this.state !== 'on') this.set('on');
    } catch (e) {
      const code = e && e.code;
      if (code === 'invalid_argument') this.set('readonly');
      else if ((code === 'unavailable' || code === 'timeout') && !retry) { this.writing = false; setTimeout(() => this.push(true), 800 + Math.random() * 1200); return; }
      else if (code === 'quota_exceeded' || code === 'resource_exhausted') this.set('error');
      else if (code === 'revoked' || code === 'not_granted') this.set('local');
      else this.set('error');
    } finally {
      this.writing = false;
      if (this.pending) { this.pending = false; this.schedule(1000); }
    }
  },
};

/* ---------------- performance governor ---------------- */
const Perf = {
  frames: [], lastCheck: 0, strikes: 0, autoLite: false,
  sample(dt, inGame) {
    if (!inGame || dt <= 0 || dt > 250) return;
    this.frames.push(dt);
    if (this.frames.length > 120) this.frames.shift();
  },
  check(now, mode, apply) {
    if (now - this.lastCheck < 2000) return;
    this.lastCheck = now;
    if (mode !== 'auto' || this.autoLite || this.frames.length < 90) return;
    if (median(this.frames) > 24) { if (++this.strikes >= 2) { this.autoLite = true; apply(true, 'auto'); } }
    else this.strikes = 0;
  },
  fps() { return this.frames.length ? 1000 / median(this.frames) : 0; },
};
