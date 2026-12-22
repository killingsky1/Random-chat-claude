"""Portance de la vraie forme découpée (méthode des tourbillons en réseau). Donne la surface, le foyer, l'angle de pli arrière qui équilibre, et la traînée induite.
x avant, y extérieur, en mètres. python vlm.py"""
import os, sys, numpy as np; ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(ICI, "..")); import gabarit
def contour(y): return gabarit.contour(min(y, 99.5))
def rectangle(b, c): return lambda y: (c, 0.)
def reseau(cont, b2, nx, ny, diedre, pli=0., xpli=None, y0=0.0):
    """Panneaux de la demi-aile + symétrie. pli : angle vers le haut (rad) derrière la ligne xpli."""
    th = np.linspace(0, np.pi / 2, ny + 1); Y = y0 + (b2 - y0) * np.sin(th); Y[-1] -= .004 * b2; P = []
    for j in range(ny):
        for s in (1, -1):
            for i in range(nx):
                def pt(y, u):
                    av, ar = cont(y * 1e3) if cont.__name__ != "<lambda>" else cont(y); av, ar = (av / 1e3, ar / 1e3) if cont.__name__ != "<lambda>" else (av, ar); x = av - (av - ar) * u; z = (y - y0) * np.tan(diedre)
                    return np.array([x, s * y, z])
                q = [pt(Y[j + k], (i + v) / nx) for k, v in ((0, .25), (1, .25), (0, 1), (1, 1), (0, 0), (1, 0))]; m = (pt(Y[j], (i + .75) / nx) + pt(Y[j + 1], (i + .75) / nx)) / 2; n = np.cross(q[3] - q[4], q[5] - q[2]) * s; n = n if n[2] > 0 else -n; S = np.linalg.norm(np.cross(q[3] - q[4], q[5] - q[2])) / 2; n = n / np.linalg.norm(n); a, b = (q[0], q[1]) if s > 0 else (q[1], q[0])
                if xpli is not None and m[0] < xpli: n = n + np.array([np.sin(pli), 0, 0]); n = n / np.linalg.norm(n)      # pli vers le haut : la normale se couche vers l'avant (géométrie à plat, comme AVL)
                P.append((a, b, m, n, S))
    return P
def seg(p, a, b):      # vitesse induite par un segment de tourbillon unitaire
    r1, r2 = p - a, p - b; c = np.cross(r1, r2); c2 = (c ** 2).sum(-1); n1, n2 = np.linalg.norm(r1, axis=-1), np.linalg.norm(r2, axis=-1); k = ((b - a) * (r1 / n1[..., None] - r2 / n2[..., None])).sum(-1); return np.where(c2[..., None] < 1e-26, 0, c * (k / np.maximum(c2, 1e-26))[..., None] / (4 * np.pi))
def resout(P, al, xg):
    A = np.array([p[0] for p in P]); B = np.array([p[1] for p in P]); C = np.array([p[2] for p in P]); n = np.array([p[3] for p in P]); S = np.array([p[4] for p in P]); U = np.array([-np.cos(al), 0, np.sin(al)]); L = 20.; d = np.array([-L, 0, 0])      # sillage dans le plan de la feuille
    def inf(X): X = X[:, None, :]; return seg(X, A[None], B[None]) + seg(X, B[None], (B + d)[None]) + seg(X, (A + d)[None], A[None])
    M = inf(C); G = np.linalg.solve((M * n[:, None, :]).sum(-1), -(U * n).sum(-1)); mi = (A + B) / 2; V = U + (inf(mi) * G[None, :, None]).sum(1); f = 1.225 * np.cross(V * G[:, None], B - A); Fo = f.sum(0); q = .5 * 1.225; Sr = (S * np.abs(n[:, 2])).sum(); r = mi - np.array([xg, 0, 0]); My = (r[:, 2] * f[:, 0] - r[:, 0] * f[:, 2]).sum(); port = np.array([np.sin(al), 0, np.cos(al)]); tr = U; return Fo @ port / q / Sr, Fo @ tr / q / Sr, My / q / Sr, Sr      # My < 0 : pique du nez vers le haut ? voir signe plus bas
def etude(cont, b2, diedre=np.radians(8), xpli=-.045, nx=9, ny=14, y0=0.0):
    P = reseau(cont, b2, nx, ny, diedre, y0=y0); a = resout(P, np.radians(4), 0); b = resout(P, np.radians(8), 0); cla = (b[0] - a[0]) / np.radians(4); xnp = -(b[2] - a[2]) / (b[0] - a[0]); return cla, xnp, a[3]
if __name__ == "__main__":
    P = reseau(rectangle(1, 1), 1.25, 8, 14, 0.); a, b = resout(P, .05, 0), resout(P, .1, 0); print(f"contrôle rectangle allongement 2,5 : pente {(b[0]-a[0])/.05:.2f} /rad (théorie Helmbold {2*np.pi*2.5/(2+(2.5**2+4)**.5):.2f}), foyer à {100*(1+(b[2]-a[2])/(b[0]-a[0])):.0f} % de corde (théorie 20 à 25)")
    P = reseau(rectangle(1, .08), .1, 8, 14, 0.); a, b = resout(P, .05, 0), resout(P, .1, 0); print(f"même contrôle à la vraie taille (20 x 8 cm) : pente {(b[0]-a[0])/.05:.2f}")
    ys = np.linspace(.2, 99.4, 500); c = np.array([contour(y)[0] - contour(y)[1] for y in ys]); S = 2 * np.trapezoid(c, ys) / 1e6; mac = 2 * np.trapezoid(c ** 2, ys) / 1e6 / S * 1e-0; xc = 2 * np.trapezoid([(contour(y)[0] ** 2 - contour(y)[1] ** 2) / 2 for y in ys], ys) / 1e6 / S
    cla, xnp, Sr = etude(contour, .100, nx=10, ny=18); print(f"feuille : {S*1e4:.0f} cm2, corde moyenne {mac:.0f} mm, centre du papier x = {xc:.1f} mm, pente {cla:.2f} /rad, foyer x = {xnp*1e3:.1f} mm (surface réseau {Sr*1e4:.0f})")
    for marge in (.05, .08, .12):
        xg = xnp + marge * mac / 1e3
        for pli in (5, 10, 15):
            P = reseau(contour, .1, 10, 18, np.radians(10), np.radians(pli), -.050); r = np.array([resout(P, np.radians(al), xg)[:3] for al in (0, 4, 8, 12, 16)]); A = [0, 4, 8, 12, 16]; k = np.argsort(r[:, 2]); al = np.interp(0, r[k, 2], np.array(A)[k]); print(f"  marge {marge*100:.0f} % (centre de gravité x = {xg*1e3:.0f} mm), pli {pli}° : équilibre à {al:.1f}°, portance {np.interp(al, A, r[:, 0]):.2f}, traînée induite {np.interp(al, A, r[:, 1]):.3f}")
