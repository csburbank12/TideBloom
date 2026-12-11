"""Takes the store screenshots from the real game (www/) and frames each with its caption:
  store/screenshots/iphone-6.3in/NN-name.jpg   1206 x 2622 (App Store, the required iPhone size)
  store/screenshots/iphone-6.9in/NN-name.jpg   1290 x 2796 (App Store, optional larger iPhones)
  store/screenshots/android-phone/NN-name.jpg  1080 x 2160 (Google Play)
usage: python3 game/tools/make_www.py && python3 game/tools/screens.py [RAW_DIR]
       (DEVICES=iphone-6.3in,... makes only those sets)
(RAW_DIR, if given, also keeps the uncaptioned phone screenshots, e.g. for tools/promo.py)"""
import base64, json, pathlib, sys, threading, http.server, functools, socketserver
from playwright.sync_api import sync_playwright

REPO = pathlib.Path(__file__).resolve().parents[2]
WEB = REPO / 'www'
RAW = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
PORT = 8813
SURGE_FRAME = int(__import__('os').environ.get('SURGE_FRAME', '0'))   # which moment of the Tide Surge to keep
KEY = 'tidebloom.save.v1'
CAST = ['pip', 'lumo', 'fenn', 'nubi', 'inka', 'coro', 'moss', 'saffi', 'snip']
SAVE = {'v': 1, 'tutorial': True, 'stars': [3, 3, 2, 3, 3, 2, 3, 3, 3, 2, 3, 2, 3, 3, 2, 3, 3, 3, 2, 3, 3, 2, 3, 2, 3, 1, 2], 'best': [9000] * 27,
        'seen': CAST[:7], 'ach': {'w0': 1, 'w1': 1}, 'endlessBest': 48200, 'endlessDepth': 5,
        'tips': {'surge': 1, 'coach_diagonal': 1, 'coach_surge': 1, 'named': 1, 'rare': 1},
        'bond': {'pip': 1600, 'inka': 330, 'fenn': 140, 'nubi': 320, 'lumo': 60}, 'rares': {'pip.shimmer': 1, 'nubi.glow': 1}, 'looks': {'pip': 'shimmer', 'nubi': 'glow'},
        'life': {'stageSeen': 9, 'gift': '2999-01-01', 'waved': 1}, 'oneMove': {'stars': [3, 3, 2, 3, 1, 2, 3, 2], 'best': [900] * 8},
        'settings': {'sfx': False, 'music': False, 'haptics': False, 'graphics': 'high'}}
DEVICES = [('ipad-13in', 1032, 1376, 2, 2064, 2752), ('iphone-6.3in', 402, 874, 3, 1206, 2622),('iphone-6.9in', 430, 932, 3, 1290, 2796), ('android-phone', 412, 824, 2.625, 1080, 2160)]
_only = __import__('os').environ.get('DEVICES')   # e.g. DEVICES=iphone-6.3in to make one set
if _only: DEVICES = [d for d in DEVICES if d[0] in _only.split(',')]
SHOTS = [('01-chain', 'Your last swipe', 'picks the tide.'), ('02-cascade', 'Then watch', 'the reef bloom.'), ('03-whirlpool', 'Close a loop.', 'Unleash a Whirlpool.'),
         ('04-daily', 'One board a day.', 'One swipe. Everyone.'), ('05-pool', 'Make friends.', 'Grow your reef back.'), ('06-surge', 'Fill the meter.', 'Send a Tide Surge.'),
         ('07-title', 'No ads. No lives.', 'No paywalls.'), ('08-map', '70 levels', 'across 7 worlds')]


class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


socketserver.TCPServer.allow_reuse_address = True
srv = socketserver.TCPServer(('127.0.0.1', PORT), functools.partial(Q, directory=str(WEB)))
threading.Thread(target=srv.serve_forever, daemon=True).start()

# the best swipe on the board by a measure: every legal swipe is tried on a copy of the board
BEST = """(want) => {
  const C = __tide.C, e = __tide.App.cur.engine, { scored } = C.omScoreAll(e, 20000);
  const ok = scored.filter(x => want === 'loop' ? x.p.length >= 5 && x.p[0][0] === x.p[x.p.length - 1][0] && x.p[0][1] === x.p[x.p.length - 1][1]
    : want === 'chain' ? x.p.length >= 4 && x.p.length <= 5 && x.d === 'down' && x.p.every(q => q[0] >= 2 && q[0] <= 5) : x.casc >= 3);
  if (!ok.length) return null;
  const b = ok.reduce((a, x) => (want === 'cascade' ? x.casc > a.casc || (x.casc === a.casc && x.s > a.s) : x.s > a.s) ? x : a);
  return { path: b.p, dir: b.d, casc: b.casc };
}"""


