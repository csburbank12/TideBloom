/* ============================================================
   REEFTURN APP — screens, modes, tutorial, journal, saving.
   ============================================================ */
const C = TideContent;
const $ = s => document.querySelector(s);
const fmt = n => Math.round(n).toLocaleString('en-US');
const STAR = '<svg viewBox="0 0 24 24"><path d="M12 2.5l2.9 6 6.6.8-4.9 4.6 1.3 6.5L12 17.2l-5.9 3.2 1.3-6.5L2.5 9.3l6.6-.8z" fill="#ffd84d" stroke="#b25e00" stroke-width="1.6" stroke-linejoin="round"/></svg>';
const ARROW = { up: '↑', down: '↓', left: '←', right: '→' };
const WORD = { up: 'UP', down: 'DOWN', left: 'LEFT', right: 'RIGHT' };
const SP_NAME = { rh: 'Ripple', rv: 'Ripple', pulse: 'Pulse', prism: 'Prism', lev: 'Leviathan', star: 'Urchin' };
const SP_KEY = { rh: 'ripple', rv: 'ripple', pulse: 'pulse', prism: 'prism', lev: 'lev', star: 'star' };
const COMBO_COLOR = { crosscurrent: '#5ff6ff', riptide: '#7dffb0', bloomburst: '#ff9cf0', kaleidoscope: '#ffd84d', compass: '#fff3b0', starburst: '#ffb86b', constellation: '#c9b8ff', legendary: '#c8fff4', whirlpool: '#5ff6ff', surge: '#bff8ff' };
const CASCADE_WORDS = ['', '', '', 'Swell!', 'Surge!', 'Tidal Wave!', 'TSUNAMI!', 'MAELSTROM!'];

/* ---------------- save ---------------- */
const SAVE_KEY = 'tidebloom.save.v1';
const Save = {
  data: null,
  defaults() {
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return { v: 1, stars: [], best: [], endlessBest: 0, endlessDepth: 0, daily: {}, zenMoves: 0, found: {}, ach: {}, seen: ['pip', 'lumo', 'fenn', 'nubi'], trail: 'glow', tutorial: false,
      oneMove: { stars: [], best: [] }, omSet: C.ONE_MOVE_SET, tips: {},
      weekly: {}, mastery: [], pool: {}, name: '', duels: 0,
      omd: {}, bond: {}, rares: {}, looks: {}, sea: 'world', seasons: {}, spect: {}, life: {},
      quests: null, shells: 0, omdSaved: {}, run: 0, runBest: 0,
      settings: { sfx: true, music: true, sfxVolume: 100, musicVolume: 100, haptics: true, reduced: reduce, graphics: 'auto', symbols: false } };
  },
  load(fallback) {
    let raw = null;
    try { raw = localStorage.getItem(SAVE_KEY); } catch (e) { raw = null; }
    let obj = null;
    try { obj = raw ? JSON.parse(raw) : null; } catch (e) { obj = null; }
    if (!obj && fallback && fallback.v === 1) obj = fallback;
    const d = this.defaults(), defSettings = d.settings;
    this.data = Object.assign(d, obj || {});
    // fill in settings added since this save was made (the line above replaced the defaults wholesale)
    this.data.settings = Object.assign(defSettings, (obj && obj.settings) || {});
    for (const key of ['sfxVolume', 'musicVolume']) {
      const value = this.data.settings[key];
      this.data.settings[key] = Number.isFinite(value) ? Math.max(0, Math.min(100, Math.round(value))) : 100;
    }
    this.data.oneMove = Object.assign({ stars: [], best: [] }, this.data.oneMove || {});
    if (this.data.omSet !== C.ONE_MOVE_SET) { this.data.oneMove = { stars: [], best: [] }; this.data.omSet = C.ONE_MOVE_SET; }   // the puzzle boards changed
    this.data.tips = this.data.tips || {};
    this.data.weekly = this.data.weekly || {}; this.data.mastery = this.data.mastery || []; this.data.pool = this.data.pool || {};
    for (const k of ['omd', 'bond', 'rares', 'looks', 'seasons', 'spect', 'life', 'omdSaved']) if (!this.data[k] || typeof this.data[k] !== 'object' || Array.isArray(this.data[k])) this.data[k] = {};
    if (typeof this.data.sea !== 'string') this.data.sea = 'world';
    if (typeof this.data.name !== 'string') this.data.name = '';
    // older saves listed the Bloomlings met by colour number
    this.data.seen = [...new Set((this.data.seen || []).map(v => typeof v === 'number' ? C.CLASSIC[v] : v).filter(Boolean))];
  },
  saveLocal() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.data)); return true; } catch (e) { return false; /* storage unavailable: progress lasts this session */ } },
  save() { this.saveLocal(); Cloud.schedule(); },
  omStars() { return this.data.oneMove.stars.reduce((a, b) => a + (b || 0), 0); },
  omSolved() { return this.data.oneMove.stars.filter(x => x > 0).length; },
  omOpen(i) { return i < this.omSolved() + 3; },
  totalStars() { return this.data.stars.reduce((a, b) => a + (b || 0), 0); },
  unlocked(i) { return i === 0 || (this.data.stars[i - 1] || 0) > 0; },
  worldStars(w) { let n = 0; for (let i = w * 10; i < w * 10 + 10; i++) n += this.data.stars[i] || 0; return n; },
  worldDone(w) { for (let i = w * 10; i < w * 10 + 10; i++) if (!(this.data.stars[i] > 0)) return false; return true; },
  pearls() { return C.dailyPearls(this.data.daily); },
  weekDone(dateKey) { return C.weekDays(dateKey).filter(k => this.data.daily[k] != null).length; },
  masteryCount() { return (this.data.mastery || []).filter(Boolean).length; },
  nextLevel() { for (let i = 0; i < C.LEVEL_COUNT; i++) if (!(this.data.stars[i] > 0)) return i; return C.LEVEL_COUNT - 1; },
  // Daily One Move: days played on the day itself, counted back from today (or from yesterday, while today is still open).
  // A missed day that a spare shell covered keeps the streak going, and counts as a day of it.
  omdStreak() {
    const d = parseDay(C.localDateKey()), counts = k => this.omdToday(k) || !!this.data.omdSaved[k];
    if (!counts(C.localDateKey())) d.setDate(d.getDate() - 1);
    let n = 0;
    while (counts(C.localDateKey(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  },
  omdToday(k) { const o = this.data.omd[k]; return !!(o && o.s != null); },
};
function parseDay(k) { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); }

/* ---------------- achievements, discoveries, trails ---------------- */
const ACH = [
  { id: 'first', name: 'First Bloom', desc: 'Complete level 1' },
  { id: 'ripple', name: 'Making Waves', desc: 'Grow a Ripple (link 4)' },
  { id: 'pulse', name: 'Heartbeat of the Sea', desc: 'Grow a Pulse (link 5)' },
  { id: 'prism', name: 'Prismatic', desc: 'Grow a Prism (link 6)' },
  { id: 'lev', name: 'Leviathan Caller', desc: 'Grow a Leviathan (link 8)' },
  { id: 'legend', name: 'Legend of the Tide', desc: 'Unleash a Legendary Tide' },
  { id: 'casc4', name: 'Chain Reaction', desc: 'Trigger 4 cascades from one swipe' },
  { id: 'casc6', name: 'Tsunami', desc: 'Trigger 6 cascades from one swipe' },
  { id: 'casc7', name: 'Maelstrom', desc: 'Trigger 7 cascades from one swipe' },
  { id: 'long10', name: 'Long Swim', desc: 'Link 10 Bloomlings in one swipe' },
  { id: 'perfect', name: 'Perfect Dive', desc: 'Earn 3 stars on a level' },
  { id: 'stars30', name: 'Starlit', desc: 'Collect 30 stars' },
  { id: 'stars100', name: 'Constellation', desc: 'Collect 100 stars' },
  ...C.WORLDS.map((w, i) => ({ id: 'w' + i, name: w.name + ' restored', desc: 'Finish all 10 levels of ' + w.name })),
  { id: 'deep5', name: 'Deep Diver', desc: 'Reach depth 5 in Endless' },
  { id: 'e10k', name: 'Ten Thousand Leagues', desc: 'Score 10,000 in one Endless dive' },
  { id: 'daily', name: 'Daily Diver', desc: 'Finish a Daily Tide' },
  { id: 'scholar', name: 'Tide Scholar', desc: 'Discover every special and combo' },
  { id: 'zen', name: 'Still Water', desc: 'Make 50 moves in Zen' },
  { id: 'om_first', name: 'Tide Reader', desc: 'Solve a One Move puzzle' },
  { id: 'om_par', name: 'Perfect Tide', desc: 'Match par on a One Move puzzle' },
  { id: 'whirlpool', name: 'Into the Whirlpool', desc: 'Close a loop' },
  { id: 'star', name: 'Prickly Customer', desc: 'Leave an Urchin behind (3 cascades in one swipe)' },
  { id: 'surge', name: 'Storm Surge', desc: 'Send a Tide Surge' },
  { id: 'pearl', name: 'Pearl of the Week', desc: `Finish ${C.PEARL_DAYS} Daily Tides in one week` },
  { id: 'weekly', name: 'Twister', desc: 'Finish a Weekly Twist' },
  { id: 'duel', name: 'Friendly Rivalry', desc: 'Beat a friend’s challenge' },
  { id: 'master10', name: 'Reef Master', desc: 'Earn 10 level masteries' },
  { id: 'master70', name: 'Master of the Tides', desc: 'Earn the mastery on all 70 levels' },
  { id: 'omd', name: 'Tide of the Day', desc: 'Play the Daily One Move' },
  { id: 'omd_par', name: 'The Whole World’s Best', desc: 'Match par on the Daily One Move' },
  { id: 'omd7', name: 'Seven Mornings', desc: 'Play the Daily One Move 7 days in a row' },
];
const TRAILS = [
  { id: 'glow', name: 'Bioglow', need: 'Always yours', ok: () => true },
  { id: 'aurora', name: 'Aurora', need: 'Collect 15 stars', ok: () => Save.totalStars() >= 15, colors: ['#6effe0', '#8a7dff', '#ff7eb0'] },
  { id: 'ember', name: 'Ember Vent', need: 'Collect 40 stars', ok: () => Save.totalStars() >= 40, colors: ['#ffe08a', '#ff8c3a', '#ff4f7a'] },
  { id: 'pearl', name: 'Pearlescent', need: 'Collect 80 stars', ok: () => Save.totalStars() >= 80, colors: ['#ffffff', '#ffd6f0', '#c8f0ff'] },
  { id: 'abyss', name: 'Abyssal', need: 'Unleash a Legendary Tide', ok: () => !!Save.data.ach.legend, colors: ['#b07bff', '#3a8aff', '#6effe0'] },
  { id: 'seaglass', name: 'Sea Glass', need: 'Earn a weekly pearl', ok: () => Save.pearls() >= 1, colors: ['#e6fffa', '#7fe6c8', '#9fd9f0'] },
  { id: 'moonlit', name: 'Moonlit', need: 'Earn 4 weekly pearls', ok: () => Save.pearls() >= 4, colors: ['#fff4cc', '#a9b8ff', '#6a5cff'] },
  { id: 'rainbow', name: 'Rainbow Reef', need: 'Collect 150 stars', ok: () => Save.totalStars() >= 150, rainbow: true },
].concat(EXTRA_TRAILS);

/* toasts show one at a time; while a dialog is open they dock below it instead of covering its heading */
const toastQ = [];
let toastBusy = false;
function toast(title, text, icon) {
  if (toastQ.some(t => t.title === title && t.text === text)) return;
  toastQ.push({ title, text, icon });
  if (!toastBusy) nextToast();
}
function nextToast() {
  const t = toastQ.shift();
  if (!t) { toastBusy = false; return; }
  toastBusy = true;
  const host = $('#toasts');
  host.classList.toggle('low', Modal.isOpen);
  const e = document.createElement('div'); e.className = 'toast';
  if (t.icon) e.appendChild(t.icon);
  const box = document.createElement('div');
  const b = document.createElement('b'); b.textContent = t.title;
  const s = document.createElement('span'); s.textContent = t.text;
  box.append(b, s); e.appendChild(box);
  host.appendChild(e);
  setTimeout(() => { e.remove(); nextToast(); }, 2700);
}
/* trophies earned by the same move are announced together */
let achPending = [], achTimer = 0;
function unlock(id) {
  if (Save.data.ach[id]) return;
  Save.data.ach[id] = Date.now();
  const a = ACH.find(x => x.id === id);
  if (a) { achPending.push(a.name); clearTimeout(achTimer); achTimer = setTimeout(flushTrophies, 80); }
  Save.save();
}
function flushTrophies() {
  const names = achPending; achPending = [];
  if (!names.length) return;
  toast(names.length > 1 ? `${names.length} trophies earned` : 'Trophy earned', names.join(', '), Art.iconCanvas(36, (ctx, s) => Art.starShape(ctx, s / 2, s / 2, s * 0.42, '#ffd84d', '#b25e00')));
  Sound.star(2);
}
function discover(key) {
  if (Save.data.found[key]) return false;
  Save.data.found[key] = 1;
  const sp = C.SPECIALS.find(x => x.key === key);
  if (sp && !SP_SHORT[key]) toast('New discovery: ' + sp.name, sp.what, specialIcon(key, 40));
  if (C.SPECIALS.every(x => Save.data.found[x.key])) unlock('scholar');
  Save.save();
  return true;
}
function specialIcon(key, size) {
  return Art.iconCanvas(size, (ctx, s, dpr) => {
    const c = s / 2, o = { dpr, t: 0.5 };
    const one = (sp, col, x, y, sc) => Art.creature(ctx, x, y, s * sc, sp === 'prism' ? { sp: 'prism' } : { col, sp }, o);
    switch (key) {
      case 'ripple': one('rh', 3, c, c, 0.8); break;
      case 'pulse': one('pulse', 0, c, c, 0.7); break;
      case 'prism': one('prism', -1, c, c, 0.82); break;
      case 'lev': one('lev', 1, c, c + s * 0.06, 0.74); break;
      case 'crosscurrent': one('rh', 3, c - s * 0.16, c, 0.6); one('rv', 3, c + s * 0.16, c, 0.6); break;
      case 'riptide': one('rh', 2, c - s * 0.16, c, 0.6); one('pulse', 2, c + s * 0.16, c, 0.55); break;
      case 'bloomburst': one('pulse', 4, c - s * 0.16, c, 0.55); one('pulse', 4, c + s * 0.16, c, 0.55); break;
      case 'kaleidoscope': one('prism', -1, c - s * 0.16, c, 0.6); one('rv', 0, c + s * 0.16, c, 0.6); break;
      case 'legendary': one('prism', -1, c - s * 0.2, c + s * 0.08, 0.5); one('lev', 5, c + s * 0.18, c + s * 0.1, 0.5); one('pulse', 1, c, c - s * 0.18, 0.45); break;
      case 'star': one('star', 2, c - s * 0.02, c + s * 0.02, 0.62); break;
      case 'compass': one('star', 2, c - s * 0.17, c, 0.5); one('rh', 3, c + s * 0.16, c, 0.58); break;
      case 'starburst': one('star', 5, c - s * 0.16, c, 0.58); one('pulse', 5, c + s * 0.16, c, 0.55); break;
      case 'constellation': one('star', 4, c - s * 0.16, c, 0.58); one('star', 2, c + s * 0.16, c, 0.58); break;
      case 'whirlpool': case 'surge': {
        // a swirl or a wave drawn from strokes
        ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = '#5ff6ff'; ctx.lineWidth = s * 0.08;
        if (key === 'whirlpool') {
          for (let k = 0; k < 3; k++) { ctx.beginPath(); for (let i = 0; i <= 30; i++) { const f = i / 30, an = k * 2.094 + f * 4.2, rr = s * 0.42 * (1 - f); const px = c + Math.cos(an) * rr, py = c + Math.sin(an) * rr; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); } ctx.stroke(); }
          ctx.fillStyle = '#e8fffb'; ctx.beginPath(); ctx.arc(c, c, s * 0.07, 0, 6.28); ctx.fill();
        } else {
          for (let k = 0; k < 3; k++) { ctx.beginPath(); const y0 = s * (0.32 + k * 0.18); for (let i = 0; i <= 24; i++) { const f = i / 24, px = s * 0.1 + f * s * 0.8, py = y0 + Math.sin(f * 6.283 + k) * s * 0.07; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); } ctx.globalAlpha = 1 - k * 0.25; ctx.stroke(); }
        }
        ctx.restore(); break;
      }
    }
  });
}
function checkStarAch() {
  const n = Save.totalStars();
  if (n >= 30) unlock('stars30');
  if (n >= 100) unlock('stars100');
  for (const tr of TRAILS) {
    const k = 'trail_' + tr.id;
    if (tr.id !== 'glow' && tr.ok() && !Save.data.found[k]) { Save.data.found[k] = 1; toast('New trail unlocked', tr.name + ' is ready in the Journal'); }
  }
}

/* ---------------- coach cards: a looping demo and a few words ---------------- */
const Coach = {
  queue: [], on: false, done: null,
  // shows the cards not seen yet, one after another, once the board is idle
  show(keys, done) {
    keys = window.__tideNoCoach ? [] : (keys || []).filter(k => Demo.has(k) && !Save.data.tips['coach_' + k]);   // test harnesses can switch cards off
    if (!keys.length) { if (done) done(); return; }
    this.queue = keys; this.done = done || null;
    const go = () => { if (view.dragging || view.locked || Modal.isOpen) return setTimeout(go, 300); this.next(); };
    go();
  },
  next() {
    const k = this.queue.shift();
    if (!k) { this.hide(); const d = this.done; this.done = null; if (d) d(); return; }
    const box = $('#coach'), card = box.querySelector('.coach-card');
    card.innerHTML = '';
    const w = view.wrap.getBoundingClientRect().width || 320;
    card.appendChild(Demo.make(k, Math.round(Math.min(230, w * 0.58))));
    card.appendChild(el('h3', null, Demo.caption(k)));
    const more = this.queue.length;
    const ok = el('button', 'btn btn-gold', more ? 'Next' : 'Got it');
    card.appendChild(ok);
    box.classList.remove('hidden'); box.setAttribute('aria-label', Demo.caption(k));
    this.on = true; view.blocked = true;
    Save.data.tips['coach_' + k] = 1; Save.save();
    Telemetry.track('coach', { k });
    Speak.say(Demo.caption(k) + (more ? '. Press Enter for the next tip.' : '. Press Enter to play.'));
    if (App.lastInput === 'key') setTimeout(() => ok.focus({ preventScroll: true }), 60);
  },
  hide() {
    $('#coach').classList.add('hidden'); $('#coach .coach-card').innerHTML = '';
    if (this.on) { this.on = false; view.blocked = false; if (App.lastInput === 'key') view.wrap.focus({ preventScroll: true }); }
  },
  cancel() { this.queue = []; this.done = null; this.hide(); },
};

/* ---------------- modal ---------------- */
const Modal = {
  open(build, opts) {
    const card = $('#mcard'); card.innerHTML = '';
    build(card);
    const h = card.querySelector('h2');
    if (h) { h.id = 'mtitle'; $('#modal').setAttribute('aria-labelledby', 'mtitle'); }
    $('#modal').classList.add('on');
    $('#toasts').classList.add('low');
    this.onClose = opts && opts.onClose;
    this.dismissable = !(opts && opts.locked);
    setTimeout(() => { const f = card.querySelector('.btn'); if (f) f.focus({ preventScroll: true }); }, 60);
  },
  close() {
    $('#modal').classList.remove('on'); const f = this.onClose; this.onClose = null; if (f) f();
    if (!this.isOpen) $('#toasts').classList.remove('low');
    if (!this.isOpen && UI.cur === 'game' && App.lastInput === 'key') setTimeout(() => view.wrap.focus({ preventScroll: true }), 30);
  },
  get isOpen() { return $('#modal').classList.contains('on'); },
};
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function btn(label, cls, fn) { const b = el('button', 'btn ' + cls, label); b.addEventListener('click', () => { Sound.ui(); fn(); }); return b; }
function toggleRow(label, key, onChange) {
  const b = el('button', 'toggle'); b.setAttribute('role', 'switch');
  b.append(el('span', null, label), el('i'));
  const sync = () => b.setAttribute('aria-checked', String(!!Save.data.settings[key]));
  sync();
  b.addEventListener('click', () => { Save.data.settings[key] = !Save.data.settings[key]; sync(); Save.save(); applySettings(); Sound.ui(); if (onChange) onChange(); });
  return b;
}
function volumeRow(label, key, apply) {
  const row = el('label', 'toggle'), caption = el('span'), slider = el('input');
  slider.type = 'range'; slider.min = '0'; slider.max = '100';
  slider.value = Save.data.settings[key]; slider.setAttribute('aria-label', label);
  const show = () => {
    caption.textContent = label + ' ' + slider.value + '%';
    slider.setAttribute('aria-valuetext', slider.value + '%');
  };
  show();
  slider.addEventListener('input', () => {
    Save.data.settings[key] = slider.valueAsNumber;
    show(); apply(slider.valueAsNumber / 100);
  });
  slider.addEventListener('change', () => Save.save());
  row.append(caption, slider);
  return row;
}
function applySettings() {
  const s = Save.data.settings;
  Sound.setSfx(s.sfx, s.sfxVolume / 100); Sound.setMusic(s.music, s.musicVolume / 100); Haptic.on = s.haptics;
  view.reduced = s.reduced; backdrop.reduced = s.reduced;
  Art.symbols = !!s.symbols;
  document.documentElement.classList.toggle('reduced', s.reduced);
  applyLite(s.graphics === 'saver' ? true : s.graphics === 'high' ? false : Perf.autoLite);
}
// the sea chosen in the Journal (Style) sits behind every mode except Adventure levels
function applySea() { backdrop.sea = seaOf(); backdrop.reapply(); }
function applyLite(on) {
  const changed = view.lite !== on;
  view.lite = on; backdrop.lite = on; backdrop.paper = null; view.dprCap = on ? 1.5 : 2;
  if (changed && UI.cur === 'game') view.resize();
}

/* ---------------- screens ---------------- */
const UI = {
  cur: 'title',
  show(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === 'scr-' + id));
    this.cur = id;
    if (id !== 'game') { Sound.setWorld(-1); Sound.setEnergy(0); Sound.setMood('game'); }
    if (id !== 'game' && typeof Coach !== 'undefined') Coach.cancel();
    if (id !== 'game' && backdrop.seaSkip) { backdrop.seaSkip = false; backdrop.lv = null; backdrop.reapply(); }
    if (id === 'title') refreshTitle();
    if (id === 'map') renderMap();
    if (id === 'puzzles') renderPuzzles();
    if (id === 'pool') Pool.open(); else if (typeof Pool !== 'undefined') Pool.close();
    if (id === 'game') requestAnimationFrame(() => { HUD.fitTip(); view.resize(); });
  },
};
// A note for Sophia and Owen: tap the name on the title screen three times quickly
// and the letters hop and say who this game was made for.
(() => {
  const mark = document.querySelector('.wordmark');
  if (!mark) return;
  let taps = 0, last = 0;
  mark.addEventListener('click', () => {
    Sound.unlock();   // these taps may be the first touch since the game opened, and browsers only start sound on a touch
    const now = performance.now();
    taps = now - last < 600 ? taps + 1 : 1; last = now;
    if (taps < 3) return;
    taps = 0;
    if (!Save.data.tips.love) { Save.data.tips.love = 1; Save.save(); }
    mark.querySelectorAll('span').forEach((s, i) => { s.style.animationDelay = i * 60 + 'ms'; });
    mark.classList.remove('hop'); void mark.offsetWidth; mark.classList.add('hop');
    setTimeout(() => mark.classList.remove('hop'), 1200);
    [0, 1, 2].forEach(k => setTimeout(() => Sound.star(k), k * 160));
    Haptic.tap([10, 40, 10]);
    const heart = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    heart.setAttribute('viewBox', '0 0 24 24'); heart.setAttribute('width', '30'); heart.setAttribute('height', '30'); heart.setAttribute('aria-hidden', 'true');
    heart.innerHTML = '<path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.6 4.5c2.2 0 3.6 1.3 5.4 3.3 1.8-2 3.2-3.3 5.4-3.3 3.6 0 5.7 3.9 4.2 7.3C19.5 16.4 12 21 12 21z" fill="#d63a46" stroke="#173033" stroke-width="2" stroke-linejoin="round"/>';
    toast('Made with love', 'for Sophia and Owen', heart);
  });
  console.log('%cReefturn was made with love for Sophia and Owen ♥', 'color:#d63a46;font-weight:700');
})();

