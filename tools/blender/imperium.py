"""Doradské impérium: hrubá tonáž. Jádro lodi je tmavé a nikde není vidět celé, nosí ho silné
pancéřové pláty s mezerami, nýty a svary; místo oken má rudé štěrbiny pod pancéřovým víčkem.

Každá třída má vlastní stavbu: Cádiz monolit, Sevilla kopí, Burgos dva trupy nad sebou,
Aragon revolver, Toledo kříž z pancířů s katedrálou. Společné díly (kazematy, citadela, komin…)
v druhé části souboru používá i stanice v ostatni.py, vrak v kulisy.py staví z burgos.
"""
import math
import bmesh
from mathutils import Matrix, Vector
from stavebnice import *
from dily import strojovna

# světlejší a studenější sestra palety CERN z dily.py: hra ji násobí hnědou texturou a teplým odstínem
# (materialy.ts), takže teprve ve hře z ní vyjde neutrální černěná ocel
B = (0x7A8DA6, 0x586879, 0x3D4853, 0x15191E)
RUDY_NATER, MED, BILA, RUDA = 0x7A3026, 0x6A5644, 0xFFFFFF, 0xFF2418
X3 = Vector((1, 0, 0))

# průřezy: všechny mají hranu, žádný oblouk
SEST = [(.55, 1), (1, .12), (1, -.3), (.6, -1), (-.6, -1), (-1, -.3), (-1, .12), (-.55, 1)]
OKT = [(.45, 1), (1, .45), (1, -.45), (.45, -1), (-.45, -1), (-1, -.45), (-1, .45), (-.45, 1)]
BEDNA = [(.72, 1), (1, .6), (1, -.75), (.8, -1), (-.8, -1), (-1, -.75), (-1, .6), (-.72, 1)]


# ---------- úsporná tělesa: bez stěny, která leží na trupu a není vidět (pětina velikosti souboru) ----------

def teleso(s, a, b, mat, barva, zkos=0.0, dno=False, deleni=False):
    """Hranol z mnohoúhelníku a (u trupu) do b (venku); dno = přidat i stěnu a."""
    bm = bmesh.new(); A = [bm.verts.new(p) for p in a]; C = [bm.verts.new(p) for p in b]; n = len(A); bm.faces.new(list(reversed(C)))
    if dno: bm.faces.new(A)
    for i in range(n): bm.faces.new((A[i], C[i], C[(i + 1) % n], A[(i + 1) % n]))
    s.dej(bm, mat, barva, zkos, deleni)


