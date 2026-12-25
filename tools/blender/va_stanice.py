"""Velká bojová stanice hry Velkoadmirál. Spouští se v Blenderu (i přes MCP):
    exec(open(r'...va_stanice.py').read())
Staví ve vlastní scéně „Velkoadmiral“, zapíše stanice-zdroj-{0,1}.bin (pak tools/stanice.mjs)
a vyrenderuje kontrolní náhled. Osy: Z nahoru, doky na ±X, reaktory na ±Y.
"""
import bpy, bmesh, math, random, json, struct, os
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree

VEN = globals().get('VEN', r'D:\Data\velkoadmiral')
os.makedirs(VEN, exist_ok=True)

TRUP, TMA, OKNA, SVETLA, POHON, UZLY, JADRO, PRUH = range(8)
# barva lineárně, svit
BARVY = {TRUP: ((.23, .235, .245), 0), TMA: ((.055, .06, .07), 0), OKNA: ((1, .76, .42), .6), SVETLA: ((1, .1, .05), .7),
         POHON: ((1, .55, .16), 1), UZLY: ((.35, .85, 1), .4), JADRO: ((.45, 1, .92), 1), PRUH: ((.42, .3, .12), 0)}


class Stavba:
    def __init__(s, blizko):
        s.blizko = blizko; s.sekce = {}; s.cil = None; s.r = random.Random(7)

    def do(s, jmeno):
        s.cil = s.sekce.setdefault(jmeno, [])

    def plocha(s, body, mat, ton=1.0):
        s.cil.append(([Vector(b) for b in body], mat, ton))

    def teleso(s, spodek, vrsek, mat, ton=None, vika=True):
        """Komolý hranol ze dvou stejně dlouhých obvodů (proti směru hodin shora)."""
        ton = ton or s.r.uniform(.86, 1.14)
        n = len(spodek)
        for i in range(n):
            j = (i + 1) % n
            s.plocha([spodek[i], spodek[j], vrsek[j], vrsek[i]], mat, ton)
        if vika:
            s.plocha(list(reversed(spodek)), mat, ton * .85); s.plocha(vrsek, mat, ton * 1.06)

    def hranol(s, stred, n, r0, r1, v, mat, uhel=0.0, ton=None, sy=1.0, zkos=True):
        """n-boký hranol se svislou osou; se zkosenými hranami, když je dost velký."""
        x, y, z = stred
        if not s.blizko and n > 8: n = 6 if n < 12 else 8
        def obvod(r, zz):
            return [(x + r * math.cos(uhel + (i + .5) * math.tau / n), y + sy * r * math.sin(uhel + (i + .5) * math.tau / n), zz) for i in range(n)]
        k = min(v * .22, min(r0, r1) * .12)
        if s.blizko and zkos and k > .0025:
            ton = ton or s.r.uniform(.86, 1.14)
            s.teleso(obvod(r0 - k, z - v / 2), obvod(r0, z - v / 2 + k), mat, ton, False)
            s.teleso(obvod(r0, z - v / 2 + k), obvod(r1, z + v / 2 - k), mat, ton, False)
            s.teleso(obvod(r1, z + v / 2 - k), obvod(r1 - k, z + v / 2), mat, ton, False)
            s.plocha(list(reversed(obvod(r0 - k, z - v / 2))), mat, ton * .85); s.plocha(obvod(r1 - k, z + v / 2), mat, ton * 1.06)
        else:
            s.teleso(obvod(r0, z - v / 2), obvod(r1, z + v / 2), mat, ton)

    def kvadr(s, stred, roz, mat, uhel=0.0, ton=None, zuzeni=1.0, zkos=True):
        """Kvádr otočený kolem svislé osy; X = ven od středu."""
        M = Matrix.Rotation(uhel, 3, 'Z'); c = Vector(stred); a, b, h = roz[0] / 2, roz[1] / 2, roz[2] / 2
        def obvod(f, z, k=0.0):
            return [c + M @ Vector((sx * (a * f - k), sy * (b * f - k), z)) for sx, sy in ((1, -1), (1, 1), (-1, 1), (-1, -1))]
        k = min(roz) * .14
        if s.blizko and zkos and k > .0025:
            ton = ton or s.r.uniform(.86, 1.14)
            s.teleso(obvod(1, -h, k), obvod(1, -h + k), mat, ton, False)
            s.teleso(obvod(1, -h + k), obvod(zuzeni, h - k), mat, ton, False)
            s.teleso(obvod(zuzeni, h - k), obvod(zuzeni, h, k), mat, ton, False)
            s.plocha(list(reversed(obvod(1, -h, k))), mat, ton * .85); s.plocha(obvod(zuzeni, h, k), mat, ton * 1.06)
        else:
            s.teleso(obvod(1, -h), obvod(zuzeni, h), mat, ton)

    def nosnik(s, a, b, t, mat, t1=None):
        a, b = Vector(a), Vector(b); d = (b - a).normalized()
        u = d.orthogonal().normalized() if abs(d.z) > .95 else d.cross(Vector((0, 0, 1))).normalized()
        w = d.cross(u).normalized(); t1 = t1 or t
        def obvod(p, t): return [p + (u * x + w * y) * t / 2 for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        o0, o1 = obvod(a, t), obvod(b, t1)
        if (o0[1] - o0[0]).cross(o0[3] - o0[0]).dot(d) < 0: o0.reverse(); o1.reverse()
        s.teleso(o0, o1, mat)

    def drobnosti(s, stred, roz, pocet, uhel=0.0, dolu=False, vyska=.012):
        """Nástavby rozházené po vodorovné ploše."""
        if not s.blizko: return
        M = Matrix.Rotation(uhel, 3, 'Z'); c = Vector(stred)
        for _ in range(int(pocet * 2.2)):
            h = s.r.uniform(.25, 1) * vyska; a, b = s.r.uniform(.006, .022), s.r.uniform(.004, .014)
            p = c + M @ Vector((s.r.uniform(-.5, .5) * (roz[0] - a), s.r.uniform(-.5, .5) * (roz[1] - b), (-h / 2 if dolu else h / 2)))
            s.kvadr(p, (a, b, h), TMA if s.r.random() < .3 else TRUP, uhel + (math.pi / 2 if s.r.random() < .3 else 0), zkos=False)

    def okenka(s, stred, smer, sirka, radky, sloupce, roztec=.011, velikost=(.0055, .0035), hustota=.6, mat=OKNA):
        """Mřížka oken na svislé stěně se středem `stred` a vnější normálou `smer`."""
        n = Vector(smer).normalized(); u = Vector((0, 0, 1)).cross(n).normalized(); v = n.cross(u)
        if not s.blizko: sloupce = max(1, sloupce // 4); radky = 1; velikost = (velikost[0] * 3.0, velikost[1] * 1.8)
        for r in range(radky):
            for i in range(sloupce):
                if s.r.random() > hustota: continue
                p = Vector(stred) + n * .0012 + u * ((i + .5) / sloupce - .5) * sirka + v * (r - (radky - 1) / 2) * roztec
                a, b = u * velikost[0] / 2, v * velikost[1] / 2
                s.plocha([p - a - b, p + a - b, p + a + b, p - a + b], mat)

    def okna_hranolu(s, stred, n, r, radky, sloupce, uhel=0.0, hustota=.55, **kw):
        x, y, z = stred; ap = r * math.cos(math.pi / n); hrana = 2 * r * math.sin(math.pi / n)
        for i in range(n):
            a = uhel + (i + 1) * math.tau / n
            s.okenka((x + ap * math.cos(a), y + ap * math.sin(a), z), (math.cos(a), math.sin(a), 0), hrana * .8, radky, sloupce, hustota=hustota, **kw)


def pol(r, a, z=0.0):
    return Vector((r * math.cos(a), r * math.sin(a), z))


def postav(blizko):
    s = Stavba(blizko); R = math.radians

    # ------------------------------------------------------------ jádro: svítící sloup mezi dvěma límci
    s.do('jadro')
    s.hranol((0, 0, 0), 8, .066, .066, .15, JADRO, zkos=False)
    for z in (-.042, 0, .042):
        s.hranol((0, 0, z), 8, .078, .078, .012, TMA)

    # ------------------------------------------------------------ základ: límce, věž, kýl, ramena, věnec
    s.do('zaklad')
    for zn in (1, -1):
        s.hranol((0, 0, zn * .092), 6, .150 if zn > 0 else .128, .150 if zn > 0 else .128, .036, TRUP)
        s.hranol((0, 0, zn * .122), 6, .120 if zn > 0 else .062, .062 if zn > 0 else .100, .026, TRUP)
        s.okna_hranolu((0, 0, zn * .092), 6, .150 if zn > 0 else .128, 2, 9)
    for i in range(6):                                                     # vnější žebra kolem jádra
        a = R(60 * i + 30)
        s.nosnik(pol(.118, a, -.09), pol(.142, a, 0), .022, TRUP, .018); s.nosnik(pol(.142, a, 0), pol(.118, a, .09), .018, TRUP, .022)
        s.kvadr(pol(.146, a, 0), (.022, .026, .040), TMA, a)
        s.okenka(pol(.158, a, 0), pol(1, a), .018, 3, 2, hustota=.8)
    # velitelská věž nahoru
    vez = [(.150, .058, .048, .050), (.195, .040, .034, .045), (.232, .072, .060, .030), (.262, .046, .030, .032), (.325, .022, .018, .095), (.385, .030, .020, .024)]
    for z, r0, r1, v in vez:
        s.hranol((0, 0, z), 8, r0, r1, v, TRUP)
    s.okna_hranolu((0, 0, .150), 8, .054, 3, 4); s.okna_hranolu((0, 0, .232), 8, .068, 2, 6, hustota=.8); s.okna_hranolu((0, 0, .195), 8, .037, 3, 2)
    for x, y, v, t in [(0, 0, .12, .007), (.018, .008, .07, .004), (-.014, -.014, .055, .004), (-.008, .02, .085, .003)]:
        s.nosnik((x, y, .39), (x, y, .39 + v), t, TMA)
        s.kvadr((x, y, .39 + v), (.007, .007, .007), SVETLA, zkos=False)
    for z, d in ((.412, .06), (.445, .038)):
        s.nosnik((-d / 2, 0, z), (d / 2, 0, z), .003, TMA)
    # spodní kýl: stupňovité dříky a tři břity
    kyl = [(-.158, .044, .062, .050), (-.205, .056, .056, .045), (-.250, .030, .040, .050), (-.315, .018, .028, .080), (-.375, .032, .026, .040), (-.420, .006, .022, .050)]
    for z, r0, r1, v in kyl:
        s.hranol((0, 0, z), 6, r0, r1, v, TRUP, R(30))
    s.okna_hranolu((0, 0, -.205), 6, .056, 3, 4, R(30))
    s.hranol((0, 0, -.229), 6, .060, .060, .006, UZLY, R(30), zkos=False)
    s.hranol((0, 0, -.398), 6, .030, .030, .006, UZLY, R(30), zkos=False)
    for i in range(3):
        a = R(120 * i)
        obv = lambda t: [pol(.02, a, -.17) + t, pol(.105, a, -.20) + t, pol(.055, a, -.30) + t, pol(.012, a, -.39) + t]
        t = pol(.005, a + math.pi / 2)
        o0, o1 = obv(-t), obv(t)
        s.teleso(o0, o1, TRUP)
        s.kvadr(pol(.107, a, -.20), (.008, .014, .014), SVETLA, a, zkos=False)
    # ramena k dokům (masivní), k bateriím (příhradová) a k reaktorům (šikmá)
    for a in (R(0), R(180)):
        for zz in (.082, -.082):
            s.nosnik(pol(.12, a, zz), pol(.345, a, zz * .45), .038, TRUP, .030)
        for k in range(4):
            r0, r1 = .14 + k * .05, .19 + k * .05
            s.nosnik(pol(r0, a, .07 - k * .008), pol(r1, a, -.07 + k * .008), .012, TMA)
        s.kvadr(pol(.235, a, 0), (.075, .05, .030), TRUP, a); s.okenka(pol(.235, a, 0) + pol(.0252, a + R(90)), pol(1, a + R(90)), .066, 2, 6)
        s.okenka(pol(.235, a, 0) + pol(.0252, a - R(90)), pol(1, a - R(90)), .066, 2, 6)
    for k in range(4):
        a = R(45 + 90 * k); b = pol(1, a + R(90)) * .022
        for zn in (-1, 1):
            s.nosnik(pol(.12, a, .075) + b * zn, pol(.375, a, .016) + b * zn, .013, TRUP)
            s.nosnik(pol(.11, a, -.075) + b * zn, pol(.375, a, -.016) + b * zn, .013, TRUP)
        n = 5 if s.blizko else 2
        for i in range(n):
            t0, t1 = i / n, (i + 1) / n
            h = lambda t: .075 + (.016 - .075) * t
            r = lambda t: .12 + .255 * t
            s.nosnik(pol(r(t0), a, h(t0)), pol(r(t1), a, -h(t1)), .007, TMA)
            s.nosnik(pol(r(t1), a, -h(t1)) + b, pol(r(t1), a, -h(t1)) - b, .007, TMA)
    for a in (R(90), R(270)):
        s.nosnik(pol(.10, a, -.08), pol(.245, a, -.098), .042, TRUP, .034)
        s.nosnik(pol(.07, a, -.24), pol(.245, a, -.245), .020, TMA)
    # věnec: osm pevných úseků mezi doky a bateriemi, u reaktorů lomený ven
    uzly = [(0, .395), (45, .40), (90, .372), (135, .40), (180, .395), (225, .40), (270, .372), (315, .40)]
    for i in range(8):
        a0, r0 = uzly[i]; a1, r1 = uzly[(i + 1) % 8]
        p0, p1 = pol(r0, R(a0)), pol(r1, R(a1)); d = (p1 - p0)
        q0, q1 = p0 + d * .16, p1 - d * .16
        s.nosnik(q0, q1, .040, TRUP)
        m = (q0 + q1) / 2; u = math.atan2(d.y, d.x)
        s.kvadr(m + Vector((0, 0, .022)), (d.length * .34, .046, .016), TRUP, u)
        s.kvadr(m + Vector((0, 0, -.024)), (d.length * .22, .030, .018), TMA, u)
        s.drobnosti(m + Vector((0, 0, .030)), (d.length * .3, .036), 9, u)
        ven = Vector((m.x, m.y, 0)).normalized()
        s.okenka(m + ven * .0245 + Vector((0, 0, .022)), ven, d.length * .3, 1, 9, velikost=(.006, .004))
        s.kvadr(m + Vector((0, 0, .036)), (.008, .008, .006), SVETLA, u, zkos=False)
    for a in (R(90), R(270)):
        s.kvadr(pol(.372, a), (.060, .085, .062), TRUP, a, zuzeni=.75)
        s.okenka(pol(.4025, a), pol(1, a), .065, 3, 8)
        s.nosnik(pol(.24, a, -.095), pol(.36, a, -.02), .024, TRUP)
    s.drobnosti((0, 0, .110), (.20, .18), 40, dolu=False)
    s.drobnosti((0, 0, -.110), (.17, .16), 24, dolu=True)

    if blizko:
        r = s.r
        for i in range(8):                                              # pancéřové pláty, potrubí a světla na věnci
            a0, r0 = uzly[i]; a1, r1 = uzly[(i + 1) % 8]
            p0, p1 = pol(r0, R(a0)), pol(r1, R(a1)); d = p1 - p0; u = math.atan2(d.y, d.x)
            ven = Vector((d.y, -d.x, 0)).normalized()
            for k in range(6):
                q = p0 + d * (.22 + k * .112)
                for strana in (1, -1):
                    s.kvadr(q + ven * .0215 * strana + Vector((0, 0, r.uniform(-.008, .008))), (.019, .005, r.uniform(.016, .030)), TRUP, u, zkos=False)
                if k % 2 == 0: s.kvadr(q + ven * .020 + Vector((0, 0, .0215)), (.004, .004, .004), UZLY, u, zkos=False)
            for o in (-.012, .012):
                s.nosnik(p0 + d * .18 + ven * o + Vector((0, 0, -.035)), p0 + d * .82 + ven * o + Vector((0, 0, -.035)), .0055, TMA)
        for a in (R(0), R(180)):                                        # potrubí po hlavních ramenech
            for o in (-.012, 0, .012):
                v = pol(o, a + R(90))
                s.nosnik(pol(.13, a, .103) + v, pol(.345, a, .058) + v, .0045, PRUH if o == 0 else TMA)
        for i in range(30):                                             # lesík antén a čidel na límcích
            a, q = r.uniform(0, math.tau), r.uniform(.075, .105)
            zn = 1 if i < 20 else -1
            z0 = zn * (.128 if zn > 0 else .110); v = r.uniform(.012, .034)
            s.nosnik(pol(q, a, z0), pol(q, a, z0 + zn * v), .0028, TMA)
            if i % 5 == 0: s.kvadr(pol(q, a, z0 + zn * v), (.0045, .0045, .0045), SVETLA, zkos=False)
        for z, rr in ((.172, .052), (.214, .044), (.280, .030), (.340, .022)):   # ochozy věže
            s.hranol((0, 0, z), 8, rr, rr, .004, TMA, zkos=False)
        for zz, rr, n in ((-.180, .060, 6), (-.275, .042, 6), (-.345, .034, 6)):
            s.hranol((0, 0, zz), n, rr, rr, .007, TMA, R(30), zkos=False)
        s.okna_hranolu((0, 0, -.315), 6, .024, 6, 2, R(30))

    # ------------------------------------------------------------ štít: koruna šesti lamel nad límcem
    s.do('stit')
    s.hranol((0, 0, .292), 12, .056, .056, .020, TMA)
    s.hranol((0, 0, .304), 12, .062, .062, .006, UZLY, zkos=False)
    for i in range(6):
        a = R(60 * i + 0)
        def list_(dz, f=1.0):
            return [pol(.058, a - R(20), .288 + dz), pol(.215 * f, a - R(17), .268 + dz), pol(.262 * f, a, .262 + dz), pol(.215 * f, a + R(17), .268 + dz), pol(.058, a + R(20), .288 + dz)]
        s.teleso(list_(0), list_(.016, .98), TRUP)
        s.nosnik(pol(.07, a, .308), pol(.20, a, .290), .014, TRUP, .008)
        s.nosnik(pol(.19, a - R(12), .2865), pol(.235, a, .2835), .005, UZLY); s.nosnik(pol(.19, a + R(12), .2865), pol(.235, a, .2835), .005, UZLY)
        s.nosnik(pol(.252, a, .262), pol(.262, a, .345), .012, TRUP, .005)
        s.hranol(pol(.262, a, .350), 6, .010, .006, .014, UZLY, zkos=False)
        s.nosnik(pol(.19, a, .268), pol(.060, a, .210), .009, TMA)
        s.drobnosti(pol(.125, a, .304), (.07, .05), 5, a, vyska=.008)
        if blizko:
            for d in (-1, 1):
                s.nosnik(pol(.075, a + d * R(14), .3055), pol(.20, a + d * R(12), .2865), .0045, TMA)
            for q in (.11, .145, .18):
                s.kvadr(pol(q, a, .3175 - (q - .07) * .135), (.006, .022, .006), TMA, a, zkos=False)

    # ------------------------------------------------------------ doky: otevřené hangáry na ±X
    for j, a in enumerate((R(0), R(180))):
        s.do('dok-%d' % (j + 1))
        M = Matrix.Rotation(a, 3, 'Z')
        def box(x, y, z, sx, sy, sz, mat, **kw): s.kvadr(M @ Vector((x, y, z)), (sx, sy, sz), mat, a, **kw)
        box(.425, 0, -.047, .135, .235, .022, TRUP); box(.420, 0, .047, .125, .235, .022, TRUP)
        box(.367, 0, 0, .022, .235, .075, TRUP)
        if blizko:
            for y in (-.095, -.057, -.019, .019, .057, .095):
                box(.4885, y, .047, .006, .012, .006, SVETLA if abs(y) > .09 else UZLY, zkos=False)
                box(.4985, y, -.047, .006, .012, .005, UZLY, zkos=False)
                box(.425, y, -.0805, .055, .022, .006, TRUP, zkos=False)
            for x in (.39, .42, .45):
                for y in (-.085, .085):
                    box(x, y, .0605, .022, .045, .005, TRUP, zkos=False)
        for y in (-.112, -.038, .038, .112):
            box(.428, y, 0, .108, .013, .076, TRUP)
        for y in (-.075, 0, .075):                                       # vnitřek hangáru
            box(.3805, y, 0, .003, .055, .050, TMA, zkos=False)
            box(.400, y, .0345, .006, .050, .002, OKNA, zkos=False); box(.445, y, .0345, .006, .050, .002, OKNA, zkos=False)
            box(.381, y, .016, .002, .044, .006, OKNA, zkos=False)
            box(.462, y, -.0352, .048, .004, .002, UZLY, zkos=False)
            if s.blizko:
                box(.405, y - .012, -.030, .026, .012, .010, TMA); box(.430, y + .016, -.031, .014, .010, .008, PRUH)
        box(.4935, 0, -.047, .004, .225, .007, PRUH, zkos=False); box(.4835, 0, .047, .004, .225, .007, PRUH, zkos=False)
        box(.405, 0, .068, .075, .15, .022, TRUP, zuzeni=.82)
        box(.398, .04, .092, .035, .045, .028, TRUP); s.okenka(M @ Vector((.4158, .04, .094)), M @ Vector((1, 0, 0)), .038, 2, 5, hustota=.85)
        box(.405, 0, -.068, .08, .18, .020, TMA, zuzeni=1.0)
        for y in (-.09, .09):
            s.nosnik(M @ Vector((.41, y, .075)), M @ Vector((.475, y, .098)), .008, TMA)
            box(.477, y, .098, .010, .010, .008, SVETLA, zkos=False)
        for y in (-.1185, .1185):
            s.okenka(M @ Vector((.425, y * 1.0, .046)), M @ Vector((0, y, 0)), .10, 1, 10)
            box(.425, y, 0, .060, .006, .030, PRUH, zkos=False)
        s.drobnosti(M @ Vector((.42, -.055, .058)), (.09, .09), 22, a)

    # ------------------------------------------------------------ baterie: věže nahoře i dole
    for k in range(4):
        a = R(45 + 90 * k); s.do('baterie-%d' % (k + 1))
        c = pol(.41, a)
        s.hranol(c, 6, .062, .062, .050, TRUP, a)
        s.okna_hranolu(c, 6, .062, 1, 5, a, hustota=.5)
        def dzialo(p, zn, mer):
            s.hranol(p, 8, .032 * mer, .027 * mer, .016 * mer, TMA, a)
            q = p + Vector((0, 0, zn * .018 * mer))
            s.kvadr(q, (.046 * mer, .040 * mer, .022 * mer), TRUP, a, zuzeni=.8 if zn > 0 else 1.2)
            for y in (-.010, .010):
                o = pol(y * mer, a + R(90))
                s.nosnik(q + o + pol(.018 * mer, a), q + o + pol(.082 * mer, a, zn * .012 * mer), .0085 * mer, TMA, .0065 * mer)
                s.kvadr(q + o + pol(.082 * mer, a, zn * .012 * mer), (.006, .009 * mer, .009 * mer), UZLY, a, zkos=False)
        dzialo(c + Vector((0, 0, .034)), 1, 1.15)
        dzialo(c + Vector((0, 0, -.033)), -1, .9)
        for d in (-1, 1):
            dzialo(c + pol(.052, a + R(90 * d)) + Vector((0, 0, .004)), 1, .58)
            s.kvadr(c + pol(.047, a + R(90 * d)) + Vector((0, 0, -.006)), (.034, .042, .020), TRUP, a)
        s.drobnosti(c + Vector((0, 0, .025)) - pol(.03, a), (.035, .06), 8, a)

    # ------------------------------------------------------------ reaktory: žhavé bubny zavěšené dole na ±Y
    for j, a in enumerate((R(90), R(270))):
        s.do('reaktor-%d' % (j + 1))
        c = pol(.248, a, -.17)
        s.hranol(c, 10, .062, .062, .115, TRUP)
        for dz in (-.030, 0, .030):
            s.hranol(c + Vector((0, 0, dz)), 10, .0655, .0655, .011, POHON, zkos=False)
        s.hranol(c + Vector((0, 0, .074)), 10, .070, .044, .032, TRUP); s.hranol(c + Vector((0, 0, .096)), 10, .030, .022, .016, TMA)
        s.hranol(c + Vector((0, 0, -.076)), 10, .040, .070, .036, TRUP)
        s.hranol(c + Vector((0, 0, -.108)), 10, .044, .032, .030, TMA)
        s.hranol(c + Vector((0, 0, -.1245)), 10, .034, .034, .004, POHON, zkos=False)
        for i in range(6):                                               # chladicí žebra
            u = a + R(60 * i + 30)
            s.kvadr(c + pol(.074, u), (.030, .008, .092), TRUP, u, zuzeni=.6)
            s.kvadr(c + pol(.0895, u), (.004, .009, .050), POHON, u, zkos=False)
    return s


def sestav(s, blizko):
    """Trojúhelníky po sekcích se stíny v záhybech (vlastní paprsky) a mírně nerovným nátěrem."""
    vsechny = []
    for sek in s.sekce.values():
        for body, mat, ton in sek:
            vsechny.append(body)
    verts, polys = [], []
    for body in vsechny:
        z = len(verts); verts += body; polys.append(list(range(z, z + len(body))))
    bvh = BVHTree.FromPolygons(verts, polys)
    r = random.Random(3); smery = []
    N = 28
    for i in range(N):                      # polokoule s kosinovou hustotou
        u, v = (i + .5) / N, (i * .61803398875) % 1
        smery.append(Vector((math.sqrt(u) * math.cos(v * math.tau), math.sqrt(u) * math.sin(v * math.tau), math.sqrt(1 - u))))
    pamet = {}

    def stin(p, n):
        k = (round(p.x, 4), round(p.y, 4), round(p.z, 4), round(n.x, 1), round(n.y, 1), round(n.z, 1))
        if k not in pamet:
            t = n.orthogonal().normalized(); b = n.cross(t); o = p + n * .0015; z = 0.0
            for d in smery:
                w = t * d.x + b * d.y + n * d.z
                hit = bvh.ray_cast(o, w, .09)
                if hit[0] is not None: z += 1 - hit[3] / .09 * .5
            pamet[k] = max(0.0, 1 - z / N)
        return pamet[k]

    ven = {}
    for jmeno, sek in s.sekce.items():
        data = []
        for body, mat, ton in sek:
            barva, svit = BARVY[mat]
            n = Vector((0, 0, 0))
            for i in range(len(body)):
                a, b = body[i], body[(i + 1) % len(body)]
                n += Vector(((a.y - b.y) * (a.z + b.z), (a.z - b.z) * (a.x + b.x), (a.x - b.x) * (a.y + b.y)))
            if n.length < 1e-12: continue
            n.normalize()
            stred = sum(body, Vector()) / len(body)
            barvy = []
            for p in body:
                if svit: c = barva
                else:
                    q = p.lerp(stred, .08)
                    f = .18 + .82 * stin(q, n) ** 1.3
                    f *= ton * (1 + .13 * noise.fractal(p * 34, 1.0, 2.0, 3))
                    c = tuple(min(1, x * f) for x in barva)
                barvy.append((c[0], c[1], c[2], svit))
            for i in range(1, len(body) - 1):
                for k in (0, i, i + 1):
                    p = body[k]
                    data.extend((p.x, p.z, -p.y, n.x, n.z, -n.y) + barvy[k])
        ven[jmeno] = data
    return ven


def zapis(ven, cesta):
    hlava = []; blob = bytearray()
    for jmeno, data in ven.items():
        hlava.append([jmeno, len(data) // 10]); blob += struct.pack('<%df' % len(data), *data)
    h = json.dumps(hlava).encode()
    with open(cesta, 'wb') as f:
        f.write(struct.pack('<I', len(h)) + h + blob)


def scena():
    sc = bpy.data.scenes.get('Velkoadmiral')
    if sc is None:
        sc = bpy.data.scenes.new('Velkoadmiral')
    return sc


def uklid(sc, predpona):
    """Maže jen vlastní objekty (podle předpony) ze scény Velkoadmiral."""
    for o in [o for o in sc.collection.objects if o.name.startswith(predpona)]:
        data = o.data; bpy.data.objects.remove(o)
        if data is not None and data.users == 0:
            bpy.data.batch_remove([data])


def do_sceny(ven, predpona='va-st-'):
    sc = scena(); uklid(sc, predpona)
    mat = bpy.data.materials.get('va-barva')
    if mat is None:
        mat = bpy.data.materials.new('va-barva'); mat.use_nodes = True
        nt = mat.node_tree; nt.nodes.clear()
        at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'col'
        bs = nt.nodes.new('ShaderNodeBsdfPrincipled'); bs.inputs['Roughness'].default_value = .55; bs.inputs['Metallic'].default_value = .3
        out = nt.nodes.new('ShaderNodeOutputMaterial')
        nt.links.new(at.outputs['Color'], bs.inputs['Base Color']); nt.links.new(at.outputs['Color'], bs.inputs['Emission Color'])
        m = nt.nodes.new('ShaderNodeMath'); m.operation = 'MULTIPLY'; m.inputs[1].default_value = 3.0
        nt.links.new(at.outputs['Alpha'], m.inputs[0]); nt.links.new(m.outputs[0], bs.inputs['Emission Strength'])
        nt.links.new(bs.outputs[0], out.inputs[0])
    for jmeno, data in ven.items():
        n = len(data) // 10
        me = bpy.data.meshes.new(predpona + jmeno)
        me.from_pydata([(data[i * 10], -data[i * 10 + 2], data[i * 10 + 1]) for i in range(n)], [], [(i, i + 1, i + 2) for i in range(0, n, 3)])
        ca = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
        ca.data.foreach_set('color', [x for i in range(n) for x in data[i * 10 + 6:i * 10 + 10]])
        me.materials.append(mat)
        sc.collection.objects.link(bpy.data.objects.new(predpona + jmeno, me))
    return sc


def nahled(sc, soubor, az, el, vzd=2.35, sirka=900, vyska=700, vzorky=32):
    uklid(sc, 'va-kam'); uklid(sc, 'va-slunce')
    w = bpy.data.worlds.get('va-nahled') or bpy.data.worlds.new('va-nahled')
    w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.012, .018, .03, 1); bg.inputs[1].default_value = 1
    sc.world = w
    kam = bpy.data.cameras.new('va-kam'); kam.lens = 75; ko = bpy.data.objects.new('va-kam', kam); sc.collection.objects.link(ko)
    a, e = math.radians(az), math.radians(el)
    p = Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e))) * vzd
    ko.location = p; ko.rotation_euler = (-p).to_track_quat('-Z', 'Y').to_euler(); sc.camera = ko
    for i, (smer, barva, sila) in enumerate([((.5, -.6, .7), (1, .93, .84), 3.6), ((-.8, .3, -.1), (.35, .55, 1), 1.6), ((-.2, .8, .5), (.7, .8, 1), 1.0)]):
        l = bpy.data.lights.new('va-slunce%d' % i, 'SUN'); l.energy = sila; l.color = barva
        o = bpy.data.objects.new('va-slunce%d' % i, l); sc.collection.objects.link(o); o.rotation_euler = Vector(smer).to_track_quat('Z', 'Y').to_euler()
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'GPU'; sc.cycles.samples = vzorky; sc.cycles.use_denoising = True
    sc.render.resolution_x = sirka; sc.render.resolution_y = vyska; sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 90
    sc.render.film_transparent = False
    sc.view_settings.view_transform = 'Standard'
    sc.render.filepath = os.path.join(VEN, soubor)
    bpy.ops.render.render(write_still=True, scene=sc.name)


info = {}
for blizko, lod in ((False, 1), (True, 0)):
    st = postav(blizko); ven = sestav(st, blizko)
    zapis(ven, os.path.join(VEN, 'stanice-zdroj-%d.bin' % lod))
    info[lod] = {k: len(v) // 30 for k, v in ven.items()}
    info['celkem%d' % lod] = sum(info[lod].values())
sc = do_sceny(ven)
nahled(sc, 'nahled-a.jpg', -55, 28, vzd=2.6)
nahled(sc, 'nahled-b.jpg', -25, 52, vzd=2.6)
result = info
