"""Films the Reefturn trailer from the real game (www/), frame by frame on a fake clock: 30 fps, 886x1920.
Scenes: the same chain with two tides, a Whirlpool, a Tide Surge, then the title screen (two endings:
s5 says "Play free in your browser", s5b is for the App Store preview).
usage:  pip install playwright && python3 -m playwright install chromium
        python3 game/tools/trailer.py FRAMES_DIR [scene ...]      (scenes: 1 2 3 4 5 5b; default all)
Then encode each scene and join them (needs ffmpeg):
  for s in s1 s2 s3 s4 s5 s5b; do ffmpeg -framerate 30 -i FRAMES_DIR/$s/%05d.jpg -c:v libx264 -crf 18 -preset veryfast -pix_fmt yuv420p $s.mp4; done
  printf "file 's1.mp4'\nfile 's2.mp4'\nfile 's3.mp4'\nfile 's4.mp4'\nfile 's5b.mp4'\n" > list.txt
  ffmpeg -f concat -safe 0 -i list.txt -c copy video.mp4
  ffmpeg -i video.mp4 -f lavfi -i anullsrc=channel_layout=stereo:sample_rate=48000 -map 0:v -map 1:a -c:v copy -c:a aac -shortest app-preview.mp4
If the game's levels change, check that level 3 still has the chain at CHAIN (tools/trailer.py prints the take-2 result)."""
import json, pathlib, sys, threading, http.server, functools, socketserver, shutil, subprocess

WEB = str(pathlib.Path(__file__).resolve().parents[2] / 'www')
PORT = 8797
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "trailer-frames")
ONLY = set(sys.argv[2:])
FPS = 30
DT = 1000 / FPS
TICK = 0

class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
socketserver.TCPServer.allow_reuse_address = True
srv = socketserver.TCPServer(('127.0.0.1', PORT), functools.partial(Q, directory=WEB))
threading.Thread(target=srv.serve_forever, daemon=True).start()

SEED = """window.__tideNoCoach = true;
localStorage.setItem('tidebloom.save.v1', JSON.stringify({ v: 1, tutorial: true, stars: Array(70).fill(2), best: Array(70).fill(9000),
  tips: { surge: 1 }, seen: ['pip','lumo','fenn','nubi','inka','coro','moss','saffi','snip'],
  settings: { sfx: false, music: false, haptics: false, reduced: false, graphics: 'high' } }));"""

# overlays drawn into the page: a caption band, a fingertip, and a veil for scene changes
OVERLAY = """() => {
  const css = document.createElement('style');
  css.textContent = `#toasts{display:none!important}
  #cap{position:fixed;left:0;right:0;z-index:50;text-align:center;font:700 31px/1.12 Fredoka,system-ui,sans-serif;color:#fff;
       text-shadow:0 3px 0 #03142b,0 0 18px rgba(0,20,50,.9),0 0 3px #03142b;pointer-events:none;padding:0 18px}
  #cap em{font-style:normal;color:#ffd84d}
  #tip-dot{position:fixed;z-index:60;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;pointer-events:none;
       background:radial-gradient(circle,rgba(255,255,255,.55) 0 38%,rgba(255,255,255,.18) 39% 62%,rgba(255,255,255,0) 64%);
       box-shadow:0 0 0 2px rgba(255,255,255,.65);opacity:0}
  #veil{position:fixed;inset:0;z-index:40;background:radial-gradient(circle at 50% 45%,#0f5a86,#041a33 75%);opacity:0;pointer-events:none}`;
  document.head.appendChild(css);
  for (const id of ['veil', 'cap', 'tip-dot']) { const d = document.createElement('div'); d.id = id; document.body.appendChild(d); }
  // CSS animations follow the fake clock: each one is paused and set to (now - when it was first seen)
  window.__anims = new Map();
  window.__syncAnims = () => {
    const now = performance.now();
    for (const a of document.getAnimations()) {
      if (!__anims.has(a)) { __anims.set(a, now - (a.currentTime || 0)); a.pause(); }
      try { a.currentTime = now - __anims.get(a); } catch (e) {}
    }
  };
}"""


def geom(pg):
    return pg.evaluate("() => { const v = __tide.view, r = v.cv.getBoundingClientRect(); return { x: r.left, y: r.top, M: v.M, T: v.T }; }")


def cell(g, rc, off=(0, 0)):
    r, c = rc
    return (g['x'] + g['M'] + (c + .5 + off[0]) * g['T'], g['y'] + g['M'] + (r + .5 + off[1]) * g['T'])


