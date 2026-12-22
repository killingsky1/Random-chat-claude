"""Pièces à découper du planeur de carton : une aile d'une seule pièce, un corps plié, une pièce de 5 cents dans le nez. mm ; x vers l'avant, y vers l'extérieur.
python gabarit.py : écrit gabarit.json (contours, plis, masses, centre de gravité)."""
import os, json, numpy as np; ICI = os.path.dirname(os.path.abspath(__file__))
GSM = 176.; PIECE = dict(nom="5 cents", g=3.95, d=21.2)      # carton 65 lb ; poids de la Monnaie royale
DIEDRE = 13.4; PLI_X = -50.; CG = 30.      # degrés ; ligne du pli arrière ; centre de gravité visé (vlm.py)
CORPS = dict(av=84., pa=26., ar=-56., cote=22., cote_ar=10., patte=8.)      # corps plié en deux par le bas : 22 mm de haut au nez, 10 à la queue ; pattes à coller sous l'aile, de pa à ar
def lisse(P, n=2):      # Chaikin sur une ligne ouverte
    for _ in range(n): Q = [P[0]]; [Q.extend([.75 * a + .25 * b, .25 * a + .75 * b]) for a, b in zip(P[:-1], P[1:])]; Q.append(P[-1]); P = np.array(Q)
    return P
AILE_AV = [(27, 0), (28, 9), (37, 22), (49, 44), (57, 68), (56, 87), (46, 97.5), (33, 101), (19, 97), (5, 88), (-3, 76), (-5, 70)]      # aile du haut, jusqu'à l'encoche
AILE_AR = [(-5, 70), (-9, 78), (-22, 86), (-39, 84), (-53, 74), (-61, 61), (-67, 52), (-79, 47), (-87, 40), (-83, 33), (-73, 29), (-68, 19), (-63, 8), (-61, 0)]      # aile du bas, avec sa petite queue
def demi_aile(): return np.vstack([lisse(np.array(AILE_AV, float), 3), lisse(np.array(AILE_AR, float), 3)[1:]])      # moitié gauche, du devant du corps au milieu arrière ; seule l'encoche reste pointue
def aire(P): x, y = P[:, 0], P[:, 1]; k = x * np.roll(y, -1) - np.roll(x, -1) * y; A = k.sum() / 2; return abs(A), ((x + np.roll(x, -1)) * k).sum() / 6 / A
def corps_plat():      # corps à plat : u = x, v = distance au pli du fond ; renvoie le contour complet et les plis des pattes
    c = CORPS; h = [(c["av"] - 7, 0), (c["av"], 7), (c["av"], c["cote"] - 7), (c["av"] - 7, c["cote"]), (c["pa"], c["cote"]), (c["pa"] - 3, c["cote"] + c["patte"] - .4), (c["ar"] + 4, c["cote_ar"] + c["patte"]), (c["ar"], c["cote_ar"] + 2), (c["ar"], 0)]
    return h, [(c["pa"], c["cote"]), (c["ar"], c["cote_ar"])]
def tout():      # « + 1.8 » : le corps est penché sous l'aile, écart mesuré sur le modèle 3D
    d = demi_aile(); aile = np.vstack([d, (d * [1, -1])[::-1][1:-1]]); S, xa = aire(aile); ma = S * GSM / 1e6; h, pl = corps_plat(); Sc, xc = aire(np.array(h)); mc = 2 * Sc * GSM / 1e6; colle = .15; M = ma + mc + colle + PIECE["g"]
    xp = (M * CG - ma * xa - mc * xc - colle * 10) / PIECE["g"] + 1.8; return dict(aile=aile.round(2).tolist(), demi=d.round(2).tolist(), S=S, xa=xa, m_aile=ma, m_corps=mc, xc=xc, m_colle=colle, M=M, x_piece=xp, CG=CG, appui_y=40, corps=CORPS, corps_plat=h, plis_pattes=pl, piece=PIECE, gsm=GSM, pli_x=PLI_X, diedre=DIEDRE)
def contour(y):      # avant et arrière de la feuille à la distance y (pour vlm.py et lance.py)
    D = getattr(contour, "D", None)
    if D is None: D = contour.D = demi_aile()
    x, s = D[:, 0], D[:, 1] - y; k = np.where(s[:-1] * s[1:] <= 0)[0]; X = [x[i] + (x[i + 1] - x[i]) * (s[i] / (s[i] - s[i + 1]) if s[i] != s[i + 1] else 0) for i in k]; return (max(X), min(X)) if len(X) > 1 else (33., 32.9)
if __name__ == "__main__":
    g = tout(); json.dump(g, open(os.path.join(ICI, "gabarit.json"), "w")); D = np.array(g["demi"]); print(f"aile {g['S']/100:.0f} cm2, {g['m_aile']:.2f} g, x de {D[:,0].min():.0f} à {D[:,0].max():.0f}, largeur {2*D[:,1].max():.0f} ; corps {g['m_corps']:.2f} g ; total {g['M']:.2f} g ; centre de la pièce à x = {g['x_piece']:.1f} (nez à {CORPS['av']:.0f})")
