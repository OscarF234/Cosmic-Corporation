"""Record the expanded art queue after a built-in generation quota stop."""
import json
from datetime import datetime, timezone
from pathlib import Path

root = Path(__file__).resolve().parents[3]
def read(name):
    return json.loads((root / name).read_text('utf-8'))
def write(name, value):
    (root / name).write_text(json.dumps(value, indent=2, ensure_ascii=False)+'\n', encoding='utf-8')

progress = read('art/product-art-progress-v2.json')
remaining = progress['remaining']
jobs = read('art/product-art-jobs-v2.json')
hints = read('art/product-art-furniture-hints-v2.json')['hints']
style = read('art/product-art-prompt-guidance-v2.json')['style']
prepared = []
for job in jobs:
    if job['id'] not in remaining or job['department'] != 'furniture':
        continue
    prompt = (style + '\nInput image is the approved collection STYLE reference only. Create a new matching product.\n'
        'Home Haven furniture collectible: one compact recognizable furnishing, sturdy simplified construction, broad material planes and minimal functional details. Gentle three-quarter angle consistent with the reference collection, no interior environment.\n'
        f"Subject: {job['name']}. {hints[job['id']]}\n"
        'One centered product largest dimension 76% canvas, balanced transparent padding. NO people, humanoids, faces, hands, room backdrop, exterior halo, bloom, haze, ground shadow, loose particles, text or logos. Transparent RGBA.')
    prepared.append({**job, 'prompt': prompt})
reset = '2026-12-01T15:41:57Z'
write('art/product-art-resume-v2.json', {
    'status': 'usage-limit-reached',
    'updatedAt': datetime.now(timezone.utc).isoformat(),
    'ready': progress['ready'], 'target': progress['target'],
    'uniquePNGs': len(read('art/product-art-v2.json')['assets']),
    'remaining': remaining,
    'departments': progress['departments'],
    'nextProductIds': remaining[:12],
    'styleReference': 'art/source/products-v2/apple.png',
    'scope': 'All 30 departments: original nine complete; 21 additional departments authorized.',
    'lastApprovedBatch': '075',
    'toolLimit': {'type': 'usage_limit_reached', 'resetsAtUTC': reset, 'resetsAtEastern': 'December 1, 2026, 10:41:57 AM EST'},
    'notes': [
        '170 of 1050 additional products imported: vegetables 50, plants 50, cosmetics 50, furniture 20.',
        'Furniture batches 074 and 075 are partial. Do not regenerate successful entries or assume contiguous completion.',
        'Resume with furniture-grand-piano. 30 remaining furniture prompts are prepared; later departments still need subject-specific prompts.',
        'Continue using the built-in image generator, one transparent PNG per product, same Apple style reference. Do not substitute CLI or procedural artwork.',
        'User approved the focused UI pending-art visibility hook. Registered new images now appear without changing catalog data or saves.',
        'Another agent shares this workspace. Only edit art, art registry and QA; ask before any further shared UI or gameplay edits.',
        'Current QA: 619 unique PNGs, 620 product entries, 170 newly visible entries; PNG/alpha/framing/hash checks and resolver checks passed. Live browser inspection unavailable in this run.'
    ]
})
write('art/product-art-pending-prompts-v2.json', {
    'status': 'usage-limit-reached', 'styleReference': 'art/source/products-v2/apple.png',
    'resetsAtUTC': reset, 'jobs': prepared,
    'notes': ['These 30 prompts cover the remaining Home Haven products only. The full remaining queue is in product-art-resume-v2.json. Other departments have not yet had subject-specific prompts authored.']
})
print(json.dumps({'ready': progress['ready'], 'remaining': len(remaining), 'preparedPrompts': len(prepared), 'next': remaining[0], 'reset': reset}))
