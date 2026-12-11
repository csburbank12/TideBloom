/* ============================================================
   REEFTURN ENGINE — pure game logic. No DOM, no timing.
   The renderer reads the "steps" this engine returns and animates them.
   ============================================================ */
(function (root) {
  'use strict';

  const N = 7;
  const DIRS = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };
  const N4 = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  // chains link in all eight directions: side by side and corner to corner
  const N8 = [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const touching = (r1, c1, r2, c2) => Math.max(Math.abs(r1 - r2), Math.abs(c1 - c2)) === 1;
  const BLAST_BONUS = { rh: 60, rv: 60, pulse: 100, prism: 150, lev: 250, star: 90, whirl: 200, surge: 300 };
  const COMBO_BONUS = { crosscurrent: 300, riptide: 400, bloomburst: 500, kaleidoscope: 600, compass: 450, starburst: 550, constellation: 700, legendary: 2000 };
  const STAR_AT = 3;        // a move whose cascades reach this depth leaves an Urchin behind
  const SURGE_NEED = 60;    // Bloomlings cleared to charge a Tide Surge
  const SURGE_CHAIN = 10;   // a chain this long charges it at once

  class RNG {
    constructor(seed) { this.s = (seed >>> 0) || 1; }
    next() {
      let t = (this.s = (this.s + 0x6D2B79F5) >>> 0);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    int(n) { return Math.floor(this.next() * n); }
    shuffle(a) {
      for (let i = a.length - 1; i > 0; i--) { const j = this.int(i + 1); const t = a[i]; a[i] = a[j]; a[j] = t; }
      return a;
    }
    clone() { const r = new RNG(1); r.s = this.s; return r; }
  }

  function hashString(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  const kindOf = sp => (sp === 'rh' || sp === 'rv') ? 'ripple' : sp;
  // a closed loop repeats its first cell at the end: [[a],[b],[c],[d],[a]]
  const isLoop = p => !!p && p.length >= 5 && p[0][0] === p[p.length - 1][0] && p[0][1] === p[p.length - 1][1];
  const inB = (r, c) => r >= 0 && c >= 0 && r < N && c < N;

  class TideEngine {
    constructor(o) {
      o = o || {};
      this.R = N; this.C = N;
      this.palette = (o.palette || [0, 1, 2, 3]).slice();
      this.seed = (o.seed == null ? 12345 : o.seed) >>> 0;
      this.rng = new RNG(this.seed);
      this.movesLeft = o.moves == null ? Infinity : o.moves;
      this.movesUsed = 0;
      this.goals = (o.goals || []).map(g => Object.assign({}, g, { have: 0 }));
      this.score = 0;
      this.gravity = 'down';
      this.nextId = 1;
      this.avoidP = o.avoidP == null ? 0.8 : o.avoidP;
      this.rockChance = o.rockChance || 0;
      this.rockHp = o.rockHp || 1;
      this.pearlsMax = o.pearlsMax || 2;
      this.earn = !!o.earn;
      this.noRefill = !!o.noRefill;
      this.richStart = !!o.richStart;
      this.square = !!o.square;
      this.starsOn = o.stars !== false;   // the tutorial keeps its scripted boards free of surprises           // the level that teaches Whirlpools opens with a 2x2 square to close   // deal until the opening board holds a chain of 4+ (levels and open modes, not fixed puzzles)   // One Move: the tide falls but nothing new drifts in
      this.cascadeCap = 40;
      this.cascadeBoost = o.cascadeBoost || 1;   // Weekly Twist 'Spring Tide': every cascade wave scores this many times more
      this.contrary = !!o.contrary;               // Weekly Twist 'Contrary Current': the board turns every aim around (read by the view)
      this.surgeOn = !!o.surge;           // Tide Surge meter (levels past the opening, open modes)
      this.surgeCharge = 0; this.surgeNeed = SURGE_NEED;
      this.stats = { cleared: [0, 0, 0, 0, 0, 0], bubbles: 0, rocks: 0, kelp: 0, grown: 0, frost: 0, pearls: 0, made: 0, used: 0, bestChain: 0, bestCascade: 0, loops: 0, stars: 0, surges: 0 };
      this.recent = new Set();
      this.grid = []; this.frost = [];
      for (let r = 0; r < N; r++) { this.grid.push(new Array(N).fill(null)); this.frost.push(new Array(N).fill(0)); }
      // gaps in the reef ('#' in a layout): no Bloomling ever sits there, and each stretch of a line between gaps falls and refills on its own
      this.voids = null;
      if (o.layout && o.layout.some(row => row.indexOf('#') >= 0)) this.voids = o.layout.map(row => Array.from({ length: N }, (_, c) => row[c] === '#'));
      this.shore = DIRS[o.shore] ? o.shore : null;   // pearls wash up only on this side of the pool
      this.kelpCut = 0;
      this.setup(o.layout || null, o.frostLayout || null, o.specials || null);
      this.syncScoreGoal();
    }

    /* ---------- cells ---------- */
    mk(k, col, extra) {
      const x = { id: this.nextId++, k, col: col == null ? -1 : col, sp: null, bub: 0, hp: 0 };
      if (extra) Object.assign(x, extra);
      return x;
    }
    static matchable(x) { return !!x && x.k === 'c' && !x.bub && x.col >= 0; }
    static connectable(x) { return !!x && x.k === 'c' && !x.bub; }

    runLenAt(r, c, col) {
      const g = this.grid;
      const m = (rr, cc) => { if (!inB(rr, cc)) return false; const x = g[rr][cc]; return TideEngine.matchable(x) && x.col === col; };
      let h = 1; for (let k = c - 1; m(r, k); k--) h++; for (let k = c + 1; m(r, k); k++) h++;
      let v = 1; for (let k = r - 1; m(k, c); k--) v++; for (let k = r + 1; m(k, c); k++) v++;
      return Math.max(h, v);
    }
    pickColor(r, c, strict) {
      const ok = this.palette.filter(col => this.runLenAt(r, c, col) < 3);
      if (ok.length && (strict || this.rng.next() < this.avoidP)) return ok[this.rng.int(ok.length)];
      return this.palette[this.rng.int(this.palette.length)];
    }

    /* ---------- setup ---------- */
    setup(layout, frostLayout, specials) {
      for (let attempt = 0; attempt < 80; attempt++) {
        this.nextId = 1;
        const todo = [];
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
          const ch = layout ? (layout[r][c] || '.') : '.';
          let x = null;
          if (ch === '#') x = null;
          else if (ch === 'g') x = this.mk('kelp', -1, { hp: 1 });
          else if (ch === 'r') x = this.mk('rock', -1, { hp: 1 });
          else if (ch === 'R') x = this.mk('rock', -1, { hp: 2 });
          else if (ch === 'K') x = this.mk('rock', -1, { hp: 3 });
          else if (ch === 'p') x = this.mk('pearl', -1);
          else if (ch === 'w') x = this.mk('c', -1, { sp: 'prism' });
          else if (ch >= '0' && ch <= '5') x = this.mk('c', +ch);
          else if (ch >= 'A' && ch <= 'F') x = this.mk('c', ch.charCodeAt(0) - 65, { bub: 1 });
          else todo.push([r, c, ch]);
          this.grid[r][c] = x;
        }
        for (const [r, c, ch] of todo) {
          const x = this.mk('c', this.pickColor(r, c, true));
          if (ch === 'b') x.bub = 1;
          this.grid[r][c] = x;
        }
        if (specials) for (const s of specials) {
          const x = this.grid[s.r][s.c];
          if (x && x.k === 'c') { x.sp = s.sp; if (s.col != null) x.col = s.col; }
        }
        if (!this.findRuns().length && this.hasValidMove() && (!this.richStart || attempt >= 40 || this.longestChain(4) >= 4) && (!this.square || attempt >= 60 || this.hasSquare())) break;
      }
      if (this.findRuns().length) this.repairRuns();
      if (!this.hasValidMove()) this.forceMove();
      if (frostLayout) for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        const ch = frostLayout[r][c];
        this.frost[r][c] = ch === '2' ? 2 : ch === '1' ? 1 : 0;
      }
    }

    /* ---------- queries ---------- */
    isVoid(r, c) { return !!(this.voids && this.voids[r][c]); }
    count(fn) { let n = 0; for (const row of this.grid) for (const x of row) if (x && fn(x)) n++; return n; }
    frostLeft() { let n = 0; for (const row of this.frost) for (const v of row) n += v; return n; }

    findRuns() {
      const g = this.grid, runs = [], m = TideEngine.matchable;
      for (let r = 0; r < N; r++) {
        let c = 0;
        while (c < N) {
          const x = g[r][c];
          if (!m(x)) { c++; continue; }
          let e = c;
          while (e + 1 < N && m(g[r][e + 1]) && g[r][e + 1].col === x.col) e++;
          if (e - c + 1 >= 3) { const cells = []; for (let k = c; k <= e; k++) cells.push([r, k]); runs.push({ cells, axis: 'h', col: x.col }); }
          c = e + 1;
        }
      }
      for (let c = 0; c < N; c++) {
        let r = 0;
        while (r < N) {
          const x = g[r][c];
          if (!m(x)) { r++; continue; }
          let e = r;
          while (e + 1 < N && m(g[e + 1][c]) && g[e + 1][c].col === x.col) e++;
          if (e - r + 1 >= 3) { const cells = []; for (let k = r; k <= e; k++) cells.push([k, c]); runs.push({ cells, axis: 'v', col: x.col }); }
          r = e + 1;
        }
      }
      return runs;
    }

    /* Connected groups of same-colour connectable creatures (Prisms join every colour). */
    groups() {
      const g = this.grid, out = [], conn = TideEngine.connectable;
      const cols = new Set(); let prism = false;
      for (const row of g) for (const x of row) if (conn(x)) { if (x.sp === 'prism') prism = true; else cols.add(x.col); }
      if (!cols.size && prism) cols.add(-1);
      for (const col of cols) {
        const seen = new Uint8Array(N * N);
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
          const x = g[r][c], k = r * N + c;
          if (seen[k] || !conn(x) || !(x.col === col || x.sp === 'prism')) continue;
          const cells = [], q = [[r, c]]; seen[k] = 1;
          while (q.length) {
            const [cr, cc] = q.pop(); cells.push([cr, cc]);
            for (const [dr, dc] of N8) {
              const nr = cr + dr, nc = cc + dc;
              if (!inB(nr, nc)) continue;
              const nk = nr * N + nc, y = g[nr][nc];
              if (seen[nk] || !conn(y) || !(y.col === col || y.sp === 'prism')) continue;
              seen[nk] = 1; q.push([nr, nc]);
            }
          }
          out.push({ col, cells });
        }
      }
      return out;
    }
    hasValidMove() { return this.groups().some(gr => gr.cells.length >= 3); }
    hasSquare() {
      const g = this.grid, ok = x => TideEngine.connectable(x) && x.sp !== 'prism';
      for (let r = 0; r < N - 1; r++) for (let c = 0; c < N - 1; c++) {
        const a = g[r][c], b = g[r][c + 1], d = g[r + 1][c], e = g[r + 1][c + 1];
        if (ok(a) && ok(b) && ok(d) && ok(e) && a.col === b.col && a.col === d.col && a.col === e.col) return true;
      }
      return false;
    }
    // length of the longest drawable chain, stopping early once it reaches cap
    longestChain(cap) {
      let best = 0;
      const path = [];
      const dfs = () => {
        if (path.length > best) best = path.length;
        if (best >= cap) return true;
        const [r, c] = path[path.length - 1];
        for (const [dr, dc] of N8) {
          if (!this.canExtend(path, r + dr, c + dc)) continue;
          path.push([r + dr, c + dc]); const done = dfs(); path.pop();
          if (done) return true;
        }
        return false;
      };
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        if (!this.canExtend([], r, c)) continue;
        path.push([r, c]); const done = dfs(); path.pop();
        if (done) return best;
      }
      return best;
    }

    findHint(target) {
      target = target || 5;
      const gs = this.groups().filter(gr => gr.cells.length >= 3).sort((a, b) => b.cells.length - a.cells.length);
      if (!gs.length) return null;
      const gr = gs[0], set = new Set(gr.cells.map(([r, c]) => r * N + c));
      target = Math.min(target, gr.cells.length);
      let best = null, budget = 4000;
      const path = [], used = new Set();
      const dfs = k => {
        if (--budget < 0) return true;
        path.push(k); used.add(k);
        if (!best || path.length > best.length) best = path.slice();
        if (path.length >= target) return true;
        const r = (k / N) | 0, c = k % N;
        for (const [dr, dc] of N8) {
          const nr = r + dr, nc = c + dc;
          if (!inB(nr, nc)) continue;
          const nk = nr * N + nc;
          if (!set.has(nk) || used.has(nk)) continue;
          if (dfs(nk)) return true;
        }
        path.pop(); used.delete(k);
        return false;
      };
      for (const [r, c] of gr.cells) { if (dfs(r * N + c)) break; path.length = 0; used.clear(); }
      return best && best.length >= 3 ? best.map(k => [(k / N) | 0, k % N]) : null;
    }

    pathColor(path) {
      for (const [r, c] of path) { const x = this.grid[r][c]; if (x && x.sp !== 'prism') return x.col; }
      return -1;
    }
    canExtend(path, r, c) {
      if (!inB(r, c)) return false;
      if (isLoop(path)) return false;                       // a closed loop is finished
      const x = this.grid[r][c];
      if (!TideEngine.connectable(x)) return false;
      if (this.closes(path, r, c)) return true;
      for (const p of path) if (p[0] === r && p[1] === c) return false;
      if (path.length) {
        const [lr, lc] = path[path.length - 1];
        if (!touching(lr, lc, r, c)) return false;
        const pc = this.pathColor(path);
        if (pc >= 0 && x.sp !== 'prism' && x.col !== pc) return false;
      }
      return true;
    }
    // stepping back into the first cell of a 4+ chain closes it into a Whirlpool
    closes(path, r, c) {
      if (path.length < 4 || path[0][0] !== r || path[0][1] !== c) return false;
      const [lr, lc] = path[path.length - 1];
      return touching(lr, lc, r, c);
    }
    static isLoop(path) { return isLoop(path); }
    // the cells a Whirlpool swallows: the loop's bounding box plus a one-tile rim
    static whirlBox(cells) {
      let r0 = N, c0 = N, r1 = -1, c1 = -1;
      for (const [r, c] of cells) { r0 = Math.min(r0, r); c0 = Math.min(c0, c); r1 = Math.max(r1, r); c1 = Math.max(c1, c); }
      return { r0: Math.max(0, r0 - 1), c0: Math.max(0, c0 - 1), r1: Math.min(N - 1, r1 + 1), c1: Math.min(N - 1, c1 + 1) };
    }
    validatePath(path) {
      if (!Array.isArray(path) || path.length < 3) return false;
      const tmp = [];
      for (const p of path) { if (!this.canExtend(tmp, p[0], p[1])) return false; tmp.push(p); }
      return true;
    }
    /* What special a path of this length makes */
    static specialFor(n, dir) {
      if (n >= 8) return 'lev';
      if (n >= 6) return 'prism';
      if (n === 5) return 'pulse';
      if (n === 4) return (dir === 'left' || dir === 'right') ? 'rh' : 'rv';
      return null;
    }

    /* ---------- effects ---------- */
    commonColor() {
      const cnt = [0, 0, 0, 0, 0, 0];
      for (const row of this.grid) for (const x of row) if (x && x.k === 'c' && x.col >= 0) cnt[x.col]++;
      let best = this.palette[0], bn = -1;
      for (let i = 0; i < 6; i++) if (cnt[i] > bn) { bn = cnt[i]; best = i; }
      return best;
    }
    area(type, r, c, col, box) {
      const out = [];
      const add = (rr, cc) => { if (inB(rr, cc)) out.push([rr, cc]); };
      const all = fn => { for (let rr = 0; rr < N; rr++) for (let cc = 0; cc < N; cc++) if (fn(rr, cc)) out.push([rr, cc]); };
      switch (type) {
        case 'rh': for (let k = 0; k < N; k++) add(r, k); break;
        case 'rv': for (let k = 0; k < N; k++) add(k, c); break;
        case 'cross': all((rr, cc) => rr === r || cc === c); break;
        case 'riptide': all((rr, cc) => Math.abs(rr - r) <= 1 || Math.abs(cc - c) <= 1); break;
        case 'pulse': all((rr, cc) => Math.abs(rr - r) + Math.abs(cc - c) <= 2); break;
        case 'burst': all((rr, cc) => Math.abs(rr - r) <= 3 && Math.abs(cc - c) <= 3 && Math.abs(rr - r) + Math.abs(cc - c) <= 4); break;
        case 'lev': all((rr, cc) => (Math.abs(rr - r) <= 2 && Math.abs(cc - c) <= 2) || rr === r || cc === c); break;
        case 'prism': all((rr, cc) => { const x = this.grid[rr][cc]; return !!x && x.k === 'c' && x.col === col && col >= 0; }); break;
        case 'star': all((rr, cc) => Math.abs(rr - r) === Math.abs(cc - c) || (Math.abs(rr - r) <= 1 && Math.abs(cc - c) <= 1)); break;
        case 'compass': all((rr, cc) => rr === r || cc === c || Math.abs(rr - r) === Math.abs(cc - c)); break;
        case 'starburst': all((rr, cc) => Math.abs(Math.abs(rr - r) - Math.abs(cc - c)) <= 1); break;
        case 'whirl': if (box) all((rr, cc) => rr >= box.r0 && rr <= box.r1 && cc >= box.c0 && cc <= box.c1); break;
        case 'surge': if (box) all((rr, cc) => rr >= box.r0 && rr <= box.r1 && cc >= box.c0 && cc <= box.c1); break;
        case 'all': all(() => true); break;
      }
      return out;
    }

    stepCtx(mult) {
      return { mult, clear: new Map(), adj: new Set(), blasts: [], trig: new Set(), queue: [], make: [], base: 0, combo: null, path: null, lines: null, loop: false, surging: false };
    }

    blast(S, type, r, c, col, sub, depth, box) {
      if (type === 'prism' && (col == null || col < 0)) col = this.commonColor();
      const cells = this.area(type, r, c, col, box);
      if (!cells.some(([a, b]) => a === r && b === c)) cells.push([r, c]);
      const idx = S.blasts.length;
      S.blasts.push({ type, r, c, col, sub: !!sub, depth: depth || 0, cells, box: box || null });
      for (const [rr, cc] of cells) {
        const k = rr * N + cc;
        if (!S.clear.has(k)) S.clear.set(k, { why: 'blast', dist: Math.abs(rr - r) + Math.abs(cc - c), from: idx });
        const x = this.grid[rr][cc];
        if (x && x.sp && !S.trig.has(x.id)) { S.trig.add(x.id); S.queue.push({ r: rr, c: cc, x, depth: (depth || 0) + 1 }); }
      }
    }
    chain(S) {
      let guard = 0;
      while (S.queue.length && guard++ < 300) {
        const t = S.queue.shift();
        this.blast(S, t.x.sp, t.r, t.c, t.x.sp === 'prism' ? -1 : t.x.col, false, t.depth);
      }
    }

    bump(t, amt, col) {
      for (const g of this.goals) if (g.t === t && (t !== 'color' || g.col === col)) g.have = Math.min(g.n, g.have + amt);
    }
    syncScoreGoal() { for (const g of this.goals) if (g.t === 'score') g.have = Math.min(g.n, this.score); }

    commit(S, res) {
      const step = { t: 'clear', mult: S.mult, path: S.path, loop: !!S.loop, lines: S.lines, blasts: S.blasts, combo: S.combo, cleared: [], popped: [], damaged: [], frost: [], made: [], score: 0 };
      let pts = S.base;
      const rockHit = new Set();
      const hitRock = (x, r, c, info) => {
        if (rockHit.has(x.id)) return;
        rockHit.add(x.id);
        x.hp -= S.combo === 'legendary' ? 2 : 1;
        pts += 15;
        if (x.hp <= 0) {
          this.grid[r][c] = null;
          step.cleared.push({ id: x.id, r, c, why: info.why, dist: info.dist, from: info.from, k: x.k, col: -1 });
          if (x.k === 'kelp') { this.stats.kelp++; this.kelpCut++; this.bump('kelp', 1); pts += 40; }
          else { this.stats.rocks++; this.bump('rock', 1); pts += 50; }
        } else step.damaged.push({ id: x.id, r, c, hp: x.hp });
      };
      for (const [k, info] of S.clear) {
        const r = (k / N) | 0, c = k % N, x = this.grid[r][c];
        if (this.frost[r][c] > 0) { this.frost[r][c]--; step.frost.push({ r, c, v: this.frost[r][c] }); this.stats.frost++; this.bump('frost', 1); pts += 25; }
        if (!x) continue;
        if (x.k === 'c') {
          this.grid[r][c] = null;
          if (this.surgeOn && !S.surging) this.surgeCharge = Math.min(this.surgeNeed, this.surgeCharge + 1);
          step.cleared.push({ id: x.id, r, c, why: info.why, order: info.order, dist: info.dist, from: info.from, k: 'c', col: x.col, sp: x.sp, bub: x.bub });
          if (x.col >= 0) { this.stats.cleared[x.col]++; this.bump('color', 1, x.col); }
          if (x.bub) { this.stats.bubbles++; this.bump('bubble', 1); pts += 30; }
          if (info.why === 'blast') pts += 15;
          if (x.sp) { this.stats.used++; res.triggered.push(x.sp); }
        } else if (x.k === 'rock' || x.k === 'kelp') hitRock(x, r, c, info);
      }
      for (const k of S.adj) {
        const r = (k / N) | 0, c = k % N;
        for (const [dr, dc] of N4) {
          const nr = r + dr, nc = c + dc;
          if (!inB(nr, nc)) continue;
          if (S.clear.has(nr * N + nc)) continue;
          const y = this.grid[nr][nc];
          if (!y) continue;
          if (y.k === 'c' && y.bub) { y.bub = 0; step.popped.push({ id: y.id, r: nr, c: nc }); this.stats.bubbles++; this.bump('bubble', 1); pts += 30; }
          else if (y.k === 'rock' || y.k === 'kelp') hitRock(y, nr, nc, { why: 'adj', dist: 0 });
        }
      }
      for (const b of S.blasts) if (!b.sub) pts += BLAST_BONUS[b.type] || 0;
      if (S.combo) pts += COMBO_BONUS[S.combo] || 0;
      for (const m of S.make) {
        if (this.grid[m.r][m.c]) continue;
        const x = this.mk('c', m.col, { sp: m.sp });
        this.grid[m.r][m.c] = x;
        step.made.push({ id: x.id, r: m.r, c: m.c, sp: m.sp, col: m.col });
        res.created.push(m.sp); this.stats.made++;
      }
      if (S.trig.size) this.bump('special', S.trig.size);
      pts = Math.round(pts * S.mult * (S.mult > 1 ? this.cascadeBoost : 1));
      this.score += pts; res.gained += pts; step.score = pts;
      this.syncScoreGoal();
      step.snap = this.snapshot();
      step.total = this.score; step.goals = this.goals.map(g => g.have);
      if (this.surgeOn) step.surge = this.surgeCharge;
      res.steps.push(step);
    }

    /* ---------- gravity & refill ---------- */
    spawn(r, c, d) {
      const pg = this.goals.find(g => g.t === 'pearl');
      if (pg && d >= 2) {
        const onBoard = this.count(x => x.k === 'pearl');
        if (pg.have + onBoard < pg.n && onBoard < this.pearlsMax && this.rng.next() < 0.3) return this.mk('pearl', -1);
      }
      if (this.rockChance > 0 && this.rng.next() < this.rockChance) return this.mk('rock', -1, { hp: this.rockHp });
      return this.mk('c', this.pickColor(r, c, false));
    }
    fall() {
      const g = this.grid, V = this.voids;
      let holes = 0;
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!g[r][c] && !(V && V[r][c])) holes++;
      if (!holes) return null;
      const dir = this.gravity;
      const pos = (i, d) => dir === 'down' ? [N - 1 - d, i] : dir === 'up' ? [d, i] : dir === 'right' ? [i, N - 1 - d] : [i, d];
      const gap = (i, d) => { if (!V) return false; const [r, c] = pos(i, d); return V[r][c]; };
      const ng = []; for (let r = 0; r < N; r++) ng.push(new Array(N).fill(null));
      const moves = [], spawns = [], slots = [];
      this.recent = new Set();
      for (let i = 0; i < N; i++) {
        // each stretch between gaps settles toward the tide and refills from its far end
        let d0 = 0;
        while (d0 < N) {
          if (gap(i, d0)) { d0++; continue; }
          let d1 = d0; while (d1 < N && !gap(i, d1)) d1++;
          let w = d0;
          for (let d = d0; d < d1; d++) {
            const [r, c] = pos(i, d), x = g[r][c];
            if (!x) continue;
            const [tr, tc] = pos(i, w);
            ng[tr][tc] = x;
            if (tr !== r || tc !== c) { moves.push({ id: x.id, fr: r, fc: c, tr, tc }); this.recent.add(x.id); }
            w++;
          }
          const empty = d1 - w;
          for (let d = w; d < d1; d++) {
            const [tr, tc] = pos(i, d);
            // off the board edge as before; behind a gap, new arrivals rise out of the gap itself
            const [fr, fc] = d1 >= N ? pos(i, d + empty) : pos(i, d1);
            slots.push({ d: d - d0, tr, tc, fr, fc });
          }
          d0 = d1;
        }
      }
      this.grid = ng;
      if (this.noRefill) return moves.length ? { t: 'fall', dir, moves, spawns: [], snap: this.snapshot() } : null;
      slots.sort((a, b) => a.d - b.d);
      for (const s of slots) {
        const x = this.spawn(s.tr, s.tc, s.d);
        this.grid[s.tr][s.tc] = x;
        spawns.push({ id: x.id, fr: s.fr, fc: s.fc, tr: s.tr, tc: s.tc });
        this.recent.add(x.id);
      }
      return { t: 'fall', dir, moves, spawns, snap: this.snapshot() };
    }
    collect(res) {
      const dir = this.gravity, cells = [];
      if (this.shore && dir !== this.shore) return null;   // only the tide toward the shore washes pearls up
      const [dr, dc] = DIRS[dir];
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        const x = this.grid[r][c];
        if (!x || x.k !== 'pearl') continue;
        const nr = r + dr, nc = c + dc;
        // a pearl leaves at the pool's edge, or drops through a gap in the reef (not on a shore level: there only the sand counts)
        const edge = !inB(nr, nc) || (!this.shore && this.isVoid(nr, nc));
        if (edge) cells.push({ id: x.id, r, c });
      }
      if (!cells.length) return null;
      for (const o of cells) { this.grid[o.r][o.c] = null; this.stats.pearls++; this.bump('pearl', 1); }
      const pts = 250 * cells.length;
      this.score += pts; res.gained += pts; res.collected += cells.length;
      this.syncScoreGoal();
      return { t: 'collect', cells, score: pts, snap: this.snapshot(), total: this.score, goals: this.goals.map(g => g.have) };
    }
    matchGroups() {
      const runs = this.findRuns();
      if (!runs.length) return [];
      const parent = runs.map((_, i) => i);
      const find = i => parent[i] === i ? i : (parent[i] = find(parent[i]));
      const owner = new Map();
      runs.forEach((run, i) => run.cells.forEach(([r, c]) => {
        const k = r * N + c;
        if (owner.has(k)) parent[find(i)] = find(owner.get(k)); else owner.set(k, i);
      }));
      const buckets = new Map();
      runs.forEach((run, i) => { const p = find(i); if (!buckets.has(p)) buckets.set(p, []); buckets.get(p).push(run); });
      const out = [];
      for (const rs of buckets.values()) {
        const cellMap = new Map(), count = new Map();
        rs.forEach(run => run.cells.forEach(([r, c]) => { const k = r * N + c; cellMap.set(k, [r, c]); count.set(k, (count.get(k) || 0) + 1); }));
        const cells = [...cellMap.values()], size = cells.length;
        const longest = rs.reduce((m, x) => Math.max(m, x.cells.length), 0);
        const col = rs[0].col;
        let sp = null, make = null;
        if (longest >= 5 || (rs.length >= 2 && size >= 5)) sp = 'pulse';
        else if (longest === 4) sp = rs.find(x => x.cells.length === 4).axis === 'h' ? 'rh' : 'rv';
        if (sp) {
          let pos = null;
          for (const [k, n] of count) if (n >= 2) { pos = cellMap.get(k); break; }
          if (!pos) {
            const run = rs.reduce((a, b) => b.cells.length > a.cells.length ? b : a);
            const rec = run.cells.filter(([r, c]) => this.recent.has(this.grid[r][c].id));
            const pool = rec.length ? rec : run.cells;
            pos = pool[(pool.length - 1) >> 1];
          }
          make = { r: pos[0], c: pos[1], sp, col };
        }
        out.push({ cells, col, size, make });
      }
      return out;
    }

    resolve(res) {
      let mult = 1, guard = 0, capped = false;
      while (true) {
        if (++guard > this.cascadeCap) { capped = true; break; }
        const f = this.fall();
        if (f) res.steps.push(f);
        const pc = this.collect(res);
        if (pc) { res.steps.push(pc); continue; }
        const groups = this.matchGroups();
        if (!groups.length) break;
        mult++; res.cascades++;
        const S = this.stepCtx(mult);
        S.lines = groups.map(gr => ({ cells: gr.cells, col: gr.col }));
        if (this.starsOn && res.cascades === STAR_AT && !res.starMade) {
          // the deepest wave so far leaves an Urchin in the middle of its biggest group
          const gr = groups.reduce((a, b) => b.cells.length > a.cells.length ? b : a);
          const taken = gr.make ? gr.make.r * N + gr.make.c : -1;
          const pool = gr.cells.filter(([r, c]) => r * N + c !== taken);
          if (pool.length) { const pos = pool[(pool.length - 1) >> 1]; S.make.push({ r: pos[0], c: pos[1], sp: 'star', col: gr.col }); res.starMade = true; this.stats.stars++; }
        }
        for (const gr of groups) {
          for (const [r, c] of gr.cells) {
            const k = r * N + c;
            if (!S.clear.has(k)) S.clear.set(k, { why: 'line', dist: 0 });
            S.adj.add(k);
            const x = this.grid[r][c];
            if (x.sp && !S.trig.has(x.id)) { S.trig.add(x.id); S.queue.push({ r, c, x, depth: 0 }); }
          }
          S.base += gr.cells.length * 10 + (gr.size >= 5 ? 60 : gr.size === 4 ? 25 : 0);
          if (gr.make) S.make.push(gr.make);
        }
        this.chain(S);
        this.commit(S, res);
      }
      if (capped) {
        const f = this.fall(); if (f) res.steps.push(f);
        this.repairRuns();
        res.steps.push({ t: 'sync', snap: this.snapshot() });
      }
    }

    /* ---------- the move ---------- */
    play(path, dir) {
      if (!this.validatePath(path)) return null;
      if (!DIRS[dir]) dir = 'down';
      this.gravity = dir;
      if (this.movesLeft !== Infinity) this.movesLeft--;
      this.movesUsed++;
      this.kelpCut = 0;
      const loop = isLoop(path);
      const cells = loop ? path.slice(0, -1) : path;
      const n = cells.length, col = this.pathColor(cells), last = path[path.length - 1];
      const res = { steps: [], n, col, dir, gained: 0, cascades: 0, created: [], triggered: [], combo: null, legendary: false, bonusMoves: 0, collected: 0, shuffled: false, loop, starMade: false, surgeFull: false };
      const S = this.stepCtx(1);
      S.path = cells.map(p => [p[0], p[1]]); S.loop = loop;
      cells.forEach(([r, c], i) => { S.clear.set(r * N + c, { why: 'path', order: i, dist: 0 }); S.adj.add(r * N + c); });
      S.base = n * (10 + 5 * (n - 3));
      const sps = cells.map(([r, c]) => ({ r, c, x: this.grid[r][c] })).filter(o => o.x.sp);
      sps.forEach(o => S.trig.add(o.x.id));
      const [cr, cc] = last;
      const nPrism = sps.filter(o => o.x.sp === 'prism').length;
      const hasLev = sps.some(o => o.x.sp === 'lev');
      if (sps.length >= 3 || nPrism >= 2 || (hasLev && sps.length >= 2)) {
        S.combo = 'legendary'; res.legendary = true;
        this.blast(S, 'all', cr, cc, col);
      } else if (sps.length === 2) {
        const kinds = sps.map(o => kindOf(o.x.sp)).sort().join('+');
        if (kinds === 'ripple+ripple') { S.combo = 'crosscurrent'; sps.forEach(o => this.blast(S, 'cross', o.r, o.c, col)); }
        else if (kinds === 'pulse+ripple') { S.combo = 'riptide'; this.blast(S, 'riptide', cr, cc, col); }
        else if (kinds === 'pulse+pulse') { S.combo = 'bloomburst'; this.blast(S, 'burst', cr, cc, col); }
        else if (kinds === 'ripple+star') { S.combo = 'compass'; this.blast(S, 'compass', cr, cc, col); }
        else if (kinds === 'pulse+star') { S.combo = 'starburst'; this.blast(S, 'starburst', cr, cc, col); }
        else if (kinds === 'star+star') { S.combo = 'constellation'; sps.forEach(o => this.blast(S, 'compass', o.r, o.c, col)); }
        else {
          // a Prism with any other special: every Bloomling of that colour becomes that special and fires
          S.combo = 'kaleidoscope';
          const other = sps.find(o => o.x.sp !== 'prism');
          const axis = (dir === 'left' || dir === 'right') ? 'rh' : 'rv';
          const type = !other ? 'pulse' : kindOf(other.x.sp) === 'ripple' ? axis : other.x.sp;
          for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
            const x = this.grid[r][c];
            if (!x || x.k !== 'c' || x.col !== col || col < 0) continue;
            this.blast(S, type, r, c, col, true, 0);
          }
        }
      } else if (sps.length === 1) {
        const o = sps[0];
        let type = o.x.sp;
        if (type === 'rh' || type === 'rv') type = (dir === 'left' || dir === 'right') ? 'rh' : 'rv';
        this.blast(S, type, o.r, o.c, o.x.sp === 'prism' ? col : o.x.col, false, 0);
      }
      if (loop) {
        // Whirlpool: swallows the loop's area plus a rim, and makes no chain special
        const box = TideEngine.whirlBox(cells);
        this.blast(S, 'whirl', Math.round((box.r0 + box.r1) / 2), Math.round((box.c0 + box.c1) / 2), col, false, 0, box);
        res.whirl = box; this.stats.loops++;
      }
      res.combo = S.combo;
      // goals about how you play: Whirlpools, combos and one long chain
      if (loop) this.bump('loop', 1);
      if (S.combo) this.bump('combo', 1);
      for (const g of this.goals) if (g.t === 'chain') g.have = Math.max(g.have, Math.min(g.n, n));
      this.chain(S);
      const sp = loop ? null : TideEngine.specialFor(n, dir);
      if (sp && (col >= 0 || sp === 'prism')) S.make.push({ r: cr, c: cc, sp, col: sp === 'prism' ? -1 : col });
      if (this.surgeOn && n >= SURGE_CHAIN && this.surgeCharge < this.surgeNeed) res.surgeFull = true;
      this.commit(S, res);
      if (res.surgeFull) { this.surgeCharge = this.surgeNeed; const st = res.steps[res.steps.length - 1]; st.surge = this.surgeCharge; }
      this.resolve(res);
      if (!this.previewing && !this.kelpCut) { const gr = this.growKelp(); if (gr) { res.steps.push(gr); res.grew = true; } }
      this.finish(res);
      return res;
    }

    /* Kelp: a move that cuts no kelp lets one strand creep onto a Bloomling beside it. */
    growKelp() {
      const g = this.grid, kelp = [];
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (g[r][c] && g[r][c].k === 'kelp') kelp.push([r, c]);
      if (!kelp.length) return null;
      this.rng.shuffle(kelp);
      for (const [r, c] of kelp) {
        const opts = N4.map(([dr, dc]) => [r + dr, c + dc]).filter(([nr, nc]) => { if (!inB(nr, nc)) return false; const y = g[nr][nc]; return y && y.k === 'c' && !y.sp && !y.bub && y.col >= 0; });
        if (!opts.length) continue;
        const [nr, nc] = opts[this.rng.int(opts.length)], y = g[nr][nc];
        const from = y.col;
        y.k = 'kelp'; y.col = -1; y.hp = 1; y.sp = null;
        for (const gl of this.goals) if (gl.t === 'kelp') gl.n++;
        this.stats.grown++;
        return { t: 'grow', cells: [{ id: y.id, r: nr, c: nc, fr: r, fc: c, col: from }], snap: this.snapshot(), total: this.score, goals: this.goals.map(x => x.have), need: this.goals.map(x => x.n) };
      }
      return null;
    }

    preview(path, dir) {
      if (!this.validatePath(path)) return null;
      const c = this.clone();
      const base = this.nextId;
      c.previewing = true;
      c.spawn = function () { return this.mk('ghost', -1); };
      const res = c.play(path, dir);
      const chain = new Set(), first = new Set(), blast = new Set();
      for (const st of res.steps) {
        if (st.t !== 'clear') continue;
        for (const x of st.cleared) {
          if (x.id >= base) continue;
          if (st.mult > 1) { chain.add(x.id); if (st.mult === 2) first.add(x.id); }
          else if (x.why === 'blast') blast.add(x.id);
        }
      }
      return { cascades: res.cascades, chain, first, blast, created: res.created, gained: res.gained };
    }

    /* ---------- Tide Surge: a charged wave that clears the three lines nearest one edge. Costs no move. ---------- */
    surgeReady() { return this.surgeOn && this.surgeCharge >= this.surgeNeed; }
    static surgeBox(side) {
      const a = N - 3;
      return side === 'down' ? { r0: a, c0: 0, r1: N - 1, c1: N - 1 } : side === 'up' ? { r0: 0, c0: 0, r1: 2, c1: N - 1 }
        : side === 'right' ? { r0: 0, c0: a, r1: N - 1, c1: N - 1 } : { r0: 0, c0: 0, r1: N - 1, c1: 2 };
    }
    surge(side) {
      if (!this.surgeReady() || !DIRS[side]) return null;
      this.gravity = side;
      this.surgeCharge = 0; this.stats.surges++;
      const res = { steps: [], n: 0, col: -1, dir: side, gained: 0, cascades: 0, created: [], triggered: [], combo: null, legendary: false, bonusMoves: 0, collected: 0, shuffled: false, surge: side, starMade: false };
      const S = this.stepCtx(1);
      S.surging = true;                // the wave's own clears do not recharge it
      const box = TideEngine.surgeBox(side);
      const mid = side === 'down' ? [N - 2, 3] : side === 'up' ? [1, 3] : side === 'right' ? [3, N - 2] : [3, 1];
      this.blast(S, 'surge', mid[0], mid[1], -1, false, 0, box);
      for (const [r, c] of S.blasts[0].cells) S.adj.add(r * N + c);
      this.chain(S);
      this.commit(S, res);
      this.resolve(res);
      this.finish(res);
      return res;
    }
    previewSurge(side) {
      if (!this.surgeReady()) return null;
      const c = this.clone();
      c.previewing = true;
      c.spawn = function () { return this.mk('ghost', -1); };
      return c.surge(side);
    }

    finish(res) {
      if (this.previewing) return;
      if (!this.noRefill && !this.hasValidMove()) { const s = this.reshuffle(); if (s) { res.steps.push(s); res.shuffled = true; } }
      let b = 0;
      if (res.n >= 6) b++;
      if (res.cascades >= 2) b++;
      if (res.combo && !res.legendary) b++;
      if (res.legendary) b += 3;
      if (res.loop) b++;
      res.bonusMoves = b;
      if (this.earn && this.movesLeft !== Infinity) this.movesLeft += b;
      this.stats.bestChain = Math.max(this.stats.bestChain, res.n || 0);
      this.stats.bestCascade = Math.max(this.stats.bestCascade, res.cascades);
    }

    /* ---------- recovery ---------- */
    repairRuns() {
      for (let t = 0; t < 40; t++) {
        const runs = this.findRuns();
        if (!runs.length) return;
        for (const run of runs) {
          const [r, c] = run.cells[1], x = this.grid[r][c];
          if (!x) continue;
          this.grid[r][c] = null;
          const col = this.pickColor(r, c, true);
          this.grid[r][c] = x; x.col = col;
        }
      }
    }
    forceMove() {
      const shapes = [[[0, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [1, 1]], [[0, 1], [1, 1], [1, 0]], [[0, 0], [0, 1], [1, 0]]];
      for (let pass = 0; pass < 2; pass++) {
        for (let r = 0; r < N - 1; r++) for (let c = 0; c < N - 1; c++) for (const sh of shapes) {
          const cells = sh.map(([dr, dc]) => [r + dr, c + dc]);
          const ok = cells.every(([a, b]) => {
            const x = this.grid[a][b];
            return pass === 0 ? (x && x.k === 'c' && !x.sp) : (x && x.k !== 'pearl');
          });
          if (!ok) continue;
          const saved = cells.map(([a, b]) => this.grid[a][b]);
          for (const col of this.palette) {
            cells.forEach(([a, b]) => { this.grid[a][b] = this.mk('c', col); });
            if (!this.findRuns().length) {
              // keep ids stable for creatures that were already creatures
              cells.forEach(([a, b], i) => { const old = saved[i]; if (old.k === 'c') { old.col = col; old.bub = 0; old.sp = null; this.grid[a][b] = old; } });
              return true;
            }
          }
          cells.forEach(([a, b], i) => { this.grid[a][b] = saved[i]; });
        }
      }
      return false;
    }
    reshuffle() {
      let cells = [], items = [];
      const gather = () => {
        cells = []; items = [];
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const x = this.grid[r][c]; if (x && x.k === 'c' && !x.bub) { cells.push([r, c]); items.push(x); } }
      };
      gather();
      if (items.length < 6) { for (const row of this.grid) for (const x of row) if (x && x.bub) x.bub = 0; gather(); }
      const before = new Map(items.map((x, i) => [x.id, cells[i]]));
      let ok = false;
      for (let a = 0; a < 200 && !ok; a++) {
        this.rng.shuffle(items);
        items.forEach((x, i) => { const [r, c] = cells[i]; this.grid[r][c] = x; });
        ok = !this.findRuns().length && this.hasValidMove();
      }
      if (!ok) { this.repairRuns(); if (!this.hasValidMove()) this.forceMove(); }
      const moves = [];
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        const x = this.grid[r][c];
        if (x && before.has(x.id)) { const [fr, fc] = before.get(x.id); if (fr !== r || fc !== c) moves.push({ id: x.id, fr, fc, tr: r, tc: c }); }
      }
      return { t: 'shuffle', moves, snap: this.snapshot() };
    }

    /* ---------- end-of-level celebration: leftover moves become Ripples ---------- */
    bloomRush() {
      const res = { steps: [], n: 0, gained: 0, cascades: 0, created: [], triggered: [], combo: null, legendary: false, collected: 0, converted: 0 };
      const k = this.movesLeft === Infinity ? 0 : Math.max(0, Math.min(this.movesLeft, 12));
      this.movesLeft = 0;
      if (k > 0) {
        const pool = [];
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const x = this.grid[r][c]; if (x && x.k === 'c' && !x.sp && !x.bub && x.col >= 0) pool.push([r, c]); }
        this.rng.shuffle(pool);
        const cells = [];
        for (const [r, c] of pool.slice(0, k)) { const x = this.grid[r][c]; x.sp = this.rng.next() < 0.5 ? 'rh' : 'rv'; cells.push({ id: x.id, r, c, sp: x.sp }); }
        res.converted = cells.length;
        res.steps.push({ t: 'rush', cells, snap: this.snapshot() });
      }
      for (let round = 0; round < 3; round++) {
        const S = this.stepCtx(1 + round);
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
          const x = this.grid[r][c];
          if (x && x.sp && !S.trig.has(x.id)) { S.trig.add(x.id); this.blast(S, x.sp, r, c, x.sp === 'prism' ? -1 : x.col, false, 0); }
        }
        if (!S.blasts.length) break;
        this.chain(S); this.commit(S, res); this.resolve(res);
      }
      if (!this.hasValidMove()) { const s = this.reshuffle(); if (s) res.steps.push(s); }
      return res;
    }

    /* ---------- status ---------- */
    complete() { return this.goals.length > 0 && this.goals.every(g => g.have >= g.n); }
    failed() { return this.movesLeft <= 0 && !this.complete(); }

    snapshot() {
      return {
        g: this.grid.map(row => row.map(x => x ? { id: x.id, k: x.k, col: x.col, sp: x.sp, bub: x.bub, hp: x.hp } : null)),
        f: this.frost.map(row => row.slice()),
      };
    }
    clone() {
      const e = Object.create(TideEngine.prototype);
      Object.assign(e, this);
      e.grid = this.grid.map(row => row.map(x => x ? Object.assign({}, x) : null));
      e.frost = this.frost.map(row => row.slice());
      e.goals = this.goals.map(g => Object.assign({}, g));
      e.rng = this.rng.clone();
      e.palette = this.palette.slice();
      e.stats = JSON.parse(JSON.stringify(this.stats));
      e.recent = new Set(this.recent);
      return e;
    }
  }

  // the tide a swipe sets by itself: a straight last step points one way; a corner-to-corner step offers both
  // of its directions (the player's finger picks between them, and the vertical one is the default)
  function naturalAims(path) {
    const a = path[path.length - 2], b = path[path.length - 1];
    if (!a || !b) return ['down'];
    const v = b[0] > a[0] ? 'down' : b[0] < a[0] ? 'up' : null, h = b[1] > a[1] ? 'right' : b[1] < a[1] ? 'left' : null;
    return [v, h].filter(Boolean);
  }
  root.Tide = { TideEngine, RNG, hashString, DIRS, N, N8, naturalAims };
})(typeof globalThis !== 'undefined' ? globalThis : this);
