"""Save, backup-code, Daily-calendar and first-visit checks in a real browser.
usage: python3 tools/build.py && python3 tools/test_save.py [chromium|webkit|firefox]
Covers: fresh and damaged saves, migration of older saves, backup code round trips (compressed and
plain), bad codes failing safely, the Daily Tide board in different time zones and across midnight,
weekly pearls, the first-visit title screen, colour-blind symbols, and the share text."""
import json, pathlib, sys
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'dist' / 'index.html').as_uri()
KEY = 'tidebloom.save.v1'
ENGINE = sys.argv[1] if len(sys.argv) > 1 else 'chromium'
results = []

def check(name, ok, detail=''):
    results.append((name, bool(ok)))
    print(('ok   ' if ok else 'FAIL ') + name + (f'  ({detail})' if detail and not ok else ''))

def page_with(b, save=None, raw=None, tz=None, clock=None):
    ctx = b.new_context(viewport={'width': 400, 'height': 860}, timezone_id=tz) if tz else b.new_context(viewport={'width': 400, 'height': 860})
    pg = ctx.new_page()
    if clock is not None:
        pg.clock.install(time=clock)
    init = "window.__tideNoCoach = true;"
    if raw is not None:
        init += f"localStorage.setItem({json.dumps(KEY)}, {json.dumps(raw)});"
    elif save is not None:
        init += f"localStorage.setItem({json.dumps(KEY)}, {json.dumps(json.dumps(save))});"
    pg.add_init_script(init)
    errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(URL)
    pg.wait_for_function('() => window.__tide && __tide.Save.data', timeout=15000)
    return ctx, pg, errors

