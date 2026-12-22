"""AESHNA - modèle 3D paramétrique (Blender 5.1). 1 unité = 1 cm. x avant, y gauche, z haut.
Dans Blender : ouvrir aeshna.blend, ou lancer ce script dans l'onglet Scripting."""
import bpy, math, random
import numpy as np
from mathutils import Vector, Matrix

R_HEL = 3.25; MOT = (5.4, 4.8); DEMI = 15.0; Y_PIV = 0.95; Y_NOD = 6.9
lisse = lambda t: (lambda u: u * u * (3 - 2 * u))(min(1, max(0, t)))

# ------------------------------------------------------------------ matériaux
def mat(nom, coul=(0.5, 0.5, 0.5), rug=0.4, metal=0.0, **kw):
    m = bpy.data.materials.get(nom)
    if m: return m
    m = bpy.data.materials.new(nom); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*coul, 1); b.inputs["Roughness"].default_value = rug
    b.inputs["Metallic"].default_value = metal
    for k, v in kw.items(): b.inputs[k.replace("_", " ")].default_value = v
    return m

def N(m, t, **kw):
    n = m.node_tree.nodes.new(t)
    for k, v in kw.items(): setattr(n, k, v)
    return n
def L(m, a, b): m.node_tree.links.new(a, b)

def mat_ecaille():
    if "Ecailles" in bpy.data.materials: return bpy.data.materials["Ecailles"]
    m = mat("Ecailles", (0.02, 0.03, 0.035), 0.32, 0.35, Coat_Weight=0.5, Coat_Roughness=0.15,
            Thin_Film_Thickness=380.0, Thin_Film_IOR=1.45)
    b = m.node_tree.nodes["Principled BSDF"]
    a = N(m, "ShaderNodeAttribute", attribute_name="teinte"); L(m, a.outputs["Color"], b.inputs["Base Color"])
    w = N(m, "ShaderNodeTexWave"); w.inputs["Scale"].default_value = 14; w.inputs["Distortion"].default_value = 0.5
    c = N(m, "ShaderNodeTexCoord"); L(m, c.outputs["UV"], w.inputs["Vector"])
    bu = N(m, "ShaderNodeBump"); bu.inputs["Strength"].default_value = 0.25; bu.inputs["Distance"].default_value = 0.01
    L(m, w.outputs["Fac"], bu.inputs["Height"]); L(m, bu.outputs["Normal"], b.inputs["Normal"])
    return m

def mat_carbone():
    if "Carbone" in bpy.data.materials: return bpy.data.materials["Carbone"]
    m = mat("Carbone", (0.025, 0.026, 0.03), 0.35, 0.2, Coat_Weight=0.8, Coat_Roughness=0.08)
    b = m.node_tree.nodes["Principled BSDF"]
    t = N(m, "ShaderNodeTexChecker"); t.inputs["Scale"].default_value = 9
    t.inputs["Color1"].default_value = (0.018, 0.019, 0.022, 1); t.inputs["Color2"].default_value = (0.05, 0.052, 0.058, 1)
    c = N(m, "ShaderNodeTexCoord"); L(m, c.outputs["Object"], t.inputs["Vector"]); L(m, t.outputs["Color"], b.inputs["Base Color"])
    return m

