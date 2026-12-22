"""Contours des ailes de la Vanesse (mm), x vers l'avant, y vers l'extérieur, et leurs textures : cellules solaires posées comme des écailles."""
import numpy as np, os, json
from PIL import Image, ImageDraw, ImageFilter
ICI = os.path.dirname(os.path.abspath(__file__))
def lisse(P, n=14):
    P = np.array(P, float); m = len(P); out = []
    for i in range(m):
        a, b, c, d = P[i - 1], P[i], P[(i + 1) % m], P[(i + 2) % m]
        for t in np.linspace(0, 1, n, endpoint=False): out.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out)
AV = [(20, 3.5), (29, 14), (38, 34), (43.5, 55), (44.5, 73), (41, 88), (34, 97.5), (26.5, 100), (20, 96.5), (15, 90), (12, 82), (7, 73), (1.5, 64), (-3, 52), (-6, 38), (-7, 24), (-5, 11), (-1, 3.5)]
AR = [(3, 3.5), (6, 16), (5, 34), (1, 52), (-5, 67), (-14, 76.5), (-24, 79), (-33, 74.5), (-39, 65), (-43.5, 53), (-46.5, 41), (-49, 30), (-54, 21.5), (-63, 16.5), (-75, 15), (-83, 13.5), (-85.5, 11), (-83, 8.6), (-74, 8.2), (-62, 8.4), (-50, 7), (-34, 4.4), (-15, 3.5)]
AV = [(4 + (x - 4) * 1.17, y) for x, y in AV]; AR = [(-8 + (x + 8) * (1.2 if x > -50 else 1.2 - .012 * (-50 - x) * .55), min(y * 1.05, 83) if y > 30 else y) for x, y in AR]
aire = lambda p: abs(np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1])) / 2
AVL, ARL = lisse(AV), lisse(AR)
def bords(p, y):
    a, b = p, np.roll(p, -1, 0); k = ((a[:, 1] <= y) & (b[:, 1] > y)) | ((b[:, 1] <= y) & (a[:, 1] > y)); a, b = a[k], b[k]
    if not len(a): return None
    x = a[:, 0] + (y - a[:, 1]) / (b[:, 1] - a[:, 1]) * (b[:, 0] - a[:, 0]); return x.min(), x.max()
def nervures(avant):
    """Départ à la racine, courbes vers le bord : chaque nervure est un tube creux et un fil électrique."""
    if avant: r, B = (10, 4), [(50.2, 78), (42.6, 95.5), (31, 99.5), (17.5, 91), (7.7, 73.5), (-2.4, 57), (-7.7, 38)]
    else: r, B = (-4, 4), [(3, 45), (-6, 68), (-24, 78.5), (-37, 69), (-44.8, 48), (-49, 30), (-80, 11.6)]
    L = []
    for i, b in enumerate(B):
        r_, b_ = np.array(r, float), np.array(b, float); u = i / (len(B) - 1); c = r_ * .5 + b_ * .5 + np.array([9 * (1 - u) - 1, 0]) + (np.array([4, 0]) if avant and i == 0 else 0); t = np.linspace(0, 1, 40)[:, None]; L.append((1 - t) ** 2 * r_ + 2 * t * (1 - t) * c + t * t * b_)
    tr = [(0, 1, .62), (1, 2, .66), (2, 3, .62), (3, 4, .58), (4, 5, .55), (5, 6, .5)]; return L, [np.array([L[a][int(39 * k)], (L[a][int(39 * k)] + L[b][int(39 * k)]) / 2 + np.array([1.2, 0]), L[b][int(39 * k)]]) for a, b, k in tr]
