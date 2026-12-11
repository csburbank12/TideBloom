"""Screenshots of every main screen at phone size, for looking over the UI.
usage: python3 game/tools/build.py && python3 game/tools/shots.py OUTDIR"""
import json, pathlib, sys
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'dist' / 'index.html').as_uri()
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'shots'); OUT.mkdir(parents=True, exist_ok=True)
KEY = 'tidebloom.save.v1'
MID = {'v': 1, 'tutorial': True, 'stars': [3, 3, 2, 3, 3, 2, 3, 1, 3, 3, 2, 3, 1, 2], 'best': [9000] * 14,
       'seen': ['pip', 'lumo', 'fenn', 'nubi', 'inka', 'coro'],
       'tips': {'surge': 1, 'coach_diagonal': 1, 'coach_surge': 1, 'named': 1, 'rare': 1}, 'life': {'gift': '2999-01-01'},
       'settings': {'sfx': False, 'music': False, 'haptics': False}}
errors = []

def page(b, save, w=390, h=844):
    ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2)
    pg = ctx.new_page()
    init = "window.__tideNoCoach = true;"
    if save is not None: init += f"localStorage.setItem({json.dumps(KEY)}, {json.dumps(json.dumps(save))});"
    pg.add_init_script(init)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(URL); pg.wait_for_function('() => window.__tide && __tide.Save.data', timeout=15000); pg.wait_for_timeout(1200)
    return ctx, pg

def snap(pg, name, wait=700):
    pg.wait_for_timeout(wait); pg.screenshot(path=str(OUT / f'{name}.png')); print('shot', name)

def safe(fn):
    try: fn()
    except Exception as e: print('skip', e)

MID['run'] = 4; MID['runBest'] = 3
def fresh(pg, idx):
    pg.evaluate("(i) => { document.querySelectorAll('#modal').forEach(m => m.classList.remove('on')); if (__tide.App.cur) { __tide.App.cur.over = true; __tide.App.cur = null; } new __tide.Session('adventure', { index: i }).start(); }", idx)
    pg.wait_for_timeout(2500)
WIN2 = "() => { const s = __tide.App.cur, e = s.engine; e.goals.forEach(g => g.have = g.n); e.movesLeft = 0; e.score = s.level.stars[0] + 120; s.win(); }"
with sync_playwright() as p:
    b = p.chromium.launch()
    for size, (w, h) in {'': (390, 844), '-small': (375, 667)}.items():
        ctx, pg = page(b, MID, w, h)
        safe(lambda: (fresh(pg, 8), pg.evaluate(WIN2), snap(pg, '20-win-boss-next' + size, 5000)))
        safe(lambda: (fresh(pg, 22), pg.evaluate(WIN2), snap(pg, '21-win-tip-next' + size, 5000)))
        safe(lambda: (fresh(pg, 14), pg.evaluate("() => { const s = __tide.App.cur, e = s.engine; e.goals.forEach(g => g.have = Math.max(0, g.n - 2)); e.movesLeft = 0; s.lose(); }"), snap(pg, '22-lose-keep' + size, 1500)))
        if not size:
            safe(lambda: (pg.click('text=Keep going'), snap(pg, '23-kept-going', 300)))
            got = pg.evaluate("() => { const s = __tide.App.cur, e = s.engine; e.goals[0].have = e.goals[0].n; __tide.HUD.update(e.score, e.goals.map(g => g.have)); return [e.movesLeft, s.over, document.querySelectorAll('#hud-goals .goal.got').length, e.goals.length]; }")
            print('after keep going [moves, over, popped, goals]:', got)
            snap(pg, '24-goal-pop', 150)
        ctx.close()
    b.close()
print('errors:', errors)
