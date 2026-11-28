"""Validate product PNG deliverables and build same-size review sheets.

This only reads artwork and writes reports under art/qa/products-v2.
"""
from pathlib import Path
import hashlib
import json
import math
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(__file__).resolve().parent
assets = json.loads((ROOT / 'art/product-art-v2.json').read_text(encoding='utf-8'))['assets']
jobs = json.loads((ROOT / 'art/product-art-jobs-v2.json').read_text(encoding='utf-8'))
by_id = {job['id']: job for job in jobs}
assert len({a['id'] for a in assets}) == len(assets), 'Duplicate product IDs'
assert set(a['id'] for a in assets) <= by_id.keys(), 'Unknown product IDs'
font = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 15)
small = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 12)
title_font = ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf', 22)
hashes = {}
checked = []
for asset in assets:
    path = ROOT / asset['runtime']
    with Image.open(path) as im:
        assert im.format == 'PNG' and im.mode == 'RGBA', str(path)
        assert im.size == (512, 512), str(path)
        alpha = im.getchannel('A')
        assert alpha.getextrema() == (0, 255), str(path)
        bounds = alpha.point(lambda value: 255 if value > 8 else 0).getbbox()
        assert bounds and max(bounds[2]-bounds[0], bounds[3]-bounds[1]) == 410, (asset['id'], bounds)
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    assert digest not in hashes, (asset['id'], hashes.get(digest))
    hashes[digest] = asset['id']
    checked.append(asset['id'])

sheets = []
for department in dict.fromkeys(job['department'] for job in jobs):
    available = [a for a in assets if a['department'] == department]
    if not available:
        continue
    available.sort(key=lambda a: by_id[a['id']]['index'])
    width, row_height, columns = 1800, 216, 6
    sheet = Image.new('RGB', (width, 78 + math.ceil(len(available)/columns)*row_height), '#0c162b')
    draw = ImageDraw.Draw(sheet)
    draw.text((20, 14), f"{by_id[available[0]['id']]['departmentName']} — {len(available)} / 50 new PNGs", font=title_font, fill='#d8fff0')
    draw.text((20, 45), 'Each product shown at 128 px and 64 px; original illustrations remain unmodified.', font=font, fill='#a5b7d0')
    for index, asset in enumerate(available):
        x, y = (index % columns)*300, 78 + (index//columns)*row_height
        draw.rectangle((x+5,y+3,x+294,y+210), outline='#29394f')
        image = Image.open(ROOT / asset['runtime']).convert('RGBA')
        for size, ox, oy in [(128,12,22),(64,178,55)]:
            sheet.paste(image.resize((size,size),Image.Resampling.LANCZOS), (x+ox,y+oy), image.resize((size,size),Image.Resampling.LANCZOS))
        draw.text((x+13,y+159), by_id[asset['id']]['name'], font=font, fill='#e8edf8')
        draw.text((x+13,y+184), f"#{by_id[asset['id']]['index']+1:02d}    128 px                 64 px", font=small, fill='#8197b4')
    filename = f'{department}-review.png'
    sheet.save(OUT / filename)
    sheets.append(filename)

report = {'checked': len(checked), 'target': len(jobs), 'checks': ['unique known product IDs', 'PNG / RGBA / 512 x 512', 'genuine alpha 0..255', '410 px visible framing', 'unique image file hashes'], 'reviewSheets': sheets}
(OUT / 'asset-validation.json').write_text(json.dumps(report, indent=2)+'\n',encoding='utf-8')
print(json.dumps(report))
