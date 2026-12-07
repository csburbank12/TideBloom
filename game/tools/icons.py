"""Renders the Tidebloom icon set and splash art from the game's own Bloomling art.
usage: python3 tools/icons.py OUTDIR
Writes: icon-1024.png (App Store), icon-512/192 (PWA), icon-maskable-512/192 (Android/PWA safe zone),
apple-touch-icon-180.png, favicon-32/16.png, Capacitor assets (icon-only, icon-foreground, icon-background,
splash, splash-dark) and a 630x500 itch.io cover."""
import base64, pathlib, sys
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ROOT / 'kit' / 'icons')
OUT.mkdir(parents=True, exist_ok=True)

DRAW = r"""
(opts) => {
  const { size, w, h, scale, bg, fg, title, solo, ts } = opts;
  const W = w || size, H = h || size;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const C = __tide.C, Art = __tide.Art, S = Math.min(W, H);
  if (bg) {
    // deep-sea ground: lit from above, dark at the floor
    const g = ctx.createRadialGradient(W * .5, H * .3, S * .05, W * .5, H * .55, Math.max(W, H) * .8);
    g.addColorStop(0, '#1aa6c9'); g.addColorStop(.38, '#0b5b8f'); g.addColorStop(1, '#03142b');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // god rays
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i++) {
      const x0 = W * (.18 + i * .16), spread = S * (.05 + .02 * (i % 2));
      const rg = ctx.createLinearGradient(0, 0, 0, H * .85);
      rg.addColorStop(0, 'rgba(160,240,255,0.16)'); rg.addColorStop(1, 'rgba(160,240,255,0)');
      ctx.fillStyle = rg; ctx.beginPath();
      ctx.moveTo(x0 - spread * .4, 0); ctx.lineTo(x0 + spread * .4, 0);
      ctx.lineTo(x0 + spread * 2.4 - W * .12, H * .85); ctx.lineTo(x0 - spread * 1.2 - W * .12, H * .85); ctx.fill();
    }
    ctx.restore();
    // motes
    let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 26; i++) { ctx.fillStyle = `rgba(200,250,255,${.15 + rnd() * .3})`; ctx.beginPath(); ctx.arc(rnd() * W, rnd() * H, S * (.003 + rnd() * .007), 0, Math.PI * 2); ctx.fill(); }
  }
  if (fg) {
    const cx = W / 2, cy = H * (title ? .43 : .5), px = S * scale;
    // halo behind the hero
    const halo = ctx.createRadialGradient(cx, cy, px * .18, cx, cy, px * .62);
    halo.addColorStop(0, 'rgba(255,240,170,0.55)'); halo.addColorStop(.55, 'rgba(95,246,255,0.18)'); halo.addColorStop(1, 'rgba(95,246,255,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, cy, px * .62, 0, Math.PI * 2); ctx.fill();
    // the tide: a gold wave sweeping under the hero
    if (!solo) {
    ctx.save(); ctx.lineCap = 'round';
    const wy = cy + px * .36;
    for (const [lw, col, off] of [[px * .085, 'rgba(178,94,0,0.9)', px * .02], [px * .07, '#ffd84d', 0], [px * .022, 'rgba(255,255,230,0.9)', -px * .022]]) {
      ctx.beginPath(); ctx.lineWidth = lw; ctx.strokeStyle = col;
      ctx.moveTo(cx - px * .56, wy + off);
      ctx.bezierCurveTo(cx - px * .3, wy - px * .16 + off, cx - px * .05, wy + px * .14 + off, cx + px * .18, wy - px * .02 + off);
      ctx.bezierCurveTo(cx + px * .34, wy - px * .12 + off, cx + px * .48, wy - px * .1 + off, cx + px * .58, wy - px * .2 + off);
      ctx.stroke();
    }
    ctx.restore();
    }
    // two small companions peeking either side, then Pip
    const B = C.BLOOMLINGS;
    if (!solo) {
      Art.creature(ctx, cx - px * .43, cy + px * .2, px * .34, { spec: B[3] }, { t: .4, mood: 'happy', rot: -.18 });
      Art.creature(ctx, cx + px * .45, cy + px * .16, px * .3, { spec: B[1] }, { t: .4, gx: -1, rot: .15 });
    }
    Art.creature(ctx, cx, cy - px * (solo ? .1 : .03), px * (solo ? 1.05 : .82), { spec: B[0] }, { t: .4, mood: 'wow', gx: 0, gy: -.4 });
    if (solo) return cv.toDataURL('image/png');
    // sparkles
    ctx.fillStyle = '#fff';
    for (const [dx, dy, r] of [[.33, -.36, .05], [-.36, -.28, .032], [.42, -.1, .024]]) {
      const x = cx + dx * px, y = cy + dy * px, rr = r * px;
      ctx.beginPath(); ctx.moveTo(x, y - rr); ctx.quadraticCurveTo(x, y, x + rr, y); ctx.quadraticCurveTo(x, y, x, y + rr); ctx.quadraticCurveTo(x, y, x - rr, y); ctx.quadraticCurveTo(x, y, x, y - rr); ctx.fill();
    }
  }
  if (title) {
    const fs = S * (ts || .13);
    ctx.font = `700 ${fs}px Fredoka, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const ty = H * .83;
    ctx.lineJoin = 'round'; ctx.lineWidth = fs * .16; ctx.strokeStyle = '#03142b'; ctx.strokeText('Tidebloom', W / 2, ty);
    const tg = ctx.createLinearGradient(0, ty - fs * .5, 0, ty + fs * .5); tg.addColorStop(0, '#fff6c2'); tg.addColorStop(.55, '#ffd84d'); tg.addColorStop(1, '#ff9f1c');
    ctx.fillStyle = tg; ctx.fillText('Tidebloom', W / 2, ty);
  }
  return cv.toDataURL('image/png');
}
"""

