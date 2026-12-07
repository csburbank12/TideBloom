#!/usr/bin/env python3
"""Packs the game for CrazyGames from the shipped build in www/.

    python3 game/tools/make_www.py          (first, if game/src changed)
    python3 game/tools/make_crazygames.py

Writes store/crazygames/reefturn-crazygames.zip: index.html at the top of the zip, plus the fonts it uses.
The portal copy differs from the website copy in a few ways CrazyGames asks for:
- the page is marked data-portal="crazygames", so shared results carry no link to another website
  (the game reads this; see PORTAL in ui.js)
- no web-app manifest, install tags or offline service worker: CrazyGames hosts and wraps the game itself
- only relative paths, no requests to other sites
Upload the zip in the CrazyGames Developer Portal (HTML5, portrait). See store/crazygames/SUBMIT.md.
"""
import pathlib, re, zipfile

repo = pathlib.Path(__file__).resolve().parents[2]
www = repo / 'www'
out = repo / 'store' / 'crazygames'
out.mkdir(parents=True, exist_ok=True)

html = (www / 'index.html').read_text(encoding='utf-8')
assert html.startswith('<!DOCTYPE html>')
html, n = re.subn(r'<html lang="en"[^>]*>', '<html lang="en" data-portal="crazygames">', html, count=1)
assert n == 1, 'no <html lang="en"> tag'
for pat in [r'<link rel="manifest"[^>]*>\n?', r'<meta name="apple-mobile-web-app-[^>]*>\n?', r'<meta name="mobile-web-app-capable"[^>]*>\n?',
            r'<link rel="apple-touch-icon"[^>]*>\n?', r'<link rel="icon"[^>]*>\n?']:
    html = re.sub(pat, '', html)
sw = re.compile(r"<script>\n/\* offline support for the web build.*?</script>\n", re.S)
html, n = sw.subn('', html)
assert n == 1, 'offline support snippet not found'
# nothing may reach outside the zip: no absolute paths, no other hosts (the svg namespace is not a request)
for m in re.finditer(r'(?:src|href)="([^"]+)"', html):
    u = m.group(1)
    assert not u.startswith(('/', 'http:', 'https:', '//')), 'outside reference: ' + u
for host in re.findall(r'https?://[\w.-]+', html):
    assert host in ('http://www.w3.org', 'https://your-endpoint.example', 'https://csburbank12.github.io'), 'outside host: ' + host

files = {'index.html': html.encode('utf-8')}
for f in sorted((www / 'fonts').iterdir()):
    if f.name.startswith('grandstander') or f.name == 'OFL-LICENSE-grandstander.txt':
        files['fonts/' + f.name] = f.read_bytes()
zp = out / 'reefturn-crazygames.zip'
with zipfile.ZipFile(zp, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for name, data in files.items():
        z.writestr(name, data)
total = sum(len(d) for d in files.values())
print(f'{zp.relative_to(repo)}: {len(files)} files, {total // 1024} KB unpacked, {zp.stat().st_size // 1024} KB zipped')
