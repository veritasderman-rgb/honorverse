#!/usr/bin/env python3
"""Podobizny postav bez fotografie: „přenos se špatným obrazem“.

Poprsí se skládá z vrstev (trup, krk, hlava, vlasy, čepice, rekvizita). Každá vrstva dostane z masky
výškovou mapu, z ní normály, a ty se nasvítí: okrajové protisvětlo, slabé čelní světlo, odraz zdola.
Nakonec rozostřené pozadí, zabarvení podle strany, řádkování a zrno.

Spuštění:  python3 tools/podobizny.py [jméno ...]   (bez jmen vykreslí všechny do public/img/lide/)
           python3 tools/podobizny.py --prehled soubor.png
"""
import io, os, sys, zlib
import numpy as np
import cv2

cv2.setNumThreads(1)
KOREN = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
KAM = os.path.join(KOREN, 'public', 'img', 'lide')
W, H, S = 400, 520, 2          # výstup a převzorkování
WW, HH = W * S, H * S
Y, X = np.mgrid[0:HH, 0:WW].astype(np.float32) / S


def c(h):
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255


STRANY = {
    # rim = protisvětlo, key = čelní světlo, tma = barva stínů, mlha = pozadí
    'nasi': dict(rim=c('8cc4ff'), key=c('9fb4d4'), tma=c('070d19'), mlha=c('1c3558')),
    'jejich': dict(rim=c('ff8a5c'), key=c('d0a294'), tma=c('140807'), mlha=c('4a1d17')),
    'sami': dict(rim=c('f0c277'), key=c('c4b394'), tma=c('100c07'), mlha=c('3d2f18')),
}
KUZE = c('9a7766'); KUZE2 = c('7d5c4c'); KUZE3 = c('b08d7a')
CERNA = c('17181d'); HNEDA = c('2b1d15'); SEDA = c('8d9096'); BILA = c('c9c6bf'); ZRZ = c('4a2414'); PLAVA = c('6e5836')
LATKA = c('20242e'); PLECH = c('5b626e')


# ---------- tvary ----------
def spline(body, n=14, zavreny=True):
    """Catmull-Rom přes řídicí body; bod s třetí hodnotou 1 je ostrý roh."""
    P = [np.array(b[:2], np.float32) for b in body]
    ostry = [len(b) > 2 and b[2] for b in body]
    m, out = len(P), []
    for i in range(m if zavreny else m - 1):
        p0, p1, p2, p3 = P[(i - 1) % m], P[i], P[(i + 1) % m], P[(i + 2) % m]
        if not zavreny:
            p0, p3 = P[max(i - 1, 0)], P[min(i + 2, m - 1)]
        m1 = (p2 - p1) * 0 if ostry[i] else (p2 - p0) / 2
        m2 = (p2 - p1) * 0 if ostry[(i + 1) % m] else (p3 - p1) / 2
        if ostry[i]: m1 = p2 - p1
        if ostry[(i + 1) % m]: m2 = p2 - p1
        for t in np.linspace(0, 1, n, endpoint=False):
            t2, t3 = t * t, t * t * t
            out.append((2*t3-3*t2+1)*p1 + (t3-2*t2+t)*m1 + (-2*t3+3*t2)*p2 + (t3-t2)*m2)
    return np.array(out)


def pts(a):
    return np.round(np.asarray(a) * S * 16).astype(np.int32)


def M():
    return np.zeros((HH, WW), np.uint8)


def tvar(body, hladky=True):
    m = M()
    cv2.fillPoly(m, [pts(spline(body) if hladky else [b[:2] for b in body])], 255, cv2.LINE_AA, 4)
    return m


def elipsa(cx, cy, rx, ry, uhel=0, tl=-1):
    m = M()
    cv2.ellipse(m, (int(cx*S*16), int(cy*S*16)), (int(rx*S*16), int(ry*S*16)), uhel, 0, 360, 255,
                -1 if tl < 0 else max(1, int(tl*S)), cv2.LINE_AA, 4)
    return m


def cara(body, tl, hladka=True):
    m = M()
    cv2.polylines(m, [pts(spline(body, zavreny=False) if hladka and len(body) > 2 else body)], False, 255,
                  max(1, int(round(tl * S))), cv2.LINE_AA, 4)
    return m


def obdelnik(x0, y0, x1, y1, r=0, uhel=0):
    cx, cy, w, h = (x0+x1)/2, (y0+y1)/2, (x1-x0)/2, (y1-y0)/2
    r = min(r, w, h)
    b = []
    for sx, sy, a0 in ((1, -1, -90), (1, 1, 0), (-1, 1, 90), (-1, -1, 180)):
        for a in np.linspace(a0, a0+90, 6):
            b.append((sx*(w-r) + r*np.cos(np.radians(a)), sy*(h-r) + r*np.sin(np.radians(a))))
    ca, sa = np.cos(np.radians(uhel)), np.sin(np.radians(uhel))
    return tvar([(cx + x*ca - y*sa, cy + x*sa + y*ca) for x, y in b], False)


def spoj(*m):
    out = m[0].copy()
    for x in m[1:]: out = np.maximum(out, x)
    return out


def bez(a, b):
    return (a.astype(np.int16) - b).clip(0, 255).astype(np.uint8)


def prunik(a, b):
    return np.minimum(a, b)


