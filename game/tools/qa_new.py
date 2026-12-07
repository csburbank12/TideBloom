"""QA for One Move, keyboard play, device check, backup codes, watchdog, battery saver and cloud sync."""
import json, sys, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'dist' / 'index.html').as_uri()
OUT = ROOT / 'shots'; OUT.mkdir(exist_ok=True)
errors, checks = [], []
def check(name, cond, info=''):
    checks.append((name, bool(cond), info)); print(('PASS ' if cond else 'FAIL ') + name + (f'  [{info}]' if info else ''))

def geom(page):
    return page.evaluate("() => { const v = __tide.view, r = v.cv.getBoundingClientRect(); return { x: r.left, y: r.top, M: v.M, T: v.T }; }")
def touch_drag(page, cdp, path, overshoot=None):
    g = geom(page)
    pts = [(g['x'] + g['M'] + (c + .5) * g['T'], g['y'] + g['M'] + (r + .5) * g['T']) for r, c in path]
    if overshoot:
        d = {'up': (0, -1), 'down': (0, 1), 'left': (-1, 0), 'right': (1, 0)}[overshoot]
        pts.append((pts[-1][0] + d[0] * g['T'] * .62, pts[-1][1] + d[1] * g['T'] * .62))
    ev = lambda t, x, y: cdp.send('Input.dispatchTouchEvent', {'type': t, 'touchPoints': [] if t == 'touchEnd' else [{'x': x, 'y': y, 'id': 1}]})
    ev('touchStart', *pts[0])
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        for k in range(1, 6): ev('touchMove', x0 + (x1 - x0) * k / 5, y0 + (y1 - y0) * k / 5); page.wait_for_timeout(8)
    ev('touchEnd', 0, 0)
def natural(path):
    (r1, c1), (r2, c2) = path[-2], path[-1]
    return 'down' if r2 > r1 else 'up' if r2 < r1 else 'right' if c2 > c1 else 'left'
