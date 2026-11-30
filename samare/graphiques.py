"""Graphiques de l'étude SAMARE (lit resultats/resultats.json)."""
import json
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

o = json.load(open("resultats/resultats.json"))
S1, S2, S3, S4 = "#257de0", "#f47230", "#00b894", "#f2a600"   # palette validée (4 teintes)
INK, INK2, GRID = "#1f1f1f", "#5c5c5c", "#e6e6e6"
plt.rcParams.update({"font.size": 13, "axes.edgecolor": "#bdbdbd", "axes.labelcolor": INK2,
                     "xtick.color": INK2, "ytick.color": INK2, "axes.titleweight": "bold",
                     "axes.titlesize": 15, "axes.titlelocation": "left"})

fig, ax = plt.subplots(2, 2, figsize=(13, 11.5), dpi=150)
for a in ax.flat:
    a.grid(True, color=GRID, lw=1); a.set_axisbelow(True)
    for s in ("top", "right"):
        a.spines[s].set_visible(False)

# (a) calage
a = ax[0, 0]
th = [r["theta"] for r in o["calage"]["prudent"]]
for nom, col in (("prudent", S1), ("optimiste", S2)):
    P = [r["P_elec"] for r in o["calage"][nom]]
    a.plot(th, P, color=col, lw=2, marker="o", ms=8, mec="white", mew=2, label=f"aile {nom}")
a.axvspan(-0.5, o["calage_retenu"] + 0.5, color="#eef4fc", zorder=0)
a.text(0, 0.3, "autorotation possible\n(ouverte et graine)", color=INK2, fontsize=12)
a.axvline(o["calage_retenu"], color=INK2, lw=1, ls="--")
a.annotate(f"retenu : {o['calage_retenu']:.0f}°", (o["calage_retenu"], 3.41), (6.5, 5.2),
           color=INK, arrowprops=dict(arrowstyle="-", color=INK2))
a.set(title="1. Calage de l'aile", xlabel="angle de calage (°)", ylabel="puissance en vol sur place (W)",
      ylim=(0, 7.2), xlim=(-0.5, 14.5))
a.legend(frameon=False, loc="upper right")

# (b) descente selon la masse
a = ax[0, 1]
m = [r["masse_g"] for r in o["descente"]]
for mode, col, lab in (("ouvert", S1, "ailes ouvertes"), ("graine", S2, "mode graine")):
    lo = [r["optimiste"][mode] for r in o["descente"]]
    hi = [r["prudent"][mode] for r in o["descente"]]
    a.fill_between(m, lo, hi, color=col, alpha=.15, lw=0)
    a.plot(m, hi, color=col, lw=2, marker="o", ms=8, mec="white", mew=2, label=lab)
a.axhspan(1.0, 1.1, color="#dcdcdc", zorder=0)
a.text(31, 0.65, "graine d'érable mesurée : 1,0 à 1,1 m/s", color=INK2, fontsize=12)
a.axvline(o["masse_sans_solaire_g"], color=INK2, lw=1, ls="--")
a.text(o["masse_sans_solaire_g"] + 1, 5.3, f"SAMARE\n{o['masse_sans_solaire_g']:.0f} g", color=INK, fontsize=12)
a.set(title="2. Vitesse de chute, moteurs coupés", xlabel="masse totale (g)", ylabel="vitesse de descente (m/s)",
      ylim=(0, 5.8))
a.legend(frameon=False, loc="upper left", bbox_to_anchor=(0, 0.93))

# (c) solaire
a = ax[1, 0]
sol = o["solaire"]
cv = [r["couverture"] * 100 for r in sol]
for s, col in (("été (midi)", S1), ("équinoxe (midi)", S2), ("hiver (midi)", S3), ("nuageux", S4)):
    y = [r[f"min_prudent_{s}"] for r in sol]
    a.plot(cv, y, color=col, lw=2, marker="o", ms=8, mec="white", mew=2, label=s)
a.axhline(sol[0]["min_prudent_été (midi)"], color=INK2, lw=1, ls=":")
a.set(title="3. Autonomie selon la surface solaire (aile prudente)", xlabel="part de l'aile couverte de cellules (%)",
      ylabel="minutes de vol (batterie 300 mAh)", ylim=(0, 26))
a.legend(frameon=False, loc="lower left", ncol=2)
a.text(cv[-1], sol[-1]["min_prudent_été (midi)"] + 1, f"{sol[-1]['min_prudent_été (midi)']:.0f} min",
       ha="right", color=INK, fontsize=12)

# (d) masse
a = ax[1, 1]
b = sorted(o["budget"], key=lambda t: t[1])
lab = [f"{n}{' *' if s == 'HYP' else ''}" for n, _, s in b]
vals = [v for _, v, _ in b]
a.barh(lab, vals, color=S1, height=0.7, edgecolor="white", linewidth=2)
for i, v in enumerate(vals):
    a.text(v + 0.12, i, f"{v:.1f} g", va="center", color=INK, fontsize=11)
a.grid(axis="y", visible=False)
a.set(title=f"4. Masse sans solaire : {o['masse_sans_solaire_g']:.1f} g", xlabel="grammes   (* = hypothèse, à peser)",
      xlim=(0, max(vals) * 1.22))
a.tick_params(axis="y", labelsize=11)

fig.suptitle("SAMARE v3 — calculs de dimensionnement", x=0.02, ha="left", fontsize=18, fontweight="bold", color=INK)
fig.text(0.02, 0.952, "Bande de couleur = écart entre aile optimiste et aile prudente (calée sur la graine d'érable).",
         color=INK2, fontsize=12)
fig.tight_layout(rect=(0, 0, 1, 0.95))
fig.savefig("resultats/tableau.png", facecolor="white")
print("ok")
