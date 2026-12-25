"""Mapy planet a obloha pro hru: ze skutečných dat udělá rozumně velké soubory do public/svet.

    python3 -I tools/svet_mapy.py <složka se staženými zdroji> [zeme mars jupiter saturn obloha]

Zdroje (licence viz public/svet/LICENCE.txt):
  https://www.solarsystemscope.com/textures/download/  8k_earth_daymap.jpg 8k_earth_nightmap.jpg 8k_earth_clouds.jpg
      8k_earth_normal_map.tif 8k_earth_specular_map.tif 8k_mars.jpg 8k_jupiter.jpg 8k_saturn.jpg 8k_saturn_ring_alpha.png
  NASA GIBS WMS (EPSG:4326, výřez Evropy -25..55 v. d., 25..70 s. š. po čtyřech dlaždicích 4096x2304, řádek+sloupec):
      den-RS.png BlueMarble_NextGeneration 2004-08-01, noc-RS.png VIIRS_Black_Marble 2016-01-01,
      oblaka-RS.jpeg VIIRS_NOAA20_CorrectedReflectance_TrueColor 2022-06-18
  NASA PDS MOLA MEGDR: megt90n000eb.img jako mola16.img, megt00n180gb.img, megt90n180gb.img
  NASA SVS 4851: milkyway_2020_4k.exr, hiptyc_2020_8k.exr převedené přes ffmpeg -pix_fmt gbrpf32le na .raw
"""
import os, sys
import cv2
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None

Z = sys.argv[1]
CO = set(sys.argv[2:]) or {'zeme', 'mars', 'jupiter', 'saturn', 'obloha'}
VEN = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'svet')
cti = lambda f, m='RGB': np.asarray(Image.open(os.path.join(Z, f)).convert(m))


def uloz(a, jmeno, q=82, barevne444=False):
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    p = os.path.join(VEN, jmeno)
    if barevne444: im.save(p, 'JPEG', quality=q, subsampling=0, progressive=True)
    elif jmeno.endswith('.png'): im.save(p)
    else: im.convert('RGB').save(p, 'WEBP', quality=q, method=6)
    print(f'{jmeno:26} {a.shape[1]}x{a.shape[0]} {os.path.getsize(p) / 1e6:.2f} MB', flush=True)


zmen = lambda a, w, h: cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA if w <= a.shape[1] else cv2.INTER_CUBIC)