function refreshTitle() {
  const first = !Save.data.tutorial;
  $('#scr-title').classList.toggle('first', first);
  Shells.mend();
  Quests.paint();
  if (!first && Save.data.tips.modes_new && UI.cur === 'title') {
    delete Save.data.tips.modes_new; Save.save();
    setTimeout(() => toast('More ways to play', 'Daily Tide, Endless, One Move puzzles and Zen are open'), 500);
  }
  $('#t-stars').textContent = Save.totalStars();
  const nx = Save.nextLevel();
  $('#adv-sub').textContent = 'Level ' + (nx + 1) + ' in ' + C.WORLDS[Math.floor(nx / 10)].name;
  // how far this world has come: levels cleared out of its ten
  const wi = Math.min(6, Math.floor(nx / 10)), cleared = Array.from({ length: 10 }, (_, j) => Save.data.stars[wi * 10 + j] || 0).filter(Boolean).length;
  const prog = $('#adv-prog');
  if (cleared) { prog.querySelector('i').style.setProperty('--p', cleared * 10 + '%'); prog.querySelector('b').textContent = cleared + '/10'; prog.hidden = false; }
  else prog.hidden = true;
  $('#sub-endless').textContent = 'Best ' + fmt(Save.data.endlessBest);
  const dk = C.localDateKey();
  const wk = Save.weekDone(dk);
  $('#sub-daily').textContent = Save.data.daily[dk] ? 'Best ' + fmt(Save.data.daily[dk]) : wk && wk < C.PEARL_DAYS ? `${wk}/${C.PEARL_DAYS} this week` : 'New today';
  // the One Move tile is about today's board now; the thirty puzzles are one tap further in
  const od = Save.data.omd[dk], streak = Save.omdStreak();
  $('#sub-onemove').textContent = od && od.s != null ? (streak >= 2 ? `${streak}-day streak` : 'Played today') : 'New today';
  $('#btn-onemove').classList.toggle('fresh', !(od && od.s != null));
  const week = C.weekKey(dk), twist = C.weeklyConfig(week).twist;
  $('#sub-weekly').textContent = Save.data.weekly[week] ? 'Best ' + fmt(Save.data.weekly[week]) : twist.name;
  const friends = Pool.friends().length;
  $('#sub-pool').textContent = friends + (friends === 1 ? ' friend' : ' friends');
  if (Save.data.tutorial) Pool.checkNew();
  backdrop.setWorld(C.WORLDS[Math.min(6, Math.floor(nx / 10))]);
  C.setCast(Math.min(6, Math.floor(nx / 10)), nx);
}

/* ---------------- world map ---------------- */
const BANNER_ART = [
  // coral cove: branching corals
  (a) => `<path d="M30 140 C30 100 20 90 34 70 M34 100 C50 90 46 70 60 62 M30 112 C14 100 18 84 8 76" stroke="${a}" stroke-width="9" stroke-linecap="round" fill="none"/><path d="M300 140 C300 104 312 92 300 72 M300 106 C284 96 288 80 276 72 M302 116 C318 104 316 90 326 82" stroke="#ffcf33" stroke-width="8" stroke-linecap="round" fill="none"/><circle cx="250" cy="128" r="16" fill="#ff8c3a"/><circle cx="268" cy="132" r="10" fill="#ff4f7a"/>`,
  // jellyfish gardens
  (a) => [[60, 40, 1], [280, 60, 0.8], [210, 24, 0.55]].map(([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-24 0 A24 22 0 0 1 24 0 Q12 8 0 2 Q-12 8 -24 0Z" fill="${a}" opacity=".85"/><path d="M-12 4 q4 14 -2 30 M0 4 q-4 16 2 34 M12 4 q4 14 -2 30" stroke="${a}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/></g>`).join(''),
  // forgotten reef: ruins
  (a) => `<path d="M220 140 V90 a26 26 0 0 1 52 0 V140 h-12 V96 a14 14 0 0 0 -28 0 V140z" fill="#2f4a5a" opacity=".9"/><rect x="286" y="70" width="18" height="70" rx="3" fill="#2f4a5a"/><rect x="280" y="64" width="30" height="10" rx="3" fill="#3f6070"/><ellipse cx="60" cy="136" rx="50" ry="14" fill="${a}" opacity=".35"/>`,
  // glacier depths
  (a) => `<path d="M200 140 L236 60 L262 96 L282 52 L330 140Z" fill="#e8fbff" opacity=".85"/><path d="M236 60 L246 100 L262 96Z M282 52 L290 98 L306 92Z" fill="${a}" opacity=".7"/><path d="M10 140 L40 96 L66 140Z" fill="#cff4ff" opacity=".6"/>`,
  // midnight sea
  (a) => `<circle cx="280" cy="44" r="24" fill="#fff4cc"/><circle cx="290" cy="38" r="22" fill="#14183f"/>${[[40, 30], [90, 60], [150, 26], [200, 50], [250, 90], [120, 90]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.4" fill="${a}"/>`).join('')}`,
  // leviathan's kingdom
  (a) => `<path d="M210 140 V80 l12 -14 12 14 V60 l14 -18 14 18 V80 l12 -14 12 14 V140Z" fill="#3a1a2a"/><path d="M250 54 l6 -12 6 12" fill="${a}"/><rect x="244" y="96" width="24" height="44" rx="12" fill="${a}" opacity=".6"/>`,
  // lost ocean: whirlpool
  (a) => `<g transform="translate(270 76)" fill="none" stroke="${a}" stroke-width="4" stroke-linecap="round" opacity=".8"><path d="M0 0 a8 8 0 0 1 16 0 a16 16 0 0 1 -32 0 a24 24 0 0 1 48 0 a32 32 0 0 1 -64 0 a40 40 0 0 1 80 0"/></g>`,
];
/* every world's trail winds its own way (x in % of the width for the j-th level), and has its own scenery beside it */
const MAP_PATHS = [
  j => 50 + Math.sin(j * 1.05) * 30,                                   // Coral Cove: an easy S
  j => (j % 2 ? 74 : 26) + Math.sin(j * 2.1) * 4,                      // Jellyfish Gardens: drifting side to side
  j => (Math.floor(j / 2) % 2 ? 72 : 28) + (j % 2 ? 6 : -6),           // The Forgotten Reef: steps between the ruins
  j => 22 + [0, 1, 2, 3, 2, 1][j % 6] * 19,                            // Glacier Depths: switchbacks down the ice
  j => 50 + Math.sin(j * 0.8) * 32 + Math.cos(j * 1.6) * 6,            // The Midnight Sea: a wandering loop
  j => [50, 24, 50, 76][j % 4],                                        // Leviathan's Kingdom: up through the halls
  j => 50 + Math.sin(j * 0.75) * 34 * (1 - j / 16),                    // The Lost Ocean: a whirl closing in on its heart
];
const MAP_PROPS = [
  // coral cove: branching coral, a fan, a little fish
  [(a) => `<path d="M30 58V36M30 44l-10-12M30 38l10-14M20 32l-4-10M40 24l6-8" stroke="${a}" stroke-width="6" stroke-linecap="round" fill="none"/>`,
   () => `<path d="M30 58V40M30 40C12 38 8 20 16 10c8 6 12 4 14-2 2 6 6 8 14 2 8 10 4 28-14 30z" fill="#ffcf33" stroke="#173033" stroke-width="3" stroke-linejoin="round"/>`,
   () => `<path d="M10 30c8-10 24-10 32 0-8 10-24 10-32 0zM42 30l10-8v16z" fill="#ff8c3a" stroke="#173033" stroke-width="3" stroke-linejoin="round"/><circle cx="20" cy="28" r="2.5" fill="#173033"/>`],
  // jellyfish gardens: jellies and bubbles
  [(a) => `<path d="M12 30a18 16 0 0 1 36 0q-9 6-18 1-9 5-18-1z" fill="${a}" stroke="#173033" stroke-width="3"/><path d="M20 34q4 10-2 20M30 34q-4 12 2 22M40 34q4 10-2 20" stroke="${a}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
   () => `<circle cx="22" cy="36" r="12" fill="rgba(230,250,255,.7)" stroke="#173033" stroke-width="3"/><circle cx="42" cy="18" r="7" fill="rgba(230,250,255,.7)" stroke="#173033" stroke-width="3"/><circle cx="18" cy="32" r="3" fill="#fff"/>`],
  // forgotten reef: an arch, a column, a mossy rock
  [() => `<path d="M8 58V30a22 22 0 0 1 44 0v28H42V32a12 12 0 0 0-24 0v26z" fill="#4c6b6a" stroke="#173033" stroke-width="3" stroke-linejoin="round"/>`,
   (a) => `<path d="M22 58V16h16v42zM16 18h28v-6H16z" fill="#5f8078" stroke="#173033" stroke-width="3" stroke-linejoin="round"/><path d="M22 30c6 4 10 0 16 4" stroke="${a}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
   (a) => `<path d="M8 54c0-14 10-22 22-22s22 8 22 22z" fill="#6f8a86" stroke="#173033" stroke-width="3" stroke-linejoin="round"/><path d="M16 40c6-6 14-8 22-4" stroke="${a}" stroke-width="5" fill="none" stroke-linecap="round"/>`],
  // glacier depths: icebergs and snowflakes
  [() => `<path d="M6 56L22 18l10 14 8-20 14 44z" fill="#eefbff" stroke="#173033" stroke-width="3" stroke-linejoin="round"/><path d="M22 18l4 22 6-8z" fill="#a8f0ff"/>`,
   (a) => `<path d="M30 8v44M11 19l38 22M11 41l38-22" stroke="#173033" stroke-width="7" stroke-linecap="round"/><path d="M30 8v44M11 19l38 22M11 41l38-22" stroke="${a}" stroke-width="3.5" stroke-linecap="round"/>`],
  // midnight sea: stars and a lantern pearl
  [(a) => `<path d="M30 6l6 16 17 1-13 11 5 17-15-10-15 10 5-17L7 23l17-1z" fill="${a}" stroke="#173033" stroke-width="3" stroke-linejoin="round"/>`,
   () => `<circle cx="30" cy="34" r="14" fill="#fff8e6" stroke="#173033" stroke-width="3"/><circle cx="25" cy="29" r="4" fill="#fff"/><path d="M14 12l3 6M46 12l-3 6M30 6v6" stroke="#ffe08a" stroke-width="3" stroke-linecap="round"/>`],
  // leviathan's kingdom: towers and a banner
  [(a) => `<path d="M14 58V24l4-6 4 6v-8l8-10 8 10v8l4-6 4 6v34z" fill="#4a2030" stroke="#173033" stroke-width="3" stroke-linejoin="round"/><path d="M26 58V44a4 4 0 0 1 8 0v14z" fill="${a}"/>`,
   (a) => `<path d="M18 58V6" stroke="#173033" stroke-width="4" stroke-linecap="round"/><path d="M20 8h26l-6 9 6 9H20z" fill="${a}" stroke="#173033" stroke-width="3" stroke-linejoin="round"/>`],
  // lost ocean: whirls and a glowing heart shell
  [(a) => `<path d="M30 30a4 4 0 0 1 8 0 10 10 0 0 1-20 0 16 16 0 0 1 32 0 22 22 0 0 1-44 0" stroke="${a}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
   (a) => `<path d="M30 54L8 28C4 18 14 8 22 12l8 8 8-8c8-4 18 6 14 16z" fill="${a}" stroke="#173033" stroke-width="3" stroke-linejoin="round"/>`],
];
/* a little mark on each pebble that says what the level brings: what's on its board, its reef's shape, or its goal */
function levelMark(i) {
  const [, it, extra, , o = {}] = C.RECIPES[i];
  if (o.boss) return null;
  if (it.p) return o.shore ? ['shore', 'Pearls to one shore'] : ['pearl', 'Pearls'];
  if (it.f1 || it.f2) return ['frost', 'Frost'];
  if (it.g) return ['kelp', 'Kelp'];
  if (it.r || it.R || it.K) return ['rock', 'Reef rocks'];
  if (it.b) return ['bubble', 'Bubbles'];
  if (o.shape) return ['shape', 'A new reef shape'];
  const g = (extra || [])[0] || {};
  return g.t === 'color' ? ['color', 'Colours', ['#ff4f7a', '#ffcf33', '#43dd7a', '#3aa8ff', '#845aed', '#ff8c3a'][g.col]] : g.t === 'loop' ? ['loop', 'Whirlpools'] : g.t === 'chain' ? ['chain', 'Long chains'] : ['special', 'Specials'];
}
const MARK_SVG = {
  bubble: '<circle cx="12" cy="12" r="8" fill="#d8f6ff" stroke="#173033" stroke-width="2.2"/><circle cx="9" cy="9" r="2.4" fill="#fff"/>',
  rock: '<path d="M4 17c-1-6 3-11 8-11s9 4 8 11z" fill="#8fa3a8" stroke="#173033" stroke-width="2.2" stroke-linejoin="round"/>',
  kelp: '<path d="M12 21C8 15 15 11 11 4" stroke="#173033" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M12 21C8 15 15 11 11 4" stroke="#43dd7a" stroke-width="2.6" fill="none" stroke-linecap="round"/>',
  frost: '<path d="M12 3v18M4 7.5l16 9M4 16.5l16-9" stroke="#173033" stroke-width="4" stroke-linecap="round"/><path d="M12 3v18M4 7.5l16 9M4 16.5l16-9" stroke="#bff3ff" stroke-width="2" stroke-linecap="round"/>',
  pearl: '<circle cx="12" cy="12" r="7.5" fill="#fff8e6" stroke="#173033" stroke-width="2.2"/><circle cx="9.5" cy="9.5" r="2" fill="#fff"/>',
  shore: '<path d="M2 17c4-3 7 1 10-1s6-3 10 0v5H2z" fill="#f3d58a" stroke="#173033" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="9" r="5" fill="#fff8e6" stroke="#173033" stroke-width="2"/>',
  shape: '<path d="M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7z" fill="#5ff6ff" stroke="#173033" stroke-width="2" stroke-linejoin="round"/><path d="M4 15l5 5M9 15l-5 5" stroke="#173033" stroke-width="2" stroke-linecap="round"/>',
  loop: '<path d="M12 12a2 2 0 0 1 4 0 5 5 0 0 1-10 0 8 8 0 0 1 16 0" stroke="#173033" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M12 12a2 2 0 0 1 4 0 5 5 0 0 1-10 0 8 8 0 0 1 16 0" stroke="#3aa8ff" stroke-width="2" fill="none" stroke-linecap="round"/>',
  chain: '<circle cx="5" cy="14" r="3.4" fill="#ff7eb0" stroke="#173033" stroke-width="2"/><circle cx="12" cy="9" r="3.4" fill="#ff7eb0" stroke="#173033" stroke-width="2"/><circle cx="19" cy="14" r="3.4" fill="#ff7eb0" stroke="#173033" stroke-width="2"/>',
  special: '<path d="M12 2.5l2.6 6.3 6.8.5-5.2 4.4 1.6 6.6L12 16.7l-5.8 3.6 1.6-6.6L2.6 9.3l6.8-.5z" fill="#ffd84d" stroke="#173033" stroke-width="2" stroke-linejoin="round"/>',
  color: '<circle cx="12" cy="12" r="7.5" fill="COL" stroke="#173033" stroke-width="2.2"/>',
};
const CROWN = '<svg viewBox="0 0 40 24" aria-hidden="true"><path d="M3 21L5 5l9 8 6-11 6 11 9-8 2 16z" fill="#ffd84d" stroke="#173033" stroke-width="2.6" stroke-linejoin="round"/></svg>';
function hexA(h, a) { return `rgba(${[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(',')},${a})`; }
function renderMap() {
  const box = $('#map-scroll');
  box.innerHTML = '';
  $('#m-stars').textContent = Save.totalStars();
  let curEl = null;
  const next = Save.nextLevel();
  C.WORLDS.forEach((w, wi) => {
    const sec = el('section', 'world');
    const unlockedW = Save.unlocked(wi * 10);
    const ws = Save.worldStars(wi), prog = ws / 30;
    const ban = el('div', 'w-banner');
    ban.style.setProperty('--wc', (PAPER[w.key] || PAPER.coral)[0]);
    ban.innerHTML = `<svg class="art" viewBox="0 0 340 140" preserveAspectRatio="xMidYMax slice" style="filter:saturate(${(0.2 + 0.8 * (unlockedW ? Math.max(0.15, prog) : 0)).toFixed(2)}) brightness(${unlockedW ? 1 : 0.6})">${BANNER_ART[wi](w.accent)}</svg>`;
    const txt = el('div', 'txt');
    txt.append(el('h3', null, w.name), el('p', null, w.blurb));
    ban.appendChild(txt);
    if (unlockedW) {
      const meta = el('div', 'w-meta');
      const bar = el('div', 'restore'); const fill = el('i'); fill.style.width = Math.round(prog * 100) + '%'; bar.appendChild(fill);
      meta.append(el('span', null, 'Restored'), bar, el('span', null, ws + ' / 30 ★'));
      ban.appendChild(meta);
    } else {
      ban.appendChild(el('div', 'w-lock', 'Finish ' + C.WORLDS[wi - 1].name + ' to dive here'));
    }
    if (Save.worldDone(wi)) {
      const g = C.GUARDIANS[w.guardian];
      const pc = Art.portrait(g, 70, { crown: true });
      pc.style.cssText += ';position:absolute;right:8px;top:6px';
      ban.appendChild(pc);
    }
    sec.appendChild(ban);
    const nodes = el('div', 'nodes w' + wi);
    const H = 10 * 82 + 30; nodes.style.setProperty('--h', H + 'px');
    const pap = PAPER[w.key] || PAPER.coral;
    nodes.style.background = `linear-gradient(180deg, ${hexA(pap[0], 0.55)}, ${hexA(pap[4], 0.55)})`;
    if (!unlockedW) nodes.classList.add('dim');
    const pts = [];
    for (let j = 0; j < 10; j++) pts.push([MAP_PATHS[wi](j), 40 + j * 82]);
    // scenery between the pebbles, on the open side of the trail
    let ss = 101 + wi * 977; const rnd = () => (ss = ss * 16807 % 2147483647) / 2147483647;
    for (let j = 0; j < 10; j++) {
      const x0 = pts[j][0], left = x0 > 50, art = MAP_PROPS[wi][Math.floor(rnd() * MAP_PROPS[wi].length)];
      const pr = el('span', 'prop'), sz = 40 + Math.round(rnd() * 22);
      pr.style.cssText = `left:${(left ? 6 + rnd() * 16 : 78 + rnd() * 14).toFixed(1)}%;top:${Math.round(40 + j * 82 + (rnd() - 0.5) * 40)}px;width:${sz}px;height:${sz}px;rotate:${Math.round((rnd() - 0.5) * 24)}deg`;
      pr.innerHTML = `<svg viewBox="0 0 60 60" aria-hidden="true">${art(w.accent)}</svg>`;
      nodes.appendChild(pr);
    }
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg'); svg.setAttribute('class', 'trail'); svg.setAttribute('viewBox', `0 0 100 ${H}`); svg.setAttribute('preserveAspectRatio', 'none');
    const pth = document.createElementNS(svgNS, 'path');
    pth.setAttribute('d', pts.map((p, i) => (i ? 'L' : 'M') + p[0] + ' ' + p[1]).join(' '));
    pth.setAttribute('fill', 'none'); pth.setAttribute('stroke', 'rgba(23,48,51,0.55)'); pth.setAttribute('stroke-width', '5'); pth.setAttribute('stroke-dasharray', '1 13'); pth.setAttribute('stroke-linecap', 'round'); pth.setAttribute('vector-effect', 'non-scaling-stroke');
    svg.appendChild(pth); nodes.appendChild(svg);
    for (let j = 0; j < 10; j++) {
      const i = wi * 10 + j, st = Save.data.stars[i] || 0, open = Save.unlocked(i);
      const ms = !!Save.data.mastery[i];
      const boss = j === 9, mk = levelMark(i);
      const b = el('button', 'node' + (boss ? ' boss' : '') + (st ? ' done' : '') + (ms ? ' mastered' : '') + (open ? '' : ' locked') + (i === next && open ? ' cur' : ''), String(i + 1));
      b.style.left = pts[j][0] + '%'; b.style.top = pts[j][1] + 'px';
      if (boss) { const g = C.GUARDIANS[w.guardian]; b.style.setProperty('--gc', g.color); b.insertAdjacentHTML('afterbegin', `<span class="crown">${CROWN}</span>`); }
      if (mk) { const m = el('span', 'mk'); m.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${MARK_SVG[mk[0]].replace('COL', mk[2] || '#fff')}</svg>`; b.appendChild(m); }
      b.setAttribute('aria-label', `Level ${i + 1}${boss ? `, ${C.GUARDIANS[w.guardian].name}` : mk ? `, ${mk[1]}` : ''}${st ? `, ${st} stars` : ''}${ms ? ', mastered' : ''}${open ? '' : ', locked'}`);
      if (st) { const s = el('span', 'st'); s.innerHTML = STAR.repeat(st); b.appendChild(s); }
      b.addEventListener('click', () => {
        if (!open) { Sound.deny(); b.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }], { duration: 260 }); return; }
        Sound.ui(); startLevel(i);
      });
      if (i === next && open) curEl = b;
      nodes.appendChild(b);
    }
    sec.appendChild(nodes);
    box.appendChild(sec);
  });
  if (curEl) requestAnimationFrame(() => { box.scrollTop = Math.max(0, curEl.offsetTop + curEl.parentElement.offsetTop - box.clientHeight / 2); nameWorld(); });
  else nameWorld();
  // one tap from anywhere on the map back into your next level
  const go = $('#map-go');
  if (Save.unlocked(next) && next < C.LEVEL_COUNT) {
    go.innerHTML = '';
    go.append(document.createTextNode('Play level ' + (next + 1)), el('small', null, C.WORLDS[Math.floor(next / 10)].name));
    go.onclick = () => { Sound.ui(); startLevel(next); };
    go.classList.remove('hidden');
  } else go.classList.add('hidden');
}
// the map's bar names whichever world fills the middle of the screen
function nameWorld() {
  const box = $('#map-scroll'), mid = box.scrollTop + box.clientHeight * 0.45;
  let name = 'Adventure';
  box.querySelectorAll('.world').forEach((sec, wi) => { if (sec.offsetTop <= mid) name = C.WORLDS[wi].name; });
  const h = $('#m-title'); if (h.textContent !== name) h.textContent = name;
}

/* ---------------- One Move puzzle select ---------------- */
// a little picture of a One Move board: today's puzzle at a glance
function miniBoard(P, size) {
  const world = [4, 3, 5][P.tier];
  C.setCast(world);
  const e = C.oneMoveEngine(P);
  return Art.iconCanvas(size, (ctx, s, dpr) => {
    const T = s / 7, rr = T * 0.22;
    ctx.fillStyle = '#0b3a46'; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(0, 0, s, s, T * 0.4); else ctx.rect(0, 0, s, s); ctx.fill();
    for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
      const x = e.grid[r][c], cx = (c + 0.5) * T, cy = (r + 0.5) * T;
      ctx.fillStyle = (r + c) % 2 ? 'rgba(130,225,220,0.07)' : 'rgba(130,225,220,0.13)';
      ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(c * T + 1, r * T + 1, T - 2, T - 2, rr); else ctx.rect(c * T + 1, r * T + 1, T - 2, T - 2); ctx.fill();
      if (!x) continue;
      if (x.k === 'rock') { const spr = Art.rock(Math.max(1, x.hp), Math.round(T * dpr)), w = spr.width / dpr; ctx.drawImage(spr, cx - w / 2, cy - w / 2, w, w); continue; }
      if (x.k === 'pearl') continue;
      Art.creature(ctx, cx, cy, T * 0.98, { col: x.col, sp: x.sp }, { dpr, t: 0.4, noSymbol: false });
      if (x.bub) Art.bubble(ctx, cx, cy, T, 0);
    }
  });
}
function renderDailyOne(box) {
  const k = C.localDateKey(), P = C.dailyOneMove(k), rec = Save.data.omd[k] || {}, played = rec.s != null;
  const sec = el('section', 'pz-tier pz-daily');
  const head = el('div', 'pzd-head'), tx = el('div');
  tx.append(el('span', 'pzd-kicker', 'Daily One Move #' + P.number), el('h3', null, `${dayName(k, true)}, ${dayName(k)}`), el('p', null, `${C.ONE_MOVE_TIERS[P.tier].name}. The same board for everyone today, and one swipe to read it.`));
  const mb = miniBoard(P, 116); mb.classList.add('pzd-board'); mb.setAttribute('role', 'img'); mb.setAttribute('aria-label', 'Today’s board');
  head.append(tx, mb); sec.appendChild(head);
  const acts = el('div', 'pzd-acts');
  if (!played) {
    acts.appendChild(btn('Play today’s board', 'btn-gold', () => new Session('onemove', { daily: true, date: k }).start()));
  } else {
    const pct = Math.min(100, Math.round(rec.s / P.par * 100));
    const res = el('div', 'pzd-res'); res.innerHTML = STAR.repeat(rec.st || 0);
    res.append(el('b', null, fmt(rec.s)), el('span', null, `${pct}% of the best tide`));
    sec.appendChild(res);
    const me = { mode: 'onemove', opt: { daily: true }, dateKey: k, reshow: () => renderPuzzles() };
    const r = { kind: 'omdaily', number: P.number, date: k, stars: rec.st || 0, score: rec.s, pct, par: P.par };
    if (!PORTAL) acts.appendChild(btn('Share and challenge', 'btn-gold', () => Challenge.can() ? Challenge.send(me, rec.s, r) : Share.result(r)));
    const two = el('div', 'two');
    two.append(btn('See the best tide', 'btn-glass', () => new Session('onemove', { daily: true, date: k, guided: true }).start()), btn('Practice', 'btn-glass', () => new Session('onemove', { daily: true, date: k }).start()));
    acts.appendChild(two);
  }
  sec.appendChild(acts);
  sec.appendChild(omdWeek(k, false));
  // the last six days stay open for practice
  const past = el('div', 'pzd-past'); past.appendChild(el('span', null, 'Earlier boards:'));
  const d = parseDay(k);
  for (let i = 0; i < 6; i++) {
    d.setDate(d.getDate() - 1);
    const pk = C.localDateKey(d), n = C.omdNumber(pk);
    if (n < 1) break;
    const o = Save.data.omd[pk], b = el('button', 'pz pzd-day' + (o && o.b != null ? ' done' : ''), '#' + n);
    b.setAttribute('aria-label', `Daily One Move ${n}, ${dayName(pk, true)}${o && o.b != null ? ', played' : ''}`);
    b.addEventListener('click', () => { Sound.ui(); new Session('onemove', { daily: true, date: pk }).start(); });
    past.appendChild(b);
  }
  if (past.children.length > 1) sec.appendChild(past);
  box.appendChild(sec);
}
function renderPuzzles() {
  const box = $('#pz-scroll'); box.innerHTML = '';
  $('#pz-stars').textContent = Save.omStars();
  renderDailyOne(box);
  C.ONE_MOVE_TIERS.forEach((tier, ti) => {
    const sec = el('section', 'pz-tier');
    const head = el('div', 'pz-head');
    let got = 0, n = 0;
    C.ONE_MOVE.forEach((p, i) => { if (p.tier === ti) { got += Save.data.oneMove.stars[i] || 0; n++; } });
    const tx = el('div'); tx.append(el('h3', null, tier.name), el('p', null, tier.blurb));
    head.append(tx, el('span', 'pz-count', `${got} / ${n * 3} ★`));
    sec.appendChild(head);
    const grid = el('div', 'pz-grid');
    C.ONE_MOVE.forEach((p, i) => {
      if (p.tier !== ti) return;
      const st = Save.data.oneMove.stars[i] || 0, open = Save.omOpen(i);
      const b = el('button', 'pz' + (st ? ' done' : '') + (open ? '' : ' locked'), String(i + 1));
      b.setAttribute('aria-label', `Puzzle ${i + 1}${st ? `, ${st} stars` : ''}${open ? '' : ', locked'}`);
      if (st) { const s = el('span', 'st'); s.innerHTML = STAR.repeat(st); b.appendChild(s); }
      b.addEventListener('click', () => {
        if (!open) { Sound.deny(); toast('Locked', 'Solve an earlier puzzle to open this one'); return; }
        Sound.ui(); new Session('onemove', { index: i }).start();
      });
      grid.appendChild(b);
    });
    sec.appendChild(grid);
    box.appendChild(sec);
  });
}

