"""Screenshots of the new level variety: shaped reefs, kelp, shores, guardian levels.
usage: python3 game/tools/build.py && python3 game/tools/shots_variety.py OUTDIR"""
import json, pathlib, sys
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'dist' / 'index.html').as_uri()
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'); OUT.mkdir(parents=True, exist_ok=True)
KEY = 'tidebloom.save.v1'
SAVE = {'v': 1, 'tutorial': True, 'stars': [3] * 69, 'best': [9000] * 69, 'tips': {'surge': 1, 'coach_diagonal': 1, 'coach_surge': 1},
        'settings': {'sfx': False, 'music': False, 'haptics': False}, 'seen': ['pip', 'lumo', 'fenn', 'nubi', 'inka', 'coro', 'moss', 'saffi', 'snip']}
errors = []
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 400, 'height': 860}, device_scale_factor=2)
    pg = ctx.new_page()
    pg.add_init_script("window.__tideNoCoach = true;" + f"localStorage.setItem({json.dumps(KEY)}, {json.dumps(json.dumps(SAVE))});")
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(URL)
    pg.wait_for_function('() => window.__tide && __tide.Save.data', timeout=15000)
    for n in [int(x) for x in (sys.argv[2].split(',') if len(sys.argv) > 2 else ['5', '10', '13', '20', '24', '42', '43', '50', '70'])]:
        pg.evaluate(f"() => new __tide.Session('adventure', {{ index: {n - 1} }}).start()")
        pg.wait_for_timeout(900)
        pg.screenshot(path=str(OUT / f'L{n:02d}-intro.png'))
        pg.wait_for_timeout(2600)
        pg.screenshot(path=str(OUT / f'L{n:02d}-board.png'))
    # kelp growth: play a move away from the kelp on level 24 and watch it spread
    pg.evaluate("() => new __tide.Session('adventure', { index: 23 }).start()")
    pg.wait_for_timeout(3400)
    grew = pg.evaluate("""() => { const s = __tide.App.cur, e = s.engine;
      const before = e.count(x => x.k === 'kelp');
      for (let k = 0; k < 6; k++) { const h = e.findHint(3); if (!h) break; const far = h.every(([r, c]) => { for (let rr = 0; rr < 7; rr++) for (let cc = 0; cc < 7; cc++) { const x = e.grid[rr][cc]; if (x && x.k === 'kelp' && Math.abs(rr - r) + Math.abs(cc - c) <= 1) return false; } return true; }); if (far) { s.onMove(h, 'down'); break; } else break; }
      return { before, after: e.count(x => x.k === 'kelp'), goal: e.goals.map(g => [g.t, g.have, g.n]) }; }""")
    pg.wait_for_timeout(2500)
    pg.screenshot(path=str(OUT / 'L24-after-move.png'))
    print(json.dumps({'kelp': grew, 'errors': errors}))
    b.close()