def frame(pg, raw, cap1, cap2, W, H):
    uri = 'data:image/png;base64,' + base64.b64encode(raw).decode()
    pg.set_viewport_size({'width': W, 'height': H})
    pg.evaluate("""([uri, a, b, W, H]) => {
      [...document.body.children].forEach(n => { if (n.tagName !== 'STYLE') n.style.display = 'none'; });
      document.querySelectorAll('#poster').forEach(n => n.remove());
      const u = W / 1290, p = document.createElement('div'); p.id = 'poster';
      p.style.cssText = `position:fixed;left:0;top:0;width:${W}px;height:${H}px;z-index:999;overflow:hidden;background:#2a9f9a;font-family:Grandstander,sans-serif;display:block`;
      const blob = (x, y, w, h, c) => `<div style="position:absolute;left:${x * u}px;top:${y * u}px;width:${w * u}px;height:${h * u}px;border-radius:50%;background:${c}"></div>`;
      const line = (t, col, top) => `<div style="position:absolute;left:0;right:0;top:${top * u}px;text-align:center;font-weight:900;font-size:${118 * u}px;line-height:1;color:${col};-webkit-text-stroke:${14 * u}px #173033;paint-order:stroke fill;text-shadow:0 ${9 * u}px 0 #173033;white-space:nowrap">${t}</div>`;
      let fw = 1010 * u; if (fw * H / W > H - 600 * u) fw = (H - 600 * u) * W / H;   // wider screens (iPad): shrink the frame so it fits
      const fh = fw * (H / W);
      p.innerHTML = blob(-260, 90, 760, 300, 'rgba(255,255,255,.1)') + blob(880, 360, 640, 230, 'rgba(255,255,255,.1)') + blob(-300, H / u - 520, 1900, 900, 'rgba(8,60,66,.28)')
        + line(a, '#eef8f2', 132) + line(b, '#f0c06a', 262)
        + `<div style="position:absolute;left:${(W - fw) / 2}px;top:${520 * u}px;width:${fw}px;height:${fh}px;rotate:-1.2deg;border:${12 * u}px solid #173033;border-radius:${72 * u}px ${56 * u}px ${66 * u}px ${60 * u}px;overflow:hidden;box-shadow:0 ${16 * u}px 0 #173033;background:#173033"><img src="${uri}" style="width:100%;display:block"></div>`;
      document.body.appendChild(p);
    }""", [uri, cap1, cap2, W, H])
    pg.wait_for_timeout(350)
    return pg.screenshot(type='jpeg', quality=90, clip={'x': 0, 'y': 0, 'width': W, 'height': H})