/* ---------------- HUD ---------------- */
const HUD = {
  setup(sess) {
    this.sess = sess;
    const g = $('#hud-goals'); g.innerHTML = '';
    g.classList.toggle('many', sess.mode === 'adventure' && sess.engine.goals.length >= 4);
    this.goalEls = [];
    const e = sess.engine;
    $('#hud-title').textContent = sess.title();
    $('#scorebar').classList.toggle('hidden', sess.mode === 'zen' || sess.mode === 'tutorial');
    $('#hud-score').classList.toggle('hidden', sess.mode === 'tutorial');
    $('#hud-moves').classList.toggle('hidden', sess.mode === 'tutorial');
    $('#hud-goals').classList.toggle('hidden', sess.mode === 'tutorial');
    $('#hud-bar').classList.toggle('hidden', sess.mode === 'tutorial');
    this.infoEl = null;
    $('#hud-score').textContent = fmt(e.score);
    if (sess.mode === 'tutorial') { /* no goals */ }
    else if (sess.mode === 'adventure') {
      e.goals.forEach(goal => {
        const chip = el('div', 'goal');
        chip.appendChild(Art.goalIcon(goal, 32));
        const cnt = el('span', 'cnt'); const ok = el('span', 'ok', '✓');
        chip.append(cnt, ok); g.appendChild(chip);
        this.goalEls.push({ chip, cnt, goal });
      });
      const sb = $('#scorebar'); sb.querySelectorAll('.tk').forEach(x => x.remove());
      [[0.12, 'g'], [0.6, 's2'], [0.88, 's3']].forEach(([p, k]) => { const t = el('i', 'tk'); t.dataset.k = k; t.style.left = (p * 100) + '%'; t.innerHTML = STAR; sb.appendChild(t); });
    } else if (sess.mode === 'onemove') {
      const P = sess.P, sb = $('#scorebar'); sb.querySelectorAll('.tk').forEach(x => x.remove());
      P.stars.forEach((v, k) => { const t = el('i', 'tk'); t.dataset.k = 'o' + k; t.dataset.v = v; t.style.left = Math.min(97, v / P.par * 100) + '%'; t.innerHTML = STAR; sb.appendChild(t); });
      const chip = el('div', 'goal'); chip.appendChild(Art.goalIcon({ t: 'score' }, 28));
      chip.appendChild(el('span', 'cnt', 'Par ' + fmt(P.par))); g.appendChild(chip);
    } else {
      $('#scorebar').querySelectorAll('.tk').forEach(x => x.remove());
      const chip = el('div', 'goal'); chip.appendChild(Art.goalIcon({ t: 'score' }, 28));
      const cnt = el('span', 'cnt'); chip.appendChild(cnt); g.appendChild(chip);
      this.infoEl = cnt;
    }
    this.shownScore = 0; this.targetScore = e.score;
    this.update(e.score, e.goals.map(x => x.have), true);
    this.moves(e.movesLeft);
    this.compass(e.gravity);
    this.surgeReady = e.surgeReady();
    this.surge(e.surgeCharge, true);
  },
  surge(charge, instant) {
    const e = this.sess && this.sess.engine, b = $('#btn-surge'), wasHidden = b.classList.contains('hidden');
    if (!e || !e.surgeOn) { b.classList.add('hidden'); if (!wasHidden) this.fitTip(); return; }
    b.classList.remove('hidden');
    if (wasHidden) this.fitTip();   // the button takes width from the tip
    const p = Math.min(1, charge / e.surgeNeed), ready = p >= 1;
    b.style.setProperty('--p', p.toFixed(3));
    b.classList.toggle('ready', ready);
    b.setAttribute('aria-label', ready ? 'Tide Surge ready. Press S or tap, then pick a side.' : `Tide Surge charging, ${Math.round(p * 100)} percent`);
    if (ready && !this.surgeReady && !instant) {
      Sound.surgeReady(); Haptic.tap([10, 30, 10]);
      b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
      if (!Save.data.tips.surge) { Save.data.tips.surge = 1; Save.save(); toast('Tide Surge ready', 'Tap it, then a side. Free!', specialIcon('surge', 36)); }
      Speak.say('Tide Surge ready.');
    }
    this.surgeReady = ready;
  },
  armed(on) { $('#btn-surge').classList.toggle('armed', !!on); },
  update(score, haves, instant) {
    this.targetScore = score;
    if (instant) this.shownScore = score;
    const s = this.sess;
    if (s.mode === 'adventure') {
      haves.forEach((have, i) => {
        const o = this.goalEls[i]; if (!o) return;
        const left = Math.max(0, o.goal.n - have);
        const txt = o.goal.t === 'score' ? fmt(left) : o.goal.t === 'chain' ? (left ? String(o.goal.n) : '0') : String(left);
        if (o.cnt.textContent !== txt && !instant) { o.chip.classList.remove('bump'); void o.chip.offsetWidth; o.chip.classList.add('bump'); }
        o.cnt.textContent = txt;
        // one goal of several just finished: a pop, a chime and a word, so it lands before the level ends
        const justDone = left === 0 && !instant && !o.chip.classList.contains('done') && this.goalEls.length > 1;
        o.chip.classList.toggle('done', left === 0);
        if (justDone && haves.some((h, j) => this.goalEls[j] && h < this.goalEls[j].goal.n)) {
          o.chip.classList.remove('got'); void o.chip.offsetWidth; o.chip.classList.add('got');
          Sound.star(1); Haptic.tap(18);
          Speak.say(goalText(o.goal) + ': done');
        }
      });
    } else if (this.infoEl && s.infoText) {
      this.infoEl.textContent = s.infoText();
    }
  },
  tick() {
    if (this.shownScore !== this.targetScore) {
      const d = this.targetScore - this.shownScore;
      this.shownScore += Math.abs(d) < 2 ? d : d * 0.18;
      $('#hud-score').textContent = fmt(this.shownScore);
      this.bar();
    }
  },
  bar() {
    const s = this.sess, fill = $('#scorebar .fill');
    if (!s) return;
    if (s.mode === 'adventure') {
      const [s2, s3] = s.level.stars, v = this.shownScore;
      const p = v <= s2 ? 0.6 * v / s2 : v <= s3 ? 0.6 + 0.28 * (v - s2) / (s3 - s2) : 0.88 + 0.12 * Math.min(1, (v - s3) / (s3 * 0.25));
      fill.style.width = (p * 100) + '%';
      $('#scorebar').querySelectorAll('.tk').forEach(t => {
        const lit = t.dataset.k === 'g' ? s.engine.complete() : this.shownScore >= (t.dataset.k === 's2' ? s2 : s3);
        t.classList.toggle('lit', lit);
      });
    } else if (s.mode === 'onemove') {
      fill.style.width = Math.min(100, this.shownScore / s.P.par * 100) + '%';
      $('#scorebar').querySelectorAll('.tk').forEach(t => t.classList.toggle('lit', this.shownScore >= +t.dataset.v));
    } else if (s.mode === 'endless') {
      fill.style.width = ((this.shownScore % C.ENDLESS.depthEvery) / C.ENDLESS.depthEvery * 100) + '%';
    } else if (s.opt && s.opt.challenge) {
      fill.style.width = Math.min(100, this.shownScore / Math.max(1, s.opt.challenge.p) * 100) + '%';
    } else if (s.mode === 'daily' || s.mode === 'weekly') {
      fill.style.width = Math.min(100, this.shownScore / Math.max(4000, s.best || 0) * 100) + '%';
    }
  },
  moves(n) {
    const m = $('#hud-moves');
    m.classList.toggle('inf', n === Infinity);
    // the music leans in for the last three moves
    if (UI.cur === 'game' && App.cur && App.cur.mode !== 'onemove') Sound.setEnergy(n !== Infinity && n <= 3 && n > 0 ? 2 : 1);
    m.querySelector('b').textContent = n === Infinity ? '∞' : String(Math.max(0, n));
    m.querySelector('small').textContent = n === 1 ? 'move' : 'moves';
    m.classList.toggle('low', n !== Infinity && n <= 5 && n > 0);
  },
  plus(n) {
    const m = $('#hud-moves'), b = el('span', 'plus', '+' + n);
    m.appendChild(b); setTimeout(() => b.remove(), 1300);
  },
  compass(dir) {
    const rot = { up: 0, right: 90, down: 180, left: 270 }[dir];
    $('#compass-arrow').style.transform = `rotate(${rot}deg)`;
  },
  tip(html) { $('#tip').innerHTML = html; this.fitTip(); },
  // in portrait the tide footer keeps one height, so the board never shifts under a finger when the tip changes;
  // a tip too long for its three lines gets smaller type instead
  fitTip() {
    const t = $('#tip'), foot = t.parentElement;
    t.style.fontSize = '';
    if (!foot || !foot.clientHeight || matchMedia('(min-aspect-ratio: 4/3)').matches) return;
    const room = foot.clientHeight - 8;
    for (let fs = 15; fs >= 12 && t.offsetHeight > room; fs--) t.style.fontSize = fs + 'px';
  },
};
let annTimer = 0;
function announce(text, sub, color) {
  const a = $('#announce');
  a.innerHTML = '';
  a.style.setProperty('--ac', color || '#ffd84d');
  a.append(el('span', null, text));
  if (sub) a.append(el('small', null, sub));
  clearTimeout(annTimer);
  annTimer = setTimeout(() => { a.innerHTML = ''; }, 1250);
}

/* ---------------- tips ---------------- */
const TIPS = [
  'Last swipe direction = <b>tide</b>',
  'Drag <b>past the end</b> to aim',
  '<b>Corners</b> link too',
  'Link <b>4</b> for a Ripple, <b>5</b> Pulse, <b>6</b> Prism, <b>8</b> Leviathan',
  'Link a power to <b>fire</b> it',
  'Two powers, one swipe = <b>combo</b>',
];
const LEVEL_TIPS = {
  0: '<b>Gold glow</b> = chain reaction',
  1: 'Link 4 for a <b>Ripple</b>, then link it to fire',
  2: 'Link 5 for a <b>Pulse</b>',
  3: 'Drag <b>past the end</b> to aim',
  4: 'Two powers, one swipe = <b>combo</b>',
  5: 'Link 6 for a <b>Prism</b>',
  6: 'Close a loop for a <b>Whirlpool</b>',
  8: 'Meter full? Tap <b>≋</b>, then pick a side',
  13: 'Drag back into your first Bloomling to close a <b>Whirlpool</b>',
  23: '<b>Kelp</b>: cut some every move, or it grows',
  41: 'A pearl resting on a <b>gap</b> drops right through',
  42: 'Aim the tide at the <b>sand</b> to wash pearls up',
};
// animated coach cards shown the first time a level needs a new idea
// Play opens level 1 straight away and the lesson is optional, so a player's first board of any kind shows the
// basics the lesson would have taught: linking 3, the tide following the last swipe, and corners. Anyone who
// took the lesson, or saw these on an earlier version (which showed the corner card alone), has coach_diagonal.
function basicCards() { return Save.data.tips.coach_diagonal ? [] : ['chain', 'tide', 'diagonal']; }
const LEVEL_COACH = { 1: ['ripple', 'fire'], 2: ['pulse'], 3: ['aim'], 4: ['combo'], 5: ['prism'], 6: ['loop'], 8: ['surge'] };
const SP_SHORT = { ripple: 'Link it to fire a whole line', pulse: 'Link it to burst everything nearby', prism: 'Joins any colour and clears it all', lev: 'Link it to clear a huge area', star: 'Link it to clear both diagonals' };
const OBSTACLE_TIPS = {
  bubble: '<b>Bubble</b>: match beside it to pop',
  rock: '<b>Rock</b>: match beside it or blast it',
  pearl: '<b>Pearl</b>: tide it to an edge',
  shore: '<b>Pearl</b>: tide it onto the <b>sand</b>',
  kelp: '<b>Kelp</b>: cut some every move, or it grows',
};
const SHORE_ARROW = { left: '←', right: '→', up: '↑', down: '↓' };

