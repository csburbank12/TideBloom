"""Browser checks for Whirlpools, Urchins, fusions and Tide Surge (touch-style mouse and keyboard).
usage: python3 tools/qa_powers.py [chromium|webkit|firefox]"""
import json, pathlib, sys
from playwright.sync_api import sync_playwright

URL = (pathlib.Path(__file__).resolve().parent.parent / 'dist' / 'index.html').as_uri()
ENGINE = sys.argv[1] if len(sys.argv) > 1 else 'chromium'
checks = []
def ok(cond, name, info=None): checks.append((bool(cond), name, info))

def geom(pg): return pg.evaluate("() => { const v = __tide.view, r = v.cv.getBoundingClientRect(); return { x: r.left, y: r.top, M: v.M, T: v.T }; }")
def pts(g, path): return [(g['x'] + g['M'] + (c + .5) * g['T'], g['y'] + g['M'] + (r + .5) * g['T']) for r, c in path]
def drag(pg, path, hold=False):
    P = pts(geom(pg), path)
    pg.mouse.move(*P[0]); pg.mouse.down()
    for (x0, y0), (x1, y1) in zip(P, P[1:]):
        for k in range(1, 6): pg.mouse.move(x0 + (x1 - x0) * k / 5, y0 + (y1 - y0) * k / 5); pg.wait_for_timeout(12)
    if not hold: pg.mouse.up()
def idle(pg, ms=8000):
    pg.wait_for_function("() => !__tide.view.locked", timeout=ms); pg.wait_for_timeout(150)
SQUARE = """() => { const e = __tide.App.cur.engine, g = e.grid; for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) { const a = g[r][c], b = g[r][c+1], d = g[r+1][c], f = g[r+1][c+1];
  if ([a,b,d,f].every(x => x && x.k === 'c' && !x.bub && x.col === a.col && !x.sp)) return [[r,c],[r,c+1],[r+1,c+1],[r+1,c],[r,c]]; } return null; }"""