def mat_film():
    """Membrane : film clair irisé + réseau de nervures fines (Voronoi)."""
    if "Film" in bpy.data.materials: return bpy.data.materials["Film"]
    m = mat("Film", (0.80, 0.62, 0.36), 0.12, 0.0, Thin_Film_Thickness=460.0, Thin_Film_IOR=1.5, Specular_IOR_Level=0.8)
    nt = m.node_tree; b = nt.nodes["Principled BSDF"]; out = nt.nodes["Material Output"]
    uv = N(m, "ShaderNodeTexCoord"); mp = N(m, "ShaderNodeMapping"); mp.inputs["Scale"].default_value = (2.0, 3.6, 1)
    L(m, uv.outputs["UV"], mp.inputs["Vector"])
    v = N(m, "ShaderNodeTexVoronoi", feature="DISTANCE_TO_EDGE", voronoi_dimensions="2D"); v.inputs["Randomness"].default_value = 0.75
    L(m, mp.outputs["Vector"], v.inputs["Vector"])
    lt = N(m, "ShaderNodeMath", operation="LESS_THAN"); lt.inputs[1].default_value = 0.035; L(m, v.outputs["Distance"], lt.inputs[0])
    tr = N(m, "ShaderNodeBsdfTransparent"); tr.inputs["Color"].default_value = (0.98, 0.95, 0.88, 1)
    fr = N(m, "ShaderNodeFresnel"); fr.inputs["IOR"].default_value = 1.45
    ad = N(m, "ShaderNodeMath", operation="ADD", use_clamp=True); ad.inputs[1].default_value = 0.10; L(m, fr.outputs["Fac"], ad.inputs[0])
    m1 = N(m, "ShaderNodeMixShader"); L(m, ad.outputs[0], m1.inputs[0]); L(m, tr.outputs[0], m1.inputs[1]); L(m, b.outputs[0], m1.inputs[2])
    ve = N(m, "ShaderNodeBsdfPrincipled"); ve.inputs["Base Color"].default_value = (0.07, 0.035, 0.015, 1); ve.inputs["Roughness"].default_value = 0.4
    m2 = N(m, "ShaderNodeMixShader"); L(m, lt.outputs[0], m2.inputs[0]); L(m, m1.outputs[0], m2.inputs[1]); L(m, ve.outputs[0], m2.inputs[2])
    L(m, m2.outputs[0], out.inputs["Surface"])
    return m

def mat_cellule():
    """Cellule solaire noire (écailles de papillon) avec fils argentés."""
    if "Cellule" in bpy.data.materials: return bpy.data.materials["Cellule"]
    m = mat("Cellule", (0.005, 0.008, 0.020), 0.35, 0.0, Coat_Weight=0.35, Coat_Roughness=0.12, Specular_IOR_Level=0.3)
    b = m.node_tree.nodes["Principled BSDF"]
    uv = N(m, "ShaderNodeTexCoord"); sp = N(m, "ShaderNodeSeparateXYZ"); L(m, uv.outputs["UV"], sp.inputs[0])
    def ligne(sock, n, ep):
        mu = N(m, "ShaderNodeMath", operation="MULTIPLY"); mu.inputs[1].default_value = n; L(m, sock, mu.inputs[0])
        f = N(m, "ShaderNodeMath", operation="FRACT"); L(m, mu.outputs[0], f.inputs[0])
        l = N(m, "ShaderNodeMath", operation="LESS_THAN"); l.inputs[1].default_value = ep; L(m, f.outputs[0], l.inputs[0]); return l.outputs[0]
    mx = N(m, "ShaderNodeMath", operation="MAXIMUM"); L(m, ligne(sp.outputs[0], 9, 0.07), mx.inputs[0]); L(m, ligne(sp.outputs[1], 2, 0.05), mx.inputs[1])
    mi = N(m, "ShaderNodeMix", data_type="RGBA"); L(m, mx.outputs[0], mi.inputs["Factor"])
    mi.inputs[6].default_value = (0.005, 0.008, 0.020, 1); mi.inputs[7].default_value = (0.09, 0.10, 0.13, 1)
    L(m, mi.outputs[2], b.inputs["Base Color"])
    return m

def mat_oeil():
    if "Oeil" in bpy.data.materials: return bpy.data.materials["Oeil"]
    m = mat("Oeil", (0.01, 0.10, 0.12), 0.15, 0.4, Coat_Weight=1.0, Coat_Roughness=0.03, Thin_Film_Thickness=520.0, Thin_Film_IOR=1.7)
    b = m.node_tree.nodes["Principled BSDF"]
    v = N(m, "ShaderNodeTexVoronoi"); v.inputs["Scale"].default_value = 11; v.inputs["Randomness"].default_value = 0.12
    c = N(m, "ShaderNodeTexCoord"); L(m, c.outputs["Object"], v.inputs["Vector"])
    bu = N(m, "ShaderNodeBump", invert=True); bu.inputs["Strength"].default_value = 0.5; bu.inputs["Distance"].default_value = 0.02
    L(m, v.outputs["Distance"], bu.inputs["Height"]); L(m, bu.outputs["Normal"], b.inputs["Normal"])
    return m