/* ---------------- sessions ---------------- */
class Session {
  constructor(mode, opt) { this.mode = mode; this.opt = opt || {}; this.over = false; this.found = []; }
  title() {
    if (this.mode === 'adventure') return `Level ${this.level.number} in ${C.WORLDS[this.level.world].name}`;
    if (this.mode === 'endless') return `Endless, depth ${this.depth}`;
    if (this.mode === 'daily') return 'Daily Tide for ' + dayName(this.dateKey);
    if (this.mode === 'weekly') return 'Weekly Twist: ' + this.twist.name;
    if (this.mode === 'onemove') return this.opt.daily ? `Daily One Move #${this.puzzle}` : `One Move, puzzle ${this.puzzle}`;
    return 'Zen';
  }
  infoText() {
    const c = this.opt.challenge;
    if (c) return 'Beat ' + fmt(c.p);
    if (this.mode === 'endless') return 'Best ' + fmt(Math.max(Save.data.endlessBest, this.engine.score));
    if (this.mode === 'daily' || this.mode === 'weekly') return 'Best ' + fmt(Math.max(this.best || 0, this.engine.score));
    return fmt(this.engine.movesUsed) + ' moves';
  }
  start() {
    let e, world;
    const seed = (Date.now() ^ (Math.random() * 1e9)) >>> 0;
    if (this.mode === 'adventure') {
      this.level = C.buildLevel(this.opt.index);
      e = C.engineFor(this.level);
      world = C.WORLDS[this.level.world];
      C.setCast(this.level.world, this.level.index);
    } else if (this.mode === 'endless') {
      this.seed = this.opt.seed != null ? this.opt.seed >>> 0 : seed;
      e = new TideEngine({ seed: this.seed, palette: C.ENDLESS.palette, moves: C.ENDLESS.moves, earn: true, richStart: true, surge: true });
      this.depth = 1; world = C.WORLDS[0]; C.setCast(0);
    } else if (this.mode === 'weekly') {
      this.weekKey = this.opt.week || C.weekKey(C.localDateKey());
      const cfg = C.weeklyConfig(this.weekKey);
      this.twist = cfg.twist;
      e = C.weeklyEngine(cfg);
      this.best = Save.data.weekly[this.weekKey] || 0;
      world = C.WORLDS[cfg.twist.world]; C.setCast(cfg.twist.world);
    } else if (this.mode === 'daily') {
      this.dateKey = this.opt.date || C.localDateKey();
      const cfg = C.dailyConfig(this.dateKey);
      e = new TideEngine({ seed: cfg.seed, palette: cfg.palette, layout: cfg.layout, moves: cfg.moves, richStart: true, surge: true });
      this.best = Save.data.daily[this.dateKey] || 0;
      world = C.WORLDS[4]; C.setCast(4);
    } else if (this.mode === 'onemove') {
      if (this.opt.daily) {
        this.P = C.dailyOneMove(this.opt.date || C.localDateKey()); this.dateKey = this.P.date; this.puzzle = this.P.number;
        // the first try on the day itself is the one that counts; later tries, and other days, are practice
        this.official = this.dateKey === C.localDateKey() && !Save.omdToday(this.dateKey) && !this.opt.guided;
      } else { this.puzzle = this.opt.index + 1; this.P = C.ONE_MOVE[this.opt.index]; }
      e = C.oneMoveEngine(this.P);
      world = C.WORLDS[[4, 3, 5][this.P.tier]]; C.setCast([4, 3, 5][this.P.tier]);
    } else {
      e = new TideEngine({ seed, palette: [0, 1, 2, 3, 4], avoidP: 0.7, richStart: true, surge: true });
      world = C.WORLDS[1]; C.setCast(1);
    }
    this.engine = e; this.world = world;
    this.reefBefore = Life.points();
    this.stats = { chain: 0, cascade: 0, specials: 0, loops: 0 };
    this.bestMove = null;
    // a friend's challenge on a level this player hasn't reached yet is played for fun: it never banks stars or opens levels
    this.banks = !(this.opt.challenge && this.mode === 'adventure' && !Save.unlocked(this.opt.index));
    this.moveLog = '';   // Daily Tide: one character per move, for the shareable grid
    Coach.cancel();
    if (!Save.data.tutorial) { Save.data.tutorial = true; Save.save(); }
    backdrop.seaSkip = this.mode === 'adventure';
    backdrop.setWorld(world, this.mode === 'adventure' ? this.level : null);
    view.waterKey = world.key;
    view.raresOn = !this.opt.guided;
    document.documentElement.style.setProperty('--accent', world.accent);
    const studyingDaily = this.mode === 'onemove' && this.opt.daily;
    Sound.setMood(studyingDaily ? 'study' : this.mode === 'zen' ? 'zen' : 'game');
    Sound.setWorld(C.WORLDS.indexOf(world)); Sound.setEnergy(1);
    view.guide = null; view.blocked = false;
    view.trail = TRAILS.find(t => t.id === Save.data.trail) || null;
    UI.show('game');
    view.resize();
    view.load(e, true);
    view.noPreview = this.mode === 'onemove';
    if (this.mode === 'onemove' && this.opt.guided) view.guide = { path: this.P.sol.path, dir: this.P.sol.dir };
    HUD.setup(this);
    this.tipText = this.opt.challenge ? `Beat ${esc(Challenge.who(this.opt.challenge))}: <b>${fmt(this.opt.challenge.p)}</b>`
      : this.mode === 'weekly' ? this.twist.rule
      : this.mode === 'endless' ? 'Big moves earn <b>extra moves</b>' : this.mode === 'zen' ? 'No limits. Just the tide.' : this.mode === 'daily' ? 'Same board for everyone today, <b>20 moves</b>'
      : this.mode === 'onemove' ? (this.opt.guided ? '<b>Follow the dots</b>' : this.opt.daily ? (this.official ? 'One swipe. <b>This one counts.</b>' : 'Practice: one swipe, <b>read the board</b>') : 'One swipe. <b>Read the board.</b>') : TIPS[0];
    HUD.tip(this.tipText);
    $('#tut').classList.add('hidden');
    App.cur = this;
    App.idleSince = performance.now();
    this.t0 = performance.now();
    if (this.mode === 'adventure') { Telemetry.track('level_start', { n: this.level.number }); this.intro(); }
    else if (this.mode === 'onemove') { Telemetry.track('onemove_start', { n: this.puzzle, guided: !!this.opt.guided, daily: !!this.opt.daily, official: !!this.official }); this.introPuzzle(); }
    else if (this.mode === 'weekly') { Telemetry.track('mode_start', { mode: 'weekly', twist: this.twist.key }); this.introWeekly(); }
    else {
      Telemetry.track('mode_start', { mode: this.mode });
      const cards = basicCards().concat(e.surgeOn ? ['surge'] : []);
      setTimeout(() => { if (App.cur === this && !this.over) Coach.show(cards); }, 500);
    }
    if (App.lastInput === 'key') setTimeout(() => view.wrap.focus({ preventScroll: true }), 50);
  }
  introWeekly() {
    const T = this.twist, bn = $('#banner');
    bn.className = 'banner panel'; bn.innerHTML = '';
    bn.append(el('div', 'lv', 'Weekly Twist'), el('h3', null, T.name));
    const note = el('div', 'note'); note.innerHTML = T.rule; bn.appendChild(note);
    bn.appendChild(el('div', 'note', `${C.WEEKLY_MOVES} moves. Same board for everyone this week.`));
    void bn.offsetWidth; bn.classList.add('show', 'long');
    Speak.say(`Weekly Twist, ${T.name}. ${T.plain} ${C.WEEKLY_MOVES} moves.`);
    const cards = basicCards().concat(this.engine.surgeOn && !Save.data.tips.coach_surge ? ['surge'] : []);
    if (cards.length) setTimeout(() => { if (App.cur === this && !this.over) Coach.show(cards); }, 3600);
  }
  introPuzzle() {
    const P = this.P, bn = $('#banner');
    bn.className = 'banner panel'; bn.innerHTML = '';
    if (P.daily) {
      bn.append(el('div', 'lv', `${dayName(P.date, true)}, ${C.ONE_MOVE_TIERS[P.tier].name}`), el('h3', null, 'Daily One Move #' + P.number));
      if (this.opt.challenge) bn.appendChild(el('div', 'note', `Beat ${Challenge.who(this.opt.challenge)}: ${fmt(this.opt.challenge.p)}`));
      bn.appendChild(el('div', 'note', this.opt.guided ? 'Watch the best tide of the day.' : this.official ? 'Everyone has this board today. Your first swipe is your score.' : 'Practice round. Your score for the day stays as it is.'));
      void bn.offsetWidth; bn.classList.add('show', 'long');
      Speak.say(`Daily One Move number ${P.number}. ${this.official ? 'Your first swipe counts.' : 'Practice.'} Par ${fmt(P.par)}.`);
      return;
    }
    bn.append(el('div', 'lv', C.ONE_MOVE_TIERS[P.tier].name), el('h3', null, 'Puzzle ' + this.puzzle));
    const gl = el('div', 'goal-list'); const chip = el('div', 'goal');
    chip.append(Art.goalIcon({ t: 'score' }, 30), el('span', null, 'Par ' + fmt(P.par))); gl.appendChild(chip);
    bn.append(gl, el('div', 'note', this.opt.guided ? 'Watch the best tide, then try it yourself.' : 'You get one swipe. Make it count.'));
    void bn.offsetWidth; bn.classList.add('show');
    Speak.say(`Puzzle ${this.puzzle}. Par ${fmt(P.par)}. One swipe.`);
  }
  intro() {
    const L = this.level, w = C.WORLDS[L.world];
    const bn = $('#banner');
    bn.className = 'banner panel'; bn.innerHTML = '';
    bn.append(el('div', 'lv', w.name), el('h3', null, 'Level ' + L.number));
    const gl = el('div', 'goal-list');
    L.goals.forEach(g => { const chip = el('div', 'goal'); chip.append(Art.goalIcon(g, 30), el('span', null, goalText(g))); gl.appendChild(chip); });
    bn.appendChild(gl);
    const firstOfWorld = L.index % 10 === 0 && L.index > 0;
    if (firstOfWorld) bn.appendChild(el('div', 'note', w.blurb));
    if (L.boss) {
      const G = C.GUARDIANS[L.world], note = el('div', 'note guardian');
      note.append(Art.portrait(G, 44), el('span', null, `Guardian tide: ${G.name} is waiting at the heart of this reef.`));
      bn.appendChild(note);
    } else if (L.twist) bn.appendChild(el('div', 'note', L.twist));
    if (this.opt.challenge) bn.appendChild(el('div', 'note', `Beat ${Challenge.who(this.opt.challenge)}: ${fmt(this.opt.challenge.p)}`));
    else if (this.banks && L.index > 0) bn.appendChild(masteryChip(C.masteryFor(L), !!Save.data.mastery[L.index], false));
    void bn.offsetWidth;
    bn.classList.add('show'); if (firstOfWorld || L.boss || L.twist) bn.classList.add('long');
    for (const b of L.palette.map(c => C.BLOOMLINGS[c]).filter(b => !Save.data.seen.includes(b.key))) {
      Save.data.seen.push(b.key);
      setTimeout(() => toast('New friend', `${b.name} the ${b.kind} joins the reef`, Art.portrait(b, 40)), 900);
    }
    Save.save();
    const basics = basicCards();
    // a player who skipped the lesson keeps the one rule that matters most under the board on level 1
    if (!this.opt.challenge) this.tipText = (L.index === 0 && basics.length ? TIPS[0] : LEVEL_TIPS[L.index]) || (firstOfWorld ? w.blurb : TIPS[0]);
    HUD.tip(this.tipText);
    const cards = basics.concat(LEVEL_COACH[L.index] || []);
    if (cards.length) setTimeout(() => { if (App.cur === this && !this.over) Coach.show(cards); }, firstOfWorld ? 3500 : 1900);
    Speak.say(`Level ${L.number}, ${w.name}. ${L.goals.map(goalText).join('. ')}. ${L.moves} moves.`);
  }
  onMove(path, dir) {
    if (this.over) return;
    const pre = this.engine.clone();
    const res = this.engine.play(path, dir);
    if (!res) return;
    if (this.mode === 'onemove' && this.opt.daily) Sound.setMood('game');
    this.consider(pre, { path: path.map(p => p.slice()), dir }, res);
    App.idleSince = performance.now();
    HUD.moves(this.engine.movesLeft);
    HUD.compass(dir);
    this.found = this.found || [];
    view.play(res.steps, () => { if (App.cur === this) this.afterMove(res); });
  }
  onStep(s) { if (s.total != null) HUD.update(s.total, s.goals || []); if (s.surge != null) HUD.surge(s.surge); }
  // Tide Surge: arm it, pick a side, send the wave. Costs no move.
  toggleSurge() {
    const e = this.engine;
    if (this.over || !e.surgeOn || view.locked || view.blocked || view.dragging) return;
    if (!e.surgeReady()) {
      HUD.tip(`Surge charging: <b>${e.surgeCharge}/${e.surgeNeed}</b>`);
      Speak.say(`Tide Surge ${Math.round(e.surgeCharge / e.surgeNeed * 100)} percent charged.`);
      return;
    }
    if (view.surgeArmed) return this.cancelSurge();
    view.surgeArmed = true; view.surgeSide = null; view.hint = null;
    HUD.armed(true); Sound.ui();
    HUD.tip('<b>Tap a side</b>, or tap ≋ to cancel');
    Speak.say('Pick a side with the arrow keys, then Enter. Escape cancels.');
  }
  cancelSurge() { view.surgeArmed = false; view.surgeSide = null; HUD.armed(false); HUD.tip(this.tipText || TIPS[0]); }
  onSurge(side) {
    const e = this.engine;
    if (this.over || !e.surgeReady() || view.locked) return;
    view.surgeArmed = false; view.surgeSide = null; HUD.armed(false);
    const pre = e.clone();
    const res = e.surge(side);
    if (!res) return;
    this.consider(pre, { side }, res);
    App.idleSince = performance.now();
    Telemetry.track('surge', { side, mode: this.mode, n: this.level ? this.level.number : undefined });
    HUD.compass(side); HUD.surge(e.surgeCharge, true);
    if (discover('surge')) this.found.push('surge');
    unlock('surge');
    HUD.tip(this.tipText || TIPS[0]);
    view.play(res.steps, () => { if (App.cur === this) this.afterMove(res); });
  }
  // keeps the best move of the game (deepest chain reaction, then most points) so it can be watched again or shared as a clip
  consider(pre, how, res) {
    if (this.mode === 'onemove') return;
    const score = res.cascades * 1e6 + res.gained;
    if (res.cascades < 2 && res.gained < 600) return;
    if (this.bestMove && this.bestMove.score >= score) return;
    this.bestMove = Object.assign({ pre, cascades: res.cascades, gained: res.gained, score }, how);
  }
  // shows the results card again, e.g. after a replay; each results card sets this
  reshow() { if (this.show) this.show(); }
  afterMove(res) {
    const e = this.engine;
    Life.fromMove(res);
    Quests.fromMove(res);
    Spectacle.end(res);
    if (res.loop) this.stats.loops++;
    this.stats.chain = Math.max(this.stats.chain, res.n);
    this.stats.cascade = Math.max(this.stats.cascade, res.cascades);
    this.stats.specials += res.triggered.length;
    if (this.mode === 'daily') this.moveLog += res.surge ? 's' : String(gridTier(res.cascades));
    HUD.update(e.score, e.goals.map(g => g.have));
    for (const sp of res.created) { const k = SP_KEY[sp]; if (discover(k)) this.found.push(k); unlock(k); }
    if (res.combo && discover(res.combo)) this.found.push(res.combo);
    if (res.loop) { if (discover('whirlpool')) this.found.push('whirlpool'); unlock('whirlpool'); }
    HUD.surge(e.surgeCharge);
    if (res.legendary) unlock('legend');
    if (res.cascades >= 4) unlock('casc4');
    if (res.cascades >= 6) unlock('casc6');
    if (res.n >= 10) unlock('long10');
    if (res.shuffled) { toast('No moves left', 'The tide reshuffled the board'); Telemetry.track('reshuffle'); }
    Speak.say(moveSummary(this, res));
    if (this.mode === 'onemove') return this.oneMoveEnd(res);
    if (this.mode === 'endless') {
      if (res.bonusMoves) { HUD.moves(e.movesLeft); HUD.plus(res.bonusMoves); Sound.star(1); }
      const d = C.endlessTune(e);
      if (d > this.depth) {
        this.depth = d;
        const w = C.WORLDS[Math.min(6, d - 1)];
        backdrop.setWorld(w); view.waterKey = w.key;
        $('#hud-title').textContent = this.title();
        setTimeout(() => announce('Depth ' + d, w.name, w.glow), 400);
        if (d >= 5) unlock('deep5');
        if (d === 2) toast('Deeper water', 'Reef rocks start drifting in');
        if (d === 4) toast('Deeper water', 'Coro the Shell Bloomling joins the dive');
      }
      if (e.score >= 10000) unlock('e10k');
      HUD.update(e.score, []);
      if (e.movesLeft <= 0) return this.endlessEnd();
    }
    if (this.mode === 'zen') { Save.data.zenMoves = (Save.data.zenMoves || 0) + 1; if (Save.data.zenMoves >= 50) unlock('zen'); HUD.update(e.score, []); Save.save(); }
    if (this.mode === 'daily') { HUD.update(e.score, []); if (e.movesLeft <= 0) return this.dailyEnd(); }
    if (this.mode === 'weekly') { HUD.update(e.score, []); if (e.movesLeft <= 0) return this.weeklyEnd(); }
    if (this.mode === 'adventure') {
      if (e.complete()) return this.win();
      if (e.failed()) return this.lose();
    }
  }
  win() {
    this.over = true;
    const e = this.engine, L = this.level;
    this.spare = e.movesLeft;   // for the 'moves to spare' mastery, before the Bloom Rush spends them
    // bank the clear now: leaving during the Bloom Rush finale must never cost the level
    this.prev = { stars: Save.data.stars[L.index] || 0, best: Save.data.best[L.index] || 0, wasDone: Save.worldDone(L.world) };
    this.won = true; this.winShown = false;
    this.bank();
    Telemetry.track('level_win', { n: L.number, used: e.movesUsed, left: e.movesLeft, sec: Math.round((performance.now() - this.t0) / 1000) });
    view.blocked = true;
    announce('Level complete!', e.movesLeft > 0 ? 'Bloom Rush! Tap to speed up' : '', '#8dffb8');
    Sound.win(); Haptic.tap([30, 50, 30]);
    setTimeout(() => {
      if (App.cur !== this) return;
      if (e.movesLeft > 0) {
        const res = e.bloomRush();
        HUD.moves(0);
        view.play(res.steps, () => setTimeout(() => { if (App.cur === this) this.showWin(); }, 300));
      } else this.showWin();
    }, 650);
  }
  // stars and best for the score so far; called at the win and again after the Bloom Rush adds to it
  bank() {
    const e = this.engine, L = this.level, i = L.index;
    const stars = 1 + (e.score >= L.stars[0] ? 1 : 0) + (e.score >= L.stars[1] ? 1 : 0);
    if (!this.banks) return stars;
    Save.data.stars[i] = Math.max(Save.data.stars[i] || 0, stars);
    Save.data.best[i] = Math.max(Save.data.best[i] || 0, e.score);
    Save.save();
    return stars;
  }
  // trophies for a clear; quietly, if the player left before the results card
  settleWin() {
    if (!this.won || this.settled) return null;
    this.settled = true;
    const L = this.level, stars = this.bank(), M = C.masteryFor(L);
    if (!this.banks) return { stars, worldNow: false, M, mastered: false, fresh: false };
    if (L.index === 0) unlock('first');
    if (stars === 3) unlock('perfect');
    if (!this.opt.challenge) { Save.data.run = (Save.data.run || 0) + 1; this.runRecord = Save.data.run >= 3 && Save.data.run > (Save.data.runBest || 0); Save.data.runBest = Math.max(Save.data.runBest || 0, Save.data.run); Save.save(); }
    const worldNow = !this.prev.wasDone && Save.worldDone(L.world);
    if (worldNow) unlock('w' + L.world);
    checkStarAch();
    const mastered = !this.continued && C.masteryMet(M, this.stats, this.spare != null ? this.spare : this.engine.movesLeft, this.engine.score);
    const fresh = mastered && !Save.data.mastery[L.index];
    if (mastered) {
      Save.data.mastery[L.index] = 1; Save.save();
      const n = Save.masteryCount();
      if (n >= 10) unlock('master10');
      if (n >= C.LEVEL_COUNT) unlock('master70');
    }
    return { stars, worldNow, M, mastered, fresh };
  }
  showWin() {
    const e = this.engine, L = this.level, i = L.index;
    HUD.update(e.score, e.goals.map(g => g.have));
    this.winShown = true;
    const { stars, worldNow, M, mastered, fresh } = this.settleWin();
    Telemetry.track('level_result', { n: L.number, stars, score: e.score, mastery: mastered });
    if (fresh) setTimeout(() => toast('Mastery earned', M.text, masteryIcon(34)), 900);
    const prevBest = this.prev.best;
    const show = this.show = () => Modal.open(card => {
      card.append(el('p', null, C.WORLDS[L.world].name), el('h2', null, 'Level ' + L.number + ' complete!'));
      if (this.opt.challenge) challengeResult(card, this, e.score, true);
      const st = el('div', 'big-stars'); st.innerHTML = STAR.repeat(3); card.appendChild(st);
      const sc = el('div', 'score-big', '0'); card.appendChild(sc);
      if (this.banks) card.appendChild(el('p', null, e.score > prevBest && prevBest ? 'New best!' : 'Best ' + fmt(Math.max(prevBest, e.score))));
      // how far off the next star is, while this run is the player's best so far
      const kept = Save.data.stars[i] || 0, chase = this.banks && !this.opt.challenge && stars < 3 && kept === stars;
      if (chase) {
        const need = Math.max(1, L.stars[stars - 1] - e.score);
        const nudge = el('p', 'chase'); nudge.innerHTML = `<b>${fmt(need)}</b> more points for ${stars + 1} stars`; card.appendChild(nudge);
      }
      if (this.banks) card.appendChild(masteryChip(M, mastered, fresh));
      if (this.continued) card.appendChild(el('p', 'small-note', 'Cleared with 3 extra moves. Mastery waits for a clear without them.'));
      const inRow = this.opt.challenge ? 0 : Save.data.run || 0;
      if (inRow >= 2) {
        const sk = el('div', 'streak' + ([3, 5, 10, 20, 30, 50, 70].includes(inRow) ? ' big' : ''));
        sk.innerHTML = `<b>${inRow}</b> levels in a row` + (this.runRecord ? ' <span>Best yet!</span>' : '');
        card.appendChild(sk);
      }
      if (this.found.length) card.appendChild(el('div', 'found', 'Discovered: ' + this.found.map(k => C.SPECIALS.find(s => s.key === k).name).join(', ')));
      if (this.banks) reefRow(card, this.reefBefore);
      bestMoveRow(card, this);
      const acts = el('div', 'acts');
      const two = el('div', 'two');
      if (this.opt.challenge) {
        if (Challenge.can()) acts.appendChild(btn('Challenge back', 'btn-gold', () => Challenge.send(this, e.score)));
        two.append(btn('Try again', 'btn-glass', () => this.again()), btn('Home', 'btn-glass', () => { Modal.close(); UI.show('title'); }));
        acts.appendChild(two);
      } else {
        const hasNext = i + 1 < C.LEVEL_COUNT;
        if (hasNext) { const nb = btn('Next level', 'btn-gold has-sub', () => { Modal.close(); startLevel(i + 1); }); nb.appendChild(el('small', null, 'Level ' + (i + 2) + (Math.floor((i + 1) / 10) !== L.world ? ' in ' + C.WORLDS[Math.floor((i + 1) / 10)].name : ''))); acts.appendChild(nb); }
        const pa = btn('Play again', 'btn-glass' + (chase && stars === 2 ? ' has-sub' : ''), () => { Modal.close(); startLevel(i); });
        if (chase && stars === 2) pa.appendChild(el('small', null, 'Go for 3 stars'));
        two.append(pa, btn('World map', 'btn-glass', () => { Modal.close(); UI.show('map'); }));
        acts.appendChild(two);
        // the peek at the next level rides with the pinned buttons, so it is never hidden behind them
        if (hasNext) { const up = upNext(i + 1); if (up) acts.insertBefore(up, acts.firstChild); }
        acts.classList.add('stick');   // Next level stays in reach on a short screen, however long the card
        if (Challenge.can()) acts.appendChild(btn('Challenge a friend', 'btn-glass', () => Challenge.send(this, e.score)));
      }
      card.appendChild(acts);
      // stars + score count-up
      const svgs = st.querySelectorAll('svg');
      for (let k = 0; k < stars; k++) setTimeout(() => { svgs[k].classList.add('lit'); Sound.star(k); Haptic.tap(20); }, 350 + k * 380);
      const t0 = performance.now();
      const run = now => { const p = Math.min(1, (now - t0) / 900); sc.textContent = fmt(e.score * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(run); };
      requestAnimationFrame(run);
    }, { locked: true });
    if (worldNow) {
      const w = C.WORLDS[L.world], g = C.GUARDIANS[w.guardian];
      Modal.open(card => {
        card.append(el('p', null, 'World restored'), el('h2', null, w.name));
        const pc = Art.portrait(g, 140, { crown: true }); pc.style.display = 'block'; pc.style.margin = '4px auto';
        card.append(pc, el('h3', null, g.name), el('p', null, g.lore));
        if (L.world < 6) card.appendChild(el('div', 'found', 'Next: ' + C.WORLDS[L.world + 1].name + ' is open'));
        const acts = el('div', 'acts'); acts.appendChild(btn('Wonderful!', 'btn-gold', () => Modal.close())); card.appendChild(acts);
      }, { onClose: show });
      Sound.legendary();
    } else show();
  }
  lose() {
    this.over = true;
    const e = this.engine, L = this.level;
    Sound.lose();
    const left = e.goals.filter(g => g.have < g.n);
    Telemetry.track('level_lose', { n: L.number, left: left.map(g => `${goalText(g)}: ${g.n - g.have} left`).join('; ') });
    // running out ends the run of clears in a row; Keep going puts it back
    if (!this.opt.challenge) { this.runBefore = Save.data.run || 0; Save.data.run = 0; Save.save(); }
    this.show = () => Modal.open(card => {
      card.append(el('p', null, 'Level ' + L.number), el('h2', null, 'Out of moves'));
      if (this.opt.challenge) challengeResult(card, this, e.score, false);
      const gl = el('div', 'goal-list');
      left.forEach(g => { const chip = el('div', 'goal'); chip.append(Art.goalIcon(g, 30), el('span', null, (g.t === 'score' ? fmt(g.n - g.have) : g.n - g.have) + ' left')); gl.appendChild(chip); });
      card.appendChild(gl);
      const close = left.length === 1 && (left[0].n - left[0].have) <= Math.max(2, left[0].n * 0.15);
      // nearly there: one free chance per try to finish with three more moves
      const near = left.every(g => (g.n - g.have) <= Math.max(3, Math.ceil(g.n * 0.25)));
      const keep = !this.opt.challenge && !this.continued && near;
      card.appendChild(el('p', null, keep ? 'So close! Three more moves could finish it.' : close ? 'So close! A different tide might do it.' : 'Try aiming the tide toward your goals.'));
      bestMoveRow(card, this);
      const acts = el('div', 'acts');
      if (keep) {
        const kg = btn('Keep going', 'btn-gold has-sub', () => this.keepGoing()); kg.appendChild(el('small', null, '+3 moves, once per try'));
        acts.appendChild(kg);
        acts.appendChild(btn('Try again', 'btn-glass', () => this.again()));
      } else acts.appendChild(btn('Try again', 'btn-gold', () => this.again()));
      acts.appendChild(btn(this.opt.challenge ? 'Home' : 'World map', 'btn-glass', () => { Modal.close(); UI.show(this.opt.challenge ? 'title' : 'map'); }));
      card.appendChild(acts);
    }, { locked: true });
    this.show();
  }
  keepGoing() {
    if (!this.over || this.continued || App.cur !== this) return;
    Modal.close();
    const e = this.engine;
    this.continued = true; this.over = false;
    if (this.runBefore != null) { Save.data.run = this.runBefore; Save.save(); }
    e.movesLeft += 3;
    HUD.moves(e.movesLeft);
    view.blocked = false;
    announce('+3 moves', 'Make them count', '#ffd84d');
    Sound.star(2); Haptic.tap([20, 30]);
    Speak.say('Three more moves.');
    Telemetry.track('level_continue', { n: this.level.number });
    App.idleSince = performance.now();
  }
  endlessEnd() {
    this.over = true;
    const e = this.engine, prev = Save.data.endlessBest;
    Telemetry.track('mode_end', { mode: 'endless', score: e.score, moves: e.movesUsed, depth: this.depth });
    Save.data.endlessBest = Math.max(prev, e.score);
    Save.data.endlessDepth = Math.max(Save.data.endlessDepth || 0, this.depth);
    Save.save();
    Sound.win();
    this.show = () => Modal.open(card => {
      card.append(el('p', null, 'Endless'), el('h2', null, 'The tide settles'));
      if (this.opt.challenge) challengeResult(card, this, e.score, true);
      card.appendChild(el('div', 'score-big', fmt(e.score)));
      card.appendChild(el('p', null, e.score > prev ? 'New personal best!' : 'Best ' + fmt(prev)));
      card.appendChild(statsGrid([['Depth reached', this.depth], ['Longest chain', this.stats.chain], ['Biggest cascade', '×' + (this.stats.cascade + 1)], ['Specials unleashed', this.stats.specials]]));
      bestMoveRow(card, this);
      const acts = el('div', 'acts');
      if (this.opt.challenge && Challenge.can()) acts.appendChild(btn('Challenge back', 'btn-gold', () => Challenge.send(this, e.score)));
      const two = el('div', 'two');
      two.append(btn(this.opt.challenge ? 'Try again' : 'Dive again', this.opt.challenge ? 'btn-glass' : 'btn-gold', () => this.again()), btn('Home', 'btn-glass', () => { Modal.close(); UI.show('title'); }));
      acts.appendChild(two);
      if (!this.opt.challenge && Challenge.can()) acts.appendChild(btn('Challenge a friend', 'btn-glass', () => Challenge.send(this, e.score)));
      card.appendChild(acts);
    }, { locked: true });
    this.show();
  }
  dailyEnd() {
    this.over = true;
    const e = this.engine, prev = Save.data.daily[this.dateKey] || 0, firstToday = Save.data.daily[this.dateKey] == null;
    // a friend's challenge on an earlier day's board is played for fun: only today's Daily Tide counts toward the week
    const today = this.dateKey === C.localDateKey();
    const pearlsBefore = Save.pearls();
    Telemetry.track('mode_end', { mode: 'daily', score: e.score, moves: e.movesUsed, today });
    if (today) {
      Save.data.daily[this.dateKey] = Math.max(prev, e.score);
      if (e.score >= prev && this.moveLog) Save.data.dailyGrid = { date: this.dateKey, cells: this.moveLog };
      Save.save();
      unlock('daily');
      Seasons.daily(this.dateKey);
      Quests.bump('tide', 1);
    }
    const pearls = Save.pearls(), newPearl = pearls > pearlsBefore;
    if (newPearl) { unlock('pearl'); Telemetry.track('pearl', { n: pearls }); }
    checkStarAch();
    if (firstToday && today) Telemetry.track('daily_week', { days: Save.weekDone(this.dateKey) });
    Sound.win();
    const best = today ? Math.max(prev, e.score) : e.score, stats = { chain: this.stats.chain, cascade: this.stats.cascade + 1 };
    this.show = () => Modal.open(card => {
      card.append(el('p', null, 'Daily Tide'), el('h2', null, today ? 'Today’s tide is done' : 'The tide for ' + dayName(this.dateKey)));
      if (this.opt.challenge) challengeResult(card, this, e.score, true);
      card.appendChild(el('div', 'score-big', fmt(e.score)));
      if (today) card.appendChild(el('p', null, e.score > prev ? (prev ? 'Beat your best today!' : 'Your score for today') : 'Today’s best ' + fmt(prev)));
      card.appendChild(statsGrid([['Longest chain', stats.chain], ['Biggest cascade', '×' + stats.cascade]]));
      const grid = today ? bestGrid(this.dateKey) : '';
      if (grid) card.appendChild(tideGrid(grid, e.score < prev));
      if (today) card.appendChild(weekStrip(this.dateKey, newPearl, pearls));
      reefRow(card, this.reefBefore);
      bestMoveRow(card, this);
      const acts = el('div', 'acts');
      if (this.opt.challenge && Challenge.can()) acts.appendChild(btn('Challenge back', 'btn-gold', () => Challenge.send(this, e.score)));
      else acts.appendChild(btn('Share today’s tide', 'btn-gold', () => Share.result({ kind: 'daily', score: best, chain: stats.chain, cascade: stats.cascade, date: this.dateKey, grid })));
      const two = el('div', 'two');
      two.append(btn('Try again', 'btn-glass', () => this.again()), btn('Home', 'btn-glass', () => { Modal.close(); UI.show('title'); }));
      acts.appendChild(two);
      if (!this.opt.challenge && Challenge.can()) acts.appendChild(btn('Challenge a friend', 'btn-glass', () => Challenge.send(this, best)));
      card.appendChild(acts);
    }, { locked: true });
    this.show();
  }
  weeklyEnd() {
    this.over = true;
    const e = this.engine, wk = this.weekKey, prev = Save.data.weekly[wk] || 0, T = this.twist;
    Telemetry.track('mode_end', { mode: 'weekly', twist: T.key, score: e.score, moves: e.movesUsed });
    Save.data.weekly[wk] = Math.max(prev, e.score); Save.save();
    unlock('weekly');
    Sound.win();
    const thisWeek = wk === C.weekKey(C.localDateKey());
    this.show = () => Modal.open(card => {
      card.append(el('p', null, 'Weekly Twist'), el('h2', null, T.name));
      if (this.opt.challenge) challengeResult(card, this, e.score, true);
      card.appendChild(el('div', 'score-big', fmt(e.score)));
      card.appendChild(el('p', null, e.score > prev ? (prev ? 'Beat your best this week!' : 'Your score this week') : 'Best this week ' + fmt(prev)));
      card.appendChild(statsGrid([['Longest chain', this.stats.chain], ['Biggest cascade', '×' + (this.stats.cascade + 1)]]));
      bestMoveRow(card, this);
      if (thisWeek) card.appendChild(el('p', 'small-note', 'A new twist arrives on Monday.'));
      const acts = el('div', 'acts');
      if (Challenge.can()) acts.appendChild(btn(this.opt.challenge ? 'Challenge back' : 'Challenge a friend', 'btn-gold', () => Challenge.send(this, Math.max(e.score, this.opt.challenge ? 0 : prev))));
      const two = el('div', 'two');
      two.append(btn('Try again', Challenge.can() ? 'btn-glass' : 'btn-gold', () => this.again()), btn('Home', 'btn-glass', () => { Modal.close(); UI.show('title'); }));
      acts.appendChild(two);
      card.appendChild(acts);
    }, { locked: true });
    this.show();
  }
  // the same board again: a friend's challenge keeps its board; otherwise a fresh game of the same kind
  again() {
    Modal.close();
    if (this.opt.challenge) return new Session(this.mode, this.opt).start();
    if (this.mode === 'adventure') return startLevel(this.level.index);
    new Session(this.mode).start();
  }
  oneMoveEnd(res) {
    if (this.opt.daily) return this.dailyOneEnd(res);
    this.over = true;
    const P = this.P, i = this.opt.index, score = res.gained, guided = !!this.opt.guided;
    const stars = score >= P.stars[2] ? 3 : score >= P.stars[1] ? 2 : score >= P.stars[0] ? 1 : 0;
    const pct = Math.round(score / P.par * 100);
    let left = 0; for (const row of this.engine.grid) for (const x of row) if (x) left++;
    const prevStars = Save.data.oneMove.stars[i] || 0, prevBest = Save.data.oneMove.best[i] || 0;
    Telemetry.track('onemove_result', { n: this.puzzle, score, pct, stars, guided });
    if (!guided) {
      Save.data.oneMove.stars[i] = Math.max(prevStars, stars);
      Save.data.oneMove.best[i] = Math.max(prevBest, score);
      Save.save();
      if (stars > 0) unlock('om_first');
      if (score >= P.par) unlock('om_par');
    }
    if (stars === 3 || guided) Sound.win(); else if (stars === 0) Sound.lose(); else Sound.star(stars);
    setTimeout(() => {
      if (App.cur !== this) return;
      Modal.open(card => {
        card.append(el('p', null, `${C.ONE_MOVE_TIERS[P.tier].name}, puzzle ${this.puzzle}`));
        const head = guided ? 'The best tide' : score >= P.par ? 'Perfect tide!' : stars === 3 ? 'Almost perfect!' : stars === 2 ? 'Great tide!' : stars === 1 ? 'Good tide' : 'Not quite';
        card.appendChild(el('h2', null, head));
        if (!guided) {
          const st = el('div', 'big-stars'); st.innerHTML = STAR.repeat(3); card.appendChild(st);
          const svgs = st.querySelectorAll('svg');
          for (let k = 0; k < stars; k++) setTimeout(() => { svgs[k].classList.add('lit'); Sound.star(k); }, 300 + k * 320);
        }
        card.appendChild(el('div', 'score-big', fmt(score)));
        card.appendChild(el('p', null, guided ? `That’s par. Now find it yourself.` : `${pct}% of par (${fmt(P.par)})` + (score > prevBest && prevBest ? ', new best' : '')));
        card.appendChild(statsGrid([['Cleared', `${49 - left} of 49`], ['Chain', '×' + (res.cascades + 1)], ['Specials fired', res.triggered.length], ['Swipe', res.n + ' linked']]));
        const acts = el('div', 'acts');
        const next = i + 1 < C.ONE_MOVE.length && Save.omOpen(i + 1);
        const again = () => { Modal.close(); new Session('onemove', { index: i }).start(); };
        const best = () => { Modal.close(); new Session('onemove', { index: i, guided: true }).start(); };
        const list = () => { Modal.close(); App.cur = null; UI.show('puzzles'); };
        if (guided) { acts.appendChild(btn('Try it yourself', 'btn-gold', again)); acts.appendChild(btn('All puzzles', 'btn-glass', list)); }
        else {
          if (stars > 0 && next) acts.appendChild(btn('Next puzzle', 'btn-gold', () => { Modal.close(); new Session('onemove', { index: i + 1 }).start(); }));
          else acts.appendChild(btn('Try again', 'btn-gold', again));
          const two = el('div', 'two');
          two.append(stars > 0 && next ? btn('Try again', 'btn-glass', again) : btn('All puzzles', 'btn-glass', list), btn('See the best tide', 'btn-glass', best));
          acts.appendChild(two);
          if (stars > 0 && next) acts.appendChild(btn('All puzzles', 'btn-glass', list));
          if (stars > 0) acts.appendChild(btn('Share this tide', 'btn-glass', () => Share.result({ kind: 'onemove', puzzle: this.puzzle, stars, score, par: P.par, linked: res.n, cascade: res.cascades + 1 })));
        }
        card.appendChild(acts);
      }, { locked: true });
    }, 700);
  }
  // Daily One Move: the first swipe of the day is the score that counts, shares and keeps the streak; the rest is practice
  dailyOneEnd(res) {
    this.over = true;
    const P = this.P, k = this.dateKey, score = res.gained, guided = !!this.opt.guided;
    const stars = score >= P.stars[2] ? 3 : score >= P.stars[1] ? 2 : score >= P.stars[0] ? 1 : 0;
    const pct = Math.min(100, Math.round(score / P.par * 100));
    const streakBefore = Save.omdStreak();
    const rec = Save.data.omd[k] = Save.data.omd[k] || {};
    if (!guided) {
      if (this.official) { rec.s = score; rec.st = stars; rec.t = Date.now(); }
      rec.b = Math.max(rec.b || 0, score); rec.n = (rec.n || 0) + 1;
      Save.save();
      if (this.official) {
        unlock('omd');
        if (score >= P.par) unlock('omd_par');
        if (Save.omdStreak() >= 7) unlock('omd7');
        if (typeof Seasons !== 'undefined') Seasons.daily(k);
        Quests.bump('omd', 1);
        Shells.earn(Save.omdStreak());
        Remind.plan();
      }
    }
    Telemetry.track('omd_result', { n: P.number, score, pct, stars, official: !!this.official, guided, challenge: !!this.opt.challenge });
    if (stars === 3 || guided) Sound.win(); else if (stars === 0) Sound.lose(); else Sound.star(stars);
    const official = rec.s != null ? rec.s : null, today = k === C.localDateKey();
    setTimeout(() => {
      if (App.cur !== this) return;
      const show = this.show = () => Modal.open(card => {
        card.append(el('p', null, `${dayName(k, true)}, ${dayName(k)}`), el('h2', null, guided ? 'The best tide of the day' : score >= P.par ? 'Perfect tide!' : stars === 3 ? 'Almost perfect!' : stars === 2 ? 'Great tide!' : stars === 1 ? 'Good tide' : 'Not quite'));
        if (this.opt.challenge && !guided) challengeResult(card, this, score, true);
        if (!guided) {
          const st = el('div', 'big-stars'); st.innerHTML = STAR.repeat(3); card.appendChild(st);
          const svgs = st.querySelectorAll('svg');
          for (let q = 0; q < stars; q++) setTimeout(() => { svgs[q].classList.add('lit'); Sound.star(q); }, 300 + q * 320);
        }
        card.appendChild(el('div', 'score-big', fmt(score)));
        const line = el('p'); line.append(el('b', null, `${pct}% of the best tide`), ` (par ${fmt(P.par)})`); card.appendChild(line);
        if (!guided) card.appendChild(el('span', 'omd-tag' + (this.official ? ' on' : ''), this.official ? 'Today’s score' : official != null && today ? `Practice. Today’s score stays ${fmt(official)}` : 'Practice'));
        card.appendChild(statsGrid([['Cleared', `${49 - leftOn(this.engine)} of 49`], ['Chain', '×' + (res.cascades + 1)], ['Specials fired', res.triggered.length], ['Swipe', res.n + ' linked']]));
        if (today) card.appendChild(omdWeek(k, this.official && Save.omdStreak() > streakBefore));
        if (!guided) reefRow(card, this.reefBefore);
        // in the phone apps: offer the daily reminder once the first board has been played
        if (this.official && Remind.available && !Remind.on && !Save.data.tips.remindAsked) {
          const rb = btn('Remind me when tomorrow’s board arrives', 'btn-glass remind-ask', async () => { Save.data.tips.remindAsked = 1; Save.save(); const on = await Remind.set(true); rb.remove(); if (on) toast('Reminder on', 'One note a day, only if you haven’t played. Change it in Settings.'); });
          card.appendChild(rb);
        }
        const acts = el('div', 'acts');
        const mine = official != null ? official : score;
        const shareIt = () => {
          const r = { kind: 'omdaily', number: P.number, date: k, stars: official != null ? rec.st : stars, score: mine, pct: Math.min(100, Math.round(mine / P.par * 100)), par: P.par };
          if (Challenge.can()) Challenge.send(this, mine, r); else Share.result(r);
        };
        if (!guided && !PORTAL) acts.appendChild(btn(this.opt.challenge ? 'Challenge back' : 'Share and challenge', 'btn-gold', shareIt));
        const two = el('div', 'two');
        const again = () => { Modal.close(); new Session('onemove', { daily: true, date: k, challenge: this.opt.challenge }).start(); };
        const best = () => { Modal.close(); new Session('onemove', { daily: true, date: k, guided: true }).start(); };
        const list = () => { Modal.close(); App.cur = null; UI.show('puzzles'); };
        if (guided) two.append(btn('Try it yourself', 'btn-glass', again), btn('All puzzles', 'btn-glass', list));
        else two.append(btn('Practice', 'btn-glass', again), btn('See the best tide', 'btn-glass', best));
        acts.appendChild(two);
        if (!guided) acts.appendChild(btn('All puzzles', 'btn-glass', list));
        card.appendChild(acts);
      }, { locked: true });
      show();
    }, 700);
  }
  restart() {
    if (!this.over) this.trackQuit();
    this.settleWin();
    if (this.opt.daily) new Session('onemove', { daily: true, date: this.dateKey, challenge: this.opt.challenge, guided: this.opt.guided }).start();
    else if (this.opt.challenge) new Session(this.mode, this.opt).start();
    else if (this.mode === 'adventure') startLevel(this.level.index);
    else if (this.mode === 'onemove') new Session('onemove', { index: this.opt.index, guided: this.opt.guided }).start();
    else new Session(this.mode).start();
  }
  trackQuit() {
    if (this.mode === 'adventure') Telemetry.track('level_quit', { n: this.level.number, used: this.engine.movesUsed });
    else if (this.mode !== 'onemove') Telemetry.track('mode_end', { mode: this.mode, score: this.engine.score, moves: this.engine.movesUsed, quit: true });
  }
  quit(home) {
    if (!this.over) this.trackQuit();
    this.settleWin();
    if (home) UI.show('title'); else if (this.mode === 'adventure' && !this.opt.challenge) UI.show('map'); else if (this.mode === 'onemove') UI.show('puzzles'); else UI.show('title');
    App.cur = null;
  }
}
/* this week's Daily Tides: Monday to Sunday, a pearl for every PEARL_DAYS days, nothing lost for a missed day */
function weekStrip(dateKey, newPearl, pearls) {
  const box = el('div', 'week'), days = el('div', 'days');
  const names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  C.weekDays(dateKey).forEach((k, i) => {
    const d = el('div', 'day' + (Save.data.daily[k] != null ? ' done' : '') + (k === dateKey ? ' today' : ''));
    d.append(el('i'), el('b', null, names[i])); days.appendChild(d);
  });
  box.appendChild(days);
  const n = Save.weekDone(dateKey), need = C.PEARL_DAYS;
  const p = el('p');
  if (newPearl) p.innerHTML = `<b>Pearl of the week!</b> You have ${pearls} ${pearls === 1 ? 'pearl' : 'pearls'}. They’re yours to keep.`;
  else if (n < need) p.innerHTML = `${n} of ${need} this week. <b>${need - n} more</b> for this week’s pearl.`;
  else p.innerHTML = `This week’s pearl is yours. ${pearls} ${pearls === 1 ? 'pearl' : 'pearls'} so far.`;
  box.appendChild(p);
  box.setAttribute('aria-label', `Daily Tides this week: ${n} of 7 days. ${p.textContent}`);
  return box;
}

function leftOn(e) { let n = 0; for (const row of e.grid) for (const x of row) if (x) n++; return n; }
// the last seven Daily One Moves: a pebble for each day played on the day, and the streak
function omdWeek(dateKey, grew) {
  const box = el('div', 'week'), days = el('div', 'days'), d0 = parseDay(dateKey);
  d0.setDate(d0.getDate() - 6);
  for (let i = 0; i < 7; i++) {
    const k = C.localDateKey(d0), o = Save.data.omd[k];
    const d = el('div', 'day' + (o && o.s != null ? ' done' : Shells.covered(k) ? ' saved' : '') + (k === dateKey ? ' today' : ''));
    d.append(el('i'), el('b', null, d0.toLocaleDateString('en-US', { weekday: 'short' })));
    days.appendChild(d); d0.setDate(d0.getDate() + 1);
  }
  box.appendChild(days);
  const n = Save.omdStreak(), p = el('p');
  p.innerHTML = n >= 2 ? `<b>${n} days in a row.</b>${grew ? ' The streak grows!' : ''} A new board arrives at midnight.` : n === 1 ? 'Day one of your streak. A new board arrives at midnight.' : 'A new board arrives at midnight.';
  box.appendChild(p);
  // spare shells: what you hold, or how to earn the first
  const sh = Shells.have(), sp = el('p', 'shells');
  if (sh) { for (let i = 0; i < sh; i++) sp.appendChild(shellIcon(22)); sp.append(sh === 1 ? ' 1 spare shell: it covers a day you miss.' : ` ${sh} spare shells: each covers a day you miss.`); }
  else sp.textContent = `Every ${SHELL_EVERY}th day in a row earns a spare shell, which covers a day you miss.`;
  box.appendChild(sp);
  box.setAttribute('aria-label', `Daily One Move streak: ${n} days. ${p.textContent}`);
  return box;
}
/* sharing a result: words everyone can paste, plus a picture card where the device can share files.
   Nothing is sent anywhere by the game itself. */
const SITE_URL = 'https://csburbank12.github.io/TideBloom/';
// Daily Tide moves as a Wordle-style grid: cooler to warmer squares for bigger cascades, a wave for a Tide Surge
const GRID_EMOJI = { 0: '🟦', 1: '🟩', 2: '🟨', 3: '🟧', 4: '🟥', s: '🌊' };
function gridTier(c) { return c >= 6 ? 4 : c >= 4 ? 3 : c >= 2 ? 2 : c >= 1 ? 1 : 0; }
function bestGrid(dateKey) { const g = Save.data.dailyGrid; return g && g.date === dateKey && g.cells ? g.cells : ''; }
function gridRows(cells) { const rows = []; for (let i = 0; i < cells.length; i += 5) rows.push([...cells.slice(i, i + 5)].map(c => GRID_EMOJI[c] || '⬜').join('')); return rows; }
function tideGrid(cells, older) {
  const box = el('div', 'tidegrid');
  const row = el('div', 'cells'); row.setAttribute('role', 'img');
  const big = [...cells].filter(c => c >= '2' && c <= '4').length, waves = [...cells].filter(c => c === 's').length;
  row.setAttribute('aria-label', `${cells.length} moves: ${big} with big cascades` + (waves ? `, ${waves} Tide Surge${waves > 1 ? 's' : ''}` : ''));
  for (const c of cells) row.appendChild(el('i', 'g' + c));
  box.append(row, el('p', null, (older ? 'Your best run today. ' : '') + 'One square per move: warmer colours, bigger cascades.'));
  return box;
}
// on game portals such as CrazyGames, shares carry no link back to other websites
const PORTAL = document.documentElement.dataset.portal || '';
const Share = {
  url() {
    if (PORTAL) return '';
    // on the website, share the address the player is actually on
    if (/^https?:$/.test(location.protocol) && /\/play\/?/.test(location.pathname)) return location.origin + location.pathname.replace(/play\/?.*$/, '');
    return SITE_URL;
  },
  text(r) {
    if (r.kind === 'omdaily') {
      const g = Math.max(0, Math.min(5, Math.round(r.pct / 20))), bar = '🟩'.repeat(g) + '⬜'.repeat(5 - g);
      return `Reefturn Daily One Move #${r.number} ${'★'.repeat(r.stars)}${'☆'.repeat(3 - r.stars)}\n${fmt(r.score)} points, ${r.pct}% of the best tide\n${bar}${r.pct >= 100 ? ' 🌊' : ''}\nSame board for everyone today. Can you beat my one swipe?`;
    }
    if (r.kind === 'challenge') return r.c.m === 'o' ? `I scored ${fmt(r.c.p)} on ${Challenge.where(r.c)} in Reefturn. Same board, one swipe. Can you beat it?` : `I scored ${fmt(r.c.p)} on ${Challenge.where(r.c)} in Reefturn. Can you beat it? Same board, same moves.`;
    if (r.kind === 'daily') {
      const [y, m, dd] = r.date.split('-').map(Number), d = new Date(y, m - 1, dd, 12);
      const grid = r.grid ? '\n' + gridRows(r.grid).join('\n') : '';
      return `Reefturn Daily Tide, ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}\n${fmt(r.score)} points, chain of ${r.chain}, cascade ×${r.cascade}${grid}\nSame board for everyone today. Can you beat it?`;
    }
    return `Reefturn One Move #${r.puzzle} ${'★'.repeat(r.stars)}${'☆'.repeat(3 - r.stars)}\n${fmt(r.score)} of par ${fmt(r.par)} with a single swipe\n${r.linked} linked, cascade ×${r.cascade}`;
  },
  card(r) {
    // a square card in the paper style: teal sheet, torn reef along the bottom, the wordmark and the score in inked paper letters
    const W = 1080, H = 1080, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d'), INK = '#173033', PAPER = '#eef8f2', SAND = '#f0c06a';
    ctx.fillStyle = '#2a9f9a'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(99,198,188,0.45)';
    [[230, 330, 190], [860, 470, 150]].forEach(([x, y, rr]) => { ctx.beginPath(); ctx.ellipse(x, y, rr, rr * 0.6, 0.2, 0, 6.28); ctx.fill(); });
    ctx.save(); ctx.shadowColor = 'rgba(8,30,32,0.35)'; ctx.shadowBlur = 14;
    [[700, '#238f8b', 1.3], [800, '#1a7c7a', 2.6], [900, '#136664', 4.1]].forEach(([y0, col, ph]) => {
      ctx.beginPath(); ctx.moveTo(-10, H + 10); ctx.lineTo(-10, y0);
      for (let x = -10; x <= W + 10; x += 8) ctx.lineTo(x, y0 + Math.sin(x * 0.008 + ph) * 18 + Math.sin(x * 0.025 + ph * 2) * 5);
      ctx.lineTo(W + 10, H + 10); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
    });
    ctx.restore();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    const inked = (txt, x, y, size, fill, rot = 0) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      ctx.font = `900 ${size}px Grandstander, ui-rounded, system-ui, sans-serif`;
      ctx.lineWidth = size * 0.09; ctx.strokeStyle = INK; ctx.fillStyle = INK;
      ctx.strokeText(txt, 0, size * 0.06); ctx.fillText(txt, 0, size * 0.06);
      ctx.strokeText(txt, 0, 0); ctx.fillStyle = fill; ctx.fillText(txt, 0, 0); ctx.restore();
    };
    const note = (txt, y, size, bg, fg, rot) => {
      ctx.save(); ctx.translate(W / 2, y); ctx.rotate(rot);
      ctx.font = `800 ${size}px Grandstander, ui-rounded, system-ui, sans-serif`;
      const w = ctx.measureText(txt).width + size * 1.4, h = size * 1.7;
      const box = dy => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(-w / 2, -h / 2 + dy, w, h, [22, 14, 20, 12]); else ctx.rect(-w / 2, -h / 2 + dy, w, h); };
      box(7); ctx.fillStyle = INK; ctx.fill();
      box(0); ctx.fillStyle = bg; ctx.fill();
      ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();
      ctx.fillStyle = fg; ctx.fillText(txt, 0, 2); ctx.restore();
    };
    // the wordmark, letter by letter as on the title screen
    ctx.font = '900 128px Grandstander, ui-rounded, system-ui, sans-serif';
    const word = [...'Reefturn'], ws = word.map(ch => ctx.measureText(ch).width), tilt = [-5, 2, -3, 4, -2, 5, -4, 3];
    let x = W / 2 - ws.reduce((a, b) => a + b, 0) / 2;
    word.forEach((ch, i) => { inked(ch, x + ws[i] / 2, 128 + (i % 2 ? -3 : 3), 128, i === 2 || i === 5 ? SAND : PAPER, tilt[i] * Math.PI / 180); x += ws[i]; });
    const ch = r.kind === 'challenge';
    const om = r.kind === 'onemove' || r.kind === 'omdaily';
    note(r.kind === 'daily' ? 'Daily Tide' : r.kind === 'omdaily' ? `Daily One Move #${r.number}` : ch ? 'Can you beat this?' : `One Move, puzzle ${r.puzzle}`, 262, 50, '#d63a46', '#ffffff', -0.03);
    if (om) { for (let k = 0; k < 3; k++) Art.starShape(ctx, W / 2 + (k - 1) * 120, 380, 50, k < r.stars ? SAND : 'rgba(238,248,242,0.35)', INK); }
    inked(fmt(ch ? r.c.p : r.score), W / 2, om ? 505 : 430, 160, PAPER, -0.02);
    note(r.kind === 'daily' ? `chain of ${r.chain}, cascade ×${r.cascade}` : r.kind === 'omdaily' ? `${r.pct}% of the best tide. Can you beat it?` : ch ? Challenge.where(r.c) : `of par ${fmt(r.par)}, ${r.linked} linked, ×${r.cascade}`, om ? 635 : 570, 40, PAPER, INK, 0.02);
    [[0, 230], [3, 400], [1, 560], [4, 720], [2, 880]].forEach(([col, x], i) => Art.creature(ctx, x - 20, 800 + (i % 2) * 40, 150, { col }, { t: i * .7, mood: 'happy' }));
    if (this.url()) inked(this.url().replace(/^https:\/\//, ''), W / 2, 1018, 34, PAPER);
    return new Promise(res => cv.toBlob(b => res(b), 'image/png'));
  },
  async result(r) {
    const text = this.text(r), url = r.url || this.url(), withUrl = url ? text + '\n' + url : text;
    Telemetry.track('share', { kind: r.kind });
    const native = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Share;
    try {
      if (native) { await native.share(Object.assign({ title: 'Reefturn', text, dialogTitle: 'Share your tide' }, url ? { url } : {})); return; }
      if (navigator.share) {
        try {
          const blob = await this.card(r);
          const file = blob && new File([blob], 'reefturn-' + r.kind + '.png', { type: 'image/png' });
          if (file && navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: withUrl }); return; }
        } catch (e) { if (e && e.name === 'AbortError') return; }
        await navigator.share(Object.assign({ title: 'Reefturn', text }, url ? { url } : {})); return;
      }
    } catch (e) { if (e && e.name === 'AbortError') return; /* fall through to copying */ }
    try { await navigator.clipboard.writeText(withUrl); toast('Copied', 'Your result is ready to paste anywhere'); }
    catch (e) { toast('Sharing isn’t available here', text.split('\n')[1] || ''); }
  },
};

