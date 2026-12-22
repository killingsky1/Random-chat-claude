"""Lancers simulés du planeur de carton : corps rigide à 6 degrés de liberté, 24 bandes d'aile, corps vertical, défauts de main et de découpage.
python lance.py [dièdre pli masse_en_plus centre] ; deux traînées : « belle » (bord d'attaque qui aide) et « dure » (plaque plate sans aide)."""
import sys, json, numpy as np, gabarit as g, vlm
G, RHO, NU = 9.81, 1.2, 1.5e-5
def avion(diedre=13.4, pli=5., plus=0., dcg=0., corps_bas=True):
    t = g.tout(); N = 24; ye = np.linspace(-99.5, 99.5, N + 1); y = (ye[1:] + ye[:-1]) / 2e3; dy = (ye[1] - ye[0]) / 1e3; av, ar = np.array([g.contour(abs(v) * 1e3) for v in y]).T / 1e3; c = av - ar; S = c * dy; d = np.radians(diedre)
    if (diedre, pli) not in avion.C:      # le réseau de tourbillons donne pente, foyer, et l'effet du pli
        P = vlm.reseau(vlm.contour, .1, 9, 14, d); a, b = vlm.resout(P, .05, 0)[:3], vlm.resout(P, .10, 0)[:3]; Q = vlm.reseau(vlm.contour, .1, 9, 14, d, np.radians(pli), t["pli_x"] / 1e3); e = vlm.resout(Q, .05, 0)[:3]; avion.C[diedre, pli] = ((b[0] - a[0]) / .05, -(b[2] - a[2]) / (b[0] - a[0]), e[0] - a[0], e[2] - a[2], b[1] / b[0] ** 2)
    k, xn, dCL, dCM, ki = avion.C[diedre, pli]; xq = av - .25 * c; xq = xq + (xn - (xq * S).sum() / S.sum()); M = t["M"] / 1e3 + plus; ma, mc, mp = t["m_aile"] / 1e3, t["m_corps"] / 1e3, t["piece"]["g"] / 1e3 + plus * 0; xg = t["CG"] / 1e3 + dcg; z = np.abs(y) * np.tan(d)
    dm = ma * S / S.sum(); xm = (av + ar) / 2; I = np.array([(dm * (y ** 2 + z ** 2)).sum() + mc * .012 ** 2, (dm * ((xm - xg) ** 2 + c ** 2 / 12)).sum() + mc * (.140 ** 2 / 12 + (t["xc"] / 1e3 - xg) ** 2) + mp * (t["x_piece"] / 1e3 - xg) ** 2, 0]); I[2] = I[0] + I[1]; zg = -(mc * .013 + (mp + plus) * .012 - (dm * z).sum()) / M
    xb = np.linspace(-.051, .079, 14); hb = np.interp(xb, [-.056, .026], [.010, .022]); return dict(y=y, z=z - zg, c=c, S=S, xq=xq - xg, x3=xq - .5 * c - xg, k=k, ki=ki, dCL=dCL, dCM=dCM - dCL * 0, St=S.sum(), xg=xg, M=M, I=I, d=d, cm=(c * S).sum() / S.sum(), xb=xb - xg, Sb=hb * (xb[1] - xb[0]), zb=-hb / 2 - zg)
