/* ============================================================
   REEFTURN BOARD VIEW — draws the board, plays engine steps as
   animation, and turns touches into paths + a tide direction.
   Knows nothing about levels, menus or saving.
   ============================================================ */
const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const ease = {
  outBack: p => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2); },
  outCubic: p => 1 - Math.pow(1 - p, 3),
  inQuad: p => p * p,
  inOut: p => p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2,
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const SP_LABEL = { rh: 'Ripple!', rv: 'Ripple!', pulse: 'Pulse!', prism: 'Prism!', lev: 'Leviathan!', star: 'Urchin!' };
const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
const TIDAL_AT = 5;   // a chain reaction this deep is a Tidal Wave: slow motion, a sweep across the screen, a bigger swell

/* Paper tide pool: each world is a sheet of tinted paper with torn layers of reef along the bottom,
   paper kelp, slow patches of light and a few paper bubbles. Colours: page, light, then three layers front to back. */
const PAPER = {
  coral: ['#2a9f9a', '#63c6bc', '#238f8b', '#1a7c7a', '#136664'],
  jelly: ['#7d6bbf', '#a796dc', '#6f5daf', '#604f9c', '#4f4087'],
  reef: ['#4b9576', '#80bfa0', '#418668', '#36745a', '#2b604a'],
  glacier: ['#5fa8cc', '#9fd3ea', '#5297ba', '#4585a7', '#377290'],
  midnight: ['#3c4a8c', '#6573b0', '#34417d', '#2c376c', '#232c59'],
  kingdom: ['#8c4a5b', '#b7737f', '#7c404f', '#6a3543', '#562a36'],
  lost: ['#2f6e86', '#5d9db2', '#296177', '#225367', '#1b4555'],
};
/* what lives behind each world's pool (SeaFX keys in style.js), so no two worlds share a scene */
const WORLD_FX = { coral: 'shallows', jelly: 'jellies', reef: 'ruins', glacier: 'ice', midnight: 'night', kingdom: 'castle', lost: 'vortex' };
/* each world's water inside the pool (top, bottom) and the tint of its cells */
const WATER = {
  coral: ['#08303b', '#0c4250', '130,225,220'],
  jelly: ['#1c1545', '#2a1f5c', '205,175,255'],
  reef: ['#0a3127', '#114535', '150,235,185'],
  glacier: ['#0b3350', '#16506f', '195,238,255'],
  midnight: ['#090d2b', '#131b45', '255,228,150'],
  kingdom: ['#2a0f1b', '#3d1727', '255,190,140'],
  lost: ['#04292f', '#0a4046', '120,255,225'],
};
class Backdrop {
  constructor(cv) {
    this.cv = cv; this.ctx = cv.getContext('2d');
    this.pal = PAPER.coral.slice(); this.target = null; this.reduced = false; this.lite = false;
    this.bubbles = []; for (let i = 0; i < 16; i++) this.bubbles.push(this.newBubble(true));
    let s = 11; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
    // patches of light: soft-cornered paper shapes that drift a little
    this.dapples = [];
    for (let i = 0; i < 7; i++) this.dapples.push({ x: rnd(), y: rnd() * 0.6, r: 40 + rnd() * 70, ph: rnd() * 6.28, pts: Array.from({ length: 9 }, () => 0.72 + rnd() * 0.42) });
    this.paper = null; this.resize();
  }
  newBubble(any) { return { x: Math.random(), y: any ? Math.random() : 1.08, r: 3 + Math.random() * 7, sp: 0.018 + Math.random() * 0.035, ph: Math.random() * 6.28 }; }
  resize() {
    const d = Math.min(1.5, window.devicePixelRatio || 1);
    this.dpr = d; this.W = window.innerWidth; this.H = window.innerHeight;
    this.cv.width = Math.round(this.W * d); this.cv.height = Math.round(this.H * d);
    this.paper = null;
  }
  // a sea you've chosen (Journal, Style) replaces each world's paper everywhere except Adventure levels (seaSkip)
  /* lv (an Adventure level) gives every level its own scene inside its world: the reef, kelp and scenery are laid out
     from the level's own seed, the water gets a little deeper level by level, and a guardian level glows in its world's colour */
  setWorld(w, lv) {
    this.world = w; this.lv = lv || null;
    const sea = this.sea && !this.seaSkip ? this.sea : null;
    let to = sea ? sea.pal : (PAPER[w.key] || PAPER.coral);
    const fx = sea ? sea.fx || null : (WORLD_FX[w.key] || null);
    const seed = !sea && lv ? 7 + (lv.index + 1) * 7919 : 7, glow = !sea && lv && lv.boss ? w.glow : null;
    if (!sea && lv) { const k = (lv.index % 10) * 0.032 + (lv.boss ? 0.06 : 0); to = to.map(c => this.mix(c, '#06161c', k)); }
    if (fx !== this.fx || seed !== this.seed || glow !== this.glow) { this.fx = fx; this.seed = seed; this.glow = glow; this.paper = null; this.fxState = {}; }
    if ((this.target && to.every((c, i) => c === this.target[i])) || (!this.target && to.every((c, i) => c === this.pal[i]))) return;
    if (this.reduced) { this.pal = to.slice(); this.target = null; this.paper = null; return; }
    this.from = this.pal.slice(); this.target = to; this.fade = 0;
  }
  reapply() { if (this.world) { const w = this.world; this.target = null; this.setWorld(w, this.lv); } }
  mix(a, b, t) {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const ch = (p, s) => (p >> s) & 255;
    const m = s => Math.round(ch(pa, s) + (ch(pb, s) - ch(pa, s)) * t);
    return '#' + [16, 8, 0].map(s => m(s).toString(16).padStart(2, '0')).join('');
  }
  // the parts that don't move: the page, torn reef layers, kelp and the paper grain
  buildPaper() {
    const W = this.W, H = this.H, d = this.dpr, P = this.pal;
    const cv = document.createElement('canvas'); cv.width = Math.round(W * d); cv.height = Math.round(H * d);
    const ctx = cv.getContext('2d'); ctx.scale(d, d);
    ctx.fillStyle = P[0]; ctx.fillRect(0, 0, W, H);
    let s = this.seed || 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 3; i++) rnd();
    const torn = (y0, amp, freq, phase) => {
      // a wavy edge with small tears along it, like paper torn by hand
      ctx.beginPath(); ctx.moveTo(-10, H + 10); ctx.lineTo(-10, y0);
      for (let x = -10; x <= W + 10; x += 6) ctx.lineTo(x, y0 + Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 3.1 + phase * 2) * amp * 0.25 + (rnd() - 0.5) * 2.2);
      ctx.lineTo(W + 10, H + 10); ctx.closePath();
    };
    const kelp = (base, col, n) => {
      ctx.fillStyle = col;
      for (let i = 0; i < n; i++) {
        const x = rnd() * W, h = H * (0.12 + rnd() * 0.22), w = 10 + rnd() * 12, bend = (rnd() - 0.5) * 50;
        ctx.beginPath(); ctx.moveTo(x - w / 2, base + 20);
        ctx.bezierCurveTo(x - w / 2 + bend, base - h * 0.4, x - w / 2 - bend, base - h * 0.75, x + bend * 0.3, base - h);
        ctx.bezierCurveTo(x + w / 2 - bend, base - h * 0.75, x + w / 2 + bend, base - h * 0.4, x + w / 2, base + 20);
        ctx.fill();
        // a leaf or two
        for (let k = 0; k < 2; k++) { const ly = base - h * (0.35 + k * 0.3), lx = x + bend * (0.1 + k * 0.15); ctx.beginPath(); ctx.ellipse(lx + (k ? 8 : -8), ly, 9, 4, k ? -0.6 : 0.6, 0, 6.28); ctx.fill(); }
      }
    };
    ctx.save(); ctx.shadowColor = 'rgba(8,30,32,0.32)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = -2;
    // the torn reef layers sit a little higher or lower, and roll differently, on every level
    const lift = (rnd() - 0.5) * 0.08, ph0 = rnd() * 6.28;
    const layers = [[H * (0.6 + lift), 14 + rnd() * 10, 0.008 + rnd() * 0.006, 1.3 + ph0, P[2]], [H * (0.72 + lift * 0.6), 12 + rnd() * 8, 0.011 + rnd() * 0.006, 2.6 + ph0, P[3]], [H * (0.85 + lift * 0.3), 10 + rnd() * 6, 0.015 + rnd() * 0.005, 4.1 + ph0, P[4]]];
    layers.forEach(([y0, amp, f, ph, col], i) => {
      ctx.shadowColor = 'transparent'; kelp(y0 + 30, this.mix(col, '#0a1f22', 0.18), Math.ceil(W / (120 + i * 40)));
      if (i === 0 && this.fx && typeof SeaFX !== 'undefined') { ctx.save(); SeaFX.still(ctx, W, H, this.fx, rnd, P); ctx.restore(); }
      ctx.shadowColor = 'rgba(8,30,32,0.32)';
      torn(y0, amp, f, ph); ctx.fillStyle = col; ctx.fill();
    });
    ctx.restore();
    // grain over everything
    if (!this.lite) {
      if (!this.grain) {
        const n = document.createElement('canvas'); n.width = n.height = 96;
        const nx = n.getContext('2d'), img = nx.createImageData(96, 96);
        for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 18; }
        nx.putImageData(img, 0, 0); this.grain = n;
      }
      ctx.globalCompositeOperation = 'overlay'; ctx.fillStyle = ctx.createPattern(this.grain, 'repeat'); ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
    }
    this.paper = cv;
  }
  draw(t, dt) {
    const ctx = this.ctx, W = this.W, H = this.H;
    if (this.target) {
      // fade to the next world's paper over about half a second; the sheet is redrawn a few times, not every frame
      this.fade = Math.min(1, this.fade + dt * 2.2);
      const e = this.fade * this.fade * (3 - 2 * this.fade);
      if (this.fade >= 1) { this.pal = this.target.slice(); this.target = null; this.paper = null; }
      else if (t - (this.built || 0) > 0.06) { this.pal = this.from.map((c, i) => this.mix(c, this.target[i], e)); this.paper = null; }
    }
    if (!this.paper) { this.buildPaper(); this.built = t; }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.paper, 0, 0);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    // a guardian waits behind its level: its world's light breathes behind the pool
    if (this.glow) {
      const k = this.reduced ? 0.5 : (Math.sin(t * 1.4) + 1) / 2, x = W / 2, y = H * 0.42, r = Math.max(W, H) * (0.42 + 0.04 * k);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r), [cr, cg, cb] = [1, 3, 5].map(i => parseInt(this.glow.slice(i, i + 2), 16));
      g.addColorStop(0, `rgba(${cr},${cg},${cb},${0.26 + 0.12 * k})`); g.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    // patches of light drifting over the pool floor
    if (!this.lite) {
      ctx.fillStyle = this.pal[1]; ctx.globalAlpha = 0.28;
      for (const p of this.dapples) {
        const cx = p.x * W + (this.reduced ? 0 : Math.sin(t * 0.07 + p.ph) * 24), cy = p.y * H + (this.reduced ? 0 : Math.cos(t * 0.05 + p.ph) * 14);
        ctx.beginPath();
        p.pts.forEach((q, i) => {
          const a = i / p.pts.length * 6.283, r = p.r * q * (1 + (this.reduced ? 0 : 0.05 * Math.sin(t * 0.4 + i + p.ph)));
          const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.62;
          if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        });
        ctx.closePath(); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    // paper bubbles, outlined in ink
    for (const b of this.bubbles) {
      if (!this.reduced) { b.y -= b.sp * dt; b.x += Math.sin(t * 1.6 + b.ph) * 0.0003; }
      if (b.y < -0.05) Object.assign(b, this.newBubble(false));
      const x = b.x * W, y = b.y * H;
      ctx.beginPath(); ctx.arc(x, y, b.r, 0, 6.28);
      ctx.fillStyle = 'rgba(238,248,242,0.32)'; ctx.fill();
      ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(23,48,51,0.45)'; ctx.stroke();
      ctx.beginPath(); ctx.arc(x - b.r * 0.32, y - b.r * 0.32, b.r * 0.24, 0, 6.28); ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fill();
    }
    if (this.fx && typeof SeaFX !== 'undefined') SeaFX.live(ctx, W, H, t, dt, this.fx, this.reduced || this.lite && this.fx === 'glow', this.fxState || (this.fxState = {}));
  }
}

