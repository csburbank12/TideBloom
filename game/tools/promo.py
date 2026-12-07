"""Renders the promo art in the paper style from the real game (www/) and a store screenshot:
  site/img/reef-friends.webp      the three Bloomlings on their sand disc and paper wave, transparent (website hero)
  site/img/og.jpg                 1200x630 link preview
  store/play-feature-graphic-1024x500.png
usage: python3 game/tools/promo.py PHONE_SCREENSHOT.png
(PHONE_SCREENSHOT is a raw portrait game screenshot, e.g. the 01-chain shot from tools/screens.py)"""
import base64, io, pathlib, sys, threading, http.server, functools, socketserver
from playwright.sync_api import sync_playwright
from PIL import Image

REPO = pathlib.Path(__file__).resolve().parents[2]
WEB = REPO / 'www'
SHOT = pathlib.Path(sys.argv[1])
PORT = 8811
DRAW = (REPO / 'game' / 'tools' / 'icons.py').read_text().split('DRAW = r"""', 1)[1].split('"""', 1)[0]


class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


socketserver.TCPServer.allow_reuse_address = True
srv = socketserver.TCPServer(('127.0.0.1', PORT), functools.partial(Q, directory=str(WEB)))
threading.Thread(target=srv.serve_forever, daemon=True).start()

shot = SHOT.read_bytes()
shot_uri = 'data:image/png;base64,' + base64.b64encode(shot).decode()

# a poster: the paper sheet, the wordmark and tagline on the left, the game on a phone and the friends on the right
LAYOUT = """([bg, friends, shot, W, H]) => {
  // the game's styles live inside the page, so hide the screens rather than removing them
  [...document.body.children].forEach(n => { if (n.tagName !== 'STYLE') n.style.display = 'none'; });
  document.querySelectorAll('#poster').forEach(n => n.remove());
  const u = H / 500;
  const st = document.createElement('style');
  st.textContent = `
  #poster{position:fixed;left:0;top:0;width:${W}px;height:${H}px;overflow:hidden;z-index:999;background:url(${bg});font-family:Grandstander,sans-serif;display:block!important}
  #poster .wordmark{position:absolute;left:${52 * u}px;top:${130 * u}px;font-size:${104 * u}px}
  #poster .wordmark span{-webkit-text-stroke:${5 * u}px var(--ink);text-shadow:0 ${7 * u}px 0 var(--ink)}
  #poster .tagline{position:absolute;left:${62 * u}px;top:${262 * u}px;margin:0;font-size:${27 * u}px;padding:${5 * u}px ${20 * u}px ${8 * u}px;border-width:${3.5 * u}px;box-shadow:0 ${4 * u}px 0 var(--ink)}
  #poster .phone{position:absolute;left:${W - 380 * u}px;top:${46 * u}px;width:${232 * u}px;border:${9 * u}px solid var(--ink);border-radius:${34 * u}px ${28 * u}px ${36 * u}px ${30 * u}px;
    box-shadow:0 ${9 * u}px 0 var(--ink);rotate:6deg;overflow:hidden;background:var(--ink)}
  #poster .phone img{display:block;width:100%;border-radius:${24 * u}px}
  #poster .friends{position:absolute;left:${W - 262 * u}px;top:${286 * u}px;width:${250 * u}px}`;
  const p = document.createElement('div'); p.id = 'poster';
  p.innerHTML = `<h1 class="wordmark">${[...'Reefturn'].map(c => `<span>${c}</span>`).join('')}</h1>
    <p class="tagline">One swipe changes everything.</p>
    <div class="phone"><img src="${shot}"></div><img class="friends" src="${friends}">`;
  document.head.appendChild(st); document.body.appendChild(p);
  return Promise.all([...p.querySelectorAll('img')].map(i => i.decode()));
}"""

with sync_playwright() as pw:
    b = pw.chromium.launch()
    pg = b.new_page(viewport={'width': 1200, 'height': 900})
    pg.goto(f'http://127.0.0.1:{PORT}/'); pg.wait_for_timeout(1200)
    pg.evaluate("() => Promise.all([document.fonts.load('900 80px Grandstander'), document.fonts.load('800 30px Grandstander'), document.fonts.ready])")
    draw = lambda **o: pg.evaluate(DRAW, o)

    # website hero: the friends alone, transparent, twice the shown size for sharp screens
    friends = draw(size=1140, w=1200, h=1140, scale=.86, bg=False, fg=True, title=False)
    im = Image.open(io.BytesIO(base64.b64decode(friends.split(',', 1)[1]))).convert('RGBA')
    im = im.crop(im.getbbox()); im.thumbnail((640, 640), Image.LANCZOS)
    out = REPO / 'site' / 'img' / 'reef-friends.webp'; im.save(out, quality=90, method=6)
    print('wrote', out.relative_to(REPO), im.size)

    for name, W, H in [('store/play-feature-graphic-1024x500.png', 1024, 500), ('site/img/og.jpg', 1200, 630)]:
        bg = draw(size=max(W, H), w=W, h=H, scale=.6, bg=True, fg=False, title=False)
        fr = draw(size=900, w=900, h=900, scale=.86, bg=False, fg=True, title=False)
        pg.set_viewport_size({'width': W, 'height': H})
        pg.evaluate(LAYOUT, [bg, fr, shot_uri, W, H]); pg.wait_for_timeout(300)
        png = pg.screenshot(clip={'x': 0, 'y': 0, 'width': W, 'height': H})
        im = Image.open(io.BytesIO(png)).convert('RGB')
        out = REPO / name
        if name.endswith('.jpg'): im.save(out, quality=88)
        else: im.save(out)
        print('wrote', name, im.size)
    b.close()
srv.shutdown()
