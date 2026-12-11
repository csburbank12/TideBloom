"""Checks for the Daily One Move, Bloomling friendships and rare looks, the tide pool's reef, the spectacle of big
chain reactions (and its reduced-motion version), seasons, seas, trails and saves that merge it all.
usage: python3 game/tools/build.py && python3 game/tools/test_reef.py [chromium|webkit|firefox]"""
import json, pathlib, sys, base64
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'dist' / 'index.html').as_uri()
KEY = 'tidebloom.save.v1'
ENGINE = sys.argv[1] if len(sys.argv) > 1 else 'chromium'
results = []
SEEN = ['pip', 'lumo', 'fenn', 'nubi', 'inka', 'coro']
RETURNING = {'v': 1, 'tutorial': True, 'stars': [3, 2, 3, 1], 'best': [9000, 8000, 9000, 7000], 'seen': SEEN,
             'tips': {'surge': 1, 'coach_diagonal': 1, 'coach_surge': 1, 'named': 1, 'rare': 1},
             'settings': {'sfx': False, 'music': False, 'haptics': False}}


def check(name, ok, detail=''):
    results.append((name, bool(ok)))
    print(('ok   ' if ok else 'FAIL ') + name + (f'  ({detail})' if detail and not ok else ''))


def page_with(b, save=None, hash_='', reduced=False):
    ctx = b.new_context(viewport={'width': 400, 'height': 860}, reduced_motion='reduce' if reduced else 'no-preference')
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


def drag(pg, path):
    g = pg.evaluate("() => { const v = __tide.view, r = v.cv.getBoundingClientRect(); return { x: r.left, y: r.top, M: v.M, T: v.T }; }")
    pts = [(g['x'] + g['M'] + (c + .5) * g['T'], g['y'] + g['M'] + (r + .5) * g['T']) for r, c in path]
    pg.mouse.move(*pts[0]); pg.mouse.down()
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        for k in range(1, 5):
            pg.mouse.move(x0 + (x1 - x0) * k / 4, y0 + (y1 - y0) * k / 4); pg.wait_for_timeout(12)
    (xa, ya), (xb, yb) = pts[-2], pts[-1]
    pg.mouse.move(xb + (xb - xa) * 0.7, yb + (yb - ya) * 0.7); pg.wait_for_timeout(40)
    pg.mouse.up()


def modal_open(pg):
    pg.wait_for_function("() => document.querySelector('#modal').classList.contains('on')", timeout=20000)
    pg.wait_for_timeout(250)


FIND3 = """() => {
  const e = __tide.App.cur.engine, D = [[1,0],[0,1],[-1,0],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];   // corners link too, so a random board always has a move
  const dirOf = (a, b) => b[0] > a[0] ? 'down' : b[0] < a[0] ? 'up' : b[1] > a[1] ? 'right' : 'left';
  for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
    if (!e.canExtend([], r, c)) continue;
    const walk = p => { if (p.length >= 3) return p; const [a, b] = p[p.length - 1]; for (const [dr, dc] of D) if (e.canExtend(p, a + dr, b + dc)) { const q = walk(p.concat([[a + dr, b + dc]])); if (q) return q; } return null; };
    const p = walk([[r, c]]); if (p) return { path: p, dir: dirOf(p[1], p[2]) };
  }
  return null;
}"""

