"""Validate crafted PNGs and composite size-review sheets without changing assets."""
from pathlib import Path
import json
import math
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
manifest = json.loads((ROOT / 'art/crafted-industry-v2.json').read_text('utf-8'))
assets = manifest['assets']
output = ROOT / 'art/qa/crafted-industry-v2'
output.mkdir(parents=True, exist_ok=True)
font = ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf', 12)
report = []
for asset in assets:
    with Image.open(ROOT / asset['runtime']) as image:
        assert image.mode == 'RGBA' and image.size == (512, 512), asset['id']
        alpha = image.getchannel('A')
        assert alpha.getextrema() == (0, 255), asset['id']
        box = alpha.point(lambda a: 255 if a > 8 else 0).getbbox()
        assert box and 408 <= max(box[2]-box[0], box[3]-box[1]) <= 412, asset['id']
        report.append({'id': asset['id'], 'name': asset['name'], 'bounds': box})

def sheet(rows, size, columns, filename):
    width, height = max(132, size+32), size+66
    canvas = Image.new('RGBA', (width*columns, math.ceil(len(rows)/columns)*height), '#102638')
    draw = ImageDraw.Draw(canvas)
    for i, asset in enumerate(rows):
        x, y = i % columns*width, i//columns*height
        with Image.open(ROOT / asset['runtime']) as original:
            icon = original.resize((size,size), Image.Resampling.LANCZOS)
        canvas.alpha_composite(icon, (x+(width-size)//2, y+6))
        lines, line = [], ''
        for word in asset['name'].split():
            candidate = (line+' '+word).strip()
            if draw.textlength(candidate, font=font) > width-12:
                lines.append(line)
                line = word
            else:
                line = candidate
        lines.append(line)
        draw.multiline_text((x+6,y+size+12), '\n'.join(lines), font=font, fill='#d9eee7', spacing=1)
    canvas.save(output / filename)

sheet(assets, 64, 9, 'all-64.png')
for start in range(0,len(assets),24):
    sheet(assets[start:start+24], 160, 6, f'preview-160-{start//24+1}.png')
(output / 'validation.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
print(json.dumps({'validated':len(report),'directory':str(output)}))