with sync_playwright() as p:
    b = getattr(p, ENGINE).launch()

    # 1. a brand-new player
    ctx, pg, err = page_with(b)
    d = pg.evaluate('() => __tide.Save.data')
    check('fresh save has defaults', d['v'] == 1 and d['stars'] == [] and d['tutorial'] is False and d['settings']['symbols'] is False)
    check('first visit shows every mode and offers the tutorial', pg.evaluate("() => document.querySelector('#scr-title').classList.contains('first') && getComputedStyle(document.querySelector('.modes')).display !== 'none' && getComputedStyle(document.querySelector('#btn-learn')).display !== 'none'"))
    pg.click('#btn-adventure'); pg.wait_for_timeout(400)
    s0 = pg.evaluate("() => ({ mode: __tide.App.cur && __tide.App.cur.mode, lvl: __tide.App.cur && __tide.App.cur.level && __tide.App.cur.level.index, done: __tide.Save.data.tutorial })")
    check('Play goes straight to level 1, no forced tutorial', s0 == {'mode': 'adventure', 'lvl': 0, 'done': True}, s0)
    pg.evaluate("() => { __tide.App.cur.quit(true); }"); pg.wait_for_timeout(300)
    check('after a first game the tutorial offer goes away', pg.evaluate("() => __tide.UI.cur === 'title' && getComputedStyle(document.querySelector('#btn-learn')).display === 'none'"))
    check('no script errors on first visit', not err, '; '.join(err))
    ctx.close()

    # 2. a damaged save does not crash and starts fresh
    ctx, pg, err = page_with(b, raw='{"v":1,"stars":[3,3,')
    check('damaged save loads defaults', pg.evaluate('() => __tide.Save.data.stars.length === 0 && __tide.UI.cur === "title"'))
    check('no script errors with a damaged save', not err, '; '.join(err))
    ctx.close()

    # 3. an older save migrates without losing anything
    old = {'v': 1, 'stars': [3, 2, 1], 'best': [9000, 7000, 5000], 'seen': [0, 1, 2, 3, 4], 'daily': {'2026-12-01': 4200},
           'oneMove': {'stars': [3, 3], 'best': [1, 1]}, 'omSet': 'old-boards', 'tutorial': True, 'settings': {'sfx': False}}
    ctx, pg, err = page_with(b, save=old)
    d = pg.evaluate('() => __tide.Save.data')
    check('old save keeps level stars and bests', d['stars'] == [3, 2, 1] and d['best'] == [9000, 7000, 5000])
    check('old colour-number Bloomlings become names', d['seen'] == ['pip', 'lumo', 'fenn', 'nubi', 'inka'], d['seen'])
    check('old settings kept, new settings filled in', d['settings']['sfx'] is False and d['settings']['symbols'] is False and 'graphics' in d['settings'])
    check('One Move records reset only when the boards changed', d['oneMove'] == {'stars': [], 'best': []} and d['daily'] == {'2026-12-01': 4200})
    check('returning player sees every mode', pg.evaluate("() => !document.querySelector('#scr-title').classList.contains('first') && getComputedStyle(document.querySelector('.modes')).display !== 'none'"))
    check('no "more ways to play" toast for an existing player', pg.evaluate("() => !document.querySelector('#toasts').textContent.includes('More ways')"))
    ctx.close()

    # 4. backup codes: round trip, plain codes, damaged codes
    rich = {'v': 1, 'tutorial': True, 'stars': [3, 3, 2, 1], 'best': [12000, 11000, 9000, 4000], 'endlessBest': 34567, 'endlessDepth': 6,
            'daily': {'2026-12-07': 8800, '2026-12-08': 9100}, 'found': {'ripple': 1, 'whirlpool': 1}, 'ach': {'first': 1},
            'seen': ['pip', 'lumo'], 'trail': 'aurora', 'zenMoves': 77, 'settings': {'sfx': False, 'symbols': True}}
    ctx, pg, err = page_with(b, save=rich)
    out = pg.evaluate("""async () => {
      const T = __tide, before = JSON.parse(JSON.stringify(T.Save.data));
      const code = await T.Codes.encode(T.progressOf(T.Save.data));
      // erase everything, as on a new phone, but keep this device's own settings
      const settings = T.Save.data.settings; T.Save.data = T.Save.defaults(); T.Save.data.settings = settings;
      const obj = await T.Codes.decode(code);
      const merged = T.mergeProgress(T.Save.data, obj); merged.settings = T.Save.data.settings; T.Save.data = merged;
      const after = T.Save.data;
      // a plain (uncompressed) code, as older browsers make
      const raw = new TextEncoder().encode(JSON.stringify(T.progressOf(before)));
      const payload = T.Codes.b64(raw), plain = 'TIDE1.' + payload + '.' + Tide.hashString(payload).toString(36).slice(0, 4);
      const plainObj = await T.Codes.decode(plain);
      const errs = [];
      for (const bad of ['', 'hello', code.slice(0, -3) + 'zzz', code.slice(0, code.length / 2), 'TIDE1.e30.' + Tide.hashString('e30').toString(36).slice(0, 4)]) {
        try { await T.Codes.decode(bad); errs.push('accepted: ' + bad.slice(0, 20)); } catch (e) { if (!e.message) errs.push('no message'); }
      }
      return { code: code.slice(0, 6), same: JSON.stringify([after.stars, after.best, after.endlessBest, after.daily, after.found, after.ach, after.zenMoves]) === JSON.stringify([before.stars, before.best, before.endlessBest, before.daily, before.found, before.ach, before.zenMoves]),
               settingsKept: after.settings.sfx === false && after.settings.symbols === true, plainOk: plainObj.endlessBest === 34567, errs };
    }""")
    check('backup code restores all progress', out['same'])
    check('restoring keeps this device\'s settings', out['settingsKept'])
    check('plain TIDE1 codes still restore', out['plainOk'])
    check('bad, cut-off and empty codes are refused with a message', not out['errs'], out['errs'])
    stars_after_bad = pg.evaluate("async () => { const n = __tide.Save.totalStars(); try { await __tide.Codes.decode('nope'); } catch (e) {} return __tide.Save.totalStars() === n; }")
    check('a refused code changes nothing', stars_after_bad)
    check('colour-blind symbols setting switches the art on', pg.evaluate('() => __tide.Art.symbols === true'))
    ctx.close()

    # 5. Daily Tide: same board in two time zones on the same local date; midnight rolls over locally
    grids = {}
    for tz, utc in [('America/Chicago', '2026-12-07T18:00:00Z'), ('Europe/London', '2026-12-07T12:00:00Z'), ('Asia/Tokyo', '2026-12-07T03:00:00Z')]:
        ctx, pg, err = page_with(b, save={'v': 1, 'tutorial': True}, tz=tz, clock=utc)
        g = pg.evaluate("""() => { const T = __tide; new T.Session('daily').start(); const s = T.App.cur;
            return { key: s.dateKey, grid: JSON.stringify(s.engine.grid.map(r => r.map(c => c ? [c.k, c.col, c.sp || '', c.hp || 0] : null))) }; }""")
        grids[tz] = g
        ctx.close()
    keys = {v['key'] for v in grids.values()}
    check('local date is 7 Dec in Chicago, London and Tokyo at those moments', keys == {'2026-12-07'}, keys)
    check('everyone gets the same Daily board on the same date', len({v['grid'] for v in grids.values()}) == 1)
    ctx, pg, err = page_with(b, save={'v': 1, 'tutorial': True, 'daily': {'2026-12-07': 5000}}, tz='America/Chicago', clock='2026-12-08T05:59:30Z')
    k1 = pg.evaluate('() => __tide.C.localDateKey()')
    sub1 = pg.evaluate("() => document.querySelector('#sub-daily').textContent")
    pg.clock.run_for(60000)
    k2 = pg.evaluate('() => __tide.C.localDateKey()')
    pg.evaluate('() => __tide.refreshTitle()')
    sub2 = pg.evaluate("() => document.querySelector('#sub-daily').textContent")
    check('just before midnight in Chicago it is still the 7th', k1 == '2026-12-07' and sub1.startswith('Best'), (k1, sub1))
    check('after midnight a new Daily Tide is waiting', k2 == '2026-12-08' and not sub2.startswith('Best'), (k2, sub2))
    ctx.close()

    # 6. weekly pearls: finishing the third Daily of the week earns one, and the title shows the week
    ctx, pg, err = page_with(b, save={'v': 1, 'tutorial': True, 'daily': {'2026-11-30': 100, '2026-12-01': 100, '2026-12-03': 100, '2026-12-07': 300, '2026-12-08': 200}}, tz='America/Chicago', clock='2026-12-09T18:00:00Z')
    sub = pg.evaluate("() => document.querySelector('#sub-daily').textContent")
    check('title shows this week\'s Daily progress', sub == '2/3 this week', sub)
    res = pg.evaluate("""() => { const T = __tide; new T.Session('daily').start(); const s = T.App.cur;
        const before = T.Save.pearls(); s.engine.score = 4321; s.dailyEnd();
        const card = document.querySelector('#mcard');
        return { before, after: T.Save.pearls(), trophy: !!T.Save.data.ach.pearl, text: card.textContent, done: card.querySelectorAll('.week .day.done').length }; }""")
    check('third Daily of the week earns a pearl', res['before'] == 1 and res['after'] == 2 and res['trophy'], res)
    check('result card shows the week with three days done', res['done'] == 3 and 'Pearl of the week' in res['text'], res['text'][:160])
    trail = pg.evaluate("() => !!__tide.Save.data.found.trail_seaglass")
    check('first pearl unlocks the Sea Glass trail', trail)
    ctx.close()

    # 7. share text
    ctx, pg, err = page_with(b, save={'v': 1, 'tutorial': True})
    t1 = pg.evaluate("() => __tide.Share.text({ kind: 'daily', score: 12345, chain: 9, cascade: 5, date: '2026-12-07' })")
    t2 = pg.evaluate("() => __tide.Share.text({ kind: 'onemove', puzzle: 17, stars: 2, score: 8000, par: 8420, linked: 9, cascade: 4 })")
    check('Daily share text', t1.startswith('Reefturn Daily Tide, Dec 7') and '12,345 points' in t1, t1)
    check('One Move share text', t2.startswith('Reefturn One Move #17 ★★☆') and 'par 8,420' in t2, t2)
    t3 = pg.evaluate("() => __tide.Share.text({ kind: 'daily', score: 12345, chain: 9, cascade: 5, date: '2026-12-07', grid: '0123401234s0123401234' })")
    lines = t3.split('\n')
    check('Daily share has a grid of five-square rows', lines[2] == '🟦🟩🟨🟧🟥' and '🌊' in lines[4] and len(lines) == 8 and lines[1].startswith('12,345 points'), t3)
    g = pg.evaluate("""() => { const T = __tide; T.Save.data.daily = {}; T.Save.data.dailyGrid = null;
      const s = new T.Session('daily'); s.start(); s.moveLog = '01234'.repeat(4); s.engine.score = 4321; s.stats.chain = 6; s.stats.cascade = 3; s.dailyEnd();
      const card = document.querySelector('#modal'); const r = { saved: T.Save.data.dailyGrid, squares: card.querySelectorAll('.tidegrid i').length };
      document.querySelector('#modal').classList.remove('on'); T.UI.show('title');
      const s2 = new T.Session('daily'); s2.start(); s2.moveLog = '00000'; s2.engine.score = 100; s2.dailyEnd();
      r.kept = T.Save.data.dailyGrid.cells; r.note = card.querySelector('.tidegrid p').textContent; return r; }""")
    check('Daily end keeps the best run as a grid and shows it', g['saved'] and g['saved']['cells'] == '01234' * 4 and g['squares'] == 20 and g['kept'] == '01234' * 4 and g['note'].startswith('Your best run today'), g)
    url = pg.evaluate("() => __tide.Share.url()")
    check('share link points at the website from a local file', url.startswith('https://'), url)
    ctx.close()

    b.close()

bad = [n for n, ok in results if not ok]
print(f'{len(results) - len(bad)}/{len(results)} passed in {ENGINE}')
sys.exit(1 if bad else 0)