with sync_playwright() as p:
    b = getattr(p, ENGINE).launch()
    pg = b.new_page(viewport={'width': 390, 'height': 844})
    pg.add_init_script("window.__tideNoCoach = true")
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto(URL); pg.wait_for_timeout(1000)

    # 1. Level 7 opens with a square; closing it makes a Whirlpool and no chain special
    pg.evaluate("() => { __tide.Save.data.tutorial = true; new __tide.Session('adventure', { index: 6 }).start(); }")
    pg.wait_for_timeout(3200); idle(pg)
    sq = pg.evaluate(SQUARE)
    ok(sq, 'level 7 deals a square to close')
    drag(pg, sq, hold=True); pg.wait_for_timeout(250)
    tip = pg.inner_text('#tip')
    ok('Whirlpool' in tip, 'closing the loop shows the Whirlpool preview', tip)
    pg.mouse.up(); idle(pg)
    st = pg.evaluate("() => ({ loops: __tide.App.cur.engine.stats.loops, used: __tide.App.cur.engine.movesUsed, found: !!__tide.Save.data.found.whirlpool })")
    ok(st['loops'] == 1 and st['used'] == 1 and st['found'], 'loop released into a Whirlpool, journal updated', st)
    # backing out of a closed loop re-opens it
    pg.evaluate("() => new __tide.Session('adventure', { index: 6 }).start()"); pg.wait_for_timeout(3200); idle(pg)
    sq = pg.evaluate(SQUARE)
    P = pts(geom(pg), sq)
    drag(pg, sq, hold=True)
    pg.mouse.move(*P[3], steps=6); pg.wait_for_timeout(150)
    reopened = pg.evaluate("() => __tide.view.path.length")
    pg.mouse.up(); idle(pg)
    ok(reopened == 4, 'dragging back out of the first cell re-opens the loop', reopened)

    # 2. Urchin art and the Compass Rose fusion
    pg.evaluate("() => new __tide.Session('adventure', { index: 8 }).start()"); pg.wait_for_timeout(3200); idle(pg)
    path = pg.evaluate("() => { const e = __tide.App.cur.engine; const p = e.findHint(3); e.grid[p[0][0]][p[0][1]].sp = 'star'; e.grid[p[1][0]][p[1][1]].sp = 'rh'; __tide.view.load(e, false); return p; }")
    pg.wait_for_timeout(300)
    drag(pg, path); idle(pg)
    ok(pg.evaluate("() => !!__tide.Save.data.found.compass"), 'Urchin + Ripple fires a Compass Rose')

    # 3. Tide Surge by tap: charge, arm, pick a side, wave, no move spent
    vis = pg.evaluate("() => !document.getElementById('btn-surge').classList.contains('hidden')")
    ok(vis, 'Surge button shows from level 9')
    pg.evaluate("() => { const e = __tide.App.cur.engine; e.surgeCharge = e.surgeNeed; __tide.UI && 0; }")
    pg.evaluate("() => __tide.App.cur.afterMove({ steps: [], n: 0, created: [], triggered: [], cascades: 0, combo: null, legendary: false, collected: 0, gained: 0 })")
    pg.wait_for_timeout(300)
    ok('ready' in pg.evaluate("() => document.getElementById('btn-surge').className"), 'full meter lights the button')
    used = pg.evaluate("() => __tide.App.cur.engine.movesUsed")
    pg.click('#btn-surge'); pg.wait_for_timeout(200)
    ok(pg.evaluate("() => __tide.view.surgeArmed"), 'tapping the button arms the Surge')
    g = geom(pg)
    pg.mouse.click(g['x'] + g['M'] + 0.3 * g['T'], g['y'] + g['M'] + 3.5 * g['T'])   # near the left edge
    idle(pg)
    st = pg.evaluate("() => ({ used: __tide.App.cur.engine.movesUsed, surges: __tide.App.cur.engine.stats.surges, gravity: __tide.App.cur.engine.gravity, charge: __tide.App.cur.engine.surgeCharge })")
    ok(st['surges'] == 1 and st['used'] == used and st['gravity'] == 'left', 'tap near the left edge sends a free wave from the left', st)

    # 4. Tide Surge by keyboard
    pg.evaluate("() => { const e = __tide.App.cur.engine; e.surgeCharge = e.surgeNeed; }")
    pg.focus('#board-wrap'); pg.keyboard.press('s'); pg.wait_for_timeout(150)
    armed = pg.evaluate("() => __tide.view.surgeArmed")
    pg.keyboard.press('ArrowUp'); pg.keyboard.press('Enter'); idle(pg)
    st = pg.evaluate("() => ({ surges: __tide.App.cur.engine.stats.surges, gravity: __tide.App.cur.engine.gravity })")
    ok(armed and st['surges'] == 2 and st['gravity'] == 'up', 'S, arrow, Enter sends a Surge by keyboard', st)
    pg.evaluate("() => { const e = __tide.App.cur.engine; e.surgeCharge = e.surgeNeed; }")
    pg.keyboard.press('s'); pg.keyboard.press('Escape'); pg.wait_for_timeout(100)
    ok(not pg.evaluate("() => __tide.view.surgeArmed") and pg.evaluate("() => __tide.App.cur.engine.surgeReady()"), 'Escape puts the Surge away without spending it')

    # 5. modes without a Surge hide the button; One Move and the first levels have none
    pg.evaluate("() => new __tide.Session('adventure', { index: 2 }).start()"); pg.wait_for_timeout(500)
    ok(pg.evaluate("() => document.getElementById('btn-surge').classList.contains('hidden')"), 'no Surge before level 9')
    pg.evaluate("() => new __tide.Session('onemove', { index: 0 }).start()"); pg.wait_for_timeout(500)
    ok(pg.evaluate("() => document.getElementById('btn-surge').classList.contains('hidden')"), 'no Surge in One Move')
    pg.evaluate("() => new __tide.Session('endless').start()"); pg.wait_for_timeout(500)
    ok(not pg.evaluate("() => document.getElementById('btn-surge').classList.contains('hidden')"), 'Endless has the Surge')

    # 6. journal lists the new entries with icons
    pg.evaluate("() => { Object.assign(__tide.Save.data.found, { star: 1, constellation: 1, starburst: 1 }); __tide.UI.show('journal'); document.querySelector('#scr-journal .tab[data-tab=\"special\"], #scr-journal .tab[data-tab=\"specials\"]').click(); }")
    pg.wait_for_timeout(400)
    txt = pg.inner_text('#scr-journal')
    icons = pg.evaluate("() => document.querySelectorAll('#scr-journal .row.got canvas').length")
    ok(all(k in txt for k in ['Whirlpool', 'Urchin', 'Compass Rose', 'Starburst', 'Spine Storm', 'Tide Surge']) and icons >= 6, 'journal shows the new powers with icons', icons)
    b.close()

    # 7. coach cards: a returning player meets the corner-link card, then the loop card on level 7; each shows once
    b2 = getattr(p, ENGINE).launch(); cp = b2.new_page(viewport={'width': 390, 'height': 844})
    cp.on('pageerror', lambda e: errs.append(str(e)))
    cp.goto(URL); cp.wait_for_timeout(900)
    cp.evaluate("() => { __tide.Save.data.tutorial = true; new __tide.Session('adventure', { index: 6 }).start(); }")
    cp.wait_for_timeout(2600)
    caps = []
    for _ in range(3):
        if cp.evaluate("() => document.getElementById('coach').classList.contains('hidden')"): break
        caps.append(cp.inner_text('#coach h3'))
        blocked = cp.evaluate("() => __tide.view.blocked")
        cp.keyboard.press('Enter') if False else cp.click('#coach'); cp.wait_for_timeout(300)
    ok(caps == ['Corners link too', 'Close a loop: Whirlpool'] and blocked, 'coach cards show in order and hold the board', caps)
    ok(not cp.evaluate("() => __tide.view.blocked"), 'board is free after the last card')
    cp.evaluate("() => new __tide.Session('adventure', { index: 6 }).start()"); cp.wait_for_timeout(2600)
    ok(cp.evaluate("() => document.getElementById('coach').classList.contains('hidden')"), 'cards do not repeat')
    b2.close()

    # 8. the footer fits on a small phone with the Surge button
    b = getattr(p, ENGINE).launch()
    pg = b.new_page(viewport={'width': 360, 'height': 640})
    pg.add_init_script("window.__tideNoCoach = true")
    pg.goto(URL); pg.wait_for_timeout(800)
    pg.evaluate("() => { __tide.Save.data.tutorial = true; new __tide.Session('adventure', { index: 8 }).start(); }"); pg.wait_for_timeout(900)
    fit = pg.evaluate("() => { const b = document.getElementById('btn-surge').getBoundingClientRect(), w = document.getElementById('board-wrap').getBoundingClientRect(); return { right: b.right, bottom: b.bottom, vw: innerWidth, vh: innerHeight, overlapsBoard: b.top < w.bottom - 4 && b.bottom > w.top }; }")
    ok(fit['right'] <= fit['vw'] and fit['bottom'] <= fit['vh'] and not fit['overlapsBoard'], 'Surge button fits a 360x640 screen', fit)
    b.close()

ok(not errs, 'no console or page errors', errs[:3])
for good, name, info in checks: print(('ok  ' if good else 'FAIL'), name, '' if good or info is None else json.dumps(info))
print(f"{sum(1 for c in checks if c[0])}/{len(checks)} checks passed ({ENGINE})")
sys.exit(0 if all(c[0] for c in checks) else 1)
