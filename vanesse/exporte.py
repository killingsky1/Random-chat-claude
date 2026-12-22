"""Prépare le sandbox : sandbox/ailes.js (maillage des ailes), sandbox/*.jpg (textures), sandbox/meteo.js (année 2025, 3 stations, 5 lettres par heure)."""
import json, numpy as np, os; from PIL import Image; import modele3d as M, formes as F; from mathutils import Vector, geometry
ICI = os.path.dirname(os.path.abspath(__file__)); D = {}
for avant in (True, False):
    P = (F.AVL if avant else F.ARL)[::4]; x0, x1 = F.cadre(avant); b2 = [Vector(p) for p in P]; pts = list(b2)
    for x in np.arange(x0, x1, 6):
        for y in np.arange(4, 100, 6):
            b = F.bords(P, y)
            if b and b[0] + 2.2 < x < b[1] - 2.2: pts.append(Vector((x, y)))
    V, _, T, *_ = geometry.delaunay_2d_cdt(pts, [], [list(range(len(b2)))], 1, 1e-4); D["av" if avant else "ar"] = {"v": [round(c, 2) for p in V for c in (p[0], p[1], M.zaile(p[0], p[1], avant))], "uv": [round(c, 4) for p in V for c in (p[1] / 102, (p[0] - x0) / (x1 - x0))], "f": [i for t in T for i in t]}; n = "av" if avant else "ar"; im = Image.open(f"{ICI}/textures/{n}_couleur.png"); im.resize((1024, int(1024 * im.height / im.width)), Image.LANCZOS).save(f"{ICI}/sandbox/{n}.jpg", quality=88); print(n, len(V), "points", len(T), "faces")
open(ICI + "/sandbox/ailes.js", "w").write("self.AILES=" + json.dumps(D, separators=(",", ":")) + ";\n")
c = lambda v: chr(35 + int(min(91, max(0, round(v))))) ; c2 = lambda s: s.replace("\\", "~"); R = {}
for v, lat in (("sherbrooke", 45.4), ("madeleine", 47.4), ("septiles", 50.2)):
    m = json.load(open(f"{ICI}/../aeshna/infini/meteo/{v}.json")); n = len(m["vent"]); R[v] = {"ville": m["ville"], "lat": lat, "n": n, "vent": c2("".join(c(x * 4) for x in m["vent"])), "soleil": c2("".join(c(x / 11) for x in m["soleil"])), "pluie": c2("".join(c(x * 10) for x in m["pluie"])), "temp": c2("".join(c(x + 45) for x in m["temp"])), "mal": "".join(str(int(bool(m["givre"][i])) + 2 * int(bool(m["orage"][i]))) for i in range(n))}
open(ICI + "/sandbox/meteo.js", "w").write("/* relevés horaires 2025 d'Environnement Canada ; soleil calculé. vent m/s x4, soleil W/m2 /11, pluie mm x10, temp +45 */\n(()=>{const M=" + json.dumps(R, ensure_ascii=False, separators=(",", ":")) + ";if(typeof module!=='undefined')module.exports=M;else self.METEO=M;})();\n")