/* ---------------- small helpers for names, days and the new results rows ---------------- */
function dayName(k, weekday) { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12).toLocaleDateString('en-US', weekday ? { weekday: 'long' } : { month: 'short', day: 'numeric' }); }
function esc(s) { return String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])); }
// names travel inside challenge links: letters, digits, spaces and a little punctuation, 16 characters at most
function cleanName(v) { return String(v || '').replace(/[^\p{L}\p{N} '.\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16); }
const MASTERY_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3c-4.6 0-8.4 3.6-8.4 8.2 0 2.7 1.2 4.6 2.6 6.1L12 21l5.8-3.7c1.4-1.5 2.6-3.4 2.6-6.1C20.4 6.6 16.6 3 12 3z" fill="#f0c06a" stroke="#173033" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 5.2v13.6M8 7l1.6 11M16 7l-1.6 11M5.4 10.4l3.6 7.4M18.6 10.4l-3.6 7.4" stroke="#173033" stroke-width="1.3" stroke-linecap="round" fill="none"/></svg>';
function masteryIcon(size) { const s = el('span', 'm-ico'); s.innerHTML = MASTERY_SVG; s.style.width = s.style.height = (size || 24) + 'px'; return s; }
function masteryChip(M, done, fresh) {
  const c = el('div', 'mastery-chip' + (done ? ' got' : '') + (fresh ? ' fresh' : ''));
  c.append(masteryIcon(26), el('span', null, (fresh ? 'Mastery earned: ' : done ? 'Mastered: ' : 'Mastery: ') + M.text));
  return c;
}
function challengeResult(card, s, score, finished) {
  const c = s.opt.challenge, who = Challenge.who(c), diff = score - c.p;
  const box = el('div', 'duel' + (finished && diff > 0 ? ' won' : ''));
  if (!finished) box.append(el('b', null, `${who} wins this one`), el('span', null, 'Clear the level to post a score'));
  else if (diff > 0) box.append(el('b', null, `You beat ${who}!`), el('span', null, `by ${fmt(diff)} points`));
  else if (diff === 0) box.append(el('b', null, `A tie with ${who}!`), el('span', null, `${fmt(score)} each`));
  else box.append(el('b', null, `${who} wins this one`), el('span', null, `${fmt(-diff)} more points next time`));
  card.appendChild(box);
  if (finished && diff > 0 && !s.duelCounted) { s.duelCounted = true; Save.data.duels = (Save.data.duels || 0) + 1; Save.save(); unlock('duel'); Telemetry.track('challenge_won', { m: c.m }); }
}
function bestMoveRow(card, s) {
  const b = s.bestMove;
  if (!b) return;
  const row = el('div', 'bestmove');
  const tier = Spectacle.nameFor(b.cascades + 1);
  row.appendChild(el('span', null, `Best move: ${tier ? tier + ', ' : ''}×${b.cascades + 1} chain, +${fmt(b.gained)}`));
  const bt = el('div', 'bm-acts');
  bt.appendChild(btn('Watch', 'btn-glass', () => Replay.run(s, false)));
  if (Clip.supported()) bt.appendChild(btn('Make a clip', 'btn-glass', () => Replay.run(s, true)));
  row.appendChild(bt);
  card.appendChild(row);
}

/* ---------------- challenges: a link that opens the same board, with a score to beat ---------------- */
const Challenge = {
  b64(s) { return btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
  unb64(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return decodeURIComponent(escape(atob(s))); },
  encode(c) { return this.b64(JSON.stringify(c)); },
  // everything in a link is checked before it is used; anything odd and the link is ignored
  decode(str) {
    try {
      const o = JSON.parse(this.unb64(String(str || '')));
      if (!o || typeof o !== 'object' || o.v !== 1) return null;
      const p = Math.floor(+o.p);
      if (!(p >= 0 && p < 1e8)) return null;
      const c = { v: 1, m: o.m, p, n: cleanName(o.n) };
      if (o.m === 'l') { const i = Math.floor(+o.i); if (!(i >= 0 && i < C.LEVEL_COUNT)) return null; c.i = i; }
      else if (o.m === 'd') { if (!/^\d{4}-\d{2}-\d{2}$/.test(o.d)) return null; c.d = o.d; }
      else if (o.m === 'w') { if (!/^\d{4}-\d{2}-\d{2}$/.test(o.w)) return null; c.w = C.weekKey(o.w); }
      else if (o.m === 'e') { const sd = Math.floor(+o.s); if (!(sd >= 0 && sd <= 4294967295)) return null; c.s = sd; }
      else if (o.m === 'o') { if (!/^\d{4}-\d{2}-\d{2}$/.test(o.d) || C.omdNumber(o.d) < 1) return null; c.d = o.d; }
      else return null;
      return c;
    } catch (e) { return null; }
  },
  can() { return !PORTAL && !!Share.url(); },
  of(s, score) {
    const c = { v: 1, p: Math.max(0, Math.round(score)), n: Save.data.name || '' };
    if (s.mode === 'adventure') { c.m = 'l'; c.i = s.level.index; }
    else if (s.mode === 'daily') { c.m = 'd'; c.d = s.dateKey; }
    else if (s.mode === 'weekly') { c.m = 'w'; c.w = s.weekKey; }
    else if (s.mode === 'endless') { c.m = 'e'; c.s = s.seed; }
    else if (s.mode === 'onemove' && s.opt.daily) { c.m = 'o'; c.d = s.dateKey; }
    else return null;
    return c;
  },
  link(c) { const u = Share.url(); return u ? u.replace(/\/?$/, '/') + 'play/#c=' + this.encode(c) : ''; },
  who(c) { return c.n || 'Your friend'; },
  where(c) {
    if (c.m === 'l') return `Level ${c.i + 1}`;
    if (c.m === 'd') return `the Daily Tide for ${dayName(c.d)}`;
    if (c.m === 'w') return `the Weekly Twist, ${C.weeklyConfig(c.w).twist.name}`;
    if (c.m === 'o') return `the Daily One Move #${C.omdNumber(c.d)}`;
    return 'an Endless dive';
  },
  // the first time, ask for a name the friend will see (or none); after that, straight to sharing
  // r: what to share alongside the link (the Daily One Move shares its own words); otherwise a plain challenge
  send(s, score, r) {
    const go = () => {
      const c = this.of(s, score);
      if (!c) return;
      Telemetry.track('challenge_send', { m: c.m });
      Share.result(Object.assign({ kind: 'challenge' }, r || {}, { c, url: this.link(c) }));
    };
    if (Save.data.tips.named) return go();
    Modal.open(card => {
      card.append(el('p', null, 'Challenge a friend'), el('h2', null, 'Who’s challenging?'));
      card.appendChild(el('p', null, 'Your friend sees this name next to your score. Leave it empty to stay anonymous.'));
      const inp = el('input', 'name-in'); inp.type = 'text'; inp.maxLength = 16; inp.placeholder = 'Your name'; inp.autocomplete = 'nickname';
      inp.setAttribute('aria-label', 'Your name'); inp.value = Save.data.name || '';
      card.appendChild(inp);
      const acts = el('div', 'acts');
      acts.appendChild(btn('Send the challenge', 'btn-gold', () => { Save.data.name = cleanName(inp.value); Save.data.tips.named = 1; Save.save(); Modal.close(); go(); s.reshow(); }));
      acts.appendChild(btn('Back', 'btn-glass', () => { Modal.close(); s.reshow(); }));
      card.appendChild(acts);
      setTimeout(() => inp.focus({ preventScroll: true }), 80);
    }, { locked: true });
  },
  start(c) {
    Modal.close();
    const opt = { challenge: c };
    Telemetry.track('challenge_start', { m: c.m });
    if (c.m === 'l') { opt.index = c.i; new Session('adventure', opt).start(); }
    else if (c.m === 'd') { opt.date = c.d; new Session('daily', opt).start(); }
    else if (c.m === 'w') { opt.week = c.w; new Session('weekly', opt).start(); }
    else if (c.m === 'o') { opt.date = c.d; opt.daily = true; new Session('onemove', opt).start(); }
    else { opt.seed = c.s; new Session('endless', opt).start(); }
  },
  intro(c) {
    Telemetry.track('challenge_open', { m: c.m });
    Modal.open(card => {
      card.append(el('p', null, 'A challenge'), el('h2', null, `${this.who(c)} challenges you`));
      const pc = Art.portrait(C.CAST[0], 96); pc.style.display = 'block'; pc.style.margin = '2px auto 6px'; card.appendChild(pc);
      const p = el('p'); p.append('Score more than ', el('b', null, fmt(c.p)), c.m === 'o' ? ` on ${this.where(c)} (${dayName(c.d, true)}, ${dayName(c.d)}). Same board, one swipe.` : ` on ${this.where(c)}. Same board, same moves.`); card.appendChild(p);
      if (c.m === 'o' && c.d === C.localDateKey() && !Save.omdToday(c.d) && Save.data.tutorial) card.appendChild(el('p', 'small-note', 'You haven’t played today’s board yet, so this swipe is your score for the day.'));
      const fresh = !Save.data.tutorial;
      const acts = el('div', 'acts');
      acts.appendChild(btn('Take the challenge', 'btn-gold', () => {
        Sound.unlock(); Modal.close();
        this.start(c);
      }));
      if (fresh) acts.appendChild(btn('New here? Learn first (20 seconds)', 'btn-glass', () => { Sound.unlock(); Modal.close(); App.afterTutorial = () => this.start(c); new Tutorial().start(); }));
      acts.appendChild(btn('Not now', 'btn-glass', () => Modal.close()));
      card.appendChild(acts);
    });
  },
  // a link opened in the browser: #c=... ; the address is cleaned so a reload doesn't ask again
  fromHash() {
    const m = /[#&]c=([A-Za-z0-9_-]+)/.exec(location.hash || '');
    if (!m) return null;
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ok */ }
    return this.decode(m[1]);
  },
};

/* ---------------- replays and clips of the best move ---------------- */
const Replay = {
  on: false,
  // replays the move on the real board: the chain is drawn again, then the tide falls exactly as it did
  run(s, record) {
    const b = s.bestMove;
    if (!b || this.on || UI.cur !== 'game') return;
    this.on = true; this.sess = s;
    Modal.close();
    const e2 = b.pre.clone();
    view.blocked = true; view.hint = null; view.raresOn = false;
    view.load(e2, false);
    HUD.update(e2.score, e2.goals.map(g => g.have), true); HUD.moves(e2.movesLeft); HUD.surge(e2.surgeCharge, true);
    $('#replay-tag').classList.remove('hidden');
    HUD.tip(record ? 'Recording your best move' : 'Your best move, once more');
    if (record) Clip.start(b);
    const release = () => {
      view.dragging = false; view.path = []; view.aim = null; view.selectUpdate();
      const res = b.side ? e2.surge(b.side) : e2.play(b.path, b.dir);
      if (!res) return this.finish(record);
      HUD.compass(b.side || b.dir);
      view.gravity = b.side || b.dir;
      view.play(res.steps, () => setTimeout(() => this.finish(record), 800));
    };
    setTimeout(() => {
      if (b.side) return release();
      let k = 0;
      view.dragging = true; view.path = [];
      const draw = () => {
        if (!this.on) return;
        if (k < b.path.length) { view.path.push(b.path[k]); view.selectUpdate(); Sound.link(k); k++; if (k >= 2) view.aim = b.dir; setTimeout(draw, 95); }
        else setTimeout(release, 260);
      };
      draw();
    }, record ? 700 : 400);
  },
  finish(record) {
    const s = this.sess;
    this.on = false;
    view.load(s.engine, false);
    view.raresOn = !s.opt.guided;
    HUD.update(s.engine.score, s.engine.goals.map(g => g.have), true); HUD.moves(s.engine.movesLeft); HUD.surge(s.engine.surgeCharge, true);
    $('#replay-tag').classList.add('hidden'); HUD.tip(s.tipText || TIPS[0]);
    if (record) Clip.stop(blob => Clip.offer(blob, s)); else s.reshow();
  },
};
const Clip = {
  active: false, cv: null,
  type() {
    if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return '';
    return ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(t => { try { return MediaRecorder.isTypeSupported(t); } catch (e) { return false; } }) || '';
  },
  // the apps can't hand a recorded file to other apps yet, so clips are a browser feature for now
  supported() {
    const native = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
    return !native && !PORTAL && !!this.type() && typeof HTMLCanvasElement !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream;
  },
  start(b) {
    const W = 720, H = 1000;
    this.cv = document.createElement('canvas'); this.cv.width = W; this.cv.height = H; this.ctx = this.cv.getContext('2d');
    const tier = Spectacle.nameFor(b.cascades + 1);
    this.label = `${tier ? tier + '! ' : ''}×${b.cascades + 1} chain, +${fmt(b.gained)}`;
    this.mime = this.type(); this.chunks = [];
    try {
      this.frame();
      this.stream = this.cv.captureStream(30);
      this.rec = new MediaRecorder(this.stream, { mimeType: this.mime, videoBitsPerSecond: 3500000 });
      this.rec.ondataavailable = e => { if (e.data && e.data.size) this.chunks.push(e.data); };
      this.rec.start(250); this.active = true;
    } catch (e) { this.active = false; this.rec = null; }
  },
  // each frame: the paper sea, the name, the live board, and what the move did
  frame() {
    if (!this.cv) return;
    const ctx = this.ctx, W = this.cv.width, H = this.cv.height, INK = '#173033';
    ctx.fillStyle = '#2a9f9a'; ctx.fillRect(0, 0, W, H);
    [[H * 0.78, '#238f8b', 1.3], [H * 0.86, '#1a7c7a', 2.6], [H * 0.93, '#136664', 4.1]].forEach(([y0, col, ph]) => {
      ctx.beginPath(); ctx.moveTo(-10, H + 10); ctx.lineTo(-10, y0);
      for (let x = -10; x <= W + 10; x += 10) ctx.lineTo(x, y0 + Math.sin(x * 0.012 + ph) * 12);
      ctx.lineTo(W + 10, H + 10); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
    });
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    const inked = (txt, y, size, fill) => {
      ctx.font = `900 ${size}px Grandstander, ui-rounded, system-ui, sans-serif`;
      ctx.lineWidth = size * 0.1; ctx.strokeStyle = INK; ctx.fillStyle = INK;
      ctx.strokeText(txt, W / 2, y + size * 0.06); ctx.fillText(txt, W / 2, y + size * 0.06);
      ctx.strokeText(txt, W / 2, y); ctx.fillStyle = fill; ctx.fillText(txt, W / 2, y);
    };
    inked('Reefturn', 78, 84, '#eef8f2');
    const size = W - 36;
    // the spectacle around the board is copied in too: what's behind it, the board, then what's over it
    const r = view.cv.getBoundingClientRect(), d = Spectacle.dpr || 1, sc = size / Math.max(1, r.width);
    const crop = cv => { try { const pad = r.width * 0.35; ctx.drawImage(cv, (r.left - pad) * d, (r.top - pad) * d, (r.width + pad * 2) * d, (r.height + pad * 2) * d, 18 - pad * sc, 150 - pad * sc, size + pad * 2 * sc, size + pad * 2 * sc); } catch (e) { /* off screen */ } };
    if (Spectacle.back && Spectacle.fx.length) crop(Spectacle.back);
    try { ctx.drawImage(view.cv, 18, 150, size, size); } catch (e) { /* the board canvas can be mid-resize */ }
    if (Spectacle.front && Spectacle.fx.length) crop(Spectacle.front);
    inked(this.label, 150 + size + 52, 40, '#f0c06a');
  },
  stop(cb) {
    const rec = this.rec;
    this.active = false;
    if (!rec) { this.cv = null; return cb(null); }
    rec.onstop = () => {
      const blob = this.chunks.length ? new Blob(this.chunks, { type: this.mime.split(';')[0] }) : null;
      try { this.stream.getTracks().forEach(t => t.stop()); } catch (e) { /* ok */ }
      this.cv = null; this.rec = null;
      cb(blob);
    };
    try { rec.stop(); } catch (e) { this.cv = null; this.rec = null; cb(null); }
  },
  offer(blob, s) {
    if (!blob) { toast('The clip didn’t record', 'This browser can’t make clips'); return s.reshow(); }
    const ext = /mp4/.test(blob.type) ? 'mp4' : 'webm';
    const file = new File([blob], 'reefturn-best-move.' + ext, { type: blob.type });
    const url = URL.createObjectURL(blob);
    Telemetry.track('clip_made', { kb: Math.round(blob.size / 1024), ext });
    Modal.open(card => {
      card.append(el('p', null, 'Your best move'), el('h2', null, 'Your clip is ready'));
      const v = el('video', 'clip'); v.src = url; v.muted = true; v.loop = true; v.autoplay = true; v.playsInline = true; v.setAttribute('playsinline', '');
      card.appendChild(v);
      const acts = el('div', 'acts');
      let canShare = false;
      try { canShare = !!(navigator.canShare && navigator.canShare({ files: [file] })); } catch (e) { canShare = false; }
      if (canShare) acts.appendChild(btn('Share clip', 'btn-gold', async () => { try { await navigator.share({ files: [file], text: 'One swipe in Reefturn. ' + Share.url() }); } catch (e) { /* closed */ } }));
      const a = el('a', 'btn ' + (canShare ? 'btn-glass' : 'btn-gold'), 'Save clip'); a.href = url; a.download = file.name;
      acts.appendChild(a);
      acts.appendChild(btn('Done', 'btn-glass', () => { Modal.close(); URL.revokeObjectURL(url); s.reshow(); }));
      card.appendChild(acts);
    }, { locked: true });
  },
};

function moveSummary(s, res) {
  const e = s.engine, parts = [`Plus ${fmt(res.gained)} points`];
  if (res.surge) parts.unshift('Tide Surge from the ' + res.surge);
  if (res.loop) parts.unshift('Whirlpool');
  if (res.cascades) parts.push(`chain times ${res.cascades + 1}`);
  if (res.created.length) parts.push('grew a ' + res.created.map(x => SP_NAME[x]).join(' and a '));
  if (res.combo) parts.push((C.SPECIALS.find(q => q.key === res.combo) || {}).name + ' combo');
  let t = parts.join(', ') + '.';
  if (e.movesLeft !== Infinity && s.mode !== 'onemove') t += ` ${Math.max(0, e.movesLeft)} moves left.`;
  if (s.mode === 'adventure') { const open = e.goals.filter(g => g.have < g.n); if (open.length) t += ' ' + open.map(g => `${goalShort(g)}: ${g.n - g.have} to go`).join(', ') + '.'; }
  return t;
}
const GOAL_SHORT = { score: 'Points', special: 'Specials', kelp: 'Kelp', loop: 'Whirlpools', combo: 'Combos', chain: 'Longest chain' };
function goalShort(g) { return g.t === 'color' ? C.BLOOMLINGS[g.col].name : GOAL_SHORT[g.t] || g.t[0].toUpperCase() + g.t.slice(1) + 's'; }
const COLOR_WORD = ['pink', 'yellow', 'green', 'blue', 'purple', 'orange'];
const shapeWord = col => C.BLOOMLINGS[col].kind.replace(' Bloomling', '').toLowerCase();
function describeCell(r, c) {
  const e = App.cur && App.cur.engine; if (!e) return '';
  const x = e.grid[r][c], pos = `Row ${r + 1}, column ${c + 1}: `;
  if (!x) return pos + (e.isVoid && e.isVoid(r, c) ? 'a gap in the reef' : 'empty');
  if (x.k === 'kelp') return pos + 'kelp, grows if a move cuts none';
  if (x.k === 'rock') return pos + `reef rock, ${x.hp} hit${x.hp > 1 ? 's' : ''} left`;
  if (x.k === 'pearl') return pos + 'pearl';
  const name = x.sp === 'prism' ? 'Prism, matches any colour' : `${C.BLOOMLINGS[x.col].name}, ${COLOR_WORD[x.col]} ${shapeWord(x.col)}` + (x.sp ? ', ' + SP_NAME[x.sp] : '');
  return pos + name + (x.bub ? ', asleep in a bubble' : '') + (e.frost[r][c] ? ', on frost' : '');
}
function statsGrid(rows) {
  const g = el('div', 'stats');
  for (const [k, v] of rows) { const d = el('div'); d.append(el('b', null, String(v)), el('span', null, k)); g.appendChild(d); }
  return g;
}
function goalText(g) {
  switch (g.t) {
    case 'score': return 'Score ' + fmt(g.n);
    case 'color': return `Collect ${g.n} ${C.BLOOMLINGS[g.col].name}`;
    case 'bubble': return `Pop ${g.n} bubbles`;
    case 'rock': return `Break ${g.n} rocks`;
    case 'frost': return `Thaw ${g.n} frost`;
    case 'pearl': return g.shore ? `Wash ${g.n} pearls ashore ${SHORE_ARROW[g.shore]}` : `Rescue ${g.n} pearls`;
    case 'special': return `Unleash ${g.n} specials`;
    case 'kelp': return `Cut all the kelp (${g.n})`;
    case 'loop': return `Close ${g.n} Whirlpool${g.n > 1 ? 's' : ''}`;
    case 'combo': return `Fire ${g.n} combo${g.n > 1 ? 's' : ''}`;
    case 'chain': return `Link ${g.n} in one swipe`;
  }
  return '';
}
// the win card's peek at the next level: a guardian, a friend not met yet, a new world, or a new idea
function upNext(i) {
  if (i >= C.LEVEL_COUNT) return null;
  const N = C.buildLevel(i), w = C.WORLDS[N.world], box = el('div', 'upnext');
  const add = (art, html) => { if (art) box.appendChild(art); const t = el('span'); t.innerHTML = '<small>Up next</small>' + html; box.appendChild(t); return box; };
  if (N.boss) { const G = C.GUARDIANS[N.world]; return add(Art.portrait(G, 40), `${esc(G.name)} waits at the heart of the reef`); }
  // the next level's own cast: C.BLOOMLINGS still holds this level's until the next one starts
  const keys = C.castKeys(N.world, i), fresh = N.palette.map(c => C.CAST.find(b => b.key === keys[c])).find(b => b && !Save.data.seen.includes(b.key));
  if (fresh) { const pc = Art.portrait(fresh, 40); pc.classList.add('mystery'); return add(pc, 'A new friend joins the reef'); }
  if (i % 10 === 0) return add(null, `A new world: <b>${esc(w.name)}</b>`);
  if (LEVEL_TIPS[i]) return add(null, LEVEL_TIPS[i]);
  return null;
}
function startLevel(i) {
  new Session('adventure', { index: i }).start();
}

/* ---------------- tutorial ---------------- */
const LESSONS = [
  { coach: 'Swipe the <b>3 glowing</b> ones. Corners link!', seed: 2,
    layout: ['.......', '.......', '.......', '.......', '..13...', '..2233.', '1121...'], path: [[5, 2], [5, 3], [6, 2]], dir: 'down',
    after: 'Swipe ended <b>down ↓</b>, so the tide fell <b>down</b>' },
  { coach: 'Drag <b>left ←</b> past the end, then let go', seed: 5,
    layout: ['.......', '.......', '.33003.', '.1101..', '.......', '.......', '.......'], path: [[2, 4], [2, 3], [3, 3]], dir: 'left',
    after: '<b>Gold glow</b> = chain reaction' },
  { coach: 'Link the <b>Ripple</b> to fire it', seed: 30,
    layout: ['.......', '.......', '...2...', '..22...', '.......', '.......', '.......'], specials: [{ r: 3, c: 3, sp: 'rh' }], path: [[3, 2], [3, 3], [2, 3]], dir: null,
    after: 'Link 4, 5, 6 for powers. <b>Go!</b>' },
];
class Tutorial {
  constructor() { this.mode = 'tutorial'; this.i = 0; this.next = null; }
  title() { return 'Learn the tide'; }
  start() {
    App.cur = this;
    this.t0 = performance.now();
    App.chainT0 = this.t0; App.firstChainPending = true;
    Telemetry.track('tutorial_start');
    backdrop.seaSkip = true; view.raresOn = false;
    backdrop.setWorld(C.WORLDS[0]); C.setCast(0);
    UI.show('game');
    view.resize();
    this.load();
  }
  load() {
    const L = LESSONS[this.i];
    this.engine = new TideEngine({ seed: L.seed, palette: [0, 1, 2, 3], layout: L.layout, specials: L.specials, stars: false });
    view.trail = TRAILS.find(t => t.id === Save.data.trail) || null;
    view.load(this.engine, true);
    view.noPreview = false;
    view.guide = { path: L.path, dir: L.dir };
    Telemetry.track('tutorial_step', { i: this.i });
    Speak.say(`Lesson ${this.i + 1} of ${LESSONS.length}. ${L.coach.replace(/<[^>]+>/g, '')}.`);
    view.blocked = false;
    HUD.setup(this);
    this.tipText = this.i === 1 ? 'The <b>arrow</b> = tide' : 'Last swipe direction = <b>tide</b>';
    HUD.tip(this.tipText);
    this.coach(L.coach, false);
  }
  coach(html, done) {
    const p = $('#tut');
    const wasHidden = p.classList.contains('hidden');
    p.classList.remove('hidden', 'dim'); p.classList.toggle('done', !!done);
    p.innerHTML = `<span class="step">${done ? '✓' : this.i + 1}</span><span class="msg">${html}</span>`;
    if (!done) {
      const sk = el('button', 'skip', 'Skip');
      sk.addEventListener('click', e => { e.stopPropagation(); Sound.ui(); Telemetry.track('tutorial_skip', { i: this.i }); this.finish(true); });
      p.appendChild(sk);
    }
    if (wasHidden) requestAnimationFrame(() => view.resize());
  }
  onMove(path, dir) {
    const res = this.engine.play(path, dir);
    if (!res) return;
    view.guide = null;
    HUD.compass(dir);
    $('#tut').classList.add('dim');
    view.play(res.steps, () => {
      if (App.cur !== this) return;
      view.blocked = true;
      if (this.i === 0) { Object.assign(Save.data.tips, { coach_chain: 1, coach_tide: 1, coach_diagonal: 1 }); Save.save(); }
      this.coach(LESSONS[this.i].after, true);
      Speak.say(LESSONS[this.i].after.replace(/<[^>]+>/g, ''));
      this.next = () => {
        this.next = null; clearTimeout(this.timer);
        this.i++;
        if (this.i >= LESSONS.length) this.finish(); else this.load();
      };
      this.timer = setTimeout(() => this.next && App.cur === this && this.next(), 1900);
    });
  }
  onBlockedTap() { if (this.next) this.next(); }
  onStep() {}
  onGuideMiss(kind) {
    const L = LESSONS[this.i];
    this.coach(kind === 'dir' ? `Almost! Drag <b>${WORD[L.dir].toLowerCase()} ${ARROW[L.dir]}</b> past the end` : 'Follow the dots', false);
  }
  restart() { this.load(); }
  quit() { clearTimeout(this.timer); $('#tut').classList.add('hidden'); view.guide = null; UI.show('title'); App.cur = null; requestAnimationFrame(() => view.resize()); }
  finish(skipped) {
    clearTimeout(this.timer); this.next = null;
    if (!skipped) Telemetry.track('tutorial_done', { sec: Math.round((performance.now() - this.t0) / 1000) });
    Save.data.tutorial = true; Save.save();
    $('#tut').classList.add('hidden'); view.guide = null; App.cur = null;
    // a new player who opened a friend's challenge goes straight to it after the lesson
    if (App.afterTutorial) { const f = App.afterTutorial; App.afterTutorial = null; return f(); }
    new Session('adventure', { index: 0 }).start();
  }
}

/* ---------------- journal ---------------- */
function renderJournal(tab) {
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.dataset.tab === tab));
  const body = $('#j-body'); body.innerHTML = '';
  const wrap = el('div', 'j-wrap'); body.appendChild(wrap);
  if (tab === 'bloom') {
    wrap.appendChild(el('h3', 'j-sec', 'Bloomlings'));
    const grid = el('div', 'cards');
    C.CAST.forEach(b => {
      const seen = Save.data.seen.includes(b.key);
      // where you'll meet them: the first world whose reef has them
      const home = C.WORLDS.findIndex((w, wi) => C.castKeys(wi, 1).includes(b.key) || C.castKeys(wi, 0).includes(b.key));
      const card = el('button', 'card' + (seen ? '' : ' locked'));
      card.append(seen ? Art.portrait(b, 76, { look: Life.look(b.key) }) : Art.silhouette(76), el('b', null, seen ? b.name : '???'), el('small', null, seen ? PERSONA[b.key].trait : 'Meet in ' + C.WORLDS[Math.max(0, home)].name));
      if (seen) { card.appendChild(hearts(Life.level(b.key))); card.addEventListener('click', () => { Sound.ui(); friendCard(b.key); }); }
      grid.appendChild(card);
    });
    wrap.appendChild(grid);
    wrap.appendChild(el('h3', 'j-sec', 'Guardians of the deep'));
    const g2 = el('div', 'cards');
    C.WORLDS.forEach((w, wi) => {
      const g = C.GUARDIANS[w.guardian], got = Save.worldDone(wi);
      const card = el('button', 'card' + (got ? '' : ' locked'));
      card.append(got ? Art.portrait(g, 76, { crown: true }) : Art.silhouette(76), el('b', null, got ? g.name : '???'), el('small', null, got ? w.name : 'Restore ' + w.name));
      if (got) card.addEventListener('click', () => loreModal(g, 'Guardian of ' + w.name, true));
      g2.appendChild(card);
    });
    wrap.appendChild(g2);
  } else if (tab === 'special') {
    const list = el('div', 'list');
    C.SPECIALS.forEach(s => {
      const got = !!Save.data.found[s.key];
      const row = el('div', 'row' + (got ? ' got' : ' locked'));
      const ic = el('div', 'ic'); ic.appendChild(got ? specialIcon(s.key, 56) : Art.silhouette(50));
      const tx = el('div'); tx.append(el('b', null, got ? s.name : 'Undiscovered'));
      if (got) tx.append(el('span', 'how', s.how));
      tx.append(el('p', null, got ? s.what : 'Hint: ' + s.how));
      row.append(ic, tx);
      list.appendChild(row);
    });
    wrap.appendChild(list);
  } else if (tab === 'ach') {
    const n = ACH.filter(a => Save.data.ach[a.id]).length;
    wrap.appendChild(el('h3', 'j-sec', `${n} of ${ACH.length} earned`));
    const list = el('div', 'list');
    ACH.forEach(a => {
      const got = !!Save.data.ach[a.id];
      const row = el('div', 'row' + (got ? ' got' : ''));
      const ic = el('div', 'ic'); ic.appendChild(Art.iconCanvas(44, (ctx, s) => Art.starShape(ctx, s / 2, s / 2, s * 0.44, got ? '#ffd84d' : 'rgba(255,255,255,0.15)', got ? '#b25e00' : 'rgba(255,255,255,0.3)')));
      const tx = el('div'); tx.append(el('b', null, a.name), el('p', null, a.desc));
      row.append(ic, tx);
      if (got) row.appendChild(el('span', 'tag', 'Earned'));
      list.appendChild(row);
    });
    wrap.appendChild(list);
  } else {
    // Style: everything you've collected to make the reef your own
    const seasNow = Seasons.progress();
    const got = SEAS.filter(x => x.ok()).length + TRAILS.filter(t => t.ok()).length + C.CAST.reduce((a, b) => a + VARIANTS.filter(v => Life.hasRare(b.key, v.key)).length, 0) + DECOR.filter(d => d.ok()).length;
    const all = SEAS.length + TRAILS.length + C.CAST.length * VARIANTS.length + DECOR.length;
    wrap.appendChild(el('p', 'j-note j-total', `Collected ${got} of ${all}: seas, trails, rare looks and decorations. Everything is earned by playing.`));
    // this season
    const seasonSea = SEAS.find(x => x.id === seasNow.def.sea);
    const sb = el('div', 'season' + (seasNow.done ? ' done' : ''));
    sb.append(seaSwatch(seasonSea, 54));
    const st = el('div');
    st.append(el('b', null, `${seasNow.def.name}: ${seasonSea.name}`), el('p', null, seasNow.done ? 'Collected. Its sea, trail and decoration are yours to keep.' : `Play a daily (the Daily Tide or the Daily One Move) on ${seasNow.need} days this ${seasNow.def.name.toLowerCase()} to collect its sea, trail and decoration.`));
    if (!seasNow.done) { const bar = el('div', 'restore'), f = el('i'); f.style.width = Math.round(seasNow.n / seasNow.need * 100) + '%'; bar.appendChild(f); st.append(bar, el('small', null, `${seasNow.n} of ${seasNow.need} days`)); }
    sb.appendChild(st); wrap.appendChild(sb);
    // seas
    wrap.appendChild(el('h3', 'j-sec', 'Seas'));
    wrap.appendChild(el('p', 'j-note', 'The scene behind the pool, in every mode but Adventure levels, which keep their world’s colours.'));
    const seas = el('div', 'list');
    SEAS.forEach(sea => {
      const ok = sea.ok(), on = (Save.data.sea || 'world') === sea.id || (sea.id === 'world' && !seaOf());
      if (!ok && sea.season && sea.season !== seasNow.def.id) return;   // other seasons' reefs appear when their season comes round
      const row = el('button', 'row' + (on ? ' got' : '') + (ok ? '' : ' locked'));
      row.style.textAlign = 'left'; row.style.width = '100%';
      const ic = el('div', 'ic'); ic.appendChild(sea.pal ? seaSwatch(sea, 48) : seaSwatch({ pal: PAPER.coral }, 48));
      const tx = el('div'); tx.append(el('b', null, sea.name), el('p', null, ok ? sea.about : sea.need));
      row.append(ic, tx, el('span', 'tag', on ? 'On' : ok ? 'Use' : 'Locked'));
      row.addEventListener('click', () => { if (!ok) { Sound.deny(); return; } Save.data.sea = sea.id; Save.save(); applySea(); Sound.ui(); Telemetry.track('sea_set', { s: sea.id }); renderJournal('style'); });
      seas.appendChild(row);
    });
    wrap.appendChild(seas);
    // trails
    const pl = Save.pearls();
    wrap.appendChild(el('h3', 'j-sec', 'Trails for your swipes'));
    wrap.appendChild(el('p', 'j-note', `Weekly pearls: ${pl}. Finish ${C.PEARL_DAYS} Daily Tides in a week (Monday to Sunday) for a pearl; missing a day never costs you one.`));
    const list = el('div', 'list');
    TRAILS.forEach(t => {
      const ok = t.ok(), on = Save.data.trail === t.id;
      if (!ok && t.season && t.season !== seasNow.def.id) return;
      const row = el('button', 'row' + (on ? ' got' : '') + (ok ? '' : ' locked'));
      row.style.textAlign = 'left'; row.style.width = '100%';
      const ic = el('div', 'ic'); const sw = el('div', 'swatch');
      sw.style.background = t.rainbow ? 'linear-gradient(90deg,#ff4f7a,#ffcf33,#43dd7a,#3aa8ff,#b07bff)' : t.colors ? `linear-gradient(90deg,${t.colors.join(',')})` : 'linear-gradient(90deg,#ff4f7a,#3aa8ff)';
      ic.appendChild(sw);
      const tx = el('div'); tx.append(el('b', null, t.name), el('p', null, t.id === 'glow' ? 'Takes the colour of what you link' : t.fx && ok ? 'Leaves a little something in the water as you swipe.' : t.need));
      row.append(ic, tx, el('span', 'tag', on ? 'Equipped' : ok ? 'Use' : 'Locked'));
      row.addEventListener('click', () => { if (!ok) { Sound.deny(); return; } Save.data.trail = t.id; Save.save(); Sound.ui(); renderJournal('style'); });
      list.appendChild(row);
    });
    wrap.appendChild(list);
    // rare looks
    wrap.appendChild(el('h3', 'j-sec', 'Rare looks'));
    wrap.appendChild(el('p', 'j-note', 'Now and then a rare Bloomling turns up on the board, ringed in gold. Clear it before the game ends and it comes home wearing that look. Tap a friend to choose what they wear.'));
    const looks = el('div', 'looks');
    C.CAST.forEach(b => {
      const seen = Save.data.seen.includes(b.key);
      const row = el('button', 'look-row' + (seen ? '' : ' locked'));
      row.appendChild(seen ? Art.portrait(b, 44, { look: Life.look(b.key) }) : Art.silhouette(44));
      row.appendChild(el('b', null, seen ? b.name : '???'));
      const chips = el('span', 'look-chips');
      VARIANTS.forEach(v => { const c = el('i', Life.hasRare(b.key, v.key) ? 'on ' + v.key : ''); c.title = v.name; chips.appendChild(c); });
      row.appendChild(chips);
      row.setAttribute('aria-label', seen ? `${b.name}: ${VARIANTS.filter(v => Life.hasRare(b.key, v.key)).map(v => v.name).join(', ') || 'no rare looks yet'}` : 'Not met yet');
      if (seen) row.addEventListener('click', () => { Sound.ui(); friendCard(b.key); });
      looks.appendChild(row);
    });
    wrap.appendChild(looks);
  }
}
function loreModal(spec, sub, crown) {
  Modal.open(card => {
    const pc = Art.portrait(spec, 140, { crown, mood: 'sel' }); pc.style.display = 'block'; pc.style.margin = '0 auto';
    card.append(pc, el('h2', null, spec.name), el('p', null, sub), el('p', null, spec.lore));
    const acts = el('div', 'acts'); acts.appendChild(btn('Close', 'btn-glass', () => Modal.close())); card.appendChild(acts);
  });
}

/* ---------------- settings, pause, how-to ---------------- */
function settingsModal(fromPause) {
  Modal.open(card => {
    card.appendChild(el('h2', null, 'Settings'));
    const s = el('div', 'settings');
    s.append(toggleRow('Sound effects', 'sfx'),
      volumeRow('Effects volume', 'sfxVolume', v => Sound.setSfx(Save.data.settings.sfx, v)),
      toggleRow('Music', 'music'),
      volumeRow('Music volume', 'musicVolume', v => Sound.setMusic(Save.data.settings.music, v)));
    const preview = el('button', 'btn btn-glass', 'Preview audio');
    preview.addEventListener('click', () => Sound.previewMix());
    s.append(preview, toggleRow('Vibration', 'haptics'), toggleRow('Reduced motion', 'reduced'), toggleRow('Colour-blind symbols', 'symbols', () => { if (UI.cur === 'game' && App.cur) HUD.setup(App.cur); }));
    // phone apps only: one note a day when the Daily One Move hasn't been played
    if (Remind.available) {
      const rt = el('button', 'toggle'); rt.setAttribute('role', 'switch'); rt.append(el('span', null, 'Daily reminder'), el('i'));
      const sync = () => rt.setAttribute('aria-checked', String(Remind.on)); sync();
      rt.addEventListener('click', async () => { Sound.ui(); await Remind.set(!Remind.on); sync(); });
      s.appendChild(rt);
    }
    const gRow = el('div', 'seg-row'); gRow.appendChild(el('span', null, 'Graphics'));
    const seg = el('div', 'seg'); seg.setAttribute('role', 'radiogroup'); seg.setAttribute('aria-label', 'Graphics');
    const opts = [['auto', 'Auto'], ['high', 'Best'], ['saver', 'Saver']];
    const paint = () => seg.querySelectorAll('button').forEach(b => { const on = b.dataset.k === (Save.data.settings.graphics || 'auto'); b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
    for (const [k, lbl] of opts) {
      const b = el('button', 'seg-b', lbl); b.dataset.k = k; b.setAttribute('role', 'radio');
      b.addEventListener('click', () => { Save.data.settings.graphics = k; Save.save(); applySettings(); paint(); Sound.ui(); });
      seg.appendChild(b);
    }
    paint(); gRow.appendChild(seg); s.appendChild(gRow);
    const nm = el('label', 'name-row'); nm.appendChild(el('span', null, 'Your name in challenges'));
    const inp = el('input', 'name-in'); inp.type = 'text'; inp.maxLength = 16; inp.placeholder = 'Anonymous'; inp.value = Save.data.name || ''; inp.autocomplete = 'nickname';
    inp.addEventListener('change', () => { Save.data.name = cleanName(inp.value); inp.value = Save.data.name; Save.data.tips.named = 1; Save.save(); });
    nm.appendChild(inp); s.appendChild(nm);
    card.appendChild(s);
    const cl = el('p', 'cloud', Cloud.label()); card.appendChild(cl);
    Cloud.onChange = () => { cl.textContent = Cloud.label(); };
    const acts = el('div', 'acts');
    acts.appendChild(btn('Done', 'btn-gold', () => { Modal.close(); if (fromPause) pauseModal(); }));
    if (!fromPause) {
      const two = el('div', 'two');
      two.append(btn('Move progress', 'btn-glass', () => { Modal.close(); backupModal(); }), btn('Device check', 'btn-glass', () => { Modal.close(); deviceCheckModal(); }));
      const two2 = el('div', 'two');
      two2.append(btn('Playtest report', 'btn-glass', () => { Modal.close(); reportModal(); }), btn('Replay tutorial', 'btn-glass', () => { Modal.close(); new Tutorial().start(); }));
      acts.append(two, two2);
      const reset = btn('Reset progress', 'btn-glass', () => {
        if (reset.dataset.armed) {
          const settings = Save.data.settings; Save.data = Save.defaults(); Save.data.settings = settings; Save.save();
          Modal.close(); refreshTitle(); toast('Progress reset', 'A fresh ocean awaits');
        } else { reset.dataset.armed = '1'; reset.textContent = 'Tap again to erase all progress'; reset.style.color = 'var(--coraldk)'; }
      });
      acts.appendChild(reset);
    }
    card.appendChild(acts);
  }, { onClose: () => { Cloud.onChange = null; } });
}
async function copyText(text, button, area) {
  try { await navigator.clipboard.writeText(text); button.textContent = 'Copied!'; }
  catch (e) { if (area) { area.focus(); area.select(); } button.textContent = 'Selected. Copy it now'; }
}
function backupModal() {
  Modal.open(card => {
    card.append(el('h2', null, 'Move your progress'));
    card.appendChild(el('p', null, Cloud.state === 'on' ? 'You’re signed in, so your progress already follows your Claude account. This code is a spare copy.' : 'Copy this code, then paste it into Reefturn on your other device.'));
    const out = el('textarea', 'code'); out.readOnly = true; out.rows = 3; out.id = 'backup-code'; out.setAttribute('aria-label', 'Your backup code'); out.value = 'Making your code…';
    card.appendChild(out);
    Codes.encode(progressOf(Save.data)).then(c => { out.value = c; }).catch(() => { out.value = 'This browser can’t make a code.'; });
    const copy = btn('Copy code', 'btn-gold', () => copyText(out.value, copy, out));
    const a1 = el('div', 'acts'); a1.appendChild(copy); card.appendChild(a1);
    card.appendChild(el('h3', 'sub', 'Restore from a code'));
    const inp = el('textarea', 'code'); inp.rows = 3; inp.id = 'restore-code'; inp.placeholder = 'Paste a code that starts with TIDE1'; inp.setAttribute('aria-label', 'Paste a backup code');
    const msg = el('p', 'msg'); msg.setAttribute('role', 'status');
    card.append(inp, msg);
    const a2 = el('div', 'acts');
    a2.appendChild(btn('Restore', 'btn-aqua', async () => {
      try {
        const obj = await Codes.decode(inp.value);
        const before = Save.totalStars();
        const merged = mergeProgress(Save.data, obj); merged.settings = Save.data.settings;
        Save.data = merged; Save.save(); refreshTitle();
        msg.textContent = `Restored: ${Save.totalStars()} level stars (before: ${before}) and ${Save.omStars()} puzzle stars. Nothing you already had was lost.`;
        Telemetry.track('restore_code');
      } catch (e) { msg.textContent = e && e.message ? e.message : 'That code didn’t work.'; }
    }));
    a2.appendChild(btn('Close', 'btn-glass', () => Modal.close()));
    card.appendChild(a2);
  });
}
function reportModal() {
  Modal.open(card => {
    card.append(el('h2', null, 'Playtest report'), el('p', null, 'Everything here stays on this device until you copy it. Share it with the developer after a playtest.'));
    const out = el('textarea', 'code report'); out.readOnly = true; out.rows = 12; out.id = 'report-text'; out.value = Telemetry.report(); out.setAttribute('aria-label', 'Playtest report');
    card.appendChild(out);
    const acts = el('div', 'acts');
    const copy = btn('Copy report', 'btn-gold', () => copyText(out.value, copy, out));
    acts.appendChild(copy);
    const two = el('div', 'two');
    const clr = btn('Clear data', 'btn-glass', () => { if (clr.dataset.armed) { Telemetry.clear(); out.value = Telemetry.report(); clr.textContent = 'Cleared'; } else { clr.dataset.armed = '1'; clr.textContent = 'Tap to confirm'; } });
    two.append(clr, btn('Close', 'btn-glass', () => Modal.close()));
    acts.appendChild(two);
    card.appendChild(acts);
  });
}
function deviceCheckModal() {
  const rows = {}, res = {};
  Modal.open(card => {
    card.append(el('h2', null, 'Device check'), el('p', null, 'Run this on the phone you want to test. It takes about five seconds.'));
    const list = el('div', 'dc');
    const add = (k, label) => { const r = el('div', 'dc-row'); const v = el('span', 'dc-v', 'Checking…'); r.append(el('b', null, label), v); list.appendChild(r); rows[k] = v; };
    add('screen', 'Screen'); add('storage', 'Saving'); add('cloud', 'Account sync'); add('gfx', 'Graphics'); add('sound', 'Sound'); add('haptic', 'Vibration');
    card.appendChild(list);
    const stage = el('div', 'stage dc-stage'); const wrap = el('div', 'board-wrap'); const cv = el('canvas'); cv.setAttribute('aria-hidden', 'true');
    wrap.appendChild(cv); stage.appendChild(wrap); card.appendChild(stage);
    const ask = (k, q) => {
      const v = rows[k]; v.textContent = q + ' ';
      for (const [lbl, val] of [['Yes', 'yes'], ['No', 'no']]) {
        const b = el('button', 'mini', lbl);
        b.addEventListener('click', () => { res[k + '_heard'] = val; v.textContent = val === 'yes' ? (k === 'sound' ? 'Working' : 'Working') : (k === 'sound' ? 'Not heard: check the silent switch and volume' : 'Not felt on this device'); });
        v.appendChild(b);
      }
    };
    const acts = el('div', 'acts');
    const two = el('div', 'two');
    two.append(btn('Play test sound', 'btn-glass', () => { Sound.unlock(); setTimeout(() => Sound.win(), 120); res.audio = Sound.state; ask('sound', 'Did you hear a tune?'); }),
      btn('Test vibration', 'btn-glass', () => { const was = Haptic.on; Haptic.on = true; Haptic.tap([40, 60, 40]); Haptic.on = was; ask('haptic', 'Did you feel it?'); }));
    acts.appendChild(two);
    const copy = btn('Copy results', 'btn-gold', () => copyText(deviceReport(res), copy));
    acts.appendChild(copy);
    acts.appendChild(btn('Close', 'btn-glass', () => Modal.close()));
    card.appendChild(acts);
    const dpr = +(window.devicePixelRatio || 1).toFixed(2), touch = navigator.maxTouchPoints > 0;
    res.screen = `${innerWidth}×${innerHeight} at ${dpr}x, ${touch ? 'touch' : 'mouse'}`;
    rows.screen.textContent = res.screen;
    let ok = false; try { localStorage.setItem('tidebloom.probe', '1'); ok = localStorage.getItem('tidebloom.probe') === '1'; localStorage.removeItem('tidebloom.probe'); } catch (e) { ok = false; }
    res.storage = ok ? 'works' : 'blocked'; rows.storage.textContent = ok ? 'Works on this device' : 'Blocked here (private browsing?). Use a backup code.';
    res.cloud = Cloud.state; rows.cloud.textContent = ({ on: 'Syncing to your account', connecting: 'Connecting…', local: 'This device only', readonly: 'This device only', error: 'Account unreachable right now', off: 'This device only' })[Cloud.state];
    res.haptic = Haptic.method; rows.haptic.textContent = Haptic.method === 'none' ? 'Not supported in this browser' : Haptic.method;
    rows.sound.textContent = 'Tap “Play test sound”';
    requestAnimationFrame(() => runBench(wrap, cv, rows.gfx, res));
  }, { onClose: () => { App.bench = null; } });
}
function runBench(wrap, cv, out, res) {
  const bv = new BoardView(cv, wrap); wrap.tabIndex = -1;
  bv.lite = view.lite; bv.dprCap = view.dprCap; bv.reduced = false;
  bv.resize();
  const e = new TideEngine({ seed: 77, palette: [0, 1, 2, 3, 4], moves: 99 });
  bv.load(e, false);
  const times = []; let last = 0; const t0 = performance.now();
  out.textContent = 'Measuring…';
  App.bench = {
    view: bv,
    tick(now) {
      if (last) times.push(now - last);
      last = now;
      if (!bv.locked) { e.movesLeft = 10; const r = e.bloomRush(); bv.play(r.steps, () => {}); }
      if (now - t0 > 4500) {
        App.bench = null;
        const s = times.slice(10).sort((a, b) => a - b);
        const fps = s.length ? 1000 / median(s) : 0, p95 = s.length ? s[Math.floor(s.length * 0.95)] : 0;
        res.fps = Math.round(fps); res.p95 = Math.round(p95); res.lite = view.lite;
        let verdict = fps >= 50 ? `Smooth, ${res.fps} fps` : fps >= 35 ? `Playable, ${res.fps} fps` : `Struggling, ${res.fps} fps`;
        if (fps < 40 && (Save.data.settings.graphics || 'auto') === 'auto' && !view.lite) { Perf.autoLite = true; applyLite(true); verdict += '. Battery saver is now on.'; res.autoLite = true; }
        out.textContent = verdict + ` (slowest frames ${res.p95} ms)`;
        Telemetry.track('device_check', { fps: res.fps, p95: res.p95 });
      }
    },
  };
}
function deviceReport(res) {
  const L = ['REEFTURN DEVICE CHECK', new Date().toLocaleString()];
  L.push(`Build: ${Telemetry.build}`, `Screen: ${res.screen}`, `Saving: ${res.storage}`, `Account sync: ${res.cloud}`);
  L.push(`Graphics: ${res.fps != null ? res.fps + ' fps, slowest frames ' + res.p95 + ' ms' : 'not finished'}${view.lite ? ', battery saver on' : ''}`);
  L.push(`Sound: context ${res.audio || Sound.state}, heard: ${res.sound_heard || 'not tested'}`);
  L.push(`Vibration: ${res.haptic}, felt: ${res.haptic_heard || 'not tested'}`);
  L.push(`In-game frame rate: ${Perf.frames.length ? Math.round(Perf.fps()) + ' fps' : 'no game played yet this visit'}`);
  L.push(`Settings: ${JSON.stringify(Save.data.settings)}`);
  L.push(navigator.userAgent || '');
  return L.join('\n');
}
// one 'back' for Escape and the Android back button. Returns false only on the title screen.
function goBack() {
  if (Coach.on) { Coach.next(); return true; }
  if (Modal.isOpen) { if (Modal.dismissable) Modal.close(); return true; }
  if (UI.cur === 'game') { pauseModal(); return true; }
  if (UI.cur !== 'title') { Sound.ui(); UI.show('title'); return true; }
  return false;
}
function pauseModal() {
  const s = App.cur;
  if (!s) return;
  view.blocked = true;
  Modal.open(card => {
    card.append(el('p', null, s.title()), el('h2', null, 'Paused'));
    if (s.mode === 'adventure' && s.banks) card.appendChild(masteryChip(C.masteryFor(s.level), !!Save.data.mastery[s.level.index], false));
    if (s.mode === 'weekly') { const tw = el('p', 'small-note'); tw.innerHTML = s.twist.rule; card.appendChild(tw); }
    if (s.opt && s.opt.challenge) card.appendChild(el('p', 'small-note', `Beat ${Challenge.who(s.opt.challenge)}: ${fmt(s.opt.challenge.p)} on the same board`));
    const st = el('div', 'settings'); st.append(toggleRow('Sound effects', 'sfx'), toggleRow('Music', 'music'));
    card.appendChild(st);
    const acts = el('div', 'acts');
    acts.appendChild(btn('Resume', 'btn-gold', () => Modal.close()));
    const two = el('div', 'two');
    two.append(btn('Restart', 'btn-glass', () => { Modal.close(); s.restart(); }), btn(s.mode === 'adventure' ? 'World map' : s.mode === 'onemove' ? 'Puzzles' : 'Home', 'btn-glass', () => { Modal.close(); s.quit(); }));
    acts.appendChild(two);
    if (s.mode === 'adventure' || s.mode === 'onemove') acts.appendChild(btn('Home', 'btn-glass', () => { Modal.close(); s.quit(true); }));
    if (s.mode === 'zen' || s.mode === 'endless') acts.appendChild(btn(s.mode === 'zen' ? 'Finish session' : 'End dive', 'btn-glass', () => { Modal.close(); if (s.mode === 'endless') { s.engine.movesLeft = 0; s.endlessEnd(); } else s.quit(); }));
    acts.appendChild(btn('More settings', 'btn-glass', () => { Modal.close(); settingsModal(true); }));
    card.appendChild(acts);
  }, { onClose: () => { if (App.cur === s && !s.over) view.blocked = false; App.idleSince = performance.now(); } });
}
function howtoModal() {
  Modal.open(card => {
    card.appendChild(el('h2', null, 'How to play'));
    const grid = el('div', 'demo-grid');
    ['chain', 'diagonal', 'tide', 'aim', 'ripple', 'pulse', 'prism', 'fire', 'combo', 'loop', 'urchin', 'surge'].forEach(k => {
      const c = el('div', 'demo-card');
      c.append(Demo.make(k, 132), el('b', null, Demo.caption(k)));
      grid.appendChild(c);
    });
    card.appendChild(grid);
    const keys = el('p', 'howto-keys');
    keys.innerHTML = 'Keyboard: <b>arrows</b> move, <b>Space</b> starts, arrows link, <b>Q E Z C</b> link corners, <b>Enter</b> lets go, <b>Shift+arrow</b> aims, <b>S</b> Surge';
    card.appendChild(keys);
    const acts = el('div', 'acts');
    acts.appendChild(btn('Play the tutorial', 'btn-gold', () => { Modal.close(); new Tutorial().start(); }));
    acts.appendChild(btn('Close', 'btn-glass', () => Modal.close()));
    card.appendChild(acts);
  });
}

/* ---------------- title cast ---------------- */
const Cast = {
  cv: null, ctx: null, hop: [0, 0, 0, 0, 0, 0], look: [0, 0],
  init() {
    this.cv = $('#title-cast'); this.ctx = this.cv.getContext('2d');
    this.cv.addEventListener('pointerdown', e => {
      Sound.unlock();
      const r = this.cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
      const i = Math.max(0, Math.min(5, Math.floor(x * 6)));
      this.hop[i] = performance.now(); Sound.link(i * 2); Haptic.tap(8);
    });
    window.addEventListener('pointermove', e => { this.look = [e.clientX / window.innerWidth - 0.5, e.clientY / window.innerHeight - 0.5]; });
  },
  draw(now) {
    const cv = this.cv, r = cv.getBoundingClientRect();
    if (!r.width) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(r.width * dpr) || cv.height !== Math.round(r.height * dpr)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); }
    const ctx = this.ctx; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, r.width, r.height);
    // the friends live in the bottom part of the canvas; the rest is room to hop into
    const t = now / 1000, W = r.width, H = r.height / 1.7, top = r.height - H;
    const size = Math.min(W / 6.9, H * 0.62);
    const order = [3, 0, 1, 4, 2, 5];
    order.forEach((col, i) => {
      const x = W * (i + 0.5) / 6;
      let y = top + H * 0.58 + Math.sin(t * 1.6 + i * 1.1) * H * 0.05 + (i % 2 ? -H * 0.08 : H * 0.06);
      const hk = (now - this.hop[i]) / 600;
      if (hk >= 0 && hk < 1) y -= Math.sin(hk * Math.PI) * H * 0.35;
      const blink = ((t + i * 0.77) % 4.3) < 0.14 ? 1 : 0;
      Art.creature(ctx, x, y, size, { col }, { t: t + i, dpr, gx: this.look[0] * 2, gy: this.look[1] * 2, blink, mood: hk >= 0 && hk < 1 ? 'sel' : 'idle', rot: Math.sin(t * 1.3 + i) * 0.06, look: C.BLOOMLINGS[col] && Life.look(C.BLOOMLINGS[col].key) });
    });
  },
};

/* ---------------- the tide pool: a home where the friends you've met swim, decorated with things you've earned ---------------- */
// decorations are paper cut-outs (cutPath and cutShape live in style.js, with the decorations added since)
const DECOR = [
  { id: 'coral', name: 'Branch coral', need: 'Always yours', ok: () => true, w: 0.22,
    svg: cutPath('M50 96V58M50 70C40 62 36 50 28 42M50 60C60 52 62 40 72 32M28 42c-4-8-3-16 2-22M72 32c4-8 3-14-2-20M40 54c-8-2-14-7-17-14', '#ff7e8e', 9) },
  { id: 'shell', name: 'Spiral shell', need: 'Always yours', ok: () => true, w: 0.14,
    svg: cutShape('M14 78C10 52 28 22 56 18c22-3 34 14 30 32-4 20-22 34-46 36-12 1-22-2-26-8z', '#ffd9bb') + cutPath('M30 74c0-18 12-36 30-38 12-1 18 8 16 18-2 10-12 16-22 15-8-1-11-8-8-13 2-4 8-4 9 0', '#ad4706', 2) },
  { id: 'kelp', name: 'Kelp forest', need: 'Collect 10 stars', ok: () => Save.totalStars() >= 10, w: 0.26,
    svg: cutPath('M30 98C22 76 38 62 30 42 24 26 34 12 30 4', '#43a866', 8) + cutPath('M52 98c8-20-6-34 2-52 6-14-2-26 4-38', '#2f8a57', 9) + cutPath('M72 98c-6-16 8-28 0-44', '#6cc48a', 7) },
  { id: 'castle', name: 'Sandcastle', need: 'Restore Coral Cove', ok: () => !!Save.data.ach.w0, w: 0.28,
    svg: cutShape('M10 94V56h14v-10h10v10h10V40h12v16h10V46h10v10h14v38z', '#f0c06a') + cutShape('M42 94V76a8 8 0 0 1 16 0v18z', '#b9862c') + cutPath('M50 40V16', INK_, 1) + cutShape('M50 16l16 6-16 6z', '#d63a46') },
  { id: 'chest', name: 'Treasure chest', need: 'Earn a weekly pearl', ok: () => Save.pearls() >= 1, w: 0.22,
    svg: cutShape('M12 50h76v40H12z', '#a86a3a') + cutShape('M14 50C14 28 86 28 86 50z', '#c98a52') + cutShape('M44 54h12v14H44z', '#f0c06a') + '<circle cx="34" cy="38" r="6" fill="#fff" stroke="#173033" stroke-width="3"/><circle cx="62" cy="36" r="5" fill="#ffd6f0" stroke="#173033" stroke-width="3"/>' },
  { id: 'anchor', name: 'Anchor', need: 'Collect 40 stars', ok: () => Save.totalStars() >= 40, w: 0.2,
    svg: cutPath('M50 18v70M30 34h40M18 62c4 18 18 28 32 28s28-10 32-28', '#5f8fa8', 8) + '<circle cx="50" cy="14" r="9" fill="none" stroke="#173033" stroke-width="10"/><circle cx="50" cy="14" r="9" fill="none" stroke="#5f8fa8" stroke-width="4"/>' },
  { id: 'arch', name: 'Rock arch', need: 'Restore the Forgotten Reef', ok: () => !!Save.data.ach.w2, w: 0.3,
    svg: cutShape('M6 96C6 40 26 14 50 14s44 26 44 82H74C74 60 64 42 50 42S26 60 26 96z', '#8fa3a8') + cutPath('M20 70c4-4 8-4 10 0M70 56c4-4 8-4 10 0', '#6f8388', 3) },
  { id: 'clam', name: 'Giant clam', need: 'Solve 10 One Move puzzles', ok: () => Save.omSolved() >= 10, w: 0.22,
    svg: cutShape('M8 66C8 40 28 26 50 26s42 14 42 40z', '#b7a6e8') + cutShape('M8 66c6 18 24 26 42 26s36-8 42-26z', '#9d8ad8') + '<circle cx="50" cy="62" r="10" fill="#fff" stroke="#173033" stroke-width="4"/>' },
  { id: 'lantern', name: 'Deep lantern', need: 'Reach depth 5 in Endless', ok: () => (Save.data.endlessDepth || 0) >= 5, w: 0.16,
    svg: cutPath('M50 6v14', INK_, 2) + cutShape('M30 22h40v8H30z', '#5f8fa8') + cutShape('M32 30h36v46a18 18 0 0 1-36 0z', '#fff4b5') + '<circle cx="50" cy="60" r="9" fill="#f0c06a" stroke="#173033" stroke-width="3"/>' },
  { id: 'trophy', name: 'Twist trophy', need: 'Finish a Weekly Twist', ok: () => !!Save.data.ach.weekly, w: 0.17,
    svg: cutShape('M28 14h44v18c0 18-10 30-22 30S28 50 28 32z', '#f0c06a') + cutPath('M28 24c-14 0-14 20 2 22M72 24c14 0 14 20-2 22', '#f0c06a', 5) + cutShape('M44 60h12v16H44z', '#b9862c') + cutShape('M30 76h40v12H30z', '#b9862c') },
  { id: 'scallop', name: 'Golden shell', need: 'Earn 10 level masteries', ok: () => Save.masteryCount() >= 10, w: 0.17,
    svg: cutShape('M50 92L16 40C26 14 74 14 84 40z', '#f0c06a') + cutPath('M50 90L50 22M50 90L32 26M50 90L68 26M50 90L22 40M50 90L78 40', '#b9862c', 2) },
  { id: 'ribbon', name: 'Rival ribbon', need: 'Beat a friend’s challenge', ok: () => !!Save.data.ach.duel, w: 0.15,
    svg: cutShape('M38 56L28 96l12-8 8 10 6-42zM62 56l10 40-12-8-8 10-6-42z', '#d63a46') + '<circle cx="50" cy="38" r="24" fill="#f0c06a" stroke="#173033" stroke-width="4"/><circle cx="50" cy="38" r="13" fill="#d63a46" stroke="#173033" stroke-width="3"/>' },
  { id: 'heart', name: 'Heart stone', need: 'A secret on the title screen', ok: () => !!Save.data.tips.love, w: 0.13,
    svg: cutShape('M50 88S12 64 12 38c0-14 10-24 22-24 8 0 13 4 16 10 3-6 8-10 16-10 12 0 22 10 22 24 0 26-38 50-38 50z', '#ff7e8e') },
].concat(EXTRA_DECOR);
// the Pool itself (friends, the reef growing back, snacks and gifts) lives in life.js

/* ---------------- app ---------------- */
const backdrop = new Backdrop($('#bg'));
const view = new BoardView($('#board'), $('#board-wrap'));
const App = {
  cur: null, idleSince: 0, lastInput: 'pointer', bench: null, firstChainPending: false, chainT0: 0,
  tick(now) {
    HUD.tick();
    const s = this.cur;
    const wait = s && s.mode === 'adventure' && s.level.index < 3 ? 3500 : 6000;
    if (s && s.mode !== 'tutorial' && !s.over && !view.locked && !view.dragging && !view.blocked && !view.hint && !Modal.isOpen && now - this.idleSince > wait) {
      const h = s.engine.findHint(4);
      if (h) view.showHint(h);
    }
  },
};
view.rareRoll = x => Life.roll(x);
view.lookFor = col => { const b = C.BLOOMLINGS[col]; return b ? Life.look(b.key) : null; };
view.cb = {
  onSurgeSide: side => App.cur && App.cur.onSurge && App.cur.onSurge(side),
  onSurgeKey: () => App.cur && App.cur.toggleSurge && App.cur.toggleSurge(),
  onSurgeCancel: () => App.cur && App.cur.cancelSurge && App.cur.cancelSurge(),
  onSurgeAim: side => { HUD.tip(`Wave from the <b>${WORD[side].toLowerCase()}</b>. Lift to send`); Speak.say(`Wave from the ${side}. Enter to send.`); },
  onBig: kind => { const s = C.SPECIALS.find(q => q.key === kind); announce(s ? s.name + '!' : kind, null, COMBO_COLOR[kind]); if (kind === 'whirlpool') Spectacle.onCombo('whirlpool'); },
  onMove: (p, d) => App.cur && App.cur.onMove(p, d),
  onStep: s => App.cur && App.cur.onStep(s),
  onTouch: () => { App.idleSince = performance.now(); },
  onPath: info => {
    if (info.n === 0) { HUD.compass(App.cur ? App.cur.engine.gravity : 'down'); if (App.cur) HUD.tip(App.cur.tipText || TIPS[0]); return; }
    if (info.aim) HUD.compass(info.aim);
    if (info.n < 3) { HUD.tip(`Link <b>${3 - info.n}</b> more to make a match`); if (view.kbFocus) Speak.say(`${info.n} linked. Link ${3 - info.n} more.`); return; }
    const sp = info.loop ? null : TideEngine.specialFor(info.n, info.aim || 'down');
    const grow = info.loop ? `, <b class="hot">Whirlpool</b> swallows <b>${info.blast}</b>` : sp ? `, grows a <b>${SP_NAME[sp]}</b>` : '';
    HUD.tip(info.chain
      ? `<b class="hot">×${info.chain + 1} chain ready</b>, tide <b>${ARROW[info.aim]}</b>${grow}`
      : `<b>${info.n}</b> linked, tide <b>${ARROW[info.aim] || ''} ${(WORD[info.aim] || '').toLowerCase()}</b>${grow}`);
    if (view.kbFocus) Speak.say(`${info.n} linked${info.loop ? ', loop closed, Whirlpool' : ''}, tide ${WORD[info.aim] ? WORD[info.aim].toLowerCase() : ''}${sp ? ', grows a ' + SP_NAME[sp] : ''}${info.chain ? `, chain times ${info.chain + 1} ready` : ''}. Enter to let go.`);
  },
  onShort: (n, path) => {
    if (n === 1 && path && App.cur) {
      const [r, c] = path[0], x = App.cur.engine.grid[r][c];
      if (x && x.sp) { const s = C.SPECIALS.find(q => q.key === SP_KEY[x.sp]); if (s) { HUD.tip(`<b>${s.name}</b>: ${s.what}`); return; } }
    }
    HUD.tip('Link at least <b>3</b> to make a match');
  },
  onCursor: ([r, c]) => Speak.say(describeCell(r, c)),
  onAimBackHint: () => {
    if (Save.data.tips.aimBack) return;
    Save.data.tips.aimBack = 1; Save.save();
    toast('Tip', 'To send the tide back the way you came, start your swipe from the other end.');
  },
  onTapCell: (x, kb) => {
    if (kb && x) Speak.say(x.k === 'rock' ? 'A rock can’t be linked.' : x.k === 'kelp' ? 'Kelp can’t be linked. Match beside it to cut it.' : x.k === 'pearl' ? 'A pearl can’t be linked.' : x.bub ? 'Asleep in a bubble. Clear a match next to it.' : 'Can’t start here.');
    if (!x) return;
    if (x.k === 'c' && x.bub) HUD.tip(OBSTACLE_TIPS.bubble);
    else if (x.k === 'rock') HUD.tip(OBSTACLE_TIPS.rock + (x.hp > 1 ? ` This one needs <b>${x.hp}</b> hits.` : ''));
    else if (x.k === 'kelp') HUD.tip(OBSTACLE_TIPS.kelp);
    else if (x.k === 'pearl') HUD.tip(App.cur && App.cur.engine.shore ? OBSTACLE_TIPS.shore : OBSTACLE_TIPS.pearl);
  },
  onGuideMiss: (kind, aim) => App.cur && App.cur.onGuideMiss && App.cur.onGuideMiss(kind, aim),
  onCombo: name => { const s = C.SPECIALS.find(q => q.key === name); announce(s ? s.name + '!' : name, null, COMBO_COLOR[name]); if (name === 'legendary') Haptic.tap([60, 40, 90]); Spectacle.onCombo(name); },
  onCascade: m => {
    if (App.firstChainPending) { App.firstChainPending = false; Telemetry.track('first_chain', { sec: +((performance.now() - App.chainT0) / 1000).toFixed(1) }); }
    Sound.swell(m);
    Spectacle.onCascade(m);
    if (m < 3) return; const w = CASCADE_WORDS[Math.min(m, 7)], T = Spectacle.tierFor(m); announce(w, 'Chain ×' + m, T ? T.col : '#5ff6ff'); },
  // rare Bloomlings: one turns up (the first time, a tip says what to do), and one is cleared and swims home
  onRareSeen: (v, col) => {
    if (Save.data.tips.rare || !App.cur || App.cur.mode === 'tutorial') return;
    Save.data.tips.rare = 1; Save.save();
    const b = C.BLOOMLINGS[col], V = VARIANTS.find(x => x.key === v);
    setTimeout(() => { if (!App.cur || !b || !V) return; HUD.tip(`A rare <b>${V.name} ${b.name}</b>! Clear it to bring it home`); Speak.say(`A rare ${V.name} ${b.name} is on the board. Clear it to bring it home.`); }, 900);
  },
  onRare: (v, col) => { if (!Replay.on && App.cur && App.cur.mode !== 'tutorial' && C.BLOOMLINGS[col]) Life.rescue(C.BLOOMLINGS[col].key, v); },
  onMade: m => { const k = SP_KEY[m.sp]; if (!Save.data.found[k]) announce(SP_NAME[m.sp] + '!', SP_SHORT[k], C.BLOOMLINGS[m.col] ? C.BLOOMLINGS[m.col].color : '#fff'); },
  onBlockedTap: () => App.cur && App.cur.onBlockedTap && App.cur.onBlockedTap(),
  // a chain reaction five waves deep: the board slows down, a paper wave sweeps the screen and the music swells
  onTidal: () => {
    Haptic.tap([20, 40, 70]);
    if (view.reduced) return;
    const t = $('#tidal'); t.classList.remove('go'); void t.offsetWidth; t.classList.add('go');
  },
  onError: (err, where) => {
    Telemetry.track('error', { msg: `${where}: ` + String((err && err.message) || err).slice(0, 180) });
    if (where === 'step') { Telemetry.track('stuck_recovered'); toast('Board restored', 'Something went wrong mid-move, so the tide was settled for you'); }
  },
  onShuffle: () => announce('Reshuffle!', 'No moves were left', '#5ff6ff'),
};

function wire() {
  $('#btn-adventure').addEventListener('click', () => { Sound.unlock(); startLevel(Save.nextLevel()); Sound.theme(); });
  $('#btn-learn').addEventListener('click', () => { Sound.unlock(); Sound.ui(); new Tutorial().start(); });
  $('#btn-map').addEventListener('click', () => { Sound.unlock(); Sound.ui(); UI.show('map'); });
  $('#btn-endless').addEventListener('click', () => { Sound.unlock(); Sound.ui(); new Session('endless').start(); });
  $('#btn-daily').addEventListener('click', () => { Sound.unlock(); Sound.ui(); new Session('daily').start(); });
  $('#btn-zen').addEventListener('click', () => { Sound.unlock(); Sound.ui(); new Session('zen').start(); });
  $('#btn-weekly').addEventListener('click', () => { Sound.unlock(); Sound.ui(); new Session('weekly').start(); });
  $('#btn-pool').addEventListener('click', () => { Sound.unlock(); Sound.ui(); UI.show('pool'); });
  $('#btn-tides').addEventListener('click', () => { Sound.unlock(); Sound.ui(); Quests.modal(); });
  $('#btn-onemove').addEventListener('click', () => { Sound.unlock(); Sound.ui(); UI.show('puzzles'); });
  document.addEventListener('keydown', () => { App.lastInput = 'key'; }, true);
  document.addEventListener('pointerdown', () => { App.lastInput = 'pointer'; }, true);
  $('#map-scroll').addEventListener('scroll', () => requestAnimationFrame(nameWorld), { passive: true });
  $('#btn-journal').addEventListener('click', () => { Sound.unlock(); Sound.ui(); UI.show('journal'); renderJournal('bloom'); });
  $('#btn-howto').addEventListener('click', () => { Sound.unlock(); Sound.ui(); howtoModal(); });
  $('#btn-settings').addEventListener('click', () => { Sound.unlock(); Sound.ui(); settingsModal(false); });
  $('#btn-pause').addEventListener('click', () => { Sound.ui(); pauseModal(); });
  $('#btn-surge').addEventListener('click', () => { if (App.cur && App.cur.toggleSurge) App.cur.toggleSurge(); });
  // coach cards: any tap or key moves on, and never reaches the board underneath
  const coachEl = $('#coach');
  coachEl.addEventListener('pointerdown', e => e.stopPropagation());
  coachEl.addEventListener('click', e => { e.stopPropagation(); if (Coach.on) { Sound.ui(); Coach.next(); } });
  coachEl.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (Coach.on) { Sound.ui(); Coach.next(); } } });
  document.querySelectorAll('[data-back]').forEach(b => b.addEventListener('click', () => { Sound.ui(); UI.show('title'); }));
  document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => { Sound.ui(); renderJournal(t.dataset.tab); }));
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal' && Modal.dismissable) Modal.close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented) goBack(); });
  // Android hardware/gesture back inside a Capacitor build: close, pause or step back instead of quitting mid-level
  const capApp = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
  if (capApp && capApp.addListener) capApp.addListener('backButton', () => { if (!goBack() && capApp.exitApp) capApp.exitApp(); });
  // no page scrolling or zooming while playing
  document.addEventListener('touchmove', e => { if (UI.cur === 'game' || UI.cur === 'title' || UI.cur === 'pool') { if (!e.target.closest('.mcard') && !e.target.closest('.tray')) e.preventDefault(); } }, { passive: false });
  document.addEventListener('gesturestart', e => e.preventDefault());
  document.addEventListener('dblclick', e => e.preventDefault());
  window.addEventListener('resize', () => { backdrop.resize(); if (UI.cur === 'game') { HUD.fitTip(); view.resize(); } });
  // emblem petals
  const petals = $('#petals');
  C.BLOOMLINGS.forEach((b, i) => {
    const a = i * 60;
    petals.insertAdjacentHTML('beforeend', `<ellipse cx="0" cy="-27" rx="15" ry="24" transform="rotate(${a})" fill="${b.color}" stroke="${b.dark}" stroke-width="2.5"/><ellipse cx="-4" cy="-34" rx="5" ry="8" transform="rotate(${a})" fill="#fff" opacity=".55"/>`);
  });
}

