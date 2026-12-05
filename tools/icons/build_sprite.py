"""Build site/icons-<game>.webp sprites and site/icons.js from icons_b64.json.

icons_b64.json = {"poe1": {art_path: base64 webp 40x40}, "poe2": {...}}, art.json = names.js output.
The 40px webp images were made in a browser tab on web.poecdn.com (PoE1, /image/Art/2DItems/<path>.png?scale=1)
and cdn.poe2db.tw (PoE2, /image/Art/2DItems/<path>.webp): fetch same-origin, draw into a 40x40 OffscreenCanvas,
convertToBlob('image/webp'). See README.md.
"""
import json, base64, io, math, os, sys
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); site = os.path.join(here, '..', '..', 'site')
ic = json.load(open(sys.argv[1] if len(sys.argv) > 1 else 'icons_b64.json'))
art = json.load(open(sys.argv[2] if len(sys.argv) > 2 else 'art.json'))
out = {}
for g in ('poe1', 'poe2'):
    paths = sorted(ic[g]); cols = 20; rows = math.ceil(len(paths) / cols)
    sheet = Image.new('RGBA', (cols * 40, rows * 40), (0, 0, 0, 0)); pos = {}
    for i, p in enumerate(paths):
        sheet.paste(Image.open(io.BytesIO(base64.b64decode(ic[g][p]))).convert('RGBA'), ((i % cols) * 40, (i // cols) * 40)); pos[p] = i
    sheet.save(os.path.join(site, f'icons-{g}.webp'), 'WEBP', quality=88, method=6)
    out[g] = {'cols': cols, 'n': len(paths), 'names': {nm: pos[p] for nm, p in art[g].items() if p in pos}}
    print(g, len(paths), 'icons', len(out[g]['names']), 'names')
open(os.path.join(site, 'icons.js'), 'w').write(
    "// Currency art sprite index: name -> cell in icons-<game>.webp (40px cells). Art from GGG's game files via the\n"
    "// PoE CDN (web.poecdn.com) and poe2db's CDN, bundled so it works where external images are blocked.\n"
    "window.CURRENCY_ICONS = " + json.dumps(out, separators=(',', ':')) + ";\n")
