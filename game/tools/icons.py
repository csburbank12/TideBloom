"""Renders the Reefturn icon set and splash art from the game's own Bloomling art.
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
  const { size, w, h, scale, bg, fg, title, solo, ts, smooth } = opts;
  const W = w || size, H = h || size;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const C = __tide.C, Art = __tide.Art, S = Math.min(W, H);
  const INK = '#173033', PAPER = '#eef8f2', SAND = '#f0c06a';
  let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  if (bg) {
    // the paper tide pool: a teal sheet, patches of light, torn layers of reef along the bottom
    ctx.fillStyle = '#2a9f9a'; ctx.fillRect(0, 0, W, H);
    if (S >= 64) {
      ctx.fillStyle = 'rgba(99,198,188,0.45)';
      for (const [x, y, r] of [[.2, .16, .2], [.78, .26, .16], [.52, .05, .12]]) {
        ctx.beginPath();
        for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, q = r * S * (.75 + rnd() * .4); ctx[i ? 'lineTo' : 'moveTo'](x * W + Math.cos(a) * q, y * H + Math.sin(a) * q * .62); }
        ctx.closePath(); ctx.fill();
      }
    }
    const torn = (y0, amp, f, ph) => {
      ctx.beginPath(); ctx.moveTo(-10, H + 10); ctx.lineTo(-10, y0);
      const step = Math.max(2, S / 160);
      for (let x = -10; x <= W + 10; x += step) ctx.lineTo(x, y0 + Math.sin(x / S * f + ph) * amp + Math.sin(x / S * f * 3.1 + ph * 2) * amp * .25 + (rnd() - .5) * S * .003);
      ctx.lineTo(W + 10, H + 10); ctx.closePath();
    };
    ctx.save(); ctx.shadowColor = 'rgba(8,30,32,0.35)'; ctx.shadowBlur = S * .014; ctx.shadowOffsetY = -S * .003;
    for (const [y0, col, f, ph] of [[.66, '#238f8b', 7, 1.3], [.78, '#1a7c7a', 9, 2.6], [.9, '#136664', 11, 4.1]]) {
      torn(H * y0, S * .018, f, ph); ctx.fillStyle = col; ctx.fill();
    }
    ctx.restore();
    if (S >= 64) {
      // paper bubbles outlined in ink
      for (const [x, y, r] of [[.12, .3, .022], [.88, .5, .016], [.82, .12, .012], [.16, .58, .01]]) {
        ctx.beginPath(); ctx.arc(x * W, y * H, r * S, 0, 6.283); ctx.fillStyle = 'rgba(238,248,242,0.35)'; ctx.fill();
        ctx.lineWidth = Math.max(1, S * .003); ctx.strokeStyle = 'rgba(23,48,51,0.5)'; ctx.stroke();
      }
      // grain (left off the big splash images, where it would only add megabytes)
      if (!smooth) {
      const n = document.createElement('canvas'); n.width = n.height = 128;
      const nx = n.getContext('2d'), img = nx.createImageData(128, 128);
      for (let i = 0; i < img.data.length; i += 4) { const v = rnd() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 20; }
      nx.putImageData(img, 0, 0);
      ctx.globalCompositeOperation = 'overlay'; ctx.fillStyle = ctx.createPattern(n, 'repeat'); ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
      }
    }
  }
  if (fg) {
    const cx = W / 2, cy = H * (title ? .43 : .5), px = S * scale, lw = Math.max(1.5, px * .018);
    // a hand-cut sand disc behind the hero, sitting on its ink shadow
    if (!solo) {
      const disc = (dy) => {
        ctx.beginPath();
        for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.283, r = px * .5 * (1 + .025 * Math.sin(a * 5 + 1) + .015 * Math.sin(a * 9)); ctx[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy - px * .04 + dy + Math.sin(a) * r); }
        ctx.closePath();
      };
      disc(px * .035); ctx.fillStyle = INK; ctx.fill();
      disc(0); ctx.fillStyle = SAND; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke();
      // the tide: a paper wave sweeping under the hero
      ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const wy = cy + px * .36;
      const wave = () => {
        ctx.beginPath(); ctx.moveTo(cx - px * .56, wy);
        ctx.bezierCurveTo(cx - px * .3, wy - px * .16, cx - px * .05, wy + px * .14, cx + px * .18, wy - px * .02);
        ctx.bezierCurveTo(cx + px * .34, wy - px * .12, cx + px * .48, wy - px * .1, cx + px * .58, wy - px * .2);
      };
      ctx.translate(0, px * .03); wave(); ctx.lineWidth = px * .085 + lw * 2; ctx.strokeStyle = INK; ctx.stroke();
      ctx.translate(0, -px * .03); wave(); ctx.lineWidth = px * .085 + lw * 2; ctx.stroke();
      wave(); ctx.lineWidth = px * .085; ctx.strokeStyle = PAPER; ctx.stroke();
      ctx.restore();
    }
    const B = C.BLOOMLINGS;
    if (!solo) {
      Art.creature(ctx, cx - px * .43, cy + px * .2, px * .34, { spec: B[3] }, { t: .4, mood: 'happy', rot: -.18 });
      Art.creature(ctx, cx + px * .45, cy + px * .16, px * .3, { spec: B[1] }, { t: .4, gx: -1, rot: .15 });
    }
    Art.creature(ctx, cx, cy - px * (solo ? .1 : .03), px * (solo ? 1.05 : .82), { spec: B[0] }, { t: .4, mood: 'wow', gx: 0, gy: -.4 });
    if (solo) return cv.toDataURL('image/png');
    // paper sparkles with ink edges
    for (const [dx, dy, r] of [[.36, -.4, .055], [-.4, -.3, .036], [.46, -.12, .026]]) {
      const x = cx + dx * px, y = cy + dy * px, rr = r * px;
      ctx.beginPath(); ctx.moveTo(x, y - rr); ctx.quadraticCurveTo(x, y, x + rr, y); ctx.quadraticCurveTo(x, y, x, y + rr); ctx.quadraticCurveTo(x, y, x - rr, y); ctx.quadraticCurveTo(x, y, x, y - rr);
      ctx.fillStyle = PAPER; ctx.fill(); ctx.lineWidth = Math.max(1, lw * .7); ctx.strokeStyle = INK; ctx.stroke();
    }
  }
  if (title) {
    // the wordmark as in the game: paper letters, two in sand, each tilted, inked and sitting on an ink shadow
    const fs = S * (ts || .13), word = 'Reefturn', ty = H * .83;
    ctx.font = `900 ${fs}px Grandstander, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const tilt = [-5, 2, -3, 4, -2, 5, -4, 3], lift = [3, 0, 2, -3, 1, -2, 2, -1];
    const ws = [...word].map(ch => ctx.measureText(ch).width), total = ws.reduce((a, b) => a + b, 0);
    let x = W / 2 - total / 2;
    [...word].forEach((ch, i) => {
      const lx = x + ws[i] / 2, ly = ty + lift[i] * fs / 90;
      ctx.save(); ctx.translate(lx, ly); ctx.rotate(tilt[i] * Math.PI / 180);
      ctx.lineJoin = 'round'; ctx.lineWidth = fs * .075; ctx.strokeStyle = INK;
      ctx.fillStyle = INK; ctx.fillText(ch, 0, fs * .055); ctx.strokeText(ch, 0, fs * .055);
      ctx.strokeText(ch, 0, 0); ctx.fillStyle = (i === 2 || i === 5) ? SAND : PAPER; ctx.fillText(ch, 0, 0);
      ctx.restore(); x += ws[i];
    });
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
    ('capacitor/splash.png', 2732, .26, True, True, True, {'ts': .062, 'smooth': True}),
    ('itch-cover-630x500.png', (630, 500), .62, True, True, True),
]

# the shipped build carries the typeface locally, so the wordmark renders without a network
URL = (ROOT.parent / 'www' / 'index.html').as_uri() if (ROOT.parent / 'www' / 'index.html').exists() else (ROOT / 'dist' / 'index.html').as_uri()
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 600, 'height': 900})
    pg.goto(URL); pg.wait_for_timeout(1200)
    pg.evaluate("() => Promise.all([document.fonts.load('900 80px Grandstander'), document.fonts.ready])")
    for name, size, scale, bg, fg, title, *extra in JOBS:
        w, h = (size if isinstance(size, tuple) else (size, size))
        data = pg.evaluate(DRAW, dict({'size': max(w, h), 'w': w, 'h': h, 'scale': scale, 'bg': bg, 'fg': fg, 'title': title}, **(extra[0] if extra else {})))
        f = OUT / name; f.parent.mkdir(parents=True, exist_ok=True)
        f.write_bytes(base64.b64decode(data.split(',', 1)[1]))
        print('wrote', f.relative_to(OUT), f'{w}x{h}')
    b.close()