JOBS = [
    # name, size or (w,h), scale, bg, fg, title[, extra options]
    ('icon-1024.png', 1024, .7, True, True, False),
    ('icon-512.png', 512, .7, True, True, False),
    ('icon-192.png', 192, .7, True, True, False),
    ('apple-touch-icon-180.png', 180, .7, True, True, False),
    ('favicon-32.png', 32, .82, True, True, False, {'solo': True}),
    ('favicon-16.png', 16, .86, True, True, False, {'solo': True}),
    # maskable: everything important inside the central 80% circle
    ('icon-maskable-512.png', 512, .56, True, True, False),
    ('icon-maskable-192.png', 192, .56, True, True, False),
    # Capacitor @capacitor/assets sources
    ('capacitor/icon-only.png', 1024, .7, True, True, False),
    ('capacitor/icon-foreground.png', 1024, .5, False, True, False),
    ('capacitor/icon-background.png', 1024, .5, True, False, False),
    ('capacitor/splash.png', 2732, .26, True, True, True, {'ts': .062}),
    ('capacitor/splash-dark.png', 2732, .26, True, True, True, {'ts': .062}),
    ('itch-cover-630x500.png', (630, 500), .62, True, True, True),
]

URL = (ROOT / 'dist' / 'index.html').as_uri()
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 600, 'height': 900})
    pg.goto(URL); pg.wait_for_timeout(1200)
    pg.evaluate("() => document.fonts.ready")
    for name, size, scale, bg, fg, title, *extra in JOBS:
        w, h = (size if isinstance(size, tuple) else (size, size))
        data = pg.evaluate(DRAW, dict({'size': max(w, h), 'w': w, 'h': h, 'scale': scale, 'bg': bg, 'fg': fg, 'title': title}, **(extra[0] if extra else {})))
        f = OUT / name; f.parent.mkdir(parents=True, exist_ok=True)
        f.write_bytes(base64.b64decode(data.split(',', 1)[1]))
        print('wrote', f.relative_to(OUT), f'{w}x{h}')
    b.close()
