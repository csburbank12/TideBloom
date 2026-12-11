"""Checks for the things that bring a player back each day: the three little tides, spare shells that save a
Daily One Move streak, and the phone apps' opt-in daily reminder (with the notification plugin stood in for).
usage: python3 game/tools/build.py && python3 game/tools/test_habits.py [chromium|webkit|firefox]"""
import json, pathlib, sys
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'dist' / 'index.html').as_uri()
KEY = 'tidebloom.save.v1'
ENGINE = sys.argv[1] if len(sys.argv) > 1 else 'chromium'
results = []
RETURNING = {'v': 1, 'tutorial': True, 'stars': [3, 2, 3, 1], 'best': [9000, 8000, 9000, 7000], 'seen': ['pip', 'lumo', 'fenn', 'nubi', 'inka', 'coro'],
             'tips': {'surge': 1, 'coach_diagonal': 1, 'coach_surge': 1, 'named': 1, 'rare': 1}, 'life': {'gift': '2999-01-01'},
             'settings': {'sfx': False, 'music': False, 'haptics': False}}
# stands in for the phone's notification plugin and records what the game asks of it
NATIVE = """window.__ln = { asked: 0, scheduled: [], cancelled: 0, grant: %s };
window.Capacitor = { isNativePlatform: () => true, Plugins: { LocalNotifications: {
  checkPermissions: async () => ({ display: window.__ln.granted ? 'granted' : 'prompt' }),
  requestPermissions: async () => { window.__ln.asked++; window.__ln.granted = window.__ln.grant; return { display: window.__ln.grant ? 'granted' : 'denied' }; },
  cancel: async o => { window.__ln.cancelled++; window.__ln.scheduled = []; },
  schedule: async o => { window.__ln.scheduled = o.notifications.map(n => ({ id: n.id, title: n.title, body: n.body, at: n.schedule.at.getTime(), exact: n.isExactNotification })); },
} } };"""


def check(name, ok, detail=''):
    results.append((name, bool(ok)))
    print(('ok   ' if ok else 'FAIL ') + name + (f'  ({detail})' if detail and not ok else ''))


def page_with(b, save=None, native=None):
    ctx = b.new_context(viewport={'width': 400, 'height': 860})
    pg = ctx.new_page()
    init = "window.__tideNoCoach = true;"
    if native is not None: init += NATIVE % ('true' if native else 'false')
    if save is not None: init += f"localStorage.setItem({json.dumps(KEY)}, {json.dumps(json.dumps(save))});"
    pg.add_init_script(init)
    errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(URL)
    pg.wait_for_function('() => window.__tide && __tide.Save.data', timeout=15000)
    pg.wait_for_timeout(400)
    return ctx, pg, errors


DAYS = "(n, skip) => { const out = {}, d = new Date(); d.setHours(12); for (let i = 1; i <= n + (skip || 0); i++) { d.setDate(d.getDate() - 1); if (i > (skip || 0)) out[__tide.C.localDateKey(d)] = { s: 500, st: 2, b: 500, n: 1 }; } return out; }"

