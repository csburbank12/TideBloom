#!/usr/bin/env python3
"""Covers and silent preview videos for the CrazyGames listing, in the game's paper style.

    python3 game/tools/crazygames_art.py SCENES_DIR

SCENES_DIR holds s1.mp4 to s4.mp4 from the trailer (see game/tools/trailer.py): the same chain twice,
a Whirlpool and a Tide Surge, filmed at 886x1920. Needs ffmpeg.

Writes to store/crazygames/:
  cover-landscape-1920x1080.png, cover-portrait-800x1200.png, cover-square-800x800.png
  preview-landscape-1920x1080.mp4, preview-portrait-1080x1620.mp4  (about 17 s, no sound, opening on the cover)
CrazyGames' rules for these: the title is the only text, no icons or store badges, no borders around a cover,
both videos 15 to 20 s with no sound and the cover as the first frame.
"""
import base64, io, pathlib, subprocess, sys, tempfile, threading, http.server, functools, socketserver
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw

REPO = pathlib.Path(__file__).resolve().parents[2]
WEB = REPO / 'www'
OUT = REPO / 'store' / 'crazygames'
OUT.mkdir(parents=True, exist_ok=True)
SCENES = pathlib.Path(sys.argv[1])
PORT = 8817
DRAW = (REPO / 'game' / 'tools' / 'icons.py').read_text().split('DRAW = r"""', 1)[1].split('"""', 1)[0]
INK = (23, 48, 51)


class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


socketserver.TCPServer.allow_reuse_address = True
srv = socketserver.TCPServer(('127.0.0.1', PORT), functools.partial(Q, directory=str(WEB)))
threading.Thread(target=srv.serve_forever, daemon=True).start()

# a sheet of paper with the wordmark and the friends placed on it; sizes and places in pixels
POSTER = """([bg, friends, W, H, word, fr]) => {
  [...document.body.children].forEach(n => { if (n.tagName !== 'STYLE' && n.id !== 'poster') n.style.display = 'none'; });
  document.querySelectorAll('#poster, #poster-css').forEach(n => n.remove());
  const st = document.createElement('style'); st.id = 'poster-css';
  st.textContent = `
  #poster{position:fixed;left:0;top:0;width:${W}px;height:${H}px;overflow:hidden;z-index:999;background:url(${bg});display:block!important}
  #poster .wordmark{position:absolute;left:${word.x}px;top:${word.y}px;font-size:${word.size}px;transform:translateX(-50%)}
  #poster .wordmark span{-webkit-text-stroke:${word.size * .045}px var(--ink);text-shadow:0 ${word.size * .065}px 0 var(--ink)}
  #poster .friends{position:absolute;left:${fr.x}px;top:${fr.y}px;width:${fr.w}px;transform:translateX(-50%)}`;
  const p = document.createElement('div'); p.id = 'poster';
  p.innerHTML = (word.size ? `<h1 class="wordmark">${[...'Reefturn'].map(c => `<span>${c}</span>`).join('')}</h1>` : '') + (fr.w ? `<img class="friends" src="${friends}">` : '');
  document.head.appendChild(st); document.body.appendChild(p);
  return Promise.all([...p.querySelectorAll('img')].map(i => i.decode()));
}"""

# name: (W, H, wordmark centre x, top y, size, friends centre x, top y, width)
COVERS = {
    'cover-landscape-1920x1080.png': (1920, 1080, 520, 400, 220, 1440, 170, 760),
    'cover-portrait-800x1200.png': (800, 1200, 400, 800, 150, 400, 130, 680),
    'cover-square-800x800.png': (800, 800, 400, 560, 140, 400, 40, 560),
}
# the opening frame of each video is its cover, drawn at the video's size
VIDEO_COVERS = {
    'landscape': (1920, 1080, 520, 400, 220, 1440, 170, 760),
    'portrait': (1080, 1620, 540, 1080, 202, 540, 175, 918),
}
# behind the gameplay: the wordmark and friends either side of the game (landscape) or just the paper (portrait)
VIDEO_BACKS = {
    'landscape': (1920, 1080, 360, 150, 128, 1530, 470, 560),
    'portrait': (1080, 1620, 0, 0, 0, 0, 0, 0),
}
GAME_BOX = {'landscape': (960, 1000), 'portrait': (540, 1540)}   # centre x and height of the game footage


