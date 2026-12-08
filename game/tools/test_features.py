"""Checks for challenges, the Weekly Twist, the tide pool, best-move replays and clips, big-move moments and level mastery.
usage: python3 game/tools/build.py && python3 game/tools/test_features.py [chromium|webkit|firefox]"""
import json, pathlib, sys
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'dist' / 'index.html').as_uri()
KEY = 'tidebloom.save.v1'
ENGINE = sys.argv[1] if len(sys.argv) > 1 else 'chromium'
results = []
RETURNING = {'v': 1, 'tutorial': True, 'stars': [3, 2, 3, 1], 'best': [9000, 8000, 9000, 7000], 'tips': {'surge': 1, 'coach_diagonal': 1, 'coach_surge': 1},
             'settings': {'sfx': False, 'music': False, 'haptics': False}}


def check(name, ok, detail=''):
    results.append((name, bool(ok)))
    print(('ok   ' if ok else 'FAIL ') + name + (f'  ({detail})' if detail and not ok else ''))


def page_with(b, save=None, hash_=''):
    ctx = b.new_context(viewport={'width': 400, 'height': 860})
    pg = ctx.new_page()
    init = "window.__tideNoCoach = true;"
    if save is not None:
        init += f"localStorage.setItem({json.dumps(KEY)}, {json.dumps(json.dumps(save))});"
    pg.add_init_script(init)
    errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(URL + hash_)
    pg.wait_for_function('() => window.__tide && __tide.Save.data', timeout=15000)
    pg.wait_for_timeout(300)
    return ctx, pg, errors


# finds a legal swipe whose steps are all side by side (so its tide direction is unambiguous); optional minimum cascades
FIND = """(want) => {
  const e = __tide.App.cur.engine, D = [[1,0],[0,1],[-1,0],[0,-1]];
  let found = null;
  const dirOf = (a, b) => b[0] > a[0] ? 'down' : b[0] < a[0] ? 'up' : b[1] > a[1] ? 'right' : 'left';
  const walk = p => {
    if (found) return;
    if (p.length >= 3) {
      if (!want) { found = { path: p.map(x => x.slice()), dir: dirOf(p[p.length - 2], p[p.length - 1]) }; return; }
      const dir = dirOf(p[p.length - 2], p[p.length - 1]), pv = e.preview(p, dir);
      if (pv && pv.cascades >= want) { found = { path: p.map(x => x.slice()), dir, cascades: pv.cascades }; return; }
      if (p.length >= 5) return;
    }
    const [r, c] = p[p.length - 1];
    for (const [dr, dc] of D) if (e.canExtend(p, r + dr, c + dc)) { p.push([r + dr, c + dc]); walk(p); p.pop(); if (found) return; }
  };
  for (let r = 0; r < 7 && !found; r++) for (let c = 0; c < 7 && !found; c++) if (e.canExtend([], r, c)) walk([[r, c]]);
  return found;
}"""


def drag(pg, path):
    g = pg.evaluate("() => { const v = __tide.view, r = v.cv.getBoundingClientRect(); return { x: r.left, y: r.top, M: v.M, T: v.T }; }")
    pts = [(g['x'] + g['M'] + (c + .5) * g['T'], g['y'] + g['M'] + (r + .5) * g['T']) for r, c in path]
    pg.mouse.move(*pts[0]); pg.mouse.down()
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        for k in range(1, 5):
            pg.mouse.move(x0 + (x1 - x0) * k / 4, y0 + (y1 - y0) * k / 4); pg.wait_for_timeout(12)
    # lean past the last Bloomling the way the swipe ends, so the tide is aimed clearly
    (xa, ya), (xb, yb) = pts[-2], pts[-1]
    pg.mouse.move(xb + (xb - xa) * 0.7, yb + (yb - ya) * 0.7); pg.wait_for_timeout(40)
    pg.mouse.up()