MM = .03      # mm par pixel
def cadre(avant): return (-12., 54.) if avant else (-98., 12.)
def texture(avant, graine=1):
    rng = np.random.default_rng(graine); p = AVL if avant else ARL; x0, x1 = cadre(avant); W, H = int(102 / MM), int((x1 - x0) / MM); T = lambda q: [(float(y) / MM, float(x1 - x) / MM) for x, y in q]
    masque = Image.new("L", (W, H), 0); ImageDraw.Draw(masque).polygon(T(p), fill=255); marge = np.array(masque.resize((W // 4, H // 4)).filter(ImageFilter.GaussianBlur(17)).resize((W, H))) / 255.
    col = Image.new("RGB", (W, H), (26, 15, 9)); hau = Image.new("L", (W, H), 90); rug = Image.new("L", (W, H), 175); dc, dh, dr = ImageDraw.Draw(col), ImageDraw.Draw(hau), ImageDraw.Draw(rug)
    rac = np.array([10, 4] if avant else [-4, 4], float); dedans = lambda x, y: 0 <= int((x1 - x) / MM) < H and 0 <= int(y / MM) < W and marge[int((x1 - x) / MM), int(y / MM)]
    def orange(x, y):      # bande orangée de la belle-dame, là où il n'y a pas de cellule
        r = np.hypot(x - rac[0], y - rac[1]); o = .8 * np.sin(y * .9) + .7 * np.sin(x * 1.3 + y * .4)
        return (abs(r - (55 + o - .12 * (x - 15))) < 4.3 if avant else abs(r - (59.5 + o)) < 3.4 and x > -60) or r < 9.5 + o
    ntot = ncel = 0
    pas, lar = 2.7, 4.3
    for x in np.arange(x0, x1 + 4, pas):      # de l'arrière vers l'avant : chaque rang recouvre le suivant, comme des tuiles
        k = int(round((x - x0) / pas))
        for y in np.arange(2 + (k % 2) * lar / 2, 101, lar):
            xx = x + 3.2 * np.sin(y / 34) ; m = dedans(xx, y)
            if m < .80 or orange(xx, y): continue
            ncel += 1; c = np.array([9, 19, 46]) * (.75 + .5 * rng.random()) + np.array([0, 9, 16]) * rng.random() ** 2 + (np.array([14, 0, 22]) if rng.random() < .12 else 0); a, b = lar / 2 * .97, pas * 1.28
            ec = [(xx + b * .55, y - a), (xx + b * .55, y + a)] + [(xx - b * .30 - b * .28 * np.sin(t), y + a * np.cos(t)) for t in np.linspace(0, np.pi, 9)]
            dc.polygon(T(ec), fill=tuple(int(v) for v in c)); dh.polygon(T(ec), fill=int(150 + 25 * rng.random())); dr.polygon(T(ec), fill=int(38 + 22 * rng.random())); q = T(ec[2:]); dc.line(q, fill=(70, 96, 128), width=3); dh.line(q, fill=225, width=4)
            for s in (-.5, .5): dc.line(T([(xx + b * .5, y + s * a), (xx - b * .42, y + s * a)]), fill=(112, 104, 84), width=2)
    for x in np.arange(x0, x1, .62):      # écailles de pigment ailleurs
        for y in np.arange(2 + (int(x / .62) % 2) * .25, 101, .5):
            x_, y_ = x + rng.normal(0, .08), y + rng.normal(0, .06); m = dedans(x_, y_)
            if m < .16: continue
            o = orange(x_, y_); r = np.hypot(x_ - rac[0], y_ - rac[1])
            if m >= .80 and not o: continue
            v = .72 + .45 * rng.random(); c = np.array([222, 92, 20]) * v if o and m > .5 else np.array([42, 24, 14]) * v
            if m < .34: c = np.array([206, 190, 160]) * v if int(np.arctan2(x_ - rac[0], y_ - rac[1]) * 21) % 2 else c
            dc.polygon(T([(x_ + .5, y_ - .24), (x_ + .5, y_ + .24), (x_ - .25, y_ + .2), (x_ - .42, y_), (x_ - .25, y_ - .2)]), fill=tuple(int(min(255, z)) for z in c)); dh.point(T([(x_, y_)]), fill=int(80 + 60 * rng.random()))
    def tache(x, y, r, c, r2=None):
        dc.ellipse([(y - (r2 or r)) / MM, (x1 - x - r) / MM, (y + (r2 or r)) / MM, (x1 - x + r) / MM], fill=c)
    if avant:
        for x, y, r, r2 in [(43, 82, 2.0, 2.7), (36, 87, 1.7, 2.0), (29, 90.5, 1.6, 1.7), (22.5, 88.5, 1.2, 1.3), (40, 90.5, 1.0, 1.0)]: tache(x, y, r + .35, (24, 14, 9), r2 + .35); tache(x, y, r, (238, 232, 218), r2)
    else:
        for x, y, r in [(-21, 69.5, 2.6), (-32, 65, 2.7), (-40.5, 55.5, 2.6), (-46.5, 44.5, 2.5), (-50.5, 33, 2.3)]: tache(x, y, r + 1.0, (206, 92, 24)); tache(x, y, r + .35, (14, 9, 8)); tache(x, y, r * .72, (52, 120, 196)); tache(x + .5, y - .5, r * .22, (225, 238, 250))
    L, tr = nervures(avant)
    for i, q in enumerate(L + tr):
        w = [(1.25 if i == 0 else .95) * (1 - .55 * t) if i < len(L) else .42 for t in np.linspace(0, 1, len(q))]
        for a, b, ww in zip(q[:-1], q[1:], w): dc.line(T([a, b]), fill=(20, 13, 10), width=max(2, int(ww / MM))); dr.line(T([a, b]), fill=95, width=max(2, int(ww / MM)))
    n = "av" if avant else "ar"; d = os.path.join(ICI, "textures"); os.makedirs(d, exist_ok=True); g = np.array(col).astype(float); g *= 1 + rng.normal(0, .035, g.shape[:2])[..., None]; Image.fromarray(np.clip(g, 0, 255).astype("uint8")).save(f"{d}/{n}_couleur.png"); hau.filter(ImageFilter.GaussianBlur(1.2)).save(f"{d}/{n}_relief.png"); rug.save(f"{d}/{n}_rugueux.png")
    return ncel * pas * lar / 100
if __name__ == "__main__":
    a, b = aire(AVL) / 100, aire(ARL) / 100; ys = np.linspace(4, 99, 380); rec = sum(max(0, bords(ARL, y)[1] - bords(AVL, y)[0]) if bords(ARL, y) and bords(AVL, y) else 0 for y in ys) * (ys[1] - ys[0]) / 100; ca, cb = texture(True), texture(False, 2); tot = 2 * (a + b - rec)
    print(f"aile avant {a:.1f} cm2, arrière {b:.1f}, recouvrement {rec:.1f}, total des deux côtés {tot:.0f} cm2 (visé 170) ; cellules {2 * (ca + cb):.0f} cm2 soit {200 * (ca + cb) / tot:.0f} % (visé 85)"); json.dump({"S_cm2": tot, "cellules_cm2": 2 * (ca + cb)}, open(ICI + "/mesures.json", "w"))
