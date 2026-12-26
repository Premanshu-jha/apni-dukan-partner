"""Takes the customer app's own salon page (C3) into "See it as a customer": python3 pics.py <customer shots folder>. Its top bar (56 px at 2x) is cut off."""
import sys
from pathlib import Path
from PIL import Image
here = Path(__file__).parent / 'src/pics'
for a, b in [('c3-01-full.en', 'page-full.en'), ('c3-01-full.te', 'page-full.te'), ('c3-01-full.hi', 'page-full.hi'), ('c3-03-little-content.en', 'page-little.en')]:
    i = Image.open(Path(sys.argv[1]) / f'{a}.360.tall.webp').convert('RGB')
    i.crop((0, 112, i.width, i.height)).save(here / f'{b}.webp', quality=80)
