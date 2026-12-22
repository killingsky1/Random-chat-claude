"""Rendus : python rendus.py SCENE largeur echantillons sortie.png"""
import sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from modele3d import *
sc, larg, ech, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), os.path.abspath(sys.argv[4])
s = vide()

def monde(c, f): 
    w = bpy.data.worlds.new("Monde"); s.world = w; w.use_nodes = True; b = w.node_tree.nodes["Background"]; b.inputs[0].default_value = (*c, 1); b.inputs[1].default_value = f
def studio(sol=(.035, .04, .045), z=-3.55, rug=.35):
    monde((.5, .6, .7), .12)
    m = mat("Sol", sol, rug); V, F, n = [], [], 24
    prof = [(400, 0), (-60, 0)] + [(-60 - 40 * math.sin(a), 40 - 40 * math.cos(a)) for a in np.linspace(0, math.pi / 2, n)] + [(-100, 300)]
    for x, h in prof: V += [(x, -400, h), (x, 400, h)]
    F = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(prof) - 1)]
    o = objet("Fond", V, F, m, None); o.location.z = z; return o

def bruit(m, ech, det=6, dist=0.0):
    c = N(m, "ShaderNodeTexCoord"); n = N(m, "ShaderNodeTexNoise"); n.inputs["Scale"].default_value = ech; n.inputs["Detail"].default_value = det
    n.inputs["Distortion"].default_value = dist; L(m, c.outputs["Object"], n.inputs["Vector"]); return n
def rampe(m, fac, *pts):
    r = N(m, "ShaderNodeValToRGB"); el = r.color_ramp.elements
    while len(el) < len(pts): el.new(.5)
    for e, (p, c) in zip(el, pts): e.position = p; e.color = (*c, 1)
    L(m, fac, r.inputs[0]); return r