def gauss(a, s):
    """Široké rozostření se počítá zmenšené."""
    s *= S
    if s > 6:
        k = 4
        m = cv2.resize(a, (a.shape[1]//k, a.shape[0]//k), interpolation=cv2.INTER_AREA)
        m = cv2.GaussianBlur(m, (0, 0), s / k)
        return cv2.resize(m, (a.shape[1], a.shape[0]), interpolation=cv2.INTER_LINEAR)
    return cv2.GaussianBlur(a, (0, 0), max(s, 0.3))


def sum_(rng, meritko, sx=1.0, sy=1.0):
    w, h = max(2, int(W / (meritko*sx))), max(2, int(H / (meritko*sy)))
    return cv2.resize(rng.standard_normal((h, w)).astype(np.float32), (WW, HH), interpolation=cv2.INTER_CUBIC)


def roztrep(m, rng, sila, meritko=4):
    """Rozcuchá okraj masky (vlasy, kožešina)."""
    dx = sum_(rng, meritko) * sila * S
    dy = sum_(rng, meritko) * sila * S
    gx, gy = (X*S + dx).astype(np.float32), (Y*S + dy).astype(np.float32)
    return cv2.remap(m, gx, gy, cv2.INTER_LINEAR)


def blob(x, y, sx, sy, uhel=0):
    ca, sa = np.cos(np.radians(uhel)), np.sin(np.radians(uhel))
    u = (X-x)*ca + (Y-y)*sa
    v = -(X-x)*sa + (Y-y)*ca
    return np.exp(-((u/sx)**2 + (v/sy)**2))


def norm(v):
    v = np.array(v, np.float32)
    return v / np.linalg.norm(v)


class Obraz:
    def __init__(self, strana, seed, rim=1, key=0.55, spod=None, spod_sila=0.0):
        self.p = STRANY[strana]
        self.rng = np.random.default_rng(seed)
        self.strana = rim                       # odkud svítí hlavní protisvětlo: 1 zprava, -1 zleva
        self.key = key
        self.spod = spod if spod is not None else self.p['key']
        self.spod_sila = spod_sila
        self.img = np.zeros((HH, WW, 3), np.float32)
        self.img[:] = self.p['tma']

    # ---- pozadí a světla ----
    def sviti(self, maska, barva, sila=1.0, rozmaz=0.0):
        a = maska.astype(np.float32) / 255
        if rozmaz: a = gauss(a, rozmaz)
        self.img += a[..., None] * (np.asarray(barva, np.float32) * sila)

    def kryj(self, maska, barva, sila=1.0, rozmaz=0.0):
        a = maska.astype(np.float32) / 255 * sila
        if rozmaz: a = gauss(a, rozmaz)
        self.img += a[..., None] * (np.asarray(barva, np.float32) - self.img)

    def zare(self, x, y, rx, ry, barva, sila):
        self.img += blob(x, y, rx, ry)[..., None] * (np.asarray(barva, np.float32) * sila)

    def bokeh(self, n, x0, y0, x1, y1, r=(1.5, 5), sila=0.5, barvy=None, rozmaz=2.5):
        vrstva = np.zeros_like(self.img)
        barvy = barvy or [self.p['rim'], self.p['key']]
        for _ in range(n):
            col = barvy[self.rng.integers(len(barvy))] * sila * self.rng.uniform(.3, 1)
            cv2.circle(vrstva, (int(self.rng.uniform(x0, x1)*S), int(self.rng.uniform(y0, y1)*S)),
                       int(self.rng.uniform(*r)*S), [float(v) for v in col], -1, cv2.LINE_AA)
        self.img += gauss(vrstva, rozmaz)

    # ---- nasvícená vrstva ----
    def teleso(self, maska, barva, R=30, spec=0.12, lesk=18, boule=None, albedo=None, kov=0.0,
               rim=1.0, key=1.0, stin=0.45, hrbol=None, mekce=0.0, druha=1.0, spodk=1.0):
        ys, xs = np.nonzero(maska > 8)
        if not len(ys): return
        pad = int(30*S)
        y0, y1 = max(ys.min()-pad, 0), min(ys.max()+pad, HH)
        x0, x1 = max(xs.min()-pad, 0), min(xs.max()+pad, WW)
        cut = (slice(y0, y1), slice(x0, x1))
        m = maska[cut]
        a = m.astype(np.float32) / 255
        if mekce: a = gauss(a, mekce)
        # vržený stín na to, co je pod vrstvou
        if stin:
            sh = gauss(np.roll(a, (int(7*S), int(-5*S*self.strana)), (0, 1)), 6)
            self.img[cut] *= (1 - stin * sh * (1 - a))[..., None]
        # okraj obrazu není okraj tvaru
        roz = cv2.copyMakeBorder((m > 127).astype(np.uint8), 0, int(60*S) if y1 == HH else 0, 0, 0, cv2.BORDER_REPLICATE)
        roz = cv2.copyMakeBorder(roz, 1, 1, 1, 1, cv2.BORDER_CONSTANT, value=0)
        d = cv2.distanceTransform(roz, cv2.DIST_L2, 5)[1:1+m.shape[0], 1:1+m.shape[1]] / S
        d = np.minimum(d, R)
        z = np.sqrt(np.maximum(R*R - (R-d)**2, 0)).astype(np.float32)
        z = gauss(z, min(R*.16, 5)) * 0.55 + z * 0.45
        z = gauss(z, 1.2)
        if boule is not None: z = z + boule[cut]
        if hrbol is not None: z = z + gauss(hrbol[cut], 2.5) * 0.3     # látka a vlasy bez „modelíny“
        gy, gx = np.gradient(z)
        gx *= S; gy *= S
        inv = 1 / np.sqrt(gx*gx + gy*gy + 1)
        nx, ny, nz = -gx*inv, -gy*inv, inv
        alb = albedo[cut] if albedo is not None else np.ones(m.shape + (3,), np.float32) * barva
        p, s = self.p, self.strana

        def dif(l, k=1.0):
            return np.clip(nx*l[0] + ny*l[1] + nz*l[2], 0, 1) ** k

        col = alb * p['tma'] * 1.6 + alb * 0.025
        col += alb * p['key'] * (dif(norm((-0.86*s, -0.36, 0.36)), 1.5) * self.key * key * 0.8)[..., None]
        col += alb * p['key'] * (dif(norm((-0.2*s, -0.3, 0.9)), 2.0) * self.key * key * 0.1)[..., None]
        if self.spod_sila:
            col += alb * self.spod * (dif(norm((0.1*s, 0.85, 0.5)), 2.0) * self.spod_sila * spodk)[..., None]
        hrana = np.clip(1 - nz, 0, 1)
        r1 = dif(norm((0.93*s, -0.32, -0.18)), 2.2) * hrana
        r2 = dif(norm((-0.95*s, -0.18, -0.2)), 3.0) * hrana
        barvaR = p['rim'] * (0.34 + alb * 1.6 + kov)
        col += barvaR * (r1 * 2.6 * rim)[..., None]
        col += (p['key'] * (0.18 + alb)) * (r2 * 0.95 * rim * druha)[..., None]
        for l, sila, barv in (((-0.8*s, -0.4, 0.45), self.key, p['key']), ((0.9*s, -0.4, 0.15), 1.1, p['rim'])):
            h = norm(np.array(l) / np.linalg.norm(l) + np.array((0, 0, 1)))
            col += barv * (dif(h, lesk) * spec * sila * (key if barv is p['key'] else 1.0))[..., None]
        self.img[cut] += a[..., None] * (col - self.img[cut])

    def plocha(self, maska, barva, sila=1.0, mekce=0.6):
        self.kryj(maska, barva, sila, mekce)

    # ---- dokončení ----
    def hotovo(self, seed, ruseni=1.0):
        rng = np.random.default_rng(seed + 7)
        img = self.img
        jas = np.clip(img - 0.42, 0, None)
        img = img + gauss(jas, 7) * 0.55 + gauss(jas, 22) * 0.35
        img = img[30*S:(30+478)*S, 16*S:(16+368)*S]                  # o kousek blíž k tváři
        img = cv2.resize(img, (W, H), interpolation=cv2.INTER_AREA)
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        # měkké okraje do tmy
        vx = np.clip(1 - (np.abs(xx - W/2) / (W/2))**3 * 0.8, 0, 1)
        vy = np.clip((H - yy) / 150, 0, 1)**0.8 * 0.82 + 0.18
        vt = np.clip(yy / 60, 0, 1) * 0.45 + 0.55
        v = (vx * vy * vt)[..., None]
        tma = self.p['tma'] * 0.55
        img = tma + (img - tma) * v
        img = 1 - np.exp(-np.clip(img, 0, None) * 1.55)          # filmové stlačení světel
        img = np.clip((img - 0.012) * 1.08, 0, 1) ** 1.04
        # rozjeté barevné kanály a pár posunutých řádků
        img[..., 0] = np.roll(img[..., 0], 1, 1)
        img[..., 2] = np.roll(img[..., 2], -1, 1)
        for k in range(1 if ruseni <= 1 else 4):
            y = int(rng.uniform(352, 420)) if k == 0 else int(rng.uniform(20, H-30))
            h = int(rng.integers(12, 20)) if k == 0 else int(rng.integers(2, 6))
            img[y:y+h] = np.roll(img[y:y+h], int(rng.integers(6, 9) * rng.choice((-1, 1))), 1) * 1.08
            img[y:y+1] *= 1.3
        radky = np.where(np.arange(H) % 3 == 0, 1 - 0.20*ruseni, 1.0)
        pas = 1 + 0.07 * np.exp(-((np.arange(H) - rng.uniform(80, 420)) / 16)**2)
        img *= (radky * pas)[:, None, None]
        zrno = cv2.GaussianBlur(rng.standard_normal((H, W)).astype(np.float32), (0, 0), 0.6)
        img += (zrno * 0.024 * ruseni)[..., None]
        return (np.clip(img, 0, 1) * 255 + 0.5).astype(np.uint8)


# ---------- anatomie ----------
POKLES = 17


class Hlava:
    def __init__(self, x=200, y=200, w=132, h=178, t=0.0, celist=1.0, brada=1.0, licni=1.0, spic=1.0):
        y += POKLES                                   # hlava blíž k ramenům = kratší krk
        self.x, self.y, self.w, self.h, self.t = x, y, w, h, t
        self.celist, self.brada, self.licni, self.spic = celist, brada, licni, spic

    def P(self, u, v):
        """Bod v souřadnicích hlavy (u: -1..1 šířka, v: -1..1 výška), natočení posouvá spodek a rysy."""
        return (self.x + u*self.w/2, self.y + v*self.h/2)

    def F(self, u, v, hloubka=1.0):
        return self.P(u*(1 - 0.22*self.t*np.sign(u)) + self.t*0.34*hloubka, v)

    def maska(self):
        j, b, l, t = self.celist, self.brada, self.licni, self.t
        prava = [(0.0, -1.0), (0.60, -0.90), (0.90, -0.56), (0.945, -0.18), (0.95*l, 0.10), (0.87*l, 0.30), (0.81*j, 0.55),
                 (0.56*j, 0.80), (0.27*b, 0.975*self.spic)]
        body = [self.P(u + t*0.12*max(v, 0), v) for u, v in prava]
        body += [self.P(t*0.3, 1.02*self.spic)]
        body += [self.P(-u + t*0.12*max(v, 0), v) for u, v in prava[::-1][:-1]]
        return tvar(body)

    def rysy(self, vek=0.0):
        """Výšková mapa obličeje."""
        w, h = self.w, self.h
        z = np.zeros((HH, WW), np.float32)

        def b(u, v, su, sv, a, uhel=0, hl=1.0):
            x, y = self.F(u, v, hl)
            nonlocal z
            z += a * blob(x, y, su*w/2, sv*h/2, uhel)
        for s in (-1, 1):
            b(0.40*s, -0.17, 0.30, 0.075, 7.5, 6*s)          # nadočnicový oblouk
            b(0.41*s, -0.015, 0.21, 0.10, -8)                # oční jamka
            b(0.40*s, -0.01, 0.12, 0.045, 3.6)               # oko
            b(0.56*s, 0.20, 0.26, 0.15, 5.5*self.licni, -25*s)
            b(0.50*s, 0.50, 0.19, 0.19, -3.5 - 3*vek)        # tvář
            b(0.13*s, 0.33, 0.085, 0.055, 4.5, 0, 1.25)      # nozdry
            if vek: b(0.30*s, 0.46, 0.035, 0.17, -4.0*vek, -28*s)
        b(0, 0.10, 0.095, 0.24, 6.0, 0, 1.15)               # hřbet nosu
        b(0, 0.29, 0.12, 0.08, 6.8, 0, 1.35)               # špička
        b(0, 0.515, 0.25, 0.042, 4.0)                        # horní ret
        b(0, 0.58, 0.28, 0.018, -3.2)                        # ústní linka
        b(0, 0.64, 0.21, 0.045, 2.6)                         # spodní ret
        b(0, 0.73, 0.2, 0.04, -2.4)
        b(0, 0.86, 0.22, 0.09, 4.5*self.brada)
        return z


def lem_svetla(o, maska, sila=0.6, sirka=4.0, rozmaz=1.1):
    """Tenký okraj protisvětla po jedné straně tvaru, dolů slábne."""
    a = maska.astype(np.float32) / 255
    d = int(sirka*S)
    e = a * (1 - np.roll(a, (int(d*0.3), -d*o.strana), (0, 1)))
    o.img += (gauss(e, rozmaz) * sila)[..., None] * np.asarray(o.p['rim'], np.float32)


def obliceja(o, h, kuze=KUZE, **_):
    """Hlava s krkem proti světlu: tvář zůstává ve tmě, kreslí ji jen okraj z jedné strany.

    Výraz, věk ani vousy na tváři se nekreslí (volání je smí předat, nic nedělají).
    """
    w = h.w
    nk = 0.33*w if not hasattr(h, 'krk') else h.krk*w*0.56
    cx = h.x + h.t*w*0.06
    krk = tvar([(cx-nk, h.y+h.h*0.1), (cx+nk, h.y+h.h*0.1), (cx+nk*1.04, h.y+h.h*0.5), (cx+nk*1.5, h.y+h.h*0.76),
                (cx-nk*1.5, h.y+h.h*0.76), (cx-nk*1.04, h.y+h.h*0.5)])
    o.teleso(krk, kuze*0.5, R=nk*0.95, spec=0.02, stin=0.25, key=0.1, rim=0.8, druha=0.1, spodk=0.15)
    for s in (-1, 1):
        if h.t*s > 0.35: continue
        x, y = h.P(s*0.99 - h.t*0.18, 0.08)
        o.teleso(elipsa(x, y, w*0.07, h.h*0.105, 8*s), kuze*0.55, R=8, spec=0.02, stin=0.1, key=0.1, druha=0.1, spodk=0.2)
    o.teleso(h.maska(), kuze*0.7, R=w*0.36, boule=h.rysy() * 0.12, spec=0.03, stin=0.6, rim=1.7, key=0.09, druha=0.12, spodk=0.3, mekce=0.5)
    lem_svetla(o, h.maska(), 0.55)


def trup(o, x=200, y=318, sire=178, krk=46, spad=1.0, barva=LATKA, R=62, spec=0.10, zahyby=1.0, lesk=14):
    """Ramena a hruď; y je výška u krku."""
    o.zare(x, y-112, 118, 122, o.p['mlha']*0.55 + o.p['rim']*0.13, 1.0)
    s = sire*1.17
    krk *= 1.12
    body = [(x-krk, y-8), (x-krk-30*spad, y+22), (x-s*0.72, y+44*spad), (x-s*0.97, y+74*spad), (x-s*1.07, y+140),
            (x-s*1.12, 545), (x+s*1.12, 545), (x+s*1.07, y+140), (x+s*0.97, y+74*spad), (x+s*0.72, y+44*spad),
            (x+krk+30*spad, y+22), (x+krk, y-8), (x, y+10)]
    m = tvar(body)
    fold = np.zeros((HH, WW), np.float32)
    for k in (-1, 1):
        for _ in range(3):
            x0 = x + k*o.rng.uniform(40, s*0.85); y0 = y + o.rng.uniform(60, 130)
            fold += o.rng.uniform(2, 5) * blob(x0, y0, o.rng.uniform(5, 9), o.rng.uniform(34, 70), k*o.rng.uniform(15, 50))
        fold += -6*blob(x + k*s*0.72, y+165, 7, 90, k*4)        # předěl paže a hrudi
    fold += sum_(o.rng, 16)*0.9
    alb = np.ones((HH, WW, 3), np.float32) * barva
    alb *= (1 + sum_(o.rng, 1.2)*0.06)[..., None]
    o.teleso(m, barva, R=R, spec=spec, lesk=lesk, boule=fold*zahyby, albedo=alb, stin=0.3)
    return m


def vlasy(o, maska, barva, stred, spec=0.30, roztrepit=1.4, R=26, pramen=1.0, tok=(1.0, 2.6), lesk=26, hrbol=None,
          rim=1.6):
    """Vlasy a vousy proti světlu: tmavá hmota, šediny prozradí jen měkký svítící obrys."""
    m = roztrep(maska, o.rng, roztrepit*0.22, 4) if roztrepit else maska
    jas = float(np.mean(barva))
    sedina = min(max(jas - 0.3, 0.0)/0.3, 1.0)
    tlum = barva * min(1.0, (0.11 + 0.05*sedina)/max(jas, 1e-3))
    o.teleso(m, tlum, R=R, spec=spec*0.08, lesk=lesk, stin=0.35, rim=rim*(1 - 0.3*sedina), key=0.22, druha=0.2, spodk=0.2, mekce=1.6)
    if sedina:
        lem_svetla(o, m, 0.55*sedina, 7.0, 2.2)
        a = m.astype(np.float32)/255
        obrys = np.clip(a - gauss(a, 4.0), 0, 1)     # slabý obrys i na odvrácené straně
        o.img += (gauss(obrys, 1.2)*0.8*sedina)[..., None] * np.asarray(o.p['rim'], np.float32)
    return m


def vousy(o, maska, barva, stred, **kw):
    kw.setdefault('roztrepit', 2.0); kw.setdefault('R', 22); kw.setdefault('rim', 1.3)
    return vlasy(o, maska, barva, stred, **kw)


def pramene(o, z, kam, n, barva, tl=0.8, sila=0.6):
    for _ in range(n):
        a = np.array(z[o.rng.integers(len(z))]) + o.rng.normal(0, 3, 2)
        b = a + np.array(kam) + o.rng.normal(0, 6, 2)
        mid = (a+b)/2 + o.rng.normal(0, 7, 2)
        o.kryj(cara([a, mid, b], tl*1.6), barva*0.4, sila*0.5*o.rng.uniform(.4, 1), 1.0)


def limec(o, h, y, barva=LATKA, vyska=40, sire=56, rozevreni=12, lem=None, spec=0.18):
    """Stojáček: dvě křídla se škvírou pod bradou."""
    x = h.x + h.t*h.w*0.08
    for s in (-1, 1):
        body = [(x + s*rozevreni*0.25, y+30, 1), (x + s*rozevreni, y-vyska*0.55, 1), (x + s*sire*0.55, y-vyska*0.8),
                (x + s*sire, y-vyska, 1), (x + s*(sire+10), y+14, 1), (x + s*sire*0.55, y+32)]
        o.teleso(tvar(body), barva, R=10, spec=spec, stin=0.5)
        if lem is not None:
            o.sviti(cara([body[1][:2], body[2], body[3][:2]], 1.8), lem, 0.45, 0.3)


def klopy(o, x, y, barva, sire=80, hloubka=120):
    for s in (-1, 1):
        o.teleso(tvar([(x+s*14, y+hloubka, 1), (x+s*30, y-16, 1), (x+s*58, y-4, 1), (x+s*sire, y+34, 1),
                       (x+s*(sire-22), y+44, 1), (x+s*(sire-6), y+60, 1)], True), barva, R=9, spec=0.14, stin=0.5)


def svy(o, linky, sila=0.5, tl=1.4):
    for l in linky:
        o.kryj(cara(l, tl+1.2), o.p['tma'], 0.8*sila, 0.5)
        o.sviti(cara([(a[0], a[1]+2) for a in l], tl*0.7), o.p['key'], 0.13*sila, 0.4)


def knofliky(o, x, y0, n, krok, barva=PLECH, r=4):
    for i in range(n):
        o.teleso(elipsa(x, y0 + i*krok, r, r), barva, R=r, spec=0.8, kov=0.3, stin=0.4)


def bryle(o, h, kulate=True, odlesk=None, barva=PLECH):
    od = o.p['rim'] if odlesk is None else odlesk
    body = []
    for s in (-1, 1):
        ex, ey = h.F(0.41*s, 0.0)
        rw = h.w*0.155*(1 - 0.2*h.t*s)
        m = elipsa(ex, ey, rw, rw*0.92) if kulate else obdelnik(ex-rw*1.08, ey-rw*0.55, ex+rw*1.08, ey+rw*0.55, 4)
        o.sviti(prunik(m, cara([(ex-rw, ey+rw*0.5), (ex+rw*0.2, ey-rw)], rw*0.45)), od, 0.14, 1.5)
        o.sviti(prunik(m, cara([(ex+rw*0.1, ey+rw), (ex+rw, ey-rw*0.2)], 3)), od, 0.25, 0.6)
        obr = bez(m, cv2.erode(m, np.ones((5, 5), np.uint8)))
        o.teleso(obr, barva, R=3, spec=0.9, kov=0.5, stin=0.3)
        body.append((ex - s*rw, ey))
        ux, uy = h.P(s*0.98, 0.0)
        o.teleso(cara([(ex + s*rw, ey-2), (ux, uy)], 2.4, False), barva, R=2, spec=0.5, stin=0)
    o.teleso(cara([body[0], (h.F(0, -0.03)), body[1]], 2.4), barva, R=2, spec=0.6, stin=0)


def cepice(o, h, barva=LATKA, vyska=1.0, znak=True, plocha=False):
    """Důstojnická čepice se štítkem."""
    P = h.P
    top = -1.38 - 0.06*vyska
    o.teleso(tvar([P(-0.98, -0.62), P(-1.14, -1.02), P(-0.72, top+0.04), P(0.0, top), P(0.72, top+0.04),
                   P(1.14, -1.02), P(0.98, -0.62), P(0, -0.7)]), barva, R=18, spec=0.22)
    o.teleso(tvar([P(-1.0, -0.66, ), P(0, -0.80), P(1.0, -0.66), P(1.0, -0.50), P(0, -0.60), P(-1.0, -0.50)]),
             barva*0.6, R=8, spec=0.3)
    t = h.t
    o.teleso(tvar([P(-0.94, -0.50) + (1,), P(t*0.3, -0.63), P(0.94, -0.50) + (1,), P(t*0.45+0.55, -0.33), P(t*0.5, -0.27),
                   P(t*0.45-0.55, -0.33)]), CERNA*0.8, R=7, spec=0.8, lesk=30, stin=0.75)
    o.sviti(cara([P(t*0.45-0.55, -0.335), P(t*0.5, -0.275), P(t*0.45+0.55, -0.335)], 1.6), o.p['rim'], 0.4, 0.4)
    if znak:
        x, y = P(t*0.3, -0.92)
        o.teleso(tvar([(x, y-11), (x+7, y), (x, y+11), (x-7, y)], False), c('a08a55'), R=5, spec=0.9, kov=0.5)


def odraz(o, maska, carky, barva, sila):
    """Obraz palubní desky ve skle: kreslí se jen uvnitř masky."""
    v = M()
    for kind, a in carky:
        if kind == 'l': v = spoj(v, cara(a[0], a[1], False))
        if kind == 'k': v = spoj(v, elipsa(*a))
        if kind == 'r': v = spoj(v, obdelnik(*a))
    v = prunik(v, maska)
    o.sviti(v, barva, sila, 0.5)
    o.sviti(v, barva, sila*0.6, 5)


def nahlavka(o, h, s=1, mikrofon=True, oba=False):
    """Sluchátko s mikrofonem."""
    for k in ([-1, 1] if oba else [s]):
        x, y = h.P(k*(1.02 - h.t*k*0.15), 0.08)
        o.teleso(elipsa(x, y, 13, 22), PLECH*0.7, R=12, spec=0.6, lesk=24)
        o.teleso(elipsa(x, y, 6, 11), CERNA, R=5, spec=0.6)
    a = h.P(s*(1.06), -0.1)
    o.teleso(cara([a, h.P(s*0.98, -0.75), h.P(0, -1.12), h.P(-s*0.98, -0.75), h.P(-s*1.0, -0.2)], 7), PLECH*0.5, R=4, spec=0.6)
    if mikrofon:
        o.teleso(cara([h.P(s*1.02, 0.18), h.P(s*0.85, 0.62), h.F(s*0.4, 0.66, 1.2)], 4), PLECH*0.6, R=2, spec=0.7)
        mx, my = h.F(s*0.36, 0.66, 1.2)
        o.teleso(elipsa(mx, my, 8, 6), CERNA, R=6, spec=0.5)


def odznak(o, x, y, barva=c('a88f58'), r=9):
    o.teleso(tvar([(x-r*1.7, y-3), (x, y-r*0.5), (x+r*1.7, y-3), (x+r*0.5, y+r*0.3), (x, y+r), (x-r*0.5, y+r*0.3)], False),
             barva, R=4, spec=0.9, kov=0.5)


def hrnek(o, x, y, r=30, para=True):
    o.teleso(elipsa(x+r*1.05, y+r*0.2, r*0.55, r*0.62, 0, r*0.24), c('8a8f97'), R=6, spec=0.7)
    o.teleso(obdelnik(x-r, y-r*1.1, x+r, y+r*1.3, 7), c('7b828c'), R=r*0.9, spec=0.7, lesk=30)
    o.plocha(elipsa(x, y-r*1.08, r*0.93, r*0.2), c('0c0a09'))
    o.sviti(elipsa(x, y-r*1.08, r*0.95, r*0.22, 0, 1.6), o.p['rim'], 0.55, 0.3)
    if para:
        for k in range(3):
            px = x - r*0.5 + k*r*0.45
            o.sviti(cara([(px, y-r*1.4), (px-8, y-r*2.1), (px+7, y-r*2.9), (px-3, y-r*3.8)], 5), o.p['key'], 0.10, 3.5)


# ---------- pozadí ----------
def okno_mustku(o, oblouk=True, hvezdy=90, planeta=None, sirka=(20, 380), vrch=30, spodek=330):
    x0, x1 = sirka
    m = tvar([(x0, spodek, 1), (x0, vrch+80), (x0+60, vrch+10), ((x0+x1)/2, vrch), (x1-60, vrch+10), (x1, vrch+80), (x1, spodek, 1)]) \
        if oblouk else obdelnik(x0, vrch, x1, spodek, 14)
    o.kryj(m, o.p['mlha']*0.55, 0.9, 2)
    o.img += (blob((x0+x1)/2 + 60*o.strana, spodek-90, 140, 90)*(m/255.0))[..., None] * o.p['mlha'] * 0.7
    o.bokeh(hvezdy, x0+8, vrch+8, x1-8, spodek-20, (0.5, 1.6), 0.9, [c('dfe8ff'), o.p['rim']], 0.7)
    if planeta:
        px, py, pr, col = planeta
        d = prunik(elipsa(px, py, pr, pr), m)
        srp = bez(d, elipsa(px - pr*0.28*o.strana, py + pr*0.12, pr*1.02, pr*1.02))
        o.kryj(d, o.p['tma'], 0.9, 1.5)
        o.sviti(srp, col, 0.85, 2.5)
        o.sviti(srp, col, 0.4, 12)
    ramy = M()
    for x in np.linspace(x0, x1, 5):
        ramy = spoj(ramy, cara([((x0+x1)/2 + (x-(x0+x1)/2)*0.72, vrch), (x, spodek)], 9, False))
    ramy = spoj(ramy, cara([(x0, vrch+130), (x1, vrch+130)], 7, False))
    o.kryj(ramy, o.p['tma']*1.4, 0.95, 2.2)
    o.sviti(np.roll(ramy, int(3*S*o.strana), 1), o.p['mlha'], 0.25, 2.5)
    o.kryj(obdelnik(0, spodek-6, 400, spodek+40), o.p['tma'], 0.85, 3)
    o.bokeh(36, 0, spodek, 400, spodek+40, (1.5, 3.5), 0.55, None, 2.0)


def panely(o, strany=(-1, 1), n=60, barvy=None):
    for s in strany:
        x0 = 6 if s < 0 else 300
        o.kryj(obdelnik(x0-14, 70, x0+110, 420, 16), o.p['mlha']*0.4, 0.8, 7)
        for i in range(7):
            y = 100 + i*40 + o.rng.uniform(-8, 8)
            o.sviti(obdelnik(x0+8, y, x0+8+o.rng.uniform(22, 80), y+3), o.p['rim'], 0.22, 2.2)
        o.bokeh(n//4, x0, 90, x0+90, 400, (1.5, 4), 0.6, barvy, 2.4)


def regaly(o, teple=0.5):
    o.zare(330, 120, 150, 130, o.p['mlha'], 0.9)
    for r, y in enumerate((40, 135, 230, 325)):
        x = -10.0
        while x < 410:
            w_ = o.rng.uniform(20, 42); v = o.rng.uniform(58, 80)
            o.kryj(obdelnik(x, y+80-v, x+w_-4, y+80, 2), o.p['mlha']*o.rng.uniform(.25, .9), 0.9, 3.2)
            o.sviti(obdelnik(x+5, y+80-v*0.6, x+w_-9, y+80-v*0.45), o.p['key'], 0.10*o.rng.uniform(0, 1), 2.5)
            x += w_
        o.kryj(obdelnik(0, y+80, 400, y+90), o.p['tma'], 0.9, 2.5)
        o.sviti(obdelnik(0, y+80, 400, y+82), o.p['rim'], 0.14, 2.5)


def mlha(o, x=None, y=190, sila=0.85):
    x = 200 + 75*o.strana if x is None else x
    o.zare(x, y, 130, 170, o.p['mlha'], sila)
    o.zare(200 - 150*o.strana, 420, 140, 110, o.p['mlha'], sila*0.3)


def lampa(o, x, y, barva, r=14, sila=1.0):
    o.sviti(elipsa(x, y, r, r), barva, sila*0.85, 3)
    o.zare(x, y, r*3.5, r*3.5, barva, sila*0.35)


def trubky(o, svisle, vodorovne=()):
    for x, w_ in svisle:
        o.teleso(obdelnik(x-w_/2, -20, x+w_/2, 540), o.p['mlha']*0.9, R=w_/2, spec=0.4, stin=0.2, rim=0.5, key=0.4)
        for y in (60 + o.rng.uniform(0, 80), 300 + o.rng.uniform(0, 60)):
            o.teleso(obdelnik(x-w_/2-4, y, x+w_/2+4, y+12, 3), o.p['mlha'], R=6, spec=0.4, stin=0.3, rim=0.5)
    for y, w_ in vodorovne:
        o.teleso(obdelnik(-20, y-w_/2, 420, y+w_/2), o.p['mlha']*0.8, R=w_/2, spec=0.3, stin=0.2, rim=0.4, key=0.4)
    o.img = gauss(o.img, 2.6)


def pismo_carky(o, x, y, n, barva, sila=0.45, tl=2.2):
    """Čárky dluhů křídou (po pětkách)."""
    for i in range(n):
        gx = x + (i % 5)*9; gy = y + (i//5)*30
        if i % 5 == 4: o.sviti(cara([(x-4, gy+16), (x+32, gy+4)], tl), barva, sila, 0.8)
        else: o.sviti(cara([(gx+o.rng.uniform(-2, 2), gy), (gx+o.rng.uniform(-3, 3), gy+20)], tl), barva, sila, 0.8)


def semafor(o, x, y, sviti=2):
    o.kryj(obdelnik(x-22, y-70, x+22, y+70, 18), o.p['tma']*1.6, 0.9, 2.5)
    for i, col in enumerate((c('ff4a35'), c('ffb52e'), c('45e08a'))):
        lampa(o, x, y - 42 + i*42, col, 12, 1.0 if i == sviti else 0.16)


# ---------- postavy ----------
POSTAVY = {}


def postava(jmeno, strana, **kw):
    def dek(f):
        POSTAVY[jmeno] = (f, strana, kw)
        return f
    return dek


@postava('halm', 'nasi', rim=1, key=0.6)
def halm(o):
    mlha(o, 290, 170, 0.5)
    okno_mustku(o, True, 110, planeta=(330, 250, 90, c('6fa8e8')), spodek=345)
    h = Hlava(196, 196, 130, 180, t=0.24, celist=1.03, licni=1.06)
    trup(o, 200, 318, 176, 48, barva=c('1b2338'))
    obliceja(o, h, KUZE2*1.08, vek=1.0, oboci=SEDA, sila_oboci=1.35, pohled=0.2)
    P = h.P
    # ulízané vlasy sčesané dozadu s ustupujícími kouty
    m = tvar([P(-1.01, 0.08), P(-1.1, -0.4), P(-0.95, -0.86), P(-0.45, -1.13), P(0.25, -1.15), P(0.82, -0.95),
              P(1.04, -0.5), P(1.0, -0.02), P(0.9, -0.38), P(0.66, -0.74), P(0.34, -0.66), P(0.02, -0.76),
              P(-0.42, -0.64), P(-0.78, -0.5), P(-0.92, -0.2)])
    vlasy(o, m, SEDA*0.82, P(1.9, -0.1), spec=0.55, roztrepit=0.6, lesk=34, R=18)
    for k, (a, b, d) in enumerate((((-0.78, -0.62), (0.1, -1.06), (0.86, -0.8)), ((-0.9, -0.36), (-0.2, -0.9), (0.6, -0.86)),
                                   ((0.5, -0.74), (0.9, -0.66), (1.0, -0.26)))):     # odlesk na ulízaných vlasech
        o.sviti(cara([P(*a), P(*b), P(*d)], 3.0), o.p['rim'], 0.22 - 0.04*k, 1.4)
    limec(o, h, 316, c('1d263d'), 46, 58, 13, lem=c('c9a55c'))
    svy(o, [[(214, 352), (222, 520)], [(70, 390), (120, 372), (160, 350)], [(330, 390), (282, 372), (240, 350)]])
    for s in (-1, 1):   # nárameníky
        o.teleso(tvar([(200+s*88, 345), (200+s*168, 372), (200+s*172, 392), (200+s*90, 362)], False), c('7a6640'), R=7, spec=0.8, kov=0.3)
    odznak(o, 128, 418)
    knofliky(o, 228, 372, 4, 34, c('b49a5e'))
    hrnek(o, 350, 430, 27)


@postava('tove', 'jejich', rim=-1, key=0.5, spod=c('7fe0d0'), spod_sila=0.25)
def tove(o):
    mlha(o, 80, 180, 0.9)
    body = [(o.rng.uniform(10, 390), o.rng.uniform(20, 330)) for _ in range(16)]
    for i in range(15):   # hvězdná mapa, kterou nosí v hlavě
        o.sviti(cara([body[i], body[i+1]], 1.0), o.p['rim'], 0.14, 0.9)
        o.sviti(elipsa(*body[i], 2.6, 2.6), c('ffd0b8'), 0.45, 1.0)
    o.img = gauss(o.img, 1.2)
    h = Hlava(202, 232, 112, 150, t=-0.2, celist=0.86, brada=0.8, spic=0.98)
    h.krk = 0.44
    P = h.P
    trup(o, 200, 338, 142, 36, spad=1.25, barva=c('33201e'))
    # skořepina helmy za hlavou
    o.teleso(tvar([P(-1.42, 0.45), P(-1.55, -0.2), P(-1.32, -0.98), P(-0.62, -1.46), P(0.3, -1.5), P(1.12, -1.15),
                   P(1.48, -0.45), P(1.42, 0.3), P(1.15, 0.72), P(0.9, 0.2), P(-0.9, 0.2), P(-1.15, 0.72)]),
             c('6e3a30'), R=48, spec=0.75, lesk=30, stin=0.4)
    obliceja(o, h, KUZE3*0.95, oboci=HNEDA, sila_oboci=0.85, usi=False, pohled=-0.3)
    # pramen vlasů vyklouzlý z helmy
    vlasy(o, tvar([P(-0.86, -0.58), P(-0.45, -0.62), P(-0.68, -0.2), P(-0.82, 0.35), P(-0.72, 0.78), P(-0.98, 0.3)]), HNEDA*1.4, P(-0.2, -1.2), roztrepit=1.2, R=8)
    # čelo helmy a vysunuté hledí
    o.teleso(tvar([P(-1.22, -0.42), P(-1.05, -1.0), P(-0.4, -1.34), P(0.4, -1.34), P(1.05, -0.98), P(1.2, -0.42),
                   P(0.7, -0.6), P(0, -0.66), P(-0.7, -0.6)]), c('7c4236'), R=24, spec=0.8, lesk=34, stin=0.6)
    hm = tvar([P(-1.12, -0.52), P(-0.6, -0.66), P(0, -0.7), P(0.6, -0.66), P(1.1, -0.52), P(1.08, -0.1),
               P(0.8, 0.17), P(0.34, 0.21), P(-0.02, 0.06), P(-0.4, 0.22), P(-0.84, 0.19), P(-1.1, -0.08)])
    o.kryj(hm, c('1a0c10'), 0.55, 0.6)
    azur = c('79f0e0')
    odraz(o, hm, [('l', ([P(-1.0, -0.1), P(-0.5, -0.28), P(0.05, -0.22), P(0.45, -0.4), P(1.0, -0.3)], 1.6)),
                  ('r', (*P(-0.82, -0.04), *P(-0.6, 0.0), 1)), ('r', (*P(-0.82, 0.05), *P(-0.48, 0.085), 1)),
                  ('r', (*P(0.3, -0.02), *P(0.34, 0.12), 0)), ('r', (*P(0.42, -0.08), *P(0.46, 0.12), 0)),
                  ('r', (*P(0.54, 0.02), *P(0.58, 0.12), 0)), ('l', ([P(-0.3, -0.5), P(0.2, -0.52)], 1.4)),
                  ('k', (*P(0.72, -0.24), 2.6, 2.6)), ('k', (*P(-0.2, -0.02), 1.8, 1.8))], azur, 0.75)
    kruh = bez(elipsa(*P(0.66, -0.2), 17, 17, 0, 1.3), M())
    o.sviti(prunik(kruh, hm), azur, 0.55, 0.5)
    o.sviti(prunik(cara([P(-0.95, 0.0), P(-0.5, -0.45), P(0.1, -0.64)], 9), hm), o.p['rim'], 0.22, 2.5)
    o.teleso(bez(hm, cv2.erode(hm, np.ones((9, 9), np.uint8))), c('9a7a70'), R=3, spec=0.9, kov=0.4, stin=0.35)
    for s in (-1, 1):
        o.teleso(elipsa(*P(s*1.16, -0.32), 11, 14), PLECH*0.7, R=10, spec=0.7)
        o.teleso(cara([P(s*1.15, 0.45), P(s*0.72, 0.92), P(s*0.16, 1.16)], 8), c('3a2320'), R=5, spec=0.3)
    limec(o, h, 340, c('3b2421'), 26, 52, 20)
    o.teleso(cara([(150, 352), (122, 400), (140, 450), (186, 470)], 15), c('2a1d1c'), R=8, spec=0.5,
             hrbol=(2.2*np.sin((X+Y)*0.8)).astype(np.float32))
    o.teleso(obdelnik(180, 446, 228, 492, 9), PLECH*0.6, R=10, spec=0.6)
    lampa(o, 214, 462, azur, 3, 0.8)
    svy(o, [[(100, 400), (122, 520)], [(300, 396), (282, 520)]])


@postava('ragna', 'jejich', rim=1, key=0.55)
def ragna(o):
    mlha(o, 300, 200, 1.0)
    for _ in range(26):   # námraza
        x, y = o.rng.uniform(0, 400), o.rng.uniform(0, 300)
        o.sviti(cara([(x, y), (x+o.rng.uniform(-30, 30), y+o.rng.uniform(-30, 30))], 0.8), c('ffc0a8'), 0.14, 0.7)
    for r in (62, 98):
        o.sviti(elipsa(96, 120, r, r, 0, 1.6), o.p['rim'], 0.28, 1.6)
    o.sviti(cara([(96, 0), (96, 240)], 1.2), o.p['rim'], 0.2, 1.4)
    o.sviti(cara([(0, 120), (220, 120)], 1.2), o.p['rim'], 0.2, 1.4)
    h = Hlava(202, 222, 122, 172, t=-0.16, celist=0.98, brada=1.25, licni=1.14, spic=1.02)
    P = h.P
    trup(o, 200, 342, 168, 42, barva=c('1d1416'))
    obliceja(o, h, KUZE*1.02, vek=0.25, oboci=CERNA, sila_oboci=1.25,
             z_extra=-6*blob(*h.F(0.55, 0.45), 14, 20) - 6*blob(*h.F(-0.55, 0.45), 14, 20))
    # nakrátko ostříhaná strana a dlouhá ofina
    m = tvar([P(-1.06, 0.62), P(-1.2, -0.1), P(-1.06, -0.82), P(-0.45, -1.2), P(0.35, -1.18), P(0.92, -0.86), P(1.0, -0.56),
              P(0.6, -0.68), P(0.2, -0.56), P(-0.2, -0.3), P(-0.55, 0.02), P(-0.68, 0.34), P(-0.74, -0.12), P(-0.86, 0.2), P(-0.9, 0.66)])
    vlasy(o, m, c('1c1416'), P(0.3, -1.05), spec=0.45, roztrepit=1.0, R=20)
    # vysoký kožešinový límec
    x = h.x
    f = tvar([(x-112, 318), (x-66, 292), (x-46, 348), (x, 374), (x+46, 348), (x+66, 292), (x+112, 318), (x+150, 378),
              (x+96, 412), (x+30, 420), (x, 408), (x-30, 420), (x-96, 412), (x-150, 378)])
    vlasy(o, roztrep(f, o.rng, 4.5, 5), c('3d302d'), (x, 300), spec=0.1, roztrepit=2.5, R=30, pramen=1.6)
    svy(o, [[(200, 418), (196, 520)], [(96, 440), (128, 520)], [(304, 440), (272, 520)]], 0.8)
    for i in range(3):
        o.teleso(obdelnik(228, 444+i*17, 276, 452+i*17, 2), c('8a3a2a'), R=4, spec=0.5)


@postava('moll', 'sami', rim=-1, key=0.62)
def moll(o):
    mlha(o, 90, 180, 0.8)
    for x in range(14, 400, 62):   # zásuvky spisovny, přísně v řadě
        for y in range(20, 330, 46):
            o.kryj(obdelnik(x, y, x+54, y+38, 3), o.p['mlha']*(0.45 + 0.25*o.rng.random()), 0.8, 2.4)
            o.sviti(obdelnik(x+18, y+15, x+36, y+20, 1), o.p['key'], 0.12, 2.0)
    o.img *= (0.55 + 0.45*(1 - blob(330, 200, 180, 220)))[..., None]
    h = Hlava(200, 200, 118, 170, t=0.05, celist=0.88, brada=0.85, licni=1.05, spic=1.02)
    h.krk = 0.48
    P = h.P
    o.teleso(elipsa(200, 127, 38, 30), c('1f1712'), R=26, spec=0.4)    # drdol
    trup(o, 200, 318, 144, 36, spad=0.7, barva=c('1c1a18'), zahyby=0.4)
    obliceja(o, h, KUZE3*0.92, vek=0.35, oboci=HNEDA, sila_oboci=0.7, rty=c('5e2e2a'))
    m = tvar([P(-1.02, 0.1), P(-1.07, -0.48), P(-0.82, -0.96), P(0, -1.14), P(0.82, -0.96), P(1.07, -0.48),
              P(1.02, 0.1), P(0.9, -0.3), P(0.68, -0.68), P(0.02, -0.80), P(-0.68, -0.68), P(-0.9, -0.3)])
    vlasy(o, m, c('231a14'), P(0, -1.12), spec=0.55, roztrepit=0.3, R=14, lesk=40)
    o.kryj(cara([P(0.02, -1.13), P(0.0, -0.82)], 1.6), KUZE*0.6, 0.6, 0.6)
    bryle(o, h, False, c('ffe2ae'))
    limec(o, h, 318, c('201d1a'), 54, 46, 4, lem=c('b9a070'))
    svy(o, [[(200, 350), (200, 520)]], 0.9)
    knofliky(o, 212, 360, 5, 30, c('a58f62'), 3.5)
    odznak(o, 146, 402, r=8)
    # razítko připravené
    o.teleso(elipsa(322, 406, 17, 17), c('3a2618'), R=16, spec=0.7)
    o.teleso(obdelnik(314, 420, 330, 450, 4), c('3a2618'), R=8, spec=0.6)
    o.teleso(obdelnik(298, 448, 346, 470, 4), PLECH*0.7, R=8, spec=0.7)


@postava('dorn', 'nasi', rim=1, key=0.6, spod=c('ffc86a'), spod_sila=0.25)
def dorn(o):
    mlha(o, 280, 200, 0.8)
    for i in range(-3, 14):   # parkovací šrafy a přístavní světla
        o.kryj(tvar([(i*44, 318), (i*44+20, 318), (i*44+52, 268), (i*44+32, 268)], False), c('8a6a20'), 0.28, 2.4)
    for x in (30, 92, 312, 372):
        lampa(o, x, 120 + (x % 50), c('ffb74d'), 6, 0.75)
    o.bokeh(50, 0, 60, 400, 260, (1, 3), 0.5)
    h = Hlava(200, 210, 144, 166, t=-0.12, celist=1.07, brada=1.1, spic=0.97)
    h.krk = 0.7
    trup(o, 200, 320, 190, 56, spad=0.85, barva=c('222a3a'), R=80)
    obliceja(o, h, KUZE*1.06, vek=0.55, oboci=HNEDA, sila_oboci=1.2, strniste=0.35, pohled=-0.2)
    P = h.P
    for s in (-1, 1):
        vlasy(o, tvar([P(s*0.86, -0.55), P(s*1.05, -0.5), P(s*1.03, 0.05), P(s*0.9, 0.2), P(s*0.84, -0.2)]), c('2c211a'), P(0, -1), R=6)
    vousy(o, tvar([h.F(-0.42, 0.56), h.F(-0.16, 0.41), h.F(0, 0.45), h.F(0.16, 0.41), h.F(0.42, 0.56), h.F(0.18, 0.52), h.F(0, 0.55), h.F(-0.18, 0.52)]),
          c('33241b'), h.F(0, 0.3), R=8, roztrepit=1.2)
    cepice(o, h, c('252f44'), 1.3)
    klopy(o, 196, 332, c('283247'), 92, 130)
    o.teleso(cara([(150, 338), (170, 398), (196, 432), (232, 394), (248, 338)], 3.4), c('a43a2a'), R=2, spec=0.4)
    o.teleso(obdelnik(182, 426, 226, 448, 9, -12), c('aab0b8'), R=10, spec=0.9, kov=0.4)   # píšťalka
    o.teleso(elipsa(214, 436, 13, 13), c('aab0b8'), R=12, spec=0.9, kov=0.4)
    o.plocha(elipsa(214, 436, 4, 4), c('10131a'))


@postava('daniel', 'nasi', rim=-1, key=0.6, spod=c('ffb060'), spod_sila=0.2)
def daniel(o):
    mlha(o, 100, 200, 0.7)
    lampa(o, 70, 90, c('bfe0ff'), 22, 1.0)   # maják
    for a in (-8, 16):
        o.sviti(tvar([(70, 88), (420, 60+a*8), (420, 90+a*8), (70, 94)], False), o.p['rim'], 0.10, 8)
    panely(o, (1,))
    h = Hlava(198, 206, 132, 170, t=0.2, celist=1.08, brada=1.1)
    P = h.P
    # klíč opřený o rameno
    o.teleso(cara([(292, 520), (344, 300)], 17, False), PLECH*0.8, R=9, spec=0.8, kov=0.2)
    o.teleso(bez(elipsa(352, 272, 33, 33), tvar([(352, 272), (352, 225), (392, 244)], False)), PLECH*0.8, R=10, spec=0.8, kov=0.2,
             hrbol=-6*blob(352, 272, 12, 12))
    o.plocha(tvar([(344, 268), (356, 234), (378, 248), (362, 274)], False), o.p['tma'])
    trup(o, 196, 322, 172, 48, barva=c('262b30'))
    obliceja(o, h, KUZE*1.0, vek=0.15, oboci=HNEDA, strniste=0.55, usmev=0.5)
    m = tvar([P(-1.0, -0.02), P(-1.12, -0.55), P(-0.86, -1.05), P(-0.4, -1.22), P(-0.1, -1.14), P(0.34, -1.27), P(0.8, -1.02),
              P(1.08, -0.6), P(1.0, -0.06), P(0.86, -0.46), P(0.5, -0.66), P(0.16, -0.56), P(-0.1, -0.72), P(-0.56, -0.62), P(-0.86, -0.4)])
    vlasy(o, m, HNEDA*1.15, P(0.2, -1.0), roztrepit=2.4, pramen=1.4)
    # ochranné brýle na čele
    o.teleso(cara([P(-1.06, -0.55), P(0, -0.76), P(1.06, -0.55)], 11), c('2a1f18'), R=5, spec=0.3)
    for s in (-1, 1):
        x, y = h.F(0.42*s, -0.72, 0.7)
        o.teleso(elipsa(x, y, 27, 20, -6*s), PLECH, R=12, spec=0.9, kov=0.3)
        gl = elipsa(x, y, 19, 13, -6*s)
        o.teleso(gl, c('0e1a2a'), R=12, spec=1.2, lesk=40, stin=0.3)
        o.sviti(prunik(gl, cara([(x-18, y+8), (x+4, y-14)], 7)), o.p['rim'], 0.4, 1.0)
    klopy(o, 198, 334, c('2b3137'), 76, 90)
    svy(o, [[(204, 420), (204, 520)], [(108, 420), (164, 424)], [(108, 420), (110, 470)]])
    o.teleso(obdelnik(116, 396, 124, 430, 3, 6), c('b5803a'), R=4, spec=0.8)


@postava('mraz', 'sami', rim=1, key=0.6, spod=c('ffd58a'), spod_sila=0.35)
def mraz(o):
    regaly(o)
    o.img = gauss(o.img, 1.5)
    h = Hlava(198, 216, 120, 164, t=-0.25, celist=0.9, brada=0.9)
    h.krk = 0.46
    P = h.P
    o.teleso(elipsa(*P(0.55, -0.98), 36, 30), SEDA*0.6, R=26, spec=0.4)
    trup(o, 200, 334, 148, 38, spad=1.35, barva=c('2a241c'))
    obliceja(o, h, KUZE*0.95, vek=0.85, oboci=SEDA*0.6, sila_oboci=0.7, pohled=-0.3)
    m = tvar([P(-1.14, 0.42), P(-1.2, -0.4), P(-0.86, -1.02), P(0, -1.2), P(0.84, -1.0), P(1.14, -0.42), P(1.02, 0.3), P(0.92, -0.16),
              P(0.66, -0.64), P(0.0, -0.66), P(-0.34, -0.8), P(-0.74, -0.55), P(-0.9, -0.1), P(-0.92, 0.4)])
    vlasy(o, m, SEDA*0.62, P(0.45, -1.02), roztrepit=2.2, pramen=1.3)
    pramene(o, [P(-0.95, -0.2), P(0.96, -0.1)], (2, 68), 16, SEDA*0.75, 0.9, 0.5)
    o.teleso(cara([P(0.02, -1.36), P(1.14, -0.8)], 6, False), c('c49a3a'), R=3, spec=0.6)    # tužka v drdolu
    bryle(o, h, True, c('ffe0a0'))
    for s in (-1, 1):   # šátek přes ramena
        o.teleso(tvar([(200+s*30, 326), (200+s*86, 346), (200+s*150, 408), (200+s*96, 428), (200+s*6, 470), (200-s*12, 446), (200+s*26, 384)]),
                 c('3c2e1e'), R=18, spec=0.06, hrbol=(sum_(o.rng, 3)*1.4).astype(np.float32))
    o.teleso(elipsa(200, 456, 10, 10), c('9a8050'), R=9, spec=0.9)
    for i, (w_, col) in enumerate(((150, '2b2016'), (132, '35261a'), (144, '241c14'))):   # krabice v náručí
        o.teleso(obdelnik(330-w_/2, 492-i*24, 330+w_/2, 516-i*24, 3), c(col), R=6, spec=0.2)


@postava('jitka', 'nasi', rim=1, key=0.62)
def jitka(o):
    mlha(o, 290, 190, 0.6)
    okno_mustku(o, False, 70, planeta=(70, 330, 150, c('b9cfe6')), sirka=(14, 386), vrch=36, spodek=312)
    o.img = gauss(o.img, 1.6)
    h = Hlava(202, 202, 126, 170, t=0.22, celist=1.0, licni=1.08)
    h.krk = 0.52
    P = h.P
    trup(o, 200, 318, 156, 42, barva=c('1f2b40'))
    o.teleso(tvar([P(0.65, -0.55), P(1.35, -0.2), P(1.5, 0.45), P(1.2, 0.98), P(1.15, 0.3), P(0.9, 0.0)]), HNEDA*1.2, R=16, spec=0.4)
    obliceja(o, h, KUZE*1.04, vek=0.45, oboci=HNEDA, pohled=0.2, usmev=0.25)
    m = tvar([P(-1.04, 0.12), P(-1.1, -0.5), P(-0.78, -1.02), P(0.06, -1.18), P(0.86, -0.94), P(1.08, -0.45), P(1.0, 0.04),
              P(0.88, -0.38), P(0.56, -0.68), P(0.05, -0.72), P(-0.5, -0.66), P(-0.86, -0.34)])
    vlasy(o, m, HNEDA*1.25, P(1.3, -0.4), roztrepit=0.8)
    o.teleso(cara([P(-1.02, -0.5), P(-0.5, -0.86), P(0.1, -0.96), P(0.75, -0.8), P(1.02, -0.52)], 13), c('2f5078'), R=6, spec=0.3)
    nahlavka(o, h, -1)
    klopy(o, 202, 330, c('223049'), 74, 100)
    o.teleso(obdelnik(236, 400, 300, 424, 4), c('8a8f98'), R=5, spec=0.6)
    for i in range(3):
        o.sviti(obdelnik(130, 396+i*11, 130+38-i*7, 400+i*11), o.p['rim'], 0.55, 0.4)
    svy(o, [[(202, 432), (202, 520)], [(98, 398), (120, 520)]])


@postava('alma', 'jejich', rim=-1, key=0.7, ruseni=1.9)
def alma(o):
    mlha(o, 110, 260, 0.8)
    okno_mustku(o, False, 30, sirka=(44, 356), vrch=70, spodek=300)
    for _ in range(90):   # sníh za oknem
        o.sviti(elipsa(o.rng.uniform(50, 350), o.rng.uniform(76, 290), 1.8, 1.8), c('ffd8cc'), o.rng.uniform(.1, .5), 0.7)
    o.img = gauss(o.img, 2.0)
    h = Hlava(200, 270, 122, 138, t=0.18, celist=0.9, brada=0.65, spic=0.93)
    h.krk = 0.34
    P = h.P
    trup(o, 200, 366, 106, 24, spad=1.3, barva=c('3a211d'), R=50)
    obliceja(o, h, KUZE3*0.98, oboci=HNEDA, sila_oboci=0.6, pohled=0.35, usmev=0.3,
             z_extra=1.8*blob(*h.F(0.5, 0.4), 16, 16) + 1.8*blob(*h.F(-0.5, 0.4), 16, 16))
    for s in (-1, 1):   # culíky
        vlasy(o, tvar([P(s*0.9, -0.28), P(s*1.42, -0.12), P(s*1.55, 0.42), P(s*1.3, 0.85), P(s*1.12, 0.4), P(s*0.98, 0.05)]),
              HNEDA*1.2, P(s*0.8, -0.3), roztrepit=2.0, R=14)
        o.teleso(elipsa(*P(s*1.06, -0.18), 9, 7), c('c2503a'), R=6, spec=0.5)
    m = tvar([P(-1.08, 0.06), P(-1.14, -0.55), P(-0.76, -1.08), P(0.05, -1.22), P(0.82, -1.02), P(1.13, -0.5), P(1.06, 0.06),
              P(0.9, -0.34), P(0.62, -0.42), P(0.36, -0.36), P(0.05, -0.46), P(-0.3, -0.36), P(-0.6, -0.44), P(-0.88, -0.3)])
    vlasy(o, m, HNEDA*1.2, P(0.1, -1.05), roztrepit=2.0)
    o.teleso(tvar([(136, 360), (172, 350), (200, 368), (228, 350), (264, 360), (250, 392), (200, 386), (150, 392)]), c('5a2e26'), R=16, spec=0.08,
             hrbol=(2*np.sin(X*0.55)).astype(np.float32))
    # teploměr, který hlásí
    o.teleso(obdelnik(286, 368, 304, 480, 9, 14), c('9aa0a8'), R=9, spec=0.9)
    o.sviti(cara([(299, 382), (281, 452)], 3), c('ff5a3a'), 0.9, 0.4)
    lampa(o, 279, 462, c('ff5a3a'), 6, 0.8)


@postava('kvapilova', 'sami', rim=-1, key=0.62, spod=c('ffb52e'), spod_sila=0.15)
def kvapilova(o):
    mlha(o, 90, 190, 0.7)
    semafor(o, 54, 130, 1)
    o.kryj(obdelnik(306, 0, 400, 520), c('241a10'), 0.85, 2.5)        # futra s dluhy
    o.sviti(cara([(307, 0), (307, 520)], 3), o.p['rim'], 0.25, 1.5)
    for k in range(4):
        pismo_carky(o, 330, 50 + k*66, 10 if k < 3 else 4, c('d8d0c0'), 0.3)
    h = Hlava(196, 212, 128, 168, t=0.2, celist=1.06, licni=1.05)
    P = h.P
    trup(o, 196, 326, 162, 46, spad=1.1, barva=c('2b2318'))
    obliceja(o, h, KUZE*1.02, vek=0.7, oboci=ZRZ, usmev=-0.2, pohled=0.3)
    vlasy(o, tvar([P(-1.04, 0.5), P(-1.14, -0.3), P(-0.8, -0.8), P(0, -0.92), P(0.82, -0.78), P(1.12, -0.28), P(1.02, 0.44), P(0.94, -0.12),
                   P(0.62, -0.6), P(0.1, -0.56), P(-0.4, -0.68), P(-0.82, -0.36), P(-0.92, 0.1)]), ZRZ*0.9, P(0.3, -1.0), roztrepit=2.4)
    o.teleso(tvar([P(-1.14, -0.42), P(-1.02, -1.0), P(-0.3, -1.3), P(0.5, -1.26), P(1.08, -0.9), P(1.16, -0.4), P(0.8, -0.66), P(0, -0.78), P(-0.8, -0.66)]),
             c('6a4a22'), R=30, spec=0.12, hrbol=(sum_(o.rng, 6)*2).astype(np.float32))
    o.teleso(tvar([P(0.95, -0.62), P(1.55, -0.72), P(1.3, -0.4), P(1.6, -0.14), P(1.04, -0.36)]), c('6a4a22'), R=10, spec=0.1)
    o.teleso(cara([P(0.98, -0.2), P(1.28, 0.3)], 5, False), c('c49a3a'), R=3, spec=0.7)     # tužka za uchem
    klopy(o, 196, 338, c('342a1c'), 70, 96)
    svy(o, [[(196, 420), (196, 520)]])
    knofliky(o, 208, 428, 3, 34, c('6a5a40'), 5)


@postava('kvapil', 'sami', rim=1, key=0.55)
def kvapil(o):
    mlha(o, 300, 200, 0.7)
    semafor(o, 344, 132, 0)
    o.kryj(obdelnik(0, 300, 110, 520), c('1c1610'), 0.8, 3)
    for y in (60, 94, 128, 162, 196):   # účty napíchané na zdi
        o.kryj(obdelnik(30+o.rng.uniform(-8, 8), y, 92+o.rng.uniform(-8, 8), y+28, 1, o.rng.uniform(-9, 9)), c('a89c84'), 0.2, 1.6)
    h = Hlava(200, 210, 122, 180, t=-0.24, celist=0.96, brada=1.2)
    h.krk = 0.46
    P = h.P
    trup(o, 198, 330, 150, 40, spad=1.25, barva=c('231f19'))
    obliceja(o, h, KUZE*0.96, vek=0.6, oboci=ZRZ, strniste=0.6, pohled=-0.4)
    vlasy(o, tvar([P(-1.03, 0.14), P(-1.1, -0.5), P(-0.9, -0.62), P(0.9, -0.62), P(1.1, -0.5), P(1.02, 0.14), P(0.9, -0.3), P(-0.9, -0.3)]),
          ZRZ*0.7, P(0, -1), roztrepit=1.6, R=10)
    o.teleso(tvar([P(-1.16, -0.56), P(-1.2, -0.92), P(-0.6, -1.3), P(0.3, -1.32), P(1.04, -1.04), P(1.18, -0.6), P(0.6, -0.72), P(-0.6, -0.72)]),
             c('33291c'), R=22, spec=0.12, hrbol=(sum_(o.rng, 2)*0.8).astype(np.float32))
    o.teleso(tvar([P(-1.05, -0.66), P(-0.2, -0.74), P(0.62, -0.66), P(0.2, -0.46), P(-0.75, -0.46)]), c('261e14'), R=7, spec=0.15, stin=0.7)
    klopy(o, 198, 340, c('2b251d'), 68, 110)
    o.teleso(obdelnik(234, 420, 318, 500, 2, -11), c('6e6654'), R=4, spec=0.1)
    for i in range(6):
        o.kryj(cara([(244+i*2, 434+i*10), (300+i*2 - o.rng.uniform(0, 20), 423+i*10)], 1.6), c('1a150e'), 0.8, 0.4)


@postava('kvapilek', 'sami', rim=-1, key=0.65)
def kvapilek(o):
    mlha(o, 100, 180, 0.8)
    lampa(o, 56, 66, c('cfe4ff'), 18, 0.8)
    panely(o, (1,), barvy=[c('ffb52e'), c('45e08a')])
    h = Hlava(204, 222, 118, 156, t=0.14, celist=0.92, brada=0.85)
    h.krk = 0.46
    P = h.P
    trup(o, 204, 336, 136, 36, spad=1.4, barva=c('272a22'))
    obliceja(o, h, KUZE3*0.95, oboci=ZRZ, sila_oboci=0.8, pohled=0.4)
    m = tvar([P(-1.05, 0.2), P(-1.16, -0.5), P(-0.82, -1.1), P(0.02, -1.3), P(0.9, -1.04), P(1.14, -0.45), P(1.04, 0.2), P(0.92, -0.2),
              P(0.74, -0.28), P(0.56, -0.02), P(0.34, -0.3), P(0.08, -0.12), P(-0.16, -0.38), P(-0.5, -0.24), P(-0.66, -0.46), P(-0.9, -0.18)])
    vlasy(o, m, ZRZ, P(0.2, -1.15), roztrepit=2.6, pramen=1.5)
    o.teleso(tvar([(146, 330), (204, 372), (262, 330), (278, 362), (204, 414), (130, 362)]), c('30342a'), R=14, spec=0.08)
    # páka po rodičích
    o.teleso(cara([(322, 520), (338, 368)], 20, False), PLECH*0.75, R=10, spec=0.7)
    o.teleso(elipsa(340, 352, 27, 27), c('a3332a'), R=26, spec=0.9, lesk=34)
    o.teleso(obdelnik(290, 476, 360, 520, 8), PLECH*0.45, R=10, spec=0.4)


@postava('cisterna', 'sami', rim=1, key=0.5, spod=c('ffb52e'), spod_sila=0.45)
def cisterna(o):
    mlha(o, 300, 160, 0.5)
    okno_mustku(o, True, 130, planeta=(90, 150, 46, c('d8a060')), sirka=(8, 392), vrch=16, spodek=318)
    o.img = gauss(o.img, 0.9)
    # prázdné křeslo pilota
    o.teleso(tvar([(128, 520), (112, 318), (128, 226), (168, 196), (232, 196), (272, 226), (288, 318), (272, 520)]), c('2a2218'), R=42, spec=0.3,
             hrbol=(-5*blob(200, 330, 6, 120) - 4*blob(160, 330, 5, 100) - 4*blob(240, 330, 5, 100)).astype(np.float32))
    o.teleso(obdelnik(166, 150, 234, 200, 22), c('2a2218'), R=24, spec=0.3)
    for s in (-1, 1):
        o.teleso(cara([(200+s*30, 196), (200+s*44, 330), (200+s*20, 430)], 9), c('57431f'), R=4, spec=0.2)
    # rameno s objektivem
    o.teleso(cara([(400, 40), (352, 76), (320, 150), (282, 178)], 17), PLECH*0.6, R=9, spec=0.7)
    o.teleso(elipsa(268, 186, 46, 46), PLECH*0.75, R=36, spec=0.9, lesk=30)
    o.teleso(elipsa(262, 190, 30, 30), CERNA, R=10, spec=1.0, lesk=50)
    o.sviti(elipsa(262, 190, 19, 19, 0, 2.5), c('ffb52e'), 0.7, 0.8)
    lampa(o, 262, 190, c('ffc14d'), 7, 1.0)
    o.sviti(elipsa(252, 180, 4, 3), c('ffffff'), 0.6, 0.7)
    o.teleso(tvar([(-10, 520), (-10, 438), (80, 414), (320, 414), (410, 438), (410, 520)], False), c('211a12'), R=14, spec=0.3)
    for i in range(22):
        lampa(o, 30+i*16, 446 + (i % 3)*9, [c('ffb52e'), c('45e08a'), c('ff5a3a')][int(o.rng.integers(3))], 2.6, o.rng.uniform(.3, .9))
    for k, ch in enumerate((((0, 0), (22, 0), (22, 34), (0, 34), (0, 0)), ((0, 0), (22, 0), (22, 34), (0, 34)), ((0, 0), (0, 17), (22, 17), (22, 0), (22, 34)))):
        if k == 2:   # číslo 9
            o.sviti(cara([(58+a, 250+b) for a, b in ((22, 17), (0, 17), (0, 0), (22, 0), (22, 34), (0, 34))], 3.5, False), c('ffb52e'), 0.5, 0.9)


@postava('vranova', 'sami', rim=1, key=0.45, spod=c('ffc060'), spod_sila=0.75)
def vranova(o):
    mlha(o, 310, 190, 0.6)
    lampa(o, 64, 120, c('ffcf80'), 26, 0.75)
    o.kryj(tvar([(30, 110), (50, 70), (80, 70), (102, 110)], False), c('3a2a14'), 0.8, 3)
    for x in (300, 352):
        o.kryj(obdelnik(x, 60, x+38, 110, 2), c('3a2c18'), 0.8, 3)    # fotky na zdi
    h = Hlava(194, 222, 122, 162, t=0.26, celist=0.95, brada=0.9)
    h.krk = 0.48
    P = h.P
    o.teleso(elipsa(*P(-0.85, -0.55), 32, 34), c('4a3c30'), R=28, spec=0.4)
    trup(o, 196, 338, 152, 40, spad=1.4, barva=c('33251c'), zahyby=0.8)
    obliceja(o, h, KUZE*0.98, vek=0.85, oboci=SEDA*0.55, sila_oboci=0.7, pohled=0.6, usmev=-0.35)
    m = tvar([P(-1.1, 0.34), P(-1.16, -0.45), P(-0.82, -1.02), P(0.05, -1.17), P(0.86, -0.96), P(1.1, -0.4), P(1.0, 0.24),
              P(0.9, -0.3), P(0.6, -0.66), P(0.14, -0.78), P(-0.5, -0.6), P(-0.86, -0.2)])
    vlasy(o, m, c('6d6258'), P(-0.9, -0.55), roztrepit=1.2)
    for s in (-1, 1):   # pletený svetr
        o.teleso(tvar([(196+s*26, 330), (196+s*60, 340), (196+s*46, 420), (196+s*6, 520), (196-s*6, 520), (196+s*8, 410)]), c('43301f'), R=12, spec=0.05,
                 hrbol=(1.8*np.sin(Y*0.8 + X*0.3*s)).astype(np.float32))
    knofliky(o, 198, 432, 3, 30, c('5e4a32'), 5)
    # přijímač, potichu
    o.teleso(obdelnik(252, 410, 408, 512, 14), c('3a2614'), R=14, spec=0.35)
    o.sviti(obdelnik(270, 428, 384, 456, 4), c('ffb54a'), 0.55, 1.2)
    o.sviti(obdelnik(270, 428, 384, 456, 4), c('ffb54a'), 0.3, 14)
    for i in range(12):
        o.kryj(cara([(276+i*9, 432), (276+i*9, 440 + (i % 3)*3)], 1.2), c('2a1a08'), 0.8)
    o.kryj(cara([(336, 428), (336, 456)], 2), c('a02818'), 1.0)
    for x in (282, 372): o.teleso(elipsa(x, 486, 13, 13), c('7a6a4a'), R=12, spec=0.8)
    o.teleso(cara([(392, 412), (356, 300)], 2.2, False), PLECH, R=1.5, spec=0.8)


@postava('vitek', 'nasi', rim=1, key=0.65)
def vitek(o):
    mlha(o, 290, 230, 0.8)
    trubky(o, ((44, 34), (86, 18), (352, 40)), ((92, 22),))
    lampa(o, 318, 190, c('ffd070'), 5, 0.6)
    h = Hlava(198, 292, 116, 132, t=-0.18, celist=0.9, brada=0.65, spic=0.93)
    h.krk = 0.32
    P = h.P
    trup(o, 200, 396, 126, 34, spad=1.25, barva=c('2a3346'), R=48, zahyby=1.6)   # kombinéza po někom větším
    obliceja(o, h, KUZE3*1.0, oboci=PLAVA*0.7, sila_oboci=0.65, pohled=-0.3, usmev=0.6,
             z_extra=1.8*blob(*h.F(0.5, 0.4), 15, 15) + 1.8*blob(*h.F(-0.5, 0.4), 15, 15))
    vlasy(o, tvar([P(-1.06, 0.04), P(-1.12, -0.6), P(1.12, -0.6), P(1.04, 0.04), P(0.82, -0.34), P(0.5, -0.24), P(0.2, -0.4), P(-0.2, -0.26), P(-0.5, -0.42), P(-0.84, -0.3)]),
          PLAVA*0.85, P(0, -1), roztrepit=2.8, pramen=1.4, R=12)
    o.teleso(tvar([P(-1.6, -0.34), P(-1.5, -1.05), P(-0.8, -1.72), P(0.35, -1.8), P(1.25, -1.32), P(1.55, -0.62), P(1.6, -0.34), P(0.9, -0.55), P(0, -0.62), P(-0.9, -0.52)]),
             c('96742a'), R=52, spec=0.65, lesk=28, stin=0.7)                           # přilba o tři čísla větší
    o.teleso(cara([P(-1.66, -0.3), P(-0.9, -0.54), P(0, -0.63), P(0.9, -0.56), P(1.66, -0.3)], 10), c('8a6a24'), R=5, spec=0.6)
    lampa(o, *P(-0.15, -1.2), c('eaf4ff'), 8, 0.9)
    for s in (-1, 1):
        o.teleso(tvar([(200+s*18, 410), (200+s*42, 350), (200+s*92, 372), (200+s*86, 432), (200+s*30, 440)]), c('313b50'), R=12, spec=0.1)
    svy(o, [[(200, 424), (204, 520)]], 1.0, 2.4)
    o.teleso(cara([(108, 520), (130, 436)], 9, False), PLECH*0.8, R=5, spec=0.8)
    o.teleso(elipsa(132, 428, 15, 15, 0, 7), PLECH*0.8, R=4, spec=0.8)


@postava('vorel', 'jejich', rim=-1, key=0.4, spod=c('ffd9c8'), spod_sila=0.8)
def vorel(o):
    mlha(o, 100, 180, 0.8)
    okno_mustku(o, False, 60, sirka=(16, 250), vrch=40, spodek=300)
    panely(o, (1,))
    o.img = gauss(o.img, 1.2)
    h = Hlava(202, 204, 124, 170, t=-0.22, celist=1.02, brada=1.05, licni=1.1)
    h.krk = 0.54
    P = h.P
    trup(o, 202, 320, 166, 44, spad=0.9, barva=c('33201c'))
    obliceja(o, h, KUZE2*1.12, vek=0.3, oboci=CERNA, sila_oboci=1.1, pohled=-0.1, usmev=0.45)
    m = tvar([P(-1.03, 0.0), P(-1.08, -0.52), P(-0.78, -1.02), P(0, -1.16), P(0.8, -1.0), P(1.07, -0.5), P(1.02, 0.02),
              P(0.86, -0.42), P(0.5, -0.72), P(0, -0.76), P(-0.5, -0.7), P(-0.86, -0.4)])
    vlasy(o, m, c('2a1a12'), P(0.2, -1.1), roztrepit=0.6)
    body = [P(1.0, -0.4), P(1.12, 0.25), P(1.02, 0.85), P(0.86, 1.3), P(0.72, 1.75)]     # cop přes rameno
    for i, (a, b) in enumerate(zip(spline(body, 3, False)[:-1], spline(body, 3, False)[1:])):
        cx, cy = (a+b)/2
        o.teleso(elipsa(cx + (4 if i % 2 else -4), cy, 17 - i*0.55, 13 - i*0.3, 35 if i % 2 else -35), c('3a2418'), R=10, spec=0.5, stin=0.5)
    limec(o, h, 322, c('3a2420'), 34, 54, 16, lem=c('e07050'))
    for s in (-1, 1):
        o.teleso(tvar([(202+s*96, 350), (202+s*166, 384), (202+s*160, 402), (202+s*92, 368)], False), c('6a3428'), R=8, spec=0.5)
    # tabulka s rozkazy, svítí jí do tváře
    d = tvar([(96, 452), (268, 430), (290, 540), (106, 540)], False)
    o.teleso(d, c('1d1416'), R=8, spec=0.6)
    o.sviti(cara([(96, 452), (268, 430)], 3, False), c('ffd9c8'), 0.9, 0.6)
    o.sviti(cara([(96, 452), (268, 430)], 3, False), c('ffd9c8'), 0.5, 9)
    for i in range(4):
        o.sviti(cara([(122, 470+i*13), (236 - i*14, 456+i*13)], 2, False), o.p['rim'], 0.3, 0.6)


@postava('pumr', 'sami', rim=-1, key=0.55, spod=c('ffb060'), spod_sila=0.4)
def pumr(o):
    mlha(o, 90, 200, 0.7)
    lampa(o, 330, 80, c('cfe4ff'), 10, 0.7)
    trubky(o, ((372, 30),), ((60, 18),))
    for i in range(5):     # rozehraná dáma
        for j in range(4):
            if (i+j) % 2: o.kryj(obdelnik(14+i*17, 140+j*17, 31+i*17, 157+j*17), o.p['key'], 0.18, 1.2)
    h = Hlava(200, 196, 134, 168, t=0.16, celist=1.05)
    P = h.P
    trup(o, 200, 326, 170, 48, spad=1.3, barva=c('2a2a26'), zahyby=0.7)
    obliceja(o, h, KUZE*0.98, vek=0.9, oboci=SEDA, sila_oboci=1.5, pohled=0.3)
    for s in (-1, 1):
        vlasy(o, tvar([P(s*0.78, -0.66), P(s*1.12, -0.55), P(s*1.34, 0.2), P(s*1.3, 0.9), P(s*1.05, 0.6), P(s*0.95, 0.2), P(s*0.86, -0.2)]),
              SEDA*0.75, P(0, -1.0), roztrepit=3.2, pramen=1.6, R=16)
    pramene(o, [P(-0.6, -0.8), P(-0.2, -0.95)], (40, -16), 14, SEDA, 0.8, 0.5)
    vousy(o, tvar([h.F(-0.86, 0.22), h.F(-0.5, 0.5), h.F(-0.14, 0.4), h.F(0, 0.44), h.F(0.14, 0.4), h.F(0.5, 0.5), h.F(0.86, 0.22),
                   P(1.02, 0.8), P(0.72, 1.46), P(0.1, 1.86), P(-0.55, 1.58), P(-1.02, 0.86)]), SEDA*0.72, h.F(0, 0.2), roztrepit=3.4, pramen=1.5, R=34)
    for s in (-1, 1):
        vousy(o, tvar([h.F(0, 0.46), h.F(s*0.3, 0.46), h.F(s*0.62, 0.72), h.F(s*0.24, 0.57), h.F(0, 0.55)]), SEDA*0.95, h.F(0, 0.2), roztrepit=1.6, R=8)
    o.teleso(cara([(120, 366), (150, 408), (204, 426), (260, 404), (284, 362)], 24), c('35342e'), R=12, spec=0.05,
             hrbol=(2.2*np.sin(X*0.75)).astype(np.float32))
    for x in (120, 160, 244, 284):
        o.teleso(cara([(x, 440), (x+2, 520)], 13, False), c('2e2e29'), R=7, spec=0.05, hrbol=(2*np.sin(Y*0.5)).astype(np.float32), stin=0.3)


@postava('arne', 'jejich', rim=1, key=0.4, spod=c('ff8a30'), spod_sila=0.75)
def arne(o):
    mlha(o, 310, 300, 0.7)
    trubky(o, ((34, 30), (356, 22), (388, 30)), ((76, 26), (130, 14)))
    o.kryj(obdelnik(296, 200, 392, 330, 20), c('140806'), 0.9, 2.5)
    o.sviti(obdelnik(312, 218, 376, 312, 14), c('ff6a1c'), 0.6, 4)
    o.zare(344, 280, 90, 100, c('ff6a1c'), 0.4)
    for x in (328, 344, 360): o.kryj(obdelnik(x-3, 214, x+3, 316), c('1a0a05'), 0.85, 2)
    h = Hlava(194, 214, 130, 164, t=0.28, celist=1.14, brada=1.0, licni=1.06, spic=0.98)
    h.krk = 0.66
    P = h.P
    trup(o, 194, 318, 180, 54, spad=0.75, barva=c('2a1a16'), R=68)
    obliceja(o, h, KUZE2*1.1, vek=0.4, oboci=CERNA, sila_oboci=1.2, strniste=0.75, pohled=0.2)
    o.teleso(tvar([P(-1.05, -0.46), P(-0.95, -0.98), P(-0.2, -1.22), P(0.65, -1.12), P(1.07, -0.66), P(1.04, -0.42), P(0.5, -0.66), P(-0.4, -0.66)]),
             c('5a2a1e'), R=30, spec=0.12, hrbol=(sum_(o.rng, 5)*2).astype(np.float32))    # šátek na hlavě
    o.teleso(elipsa(*P(-1.08, -0.5), 14, 11), c('5a2a1e'), R=9, spec=0.1)
    o.teleso(cara([P(-1.08, -0.45), P(-1.42, -0.02)], 10, False), c('4e241a'), R=5, spec=0.1)
    o.teleso(tvar([(128, 322), (170, 344), (194, 372), (218, 344), (262, 322), (248, 366), (194, 398), (140, 366)]), c('4a281c'), R=16, spec=0.08,
             hrbol=(sum_(o.rng, 6)*2.5).astype(np.float32))
    svy(o, [[(118, 396), (140, 520)], [(270, 394), (254, 520)]], 1.0, 3)
    o.teleso(cara([(66, 520), (92, 356)], 13, False), c('3a2414'), R=7, spec=0.2)
    o.teleso(tvar([(70, 362), (112, 368), (122, 290), (100, 270), (80, 286)]), PLECH*0.5, R=8, spec=0.7)


@postava('moucka', 'nasi', rim=1, key=0.65, spod=c('ffb870'), spod_sila=0.45)
def moucka(o):
    mlha(o, 280, 200, 0.8)
    o.kryj(obdelnik(0, 80, 400, 92), o.p['tma'], 0.9, 1.5)
    for x, r in ((36, 30), (100, 22), (318, 24), (372, 34)):   # hrnce a pánve nad hlavou
        o.kryj(cara([(x, 90), (x, 124)], 3), o.p['tma'], 0.9, 1.5)
        o.teleso(elipsa(x, 124+r, r, r), PLECH*0.55, R=r*0.8, spec=0.6, stin=0.2, key=0.4)
    o.img = gauss(o.img, 2.2)
    h = Hlava(200, 238, 152, 162, t=0.12, celist=1.08, brada=1.0, spic=0.95)
    h.krk = 0.68
    P = h.P
    trup(o, 200, 344, 184, 58, spad=0.95, barva=c('8a8a86'), R=84, spec=0.08)
    obliceja(o, h, KUZE3*1.03, vek=0.5, oboci=HNEDA, usmev=0.8,
             z_extra=1.8*blob(*h.F(0.5, 0.34), 18, 18) + 1.8*blob(*h.F(-0.5, 0.34), 18, 18))
    for s in (-1, 1):
        vousy(o, tvar([h.F(0, 0.43), h.F(s*0.26, 0.42), h.F(s*0.5, 0.52), h.F(s*0.68, 0.4), h.F(s*0.58, 0.62), h.F(s*0.26, 0.57), h.F(0, 0.53)]),
              c('3a2a20'), h.F(0, 0.3), R=9, roztrepit=0.9, spec=0.3)
    # vysoká kuchařská čepice
    puf = spoj(elipsa(152, 117, 46, 46), elipsa(206, 95, 56, 52), elipsa(258, 119, 44, 44), obdelnik(142, 117, 260, 167, 8))
    o.teleso(puf, c('c4c0b6'), R=38, spec=0.08, hrbol=(-4*blob(178, 137, 4, 34, 8) - 4*blob(232, 137, 4, 34, -8)).astype(np.float32))
    o.teleso(tvar([P(-0.96, -0.62), P(-0.98, -0.94), P(0, -1.06), P(0.98, -0.94), P(0.96, -0.62), P(0, -0.74)]), c('b8b4aa'), R=14, spec=0.1,
             hrbol=(1.5*np.sin(X*0.35)).astype(np.float32))
    for s in (-1, 1):
        o.teleso(tvar([(200+s*4, 388), (200+s*40, 332), (200+s*76, 348), (200+s*52, 396)]), c('9a9a94'), R=10, spec=0.08)
        knofliky(o, 200+s*34, 416, 3, 36, c('2a3242'), 7)
    o.teleso(tvar([(176, 378), (224, 378), (212, 396), (222, 430), (200, 444), (178, 430), (188, 396)]), c('7a2a22'), R=10, spec=0.1)
    for k in range(3):
        o.sviti(cara([(330+k*16, 430), (318+k*16, 370), (340+k*14, 310), (326+k*16, 250)], 12), o.p['key'], 0.10, 8)


@postava('zelinkova', 'sami', rim=-1, key=0.62)
def zelinkova(o):
    mlha(o, 100, 180, 0.7)
    for i in range(7):     # skleník s prázdnými truhlíky
        x = i*68 - 4
        o.kryj(cara([(x, 0), (x+10, 250)], 6, False), o.p['tma'], 0.9, 2.2)
        o.sviti(cara([(x+4, 0), (x+14, 250)], 2, False), o.p['rim'], 0.16, 2.0)
    for y in (60, 250):
        o.kryj(obdelnik(0, y, 400, y+7), o.p['tma'], 0.9, 2.0)
    for x in (10, 76, 290, 356):
        o.kryj(tvar([(x, 262), (x+46, 262), (x+38, 296), (x+8, 296)], False), c('4a2e18'), 0.85, 2.6)
    o.sviti(cara([(96, 258), (100, 232), (112, 222)], 2.4), c('8ab060'), 0.35, 1.5)
    h = Hlava(202, 210, 126, 170, t=-0.14, celist=1.06, brada=1.15)
    h.krk = 0.54
    P = h.P
    trup(o, 202, 324, 160, 44, barva=c('232a22'))
    o.teleso(tvar([P(-1.26, 0.72), P(-1.34, -0.3), P(-0.9, -1.12), P(0.05, -1.3), P(0.96, -1.06), P(1.32, -0.3), P(1.24, 0.72), P(0.8, 0.6), P(-0.8, 0.6)]),
             c('2a1c10'), R=30, spec=0.4, stin=0.4)
    obliceja(o, h, KUZE*1.0, vek=0.55, oboci=HNEDA, pohled=-0.25, usmev=-0.3, usi=False)
    for s in (-1, 1):
        vlasy(o, tvar([P(0.12, -1.2), P(s*0.94, -0.98), P(s*1.26, -0.2), P(s*1.2, 0.74), P(s*0.94, 0.66), P(s*0.9, 0.0), P(s*0.72, -0.5), P(0.12, -0.8)]),
              c('2f1f12'), P(0.12, -1.15), roztrepit=0.7, spec=0.45)
    klopy(o, 202, 336, c('2a3228'), 84, 130)
    o.teleso(cara([(132, 352), (158, 414), (202, 446), (246, 414), (272, 352)], 7), c('a8894a'), R=4, spec=0.9, kov=0.3,
             hrbol=(1.6*np.sin((X+Y)*0.9)).astype(np.float32))
    o.teleso(elipsa(202, 462, 24, 24), c('a8894a'), R=14, spec=0.9, kov=0.3, hrbol=(-4*blob(202, 462, 10, 10)).astype(np.float32))


@postava('burianova', 'sami', rim=1, key=0.45, spod=c('cfe0ff'), spod_sila=0.35)
def burianova(o):
    o.zare(200, 190, 190, 190, o.p['mlha'], 0.4)
    okno = elipsa(266, 150, 128, 128)     # průlez člunu
    o.kryj(okno, c('050810'), 0.9, 2)
    o.bokeh(40, 180, 60, 350, 240, (0.5, 1.6), 0.9, [c('dfe8ff')], 0.6)
    o.teleso(elipsa(266, 150, 134, 134, 0, 18), c('3a3226'), R=9, spec=0.5, rim=0.6, key=0.5)
    for a in range(0, 360, 30):
        o.sviti(elipsa(266+134*np.cos(np.radians(a)), 150+134*np.sin(np.radians(a)), 3, 3), o.p['rim'], 0.4, 1)
    o.img = gauss(o.img, 1.8)
    h = Hlava(192, 228, 116, 158, t=0.2, celist=0.92, brada=0.95, licni=1.1)
    h.krk = 0.46
    P = h.P
    # přikrývka přes hlavu a ramena
    trup(o, 192, 342, 156, 38, spad=1.5, barva=c('3b3326'), zahyby=1.8)
    o.teleso(tvar([P(-1.7, 1.55), P(-1.52, 0.1), P(-1.2, -0.9), P(-0.4, -1.38), P(0.55, -1.34), P(1.3, -0.85), P(1.55, 0.2), P(1.72, 1.55), P(0.9, 1.1), P(-0.9, 1.1)]),
             c('453b2c'), R=46, spec=0.05, hrbol=(sum_(o.rng, 10)*2.4).astype(np.float32))
    o.plocha(tvar([P(-1.14, 0.7), P(-1.16, -0.4), P(-0.6, -1.05), P(0.3, -1.1), P(0.98, -0.72), P(1.18, 0.2), P(1.0, 0.95), P(0, 1.2), P(-0.9, 1.0)]), c('0e0b07'), 0.96, 3)
    obliceja(o, h, KUZE*0.96, vek=0.35, oboci=HNEDA, usi=False, pohled=0.2)
    vlasy(o, tvar([P(-0.98, -0.1), P(-0.92, -0.8), P(0, -1.04), P(0.92, -0.78), P(0.96, -0.1), P(0.66, -0.66), P(0.1, -0.74), P(-0.36, -0.56), P(-0.66, -0.66), P(-0.86, 0.3)]),
          c('2e2016'), P(0.1, -1.05), roztrepit=1.8, R=10)
    for s in (-1, 1):
        o.teleso(tvar([P(s*0.98, -0.6), P(s*1.3, -0.35), P(s*1.28, 0.7), P(s*0.7, 1.35), P(s*0.2, 2.2), P(s*1.4, 1.6)]), c('4a3f2f'), R=18, spec=0.05,
                 hrbol=(sum_(o.rng, 5)*1.6).astype(np.float32))
    o.teleso(obdelnik(204, 422, 326, 540, 5, 8), c('6e5a38'), R=6, spec=0.2)       # seznam všeho
    o.teleso(obdelnik(214, 438, 316, 540, 2, 8), c('9c9684'), R=3, spec=0.05)
    for i in range(7):
        o.kryj(cara([(228-i*1.6, 450+i*11), (298-i*1.6 - o.rng.uniform(0, 24), 460+i*11)], 1.6), c('201a10'), 0.75, 0.4)
    o.teleso(obdelnik(246, 414, 290, 434, 4, 8), PLECH, R=5, spec=0.8)


@postava('chalupa', 'sami', rim=-1, key=0.55, spod=c('cfe4ff'), spod_sila=0.5)
def chalupa(o):
    mlha(o, 90, 190, 0.5)
    o.zare(200, 260, 220, 150, c('26405a'), 0.6)
    for x, y, r in ((30, 250, 60), (110, 290, 44), (330, 236, 70), (392, 300, 50), (250, 310, 36)):    # ledové kry
        t = tvar([(x-r, y+80, 1), (x-r*0.7, y-r*0.2, 1), (x-r*0.1, y-r, 1), (x+r*0.6, y-r*0.35, 1), (x+r, y+80, 1)])
        o.kryj(t, c('2a4258'), 0.85, 2.4)
        o.sviti(cara([(x-r*0.7, y-r*0.2), (x-r*0.1, y-r), (x+r*0.6, y-r*0.35)], 2, False), c('bfe0ff'), 0.3, 1.8)
    for _ in range(120):
        o.sviti(elipsa(o.rng.uniform(0, 400), o.rng.uniform(0, 360), 1.3, 1.3), c('e8f2ff'), o.rng.uniform(.08, .35), 0.8)
    h = Hlava(200, 216, 126, 164, t=-0.1, celist=1.06)
    P = h.P
    trup(o, 200, 334, 182, 52, spad=0.9, barva=c('2c2a22'), R=80, zahyby=1.4)
    kapuce = tvar([P(-1.72, 0.9), P(-1.66, -0.3), P(-1.18, -1.2), P(0, -1.56), P(1.18, -1.2), P(1.66, -0.3), P(1.72, 0.9), P(1.0, 1.35), P(-1.0, 1.35)])
    o.teleso(kapuce, c('37342a'), R=40, spec=0.12, hrbol=(sum_(o.rng, 12)*1.5).astype(np.float32))
    otvor = tvar([P(-1.14, 0.78), P(-1.18, -0.3), P(-0.76, -0.96), P(0, -1.14), P(0.76, -0.96), P(1.18, -0.3), P(1.14, 0.78), P(0, 1.3)])
    lem = bez(cv2.dilate(otvor, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (66, 66))), otvor)
    o.plocha(otvor, c('0c0a07'), 0.97, 2)
    obliceja(o, h, KUZE2*1.15, vek=0.75, oboci=BILA*0.8, sila_oboci=1.4, usi=False)
    vousy(o, tvar([h.F(-0.9, 0.2), h.F(-0.4, 0.5), h.F(0, 0.44), h.F(0.4, 0.5), h.F(0.9, 0.2), P(0.9, 0.95), P(0.4, 1.3), P(-0.4, 1.3), P(-0.9, 0.95)]),
          c('a9b2ba')*0.82, h.F(0, 0.2), roztrepit=2.6, pramen=1.4, R=24)
    o.teleso(tvar([P(-1.06, -0.46), P(-0.98, -1.0), P(0, -1.2), P(0.98, -1.0), P(1.06, -0.46), P(0, -0.64)]), c('4a3a2a'), R=24, spec=0.05,
             hrbol=(1.8*np.sin(X*0.8)).astype(np.float32), stin=0.65)
    vlasy(o, roztrep(lem, o.rng, 5, 5), c('6a604c'), P(0, 0), roztrepit=3.0, R=16, pramen=1.8, spec=0.1)
    svy(o, [[(200, 424), (200, 520)]], 1.0, 4)
    o.teleso(obdelnik(236, 436, 300, 466, 5), c('5a5440'), R=8, spec=0.2)


@postava('zavora', 'sami', rim=1, key=0.55, spod=c('ff5a3a'), spod_sila=0.25)
def zavora(o):
    mlha(o, 300, 140, 0.7)
    okno_mustku(o, False, 100, sirka=(-20, 420), vrch=-10, spodek=360)
    for i, y in enumerate((300, 326, 356)):
        o.sviti(cara([(150+i*16, y), (20-i*30, 520)], 3, False), c('ffb52e'), 0.18, 3)
        o.sviti(cara([(250-i*16, y), (380+i*30, 520)], 3, False), c('ffb52e'), 0.18, 3)
    o.img = gauss(o.img, 1.8)
    # sloupek s hlavou automatu
    o.teleso(obdelnik(226, 250, 318, 540, 14), c('4a3c20'), R=34, spec=0.5)
    o.teleso(obdelnik(204, 96, 340, 262, 34), c('5a4a28'), R=40, spec=0.7, lesk=26)
    o.teleso(obdelnik(222, 118, 322, 200, 16), CERNA*0.8, R=8, spec=0.9, lesk=40, stin=0.3)
    o.sviti(elipsa(272, 158, 27, 27, 0, 3), c('ff5a3a'), 0.75, 0.8)
    lampa(o, 272, 158, c('ff6a45'), 11, 1.0)
    o.sviti(elipsa(262, 148, 4, 3), c('ffffff'), 0.7, 0.6)
    for i in range(5):   # mluvítko
        o.plocha(obdelnik(244, 214+i*8, 300, 217+i*8, 1), c('100c06'))
    lampa(o, 272, 84, c('ffb52e'), 10, 0.9)
    # rameno závory
    o.teleso(elipsa(214, 330, 34, 34), PLECH*0.6, R=26, spec=0.8)
    rameno = tvar([(226, 310), (-30, 402), (-30, 444), (232, 346)], False)
    o.teleso(rameno, c('c2bba8'), R=17, spec=0.4)
    for k in range(5):
        x = 188 - k*56
        o.teleso(prunik(rameno, tvar([(x, 290), (x-30, 290), (x-78, 470), (x-48, 470)], False)), c('9a2a1c'), R=12, spec=0.4, stin=0)
    knofliky(o, 214, 330, 1, 0, c('b0a070'), 9)


@postava('hruby', 'nasi', rim=-1, key=0.6)
def hruby(o):
    mlha(o, 90, 180, 0.6)
    okno_mustku(o, True, 90, sirka=(30, 370), vrch=34, spodek=320)
    o.img = gauss(o.img, 1.4)
    h = Hlava(202, 208, 126, 176, t=0.1, celist=1.04, brada=1.05)
    P = h.P
    trup(o, 202, 326, 164, 46, spad=1.3, barva=c('19223a'))
    obliceja(o, h, KUZE*0.93, vek=0.55, oboci=CERNA, strniste=0.5, usmev=-0.35,
             z_extra=-3*blob(*h.F(0.4, 0.12), 16, 6) - 3*blob(*h.F(-0.4, 0.12), 16, 6))
    for s in (-1, 1):
        vlasy(o, tvar([P(s*0.84, -0.55), P(s*1.08, -0.5), P(s*1.04, 0.04), P(s*0.92, 0.2), P(s*0.86, -0.2)]), c('191210'), P(0, -1), R=7)
    cepice(o, h, c('1d2742'), 0.7)
    limec(o, h, 328, c('1f2944'), 36, 56, 22)
    o.teleso(tvar([(182, 340), (202, 352), (222, 340), (212, 470), (202, 488), (192, 470)], False), c('0f1420'), R=6, spec=0.2)     # povolená kravata
    svy(o, [[(110, 404), (166, 396)]])
    o.teleso(obdelnik(126, 374, 160, 402, 2, -9), c('a8a498'), R=3, spec=0.15)     # fotka z domova
    o.kryj(elipsa(142, 387, 6, 7), c('4a3a30'), 0.9, 0.6)
    x, y = 270, 414    # straka
    o.teleso(tvar([(x-30, y+6), (x-8, y-10), (x+6, y-16), (x+16, y-10), (x+8, y-2), (x+36, y+16), (x+6, y+8), (x-6, y+10)]), c('c5ccd6'), R=5, spec=0.9, kov=0.4)


@postava('bodlak', 'sami', rim=1, key=0.55, spod=c('ffb870'), spod_sila=0.2)
def bodlak(o):
    mlha(o, 300, 160, 0.8)
    o.bokeh(60, 0, 20, 400, 300, (0.5, 1.4), 0.8, [c('e8e0d0')], 0.6)
    for x, y, r in ((52, 100, 17), (96, 196, 11), (344, 92, 13), (372, 204, 19), (44, 260, 14)):   # ovce: sběrné stroje
        o.teleso(elipsa(x, y, r*1.35, r), o.p['mlha']*0.9, R=r, spec=0.5, stin=0, rim=0.8, key=0.5)
        for k in (-1, 0, 1):
            o.sviti(cara([(x+k*r*0.8, y+r*0.7), (x+k*r*1.3, y+r*1.7)], 2), o.p['mlha'], 0.5, 0.8)
        lampa(o, x + r*0.7, y-2, c('ffcf70'), 2.6, 0.9)
    o.img = gauss(o.img, 1.7)
    o.teleso(cara([(340, 540), (344, 190), (336, 150), (312, 140), (296, 156), (300, 178)], 11), c('4a3420'), R=6, spec=0.35)    # hůl
    h = Hlava(194, 222, 122, 166, t=0.22, celist=1.0)
    P = h.P
    trup(o, 194, 338, 170, 48, spad=1.2, barva=c('33261a'), zahyby=1.5)
    obliceja(o, h, KUZE2*1.12, vek=0.8, oboci=c('6a5a48'), sila_oboci=1.3, pohled=0.4)
    vlasy(o, tvar([P(-1.02, -0.6), P(-1.3, 0.2), P(-1.2, 1.0), P(-0.9, 0.5), P(-0.85, -0.3)]), c('5a4a3a'), P(0, -1), roztrepit=3, R=10)
    vlasy(o, tvar([P(1.02, -0.6), P(1.26, 0.2), P(1.16, 0.9), P(0.9, 0.4), P(0.86, -0.3)]), c('5a4a3a'), P(0, -1), roztrepit=3, R=10)
    vousy(o, tvar([h.F(-0.7, 0.34), h.F(-0.3, 0.46), h.F(0, 0.43), h.F(0.3, 0.46), h.F(0.7, 0.34), P(0.82, 0.96), P(0.3, 1.34), P(-0.4, 1.3), P(-0.86, 0.9)]),
          c('645442'), h.F(0, 0.2), roztrepit=3, pramen=1.6, R=24)
    # klobouk se širokou krempou
    o.teleso(tvar([P(-0.94, -0.66), P(-0.84, -1.34), P(-0.3, -1.6), P(0.05, -1.46), P(0.42, -1.62), P(0.9, -1.3), P(0.96, -0.66), P(0, -0.8)]),
             c('3a2a1a'), R=28, spec=0.15)
    o.teleso(tvar([P(-1.98, -0.42), P(-1.2, -0.86), P(0, -0.84), P(1.2, -0.86), P(1.96, -0.5), P(1.2, -0.48), P(0.2, -0.4), P(-1.0, -0.36)]),
             c('33241a'), R=10, spec=0.2, stin=0.75)
    o.teleso(cara([P(-0.92, -0.78), P(0, -0.92), P(0.92, -0.78)], 8), c('6a3a20'), R=4, spec=0.3)
    o.teleso(tvar([(118, 352), (194, 390), (270, 348), (290, 390), (210, 452), (100, 404)]), c('4a2e1a'), R=18, spec=0.05,
             hrbol=(sum_(o.rng, 4)*2).astype(np.float32))


@postava('ticha', 'sami', rim=-1, key=0.65)
def ticha(o):
    mlha(o, 100, 190, 0.6)
    o.kryj(obdelnik(18, 24, 262, 190, 4), c('16201a'), 0.95, 1.4)      # tabule
    o.sviti(obdelnik(18, 24, 262, 190, 4) - obdelnik(26, 32, 254, 182, 2), o.p['mlha'], 0.8, 1.0)
    for l in ([(50, 66), (92, 66)], [(71, 45), (71, 88)], [(106, 58), (130, 58)], [(106, 74), (130, 74)], [(44, 130), (60, 112), (76, 140), (96, 118), (110, 134)]):
        o.sviti(cara(l, 2.4, False), c('e8e4d4'), 0.22, 0.9)
    o.sviti(elipsa(200, 100, 30, 30, 0, 2), c('e8e4d4'), 0.2, 0.9)
    # koza sedí vzadu
    k = c('6a6254')
    o.teleso(tvar([(296, 420), (300, 330), (318, 280), (356, 280), (390, 340), (396, 420)]), k, R=34, spec=0.05, key=0.7)
    o.teleso(tvar([(292, 214), (322, 196), (356, 210), (352, 262), (334, 306), (316, 310), (302, 270)]), k*1.1, R=22, spec=0.08,
             hrbol=(5*blob(324, 280, 10, 22)).astype(np.float32))
    for s, x in ((-1, 300), (1, 350)):
        o.teleso(cara([(x, 212), (x+s*16, 180), (x+s*36, 172)], 8), c('8a7a58'), R=4, spec=0.4)
        o.teleso(tvar([(x, 220), (x+s*46, 228), (x+s*52, 244), (x+s*6, 238)]), k*0.85, R=8, spec=0.05)
        o.sviti(elipsa(324+s*17, 236, 4.4, 3), c('ffc860'), 0.6, 0.6)
        o.plocha(obdelnik(321+s*17, 235, 327+s*17, 237), c('120c06'))
    vlasy(o, tvar([(316, 304), (338, 302), (326, 346)]), k*1.2, (327, 290), roztrepit=2, R=8)
    o.img = gauss(o.img, 0.9)
    h = Hlava(178, 214, 118, 164, t=0.18, celist=0.9, brada=0.9)
    h.krk = 0.46
    P = h.P
    o.teleso(tvar([P(-1.4, 1.7), P(-1.35, -0.3), P(-0.8, -1.14), P(0.05, -1.28), P(0.95, -1.05), P(1.3, -0.2), P(1.36, 1.7), P(0, 1.4)]), c('2c1a10'), R=34, spec=0.3)
    trup(o, 178, 332, 136, 36, spad=1.35, barva=c('3a2a20'))
    obliceja(o, h, KUZE3*0.96, vek=0.2, oboci=HNEDA, sila_oboci=0.8, usmev=0.6, usi=False)
    for s in (-1, 1):
        vlasy(o, tvar([P(0.2, -1.22), P(s*0.98, -0.94), P(s*1.28, -0.1), P(s*1.3, 0.9), P(s*1.5, 1.7), P(s*1.0, 1.5), P(s*0.92, 0.4), P(s*0.88, -0.3), P(0.2, -0.8)]),
              c('331f12'), P(0.2, -1.2), roztrepit=1.8, spec=0.4)
    bryle(o, h, True)
    klopy(o, 178, 342, c('443024'), 66, 92)
    o.teleso(obdelnik(166, 372, 192, 386, 5), c('b0a890'), R=5, spec=0.4)


@postava('sova', 'sami', rim=1, key=0.62, spod=c('cfe0ff'), spod_sila=0.2)
def sova(o):
    mlha(o, 290, 190, 0.8)
    for x in (16, 60):     # závěs na ošetřovně
        o.kryj(obdelnik(x, 0, x+26, 420, 12), o.p['mlha']*0.8, 0.7, 6)
    o.sviti(spoj(obdelnik(326, 76, 344, 140), obdelnik(303, 99, 367, 117)), c('a8ffd0'), 0.38, 2.4)
    o.sviti(spoj(obdelnik(326, 76, 344, 140), obdelnik(303, 99, 367, 117)), c('a8ffd0'), 0.2, 16)
    h = Hlava(196, 204, 124, 172, t=-0.26, celist=1.0, brada=1.0, licni=1.04)
    P = h.P
    trup(o, 198, 320, 158, 44, spad=1.0, barva=c('2a4440'))
    obliceja(o, h, KUZE2*1.15, vek=0.25, oboci=CERNA, pohled=-0.2, strniste=0.3)
    vlasy(o, tvar([P(-1.02, 0.0), P(-1.08, -0.6), P(-0.72, -1.08), P(0.0, -1.2), P(0.78, -1.04), P(1.06, -0.56), P(1.0, -0.02), P(0.9, -0.46),
                   P(0.54, -0.76), P(-0.54, -0.76), P(-0.9, -0.46)]), c('15100e'), P(0, -1.1), roztrepit=1.2, pramen=1.5, R=16)
    a, b = P(0.9, -0.34), P(1.42, 0.34)      # teploměr za uchem
    o.teleso(cara([a, b], 6, False), c('cfd6de'), R=3, spec=0.9)
    o.sviti(cara([(a[0]+4, a[1]+4), (b[0]-7, b[1]-8)], 1.8, False), c('ff6a4a'), 0.9, 0.4)
    for s in (-1, 1):
        o.teleso(tvar([(198+s*2, 392), (198+s*42, 318), (198+s*58, 328), (198+s*12, 414)]), c('325450'), R=7, spec=0.1)
    o.teleso(cara([(138, 340), (134, 410), (160, 452), (196, 458), (212, 440)], 7), CERNA*1.4, R=4, spec=0.7)
    o.teleso(cara([(260, 342), (264, 392), (250, 414)], 7), CERNA*1.4, R=4, spec=0.7)
    o.teleso(elipsa(218, 436, 17, 17), PLECH, R=12, spec=0.9, kov=0.3)


@postava('malina', 'sami', rim=-1, key=0.55, spod=c('ffd070'), spod_sila=0.45)
def malina(o):
    mlha(o, 100, 190, 0.8)
    for k in range(7):      # sedm let čárek
        pismo_carky(o, 292 + (k % 2)*50, 44 + k*34, 5, o.p['key'], 0.15, 1.8)
    h = Hlava(204, 212, 108, 178, t=0.24, celist=0.82, brada=1.2, licni=1.16, spic=1.04)
    h.krk = 0.42
    P = h.P
    trup(o, 204, 332, 132, 34, spad=1.45, barva=c('221d18'))
    obliceja(o, h, KUZE*0.92, vek=0.75, oboci=c('3a2c20'), pohled=0.6, usmev=-0.2,
             z_extra=-6*blob(*h.F(0.55, 0.42), 12, 22) - 6*blob(*h.F(-0.55, 0.42), 12, 22))
    for s in (-1, 1):
        vlasy(o, tvar([P(s*0.66, -0.82), P(s*1.08, -0.56), P(s*1.08, 0.04), P(s*0.92, 0.14), P(s*0.86, -0.4)]), c('2c2018'), P(0, -1), roztrepit=1.8, R=9)
    pramene(o, [P(-0.6, -0.9), P(-0.3, -0.98)], (60, 4), 22, c('4a3626'), 1.0, 0.7)      # přehazovačka
    bryle(o, h, False)
    for i, (dy, w_) in enumerate(((0, 30), (30, 26))):     # šála
        o.teleso(cara([(146, 322+dy), (178, 354+dy), (220, 358+dy), (262, 318+dy)], w_), c('4a2a1c'), R=13, spec=0.06,
                 hrbol=(1.6*np.sin(X*0.6+Y*0.3)).astype(np.float32))
    o.teleso(cara([(178, 372), (170, 440), (176, 520)], 34), c('42261a'), R=14, spec=0.06, hrbol=(1.6*np.sin(Y*0.6)).astype(np.float32))
    o.teleso(elipsa(296, 424, 27, 27), c('c8a050'), R=12, spec=1.0, kov=0.6, hrbol=(-3*blob(296, 424, 15, 15)).astype(np.float32))   # ta dvacka
    o.sviti(cara([(286, 416), (296, 412), (304, 418), (286, 436), (306, 436)], 2.6), c('ffe8b0'), 0.5, 0.5)
    lampa(o, 312, 408, c('ffe0a0'), 2.4, 0.9)


@postava('ulehla', 'sami', rim=1, key=0.62)
def ulehla(o):
    regaly(o)
    o.img = gauss(o.img, 3.0) * 0.85
    h = Hlava(198, 200, 140, 170, t=0.14, celist=1.06, brada=0.95)
    h.krk = 0.62
    P = h.P
    trup(o, 198, 318, 180, 54, spad=1.05, barva=c('231f1c'), R=76)
    obliceja(o, h, KUZE*1.05, vek=0.8, oboci=c('9a948a'), sila_oboci=1.2, usmev=0.3)
    for s in (-1, 1):
        vlasy(o, tvar([P(s*0.74, -0.72), P(s*1.1, -0.55), P(s*1.1, 0.1), P(s*0.94, 0.26), P(s*0.88, -0.3)]), BILA*0.6, P(0, -1), roztrepit=2, R=10)
    pramene(o, [P(-0.5, -0.9), P(-0.1, -0.98)], (44, 2), 18, BILA*0.6, 0.9, 0.5)
    for s in (-1, 1):
        vousy(o, tvar([h.F(0, 0.42), h.F(s*0.34, 0.43), h.F(s*0.58, 0.56), h.F(s*0.54, 0.76), h.F(s*0.3, 0.6), h.F(0, 0.54)]),
              BILA*0.72, h.F(0, 0.3), R=10, roztrepit=1.8)
    klopy(o, 198, 328, c('2b2622'), 90, 140)
    o.teleso(cara([(116, 344), (146, 420), (198, 456), (250, 420), (280, 344)], 12), c('b49450'), R=6, spec=0.9, kov=0.4,
             hrbol=(2.5*np.sin((X+Y)*0.55)).astype(np.float32))
    o.teleso(elipsa(198, 472, 30, 30), c('b49450'), R=18, spec=0.9, kov=0.4, hrbol=(-5*blob(198, 472, 14, 14)).astype(np.float32))
    o.teleso(obdelnik(276, 420, 384, 540, 5, -7), c('3c1e14'), R=10, spec=0.35)        # kronika po dědečkovi
    for y in (440, 458):
        o.sviti(cara([(294, y), (368, y-9)], 2.4, False), c('c8a860'), 0.35, 0.5)


@postava('skalova', 'sami', rim=-1, key=0.62, spod=c('ffc860'), spod_sila=0.3)
def skalova(o):
    mlha(o, 100, 200, 0.5)
    o.kryj(obdelnik(14, 26, 386, 176, 6), c('0c0904'), 0.95, 1.5)      # tabule odjezdů, které nejezdí
    for r in range(5):
        for x0, n in ((30, 5), (124, 13), (318, 4)):
            for i in range(n):
                if o.rng.random() < 0.85:
                    o.sviti(obdelnik(x0+i*13, 40+r*27, x0+i*13+9, 40+r*27+14, 1), c('ffb52e'), o.rng.uniform(.1, .34), 1.7)
    h = Hlava(214, 222, 118, 160, t=-0.2, celist=0.94, brada=0.95)
    h.krk = 0.46
    P = h.P
    trup(o, 214, 336, 146, 38, spad=1.1, barva=c('33201c'))
    o.teleso(elipsa(*P(0.1, -1.1), 44, 34), c('4a1c10'), R=30, spec=0.45)
    obliceja(o, h, KUZE3*0.97, vek=0.4, oboci=ZRZ*0.8, sila_oboci=0.75, rty=c('7a241c'), pohled=-0.4, usmev=0.3)
    m = tvar([P(-1.08, 0.24), P(-1.14, -0.5), P(-0.8, -1.06), P(0.05, -1.2), P(0.86, -1.02), P(1.14, -0.46), P(1.06, 0.2),
              P(0.9, -0.34), P(0.54, -0.56), P(0.1, -0.84), P(-0.2, -0.56), P(-0.66, -0.54), P(-0.88, -0.14)])
    vlasy(o, m, c('4e1e10'), P(0.1, -1.0), roztrepit=0.8, spec=0.55)
    nahlavka(o, h, 1, False, True)
    klopy(o, 214, 346, c('3c2620'), 66, 90)
    # starý stanicní mikrofon
    o.teleso(cara([(118, 540), (120, 420), (130, 386)], 10), PLECH*0.6, R=5, spec=0.8)
    mik = obdelnik(108, 296, 176, 398, 32, 8)
    o.teleso(mik, PLECH*0.95, R=32, spec=0.9, lesk=30, kov=0.2, hrbol=(2.4*np.sin(Y*1.0)).astype(np.float32))
    o.teleso(cara([(142, 296), (136, 398)], 7, False), PLECH, R=4, spec=0.9, kov=0.3)
    o.teleso(cara([(100, 346), (108, 400), (130, 412), (162, 406), (178, 356)], 8), c('9a7c46'), R=4, spec=0.9, kov=0.3)


@postava('horejsi', 'sami', rim=1, key=0.68, spod=c('ffd0a0'), spod_sila=0.25)
def horejsi(o):
    mlha(o, 290, 200, 0.9)
    panely(o, (-1,), barvy=[c('ff6a4a'), c('ffd080')])
    lampa(o, 346, 84, c('fff0d0'), 20, 0.6)
    h = Hlava(202, 212, 134, 164, t=-0.16, celist=1.1, brada=1.0, spic=0.97)
    h.krk = 0.6
    P = h.P
    trup(o, 202, 326, 174, 50, spad=1.0, barva=c('40525a'), R=74)
    obliceja(o, h, KUZE*1.06, vek=0.6, oboci=c('4a3424'), usmev=0.55, pohled=-0.2,
             z_extra=1.8*blob(*h.F(0.5, 0.36), 16, 16) + 1.8*blob(*h.F(-0.5, 0.36), 16, 16))
    vlasy(o, tvar([P(-1.0, -0.2), P(-0.9, -0.8), P(0, -0.96), P(0.9, -0.8), P(1.0, -0.2), P(0.66, -0.62), P(0.06, -0.58), P(-0.5, -0.68), P(-0.8, -0.4)]),
          c('4a3422'), P(0, -1.1), roztrepit=1.8, R=10)
    o.teleso(tvar([P(-1.12, -0.22), P(-1.14, -0.82), P(-0.62, -1.24), P(0.2, -1.32), P(0.9, -1.1), P(1.16, -0.56), P(1.08, -0.18), P(0.82, -0.62), P(0, -0.74), P(-0.82, -0.62)]),
             c('9a8a6c'), R=28, spec=0.08, hrbol=(sum_(o.rng, 7)*2).astype(np.float32))
    o.teleso(tvar([P(-1.0, -0.4), P(-1.6, 0.0), P(-1.3, 0.04), P(-1.52, 0.44), P(-1.02, 0.02)]), c('8a7a5e'), R=10, spec=0.08)
    limec(o, h, 334, c('47606a'), 22, 62, 30)
    o.teleso(tvar([(250, 332), (318, 352), (350, 400), (336, 520), (282, 520), (270, 420), (238, 364)]), c('b0aa9e'), R=20, spec=0.05,
             hrbol=(-4*blob(304, 440, 5, 70, -6) + sum_(o.rng, 2)*0.5).astype(np.float32))       # ručník přes rameno
    for y in (480, 492):
        o.kryj(cara([(282, y), (338, y)], 3, False), c('8a3a2a'), 0.55, 0.8)


@postava('linka', 'sami', rim=1, key=0.12)
def linka(o):
    o.zare(284, 150, 130, 130, o.p['mlha'], 0.9)
    lampa(o, 320, 84, c('f4ead0'), 28, 0.7)      # měsíc
    o.kryj(elipsa(306, 76, 27, 27), o.p['tma'], 0.85, 4)
    for r in (60, 92, 126):
        o.sviti(prunik(elipsa(200, 210, r+52, r+52, 0, 1.6), obdelnik(0, 90, 92, 330)), o.p['rim'], 0.3 - r*0.0016, 1.2)
    h = Hlava(202, 208, 126, 168, t=0.3, celist=0.94)
    P = h.P
    trup(o, 202, 324, 150, 42, spad=1.3, barva=c('17130e'))
    obliceja(o, h, KUZE2*0.34, oboci=CERNA*0.4, zavrene=True)     # tvář nikdo neviděl
    vlasy(o, tvar([P(-1.12, 0.6), P(-1.18, -0.45), P(-0.8, -1.08), P(0.05, -1.24), P(0.88, -1.02), P(1.14, -0.4), P(0.92, -0.45), P(0.5, -0.74), P(-0.3, -0.66), P(-0.82, -0.2), P(-0.86, 0.6)]),
          c('15100c'), P(0.3, -1.0), roztrepit=1.6)
    # sluchátko u ucha a kroucená šňůra
    a, b = P(-1.0, -0.12), P(-0.3, 0.82)
    o.teleso(cara([a, P(-1.34, 0.28), P(-1.0, 0.72), b], 22), c('2a2218'), R=11, spec=0.9, lesk=30)
    o.teleso(elipsa(*a, 21, 26, -25), c('2a2218'), R=18, spec=0.9)
    o.teleso(elipsa(*b, 24, 18, -30), c('2a2218'), R=15, spec=0.9)
    body = spline([P(-0.4, 0.96), (110, 370), (84, 430), (120, 480), (190, 540)], 40, False)
    for i, (x, y) in enumerate(body[::4]):
        o.teleso(elipsa(x, y, 9, 5, 30 + (i % 2)*20, 3), c('5a4a30'), R=2, spec=0.8, stin=0.15)


@postava('dvojnik', 'sami', rim=-1, key=0.62)
def dvojnik(o):
    mlha(o, 110, 200, 0.9)
    for i in range(25):    # pětadvacet hlasů
        x = 14 + i*15.5
        o.sviti(cara([(x, 62 - abs(np.sin(i*1.7))*28 - 4), (x, 62 + abs(np.sin(i*1.7))*28 + 4)], 4, False), o.p['rim'], 0.20, 1.6)
    zaklad = o.img.copy()

    def clovek(ob, x, t, usmev, naboc):
        h = Hlava(x, 214, 122, 170, t=t, celist=1.0, brada=1.05)
        P = h.P
        trup(ob, x, 330, 148, 40, spad=1.15, barva=c('2c2118'))
        obliceja(ob, h, KUZE*1.0, vek=0.3, oboci=CERNA, usmev=usmev, pohled=t)
        vlasy(ob, tvar([P(-1.02, 0.06), P(-1.12, -0.6), P(-0.7, -1.14), P(0.2, -1.3), P(0.96, -1.08), P(1.08, -0.4), P(1.0, 0.04), P(0.9, -0.46), P(0.62, -0.78), P(-0.1, -0.66), P(-0.62, -0.8), P(-0.9, -0.4)]),
              c('1c130d'), P(naboc, -1.0), spec=0.55, roztrepit=0.7)
        klopy(ob, x, 340, c('3a2a1c'), 80, 120)
        ob.teleso(tvar([(x-30, 346), (x, 360), (x+30, 346), (x+30, 374), (x, 362), (x-30, 374)], False), c('6a2a1c'), R=8, spec=0.3)
    for x, t, us, sila in ((100, -0.55, -0.6, 0.34), (308, 0.6, 0.9, 0.34)):
        g = Obraz('sami', 77, -1, 0.5)
        g.img = zaklad.copy()
        clovek(g, x, t, us, t)
        o.img = o.img*(1-sila) + g.img*sila + (o.img - zaklad)*sila*0.5
    g = Obraz('sami', 78, -1, 0.62)
    g.img = o.img.copy()
    clovek(g, 204, 0.06, 0.4, 0.5)
    o.img = g.img


@postava('sbormistr', 'sami', rim=1, key=0.62, spod=c('ffd58a'), spod_sila=0.35)
def sbormistr(o):
    mlha(o, 300, 180, 0.8)
    for i in range(7):     # sedm oken
        o.sviti(tvar([(14+i*56, 130), (14+i*56, 72), (31+i*56, 56), (48+i*56, 72), (48+i*56, 130)], False), c('ffc870'), 0.14 + 0.05*(i % 3), 2.6)
    for i in range(9):     # sbor vzadu
        x = 18 + i*46; y = 306 + (i % 2)*20
        o.teleso(spoj(elipsa(x, y, 19, 23), elipsa(x, y+56, 36, 30)), o.p['mlha']*0.55, R=16, stin=0.3, rim=0.55, key=0.25)
    o.img = gauss(o.img, 2.0)
    h = Hlava(198, 204, 122, 168, t=-0.2, celist=0.96, brada=1.0)
    h.krk = 0.48
    P = h.P
    trup(o, 198, 322, 152, 40, spad=1.15, barva=c('17130f'))
    obliceja(o, h, KUZE*1.04, vek=0.6, oboci=c('8a8276'), sila_oboci=1.25, zavrene=True, usmev=0.2,
             z_extra=-8*blob(*h.F(0, 0.6), 17, 10))
    hriva = spoj(*[elipsa(*P(u, v), r, r) for u, v, r in ((-1.15, -0.2, 27), (-1.1, -0.66, 32), (-0.66, -1.05, 34), (0.0, -1.16, 34), (0.66, -1.06, 34), (1.1, -0.7, 32), (1.18, -0.2, 27), (-0.3, -0.98, 26), (0.34, -0.96, 26))])
    hriva = bez(hriva, tvar([P(-0.9, 1.0), P(-0.82, -0.44), P(-0.4, -0.72), P(0.4, -0.72), P(0.82, -0.44), P(0.9, 1.0)]))
    vlasy(o, roztrep(hriva, o.rng, 5, 7), c('7a7266'), P(0, -0.2), roztrepit=3.6, pramen=1.7, R=30, tok=(1, 1))
    for s in (-1, 1):
        o.teleso(tvar([(198, 366), (198+s*30, 334), (198+s*88, 344), (198+s*40, 440)]), c('a8a298'), R=8, spec=0.06)
    klopy(o, 198, 332, c('1d1813'), 92, 160)
    o.teleso(tvar([(168, 348), (198, 362), (228, 348), (230, 382), (198, 370), (166, 382)], False), c('6a1f1a'), R=9, spec=0.35)
    o.teleso(cara([(296, 520), (306, 430)], 30, False), c('211b15'), R=14, spec=0.1)
    o.teleso(elipsa(308, 422, 17, 19), KUZE*0.8, R=14, spec=0.2)
    o.teleso(cara([(306, 414), (368, 258)], 4.5, False), c('d8d0bc'), R=2.5, spec=0.8)      # taktovka
    lampa(o, 369, 256, c('ffe8b0'), 2.2, 0.8)
    o.teleso(cara([(58, 540), (86, 420)], 8, False), PLECH*0.6, R=4, spec=0.8)
    o.teleso(obdelnik(76, 372, 112, 428, 17, 20), PLECH*0.8, R=17, spec=0.9, hrbol=(2*np.sin(Y*1.3)).astype(np.float32))


@postava('exekutor', 'jejich', rim=1, key=0.55)
def exekutor(o):
    mlha(o, 310, 220, 0.8)
    o.kryj(obdelnik(56, 20, 344, 520, 6), c('1a0c0a'), 0.85, 2.0)       # dveře, na které zaklepal
    for x0, y0, x1, y1 in ((86, 52, 190, 216), (210, 52, 314, 216), (86, 250, 190, 420), (210, 250, 314, 420)):
        o.sviti(obdelnik(x0, y0, x1, y1, 4) - obdelnik(x0+6, y0+6, x1-6, y1-6, 3), o.p['rim'], 0.09, 1.8)
    o.sviti(cara([(346, 20), (346, 520)], 5, False), o.p['rim'], 0.55, 3)
    h = Hlava(200, 226, 114, 168, t=0.08, celist=0.92, brada=1.1, licni=1.08, spic=1.02)
    h.krk = 0.46
    P = h.P
    trup(o, 200, 340, 150, 38, spad=1.1, barva=c('17100f'), zahyby=0.6)
    obliceja(o, h, KUZE3*0.9, vek=0.6, oboci=c('2a1c14'), usmev=0.15)
    for s in (-1, 1):
        vlasy(o, tvar([P(s*0.84, -0.6), P(s*1.06, -0.5), P(s*1.04, 0.1), P(s*0.9, 0.22), P(s*0.86, -0.2)]), c('2a2220'), P(0, -1), R=6)
    vousy(o, tvar([h.F(-0.34, 0.52), h.F(-0.14, 0.43), h.F(0, 0.46), h.F(0.14, 0.43), h.F(0.34, 0.52), h.F(0, 0.50)]), c('241a16'), h.F(0, 0.3), R=5, roztrepit=0.4)
    # buřinka
    o.teleso(tvar([P(-1.04, -0.62), P(-1.0, -1.16), P(-0.55, -1.56), P(0.0, -1.66), P(0.55, -1.56), P(1.0, -1.16), P(1.04, -0.62), P(0, -0.76)]),
             c('1a1210'), R=38, spec=0.5, lesk=30)
    o.teleso(cara([P(-1.02, -0.74), P(0, -0.9), P(1.02, -0.74)], 11), c('5a2018'), R=5, spec=0.3, stin=0.2)
    o.teleso(tvar([P(-1.46, -0.66), P(-0.9, -0.66), P(0, -0.76), P(0.9, -0.66), P(1.46, -0.66), P(1.26, -0.46), P(0, -0.54), P(-1.26, -0.46)]),
             c('140e0c'), R=8, spec=0.6, stin=0.75)
    klopy(o, 200, 350, c('1f1614'), 74, 150)
    for s in (-1, 1):
        o.teleso(tvar([(200+s*6, 356), (200+s*34, 330), (200+s*28, 372)], False), c('b4aca2'), R=5, spec=0.08)
    o.teleso(tvar([(194, 362), (206, 362), (210, 430), (200, 442), (190, 430)], False), c('2a0f0c'), R=5, spec=0.3)
    o.teleso(obdelnik(230, 428, 334, 540, 5, 9), c('3a2016'), R=9, spec=0.35)        # desky s pečetí
    o.teleso(elipsa(276, 474, 17, 17), c('9a2418'), R=8, spec=0.8, hrbol=(-4*blob(276, 474, 7, 7)).astype(np.float32))


@postava('dedic', 'sami', rim=-1, key=0.65)
def dedic(o):
    mlha(o, 100, 190, 0.8)
    okno_mustku(o, False, 60, sirka=(230, 388), vrch=50, spodek=270)
    for x, y, w_ in ((268, 170, 60), (326, 120, 38), (292, 226, 28)):     # flotila, jejíž dvoutisícinu vlastní
        o.sviti(tvar([(x-w_/2, y), (x+w_/4, y-6), (x+w_/2, y), (x+w_/4, y+5)], False), o.p['key'], 0.35, 1.2)
        lampa(o, x-w_/2-3, y, c('9fd0ff'), 2, 0.9)
    o.img = gauss(o.img, 1.8)
    h = Hlava(194, 222, 132, 158, t=0.2, celist=1.04, brada=0.75, spic=0.95)
    h.krk = 0.52
    P = h.P
    trup(o, 194, 336, 146, 42, spad=1.45, barva=c('3a3020'), zahyby=1.3)
    obliceja(o, h, KUZE3*0.98, vek=0.4, oboci=c('5a4428'), sila_oboci=0.8, pohled=0.4, usmev=0.45)
    vlasy(o, tvar([P(-1.04, 0.14), P(-1.1, -0.55), P(-0.76, -1.04), P(0.0, -1.16), P(0.8, -1.0), P(1.08, -0.52), P(1.02, 0.12), P(0.9, -0.38),
                   P(0.62, -0.66), P(0.34, -0.46), P(0.0, -0.64), P(-0.4, -0.48), P(-0.74, -0.62), P(-0.9, -0.2)]), PLAVA*0.75, P(0.1, -1.05), roztrepit=1.6)
    limec(o, h, 340, c('8a8270'), 20, 44, 14)
    for s in (-1, 1):
        o.teleso(tvar([(194+s*30, 330), (194+s*62, 344), (194+s*20, 520), (194+s*2, 520), (194+s*6, 430)]), c('453824'), R=11, spec=0.05,
                 hrbol=(1.5*np.sin(Y*0.9)).astype(np.float32))
    o.teleso(cara([(140, 352), (176, 420), (194, 436)], 3), c('7a5a30'), R=2, spec=0.5)
    o.teleso(cara([(248, 352), (214, 420), (194, 436)], 3), c('7a5a30'), R=2, spec=0.5)
    pytl = tvar([(182, 434), (206, 434), (212, 446), (232, 470), (234, 500), (216, 518), (174, 518), (154, 500), (156, 470), (176, 446)])
    o.teleso(pytl, c('7a5c30'), R=30, spec=0.1, hrbol=(-4*blob(194, 476, 3, 34, 10) - 3*blob(212, 482, 3, 28, -20) + sum_(o.rng, 2)*0.5).astype(np.float32))
    o.teleso(cara([(178, 446), (210, 446)], 6, False), c('3a2a14'), R=3, spec=0.3)


@postava('babka', 'sami', rim=1, key=0.4, spod=c('ffb04a'), spod_sila=0.85)
def babka(o):
    o.zare(80, 370, 110, 130, c('6a4214'), 0.5)
    o.zare(300, 180, 130, 150, o.p['mlha'], 0.55)
    o.kryj(obdelnik(262, 40, 372, 170, 6), c('101c2a'), 0.85, 2.5)     # zamrzlé okénko
    o.sviti(cara([(317, 44), (317, 166)], 5, False), o.p['mlha'], 0.6, 2.5)
    o.sviti(cara([(266, 105), (368, 105)], 5, False), o.p['mlha'], 0.6, 2.5)
    for _ in range(60):
        o.sviti(elipsa(o.rng.uniform(266, 368), o.rng.uniform(128, 168), 3, 2), c('cfe4ff'), o.rng.uniform(.04, .14), 1.5)
    h = Hlava(214, 254, 116, 146, t=-0.24, celist=0.9, brada=1.15, spic=0.96)
    h.krk = 0.44
    P = h.P
    trup(o, 216, 360, 140, 36, spad=1.7, barva=c('2e241a'), zahyby=1.5)
    obliceja(o, h, KUZE*0.95, vek=1.3, oboci=BILA*0.55, sila_oboci=0.7, usi=False, pohled=-0.4, usmev=-0.1)
    pramene(o, [P(-0.78, -0.45), P(0.82, -0.4)], (-4, 46), 16, BILA*0.6, 0.8, 0.45)
    o.teleso(tvar([P(-1.3, 0.3), P(-1.3, -0.6), P(-0.72, -1.22), P(0.12, -1.36), P(0.96, -1.08), P(1.34, -0.4), P(1.3, 0.5), P(0.9, 1.1),
                   P(0.94, 0.1), P(0.76, -0.54), P(0.05, -0.76), P(-0.66, -0.56), P(-0.96, 0.02), P(-0.92, 0.86)]),
             c('4a2f22'), R=24, spec=0.06, hrbol=(sum_(o.rng, 6)*2).astype(np.float32))
    o.teleso(tvar([P(-0.3, 1.08), P(0.3, 1.08), P(0.18, 1.3), P(0.5, 1.6), P(0.05, 1.46), P(-0.45, 1.62), P(-0.18, 1.3)]), c('4a2f22'), R=12, spec=0.05)
    for i, (col, dy) in enumerate((('3c2c1e', 0), ('463626', 34), ('2e2418', 68))):
        for s in (-1, 1):
            o.teleso(tvar([(214+s*(58+i*16), 336+dy), (214+s*(140+i*6), 420+dy), (214+s*18, 456+dy), (214-s*16, 436+dy)]), c(col), R=14, spec=0.05,
                     hrbol=(1.8*np.sin((X*s+Y)*0.55)).astype(np.float32))
    o.teleso(obdelnik(60, 412, 84, 520, 6), c('a89c80'), R=12, spec=0.15, key=0.6)       # svíčka
    o.sviti(tvar([(72, 362), (84, 390), (78, 408), (66, 408), (60, 390)]), c('ffc060'), 1.0, 1.0)
    o.sviti(elipsa(72, 396, 4, 9), c('fff4d0'), 0.9, 1.2)
    o.zare(72, 390, 40, 46, c('ffa030'), 0.45)


@postava('zach', 'sami', rim=-1, key=0.55, spod=c('ff9040'), spod_sila=0.45)
def zach(o):
    mlha(o, 100, 200, 0.8)
    trubky(o, ((34, 36), (372, 26)), ((64, 30), (120, 16)))
    o.teleso(elipsa(330, 236, 52, 52, 0, 13), c('8a3418'), R=7, spec=0.6)        # kohout topení
    for a in (15, 135, 255):
        o.teleso(cara([(330, 236), (330+48*np.cos(np.radians(a)), 236+48*np.sin(np.radians(a)))], 9, False), c('8a3418'), R=5, spec=0.5)
    o.teleso(elipsa(330, 236, 12, 12), c('a08050'), R=10, spec=0.8)
    h = Hlava(192, 212, 130, 168, t=-0.14, celist=1.12, brada=1.05)
    h.krk = 0.6
    P = h.P
    trup(o, 192, 322, 176, 50, spad=0.95, barva=c('33271a'), R=72)
    obliceja(o, h, KUZE*0.98, vek=0.35, oboci=c('2a1a10'), sila_oboci=1.15, strniste=0.65, pohled=-0.2)
    for s in (-1, 1):
        vlasy(o, tvar([P(s*0.84, -0.6), P(s*1.08, -0.5), P(s*1.04, 0.1), P(s*0.9, 0.24), P(s*0.86, -0.2)]), c('21150d'), P(0, -1), R=7)
    o.teleso(tvar([P(-1.08, -0.56), P(-1.04, -1.08), P(-0.45, -1.34), P(0.45, -1.34), P(1.04, -1.08), P(1.08, -0.56), P(0, -0.72)]),
             c('5a2c1c'), R=30, spec=0.05, hrbol=(1.6*np.sin(X*0.8)).astype(np.float32))     # pletená čepice
    o.teleso(tvar([P(-1.1, -0.44), P(-1.12, -0.76), P(0, -0.92), P(1.12, -0.76), P(1.1, -0.44), P(0, -0.62)]), c('4a2416'), R=10, spec=0.05,
             hrbol=(2.2*np.sin(X*0.9)).astype(np.float32), stin=0.6)
    o.teleso(tvar([(112, 312), (156, 344), (192, 366), (228, 344), (272, 312), (266, 372), (192, 410), (118, 372)]), c('43301e'), R=18, spec=0.05,
             hrbol=(2*np.sin(X*0.7)).astype(np.float32))     # svetr až k bradě, i v létě
    for s in (-1, 1):
        o.teleso(cara([(192+s*70, 370), (192+s*86, 520)], 15, False), c('221a10'), R=7, spec=0.25)
        o.teleso(obdelnik(192+s*79-10, 420, 192+s*79+10, 436, 3), PLECH*0.7, R=5, spec=0.8)


# ---------- obecní kapitáni ----------
def kapitan_zaklad(o, h, kuze, pozadi, barva=c('1d263c'), **kw):
    if pozadi == 'okno':
        okno_mustku(o, True, 80, sirka=(24, 376), vrch=34, spodek=322)
    elif pozadi == 'panely':
        panely(o)
    else:
        okno_mustku(o, False, 60, sirka=(-10, 410), vrch=60, spodek=260)
    o.img = gauss(o.img, 2.0)
    trup(o, h.x, 324, kw.pop('sire', 164), kw.pop('krk', 44), spad=kw.pop('spad', 1.1), barva=barva)
    obliceja(o, h, kuze, **kw)


def uniforma(o, h, barva=c('212b44')):
    limec(o, h, 324, barva, 36, 54, 14, lem=c('a89060'))
    svy(o, [[(h.x+12, 358), (h.x+20, 520)]])
    odznak(o, h.x-66, 420, r=8)
    for s in (-1, 1):
        o.teleso(tvar([(h.x+s*88, 350), (h.x+s*158, 376), (h.x+s*160, 392), (h.x+s*88, 366)], False), c('6e5c3a'), R=6, spec=0.7)


@postava('kapitan-m1', 'nasi', rim=1, key=0.6)
def kapitan_m1(o):
    mlha(o, 290, 190, 0.6)
    h = Hlava(200, 208, 128, 174, t=0.18, celist=1.08, brada=1.05)
    kapitan_zaklad(o, h, KUZE*0.98, 'okno', oboci=HNEDA, vek=0.4, strniste=0.3, krk=48, sire=172)
    for s in (-1, 1):
        vlasy(o, tvar([h.P(s*0.84, -0.55), h.P(s*1.08, -0.5), h.P(s*1.04, 0.02), h.P(s*0.9, 0.18), h.P(s*0.86, -0.2)]), HNEDA, h.P(0, -1), R=7)
    cepice(o, h, c('202a44'))
    uniforma(o, h)


@postava('kapitan-m2', 'nasi', rim=-1, key=0.6)
def kapitan_m2(o):
    mlha(o, 100, 190, 0.7)
    h = Hlava(200, 200, 134, 176, t=-0.2, celist=1.12)
    h.krk = 0.6
    kapitan_zaklad(o, h, KUZE2*1.1, 'panely', oboci=c('3a3430'), vek=0.6, krk=50, sire=178, spad=0.95)
    P = h.P
    vousy(o, tvar([h.F(-0.86, 0.24), h.F(-0.46, 0.5), h.F(-0.14, 0.42), h.F(0, 0.45), h.F(0.14, 0.42), h.F(0.46, 0.5), h.F(0.86, 0.24),
                   P(0.94, 0.9), P(0.46, 1.42), P(-0.46, 1.42), P(-0.94, 0.9)]), c('4a423a'), h.F(0, 0.2), roztrepit=1.6, R=18)
    for s in (-1, 1):
        vlasy(o, tvar([P(s*0.86, -0.5), P(s*1.05, -0.42), P(s*1.02, 0.12), P(s*0.9, 0.3), P(s*0.9, -0.2)]), c('4a423a'), P(0, -1), R=5)
    uniforma(o, h)


def profil(o, x, y, smer=-1, w=150, h=172, barva=c('1d263c'), sire=150):
    """Hlava a ramena z profilu; smer -1 = dívá se doleva. Vrací převod (u, v) -> bod, u < 0 je dopředu."""
    y += POKLES

    def P(u, v):
        return (x - smer*u*w/2, y + v*h/2)
    trup(o, x - smer*16, 324, sire, 40, spad=1.35, barva=barva)
    o.teleso(tvar([P(-0.28, 0.45), P(0.5, 0.2), P(0.66, 0.9), P(0.85, 1.3), P(-0.5, 1.3), P(-0.3, 0.95)]), KUZE*0.4,
             R=30, spec=0.02, stin=0.2, key=0.1, druha=0.1)
    hlava = tvar([P(0.08, -1.02), P(-0.5, -0.9), P(-0.8, -0.55), P(-0.85, -0.24), P(-0.74, -0.1), P(-0.9, 0.12),
                   P(-1.08, 0.29) + (1,), P(-0.83, 0.37) + (1,), P(-0.9, 0.49), P(-0.8, 0.56), P(-0.85, 0.65), P(-0.72, 0.73),
                   P(-0.77, 0.92), P(-0.5, 1.03), P(-0.02, 0.8), P(0.5, 0.56), P(0.92, 0.08), P(0.96, -0.4), P(0.66, -0.86)])
    o.teleso(hlava,
             KUZE*0.7, R=44, spec=0.03, stin=0.5, rim=1.8, key=0.09, druha=0.12, mekce=0.5)
    lem_svetla(o, hlava, 0.55)
    return P


@postava('kapitan-m3', 'nasi', rim=-1, key=0.6)
def kapitan_m3(o):
    mlha(o, 120, 180, 0.8)
    panely(o, (1,))
    o.img = gauss(o.img, 2.0)
    P = profil(o, 204, 206, -1, barva=c('212b44'))
    # vyholené boky a vysoký kartáč
    vlasy(o, tvar([P(-0.66, -0.74), P(-0.84, -1.28), P(-0.3, -1.42), P(0.4, -1.3), P(0.92, -0.84), P(1.0, -0.3), P(0.7, -0.1),
                   P(0.5, -0.66), P(-0.1, -0.82)]), c('17110e'), P(0, -1), roztrepit=1.0)
    o.teleso(elipsa(*P(0.16, 0.06), 12, 19), KUZE*0.6, R=9, spec=0.05, key=0.3)
    o.teleso(cara([P(-0.9, -0.2), P(-0.82, 0.1)], 5, False), PLECH, R=3, spec=0.9, kov=0.5)     # brýle z boku
    o.teleso(cara([P(-0.86, -0.1), P(0.1, -0.04)], 3, False), PLECH, R=2, spec=0.7)
    limec(o, Hlava(214, 206, t=-0.5), 330, c('212b44'), 34, 50, 16, lem=c('a89060'))
    odznak(o, 150, 424, r=8)


@postava('kapitan-z1', 'nasi', rim=1, key=0.65)
def kapitan_z1(o):
    mlha(o, 290, 190, 0.7)
    h = Hlava(200, 210, 120, 166, t=0.24, celist=0.92, brada=0.9, licni=1.06)
    h.krk = 0.48
    P = h.P
    vl = c('2e1c10')
    kapitan_zaklad(o, h, KUZE3*0.96, 'okno', oboci=HNEDA, sila_oboci=0.8, rty=c('6a302a'), krk=38, sire=146)
    vlasy(o, tvar([P(-0.8, -0.8), P(-1.5, -0.6), P(-1.72, 0.2), P(-1.52, 1.2), P(-1.34, 0.3), P(-0.98, -0.2)]), vl, P(-0.7, -0.8), R=16, roztrepit=2)
    vlasy(o, tvar([P(-1.04, 0.1), P(-1.1, -0.52), P(-0.78, -1.02), P(0.05, -1.18), P(0.84, -0.98), P(1.08, -0.45), P(1.0, 0.06), P(0.88, -0.38),
                   P(0.56, -0.68), P(0.1, -0.74), P(-0.5, -0.66), P(-0.88, -0.3)]), vl, P(-1.2, -0.6), spec=0.45, roztrepit=0.8)
    uniforma(o, h)


@postava('kapitan-z2', 'nasi', rim=-1, key=0.65)
def kapitan_z2(o):
    mlha(o, 100, 190, 0.7)
    h = Hlava(200, 214, 124, 164, t=-0.18, celist=1.0, brada=0.95)
    h.krk = 0.5
    P = h.P
    vl = c('6a5a46')
    kapitan_zaklad(o, h, KUZE*1.03, 'panely', oboci=c('4a3826'), sila_oboci=0.8, vek=0.55, rty=c('64342e'), usi=False, krk=40, sire=152)
    for s in (-1, 1):
        vlasy(o, tvar([P(0.3, -1.18), P(s*0.94, -0.98), P(s*1.24, -0.2), P(s*1.2, 0.66), P(s*0.92, 0.62), P(s*0.9, 0.0), P(s*0.7, -0.52), P(0.3, -0.8)]),
              vl, P(0.3, -1.15), roztrepit=1.0, spec=0.45)
    o.teleso(tvar([P(-1.18, -0.78) + (1,), P(-0.62, -1.28), P(0.5, -1.56), P(1.3, -1.2) + (1,), P(1.12, -0.82), P(0, -0.92)]),
             c('2a3654'), R=16, spec=0.15, stin=0.7)                                  # lodička nakřivo
    uniforma(o, h)


@postava('kapitan-z3', 'nasi', rim=1, key=0.6)
def kapitan_z3(o):
    mlha(o, 290, 190, 0.8)
    okno_mustku(o, False, 60, sirka=(-10, 410), vrch=60, spodek=260)
    o.img = gauss(o.img, 2.0)
    P = profil(o, 194, 214, 1, w=136, h=166, barva=c('212b44'), sire=140)
    vl = c('140e0c')
    o.teleso(elipsa(*P(1.06, -0.62), 33, 31), vl, R=26, spec=0.05, key=0.2, mekce=1.0)      # vysoký drdol
    vlasy(o, tvar([P(-0.62, -0.82), P(-0.3, -1.14), P(0.5, -1.16), P(1.02, -0.66), P(1.02, 0.0), P(0.74, 0.34), P(0.5, -0.4),
                   P(-0.1, -0.74)]), vl, P(0.6, -0.7), roztrepit=0.4)
    x, y = P(0.14, 0.04)
    o.teleso(cara([(x, y), P(0.0, -0.9), P(-0.2, -1.12)], 8), PLECH*0.6, R=4, spec=0.6)
    o.teleso(elipsa(x, y, 19, 25), PLECH*0.7, R=16, spec=0.6)
    o.teleso(cara([(x, y+12), P(-0.45, 0.66), P(-0.95, 0.66)], 5), PLECH*0.6, R=3, spec=0.7)
    o.teleso(elipsa(*P(-1.02, 0.66), 9, 7), CERNA, R=6, spec=0.5)
    limec(o, Hlava(176, 214, t=0.5), 330, c('212b44'), 34, 48, 16, lem=c('a89060'))
    odznak(o, 244, 424, r=8)


# ---------- spuštění ----------
def vykresli(jmeno):
    f, strana, kw = POSTAVY[jmeno]
    kw = dict(kw)
    ruseni = kw.pop('ruseni', 1.0)
    seed = zlib.crc32(jmeno.encode())
    o = Obraz(strana, seed, **kw)
    f(o)
    return o.hotovo(seed, ruseni)


def uloz(jmeno, img, limit=25000):
    from PIL import Image
    pil = Image.fromarray(img)
    for q in range(84, 20, -4):
        b = io.BytesIO()
        pil.save(b, 'WEBP', quality=q, method=6)
        if b.tell() <= limit: break
    with open(os.path.join(KAM, jmeno + '.webp'), 'wb') as f:
        f.write(b.getvalue())
    return b.tell(), q


def prehled(kam, sloupcu=8):
    """Všechny podobizny; první řada jsou hotové fotografie pro srovnání."""
    from PIL import Image, ImageDraw
    foto = ['varga', 'sip', 'haas', 'roth', 'reyes', 'rook', 'krahe', 'brandl']
    vsechny = foto[:sloupcu] + list(POSTAVY)
    tw, th, p = 200, 260, 16
    radku = (len(vsechny) + sloupcu - 1) // sloupcu
    platno = Image.new('RGB', (tw*sloupcu, (th+p)*radku), (6, 10, 19))
    d = ImageDraw.Draw(platno)
    for i, j in enumerate(vsechny):
        x, y = (i % sloupcu)*tw, (i//sloupcu)*(th+p)
        soubor = os.path.join(KAM, j + '.webp')
        if os.path.exists(soubor):
            platno.paste(Image.open(soubor).convert('RGB').resize((tw, th), Image.LANCZOS), (x, y))
        d.text((x+6, y+th+2), j, fill=(163, 178, 204))
    platno.save(kam)


if __name__ == '__main__':
    args = sys.argv[1:]
    if args[:1] == ['--prehled']:
        prehled(args[1])
    else:
        os.makedirs(KAM, exist_ok=True)
        for j in args or POSTAVY:
            n, q = uloz(j, vykresli(j))
            print(f'{j:14s} {n:6d} B  q={q}', flush=True)