def skrin(s, p, v, mat, barva, baze, zkos=0.0, dno=False):
    """Skříňka posazená na plochu: v = (podél, napříč, ven), osa ven je třetí sloupec báze."""
    p = Vector(p); f = lambda k: [p + baze @ Vector((i * v[0] / 2, j * v[1] / 2, k * v[2] / 2)) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; teleso(s, f(-1), f(1), mat, barva, zkos, dno)


def hrnek(s, a, b, r, mat, barva, n=12, r2=None):
    """Válec nebo komolý kužel od a do b bez zadního čela."""
    a, b = Vector(a), Vector(b); n = n if s.blizko else max(5, n // 2); q = Vector((0, 0, 1)).rotation_difference((b - a).normalized()).to_matrix(); r2 = r if r2 is None else r2
    k = lambda o, w: [o + q @ Vector((math.cos(i * 2 * math.pi / n) * w, math.sin(i * 2 * math.pi / n) * w, 0)) for i in range(n)]; teleso(s, k(a, r), k(b, r2), mat, barva)


# ---------- pancéřování ----------

class Plat:
    """Líc jednoho plátu. at(u, v, w): u podél lodi a v vzhůru v mezích −1..1, w = výška nad lícem."""

    def __init__(p, q, n):
        p.q, p.n = q, n; p.ex = (q[1] - q[0] + q[2] - q[3]).normalized(); p.ey = (q[3] - q[0] + q[2] - q[1])
        p.ey = (p.ey - p.ex * p.ey.dot(p.ex)).normalized(); p.baze = Matrix((p.ex, p.ey, n)).transposed()
        p.dx = ((q[1] - q[0]).length + (q[2] - q[3]).length) / 2; p.dy = ((q[3] - q[0]).length + (q[2] - q[1]).length) / 2

    def at(p, u, v, w=0.0):
        a, b = (u + 1) / 2, (v + 1) / 2; return p.q[0].lerp(p.q[1], a).lerp(p.q[3].lerp(p.q[2], a), b) + p.n * w


def plat(s, q, ven, tl, barva, mez=.12, zkos=.045, skos=.35, dno=False):
    """Silný plát nad čtyřúhelníkem q (vlevo dole, vpravo dole, vpravo nahoře, vlevo nahoře), s mezerou kolem."""
    q = [Vector(p) for p in q]; n = (q[1] - q[0] + q[2] - q[3]).cross(q[3] - q[0] + q[2] - q[1]).normalized(); n = n if n.dot(Vector(ven)) > 0 else -n
    z = Plat(q, n); a, b = 1 - mez / max(z.dx, .01), 1 - mez / max(z.dy, .01)
    if a < .2 or b < .2: return None
    r = [z.at(i * a, j * b) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; c, d = max(a * .4, 1 - (mez + tl * skos) / z.dx), max(b * .4, 1 - (mez + tl * skos) / z.dy)
    v = [z.at(i * c, j * d, tl) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    uzky = min(z.dx, z.dy) < .8 * s.meritko ** .5
    if s.blizko or not uzky: teleso(s, [p - n * .06 for p in r], v, TRUP, barva, 0 if uzky else zkos, dno, s.meritko > 1 and max(z.dx, z.dy) > 3)
    return Plat(v, n)


def pole(s, q, ven, nu, nv, tl, mez=.12, barvy=(0, 1, 1), zkos=.045, dno=False):
    """Čtyřúhelník rozdělený na nu × nv plátů. Vrátí je po řadách zdola."""
    z = Plat([Vector(p) for p in q], Vector(ven).normalized()); out = []; at = lambda i, j: z.at(i / nu * 2 - 1, j / nv * 2 - 1)
    for j in range(nv):
        for i in range(nu):
            p = plat(s, [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], ven, tl * s.r.choice((.75, 1, 1.3)), B[s.r.choice(barvy)], mez, zkos, dno=dno)
            if p: out.append(p)
    return out


def _rez(st, x):
    a = sorted(st); p, q = a[0], a[-1]
    for i, j in zip(a, a[1:]):
        if i[0] <= x <= j[0]: p, q = i, j; break
    u = max(0, min(1, (x - p[0]) / max(1e-6, q[0] - p[0]))); return [p[i] + (q[i] - p[i]) * u for i in (1, 2, 3)]


def opancir(s, st, P, xs, tl=.22, mez=.12, bez=(), osa=(0, 0), barvy=(0, 1, 1, 1), jadro=True):
    """Tmavé jádro trupu a na něm pláty: xs = řezy (nebo slovník hrana → řezy, None = ostatní),
    bez = vynechané hrany nebo dvojice (hrana, úsek). Vrátí {hrana: [pláty od zádi k přídi]}."""
    o = Vector((0, *osa)); n = len(P); vyber = {}; out = {}
    if jadro:
        s.trup(st, P, B[2], 99, 0, mat=TMA); s.dily[-1][0].transform(Matrix.Translation(o))
    def bod(x, k):
        w, h, d = _rez(st, x); y, z = P[k % n]; return Vector((x, y * w, z * (h if z > 0 else d)))
    for k in range(n):
        if k in bez: continue
        r = xs if not isinstance(xs, dict) else xs.get(k, xs[None]); out[k] = []
        for i, (a, b) in enumerate(zip(r, r[1:])):
            if (k, i) in bez: out[k].append(None); continue
            q = [bod(a, k), bod(b, k), bod(b, k + 1), bod(a, k + 1)]; c = sum(q, Vector()) / 4
            if q[3].z < q[0].z - 1e-4 or (abs(q[3].z - q[0].z) < 1e-4 and q[3].y < q[0].y): q = [q[3], q[2], q[1], q[0]]
            t, f = vyber.setdefault((i, round(abs(c.y), 2), round(c.z, 2)), (s.r.choice((.7, 1, 1, 1.4)), s.r.choice(barvy)))      # oba boky stejně
            out[k].append(plat(s, [p + o for p in q], Vector((0, c.y, c.z)), (tl(c.x) if callable(tl) else tl) * t, B[f], mez))
    return out


def blok(s, a, b, nx=2, ny=1, nz=1, tl=.13, mez=.1, y=0.0, barvy=(0, 1, 1), bez=''):
    """Obložený komolý hranol (a dole, b nahoře jako u stavebnice). Vrátí pláty podle stěn: l, p, prid, zad, strop."""
    s.hranol(a, b, TMA, B[2], 0, y); V = Vector
    d = lambda c, i, j: V((c[i], y + j * c[2] / 2, c[3])); o = {}
    if 'l' not in bez: o['l'] = pole(s, [d(a, 0, 1), d(a, 1, 1), d(b, 1, 1), d(b, 0, 1)], (0, 1, 0), nx, nz, tl, mez, barvy)
    if 'p' not in bez: o['p'] = pole(s, [d(a, 0, -1), d(a, 1, -1), d(b, 1, -1), d(b, 0, -1)], (0, -1, 0), nx, nz, tl, mez, barvy)
    if 'f' not in bez: o['prid'] = pole(s, [d(a, 1, -1), d(a, 1, 1), d(b, 1, 1), d(b, 1, -1)], (1, 0, 0), ny, nz, tl, mez, barvy)
    if 'z' not in bez and s.blizko: o['zad'] = pole(s, [d(a, 0, -1), d(a, 0, 1), d(b, 0, 1), d(b, 0, -1)], (-1, 0, 0), ny, nz, tl, mez, barvy)
    if 's' not in bez: o['strop'] = pole(s, [d(b, 0, -1), d(b, 1, -1), d(b, 1, 1), d(b, 0, 1)], (0, 0, 1), nx, 1, tl, mez, barvy)
    return o


# ---------- drobnosti na plátech ----------

def nyty(s, D, krok=.55, r=.055, kraj=.16, strany='ud'):
    """Řady nýtů podél okrajů plátu; nýt je nízký uzavřený jehlan, jinak by si Blender pletl rub a líc."""
    if not s.blizko or D is None: return
    bm = bmesh.new(); body = []; ku, kv = 1 - 2 * kraj / D.dx, 1 - 2 * kraj / D.dy; krok *= 1.0 if s.meritko <= 1.1 else 1.4 if s.meritko <= 1.2 else 1.7 * min(1.88, s.meritko ** 1.5);      # velká loď má nýty řidší
    nu, nv = max(1, round(D.dx * ku / krok)), max(1, round(D.dy * kv / krok))
    if min(ku, kv) < .15: return
    for z, v in (('u', kv), ('d', -kv)):
        if z in strany: body += [(-ku + 2 * ku * i / nu, v) for i in range(nu + 1)]
    for z, u in (('v', ku), ('z', -ku)):
        if z in strany: body += [(u, -kv + 2 * kv * i / nv) for i in range(nv + 1)]
    for u, v in body:
        c = D.at(u, v); vr = bm.verts.new(c + D.n * r * .42); k = [bm.verts.new(c + D.ex * i * r + D.ey * j * r - D.n * .004) for i, j in ((-.8, -.8), (.8, -.8), (.8, .8), (-.8, .8))]
        for i in range(4): bm.faces.new((k[i], k[(i + 1) % 4], vr))
        bm.faces.new(list(reversed(k)))
    s.dej(bm, TRUP, B[0], 0, False)


def svar(s, D, u0, v0, u1, v1, r=.055):
    """Housenka svaru přes líc plátu: nízký hranol s nepravidelným hřbetem."""
    if not s.blizko or D is None: return
    a, b, n = D.at(u0, v0), D.at(u1, v1), D.n; t = n.cross((b - a).normalized()); m = max(2, int((b - a).length / (r * 5))); bm = bmesh.new()
    R = [[bm.verts.new(a.lerp(b, i / m) + t * j * r * (1.25 if i % 2 else .75) + n * (r * .8 * (1.2 if i % 2 else .7) if j == 0 else -.01)) for j in (-1, 0, 1)] for i in range(m + 1)]
    for p, q in zip(R, R[1:]):
        for j in range(3): bm.faces.new((p[j], q[j], q[(j + 1) % 3], p[(j + 1) % 3]))
    bm.faces.new(R[0]); bm.faces.new(R[-1]); s.dej(bm, TRUP, B[0], 0, False)


def sterbina(s, D, u0, u1, v=0.0, h=.1, vicko=True):
    """Rudá štěrbina místo oken: tmavé lože, svítící pruh a nad ním pancéřové víčko."""
    if D is None: return
    v = min(v, 1 - h * 6 / D.dy); c = D.at((u0 + u1) / 2, v); L = abs(u1 - u0) / 2 * D.dx
    if not s.blizko: skrin(s, c + D.n * .05, (L, h * 1.8, .1), SVETLA, RUDA, D.baze); return
    if s.meritko < 2: skrin(s, c, (L + h * 2.6, h * 2.6, .12), TMA, B[3], D.baze)
    skrin(s, c + D.n * .055, (L, h, .05), SVETLA, RUDA, D.baze)
    if vicko: skrin(s, c + D.ey * h * 1.75 + D.n * .07, (L + h * 3.4, h * 1.1, .24), TRUP, B[0], D.baze)


def priplat(s, D, u, v, du, dv, vy=.1, barva=None, roh=.25):
    """Přídavný plát s useknutými rohy na líci D; du, dv jsou poloviční rozměry v podílech líce."""
    if D is None or not s.blizko: return
    c = D.at(u, v); a, b = du * D.dx / 2, dv * D.dy / 2; r = min(a, b) * roh * 2
    k = [(a - r, -b), (a, r - b), (a, b - r), (a - r, b), (r - a, b), (-a, b - r), (-a, r - b), (r - a, -b)]
    f = lambda x, y, w, m: c + D.ex * x * m + D.ey * y * m + D.n * w
    teleso(s, [f(x, y, -.03, 1) for x, y in k], [f(x, y, vy, .94) for x, y in k], TRUP, B[0] if barva is None else barva)


def panely(s, D, nu, nv, u=(-.9, .9), v=(-.8, .8), plno=.75, vy=.035):
    """Tenké krycí plechy v nepravidelném rastru: spáry mezi nimi dávají plátu měřítko."""
    if D is None or not s.blizko: return
    def deleni(n):
        r = [s.r.uniform(.6, 1.6) for _ in range(n)]; z = sum(r); o = [0]
        for q in r: o.append(o[-1] + q / z)
        return o
    for i, j in zip(*(lambda q: (q, q[1:]))(deleni(nv))):
        xs = deleni(nu)
        for g, h in zip(xs, xs[1:]):
            if s.r.random() > plno: continue
            f = lambda t, w: D.at(u[0] + (u[1] - u[0]) * t[0], v[0] + (v[1] - v[0]) * t[1], w); e, m = .05 / D.dx, .05 / D.dy; k = [(g + e, i + m), (h - e, i + m), (h - e, j - m), (g + e, j - m)]; w = vy * s.r.uniform(.6, 1.8)
            bm = bmesh.new(); A = [bm.verts.new(f(t, -.005)) for t in k]; C = [bm.verts.new(f(t, w)) for t in k]; bm.faces.new(C)
            for q in range(4): bm.faces.new((A[q], A[(q + 1) % 4], C[(q + 1) % 4], C[q]))
            s.dej(bm, TRUP, s.r.choice(B[:2]), 0, False)


def zaluzie(s, D, u, v, a, b, n=5):
    """Větrací mříž a × b s lamelami."""
    if D is None or not s.blizko: return
    c = D.at(u, v); skrin(s, c, (a, b, .08), TMA, B[3], D.baze); q = D.baze @ Matrix.Rotation(.6, 3, 'Y')
    for i in range(n): s.kvadr(c + D.ex * a * ((i + .5) / n - .5) + D.n * .05, (a / n * .62, b * .92, .05), TRUP, B[1], 0, q)


def vybava(s, D, kolik, vel=.3, u=(-.85, .85), v=(-.8, .8)):
    """Skříně, poklopy a trubky v pásu plátu; zbytek líce zůstává klidný."""
    if D is None or not s.blizko: return
    for _ in range(kolik):
        a, b, t = vel * s.r.uniform(.5, 2.0), vel * s.r.uniform(.35, .9), vel * s.r.uniform(.25, .7); p = D.at(s.r.uniform(*u), s.r.uniform(*v)); j = s.r.random()
        if j < .22: hrnek(s, p, p + D.n * t, b * .45, TRUP, s.r.choice(B[:3]), 7)
        elif j < .4: s.valec(p - D.ex * a * .8 + D.n * .05, p + D.ex * a * .8 + D.n * .05, b * .16, TMA, s.r.choice((MED, B[2], B[1])), 6)
        else: skrin(s, p + D.n * t * .4, (a, b, t), TRUP, s.r.choice(B[:3]), D.baze)


# ---------- zbraně a pohon ----------

def prsten(s, x0, x1, r, r2, mat, barva, n=14):
    """Uzavřený prstenec: vnější poloměr r, vnitřní r2."""
    if not s.blizko: n = max(8, n // 2)
    bm = bmesh.new(); k = [[bm.verts.new((x, math.cos(i * 2 * math.pi / n) * q, math.sin(i * 2 * math.pi / n) * q)) for i in range(n)] for x, q in ((x0, r), (x1, r), (x1, r2), (x0, r2))]
    for j in range(4):
        for i in range(n): bm.faces.new((k[j][i], k[(j + 1) % 4][i], k[(j + 1) % 4][(i + 1) % n], k[j][(i + 1) % n]))
    s.dej(bm, mat, barva, 0, False)


def roura(s, k, p, smer, r, L, n=14):
    """Raketová roura: obruče, ústí se svítící štěrbinou a hrot rakety. Zapíše úchyt šachty."""
    p, d = Vector(p), Vector(smer).normalized(); e = p + d * L; b = Matrix((d, Vector((0, 0, 1)).cross(d).normalized(), d.cross(Vector((0, 0, 1)).cross(d).normalized()))).transposed()
    hrnek(s, p, e, r, TRUP, B[1], n)
    for t in (.18, .5) if s.blizko else (): prs = p + d * L * t; s.valec(prs - d * .07, prs + d * .07, r * 1.12, TRUP, B[2], n)
    s.valec(e - d * .34, e + d * .06, r * 1.2, TRUP, B[0], n); hrnek(s, e + d * .05, e + d * .09, r * (.92 if s.blizko else .7), SACHTA, BILA, n); hrnek(s, e + d * .08, e + d * .12, r * .74, TMA, B[3], n)
    if s.blizko: hrnek(s, e, e + d * r * .85, r * .56, TRUP, RUDY_NATER, 7, r * .1); s.kvadr(e - d * .14 + b @ Vector((0, 0, r * 1.2)), (.26, r * .7, .05), SACHTA, BILA, 0, b)
    s.bod('sachty-' + lp(k), e + d * .3)


def celist(s, k, x, y, z, w, h, sklon=0.0, detail=True):
    """Šachta za dvojitou čelistí: dva silné příklopy a mezi nimi štěrbina, ze které se pálí. Zapíše úchyt."""
    b = Matrix.Rotation(-k * sklon, 3, 'X'); o = Vector((x, k * y, z)); q = lambda a, c, d: o + b @ Vector((a, k * c, d))
    v = b @ Matrix(((1, 0, 0), (0, 0, k), (0, 1, 0)))                               # báze (podél, vzhůru, ven)
    if detail: skrin(s, q(0, -.05, 0), (w * .96, h * .96, .3), TMA, B[3], v)
    for i in (-1, 1) if s.blizko else (): skrin(s, q(i * w * .47, .1, 0), (w * .13, h * 1.04, .36), TRUP, B[0], v, .03 if detail else 0, detail)
    if not s.blizko: skrin(s, q(0, .02, 0), (w * .84, h * .96, .3), TRUP, B[1], v)
    for j in (-1, 1) if s.blizko else ():
        a = [q(i * w * .39, .1, j * u * h) for i, u in ((-1, .09), (1, .09), (1, .47), (-1, .47))]; c = [q(i * w * .36, v, j * u * h) for i, u, v in ((-1, .13, .42), (1, .13, .42), (1, .42, .26), (-1, .42, .26))]
        teleso(s, a, c, TRUP, B[1], .03 if detail else 0)
        if detail: s.valec(q(-w * .24, .3, j * h * .4), q(-w * .24, .44, j * h * .2), .045, TMA, 0x6F7A84, 5); s.valec(q(w * .24, .3, j * h * .4), q(w * .24, .44, j * h * .2), .045, TMA, 0x6F7A84, 5)
    skrin(s, q(0, .14 if s.blizko else .18 if w * .84 > s.meritko else .02, 0), (w * .72, h * (.09 if s.blizko else .16), .08), SACHTA, BILA, v); s.bod('sachty-' + lp(k), q(0, .5, 0))


def _baze(n):
    n = Vector(n).normalized(); f = (X3 - n * n.x).normalized(); return n, f, Matrix((f, n.cross(f), n)).transposed()


def pdlc(s, p, n, m, B, k):
    """Bodová obrana: šestihranný soudek s čtyřmi hlavněmi v jednom bloku. Zapíše úchyt."""
    p = Vector(p); n, f, b = _baze(n); hrnek(s, p - n * .32 * m, p + n * .18 * m, .36 * m, TRUP, B[2], 6, .32 * m); hrnek(s, p + n * .16 * m, p + n * .48 * m, .3 * m, TRUP, B[0], 6, .17 * m)
    if s.blizko:
        c = b @ Matrix(((0, 0, 1), (0, 1, 0), (-1, 0, 0))); skrin(s, p + n * .33 * m + f * .42 * m, (.17 * m, .24 * m, .6 * m), TRUP, B[2], c); skrin(s, p + n * .33 * m + f * .73 * m, (.11 * m, .17 * m, .04), TMA, B[3], c)
    s.bod('pdlc-' + lp(k), p + n * .35 * m)


def cm_blok(s, p, n, m, B, k, sloupcu=4):
    """Odpalovač protiraket: nízká bedna s jednou řadou podélných komor. Zapíše úchyt."""
    p = Vector(p); n, f, b = _baze(n); skrin(s, p + n * .04 * m, (1.1 * m, .74 * m, .3 * m), TRUP, B[2], b)
    for i in range(sloupcu if s.blizko else 0): skrin(s, p + b @ Vector((((i + .5) / sloupcu - .5) * .98 * m, 0, .19 * m)), (.66 / sloupcu * m, .56 * m, .05 * m), TMA, B[3], b)
    s.bod('cm-' + lp(k), p + n * .25 * m)


def paprsek(s, p, n, m, B):
    """Energetická zbraň: hranatá lafeta, krátká hlaveň, svítící ústí v materiálu UZLY (stav zbraní na boku)."""
    p = Vector(p); n, f, b = _baze(n); skrin(s, p + n * .02 * m, (1.15 * m, .74 * m, .56 * m), TRUP, B[2], b, .05 * m, True); hrnek(s, p + n * .25 * m, p + n * .56 * m, .25 * m, TRUP, B[1], 8, .2 * m)
    hrnek(s, p + n * (.5 * m if s.blizko else -.1), p + n * (.62 if s.blizko else .36) * m, .15 * m, UZLY, BILA, 8, .11 * m)      # na dálku lafeta zmizí, světlo sedí na boku


def vez_i(s, x, y, z, m, hlavni=2, smer=1, baze=2):
    """Dělová věž Impéria: nízká šestihranná kra bez křivek, hranaté hlavně s úsťovou brzdou, jedna štěrbina."""
    X = lambda q: x + smer * q * m; u = .2 * m
    s.valec((x, y, z - .3 * m), (x, y, z + u), 1.25 * m, TRUP, B[baze], 8)
    P = lambda k, h: [Vector((X(a * k), y + c * k * m, z + h * m)) for a, c in ((-1.3, -.8), (.5, -1.15), (1.35, -.6), (1.35, .6), (.5, 1.15), (-1.3, .8))]
    hrana(s, P(1, .2), P(1.04, .5), TRUP, B[1], .04 * m); hrana(s, P(1.0, .5), P(.66, .98), TRUP, B[0], .04 * m); s.hranol((X(-.7) if smer > 0 else X(.2), X(.2) if smer > 0 else X(-.7), .8 * m, z + .95 * m), (X(-.6) if smer > 0 else X(.1), X(.1) if smer > 0 else X(-.6), .6 * m, z + 1.1 * m), TRUP, B[2], .03, y)
    for i in range(hlavni):
        yy = y + (i - (hlavni - 1) / 2) * (1.0 / max(1, hlavni - 1)) * m if hlavni > 1 else y
        if s.blizko: s.kvadr((X(1.45), yy, z + .5 * m), (.7 * m, .42 * m, .46 * m), TRUP, B[2], .04 * m)
        s.kvadr((X(2.5), yy, z + .52 * m), (1.7 * m, .24 * m, .26 * m), TRUP, B[1], .03 * m); s.kvadr((X(3.4), yy, z + .52 * m), (.5 * m, .36 * m, .34 * m), TRUP, B[2], .03 * m); s.kvadr((X(3.66), yy, z + .52 * m), (.04, .18 * m, .18 * m), TMA, B[3])
    s.kvadr((X(1.18), y, z + .76 * m), (.12 * m, .66 * m, .07 * m), SVETLA, RUDA, 0, Matrix.Rotation(smer * .75, 3, 'Y'))


def kotel(s, x, y, z, w, h, L=1.1, mrizi=3, usti=1):
    """Hranatý motor: čtyři silné příklopy kolem žhavé šachty s mříží. x = zadní stěna trupu; zapíše úchyt."""
    s.kvadr((x + .1, y, z), (.5, w * 1.12, h * 1.12), TRUP, B[2], .05)
    for i, j in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        c, t = (w if j else h), .16 * min(w, h); o = (h if j else w) / 2
        f = lambda a, b, d: Vector((x - a, y + (i * d if i else b), z + (j * d if j else b)))
        hrana(s, [f(0, -c / 2, o), f(0, c / 2, o), f(0, c / 2, o - t), f(0, -c / 2, o - t)], [f(L, -c * .4, o * .98), f(L, c * .4, o * .98), f(L, c * .4, o * .98 - t * .8), f(L, -c * .4, o * .98 - t * .8)], TRUP, B[1], .035)
        if s.blizko: s.kvadr(f(L * .45, 0, o + .05), (L * .5, .24 if i else c * .4, c * .4 if i else .24), TRUP, B[0], 0)
    s.kvadr((x - L * .28, y, z), (.1, w * .7, h * .7), POHON, BILA)
    for i in range(mrizi if s.blizko else 0): s.kvadr((x - L * .42, y + ((i + .5) / mrizi - .5) * w * .7, z), (.14, w * .045, h * .74), TMA, B[3])
    for i in range(usti): s.bod('trysky', (x - L * 1.05, y + ((i + .5) / usti - .5) * w * .8, z))


def kovadla(s, x, mista, m, smer):
    """Uzly pohonu: hranaté kovadliny na obruči. mista = body (y, z) na plášti; svítí čelem k tělu lodi."""
    for y, z in mista:
        e = Vector((0, y, z)); n = e.normalized(); t = X3.cross(n); b = Matrix((X3, t, n)).transposed(); p = Vector((x, y, z)) + n * .22 * m; f = lambda a, c, d: p + b @ Vector((a * m, c * m, d * m))
        teleso(s, [f(i * .5, j * .42, -.4) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [f(i * .36 - smer * .1, j * .28, .34) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], TRUP, B[0], .04 if s.meritko < 1.5 else 0, True)
        s.kvadr(f(smer * .46, 0, .02) if s.blizko else f(smer * .3, 0, -.12), (.12 * m, .56 * m, .3 * m), UZLY, BILA, 0, b); s.bod('uzly', p)


def obruc(s, st, P, x, n, m, smer, osa=(0, 0), presah=1.05, sirka=.7):
    """Pás kolem jádra a na něm n uzlů."""
    w, h, d = _rez(st, x); o = Vector((0, *osa))
    s.trup([(x - sirka / 2, w * presah, h * presah, d * presah), (x + sirka / 2, w * presah, h * presah, d * presah)], P, B[1], 9, 0); s.dily[-1][0].transform(Matrix.Translation(o))
    for i in range(n):
        y, z = okraj(P, w * presah, h * presah, d * presah, (i + .5) * 2 * math.pi / n); od = len(s.dily); s.body.setdefault('uzly', []); zac = len(s.body['uzly'])
        kovadla(s, x, [(y, z)], m, smer)
        if osa != (0, 0):
            for bm, *_ in s.dily[od:]: bm.transform(Matrix.Translation(o))
            for q in s.body['uzly'][zac:]: q[1] = round(q[1] + osa[1], 3); q[2] = round(q[2] - osa[0], 3)


def pila(s, x0, x1, z0, z1, vys0, vys1, zubu, t0, t1, barva, k=1, hrot=True):
    """Ozubená čepel v rovině XZ: hřbet od (x0, z0) k (x1, z1), zuby směrem k, výška klesá od vys0 k vys1."""
    n = zubu if s.blizko else max(5, zubu // 2); d = (x1 - x0) / n; g = lambda x: (x - x0) / (x1 - x0); osa = lambda x: z0 + (z1 - z0) * g(x); v = lambda x: vys0 + (vys1 - vys0) * g(x)
    body = [(x0, osa(x0) - k * .1), (x1, osa(x1) - k * .02)]
    for i in reversed(range(n)): x = x0 + i * d; body += [(x + d * .98, osa(x) + k * v(x) * .3), (x + d * .3, osa(x) + k * v(x)), (x + d * .02, osa(x) + k * v(x) * .3)]
    f = lambda x, z, j: (x, j * (t0 + (t1 - t0) * g(x)) / 2, z); hrana(s, [f(x, z, -1) for x, z in body], [f(x, z, 1) for x, z in body], TRUP, barva, 0)


def pilnik(s, q, ven, zubu, vys, barva):
    """Příčné zuby pilníku přes celý čtyřúhelník q."""
    z = Plat([Vector(p) for p in q], Vector(ven).normalized()); n = zubu if s.blizko else max(4, zubu // 3); f = [(-1, -.1), (1, -.1)]
    for i in reversed(range(n)): u = i / n * 2 - 1; f += [(u + 2 / n * .98, vys * .2), (u + 2 / n * .72, vys), (u + 2 / n * .04, vys * .2)]
    hrana(s, [z.at(u, -.94, w) for u, w in f], [z.at(u, .94, w) for u, w in f], TRUP, barva, 0)


# ---------- Cádiz (DD): monolit. Šestihranná kra bez věže, čtyři svazky raket v bocích, dvojitá břišní ploutev ----------

def cadiz(s):
    s.meritko = max(s.meritko, 1.1)
    st = [(-10.4, 1.9, 1.4, 1.2), (-9, 2.5, 1.9, 1.5), (-.6, 2.8, 2.2, 1.7), (7.2, 2.4, 1.5, 1.6), (10.4, 1.7, .95, 1.2)]
    hrb = lambda x: .34 if -6.6 < x < 2.4 else .2                                   # střed hřbetu nese o vrstvu víc
    boky = [-10.4, -9, -6.4, -3.4, -.6, 2.4, 5.4, 6.4, 8.6, 10.4]; vrch = [-10.4, -9, -6.6, -2.2, 2.4, 5.4, 6.4, 10.4]
    D = opancir(s, st, SEST, {None: boky, 0: vrch, 6: vrch, 3: [-10.4, -9, -5.2, -.6, 3.2, 7.2, 10.4]}, hrb, .13, bez=(7,) + tuple((k, i) for k in (1, 5, 2, 4) for i in (6,)) + ((0, 5), (6, 5)))
    # hřbet: dva pásy desek a mezi nimi odkrytá strojovna po celé délce
    xs = [-10.4, -9, -6.6, -2.2, 2.4, 5.4, 7.2, 10.4]
    for a, b in zip(xs, xs[1:]):
        p, q = _rez(st, a), _rez(st, b)
        for k in (-1, 1): d = plat(s, [(a, k * .5, p[1]), (b, k * .5, q[1]), (b, k * .55 * q[0], q[1]), (a, k * .55 * p[0], p[1])], (0, 0, 1), hrb((a + b) / 2) + .1, B[0], .13); nyty(s, d, .6); panely(s, d, 5, 2)
        strojovna(s, (a + .1, 0, p[1] + .08), (b - .1, 0, q[1] + .08), (p[1] - q[1], 0, b - a), .8, B, 1.3)
    # příď: vystouplý rám a v něm čtyři rudé oči
    w, h, d = _rez(st, 10.4); s.kvadr((10.36, 0, -.12), (.2, 2 * w * .9, h + d * .8), TMA, B[3])
    for q, v in (([(10.3, -1.15, .62), (10.95, -1.0, .52), (10.95, 1.0, .52), (10.3, 1.15, .62)], (0, 0, 1)), ([(10.3, -1.25, -.95), (10.95, -1.1, -.8), (10.95, 1.1, -.8), (10.3, 1.25, -.95)], (0, 0, -1))): plat(s, q, v, .3, B[0], .06, dno=True)
    for k in (-1, 1):
        plat(s, [(10.3, k * 1.3, -.95), (10.95, k * 1.12, -.8), (10.95, k * 1.02, .52), (10.3, k * 1.18, .62)], (0, k, 0), .3, B[1], .06, dno=True)
        for y in (.36, .74): s.valec((10.44, k * y, -.14), (10.56, k * y, -.14), .16, TRUP, B[2], 10); s.valec((10.54, k * y, -.14), (10.6, k * y, -.14), .1, SVETLA, RUDA, 8)
    for k, bok, uk, dol in ((1, 1, 0, 2), (-1, 5, 6, 4)):
        for i, o in ((8, (-.7, .7)), (3, (-.8, .3))): sterbina(s, D[bok][i], *o, .1, .1)
        sterbina(s, D[uk][4], -.7, .55, .1, .1); sterbina(s, D[uk][6], -.5, .5, .0, .1); sterbina(s, D[uk][2], -.1, .7, -.35, .09)
        for i, d in enumerate(D[bok] + D[uk] + D[dol]): nyty(s, d, .5)
        priplat(s, D[uk][3], -.3, .12, .6, .62, .12); priplat(s, D[uk][2], -.45, .3, .4, .5, .1); priplat(s, D[uk][6], .0, -.5, .7, .3, .08); priplat(s, D[dol][8], -.1, .0, .7, .6, .1); priplat(s, D[dol][3], 0, 0, .6, .6, .1)
        vybava(s, D[uk][3], 10, .24, (.4, .95), (-.7, .8)); vybava(s, D[uk][4], 8, .22, (-.9, .9), (-.85, -.4)); vybava(s, D[dol][4], 12, .24, (-.9, .9), (.1, .8)); vybava(s, D[uk][2], 6, .2, (-.9, -.5), (-.8, 0)); zaluzie(s, D[uk][1], 0, 0, 1.0, .7); zaluzie(s, D[dol][1], 0, 0, 1.0, .6)
        for q, i, nu, nv, u, v in ((uk, 3, 6, 2, (-.94, .3), (-.88, -.5)), (uk, 2, 7, 2, (-.94, .94), (-.9, -.1)), (uk, 6, 6, 3, (-.9, .9), (-.85, .8)), (uk, 4, 5, 2, (-.9, .9), (.35, .85)), (bok, 8, 5, 2, (-.9, .9), (-.8, .8)), (bok, 5, 5, 3, (-.9, .9), (-.8, .8)), (dol, 8, 5, 3, (-.9, .9), (-.8, .8)), (dol, 5, 5, 3, (-.9, .9), (-.8, .8)), (dol, 3, 5, 3, (-.9, .9), (-.8, .8)), (dol, 2, 4, 3, (-.9, .9), (-.8, .8)), (bok, 1, 4, 2, (-.9, .9), (-.8, .8))): panely(s, D[q][i], nu, nv, u, v)
        for q, i, p in ((uk, 3, (-.4, -.95, -.4, .3)), (uk, 3, (.42, -.95, .42, .95)), (uk, 2, (-.02, -.05, -.02, .95)), (uk, 4, (-.6, -.95, -.6, .0)), (bok, 8, (.0, -.9, .0, .0)), (dol, 8, (.72, -.9, .72, .9)), (dol, 5, (-.5, -.9, .5, .9)), (dol, 3, (.7, -.9, .7, .9)), (uk, 6, (-.62, -.9, -.62, .9))): svar(s, D[q][i], *p)
        # svazky: stupňovitá skříň na boku, z ní dvě roury vytočené od trupu
        for x, r in ((1.0, .37), (-5.6, .37)):
            y0 = _rez(st, x)[0]
            for z in (-.62, .38): roura(s, k, (x + .4, k * (y0 + .62), z), (1, k * .3, 0), r, 2.5)
            o = blok(s, (x - 2.3, x + 1.25, 1.9, -1.35), (x - 2.0, x + .95, 1.6, 1.0), 2, 1, 1, .2, .12, k * (y0 + .15), (0, 1), 'z' + ('p' if k > 0 else 'l'))
            for d in o['l' if k > 0 else 'p']: nyty(s, d, .42); panely(s, d, 3, 4, v=(-.85, .3))
            sterbina(s, o['l' if k > 0 else 'p'][0], -.6, .5, .45, .08); priplat(s, o['l' if k > 0 else 'p'][1], 0, -.25, .7, .55, .1); vybava(s, o['strop'][0], 4, .2)
            s.hranol((x - 3.1, x - 2.1, 1.1, -1.0), (x - 2.8, x - 2.1, 1.0, .7), TRUP, B[2], .06, k * (y0 + .05)); s.kvadr((x + 1.4, k * (y0 + .62), -.12), (.26, 1.1, 1.9), TRUP, B[2], .05)
        for x in (4.0, -2.4): w, h, d = _rez(st, x); paprsek(s, (x, k * w * .83, -.86 * d), (0, k, -.75), .75, B)
    # ploutev: krátký přední lalok, zářez a dlouhý zadní
    F = [(2.6, -1.5), (2.2, -3.0), (.9, -3.0), (.5, -2.3), (-.3, -2.3), (-1.2, -4.5), (-3.2, -4.5), (-4.5, -2.7), (-5.2, -1.5)]; plachta(s, F, 0, .62, B[2], .3)
    for k in (-1, 1):
        d = [plat(s, [(a, k * .3, z0), (b, k * .3, z0), (b1, k * (.3 - .16 * (abs(z1) - 1.5) / 3), z1), (a1, k * (.3 - .16 * (abs(z1) - 1.5) / 3), z1)], (0, k, 0), .13, B[1], .1) for a, b, a1, b1, z0, z1 in ((-4.7, -.7, -3.2, -1.4, -1.9, -4.3), (.7, 2.4, 1.0, 2.05, -1.9, -2.85))]
        nyty(s, d[0], .4); nyty(s, d[1], .35); panely(s, d[0], 4, 4, v=(-.85, .35)); sterbina(s, d[0], -.45, .2, .55, .07)
    s.kvadr((-2.2, 0, -4.52), (1.6, .3, .16), TRUP, B[0], .03)
    obruc(s, st, SEST, 5.9, 12, .72, -1, presah=1.03); obruc(s, st, SEST, -9.0, 10, .72, 1, presah=1.07)
    for k in (-1, 1): kotel(s, -10.4, k * .98, .05, 1.55, 1.75, 1.15)
    for d, u, v, k in ((D[0][4], .55, .5, 1), (D[6][4], .55, .5, -1), (D[0][3], .75, -.3, 1)): cm_blok(s, d.at(u, v), d.n, .85, B, k)
    for d, u, v, k in ((D[0][6], .6, .3, 1), (D[6][6], .6, .3, -1), (D[0][1], .4, .2, 1), (D[6][1], .4, .2, -1), (D[6][3], .75, -.3, -1)): pdlc(s, d.at(u, v), d.n, 1.0, B, k)


# ---------- Sevilla (CL): kopí. Ozubený bodec, trup jako pilník, velín až u zádi ----------

def sevilla(s):
    s.meritko = max(s.meritko, 1.2)
    st = [(-9.4, 1.75, 1.45, 1.45), (2.2, 1.95, 1.6, 1.6), (3.5, 1.35, 1.1, 1.1)]; zs = [(-15.6, 1.9, 1.6, 1.4), (-14.4, 2.6, 2.2, 1.9), (-10.8, 2.6, 2.2, 1.9), (-9.4, 1.9, 1.6, 1.5)]
    xs = [-9.4, -8.0, -5.6, -3.2, -.8, 1.5, 2.2, 3.5]
    D = opancir(s, st, OKT, {None: xs, 1: [-9.4, -8.0, -4.4, -.8, 1.5, 2.2, 3.5], 5: [-9.4, -8.0, -4.4, -.8, 1.5, 2.2, 3.5]}, .2, .12, bez=(0, 6))
    # horní úkosy: rašple. Zuby přes celý bok, dělené po sekcích
    f = lambda x, k, j: (x, k * _rez(st, x)[0] * (1 if j == 0 else .45), _rez(st, x)[1] * (.45 if j == 0 else 1))
    for k in (-1, 1):
        for a, b, n in ((-8.0, -5.7, 5), (-5.5, -3.3, 5), (-3.1, -.9, 5), (-.7, 1.4, 5)):
            pilnik(s, [f(a, k, 0), f(b, k, 0), f(b, k, 1), f(a, k, 1)], (0, k, 1), n, .3, B[0] if a in (-5.5, -.7) else B[1])
            s.kvadr((a - .1, k * _rez(st, a)[0] * .74, _rez(st, a)[1] * .74), (.16, .3, 1.3), TRUP, B[0], .03, Matrix.Rotation(k * .72, 3, 'X'))
        plat(s, [f(2.25, k, 0), f(3.5, k, 0), f(3.5, k, 1), f(2.25, k, 1)], (0, k, 1), .22, B[0]); plat(s, [f(-9.4, k, 0), f(-8.05, k, 0), f(-8.05, k, 1), f(-9.4, k, 1)], (0, k, 1), .2, B[1])
        bok = D[1 if k > 0 else 5]
        for i, n in ((1, 9), (2, 9), (3, 5)):                                      # rudá řada světel po celé hraně
            d = bok[i]; s.kvadr(d.at(0, .62), (d.dx * .94, .2, .1), TMA, B[3], 0, d.baze)
            for j in range(n if s.blizko else 1): s.kvadr(d.at(((j + .5) / n * 2 - 1) * .9 if s.blizko else 0, .62, .05), (.17 if s.blizko else d.dx * .85, .09, .06), SVETLA, RUDA, 0, d.baze)
            nyty(s, d, .45, strany='d')
        for d in D[2 if k > 0 else 4]: nyty(s, d, .5, strany='d'); panely(s, d, 5, 2)
        # šest samostatných šachetních skříní na spodní hraně, mezi nimi je vidět skrz
        for i in range(6):
            x = .75 - i * 1.55; w = _rez(st, x)[0]
            s.hranol((x - .62, x + .62, 1.3, -1.45), (x - .66, x + .66, 1.5, -.1), TRUP, B[2], .06, k * (w + .05)); celist(s, k, x, w + .84, -.76, 1.18, 1.16)
            s.kvadr((x, k * (w + .25), .02), (.9, .9, .2), TRUP, B[0], .03)
            if s.blizko: s.valec((x + .78, k * (w + .3), -.9), (x + .78, k * (w + .3), -.2), .07, TMA, MED, 6); s.valec((x - .62, k * (w - .1), -1.5), (x + .9, k * (w - .1), -1.5), .1, TMA, B[1], 6)
        for i, x in enumerate((-13.5, -12.3, -11.1)): paprsek(s, (x, k * 2.72, -.95), (0, k, -.12), .8, B)
    for d in D[7]:
        nyty(s, d, .5)
    s.kvadr((-3.0, 0, 1.85), (9.4, .5, .3), TRUP, B[2], .05); strojovna(s, (-7.6, 0, 2.02), (1.2, 0, 2.02), (0, 0, 1), .42, B, 1.2)
    # kopí: objímka se čtyřmi písty, hranatá čepel, pila nahoře i dole
    s.trup([(3.4, 1.25, 1.05, 1.05), (4.1, 1.0, .85, .85)], OKT, B[0], 9, 0); s.trup([(4.1, .72, .62, .62), (4.9, .72, .62, .62)], OKT, B[2], 9, 0); s.trup([(4.8, .95, .85, .85), (5.3, .85, .75, .75)], OKT, B[1], 9, 0)
    for y in (-.8, .8):
        for z in (-.7, .7): s.valec((3.6, y * 1.05, z * 1.05), (4.6, y * .95, z * .95), .15, TRUP, B[1], 8); s.valec((4.5, y * .95, z * .95), (5.1, y * .8, z * .8), .08, TMA, 0x6F7A84, 6)
    KOS = [(0, 1), (1, .1), (1, -.1), (0, -1), (-1, -.1), (-1, .1)]; s.trup([(5.2, .5, .52, .5), (9.5, .34, .36, .34), (16.7, .02, .03, .03)], KOS, B[0], 2.2, 0)
    pila(s, 5.4, 15.6, .42, .06, .95, .22, 17, .2, .06, B[1]); pila(s, 5.4, 14.2, -.4, -.1, .55, .16, 14, .18, .06, B[1], -1)
    for k in (-1, 1):
        plat(s, [(5.4, k * .5, -.3), (9.6, k * .33, -.2), (9.6, k * .33, .2), (5.4, k * .5, .3)], (0, k, 0), .09, B[2], .05, dno=True)
        s.kvadr((7.4, k * .53, 0), (3.2, .06, .07), SVETLA, RUDA, 0, Matrix.Rotation(-k * .04, 3, 'Z'))
    s.kvadr((3.72, 0, -1.25), (.6, 1.1, .5), TRUP, B[2], .05)
    # záď: hranatý blok vyšší než trup, na něm stupňovitý velín s rameny
    Z = opancir(s, zs, BEDNA, [-15.6, -14.4, -12.6, -10.8, -9.4], .24, .14)
    for k, bok, uk in ((1, 1, 0), (-1, 5, 6)):
        for d in Z[bok] + Z[uk] + Z[2 if k > 0 else 4]: nyty(s, d, .5)
        sterbina(s, Z[bok][1], -.6, .6, .55, .1); sterbina(s, Z[bok][2], -.6, .6, .55, .1); sterbina(s, Z[bok][3], -.5, .5, .1, .1)
        for d in Z[2 if k > 0 else 4] + Z[uk][:1] + Z[uk][3:]: panely(s, d, 4, 3)
        panely(s, Z[bok][1], 5, 2, v=(-.85, -.3)); panely(s, Z[bok][2], 5, 2, v=(-.85, -.3)); vybava(s, Z[bok][1], 10, .22, (-.9, .9), (-.2, .35)); vybava(s, Z[bok][2], 10, .22, (-.9, .9), (-.2, .35)); zaluzie(s, Z[bok][0], 0, .1, .8, .9)
        vybava(s, D[1 if k > 0 else 5][2], 8, .18, (-.9, .9), (.0, .35)); vybava(s, D[1 if k > 0 else 5][1], 8, .18, (-.9, .9), (.0, .35))
        for d in Z[bok][1:3]: svar(s, d, .0, -.95, .0, -.3); svar(s, d, -.9, .32, .9, .32)
        for d in D[2 if k > 0 else 4][1:4]: svar(s, d, .3, -.9, .3, .9)
        for d in Z[2 if k > 0 else 4][1:3]: svar(s, d, -.5, -.9, .5, .9)
        o = blok(s, (-14.0, -11.6, 1.2, 2.2), (-13.7, -12.0, 1.0, 3.2), 2, 1, 1, .12, .08, k * 1.45, (0, 1), 'p' if k > 0 else 'l')      # rameno velínu
        sterbina(s, o['prid'][0], -.6, .6, .1, .08); [nyty(s, d, .35) for d in o['l' if k > 0 else 'p']]
    # velín: podstavec a na něm dopředu předkloněná přilba širší než krk, kolem ní průzor
    blok(s, (-14.0, -11.3, 1.7, 2.3), (-13.8, -11.7, 1.5, 3.1), 2, 1, 1, .14, .1); s.kvadr((-12.7, 0, 3.16), (2.3, 1.9, .3), TMA, B[3])
    V = blok(s, (-14.0, -11.5, 2.0, 3.3), (-14.9, -10.3, 3.3, 4.5), 2, 1, 1, .18, .12, bez='s'); U = blok(s, (-14.9, -10.3, 3.3, 4.62), (-14.3, -11.7, 2.0, 5.5), 2, 1, 1, .18, .12)
    s.kvadr((-12.6, 0, 4.56), (4.5, 3.2, .16), SVETLA, RUDA); s.kvadr((-12.75, 0, 4.56), (4.45, 3.5, .1), TMA, B[3])
    for x in (-14.4, -13.2, -12.0, -10.9):
        for k in (-1, 1): s.kvadr((x, k * 1.63, 4.56), (.3, .14, .3), TRUP, B[2], .02)
    for y in (-1.05, 0, 1.05): s.kvadr((-10.32, y, 4.56), (.14, .26, .3), TRUP, B[2], .02)
    for d in V['l'] + V['p'] + U['l'] + U['p'] + U['prid'] + V['prid']: nyty(s, d, .4)
    for d in U['l'] + U['p'] + U['strop']: panely(s, d, 4, 2)
    s.hranol((-15.6, -13.6, .3, 2.6), (-15.9, -15.0, .16, 6.9), TRUP, B[1], .05); s.kvadr((-15.42, 0, 6.6), (.5, .2, .12), SVETLA, RUDA)      # hřbetní ploutev s majákem
    s.stozar((-12.9, .5, 5.5), 1.5, .3, B[1], 2, .07); s.stozar((-13.6, -.5, 5.5), 1.0, .3, B[2], 1, .05)
    # kýlová roura pod trupem spojuje záď s přídí
    s.valec((-10.6, 0, -1.95), (1.6, 0, -1.95), .34, TRUP, B[1], 10)
    for x in (-9, -6.4, -3.8, -1.2, 1.2): s.kvadr((x, 0, -1.85), (.4, .95, .7), TRUP, B[2], .05)
    obruc(s, [(2.2, 2.0, 1.65, 1.65), (3.5, 1.9, 1.55, 1.55)], OKT, 2.85, 12, .78, -1, presah=1.04); obruc(s, st, OKT, -8.75, 12, .78, 1, presah=1.14)
    for y in (-1.45, 0, 1.45): kotel(s, -15.5 + (.0 if y else -.1), y, .1, 1.22, 2.5, 1.1, 1)
    for d, u, v, k in ((Z[0][2], .3, 0, 1), (Z[6][2], .3, 0, -1), (Z[0][1], -.2, 0, 1), (Z[6][1], -.2, 0, -1)): cm_blok(s, d.at(u, v), d.n, .8, B, k)
    cm_blok(s, D[7][0].at(0, .0), (0, 0, 1), .9, B, 1)
    for x in (.9, -5.0):
        for k in (-1, 1): pdlc(s, (x, k * .55, _rez(st, x)[1] + .22), (0, k * .2, 1), .95, B, k)
    for k in (-1, 1): d = Z[0 if k > 0 else 6][0]; pdlc(s, d.at(0, 0), d.n, .95, B, k)
    pdlc(s, (-10.1, 0, 2.1), (0, 0, 1), .95, B, -1)


# ---------- Burgos (CA): kovadlina. Dva trupy nad sebou, sloupy a šachty v mezeře; dolní trup je rozeklaný a zubatý ----------

def burgos(s):
    s.meritko = max(s.meritko, 1.5)
    H, L = 2.75, -2.25                                                             # výšky os trupů
    hs = [(-13.9, 2.2, 1.0, .9), (-12.7, 2.75, 1.5, 1.0), (8.0, 2.75, 1.5, 1.0), (12.4, 2.3, 1.15, 1.0), (15.4, 1.4, .45, .8)]
    ds = [(-14.9, 2.9, 1.0, 1.1), (-13.7, 3.5, 1.15, 1.45), (3.2, 3.5, 1.15, 1.45), (4.4, 3.2, 1.0, 1.3)]
    hx = [-13.9, -12.7, -11.6, -8.4, -4.8, -1.2, 2.4, 6.0, 8.0, 9.2, 12.4, 15.4]
    h = opancir(s, hs, BEDNA, {None: hx, 7: [-13.9, -12.7, -11.6, -1.2, 2.4, 6.0, 8.0, 9.2, 12.4, 15.4], 3: [-13.9, -12.7, -11.6, -7.7, -.5, 6.7, 8.0, 9.2, 12.4, 15.4]}, .22, .14, osa=(0, H), bez=tuple((k, i) for k in (0, 1, 2, 4, 5, 6) for i in (8,)) + ((7, 6), (3, 7)))
    dl = opancir(s, ds, BEDNA, [-14.9, -13.7, -12.7, -9.5, -5.9, -2.3, 1.3, 3.2, 4.4], .22, .14, osa=(0, L), bez=tuple((k, 1) for k in (0, 1, 2, 3, 4, 5, 6, 7)))
    # chřtán dolního trupu: dvě čelisti sahají daleko vpřed, mezi nimi prázdno
    for k in (-1, 1):
        ps = [(1.9, 1.05, .95, 1.25), (5.6, 1.1, .9, 1.15), (9.2, .85, .65, .85), (11.8, .35, .28, .45)]
        c = opancir(s, ps, BEDNA, [1.9, 5.6, 9.2, 11.8], .2, .12, osa=(k * 3.75, L))
        for q in c.values(): [nyty(s, d, .6, strany='d') for d in q[:2]]
        sterbina(s, c[1 if k > 0 else 5][1], -.7, .5, .2, .1); strojovna(s, (4.6, k * 2.5, L), (8.6, k * 2.72, L), (k * -.05, -k, 0), .8, B)
        for y in (.75, 1.75): s.valec((4.3, k * y, L - .1), (6.3, k * y, L - .1), .36, TRUP, B[1], 12, .3); s.valec((6.25, k * y, L - .1), (6.32, k * y, L - .1), .22, TMA, B[3], 10); s.kvadr((5.0, k * y, L - .1), (.4, .86, .86), TRUP, B[2], .05)
    s.kvadr((4.45, 0, L - .1), (.2, 3.4, 1.7), TMA, B[3]); s.kvadr((4.56, 0, L + .35), (.1, 2.0, .12), SVETLA, RUDA)
    # jádro mezery: tmavá stěna se strojovnou, po stranách šikmé sloupy a mezi nimi dvojice šachet
    s.hranol((-12.4, 7.4, 2.3, L + .9), (-12.4, 8.2, 2.3, H - .8), TMA, B[3], 0)
    for k in (-1, 1):
        for z in (-.62, 1.35): strojovna(s, (7.2, k * 1.18, z), (-12.2, k * 1.18, z), (0, k, 0), .55, B, .28)
        for i, x in enumerate((6.7, 3.1, -.5, -4.1, -7.7, -11.3)):                     # sloupy: dole široká pata, nahoře konzola
            s.hranol((x - 1.0, x + .5, 1.5, L + 1.0), (x - .45, x + .45, 1.0, .55), TRUP, B[1], 0, k * 2.1); s.hranol((x - .45, x + .45, 1.0, .5), (x - .5, x + 1.0, 1.5, H - .85), TRUP, B[1], 0, k * 2.1)
            s.kvadr((x, k * 2.1, .52), (1.15, 1.35, .3), TRUP, B[0])
        for i in range(5):
            x = 4.9 - i * 3.6
            for q in (-.66, .66): roura(s, k, (x + q, k * 1.0, .4), (0, k, 0), .5, 1.85, 11 if s.blizko else 10)
            s.kvadr((x, k * 1.9, .4), (2.5, .3, .5), TRUP, B[2], .05); s.kvadr((x, k * 1.55, 1.22), (1.5, .1, .1), SVETLA, RUDA)
        # zuby dolního trupu: vysunuté bašty, půdorys je cimbuří
        for i, x in enumerate((1.3, -2.3, -5.9, -9.5)):
            o = blok(s, (x - 1.15, x + 1.15, 1.9, L - 1.45), (x - .95, x + .95, 1.7, L + .55), 1, 1, 1, .2, .1, k * 3.9, (0, 1), 'p' if k > 0 else 'l'); d = o['l' if k > 0 else 'p'][0]
            nyty(s, d, .4, strany='u'); paprsek(s, d.at(0, -.25), (0, k, 0), .85, B); sterbina(s, d, -.5, .5, .55, .08); vybava(s, o['strop'][0], 3, .22)
        for d in dl[2 if k > 0 else 4] + dl[1 if k > 0 else 5]: nyty(s, d, .7, strany='d')
        bok, uk = h[1 if k > 0 else 5], h[0 if k > 0 else 6]
        for d in bok: nyty(s, d, .5)
        for d in uk: nyty(s, d, .5, strany='d')
        for i in (2, 4, 6, 9) if s.blizko else (2, 6, 9): sterbina(s, bok[i], -.65, .65, .3, .1)
        for i in (2, 4, 6, 9, 10): panely(s, bok[i], 5, 2, v=(-.85, -.15))
        for d in h[2 if k > 0 else 4][2:] + dl[2 if k > 0 else 4]: panely(s, d, 3, 2, plno=.4)
        for i in (3, 5): svar(s, bok[i], .55, -.9, .55, .9, .08); vybava(s, bok[i], 7, .24, (-.9, .9), (-.7, .2)); zaluzie(s, bok[i], -.3, .55, 1.2, .42)
        for i in (2, 3, 6): priplat(s, uk[i], 0, 0, .8, .7, .1)
        for x0, x1 in ((-11.4, -1.4), (2.6, 7.8)) if s.blizko else (): s.valec((x0, k * 2.05, H + 1.62), (x1, k * 2.05, H + 1.62), .13, TRUP, MED, 8)
    # roh kovadliny: předkus s břitem a štěrbinou
    s.hranol((12.2, 15.7, 3.3, H - .35), (12.2, 15.2, 2.7, H + .1), TRUP, B[0], .07); s.kvadr((15.62, 0, H - .14), (.1, 1.9, .12), SVETLA, RUDA)
    for k in (-1, 1): s.valec((13.4, k * .75, H - .85), (15.1, k * .75, H - .85), .26, TRUP, B[2], 10); s.valec((15.08, k * .75, H - .85), (15.14, k * .75, H - .85), .17, TMA, B[3], 10)
    # paluba: dvě nízké věže stupňovitě, za nimi blok velení, komíny jako varhany
    Z = H + 1.72; vez_i(s, 10.6, 0, H + 1.45, .95); s.hranol((3.0, 7.4, 3.2, Z - .1), (3.3, 6.9, 2.8, Z + .5), TRUP, B[1], .06); vez_i(s, 5.2, 0, Z + .6, 1.05)
    V = blok(s, (-9.6, .8, 3.6, Z), (-9.0, -.8, 3.0, Z + 1.5), 3, 1, 1, .18, .12); U = blok(s, (-8.6, -2.0, 2.7, Z + 1.6), (-8.0, -3.6, 2.1, Z + 3.1), 2, 1, 1, .16, .1); T = blok(s, (-7.6, -4.4, 1.9, Z + 3.2), (-7.2, -5.2, 1.4, Z + 4.4), 1, 1, 1, .14, .08)
    s.kvadr((-5.7, 0, Z + 3.2), (3.8, 3.4, .24), TRUP, B[2], .05); s.hranol((-7.2, -4.6, 3.6, Z + 4.45), (-7.0, -5.0, 3.3, Z + 4.9), TRUP, B[0], .05); s.kvadr((-4.76, 0, Z + 4.7), (.1, 2.9, .14), SVETLA, RUDA)
    for o in (V, U, T): sterbina(s, o['prid'][0], -.75, .75, .2, .13); [nyty(s, d, .45, strany='d') for d in o['l'] + o['p']]
    for d in V['l'][1:] + V['p'][1:] + U['l'] + U['p']: sterbina(s, d, -.55, .5, .35, .09); vybava(s, d, 4, .22, (-.8, .8), (-.8, -.2))
    for i, x in enumerate((-10.3, -11.2, -12.1)):
        for k in (-1, 1): t = 2.6 - i * .55; s.hranol((x - .34, x + .34, .62, Z - .2), (x - .26, x + .26, .5, Z + t), TRUP, B[1 + i % 2], .05, k * .75); s.kvadr((x, k * .75, Z + t), (.64, .72, .22), TRUP, B[0], .04); s.kvadr((x, k * .75, Z + t + .12), (.36, .36, .04), TMA, B[3])
    s.stozar((-6.3, 0, Z + 4.85), 1.9, .3, B[1], 3, .09); s.stozar((-8.4, 0, Z + 3.0), 1.6, .4, B[2], 1, .06)
    obruc(s, hs, BEDNA, 8.6, 12, .85, -1, (0, H), 1.05); obruc(s, ds, BEDNA, -13.2, 14, .85, 1, (0, L), 1.06)
    kotel(s, -13.8, 0, H + .1, 4.3, 1.55, 1.2, 7, 2); kotel(s, -14.8, 0, L - .1, 5.4, 1.75, 1.15, 9, 2)
    for k in (-1, 1):
        for i, u in ((2, 0), (4, .3), (5, 0), (7, 0)): d = h[0 if k > 0 else 6][i]; cm_blok(s, d.at(u, -.1, .06), d.n, .85, B, k)
        for x, y, z, m in ((13.2, 1.4, H + 1.08, 1), (1.6, 2.1, Z - .1, 1), (-12.2, 2.2, Z - .1, 1)): pdlc(s, (x, k * y, z), (0, k * .3, 1), m, B, k)
        pdlc(s, (-3.0, k * 1.2, Z + 1.75), (0, k * .2, 1), .9, B, k); pdlc(s, (8.0, k * 3.75, L + .98), (0, k * .2, 1), .9, B, k)


# ---------- Aragon (BC): revolver. Holá páteř a na ní tři obří bubny s raketami ----------

def _buben(s, x, otevreny=False):
    """Buben o dvanácti stěnách; po dvou komorách na stěnu. Ostré jsou jen čtyři stěny mířící do boků."""
    R, D2 = 3.85, 2.05; n = 12; hr = lambda i, r, xx: Vector((xx, math.cos(i * math.pi / 6) * r, math.sin(i * math.pi / 6) * r))
    s.trup([(x - D2, R * .985, R * .985, R * .985), (x + D2, R * .985, R * .985, R * .985)], [(math.cos(i * math.pi / 6), math.sin(i * math.pi / 6)) for i in range(12)], B[2], 99, 0, mat=TMA)
    for j in (-1, 1):                                                              # ozubené věnce na obou koncích a čelo se šrouby
        zub = [];
        for i in range(30): a = i * math.pi / 15; zub += [(a, 4.14), (a + .09, 4.14), (a + .115, 4.42), (a + .185, 4.42)] if s.blizko else [(a, 4.3)] if i % 3 == 0 else []
        kr = lambda xx: [(xx, math.cos(a) * r, math.sin(a) * r) for a, r in zub]; hrana(s, kr(x + j * D2), kr(x + j * (D2 + .36)), TRUP, B[0], 0)
        s.valec((x + j * (D2 + .3), 0, 0), (x + j * (D2 + .62), 0, 0), 3.45, TRUP, B[1], 12, 2.9)
        if s.blizko: s.valec((x + j * (D2 + .5), 0, 0), (x + j * (D2 + .8), 0, 0), 2.15, TRUP, B[2], 12)
        for i in range(12 if s.blizko else 0): p = hr(i + .5, 2.65, x + j * (D2 + .62)); hrnek(s, p - X3 * j * .1, p + X3 * j * .22, .2, TRUP, B[0], 6)
    for i in range(n):
        a = (i + .5) * math.pi / 6; m = Vector((0, math.cos(a), math.sin(a))); t = X3.cross(m); ostra = abs(m.y) > .9; k = 1 if m.y > 0 else -1
        if otevreny and i in (2, 3):                                               # vyklopený sektor: je vidět zásoba raket
            for q in (-.62, 0, .62): s.valec(m * 3.62 + t * q + X3 * (x - 1.9), m * 3.62 + t * q + X3 * (x + 1.2), .26, TRUP, B[0], 10); s.valec(m * 3.62 + t * q + X3 * (x + 1.2), m * 3.62 + t * q + X3 * (x + 1.85), .26, TRUP, RUDY_NATER, 10, .06)
            for e in (-1.6, 0.6) if s.blizko else (): s.kvadr(m * 3.8 + X3 * (x + e), (.2, 1.9, .16), TRUP, B[2], 0, Matrix((X3, t, m)).transposed())
            continue
        d = plat(s, [hr(i, R, x - D2), hr(i, R, x + D2), hr(i + 1, R, x + D2), hr(i + 1, R, x - D2)], m, .2, B[i % 2], .16)
        if ostra: nyty(s, d, .5, strany='vz')
        for q in (-1.0, 1.0):
            c = Vector((x + q, 0, 0)) + m * (d.at(0, 0).y ** 2 + d.at(0, 0).z ** 2) ** .5
            if s.blizko or ostra: hrnek(s, c - m * .1, c + m * .26, .78 if s.blizko else .87, TRUP, B[2] if ostra else B[1 - i % 2], 12 if ostra else 10, .68)
            if ostra:
                hrnek(s, c + m * .24, c + m * .275, .54, TMA, B[3], 10); hrnek(s, c + m * .2, c + m * .62, .32, TRUP, RUDY_NATER, 7, .05)
                f = Matrix((X3, t, m)).transposed(); skrin(s, c + m * .29 + t * (.62 if t.z > 0 else -.62), (.62, .13, .1), SACHTA, BILA, f); s.bod('sachty-' + lp(k), c + m * .6)
            elif s.blizko: hrnek(s, c + m * .24, c + m * .42, .56, TRUP, B[0], 6, .34)
        if s.blizko or ostra: skrin(s, m * 3.99 + X3 * x, (.16, 1.0, .24), SVETLA, RUDA, Matrix((X3, t, m)).transposed())


def aragon(s):
    s.meritko = max(s.meritko, 1.7)
    # páteř: příhradový nosník a v něm potrubí; mezi bubny zůstává holá
    Q = 1.5
    for y in (-Q, Q):
        for z in (-Q, Q): s.kvadr((.6, y, z), (26.4, .36, .36), TRUP, B[0])
    for a, b in ((-12.6, -10.6), (-5.0, -2.4), (3.2, 5.8), (11.4, 13.6)):          # vzpěry jen tam, kde jsou vidět
        for u in (-Q, Q):
            for p, q in (((a, u, -Q), (b, u, Q)), ((a, u, Q), (b, u, -Q)), ((a, -Q, u), (b, Q, u)), ((a, Q, u), (b, -Q, u))): s.valec(p, q, .13 if s.blizko else .2, TRUP, B[1], 5) if s.blizko or abs(q[1] - p[1]) < .1 and q[2] > p[2] else None
        for x in (a + .25, b - .25) if s.blizko else ():
            for u in (-Q, Q): s.kvadr((x, u, 0), (.24, .24, 2 * Q), TRUP, B[1]); s.kvadr((x, 0, u), (.24, 2 * Q, .24), TRUP, B[1])
    s.valec((-12.6, 0, 0), (13.8, 0, 0), .7, TRUP, MED, 10)
    for y, z, r in () if not s.blizko else ((.85, .75, .22), (-.85, .8, .16), (.75, -.85, .16), (-.8, -.75, .24)): s.valec((-12.6, y, z), (13.8, y, z), r, TMA, B[1], 6)
    for x in (-11.55, -3.7, 4.5, 12.45):                                            # třmeny: dva štíhlé sloupy nahoru a dolů, na koncích obrana
        if s.blizko: s.valec((x - .16, 0, 0), (x + .16, 0, 0), 1.25, TRUP, B[2], 8)
        for j in (-1, 1):
            for y in (-.62, .62): s.hranol((x - .3, x + .3, .34, j * 1.4), (x - .2, x + .2, .34, j * 4.6), TRUP, B[0], 0, y); s.kvadr((x, y, j * 1.7), (.8, .6, .5), TRUP, B[2])
            s.kvadr((x, 0, j * 4.75), (1.15, 2.1, .46), TRUP, B[2], .06); s.valec((x, 0, j * 1.6), (x, 0, j * 4.5), .13, TMA, 0x6F7A84, 8); s.kvadr((x, 0, j * 3.4), (.3, 1.2, .24), TRUP, B[1])
            for k in (-1, 1): s.kvadr((x, k * 1.06, j * 4.75), (.7, .06, .12), SVETLA, RUDA)
    for i, x in enumerate((8.6, .4, -7.8)): _buben(s, x, i == 1)
    # hlava: klín s jedinou štěrbinou, brada s hlavněmi
    st = [(13.5, 2.0, 1.7, 1.7), (14.4, 2.7, 2.1, 2.2), (17.2, 2.6, 1.7, 2.2), (20.0, 1.5, .35, 1.5)]; hx = [13.5, 14.4, 15.8, 17.2, 20.0]
    D = opancir(s, st, BEDNA, hx, .26, .15)
    s.hranol((15.0, 20.1, 3.4, .75), (15.2, 19.2, 2.6, 1.35), TRUP, B[0], .07); s.kvadr((19.75, 0, .92), (.1, 2.2, .16), SVETLA, RUDA, 0, Matrix.Rotation(-.9, 3, 'Y')); s.kvadr((16.4, 0, 1.75), (2.4, 2.0, .7), TRUP, B[1], .06); s.kvadr((17.62, 0, 1.86), (.06, 1.5, .1), SVETLA, RUDA)
    s.kvadr((19.95, 0, -.7), (.2, 2.1, 1.0), TMA, B[3])
    for y in (-.7, 0, .7): s.valec((19.6, y, -.7), (20.4, y, -.7), .27, TRUP, B[2], 10); s.valec((20.38, y, -.7), (20.43, y, -.7), .17, TMA, B[3], 10)
    # zadní blok: strojovna, velín jako poklop kotle, čtyři pece
    zs = [(-18.6, 3.0, 2.8, 2.8), (-17.2, 3.7, 3.3, 3.3), (-13.6, 3.7, 3.3, 3.3), (-12.5, 2.5, 2.3, 2.3)]
    Z = opancir(s, zs, BEDNA, {None: [-18.6, -17.2, -15.4, -13.6, -12.5], 1: [-18.6, -17.2, -16.3, -13.6, -12.5], 5: [-18.6, -17.2, -16.3, -13.6, -12.5]}, .28, .16, bez=((1, 2), (5, 2)))
    for k, bok, uk, dol in ((1, 1, 0, 2), (-1, 5, 6, 4)):
        for z in (1.2, -.2, -1.6): strojovna(s, (-16.2, k * 3.62, z), (-13.7, k * 3.62, z), (0, k, 0), 1.25, B, 1.2)      # vyřezaný bok: odkrytá strojovna
        for x in (-16.2, -14.95, -13.7): s.kvadr((x, k * 3.78, -.2), (.3, .4, 4.6), TRUP, B[0], .04)
        for d in Z[bok] + Z[uk] + Z[dol] + D[bok] + D[uk] + D[dol]: nyty(s, d, .6, .07)
        sterbina(s, D[bok][1], -.7, .6, .45, .11); sterbina(s, D[bok][2], -.6, .7, .45, .11); sterbina(s, D[bok][3], -.8, .0, .1, .1); sterbina(s, Z[bok][0], -.6, .6, .5, .11); sterbina(s, Z[bok][1], -.7, .7, .5, .11)
        for d in (D[bok][3], D[uk][3], D[dol][2], D[dol][3], Z[dol][1], Z[dol][2], Z[uk][0], Z[bok][0]): panely(s, d, 5, 3)
        svar(s, D[bok][2], -.88, -.9, -.88, .3, .08); svar(s, Z[bok][3], .0, -.9, .0, .9, .08)
        priplat(s, D[bok][2], 0, -.4, .75, .4, .13); priplat(s, D[uk][2], 0, 0, .7, .6, .12); priplat(s, Z[uk][1], 0, 0, .7, .6, .12); vybava(s, D[bok][1], 10, .3, (-.8, .8), (-.8, .1)); vybava(s, Z[bok][1], 3, .26, (-.8, .8), (-.8, .2)); zaluzie(s, Z[uk][2], 0, 0, 1.4, .8); zaluzie(s, D[dol][2], 0, 0, 1.8, .7)
        for x in (15.7, 17.0): w, h, d = _rez(st, x); paprsek(s, (x, k * (w * .9 + .3), -d * .9), (0, k, -.7), 1.0, B)
        for x in (-15.0, -16.1, -17.2): paprsek(s, (x, k * 3.55, -3.05), (0, k, -.7), 1.0, B)
        for i, z in ((0, 4.75), (1, 4.75), (2, 4.75), (3, 4.75)): cm_blok(s, ((-11.55, -3.7, 4.5, 12.45)[i], k * .62, 5.02), (0, k * .05, 1), .95, B, k)
        for x, d in ((15.0, D[uk][1]), (-17.9, Z[uk][0])): cm_blok(s, d.at(0, 0), d.n, 1.0, B, k)
        for x in (-11.55, -3.7, 4.5, 12.45): pdlc(s, (x, k * .6, -5.0), (0, k * .05, -1), 1.15, B, k)
        d = D[uk][3]; pdlc(s, d.at(.1, 0), d.n, 1.2, B, k); d = Z[uk][3]; pdlc(s, d.at(.1, 0), d.n, 1.2, B, k)
    # velín: osmiboký poklop kotle ve třech stupních, dokola průzor
    s.valec((-15.4, 0, 3.4), (-15.4, 0, 3.75), 2.35, TRUP, B[2], 8)
    for r0, r1, z0, z1, tl in ((2.2, 1.95, 3.75, 4.75, .22), (1.6, 1.1, 5.15, 6.0, .18)):
        s.valec((-15.4, 0, z0), (-15.4, 0, z1), r0 * .97, TMA, B[2], 8, r1 * .97)
        for i in range(8):
            g = lambda j, r, z: Vector((-15.4 + math.cos(j * math.pi / 4) * r, math.sin(j * math.pi / 4) * r, z)); d = plat(s, [g(i, r0, z0), g(i + 1, r0, z0), g(i + 1, r1, z1), g(i, r1, z1)], g(i, 1, 0) + g(i + 1, 1, 0) + X3 * 30.8, tl, B[i % 2], .1); nyty(s, d, .4, .07, .2)
    s.valec((-15.4, 0, 4.72), (-15.4, 0, 5.2), 1.72, SVETLA, RUDA, 8); s.valec((-15.4, 0, 4.7), (-15.4, 0, 4.84), 2.0, TRUP, B[2], 8); s.valec((-15.4, 0, 5.06), (-15.4, 0, 5.24), 2.0, TRUP, B[2], 8)
    for i in range(8): a = i * math.pi / 4; s.kvadr((-15.4 + math.cos(a) * 1.66, math.sin(a) * 1.66, 4.95), (.3, .3, .4), TRUP, B[2], 0, Matrix.Rotation(a, 3, 'Z'))
    s.valec((-15.4, 0, 5.98), (-15.4, 0, 6.2), .95, TRUP, B[2], 8, .7); s.stozar((-15.4, 0, 6.1), 2.2, .2, B[1], 2, .11)
    for k in (-1, 1): s.hranol((-18.3, -17.4, .8, 2.8), (-18.4, -17.8, .6, 5.6), TRUP, B[1], .05, k * 1.6); s.kvadr((-18.1, k * 1.6, 5.65), (.8, .8, .24), TRUP, B[2], .04); s.kvadr((-17.55, k * 1.6, 4.4), (.12, .16, 1.2), SVETLA, RUDA, 0, Matrix.Rotation(-.13, 3, 'Y'))
    obruc(s, [(13.4, 1.95, 1.75, 1.75), (14.4, 1.95, 1.75, 1.75)], BEDNA, 13.95, 12, 1.0, -1, presah=1.4, sirka=.8); obruc(s, zs, BEDNA, -13.05, 14, 1.0, 1, presah=1.12, sirka=.8)
    for y in (-1.65, 1.65):
        for z in (-1.5, 1.5):                                                     # kulaté pece se svorkami
            s.valec((-18.2, y, z), (-18.9, y, z), 1.42, TRUP, B[2], 12); s.prstenec(-18.8, y, z, 1.3, 1.12, 1.0, TRUP, B[1], 12); s.valec((-18.95, y, z), (-19.05, y, z), 1.02, POHON, BILA, 12); s.bod('trysky', (-19.9, y, z))
            for i in range(6): a = i * math.pi / 3; m = Vector((0, math.cos(a), math.sin(a))); s.kvadr(Vector((-19.15, y, z)) + m * 1.32, (.9, .42, .26), TRUP, B[0], .04, Matrix((X3, X3.cross(m), m)).transposed())
            if s.blizko:
                for q in (-.4, .4): s.kvadr((-19.3, y + q, z), (.14, .12, 1.9), TMA, B[3])


# ---------- Toledo (DN): kříž. Čtyři řady pancéřových desek kolem lodi, vpředu chřtán, nahoře katedrála ----------

def _kridlo(s, ky, kz, x0, x1, l0, l1, nu, zebra, r0=4.5):
    """Jedna deska kříže v rovině odkloněné o 38°: tmavá duše, silné pláty z obou stran, nosníky k trupu."""
    b = Matrix.Rotation(kz * ky * math.radians(38), 4, 'X'); V = lambda x, r, w: b @ Vector((x, ky * r, kz * w)); n = (b @ Vector((0, 0, kz))).normalized(); e = (b @ Vector((0, ky, 0))).normalized()
    hrana(s, [V(x0, r0, -.3), V(x1, r0, -.3), V(x1, l1, -.3), V(x0, l0, -.3)], [V(x0, r0, .3), V(x1, r0, .3), V(x1, l1, .3), V(x0, l0, .3)], TMA, B[2], 0)
    ven = pole(s, [V(x0, r0, .28), V(x1, r0, .28), V(x1, l1, .28), V(x0, l0, .28)], n, nu, 2 if s.blizko else 1, .34, .2, (0, 1, 1), .06); dov = pole(s, [V(x0, r0, -.28), V(x1, r0, -.28), V(x1, l1, -.28), V(x0, l0, -.28)], -n, nu if s.blizko else 1, 1, .24, .2, (0, 1, 1), 0)
    for x in zebra:                                                                # ramena, která desku drží: pata na trupu, vzpěra a píst
        f = lambda r, w: V(x, r, w); l = l0 + (l1 - l0) * (x - x0) / (x1 - x0)
        teleso(s, [V(x - .45, 2.7, -.55), V(x + .45, 2.7, -.55), V(x + .45, 2.7, .55), V(x - .45, 2.7, .55)], [V(x - .3, r0 + .5, -.35), V(x + .3, r0 + .5, -.35), V(x + .3, r0 + .5, .35), V(x - .3, r0 + .5, .35)], TRUP, B[0], 0)
        if s.blizko: hrana(s, [V(x - .28, r0 - .2, -.95), V(x + .28, r0 - .2, -.95), V(x + .28, r0 - .2, -.4), V(x - .28, r0 - .2, -.4)], [V(x - .2, l - .5, -.68), V(x + .2, l - .5, -.68), V(x + .2, l - .5, -.4), V(x - .2, l - .5, -.4)], TRUP, B[1], 0)
        if s.blizko: s.valec(V(x + .8, 3.0, -.3), V(x + .8, r0 + 1.6, -.5), .16, TMA, 0x6F7A84, 8)
    return ven, dov, n, e


def _tesak(s, x0, x1, w, z0, z1, y=0.0):
    """Věž katedrály: dvě obložená patra, římsa a jehla. z0 pata, z1 špička."""
    h = z1 - z0; x = (x0 + x1) / 2; d = x1 - x0
    if not s.blizko:                                                               # na dálku dva kusy, ať jehla nezmizí jako drobnost
        s.hranol((x0, x1, w, z0), (x - d * .3, x + d * .3, w * .6, z0 + h * .66), TRUP, B[1], 0, y); s.hranol((x - d * .42, x + d * .42, w * .84, z0 + h * .3), (x - .05, x + .05, .1, z1), TRUP, B[0], 0, y)
        for k in (-1, 1): s.kvadr((x, y + k * w * .46, z0 + h * .3), (.3, .16, h * .3), SVETLA, RUDA)
        s.kvadr((x + d * .46, y, z0 + h * .3), (.16, .3, h * .3), SVETLA, RUDA); return
    a = blok(s, (x0, x1, w, z0), (x0 + d * .08, x1 - d * .08, w * .84, z0 + h * .36), 1, 1, 1, .18, .1, y, bez='s'); s.kvadr((x, y, z0 + h * .37), (d * .98, w * .98, .24), TRUP, B[2])
    c = blok(s, (x - d * .38, x + d * .38, w * .74, z0 + h * .38), (x - d * .3, x + d * .3, w * .6, z0 + h * .66), 1, 1, 1, .15, .1, y, bez='s'); s.kvadr((x, y, z0 + h * .67), (d * .72, w * .72, .2), TRUP, B[2])
    blok(s, (x - d * .26, x + d * .26, w * .52, z0 + h * .69), (x - d * .11, x + d * .11, w * .22, z0 + h * .87), 1, 1, 1, .1, .07, y, bez='s'); s.hranol((x - d * .1, x + d * .1, w * .2, z0 + h * .86), (x - .03, x + .03, .06, z1), TRUP, B[0], 0, y); s.kvadr((x, y, z0 + h * .87), (d * .3, w * .3, .12), TRUP, B[2])
    for i, k in ((-1, -1), (-1, 1), (1, -1), (1, 1)) if s.blizko else (): s.hranol((x + i * d * .3 - .14, x + i * d * .3 + .14, .28, z0 + h * .66), (x + i * d * .3 - .02, x + i * d * .3 + .02, .04, z0 + h * .84), TRUP, B[1], 0, y + k * w * .3)
    for o, f in ((a, .62), (c, .66)):                                             # lomená okna: svislé štěrbiny
        for q in o:
            if q == 'strop': continue
            p = o[q][0]; skrin(s, p.at(0, 0), (.42, p.dy * f * 1.15, .1), TMA, B[3], p.baze); skrin(s, p.at(0, 0, .05), (.17 if s.blizko else .3, p.dy * f, .06), SVETLA, RUDA, p.baze)


def toledo(s):
    st = [(-19.8, 3.0, 3.0, 3.0), (-18.6, 3.5, 3.5, 3.5), (-14, 3.6, 3.6, 3.6), (7.2, 3.4, 3.4, 3.4), (12.6, 2.5, 2.5, 2.5)]
    xs = [-19.8, -18.6, -16.9, -13.6, -9.2, -4.8, -.4, 4.0, 7.2, 10.8, 12.6]
    D = opancir(s, st, OKT, {None: xs, 0: [-19.8, -18.6, -16.9, -9.2, -.4, 7.2, 10.8, 12.6], 6: [-19.8, -18.6, -16.9, -9.2, -.4, 7.2, 10.8, 12.6]}, .28, .18, bez=(7,) + tuple((k, i) for k in (1, 5) for i in (3, 4, 5, 6, 7)) + tuple((k, 1) for k in (1, 2, 3, 4, 5)) + ((0, 1), (6, 1)))
    # šachty: dvě řady po osmi mezi horními a dolními deskami
    for k, bok in ((1, 1), (-1, 5)):
        s.hranol((-13.4, 7.0, .96, -1.62), (-13.4, 7.0, .96, 1.62), TMA, B[3], 0, k * 3.4); s.kvadr((-3.2, k * 3.85, 0), (20.4, .5, .26), TRUP, B[0], .06)
        for j in (-1, 1): s.kvadr((-3.2, k * 3.72, j * 1.62), (20.6, .7, .24), TRUP, B[1], .05)
        for i in range(8):
            for z in (.8, -.8): celist(s, k, 5.6 - i * 2.5, 3.92, z, 2.1, 1.36, detail=False)
        for i in (0, 9, 8): sterbina(s, D[bok][i], -.6, .6, .3, .13)
        for i in (2, 8, 9): vybava(s, D[bok][i], 5, .3, (-.8, .8), (-.8, 0)); nyty(s, D[bok][i], 1, .09)
    # kříž: horní řady sahají dál dopředu, dolní dál dozadu
    for ky in (-1, 1):
        k = ky
        for kz in (-1, 1):
            R = ((-20.6, -8.2, 8.6, 10.6, 3, (-17.6, -11.2)), (-7.2, 5.0, 10.6, 9.6, 3, (-4.6, 2.4)), (6.0, 20.9, 9.6, 4.9, 3, (8.6,))) if kz > 0 else ((-21.0, -7.4, 9.4, 9.8, 3, (-17.6, -11.2)), (-6.4, 4.4, 9.8, 8.6, 3, (-4.6, 2.4)), (5.4, 17.6, 8.6, 4.9, 3, (8.6,)))
            K = [_kridlo(s, ky, kz, *r) for r in R]
            for i, (ven, dov, n, e) in enumerate(K):
                horni = ven[3:] if s.blizko else ven[::2] if kz > 0 else ()
                for j, d in enumerate(ven): nyty(s, d, 1.0, .1, .26, 'u' if j >= 3 else 'd')
                for d in horni: sterbina(s, d, -.55, .55, .45, .13)
                if s.blizko:
                    if i < 2: priplat(s, ven[1], 0, 0, .72, .6, .16); vybava(s, ven[0], 2, .4, (-.8, .8), (-.7, .3)); vybava(s, ven[2], 2, .4, (-.8, .8), (-.7, .3)); priplat(s, ven[4], -.1, -.35, .8, .4, .14)
                    else: zaluzie(s, ven[1], 0, 0, 2.4, 1.1, 7); priplat(s, ven[0], 0, 0, .7, .6, .16)
                    svar(s, ven[1], .82, -.9, .82, .9, .12)
                    if kz < 0:                                                     # líc dolních desek je vidět od boku, horní desky ho mají ve stínu
                        panely(s, dov[0], 4, 3, plno=.55); panely(s, dov[2], 3, 4, plno=.55); vybava(s, dov[1], 4, .4); sterbina(s, dov[0], -.5, .5, .55, .13)
                h = lambda x: K_hrana(R[i], x)
                b = Matrix.Rotation(kz * ky * math.radians(38), 4, 'X')
                if kz > 0:                                                         # nahoře obrana, dole energetické zbraně na hranách desek
                    for x in ((-18.4, -13.0), (-4.6, 1.8), (9.0, 15.6))[i]: pdlc(s, b @ Vector((x, ky * (h(x) - .02), 0)), e, 1.5, B, k)
                    for u in ((ven[0], ven[2]), (ven[0], ven[2]), (ven[0], ven[1]))[i]: cm_blok(s, u.at(0, .62 if s.blizko else 0, .02), n, 1.4, B, k)
                else:
                    for x in ((-18.6, -14.2, -9.8), (-4.0, 1.8), (7.6, 11.8))[i]: paprsek(s, b @ Vector((x, ky * (h(x) - .1), 0)), e, 1.45, B)
                    u = ven[2 if i else 1]; cm_blok(s, u.at(0, .6 if s.blizko else 0, .02), n, 1.4, B, k)
    # chřtán: osm silných čelistí kolem hlubokého hrdla
    P8 = lambda i, r, x: Vector((x, math.cos((i + .5) * math.pi / 4) * r, math.sin((i + .5) * math.pi / 4) * r))
    prsten(s, 12.5, 18.4, 2.78, 2.45, TRUP, B[2])
    for i in range(8):
        ven = sum((P8(j, 1, 0) for j in (i, i + 1)), Vector()); t = i % 2
        for x0, x1, r0, r1, tl in ((12.7, 15.1, 2.75, 3.1, .3), (15.2, 18.9 if t else 18.1, 3.1, 2.95, .42)):
            d = plat(s, [P8(i, r0, x0), P8(i, r1, x1), P8(i + 1, r1, x1), P8(i + 1, r0, x0)], ven, tl, B[0 if t else 1], .14, .06, dno=True)
            if t == (x0 < 14): panely(s, d, 4, 3)
        m = ven.normalized(); a = Vector((18.2, 0, 0)) + m * 2.35; hrana(s, [a + X3 * -.7 + X3.cross(m) * j * .42 + m * .2 for j in (-1, 1)] + [a + X3 * .35 + X3.cross(m) * j * .42 + m * .2 for j in (1, -1)], [Vector((17.9, 0, 0)) + m * 1.5 + X3 * i2 * .12 + X3.cross(m) * j * .1 for i2, j in ((-1, -1), (-1, 1), (1, 1), (1, -1))], TRUP, B[0], 0)      # zub
        s.kvadr(Vector((15.4, 0, 0)) + m * 2.28, (3.4, .16, .08), SVETLA, RUDA, 0, Matrix((X3, X3.cross(m), m)).transposed())
    for x, r in ((14.2, 1.75), (15.4, 2.0), (16.6, 2.2)) if s.blizko else (): prsten(s, x - .3, x, 2.5, r, TRUP, B[1]); prsten(s, x, x + .08, r + .12, r - .02, SVETLA, RUDA)
    s.valec((12.9, 0, 0), (13.1, 0, 0), 1.7, SVETLA, RUDA, 16); s.valec((12.8, 0, 0), (14.6, 0, 0), .7, TMA, B[3], 8, .3)
    # katedrála: průčelí se dvěma věžemi a rudou rozetou, loď se sedlovou střechou, vzadu hlavní jehla
    s.hranol((-17.6, 7.0, 2.9, 3.35), (-17.2, 6.4, 2.6, 4.0), TRUP, B[1], .07)
    for y in (-1.55, 1.55): _tesak(s, -3.6, -1.4, 2.0, 3.9, 11.2, y)
    s.hranol((-3.3, -1.75, 1.6, 3.9), (-3.3, -1.75, 1.4, 7.6), TRUP, B[2], .04); s.valec((-1.8, 0, 6.3), (-1.55, 0, 6.3), .72, TRUP, B[0], 12); s.valec((-1.6, 0, 6.3), (-1.5, 0, 6.3), .56, SVETLA, RUDA, 12)
    for a in range(4 if s.blizko else 0): s.kvadr((-1.48, 0, 6.3), (.1, 1.2, .08), TRUP, B[2], 0, Matrix.Rotation(a * math.pi / 4, 3, 'X'))
    N = blok(s, (-13.0, -3.6, 2.5, 3.95), (-13.0, -3.6, 2.4, 6.2), 5, 1, 1, .15, .12, bez='fs'); s.hranol((-13.2, -3.5, 2.9, 6.15), (-13.0, -3.6, .16, 7.6), TMA, B[2], 0); s.kvadr((-8.3, 0, 7.72), (9.6, .3, .24), TRUP, B[2], .04)
    for k in (-1, 1): [(nyty(s, d, .8, .07), panely(s, d, 3, 2)) for d in pole(s, [(-13.2, k * 1.5, 6.2), (-3.5, k * 1.5, 6.2), (-3.5, k * .12, 7.62), (-13.2, k * .12, 7.62)], (0, k, 1), 5 if s.blizko else 2, 1, .14, .12)]
    for d in N['l'] + N['p']: skrin(s, d.at(0, 0), (.4, d.dy * .8, .08), TMA, B[3], d.baze); skrin(s, d.at(0, 0, .05), (.16, d.dy * .68, .06), SVETLA, RUDA, d.baze)
    for k in (-1, 1):                                                              # opěrné oblouky a fiály
        for i in range(4):
            x = -5.4 - i * 1.9; s.hranol((x - .22, x + .22, .5, 2.9), (x - .16, x + .16, .4, 5.6), TRUP, B[1], .03, k * 2.45); s.hranol((x - .13, x + .13, .3, 5.6), (x - .02, x + .02, .04, 6.7), TRUP, B[0], 0, k * 2.45)
            p = [(x, k * (2.45 - 1.25 * math.sin(a * math.pi / 6)), 4.7 + 1.25 * (1 - math.cos(a * math.pi / 6))) for a in range(4)]
            for u, v in zip(p, p[1:]): s.valec(u, v, .13, TRUP, B[1], 5)
    _tesak(s, -14.6, -11.6, 2.8, 3.9, 14.2); _tesak(s, -17.0, -15.4, 1.8, 3.9, 9.4)
    s.stozar((-13.1, 0, 13.6), 1.6, 0, B[1], 1, .1)
    vez_i(s, 2.2, 0, 4.15, 1.3, 2); vez_i(s, 8.6, 0, 3.1, 1.15, 2); s.hranol((6.9, 10.4, 2.8, 2.9), (7.2, 10.0, 2.4, 3.25), TRUP, B[2], .05)
    for k in (-1, 1): pdlc(s, (-.2, k * 1.0, 4.0), (0, k * .1, 1), 1.4, B, k); pdlc(s, (5.7, k * 1.0, 4.0), (0, k * .1, 1), 1.4, B, k); pdlc(s, (-18.0, k * .9, 3.7), (0, k * .1, 1), 1.4, B, k)
    # břicho: dlouhý kýl s rudou páteří
    s.hranol((-16.0, 8.0, 1.0, -4.6), (-16.8, 9.4, 1.8, -3.5), TRUP, B[1], .07); s.kvadr((-4, 0, -4.62), (20, .2, .1), SVETLA, RUDA)
    obruc(s, st, OKT, 11.7, 12, 1.15, -1, presah=1.18, sirka=1.0); obruc(s, st, OKT, -17.75, 12, 1.15, 1, presah=1.08, sirka=1.1)
    for y, z, w in ((-1.6, 1.25, 2.4), (1.6, 1.25, 2.4), (0, -1.45, 2.7)): kotel(s, -19.7, y, z, w, 2.2, 1.45)


def K_hrana(r, x):
    """Vzdálenost vnější hrany desky kříže od osy lodi v řezu x."""
    x0, x1, l0, l1 = r[:4]; return l0 + (l1 - l0) * (x - x0) / (x1 - x0)


# ---------- společné díly Impéria ----------

SV, STR, TM, REZ = 0x8A8172, 0x6E675B, 0x47433C, 0x7A3A26
SEDA = [SV, STR, STR, TM, TM, REZ]


def kazematy(s, sloupce, rady, stred, krok, y, m, zadni=True):
    """Kazematy se šachtami ve dvou patrech na obou bocích; rady = výšky pater."""
    hr = 10 if m > 1.1 else 12 if m > 1 else 14
    for k in (-1, 1):
        for i in range(sloupce):
            x = stred + (sloupce - 1) / 2 * krok - i * krok
            for z in rady:
                s.kvadr((x, k * y, z), (krok * .8, .34, 1.45 * m), TRUP, SV, .07 if m < 1.1 else 0); s.kvadr((x, k * (y + .16), z), (krok * .62, .1, 1.05 * m), TMA, 0x0E0D0C)
                s.kvadr((x + krok * .25, k * (y + .24), z), (.4 * m, .12, 1.12 * m), TRUP, TM, .03 if m < 1.1 else 0)
                u = x - .25 * m
                s.valec((u, k * (y + .12), z), (u, k * (y + .28), z), .47 * m, TRUP, TM, hr); s.valec((u, k * (y + .22), z), (u, k * (y + .31), z), .36 * m, TMA, 0x080808, hr)
                if s.blizko:
                    s.valec((u, k * (y + .22), z), (u, k * (y + .38), z), .18 * m, TRUP, 0xA89C86, 8, .05)
                    for a in (-1, 1) if m < 1.1 else (): s.kvadr((x + krok * .25, k * (y + .31), z + a * .3 * m), (.28 * m, .05, .08), TRUP, REZ)
                s.kvadr((u, k * (y + .2), z + .62 * m), (.9 * m, .06, .07), SACHTA, 0xFFFFFF)
                s.bod('sachty-' + lp(k), (u, k * (y + .37), z))
        v = max(rady) - min(rady) + 2.0 * m; zs = (max(rady) + min(rady)) / 2
        for i in range(sloupce + 1): s.kvadr((stred + (sloupce / 2 - i) * krok, k * (y + .02), zs), (.32 * m, .5, v), TRUP, TM, .05)


def paprsky(s, xs, y, z, m):
    for k in (-1, 1):
        for x in xs: s.kvadr((x, k * y, z), (1.4 * m, .9 * m, .7 * m), TRUP, TM, .06); s.valec((x, k * (y + .4 * m), z - .05), (x, k * (y + .85 * m), z - .15), .22 * m, TMA, 0x1A1A1A, 10); s.valec((x, k * (y + .8 * m), z - .14), (x, k * (y + .9 * m), z - .16), .14 * m, UZLY, 0xFFFFFF, 8)


def protirakety(s, mista, m=1.0):
    """mista = (x, y, z), znaménko y určuje bok; počty bývají liché."""
    for x, y, z in mista:
        k = 1 if y > 0 else -1; s.kvadr((x, y, z), (1.15 * m, 1.0 * m, .55 * m), TRUP, STR, .05)
        n = 6 if s.meritko < 2 else 3
        for j in range(n if s.blizko else 0): s.kvadr((x + (-.32 + (j % 3) * .32) * m, y + (-.2 + (j // 3) * .4) * m if n == 6 else y, z + .28 * m), (.22 * m, (.28 if n == 6 else .7) * m, .04), TMA, 0x0A0A0A)
        s.bod('cm-' + lp(k), (x, y + k * .1, z + .35 * m))


def bodova(s, mista, m=1.0):
    for x, y, z in mista:
        k = 1 if y > 0 else -1; s.kvadr((x, y, z + .12 * m), (.7 * m, .7 * m, .34 * m), TRUP, TM, .04); s.valec((x, y, z + .2 * m), (x, y, z + .56 * m), .26 * m, TRUP, STR, 8)
        for j in (-1, 1): s.valec((x + j * .1 * m, y, z + .42 * m), (x + j * .1 * m, y + k * .65 * m, z + .5 * m), .045, TMA, 0x26241F, 6)
        s.bod('pdlc-' + lp(k), (x, y + k * .1, z + .45 * m))


def oba(mista): return [(x, k * y, z) for x, y, z in mista for k in (1, -1)]


def citadela(s, x, z, d, w, patra, y=0.0, ubyva=.2):
    """Stupňovitá hranatá věž; patra = výšky. Vrací výšku střechy."""
    for i, h in enumerate(patra):
        f = 1 - i * ubyva
        s.hranol((x - d * f / 2, x + d * f / 2, w * f, z), (x - d * f / 2, x + d * f / 2 - .25, w * f * .94, z + h), TRUP, SV if i % 2 == 0 else STR, .08, y)
        s.kvadr((x, y, z + h), (d * f * 1.06, w * f * 1.04, .16), TRUP, TM, .03)
        for k in (-1, 1):
            s.okna((x - d * f * .42, y + k * w * f * .488, z + h * .62), (x + d * f * .4, y + k * w * f * .488, z + h * .62), .26, .5, (0, k, 0), .09)
            for j in range(3 if s.blizko else 0): s.kvadr((x + (j - 1) * d * f * .3, y + k * w * f * .5, z + h * .28), (.6, .22, h * .4), TRUP, s.r.choice([STR, TM]), .03)
        s.okna((x + d * f / 2 - .08, y - w * f * .4, z + h * .62), (x + d * f / 2 - .08, y + w * f * .4, z + h * .62), .26, .6, (1, 0, 0), .09)
        z += h
    return z


def mustek(s, x, z, d, w, y=0.0):
    s.kvadr((x, y, z + .3), (d, w, .5), TRUP, STR, .05); s.okna((x + d / 2 + .02, y - w * .46, z + .35), (x + d / 2 + .02, y + w * .46, z + .35), .22, .9, (1, 0, 0), .12)


def komin(s, x, y, z, h, r):
    s.valec((x, y, z - .2), (x, y, z + h), r, TRUP, TM, 12); s.valec((x, y, z + h - .1), (x, y, z + h + .12), r * 1.2, TRUP, REZ, 12); s.valec((x, y, z + h + .1), (x, y, z + h + .14), r * .8, TMA, 0x0A0908, 12)