with sync_playwright() as p:
    b = getattr(p, ENGINE).launch()

    # 1. the Daily One Move: today's board, one official swipe, practice after, the streak and a challenge link
    ctx, pg, err = page_with(b, RETURNING)
    t = pg.evaluate("() => ({ sub: document.querySelector('#sub-onemove').textContent, fresh: document.querySelector('#btn-onemove').classList.contains('fresh') })")
    check('the One Move tile says a new board is waiting', t['sub'] == 'New today' and t['fresh'], t)
    pg.click('#btn-onemove'); pg.wait_for_timeout(500)
    card = pg.evaluate("() => ({ has: !!document.querySelector('.pz-daily'), kicker: (document.querySelector('.pzd-kicker') || {}).textContent, board: !!document.querySelector('.pzd-board') })")
    check('the puzzle page leads with today’s board', card['has'] and card['kicker'].startswith('Daily One Move #') and card['board'], card)
    same = pg.evaluate("() => { const C = __tide.C, k = C.localDateKey(), a = C.dailyOneMove(k); return JSON.stringify([a.layout, a.par, a.stars, a.sol]) === JSON.stringify((() => { const b = C.omdTry(k, a.k); return [b.layout, b.par, b.stars, b.sol]; })()); }")
    check('today’s board is the same however it is built', same)
    pg.click('text=Play today’s board'); pg.wait_for_timeout(900)
    s = pg.evaluate("() => ({ mode: __tide.App.cur.mode, daily: !!__tide.App.cur.opt.daily, official: !!__tide.App.cur.official, title: document.querySelector('#hud-title').textContent })")
    check('the first try of the day is the one that counts', s['mode'] == 'onemove' and s['daily'] and s['official'] and s['title'].startswith('Daily One Move #'), s)
    pg.evaluate("() => { const s = __tide.App.cur; s.onMove(s.P.sol.path.map(x => x.slice()), s.P.sol.dir); }")
    modal_open(pg)
    r1 = pg.evaluate("() => { const k = __tide.C.localDateKey(); return { rec: __tide.Save.data.omd[k], par: __tide.C.dailyOneMove(k).par, tag: (document.querySelector('.omd-tag') || {}).textContent, streak: __tide.Save.omdStreak(), ach: !!__tide.Save.data.ach.omd && !!__tide.Save.data.ach.omd_par } }")
    check('the best swipe scores par, three stars and the day’s score', r1['rec']['s'] == r1['par'] and r1['rec']['st'] == 3 and r1['tag'] == 'Today’s score', r1)
    check('playing today starts a streak and earns its trophies', r1['streak'] == 1 and r1['ach'], r1)
    pg.click('#mcard >> text=Practice'); pg.wait_for_timeout(900)
    s2 = pg.evaluate("() => ({ official: !!__tide.App.cur.official, tip: document.querySelector('#tip').textContent })")
    check('a second try is practice', not s2['official'] and 'Practice' in s2['tip'], s2)
    mv = pg.evaluate(FIND3)
    pg.evaluate(f"() => __tide.App.cur.onMove({json.dumps(mv['path'])}, '{mv['dir']}')")
    modal_open(pg)
    r2 = pg.evaluate("() => { const k = __tide.C.localDateKey(); return { rec: __tide.Save.data.omd[k], par: __tide.C.dailyOneMove(k).par, tag: document.querySelector('.omd-tag').textContent } }")
    check('practice never changes the day’s score', r2['rec']['s'] == r2['par'] and r2['rec']['n'] == 2 and r2['tag'].startswith('Practice'), r2)
    text = pg.evaluate("() => { const k = __tide.C.localDateKey(), P = __tide.C.dailyOneMove(k); return __tide.Share.text({ kind: 'omdaily', number: P.number, stars: 3, score: P.par, pct: 100, par: P.par }); }")
    lines = text.split('\n')
    check('the share text is a spoiler-free card with a five-square bar', lines[0].startswith('Reefturn Daily One Move #') and lines[2].startswith('🟩🟩🟩🟩🟩') and '%' in lines[1] and 'path' not in text, lines)
    link = pg.evaluate("() => { const s = __tide.App.cur; return __tide.Challenge.link(__tide.Challenge.of(s, 1234)); }")
    code = link.split('#c=')[1]
    dec = json.loads(base64.urlsafe_b64decode(code + '=' * (-len(code) % 4)).decode())
    check('a shared result is a challenge on the same day’s board', dec['m'] == 'o' and dec['p'] == 1234 and dec['d'] == pg.evaluate("() => __tide.C.localDateKey()"), dec)
    pg.click('#mcard >> text=All puzzles'); pg.wait_for_timeout(400)
    played = pg.evaluate("() => ({ res: !!document.querySelector('.pzd-res'), share: [...document.querySelectorAll('.pz-daily .btn')].map(b => b.textContent) })")
    check('the day’s card shows the score and how to share it', played['res'] and 'Share and challenge' in played['share'] and 'See the best tide' in played['share'], played)
    pg.evaluate("() => __tide.UI.show('title')"); pg.wait_for_timeout(200)
    check('the tile says today is played', pg.evaluate("() => document.querySelector('#sub-onemove').textContent") == 'Played today')
    check('no script errors in the Daily One Move', not err, '; '.join(err))
    ctx.close()

    # 2. a friend's link: their score to beat on their day's board; an earlier day is played for fun
    cdec = {'v': 1, 'm': 'o', 'd': '2026-12-07', 'p': 900, 'n': 'Sam'}
    enc = base64.urlsafe_b64encode(json.dumps(cdec).encode()).decode().rstrip('=')
    ctx, pg, err = page_with(b, RETURNING, '#c=' + enc)
    pg.wait_for_timeout(700)
    intro = pg.evaluate("() => document.querySelector('#mcard').textContent")
    check('a Daily One Move challenge names the friend, the score and the board', 'Sam challenges you' in intro and '900' in intro and 'Daily One Move #1' in intro, intro[:160])
    pg.click('#mcard >> text=Take the challenge'); pg.wait_for_timeout(900)
    cs = pg.evaluate("() => ({ date: __tide.App.cur.dateKey, daily: !!__tide.App.cur.opt.daily, beat: document.querySelector('#tip').textContent, layout: __tide.App.cur.P.layout.join(''), want: __tide.C.dailyOneMove('2026-12-07').layout.join('') })")
    check('the challenge opens that day’s exact board', cs['daily'] and cs['date'] == '2026-12-07' and cs['layout'] == cs['want'], cs)
    pg.evaluate("() => { const s = __tide.App.cur; s.onMove(s.P.sol.path.map(x => x.slice()), s.P.sol.dir); }")
    modal_open(pg)
    duel = pg.evaluate("() => (document.querySelector('.duel') || {}).textContent || ''")
    check('the results say who won', 'You beat Sam' in duel, duel)
    check('no script errors in Daily One Move challenges', not err, '; '.join(err))
    ctx.close()

    # 3. friendship grows by playing; a rare Bloomling cleared from the board comes home wearing its look
    ctx, pg, err = page_with(b, RETURNING)
    pg.evaluate("() => new __tide.Session('zen').start()"); pg.wait_for_timeout(900)
    pg.evaluate("() => { for (const sp of __tide.view.sprites.values()) if (sp.d.k === 'c' && sp.d.col >= 0 && !sp.d.sp) sp.rare = 'glow'; }")
    mv = pg.evaluate(FIND3)
    drag(pg, mv['path'])
    pg.wait_for_function("() => !__tide.view.locked", timeout=20000); pg.wait_for_timeout(400)
    life = pg.evaluate("() => ({ bond: __tide.Save.data.bond, rares: __tide.Save.data.rares, looks: __tide.Save.data.looks })")
    check('linking friends draws them closer', sum(life['bond'].values()) >= 3, life['bond'])
    check('a rare one cleared comes home and wears its look', any(k.endswith('.glow') for k in life['rares']) and 'glow' in life['looks'].values(), life)
    bubbles = pg.evaluate("() => __tide.TRAILS.find(t => t.id === 'bubbles').ok()")
    check('the first rare find opens the Bubble Stream trail', bubbles)
    # replays never bring a rare home twice
    before = pg.evaluate("() => JSON.stringify(__tide.Save.data.rares)")
    pg.evaluate("() => { __tide.Replay.on = true; __tide.view.cb.onRare('shimmer', 0); __tide.Replay.on = false; }")
    check('watching a replay never counts a rare', pg.evaluate("() => JSON.stringify(__tide.Save.data.rares)") == before)
    roll = pg.evaluate("""() => { const L = __tide.Life, n = 40000; let got = 0; __tide.Save.data.rares = {}; for (let i = 0; i < n; i++) if (L.roll({ k: 'c', col: 0, sp: null, bub: 0 })) got++; return got / n; }""")
    check('rare Bloomlings stay rare', 0.002 < roll < 0.05, roll)
    check('no script errors with friendships and rares', not err, '; '.join(err))
    ctx.close()

    # 4. the tide pool: the reef grows with progress, friends say hello once a day, a daily gift, snacks, friend pages
    grown = dict(RETURNING, stars=[3] * 30, ach={'w0': 1, 'w1': 1, 'w2': 1}, bond={'pip': 299}, life={'stageSeen': 1})
    ctx, pg, err = page_with(b, grown)
    pg.click('#btn-pool'); pg.wait_for_timeout(700)
    pl = pg.evaluate("() => ({ st: __tide.Life.stage(), reef: __tide.Pool.reef.coral.length, grass: __tide.Pool.reef.grass.length, chip: document.querySelector('#reef-chip b').textContent, hint: document.querySelector('#pool-hint').textContent, seen: __tide.Save.data.life.stageSeen, gift: __tide.Pool.gift && __tide.Pool.gift.key })")
    check('the reef has grown back with progress', pl['st'] >= 4 and pl['reef'] >= 3 and pl['grass'] > 0 and pl['chip'] == pg.evaluate("() => ['Bare sand','First sprouts','Sea grass meadow','Coral garden','Living reef','Glowing reef','Reef of wonders','Reefheart'][__tide.Life.stage()]"), pl)
    check('coming home after the reef grew shows what grew', pl['hint'].startswith('Your reef grew') and pl['seen'] == pl['st'], pl)
    check('one friend has a gift today', bool(pl['gift']), pl)
    pg.evaluate("() => { __tide.Pool.creatures.forEach(c => c.sp = 0); }")
    pip = pg.evaluate("() => { const r = document.querySelector('#pool').getBoundingClientRect(), c = __tide.Pool.creatures.find(c => c.key === 'pip'); return { x: r.left + c.x * r.width, y: r.top + c.y * r.height }; }")
    b0 = pg.evaluate("() => __tide.Life.bond('pip')")
    pg.mouse.click(pip['x'], pip['y']); pg.wait_for_timeout(250)
    b1 = pg.evaluate("() => __tide.Life.bond('pip')")
    pg.mouse.click(pip['x'], pip['y']); pg.wait_for_timeout(250)
    b2 = pg.evaluate("() => __tide.Life.bond('pip')")
    gift_bonus = 25 if pl['gift'] == 'pip' else 0
    check('saying hello counts once a day', b1 - b0 == 10 + gift_bonus and b2 == b1, (b0, b1, b2))
    check('the hello reached a new heart and a keepsake', pg.evaluate("() => __tide.Life.level('pip') === 3 && __tide.DECOR.find(d => d.id === 'k_pip').ok()"))
    say = pg.evaluate("() => (document.querySelector('.pool-say span') || {}).textContent || ''")
    check('friends talk in their own voice', len(say) > 8, say)
    gk = pg.evaluate("() => __tide.Pool.gift ? __tide.Pool.gift.key : null")
    if gk:
        g0 = pg.evaluate(f"() => __tide.Life.bond('{gk}')")
        pg.evaluate("() => __tide.Pool.hello(__tide.Pool.gift)")
        g1 = pg.evaluate(f"() => __tide.Life.bond('{gk}')")
        check('the gift is a present of friendship, once a day', g1 - g0 >= 25 and pg.evaluate("() => !__tide.Pool.gift && __tide.Save.data.life.gift === __tide.C.localDateKey()"), (g0, g1))
    else:
        check('the gift is a present of friendship, once a day', pg.evaluate("() => __tide.Save.data.life.gift === __tide.C.localDateKey()"))
    pg.evaluate("() => { __tide.Pool.creatures.forEach(c => { c.sp = 0.05; c.x = 0.5; c.y = 0.4; c.tx = 0.5; c.ty = 0.4; }); __tide.Pool.drop(0.52, 0.42); }")
    pg.wait_for_timeout(1500)
    check('a snack gets eaten', pg.evaluate("() => __tide.Pool.food.length === 0"))
    pg.click('#btn-friends'); pg.wait_for_timeout(300)
    fr = pg.evaluate("() => document.querySelectorAll('#mcard .card').length")
    check('the friends list shows the whole cast', fr == 9, fr)
    pg.click('#mcard .card >> nth=0'); pg.wait_for_timeout(300)
    fc = pg.evaluate("() => ({ h: document.querySelector('#mcard h2').textContent, hearts: document.querySelectorAll('#mcard .fc-bond .hearts i.on').length, looks: document.querySelectorAll('#mcard .fc-look').length, trait: document.querySelector('#mcard .fc-trait').textContent })")
    check('a friend’s page shows hearts, trait and looks', fc['h'] == 'Pip' and fc['hearts'] == 3 and fc['looks'] == 4 and fc['trait'], fc)
    pg.click('#mcard >> text=Close'); pg.wait_for_timeout(200)
    check('no script errors in the tide pool', not err, '; '.join(err))
    ctx.close()

    # 5. the spectacle: tiers of a big chain reaction, its records, and the calm version for reduced motion
    for reduced in (False, True):
        save = dict(RETURNING, settings=dict(RETURNING['settings'], reduced=reduced))
        ctx, pg, err = page_with(b, save, reduced=reduced)
        pg.evaluate("() => new __tide.Session('zen').start()"); pg.wait_for_timeout(900)
        kinds = pg.evaluate("() => { const v = __tide.view; v.playId++; for (const m of [2, 3, 4, 5, 6, 7]) v.cb.onCascade(m); v.cb.onCombo('legendary'); return [...new Set(__tide.Spectacle.fx.map(o => o.k))].sort(); }")
        if not reduced:
            check('a ×7 chain reaction climbs through every tier of the show', all(k in kinds for k in ['whale', 'fish', 'conf', 'rays', 'spiral', 'dim', 'ring']), kinds)
            check('the biggest moments hold their breath first', pg.evaluate("() => __tide.view.freezeUntil > 0"))
        else:
            check('with reduced motion nothing travels: a glowing frame and still stars', set(kinds) <= {'frame', 'star'} and 'frame' in kinds, kinds)
        pg.wait_for_timeout(3200)
        check('the show clears away' + (' (reduced)' if reduced else ''), pg.evaluate("() => __tide.Spectacle.fx.length === 0"))
        pg.evaluate("() => __tide.Spectacle.end({ cascades: 6, combo: null })")
        sp = pg.evaluate("() => ({ best: __tide.Save.data.spect.best, last: __tide.Save.data.spect.last.m, ach: !!__tide.Save.data.ach.casc7, star: __tide.TRAILS.find(t => t.id === 'starlight').ok(), whale: __tide.DECOR.find(d => d.id === 'whale').ok() })")
        check('a Maelstrom is a record, a trophy, a trail and a decoration' + (' (reduced)' if reduced else ''), sp['best'] == 7 and sp['last'] == 7 and sp['ach'] and sp['star'] and sp['whale'], sp)
        check('no script errors in the spectacle' + (' (reduced)' if reduced else ''), not err, '; '.join(err))
        ctx.close()

    # 6. seasons and seas: three dailies in a season collect its reef; a chosen sea sits behind everything but Adventure
    ctx, pg, err = page_with(b, RETURNING)
    sea = pg.evaluate("""() => {
      const S = __tide.Seasons, k = __tide.C.localDateKey(), key = S.key(k), def = S.of(k);
      __tide.Save.data.seasons[key] = ['2000-01-01', '2000-01-02'];
      S.daily(k);
      const id = def.sea, s = __tide.SEAS.find(x => x.id === id);
      return { got: S.has(def.id), sea: s.ok(), trail: __tide.TRAILS.find(t => t.id === def.trail).ok(), deco: __tide.DECOR.find(d => d.id === def.deco).ok(), id };
    }""")
    check('three dailies in a season collect its sea, trail and decoration', sea['got'] and sea['sea'] and sea['trail'] and sea['deco'], sea)
    pg.evaluate(f"() => {{ __tide.Save.data.sea = '{sea['id']}'; __tide.applySea(); }}"); pg.wait_for_timeout(200)
    fx = pg.evaluate("() => __tide.backdrop.fx")
    check('the chosen sea fills the title', fx == __import__('json').loads(json.dumps(pg.evaluate(f"() => __tide.SEAS.find(x => x.id === '{sea['id']}').fx"))), fx)
    pg.evaluate("() => __tide.Session && new __tide.Session('adventure', { index: 0 }).start()"); pg.wait_for_timeout(600)
    check('Adventure levels keep their world’s own scene', pg.evaluate("() => __tide.backdrop.seaSkip && __tide.backdrop.fx === 'shallows' && !!__tide.backdrop.lv"))
    pg.evaluate("() => { __tide.App.cur.quit(); __tide.UI.show('title'); }"); pg.wait_for_timeout(300)
    check('the sea comes back outside the level', pg.evaluate("() => !__tide.backdrop.seaSkip && !!__tide.backdrop.fx"))
    pg.evaluate("() => { __tide.UI.show('journal'); __tide.renderJournal('style'); }"); pg.wait_for_timeout(300)
    js = pg.evaluate("() => ({ total: (document.querySelector('.j-total') || {}).textContent || '', season: !!document.querySelector('.season.done'), on: [...document.querySelectorAll('.row.got b')].map(x => x.textContent) })")
    check('the Style page counts the collection and shows the season collected', js['total'].startswith('Collected') and js['season'], js)
    pg.evaluate("() => { __tide.Save.data.trail = 'bubbles'; __tide.Save.data.rares = { 'pip.glow': 1 }; new __tide.Session('zen').start(); }"); pg.wait_for_timeout(800)
    mv = pg.evaluate(FIND3)
    g = pg.evaluate("() => { const v = __tide.view, r = v.cv.getBoundingClientRect(); return { x: r.left, y: r.top, M: v.M, T: v.T }; }")
    pts = [(g['x'] + g['M'] + (c + .5) * g['T'], g['y'] + g['M'] + (r + .5) * g['T']) for r, c in mv['path']]
    pg.mouse.move(*pts[0]); pg.mouse.down()
    for x, y in pts[1:]:
        pg.mouse.move(x, y, steps=6); pg.wait_for_timeout(60)
    shed = pg.evaluate("() => __tide.view.tfx.length")
    pg.mouse.up()
    check('a trail with something to shed leaves it in the water', shed > 0, shed)
    check('no script errors with seasons, seas and trails', not err, '; '.join(err))
    ctx.close()

    # 7. two devices: everything new merges, and nothing is lost
    ctx, pg, err = page_with(b, RETURNING)
    m = pg.evaluate("""() => {
      const a = { v: 1, omd: { '2026-12-07': { s: 900, st: 2, b: 900, n: 1 } }, bond: { pip: 50 }, rares: { 'pip.shimmer': 1 }, looks: { pip: 'shimmer' }, seasons: { 'winter-2026': ['2026-12-07'] }, spect: { best: 5, tidal: 2 }, life: { stageSeen: 2 } };
      const b = { v: 1, omd: { '2026-12-07': { s: 1150, st: 3, b: 1150, n: 3 }, '2026-12-08': { s: 400, st: 1, b: 600, n: 2 } }, bond: { pip: 20, lumo: 70 }, rares: { 'nubi.glow': 1 }, looks: { nubi: 'glow' }, seasons: { 'winter-2026': ['2026-12-08'], winter: 5 }, spect: { best: 6, tidal: 1, tsunami: 1 }, life: { stageSeen: 3, waved: 1 } };
      return __tide.mergeProgress(a, b);
    }""")
    ok = (m['omd']['2026-12-07']['s'] == 1150 and m['omd']['2026-12-07']['n'] == 3 and '2026-12-08' in m['omd'] and m['bond'] == {'pip': 50, 'lumo': 70}
          and set(m['rares']) == {'pip.shimmer', 'nubi.glow'} and m['looks'] == {'pip': 'shimmer', 'nubi': 'glow'} and sorted(m['seasons']['winter-2026']) == ['2026-12-07', '2026-12-08']
          and m['seasons']['winter'] == 5 and m['spect']['best'] == 6 and m['spect']['tidal'] == 2 and m['spect']['tsunami'] == 1 and m['life']['stageSeen'] == 3 and m['life']['waved'] == 1)
    check('Daily One Moves, friendships, rare looks, seasons and records merge across devices', ok, m)
    old = pg.evaluate("""() => { localStorage.setItem('tidebloom.save.v1', JSON.stringify({ v: 1, stars: [3], tutorial: true, seen: [0, 1] })); __tide.Save.load(); const d = __tide.Save.data; return { omd: d.omd, bond: d.bond, sea: d.sea, life: d.life, spect: d.spect }; }""")
    check('an older save opens with the new things empty', old == {'omd': {}, 'bond': {}, 'sea': 'world', 'life': {}, 'spect': {}}, old)
    check('no script errors in merging', not err, '; '.join(err))
    ctx.close()

    b.close()

passed = sum(1 for _, ok in results if ok)
print(f'\n{passed}/{len(results)} passed in {ENGINE}')
sys.exit(0 if passed == len(results) else 1)
