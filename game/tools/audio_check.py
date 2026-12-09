#!/usr/bin/env python3
"""Sound check. Plays the game's synthesised audio in headless Chromium, records what leaves the limiter,
and checks levels, tuning and the score's behaviour. Clips land in /tmp/reefturn-audio (override with OUT=).
Run: python3 tools/audio_check.py            (checks only)
     CLIPS=1 python3 tools/audio_check.py    (also writes listening clips; needs ffmpeg)"""
import asyncio, base64, json, math, os, struct, subprocess, sys
from pathlib import Path
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = Path(os.environ.get('OUT', '/tmp/reefturn-audio')); OUT.mkdir(parents=True, exist_ok=True)
CLIPS = os.environ.get('CLIPS') == '1'
fails = []
def check(name, ok, detail=''):
    print(('  ok   ' if ok else '  FAIL ') + name + (('  — ' + str(detail)) if detail else ''))
    if not ok: fails.append(name)

# records raw samples from the limiter's output through a ScriptProcessor (exact, no codec in the way)
REC = """
async (ms) => {
  const tap = window.__tideSoundTap(); const ctx = tap.ctx;
  const sp = ctx.createScriptProcessor(4096, 2, 2), L = [], R = [];
  sp.onaudioprocess = e => { L.push(new Float32Array(e.inputBuffer.getChannelData(0))); R.push(new Float32Array(e.inputBuffer.getChannelData(1))); };
  const mute = ctx.createGain(); mute.gain.value = 0; tap.out.connect(sp); sp.connect(mute); mute.connect(ctx.destination);
  window.__recStop = () => { tap.out.disconnect(sp); sp.disconnect(); };
  await new Promise(r => setTimeout(r, ms));
  window.__recStop();
  const n = L.reduce((a, b) => a + b.length, 0), out = new Int16Array(n * 2); let k = 0;
  for (let i = 0; i < L.length; i++) for (let j = 0; j < L[i].length; j++) { out[k++] = Math.max(-1, Math.min(1, L[i][j])) * 32767; out[k++] = Math.max(-1, Math.min(1, R[i][j])) * 32767; }
  let peak = 0, sum = 0, diff = 0;
  for (let i = 0; i < L.length; i++) for (let j = 0; j < L[i].length; j++) { const a = L[i][j], b = R[i][j]; peak = Math.max(peak, Math.abs(a), Math.abs(b)); sum += a * a + b * b; diff += (a - b) * (a - b); }
  const u8 = new Uint8Array(out.buffer); let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192));
  return { rate: ctx.sampleRate, peak, rms: Math.sqrt(sum / (2 * n || 1)), side: Math.sqrt(diff / (n || 1)), b64: btoa(s) };
}
"""
def db(x): return -120.0 if x <= 0 else 20 * math.log10(x)
def save(name, r):
    raw = base64.b64decode(r['b64']); p = OUT / (name + '.wav')
    with open(p, 'wb') as f:
        f.write(b'RIFF' + struct.pack('<I', 36 + len(raw)) + b'WAVEfmt ' + struct.pack('<IHHIIHH', 16, 1, 2, int(r['rate']), int(r['rate']) * 4, 4, 16) + b'data' + struct.pack('<I', len(raw)) + raw)
    return p

