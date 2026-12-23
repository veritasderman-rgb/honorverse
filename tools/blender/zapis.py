"""Sloučení dílů, pečení stínů do barev vrcholů a zápis glb."""
import json, math, os, struct
import bpy, bmesh
from mathutils import noise
from stavebnice import SVITI, TRUP, UV_KROK, lin


def slouci(s, jmeno):
    """Spojí díly do jednoho meshe; vrátí objekt a tabulku materiálů a barev."""
    slev = bmesh.new(); lv = slev.faces.layers.int.new('dil'); meta = []
    for i, (bm, mat, barva, zkos, deleni) in enumerate(s.dily):
        roz = [max(v.co[k] for v in bm.verts) - min(v.co[k] for v in bm.verts) for k in range(3)]
        if not s.blizko and mat not in SVITI and (max(roz) < s.meritko or sorted(roz)[1] < .13 * s.meritko):
            meta.append((mat, barva)); bm.free(); continue        # na dálku by to byl půlpixel
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if zkos > .015:
            hr = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > .6]
            bmesh.ops.bevel(bm, geom=hr, offset=zkos, segments=1, profile=.5, affect='EDGES', clamp_overlap=True)
        if deleni and mat == TRUP:                # velké plochy rozdělit, ať se na nich udrží stín
            for _ in range(3):
                dl = [e for e in bm.edges if e.calc_length() > (1.9 if s.blizko else 5.5) * s.meritko]
                if not dl: break
                bmesh.ops.subdivide_edges(bm, edges=dl, cuts=1, use_grid_fill=True)
        me = bpy.data.meshes.new('d'); bm.to_mesh(me); bm.free()
        pred = len(slev.faces); slev.from_mesh(me); slev.faces.ensure_lookup_table()
        for f in slev.faces[pred:]: f[lv] = i; f.smooth = True
        bpy.data.meshes.remove(me); meta.append((mat, barva))
    for e in slev.edges:
        if len(e.link_faces) != 2 or e.calc_face_angle(0) > math.radians(32): e.smooth = False
    bmesh.ops.triangulate(slev, faces=slev.faces)
    me = bpy.data.meshes.new(jmeno); slev.to_mesh(me); slev.free()
    ob = bpy.data.objects.new(jmeno, me); bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    return ob, meta


def zastin(ob, vzdalenost, vzorky):
    me = ob.data; ca = me.color_attributes.new('ao', 'FLOAT_COLOR', 'CORNER'); me.color_attributes.active_color = ca
    me.materials.append(bpy.data.materials.new('m'))
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = vzorky
    w = bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = vzdalenost
    sc.render.bake.target = 'VERTEX_COLORS'; bpy.ops.object.bake(type='AO')
    ao = [0.0] * (len(me.loops) * 4); me.color_attributes['ao'].data.foreach_get('color', ao)
    return ao[::4]


def uloz_glb(cesta, jmeno, ob, meta, ao, body):
    me = ob.data; dil = me.attributes['dil'].data; skup = {}
    mez = max(abs(c) for v in me.vertices for c in v.co)
    for p in me.polygons:
        mat, barva = meta[dil[p.index].value]; vrch, mapa, idx = skup.setdefault(mat, ([], {}, []))
        zaklad = lin(barva); n = p.normal; o = max(range(3), key=lambda i: abs(n[i]))
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co; cn = me.corner_normals[li].vector; c = zaklad
            if mat not in SVITI:
                st = .16 + .84 * max(0, min(1, ao[li])) ** 1.25
                st *= 1 + .16 * noise.fractal(co * .55, 1.0, 2.0, 3)      # nerovnoměrný nátěr
                c = [max(0, min(1, x * st)) for x in zaklad]
            # UV krychlovou projekcí: podélný směr je vždy U, ať desky běží podél lodi
            u, v = ((co.y, co.z), (co.x, co.z), (co.x, co.y))[o]
            t = (*(int(round(q / mez * 32767)) for q in (co.x, co.z, -co.y)),
                 *(int(round(max(-1, min(1, q)) * 127)) for q in (cn.x, cn.z, -cn.y)),
                 *(int(round(255 * q)) for q in c), int(round(u * UV_KROK)), int(round(v * UV_KROK)))
            j = mapa.get(t)
            if j is None: j = mapa[t] = len(vrch); vrch.append(t)
            idx.append(j)
    bin_ = bytearray(); pohledy = []; pristupy = []; prim = []; troj = nv = 0
    def pohled(data, cil, krok=None):
        while len(bin_) % 4: bin_.append(0)
        v = dict(buffer=0, byteOffset=len(bin_), byteLength=len(data), target=cil)
        if krok: v['byteStride'] = krok
        bin_.extend(data); pohledy.append(v); return len(pohledy) - 1
    materialy = sorted(skup)
    for m in materialy:
        vrch, _, idx = skup[m]
        # prokládaný vrchol 20 B: poloha 3×i16 +2, normála 3×i8 +1, barva 4×u8, UV 2×i16
        pv = pohled(b''.join(struct.pack('<3hh3bb4B2h', *v[:3], 0, *v[3:6], 0, *v[6:9], 255, *v[9:]) for v in vrch), 34962, 20)
        velky = len(vrch) > 65535; pi = pohled(struct.pack('<%d%s' % (len(idx), 'I' if velky else 'H'), *idx), 34963)
        z = len(pristupy); mn = [min(v[i] for v in vrch) / 32767 for i in range(3)]; mx = [max(v[i] for v in vrch) / 32767 for i in range(3)]
        pristupy.extend([dict(bufferView=pv, byteOffset=0, componentType=5122, normalized=True, count=len(vrch), type='VEC3', min=mn, max=mx),
                         dict(bufferView=pv, byteOffset=8, componentType=5120, normalized=True, count=len(vrch), type='VEC3'),
                         dict(bufferView=pv, byteOffset=12, componentType=5121, normalized=True, count=len(vrch), type='VEC4'),
                         dict(bufferView=pv, byteOffset=16, componentType=5122, count=len(vrch), type='VEC2'),
                         dict(bufferView=pi, componentType=5125 if velky else 5123, count=len(idx), type='SCALAR')])
        prim.append(dict(attributes=dict(POSITION=z, NORMAL=z + 1, COLOR_0=z + 2, TEXCOORD_0=z + 3), indices=z + 4, material=len(prim)))
        troj += len(idx) // 3; nv += len(vrch)
    g = dict(asset=dict(version='2.0', generator='tools/blender/lode.py'), scene=0, scenes=[dict(nodes=[0])],
             extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization'],
             nodes=[dict(name=jmeno, mesh=0, scale=[mez] * 3, extras=body)], meshes=[dict(name=jmeno, primitives=prim)],
             materials=[dict(name=m) for m in materialy], accessors=pristupy, bufferViews=pohledy, buffers=[dict(byteLength=len(bin_))])
    j = json.dumps(g, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); bin_ += b'\0' * (-len(bin_) % 4)
    with open(cesta, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(bin_)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(bin_), b'BIN\0') + bin_)
    print(f'{os.path.basename(cesta)}: {troj} trojúhelníků, {nv} vrcholů, {os.path.getsize(cesta) / 1000:.0f} kB', flush=True)
