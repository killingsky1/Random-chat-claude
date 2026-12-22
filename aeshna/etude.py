"""AESHNA - étude du concept (drone libellule à ailes solaires pliantes).
Lancer : python3 etude.py   ->  resultats.json + texte.
SOURCE = mesuré ailleurs ; HYP = hypothèse à mesurer ; CALCUL = sort du modèle.
La polaire d'aile vient de ../samare/modele.py (plaque cambrée à bas Reynolds, 2 bornes)."""
import json, os, sys
import numpy as np
ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(ICI, "..", "samare"))
from modele import G, isa, POLAIRES, polaire

RHO, _, MU = isa(0)

# ---------------------------------------------------------------- géométrie (mm)
D_HEL = 65.0
MOT = (54.0, 48.0)                 # position des moteurs (x, y)
LONG = 150.0                       # corps, tête comprise
Y0, YB = 12.0, 80.0                # emplanture ; fin de la zone étroite entre les hélices
CORDE_ETROITE = 36.0               # les 2 ailes d'un côté, entre les disques d'hélices
CORDE_LARGE = 78.0                 # les 2 ailes d'un côté, en éventail, après les hélices

def ailes(demi):
    """Surface totale (m2), corde moyenne (m), allongement. demi : demi-envergure en mm."""
    y = np.linspace(Y0, demi, 300)
    t = np.clip((y - YB * 0.75) / (YB * 0.45), 0, 1)
    c = CORDE_ETROITE + (CORDE_LARGE - CORDE_ETROITE) * t * t * (3 - 2 * t)
    u = np.clip((y - (demi - 30)) / 30, 0, 1)
    c = c * np.sqrt(1 - 0.75 * u ** 2)                 # bout arrondi
    S = 2 * np.trapezoid(c, y) * 1e-6
    if demi == 150: S = MES["S_cm2"] * 1e-4            # l'aile dessinée, pas l'estimation
    return S, S / (2 * demi * 1e-3), (2 * demi * 1e-3) ** 2 / S

# ---------------------------------------------------------------- énergie
E_BATT = 7.4 * 0.450 * 3600 * 0.85   # J, 2S 450 mAh, 85 % utilisable (HYP)
RDT_HOVER = 0.45                     # poussée idéale -> électrique (HYP, petites hélices)
P_AV = 0.6                           # W, ordinateur + caméra + capteurs (HYP)
MES = json.load(open(os.path.join(ICI, "mesures.json")))["ouvert"]   # mesuré sur le modèle 3D
COUV = MES["couverture"]             # part de l'aile couverte de cellules
ETA_PV, ETA_MPPT, M_PV = 0.22, 0.90, 0.49   # silicium mince monté, kg/m2 (repris de SAMARE)
RDT_CHUTE = 0.30                     # énergie de chute -> batterie par les hélices (HYP, généreux)
SOLEIL = {"plein soleil (1000 W/m2)": 1000, "soleil d'équinoxe (700)": 700, "nuageux (150)": 150}

def masses(S):
    L = [("Batterie 2S 450 mAh", 25.0, "HYP"), ("4 moteurs 1202/1103", 12.5, "HYP"),
         ("4 hélices 65 mm pliantes", 3.6, "HYP"), ("Carte de vol + contrôleurs", 5.0, "HYP"),
         ("Puce d'apprentissage + caméra", 5.0, "HYP"), ("Tête : 1 servo", 2.0, "HYP"),
         ("Capteurs (distance, vent, GPS)", 4.0, "HYP"), ("Châssis carbone + coque", 9.0, "HYP"),
         ("Ailes : nervures, film, joints", 6.0 * S / 0.018, "HYP"), ("Déploiement : 1 servo + ressort", 2.5, "HYP"),
         ("Cellules solaires", COUV * S * M_PV * 1e3, "CALCUL"), ("Chargeur solaire", 0.8, "HYP"),
         ("Fils, vis, pattes", 3.5, "HYP")]
    return L, sum(m for _, m, _ in L)

def p_hover(m):
    A = 4 * np.pi * (D_HEL / 2000) ** 2
    W = m * 1e-3 * G
    return W ** 1.5 / np.sqrt(2 * RHO * A) / RDT_HOVER + P_AV

# ---------------------------------------------------------------- plané
F_CORPS = 0.5 * 24e-3 * 24e-3 + 4 * 1.0 * 14e-3 * 14e-3 + 4 * 0.6 * 45e-3 * 4e-3 + 4 * 1.0 * 6e-3 * 3e-3
# corps + 4 moteurs + 4 bras + hélices repliées : surface de traînée en m2 (HYP)

def plane(m, demi, pol):
    """Meilleur plané : balaie l'angle d'aile, renvoie (chute mini, finesse max)."""
    S, c, AR = ailes(demi)
    W = m * 1e-3 * G
    pts = []
    for a in np.radians(np.arange(-4, 14, 0.25)):
        V = 10.0
        for _ in range(30):
            cl, cd = polaire(a, RHO * V * c / MU, pol)
            cd = cd + cl ** 2 / (np.pi * AR * 0.75) + F_CORPS / S
            V = np.sqrt(2 * W / (RHO * S * np.hypot(cl, cd)))
        if cl > 0.05:
            pts.append((V * cd / np.hypot(cl, cd), V, cl / cd, float(cl), RHO * V * c / MU))
    return min(pts), max(pts, key=lambda p: p[2])

