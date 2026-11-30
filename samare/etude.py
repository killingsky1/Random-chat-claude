"""SAMARE v3 - étude de dimensionnement. Lance : python3 etude.py
Sorties : resultats/resultats.json, resultats/tableau.png, texte à l'écran."""
import json
import numpy as np
from modele import G, isa, POLAIRES, polaire, Rotor

# ------------------------------------------------------------------ géométrie
def sm(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)

def corde_cm(u):
    tr = np.where(u > 0.8, np.sqrt(np.clip(1 - ((u - 0.8) / 0.2) ** 2, 0, 1)), 1.0)
    le = (0.8 + 1.4 * sm(u / 0.6)) * tr
    te = (0.7 + 4.4 * np.sin(np.minimum(u / 0.62, 1) * np.pi / 2) ** 1.3) * tr
    return le + te

U = np.linspace(0.005, 0.995, 60)
X = (1.6 + 27.4 * U) / 100            # m, depuis l'axe
C = corde_cm(U) / 100                 # m
A_AILE = np.trapezoid(C, X)           # m2 par aile
R_MOT = (1.6 + 27.4 * 0.42) / 100     # rayon des moteurs
D_HEL = 0.031                         # hélice 31 mm (HYP)

# ------------------------------------------------------------------ énergie, rendements
E_BATT = 3.8 * 0.300 * 3600 * 0.85    # J : 1S LiHV 300 mAh, 85 % utilisable (HYP)
ETA_MOT, ETA_HEL, P_AV = 0.60, 0.80, 0.5   # HYP : moteur+contrôleur, pertes d'hélice, électronique (W)
ETA_PV, ETA_MPPT, RHO_PV = 0.22, 0.90, 0.35 * 1.4   # SOURCE 23-24 % ; Si 150 um x 2330 kg/m3 +40 % (HYP)
COUV_MAX = 0.67 * 0.80                # zone lisse de l'aile x remplissage des cellules (HYP)
SOLEIL = {"été (midi)": 67.9, "équinoxe (midi)": 44.5, "hiver (midi)": 21.1}  # latitude 45,5 N
NUAGEUX = 150.0                       # W/m2 horizontal, ciel couvert (HYP)

# ------------------------------------------------------------------ masses (g)
def aile_structure_g():
    carbone = 1550.0
    longeron = carbone * np.pi * 0.0005 ** 2 * 0.275 * 1e3
    nervures = carbone * np.pi * 0.00025 ** 2 * 1.11 * 1e3
    film = 1390 * 12e-6 * A_AILE * 1.1 * 1e3
    return longeron + nervures + film + 0.15 + 0.02, dict(longeron=longeron, nervures=nervures, film=film)

M_AILE, DETAIL_AILE = aile_structure_g()

def pterostigma_g(couv):
    """Masse au bord d'attaque (zone u>=0.6) pour ramener le centre de gravité
    de la corde à 25 % (règle des pales d'hélicoptère contre le flottement)."""
    sel = U >= 0.6
    c, x = C[sel], X[sel]
    a_ext = np.trapezoid(c, x) / A_AILE
    l_ext = (0.83 - 0.6) / 0.82
    moments = 0.0
    moments += DETAIL_AILE["film"] * a_ext * (0.5 - 0.25) * c.mean()
    moments += DETAIL_AILE["nervures"] * 0.4 * (0.40 - 0.25) * c.mean()
    moments += 0.5 * (0.5 - 0.25) * corde_cm(np.array([0.985]))[0] / 100      # capteur au bout
    moments += couv * A_AILE * a_ext * RHO_PV * 1e3 * (0.665 - 0.25) * c.mean()
    c_pt = corde_cm(np.array([0.87]))[0] / 100
    return max(moments / (0.25 * c_pt), 0.0)

