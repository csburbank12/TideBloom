/* ============================================================
   REEFTURN SPECTACLE — the big moments. A deep chain reaction
   climbs through tiers (Surge ×4, Tidal Wave ×5, Tsunami ×6,
   Maelstrom ×7 and up), and the rare combos each get their own
   show. Paper confetti, a school of fish, a whale breaching behind
   the board, a sea that darkens and glows.
   With reduced motion nothing moves across the screen: the board's
   frame glows in the tier's colour, paper stars fade in and out
   where they are, and the words and sounds carry the moment.
   Two full-screen canvases: #fx-back sits behind the board, #fx-front over it.
   ============================================================ */
const SPECTACLE_TIERS = [
  { m: 4, key: 'surge', name: 'Surge', col: '#7dffb0' },
  { m: 5, key: 'tidal', name: 'Tidal Wave', col: '#ff9cf0' },
  { m: 6, key: 'tsunami', name: 'Tsunami', col: '#ffd84d' },
  { m: 7, key: 'maelstrom', name: 'Maelstrom', col: '#c9b8ff' },
];
const CONFETTI_COLS = ['#ff4f7a', '#ffcf33', '#43dd7a', '#3aa8ff', '#845aed', '#ff8c3a', '#eef8f2'];
const Spectacle = {
  fx: [], playId: -1, fired: {}, peak: 0, combos: [],
  init() {
    this.back = document.getElementById('fx-back'); this.front = document.getElementById('fx-front');
    this.bctx = this.back.getContext('2d'); this.fctx = this.front.getContext('2d');
    this.resize(); window.addEventListener('resize', () => this.resize());
  },
  resize() {
    if (!this.back) return;
    this.dpr = Math.min(2, window.devicePixelRatio || 1); this.W = innerWidth; this.H = innerHeight;
    for (const c of [this.back, this.front]) { c.width = Math.round(this.W * this.dpr); c.height = Math.round(this.H * this.dpr); }
    this.dirty = true;
  },
  tierFor(m) { let t = null; for (const x of SPECTACLE_TIERS) if (m >= x.m) t = x; return t; },
  nameFor(m) { const t = this.tierFor(m); return t ? t.name : ''; },
  get calm() { return !!view.reduced; },
  get lite() { return !!view.lite; },
  // the board's rectangle on screen, where the show is centred
  board() { const r = view.cv.getBoundingClientRect(), m = view.M; return { x: r.left + m, y: r.top + m, w: r.width - m * 2, h: r.height - m * 2, cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; },
  sync() { if (view.playId !== this.playId) { this.playId = view.playId; this.fired = {}; this.peak = 0; this.combos = []; } },

  /* ---------- triggers (from the board view, every wave of every move, replays too) ---------- */
  onCascade(m) {
    this.sync();
    this.peak = Math.max(this.peak, m);
    for (const T of SPECTACLE_TIERS) if (m >= T.m && !this.fired[T.key]) { this.fired[T.key] = 1; this.tier(T); }
  },
  onCombo(name) {
    this.sync();
    if (this.fired['c_' + name]) return;
    this.fired['c_' + name] = 1; this.combos.push(name);
    const b = this.board();
    if (this.calm) { this.frame(COMBO_COLOR[name] || '#ffd84d', 1300); this.stars(b, 8, ['#ffd84d', '#ffffff']); return; }
    if (name === 'legendary') { this.sunburst(b, ['#c8fff4', '#ffffff', '#ffd84d'], 2200); this.confetti(b, 70, CONFETTI_COLS); this.whale(b); this.punch(); }
    else if (name === 'constellation') this.constellation(b);
    else if (name === 'kaleidoscope') { this.sunburst(b, ['#ff4f7a', '#ffcf33', '#43dd7a', '#3aa8ff', '#845aed'], 1800); this.confetti(b, 40, CONFETTI_COLS); }
    else if (name === 'starburst' || name === 'compass') { this.stars(b, 14, ['#fff3b0', '#ffd84d']); this.confetti(b, 24, ['#ffd84d', '#ffb86b', '#ffffff']); }
    else if (name === 'bloomburst') this.confetti(b, 36, ['#ff9cf0', '#ffb3cf', '#ffffff'], 'petal');
    else if (name === 'whirlpool') this.spiral(b, '#5ff6ff', 900);
  },
  tier(T) {
    const b = this.board();
    Speak.say(`${T.name}!`);
    if (this.calm) {
      // nothing travels: the frame glows, stars fade in and out where they are
      this.frame(T.col, 1500 + (T.m - 4) * 300);
      this.stars(b, 6 + (T.m - 4) * 4, [T.col, '#ffffff']);
      Haptic.tap(T.m >= 6 ? [30, 50, 30, 50, 80] : [20, 40, 50]);
      if (T.m >= 6) Sound.fanfare(T.m - 3);
      return;
    }
    if (T.key === 'surge') { this.ring(b, T.col); this.confetti(b, this.lite ? 10 : 18, CONFETTI_COLS); }
    if (T.key === 'tidal') {
      // a held breath, then the school sweeps past behind the board (the paper wave and the slow-down are the view's)
      view.freezeUntil = performance.now() + 160;
      this.fish(b); this.confetti(b, this.lite ? 18 : 34, CONFETTI_COLS); this.punch();
    }
    if (T.key === 'tsunami') { this.whale(b); this.sunburst(b, ['#ffd84d', '#fff3b0'], 1900); this.confetti(b, this.lite ? 26 : 56, CONFETTI_COLS, 'shell'); this.punch(); Sound.fanfare(3); }
    if (T.key === 'maelstrom') { this.dim(2600); this.spiral(b, '#a0ffe8', 2200); this.confetti(b, this.lite ? 30 : 70, CONFETTI_COLS, 'star'); this.punch(); Sound.fanfare(4); }
    Haptic.tap(T.m >= 6 ? [30, 50, 30, 50, 80] : [20, 40, 50]);
  },
  // after the move: records and trophies
  end(res) {
    const m = res.cascades + 1, S = Save.data.spect, T = this.tierFor(m);
    if (T) S[T.key] = (S[T.key] || 0) + 1;
    if (m >= 5) S.last = { m, t: Date.now() };
    if (m > (S.best || 0)) {
      const was = S.best || 0; S.best = m;
      if (m >= 5 && was >= 4) setTimeout(() => toast('New record', `A ×${m} chain reaction, your deepest yet`), 900);
    }
    for (const c of this.combos) { S.combos = S.combos || {}; S.combos[c] = (S.combos[c] || 0) + 1; }
    if (m >= 7) unlock('casc7');
    if (T) Telemetry.track('spectacle', { tier: T.key, m, combo: res.combo || null });
  },

  /* ---------- the pieces ---------- */
  add(o) { o.t0 = performance.now(); this.fx.push(o); },
  frame(col, dur) { this.add({ k: 'frame', col, dur, layer: 'front' }); },
  ring(b, col) { this.add({ k: 'ring', col, dur: 700, b, layer: 'front' }); },
  dim(dur) { this.add({ k: 'dim', dur, layer: 'back' }); },
  punch() { const w = view.wrap; w.classList.remove('punch'); void w.offsetWidth; w.classList.add('punch'); },
  stars(b, n, cols) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, r = 0.55 + Math.random() * 0.25;
      this.add({ k: 'star', x: b.cx + Math.cos(a) * b.w * r, y: b.cy + Math.sin(a) * b.h * r, s: 8 + Math.random() * 10, col: cols[i % cols.length], dur: 1200 + Math.random() * 500, delay: i * 70, layer: 'front' });
    }
  },
  confetti(b, n, cols, shape) {
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, v = 0.5 + Math.random() * 0.75;
      this.add({ k: 'conf', x: b.cx + (Math.random() - 0.5) * b.w * 0.4, y: b.y + b.h * 0.3, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.25, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.02,
        col: cols[i % cols.length], shape: shape && Math.random() < 0.6 ? shape : ['strip', 'dot', 'star'][i % 3], s: 6 + Math.random() * 6, dur: 2000 + Math.random() * 900, layer: 'front' });
    }
  },
  fish(b) {
    const dir = Math.random() < 0.5 ? 1 : -1;
    for (let i = 0; i < (this.lite ? 7 : 13); i++) this.add({ k: 'fish', dir, y: b.y + b.h * (0.15 + Math.random() * 0.7), off: Math.random() * 0.25, s: 9 + Math.random() * 7, col: ['#ffcf33', '#ff8c3a', '#5ff6ff', '#ff9cf0'][i % 4], dur: 2300, layer: 'back' });
  },
  whale(b) { this.add({ k: 'whale', dir: Math.random() < 0.5 ? 1 : -1, b, dur: 2900, layer: 'back' }); },
  sunburst(b, cols, dur) { this.add({ k: 'rays', b, cols, dur, layer: 'back' }); },
  spiral(b, col, dur) { this.add({ k: 'spiral', b, col, dur, layer: 'back', n: this.lite ? 24 : 48 }); },
  constellation(b) {
    const pts = [];
    for (let i = 0; i < 9; i++) pts.push([b.cx + (Math.random() - 0.5) * this.W * 0.85, b.y + (Math.random() - 0.2) * b.h * 1.2]);
    pts.sort((p, q) => p[0] - q[0]);
    this.add({ k: 'const', pts, dur: 2000, layer: 'front' });
  },

  /* ---------- drawing, every frame while something is showing ---------- */
  draw(now) {
    if (!this.back) return;
    if (!this.fx.length) { if (this.dirty) { this.bctx.setTransform(1, 0, 0, 1, 0, 0); this.bctx.clearRect(0, 0, this.back.width, this.back.height); this.fctx.setTransform(1, 0, 0, 1, 0, 0); this.fctx.clearRect(0, 0, this.front.width, this.front.height); this.dirty = false; } return; }
    this.dirty = true;
    const dt = Math.min(50, now - (this.last || now)) * (view.speed || 1); this.last = now;
    for (const c of [this.bctx, this.fctx]) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.back.width, this.back.height); c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); }
    this.fx = this.fx.filter(o => now - o.t0 < o.dur + (o.delay || 0));
    for (const o of this.fx) {
      const ctx = o.layer === 'back' ? this.bctx : this.fctx;
      const p = Math.max(0, Math.min(1, (now - o.t0 - (o.delay || 0)) / o.dur));
      if (now - o.t0 < (o.delay || 0)) continue;
      ctx.save();
      this['d_' + o.k](ctx, o, p, dt, now);
      ctx.restore();
    }
  },
  d_frame(ctx, o, p) {
    const b = this.board(), a = Math.sin(p * Math.PI);
    ctx.globalAlpha = a; ctx.lineWidth = 10; ctx.strokeStyle = o.col; ctx.lineJoin = 'round';
    ctx.shadowColor = o.col; ctx.shadowBlur = this.lite ? 0 : 24;
    ctx.strokeRect(b.x - 14, b.y - 14, b.w + 28, b.h + 28);
  },
  d_ring(ctx, o, p) {
    const b = o.b, e = 1 - Math.pow(1 - p, 3), pad = 10 + e * 60;
    ctx.globalAlpha = 1 - p; ctx.lineWidth = 8 * (1 - p) + 2; ctx.strokeStyle = o.col;
    ctx.strokeRect(b.x - pad, b.y - pad, b.w + pad * 2, b.h + pad * 2);
  },
  d_dim(ctx, o, p) {
    ctx.globalAlpha = Math.sin(p * Math.PI) * 0.55; ctx.fillStyle = '#04121c'; ctx.fillRect(0, 0, this.W, this.H);
  },
  d_star(ctx, o, p) {
    ctx.globalAlpha = Math.sin(p * Math.PI); ctx.fillStyle = o.col; ctx.strokeStyle = '#173033'; ctx.lineWidth = 2;
    Art.starShape(ctx, o.x, o.y, o.s, o.col, '#173033');
  },
  d_conf(ctx, o, p, dt) {
    o.vy += 0.0012 * dt; o.vx *= 0.995; o.x += o.vx * dt; o.y += o.vy * dt; o.rot += o.vr * dt;
    ctx.globalAlpha = p > 0.75 ? 1 - (p - 0.75) / 0.25 : 1;
    ctx.translate(o.x, o.y); ctx.rotate(o.rot); ctx.fillStyle = o.col; ctx.strokeStyle = '#173033'; ctx.lineWidth = 1.6;
    const s = o.s;
    if (o.shape === 'strip') { ctx.scale(1, Math.cos(o.rot * 3)); ctx.fillRect(-s, -s * 0.35, s * 2, s * 0.7); ctx.strokeRect(-s, -s * 0.35, s * 2, s * 0.7); }
    else if (o.shape === 'dot') { ctx.beginPath(); ctx.arc(0, 0, s * 0.55, 0, 6.28); ctx.fill(); ctx.stroke(); }
    else if (o.shape === 'petal') { ctx.beginPath(); ctx.ellipse(0, 0, s, s * 0.55, 0, 0, 6.28); ctx.fill(); ctx.stroke(); }
    else if (o.shape === 'shell') { ctx.beginPath(); ctx.moveTo(0, s); ctx.lineTo(-s, -s * 0.2); ctx.quadraticCurveTo(0, -s * 1.3, s, -s * 0.2); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    else Art.starShape(ctx, 0, 0, s * 0.8, o.col, '#173033');
  },
  d_fish(ctx, o, p) {
    const x = o.dir > 0 ? -60 + (this.W + 120) * Math.min(1, Math.max(0, p * 1.25 - o.off)) : this.W + 60 - (this.W + 120) * Math.min(1, Math.max(0, p * 1.25 - o.off));
    const y = o.y + Math.sin(p * 18 + o.off * 20) * 6, s = o.s;
    ctx.translate(x, y); ctx.scale(o.dir, 1);
    ctx.fillStyle = o.col; ctx.strokeStyle = '#173033'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(0, 0, s * 1.5, s * 0.85, 0, 0, 6.28); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-s * 1.3, 0); ctx.lineTo(-s * 2.4, -s * 0.9); ctx.lineTo(-s * 2.4, s * 0.9); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#173033'; ctx.beginPath(); ctx.arc(s * 0.75, -s * 0.15, s * 0.2, 0, 6.28); ctx.fill();
  },
  d_whale(ctx, o, p) {
    // a paper whale arcs up behind the board, spouts at the top, and dives
    const b = o.b, x = o.dir > 0 ? b.x - b.w * 0.6 + b.w * 2.2 * p : b.x + b.w * 1.6 - b.w * 2.2 * p;
    const y = b.y + b.h * 0.95 - Math.sin(p * Math.PI) * b.h * 1.05, s = b.w * 0.36, ang = Math.cos(p * Math.PI) * -0.7 * o.dir;
    ctx.translate(x, y); ctx.rotate(ang); ctx.scale(o.dir, 1);
    ctx.lineJoin = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = '#173033';
    ctx.fillStyle = '#5f8fa8';
    ctx.beginPath(); ctx.moveTo(-s, 0); ctx.bezierCurveTo(-s * 0.9, -s * 0.55, s * 0.4, -s * 0.62, s * 0.9, -s * 0.12); ctx.quadraticCurveTo(s * 1.05, s * 0.2, s * 0.7, s * 0.3);
    ctx.bezierCurveTo(s * 0.1, s * 0.45, -s * 0.6, s * 0.3, -s, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#d9eee5'; ctx.beginPath(); ctx.moveTo(-s * 0.7, s * 0.12); ctx.bezierCurveTo(-s * 0.2, s * 0.36, s * 0.4, s * 0.36, s * 0.7, s * 0.3); ctx.bezierCurveTo(s * 0.2, s * 0.5, -s * 0.4, s * 0.42, -s * 0.7, s * 0.12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5f8fa8'; ctx.beginPath(); ctx.moveTo(-s * 0.95, -s * 0.02); ctx.lineTo(-s * 1.35, -s * 0.38); ctx.quadraticCurveTo(-s * 1.2, -s * 0.05, -s * 1.42, s * 0.22); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#173033'; ctx.beginPath(); ctx.arc(s * 0.55, -s * 0.12, s * 0.05, 0, 6.28); ctx.fill();
    if (p > 0.38 && p < 0.7) {
      const k = (p - 0.38) / 0.32;
      ctx.globalAlpha = 1 - k; ctx.strokeStyle = '#eef8f2'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      for (const a of [-0.5, 0, 0.5]) { ctx.beginPath(); ctx.moveTo(s * 0.35, -s * 0.5); ctx.lineTo(s * 0.35 + Math.sin(a) * s * 0.5 * k, -s * 0.5 - Math.cos(a) * s * 0.55 * k); ctx.stroke(); }
    }
  },
  d_rays(ctx, o, p) {
    const b = o.b, R = Math.hypot(this.W, this.H), n = 16, rot = p * 0.9;
    ctx.globalAlpha = Math.sin(p * Math.PI) * 0.5; ctx.translate(b.cx, b.cy); ctx.rotate(rot);
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = o.cols[i % o.cols.length];
      const a0 = i / n * 6.283, a1 = a0 + 6.283 / n / 2;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a0) * R, Math.sin(a0) * R); ctx.lineTo(Math.cos(a1) * R, Math.sin(a1) * R); ctx.closePath(); ctx.fill();
    }
  },
  d_spiral(ctx, o, p) {
    // glowing plankton swirl in toward the board, then burst outward as light
    const b = o.b, R0 = Math.max(b.w, b.h) * 1.1;
    for (let i = 0; i < o.n; i++) {
      const f = i / o.n, an = f * 12.566 + p * 7, rr = p < 0.7 ? R0 * (1 - p / 0.7 * 0.55) * (0.55 + f * 0.45) : R0 * (0.45 + (p - 0.7) / 0.3 * 1.2) * (0.55 + f * 0.45);
      const a = p < 0.7 ? 0.9 : 0.9 * (1 - (p - 0.7) / 0.3);
      const x = b.cx + Math.cos(an) * rr, y = b.cy + Math.sin(an) * rr * 0.9;
      ctx.globalAlpha = a * 0.35; ctx.fillStyle = o.col; ctx.beginPath(); ctx.arc(x, y, 9, 0, 6.28); ctx.fill();
      ctx.globalAlpha = a; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, y, 3, 0, 6.28); ctx.fill();
    }
  },
  d_const(ctx, o, p) {
    // Spine Storm: stars appear across the sea and join up into a constellation
    const n = o.pts.length, upto = Math.min(n, p * n * 1.6);
    ctx.globalAlpha = p > 0.8 ? (1 - p) / 0.2 : 1; ctx.lineWidth = 3; ctx.strokeStyle = '#fff3b0'; ctx.setLineDash([6, 7]);
    ctx.beginPath(); for (let i = 0; i < Math.floor(upto); i++) { const [x, y] = o.pts[i]; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.stroke(); ctx.setLineDash([]);
    for (let i = 0; i < Math.floor(upto); i++) Art.starShape(ctx, o.pts[i][0], o.pts[i][1], 11, '#ffd84d', '#173033');
  },
};
