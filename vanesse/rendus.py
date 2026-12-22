"""Rendus : python rendus.py SCENE largeur échantillons sortie [graine]"""
import sys; from modele3d import *
sc, larg, ech, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), os.path.abspath(sys.argv[4]); s = vide(); rng = np.random.default_rng(7)
def ciel(h, az, f=.09, taille=1.2):
    w = bpy.data.worlds.new("Ciel"); s.world = w; w.use_nodes = True; nt = w.node_tree; k = nt.nodes.new("ShaderNodeTexSky"); k.sky_type = "MULTIPLE_SCATTERING"; k.sun_elevation = math.radians(h); k.sun_rotation = math.radians(az); k.sun_disc = True; k.sun_size = math.radians(taille); nt.links.new(k.outputs[0], nt.nodes["Background"].inputs[0]); nt.nodes["Background"].inputs[1].default_value = f
def translu(m, k=.4):
    nt = m.node_tree; b = nt.nodes["Principled BSDF"]; t = N(m, "ShaderNodeBsdfTranslucent"); t.inputs[0].default_value = b.inputs["Base Color"].default_value; x = N(m, "ShaderNodeMixShader"); x.inputs[0].default_value = k; L(m, b.outputs[0], x.inputs[1]); L(m, t.outputs[0], x.inputs[2]); L(m, x.outputs[0], nt.nodes["Material Output"].inputs["Surface"]); return m
def brin(nom, h, m, n=26, l=.28):
    V, FA = [], []
    for k in range(n):
        a, r, H_, w, co = rng.uniform(0, 6.28), rng.uniform(0, 3.2), h * rng.uniform(.55, 1.1), l * rng.uniform(.6, 1.3), rng.uniform(.1, .5); x, y = r * math.cos(a), r * math.sin(a); b = rng.uniform(0, 6.28); i0 = len(V)
        for t in np.linspace(0, 1, 7): c = co * H_ * t * t; V += [(x + c * math.cos(a) - w * (1 - t) * math.sin(b), y + c * math.sin(a) + w * (1 - t) * math.cos(b), H_ * t), (x + c * math.cos(a) + w * (1 - t) * math.sin(b), y + c * math.sin(a) - w * (1 - t) * math.cos(b), H_ * t)]
        FA += [(i0 + 2 * i, i0 + 2 * i + 1, i0 + 2 * i + 3, i0 + 2 * i + 2) for i in range(6)]
    o = objet(nom, V, FA, m, None); o.location.z = -1e5; return o
def fleur(nom, h, mt, mc, mp, n=13, r=1.5):
    V, FA = [], []
    for k in range(n):
        a = 2 * math.pi * k / n + rng.normal(0, .08); L_ = r * rng.uniform(.85, 1.1); i0 = len(V)
        for t, w in ((.15, .06), (.4, .20), (.7, .24), (.92, .15), (1, .02)): x = L_ * t; z = h + .25 * math.sin(t * 2.4) - .1; w *= r / 1.5; V += [(x * math.cos(a) - w * math.sin(a), x * math.sin(a) + w * math.cos(a), z), (x * math.cos(a) + w * math.sin(a), x * math.sin(a) - w * math.cos(a), z)]
        FA += [(i0 + 2 * i, i0 + 2 * i + 1, i0 + 2 * i + 3, i0 + 2 * i + 2) for i in range(4)]
    o = objet(nom, V, FA, mp, None); bpy.ops.mesh.primitive_uv_sphere_add(radius=.36 * r / 1.5, location=(0, 0, h)); c = bpy.context.object; c.scale.z = .6; c.data.materials.append(mc); c.parent = o; q = tube(nom + " tige", [(0, 0, 0), (.4, .2, h * .5), (0, 0, h)], [.10, .08, .06], mt, o); o.location.z = -1e5; return [o, c, q]
def copie(gr, loc, rot, e):
    gr = gr if isinstance(gr, list) else [gr]; p = gr[0].copy(); bpy.context.scene.collection.objects.link(p); p.location = loc; p.rotation_euler = (rng.normal(0, .12), rng.normal(0, .12), rot); p.scale = (e,) * 3
    for c in gr[1:]: q = c.copy(); bpy.context.scene.collection.objects.link(q); q.parent = p
def pre(sol, cx, cy, ang, demi, r0, r1, n):      # une prairie devant l'objectif, dans un éventail
    mg = [translu(mat(f"Herbe {i}", c, .5)) for i, c in enumerate([(.085, .17, .025), (.14, .20, .035), (.20, .19, .06), (.05, .12, .03)])]; H_ = [brin(f"Touffe {i}", h, m) for i, (h, m) in enumerate(zip((17, 23, 28, 14), mg))]; ti = mat("Tige", (.09, .16, .04), .5)
    FL = [fleur("Marguerite", 24, ti, mat("Coeur", (.80, .46, .03), .7), translu(mat("Pétale blanc", (.82, .80, .76), .5))), fleur("Rudbeckie", 27, ti, mat("Coeur brun", (.05, .02, .01), .8), translu(mat("Pétale jaune", (.85, .42, .02), .5)), 14, 1.9), fleur("Aster", 20, ti, mat("Coeur jaune", (.8, .5, .05), .7), translu(mat("Pétale mauve", (.36, .18, .62), .5)), 18, 1.2)]
    objet("Terre", [(-4e4, -4e4, sol), (4e4, -4e4, sol), (4e4, 4e4, sol), (-4e4, 4e4, sol)], [(0, 1, 2, 3)], mat("Terre", (.075, .115, .03), .9), None)
    for i in range(n):
        r = r0 * (r1 / r0) ** rng.uniform(0, 1) ** .8; a = ang + rng.uniform(-demi, demi); x, y = cx + r * math.cos(a), cy + r * math.sin(a); copie(H_[rng.integers(4)], (x, y, sol), rng.uniform(0, 6.3), rng.uniform(.8, 1.3) * (1 + r / 1500))
        if i % 5 == 0: copie(FL[int(rng.choice([0, 1, 1, 2]))], (x + 4, y - 3, sol), rng.uniform(0, 6.3), rng.uniform(.8, 1.25))