def settle(pg):
    pg.wait_for_function("() => !__tide.view.locked", timeout=20000)
    pg.wait_for_timeout(150)


with sync_playwright() as p:
    b = getattr(p, ENGINE).launch()

    # 1. the title: six ways to play for a returning player
    ctx, pg, err = page_with(b, RETURNING)
    t = pg.evaluate("""() => ({ tiles: [...document.querySelectorAll('.modes .mode')].map(x => x.id), weekly: document.querySelector('#sub-weekly').textContent,
      pool: document.querySelector('#sub-pool').textContent, twist: __tide.C.weeklyConfig(__tide.C.weekKey(__tide.C.localDateKey())).twist.name })""")
    check('title shows Daily, Weekly, Endless, One Move, Zen and Tide Pool', t['tiles'] == ['btn-daily', 'btn-weekly', 'btn-endless', 'btn-onemove', 'btn-zen', 'btn-pool'], t['tiles'])
    check('Weekly tile names this week\'s twist', t['weekly'] == t['twist'], t)
    check('Tide Pool tile counts friends', t['pool'] == '4 friends', t['pool'])
    fit = pg.evaluate("() => { const a = document.querySelector('.t-actions').getBoundingClientRect(); return a.bottom <= innerHeight + 1; }")
    check('title fits a 400x860 screen', fit)
    check('no script errors on the title', not err, '; '.join(err))
    ctx.close()

    # 2. Weekly Twist: the board, the contrary tide, double cascades, the end card
    ctx, pg, err = page_with(b, RETURNING)
    w = pg.evaluate("""() => { const T = __tide; const s = new T.Session('weekly', { week: '2026-12-07' }); s.start();
      return { title: s.title(), twist: s.twist.key, contrary: T.view.contrary, moves: s.engine.movesLeft, tip: document.querySelector('#tip').textContent }; }""")
    check('Weekly Twist starts on its board', w['title'] == 'Weekly Twist: Contrary Current' and w['moves'] == 25, w)
    check('Contrary Current turns the board around', w['twist'] == 'contrary' and w['contrary'] is True and 'against' in w['tip'], w)
    check('an aim made on a contrary board points the other way', pg.evaluate("() => { const v = __tide.view; v.setAim('up'); const a = v.aim; v.setAim(null); return a; }") == 'down')
    pg.wait_for_timeout(2600)
    mv = pg.evaluate(FIND, 0)
    drag(pg, mv['path']); settle(pg)
    want = {'up': 'down', 'down': 'up', 'left': 'right', 'right': 'left'}[mv['dir']]
    got = pg.evaluate("() => __tide.App.cur.engine.gravity")
    check('a real swipe on a contrary board sends the tide backwards', got == want, f"swiped {mv['dir']}, tide {got}")
    sp = pg.evaluate("""() => { const C = __tide.C, cfg = C.weeklyConfig('2026-12-14');
      for (let s = 0; s < 40; s++) {
        const a = C.weeklyEngine(Object.assign({}, cfg, { seed: cfg.seed + s })), plain = a.clone(); plain.cascadeBoost = 1;
        for (const g of a.groups()) { if (g.cells.length < 3) continue; const path = g.cells.slice(0, 3);
          if (!a.validatePath(path)) continue;
          for (const dir of ['down', 'up', 'left', 'right']) { const pv = a.preview(path, dir); if (pv && pv.cascades >= 1) {
            const x = a.clone(), y = plain.clone(); return { boost: cfg.opts.cascadeBoost, twist: cfg.twist.key, boosted: x.play(path, dir).gained, normal: y.play(path, dir).gained }; } } }
      } return null; }""")
    check('Spring Tide scores cascades double', sp and sp['twist'] == 'spring' and sp['boosted'] > sp['normal'], sp)
    end = pg.evaluate("""() => { const T = __tide, s = T.App.cur; s.engine.score = 6543; s.engine.movesLeft = 0; s.weeklyEnd();
      const card = document.querySelector('#mcard'); return { best: T.Save.data.weekly['2026-12-07'], trophy: !!T.Save.data.ach.weekly,
      text: card.textContent, buttons: [...card.querySelectorAll('.btn')].map(x => x.textContent) }; }""")
    check('Weekly Twist keeps the week\'s best and earns Twister', end['best'] == 6543 and end['trophy'], end)
    check('Weekly results offer a challenge', 'Challenge a friend' in end['buttons'] and 'Try again' in end['buttons'], end['buttons'])
    check('no script errors in the Weekly Twist', not err, '; '.join(err))
    ctx.close()

    # 3. challenge links: encoding, checking, opening, playing and the result
    ctx, pg, err = page_with(b, RETURNING)
    c = pg.evaluate("""() => { const Ch = __tide.Challenge;
      const one = { v: 1, m: 'l', i: 4, p: 12345, n: 'Chris' }, link = Ch.link(one), back = Ch.decode(link.split('#c=')[1]);
      const bad = [Ch.decode('nope'), Ch.decode(Ch.encode({ v: 2, m: 'l', i: 1, p: 5 })), Ch.decode(Ch.encode({ v: 1, m: 'l', i: 99, p: 5 })),
        Ch.decode(Ch.encode({ v: 1, m: 'd', d: 'x', p: 5 })), Ch.decode(Ch.encode({ v: 1, m: 'e', s: -1, p: 5 })), Ch.decode(Ch.encode({ v: 1, m: 'l', i: 1, p: 1e9 }))];
      const odd = Ch.decode(Ch.encode({ v: 1, m: 'w', w: '2026-12-09', p: 10, n: '<img src=x onerror=alert(1)>Owen and a very long name' }));
      return { link, back, bad, odd }; }""")
    check('a challenge link opens the game page with the board in it', '/play/#c=' in c['link'], c['link'])
    check('a challenge survives the round trip', c['back'] == {'v': 1, 'm': 'l', 'p': 12345, 'n': 'Chris', 'i': 4}, c['back'])
    check('broken or out-of-range challenges are ignored', all(x is None for x in c['bad']), c['bad'])
    check('names are cleaned and weeks snap to Monday', c['odd'] and c['odd']['w'] == '2026-12-07' and '<' not in c['odd']['n'] and len(c['odd']['n']) <= 16, c['odd'])
    ctx.close()

    code = 'eyJ2IjoxLCJtIjoibCIsImkiOjIwLCJwIjoxMjM0NSwibiI6IkNocmlzIn0'
    ctx, pg, err = page_with(b, RETURNING, '#c=' + code)
    pg.wait_for_timeout(700)
    intro = pg.evaluate("() => ({ open: document.querySelector('#modal').classList.contains('on'), text: document.querySelector('#mcard').textContent, hash: location.hash })")
    check('opening a challenge link shows who and what to beat', intro['open'] and 'Chris challenges you' in intro['text'] and '12,345' in intro['text'] and 'Level 21' in intro['text'], intro['text'][:200])
    check('the link is cleared from the address after opening', intro['hash'] == '', intro['hash'])
    pg.click('text=Take the challenge'); pg.wait_for_timeout(600)
    s = pg.evaluate("() => { const s = __tide.App.cur; return { mode: s.mode, level: s.level.index, ch: !!s.opt.challenge, banks: s.banks, tip: document.querySelector('#tip').textContent, info: s.infoText() }; }")
    check('taking the challenge opens the same level', s['mode'] == 'adventure' and s['level'] == 20 and s['ch'], s)
    check('the HUD shows the score to beat', 'Beat Chris' in s['tip'] and '12,345' in s['tip'], s['tip'])
    check('a level beyond your progress is played without banking stars', s['banks'] is False, s)
    pg.wait_for_timeout(1500)
    r = pg.evaluate("""() => { const T = __tide, s = T.App.cur; s.engine.goals.forEach(g => g.have = g.n); s.engine.movesLeft = 0; s.engine.score = 15000; s.win(); return true; }""")
    pg.wait_for_function("() => document.querySelector('#modal').classList.contains('on')", timeout=15000)
    res = pg.evaluate("""() => ({ text: document.querySelector('#mcard').textContent, buttons: [...document.querySelectorAll('#mcard .btn')].map(x => x.textContent),
      stars: __tide.Save.data.stars[20], duel: !!__tide.Save.data.ach.duel, duels: __tide.Save.data.duels }) """)
    check('beating the score says so', 'You beat Chris!' in res['text'] and 'by 2,655 points' in res['text'], res['text'][:240])
    check('beating a friend earns Friendly Rivalry', res['duel'] and res['duels'] == 1, res)
    check('the locked level stays locked', res['stars'] is None, res['stars'])
    check('the result offers a challenge back', 'Challenge back' in res['buttons'] and 'Try again' in res['buttons'], res['buttons'])
    check('no script errors in a level challenge', not err, '; '.join(err))
    ctx.close()

    # a brand-new player: the lesson first, then straight into the challenge
    ctx, pg, err = page_with(b, None, '#c=' + code)
    pg.wait_for_timeout(700)
    check('a new player is told the lesson comes first', 'lesson comes first' in pg.evaluate("() => document.querySelector('#mcard').textContent"))
    pg.click('text=Take the challenge'); pg.wait_for_timeout(500)
    tut = pg.evaluate("() => __tide.App.cur && __tide.App.cur.mode")
    pg.evaluate("() => __tide.App.cur.finish(true)"); pg.wait_for_timeout(400)
    after = pg.evaluate("() => { const s = __tide.App.cur; return { mode: s.mode, ch: !!(s.opt && s.opt.challenge), level: s.level && s.level.index }; }")
    check('after the lesson the challenge starts', tut == 'tutorial' and after['mode'] == 'adventure' and after['ch'] and after['level'] == 20, (tut, after))
    check('no script errors for a new player with a challenge', not err, '; '.join(err))
    ctx.close()

    # an earlier day's Daily Tide and a seeded Endless dive
    ctx, pg, err = page_with(b, RETURNING)
    d = pg.evaluate("""() => { const T = __tide, c = { v: 1, m: 'd', d: '2026-11-30', p: 5000, n: 'Owen' };
      T.Challenge.start(c); const s = T.App.cur; const title = s.title(); s.engine.score = 4000; s.engine.movesLeft = 0; s.dailyEnd();
      const card = document.querySelector('#mcard').textContent; T.UI.show('title');
      const e1 = new T.Session('endless', { seed: 777, challenge: { v: 1, m: 'e', s: 777, p: 1, n: '' } }); e1.start(); const a = JSON.stringify(e1.engine.snapshot());
      const e2 = new T.Session('endless', { seed: 777, challenge: { v: 1, m: 'e', s: 777, p: 1, n: '' } }); e2.start(); const bb = JSON.stringify(e2.engine.snapshot());
      return { title, recorded: '2026-11-30' in T.Save.data.daily, card, same: a === bb, link: T.Challenge.of(e2, 100).s }; }""")
    check('an earlier Daily Tide plays its own board', d['title'] == 'Daily Tide for Nov 30', d['title'])
    check('an earlier day never counts toward this week', d['recorded'] is False)
    check('losing to a friend says by how much', 'Owen wins this one' in d['card'] and '1,000 more points' in d['card'], d['card'][:200])
    check('a challenged Endless dive starts on the same sea', d['same'] and d['link'] == 777, d)
    check('no script errors in dated and seeded challenges', not err, '; '.join(err))
    ctx.close()

    # 4. best move, replay and clip
    ctx, pg, err = page_with(b, RETURNING)
    pg.evaluate("() => { const T = __tide; const s = new T.Session('weekly', { week: '2026-12-21' }); s.start(); }")   # Three of a Kind: deep chains
    pg.wait_for_timeout(2600)
    mv = pg.evaluate(FIND, 2)
    check('a two-wave move exists on a three-kind board', mv is not None)
    drag(pg, mv['path']); settle(pg)
    bm = pg.evaluate("() => { const b = __tide.App.cur.bestMove; return b && { c: b.cascades, g: b.gained, path: b.path.length }; }")
    check('the best move of the game is kept', bm and bm['c'] >= 2 and bm['path'] == len(mv['path']), bm)
    pg.evaluate("() => { const s = __tide.App.cur; s.engine.movesLeft = 0; s.weeklyEnd(); }"); pg.wait_for_timeout(300)
    row = pg.evaluate("() => { const r = document.querySelector('#mcard .bestmove'); return r && r.textContent; }")
    check('results show the best move with Watch', row and 'Best move: ×' in row and 'Watch' in row, row)
    final = pg.evaluate("() => __tide.App.cur.engine.score")
    pg.click('#mcard .bestmove >> text=Watch'); pg.wait_for_timeout(300)
    mid = pg.evaluate("() => ({ on: __tide.Replay.on, tag: !document.querySelector('#replay-tag').classList.contains('hidden'), modal: document.querySelector('#modal').classList.contains('on') })")
    check('Watch replays the move on the board', mid['on'] and mid['tag'] and not mid['modal'], mid)
    pg.wait_for_function("() => !__tide.Replay.on", timeout=30000); pg.wait_for_timeout(300)
    back = pg.evaluate("() => ({ modal: document.querySelector('#modal').classList.contains('on'), same: __tide.view.engine === __tide.App.cur.engine, tag: document.querySelector('#replay-tag').classList.contains('hidden') })")
    check('after the replay the results come back and the board is restored', back['modal'] and back['same'] and back['tag'], back)
    clip = pg.evaluate("() => __tide.Clip.supported()")
    if clip:
        pg.click('#mcard .bestmove >> text=Make a clip')
        pg.wait_for_function("() => document.querySelector('#mcard video.clip')", timeout=40000)
        v = pg.evaluate("() => { const v = document.querySelector('#mcard video.clip'), a = [...document.querySelectorAll('#mcard a.btn')].find(x => x.textContent === 'Save clip'); return { src: v.src.slice(0, 5), save: !!a, name: a && a.download }; }")
        check('Make a clip records the replay into a video', v['src'] == 'blob:' and v['save'] and v['name'].startswith('reefturn-best-move.'), v)
        pg.click('#mcard >> text=Done'); pg.wait_for_timeout(300)
        check('Done returns to the results', pg.evaluate("() => !!document.querySelector('#mcard .bestmove')"))
    else:
        print('     (this engine can\'t record clips; the button is hidden)')
        check('Make a clip is hidden where clips can\'t be made', pg.evaluate("() => ![...document.querySelectorAll('#mcard .btn')].some(x => x.textContent === 'Make a clip')"))
    check('no script errors in replays and clips', not err, '; '.join(err))
    ctx.close()

    # 5. big moments: a five-wave chain slows the board and sweeps a paper wave
    ctx, pg, err = page_with(b, RETURNING)
    big = None
    for wk in ['2026-12-21', '2027-02-01', '2027-03-15']:
        pg.evaluate(f"() => {{ const T = __tide; const s = new T.Session('weekly', {{ week: '{wk}' }}); s.start(); }}")
        pg.wait_for_timeout(2200)
        big = pg.evaluate(FIND, 4)
        if big: break
    if big:
        drag(pg, big['path'])
        pg.wait_for_function("() => __tide.view.tidal", timeout=15000)
        slow = pg.evaluate("() => ({ speed: __tide.view.speed, sweep: document.querySelector('#tidal').classList.contains('go'), ann: document.querySelector('#announce').textContent })")
        check('a five-wave chain reaction slows down and sweeps a wave', slow['speed'] <= 0.5 and slow['sweep'], slow)
        settle(pg)
        check('the board speeds back up after it', pg.evaluate("() => __tide.view.speed") == 1)
    else:
        print('     (no five-wave move found on these boards; checking the hook directly)')
        pg.evaluate("() => __tide.view.cb.onTidal(5)")
        check('the Tidal Wave sweep runs', pg.evaluate("() => document.querySelector('#tidal').classList.contains('go')"))
    pg.evaluate("() => { __tide.Sound.unlock(); for (let m = 2; m <= 8; m++) __tide.Sound.swell(m); }")
    check('the music swell plays for every depth without errors', not err, '; '.join(err))
    ctx.close()

    # 6. the tide pool
    pool_save = dict(RETURNING, seen=['pip', 'lumo', 'fenn', 'nubi', 'inka', 'coro'], ach={'w0': 1})
    ctx, pg, err = page_with(b, pool_save)
    pg.click('#btn-pool'); pg.wait_for_timeout(600)
    pl = pg.evaluate("() => ({ cur: __tide.UI.cur, n: __tide.Pool.creatures.length, guardians: __tide.Pool.creatures.filter(c => c.crown).length, decos: [...document.querySelectorAll('#decos .deco')].map(x => x.dataset.id) })")
    check('the pool holds every friend met plus restored guardians', pl['cur'] == 'pool' and pl['n'] == 7 and pl['guardians'] == 1, pl)
    check('a new pool starts with coral and a shell', sorted(pl['decos']) == ['coral', 'shell'], pl['decos'])
    box = pg.evaluate("() => { const r = document.querySelector('#pool').getBoundingClientRect(), c = __tide.Pool.creatures[0]; __tide.Pool.creatures.forEach(x => x.sp = 0); return { x: r.left + c.x * r.width, y: r.top + c.y * r.height }; }")
    pg.mouse.click(box['x'], box['y']); pg.wait_for_timeout(150)
    check('tapping a friend makes it hop and say something', pg.evaluate("() => performance.now() - __tide.Pool.creatures[0].hop < 1000 && !!document.querySelector('.pool-say') && document.querySelector('.pool-say b').textContent === __tide.Pool.creatures[0].spec.name"))
    pg.click('#btn-decorate'); pg.wait_for_timeout(200)
    tray = pg.evaluate("() => [...document.querySelectorAll('#tray .item')].map(x => ({ t: x.textContent, locked: x.classList.contains('locked'), on: x.classList.contains('on') }))")
    check('Decorate opens a tray of every decoration', len(tray) == pg.evaluate("() => __tide.DECOR.length") and tray[0]['on'], tray[:3])
    check('decorations not yet earned say how to earn them', any(t['locked'] and 'Collect 40 stars' in t['t'] for t in tray))
    pg.click('#tray .item:has-text("Sandcastle")'); pg.wait_for_timeout(200)
    check('an earned decoration goes into the pool', pg.evaluate("() => !!__tide.Save.data.pool.d.castle && !!document.querySelector('.deco[data-id=castle]')"))
    before = pg.evaluate("() => __tide.Save.data.pool.d.castle.slice()")
    bb = pg.evaluate("() => { const r = document.querySelector('.deco[data-id=castle]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }")
    pg.mouse.move(bb['x'], bb['y']); pg.mouse.down(); pg.mouse.move(bb['x'] - 60, bb['y'] - 40, steps=6); pg.mouse.up(); pg.wait_for_timeout(150)
    after = pg.evaluate("() => __tide.Save.data.pool.d.castle")
    check('decorations can be dragged and stay where they are put', after[0] < before[0] and after[1] < before[1], (before, after))
    pg.click('#btn-decorate'); pg.wait_for_timeout(150)
    check('Done closes the tray', pg.evaluate("() => document.querySelector('#tray').classList.contains('hidden')"))
    pg.evaluate("() => __tide.UI.show('title')"); pg.wait_for_timeout(200)
    for _ in range(3):
        pg.click('.wordmark'); pg.wait_for_timeout(120)
    check('the hidden note unlocks the heart stone', pg.evaluate("() => !!__tide.Save.data.tips.love"))
    check('no script errors in the tide pool', not err, '; '.join(err))
    ctx.close()

    ctx, pg, err = page_with(b, dict(RETURNING, stars=[3] * 4, pool={'d': {}, 'k': ['coral', 'shell'], 'placed': 1}))
    pg.evaluate("() => { __tide.Save.data.stars = [3, 3, 3, 3]; __tide.refreshTitle(); }"); pg.wait_for_timeout(300)
    check('a newly earned decoration is announced once', pg.evaluate("() => [...document.querySelectorAll('.toast')].some(t => t.textContent.includes('Kelp forest'))"))
    ctx.close()

    # 7. mastery
    ctx, pg, err = page_with(b, dict(RETURNING, mastery=[1, 0, 1, 1, 1, 1, 1, 1, 1, 1]))
    m = pg.evaluate("""() => { const T = __tide; const s = new T.Session('adventure', { index: 1 }); s.start();
      const chip = document.querySelector('#banner .mastery-chip'); return { goal: T.C.masteryFor(s.level), chip: chip && chip.textContent }; }""")
    check('the level intro shows its mastery goal', m['chip'] == 'Mastery: Link 6 in one swipe', m)
    pg.wait_for_timeout(1500)
    pg.evaluate("() => { const s = __tide.App.cur; s.stats.chain = 7; s.engine.goals.forEach(g => g.have = g.n); s.engine.movesLeft = 0; s.engine.score = 9999; s.win(); }")
    pg.wait_for_function("() => document.querySelector('#modal').classList.contains('on')", timeout=15000)
    mm = pg.evaluate("() => ({ saved: __tide.Save.data.mastery[1], card: document.querySelector('#mcard').textContent, trophy: !!__tide.Save.data.ach.master10, count: __tide.Save.masteryCount() })")
    check('meeting the goal earns the mastery', mm['saved'] == 1 and 'Mastery earned: Link 6 in one swipe' in mm['card'], mm['card'][:200])
    check('ten masteries earn Reef Master', mm['trophy'] and mm['count'] == 10, mm)
    pg.evaluate("() => { document.querySelector('#modal').classList.remove('on'); __tide.UI.show('map'); }"); pg.wait_for_timeout(400)
    check('mastered levels wear a shell on the map', pg.evaluate("() => { const n = [...document.querySelectorAll('.node')]; return n[1].classList.contains('mastered') && !n[3].classList.contains('mastered') === false && n[1].getAttribute('aria-label').includes('mastered'); }"))
    mg = pg.evaluate("() => __tide.mergeProgress({ mastery: [1, 0, 1], weekly: { a: 5 }, duels: 1 }, { mastery: [0, 1], weekly: { a: 9, b: 2 }, duels: 3, name: 'Sam' })")
    check('mastery, weekly bests and duels merge across devices', mg['mastery'] == [1, 1, 1] and mg['weekly'] == {'a': 9, 'b': 2} and mg['duels'] == 3 and mg['name'] == 'Sam', mg)
    pg.evaluate("() => { __tide.UI.show('title'); }"); pg.click('#btn-settings'); pg.wait_for_timeout(300)
    pg.fill('#mcard .name-in', 'Chris <B>!!'); pg.press('#mcard .name-in', 'Tab'); pg.wait_for_timeout(100)
    check('the challenge name is set in Settings and cleaned', pg.evaluate("() => __tide.Save.data.name") == 'Chris B', pg.evaluate("() => __tide.Save.data.name"))
    check('no script errors with mastery and settings', not err, '; '.join(err))
    ctx.close()

    b.close()

bad = [n for n, ok in results if not ok]
print(f"\n{len(results) - len(bad)}/{len(results)} passed in {ENGINE}")
sys.exit(1 if bad else 0)