with sync_playwright() as p:
    b = getattr(p, ENGINE).launch()

    # 1. the three little tides
    ctx, pg, err = page_with(b)
    check('a brand-new player sees no goals yet', pg.evaluate("() => document.querySelector('#btn-tides').classList.contains('hidden')"))
    ctx.close()
    ctx, pg, err = page_with(b, RETURNING)
    chip = pg.evaluate("() => ({ hidden: document.querySelector('#btn-tides').classList.contains('hidden'), n: document.querySelector('#btn-tides b').textContent })")
    check('a returning player sees today’s chip at 0 of 3', not chip['hidden'] and chip['n'] == '0/3', chip)
    q = pg.evaluate("() => { const Q = __tide.Quests.today(); return { rows: Q.g.map(g => g.row), texts: Q.g.map(g => __tide.Quests.text(g, Q)), f: Q.f, again: JSON.stringify(__tide.Quests.today()) === JSON.stringify(Q) }; }")
    check('one play goal, one skill goal and one home goal, the same all day', q['rows'] == ['play', 'skill', 'home'] and all(q['texts']) and q['again'] and q['f'] in RETURNING['seen'], q)
    pg.click('#btn-tides'); pg.wait_for_timeout(300)
    check('the chip opens the three goals', pg.evaluate("() => document.querySelectorAll('#mcard .tide-row').length") == 3)
    pg.click('#mcard .acts .btn'); pg.wait_for_timeout(200)
    check('and Close puts them away', pg.evaluate("() => !document.querySelector('#modal').classList.contains('on')"))
    # real moves count: pin the goals to ones a few moves can finish (the Zen board is random, and about 1 in 14
    # turns has no straight 3-chain, so the search steps diagonally too)
    pg.evaluate("() => { const Q = __tide.Quests.today(); Q.g = [{ row: 'play', i: 4, have: 22 }, { row: 'skill', i: 3, have: 5 }, { row: 'home', i: 2, have: 0 }]; __tide.Save.save(); new __tide.Session('zen').start(); }")
    pg.wait_for_timeout(900)
    before = pg.evaluate("() => ({ pts: __tide.Life.points(), bond: __tide.Life.bond(__tide.Quests.today().f) })")
    for _ in range(3):
        pg.evaluate("""() => { const s = __tide.App.cur, e = s.engine, D = [[1,0],[0,1],[-1,0],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
          for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) { if (!e.canExtend([], r, c)) continue;
            const walk = p => { if (p.length >= 3) return p; const [a, b] = p[p.length - 1]; for (const [dr, dc] of D) if (e.canExtend(p, a + dr, b + dc)) { const q = walk(p.concat([[a + dr, b + dc]])); if (q) return q; } return null; };
            const p = walk([[r, c]]); if (p) { s.onMove(p, 'down'); return; } } }""")
        pg.wait_for_function("() => !__tide.view.locked", timeout=20000); pg.wait_for_timeout(250)
    g = pg.evaluate("() => __tide.Quests.today().g.map(g => g.have)")
    check('swipes in play count toward the goals', g[0] == 25 and g[1] == 5, g)
    check('the chip counts what is done', pg.evaluate("() => document.querySelector('#btn-tides b').textContent") == '2/3')
    pg.evaluate("() => { __tide.App.cur.over = true; __tide.App.cur = null; __tide.UI.show('pool'); }"); pg.wait_for_timeout(700)
    pg.evaluate("() => { const P = __tide.Pool; P.hello(P.creatures[0]); P.hello(P.creatures[1]); }"); pg.wait_for_timeout(300)
    after = pg.evaluate("() => { const Q = __tide.Quests.today(); return { all: Q.all, tides: __tide.Save.data.life.tides, pts: __tide.Life.points(), bond: __tide.Life.bond(Q.f), done: __tide.Quests.count() }; }")
    check('saying hello finishes the third, and all three grow the reef', after['done'] == 3 and after['all'] == 1 and after['tides'] == 1 and after['pts'] >= before['pts'] + 1, (before, after))
    check('each goal draws today’s friend closer', after['bond'] >= before['bond'] + 15 * 2 + 40, (before, after))
    pg.evaluate("() => { const P = __tide.Pool; P.hello(P.creatures[2]); __tide.Quests.bump('moves', 5); }")
    check('finished goals are never paid twice', pg.evaluate("() => __tide.Save.data.life.tides") == 1)
    check('yesterday’s goals are replaced by today’s', pg.evaluate("() => { __tide.Save.data.quests.d = '2000-01-01'; const Q = __tide.Quests.today(); return Q.d === __tide.C.localDateKey() && Q.g.every(g => g.have === 0) && !Q.all; }"))
    check('no script errors with little tides', not err, '; '.join(err))
    ctx.close()

    # 2. spare shells
    ctx, pg, err = page_with(b, RETURNING)
    pg.evaluate(f"() => {{ __tide.Save.data.omd = ({DAYS})(6); __tide.Save.save(); new __tide.Session('onemove', {{ daily: true }}).start(); }}"); pg.wait_for_timeout(900)
    pg.evaluate("() => { const s = __tide.App.cur; s.onMove(s.P.sol.path.map(x => x.slice()), s.P.sol.dir); }")
    pg.wait_for_function("() => document.querySelector('#modal').classList.contains('on')", timeout=20000); pg.wait_for_timeout(300)
    sh = pg.evaluate("() => ({ streak: __tide.Save.omdStreak(), shells: __tide.Shells.have(), line: (document.querySelector('#mcard .shells') || {}).textContent || '' })")
    check('the seventh day in a row earns a spare shell', sh['streak'] == 7 and sh['shells'] == 1, sh)
    ctx.close()
    for name, days, skip, shells, want_streak, want_shells in [
            ('a shell covers one missed day and the streak carries on', 5, 1, 1, 6, 0),
            ('two shells cover two missed days', 4, 2, 2, 6, 0),
            ('with no shell a missed day ends the streak', 5, 1, 0, 0, 0),
            ('one shell cannot cover two missed days, and is kept', 5, 2, 1, 0, 1),
            ('a shell is not spent on a streak of one', 1, 1, 1, 0, 1)]:
        ctx, pg, err = page_with(b, RETURNING)
        r = pg.evaluate(f"() => {{ const S = __tide.Save; S.data.omd = ({DAYS})({days}, {skip}); S.data.omdSaved = {{}}; S.data.shells = {shells}; S.save(); __tide.refreshTitle(); return {{ streak: S.omdStreak(), shells: __tide.Shells.have(), saved: Object.keys(S.data.omdSaved).length }}; }}")
        check(name, r['streak'] == want_streak and r['shells'] == want_shells, r)
        if want_streak:
            again = pg.evaluate("() => { __tide.refreshTitle(); return { shells: __tide.Shells.have(), saved: Object.keys(__tide.Save.data.omdSaved).length }; }")
            check('  and it is only spent once', again['shells'] == want_shells and again['saved'] == skip, again)
        check('  without script errors', not err, '; '.join(err))
        ctx.close()

    # 3. the daily reminder: phone apps only, opt-in
    ctx, pg, err = page_with(b, RETURNING)
    pg.click('#btn-settings'); pg.wait_for_timeout(300)
    check('the website has no reminder switch', pg.evaluate("() => !__tide.Remind.available && ![...document.querySelectorAll('#mcard .toggle span')].some(x => x.textContent === 'Daily reminder')"))
    ctx.close()
    ctx, pg, err = page_with(b, RETURNING, native=True)
    st = pg.evaluate("() => ({ avail: __tide.Remind.available, on: __tide.Remind.on, asked: __ln.asked, n: __ln.scheduled.length })")
    check('in the app it is off until asked for, and nothing is scheduled', st['avail'] and not st['on'] and st['asked'] == 0 and st['n'] == 0, st)
    pg.click('#btn-settings'); pg.wait_for_timeout(300)
    pg.click('#mcard .toggle >> text=Daily reminder'); pg.wait_for_timeout(400)
    r = pg.evaluate("() => { const now = Date.now(); return { on: __tide.Remind.on, asked: __ln.asked, list: __ln.scheduled.map(n => ({ h: new Date(n.at).getHours(), m: new Date(n.at).getMinutes(), future: n.at > now, days: Math.round((n.at - now) / 864e5), exact: n.exact, t: n.title, b: n.body })), hour: new Date().getHours() }; }")
    ok = r['on'] and r['asked'] == 1 and 7 <= len(r['list']) <= 8 and all(n['h'] == 18 and n['m'] == 0 and n['future'] and n['exact'] is False and n['t'] and n['b'] for n in r['list'])
    check('switching it on asks the phone once and sets a week of 6 pm notes', ok, r)
    check('at most one note a day', len({n['days'] for n in r['list']}) == len(r['list']), r['list'])
    # playing today's board drops today's note
    pg.evaluate("() => { document.querySelector('#modal').classList.remove('on'); new __tide.Session('onemove', { daily: true }).start(); }"); pg.wait_for_timeout(900)
    pg.evaluate("() => { const s = __tide.App.cur; s.onMove(s.P.sol.path.map(x => x.slice()), s.P.sol.dir); }")
    pg.wait_for_function("() => document.querySelector('#modal').classList.contains('on')", timeout=20000); pg.wait_for_timeout(400)
    today = pg.evaluate("() => { const d = new Date(); return __ln.scheduled.filter(n => new Date(n.at).toDateString() === d.toDateString()).length; }")
    check('once today’s board is played, today’s note is dropped', today == 0, today)
    pg.evaluate("() => __tide.Remind.set(false)"); pg.wait_for_timeout(300)
    check('switching it off clears every note', pg.evaluate("() => !__tide.Remind.on && __ln.scheduled.length === 0"))
    check('no script errors with reminders', not err, '; '.join(err))
    ctx.close()
    ctx, pg, err = page_with(b, RETURNING, native=False)
    pg.evaluate("() => __tide.Remind.set(true)"); pg.wait_for_timeout(300)
    check('if the phone says no, the switch stays off', pg.evaluate("() => !__tide.Remind.on && __ln.scheduled.length === 0"))
    ctx.close()
    # the first Daily One Move result offers it, once
    ctx, pg, err = page_with(b, RETURNING, native=True)
    pg.evaluate("() => new __tide.Session('onemove', { daily: true }).start()"); pg.wait_for_timeout(900)
    pg.evaluate("() => { const s = __tide.App.cur; s.onMove(s.P.sol.path.map(x => x.slice()), s.P.sol.dir); }")
    pg.wait_for_function("() => !!document.querySelector('#mcard .remind-ask')", timeout=20000); pg.wait_for_timeout(300)
    pg.click('#mcard .remind-ask'); pg.wait_for_timeout(500)
    check('the first daily result offers the reminder, and one tap turns it on', pg.evaluate("() => __tide.Remind.on && __ln.scheduled.length >= 6 && !document.querySelector('#mcard .remind-ask')"))
    check('no script errors with the offer', not err, '; '.join(err))
    ctx.close()

    # 4. two devices
    ctx, pg, err = page_with(b, RETURNING)
    m = pg.evaluate("""() => { const g = (a, b2, c) => [{ row: 'play', i: 0, have: a }, { row: 'skill', i: 0, have: b2 }, { row: 'home', i: 0, have: c }];
      return __tide.mergeProgress({ v: 1, shells: 1, omdSaved: { '2026-12-01': 1 }, quests: { d: '2026-12-09', f: 'pip', g: g(10, 2, 0), all: 0 }, life: { tides: 3 } },
                                  { v: 1, shells: 2, omdSaved: { '2026-12-05': 1 }, quests: { d: '2026-12-09', f: 'pip', g: g(4, 1, 1), all: 0 }, life: { tides: 5 } }); }""")
    check('shells, covered days and today’s goals merge across devices', m['shells'] == 2 and len(m['omdSaved']) == 2 and [g['have'] for g in m['quests']['g']] == [10, 2, 1] and m['life']['tides'] == 5, m)
    ctx.close()
    b.close()

passed = sum(1 for _, ok in results if ok)
print(f'\n{passed}/{len(results)} passed in {ENGINE}')
sys.exit(0 if passed == len(results) else 1)