with sync_playwright() as p:
    b = p.chromium.launch()
    for dev, vw, vh, dsf, W, H in DEVICES:
        out = REPO / 'store' / 'screenshots' / dev
        out.mkdir(parents=True, exist_ok=True)
        for old in out.glob('*.jpg'): old.unlink()
        ctx = b.new_context(viewport={'width': vw, 'height': vh}, device_scale_factor=dsf)
        pg = ctx.new_page()
        # a fixed afternoon, so the tide pool is in daylight and the daily board is the same in both sets
        pg.add_init_script("window.__tideNoCoach = true; localStorage.setItem(%s, %s);" % (json.dumps(KEY), json.dumps(json.dumps(SAVE))))
        pg.clock.install(time='2026-12-12T15:00:00')
        pg.goto(f'http://127.0.0.1:{PORT}/'); pg.clock.resume(); pg.wait_for_timeout(1200)
        # no pop-up notes and no lucky rare finds in the pictures
        pg.add_style_tag(content='#toasts{display:none!important}')
        pg.evaluate("() => { __tide.Life.roll = () => null; }")
        raws = {}

        def start(js, wait=3600):
            pg.evaluate("() => { document.querySelector('#modal').classList.remove('on'); if (__tide.App.cur) { __tide.App.cur.over = true; __tide.App.cur = null; } __tide.UI.show('title'); }")
            pg.evaluate(js); pg.wait_for_timeout(wait)

        def grid():
            return pg.evaluate("() => { const v = __tide.view, r = v.cv.getBoundingClientRect(); return { x: r.left, y: r.top, M: v.M, T: v.T }; }")

        # 1. a chain held under the finger, the tide about to fall
        start("() => new __tide.Session('adventure', { index: 22 }).start()")
        mv = pg.evaluate(BEST, 'chain') or pg.evaluate(BEST, 'score')
        g = grid(); pts = [(g['x'] + g['M'] + (c + .5) * g['T'], g['y'] + g['M'] + (r + .5) * g['T']) for r, c in mv['path']]
        pg.mouse.move(*pts[0]); pg.mouse.down()
        for x, y in pts[1:]: pg.mouse.move(x, y, steps=8); pg.wait_for_timeout(60)
        pg.mouse.move(pts[-1][0], pts[-1][1] + g['T'] * 0.75, steps=6); pg.wait_for_timeout(500)
        raws['01-chain'] = pg.screenshot(); pg.mouse.up(); pg.wait_for_timeout(2500)

        # 2. a deep chain reaction in full flow
        best = None
        for seed in range(1, 40):
            start(f"() => new __tide.Session('endless', {{ seed: {seed * 7919} }}).start()", 2200)
            mv = pg.evaluate(BEST, 'cascade')
            if mv and mv['casc'] >= 4: best = mv; break
        pg.evaluate("() => { window.__m = 0; const f = __tide.view.cb.onCascade; __tide.view.cb.onCascade = m => { window.__m = m; f(m); }; }")
        pg.evaluate("(mv) => __tide.App.cur.onMove(mv.path, mv.dir)", best)
        pg.wait_for_function("() => window.__m >= 4", timeout=30000); pg.wait_for_timeout(420)
        raws['02-cascade'] = pg.screenshot(); pg.wait_for_timeout(4000)

        # 3. a Whirlpool
        for seed in range(1, 60):
            start(f"() => new __tide.Session('endless', {{ seed: {seed * 104729} }}).start()", 2200)
            mv = pg.evaluate(BEST, 'loop')
            if mv: break
        pg.evaluate("(mv) => __tide.App.cur.onMove(mv.path, mv.dir)", mv)
        pg.wait_for_function("() => /Whirlpool/.test(document.querySelector('#announce').textContent)", timeout=20000); pg.wait_for_timeout(260)
        raws['03-whirlpool'] = pg.screenshot(); pg.wait_for_timeout(3500)

        # 4. the Daily One Move, ready to play
        start("() => __tide.UI.show('puzzles')", 900)
        raws['04-daily'] = pg.screenshot()

        # 5. the tide pool, with a friend saying hello
        start("() => __tide.UI.show('pool')", 3200)
        pg.evaluate("""() => { const P = __tide.Pool, spots = { pip: [.3, .42], inka: [.66, .3], nubi: [.2, .2], lumo: [.82, .76], fenn: [.44, .78], coro: [.16, .78], moss: [.7, .56] };
          P.creatures.forEach(c => { const s = spots[c.key]; c.sp = 0; if (s) { c.x = c.tx = s[0]; c.y = c.ty = s[1]; } });
          const pip = P.creatures.find(c => c.key === 'pip'); P.speak(pip, 'You’re my favourite. Don’t tell the others. Actually, tell them.'); P.heart(pip, 2);
          document.querySelector('#pool-hint').classList.add('gone'); }""")
        pg.wait_for_timeout(700)
        raws['05-pool'] = pg.screenshot()

        # 6. a Tide Surge crashing in
        start("() => new __tide.Session('adventure', { index: 8 }).start()")
        pg.evaluate("() => { const s = __tide.App.cur, e = s.engine; e.surgeCharge = e.surgeNeed; __tide.HUD.surge(e.surgeCharge, true); s.onSurge('down'); }")
        for ms in (150, 150, 150, 150, 200, 200):
            pg.wait_for_timeout(ms); raws.setdefault('surge-tries', []).append(pg.screenshot())
        raws['06-surge'] = raws.pop('surge-tries')[SURGE_FRAME]; pg.wait_for_timeout(3000)

        # 7 and 8. the title and the world map
        start("() => __tide.refreshTitle()", 900)
        raws['07-title'] = pg.screenshot()
        start("() => __tide.UI.show('map')", 1100)
        raws['08-map'] = pg.screenshot()

        for name, a, c in SHOTS:
            if RAW: RAW.mkdir(parents=True, exist_ok=True); (RAW / f'{dev}-{name}.png').write_bytes(raws[name])
        ctx.close()
        # frame them at one device pixel per output pixel
        ctx = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=1)
        pg = ctx.new_page(); pg.goto(f'http://127.0.0.1:{PORT}/'); pg.wait_for_timeout(1000)
        for name, a, c in SHOTS:
            (out / f'{name}.jpg').write_bytes(frame(pg, raws[name], a, c, W, H))
            print('wrote', (out / f'{name}.jpg').relative_to(REPO))
        ctx.close()
    b.close()
srv.shutdown()