def nature(soleil_h=16, soleil_az=0, alt=6000):
    """Ciel physique, lac et forêt, vus de haut (le flou de l'objectif fait le reste)."""
    w = bpy.data.worlds.new("Ciel"); s.world = w; w.use_nodes = True; nt = w.node_tree
    k = nt.nodes.new("ShaderNodeTexSky"); k.sky_type = "MULTIPLE_SCATTERING"; k.sun_elevation = math.radians(soleil_h); k.sun_rotation = math.radians(soleil_az)
    k.sun_disc = True; k.sun_size = math.radians(1.2); nt.links.new(k.outputs[0], nt.nodes["Background"].inputs[0]); nt.nodes["Background"].inputs[1].default_value = .09
    rng = np.random.default_rng(3); n = 420; X = np.linspace(-1, 1, n); xx, yy = np.meshgrid(X, X, indexing="ij"); h = np.zeros_like(xx)
    for f in range(1, 8):
        for _ in range(5):
            a = rng.uniform(0, 2 * np.pi); h += np.sin(2 * np.pi * f * 1.1 * (xx * np.cos(a) + yy * np.sin(a)) + rng.uniform(0, 7)) / f ** 1.35 / 5
    T = 120000.0; z = h * 6500 + 300
    V = np.c_[(xx * T).ravel(), (yy * T).ravel(), z.ravel()]; F = [(i * n + j, (i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1) for i in range(n - 1) for j in range(n - 1)]
    m = mat("Forêt", (.05, .08, .02), .9); b = m.node_tree.nodes["Principled BSDF"]; no = bruit(m, .0011, 14, .4); b2 = bruit(m, .0022, 8); bu = N(m, "ShaderNodeBump"); bu.inputs["Distance"].default_value = 900; L(m, b2.outputs["Fac"], bu.inputs["Height"]); L(m, bu.outputs["Normal"], b.inputs["Normal"])
    L(m, rampe(m, no.outputs["Fac"], (.30, (.006, .016, .007)), (.48, (.020, .040, .012)), (.58, (.055, .060, .014)), (.72, (.17, .070, .012))).outputs[0], b.inputs["Base Color"])
    o = objet("Forêt", V, F, m, None); o.location.z = -alt - 2500
    e = objet("Lac", [(-T, -T, 0), (T, -T, 0), (T, T, 0), (-T, T, 0)], [(0, 1, 2, 3)], mat("Eau", (.01, .035, .045), .12), None); e.location.z = -alt - 2500

def main_tracee():
    """Contour d'une main adulte de 19 cm (gauche), tracé au crayon : [cm], poignet en bas."""
    p = [(-2.9, 0), (-3.1, 2.2), (-3.7, 4.2), (-5.3, 6.0), (-7.0, 7.8), (-8.0, 9.4), (-7.9, 10.3), (-6.9, 10.3), (-5.6, 9.2), (-4.4, 8.5), (-3.9, 9.6), (-4.2, 12.2), (-4.6, 14.8), (-4.6, 16.4), (-3.8, 17.0), (-3.0, 16.4), (-2.6, 14.0), (-2.0, 11.0), (-1.7, 11.2), (-1.7, 14.0), (-1.7, 17.0), (-1.4, 18.6), (-.6, 19.0), (.1, 18.5), (.3, 16.6), (.3, 13.6), (.5, 11.0), (.9, 11.0), (1.4, 13.4), (1.9, 16.0), (2.4, 17.4), (3.2, 17.6), (3.7, 16.9), (3.4, 14.6), (2.9, 11.8), (2.8, 10.2), (3.2, 10.0), (4.2, 11.6), (5.2, 13.3), (6.0, 14.0), (6.8, 13.6), (6.7, 12.5), (5.6, 10.0), (4.6, 7.4), (4.0, 4.4), (3.2, 2.0), (2.9, 0)]
    return p

R = 0.75; T = None
if sc == "plane":
    D = drone(1.0, "repliees", "rentrees", 4); R = 0.62; nature(15, 118); D.rotation_euler = (math.radians(24), math.radians(5), 0)
    camera((34.5, -26.5, 7.8), (-.5, -.4, .7), 50, 7, (4, -1.5, .5)); lampe((26, -34, 14), (0, 0, 0), 30, 5000, (.85, .93, 1)); s.view_settings.exposure = .3
elif sc == "plie":
    D = drone(0.0, "pretes", "sorties", -4); R = 0.8
    monde((.55, .65, .78), .22)
    m = mat("Bois", (.2, .1, .05), .42); b = m.node_tree.nodes["Principled BSDF"]; c = N(m, "ShaderNodeTexCoord"); mp = N(m, "ShaderNodeMapping"); mp.inputs["Scale"].default_value = (.05, 1.1, 1)
    L(m, c.outputs["Object"], mp.inputs["Vector"]); no = N(m, "ShaderNodeTexNoise"); no.inputs["Scale"].default_value = 1.6; no.inputs["Detail"].default_value = 9; no.inputs["Distortion"].default_value = .6; L(m, mp.outputs[0], no.inputs["Vector"])
    L(m, rampe(m, no.outputs["Fac"], (.30, (.045, .020, .010)), (.52, (.13, .060, .028)), (.72, (.24, .12, .058))).outputs[0], b.inputs["Base Color"])
    objet("Table", [(-90, -90, -3.62), (90, -90, -3.62), (90, 90, -3.62), (-90, 90, -3.62)], [(0, 1, 2, 3)], m, None)
    pa = mat("Papier", (.78, .74, .66), .85); f = objet("Feuille", [(-14, -10.8, 0), (14, -10.8, 0), (14, 10.8, 0), (-14, 10.8, 0)], [(0, 1, 2, 3)], pa, None); f.location = (0, 0, -3.60); f.rotation_euler.z = .05
    f.modifiers.new("ep", "SOLIDIFY").thickness = .03
    cr = tube("Main tracée au crayon", [(y - 11.2, -x, .025) for x, y in main_tracee()], .045, mat("Crayon", (.03, .03, .035), .6), f, n=8)
    lampe((-16, 24, 30), (0, 0, 0), 16, 17000, (1, .90, .76)); lampe((-26, -26, 16), (0, 0, 0), 24, 7000, (.72, .86, 1)); lampe((30, -6, 14), (0, 0, 0), 14, 3000)
    camera((22, -19, 23), (.1, .1, -1.7), 58, 14, (3, -1, 0))
elif sc == "plongee":
    D = drone(0.34, "repliees", "rentrees", 0); R = 1.25; nature(22, 100, 9000); D.rotation_euler = (math.radians(-20), math.radians(62), math.radians(-12))
    camera((29, -37, 8), (-.8, 0, 2.4), 60, 7, (0, -2, 0)); lampe((15, -35, 0), (0, 0, 0), 25, 4500, (.85, .93, 1)); s.view_settings.exposure = .3
elif sc == "macro":
    D = drone(1.0, "repliees", "rentrees", 0); R = 0.75; nature(24, 200)
    camera((5.6, 2.6, 7.6), (-.2, 9.6, 2.3), 60, 16, (.4, 8.2, 2.35)); lampe((12, 20, 14), (0, 9, 2), 10, 1500, (1, .92, .8)); s.view_settings.exposure = .3
elif sc in ("dessus_plie", "dessus_ouvert"):
    o = sc.endswith("ouvert"); D = drone(1.0 if o else 0.0, "repliees" if o else "pretes", "rentrees" if o else "sorties", 0); R = .64
    monde((.8, .88, .95), .9); s.render.film_transparent = True
    lampe((-15, 15, 40), (0, 0, 0), 25, 16000); c = camera((0, 0, 60), (0, 0, 0), 50); c.rotation_euler = (0, 0, -math.pi / 2); c.location = (-.6, 0, 60); c.data.type = "ORTHO"; c.data.ortho_scale = 33
    s.render.image_settings.color_mode = "RGBA"
if out.endswith(".blend"):
    bpy.ops.wm.save_as_mainfile(filepath=out, compress=True); sys.exit()
s.render.resolution_x = larg; s.render.resolution_y = int(larg * R); s.cycles.samples = ech
s.render.filepath = out; s.render.image_settings.file_format = "PNG"; bpy.ops.render.render(write_still=True)
