"""Mesure le modèle 3D : dimensions, surface d'aile, cellules, garde entre hélices et ailes."""
import os, sys, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from modele3d import *
def points(o, dg):
    e = o.evaluated_get(dg); m = e.to_mesh(); p = np.array([o.matrix_world @ v.co for v in m.vertices]) if len(m.vertices) else np.zeros((0, 3)); e.to_mesh_clear(); return p
def aire_xy(o):
    return sum(abs(((o.data.vertices[f.vertices[1]].co - o.data.vertices[f.vertices[0]].co).cross(o.data.vertices[f.vertices[2]].co - o.data.vertices[f.vertices[0]].co)).z) / 2
             + abs(((o.data.vertices[f.vertices[2]].co - o.data.vertices[f.vertices[0]].co).cross(o.data.vertices[f.vertices[3]].co - o.data.vertices[f.vertices[0]].co)).z) / 2 for f in o.data.polygons)
R = {}
for nom, ouv, he, pa in (("plie", 0.0, "pretes", "sorties"), ("ouvert", 1.0, "repliees", "rentrees")):
    vide(); drone(ouv, he, pa); bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
    obs = [o for o in bpy.data.objects if o.type in ("MESH", "CURVE")]; pts = {o.name: points(o, dg) for o in obs}
    ailes = np.concatenate([p for n, p in pts.items() if n.startswith("Aile")]); reste = np.concatenate([p for n, p in pts.items() if not n.startswith("Aile") and not n.startswith("Pale")])
    # emprise : hélices = disques pleins de rayon R_HEL si elles tournent
    disq = np.array([(sx * MOT[0] + R_HEL * math.cos(a), sy * MOT[1] + R_HEL * math.sin(a), 1.0) for sx in (1, -1) for sy in (1, -1) for a in np.linspace(0, 6.283, 90)])
    tout = np.concatenate([ailes, reste] + ([disq] if ouv == 0 else [np.concatenate([p for n, p in pts.items() if n.startswith("Pale")])]))
    d = tout.max(0) - tout.min(0)
    garde = min(np.min(np.hypot(ailes[:, 0] - sx * MOT[0], ailes[:, 1] - sy * MOT[1])) - R_HEL for sx in (1, -1) for sy in (1, -1))
    corps = min(np.min(np.hypot(q[:, 0] - sx * MOT[0], q[:, 1] - sy * MOT[1])) - R_HEL for sx in (1, -1) for sy in (1, -1) for q in [np.concatenate([p for n, p in pts.items() if n.split(".")[0] in ("Thorax", "Oeil", "Crâne", "Ecailles corps") or n.startswith(("Anneau", "Ecailles anneau")) and not n.startswith("Anneau moteur")])])
    R[nom] = dict(long_cm=d[0], large_cm=d[1], haut_cm=d[2], garde_aile_helice_mm=10 * garde, garde_corps_helice_mm=10 * corps)
    if ouv: 
        S = sum(aire_xy(o) for o in obs if o.name.endswith("film")); C = sum(aire_xy(o) for o in obs if o.name.endswith("cellules solaires")); R[nom].update(S_cm2=S, cellules_cm2=C, couverture=C / S)
    # aile la plus basse au-dessus des disques d'hélices, moins le haut des pales
    zp = max(p[:, 2].max() for n, p in pts.items() if n.startswith("Pale")); dd = np.min([np.hypot(ailes[:, 0] - sx * MOT[0], ailes[:, 1] - sy * MOT[1]) for sx in (1, -1) for sy in (1, -1)], 0)
    pres = ailes[dd < R_HEL + .3]; R[nom]["garde_verticale_mm"] = 10 * (pres[:, 2].min() - zp) if len(pres) else 99
    bl = min(((np.hypot(p[:, 0] - sx * MOT[0], p[:, 1] - sy * MOT[1])).max() for sx in (1, -1) for sy in (1, -1) for n, p in pts.items() if n.startswith("Pale")))
    R[nom]["rayon_helice_reel_cm"] = bl
R = {k: {a: round(float(b), 2) for a, b in v.items()} for k, v in R.items()}
print(json.dumps(R, indent=1)); json.dump(R, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "mesures.json"), "w"), indent=1)
