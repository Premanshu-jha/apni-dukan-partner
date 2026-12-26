"""The photographs (PNG) into shots/ (WebP): python3 shots.py <folder>. Pictures no longer taken go."""
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image
src, out = Path(sys.argv[1]), Path(__file__).parent / 'shots'
made = {f.stem + '.webp': f for f in src.glob('*.png')}
for old in out.glob('*.webp'):
    if old.name not in made: old.unlink()
with ThreadPoolExecutor(2) as pool: list(pool.map(lambda x: Image.open(x[1]).convert('RGB').save(out / x[0], quality=80, method=4), made.items()))
print(len(made), 'pictures')
