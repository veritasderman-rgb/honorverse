"""Dokončení oblohy a planet z Blenderu: hvězdy, zrno proti pásování, JPG pro počítač i telefon.

    python3 tools/svet.py <složka s obloha-N.png a planeta-N*.png>
"""
import io, os, sys
import numpy as np
from PIL import Image

ZDROJ = sys.argv[1]
VEN = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'svet')
os.makedirs(VEN, exist_ok=True)


def uloz(im, jmeno, limit, q=92):
    """JPG s nejvyšší kvalitou, která se vejde do limitu."""
    while True:
        b = io.BytesIO(); im.save(b, 'JPEG', quality=q, optimize=True, progressive=True, subsampling=1)
        if len(b.getvalue()) <= limit or q <= 50: break
        q -= 3
    open(os.path.join(VEN, jmeno), 'wb').write(b.getvalue())
    print(jmeno, im.size, len(b.getvalue()) // 1000, 'kB, q', q)


def hvezdy(a, rng, pocet):
    """Jemné hvězdy rovnoměrně po kouli (v obrazu se u pólů roztahují do šířky)."""
    h, w, _ = a.shape
    y = np.arccos(rng.uniform(-1, 1, pocet)) / np.pi * (h - 1)
    x = rng.uniform(0, w, pocet)
    jas = rng.pareto(2.4, pocet) * 22 + 10
    jas = np.minimum(jas, 130)
    ton = np.array([[1, .92, .82], [.82, .9, 1], [1, 1, 1]])[rng.integers(0, 3, pocet)]
    for px, py, j, t in zip(x, y, jas, ton):
        sir = 1 / max(0.12, np.sin(np.pi * (py + .5) / h))
        rx = int(np.ceil(sir)) + 1
        xs = np.arange(int(px) - rx, int(px) + rx + 1); ys = np.arange(max(0, int(py) - 1), min(h, int(py) + 3))
        g = np.exp(-(((xs - px) / (.62 * sir)) ** 2))[None, :] * np.exp(-(((ys - py) / .62) ** 2))[:, None]
        a[np.ix_(ys, xs % w)] += (g * j)[..., None] * t
    return a


if __name__ == '__main__':
    for n in (1, 2, 3):
        cesta = os.path.join(ZDROJ, f'obloha-{n}.png')
        if not os.path.exists(cesta): continue
        plna = Image.open(cesta).convert('RGB')
        for im, jmeno, limit, pocet in ((plna, f'obloha-{n}.jpg', 900_000, 5200), (plna.resize((plna.width // 2, plna.height // 2), Image.LANCZOS), f'obloha-{n}-m.jpg', 300_000, 2200)):
            rng = np.random.default_rng(n * 101)
            a = hvezdy(np.asarray(im, np.float32).copy(), rng, pocet)
            zrno = rng.triangular(-1.8, 0, 1.8, a.shape[:2]).astype(np.float32)
            a += zrno[..., None]
            uloz(Image.fromarray(np.clip(a + .5, 0, 255).astype(np.uint8)), jmeno, limit)
    for n in (1, 2, 3):
        for pripona, limit in (('', 600_000), ('-mraky', 450_000)):
            cesta = os.path.join(ZDROJ, f'planeta-{n}{pripona}.png')
            if os.path.exists(cesta):
                uloz(Image.open(cesta).convert('RGB'), f'planeta-{n}{pripona}.jpg', limit)
