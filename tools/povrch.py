"""Dlaždice pro triplanární povrch lodí a kamenů: public/povrch/*.jpg. Zdroje CC0 z ambientCG a Poly Haven.
    python3 -I tools/povrch.py <složka se zdroji>
panel-*.jpg: R,G normála (OpenGL), B tón plátu × spáry (0,5 běžný plát). kamen.jpg barva, kamen-n.jpg normála v R,G."""
import sys, os
import numpy as np
from PIL import Image
from scipy import ndimage as nd
Z = sys.argv[1]; VEN = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../public/povrch'); os.makedirs(VEN, exist_ok=True)
def cti(f, g=False):
    a = np.asarray(Image.open(f).convert('L' if g else 'RGB'), dtype=np.float32)[:, :, None] if g else np.asarray(Image.open(f).convert('RGB'), dtype=np.float32)
    return a[..., 0] / 255 if g else a / 255
def rozmaz(a, s): return nd.gaussian_filter(a, s, mode='wrap')
def zmensi(a, x):
    """Zmenší a poskládá x×x, ať je na dlaždici dost plátů."""
    if x == 1: return a
    a = a[:a.shape[0] // x * x, :a.shape[1] // x * x]; m = a.reshape(a.shape[0] // x, x, a.shape[1] // x, x, *a.shape[2:]).mean((1, 3))
    return np.tile(m, (x, x) + (1,) * (a.ndim - 2))
def panel(id, ven, mez, sila, seed, sum_, x=1):
    d = f'{Z}/m{id}/MetalPlates{id}_1K-JPG_'
    n, h, r = cti(d + 'NormalGL.jpg'), cti(d + 'Displacement.jpg', True), cti(d + 'Roughness.jpg', True)
    n, h, r = (zmensi(a, x) for a in (n, h, r))
    h = (h - h.min()) / (np.ptp(h) + 1e-6); spara = np.clip((rozmaz(h, 14) - rozmaz(h, .6) - .04) / mez, 0, 1)
    # každému plátu vlastní tón: souvislé kusy mezi spárami (i přes okraj dlaždice)
    maska = spara < .25; k, pocet = nd.label(maska)
    for a, b in [(k[0], k[-1]), (k[:, 0], k[:, -1])]:
        for x, y in {(int(p), int(q)) for p, q in zip(a, b) if p and q}:
            if x != y: k[k == max(x, y)] = min(x, y); a = np.where(a == max(x, y), min(x, y), a); b = np.where(b == max(x, y), min(x, y), b)
    rng = np.random.default_rng(seed); tony = rng.uniform(-.11, .11, pocet + 1); vel = np.bincount(k.ravel(), minlength=pocet + 1)
    print(id, 'plátů', int((vel > 2000).sum()) - 1)
    ton = tony[k]; ton = np.where(maska, ton, 0)
    r2 = r - rozmaz(r, 40); b = .5 + ton + np.clip(r2 * sum_, -.1, .1); b = b * (1 - spara) + .13 * spara; b = rozmaz(b, .5)
    nx, ny = (n[..., 0] - .5) * sila + .5, (n[..., 1] - .5) * sila + .5
    nx += .5 - nx.mean(); ny += .5 - ny.mean()
    uloz(np.dstack([nx, ny, b]), ven, 88)
def uloz(a, ven, q=86):
    f = os.path.join(VEN, ven); Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f, quality=q, subsampling=0); print(ven, a.shape, os.path.getsize(f) // 1000, 'kB')
panel('008', 'panel-a.jpg', .2, 1.0, 3, .5)
panel('002', 'panel-b.jpg', .12, 1.1, 5, .35, 2)
# kámen: barva a hrubý reliéf ze skály, jemný prach a krátery z měsíčního povrchu
PH = sys.argv[2] if len(sys.argv) > 2 else None
if PH:
    b, m = cti(f'{PH}/rock_boulder_dry_Diffuse.jpg'), cti(f'{PH}/moon_01_Diffuse.jpg')
    j = b.mean(2, keepdims=True); b = j + (b - j) * .3; b = b / rozmaz(j[..., 0], 120)[..., None]; m = m / m.mean((0, 1))
    uloz(np.clip((b ** 1.25) * m * np.array([.345, .332, .322]), .03, .8), 'kamen.jpg', 84)
    a, c = cti(f'{PH}/rock_boulder_dry_nor_gl.jpg') - .5, cti(f'{PH}/moon_01_nor_gl.jpg') - .5
    n = a[..., :2] * 1.25 + c[..., :2] * .8; n -= n.mean((0, 1)); uloz(np.dstack([n[..., 0] + .5, n[..., 1] + .5, np.ones(n.shape[:2])]), 'kamen-n.jpg', 80)

# menší dlaždice pro telefon (-m)
for f in sorted(os.listdir(VEN)):
    if f.endswith('.jpg') and not f.endswith('-m.jpg'):
        Image.open(os.path.join(VEN, f)).resize((512, 512), Image.LANCZOS).save(os.path.join(VEN, f[:-4] + '-m.jpg'), quality=82, optimize=True)
