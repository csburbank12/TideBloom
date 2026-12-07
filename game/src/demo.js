/* ============================================================
   DEMOS — tiny looping animations that show a gesture instead of explaining it.
   A ghost finger drags a chain on a small board, the tide shows, the move resolves, the tide falls.
   ============================================================ */
const Demo = (() => {
  const live = new Set();
  let raf = 0;
  const DV = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };
  const SP_WORD = { rh: 'Ripple!', rv: 'Ripple!', pulse: 'Pulse!', prism: 'Prism!', star: 'Urchin!' };
  const ease = p => p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // Each script: grid rows (digits = colours), specials, the path the finger drags, the tide it sets,
  // an optional drag past the end ("over"), what the move makes or fires, and the cells it clears.
  const SCRIPTS = {
    chain: { grid: ['3123', '2003', '1201', '3122'], path: [[1, 1], [1, 2], [2, 2]], tide: 'down', caption: 'Drag 3+ matching' },
    diagonal: { grid: ['1321', '2032', '3101', '2310'], path: [[1, 1], [2, 2], [3, 3]], tide: 'down', caption: 'Corners link too' },
    tide: { grid: ['2312', '1231', '3023', '2001'], path: [[3, 2], [3, 1], [2, 1]], tide: 'up', caption: 'Last swipe = tide' },
    aim: { grid: ['3121', '0003', '2312', '1231'], path: [[1, 0], [1, 1], [1, 2]], tide: 'down', over: 'down', caption: 'Drag past the end to aim' },
    ripple: { grid: ['3123', '0001', '2302', '1231'], path: [[1, 0], [1, 1], [1, 2], [2, 2]], tide: 'down', make: 'rv', caption: 'Link 4: Ripple' },
    pulse: { grid: ['3123', '0000', '2310', '1231'], path: [[1, 0], [1, 1], [1, 2], [1, 3], [2, 3]], tide: 'down', make: 'pulse', caption: 'Link 5: Pulse' },
    prism: { grid: ['3123', '0000', '2310', '1230'], path: [[1, 0], [1, 1], [1, 2], [1, 3], [2, 3], [3, 3]], tide: 'down', make: 'prism', caption: 'Link 6: Prism' },
    fire: { grid: ['2312', '0023', '1031', '3212'], sp: { '1,0': 'rv' }, path: [[1, 0], [1, 1], [2, 1]], tide: 'down', fx: { type: 'beamV', c: 0 }, caption: 'Link a power to fire it' },
    combo: { grid: ['2312', '1003', '3201', '1312'], sp: { '1,1': 'rh', '1,2': 'pulse' }, path: [[1, 1], [1, 2], [2, 2]], tide: 'down', fx: { type: 'riptide', r: 2, c: 2 }, caption: 'Two powers: combo' },
    loop: { grid: ['31231', '20032', '13001', '21312', '32123'], path: [[1, 1], [1, 2], [2, 2], [2, 1], [1, 1]], tide: 'up', fx: { type: 'whirl', r0: 0, c0: 0, r1: 3, c1: 3 }, caption: 'Close a loop: Whirlpool' },
    urchin: { grid: ['21312', '30021', '13203', '23102', '12321'], sp: { '1,1': 'star' }, path: [[1, 1], [1, 2], [2, 2]], tide: 'down', fx: { type: 'x', r: 1, c: 1 }, caption: 'Urchins fire corner to corner' },
    surge: { grid: ['21312', '13021', '32103', '20312', '13231'], surge: 'down', fx: { type: 'surge', side: 'down', r0: 3, r1: 4 }, caption: 'Full meter: tap, then a side' },
  };

  function tick(now) {
    raf = 0;
    for (const d of live) {
      if (!d.cv.isConnected) { live.delete(d); continue; }
      if (d.visible) { try { d.draw(now); } catch (e) { live.delete(d); } }
    }
    if (live.size) raf = requestAnimationFrame(tick);
  }

  class Player {
    constructor(key, size) {
      this.key = key; this.s = SCRIPTS[key];
      this.rows = this.s.grid.length; this.cols = this.s.grid[0].length;
      this.size = size; this.pad = size * 0.06;
      this.T = (size - this.pad * 2) / Math.max(this.rows, this.cols);
      this.W = this.cols * this.T + this.pad * 2; this.H = this.rows * this.T + this.pad * 2 + (this.s.surge ? this.T * 0.9 : 0);
      this.dpr = Math.min(2, window.devicePixelRatio || 1);
      const cv = this.cv = document.createElement('canvas');
      cv.width = Math.round(this.W * this.dpr); cv.height = Math.round(this.H * this.dpr);
      cv.style.width = this.W + 'px'; cv.style.height = this.H + 'px';
      cv.className = 'demo-cv'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', this.s.caption);
      this.ctx = cv.getContext('2d');
      this.visible = true; this.t0 = performance.now();
      this.plan();
    }
    cx(c) { return this.pad + (c + 0.5) * this.T; }
    cy(r) { return this.pad + (r + 0.5) * this.T; }
    /* Work out one loop of the animation: who clears, where everything falls, what drifts in. */
    plan() {
      const s = this.s, R = this.rows, Cn = this.cols;
      const cells = [];
      for (let r = 0; r < R; r++) for (let c = 0; c < Cn; c++) {
        const sp = s.sp && s.sp[r + ',' + c];
        cells.push({ r, c, col: +s.grid[r][c], sp: sp || null, id: r * Cn + c });
      }
      const at = (r, c) => cells.find(x => x.r === r && x.c === c);
      const path = s.path || [];
      const loop = path.length > 4 && path[0][0] === path[path.length - 1][0] && path[0][1] === path[path.length - 1][1];
      const gone = new Set(path.map(([r, c]) => r * Cn + c));
      const fx = s.fx;
      if (fx) for (const x of cells) {
        const { r, c } = x;
        const hit = fx.type === 'beamV' ? c === fx.c
          : fx.type === 'riptide' ? Math.abs(r - fx.r) <= 1 || Math.abs(c - fx.c) <= 1
          : fx.type === 'whirl' ? r >= fx.r0 && r <= fx.r1 && c >= fx.c0 && c <= fx.c1
          : fx.type === 'x' ? Math.abs(r - fx.r) === Math.abs(c - fx.c) || (Math.abs(r - fx.r) <= 1 && Math.abs(c - fx.c) <= 1)
          : fx.type === 'surge' ? r >= fx.r0 && r <= fx.r1 : false;
        if (hit) gone.add(x.id);
      }
      const last = path.length ? path[path.length - 1] : null;
      // the made special appears at the end of the chain and falls with the rest
      let made = null;
      if (s.make && last) made = { r: last[0], c: last[1], col: s.make === 'prism' ? -1 : +s.grid[last[0]][last[1]], sp: s.make, id: 1000, made: true };
      const dir = s.surge || s.tide, [dr, dc] = DV[dir];
      const keep = cells.filter(x => !gone.has(x.id)).concat(made ? [made] : []);
      // compact each line toward the tide, new Bloomlings drift in from the far side
      const lines = dr ? Cn : R, len = dr ? R : Cn;
      let spawn = 7;
      const moves = [];
      for (let i = 0; i < lines; i++) {
        const lineCells = keep.filter(x => (dr ? x.c : x.r) === i)
          .sort((a, b) => dr ? (dr > 0 ? b.r - a.r : a.r - b.r) : (dc > 0 ? b.c - a.c : a.c - b.c));
        lineCells.forEach((x, k) => {
          const tr = dr ? (dr > 0 ? R - 1 - k : k) : i, tc = dr ? i : (dc > 0 ? Cn - 1 - k : k);
          moves.push({ x, fr: x.r, fc: x.c, tr, tc });
        });
        for (let k = lineCells.length; k < len; k++) {
          const tr = dr ? (dr > 0 ? R - 1 - k : k) : i, tc = dr ? i : (dc > 0 ? Cn - 1 - k : k);
          const off = len - lineCells.length;
          const fr = tr - dr * off, fc = tc - dc * off;
          moves.push({ x: { col: (spawn = (spawn * 7 + 3) % 4), sp: null, id: 2000 + moves.length }, fr, fc, tr, tc, fresh: true });
        }
      }
      // timeline (ms)
      const steps = Math.max(0, path.length - 1);
      const t = {};
      t.start = 350;
      if (s.surge) { t.tapMeter = 900; t.tapSide = 1500; t.release = 1650; }
      else { t.dragEnd = t.start + steps * 320; t.overEnd = t.dragEnd + (s.over ? 380 : 0); t.release = t.overEnd + 260; }
      t.pop = t.release; t.fx = t.release + 120; t.made = t.release + 260;
      t.fall = t.release + (fx ? 620 : 320) + (made ? 380 : 0);
      t.end = t.fall + 420; t.total = t.end + 1100;
      Object.assign(this, { cells, at, path, loop, gone, made, moves, dir, tl: t });
    }
    fingerAt(t) {
      const tl = this.tl, s = this.s, P = this.path;
      if (s.surge) {
        const meter = [this.W - this.pad - this.T * 0.42, this.H - this.T * 0.45];
        const side = [this.cx((this.cols - 1) / 2), this.cy(this.rows - 1) + this.T * 0.3];
        if (t < tl.tapMeter - 300) return null;
        if (t < tl.tapMeter) return { x: meter[0], y: meter[1] + (tl.tapMeter - t) * 0.08, down: false };
        if (t < tl.tapMeter + 120) return { x: meter[0], y: meter[1], down: true };
        if (t < tl.tapSide) { const k = ease((t - tl.tapMeter - 120) / (tl.tapSide - tl.tapMeter - 120)); return { x: meter[0] + (side[0] - meter[0]) * k, y: meter[1] + (side[1] - meter[1]) * k, down: false }; }
        if (t < tl.release + 120) return { x: side[0], y: side[1], down: true };
        return null;
      }
      if (t < tl.start - 250 || t > tl.release + 200) return null;
      if (t < tl.start) return { x: this.cx(P[0][1]), y: this.cy(P[0][0]) + this.T * 0.4 * (tl.start - t) / 250, down: false };
      if (t < tl.dragEnd) {
        const q = (t - tl.start) / 320, i = Math.min(P.length - 2, Math.floor(q)), f = ease(q - i);
        const a = P[i], b = P[i + 1];
        return { x: this.cx(a[1] + (b[1] - a[1]) * f), y: this.cy(a[0] + (b[0] - a[0]) * f), down: true, n: i + 1 + (f > 0.5 ? 1 : 0) };
      }
      const L = P[P.length - 1];
      let x = this.cx(L[1]), y = this.cy(L[0]);
      if (this.s.over && t >= tl.dragEnd) { const k = ease(clamp((t - tl.dragEnd) / 380, 0, 1)), [dr, dc] = DV[this.s.over]; x += dc * this.T * 0.7 * k; y += dr * this.T * 0.7 * k; }
      return { x, y, down: t < tl.release, n: P.length - (this.loop ? 1 : 0) };
    }
    draw(now) {
      const ctx = this.ctx, T = this.T, tl = this.tl, s = this.s;
      const t = (now - this.t0) % tl.total, sec = now / 1000;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, this.W, this.H);
      // basin
      const gw = this.cols * T, gh = this.rows * T;
      ctx.save();
      round(ctx, this.pad * 0.4, this.pad * 0.4, gw + this.pad * 1.2, gh + this.pad * 1.2, T * 0.28);
      const bg = ctx.createLinearGradient(0, 0, 0, gh); bg.addColorStop(0, 'rgba(10,40,78,0.9)'); bg.addColorStop(1, 'rgba(3,14,34,0.95)');
      ctx.fillStyle = bg; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(140,235,255,0.35)'; ctx.stroke();
      ctx.restore();
      // how far along the drag is
      const finger = this.fingerAt(t);
      const linkedN = s.surge ? 0 : t < tl.start ? 0 : t >= tl.dragEnd ? this.path.length : Math.min(this.path.length, 1 + Math.floor((t - tl.start) / 320 + 0.5));
      const linked = this.path.slice(0, linkedN);
      const sel = new Set(linked.map(([r, c]) => r * this.cols + c));
      // tide glow on the edge the swipe points at
      const aimNow = s.surge ? (t > tl.tapSide - 150 && t < tl.fall + 300 ? s.surge : null)
        : (linkedN >= 3 && t < tl.fall + 300 ? (s.over && t >= tl.dragEnd + 120 ? s.over : naturalAim(linked)) : null);
      if (aimNow) edgeGlow(ctx, this, aimNow, sec);
      // cells
      const falling = t >= tl.fall, fk = falling ? ease(clamp((t - tl.fall) / 380, 0, 1)) : 0;
      ctx.save(); round(ctx, this.pad * 0.5, this.pad * 0.5, gw + this.pad, gh + this.pad, T * 0.26); ctx.clip();
      if (falling) {
        for (const m of this.moves) {
          const r = m.fr + (m.tr - m.fr) * fk, c = m.fc + (m.tc - m.fc) * fk;
          creature(ctx, this, m.x, this.cx(c), this.cy(r), sec, 1, 1);
        }
      } else {
        for (const x of this.cells) {
          const id = x.id;
          let sc = sel.has(id) ? 1.14 : 1, al = 1;
          if (this.gone.has(id) && t >= tl.pop) {
            const delay = sel.has(id) || !s.fx ? 0 : 120;
            const k = clamp((t - tl.pop - delay) / 220, 0, 1); sc *= 1 - k; al = 1 - k;
            if (k >= 1) continue;
          }
          creature(ctx, this, x, this.cx(x.c), this.cy(x.r), sec, sc, al, sel.has(id));
        }
        if (this.made && t >= tl.made) {
          const k = clamp((t - tl.made) / 260, 0, 1), sc = k < 1 ? 0.2 + 1.0 * Math.sin(k * Math.PI / 2) * 1.1 : 1;
          creature(ctx, this, this.made, this.cx(this.made.c), this.cy(this.made.r), sec, Math.min(1.15, sc), 1);
        }
      }
      ctx.restore();
      // the path line
      if (!s.surge && linkedN && t < tl.release) {
        ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); linked.forEach(([r, c], i) => i ? ctx.lineTo(this.cx(c), this.cy(r)) : ctx.moveTo(this.cx(c), this.cy(r)));
        if (finger && finger.down) ctx.lineTo(finger.x, finger.y);
        const col = colorOf(+s.grid[this.path[0][0]][this.path[0][1]]);
        ctx.lineWidth = T * 0.2; ctx.strokeStyle = col; ctx.globalAlpha = 0.9; ctx.stroke();
        ctx.lineWidth = T * 0.07; ctx.strokeStyle = '#fff'; ctx.stroke();
        ctx.restore();
        if (this.loop && linkedN === this.path.length) {
          // closed: show the area the Whirlpool will swallow
          const f = s.fx; ctx.save(); ctx.globalAlpha = 0.85; ctx.setLineDash([T * 0.14, T * 0.09]); ctx.lineDashOffset = -sec * 30;
          round(ctx, this.pad + f.c0 * T + 2, this.pad + f.r0 * T + 2, (f.c1 - f.c0 + 1) * T - 4, (f.r1 - f.r0 + 1) * T - 4, T * 0.24);
          ctx.lineWidth = 2.5; ctx.strokeStyle = '#bff8ff'; ctx.stroke(); ctx.restore();
        }
      }
      // overshoot arrow
      if (aimNow && !s.surge && t < tl.release + 120) {
        const L = this.path[this.path.length - 1], [dr, dc] = DV[aimNow];
        arrow(ctx, this.cx(L[1]) + dc * T * 0.72, this.cy(L[0]) + dr * T * 0.72, Math.atan2(dr, dc), T * 0.28, '#fff');
      }
      // effects
      if (s.fx && t >= tl.fx && t < tl.fx + 520) drawFx(ctx, this, s.fx, (t - tl.fx) / 520, sec);
      if (this.made && t >= tl.made && t < tl.made + 900) {
        const k = (t - tl.made) / 900;
        ctx.save(); ctx.globalAlpha = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = `700 ${T * 0.42}px Fredoka, ui-rounded, system-ui, sans-serif`; ctx.lineWidth = T * 0.1; ctx.strokeStyle = 'rgba(10,10,40,0.85)';
        const y = this.cy(this.made.r) - T * (0.6 + k * 0.3);
        ctx.strokeText(SP_WORD[this.made.sp], this.cx(this.made.c), y); ctx.fillStyle = '#ffd84d'; ctx.fillText(SP_WORD[this.made.sp], this.cx(this.made.c), y);
        ctx.restore();
      }
      // surge meter
      if (s.surge) {
        const mx = this.W - this.pad - T * 0.42, my = this.H - T * 0.45, k = clamp(t / (tl.tapMeter - 200), 0, 1);
        const used = t > tl.release;
        ctx.save();
        ctx.beginPath(); ctx.arc(mx, my, T * 0.34, 0, 6.283); ctx.fillStyle = '#06203f'; ctx.fill();
        ctx.beginPath(); ctx.arc(mx, my, T * 0.34, -Math.PI / 2, -Math.PI / 2 + 6.283 * (used ? 0 : k)); ctx.lineWidth = T * 0.1; ctx.strokeStyle = '#5ff6ff'; ctx.stroke();
        if (k >= 1 && !used) { ctx.globalAlpha = 0.5 + 0.5 * Math.sin(sec * 9); ctx.beginPath(); ctx.arc(mx, my, T * 0.44, 0, 6.283); ctx.lineWidth = 2; ctx.strokeStyle = '#e8fffb'; ctx.stroke(); ctx.globalAlpha = 1; }
        ctx.strokeStyle = '#fff'; ctx.lineWidth = T * 0.06; ctx.lineCap = 'round';
        for (let i = 0; i < 2; i++) { ctx.beginPath(); for (let j = 0; j <= 10; j++) { const x = mx - T * 0.18 + j * T * 0.036, y = my - T * 0.06 + i * T * 0.13 + Math.sin(j * 0.9) * T * 0.035; if (j) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.stroke(); }
        ctx.restore();
      }
      // ghost finger
      if (finger) {
        ctx.save();
        ctx.beginPath(); ctx.arc(finger.x, finger.y, T * (finger.down ? 0.28 : 0.32), 0, 6.283); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fill();
        ctx.beginPath(); ctx.arc(finger.x, finger.y, T * 0.16, 0, 6.283); ctx.fillStyle = '#fff'; ctx.fill();
        ctx.lineWidth = 2.5; ctx.strokeStyle = '#ff7eb0'; ctx.stroke();
        if (finger.n >= 2) {
          // live count, like the game's badge
          const bx = finger.x + T * 0.3, by = finger.y - T * 0.34;
          ctx.beginPath(); ctx.arc(bx, by, T * 0.19, 0, 6.283); ctx.fillStyle = this.loop && finger.n >= 4 && linkedN === this.path.length ? '#5ff6ff' : finger.n >= 4 ? '#ffd84d' : '#fff'; ctx.fill();
          ctx.fillStyle = '#1a1033'; ctx.font = `700 ${T * 0.26}px Fredoka, ui-rounded, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(String(finger.n), bx, by + 1);
        }
        ctx.restore();
      }
    }
  }

  function naturalAim(p) {
    if (p.length < 2) return null;
    const a = p[p.length - 2], b = p[p.length - 1];
    return b[0] > a[0] ? 'down' : b[0] < a[0] ? 'up' : b[1] > a[1] ? 'right' : 'left';
  }
  function colorOf(col) { return col >= 0 && C.BLOOMLINGS[col] ? C.BLOOMLINGS[col].color : '#ffffff'; }
  function round(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function creature(ctx, d, x, px, py, sec, scale, alpha, selected) {
    const spec = x.sp === 'prism' ? { sp: 'prism' } : { col: x.col, sp: x.sp };
    Art.creature(ctx, px, py, d.T, spec, { t: sec + (x.id || 0) * 0.37, scale, alpha, mood: selected ? 'sel' : 'idle', dpr: d.dpr });
  }
  function arrow(ctx, x, y, ang, s, fill) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.shadowColor = '#fff'; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.moveTo(s, 0); ctx.lineTo(-s * 0.55, -s * 0.8); ctx.lineTo(-s * 0.2, 0); ctx.lineTo(-s * 0.55, s * 0.8); ctx.closePath();
    ctx.fillStyle = fill; ctx.fill(); ctx.restore();
  }
  function edgeGlow(ctx, d, dir, sec) {
    const T = d.T, x0 = d.pad, y0 = d.pad, w = d.cols * T, h = d.rows * T, [dr, dc] = DV[dir];
    ctx.save(); ctx.globalAlpha = 0.5 + 0.2 * Math.sin(sec * 8);
    const g = dc ? ctx.createLinearGradient(dc > 0 ? x0 + w - T * 0.5 : x0 + T * 0.5, 0, dc > 0 ? x0 + w : x0, 0) : ctx.createLinearGradient(0, dr > 0 ? y0 + h - T * 0.5 : y0 + T * 0.5, 0, dr > 0 ? y0 + h : y0);
    g.addColorStop(0, 'rgba(95,246,255,0)'); g.addColorStop(1, '#5ff6ff'); ctx.fillStyle = g;
    if (dc) ctx.fillRect(dc > 0 ? x0 + w - T * 0.5 : x0, y0, T * 0.5, h); else ctx.fillRect(x0, dr > 0 ? y0 + h - T * 0.5 : y0, w, T * 0.5);
    ctx.restore();
  }
  function drawFx(ctx, d, fx, p, sec) {
    const T = d.T, a = Math.sin(clamp(p, 0, 1) * Math.PI);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const band = (x, y, w, h) => { ctx.globalAlpha = a; ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, w, h); };
    if (fx.type === 'beamV') band(d.cx(fx.c) - T * 0.25, d.pad, T * 0.5, d.rows * T);
    else if (fx.type === 'riptide') { for (let k = -1; k <= 1; k++) { band(d.pad, d.cy(fx.r + k) - T * 0.2, d.cols * T, T * 0.4); band(d.cx(fx.c + k) - T * 0.2, d.pad, T * 0.4, d.rows * T); } }
    else if (fx.type === 'x') {
      const x = d.cx(fx.c), y = d.cy(fx.r), L = T * 6;
      for (const ang of [Math.PI / 4, -Math.PI / 4]) { ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.globalAlpha = a; ctx.fillStyle = '#fff'; ctx.fillRect(-L, -T * 0.22, L * 2, T * 0.44); ctx.restore(); }
    } else if (fx.type === 'whirl') {
      const x0 = d.pad + fx.c0 * T, y0 = d.pad + fx.r0 * T, w = (fx.c1 - fx.c0 + 1) * T, h = (fx.r1 - fx.r0 + 1) * T, cx = x0 + w / 2, cy = y0 + h / 2, R = Math.hypot(w, h) / 2;
      ctx.globalAlpha = a; ctx.strokeStyle = '#e8fffb'; ctx.lineWidth = T * 0.12; ctx.lineCap = 'round';
      for (let k = 0; k < 4; k++) { ctx.beginPath(); for (let i = 0; i <= 30; i++) { const f = i / 30, an = p * 8 + k * Math.PI / 2 + f * 4.4, rr = R * (1 - f) * (1 - p * 0.4); const px = cx + Math.cos(an) * rr, py = cy + Math.sin(an) * rr; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); } ctx.stroke(); }
    } else if (fx.type === 'surge') {
      const y1 = d.pad + (fx.r1 + 1) * T, depth = (fx.r1 - fx.r0 + 1) * T, crest = depth * ease(clamp(p * 1.6, 0, 1));
      const g = ctx.createLinearGradient(0, y1 - crest, 0, y1); g.addColorStop(0, '#ffffff'); g.addColorStop(1, 'rgba(40,200,230,0.4)');
      ctx.globalAlpha = 0.95 * (p < 0.6 ? 1 : 1 - (p - 0.6) / 0.4); ctx.fillStyle = g; ctx.fillRect(d.pad, y1 - crest, d.cols * T, crest);
    }
    ctx.restore();
  }

  return {
    SCRIPTS,
    has: key => !!SCRIPTS[key],
    /* One frame at a chosen point of the loop (0..1), for store art and tests. */
    still(key, size, frac) { const d = new Player(key, size); d.draw(d.t0 + d.tl.total * frac); return d.cv; },
    caption: key => SCRIPTS[key] ? SCRIPTS[key].caption : '',
    /* A playing demo canvas. Pass an IntersectionObserver root to pause it while scrolled away. */
    make(key, size) {
      const d = new Player(key, size);
      live.add(d);
      if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver(es => { for (const e of es) d.visible = e.isIntersecting; });
        io.observe(d.cv);
      }
      if (!raf) raf = requestAnimationFrame(tick);
      return d.cv;
    },
  };
})();
