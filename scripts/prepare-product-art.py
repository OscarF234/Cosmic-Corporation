"""Normalize approved generated PNGs. Never paints or fabricates product art."""
from pathlib import Path
from PIL import Image
import json
import shutil
import sys

ROOT = Path(__file__).resolve().parents[1]
manifest_path = sys.argv[1] if len(sys.argv) > 1 else 'art/product-art-v1.json'
manifest = json.loads((ROOT / manifest_path).read_text(encoding='utf-8'))
for asset in manifest['assets']:
    source, output = ROOT / asset['source'], ROOT / asset['runtime']
    source.parent.mkdir(parents=True, exist_ok=True)
    output.parent.mkdir(parents=True, exist_ok=True)
    if not source.exists():
        shutil.copy2(asset['generatedOrigin'], source)
    image = Image.open(source).convert('RGBA')
    assert image.getchannel('A').getextrema()[0] == 0, f"Missing transparency: {source}"
    bounds = image.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox()
    assert bounds, f"Empty asset: {source}"
    image = image.crop(bounds)
    image.thumbnail((410, 410), Image.Resampling.LANCZOS)
    canvas = Image.new('RGBA', (512, 512))
    canvas.alpha_composite(image, ((512-image.width)//2, (512-image.height)//2))
    canvas.save(output, optimize=True)
    print(f"Prepared {asset['id']}: RGBA 512px / 80% framing")
