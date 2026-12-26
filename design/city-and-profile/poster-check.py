"""Reads every poster's code back, as saved and after a bad black-and-white print: python3 poster-check.py <folder>. Needs opencv-python-headless and zxing-cpp.
The print: A5 on a 600 dpi black-and-white laser (dots for greys, 106 lines an inch, ink that spreads a dot). The copy: a photocopy of it, which knows only black and white. Then a phone's photo of the copy: 1/4 size, turned 7 degrees, out of focus, badly lit, noisy."""
import sys
from pathlib import Path
import cv2, numpy as np, zxingcpp
WANT = 'https://clozest.in/s/SREE24'
def reads(i):
    z = [x.text for x in zxingcpp.read_barcodes(i)]
    o, _, _ = cv2.QRCodeDetector().detectAndDecode(i)
    return ('zxing ' + ('ok' if WANT in z else 'NO'), 'opencv ' + ('ok' if o == WANT else 'NO'))
def printed(i):
    g = cv2.cvtColor(i, cv2.COLOR_BGR2GRAY).astype(np.float32)
    g = cv2.resize(g, None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC)
    y, x = np.mgrid[0:g.shape[0], 0:g.shape[1]].astype(np.float32); k = 2 * np.pi / 5.66 * 0.7071
    dots = np.where(g > 127.5 + 122 * (np.cos((x + y) * k) + np.cos((x - y) * k)) / 2, 255, 0).astype(np.uint8)
    return cv2.resize(cv2.erode(dots, cv2.getStructuringElement(cv2.MORPH_CROSS, (3, 3))), None, fx=0.5, fy=0.5, interpolation=cv2.INTER_AREA)
def copied(i):
    g = cv2.cvtColor(i, cv2.COLOR_BGR2GRAY).astype(np.float32)
    bayer = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]], np.float32) * 16 + 8
    dots = np.where(g > np.tile(bayer, (g.shape[0] // 4 + 1, g.shape[1] // 4 + 1))[:g.shape[0], :g.shape[1]], 255, 0).astype(np.uint8)
    return cv2.erode(dots, np.ones((3, 3), np.uint8))
def photo(i):
    h, w = i.shape[:2]
    s = cv2.resize(i, (w // 4, h // 4), interpolation=cv2.INTER_AREA).astype(np.float32) * 0.55 + 45
    h, w = s.shape
    s = cv2.warpAffine(s, cv2.getRotationMatrix2D((w / 2, h / 2), 7, 0.9), (w, h), borderValue=110)
    s = cv2.GaussianBlur(s, (0, 0), 1.1) * np.linspace(0.65, 1, w)[None, :]
    return np.clip(s + np.random.default_rng(1).normal(0, 7, s.shape), 0, 255).astype(np.uint8)
bad = 0
for f in sorted(Path(sys.argv[1]).glob('p11*.png')):
    if f.name.count('.') > 2: continue
    i = cv2.imread(str(f)); p = printed(i); c = copied(i); ph = photo(c)
    cv2.imwrite(str(f.with_suffix('.print.png')), p); cv2.imwrite(str(f.with_suffix('.copy.png')), c); cv2.imwrite(str(f.with_suffix('.photo.png')), ph)
    r = [reads(i), reads(p), reads(c), reads(ph)]; bad += any('NO' in x for y in r for x in y)
    print(f.name, '| saved:', *r[0], '| printed:', *r[1], '| copied:', *r[2], '| photo of the copy:', *r[3])
sys.exit(bad)