def dvojice(a, jmeno, w, h, q=82, mw=2048, mq=None, **k):
    """počítač + telefon (-m)"""
    pr = 'jpg' if k.get('barevne444') else 'webp'
    uloz(zmen(a, w, h), f'{jmeno}.{pr}', q, **k)
    uloz(zmen(a, mw, mw * h // w), f'{jmeno}-m.{pr}', mq or q, **k)


def slozit(j, pr):
    return np.vstack([np.hstack([cti(f'{j}-{r}{s}.{pr}') for s in (0, 1)]) for r in (0, 1)])


def sklony(h, dx_deg, lat0, polomer, zveliceni):
    """sklon terénu k východu a k severu z výšek v metrech; řádky od severu, lat0 = šířka prvního řádku"""
    m = np.pi / 180 * polomer * dx_deg
    lat = np.radians(lat0 - (np.arange(h.shape[0]) + .5) * dx_deg)[:, None]
    gx = cv2.Sobel(h, cv2.CV_32F, 1, 0, ksize=3) / 8 / (m * np.maximum(np.cos(lat), .15))
    gy = -cv2.Sobel(h, cv2.CV_32F, 0, 1, ksize=3) / 8 / m
    return [128 + 127 * np.tanh(-g * zveliceni) for g in (gx, gy)]


if 'zeme' in CO:
    dvojice(cti('8k_earth_daymap.jpg'), 'zeme-den', 4096, 2048, 82)
    dvojice(slozit('den', 'png'), 'zeme-evropa-den', 4096, 2304, 80, 1024)
    n = cti('8k_earth_nightmap.jpg').astype(np.float32)
    dvojice(np.clip((n[..., 0] * 1.5 - n[..., 2] * .6 - 14) * 1.25, 0, 255), 'zeme-noc', 4096, 2048, 78)
    n = slozit('noc', 'png').astype(np.float32)
    svit = np.clip((1.9 * n[..., 0] - n[..., 2] - 16) * 1.12, 0, 255)
    # Black Marble je ve městech přepálená: odstupňuj je podle starší mapy, jádra velkoměst zůstanou nejjasnější
    g = cti('8k_earth_nightmap.jpg').astype(np.float32); g = np.clip(g[..., 0] - g[..., 2] * .35 - 10, 0, 255) / 165
    g = cv2.GaussianBlur(g[int(20 / 180 * 4096):int(65 / 180 * 4096), int(155 / 360 * 8192):int(235 / 360 * 8192)], (0, 0), .8)
    svit *= .30 + .70 * np.clip(cv2.resize(g, (8192, 4608), interpolation=cv2.INTER_CUBIC), 0, 1) ** .8
    dvojice(svit, 'zeme-evropa-noc', 8192, 4608, 74, 2048, 80)
    dvojice(cti('8k_earth_clouds.jpg', 'L'), 'zeme-mraky', 4096, 2048, 78, 1536, 72)
    # mraky z jednoho skutečného dne: co je bělejší než bezmračná země
    o, d = slozit('oblaka', 'jpeg').astype(np.float32), cv2.GaussianBlur(slozit('den', 'png').astype(np.float32), (0, 0), 6)
    mn, mx = o.min(2), o.max(2)
    zaklad = np.maximum(d.min(2) * 1.0 + 26, 40)
    a = np.clip((mn - zaklad) / (232 - zaklad), 0, 1)
    syt = (mx - mn) / np.maximum(mx, 1)
    a *= np.clip(1.25 - syt * 2.6, 0, 1)            # písek a zeleň jsou syté, mrak ne
    # sluneční odlesk na moři je hladký: odečti pomalé pozadí tam, kde chybí drobné členění
    hl = cv2.GaussianBlur(a, (0, 0), 24); cl = cv2.GaussianBlur(np.abs(a - cv2.GaussianBlur(a, (0, 0), 5)), (0, 0), 24)
    a = np.clip(a - np.clip(hl, 0, .35) * np.clip(1 - cl / .035, 0, 1) * np.clip((.62 - hl) / .2, 0, 1), 0, 1)
    dvojice(a ** .8 * 255, 'zeme-evropa-mraky', 6144, 3456, 74, 1024)
    r, v = cti('8k_earth_normal_map.tif'), cti('8k_earth_specular_map.tif', 'L')
    dvojice(np.dstack([r[..., 0], r[..., 1], v]), 'zeme-relief', 4096, 2048, 84, 1024, barevne444=True)

if 'mars' in CO:
    m = cti('8k_mars.jpg').astype(np.float32) / 255
    m = m ** 2.2; j = m @ np.array([.35, .5, .15], np.float32)
    # zdroj je přesycený: k okrové, jakou má Mars z oběžné dráhy
    m = (j[..., None] * .60 + m * .40) * np.array([1.30, .95, .66], np.float32)
    dvojice(np.clip(m * 1.15, 0, 1) ** (1 / 2.2) * 255, 'mars', 8192, 4096, 76)
    h = np.fromfile(os.path.join(Z, 'mola16.img'), '>i2').reshape(2880, 5760).astype(np.float32)
    h = np.roll(h, 2880, 1)                          # začíná na 0°, mapa má 0° uprostřed
    sx, sy = sklony(h, 1 / 16, 90, 3396e3, 9)
    dvojice(np.dstack([sx, sy, np.clip((h + 8200) / 30000 * 255, 0, 255)]), 'mars-relief', 4096, 2048, 84, barevne444=True)
    c = lambda f: np.fromfile(os.path.join(Z, f), '>i2').reshape(5760, 11520)
    s = 64; x0 = (250 - 180) * s
    h = np.vstack([c('megt90n180gb.img')[(90 - 13) * s:, x0:x0 + 80 * s], c('megt00n180gb.img')[:32 * s, x0:x0 + 80 * s]]).astype(np.float32)
    sx, sy = sklony(h, 1 / 64, 13, 3396e3, 5)
    dvojice(np.dstack([sx, sy, np.clip((h + 6000) / 16000 * 255, 0, 255)]), 'mars-marineris', 4096, 2304, 86, barevne444=True)

if 'jupiter' in CO: dvojice(cti('8k_jupiter.jpg'), 'jupiter', 8192, 4096, 80)

if 'saturn' in CO:
    dvojice(cti('8k_saturn.jpg'), 'saturn', 4096, 2048, 88)
    p = np.asarray(Image.open(os.path.join(Z, '8k_saturn_ring_alpha.png')).convert('RGBA'))[250:251].astype(np.float32)
    p[0, :438] = 0; al = p[..., 3:4]
    rgb = p[..., :3] * (al > 0)
    # modré šmouhy průhledných míst jsou jen vycpávka zdroje: barva podle jasu
    jas = rgb.mean(2, keepdims=True); rgb = np.where(rgb[..., 2:] > jas * 1.25, jas * np.array([1.04, 1., .95]), rgb)
    r = np.vstack([np.repeat(cv2.resize(rgb, (4096, 1), interpolation=cv2.INTER_AREA)[None][:1].reshape(1, 4096, 3), 4, 0),
                   np.repeat(np.repeat(cv2.resize(al[..., 0], (4096, 1), interpolation=cv2.INTER_AREA).reshape(1, 4096, 1), 3, 2), 4, 0)])
    uloz(r, 'saturn-prstence.png')

if 'obloha' in CO:
    a = np.fromfile(os.path.join(Z, 'milkyway_2020_4k.raw'), np.float32).reshape(3, 2048, 4096)[[2, 0, 1]].transpose(1, 2, 0)
    # zrno slabých hvězd vyhladit: v tmavých místech víc, v jasných mračnech nechat kresbu
    a = np.minimum(a, .6); a = np.dstack([cv2.medianBlur(a[..., k].copy(), 3) for k in range(3)])
    j = cv2.GaussianBlur(a.max(2), (0, 0), 4)[..., None]; w = np.clip((j - .03) / .14, 0, 1)
    a = cv2.GaussianBlur(a, (0, 0), .8) * w + cv2.GaussianBlur(a, (0, 0), 5) * (1 - w)
    # hodnoty jsou malé: ulož odmocninu, shader ji umocní (jemné přechody bez pásů)
    kod = np.sqrt(np.clip(a / .5, 0, 1)) * 255 + np.random.default_rng(1).uniform(-.5, .5, a.shape)
    dvojice(kod, 'mlecna-draha', 4096, 2048, 84)
    # skutečné hvězdy: ohniska v mapě jasných hvězd → směr, barva, jas
    H = np.fromfile(os.path.join(Z, 'hiptyc_2020_8k.raw'), np.float32).reshape(3, 4096, 8192)[[2, 0, 1]].transpose(1, 2, 0)
    jas = H.max(2); lat = np.pi / 2 - (np.arange(4096) + .5) / 4096 * np.pi; vaha = np.cos(lat)[:, None]
    n, stit, st, stred = cv2.connectedComponentsWithStats((jas > .045).astype(np.uint8), connectivity=8)
    tok = np.stack([np.bincount(stit.ravel(), (H[..., k] * vaha).ravel(), n) for k in range(3)], 1)
    poradi = 1 + np.argsort(-tok[1:].sum(1))[:6000]
    t = tok[poradi]; s = stred[poradi]; la = np.pi / 2 - (s[:, 1] + .5) / 4096 * np.pi; lo = (s[:, 0] + .5) / 8192 * 2 * np.pi - np.pi
    P = np.stack([np.cos(la) * np.sin(lo), np.sin(la), -np.cos(la) * np.cos(lo)], 1)
    J = t.max(1); print('hvězdy: nejjasnější', J[:5], 'poslední', J[-1])
    B = t / J[:, None]
    ven = np.zeros((len(P), 4), np.int16); ven[:, :3] = np.round(P * 32767); ven[:, 3] = np.clip(np.round(np.log2(J / J[0]) * 2048), -32767, 0)
    with open(os.path.join(VEN, 'hvezdy.bin'), 'wb') as f: f.write(ven.astype('<i2').tobytes()); f.write(np.round(B * 255).astype(np.uint8).tobytes())
    print('hvezdy.bin', os.path.getsize(os.path.join(VEN, 'hvezdy.bin')) // 1000, 'kB')
