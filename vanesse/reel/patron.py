"""Patron 1:1 à imprimer, papier Lettre : page 1 les deux pièces, page 2 le montage et la feuille de mesures. python patron.py -> PATRON.pdf + apercu"""
import os, json, numpy as np; from PIL import Image, ImageDraw, ImageFont
ICI = os.path.dirname(os.path.abspath(__file__)); g = json.load(open(os.path.join(ICI, "gabarit.json"))); DPI = 300; k = DPI / 25.4; W, H = int(8.5 * DPI), int(11 * DPI)
def police(t, gras=False): return ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf" % ("-Bold" if gras else ""), int(t * k))
N, GR, OR, BL, FD = "#1a1a1a", "#8a8a8a", "#c4500c", "#1f5fa8", "#dddddd"
class Page:
    def __init__(s): s.im = Image.new("RGB", (W, H), "white"); s.d = ImageDraw.Draw(s.im)
    def p(s, P): return [(x * k, y * k) for x, y in P]
    def ligne(s, P, c=N, e=.35, tiret=None):
        Q = np.array(s.p(P))
        if not tiret: s.d.line([tuple(q) for q in Q], fill=c, width=max(1, int(e * k)), joint="curve"); return
        on, off = tiret[0] * k, tiret[1] * k; reste, trace = on, True
        for a, b in zip(Q[:-1], Q[1:]):
            L = np.hypot(*(b - a)); u = (b - a) / max(L, 1e-9); t = 0
            while t < L - 1e-6:
                h = min(reste, L - t)
                if trace: s.d.line([tuple(a + u * t), tuple(a + u * (t + h))], fill=c, width=max(1, int(e * k)))
                t += h; reste -= h
                if reste <= 1e-6: trace = not trace; reste = on if trace else off
    def rond(s, x, y, r, c=N, e=.3, fond=None): s.d.ellipse([(x - r) * k, (y - r) * k, (x + r) * k, (y + r) * k], outline=c, width=int(e * k), fill=fond)
    def txt(s, x, y, t, taille=3.2, c=N, gras=False, anc="la"): s.d.text((x * k, y * k), t, font=police(taille, gras), fill=c, anchor=anc)
    def bloc(s, x, y, t, larg, taille=3.2, c=N, inter=1.35, gras=False):
        f = police(taille, gras); mots, li = t.split(" "), ""
        for m in mots:
            if f.getlength(li + " " + m) > larg * k and li: s.txt(x, y, li, taille, c, gras); y += taille * inter; li = m
            else: li = (li + " " + m).strip()
        s.txt(x, y, li, taille, c, gras); return y + taille * inter
LW, LH = 8.5 * 25.4, 11 * 25.4
def page1():
    q = Page(); cx, x0 = LW / 2, 80.; A = lambda P: [(cx - y, x0 - x) for x, y in P]      # aile : le nez vers le haut
    q.txt(8, 5.5, "VANESSE 1 · patron grandeur nature", 4.4, gras=True); q.txt(8, 11.6, "Imprime à 100 % (« taille réelle »), jamais « ajuster à la page ». Carton 65 lb (176 g/m²).", 3)
    q.ligne(A(g["aile"] + [g["aile"][0]]), N, .4); q.ligne(A([(27, 0), (g["pli_x"], 0)]), BL, .35, (3, 2)); q.ligne(A([(g["pli_x"], 0), (-61.5, 0)]), N, .9); q.txt(cx + 3, x0 + 53.2, "COUPE ICI, jusqu'au pli 2", 2.8, N, True); yb = 77.3; q.ligne(A([(g["pli_x"], yb), (g["pli_x"], -yb)]), OR, .35, (3, 2))
    for s in (1, -1): q.ligne(A([(g["CG"], s * 34), (g["CG"], s * 46)]), "#0c7a4d", .7)
    [q.txt(cx + s * 40, x0 - 26.5, "ÉQUILIBRE : un doigt", 2.7, "#0c7a4d", True, "mm") for s in (1, -1)]
    q.txt(cx + 4, x0 + 12, "PLI 1 : milieu, en V", 3, BL, True); q.txt(cx + 4, x0 + 16.4, "les bouts montent", 2.9, BL); q.txt(cx + 14, x0 + 44.5, "PLI 2 : arrière, 3 mm vers le haut", 3, OR, True)
    q.txt(cx - 52, x0 - 10, "AILE", 6, GR, True, "mm"); q.txt(cx - 52, x0 - 1.5, "couper 1 fois, sur la ligne noire", 2.9, GR, False, "mm")
    h = g["corps_plat"]; bx, by = 24., 222.; B = lambda P, s=1: [(bx + 56 + u - 0, by - s * v) for u, v in P]
    for s in (1, -1): q.ligne(B(h, s), N, .4); q.ligne(B(g["plis_pattes"], s), BL, .35, (3, 2))
    q.ligne(B([(g["corps"]["av"] - 7, 0), (g["corps"]["ar"], 0)]), OR, .35, (3, 2)); q.rond(*B([(g["x_piece"], g["piece"]["d"] / 2 + .4)])[0], g["piece"]["d"] / 2, "#0c7a4d", .3); X, Y = B([(g["x_piece"], g["piece"]["d"] / 2 + .4)])[0]; q.txt(X, Y - 2, "5 ¢", 5, "#0c7a4d", True, "mm"); q.txt(X, Y + 3.6, "ici", 2.9, "#0c7a4d", False, "mm")
    q.txt(bx + 62, by - 4.4, "PLI 3 : le fond, plie en deux", 3, OR, True, "mm"); q.txt(bx + 57, by - 10.6, "PLI 4 : pattes vers l'extérieur, à coller sous l'aile", 2.8, BL, True, "mm"); q.txt(bx + 40, by + 7, "CORPS · couper 1 fois", 3, GR, True, "mm"); q.txt(bx + 145, by, "NEZ", 3.4, GR, True, "lm"); q.txt(bx - 3, by, "QUEUE", 3.4, GR, True, "rm") if bx > 20 else 0
    y = 258.; q.ligne([(10, y), (110, y)], N, .35); [q.ligne([(10 + i, y), (10 + i, y - (3.4 if i % 10 == 0 else 1.6))], N, .2) for i in range(0, 101, 2)]; q.txt(10, y + 1.5, "CONTRÔLE : cette règle doit mesurer 100 mm pile. Sinon, réimprime.", 3, OR, True)
    q.rond(141, y - 4, g["piece"]["d"] / 2, N, .3); q.txt(141, y - 4, "5 ¢", 3.4, anc="mm"); q.bloc(155, y - 12, "Pose une pièce de 5 ¢ ici : elle doit couvrir le rond.", 48, 3); return q
