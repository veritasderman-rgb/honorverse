"""Mapy měsíců pro hru: ze skutečných dat NASA/USGS udělá public/svet/mesice.

    python3 -I tools/mesice.py <složka se staženými zdroji> [id ...]

Na každý měsíc: <id>.webp (2048x1024), <id>-m.webp (1024x512), výšky <id>-v.webp (1024x512) a <id>-v-m.webp (512x256), šedé; 128 = nula.
Mapa napřed stahuje jen verze -m; velké až při přiblížení a na telefonu nikdy.
Phobos navíc phobos-tvar.bin (128x64 bajtů, poloměr = 0.6 + b/255*0.8 středního poloměru, řádky od severu, od -180°).
Výšky ze skutečného měření má jen Měsíc (LRO LOLA) a Phobos (Mars Express HRSC); ostatním je odhaduje horní propust jasu.

Zdroje (licence viz public/svet/mesice/LICENCE.txt):
  USGS  https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/<název>.tif  (názvy v tabulce ZDROJE)
  NASA  https://images-assets.nasa.gov/image/PIA184xx/PIA184xx~orig.jpg
  NASA SVS CGI Moon Kit  https://assets.science.nasa.gov/dynamicimage/assets/science/cds/svs/a000000/a004700/a004720/
        lroc_color_poles_2k.tif?w=4096 -> moon_color.jpg, ldem_16_uint.tif?w=2048 -> moon_ldem.jpg
"""
import os, sys
import cv2
import numpy as np

Z = sys.argv[1]
VEN = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'svet', 'mesice')
os.makedirs(VEN, exist_ok=True)

# id: (soubor, střední jas sRGB (None = nechat), sytost, barevný přechod pro šedé mapy (tma, světlo) v RGB)
ZDROJE = {
    'mesic': ('moon_color.jpg', 118, .8, None),
    'phobos': ('Phobos_Viking_Mosaic_40ppd_DLRcontrol.tif', 92, 1, ((62, 52, 44), (178, 164, 148))),
    'io': ('Io_GalileoSSI-Voyager_Global_Mosaic_ClrMerge_1km.tif', 150, .92, None),
    'europa': ('Europa_Voyager_GalileoSSI_global_mosaic_500m.tif', 178, 1, ((126, 92, 70), (222, 218, 208))),
    'ganymed': ('Ganymede_Voyager_GalileoSSI_Global_ClrMosaic_1435m.tif', 128, .9, None),
    'callisto': ('Callisto_Voyager_GalileoSSI_global_mosaic_1km.tif', 90, 1, ((58, 49, 40), (214, 208, 198))),
    'titan': ('Titan_ISS_P19658_Mosaic_Global_4km.tif', 140, 1, ((128, 84, 34), (206, 150, 70))),
    'mimas': ('PIA18437.jpg', 168, .22, None),
    'enceladus': ('PIA18435.jpg', 212, .22, None),
    'tethys': ('PIA18439.jpg', 190, .25, None),
    'dione': ('PIA18434.jpg', 172, .25, None),
    'rhea': ('PIA18438.jpg', 170, .25, None),
    'iapetus': ('PIA18436.jpg', None, .45, None),
}
JAS = np.float32([.114, .587, .299])  # BGR


def uloz(a, jmeno, q):
    p = os.path.join(VEN, jmeno)
    cv2.imwrite(p, np.clip(a + .5, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q])
    print(f'{jmeno:22} {a.shape[1]}x{a.shape[0]} {os.path.getsize(p) / 1e3:.0f} kB', flush=True)


