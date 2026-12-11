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

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx, pg = page(b, None); snap(pg, '01-title-first'); ctx.close()
    for size, (w, h) in {'': (390, 844), '-small': (375, 667)}.items():
        ctx, pg = page(b, MID, w, h)
        snap(pg, '02-title' + size)
        safe(lambda: (pg.click('#btn-map'), snap(pg, '03-map' + size, 1200)))
        safe(lambda: (pg.evaluate("() => __tide.UI.show('title')"), pg.click('#btn-adventure'), snap(pg, '04-level' + size, 2500)))
        if not size:
            safe(lambda: (pg.click('#btn-pause'), snap(pg, '05-pause')))
            safe(lambda: (pg.evaluate("() => { const s = __tide.App.cur; s.engine.score = 99999; s.win(); }"), snap(pg, '06-win', 6000)))
            safe(lambda: (pg.evaluate("() => { document.querySelectorAll('#modal').forEach(m => m.classList.remove('on')); if (__tide.App.cur) { __tide.App.cur.over = true; __tide.App.cur = null; } __tide.UI.show('title'); }"), pg.wait_for_timeout(500), pg.click('#btn-journal'), snap(pg, '09-journal', 1200)))
            safe(lambda: (pg.evaluate("() => { __tide.UI.show('title'); }"), pg.wait_for_timeout(400), pg.evaluate("() => __tide.Session && new __tide.Session('adventure', { index: 5 }).start()"), snap(pg, '13-shaped', 2500)))
            safe(lambda: (pg.evaluate("() => { if (__tide.App.cur) { __tide.App.cur.over = true; __tide.App.cur = null; } __tide.UI.show('map'); }"), pg.wait_for_timeout(600), pg.evaluate("() => { const b = document.querySelector('#map-scroll'); b.scrollTop = 2600; }"), snap(pg, '14-map-scrolled', 900)))
            safe(lambda: (pg.evaluate("() => { if (__tide.App.cur) { __tide.App.cur.over = true; __tide.App.cur = null; } new __tide.Session('adventure', { index: 27 }).start(); }"), snap(pg, '15-zigzag', 2500)))
            for sid, name in [('puzzles', '07-puzzles'), ('pool', '08-pool')]:
                safe(lambda: (pg.evaluate("() => { document.querySelectorAll('#modal').forEach(m => m.classList.remove('on')); if (__tide.App.cur) { __tide.App.cur.over = true; __tide.App.cur = null; } __tide.UI.show('%s'); }" % sid), snap(pg, name, 1200)))
            safe(lambda: (pg.evaluate("() => __tide.UI.show('title')"), pg.click('#btn-settings'), snap(pg, '10-settings')))
            safe(lambda: (pg.evaluate("() => __tide.UI.show('title')"), pg.keyboard.press('Escape'), pg.click('#btn-howto'), snap(pg, '11-howto')))
            safe(lambda: (pg.keyboard.press('Escape'), pg.evaluate("() => __tide.UI.show('title')"), pg.click('#btn-daily'), snap(pg, '12-daily', 2500)))
        ctx.close()
    b.close()
print('errors:', errors)
