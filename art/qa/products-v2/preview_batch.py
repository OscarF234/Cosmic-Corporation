"""Read-only contact sheet for reviewing generated originals before registration."""
import json
import math
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parents[3]
batch_path = root / sys.argv[1]
assets = json.loads(batch_path.read_text('utf-8'))['assets']
sheet = Image.new('RGBA', (1120, math.ceil(len(assets) / 4) * 300), '#102638')
draw = ImageDraw.Draw(sheet)
font = ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf', 12)
for index, asset in enumerate(assets):
    image = Image.open(asset['generatedOrigin']).convert('RGBA')
    bounds = image.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox()
    assert bounds, asset['id']
    image = image.crop(bounds)
    image.thumbnail((204, 204), Image.Resampling.LANCZOS)
    x, y = index % 4 * 280, index // 4 * 300
    sheet.alpha_composite(image, (x + (280-image.width)//2, y+8+(204-image.height)//2))
    small = image.copy()
    small.thumbnail((51, 51), Image.Resampling.LANCZOS)
    sheet.alpha_composite(small, (x+110, y+220))
    draw.text((x+8, y+278), asset['id'].split('-', 1)[1], font=font, fill='#d9eee7')
output = root / 'art/qa/products-v2' / f'{batch_path.stem}-original-review.png'
sheet.save(output)
print(output)