def foret(sol, cx, cy, ang, demi, d):
    for i in range(240):
        a = ang + rng.uniform(-demi, demi); r = d * rng.uniform(1, 1.5); R_ = rng.uniform(.05, .11) * d; bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=R_, location=(cx + r * math.cos(a), cy + r * math.sin(a), sol + R_ * .9)); o = bpy.context.object; o.scale.z = 1.35; o.data.materials.append(mat(f"Feuillage {i % 4}", [(.07, .13, .03), (.10, .16, .035), (.20, .13, .03), (.06, .11, .035)][i % 4], .9))
H, W = None, None; ratio = .625
if sc == "vol":
    T, _, _ = drone(.93, tourne=True, flex=.10, pale=.6, tete=-6); T.rotation_euler = (math.radians(30), math.radians(5), math.radians(-14)); T.location = (0, 0, 0); s.frame_set(1); s.render.use_motion_blur = True; s.render.motion_blur_shutter = 1.0
    c = (27, -23, 8.6); a = math.atan2(23, -27); ciel(17, 38, .11); pre(-34, c[0], c[1], a, .62, 45, 1500, 2600); foret(-34, c[0], c[1], a, .7, 4200); camera(c, (-.4, .2, .5), 47, 7, (2.2, -1.2, .4)); lampe((18, -30, 26), (0, 0, 0), 24, 5600, (1, .95, .88)); s.view_settings.exposure = .35
elif sc == "pose":
    T, _, _ = drone(.30, "sorties", flex=.05, tete=10, ouv_ar=.24); T.location = (0, 0, 2.06); T.rotation_euler = (0, math.radians(-4), 0); ec = mat("Écorce", (.13, .085, .055), .9); b = ec.node_tree.nodes["Principled BSDF"]; no = N(ec, "ShaderNodeTexNoise"); no.inputs["Scale"].default_value = .9; tc = N(ec, "ShaderNodeTexCoord"); mp_ = N(ec, "ShaderNodeMapping"); mp_.inputs["Scale"].default_value = (.35, 2.2, 2.2); L(ec, tc.outputs["Object"], mp_.inputs[0]); L(ec, mp_.outputs[0], no.inputs["Vector"]); no.inputs["Detail"].default_value = 11; bu = N(ec, "ShaderNodeBump"); bu.inputs["Distance"].default_value = .35; L(ec, no.outputs[0], bu.inputs["Height"]); L(ec, bu.outputs[0], b.inputs["Normal"]); r = N(ec, "ShaderNodeValToRGB"); r.color_ramp.elements[0].color = (.035, .022, .015, 1); r.color_ramp.elements[1].color = (.30, .22, .16, 1); r.color_ramp.elements[0].position = .35; r.color_ramp.elements[1].position = .68; L(ec, no.outputs[0], r.inputs[0]); L(ec, r.outputs[0], b.inputs["Base Color"])
    tube("Branche", [(-60, 6, -4), (-22, 1.5, -2.2), (0, 0, -1.95), (22, -1, -1.5), (60, -7, 3)], [2.4, 2.0, 1.95, 1.7, 1.3], ec, None, n=30); tube("Rameau", [(12, -.8, -1), (17, 3, 2.5), (24, 6, 8)], [.55, .4, .22], ec, None); ciel(28, 60, .10); c = (20, -27, 9); a = math.atan2(27, -20); pre(-95, c[0], c[1], a, .6, 160, 1500, 700); foret(-95, c[0], c[1], a, .8, 1800); camera(c, (-.4, 0, 4.6), 58, 6, (1.4, -1.5, 3.2)); lampe((24, -22, 24), (0, 0, 3), 16, 5200, (1, .94, .86)); s.view_settings.exposure = .35; ratio = .75
elif sc == "macro":
    T, _, _ = drone(1.0, flex=.1, tete=-4, duv=9000); T.rotation_euler = (math.radians(4), 0, 0); ciel(35, 80, .10); c = (8.8, -5.6, 5.2); a = math.atan2(5.6, -8.8); pre(-40, c[0], c[1], a, .7, 60, 900, 900); camera(c, (2.1, 1.0, .35), 68, 11, (3.1, .1, .35)); lampe((14, 4, 12), (2, 0, 0), 8, 1500, (1, .93, .85)); s.view_settings.exposure = .2
elif sc == "plan":
    T, _, _ = drone(1.0); w = bpy.data.worlds.new("m"); s.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .9; s.render.film_transparent = True; o = camera((-2, 0, 60), (-2, 0, 0), 50); o.data.type = "ORTHO"; o.data.ortho_scale = 24; o.rotation_euler = (0, 0, -math.pi / 2); lampe((20, 14, 40), (0, 0, 0), 25, 30000); [setattr(o, 'visible_glossy', False) for o in bpy.data.objects if o.type == 'LIGHT']; ratio = 1
s.render.resolution_x = larg; s.render.resolution_y = int(larg * ratio); s.cycles.samples = ech; s.render.filepath = out; s.render.image_settings.file_format = "PNG" if out.endswith("png") else "JPEG"; s.render.image_settings.quality = 92; bpy.ops.render.render(write_still=True)
