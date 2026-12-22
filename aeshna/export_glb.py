"""Version légère du drone pour le sandbox : sandbox/drone.glb. Les ailes sont calculées dans la page, avec les mêmes formules que modele3d.Aile."""
import os, sys; ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ICI)
import modele3d as M; from modele3d import *
vide(); _e, _t, _tb = M.ecailles, M.tour, M.tube
M.ecailles = lambda st, p, rnd, **k: _e(st, p, rnd, **{**k, "fin": 2, "pas": k.get("pas", .135) * 1.55, "lon": k.get("lon", .25) * 1.5, "lar": k.get("lar", .21) * 1.45})
_l = M.loft; M.loft = lambda nom, st, *a, **k: _l(nom, [(x, w * .92, h * .92, z) for x, w, h, z in st] if nom == "Thorax" or nom.startswith("Anneau") else st, *a, **k)      # rentre la coque sous les écailles allégées
M.tour = lambda *a, **k: _t(*a, **{**k, "n": 20})
def tube_leger(*a, **k):
    o = _tb(*a, **{**k, "n": 5}); o.data.bevel_resolution = 1; return o
M.tube = tube_leger; M.aile = lambda *a: None
_bi = bpy.ops.mesh.primitive_ico_sphere_add
M.drone(1.0, "pretes", "sorties", 0); bpy.context.view_layer.update()
sorties = [o for o in bpy.data.objects if o.name.startswith(("Patte", "Coussinet"))]
for o in sorties: o["g"] = "pattes_sorties"
av = set(bpy.data.objects); 
for sx in (1, -1):
    for sy in (1, -1):
        o = M.tube("Patte r", [(sx * 1.0, sy * .8, -1.0), (sx * .6 - .3, sy * 1.15, -1.45), (sx * .4 - 1.2, sy * .95, -1.62), (sx * .4 - 2.4, sy * .6, -1.35)], [.10, .085, .07, .05], mat_carbone(), None); o["g"] = "pattes_rentrees"
tete = bpy.data.objects["Tête (nacelle caméra)"]; dg = bpy.context.evaluated_depsgraph_get(); G = {}
pales = [o for o in bpy.data.objects if o.name.startswith("Pale")]
def maille(o, mw):
    e = o.evaluated_get(dg); me = bpy.data.meshes.new_from_object(e, depsgraph=dg); me.transform(mw); return me
for o in list(bpy.data.objects):
    if o.type not in ("MESH", "CURVE") or o.name.startswith("Axe pale"): continue
    if o in pales: continue
    g = o.get("g") or ("tete" if o.parent == tete else "corps")
    if o.name.startswith(("Oeil", "Crâne", "Coussinet", "Lentille")): 
        d = o.modifiers.new("d", "DECIMATE"); d.ratio = .06 if not o.name.startswith("Coussinet") else .2; bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
    mw = (tete.matrix_world.inverted() @ o.matrix_world) if g == "tete" else o.matrix_world
    G.setdefault(g, []).append(maille(o, mw))
G["pale_p"] = [maille(pales[0], Matrix())]; G["pale_m"] = [maille(pales[2], Matrix())]      # bras avant gauche (sens +), avant droit (sens -)
simple = {"Ecailles": ((1, 1, 1), .38, .3), "Carbone": ((.03, .031, .036), .35, .2), "Oeil": ((.01, .10, .12), .14, .4)}
for n, (c, r_, m_) in simple.items():
    m = bpy.data.materials[n]; m.node_tree.nodes.clear(); b = m.node_tree.nodes.new("ShaderNodeBsdfPrincipled"); o = m.node_tree.nodes.new("ShaderNodeOutputMaterial"); m.node_tree.links.new(b.outputs[0], o.inputs[0])
    b.inputs["Base Color"].default_value = (*c, 1); b.inputs["Roughness"].default_value = r_; b.inputs["Metallic"].default_value = m_
bpy.ops.object.select_all(action="DESELECT"); fin = []
for g, L_ in G.items():
    obs = []
    for me in L_:
        if "teinte" not in me.color_attributes:
            a = me.color_attributes.new("teinte", "FLOAT_COLOR", "POINT"); a.data.foreach_set("color", np.ones(len(me.vertices) * 4, dtype=np.float32))
        me.color_attributes.active_color = me.color_attributes["teinte"]
        for u in list(me.uv_layers): me.uv_layers.remove(u)
        o = bpy.data.objects.new(g, me); bpy.context.scene.collection.objects.link(o); obs.append(o)
    bpy.ops.object.select_all(action="DESELECT")
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = g; o.data.name = g; fin.append(o); print(g, len(o.data.vertices), len(o.data.polygons))
bpy.ops.object.select_all(action="DESELECT")
for o in fin: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(ICI, "sandbox", "drone.glb"), use_selection=True, export_yup=True, export_vertex_color="ACTIVE", export_animations=False, export_texcoords=False, export_apply=False)
