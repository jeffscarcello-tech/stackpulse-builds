#!/usr/bin/env python3
"""Builds dist/app.json + dist/build.txt for the StackPulse auto-updater."""
import json, base64, subprocess, os, re
here = os.path.dirname(os.path.abspath(__file__)); out = os.path.join(here, '..', 'dist'); os.makedirs(out, exist_ok=True)
v = json.load(open(os.path.join(here, 'version.json')))
build, label = v['build'], v['label']
from whatsnew import whats_new
news_head, news_sw = whats_new(here, build, 'stackpulse_lastbuild')   # the lines at Update now (news.json)
assert re.fullmatch(r'[A-Za-z0-9._-]{3,40}', build), 'bad build name'
assert "'" not in label and '"' not in label, 'no quotes in label'
sub = lambda t: t.replace('__BUILD__', build).replace('__LABEL__', label)
html = sub(open(os.path.join(here, 'index.html')).read())
# shared JS files are inlined where the page says /*__INCLUDE name.js__*/
def include(m):
    t = sub(open(os.path.join(here, m.group(1))).read())
    if m.group(1).endswith('meta.js'): t = re.sub(r'^export ', '', t, flags=re.M)   # the Worker imports it as a module; the page uses it as plain script
    assert '</script' not in t
    return t
html = re.sub(r'/\*__INCLUDE ([a-z/]+\.js)__\*/', include, html)
sw = sub(open(os.path.join(here, 'sw.js')).read())
html = html.replace('</head>', news_head + '</head>', 1); sw += news_sw
svg = open(os.path.join(here, 'icon.svg')).read()
def png(size, square=False):
    src = svg.replace('rx="112" ', '') if square else svg
    r = subprocess.run(['rsvg-convert', '-w', str(size), '-h', str(size)], input=src.encode(), capture_output=True, check=True)
    return base64.b64encode(r.stdout).decode()
manifest = json.dumps({ 'name': 'StackPulse', 'short_name': 'StackPulse', 'start_url': '/', 'scope': '/', 'display': 'standalone',
  'orientation': 'any', 'background_color': '#0b0820', 'theme_color': '#0b0820',
  'icons': [ {'src': f'/icon-192.png?v={build}', 'sizes': '192x192', 'type': 'image/png'},
             {'src': f'/icon-512.png?v={build}', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'any maskable'} ] })
assert '__BUILD__' not in html and '__LABEL__' not in html and '__INCLUDE' not in html
assert html.count(build) >= 1 and sw.count(build) >= 1
app = { 'app': 'stackpulse', 'build': build, 'label': label, 'html': html, 'sw': sw, 'manifest': manifest, 'icon_svg': svg,
        'i192': png(192), 'i512': png(512, True), 'apple': png(180, True), 'files': {} }
json.dump(app, open(os.path.join(out, 'app.json'), 'w'))
open(os.path.join(out, 'build.txt'), 'w').write(build + '\n')
open(os.path.join(out, 'index.html'), 'w').write(html)
print('built', build, label, len(json.dumps(app)), 'bytes')