def png(data_url):
    return Image.open(io.BytesIO(base64.b64decode(data_url.split(',', 1)[1])))


with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
    tmp = pathlib.Path(tmp)
    b = pw.chromium.launch()
    pg = b.new_page(viewport={'width': 1200, 'height': 900})
    pg.goto(f'http://127.0.0.1:{PORT}/'); pg.wait_for_timeout(1200)
    pg.evaluate("() => Promise.all([document.fonts.load('900 80px Grandstander'), document.fonts.ready])")
    draw = lambda **o: pg.evaluate(DRAW, o)
    friends = draw(size=1140, w=1200, h=1140, scale=.86, bg=False, fg=True, title=False)
    fim = png(friends).convert('RGBA'); fim = fim.crop(fim.getbbox())
    buf = io.BytesIO(); fim.save(buf, 'PNG'); friends = 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode()

    def poster(W, H, wx, wy, ws, fx, fy, fw):
        bg = draw(size=max(W, H), w=W, h=H, scale=.6, bg=True, fg=False, title=False)
        pg.set_viewport_size({'width': W, 'height': H})
        pg.evaluate(POSTER, [bg, friends, W, H, {'x': wx, 'y': wy, 'size': ws}, {'x': fx, 'y': fy, 'w': fw}])
        pg.wait_for_timeout(250)
        return Image.open(io.BytesIO(pg.screenshot(clip={'x': 0, 'y': 0, 'width': W, 'height': H}))).convert('RGB')

    for name, spec in COVERS.items():
        poster(*spec).save(OUT / name)
        print('wrote', name)
    for kind in ('landscape', 'portrait'):
        poster(*VIDEO_COVERS[kind]).save(tmp / f'{kind}-cover.png')
        back = poster(*VIDEO_BACKS[kind])
        # an inked frame for the footage, sitting on its shadow, drawn onto the background
        cx, gh = GAME_BOX[kind]; gw = round(gh * 886 / 1920 / 2) * 2
        x0, y0 = cx - gw // 2, (back.height - gh) // 2
        d = ImageDraw.Draw(back); bw = 8
        d.rounded_rectangle((x0 - bw, y0 - bw + 10, x0 + gw + bw, y0 + gh + bw + 10), 30, fill=INK)
        d.rounded_rectangle((x0 - bw, y0 - bw, x0 + gw + bw, y0 + gh + bw), 30, fill=INK)
        back.save(tmp / f'{kind}-back.png')
        (tmp / f'{kind}.txt').write_text(f'{x0} {y0} {gw} {gh}')
    b.close()
    srv.shutdown()

    # the gameplay: the trailer's first four scenes joined without re-encoding
    lst = tmp / 'list.txt'
    lst.write_text(''.join(f"file '{(SCENES / f's{i}.mp4').resolve()}'\n" for i in range(1, 5)))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', str(lst), '-c', 'copy', str(tmp / 'game.mp4')], check=True)
    for kind, (W, H) in {'landscape': (1920, 1080), 'portrait': (1080, 1620)}.items():
        x0, y0, gw, gh = map(int, (tmp / f'{kind}.txt').read_text().split())
        # the cover holds for a second, then dissolves into the game playing inside its frame
        fc = (f'[0:v]format=yuv420p,fps=30,trim=duration=1.4,setpts=PTS-STARTPTS[c];'
              f'[2:v]scale={gw}:{gh},format=yuv420p,fps=30[g];'
              f'[1:v]format=yuv420p,fps=30[b];[b][g]overlay={x0}:{y0}:shortest=1,setsar=1[p];'
              f'[c][p]xfade=transition=fade:duration=0.4:offset=1.0,format=yuv420p[v]')
        dst = OUT / f'preview-{kind}-{W}x{H}.mp4'; part = dst.with_name('_part-' + dst.name)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-loop', '1', '-framerate', '30', '-t', '1.4', '-i', str(tmp / f'{kind}-cover.png'),
                        '-loop', '1', '-framerate', '30', '-i', str(tmp / f'{kind}-back.png'), '-i', str(tmp / 'game.mp4'),
                        '-filter_complex', fc, '-map', '[v]', '-an', '-c:v', 'libx264', '-crf', '20', '-preset', 'veryfast',
                        '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(part)], check=True)
        part.rename(dst)
        print('wrote', dst.name)