def budget(couv):
    pt = pterostigma_g(couv)
    pv = couv * 2 * A_AILE * RHO_PV * 1e3
    items = [
        ("Batterie 1S 300 mAh", 8.4, "SOURCE"), ("2 moteurs 0802", 3.8, "SOURCE"),
        ("2 hélices 31 mm", 0.6, "HYP"), ("2 contrôleurs moteur", 2.0, "HYP"),
        ("Carte ESP32-C3", 2.5, "HYP"), ("Gyroscope + boussole", 0.5, "HYP"),
        ("Radio UWB DWM3000", 2.0, "SOURCE"), ("2 capteurs distance", 1.0, "SOURCE"),
        ("3 ocelles", 0.2, "HYP"), ("Fils, connecteurs", 2.0, "HYP"),
        ("Nacelle imprimée 3D", 3.0, "HYP"), ("Mécanisme mode graine", 1.0, "HYP"),
        ("2 ailes (structure)", 2 * M_AILE, "CALCUL"), ("2 ptérostigmas", 2 * pt, "CALCUL"),
    ]
    if couv > 0:
        items += [("Cellules solaires", pv, "CALCUL"), ("Électronique de charge", 0.8, "HYP")]
    return items, sum(m for _, m, _ in items)

# ------------------------------------------------------------------ puissance
def p_elec(rot, W, Vc, rho, mu, pol):
    Om, Prot = rot.vol(W, Vc, rho, mu, pol)
    Q = Prot / Om
    F = Q / (rot.nb * R_MOT)
    V = Om * R_MOT
    eta_i = 2 / (1 + np.sqrt(1 + F / (0.5 * rho * V ** 2 * np.pi * (D_HEL / 2) ** 2)))
    return Prot / (ETA_HEL * eta_i * ETA_MOT) + P_AV, Om, Prot, eta_i

def rotor_ouvert(theta):
    return Rotor(X, C, 2, theta, B=0.97)

def rotor_graine(theta, items, M):
    pos = {"2 moteurs 0802": R_MOT, "2 hélices 31 mm": R_MOT, "2 ailes (structure)": 0.17,
           "2 ptérostigmas": 0.25, "Cellules solaires": 0.15, "2 capteurs distance": 0.285}
    xcg = sum(m * pos.get(n, 0.0) for n, m, _ in items) / M
    sel = X > xcg + 0.005
    return Rotor(X[sel] - xcg, C[sel], 1, theta, B=0.95), xcg

def temps_min(P):
    return E_BATT / P / 60