class Film:
    def __init__(self, pg, name):
        self.pg, self.n = pg, 0
        self.dir = OUT / name
        shutil.rmtree(self.dir, ignore_errors=True); self.dir.mkdir(parents=True)
        self.cap, self.capA, self.dot, self.veil = '', 0.0, None, 0.0
        self.capTarget = 0.0

    def caption(self, html, y=None):
        if html != self.cap:
            self.pg.evaluate("([h, y]) => { const c = document.querySelector('#cap'); c.innerHTML = h; if (y != null) c.style.top = y + 'px'; }", [html, y])
            self.cap = html
        elif y is not None:
            self.pg.evaluate("(y) => { document.querySelector('#cap').style.top = y + 'px'; }", y)

    def frames(self, k, each=None, cap_to=None, veil_to=None, speed=1.0):
        """k frames; each(i) runs before a frame; cap_to / veil_to fade those overlays to a value across the frames"""
        c0, v0 = self.capA, self.veil
        for i in range(k):
            if each: each(i)
            f = (i + 1) / k
            if cap_to is not None: self.capA = c0 + (cap_to - c0) * min(1, f * 2.5)
            if veil_to is not None: self.veil = v0 + (veil_to - v0) * f
            global TICK
            ms = round(TICK + DT * speed) - round(TICK); TICK += DT * speed
            self.pg.clock.run_for(max(1, ms))
            self.pg.evaluate("([a, v, d]) => { __syncAnims(); document.querySelector('#cap').style.opacity = a; document.querySelector('#veil').style.opacity = v;"
                             " const t = document.querySelector('#tip-dot'); if (d) { t.style.left = d[0] + 'px'; t.style.top = d[1] + 'px'; t.style.opacity = d[2]; } else t.style.opacity = 0; }",
                             [round(self.capA, 3), round(self.veil, 3), self.dot])
            self.pg.screenshot(path=str(self.dir / f'{self.n:05d}.jpg'), type='jpeg', quality=92)
            self.n += 1

    def drag(self, pts, frames_per_step=10, hold=0, release=True):
        pg = self.pg
        x, y = pts[0]
        pg.mouse.move(x, y); pg.mouse.down(); self.dot = [x, y, 1]
        self.frames(4)
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            def mv(i, x0=x0, y0=y0, x1=x1, y1=y1):
                f = (i + 1) / frames_per_step; f = f * f * (3 - 2 * f)
                px, py = x0 + (x1 - x0) * f, y0 + (y1 - y0) * f
                pg.mouse.move(px, py); self.dot = [px, py, 1]
            self.frames(frames_per_step, mv)
        if hold: self.frames(hold)
        if release:
            pg.mouse.up(); self.dot = None


def gap_y(pg):
    # the empty water between the HUD and the board: captions sit there
    return pg.evaluate("""() => { const b = __tide.view.cv.getBoundingClientRect().top;
      const h = Math.max(...[...document.querySelectorAll('#scr-game .plate, #scr-game header, #scr-game .hud')].map(e => e.getBoundingClientRect().bottom).filter(v => v < b), 120);
      return Math.round((h + b) / 2 - 36); }""")


def start_level(pg, idx, intro_ms=2600):
    pg.evaluate(f"() => {{ __tide.UI.show('title'); new __tide.Session('adventure', {{ index: {idx} }}).start(); const s = __tide.App.cur; s.win = () => {{}}; s.lose = () => {{}}; }}")
    pg.clock.run_for(intro_ms)
    pg.evaluate("() => __syncAnims()")