def mat_flou():
    if "Helice floue" in bpy.data.materials: return bpy.data.materials["Helice floue"]
    m = mat("Helice floue", (0.04, 0.04, 0.045), 0.4); nt = m.node_tree
    t = N(m, "ShaderNodeBsdfTransparent"); x = N(m, "ShaderNodeMixShader"); x.inputs[0].default_value = 0.13
    L(m, t.outputs[0], x.inputs[1]); L(m, nt.nodes["Principled BSDF"].outputs[0], x.inputs[2]); L(m, x.outputs[0], nt.nodes["Material Output"].inputs[0])
    return m

AMBRE = lambda: mat("Ambre", (0.62, 0.13, 0.008), 0.45, 0.0, Coat_Weight=0.25)
NOIR = lambda: mat("Noir", (0.02, 0.02, 0.022), 0.45)
METAL = lambda: mat("Metal", (0.55, 0.56, 0.58), 0.25, 1.0)
VERRE = lambda: mat("Lentille", (0.01, 0.01, 0.03), 0.02, 0.0, Coat_Weight=1.0, Coat_Roughness=0.0, Thin_Film_Thickness=420.0, Thin_Film_IOR=1.8)

# ------------------------------------------------------------------ outils
def objet(nom, V, F, m, parent, uv=None, col=None, lisse_=True):
    me = bpy.data.meshes.new(nom); me.from_pydata([tuple(v) for v in V], [], F); me.materials.append(m)
    if uv is not None:
        l = me.uv_layers.new(name="UV")
        for lo in me.loops: l.data[lo.index].uv = uv[lo.vertex_index]
    if col is not None:
        a = me.color_attributes.new("teinte", "FLOAT_COLOR", "POINT")
        a.data.foreach_set("color", np.array(col, dtype=np.float32).ravel())
    if lisse_: me.shade_smooth()
    o = bpy.data.objects.new(nom, me); bpy.context.scene.collection.objects.link(o); o.parent = parent
    return o