def zapln(a):
    """místa bez snímků (černá) doplní z okolí a přidá zrno ze sousední délky, ať nejsou hladká"""
    m = (a.max(axis=2) <= 6).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    if m.mean() < 2e-4:
        return a
    m = cv2.dilate(m, np.ones((9, 9), np.uint8))
    h, w = m.shape
    male = cv2.resize(a, (512, 256), interpolation=cv2.INTER_AREA)
    mm = (cv2.resize(m.astype(np.float32), (512, 256), interpolation=cv2.INTER_AREA) > .02).astype(np.uint8)
    hlad = cv2.resize(cv2.inpaint(male, mm, 6, cv2.INPAINT_TELEA), (w, h), interpolation=cv2.INTER_CUBIC).astype(np.float32)
    zrno = a.astype(np.float32) - cv2.GaussianBlur(a, (0, 0), 7).astype(np.float32)
    vahy = (1 - m.astype(np.float32))
    for posun in (w // 3, -w // 3, w // 2):
        volne = np.roll(vahy, posun, 1) * m
        hlad += np.roll(zrno, posun, 1) * volne[..., None]
        m = (m * (1 - volne)).astype(np.uint8)
    k = cv2.GaussianBlur((a.max(axis=2) <= 6).astype(np.float32), (0, 0), 4)
    plna = cv2.dilate((a.max(axis=2) <= 6).astype(np.uint8), np.ones((9, 9), np.uint8)).astype(np.float32)
    k = np.maximum(plna, np.clip(k * 3, 0, 1))[..., None]
    return np.clip(a * (1 - k) + hlad * k, 0, 255).astype(np.uint8)


def vysky_z_jasu(l):
    """odhad reliéfu: drobné rozdíly jasu (stěny kráterů, hřbety) bez velkých skvrn albeda"""
    l = cv2.resize(l, (1024, 512), interpolation=cv2.INTER_AREA)
    d = l - cv2.GaussianBlur(l, (0, 0), 7)
    s = np.percentile(np.abs(d), 96) + 1e-3
    d = np.tanh(d / s * .8)
    pas = np.clip(np.sin((np.arange(512) + .5) / 512 * np.pi) * 3, 0, 1)[:, None]  # u pólů je mapa natažená
    return 128 + d * 60 * pas


def phobos_tvar():
    d = cv2.imread(os.path.join(Z, 'Phobos_ME_HRSC_DEM_Global_2ppd.tif'), cv2.IMREAD_UNCHANGED).astype(np.float32)
    r = 11100 + d
    r = cv2.resize(r, (128, 64), interpolation=cv2.INTER_AREA)
    r /= (r * np.sin((np.arange(64) + .5) / 64 * np.pi)[:, None]).sum() / (np.sin((np.arange(64) + .5) / 64 * np.pi).sum() * 128)
    print('phobos tvar: poloměr', r.min(), '–', r.max())
    np.clip((r - .6) / .8 * 255 + .5, 0, 255).astype(np.uint8).tofile(os.path.join(VEN, 'phobos-tvar.bin'))
    v = cv2.resize(d, (1024, 512), interpolation=cv2.INTER_CUBIC)
    v = v - cv2.GaussianBlur(v, (0, 0), 20)
    return 128 + np.tanh(v / (np.percentile(np.abs(v), 98) + 1)) * 100


for jm in (sys.argv[2:] or ZDROJE):
    soubor, jas, syt, prechod = ZDROJE[jm]
    a = cv2.imread(os.path.join(Z, soubor), cv2.IMREAD_COLOR)
    if a is None:
        sys.exit('chybí ' + soubor)
    a = cv2.resize(a, (2048, 1024), interpolation=cv2.INTER_AREA if a.shape[1] > 2048 else cv2.INTER_CUBIC)
    if jm != 'mesic':
        a = zapln(a)
    a = a.astype(np.float32)
    l = a @ JAS
    if jm == 'titan':  # přes mlhu je vidět jen matně, švy mozaiky tím zmizí
        l = cv2.GaussianBlur(l, (0, 0), 2)
        l = l * .5 + cv2.GaussianBlur(l, (0, 0), 24) * .2 + l.mean() * .3
    if prechod:
        lo, hi = np.percentile(l, 1.5), np.percentile(l, 98.5)
        t = np.clip((l - lo) / (hi - lo), 0, 1)[..., None]
        tm, sv = (np.float32(c[::-1]) for c in prechod)
        c = tm + (sv - tm) * t
    else:
        c = l[..., None] + (a - l[..., None]) * syt
    if jas:
        c = c * (jas / max(1, float((c @ JAS).mean())))
        # světla se nepřepalují
        c = np.where(c > 225, 225 + 30 * np.tanh((c - 225) / 30), c)
    if jm == 'mesic':
        v = cv2.imread(os.path.join(Z, 'moon_ldem.jpg'), cv2.IMREAD_GRAYSCALE).astype(np.float32)
        v = cv2.resize(v, (1024, 512), interpolation=cv2.INTER_AREA)
        v = v - cv2.GaussianBlur(v, (0, 0), 24)
        v = 128 + np.tanh(v / (np.percentile(np.abs(v), 97) + 1)) * 90
    elif jm == 'phobos':
        v = phobos_tvar()
    elif jm == 'titan':
        v = None
    elif jm == 'io':
        v = 128 + (vysky_z_jasu(l) - 128) * .35
    else:
        v = vysky_z_jasu(l)
    uloz(c, jm + '.webp', 80)
    uloz(cv2.resize(c, (1024, 512), interpolation=cv2.INTER_AREA), jm + '-m.webp', 72)
    if v is not None:
        uloz(v, jm + '-v.webp', 62)
        uloz(cv2.resize(v, (512, 256), interpolation=cv2.INTER_AREA), jm + '-v-m.webp', 62)
