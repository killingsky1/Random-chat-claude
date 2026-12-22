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