# ------------------------------------------------------------------ étude
def main():
    rho, T, mu = isa(0)
    out = {"aire_aile_m2": A_AILE, "energie_batterie_J": E_BATT}
    items0, M0 = budget(0.0)
    W0 = M0 / 1000 * G
    out["masse_sans_solaire_g"] = M0
    out["budget"] = [(n, round(m, 2), s) for n, m, s in items0]

    # 1) angle de calage : vol stationnaire et autorotation
    thetas = np.arange(0, 15, 1.0)
    out["calage"] = {}
    for nom, pol in POLAIRES.items():
        rows = []
        for th in thetas:
            Pe, Om, Prot, ei = p_elec(rotor_ouvert(th), W0, 0.0, rho, mu, pol)
            ar = rotor_ouvert(th).autorot(W0, rho, mu, pol)
            rg, _ = rotor_graine(th, items0, M0)
            gr = rg.autorot(W0, rho, mu, pol)
            rows.append(dict(theta=th, P_elec=Pe, P_rotor=Prot, tours_s=Om / 2 / np.pi, eta_helice=ei,
                             desc_ouvert=ar[0] if ar else None, desc_graine=gr[0] if gr else None))
        out["calage"][nom] = rows

    # calage retenu : moins de puissance parmi ceux qui descendent en autorotation (2 modes, 2 polaires)
    ok = [th for i, th in enumerate(thetas) if all(
        out["calage"][n][i]["desc_ouvert"] and out["calage"][n][i]["desc_graine"] for n in POLAIRES)]
    th_best = min(ok, key=lambda th: out["calage"]["prudent"][int(th)]["P_elec"]) if ok else None
    out["calage_retenu"] = th_best
    th_libre = min(thetas, key=lambda th: out["calage"]["prudent"][int(th)]["P_elec"])
    out["calage_meilleur_vol"] = th_libre
    th = th_best if th_best is not None else th_libre

    # 2) vol stationnaire au calage retenu
    out["stationnaire"] = {}
    for nom, pol in POLAIRES.items():
        Pe, Om, Prot, ei = p_elec(rotor_ouvert(th), W0, 0.0, rho, mu, pol)
        Re_tip = rho * Om * X[45] * C[45] / mu
        out["stationnaire"][nom] = dict(P_elec=Pe, P_rotor=Prot, tours_s=Om / 2 / np.pi,
                                        vitesse_bout=Om * X[-1], Re_75=Re_tip, eta_helice=ei,
                                        minutes=temps_min(Pe))
    # quadricoptère de même masse (4 hélices 40 mm, FM 0,45 HYP)
    Aq = 4 * np.pi * 0.02 ** 2
    Pq = W0 ** 1.5 / np.sqrt(2 * rho * Aq) / 0.45 / ETA_MOT + P_AV
    out["quad_meme_masse"] = dict(P_elec=Pq, minutes=temps_min(Pq))

    # 3) vitesse de descente selon la masse
    out["descente"] = []
    for m in [30, 40, 50, 60, 80, 100]:
        Wm = m / 1000 * G
        row = dict(masse_g=m)
        for nom, pol in POLAIRES.items():
            a = rotor_ouvert(th).autorot(Wm, rho, mu, pol)
            rg, _ = rotor_graine(th, items0, M0)
            b = rg.autorot(Wm, rho, mu, pol)
            row[nom] = dict(ouvert=a[0] if a else None, graine=b[0] if b else None)
        out["descente"].append(row)

    # 4) récupération d'énergie en descente (mode graine, polaire prudente)
    pol = POLAIRES["prudent"]
    rg, xcg = rotor_graine(th, items0, M0)
    out["xcg_graine_cm"] = xcg * 100
    best = None
    for Qe in np.linspace(0, 0.03, 31):
        res = rg.autorot(W0, rho, mu, pol, Qext=Qe)
        if not res:
            break
        if Qe * res[1] > W0 * res[0]:      # jamais plus que l'énergie de la chute
            continue
        Pr = Qe * res[1] * 0.30            # turbine + génératrice : 30 % (HYP)
        if best is None or Pr / res[0] > best["P_recup"] / best["descente"]:   # énergie par mètre
            best = dict(Qext=Qe, descente=res[0], P_recup=Pr)
    if best:
        for h in [122, 1000]:
            best[f"E_{h}m_pct_batterie"] = best["P_recup"] * h / best["descente"] / E_BATT * 100
    out["recuperation"] = best

    # 5) altitude
    out["altitude"] = []
    for h in [0, 500, 1000, 2000, 3000]:
        rh, Th, muh = isa(h)
        row = dict(h=h, temp_C=Th - 273.15)
        for nom, pol in POLAIRES.items():
            row[nom] = p_elec(rotor_ouvert(th), W0, 0.0, rh, muh, pol)[0]
        out["altitude"].append(row)
    Pc = p_elec(rotor_ouvert(th), W0, 1.0, rho, mu, POLAIRES["prudent"])[0]
    out["montee_1ms"] = dict(P_elec=Pc, altitude_max_60pct=1.0 * 0.6 * E_BATT / Pc)

    # 6) solaire
    out["solaire"] = []
    for couv in np.linspace(0, COUV_MAX, 9):
        items, M = budget(couv)
        W = M / 1000 * G
        row = dict(couverture=couv, masse_g=M, pterostigma_g=pterostigma_g(couv))
        for nom, pol in POLAIRES.items():
            row["P_" + nom] = p_elec(rotor_ouvert(th), W, 0.0, rho, mu, pol)[0]
        A_pv = couv * 2 * A_AILE
        for s, el in SOLEIL.items():
            row["Psol_" + s] = 1000 * np.sin(np.radians(el)) * A_pv * ETA_PV * ETA_MPPT
        row["Psol_nuageux"] = NUAGEUX * A_pv * ETA_PV * ETA_MPPT
        for nom in POLAIRES:
            for s in list(SOLEIL) + ["nuageux"]:
                net = row["P_" + nom] - row["Psol_" + s]
                row[f"min_{nom}_{s}"] = temps_min(net) if net > 0 else float("inf")
        for s in list(SOLEIL) + ["nuageux"]:
            row["recharge_min_" + s] = E_BATT / (row["Psol_" + s] * 0.9) / 60 if couv > 0 else None
        out["solaire"].append(row)

    json.dump(out, open("resultats/resultats.json", "w"), indent=1, ensure_ascii=False, default=float)
    return out

if __name__ == "__main__":
    o = main()
    print(json.dumps({k: o[k] for k in ["masse_sans_solaire_g", "calage_retenu", "calage_meilleur_vol",
                                         "stationnaire", "quad_meme_masse", "recuperation", "montee_1ms",
                                         "xcg_graine_cm"]}, indent=1, ensure_ascii=False, default=float))