avion.C = {}
def lance(p, n=300, H=1.5, V0=None, dure=False, graine=1, dt=1 / 400, T=6., parfait=False):
    r = np.random.default_rng(graine); s = 0. if parfait else 1.; W = p["M"] * G; Vt = np.sqrt(2 * W / RHO / p["St"] / .45); V = (V0 or Vt) * (1 + s * r.normal(0, .15, n)); th = np.radians(-10 + s * r.normal(0, 6, n)); ph = np.radians(s * r.normal(0, 6, n)); gau = np.radians(s * r.normal(0, .7, (n, 2))); xg = s * r.normal(0, .0015, n); dpli = 1 + s * r.normal(0, .25, n)
    R = np.zeros((n, 3, 3)); ct, st, cp, sp = np.cos(th), np.sin(th), np.cos(ph), np.sin(ph); R[:, :, 0] = np.stack([ct, 0 * ct, st], 1); R[:, :, 1] = np.stack([-st * sp, cp, ct * sp], 1); R[:, :, 2] = np.cross(R[:, :, 0], R[:, :, 1]); v = R[:, :, 0] * V[:, None]; w = np.zeros((n, 3)); x = np.zeros((n, 3)); x[:, 2] = H; w[:, 1] = s * r.normal(0, .5, n)
    y, z, c, S = p["y"], p["z"], p["c"], p["S"]; sg = np.sign(y); sd, cd_ = np.sin(p["d"]), np.cos(p["d"]); nz, ny = cd_, -sg * sd; w_g = np.where(sg > 0, gau[:, :1], gau[:, 1:]); fin = np.zeros((n, 4)); vol = np.ones(n, bool); hist = []
    ma = RHO * np.pi / 4 * (c ** 2 * (y[1] - y[0])); Ia = p["I"] + np.array([(ma * y ** 2).sum(), (ma * c ** 2 / 32).sum(), 0]); mz_ = p["M"] + ma.sum() * .5
    for i in range(int(T / dt)):
        b = np.einsum("nij,ni->nj", R, v); bx = b[:, :1] - w[:, 2:] * y + w[:, 1:2] * z; by = b[:, 1:2] + w[:, 2:] * p["x3"] - w[:, :1] * z; bz = b[:, 2:] + w[:, :1] * y - w[:, 1:2] * p["x3"]; un = by * ny + bz * nz; V2 = bx ** 2 + un ** 2 + 1e-9; Vl = np.sqrt(V2); a = np.arctan2(-un, bx) + w_g
        q = .5 * RHO * V2 * S; aa = np.abs(a); sat = np.clip(1 - (aa - .28) / .25, 0, 1); Cp = p["k"] * np.sin(a) * np.cos(a); Cd90 = 1.7 * np.sin(a) * np.abs(np.sin(a)); CN = sat * Cp + (1 - sat) * Cd90; fl = p["dCL"] * dpli[:, None]; Re = np.maximum(300, Vl * c / NU); cf = 1.35 * 2 * 1.328 / np.sqrt(Re) + .006
        CLt = CN + fl; Cx = cf + (np.abs(CLt * np.sin(a)) if dure else p["ki"] * CLt ** 2 + .028 * CLt ** 2 + (1 - sat) * np.abs(CN * np.sin(a))); L = q * CLt; D = q * Cx; X = L * (-un / Vl) - D * bx / Vl; Nn = L * bx / Vl - D * un / Vl; Fy, Fz = Nn * ny, Nn * nz; xc = p["xq"] - (1 - sat) * .2 * c - xg[:, None]
        F = np.stack([X.sum(1), Fy.sum(1), Fz.sum(1)], 1); Mo = np.stack([(y * Fz - z * Fy).sum(1), (z * X - xc * Fz).sum(1), (xc * Fy - y * X).sum(1)], 1); qt = .5 * RHO * (Vl.mean(1)) ** 2 * p["St"]; Mo[:, 1] += qt * dpli * (p["dCM"] + p["dCL"] * ((p["xq"] * S).sum() / p["St"] + p["xg"])) 
        vb = b[:, 1:2] + w[:, 2:] * p["xb"] - w[:, :1] * p["zb"]; Ub = np.maximum(np.abs(b[:, :1]), .1); fb = -.5 * RHO * p["Sb"] * (1.6 * Ub * vb + 1.2 * np.abs(vb) * vb); F[:, 1] += fb.sum(1); Mo[:, 2] += (p["xb"] * fb).sum(1); Mo[:, 0] += -(p["zb"] * fb).sum(1)      # corps : plaque verticale
        acc = np.einsum("nij,nj->ni", R, F / np.array([p["M"], p["M"], mz_])); acc[:, 2] -= G * p["M"] / mz_ if False else G; v = v + acc * dt; w = np.clip(w + (Mo - np.cross(w, w * Ia)) / Ia * dt, -40, 40); th_ = w * dt; K = np.zeros((n, 3, 3)); K[:, 0, 1], K[:, 0, 2], K[:, 1, 0], K[:, 1, 2], K[:, 2, 0], K[:, 2, 1] = -th_[:, 2], th_[:, 1], th_[:, 2], -th_[:, 0], -th_[:, 1], th_[:, 0]; R = R + R @ K + .5 * R @ K @ K
        if i % 40 == 0: U, _, Vh = np.linalg.svd(R); R = U @ Vh; hist.append((x.copy(), R[:, 2, 0].copy(), v.copy()))
        x = x + v * dt; to = vol & (x[:, 2] <= 0); fin[to] = np.stack([x[to, 0], x[to, 1], np.full(to.sum(), i * dt), np.degrees(np.arcsin(np.clip(R[to, 2, 1], -1, 1)))], 1); vol &= ~to
        if not vol.any(): break
    fin[vol] = np.nan; return fin, hist
if __name__ == "__main__":
    A = [float(a) for a in sys.argv[1:]] + [None] * 4; p = avion(A[0] or 13.4, A[1] if A[1] is not None else 5., A[2] or 0., (A[3] or 0.) / 1e3); print(f"dièdre {A[0] or 13.4}°, pli {A[1] if A[1] is not None else 5}°, {p['M']*1e3:.1f} g, centre {p['xg']*1e3:.0f} mm")
    for dure in (False, True):
        o = []
        for H in (1., 2.): f, h = lance(p, 150, H, dure=dure); d = np.hypot(f[:, 0], f[:, 1]); o.append((np.nanmedian(d), np.nanmedian(f[:, 2]), np.mean(np.abs(f[:, 1]) > .5 * np.abs(f[:, 0])), np.mean(np.abs(f[:, 3]) > 60)))
        fp, hp = lance(p, 1, 12., dure=dure, parfait=True, T=20); k = len(hp) // 3; dt_ = .1 * (len(hp) - 1 - k); e, s_ = hp[-1][0][0], hp[k][0][0]; vz = (s_[2] - e[2]) / dt_; vx = np.hypot(*(e - s_)[:2]) / dt_; print(f"  {'dure ' if dure else 'belle'} : 1 m -> {o[0][0]:.1f} m en {o[0][1]:.2f} s ; 2 m -> {o[1][0]:.1f} m en {o[1][1]:.2f} s ; écart {o[1][0]-o[0][0]:.1f} m par mètre ; plané établi {vx:.1f} m/s, chute {vz:.2f} m/s, finesse {vx/vz:.1f} ; de travers {100*o[1][2]:.0f} %, sur le dos ou le côté {100*o[1][3]:.0f} %")