with __import__('playwright.sync_api', fromlist=['sync_playwright']).sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 443, 'height': 960}, device_scale_factor=2)
    ctx.add_init_script(SEED)
    pg = ctx.new_page()
    pg.clock.install(time='2026-12-07T15:00:00Z')
    pg.goto(f'http://127.0.0.1:{PORT}/')
    pg.clock.run_for(1500)
    pg.evaluate("() => document.fonts.ready")
    pg.evaluate("() => { __tide.Save.data.found = Object.fromEntries(__tide.C.SPECIALS.map(s => [s.key, 1])); }")
    pg.evaluate(OVERLAY)
    CHAIN = [[1, 3], [1, 4], [0, 4]]

    # ---- 1. the obvious swipe: a small splash ----
    if not ONLY or '1' in ONLY:
        start_level(pg, 2)
        F = Film(pg, 's1'); g = geom(pg); y = gap_y(pg)
        F.caption('Draw a chain…', y); F.frames(14, cap_to=1)
        P = [cell(g, rc) for rc in CHAIN]
        F.drag(P + [cell(g, CHAIN[-1], (0, -0.22))], frames_per_step=9, hold=0, release=False)
        F.caption('Draw a chain. Swipe <em>up</em>…'); F.frames(14)
        pg.mouse.up(); F.dot = None
        F.frames(12); F.caption('Swipe <em>up</em>: a small splash.'); F.frames(36)
        F.frames(10, veil_to=1, cap_to=0)

    # ---- 2. same chain, the clever tide: the reef turns ----
    if not ONLY or '2' in ONLY:
        F = Film(pg, 's2')
        F.veil = 1; F.capA = 0
        start_level(pg, 2)
        g = geom(pg); y = gap_y(pg)
        F.caption('<em>Same</em> chain…', y); F.frames(12, veil_to=0, cap_to=1)
        P = [cell(g, rc) for rc in CHAIN]
        F.drag(P, frames_per_step=9, release=False)
        # slide past the end to the right: that aims the tide right
        x0, y0 = P[-1]; x1 = x0 + g['T'] * 0.68
        def over(i):
            f = (i + 1) / 8; px = x0 + (x1 - x0) * f; pg.mouse.move(px, y0); F.dot = [px, y0, 1]
        F.frames(8, over)
        F.caption('<em>Same</em> chain. Swipe <em>right</em>…'); F.frames(22)
        aim = pg.evaluate("() => __tide.view.aim")
        pg.mouse.up(); F.dot = None
        F.frames(10); F.caption('Swipe <em>right</em>: the whole reef turns.'); F.frames(66)
        res = pg.evaluate("() => { const s = __tide.App.cur; return { cascade: s.stats.cascade, score: s.engine.score }; }")
        print('take 2 aim', aim, res)
        F.frames(10, veil_to=1, cap_to=0)

    # ---- 3. a loop makes a Whirlpool ----
    if not ONLY or '3' in ONLY:
        F = Film(pg, 's3'); F.veil = 1; F.capA = 0
        start_level(pg, 6)
        sq = pg.evaluate("""() => { const e = __tide.App.cur.engine, g = e.grid; let best = null;
          for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) { const a = g[r][c], b = g[r][c+1], d = g[r+1][c], f = g[r+1][c+1];
            if ([a,b,d,f].every(x => x && x.k === 'c' && !x.bub && x.col === a.col && !x.sp)) { const k = Math.abs(r + 0.5 - 3) + Math.abs(c + 0.5 - 3); if (!best || k < best.k) best = { k, p: [[r,c],[r,c+1],[r+1,c+1],[r+1,c],[r,c]] }; } }
          return best && best.p; }""")
        g = geom(pg); y = gap_y(pg)
        F.caption('Close a loop…', y); F.frames(10, veil_to=0, cap_to=1)
        F.drag([cell(g, rc) for rc in sq], frames_per_step=7, hold=6)
        F.caption('Close a loop: <em>Whirlpool!</em>'); F.frames(30, speed=0.3); F.frames(30)
        F.frames(8, veil_to=1, cap_to=0)

    # ---- 4. Tide Surge ----
    if not ONLY or '4' in ONLY:
        F = Film(pg, 's4'); F.veil = 1; F.capA = 0
        start_level(pg, 8)
        pg.evaluate("() => { const s = __tide.App.cur, e = s.engine; e.surgeCharge = e.surgeNeed; s.afterMove({ steps: [], n: 0, created: [], triggered: [], cascades: 0, combo: null, legendary: false, collected: 0, gained: 0 }); }")
        pg.clock.run_for(900); pg.evaluate("() => __syncAnims()")
        g = geom(pg); y = gap_y(pg)
        F.caption('Fill the meter…', y); F.frames(10, veil_to=0, cap_to=1)
        bx = pg.evaluate("() => { const r = document.querySelector('#btn-surge').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }")
        F.dot = [bx[0], bx[1], 1]; F.frames(8)
        pg.mouse.click(*bx); F.frames(10)
        tx, ty = cell(g, [6, 3], (0, 0.1)); F.dot = [tx, ty, 1]; F.frames(8)
        pg.mouse.click(tx, ty); F.dot = None
        F.caption('Fill the meter: <em>Tide Surge!</em>'); F.frames(30, speed=0.3); F.frames(28)
        F.frames(8, veil_to=1, cap_to=0)

    # ---- 5. the title screen ----
    for name, last in [('s5', 'Play free in your browser.'), ('s5b', 'Chain it. <em>Choose the tide.</em>')]:
      if ONLY and name[1:] not in ONLY: continue
      if True:
        F = Film(pg, name); F.veil = 1; F.capA = 0
        pg.evaluate("() => { __tide.App.cur = null; __tide.UI.show('title'); }")
        pg.clock.run_for(700); pg.evaluate("() => __syncAnims()")
        cy = pg.evaluate("() => { const r = document.querySelector('#title-cast').getBoundingClientRect(); return Math.round(r.bottom + 4); }")
        F.caption('No ads. No lives. No timers.', cy); F.frames(14, veil_to=0, cap_to=1)
        F.frames(40)
        F.caption(last, cy); F.frames(36)

    b.close()
srv.shutdown()
print('frames in', OUT)
