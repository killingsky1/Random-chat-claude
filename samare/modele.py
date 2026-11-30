"""SAMARE - modèle de calcul d'une aile tournante (double samare).

Méthode : théorie de l'élément de pale + quantité de mouvement (écoulement
uniforme), avec la courbe empirique de Leishman pour la descente (sillage
turbulent et autorotation). Polaire de plaque mince cambrée à bas Reynolds.

Chaque nombre est marqué SOURCE (mesuré ailleurs) ou HYP (hypothèse à mesurer).
"""
import numpy as np
from scipy.optimize import brentq

G = 9.81


def isa(h):
    """Atmosphère standard : densité, température (K), viscosité."""
    T = 288.15 - 0.0065 * h
    p = 101325 * (T / 288.15) ** 5.2559
    mu = 1.458e-6 * T ** 1.5 / (T + 110.4)
    return p / (287.05 * T), T, mu


# ---------- polaires (HYP : deux bornes) ----------
# Calage sur la graine d'érable (Norway maple, 130 mg, 1,0-1,1 m/s, 16 +/- 5 Hz) :
# portance décrochée lev=1,7 et traînée en plus cdx=0,06 donnent 1,22 m/s et 18 Hz.
# "prudent" garde ce calage (aile de graine, rugueuse) ; "optimiste" enlève la traînée en plus.
POLAIRES = {
    "optimiste": dict(camb=0.05, k=0.03, cdx=0.00, clmax=1.2, lev=1.7),
    "prudent":   dict(camb=0.05, k=0.03, cdx=0.06, clmax=1.0, lev=1.7),
}


def polaire(alpha, Re, p):
    a, a0 = 2 * np.pi * 0.9, -2 * p["camb"]          # pente, angle de portance nulle
    x = alpha - a0
    cl_lin = a * x
    cl_dec = p["lev"] * np.sin(2 * x)                   # décroché (tourbillon de bord d'attaque)
    cd0 = 2.656 / np.sqrt(np.maximum(Re, 30)) + p["cdx"]  # frottement laminaire, 2 faces
    cd_lin = cd0 + p["k"] * cl_lin ** 2
    cd_dec = cd0 + 2 * np.sin(x) ** 2
    w = 1 / (1 + np.exp(-(np.abs(x) - p["clmax"] / a) / np.radians(2)))
    return (1 - w) * cl_lin + w * cl_dec, (1 - w) * cd_lin + w * cd_dec


def induit(Vc, vh):
    """Vitesse induite uniforme (Leishman) en montée, descente et autorotation."""
    x = Vc / vh
    if x >= 0:
        f = -x / 2 + np.sqrt((x / 2) ** 2 + 1)
    elif x > -2:
        f = 1 - 1.125 * x - 1.372 * x ** 2 - 1.718 * x ** 3 - 0.655 * x ** 4
    else:
        f = -x / 2 - np.sqrt((x / 2) ** 2 - 1)
    return f * vh


class Rotor:
    """r : rayons des éléments (m) ; c : cordes (m) ; nb : nombre d'ailes."""

    def __init__(self, r, c, nb, theta_deg, B=0.97, cone_deg=0.0):
        self.r, self.c, self.nb = np.asarray(r), np.asarray(c), nb
        self.th = np.radians(theta_deg)
        self.B, self.cos = B, np.cos(np.radians(cone_deg))
        self.dr = np.gradient(self.r)
        self.R = self.r[-1]

    def forces(self, Om, Vc, vi, rho, mu, pol):
        r, c = self.r * self.cos, self.c
        ut, up = Om * r, Vc + vi
        phi = np.arctan2(up, ut)
        U2 = ut ** 2 + up ** 2
        cl, cd = polaire(self.th - phi, rho * np.sqrt(U2) * c / mu, pol)
        cl = np.where(r > self.B * self.R * self.cos, 0.0, cl)  # perte en bout
        q = 0.5 * rho * U2 * c * self.dr * self.nb
        T = np.sum(q * (cl * np.cos(phi) - cd * np.sin(phi))) * self.cos
        Q = np.sum(q * (cl * np.sin(phi) + cd * np.cos(phi)) * r)
        return T, Q

    def vh(self, W, rho):
        return np.sqrt(W / (2 * rho * np.pi * (self.B * self.R * self.cos) ** 2))

    def vol(self, W, Vc, rho, mu, pol):
        """Vol motorisé (stationnaire si Vc=0) : renvoie Om (rad/s) et puissance rotor (W)."""
        vi = induit(Vc, self.vh(W, rho))
        f = lambda Om: self.forces(Om, Vc, vi, rho, mu, pol)[0] - W
        Om = brentq(f, 0.5, 3000)
        return Om, self.forces(Om, Vc, vi, rho, mu, pol)[1] * Om

    def autorot(self, W, rho, mu, pol, Qext=0.0):
        """Descente moteurs coupés (Qext>0 : couple récupéré par les génératrices).
        Renvoie (vitesse de descente m/s, Om rad/s) ou None si pas d'autorotation."""
        vh = self.vh(W, rho)
        Oms = np.geomspace(3000, 0.5, 220)

        def om_eq(Vc):
            vi = induit(Vc, vh)
            prev = None
            for Om in Oms:
                q = self.forces(Om, Vc, vi, rho, mu, pol)[1] + Qext
                if prev is not None and prev[1] > 0 >= q:
                    return brentq(lambda o: self.forces(o, Vc, vi, rho, mu, pol)[1] + Qext, Om, prev[0])
                prev = (Om, q)
            return None

        def dT(Vc):
            Om = om_eq(Vc)
            if Om is None:
                return -W
            return self.forces(Om, Vc, induit(Vc, vh), rho, mu, pol)[0] - W

        # Sous ~1,5 vh on est dans l'anneau tourbillonnaire : la théorie y donne des
        # solutions non physiques (plus d'énergie que la chute n'en fournit). On l'exclut.
        Vs = -np.geomspace(1.5 * vh, 25, 60)
        vals = [dT(v) for v in Vs]
        for i in range(1, len(Vs)):
            if vals[i - 1] < 0 <= vals[i]:
                Vd = brentq(dT, Vs[i - 1], Vs[i], xtol=1e-3)
                Om = om_eq(Vd)
                if Om is None:                      # bord de la zone d'autorotation
                    Vd = Vs[i]
                    Om = om_eq(Vd)
                return -Vd, Om
        return None