class BoardView {
  constructor(canvas, wrap) {
    this.cv = canvas; this.ctx = canvas.getContext('2d'); this.wrap = wrap;
    this.sprites = new Map(); this.ghosts = []; this.parts = []; this.rings = []; this.beams = []; this.rays = []; this.texts = []; this.waves = []; this.vortices = [];
    this.surgeArmed = false; this.surgeSide = null; this.surgePress = false;
    this.frost = Array.from({ length: 7 }, () => Array(7).fill(0));
    this.events = []; this.queue = []; this.cur = null;
    this.now = performance.now();
    this.path = []; this.aim = null; this.dragging = false; this.locked = false; this.ptr = null;
    this.gravity = 'down'; this.shakeAmt = 0; this.flash = 0; this.flashColor = '#fff';
    this.hint = null; this.guide = null; this.cb = {}; this.trail = null; this.reduced = false;
    this.engine = null; this.T = 48; this.M = 18; this.S = 336; this.dpr = 1;
    this.speed = 1; this.lastReal = 0; this.pv = null; this.pvKey = ''; this.lurch = null; this.gate = null; this.sweptMove = false;
    this.lite = false; this.dprCap = 2; this.kbFocus = false; this.kbPath = false; this.cursor = [3, 3]; this.stepReal = 0;
    // rares: rareRoll(x) may mark a new Bloomling rare (only while raresOn); lookFor(col) gives the look a friend wears
    this.rareRoll = null; this.raresOn = false; this.lookFor = null; this.freezeUntil = 0; this.fxAt = 0; this.tfx = [];
    this.bindInput();
    this.bindKeys();
  }

  /* ---------- layout ---------- */
  resize() {
    // the board fills the stage (minus the tide footer); the canvas overhangs it so arrows and sparks never clip
    const stage = this.wrap.parentElement, foot = stage.querySelector('.foot');
    const side = typeof matchMedia === 'function' && matchMedia('(min-aspect-ratio: 4/3)').matches;
    let availW, availH;
    if (side) {
      // wide screens: the HUD stands to the left and the footer to the right (see the stylesheet), so the board
      // gets the window's whole height, and the width left between two side columns
      const scr = stage.parentElement, cs = getComputedStyle(scr), px = k => parseFloat(cs[k]) || 0;
      const tut = scr.querySelector('.tut'), tutH = tut && tut.offsetHeight ? tut.offsetHeight + 8 : 0;
      availH = scr.clientHeight - px('paddingTop') - px('paddingBottom') - tutH - 30;
      availW = scr.clientWidth - px('paddingLeft') - px('paddingRight') - 2 * (150 + 16) - 28;
    } else {
      // the paper rim (and its ink outline) is drawn outside the board, so only the width it needs is kept free
      const rimW = Math.max(5, Math.round(stage.clientWidth / 7 * 0.12)) + 2;
      availW = stage.clientWidth - rimW * 2; availH = stage.clientHeight - (foot ? foot.offsetHeight : 0) - 26;
    }
    // up to 104 points a tile on tablets, 120 on a big desktop window
    const S = Math.max(161, Math.floor(Math.min(availW, availH, side ? 840 : 728) / 7) * 7);
    this.wrap.style.width = side ? (S + 28) + 'px' : '';
    document.documentElement.style.setProperty('--board-w', S + 'px');
    const T = S / 7, M = Math.max(16, Math.round(T * 0.62));
    const dpr = Math.min(this.dprCap, window.devicePixelRatio || 1);
    const changed = S !== this.S || dpr !== this.dpr;
    this.S = S; this.M = M; this.T = T; this.dpr = dpr;
    this.wrap.style.height = (S + 20) + 'px';
    const full = S + M * 2;
    this.cv.style.width = full + 'px'; this.cv.style.height = full + 'px';
    this.cv.width = Math.round(full * dpr); this.cv.height = Math.round(full * dpr);
    if (changed) Art.clear();
  }
  // every aim the player makes goes through here; on a Contrary Current board the tide runs the other way
  setAim(a) { this.fingerAim = a || null; this.aim = a && this.contrary ? OPP[a] : (a || null); }
  cx(c) { return this.M + (c + 0.5) * this.T; }
  cy(r) { return this.M + (r + 0.5) * this.T; }