def idle(page, ms=20000):
    for _ in range(ms // 100):
        if not page.evaluate("() => __tide.view.locked"): return True
        page.wait_for_timeout(100)
    return False
def modal_open(page): return page.evaluate("() => document.querySelector('#modal').classList.contains('on')")

FAKE_CLOUD = """
(() => {
  const store = JSON.parse(localStorage.getItem('__fakeCloud') || '{}');
  const save = () => localStorage.setItem('__fakeCloud', JSON.stringify(store));
  window.__cloudWrites = 0;
  const ref = path => ({ path,
    get: async () => ({ exists: path in store, data: () => store[path], metadata: { fromCache: false, hasPendingWrites: false } }),
    set: async body => { await new Promise(r => setTimeout(r, 30)); store[path] = JSON.parse(JSON.stringify(body)); window.__cloudWrites++; save(); },
  });
  window.claude = { use: async name => name === 'db' ? { doc: ref } : name === 'user' ? { id: async () => 'tester42' } : null };
})();
"""

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    ctx.add_init_script(FAKE_CLOUD)
    ctx.add_init_script('window.__tideNoCoach = true')   # coach cards have their own checks in qa_powers.py
    page = ctx.new_page(); cdp = ctx.new_cdp_session(page)
    page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
    page.on('console', lambda m: errors.append('console: ' + m.text) if m.type == 'error' else None)
    page.goto(URL); page.wait_for_timeout(1500)
    page.screenshot(path=str(OUT / 'n01_title.png'))
    check('cloud connects with a signed-in player', page.evaluate("() => __tide.Cloud.state") == 'on', page.evaluate("() => __tide.Cloud.state"))

    # ---------- One Move ----------
    # a returning player: the title shows every mode once the tutorial is done (first visits show only Play)
    page.evaluate("() => { __tide.Save.data.tutorial = true; __tide.UI.show('title'); }"); page.wait_for_timeout(400)
    page.tap('#btn-onemove'); page.wait_for_timeout(700)
    page.screenshot(path=str(OUT / 'n02_puzzles.png'))
    page.locator('.pz').first.click(); page.wait_for_timeout(1300)
    page.screenshot(path=str(OUT / 'n03_puzzle1.png'))
    sol = page.evaluate("() => __tide.App.cur.P.sol")
    par = page.evaluate("() => __tide.App.cur.P.par")
    check('One Move hides the chain glow', page.evaluate("() => __tide.view.noPreview === true"))
    page.wait_for_timeout(400)
    touch_drag(page, cdp, sol['path'], sol['dir'] if sol['dir'] != natural(sol['path']) else None)
    page.wait_for_timeout(300); idle(page); page.wait_for_timeout(1200)
    page.screenshot(path=str(OUT / 'n04_puzzle1_result.png'))
    got = page.evaluate("() => ({ score: __tide.App.cur.engine.score, stars: __tide.Save.data.oneMove.stars[0], holes: __tide.App.cur.engine.grid.flat().filter(x => !x).length })")
    check('solution scores exactly par in the browser', got['score'] == par, f"{got['score']} vs par {par}")
    check('par earns 3 stars and is saved', got['stars'] == 3)
    check('no refills after the swipe', got['holes'] > 0, f"{got['holes']} empty cells")
    # See the best tide (guided)
    page.locator('#mcard button', has_text='Try again').first.click(); page.wait_for_timeout(1200)
    mv = page.evaluate("() => { const e = __tide.App.cur.engine, h = e.findHint(3); return h; }")
    touch_drag(page, cdp, mv); page.wait_for_timeout(300); idle(page); page.wait_for_timeout(1200)
    page.locator('#mcard button', has_text='See the best tide').click(); page.wait_for_timeout(1300)
    check('guided replay shows the solution path', page.evaluate("() => !!__tide.view.guide && __tide.App.cur.opt.guided"))
    page.screenshot(path=str(OUT / 'n05_guided.png'))
    touch_drag(page, cdp, sol['path'], sol['dir'] if sol['dir'] != natural(sol['path']) else None)
    page.wait_for_timeout(300); idle(page); page.wait_for_timeout(1200)
    check('guided result says best tide', 'best tide' in page.inner_text('#mcard').lower())
    check('guided play does not change saved stars', page.evaluate("() => __tide.Save.data.oneMove.stars[0]") == 3)
    page.screenshot(path=str(OUT / 'n06_guided_result.png'))
    page.evaluate("() => { document.querySelector('#modal').classList.remove('on'); }")

    # ---------- keyboard play ----------
    page.evaluate("() => { __tide.Save.data.tutorial = true; new __tide.Session('adventure', { index: 3 }).start(); }")
    page.wait_for_timeout(1500)
    page.focus('#board-wrap'); page.wait_for_timeout(200)
    hint = page.evaluate("() => __tide.App.cur.engine.findHint(4)")
    cur = page.evaluate("() => __tide.view.cursor")
    # walk cursor to start
    r0, c0 = hint[0]
    for _ in range(abs(r0 - cur[0])): page.keyboard.press('ArrowDown' if r0 > cur[0] else 'ArrowUp')
    for _ in range(abs(c0 - cur[1])): page.keyboard.press('ArrowRight' if c0 > cur[1] else 'ArrowLeft')
    sr_cell = page.evaluate("() => document.getElementById('sr').textContent")
    page.wait_for_timeout(150)
    sr_cell = page.evaluate("() => document.getElementById('sr').textContent")
    check('screen reader hears the focused cell', sr_cell.startswith('Row'), sr_cell[:60])
    page.keyboard.press('Space')
    keymap = {(1, 0): 'ArrowDown', (-1, 0): 'ArrowUp', (0, 1): 'ArrowRight', (0, -1): 'ArrowLeft'}
    for (a, bb), (c, d) in zip(hint, hint[1:]): page.keyboard.press(keymap[(c - a, d - bb)])
    page.wait_for_timeout(100)
    page.screenshot(path=str(OUT / 'n07_keyboard_path.png'))
    used0 = page.evaluate("() => __tide.App.cur.engine.movesUsed")
    page.keyboard.press('Enter'); page.wait_for_timeout(300); idle(page); page.wait_for_timeout(300)
    check('a full move can be played by keyboard', page.evaluate("() => __tide.App.cur.engine.movesUsed") == used0 + 1)
    page.wait_for_timeout(200)
    check('move result is announced', 'points' in page.evaluate("() => document.getElementById('sr').textContent"))

    # ---------- watchdog: a step that keeps failing must not freeze the board ----------
    page.evaluate("""() => { const v = __tide.view, orig = v.finishStep.bind(v);
      v.finishStep = function () { throw new Error('simulated stall'); }; window.__restore = () => { v.finishStep = orig; }; }""")
    hint = page.evaluate("() => __tide.App.cur.engine.findHint(3)")
    touch_drag(page, cdp, hint); page.wait_for_timeout(2500)
    rec = page.evaluate("() => ({ locked: __tide.view.locked, recovered: __tide.Telemetry.events.some(e => e.e === 'stuck_recovered'), holes: __tide.view.engine.grid.flat().filter(x => !x).length, sprites: __tide.view.sprites.size })")
    page.evaluate("() => window.__restore()")
    check('a failing animation recovers instead of freezing', not rec['locked'] and rec['recovered'] and rec['holes'] == 0 and rec['sprites'] == 49, json.dumps(rec))
    hint = page.evaluate("() => __tide.App.cur.engine.findHint(3)")
    u0 = page.evaluate("() => __tide.App.cur.engine.movesUsed")
    touch_drag(page, cdp, hint); page.wait_for_timeout(300); idle(page)
    check('game keeps working after recovery', page.evaluate("() => __tide.App.cur.engine.movesUsed") == u0 + 1)

    # ---------- device check ----------
    page.evaluate("() => { __tide.App.cur.quit(); __tide.UI.show('title'); }"); page.wait_for_timeout(400)
    page.tap('#btn-settings'); page.wait_for_timeout(500)
    page.screenshot(path=str(OUT / 'n08_settings.png'))
    page.locator('#mcard button', has_text='Device check').click(); page.wait_for_timeout(5600)
    page.screenshot(path=str(OUT / 'n09_device_check.png'))
    gfx = page.inner_text('#mcard')
    check('device check measures frame rate', 'fps' in gfx, [l for l in gfx.split('\n') if 'fps' in l][:1])
    page.locator('#mcard button', has_text='Close').click(); page.wait_for_timeout(300)

    # ---------- backup code round trip ----------
    page.tap('#btn-settings'); page.wait_for_timeout(400)
    page.locator('#mcard button', has_text='Move progress').click(); page.wait_for_timeout(800)
    code = page.input_value('#backup-code')
    check('backup code generated', code.startswith('TIDE1'), code[:24] + '…')
    page.evaluate("() => { __tide.Save.data.oneMove.stars = []; __tide.Save.data.stars = []; }")
    page.fill('#restore-code', code)
    page.locator('#mcard button', has_text='Restore').click(); page.wait_for_timeout(500)
    check('restoring the code brings progress back', page.evaluate("() => __tide.Save.data.oneMove.stars[0]") == 3, page.inner_text('#mcard .msg'))
    page.fill('#restore-code', code[:-6] + 'xxxxxx')
    page.locator('#mcard button', has_text='Restore').click(); page.wait_for_timeout(300)
    check('a damaged code is refused politely', 'incomplete' in page.inner_text('#mcard .msg') or 'look like' in page.inner_text('#mcard .msg'), page.inner_text('#mcard .msg'))
    page.evaluate("() => document.querySelector('#modal').classList.remove('on')")

    # ---------- playtest report ----------
    rep = page.evaluate("() => __tide.Telemetry.report()")
    check('playtest report has funnel sections', 'LEVELS' in rep and 'WHERE SESSIONS ENDED' in rep and 'One Move' in rep)
    (OUT / 'n10_report.txt').write_text(rep)

    # ---------- cloud push then fresh device pull ----------
    page.wait_for_timeout(3500)
    writes = page.evaluate("() => window.__cloudWrites")
    check('progress is written to the cloud document', writes >= 1, f'{writes} writes')
    store = page.evaluate("() => localStorage.getItem('__fakeCloud')")
    b2 = p.chromium.launch(); ctx2 = b2.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    ctx2.add_init_script(f"localStorage.setItem('__fakeCloud', {json.dumps(store)});" + FAKE_CLOUD)
    ctx2.add_init_script('window.__tideNoCoach = true')
    p2 = ctx2.new_page(); p2.goto(URL); p2.wait_for_timeout(2500)
    synced = p2.evaluate("() => ({ om: __tide.Save.data.oneMove.stars[0], state: __tide.Cloud.state, toast: document.getElementById('toasts').innerText })")
    check('a fresh device pulls progress from the cloud', synced['om'] == 3, json.dumps(synced))
    b2.close()

    # ---------- battery saver on a slow phone: frames arrive at ~22 fps ----------
    page.evaluate("() => { __tide.Save.data.settings.graphics = 'auto'; __tide.Perf.autoLite = false; __tide.Perf.frames = []; __tide.Perf.strikes = 0; new __tide.Session('endless').start(); }")
    page.evaluate("() => { window.requestAnimationFrame = cb => setTimeout(() => cb(performance.now()), 45); }")
    page.wait_for_timeout(9000)
    lite = page.evaluate("() => ({ lite: __tide.view.lite, fps: Math.round(__tide.Perf.fps()), dprCap: __tide.view.dprCap, toast: document.getElementById('toasts').innerText })")
    check('battery saver turns on by itself when frames drop', lite['lite'] and lite['dprCap'] == 1.5, json.dumps(lite))
    page.screenshot(path=str(OUT / 'n11_battery_saver.png'))
    b.close()

print('\nconsole/page errors:', errors[:10] if errors else 'none')
print(f"{sum(1 for c in checks if c[1])}/{len(checks)} checks passed")