async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 390, 'height': 844})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto((ROOT / 'dist' / 'index.html').as_uri())
        await pg.wait_for_timeout(600)
        await pg.add_script_tag(content="window.Sound = window.__tide.Sound")
        await pg.evaluate("Sound.unlock()")
        await pg.wait_for_timeout(300)
        info = lambda: pg.evaluate("Sound.info")
        rec = lambda ms: pg.evaluate(REC, ms)
        check('audio starts', (await pg.evaluate("Sound.state")) == 'running')

        print('Score')
        i0 = await info()
        check('menus: home key, no pulse', i0['world'] == -1 and i0['energy'] == 0 and i0['playing'], i0)
        r = await rec(9000); p_home = save('music-menus', r)
        check('menu music is audible', db(r['rms']) > -38, f"{db(r['rms']):.1f} dB RMS")
        check('menu music is calm, far from clipping', db(r['peak']) < -10, f"peak {db(r['peak']):.1f} dB")
        check('music is stereo', r['side'] > r['rms'] * 0.05, f"side {db(r['side']):.1f} dB")
        s0 = (await info())['steps']; await pg.wait_for_timeout(2000); s1 = (await info())['steps']
        want = 2 * (await info())['bpm'] / 30
        check('the beat keeps time', abs((s1 - s0) - want) <= 2, f"{s1 - s0} steps in 2 s, want about {want:.1f}")

        keys = set(); clips = {}
        for w in range(7):
            await pg.evaluate(f"Sound.setWorld({w}); Sound.setEnergy(1); Sound.setMood('game')")
            i = await info(); keys.add((i['key'], i['prog']))
            # every scale note the effects can play must sit in the key the chords are in
            ok = await pg.evaluate("""() => { const i = Sound.info, maj = [0,2,4,5,7,9,11]; const semi = Math.round(12 * Math.log2(i.a / i.keyHz)); return (((semi % 12) + 12) % 12) === 0 && maj.includes(0); }""")
            if w in (0, 3, 4) or CLIPS:
                await pg.wait_for_timeout(700)
                r = await rec(7000); clips[w] = save(f'music-sea{w + 1}', r)
                check(f'sea {w + 1}: in tune, audible, no clipping', ok and db(r['rms']) > -45 and db(r['peak']) < -6, f"key {i['key']:+d} {i['prog']} {i['bpm']} bpm · {db(r['rms']):.1f} dB RMS, peak {db(r['peak']):.1f}")
        check('seven seas, seven different settings', len(keys) == 7, sorted(keys))

        await pg.evaluate("Sound.setWorld(0); Sound.setEnergy(2)")
        await pg.wait_for_timeout(600); r2 = await rec(6000); save('music-last-moves', r2)
        await pg.evaluate("Sound.setEnergy(1); Sound.setMood('zen')")
        await pg.wait_for_timeout(600); rz = await rec(6000); save('music-zen', rz)
        check('last moves are fuller than Zen', r2['rms'] > rz['rms'] * 1.05, f"{db(r2['rms']):.1f} vs {db(rz['rms']):.1f} dB")
        check('last moves stay gentle', db(r2['peak']) < -6, f"peak {db(r2['peak']):.1f} dB")
        zi = await info(); check('Zen is slower', zi['bpm'] < 96 * 0.8, zi['bpm'])
        await pg.evaluate("Sound.setMood('game'); Sound.setMusic(false)")
        await pg.wait_for_timeout(2800); r = await rec(1200)
        check('music off is silent', db(r['rms']) < -60, f"{db(r['rms']):.1f} dB")

        print('Effects (music off)')
        names = ['link', 'unlink', 'pop', 'cascade', 'blast', 'whirl', 'surge', 'starfire', 'surgeReady', 'make', 'legendary', 'bubble', 'crack', 'thaw', 'pearl', 'tide', 'chime', 'whoosh', 'ui', 'deny', 'win', 'star', 'lose', 'hello', 'heart', 'bond', 'gift', 'rare', 'rescue', 'grow', 'goal', 'shell', 'fanfare']
        args = {'star': 1, 'goal': 3, 'fanfare': 3, 'hello': 2, 'pop': 2}
        table = []
        for n in names:
            a = json.dumps(args.get(n))
            task = asyncio.create_task(rec(2600 if n in ('legendary', 'grow', 'fanfare', 'surge', 'win') else 1500))
            await pg.wait_for_timeout(120)
            await pg.evaluate(f"window.__tideSoundTest('{n}', {a if n in args else 'undefined'})")
            r = await task; table.append((n, db(r['peak']), db(r['rms'])))
            if CLIPS: save('fx-' + n, r)
        quiet = [n for n, p, _ in table if p < -40]; hot = [n for n, p, _ in table if p > -1.0]
        for n, p, q in table: print(f"       {n:<11} peak {p:6.1f} dB")
        check('every effect makes a sound', not quiet, quiet)
        check('no effect clips', not hot, hot)
        ui = dict((n, p) for n, p, _ in table)
        check('button taps sit under the big moments', ui['ui'] < ui['win'] and ui['ui'] < ui['legendary'], f"ui {ui['ui']:.1f}, win {ui['win']:.1f}")
        task = asyncio.create_task(rec(3200)); await pg.wait_for_timeout(100)
        await pg.evaluate("window.__tideSoundTest()"); r = await task; save('fx-everything-at-once', r)
        check('everything at once still does not clip', db(r['peak']) < -0.3, f"peak {db(r['peak']):.1f} dB")
        # pops pan across the board
        task = asyncio.create_task(rec(700)); await pg.wait_for_timeout(100); await pg.evaluate("Sound.pop(1, -1)"); rl = await task
        check('a pop on the left edge sounds from the left', rl['side'] > rl['rms'] * 0.3, f"side {db(rl['side']):.1f} vs {db(rl['rms']):.1f} dB")
        await pg.evaluate("Sound.setSfx(false)"); task = asyncio.create_task(rec(900)); await pg.wait_for_timeout(100)
        await pg.evaluate("window.__tideSoundTest('win')"); r = await task
        check('effects off is silent', db(r['rms']) < -60, f"{db(r['rms']):.1f} dB")
        await pg.evaluate("Sound.setMood('study'); Sound.setMusic(true, 0); Sound.setSfx(true, 0)")
        await pg.wait_for_timeout(2800)
        study_step = (await info())['steps']
        async def preview_level(effects, music):
            await pg.evaluate("([fx, score]) => { Sound.setSfx(true, fx); Sound.setMusic(true, score); }", [effects, music])
            task = asyncio.create_task(rec(1600))
            await pg.wait_for_timeout(100)
            await pg.evaluate("Sound.previewMix()")
            return db((await task)['peak'])
        silent = await preview_level(0, 0)
        check('both sliders at zero silence the preview including reverb', silent < -60)
        for channel in ('effects', 'music'):
            low = await preview_level(0.25, 0) if channel == 'effects' else await preview_level(0, 0.25)
            high = await preview_level(1, 0) if channel == 'effects' else await preview_level(0, 1)
            check(channel + ' slider controls its preview', high > -42 and high - low > 7, f'{low:.1f} to {high:.1f} dB')
        check('daily planning holds the score until release', (await info())['steps'] == study_step)
        await pg.evaluate("Sound.setMood('game')")
        await pg.wait_for_timeout(800)
        check('the score resumes after planning', (await info())['steps'] > study_step)
        check('no page errors', not errs, errs[:2])
        await b.close()
    print(('\nFAILED: ' + ', '.join(fails)) if fails else '\nAll sound checks passed.')
    sys.exit(1 if fails else 0)
asyncio.run(main())