window.__tide = { view, backdrop, App, Save, UI, Session, Tutorial, C, Telemetry, Cloud, Codes, Perf, mergeProgress, progressOf, Art, goBack, Demo, Share, refreshTitle, Challenge, Replay, Clip, Pool, Sound, HUD, Life, Spectacle, Seasons, SEAS, TRAILS, DECOR, applySea, friendCard, renderJournal, Quests, Shells, Remind };
function frame(now) {
  requestAnimationFrame(frame);           // schedule first: one bad frame can never stop the game
  const raw = now - (frame.last || now);
  const t = now / 1000, dt = Math.min(0.05, raw / 1000);
  frame.last = now;
  try {
    Perf.sample(raw, UI.cur === 'game' && !document.hidden && !App.bench);
    backdrop.draw(t, dt);
    if (UI.cur === 'game') {
      view.update(now); view.draw(); App.tick(now);
      if (Clip.active) Clip.frame();
      if (view.stalled) {
        view.abort();
        Telemetry.track('stuck_recovered');
        toast('Board restored', 'Something stalled, so the tide was settled for you');
      }
    } else if (UI.cur === 'title') Cast.draw(now);
    else if (UI.cur === 'pool') Pool.draw(now);
    Spectacle.draw(now);
    if (App.bench) { App.bench.view.update(now); App.bench.view.draw(); if (App.bench) App.bench.tick(now); }
    Perf.check(now, Save.data.settings.graphics || 'auto', () => {
      applyLite(true);
      Telemetry.track('auto_lite', { fps: Math.round(Perf.fps()) });
      toast('Battery saver on', 'Effects were lightened to keep play smooth on this device');
    });
  } catch (err) {
    if (!frame.errAt || now - frame.errAt > 5000) {
      frame.errAt = now;
      Telemetry.track('error', { msg: 'frame: ' + String((err && err.message) || err).slice(0, 180) });
      console.error(err);
    }
  }
}