def page2():
    q = Page(); q.txt(12, 10, "VANESSE 1 · montage, puis le vrai test", 5, gras=True); y = 21.
    T = [("1 · Couper", "Imprime directement sur le carton. Sinon, découpe le patron en papier et trace autour (ne colle pas la feuille : trop lourd). Coupe les deux pièces sur la ligne noire, et la petite fente derrière, au milieu, jusqu'au pli 2."), ("2 · Marquer", "Règle sur chaque pointillé, passe un stylo vide sans percer. Le pli sera droit."), ("3 · Le corps", "Plie le fond (pli 3) pour fermer le corps en deux. Plie les deux pattes vers l'extérieur (pli 4)."), ("4 · Le poids", "Glisse la pièce de 5 ¢ dans le nez, sur le rond. Un petit bout de ruban : elle doit pouvoir bouger."), ("5 · L'angle", "Plie l'aile au milieu (pli 1). Pose-la à l'envers : les bouts touchent la table, deux pièces de 25 ¢ debout sous le pli, une en avant, une en arrière. Le milieu est alors à 24 mm."), ("6 · Coller", "Toujours à l'envers, colle les pattes du corps le long du pli, l'avant des pattes au bord avant de l'aile. Aucune colle derrière le pli 2. Laisse sécher."), ("7 · L'arrière", "Remets-le à l'endroit. Relève l'arrière (pli 2) de 3 mm à la pointe des queues, pareil des deux côtés."), ("8 · L'équilibre", "Un doigt sous chaque marque verte : il doit rester à plat. Il tombe de l'avant ? Recule la pièce. De l'arrière ? Avance-la.")]
    for i, (a, b) in enumerate(T): q.txt(12, y, a, 3.7, OR, True); y = q.bloc(52, y, b, 152, 3.5) + 2.2
    y += 2; q.ligne([(12, y), (204, y)], FD, .4); y += 4; q.txt(12, y, "LE TEST", 4.6, gras=True); y += 7.5
    y = q.bloc(12, y, "Dedans, sans vent. Pince le corps juste derrière la pièce, nez un peu vers le bas, et pousse doucement, comme un avion de papier. Filme de côté au ralenti. 5 lancers d'une hauteur de 1 m, 5 d'une hauteur de 2 m. Mesure du point sous ta main au point où il touche.", 192, 3.5) + 3
    c = [12, 52, 82, 112, 142, 172, 204]; e = 9.; [q.ligne([(c[0], y + j * e), (c[-1], y + j * e)], GR, .25) for j in range(6)]; [q.ligne([(x, y), (x, y + 5 * e)], GR, .25) for x in c]
    for i in range(5): q.txt((c[i + 1] + c[i + 2]) / 2, y + e / 2, f"lancer {i+1}", 3.1, GR, anc="mm")
    for j, t in enumerate(["1 m : distance", "1 m : temps", "2 m : distance", "2 m : temps"]): q.txt(14, y + (j + 1.5) * e, t, 3.3, gras=True, anc="lm")
    y += 5 * e + 4; y = q.bloc(12, y, "Garde la valeur du milieu de chaque rangée. Puis :", 192, 3.5) + 1.5
    for a, b in [("Finesse", "= distance à 2 m − distance à 1 m (en mètres)"), ("Chute", "= 1 ÷ (temps à 2 m − temps à 1 m), en m/s")]: q.txt(12, y, a, 3.7, BL, True); q.txt(36, y, b, 3.7); y += 6
    y += 1
    for a, b in [("4,5 ou plus", "L'aile est aussi bonne que celle de mon calcul. On passe au moteur."), ("3 à 4,5", "Ça plane, mais le moteur devra forcer plus. On corrige le calcul avec TES chiffres."), ("moins de 3", "Règle d'abord. Il pique : relève l'arrière de 1 mm. Il cabre puis tombe : baisse l'arrière de 1 mm, ou avance la pièce. Il tourne : une aile est gauchie, remets-la droite. L'aile plie en l'air : colle un cure-dent sous l'avant de chaque aile, puis refais l'équilibre.")]: q.txt(12, y, a, 3.7, "#0c7a4d", True); y = q.bloc(46, y, b, 158, 3.5) + 1.6
    q.bloc(12, y + 2, "Calculé, pas encore volé : finesse entre 3,2 et 7,4, chute entre 0,6 et 1,2 m/s. Le nez porte une pièce de métal : ne lance vers personne.", 192, 3.2, GR); return q
if __name__ == "__main__":
    a, b = page1(), page2(); a.im.save(os.path.join(ICI, "PATRON.pdf"), resolution=DPI, save_all=True, append_images=[b.im]); [p.im.resize((W // 3, H // 3), Image.LANCZOS).save(f"/tmp/claude-0/s/902474901494/scratchpad/pat{i}.png") for i, p in ((1, a), (2, b))]