def tube(nom, pts, rayons, m, parent, n=12, lisse=True):
    cu = bpy.data.curves.new(nom, "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = 1.0; cu.bevel_resolution = 3
    cu.resolution_u = n; cu.use_fill_caps = True; cu.materials.append(m)
    s = cu.splines.new("NURBS" if lisse else "POLY"); s.points.add(len(pts) - 1)
    if np.isscalar(rayons): rayons = [rayons] * len(pts)
    for p, q, r in zip(s.points, pts, rayons): p.co = (*q, 1); p.radius = r
    if lisse: s.use_endpoint_u = True; s.order_u = min(4, len(pts))
    o = bpy.data.objects.new(nom, cu); bpy.context.scene.collection.objects.link(o); o.parent = parent
    return o

def tour(nom, profil, m, parent, loc=(0, 0, 0), axe="Z", n=48):
    """Solide de révolution : profil = [(rayon, hauteur)]."""
    V, F = [], []
    for r, h in profil:
        for k in range(n):
            a = 2 * math.pi * k / n; V.append((r * math.cos(a), r * math.sin(a), h))
    for i in range(len(profil) - 1):
        for k in range(n):
            F.append((i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k))
    F.append(tuple(range(n))[::-1]); F.append(tuple((len(profil) - 1) * n + k for k in range(n)))
    o = objet(nom, V, F, m, parent)
    md = o.modifiers.new("arete", "EDGE_SPLIT"); md.split_angle = math.radians(35)
    o.location = loc
    if axe == "X": o.rotation_euler = (0, math.pi / 2, 0)
    return o

def loft(nom, st, m, parent, n=48, e=2.3):
    V, F = [], []
    for x, w, h, z in st:
        for k in range(n):
            a = 2 * math.pi * k / n; c, s = math.cos(a), math.sin(a)
            V.append((x, w * math.copysign(abs(c) ** (2 / e), c), z + h * math.copysign(abs(s) ** (2 / e), s)))
    for i in range(len(st) - 1):
        for k in range(n):
            F.append((i * n + k, (i + 1) * n + k, (i + 1) * n + (k + 1) % n, i * n + (k + 1) % n))
    F.append(tuple(range(n))); F.append(tuple((len(st) - 1) * n + k for k in range(n))[::-1])
    return objet(nom, V, F, m, parent)

def dense(st, n=60):
    st = np.array(st, float); d = np.r_[0, np.cumsum(np.hypot(np.diff(st[:, 0]), np.diff(st[:, 1])))]
    t = np.linspace(0, d[-1], n); out = np.c_[[np.interp(t, d, st[:, i]) for i in range(4)]].T
    for _ in range(5): out[1:-1] = (out[:-2] + 2 * out[1:-1] + out[2:]) / 4
    return out

THORAX = [(3.7, .50, .50, .05), (3.45, .80, .78, .05), (3.1, 1.06, 1.03, .05), (2.0, 1.46, 1.34, 0), (.5, 1.66, 1.5, 0), (-1.0, 1.6, 1.44, 0), (-2.2, 1.22, 1.12, .05), (-3.2, .72, .74, .1)]

def ecailles(st, parent, rnd, pas=0.135, lon=0.25, lar=0.21, e=2.3, motif=None, nom="Ecailles corps", fin=4):
    """Vraies écailles qui se chevauchent, posées en quinconce sur un corps lofté."""
    st = np.array(st); V, F, UV, C = [], [], [], []
    def P(x, a):
        w, h, z = (np.interp(-x, -st[:, 0], st[:, i]) for i in (1, 2, 3)); c, s = math.cos(a), math.sin(a)
        return Vector((x, w * math.copysign(abs(c) ** (2 / e), c), z + h * math.copysign(abs(s) ** (2 / e), s)))
    x, r = st[0, 0] - 0.05, 0
    while x > st[-1, 0] + 0.1:
        w = np.interp(-x, -st[:, 0], st[:, 1]); h = np.interp(-x, -st[:, 0], st[:, 2])
        n = max(8, int(2 * math.pi * math.sqrt((w * w + h * h) / 2) / (lar * 0.86)))
        for k in range(n):
            a = 2 * math.pi * (k + 0.5 * (r % 2)) / n
            p = P(x, a); tx = (P(x - 0.05, a) - p).normalized(); ta = (P(x, a + 0.05) - P(x, a - 0.05)).normalized()
            no = ta.cross(tx).normalized()
            if no.dot(p - Vector((x, 0, 0))) < 0: no = -no
            ll = lon * rnd.uniform(.93, 1.07); tilt = rnd.uniform(.07, .10) * lon / .44; b = len(V)
            col = motif(p, a, rnd)
            q_ = fin + 1
            for i in range(q_):
                u = i / fin; la = lar / 2 * (1 - 0.95 * max(0, u - .45) ** 2 / .3025) if u > .45 else lar / 2 * (.8 + .2 * u / .45)
                for j in range(q_):
                    v = 2 * j / fin - 1
                    q = p + tx * (u * ll - .03) + ta * (v * la) + no * (.006 + tilt * u * .75 + .06 * lar * (1 - v * v) * (1 - u * .4))
                    V.append(q); UV.append((v * .5 + .5, u)); C.append((*col, 1))
            for i in range(fin):
                for j in range(fin):
                    F.append((b + i * q_ + j, b + i * q_ + j + 1, b + (i + 1) * q_ + j + 1, b + (i + 1) * q_ + j))
        x -= pas; r += 1
    return objet(nom, V, F, mat_ecaille(), parent, UV, C)

def motif_thorax(p, a, rnd):
    k = rnd.uniform(.75, 1.25); s = abs(math.sin(a))
    d = p.x * .8 + p.z * 1.0
    bande = (0.35 < (d % 2.1) < 1.15) and .15 < p.z + .6 < 1.75 and abs(p.y) > .55
    if bande: return tuple(k * c for c in (.012, .20, .20))
    return tuple(k * c for c in (.030, .034, .040))
def motif_abdomen(p, a, rnd):
    k = rnd.uniform(.75, 1.25); u = ((-p.x - 3.0) % .68) / .68
    if u < .42 and .25 < math.sin(a) < .93: return tuple(k * c for c in (.010, .15, .24))
    return tuple(k * c for c in (.030, .032, .038))

# ------------------------------------------------------------------ ailes
class Aile:
    """Aile en éventail : plis de perce-oreille + charnière (nodus) de libellule."""
    def __init__(s, avant, cote, ouv):
        s.avant, s.cote, s.ouv = avant, cote, ouv
        s.nf = 6 if avant else 8
        s.f = 0.11 + 0.875 * ouv                       # 1 = éventail à plat
        s.fleche = math.radians((1 - ouv) * 90 + (-4 if avant else 5) * ouv)
        s.plie = ouv < 0.05
    def bords(s, y):
        t = lisse((y - 5.4) / 4.2); r = 0.45 + 0.55 * lisse(y / 1.6)
        if s.avant: le, te = 1.72 + 1.75 * t, 0.06 + .05 * t
        else: le, te = -0.06 - .05 * t, -1.72 - 3.35 * t
        ax = 0.45 if s.avant else -0.45; le, te = ax + (le - ax) * r, ax + (te - ax) * r
        yt = DEMI - Y_PIV; dep = 9.2 if not s.avant else 10.6
        if y > dep:
            u = min(1, (y - dep) / (yt - dep)); k = math.sqrt(max(0.0, 1 - u ** 3)); mi = le + (te - le) * (.30 if s.avant else .38)
            le, te = mi + (le - mi) * k, mi + (te - mi) * k
        return le, te
    def P(s, y, t):
        """y : envergure depuis le pivot (cm), t : 0 bord d'attaque -> 1 bord de fuite."""
        le, te = s.bords(y); c = le - te; j = t * s.nf; j0 = int(min(math.floor(j), s.nf - 1)); fr = j - j0
        w = c / s.nf; dz = w * math.sqrt(max(0, 1 - s.f ** 2)); zz = (fr if j0 % 2 == 0 else 1 - fr) * dz - dz / 2
        ax = 0.45 if s.avant else -0.45
        x = ax + (le - c * t - ax) * s.f
        z = zz + 0.055 * c * 4 * t * (1 - t) * s.ouv + (0.085 * y + .0035 * y * y * .3) * (s.ouv ** .5)
        yy = y
        if s.plie and y > Y_NOD: yy = 2 * Y_NOD - y; z += 0.52
        a = s.fleche; xl = x - ax
        X = ax + xl * math.cos(a) - yy * math.sin(a); Yy = xl * math.sin(a) + yy * math.cos(a)
        if s.plie:
            z += -0.042 * yy + (.06 if s.avant else 0); Yy += 0 if s.avant else -0.52
        return Vector((X, s.cote * (Y_PIV + Yy), 1.62 + z))

def aile(avant, cote, ouv, parent):
    A = Aile(avant, cote, ouv); yt = DEMI - Y_PIV; nom = ("Aile avant " if avant else "Aile arrière ") + ("G" if cote > 0 else "D")
    ys = sorted(set(list(np.linspace(0, yt * .995, 90)) + [Y_NOD, Y_NOD + .001])); V, F, UV = [], [], []
    m = A.nf * 1 + 1
    for y in ys:
        for j in range(m): V.append(A.P(y, j / A.nf)); UV.append((y * .55, (A.bords(y)[0] - (A.bords(y)[0] - A.bords(y)[1]) * j / A.nf) * .55))
    for i in range(len(ys) - 1):
        for j in range(m - 1): F.append((i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j))
    objet(nom + " film", V, F, mat_film(), parent, UV, lisse_=False)
    # nervures rayonnantes
    for j in range(m):
        yy = [y for y in np.linspace(0, yt * .995, 60)]
        r0 = .062 if (j == 0) else .034
        tube(f"{nom} nervure {j}", [A.P(y, j / A.nf) for y in yy], [r0 * (1 - .6 * y / yt) for y in yy], mat_carbone(), parent, lisse=False)
    bout = [A.P(yt * .995, j / A.nf) for j in range(m)]
    # nodus : joints souples
    for j in range(m):
        d = .075 if j else .11
        tube(f"{nom} nodus {j}", [A.P(Y_NOD - .16, j / A.nf), A.P(Y_NOD - .001, j / A.nf)], d, AMBRE(), parent, lisse=False)
        tube(f"{nom} nodus b{j}", [A.P(Y_NOD + .002, j / A.nf), A.P(Y_NOD + .16, j / A.nf)], d, AMBRE(), parent, lisse=False)
    # cellules solaires, une bande par pli
    V, F, UV = [], [], []
    zones = [(1.0, 1.35, 4), (7.35, 1.02, 5)]
    for j in range(A.nf):
        for y0, lg, nb in zones:
            for k in range(nb):
                a, b = y0 + k * lg + .04, y0 + (k + 1) * lg - .04
                le, te = A.bords(b)
                if (le - te) / A.nf < .16 or (avant and j == 0 and y0 > 7 and k > 3): continue
                b0 = len(V); q = [(y, t) for y in np.linspace(a, b, 6) for t in ((j + .10) / A.nf, (j + .90) / A.nf)]
                n = (A.P(b, (j + .1) / A.nf) - A.P(a, (j + .1) / A.nf)).cross(A.P(a, (j + .9) / A.nf) - A.P(a, (j + .1) / A.nf)).normalized()
                if not A.plie and n.z < 0: n = -n
                for i, (y, t) in enumerate(q): V.append(A.P(y, t) + n * .014); UV.append(((i // 2) / 5, i % 2))
                for i in range(5): F.append((b0 + 2 * i, b0 + 2 * i + 1, b0 + 2 * i + 3, b0 + 2 * i + 2))
    o = objet(nom + " cellules solaires", V, F, mat_cellule(), parent, UV, lisse_=False)
    o.modifiers.new("ep", "SOLIDIFY").thickness = .012
    # ptérostigma : petit poids au bord d'attaque
    y0, y1 = (11.35, 12.35) if avant else (10.9, 11.8)
    tube(nom + " ptérostigma", [A.P(y, .055) + Vector((0, 0, .02)) for y in np.linspace(y0, y1, 8)], [.03, .1, .12, .12, .12, .12, .1, .03], AMBRE(), parent, lisse=False)
    # charnière de l'aile sur le thorax
    p = A.P(0, .5)
    tour(nom + " charnière", [(.02, -.32), (.27, -.32), (.30, -.27), (.30, .02), (.24, .1), (.02, .12)], METAL(), parent, (p.x, p.y, 1.62), n=32)

# ------------------------------------------------------------------ hélices, bras, pattes, tête
def helice(cx, cy, z, sens, etat, parent, ang=0.0):
    if etat == "flou":
        tour("Disque hélice", [(.5, 0), (R_HEL, 0), (R_HEL, .004), (.5, .004)], mat_flou(), parent, (cx, cy, z), n=96)
        angs = [ang, ang + math.pi]; etat2 = "pretes"
    else: etat2 = etat
    for k in range(2):
        V, F = [], []; n = 26
        for i in range(n):
            u = i / (n - 1); r = .12 + (R_HEL - .45 - .12) * u
            c = (.28 + .62 * math.sin(math.pi * min(1, u * 1.25 + .05)) ** .8 if u < .72 else .28 + .62 * math.sin(math.pi * .95) ** .8 + .0) if False else (.34 + .52 * math.sin(math.pi * (u * .82 + .1))) * (1 - max(0, (u - .86) / .14) ** 2 * .75)
            tw = math.radians(30 - 19 * u ** .7) * sens
            for j in range(7):
                v = j / 6 - .42; e = .045 * (1 - u * .5) * math.sin(math.pi * (j / 6)) * 1.0
                yb = v * c * sens; V.append((r, yb * math.cos(tw) , -yb * math.sin(tw) * 1 + .09 * c * (1 - (2 * j / 6 - 1) ** 2) + e))
        for i in range(n - 1):
            for j in range(6): F.append((i * 7 + j, i * 7 + j + 1, (i + 1) * 7 + j + 1, (i + 1) * 7 + j))
        o = objet("Pale", V, F, NOIR(), parent); o.modifiers.new("ep", "SOLIDIFY").thickness = .03
        a = ang + k * math.pi
        if etat2 == "repliees":
            s_ = 1 if k else -1
            o.location = (cx, cy + s_ * .33, z); o.rotation_euler = (0, 0, math.pi + s_ * -0.03)
        else:
            o.location = (cx + .33 * math.cos(a), cy + .33 * math.sin(a), z); o.rotation_euler = (0, 0, a)
        tour("Axe pale", [(.01, -.06), (.13, -.06), (.13, .1), (.01, .1)], METAL(), parent, o.location, n=24)
    tour("Moyeu", [(.01, -.1), (.42, -.1), (.45, -.06), (.45, .05), (.3, .14), (.16, .3), (.01, .34)], NOIR(), parent, (cx, cy, z), n=40)

def drone(ouv=1.0, helices="repliees", pattes="rentrees", tete=0.0, graine=4):
    rnd = random.Random(graine)
    P = bpy.data.objects.new("AESHNA", None); bpy.context.scene.collection.objects.link(P)
    st = dense(THORAX); loft("Thorax", [(x, w * .985, h * .985, z) for x, w, h, z in st], NOIR(), P)
    ecailles(st, P, rnd, motif=motif_thorax)
    # abdomen : 8 anneaux souples
    ab = []; x0, lg = -3.0, .68
    for i in range(8):
        w = .74 - .30 * math.sin(math.pi * min(1, i / 9 + .02)) * .55 - .022 * i; a = x0 - i * lg
        seg = dense([(a, w * .86, w * .88, .10 - .012 * i), (a - .12, w, w * .98, .10 - .012 * i), (a - lg * .7, w * 1.0, w * .98, .095 - .012 * i), (a - lg + .05, w * .93, w * .92, .09 - .012 * i), (a - lg, w * .78, w * .78, .09 - .012 * i)], 16)
        loft(f"Anneau {i+1}", [(x, w_ * .96, h * .96, z) for x, w_, h, z in seg], NOIR(), P)
        ecailles(seg, P, rnd, pas=.10, lon=.17, lar=.15, motif=motif_abdomen, nom=f"Ecailles anneau {i+1}")
    a = x0 - 8 * lg
    for s in (1, -1): tube("Cerque", [(a + .1, s * .18, .0), (a - .3, s * .26, .0), (a - .75, s * .20, .03)], [.09, .1, .02], mat_carbone(), P)
    # ---- tête sur nacelle
    tour("Cou", [(.3, 0), (.34, .1), (.26, .2), (.34, .3), (.26, .4), (.34, .5), (.3, .7)], AMBRE(), P, (3.45, 0, .05), "X")
    T = bpy.data.objects.new("Tête (nacelle caméra)", None); bpy.context.scene.collection.objects.link(T); T.parent = P
    T.location = (4.75, 0, .08); T.rotation_euler = (0, math.radians(tete), 0)
    def boule(nom, loc, r, m, parent=T, rot=(0, 0, 0), sub=5):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=1); o = bpy.context.object; o.name = nom
        o.data.materials.append(m); o.data.shade_smooth(); o.parent = parent; o.location = loc; o.scale = r; o.rotation_euler = rot; return o
    boule("Crâne", (-.05, 0, -.05), (.82, .80, .80), NOIR())
    for s in (1, -1): boule("Oeil", (.08, s * .56, .22), (.74, .60, .72), mat_oeil(), rot=(s * .35, 0, s * .12))
    tour("Objectif", [(.30, 0), (.46, 0), (.46, .5), (.42, .56), (.36, .56), (.34, .46), (.02, .44)], NOIR(), T, (.45, 0, -.20), "X")
    tour("Bague", [(.465, 0), (.48, .02), (.48, .08), (.465, .1)], AMBRE(), T, (.78, 0, -.20), "X")
    boule("Lentille", (.93, 0, -.20), (.10, .31, .31), VERRE())
    for x, y, z in ((.12, 0, .80), (-.12, .13, .82), (-.12, -.13, .82)): boule("Ocelle", (x, y, z), (.075,) * 3, mat("Ocelle", (.5, .02, .01), .08, 0, Coat_Weight=1.0), sub=3)
    for s in (1, -1): tube("Antenne (capteur de vent)", [(.55, s * .2, .55), (.95, s * .35, .85), (1.35, s * .62, .98)], [.04, .025, .012], mat_carbone(), T)
    # ---- bras, moteurs, hélices
    for sx in (1, -1):
        for sy in (1, -1):
            cx, cy = sx * MOT[0], sy * MOT[1]
            tube("Bras", [(sx * 1.3, sy * 1.1, .15), (sx * 2.3, sy * 2.0, .5), (sx * 3.9, sy * 3.4, .55), (cx, cy, .25)], [.30, .23, .17, .19], mat_carbone(), P, n=24)
            tour("Socle moteur", [(.01, 0), (.62, 0), (.70, .08), (.70, .2), (.6, .26), (.01, .26)], NOIR(), P, (cx, cy, .10))
            tour("Cloche moteur", [(.01, .28), (.68, .28), (.70, .31), (.70, .66), (.64, .74), (.3, .78), (.01, .78)], METAL(), P, (cx, cy, .10))
            tour("Anneau moteur", [(.705, .40), (.715, .41), (.715, .52), (.705, .53)], AMBRE(), P, (cx, cy, .10))
            helice(cx, cy, 1.0, sx * sy, helices, P, ang=rnd.uniform(0, 3))
    # ---- pattes
    for sx in (1, -1):
        for sy in (1, -1):
            if pattes == "sorties": pts = [(sx * 1.0, sy * .9, -.9), (sx * 1.9, sy * 2.0, -.9), (sx * 2.4, sy * 2.6, -2.0), (sx * 2.55, sy * 2.9, -3.35), (sx * 2.75, sy * 3.2, -3.45)]
            else: pts = [(sx * 1.0, sy * .8, -1.0), (sx * .6 - .3, sy * 1.15, -1.45), (sx * .4 - 1.2, sy * .95, -1.62), (sx * .4 - 2.4, sy * .6, -1.35)]
            tube("Patte", pts, [.10, .085, .07, .05, .04][:len(pts)], mat_carbone(), P, n=20)
            boule("Coussinet", pts[-1], (.09,) * 3, AMBRE(), P, sub=3)
    for av in (True, False):
        for c in (1, -1): aile(av, c, ouv, P)
    return P

# ------------------------------------------------------------------ scène
def vide():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene
    s.unit_settings.scale_length = 0.01; s.render.engine = "CYCLES"; s.cycles.device = "CPU"; s.cycles.use_denoising = True
    s.cycles.max_bounces = 10; s.cycles.transparent_max_bounces = 24; s.cycles.caustics_reflective = s.cycles.caustics_refractive = False
    s.view_settings.view_transform = "AgX"; s.view_settings.look = "AgX - Medium High Contrast"; s.render.film_transparent = False
    s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = 0.02
    return s

def camera(pos, cible, mm=70, f=None, foc=None):
    c = bpy.data.cameras.new("Cam"); o = bpy.data.objects.new("Cam", c); bpy.context.scene.collection.objects.link(o)
    o.location = pos; o.rotation_euler = (Vector(cible) - Vector(pos)).to_track_quat("-Z", "Y").to_euler(); c.lens = mm; c.clip_end = 1e6
    if f: c.dof.use_dof = True; c.dof.aperture_fstop = f / 100;  # 1 unité = 1 cm
    if f:  c.dof.focus_distance = (Vector(foc or cible) - Vector(pos)).length
    bpy.context.scene.camera = o; return o

def lampe(pos, cible, taille, w, coul=(1, 1, 1)):
    l = bpy.data.lights.new("Softbox", "AREA"); l.size = taille; l.energy = w; l.color = coul
    o = bpy.data.objects.new("Softbox", l); bpy.context.scene.collection.objects.link(o); o.location = pos
    o.rotation_euler = (Vector(cible) - Vector(pos)).to_track_quat("-Z", "Y").to_euler(); return o
