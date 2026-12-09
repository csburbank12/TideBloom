#!/usr/bin/env python3
"""Rebuild www/index.html (the game the apps and the website ship) from the sources in game/src.

    python3 game/tools/make_www.py

It inlines the scripts into one page, swaps the Google Fonts link for the local Grandstander files in
www/fonts, and adds the app icons, web-app manifest and offline support. The fonts, icons and
manifest already in www/ are kept as they are. Then push: the website rebuilds itself, and the
next Codemagic builds pick the new game up through `npx cap sync`.
"""
import datetime, hashlib, pathlib, re

game = pathlib.Path(__file__).resolve().parent.parent
src = game / 'src'
www = game.parent / 'www'

html = (src / 'index.html').read_text(encoding='utf-8')
core = (src / 'engine.js').read_text(encoding='utf-8') + '\n' + (src / 'levels.js').read_text(encoding='utf-8')
ui = '\n'.join((src / f).read_text(encoding='utf-8') for f in ['art.js', 'audio.js', 'view.js', 'demo.js', 'meta.js', 'style.js', 'life.js', 'spectacle.js', 'daily.js', 'ui.js'])
# build id = date + content hash, visible in the device report
stamp = datetime.date.today().strftime('%Y%m%d') + '-' + hashlib.sha1((core + ui + html).encode()).hexdigest()[:7]
ui = ui.replace("'TIDEBLOOM_BUILD'", repr(stamp))
assert '</script' not in core and '</script' not in ui, 'a source file contains </script'
html = html.replace('<!--SCRIPTS-->', f"<script>\n{core}\n</script>\n<script>\n(function () {{\n'use strict';\n{ui}\n}})();\n</script>")

fonts_re = re.compile(r'<link rel="preconnect" href="https://fonts.googleapis.com">\s*<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\s*<link href="https://fonts.googleapis.com/css2\?family=[^"]*" rel="stylesheet">')
assert fonts_re.search(html), 'Google Fonts link not found in src/index.html'
head_extra = '''<link rel="stylesheet" href="fonts/grandstander.css">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" type="image/png" sizes="32x32" href="icons/favicon-32.png">
<link rel="icon" type="image/png" sizes="16x16" href="icons/favicon-16.png">
<link rel="apple-touch-icon" href="icons/apple-touch-icon-180.png">
<meta name="description" content="Draw chains of glowing sea creatures and choose which way the tide falls. A calm, clever puzzle game with no ads and no timers.">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Reefturn">
<!-- Optional analytics: uncomment and point at an HTTPS endpoint you control (see LAUNCH.md, "Analytics").
<meta name="tidebloom-telemetry" content="https://your-endpoint.example/tidebloom">
-->'''
html = fonts_re.sub(lambda m: head_extra, html, count=1)
assert html.count('</body>') == 1
html = html.replace('</body>', '''<script>
/* offline support for the web build; skipped inside the native app shell, where files ship with the app */
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !window.Capacitor)
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
</script>
</body>''')

for need in ['fonts/grandstander.css', 'manifest.webmanifest', 'icons/icon-192.png']:
    assert (www / need).exists(), f'www/{need} is missing'
(www / 'index.html').write_text(html, encoding='utf-8')
print(f'www/index.html rebuilt: {len(html) // 1024} KB, build {stamp}')
