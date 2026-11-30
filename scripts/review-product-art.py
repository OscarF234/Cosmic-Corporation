"""Validate product PNG exports and make read-only 64/160px review sheets.

Usage: python scripts/review-product-art.py snack
This only composites QA previews; it never modifies the actual illustrations.
"""
from pathlib import Path
import json
import math
import sys
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
department = sys.argv[1] if len(sys.argv) > 1 else 'snack'
jobs = json.loads((ROOT / 'art/product-art-jobs-v2.json').read_text('utf-8'))
manifest = json.loads((ROOT / 'art/product-art-v2.json').read_text('utf-8'))
names = {}
for job in jobs:
    # Rainbow Slushie intentionally belongs to both beverages and frozen goods.
    # The resolver shares the same artwork when both ID and name match.
    assert job['id'] not in names or names[job['id']] == job['name'], 'Conflicting product IDs'
    names[job['id']] = job['name']
assets = {asset['id']: asset for asset in manifest['assets']}
selected = [job for job in jobs if job['department'] == department and job['id'] in assets]
assert selected, f'No generated art for {department}'
output = ROOT / 'art/qa/products-v2'
output.mkdir(parents=True, exist_ok=True)
try:
    font = ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf', 12)
except OSError:
    font = ImageFont.load_default()

report = []
for job in selected:
    image = Image.open(ROOT / assets[job['id']]['runtime'])
    assert image.mode == 'RGBA' and image.size == (512, 512), job['id']
    alpha = image.getchannel('A')
    assert alpha.getextrema() == (0, 255), f"Missing transparency: {job['id']}"
    bounds = alpha.point(lambda value: 255 if value > 8 else 0).getbbox()
    assert bounds and 408 <= max(bounds[2]-bounds[0], bounds[3]-bounds[1]) <= 412, job['id']
    report.append({'id': job['id'], 'size': image.size, 'bounds': bounds, 'mode': image.mode})

for size, columns, rows, suffix in [(64, 10, selected, 'all-64'), (160, 4, selected[:12], 'sample-160')]:
    cell_width, cell_height = size+48, size+60
    sheet = Image.new('RGBA', (columns*cell_width, math.ceil(len(rows)/columns)*cell_height), '#102638')
    draw = ImageDraw.Draw(sheet)
    for index, job in enumerate(rows):
        x, y = index % columns*cell_width, index//columns*cell_height
        image = Image.open(ROOT / assets[job['id']]['runtime']).resize((size, size), Image.Resampling.LANCZOS)
        sheet.alpha_composite(image, (x+24, y+8))
        name = job['name']
        words, lines, line = name.split(), [], ''
        for word in words:
            candidate = (line+' '+word).strip()
            if draw.textlength(candidate, font=font) > cell_width-8:
                lines.append(line)
                line = word
            else:
                line = candidate
        lines.append(line)
        draw.multiline_text((x+4, y+size+14), '\n'.join(lines[:3]), font=font, fill='#d9eee7', spacing=1)
    sheet.save(output / f'{department}-{suffix}.png')
(output / f'{department}-validation.json').write_text(json.dumps(report, indent=2)+'\n', encoding='utf-8')
print(json.dumps({'department': department, 'validated': len(selected), 'reviewDirectory': str(output)}))
