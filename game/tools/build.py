#!/usr/bin/env python3
"""Inline all sources into one self-contained dist/index.html."""
import datetime, hashlib, pathlib, re
root = pathlib.Path(__file__).resolve().parent.parent
src = root / 'src'
html = (src / 'index.html').read_text()
core = (src / 'engine.js').read_text() + '\n' + (src / 'levels.js').read_text()
game = '\n'.join((src / f).read_text() for f in ['art.js', 'audio.js', 'view.js', 'demo.js', 'meta.js', 'style.js', 'life.js', 'spectacle.js', 'daily.js', 'ui.js'])
# build id = date + content hash, visible in telemetry and the device report
stamp = datetime.date.today().strftime('%Y%m%d') + '-' + hashlib.sha1((core + game + html).encode()).hexdigest()[:7]
game = game.replace("'TIDEBLOOM_BUILD'", repr(stamp))
scripts = f"<script>\n{core}\n</script>\n<script>\n(function () {{\n'use strict';\n{game}\n}})();\n</script>"
out = html.replace('<!--SCRIPTS-->', scripts)
assert '</script' not in core.replace('</script>', '') and '</script' not in game
(root / 'dist').mkdir(exist_ok=True)
(root / 'dist' / 'index.html').write_text(out)
print('built', len(out) // 1024, 'KB', stamp)