function boot(hot) {
  Save.load(hot && hot.save);
  Telemetry.init();
  applySettings();
  wire();
  Cast.init();
  Spectacle.init();
  applySea();
  UI.show('title');
  // today's One Move board is solved in the background, a little at a time, so opening it never stalls
  setTimeout(() => C.warmDailyOneMove(C.localDateKey()), 1200);
  Remind.plan();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { Remind.plan(); if (UI.cur === 'title') refreshTitle(); } });
  if (window.claude && window.claude.hot && window.claude.hot.snapshot) window.claude.hot.snapshot(() => ({ save: Save.data }));
  window.__tide.onCloudMerge = () => {
    if (UI.cur === 'title') refreshTitle(); else if (UI.cur === 'map') renderMap(); else if (UI.cur === 'puzzles') renderPuzzles();
    toast('Progress synced', 'Stars from your other devices are here');
  };
  Cloud.init();
  const ch = Challenge.fromHash();
  if (ch) setTimeout(() => Challenge.intro(ch), 450);
  window.addEventListener('hashchange', () => { const c = Challenge.fromHash(); if (c) Challenge.intro(c); });
  requestAnimationFrame(frame);
}
if (window.claude && window.claude.hot && window.claude.hot.ready) window.claude.hot.ready(boot);
else boot((window.claude && window.claude.hot && window.claude.hot.data) || {});
