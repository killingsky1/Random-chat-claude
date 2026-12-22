"""La Vanesse en 3D (cm). x avant, y gauche, z haut. drone(ouv) : 1 = ailes à plat, 0 = fermées au-dessus du dos."""
import sys, os, math; ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ICI); sys.path.insert(1, os.path.join(ICI, "../aeshna"))
import bpy, numpy as np
from mathutils import Vector, Euler, geometry
from modele3d_outils import *
import formes as F
def mat_aile(n):
    m = mat("Aile " + n, rug=.3); nt = m.node_tree; b = nt.nodes["Principled BSDF"]; T = {}
    for k in ("couleur", "relief", "rugueux"):
        t = N(m, "ShaderNodeTexImage"); t.image = bpy.data.images.load(f"{ICI}/textures/{n}_{k}.png", check_existing=True); T[k] = t
        if k != "couleur": t.image.colorspace_settings.name = "Non-Color"
    lw = N(m, "ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = .35; hs = N(m, "ShaderNodeHueSaturation"); r = N(m, "ShaderNodeMapRange"); r.inputs["To Min"].default_value = .5; r.inputs["To Max"].default_value = .485; L(m, lw.outputs["Facing"], r.inputs["Value"]); L(m, r.outputs[0], hs.inputs["Hue"]); hs.inputs["Value"].default_value = 1.35; hs.inputs["Saturation"].default_value = 1.05      # reflet qui change avec l'angle
    L(m, T["couleur"].outputs[0], hs.inputs["Color"]); L(m, hs.outputs[0], b.inputs["Base Color"]); L(m, T["rugueux"].outputs[0], b.inputs["Roughness"]); bu = N(m, "ShaderNodeBump"); bu.inputs["Strength"].default_value = .55; bu.inputs["Distance"].default_value = .012; L(m, T["relief"].outputs[0], bu.inputs["Height"]); L(m, bu.outputs[0], b.inputs["Normal"])
    b.inputs["Coat Weight"].default_value = .55; b.inputs["Coat Roughness"].default_value = .12; b.inputs["Thin Film Thickness"].default_value = 340; b.inputs["Thin Film IOR"].default_value = 1.45
    tr = N(m, "ShaderNodeBsdfTranslucent"); L(m, T["couleur"].outputs[0], tr.inputs["Color"]); mx = N(m, "ShaderNodeMixShader"); mx.inputs[0].default_value = .13; out = nt.nodes["Material Output"]; L(m, b.outputs[0], mx.inputs[1]); L(m, tr.outputs[0], mx.inputs[2]); L(m, mx.outputs[0], out.inputs["Surface"]); return m
def zaile(x, y, avant):      # cambrure 5 %, bout qui remonte, ondulation entre les nervures (mm)
    b = F.bords(F.AVL if avant else F.ARL, min(max(y, 4), 99.4 if avant else 82.8)) or (x - 1, x + 1); c = max(6, b[1] - b[0]); s = min(1, max(0, (b[1] - x) / c)); return (.055 if avant else .035) * c * 4 * s * (1 - s) ** 1.3 + 7e-4 * y * y + .25 * math.sin(math.atan2(y - 4, x - (10 if avant else -4)) * 17) * min(1, y / 30) * min(1, s * 5) - (0 if avant else 1.1)
def aile(avant, cote, ouv, parent, mats, flex=0.0, vrille=0.0):
    P = F.AVL if avant else F.ARL; n = "av" if avant else "ar"; x0, x1 = F.cadre(avant); b2 = [Vector(p) for p in P]; pts = list(b2); g = 2.4
    for x in np.arange(x0, x1, g):
        for y in np.arange(4, 100, g):
            b = F.bords(P, y)
            if b and b[0] + .9 < x < b[1] - .9: pts.append(Vector((x, y)))
    V2, _, FA, *_ = geometry.delaunay_2d_cdt(pts, [], [list(range(len(b2)))], 1, 1e-4); e = bpy.data.objects.new(f"Racine {n} {cote}", None); bpy.context.scene.collection.objects.link(e); e.parent = parent
    e.location = (0, cote * .30, .28); a = (1 - ouv) * math.radians(82) + ouv * math.radians(7 if avant else 4); e.rotation_euler = (cote * a, -vrille, 0)
    z = lambda x, y: zaile(x, y, avant) + flex * (y / 100) ** 2 * 10; V = [(p[0] / 10, cote * (p[1] - 3) / 10, z(p[0], p[1]) / 10) for p in V2]; uv = [(p[1] / 102, (p[0] - x0) / (x1 - x0)) for p in V2]; FA = [f if cote > 0 else tuple(reversed(f)) for f in FA]
    o = objet(f"Aile {n} {cote}", V, FA, mats[n], e, uv=uv); so = o.modifiers.new("ep", "SOLIDIFY"); so.thickness = .012; so.offset = 0
    for i, q in enumerate(sum(F.nervures(avant), [])):
        r0 = [.055, .042, .038, .036, .034, .032, .03][i] if i < 7 else .013; tube(f"Nervure {n}{i} {cote}", [(p[0] / 10, cote * (p[1] - 3) / 10, z(p[0], p[1]) / 10 + .008) for p in q[::4 if len(q) > 5 else 1]], [r0 * (1 - .62 * t) for t in np.linspace(0, 1, len(q[::4 if len(q) > 5 else 1]))], mats["carbone"], e, n=8)
    return e, z
def duvet(parent, prof, m, n, lon, rng, x0, x1):      # le duvet garde la batterie au chaud, comme chez les papillons de nuit
    cu = bpy.data.curves.new("Duvet", "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = .0045; cu.bevel_resolution = 0; X = [p[0] for p in prof]
    for _ in range(n):
        x = rng.uniform(x0, x1); a = rng.uniform(0, 2 * math.pi); w, h, zc = (np.interp(x, X[::-1], [p[k] for p in prof][::-1]) for k in (1, 2, 3)); p = np.array([x, w * math.cos(a), zc + h * math.sin(a)]); d = np.array([-.9, math.cos(a), math.sin(a)]) + rng.normal(0, .28, 3); d /= np.linalg.norm(d); l = lon * rng.uniform(.5, 1.15); s = cu.splines.new("POLY"); s.points.add(3)
        for i, t in enumerate((0, .4, .75, 1)): q = p + d * l * t + np.array([-.35, 0, -.12]) * l * t * t; s.points[i].co = (*q, 1); s.points[i].radius = (1, .85, .55, .1)[i]
    cu.materials.append(m); o = bpy.data.objects.new("Duvet", cu); bpy.context.scene.collection.objects.link(o); o.parent = parent; return o
THORAX = [(2.95, .10, .10, .04), (2.75, .34, .34, .04), (2.3, .50, .52, .02), (1.6, .56, .60, 0), (.7, .55, .60, -.02), (0, .46, .50, -.02), (-.45, .32, .34, -.01), (-.62, .18, .2, 0)]
ABDO = [(-.45, .24, .26, 0), (-.9, .32, .34, -.03), (-1.8, .34, .35, -.10), (-2.8, .29, .30, -.17), (-3.7, .21, .22, -.20), (-4.4, .12, .13, -.20), (-4.7, .03, .03, -.19)]
def drone(ouv=1.0, pattes="rentrees", tourne=False, graine=1, flex=0.0, tete=0.0, duv=5200, ouv_ar=None, pale=0.0):
    rng = np.random.default_rng(graine); T = bpy.data.objects.new("Vanesse", None); bpy.context.scene.collection.objects.link(T)
    M = {"av": mat_aile("av"), "ar": mat_aile("ar"), "carbone": mat("Carbone", (.018, .013, .011), .32), "corps": mat("Corps", (.05, .028, .016), .55), "fauve": mat("Duvet fauve", (.42, .20, .075), .6), "brun": mat("Duvet brun", (.10, .055, .03), .65), "oeil": mat("Oeil", (.012, .010, .016), .04), "verre": mat("Lentille", (.02, .03, .06), .02), "metal": mat("Moteur", (.55, .50, .44), .28, 1.0), "pale": mat("Hélice", (.03, .028, .03), .25), "or": mat("Cuivre", (.8, .42, .2), .25, 1.0), "blanc": mat("Blanc", (.75, .72, .66), .6)}
    for k in ("oeil", "verre"): M[k].node_tree.nodes["Principled BSDF"].inputs["Coat Weight"].default_value = 1
    M["oeil"].node_tree.nodes["Principled BSDF"].inputs["Thin Film Thickness"].default_value = 420
    loft("Thorax", THORAX, M["corps"], T, e=2.0); loft("Abdomen", ABDO, M["corps"], T, e=2.0)
    for i, x in enumerate(np.linspace(-1.0, -4.0, 6)):
        w, h, zc = (np.interp(x, [p[0] for p in ABDO][::-1], [p[k] for p in ABDO][::-1]) for k in (1, 2, 3)); tube(f"Anneau {i}", [(x, w * 1.03 * math.cos(a), zc + h * 1.03 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 25)], [.022] * 25, M["or" if i % 2 else "blanc"], T, n=6)
    if duv: duvet(T, THORAX, M["fauve"], int(duv * .62), .34, rng, -.4, 2.75); duvet(T, THORAX, M["brun"], int(duv * .25), .30, rng, -.4, 2.8); duvet(T, ABDO, M["brun"], int(duv * .3), .15, rng, -4.2, -.5)
    H = bpy.data.objects.new("Tête", None); bpy.context.scene.collection.objects.link(H); H.parent = T; H.location = (3.05, 0, .06); H.rotation_euler = (0, math.radians(tete), 0)
    def boule(nom, loc, r, m, p, ech=(1, 1, 1), sub=5):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=r, location=(0, 0, 0)); o = bpy.context.object; o.name = nom; o.data.materials.append(m); o.parent = p; o.location = loc; o.scale = ech; [setattr(f, "use_smooth", True) for f in o.data.polygons]; return o
    boule("Crâne", (0, 0, 0), .30, M["corps"], H, (.9, 1, .95))
    for s in (1, -1):
        boule(f"Oeil {s}", (.06, s * .235, .04), .225, M["oeil"], H, (1, .82, 1.08)); q = boule(f"Lentille {s}", (.205, s * .295, .045), .085, M["verre"], H, (.6, 1, 1)); q.rotation_euler = (0, 0, s * .55); tube(f"Bague {s}", [(.215 + .0 * a, s * .295 + .088 * math.cos(a) * .85, .045 + .088 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 21)], [.012] * 21, M["or"], H, n=6)
        an = [(.12, s * .10, .22), (.55, s * .28, .62), (1.25, s * .62, 1.06), (2.05, s * 1.05, 1.34), (2.7, s * 1.45, 1.42)]; tube(f"Antenne {s}", an, [.022, .017, .014, .013, .013], M["carbone"], H, n=8); m_ = boule(f"Massue {s}", (2.82, s * 1.525, 1.425), .062, M["or"], H, (1.9, .8, .8), 3); m_.rotation_euler = (0, 0, s * .55)
    for y in (-.05, 0, .05): boule("Ocelle", (.20, y, .215 + (.02 if y == 0 else 0)), .026, M["verre"], H, sub=3)
    if duv: duvet(H, [(.18, .16, .16, .05), (0, .26, .26, .03), (-.2, .24, .25, 0)], M["fauve"], 420, .16, rng, -.2, .08)
    R = []
    for s in (1, -1):
        aile(True, s, ouv, T, M, flex); e, z = aile(False, s, ouv if ouv_ar is None else ouv_ar, T, M, flex * .6); xm, ym = -5.05, 4.8; bx = F.bords(F.ARL, 48)[0] / 10; zm = z(bx * 10, 48) / 10; c = bpy.data.objects.new(f"Moteur {s}", None); bpy.context.scene.collection.objects.link(c); c.parent = e; c.location = (bx - .35, s * (ym - .3), zm)
        tube("Bras", [(1.7, 0, .0), (.6, 0, .02), (0, 0, 0)], [.03, .04, .05], M["carbone"], c, n=8); tour("Cloche", [(0, -.42), (.10, -.42), (.16, -.40), (.175, -.05), (.14, .0), (.10, .12), (.05, .2), (0, .22)], M["metal"], c, axe="X"); tour("Anneau", [(.176, -.30), (.186, -.30), (.186, -.24), (.176, -.24)], M["or"], c, axe="X"); h = bpy.data.objects.new(f"Hélice {s}", None); bpy.context.scene.collection.objects.link(h); h.parent = c; h.location = (-.46, 0, 0)
        for k in (0, 1):
            V, FA = [], []; n = 22
            for i, r in enumerate(np.linspace(.06, 3.1, n)):
                t = r / 3.1; ch = .52 * (t ** .5) * (1.25 - t) ** .55 * (1 if t < .97 else .6); th = math.atan2(4.6, 2 * math.pi * max(r, .5)) ; bl = -.22 * t * t
                for u in np.linspace(-.5, .5, 9): cu = .05 * ch * (1 - 4 * u * u); V.append((-(u * ch) * math.sin(th) * -s - cu * math.cos(th), (u * ch) * math.cos(th) + bl, r))
            for i in range(n - 1):
                for j in range(8): FA.append((i * 9 + j, i * 9 + j + 1, (i + 1) * 9 + j + 1, (i + 1) * 9 + j))
            o = objet("Pale", V, FA, M["pale"], h); o.rotation_euler = (k * math.pi, 0, 0); o.modifiers.new("e", "SOLIDIFY").thickness = .018
        h.rotation_euler = (math.pi / 2 if not tourne and pale == 0 else pale, 0, 0); tour("Cône", [(0, -.16), (.05, -.13), (.085, -.05), (.095, .05), (0, .05)], M["or"], h, axe="X")
        if tourne:
            h.rotation_euler = (pale - s * .95, 0, 0); h.keyframe_insert("rotation_euler", frame=0); h.rotation_euler = (pale + s * .95, 0, 0); h.keyframe_insert("rotation_euler", frame=2)
        R.append(h)
    for s in (1, -1):
        for i, (x, dx) in enumerate(((2.1, 1.05), (1.2, .1), (.35, -.95))):
            if pattes == "rentrees": p = [(x, s * .36, -.42), (x - .5, s * .62, -.60), (x - 1.5, s * .42, -.66), (x - 2.4, s * .30, -.60), (x - 2.7, s * .28, -.62)]
            else: p = [(x, s * .36, -.42), (x + dx * .35, s * 1.05, -.30), (x + dx * .8, s * 1.55, -1.15), (x + dx, s * 1.72, -1.95), (x + dx * 1.18, s * 1.84, -2.02)]
            tube(f"Patte {s}{i}", p, [.045, .034, .026, .020, .016], M["carbone"], T, n=8)
            for k in (-1, 1): q = p[-1]; tube("Griffe", [q, (q[0] + .06, q[1] + k * .035, q[2] - .02), (q[0] + .08, q[1] + k * .05, q[2] - .09)], [.012, .009, .003], M["carbone"], T, n=6)
    bpy.context.view_layer.update(); return T, H, R