  /* ---------- loading ---------- */
  load(engine, intro) {
    this.engine = engine; this.contrary = !!engine.contrary;
    this.onDone = null; this.speed = 1; this.pv = null; this.pvKey = ''; this.lurch = null; this.gate = null;
    this.blockUntil = intro && !this.reduced ? performance.now() + 450 : 0;
    this.sprites.clear(); this.ghosts = []; this.parts = []; this.rings = []; this.beams = []; this.rays = []; this.texts = []; this.waves = []; this.vortices = []; this.tfx = []; this.freezeUntil = 0;
    this.surgeArmed = false; this.surgeSide = null; this.surgePress = false;
    this.events = []; this.queue = []; this.cur = null; this.locked = false;
    this.path = []; this.dragging = false; this.hint = null;
    this.gravity = engine.gravity;
    const snap = engine.snapshot();
    this.frost = snap.f.map(r => r.slice());
    for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
      const x = snap.g[r][c];
      if (!x) continue;
      const sp = this.mkSprite(x, r, c);
      if (intro && !this.reduced) {
        const delay = c * 20 + (6 - r) * 16 + Math.random() * 20;
        sp.r = r - 8; sp.anim = { fr: r - 8, fc: c, tr: r, tc: c, t0: this.now + delay, t1: this.now + delay + 330, land: 'v' };
      }
    }
  }
  mkSprite(x, r, c) {
    const sp = { id: x.id, d: Object.assign({}, x), r, c, anim: null, sel: 0, land: null, born: 0, hit: 0, phase: Math.random() * 6.28, blinkAt: this.now + 1500 + Math.random() * 4000, blinkT: -1 };
    if (this.raresOn && this.rareRoll && x.k === 'c') { sp.rare = this.rareRoll(x); if (sp.rare && this.cb.onRareSeen) this.cb.onRareSeen(sp.rare, x.col); if (sp.rare) Sound.rare(); }
    this.sprites.set(x.id, sp);
    return sp;
  }
  lookOf(sp) { return sp.rare || (this.lookFor && sp.d.k === 'c' && sp.d.col >= 0 ? this.lookFor(sp.d.col) : null); }
  sync(snap) {
    const seen = new Set();
    for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
      const x = snap.g[r][c];
      if (!x) continue;
      seen.add(x.id);
      let sp = this.sprites.get(x.id);
      if (!sp) { sp = this.mkSprite(x, r, c); sp.born = this.now; }
      sp.d = Object.assign({}, x);
      if (!sp.anim || sp.anim.t1 <= this.now) { sp.r = r; sp.c = c; sp.anim = null; }
    }
    for (const id of [...this.sprites.keys()]) if (!seen.has(id)) this.sprites.delete(id);
    this.frost = snap.f.map(r => r.slice());
  }

  /* ---------- step playback ---------- */
  at(ms, fn) { this.events.push({ t: this.now + ms, fn }); }
  play(steps, done) {
    this.tidal = false; this.playId = (this.playId || 0) + 1;
    this.locked = true; this.sweptMove = false; this.queue = steps.slice(); this.onDone = done; this.next();
  }
  next() {
    const s = this.queue.shift();
    if (!s) {
      this.cur = null; this.locked = false; this.speed = 1;
      const d = this.onDone; this.onDone = null; if (d) d();
      return;
    }
    this.cur = s;
    this.stepReal = performance.now();
    if (s.t === 'clear' && s.mult >= TIDAL_AT && !this.tidal) {
      this.tidal = true;
      if (!this.reduced && this.speed <= 1) this.speed = 0.5;   // a tap still speeds it up
      if (this.cb.onTidal) this.cb.onTidal(s.mult);
    }
    const fn = this['s_' + s.t];
    const dur = fn ? fn.call(this, s) : 0;
    if (this.cb.onStep) this.cb.onStep(s);
    this.curEnd = this.now + (this.reduced ? dur * 0.75 : dur);
  }
  /* Safety net: if playback ever stalls (an exception mid-step), jump to the final state and carry on. */
  abort() {
    const last = [this.cur].concat(this.queue).filter(s => s && s.snap).pop();
    this.events = []; this.queue = []; this.cur = null; this.ghosts = [];
    for (const sp of this.sprites.values()) { sp.anim = null; sp.born = 0; sp.land = null; }
    if (last) this.sync(last.snap);
    this.locked = false; this.speed = 1;
    const d = this.onDone; this.onDone = null;
    if (d) d();
  }
  get stalled() { return (this.locked && !this.cur && !this.queue.length) || (!!this.cur && this.now > this.curEnd + 6000); }
  finishStep() {
    const s = this.cur;
    if (s && s.snap) this.sync(s.snap);
    this.next();
  }

  s_clear(s) {
    const T = this.T;
    const pl = s.path ? s.path.length : 0;
    const pathEnd = Math.min(pl * 30, 300);
    const base = b => (s.path ? pathEnd : 50) + b.depth * 100;
    const cellDelay = new Map();
    let maxD = 0;
    if (s.combo) this.at(s.path ? pathEnd * 0.6 : 0, () => this.cb.onCombo && this.cb.onCombo(s.combo));
    if (s.mult > 1) {
      this.at(20, () => { Sound.cascade(s.mult); if (this.cb.onCascade) this.cb.onCascade(s.mult); });
      // highlight auto-matched lines
      if (s.lines) for (const ln of s.lines) this.lineGlow(ln);
    }
    s.blasts.forEach(b => this.at(base(b), () => this.fxBlast(b, s)));
    for (const c of s.cleared) {
      let d;
      if (c.why === 'path') d = Math.min(c.order * 30, 300);
      else if (c.why === 'line') d = 30 + Math.random() * 50;
      else if (c.why === 'blast') d = base(s.blasts[c.from] || { depth: 0 }) + c.dist * 24;
      else d = 100;
      cellDelay.set(c.r * 7 + c.c, d);
      maxD = Math.max(maxD, d);
      this.at(d, () => this.pop(c, s));
    }
    for (const p of s.popped) this.at(80, () => this.popBubble(p));
    for (const dm of s.damaged) this.at(cellDelay.get(dm.r * 7 + dm.c) || 100, () => this.crack(dm));
    for (const f of s.frost) this.at((cellDelay.get(f.r * 7 + f.c) || 80) + 30, () => this.thaw(f));
    const made = s.made;
    if (made.length) this.at(maxD + 90, () => {
      for (const m of made) {
        const sp = this.mkSprite({ id: m.id, k: 'c', col: m.col, sp: m.sp, bub: 0, hp: 0 }, m.r, m.c);
        sp.born = this.now;
        this.burst(this.cx(m.c), this.cy(m.r), '#ffffff', 16, 1.4, 'spark');
        this.rings.push({ x: this.cx(m.c), y: this.cy(m.r), t0: this.now, dur: 500, r0: T * 0.3, r1: T * 1.2, color: '#fff', w: 4 });
        Sound.make(m.sp); Haptic.tap(18);
        this.texts.push({ x: this.cx(m.c), y: this.cy(m.r) - T * 0.55, text: SP_LABEL[m.sp], t0: this.now, dur: 950, size: T * 0.38, color: this.colorOf(m.col) });
        if (this.cb.onMade) this.cb.onMade(m);
      }
    });
    // floating score
    if (s.score > 0) {
      let fx, fy;
      if (s.path) { const [r, c] = s.path[s.path.length - 1]; fx = this.cx(c); fy = this.cy(r); }
      else { let n = 0; fx = 0; fy = 0; for (const c of s.cleared) { fx += this.cx(c.c); fy += this.cy(c.r); n++; } fx /= n || 1; fy /= n || 1; }
      this.at(Math.min(maxD, 500), () => this.texts.push({ x: fx, y: fy - T * 0.3, text: '+' + s.score.toLocaleString(), sub: s.mult > 1 ? '×' + s.mult : '', t0: this.now, dur: 1000, size: T * (s.score > 1000 ? 0.55 : 0.42) }));
    }
    return maxD + 190 + (made.length ? 150 : 0);
  }
  s_fall(s) {
    const now = this.now;
    let maxT = 0;
    const axis = (s.dir === 'up' || s.dir === 'down') ? 'v' : 'h';
    const ft = dist => Math.min(85 + 40 * dist, 340);
    for (const m of s.moves) {
      const sp = this.sprites.get(m.id); if (!sp) continue;
      const dist = Math.abs(m.tr - m.fr) + Math.abs(m.tc - m.fc), t = ft(dist);
      sp.anim = { fr: sp.r, fc: sp.c, tr: m.tr, tc: m.tc, t0: now, t1: now + t, land: axis };
      maxT = Math.max(maxT, t);
    }
    for (const m of s.spawns) {
      const x = s.snap.g[m.tr][m.tc];
      const sp = this.mkSprite(x, m.fr, m.fc);
      const dist = Math.abs(m.tr - m.fr) + Math.abs(m.tc - m.fc), t = ft(dist);
      sp.anim = { fr: m.fr, fc: m.fc, tr: m.tr, tc: m.tc, t0: now, t1: now + t, land: axis };
      maxT = Math.max(maxT, t);
    }
    if (!this.sweptMove) {
      // the signature beat of every move: the tide sweeps the basin and the board lurches with it
      this.sweptMove = true;
      this.waves.push({ dir: s.dir, t0: now, dur: 460, soft: true });
      this.lurch = { dir: s.dir, t0: now };
      Sound.tide();
    }
    if (s.spawns.length) this.gate = { dir: s.dir, t0: now, t1: now + maxT + 120 };
    return maxT + 20;
  }
  s_grow(s) {
    for (const g of s.cells) {
      const sp = this.sprites.get(g.id), x = this.cx(g.c), y = this.cy(g.r);
      if (sp) { sp.d = Object.assign({}, s.snap.g[g.r][g.c]); sp.born = this.now; sp.rare = null; }
      // a tendril reaches over from the strand that grew
      this.rings.push({ x, y, t0: this.now, dur: 420, r0: this.T * 0.15, r1: this.T * 0.55, color: '#58d98c', w: 4 });
      this.burst(x, y, '#58d98c', 10, 0.9, 'dot');
      this.texts.push({ x, y: y - this.T * 0.45, text: 'Kelp grows', t0: this.now, dur: 900, size: this.T * 0.3, color: '#a6ffcf' });
    }
    Sound.thaw();
    return 420;
  }
  s_collect(s) {
    for (const p of s.cells) {
      const sp = this.sprites.get(p.id);
      if (sp) { this.sprites.delete(p.id); this.ghosts.push({ d: sp.d, x: this.cx(p.c), y: this.cy(p.r), t0: this.now, dur: 700, kind: 'pearl' }); }
      this.burst(this.cx(p.c), this.cy(p.r), '#fff4d6', 26, 1.6, 'spark');
      this.rings.push({ x: this.cx(p.c), y: this.cy(p.r), t0: this.now, dur: 600, r0: this.T * 0.3, r1: this.T * 1.6, color: '#ffe08a', w: 5 });
      this.texts.push({ x: this.cx(p.c), y: this.cy(p.r) - this.T * 0.4, text: 'Pearl!', sub: '+250', t0: this.now, dur: 1100, size: this.T * 0.45, color: '#ffe08a' });
    }
    Sound.pearl(); Haptic.tap(30);
    return 380;
  }
  s_shuffle(s) {
    const now = this.now;
    for (const m of s.moves) {
      const sp = this.sprites.get(m.id); if (!sp) continue;
      sp.anim = { fr: m.fr, fc: m.fc, tr: m.tr, tc: m.tc, t0: now + Math.random() * 100, t1: now + 520, swirl: true };
    }
    if (this.cb.onShuffle) this.cb.onShuffle();
    Sound.whoosh();
    return 580;
  }
  s_rush(s) {
    s.cells.forEach((c, i) => this.at(i * 55, () => {
      const sp = this.sprites.get(c.id);
      if (sp) { sp.d = Object.assign({}, sp.d, { sp: c.sp }); sp.born = this.now; }
      this.burst(this.cx(c.c), this.cy(c.r), '#ffffff', 12, 1.2, 'spark');
      Sound.link(i);
    }));
    return s.cells.length * 55 + 250;
  }
  s_sync() { return 0; }

  /* ---------- effects ---------- */
  colorOf(col) { return col >= 0 ? TideContent.BLOOMLINGS[col].color : '#ffffff'; }
  burst(x, y, color, n, power, kind) {
    if (this.reduced) n = Math.ceil(n / 3);
    else if (this.lite) n = Math.ceil(n / 2);
    if (this.parts.length > 700) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, v = (0.04 + Math.random() * 0.16) * this.T * (power || 1) / 48;
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.02, life: 0, max: 380 + Math.random() * 420, r: (1.5 + Math.random() * 3.5) * this.T / 48, color, kind: kind || (Math.random() < 0.3 ? 'spark' : 'dot') });
    }
  }
  pop(c, s) {
    const sp = this.sprites.get(c.id);
    const x = this.cx(c.c), y = this.cy(c.r);
    if (sp) {
      this.sprites.delete(c.id);
      this.ghosts.push({ d: sp.d, x, y, t0: this.now, dur: c.k === 'rock' || c.k === 'kelp' ? 320 : sp.rare ? 520 : 240, kind: c.k === 'rock' || c.k === 'kelp' ? c.k : 'pop', look: this.lookOf(sp) });
      if (sp.rare) {
        // a rare one is rescued: it rises in a ring of gold and swims home
        this.burst(x, y, '#ffe58a', 22, 1.6, 'spark');
        this.rings.push({ x, y, t0: this.now, dur: 700, r0: this.T * 0.3, r1: this.T * 1.6, color: '#ffd84d', w: 6 });
        this.texts.push({ x, y: y - this.T * 0.6, text: 'Rare!', t0: this.now, dur: 1100, size: this.T * 0.42, color: '#ffe58a' });
        if (this.cb.onRare) this.cb.onRare(sp.rare, sp.d.col);
        Sound.rescue();
      }
    }
    if (c.k === 'rock') { this.burst(x, y, '#9fb0cc', 14, 1.3, 'shard'); Sound.crack(); return; }
    if (c.k === 'kelp') { this.burst(x, y, '#58d98c', 14, 1.2, 'dot'); this.rings.push({ x, y, t0: this.now, dur: 320, r0: this.T * 0.2, r1: this.T * 0.6, color: '#7ee6a2', w: 3 }); Sound.crack(); return; }
    const col = this.colorOf(c.col);
    this.burst(x, y, col, c.why === 'path' ? 12 : 9, 1.1);
    this.rings.push({ x, y, t0: this.now, dur: 320, r0: this.T * 0.2, r1: this.T * 0.62, color: col, w: 3 });
    if (c.bub) { this.burst(x, y, '#dff8ff', 8, 1.2, 'bubble'); }
    Sound.pop(s.mult, this.S ? (x / this.S) * 2 - 1 : 0);
    if (c.why === 'path') Haptic.tap(8);
  }
  popBubble(p) {
    const x = this.cx(p.c), y = this.cy(p.r);
    this.burst(x, y, '#dff8ff', 14, 1.3, 'bubble');
    this.rings.push({ x, y, t0: this.now, dur: 360, r0: this.T * 0.45, r1: this.T * 0.75, color: '#e8fbff', w: 3 });
    const sp = this.sprites.get(p.id); if (sp) { sp.d = Object.assign({}, sp.d, { bub: 0 }); sp.born = this.now; }
    Sound.bubble();
  }
  crack(dm) {
    const sp = this.sprites.get(dm.id);
    if (sp) { sp.d = Object.assign({}, sp.d, { hp: dm.hp }); sp.hit = this.now; }
    this.burst(this.cx(dm.c), this.cy(dm.r), '#ff9cc0', 10, 1.1, 'shard');
    Sound.crack(); Haptic.tap(12);
  }
  thaw(f) {
    this.frost[f.r][f.c] = f.v;
    this.burst(this.cx(f.c), this.cy(f.r), '#e6fbff', 10, 1, 'spark');
    Sound.thaw();
  }
  lineGlow(ln) {
    const col = this.colorOf(ln.col);
    for (const [r, c] of ln.cells) this.rings.push({ x: this.cx(c), y: this.cy(r), t0: this.now, dur: 260, r0: this.T * 0.48, r1: this.T * 0.5, color: col, w: 6 });
  }
  shake(a) { if (!this.reduced) this.shakeAmt = Math.min(this.T * 0.35, this.shakeAmt + a); }
  fxBlast(b, s) {
    const T = this.T, x = this.cx(b.c), y = this.cy(b.r), col = this.colorOf(b.col);
    const now = this.now;
    const beam = (axis, idx, w, c2) => this.beams.push({ axis, idx, c: c2, t0: now, dur: 420, color: col, w: w || 1 });
    switch (b.type) {
      case 'rh': beam('h', b.r); this.shake(T * 0.08); break;
      case 'rv': beam('v', b.c); this.shake(T * 0.08); break;
      case 'cross': beam('h', b.r, 1.3); beam('v', b.c, 1.3); this.shake(T * 0.14); break;
      case 'riptide': for (let k = -1; k <= 1; k++) { beam('h', b.r + k, 1.2); beam('v', b.c + k, 1.2); } this.shake(T * 0.2); break;
      case 'pulse': this.rings.push({ x, y, t0: now, dur: 480, r0: T * 0.3, r1: T * 2.6, color: col, w: 10, fill: true }); this.shake(T * 0.1); break;
      case 'burst': this.rings.push({ x, y, t0: now, dur: 650, r0: T * 0.4, r1: T * 4.2, color: col, w: 16, fill: true }); this.rings.push({ x, y, t0: now + 80, dur: 650, r0: T * 0.2, r1: T * 3.2, color: '#fff', w: 6 }); this.shake(T * 0.26); this.flashIt(col, 0.25); break;
      case 'lev': this.rings.push({ x, y, t0: now, dur: 600, r0: T * 0.4, r1: T * 3.6, color: '#ffd666', w: 14, fill: true }); beam('h', b.r, 1.5); beam('v', b.c, 1.5); this.shake(T * 0.3); this.flashIt('#ffd666', 0.3); break;
      case 'prism':
        for (const [r, c] of b.cells) this.rays.push({ x0: x, y0: y, x1: this.cx(c), y1: this.cy(r), t0: now, dur: 420, color: col });
        this.rings.push({ x, y, t0: now, dur: 500, r0: T * 0.3, r1: T * 1.4, color: '#fff', w: 6 });
        this.shake(T * 0.12); break;
      case 'all':
        this.waves.push({ dir: this.gravity, t0: now, dur: 900 });
        this.flashIt('#c8fff4', 0.55); this.shake(T * 0.45); break;
      case 'star':
        beam('d1', b.r, 0.8, b.c); beam('d2', b.r, 0.8, b.c);
        this.rings.push({ x, y, t0: now, dur: 380, r0: T * 0.3, r1: T * 1.3, color: '#ffd84d', w: 6 }); this.shake(T * 0.1); break;
      case 'compass':
        beam('h', b.r, 1.3); beam('v', b.c, 1.3); beam('d1', b.r, 1.3, b.c); beam('d2', b.r, 1.3, b.c);
        this.rings.push({ x, y, t0: now, dur: 560, r0: T * 0.3, r1: T * 2.2, color: '#ffd84d', w: 8 }); this.shake(T * 0.22); this.flashIt('#fff3b0', 0.2); break;
      case 'starburst':
        beam('d1', b.r, 2.6, b.c); beam('d2', b.r, 2.6, b.c);
        this.rings.push({ x, y, t0: now, dur: 620, r0: T * 0.4, r1: T * 3.4, color: col, w: 14, fill: true }); this.shake(T * 0.28); this.flashIt(col, 0.25); break;
      case 'whirl': {
        const bx = b.box, x0 = this.M + bx.c0 * T, y0 = this.M + bx.r0 * T, w = (bx.c1 - bx.c0 + 1) * T, h = (bx.r1 - bx.r0 + 1) * T;
        this.vortices.push({ x0, y0, w, h, t0: now, dur: 900, color: col });
        const cx = x0 + w / 2, cy = y0 + h / 2, n = this.reduced ? 10 : this.lite ? 18 : 34;
        for (let i = 0; i < n; i++) this.parts.push({ kind: 'swirl', cx, cy, ang: Math.random() * 6.283, rad: Math.hypot(w, h) * (0.25 + Math.random() * 0.3), w: 0.009 + Math.random() * 0.006, x: cx, y: cy, vx: 0, vy: 0, life: 0, max: 700 + Math.random() * 300, r: T * (0.05 + Math.random() * 0.06), color: Math.random() < 0.5 ? '#e8fffb' : col });
        this.shake(T * 0.2); this.flashIt('#9ff8ff', 0.18);
        if (this.cb.onBig) this.cb.onBig('whirlpool');
        break;
      }
      case 'surge': {
        const bx = b.box, side = bx.r1 - bx.r0 === 2 ? (bx.r0 === 0 ? 'up' : 'down') : (bx.c0 === 0 ? 'left' : 'right');
        this.waves.push({ side, box: b.box, t0: now, dur: 850 });
        this.shake(T * 0.4); this.flashIt('#c8fff4', 0.35);
        if (this.cb.onBig) this.cb.onBig('surge');
        break;
      }
    }
    if (!b.sub) {
      if (b.type === 'all') { Sound.legendary(); Haptic.tap([40, 60, 80]); }
      else if (b.type === 'whirl') { Sound.whirl(); Haptic.tap([20, 30, 40]); }
      else if (b.type === 'surge') { Sound.surge(); Haptic.tap([40, 40, 70]); }
      else if (b.type === 'star' || b.type === 'compass' || b.type === 'starburst') { Sound.blast(b.type === 'starburst' ? 'big' : ''); Sound.starfire(); Haptic.tap(25); }
      else { Sound.blast(b.type === 'lev' || b.type === 'burst' ? 'big' : ''); Haptic.tap(25); }
    }
    this.burst(x, y, '#ffffff', b.type === 'all' ? 30 : 12, 1.8, 'spark');
  }
  flashIt(color, a) { if (this.reduced) a *= 0.4; this.flash = Math.max(this.flash, a); this.flashColor = color; }

  /* ---------- hint & guide ---------- */
  showHint(path) { this.hint = path ? { path, t0: this.now } : null; }

  /* ---------- input ---------- */
  bindInput() {
    const cv = this.cv, area = this.wrap;
    const local = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const sideAt = p => {
      const dx = p.x - (this.M + this.S / 2), dy = p.y - (this.M + this.S / 2);
      return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    };
    area.addEventListener('pointerdown', e => {
      if (this.surgeArmed && !this.locked) {
        // pick the side the wave rolls in from: press to preview, lift to send it
        e.preventDefault(); Sound.unlock();
        this.surgePress = true; this.surgeSide = sideAt(local(e)); Sound.ui(); Haptic.tap(8);
        try { area.setPointerCapture(e.pointerId); } catch (err) { /* ok */ }
        if (this.cb.onSurgeAim) this.cb.onSurgeAim(this.surgeSide);
        return;
      }
      e.preventDefault();
      Sound.unlock();
      if (this.locked && !this.dragging && this.cur) { this.speed = Math.max(this.speed, 2.6); return; }
      if (this.blocked && !this.locked) { if (this.cb.onBlockedTap) this.cb.onBlockedTap(); return; }
      if (this.locked || this.blocked || performance.now() < (this.blockUntil || 0)) return;
      const p = local(e);
      const fc = (p.x - this.M) / this.T, fr = (p.y - this.M) / this.T;
      const r = Math.floor(fr), c = Math.floor(fc);
      if (r < 0 || c < 0 || r > 6 || c > 6) return;
      this.hint = null;
      if (this.cb.onTouch) this.cb.onTouch();
      const x = this.engine.grid[r][c];
      if (!this.engine.canExtend([], r, c)) { this.wobble(r, c); if (this.cb.onTapCell) this.cb.onTapCell(x); return; }
      if (this.guide && (this.guide.path[0][0] !== r || this.guide.path[0][1] !== c)) { this.wobble(r, c); Sound.deny(); return; }
      this.kbFocus = false; this.kbPath = false; this.backFrom3 = false;
      this.dragging = true; this.path = [[r, c]]; this.setAim(null); this.ptr = p;
      try { area.setPointerCapture(e.pointerId); } catch (err) { /* ok */ }
      this.selectUpdate();
      Sound.link(0); Haptic.tap(6);
      this.emitPath();
    });
    area.addEventListener('pointermove', e => {
      if (this.surgePress) {
        const sd = sideAt(local(e));
        if (sd !== this.surgeSide) { this.surgeSide = sd; Haptic.tap(4); if (this.cb.onSurgeAim) this.cb.onSurgeAim(sd); }
        return;
      }
      if (!this.dragging) return;
      e.preventDefault();
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      for (const ev of (evs.length ? evs : [e])) this.dragTo(local(ev));
    });
    const end = e => {
      if (this.surgePress) {
        this.surgePress = false; e.preventDefault();
        if (e.type === 'pointercancel') { this.surgeSide = null; return; }
        if (this.surgeSide && this.cb.onSurgeSide) this.cb.onSurgeSide(this.surgeSide);
        return;
      }
      if (!this.dragging) return;
      e.preventDefault();
      this.dragging = false;
      this.release(e.type === 'pointercancel');
    };
    area.addEventListener('pointerup', end);
    area.addEventListener('pointercancel', end);
    area.addEventListener('contextmenu', e => e.preventDefault());
  }
  bindKeys() {
    const w = this.wrap;
    w.tabIndex = 0;
    w.addEventListener('focus', () => { this.kbFocus = true; if (this.cb.onCursor) this.cb.onCursor(this.cursor); });
    w.addEventListener('blur', () => { this.kbFocus = false; if (this.kbPath) this.kbCancel(); });
    w.addEventListener('keydown', e => this.onKey(e));
  }
  kbCancel() { this.kbPath = false; this.dragging = false; this.path = []; this.aim = null; this.selectUpdate(); this.emitPath(); }
  onKey(e) {
    const K = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
    // corner-to-corner keys: Q E Z C, or Home PgUp End PgDn (numpad 7 9 1 3)
    const DK = { q: [-1, -1], e: [-1, 1], z: [1, -1], c: [1, 1], Home: [-1, -1], PageUp: [-1, 1], End: [1, -1], PageDown: [1, 1] };
    const dg = !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey ? DK[e.key.length === 1 ? e.key.toLowerCase() : e.key] : null;
    if (dg && !this.surgeArmed && this.engine && !this.locked && !this.blocked) {
      e.preventDefault(); e.stopPropagation(); Sound.unlock(); this.kbFocus = true; this.hint = null;
      if (!this.kbPath) {
        this.cursor = [clamp(this.cursor[0] + dg[0], 0, 6), clamp(this.cursor[1] + dg[1], 0, 6)];
        Sound.ui(); if (this.cb.onCursor) this.cb.onCursor(this.cursor);
        return;
      }
      const last = this.path[this.path.length - 1], prev = this.path[this.path.length - 2], t = [last[0] + dg[0], last[1] + dg[1]];
      if (prev && prev[0] === t[0] && prev[1] === t[1]) { this.path.pop(); Sound.unlink(); const n = Tide.naturalAims(this.path); this.setAim(this.path.length > 1 ? n[0] : null); }
      else if (this.canAdd(t[0], t[1])) { this.path.push(t); this.setAim(dg[0] > 0 ? 'down' : 'up'); Sound.link(this.path.length - 1); }
      else { this.wobble(last[0], last[1]); Sound.deny(); }
      this.cursor = this.path[this.path.length - 1].slice();
      this.selectUpdate(); this.emitPath();
      return;
    }
    const d = K[e.key], act = e.key === ' ' || e.key === 'Enter', esc = e.key === 'Escape';
    if ((e.key === 's' || e.key === 'S') && !this.kbPath && this.cb.onSurgeKey) { e.preventDefault(); this.cb.onSurgeKey(); return; }
    if (this.surgeArmed && !this.locked && (d || act || esc)) {
      // Tide Surge by keyboard: arrows pick the side, Enter sends it, Escape puts it away
      e.preventDefault(); e.stopPropagation();
      if (d) { this.surgeSide = d; Sound.ui(); if (this.cb.onSurgeAim) this.cb.onSurgeAim(d); }
      else if (act && this.surgeSide && this.cb.onSurgeSide) this.cb.onSurgeSide(this.surgeSide);
      else if (esc && this.cb.onSurgeCancel) this.cb.onSurgeCancel();
      return;
    }
    if (!d && !act && !esc) return;
    if (!this.engine) return;
    if (esc && !this.kbPath) return;               // let Escape reach the pause menu
    e.preventDefault(); e.stopPropagation();
    Sound.unlock();
    this.kbFocus = true; this.hint = null;
    if (this.cb.onTouch) this.cb.onTouch();
    if (this.locked) { if (act) this.speed = Math.max(this.speed, 2.6); return; }
    if (this.blocked) { if (act && this.cb.onBlockedTap) this.cb.onBlockedTap(); return; }
    const [cr, cc] = this.cursor;
    if (!this.kbPath) {
      if (d) {
        const [dr, dc] = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] }[d];
        this.cursor = [clamp(cr + dr, 0, 6), clamp(cc + dc, 0, 6)];
        Sound.ui();
        if (this.cb.onCursor) this.cb.onCursor(this.cursor);
        return;
      }
      if (act) {
        const x = this.engine.grid[cr][cc];
        const guideOk = !this.guide || (this.guide.path[0][0] === cr && this.guide.path[0][1] === cc);
        if (!this.engine.canExtend([], cr, cc) || !guideOk) { this.wobble(cr, cc); Sound.deny(); if (this.cb.onTapCell) this.cb.onTapCell(x, true); return; }
        this.kbPath = true; this.dragging = true; this.ptr = null; this.path = [[cr, cc]]; this.setAim(null); this.backFrom3 = false;
        this.selectUpdate(); Sound.link(0); this.emitPath();
      }
      return;
    }
    if (esc) { this.kbCancel(); Sound.unlink(); return; }
    if (d) {
      const last = this.path[this.path.length - 1], prev = this.path[this.path.length - 2];
      const [dr, dc] = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] }[d];
      const t = [last[0] + dr, last[1] + dc];
      if (e.shiftKey) this.setAim(d);              // Shift+arrow aims the tide any way, even back
      else if (prev && prev[0] === t[0] && prev[1] === t[1]) {
        this.path.pop(); Sound.unlink();
        const l2 = this.path[this.path.length - 1], p2 = this.path[this.path.length - 2];
        this.setAim(p2 ? (l2[0] > p2[0] ? 'down' : l2[0] < p2[0] ? 'up' : l2[1] > p2[1] ? 'right' : 'left') : null);
      } else if (this.canAdd(t[0], t[1])) { this.path.push(t); this.setAim(d); Sound.link(this.path.length - 1); }
      else this.setAim(d);                          // can't link that way: it aims the tide
      this.cursor = this.path[this.path.length - 1].slice();
      this.selectUpdate(); this.emitPath();
      return;
    }
    if (act) { this.kbPath = false; this.dragging = false; this.release(false); }
  }
  canAdd(r, c) {
    if (!this.engine.canExtend(this.path, r, c)) return false;
    if (this.guide) { const g = this.guide.path[this.path.length]; return !!g && g[0] === r && g[1] === c; }
    return true;
  }
  dragTo(p) {
    this.ptr = p;
    const T = this.T, fc = (p.x - this.M) / T, fr = (p.y - this.M) / T;
    const r = Math.floor(fr), c = Math.floor(fc);
    const inner = Math.abs(fr - (r + 0.5)) < 0.4 && Math.abs(fc - (c + 0.5)) < 0.4;
    let last = this.path[this.path.length - 1];
    if (inner && r >= 0 && c >= 0 && r < 7 && c < 7 && (r !== last[0] || c !== last[1])) {
      const prev = this.path[this.path.length - 2];
      if (prev && prev[0] === r && prev[1] === c) {
        if (this.path.length >= 3) this.backFrom3 = true;
        this.path.pop(); Sound.unlink(); Haptic.tap(4);
      } else if (Math.max(Math.abs(r - last[0]), Math.abs(c - last[1])) === 1) {
        // side by side or corner to corner
        if (this.canAdd(r, c)) { this.path.push([r, c]); Sound.link(this.path.length - 1); Haptic.tap(6); }
      } else if (r === last[0] || c === last[1] || Math.abs(r - last[0]) === Math.abs(c - last[1])) {
        // fast swipe along a row, column or diagonal: walk cell by cell
        const dr = Math.sign(r - last[0]), dc = Math.sign(c - last[1]);
        let rr = last[0] + dr, cc = last[1] + dc;
        while (true) {
          if (!this.canAdd(rr, cc)) break;
          this.path.push([rr, cc]); Sound.link(this.path.length - 1);
          if (rr === r && cc === c) break;
          rr += dr; cc += dc;
        }
      }
      this.selectUpdate();
    }
    last = this.path[this.path.length - 1];
    const dx = fc - (last[1] + 0.5), dy = fr - (last[0] + 0.5);
    let aim = null;
    // overshoot aims the tide. Inside the board it takes half a tile, so a wobble on release never flips it;
    // outward from an edge row/column it takes 0.3, because the screen edge is only ~0.75 tile from those centres
    const far = Math.max(Math.abs(dx), Math.abs(dy));
    const cand = far > 0.3 ? (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')) : null;
    const outward = cand && (cand === 'right' ? last[1] === 6 : cand === 'left' ? last[1] === 0 : cand === 'down' ? last[0] === 6 : last[0] === 0);
    if (cand && (far > 0.5 || outward)) aim = cand;
    else if (this.path.length >= 2) {
      const nat = Tide.naturalAims(this.path);
      if (nat.length === 1) aim = nat[0];
      else {
        // a corner-to-corner last step: the tide goes up or down unless the finger leans sideways
        const [v, h] = nat, lh = dx * (h === 'right' ? 1 : -1), lv = dy * (v === 'down' ? 1 : -1);
        aim = (this.fingerAim === h ? lh - lv > -0.05 : lh - lv > 0.18) ? h : v;
      }
    }
    if (aim !== this.fingerAim && aim && this.path.length >= 3) Haptic.tap(3);
    this.setAim(aim);
    this.emitPath();
  }
  selectUpdate() {
    const set = new Set(this.path.map(([r, c]) => this.engine.grid[r][c] && this.engine.grid[r][c].id));
    for (const sp of this.sprites.values()) sp.selT = set.has(sp.id) ? 1 : 0;
  }
  emitPath() {
    this.updatePreview();
    const pv = this.pv;
    const loop = TideEngine.isLoop(this.path);
    if (this.cb.onPath) this.cb.onPath({ n: loop ? this.path.length - 1 : this.path.length, loop, aim: this.aim, color: this.engine.pathColor(this.path), dragging: this.dragging, chain: pv ? pv.cascades : 0, blast: pv ? pv.blast.size : 0 });
  }
  updatePreview() {
    if (!this.dragging || this.path.length < 3 || !this.aim || this.noPreview) { this.pv = null; this.pvKey = ''; return; }
    const key = this.path.map(p => p[0] * 7 + p[1]).join(',') + this.aim;
    if (key === this.pvKey) return;
    this.pvKey = key;
    const had = this.pv ? this.pv.cascades : 0;
    try { this.pv = this.engine.preview(this.path, this.aim); } catch (e) { this.pv = null; }
    if (this.pv && this.pv.cascades > had) { Sound.chime(this.pv.cascades); Haptic.tap(12); }
  }
  release(cancelled) {
    const path = this.path, aim = this.aim;
    const finish = () => { this.path = []; this.aim = null; this.selectUpdate(); this.emitPath(); };
    if (cancelled || path.length < 3 || !aim) {
      if (path.length > 0 && path.length < 3 && !cancelled) {
        if (path.length > 1) { for (const [r, c] of path) this.wobble(r, c); Sound.deny(); }
        if (this.cb.onShort) this.cb.onShort(path.length, path);
        if (this.backFrom3 && path.length === 2 && this.cb.onAimBackHint) this.cb.onAimBackHint();
      }
      finish(); return;
    }
    if (this.guide) {
      const g = this.guide;
      const full = path.length === g.path.length;
      if (!full || (g.dir && aim !== g.dir)) {
        Sound.deny(); for (const [r, c] of path) this.wobble(r, c);
        if (this.cb.onGuideMiss) this.cb.onGuideMiss(full ? 'dir' : 'path', aim);
        finish(); return;
      }
    }
    this.gravity = aim;
    finish();
    if (this.cb.onMove) this.cb.onMove(path, aim);
  }
  wobble(r, c) {
    const x = this.engine.grid[r] && this.engine.grid[r][c];
    if (!x) return;
    const sp = this.sprites.get(x.id); if (sp) sp.hit = this.now;
  }

  /* ---------- frame ---------- */
  update(real) {
    const rdt = this.lastReal ? Math.min(100, real - this.lastReal) : 16;
    this.lastReal = real;
    const dt = real < this.freezeUntil ? 0 : rdt * this.speed;
    this.now += dt;
    const now = this.now;
    if (this.events.length) {
      const due = this.events.filter(e => e.t <= now);
      if (due.length) {
        this.events = this.events.filter(e => e.t > now);
        // one failing effect must never drop the rest of the move
        for (const e of due.sort((a, b) => a.t - b.t)) { try { e.fn(); } catch (err) { if (this.cb.onError) this.cb.onError(err, 'effect'); } }
      }
    }
    if (this.cur && now >= this.curEnd && !this.events.length) {
      try { this.finishStep(); }
      catch (err) { if (this.cb.onError) this.cb.onError(err, 'step'); this.abort(); }
    }
    // particles
    for (const p of this.parts) {
      p.life += dt;
      if (p.kind === 'swirl') { p.ang += p.w * dt; p.rad *= Math.pow(0.18, dt / 1000); p.x = p.cx + Math.cos(p.ang) * p.rad; p.y = p.cy + Math.sin(p.ang) * p.rad; continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.kind === 'bubble') { p.vy -= 0.0004 * dt; p.vx *= 0.98; } else { p.vx *= 0.985; p.vy *= 0.985; p.vy += 0.00012 * dt; }
    }
    this.parts = this.parts.filter(p => p.life < p.max);
    // some trails shed things from the tip of the swipe: bubbles, ink, hearts, sparks, snow, petals, leaves
    if (this.dragging && this.trail && this.trail.fx && !this.reduced && this.path.length && real - this.fxAt > (this.lite ? 90 : 45)) {
      this.fxAt = real;
      const tip = this.ptr || { x: this.cx(this.path[this.path.length - 1][1]), y: this.cy(this.path[this.path.length - 1][0]) };
      if (this.tfx.length < 80) this.tfx.push({ x: tip.x + (Math.random() - 0.5) * this.T * 0.3, y: tip.y + (Math.random() - 0.5) * this.T * 0.3, vx: (Math.random() - 0.5) * 0.02, vy: -0.01 - Math.random() * 0.02, life: 0, max: 700 + Math.random() * 400, kind: this.trail.fx, col: this.trail.colors[Math.floor(Math.random() * this.trail.colors.length)], rot: Math.random() * 6.28 });
    }
    for (const p of this.tfx) { p.life += rdt; p.x += p.vx * rdt; p.y += p.vy * rdt * (p.kind === 'snow' || p.kind === 'petal' || p.kind === 'leaf' ? -0.8 : 1); p.rot += 0.004 * rdt; }
    this.tfx = this.tfx.filter(p => p.life < p.max);
    this.ghosts = this.ghosts.filter(g => now - g.t0 < g.dur);
    this.rings = this.rings.filter(g => now - g.t0 < g.dur);
    this.beams = this.beams.filter(g => now - g.t0 < g.dur);
    this.rays = this.rays.filter(g => now - g.t0 < g.dur);
    this.texts = this.texts.filter(g => now - g.t0 < g.dur);
    this.waves = this.waves.filter(g => now - g.t0 < g.dur);
    this.vortices = this.vortices.filter(g => now - g.t0 < g.dur);
    this.shakeAmt *= Math.pow(0.0025, dt / 1000);
    this.flash *= Math.pow(0.02, dt / 1000);
    for (const sp of this.sprites.values()) {
      sp.sel += ((sp.selT || 0) - sp.sel) * Math.min(1, dt / 70);
      if (sp.anim && now >= sp.anim.t1) {
        sp.r = sp.anim.tr; sp.c = sp.anim.tc;
        if (sp.anim.land) sp.land = { t0: now, axis: sp.anim.land };
        sp.anim = null;
      }
      if (now > sp.blinkAt) { sp.blinkT = now; sp.blinkAt = now + 2500 + Math.random() * 5000; }
    }
  }
  spritePos(sp) {
    let r = sp.r, c = sp.c;
    const a = sp.anim;
    if (a) {
      const p = clamp((this.now - a.t0) / (a.t1 - a.t0), 0, 1);
      if (this.now < a.t0) { r = a.fr; c = a.fc; }
      else if (a.swirl) {
        const e = ease.inOut(p);
        r = a.fr + (a.tr - a.fr) * e + Math.sin(p * Math.PI) * 0.6;
        c = a.fc + (a.tc - a.fc) * e - Math.sin(p * Math.PI) * 0.6;
      } else {
        const e = ease.inQuad(p);
        r = a.fr + (a.tr - a.fr) * e; c = a.fc + (a.tc - a.fc) * e;
      }
    }
    return [this.cx(c), this.cy(r)];
  }

  draw() {
    const ctx = this.ctx, T = this.T, M = this.M, S = this.S, now = this.now, t = now / 1000;
    const full = S + M * 2;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, full, full);
    if (this.shakeAmt > 0.3) ctx.translate((Math.random() - 0.5) * this.shakeAmt, (Math.random() - 0.5) * this.shakeAmt);
    if (this.lurch) {
      const p = (now - this.lurch.t0) / 380;
      if (p < 1 && !this.reduced) { const a = Math.sin(p * Math.PI) * (1 - p) * T * 0.1, [dx, dy] = DIRV[this.lurch.dir]; ctx.translate(dx * a, dy * a); }
      else if (p >= 1) this.lurch = null;
    }
    // the pool: a paper rim (sea-glass, ink outline, sitting on its shadow) around dark water where the Bloomlings glow
    const rim = Math.max(5, Math.round(T * 0.12));
    ctx.save();
    this.cutRect(M - rim, M - rim + 5, S + rim * 2, S + rim * 2, T * 0.36); ctx.fillStyle = '#173033'; ctx.fill();
    this.cutRect(M - rim, M - rim, S + rim * 2, S + rim * 2, T * 0.36); ctx.fillStyle = '#eef8f2'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#173033'; ctx.stroke();
    this.roundRect(M - 3, M - 3, S + 6, S + 6, T * 0.26);
    const pg = ctx.createLinearGradient(0, M, 0, M + S), wat = WATER[this.waterKey] || WATER.coral;
    pg.addColorStop(0, wat[0]); pg.addColorStop(1, wat[1]);
    ctx.fillStyle = pg; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#173033'; ctx.stroke();
    ctx.restore();
    this.drawGates(ctx, t);
    // cells
    const E = this.engine, gapAt = (r, c) => !!(E && E.voids && E.voids[r][c]);
    for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
      if (gapAt(r, c)) continue;
      this.roundRect(M + c * T + 2, M + r * T + 2, T - 4, T - 4, T * 0.2);
      ctx.fillStyle = `rgba(${wat[2]},${(r + c) % 2 ? 0.06 : 0.11})`;
      ctx.fill();
    }
    // frost
    for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
      const f = this.frost[r][c];
      if (!f) continue;
      const spr = Art.frost(f, Math.round(T * this.dpr));
      ctx.drawImage(spr, M + c * T, M + r * T, T, T);
    }
    this.drawCurrent(ctx, t);
    if (E && E.voids) this.drawGaps(ctx, E.voids);
    if (E && E.shore) this.drawShore(ctx, E.shore, t);
    // sprites, clipped to the board so new arrivals slide in from the edge (and, on a shaped reef, rise out of its gaps)
    ctx.save();
    if (E && E.voids) {
      ctx.beginPath();
      const o = T * 0.08;
      for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) if (!gapAt(r, c)) ctx.rect(M + c * T - o, M + r * T - o, T + o * 2, T + o * 2);
      ctx.clip();
    } else { this.roundRect(M - 2, M - 2, S + 4, S + 4, T * 0.3); ctx.clip(); }
    const pc = this.dragging && this.path.length ? this.engine.pathColor(this.path) : null;
    const gaze = DIRV[(this.dragging && this.aim) ? this.aim : this.gravity];
    const gscale = this.dragging && this.aim ? 1 : 0.6;
    const sel = [];
    for (const sp of this.sprites.values()) { if (sp.sel > 0.05) sel.push(sp); else this.drawSprite(sp, pc, gaze, gscale); }
    for (const sp of sel) this.drawSprite(sp, pc, gaze, gscale);
    // ghosts (popping)
    for (const g of this.ghosts) {
      const p = (now - g.t0) / g.dur;
      if (g.kind === 'pearl') {
        const spr = Art.pearl(Math.round(T * this.dpr)), s = spr.width / this.dpr * (1 + p * 0.6);
        ctx.globalAlpha = 1 - p; ctx.drawImage(spr, g.x - s / 2, g.y - s / 2 - p * T, s, s); ctx.globalAlpha = 1;
      } else if (g.kind === 'kelp') {
        const spr = Art.kelp(Math.round(T * this.dpr)), s = spr.width / this.dpr * (1 - p * 0.4);
        ctx.globalAlpha = 1 - p; ctx.drawImage(spr, g.x - s / 2, g.y - s / 2 + p * T * 0.3, s, s); ctx.globalAlpha = 1;
      } else if (g.kind === 'rock') {
        const spr = Art.rock(1, Math.round(T * this.dpr)), s = spr.width / this.dpr * (1 + p * 0.3);
        ctx.globalAlpha = 1 - p; ctx.drawImage(spr, g.x - s / 2, g.y - s / 2, s, s); ctx.globalAlpha = 1;
      } else {
        const sc = p < 0.35 ? 1 + p * 0.8 : (1.28) * (1 - (p - 0.35) / 0.65);
        Art.creature(ctx, g.x, g.y, T, g.d, { t, scale: Math.max(0.01, sc), alpha: 1 - p * 0.6, mood: 'happy', dpr: this.dpr, look: g.look });
      }
    }
    ctx.restore();
    if (this.tfx.length) this.drawTrailFx(ctx);
    this.drawPath(ctx, t);
    if (this.kbFocus && !this.locked) this.drawCursor(ctx, t);
    this.drawFx(ctx, t);
    if (this.dragging && this.aim && this.path.length) this.drawAim(ctx, t);
    if (this.hint && !this.dragging && !this.locked) this.drawHint(ctx, t);
    if (this.guide && !this.dragging && !this.locked) this.drawGuide(ctx, t);
    if (this.surgeArmed && !this.locked) this.drawSurgeAim(ctx, t);
    if (this.flash > 0.01) { ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); ctx.globalAlpha = this.flash; ctx.fillStyle = this.flashColor; ctx.fillRect(0, 0, full, full); ctx.globalAlpha = 1; }
  }
  // gaps in the reef: little sandbanks inside the rim, each with a shell, pebbles or a sprig of coral, and an ink
  // line with a soft shadow wherever they meet the water, so a shaped board reads as an island, not a hole
  drawGaps(ctx, V) {
    const M = this.M, T = this.T, gap = (r, c) => r >= 0 && c >= 0 && r < 7 && c < 7 && V[r][c];
    const acc = (WATER[this.waterKey] || WATER.coral)[2];
    ctx.save();
    for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
      if (!V[r][c]) continue;
      const x = M + c * T, y = M + r * T, k = (r * 7 + c) * 7 + 3;
      const sg = ctx.createLinearGradient(x, y, x, y + T);
      sg.addColorStop(0, '#f6e4b2'); sg.addColorStop(1, '#ecd08e');
      ctx.fillStyle = sg; ctx.fillRect(x - 0.5, y - 0.5, T + 1, T + 1);
      // grains of sand
      ctx.fillStyle = 'rgba(150,104,40,0.22)';
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(x + T * (0.14 + ((k + i * 13) % 72) / 100), y + T * (0.14 + ((k + i * 29) % 70) / 100), T * 0.022, 0, 6.28); ctx.fill(); }
      // one keepsake per sandbank, picked from its place so it never changes
      const kind = (r * 3 + c * 5) % 4, cx = x + T * 0.5, cy = y + T * 0.56;
      ctx.lineWidth = Math.max(1.5, T * 0.035); ctx.strokeStyle = '#173033'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      if (kind === 0) {           // a scallop shell
        const w = T * 0.2;
        ctx.beginPath(); ctx.moveTo(cx, cy + w * 0.8); ctx.lineTo(cx - w, cy - w * 0.1); ctx.quadraticCurveTo(cx, cy - w * 1.3, cx + w, cy - w * 0.1); ctx.closePath();
        ctx.fillStyle = '#ffd9c2'; ctx.fill(); ctx.stroke();
        ctx.beginPath(); for (const d of [-0.5, 0, 0.5]) { ctx.moveTo(cx, cy + w * 0.8); ctx.lineTo(cx + d * w, cy - w * 0.55); } ctx.stroke();
      } else if (kind === 1) {    // three pebbles
        for (const [dx, dy, rr, col] of [[-0.12, 0.04, 0.09, '#9fb3b0'], [0.1, 0.07, 0.07, '#c7d3cf'], [0.0, -0.1, 0.06, '#8299a0']]) {
          ctx.beginPath(); ctx.ellipse(cx + dx * T, cy + dy * T, rr * T * 1.2, rr * T, 0, 0, 6.28); ctx.fillStyle = col; ctx.fill(); ctx.stroke();
        }
      } else if (kind === 2) {    // a sprig of coral in the water's own colour
        ctx.beginPath(); ctx.moveTo(cx, cy + T * 0.2); ctx.lineTo(cx, cy - T * 0.02); ctx.lineTo(cx - T * 0.12, cy - T * 0.16);
        ctx.moveTo(cx, cy + T * 0.04); ctx.lineTo(cx + T * 0.13, cy - T * 0.12); ctx.moveTo(cx - T * 0.06, cy - T * 0.08); ctx.lineTo(cx - T * 0.02, cy - T * 0.22);
        ctx.lineWidth = T * 0.09; ctx.strokeStyle = '#173033'; ctx.stroke();
        ctx.lineWidth = T * 0.05; ctx.strokeStyle = `rgb(${acc})`; ctx.stroke();
      } else {                    // a starfish
        ctx.beginPath();
        for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = (i % 2 ? 0.07 : 0.18) * T; ctx[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
        ctx.closePath(); ctx.fillStyle = '#ff9a6b'; ctx.fill(); ctx.lineWidth = Math.max(1.5, T * 0.035); ctx.strokeStyle = '#173033'; ctx.stroke();
      }
    }
    // a soft shadow on the water side, then the ink shoreline
    ctx.lineCap = 'round';
    const edges = () => {
      ctx.beginPath();
      for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
        if (!V[r][c]) continue;
        const x = M + c * T, y = M + r * T;
        if (r > 0 && !gap(r - 1, c)) { ctx.moveTo(x, y); ctx.lineTo(x + T, y); }
        if (r < 6 && !gap(r + 1, c)) { ctx.moveTo(x, y + T); ctx.lineTo(x + T, y + T); }
        if (c > 0 && !gap(r, c - 1)) { ctx.moveTo(x, y); ctx.lineTo(x, y + T); }
        if (c < 6 && !gap(r, c + 1)) { ctx.moveTo(x + T, y); ctx.lineTo(x + T, y + T); }
      }
    };
    edges(); ctx.strokeStyle = 'rgba(6,22,28,0.28)'; ctx.lineWidth = Math.max(5, T * 0.14); ctx.stroke();
    edges(); ctx.strokeStyle = '#173033'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.restore();
  }
  // the shore: a strip of sand along the one side where pearls wash up
  drawShore(ctx, side, t) {
    const M = this.M, S = this.S, T = this.T, w = Math.max(10, T * 0.3);
    const [dx, dy] = DIRV[side];
    const x = dx > 0 ? M + S - w * 0.5 : dx < 0 ? M - w * 0.5 : M + T * 0.2, y = dy > 0 ? M + S - w * 0.5 : dy < 0 ? M - w * 0.5 : M + T * 0.2;
    const ww = dx ? w : S - T * 0.4, hh = dy ? w : S - T * 0.4;
    ctx.save();
    this.roundRect(x, y, ww, hh, w * 0.5);
    ctx.fillStyle = '#f2c45a'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#173033'; ctx.stroke();
    ctx.fillStyle = 'rgba(160,110,30,0.45)';
    const n = 9;
    for (let i = 0; i < n; i++) { const f = (i + 0.5) / n; ctx.beginPath(); ctx.arc(dx ? x + ww / 2 + (i % 2 ? 2 : -2) : x + ww * f, dy ? y + hh / 2 + (i % 2 ? 2 : -2) : y + hh * f, 1.6, 0, 6.28); ctx.fill(); }
    ctx.restore();
  }
  cutRect(x, y, w, h, r) {
    const c = this.ctx, k = [1.08, 0.82, 1.15, 0.9].map(f => r * f);
    c.beginPath();
    c.moveTo(x + k[0], y); c.lineTo(x + w - k[1], y); c.quadraticCurveTo(x + w, y, x + w, y + k[1]);
    c.lineTo(x + w, y + h - k[2]); c.quadraticCurveTo(x + w, y + h, x + w - k[2], y + h);
    c.lineTo(x + k[3], y + h); c.quadraticCurveTo(x, y + h, x, y + h - k[3]);
    c.lineTo(x, y + k[0]); c.quadraticCurveTo(x, y, x + k[0], y); c.closePath();
  }
  roundRect(x, y, w, h, r) {
    const ctx = this.ctx;
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  drawGates(ctx, t) {
    // four tide gates around the basin; the live one glows where the tide will pile up
    const M = this.M, S = this.S, T = this.T;
    const aiming = this.dragging && this.aim;
    const active = aiming ? this.aim : this.gravity;
    const col = aiming && this.path.length >= 3 ? this.colorOf(this.engine.pathColor(this.path)) : '#5ff6ff';
    const cx = M + S / 2, cy = M + S / 2, off = S / 2 + M * 0.52, sz = Math.min(M * 0.36, T * 0.24);
    const shore = this.engine && this.engine.shore;
    for (const dir of ['up', 'down', 'left', 'right']) {
      const [dx, dy] = DIRV[dir], on = dir === active || dir === shore;
      ctx.save();
      ctx.translate(cx + dx * off, cy + dy * off); ctx.rotate(Math.atan2(dy, dx));
      ctx.globalAlpha = on ? 0.8 + 0.2 * Math.sin(t * 6) : 0.16;
      if (on && !this.lite) { ctx.shadowColor = col; ctx.shadowBlur = 12; }
      ctx.beginPath(); ctx.moveTo(sz * 0.9, 0); ctx.lineTo(-sz * 0.5, -sz); ctx.lineTo(-sz * 0.15, 0); ctx.lineTo(-sz * 0.5, sz); ctx.closePath();
      ctx.fillStyle = on ? col : '#bfefff'; ctx.fill();
      ctx.restore();
    }
  }
  drawCurrent(ctx, t) {
    // faint chevrons drifting with the tide
    const dir = (this.dragging && this.aim) ? this.aim : this.gravity;
    const [dx, dy] = DIRV[dir];
    const T = this.T, M = this.M;
    const active = this.dragging && this.aim && this.path.length >= 3;
    const col = active ? this.colorOf(this.engine.pathColor(this.path)) : '#9fe9ff';
    ctx.save();
    this.roundRect(M, M, this.S, this.S, T * 0.3); ctx.clip();
    ctx.globalAlpha = active ? 0.22 : 0.07;
    ctx.strokeStyle = col; ctx.lineWidth = T * 0.06; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const off = this.reduced ? 0 : ((t * (active ? 1.6 : 0.5)) % 1) * T;
    for (let i = -1; i < 8; i++) for (let j = 0; j < 7; j++) {
      const along = i * T + off, across = (j + 0.5) * T;
      const x = M + (dx ? (dx > 0 ? along : this.S - along) : across);
      const y = M + (dy ? (dy > 0 ? along : this.S - along) : across);
      const s = T * 0.12;
      ctx.beginPath();
      ctx.moveTo(x - dx * s - dy * s * 1.4, y - dy * s - dx * s * 1.4);
      ctx.lineTo(x, y);
      ctx.lineTo(x - dx * s + dy * s * 1.4, y - dy * s + dx * s * 1.4);
      ctx.stroke();
    }
    ctx.restore();
    if (this.gate && this.now < this.gate.t1) {
      const [gx, gy] = DIRV[this.gate.dir];
      const k = 1 - (this.now - this.gate.t0) / (this.gate.t1 - this.gate.t0);
      ctx.save(); ctx.globalAlpha = 0.35 * k; ctx.globalCompositeOperation = 'lighter';
      const w = T * 0.9;
      const g2 = gx ? ctx.createLinearGradient(gx > 0 ? M : M + this.S, 0, gx > 0 ? M + w : M + this.S - w, 0) : ctx.createLinearGradient(0, gy > 0 ? M : M + this.S, 0, gy > 0 ? M + w : M + this.S - w);
      g2.addColorStop(0, '#bff8ff'); g2.addColorStop(1, 'rgba(191,248,255,0)');
      ctx.fillStyle = g2;
      if (gx) ctx.fillRect(gx > 0 ? M : M + this.S - w, M, w, this.S); else ctx.fillRect(M, gy > 0 ? M : M + this.S - w, this.S, w);
      ctx.restore();
    } else this.gate = null;
    if (active) {
      // glowing edge where the tide will pile up
      const g = ctx.createLinearGradient(
        M + this.S / 2 + dx * this.S / 2 - dx * T * 0.6, M + this.S / 2 + dy * this.S / 2 - dy * T * 0.6,
        M + this.S / 2 + dx * this.S / 2, M + this.S / 2 + dy * this.S / 2);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, col);
      ctx.save(); ctx.globalAlpha = 0.45 + 0.2 * Math.sin(t * 8); ctx.fillStyle = g;
      if (dx) ctx.fillRect(dx > 0 ? M + this.S - T * 0.6 : M, M, T * 0.6, this.S);
      else ctx.fillRect(M, dy > 0 ? M + this.S - T * 0.6 : M, this.S, T * 0.6);
      ctx.restore();
    }
  }
  drawSprite(sp, pc, gaze, gscale) {
    const ctx = this.ctx, T = this.T, now = this.now, t = now / 1000, d = sp.d;
    let [x, y] = this.spritePos(sp);
    if (sp.anim && now < sp.anim.t0 && sp.anim.fr < -0.5) return;
    let scale = 1, sx = 1, sy = 1;
    if (sp.born) { const k = clamp((now - sp.born) / 320, 0, 1); scale *= k < 1 ? Math.max(0.05, ease.outBack(k)) : 1; }
    scale *= 1 + 0.16 * sp.sel;
    if (sp.land) {
      const k = (now - sp.land.t0) / 240;
      if (k < 1) { const a = Math.sin(k * Math.PI) * (1 - k) * 0.24; if (sp.land.axis === 'v') { sy -= a; sx += a; } else { sx -= a; sy += a; } }
      else sp.land = null;
    }
    if (sp.hit) { const k = (now - sp.hit) / 300; if (k < 1) x += Math.sin(k * 30) * T * 0.06 * (1 - k); else sp.hit = 0; }
    const bob = this.reduced ? 0 : Math.sin(t * 1.7 + sp.phase) * T * 0.018;
    let alpha = 1;
    const pvChain = this.pv && this.pv.chain.has(sp.id), pvBlast = this.pv && this.pv.blast.has(sp.id);
    const pvFirst = pvChain && this.pv.first.has(sp.id);
    if (pvFirst || pvBlast) alpha = 1;
    else if (pvChain) alpha = 0.85;
    else if (pc != null && d.k === 'c' && sp.sel < 0.5) {
      const compatible = !d.bub && (pc < 0 || d.sp === 'prism' || d.col === pc);
      if (!compatible) alpha = 0.4;
    } else if (pc != null && d.k !== 'c') alpha = 0.45;
    if (d.k === 'c') {
      let blink = 0;
      if (sp.blinkT > 0) { const k = (now - sp.blinkT) / 160; blink = k < 1 ? Math.sin(k * Math.PI) : 0; }
      if (d.bub) blink = 1;
      const mood = sp.sel > 0.5 || pvFirst ? 'sel' : (this.locked && this.cur && this.cur.mult > 2 ? 'wow' : 'idle');
      let dd = d;
      if (sp.sel > 0.5 && this.dragging && this.aim && (d.sp === 'rh' || d.sp === 'rv')) dd = Object.assign({}, d, { sp: (this.aim === 'left' || this.aim === 'right') ? 'rh' : 'rv' });
      if (pvBlast) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.22 + 0.12 * Math.sin(t * 10); ctx.fillStyle = '#ffffff'; this.roundRect(x - T * 0.46, y - T * 0.46, T * 0.92, T * 0.92, T * 0.2); ctx.fill(); ctx.restore(); }
      Art.creature(ctx, x, y + bob, T, dd, { t: t + sp.phase, gx: gaze[0] * gscale, gy: gaze[1] * gscale, blink, mood, scale, sx, sy, alpha, dpr: this.dpr, look: this.lookOf(sp), rare: !!sp.rare, soft: !sp.rare });
      if (d.bub) Art.bubble(ctx, x, y + bob, T, t + sp.phase);
      if (pvChain) {
        // first link of the chain glows bold; later links are a quieter echo
        ctx.save();
        ctx.globalAlpha = pvFirst ? 0.75 + 0.25 * Math.sin(t * 9 + sp.phase) : 0.4;
        ctx.beginPath(); ctx.arc(x, y, T * 0.47, 0, 6.28);
        ctx.lineWidth = T * (pvFirst ? 0.075 : 0.035); ctx.strokeStyle = '#ffd84d';
        if (pvFirst) { if (!this.lite) { ctx.shadowColor = '#ffd84d'; ctx.shadowBlur = 10; } } else ctx.setLineDash([T * 0.08, T * 0.08]);
        ctx.stroke();
        ctx.restore();
      }
      if (sp.sel > 0.05) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35 * sp.sel;
        ctx.beginPath(); ctx.arc(x, y, T * 0.5, 0, 6.28); ctx.fillStyle = this.colorOf(d.col); ctx.fill(); ctx.restore();
      }
    } else if (d.k === 'rock') {
      const spr = Art.rock(Math.max(1, d.hp), Math.round(T * this.dpr)), s = spr.width / this.dpr * scale;
      ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.scale(sx, sy); ctx.drawImage(spr, -s / 2, -s / 2, s, s); ctx.restore();
    } else if (d.k === 'kelp') {
      const spr = Art.kelp(Math.round(T * this.dpr)), s = spr.width / this.dpr * scale;
      const sway = this.reduced ? 0 : Math.sin(t * 1.4 + sp.phase) * 0.06;
      ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y + T * 0.3); ctx.rotate(sway); ctx.scale(sx, sy); ctx.drawImage(spr, -s / 2, -s / 2 - T * 0.3, s, s); ctx.restore();
    } else if (d.k === 'pearl') {
      const spr = Art.pearl(Math.round(T * this.dpr)), s = spr.width / this.dpr * scale;
      ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y + bob * 1.5); ctx.scale(sx, sy); ctx.drawImage(spr, -s / 2, -s / 2, s, s); ctx.restore();
    }
  }
  trailColors(pc) {
    if (this.trail && this.trail.colors) return this.trail.colors;
    if (this.trail && this.trail.rainbow) return ['#ff4f7a', '#ffcf33', '#43dd7a', '#3aa8ff', '#b07bff'];
    const c = this.colorOf(pc);
    return [c, c];
  }
  drawPath(ctx, t) {
    if (!this.path.length) return;
    const pts = this.path.map(([r, c]) => [this.cx(c), this.cy(r)]);
    const T = this.T, loop = TideEngine.isLoop(this.path);
    if (loop) {
      // closed loop: show the whole area the Whirlpool will swallow
      const bx = TideEngine.whirlBox(this.path.slice(0, -1));
      const x0 = this.M + bx.c0 * T, y0 = this.M + bx.r0 * T, w = (bx.c1 - bx.c0 + 1) * T, h = (bx.r1 - bx.r0 + 1) * T;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.16 + 0.06 * Math.sin(t * 7);
      this.roundRect(x0 + 3, y0 + 3, w - 6, h - 6, T * 0.28); ctx.fillStyle = '#5ff6ff'; ctx.fill();
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.9;
      ctx.setLineDash([T * 0.16, T * 0.1]); ctx.lineDashOffset = -t * 40; ctx.lineWidth = 3; ctx.strokeStyle = '#bff8ff'; ctx.stroke();
      ctx.restore();
    }
    const cols = this.trailColors(this.engine.pathColor(this.path));
    const grad = ctx.createLinearGradient(pts[0][0], pts[0][1], pts[pts.length - 1][0] + 1, pts[pts.length - 1][1] + 1);
    cols.forEach((c, i) => grad.addColorStop(cols.length > 1 ? i / (cols.length - 1) : 0, c));
    const line = (w, style, alpha) => {
      ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      if (this.dragging && this.ptr) ctx.lineTo(this.ptr.x, this.ptr.y);
      ctx.lineWidth = w; ctx.strokeStyle = style; ctx.globalAlpha = alpha; ctx.stroke();
    };
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.globalCompositeOperation = 'lighter';
    line(T * 0.42, grad, 0.25);
    ctx.globalCompositeOperation = 'source-over';
    line(T * 0.2, grad, 0.95);
    line(T * 0.07, '#ffffff', 0.9);
    ctx.globalAlpha = 1;
    // nodes
    pts.forEach(([x, y], i) => {
      ctx.beginPath(); ctx.arc(x, y, T * (0.1 + 0.02 * Math.sin(t * 10 - i)), 0, 6.28); ctx.fillStyle = '#fff'; ctx.fill();
    });
    // count badge
    if (pts.length >= 2) {
      const [x, y] = pts[pts.length - 1];
      const n = loop ? pts.length - 1 : pts.length;
      const sp = loop ? 'loop' : TideEngine.specialFor(n, this.aim || 'down');
      ctx.font = `900 ${T * 0.3}px Grandstander, ui-rounded, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const bx = x + T * 0.34, by = y - T * 0.38;
      ctx.beginPath(); ctx.arc(bx, by, T * 0.2, 0, 6.28); ctx.fillStyle = sp === 'loop' ? '#5ff6ff' : sp ? '#ffd84d' : '#ffffff'; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#173033'; ctx.stroke();
      ctx.fillStyle = '#1a1033'; ctx.fillText(String(n), bx, by + 1);
    }
    ctx.restore();
  }
  drawTrailFx(ctx) {
    const T = this.T;
    ctx.save(); ctx.lineJoin = 'round';
    for (const p of this.tfx) {
      const a = 1 - p.life / p.max, s = T * 0.09 * (0.7 + a * 0.5);
      ctx.globalAlpha = a; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = p.col; ctx.strokeStyle = '#173033'; ctx.lineWidth = 1.5;
      if (p.kind === 'bubble') { ctx.beginPath(); ctx.arc(0, 0, s, 0, 6.28); ctx.fillStyle = 'rgba(232,251,255,0.35)'; ctx.fill(); ctx.strokeStyle = p.col; ctx.lineWidth = 2; ctx.stroke(); }
      else if (p.kind === 'ink') { ctx.beginPath(); ctx.arc(0, 0, s * 1.1, 0, 6.28); ctx.arc(s * 0.9, s * 0.5, s * 0.5, 0, 6.28); ctx.fill(); }
      else if (p.kind === 'heart') { ctx.beginPath(); ctx.moveTo(0, s); ctx.bezierCurveTo(-s * 1.6, -s * 0.1, -s * 0.7, -s * 1.3, 0, -s * 0.5); ctx.bezierCurveTo(s * 0.7, -s * 1.3, s * 1.6, -s * 0.1, 0, s); ctx.fill(); ctx.stroke(); }
      else if (p.kind === 'spark') { Art.sparkle(ctx, 0, 0, s * 1.5); }
      else if (p.kind === 'snow') { ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, s * 0.8, 0, 6.28); ctx.fill(); ctx.stroke(); }
      else if (p.kind === 'petal') { ctx.beginPath(); ctx.ellipse(0, 0, s * 1.3, s * 0.7, 0, 0, 6.28); ctx.fill(); ctx.stroke(); }
      else if (p.kind === 'leaf') { ctx.beginPath(); ctx.moveTo(-s * 1.4, 0); ctx.quadraticCurveTo(0, -s, s * 1.4, 0); ctx.quadraticCurveTo(0, s, -s * 1.4, 0); ctx.fill(); ctx.stroke(); }
      ctx.restore();
    }
    ctx.restore();
  }
  drawAim(ctx, t) {
    const [r, c] = this.path[this.path.length - 1];
    const [dx, dy] = DIRV[this.aim];
    const T = this.T, valid = this.path.length >= 3;
    const x = this.cx(c) + dx * T * 0.74, y = this.cy(r) + dy * T * 0.74;
    const s = T * (0.3 + 0.03 * Math.sin(t * 9));
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(dy, dx));
    ctx.globalAlpha = valid ? 1 : 0.4;
    ctx.shadowColor = '#fff'; ctx.shadowBlur = valid ? 14 : 0;
    ctx.beginPath(); ctx.moveTo(s, 0); ctx.lineTo(-s * 0.55, -s * 0.8); ctx.lineTo(-s * 0.2, 0); ctx.lineTo(-s * 0.55, s * 0.8); ctx.closePath();
    ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.shadowBlur = 0; ctx.lineWidth = 2; ctx.strokeStyle = this.colorOf(this.engine.pathColor(this.path)); ctx.stroke();
    ctx.restore();
  }
  drawSurgeAim(ctx, t) {
    // four wave targets; the picked side glows over the three lines it will wipe
    const T = this.T, M = this.M, S = this.S;
    for (const side of ['up', 'down', 'left', 'right']) {
      const b = TideEngine.surgeBox(side), on = side === this.surgeSide;
      const x0 = M + b.c0 * T, y0 = M + b.r0 * T, w = (b.c1 - b.c0 + 1) * T, h = (b.r1 - b.r0 + 1) * T;
      ctx.save();
      if (on) {
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.3 + 0.12 * Math.sin(t * 9);
        this.roundRect(x0 + 3, y0 + 3, w - 6, h - 6, T * 0.25); ctx.fillStyle = '#5ff6ff'; ctx.fill();
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.lineWidth = 4; ctx.strokeStyle = '#e8fffb'; ctx.stroke();
      }
      // arrow at the edge pointing into the board
      const [dx, dy] = DIRV[OPP[side]];
      const ex = side === 'left' ? M - T * 0.05 : side === 'right' ? M + S + T * 0.05 : M + S / 2;
      const ey = side === 'up' ? M - T * 0.05 : side === 'down' ? M + S + T * 0.05 : M + S / 2;
      const sz = T * (on ? 0.42 : 0.32) * (1 + 0.06 * Math.sin(t * 6));
      ctx.translate(ex, ey); ctx.rotate(Math.atan2(dy, dx));
      ctx.globalAlpha = on ? 1 : 0.7; if (!this.lite) { ctx.shadowColor = '#5ff6ff'; ctx.shadowBlur = on ? 18 : 8; }
      ctx.beginPath(); ctx.moveTo(sz, 0); ctx.lineTo(-sz * 0.6, -sz * 0.85); ctx.lineTo(-sz * 0.2, 0); ctx.lineTo(-sz * 0.6, sz * 0.85); ctx.closePath();
      ctx.fillStyle = on ? '#ffffff' : '#bff8ff'; ctx.fill();
      ctx.restore();
    }
  }
  drawCursor(ctx, t) {
    const [r, c] = this.cursor, T = this.T;
    ctx.save();
    ctx.setLineDash([T * 0.12, T * 0.08]); ctx.lineDashOffset = -t * 30;
    ctx.lineWidth = 3; ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = 0.9;
    this.roundRect(this.M + c * T + 2, this.M + r * T + 2, T - 4, T - 4, T * 0.22); ctx.stroke();
    ctx.restore();
  }
  drawHint(ctx, t) {
    const k = (Math.sin(t * 4) + 1) / 2;
    ctx.save();
    for (const [r, c] of this.hint.path) {
      ctx.beginPath(); ctx.arc(this.cx(c), this.cy(r), this.T * (0.46 + 0.04 * k), 0, 6.28);
      ctx.lineWidth = 3; ctx.strokeStyle = `rgba(255,255,255,${0.35 + 0.45 * k})`; ctx.stroke();
    }
    ctx.restore();
  }
  drawGuide(ctx, t) {
    const g = this.guide, T = this.T;
    const pts = g.path.map(([r, c]) => [this.cx(c), this.cy(r)]);
    if (g.dir) { const [r, c] = g.path[g.path.length - 1]; const [dx, dy] = DIRV[g.dir]; pts.push([this.cx(c) + dx * T * 0.95, this.cy(r) + dy * T * 0.95]); }
    // dotted guide line
    ctx.save(); ctx.setLineDash([T * 0.08, T * 0.14]); ctx.lineCap = 'round';
    ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.lineWidth = T * 0.07; ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.stroke();
    ctx.restore();
    // ghost finger travelling the path
    const cyc = 2600, p = (this.now % cyc) / cyc;
    if (p > 0.85) return;
    const q = Math.min(1, p / 0.75) * (pts.length - 1);
    const i = Math.min(pts.length - 2, Math.floor(q)), f = q - i;
    const x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f;
    ctx.save();
    ctx.globalAlpha = p > 0.75 ? 1 - (p - 0.75) / 0.1 : 1;
    ctx.beginPath(); ctx.arc(x, y, T * 0.3, 0, 6.28); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, T * 0.18, 0, 6.28); ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#ff7eb0'; ctx.stroke();
    ctx.restore();
  }
  drawFx(ctx, t) {
    const now = this.now, T = this.T, M = this.M, S = this.S;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const b of this.beams) {
      const p = (now - b.t0) / b.dur, a = 1 - p;
      if (b.idx < 0 || b.idx > 6) continue;
      const w = T * (0.9 - p * 0.5) * b.w;
      if (b.axis === 'd1' || b.axis === 'd2') {
        // diagonal beam through one cell, clipped to the basin
        const L = S * 1.45 * Math.min(1, p * 4);
        ctx.save();
        ctx.beginPath(); ctx.rect(M - T * 0.2, M - T * 0.2, S + T * 0.4, S + T * 0.4); ctx.clip();
        ctx.translate(this.cx(b.c), this.cy(b.idx)); ctx.rotate(b.axis === 'd1' ? Math.PI / 4 : -Math.PI / 4);
        const gd = ctx.createLinearGradient(0, -w / 2, 0, w / 2);
        gd.addColorStop(0, 'rgba(255,255,255,0)'); gd.addColorStop(0.5, b.color); gd.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.globalAlpha = a; ctx.fillStyle = gd; ctx.fillRect(-L, -w / 2, L * 2, w);
        ctx.fillStyle = '#fff'; ctx.globalAlpha = a * 0.9; ctx.fillRect(-L, -2, L * 2, 4);
        ctx.restore();
        continue;
      }
      const g = b.axis === 'h' ? ctx.createLinearGradient(0, this.cy(b.idx) - w / 2, 0, this.cy(b.idx) + w / 2) : ctx.createLinearGradient(this.cx(b.idx) - w / 2, 0, this.cx(b.idx) + w / 2, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, b.color); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = a; ctx.fillStyle = g;
      const reach = Math.min(1, p * 4);
      if (b.axis === 'h') ctx.fillRect(M + S / 2 - S / 2 * reach - T * 0.3, this.cy(b.idx) - w / 2, S * reach + T * 0.6, w);
      else ctx.fillRect(this.cx(b.idx) - w / 2, M + S / 2 - S / 2 * reach - T * 0.3, w, S * reach + T * 0.6);
      ctx.fillStyle = '#fff'; ctx.globalAlpha = a * 0.9;
      if (b.axis === 'h') ctx.fillRect(M - T * 0.2, this.cy(b.idx) - 2, S + T * 0.4, 4); else ctx.fillRect(this.cx(b.idx) - 2, M - T * 0.2, 4, S + T * 0.4);
    }
    for (const g of this.rings) {
      const p = clamp((now - g.t0) / g.dur, 0, 1);
      if (now < g.t0) continue;
      const r = g.r0 + (g.r1 - g.r0) * ease.outCubic(p);
      ctx.globalAlpha = 1 - p;
      ctx.beginPath(); ctx.arc(g.x, g.y, r, 0, 6.28);
      if (g.fill) { ctx.fillStyle = g.color; ctx.globalAlpha = (1 - p) * 0.18; ctx.fill(); ctx.globalAlpha = 1 - p; }
      ctx.lineWidth = g.w * (1 - p * 0.6); ctx.strokeStyle = g.color; ctx.stroke();
    }
    for (const ry of this.rays) {
      const p = (now - ry.t0) / ry.dur, reach = Math.min(1, p * 2.5);
      ctx.globalAlpha = 1 - p; ctx.lineWidth = T * 0.08; ctx.strokeStyle = '#fff'; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(ry.x0, ry.y0); ctx.lineTo(ry.x0 + (ry.x1 - ry.x0) * reach, ry.y0 + (ry.y1 - ry.y0) * reach); ctx.stroke();
      ctx.lineWidth = T * 0.2; ctx.strokeStyle = ry.color; ctx.globalAlpha = (1 - p) * 0.4; ctx.stroke();
    }
    for (const v of this.vortices) {
      // Whirlpool: a glowing drain with spiral arms, spinning down inside its box
      const p = clamp((now - v.t0) / v.dur, 0, 1), a = Math.sin(p * Math.PI);
      const cx = v.x0 + v.w / 2, cy = v.y0 + v.h / 2, R = Math.hypot(v.w, v.h) / 2;
      ctx.save();
      this.roundRect(v.x0, v.y0, v.w, v.h, T * 0.3); ctx.clip();
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
      g.addColorStop(0, `rgba(230,255,252,${0.55 * a})`); g.addColorStop(0.45, `rgba(95,246,255,${0.3 * a})`); g.addColorStop(1, 'rgba(95,246,255,0)');
      ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(v.x0, v.y0, v.w, v.h);
      ctx.lineCap = 'round'; ctx.strokeStyle = '#e8fffb';
      const spin = (this.reduced ? 2 : 9) * p, sy = v.h / v.w;
      for (let k = 0; k < 4; k++) {
        ctx.beginPath();
        for (let i = 0; i <= 36; i++) { const f = i / 36, an = spin + k * Math.PI / 2 + f * 4.4, rr = R * (1 - f) * (1 - p * 0.45); const px = cx + Math.cos(an) * rr, py = cy + Math.sin(an) * rr * sy; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
        ctx.lineWidth = T * 0.09 * (1 - p * 0.5); ctx.globalAlpha = a * 0.75; ctx.stroke();
      }
      ctx.restore();
      ctx.save(); ctx.globalAlpha = a; ctx.lineWidth = 4; ctx.strokeStyle = v.color;
      this.roundRect(v.x0 + 2, v.y0 + 2, v.w - 4, v.h - 4, T * 0.28); ctx.stroke(); ctx.restore();
    }
    for (const w of this.waves) {
      if (w.box) {
        // Tide Surge: a wave rolls in from one edge across three lines, foam at its crest
        const p = clamp((now - w.t0) / w.dur, 0, 1), b = w.box;
        const x0 = M + b.c0 * T, y0 = M + b.r0 * T, bw = (b.c1 - b.c0 + 1) * T, bh = (b.r1 - b.r0 + 1) * T;
        const vert = w.side === 'up' || w.side === 'down', depth = (vert ? bh : bw) + T * 0.3;
        const crest = depth * ease.outCubic(Math.min(1, p * 1.7));
        ctx.globalAlpha = p < 0.6 ? 0.95 : 0.95 * (1 - (p - 0.6) / 0.4);
        let rx, ry, rw, rh, gx0, gy0, gx1, gy1;
        if (w.side === 'down') { rx = x0 - T * 0.3; rw = bw + T * 0.6; ry = y0 + bh + T * 0.3 - crest; rh = crest; gx0 = gx1 = 0; gy0 = ry; gy1 = y0 + bh + T * 0.3; }
        else if (w.side === 'up') { rx = x0 - T * 0.3; rw = bw + T * 0.6; ry = y0 - T * 0.3; rh = crest; gx0 = gx1 = 0; gy0 = ry + rh; gy1 = ry; }
        else if (w.side === 'right') { ry = y0 - T * 0.3; rh = bh + T * 0.6; rx = x0 + bw + T * 0.3 - crest; rw = crest; gy0 = gy1 = 0; gx0 = rx; gx1 = x0 + bw + T * 0.3; }
        else { ry = y0 - T * 0.3; rh = bh + T * 0.6; rx = x0 - T * 0.3; rw = crest; gy0 = gy1 = 0; gx0 = rx + rw; gx1 = rx; }
        const g = ctx.createLinearGradient(gx0, gy0, gx1 + (vert ? 0 : 0.01), gy1 + (vert ? 0.01 : 0));
        g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.15, 'rgba(180,255,245,0.85)'); g.addColorStop(1, 'rgba(40,200,230,0.35)');
        ctx.fillStyle = g; ctx.fillRect(rx, ry, Math.max(1, rw), Math.max(1, rh));
        continue;
      }
      const p = (now - w.t0) / w.dur, [dx, dy] = DIRV[w.dir];
      const pos = -T * 2 + (S + T * 4) * ease.inOut(p);
      ctx.globalAlpha = Math.sin(p * Math.PI) * (w.soft ? 0.2 : 0.9);
      const gx0 = dx ? (dx > 0 ? M + pos - T * 2 : M + S - pos + T * 2) : 0, gy0 = dy ? (dy > 0 ? M + pos - T * 2 : M + S - pos + T * 2) : 0;
      const gx1 = dx ? (dx > 0 ? M + pos : M + S - pos) : 0, gy1 = dy ? (dy > 0 ? M + pos : M + S - pos) : 0;
      const g = ctx.createLinearGradient(gx0, gy0, gx1 || gx0 + (dx ? 1 : 0), gy1 || gy0 + (dy ? 1 : 0));
      g.addColorStop(0, 'rgba(110,255,224,0)'); g.addColorStop(0.8, 'rgba(160,255,240,0.9)'); g.addColorStop(1, 'rgba(255,255,255,1)');
      ctx.fillStyle = g;
      if (dx) ctx.fillRect(Math.min(gx0, gx1), M - T, Math.abs(gx1 - gx0) + 1, S + T * 2); else ctx.fillRect(M - T, Math.min(gy0, gy1), S + T * 2, Math.abs(gy1 - gy0) + 1);
    }
    for (const p of this.parts) {
      const a = 1 - p.life / p.max;
      ctx.globalAlpha = a; ctx.fillStyle = p.color;
      if (p.kind === 'spark') { Art.sparkle(ctx, p.x, p.y, p.r * 1.8); }
      else if (p.kind === 'bubble') { ctx.globalCompositeOperation = 'source-over'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 1.2, 0, 6.28); ctx.lineWidth = 1.5; ctx.strokeStyle = p.color; ctx.stroke(); ctx.globalCompositeOperation = 'lighter'; }
      else if (p.kind === 'shard') { ctx.globalCompositeOperation = 'source-over'; ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 1.4); ctx.globalCompositeOperation = 'lighter'; }
      else { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.28); ctx.fill(); }
    }
    ctx.restore();
    // floating score text
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const full = this.S + this.M * 2;
    for (const tx of this.texts) {
      const p = (now - tx.t0) / tx.dur;
      const y = tx.y - ease.outCubic(p) * T * 0.8;
      const s = p < 0.15 ? ease.outBack(p / 0.15) : 1;
      ctx.globalAlpha = p > 0.7 ? 1 - (p - 0.7) / 0.3 : 1;
      ctx.font = `900 ${tx.size * s}px Grandstander, ui-rounded, system-ui, sans-serif`;
      // keep the words on the board: near an edge they slide inward instead of being cut off
      const half = ctx.measureText(tx.text).width / 2 + tx.size * 0.2;
      const x = Math.max(half, Math.min(full - half, tx.x));
      ctx.lineWidth = tx.size * 0.2; ctx.strokeStyle = '#173033'; ctx.lineJoin = 'round';
      ctx.strokeText(tx.text, x, y + tx.size * 0.09); ctx.fillStyle = '#173033'; ctx.fillText(tx.text, x, y + tx.size * 0.09);
      ctx.strokeText(tx.text, x, y); ctx.fillStyle = tx.color || '#eef8f2'; ctx.fillText(tx.text, x, y);
      if (tx.sub) {
        ctx.font = `900 ${tx.size * 0.7 * s}px Grandstander, ui-rounded, system-ui, sans-serif`;
        ctx.lineWidth = tx.size * 0.16;
        ctx.strokeText(tx.sub, x, y + tx.size * 0.85); ctx.fillStyle = '#f0c06a'; ctx.fillText(tx.sub, x, y + tx.size * 0.85);
      }
    }
    ctx.restore();
  }
}
const TideEngine = Tide.TideEngine;