def main():
    out = {}
    print("demi-env  S cm2  masse  hover W  chute m/s  vitesse  finesse   (prudent | optimiste)")
    out["envergure"] = []
    for demi in (110, 130, 150, 170, 190):
        S, c, AR = ailes(demi); _, m = masses(S)
        r = {k: plane(m, demi, p) for k, p in POLAIRES.items()}
        a, b = r["prudent"], r["optimiste"]
        out["envergure"].append(dict(envergure_mm=2 * demi, S_cm2=S * 1e4, masse_g=m, hover_W=p_hover(m),
            chute_prudent=a[0][0], chute_optimiste=b[0][0], finesse_prudent=a[1][2], finesse_optimiste=b[1][2]))
        print(f"{demi:6d} {S*1e4:7.0f} {m:6.1f} {p_hover(m):7.1f}   {a[0][0]:.2f} | {b[0][0]:.2f}  "
              f"{a[0][1]:.1f} | {b[0][1]:.1f}   {a[1][2]:.1f} | {b[1][2]:.1f}   Re {a[0][4]:.0f}")
    demi = 150
    S, c, AR = ailes(demi); L, m = masses(S); W = m * 1e-3 * G; Ph = p_hover(m)
    out.update(envergure_mm=2 * demi, S_cm2=S * 1e4, masse_g=m, budget=L, hover_W=Ph, E_batt_J=E_BATT,
               autonomie_hover_min=E_BATT / Ph / 60)
    print(f"\nRETENU {2*demi} mm, {m:.0f} g, vol sur place {Ph:.1f} W, {E_BATT/Ph/60:.0f} min, batterie {E_BATT:.0f} J")
    psol = {k: v * S * COUV * ETA_PV * ETA_MPPT for k, v in SOLEIL.items()}
    out["P_solaire_W"] = psol; print({k: round(v, 2) for k, v in psol.items()})
    # ---- chute puis ouverture des ailes : la hauteur devient de la vitesse
    V1 = plane(m, demi, POLAIRES["prudent"])[0][1]; z = v = t = 0.0; Fc = F_CORPS
    while v < V1:
        a = G - 0.5 * RHO * v ** 2 * Fc / (m * 1e-3); v += a * 1e-3; z += v * 1e-3; t += 1e-3
    out["chute_avant_ouverture"] = dict(vitesse=V1, hauteur_m=z, duree_s=t); print("chute avant ouverture", {k: round(float(x), 2) for k, x in out["chute_avant_ouverture"].items()})
    # ---- cycle montée 100 m puis descente
    H, vc = 100.0, 4.0
    vh = np.sqrt(W / (2 * RHO * 4 * np.pi * (D_HEL / 2000) ** 2))
    vi = -vc / 2 + np.sqrt(vc ** 2 / 4 + vh ** 2)
    Emont = (W * (vc + vi) / RDT_HOVER + P_AV) * H / vc
    out["E_montee_100m_J"] = Emont; print(f"montée 100 m à {vc} m/s : {Emont:.0f} J ({100*Emont/E_BATT:.1f} % batterie)")
    Echute = RDT_CHUTE * W * H; tch = H / 20
    cyc = {"chute hélices génératrices": dict(duree_s=tch, recup_J=Echute - P_AV * tch)}
    for k, p in POLAIRES.items():
        vz, V, LD, cl, Re = plane(m, demi, p)[0]; ld = plane(m, demi, p)[1]
        t = H / vz
        cyc["plané plein soleil, aile " + k] = dict(duree_s=t, distance_m=H * ld[2], vz=vz, V=V, finesse=ld[2],
            recup_J=(psol["plein soleil (1000 W/m2)"] - P_AV) * t)
    for k, v in cyc.items(): v["pct_montee"] = 100 * v["recup_J"] / Emont; print(k, {a: round(b, 1) for a, b in v.items()})
    out["cycle_100m"] = cyc
    # ---- autonomie avec cycles montée + plané
    out["autonomie_min"] = {"vol sur place": E_BATT / Ph / 60}
    for ks, ps in psol.items():
        for k in POLAIRES:
            vz = cyc["plané plein soleil, aile " + k]["vz"]; t = H / vz
            net = Emont - (ps - P_AV) * t
            out["autonomie_min"][f"montée+plané, {ks}, {k}"] = E_BATT / net * (t + H / vc) / 60
    for k, p in psol.items():
        out.setdefault("recharge_en_ascendance_min", {})[k] = E_BATT / (p - P_AV) / 60 if p > P_AV else None
        out.setdefault("recharge_perche_min", {})[k] = E_BATT / max(p - 0.05, 1e-9) / 60
    for a in ("autonomie_min", "recharge_en_ascendance_min", "recharge_perche_min"):
        print(a); [print("   ", k, None if v is None else round(v)) for k, v in out[a].items()]
    for n, g, s in L: print(f"   {n:36s}{g:5.1f} g  {s}")
    json.dump(out, open(os.path.join(ICI, "resultats.json"), "w"), indent=1, ensure_ascii=False, default=float)

if __name__ == "__main__":
    main()
