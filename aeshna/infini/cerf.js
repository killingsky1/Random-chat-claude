/* Vol au fil : le drone reste accroché à un fil très mince et vole en 8 en travers du vent, comme un cerf-volant.
   Ses hélices, repliées en moulin, font éolienne. Masse ponctuelle, fil élastique, vent plus fort en hauteur, rafales.
   Repère : x dans le sens du vent, y de côté, z haut, ancrage à l'origine. HYP = hypothèse à mesurer. */
const G = 9.81, RHO = 1.225, MU = 1.789e-5, RAD = Math.PI / 180, lim = (x, a, b) => x < a ? a : x > b ? b : x;
const A_HEL = 4 * Math.PI * 0.0325 ** 2, F = 0.0013876;                       // disques des hélices ; traînée du corps (étude)
const DRONES = {
  actuel: { m: 0.0817, S: 0.01422, env: 0.30, PV: 0.5843 * 0.22 * 0.9, E: 10190 },
  infini: { m: 0.086, S: 0.0300, env: 0.56, PV: 0.70 * 0.22 * 0.9, E: 10e-3 * 350 * 3600 * 0.85 },       // ailes à 2 plis, 10 g de batterie silicium à 350 Wh/kg, bras inclinables, convertisseur du fil (HYP)
};
const F0 = 0.5 * 24e-3 * 24e-3 + 4 * 14e-3 * 14e-3 + 4 * 0.6 * 45e-3 * 4e-3 + 4 * 6e-3 * 3e-3;
const AILE = { prudente: { cdx: 0.06, clmax: 1.0 }, moyenne: { cdx: 0.03, clmax: 1.1 } };
/* fil : une âme en Dyneema de 0,08 mm (porte) et deux fils émaillés cuivre-aluminium de 0,08 mm (courant), torsadés */
const FIL = { ame: 0.08e-3, d: 0.20e-3, E: 90e9, cd: 1.1, lin: 0.25 * Math.PI * (0.08e-3 ** 2 * 970 + 2 * 0.08e-3 ** 2 * 3630 * 1.15), ohm: 2 * 2.75e-8 / (0.25 * Math.PI * 0.08e-3 ** 2) }; FIL.rupture = 0.25 * Math.PI * FIL.ame ** 2 * 3.0e9 * 0.6;      // HYP : 60 % de la fibre
const RDT_VOL = 0.45, POUSSEE = 0.45;                                          // hélice × moteur en croisière (HYP) ; poussée maxi utile, N
const ETA_MOULIN = 0.35, P_AV = 0.25;                                          // hélice de drone en moulin × génératrice (HYP) ; électronique en veille active (HYP)

function polaire(al, V, d, aile, o) {
  const a = 2 * Math.PI * 0.9, x = al + 0.10, AR = d.env * d.env / d.S, Re = Math.max(RHO * V * d.S / d.env / MU, 30);
  const cl1 = a * x, cl2 = 1.7 * Math.sin(2 * x), cd0 = 2.656 / Math.sqrt(Re) + aile.cdx, s = Math.sin(x), w = 1 / (1 + Math.exp(-(Math.abs(x) - aile.clmax / a) / (2 * RAD)));
  o.cl = (1 - w) * cl1 + w * cl2; o.cd = (1 - w) * (cd0 + 0.03 * cl1 * cl1) + w * (cd0 + 2 * s * s) + o.cl * o.cl / (Math.PI * AR * 0.75); return o;
}
/* trois façons de voler : 'rond' (cercle au-dessus de l'ancrage, fil mou), 'huit' (en travers du vent, fil tendu), 'fixe' (cerf-volant immobile)
   réglages appris : demi-largeur, hauteur du centre (degrés), demi-hauteur, vitesse voulue, rayon du chemin / longueur du fil, longueur du fil, distance visée */
const REG = [['az', 8, 50, 25], ['el', 15, 75, 40], ['b', -18, 18, 8], ['vr', 6, 20, 9.5], ['ro', 0.93, 1.06, 1.02], ['L', 25, 90, 50], ['l1', 5, 16, 8]];

function vole(d, aile, w100, p, duree, graine, trace, mode = 'huit') {
  const o = {}, dt = 0.008, L = p.L, kf = FIL.E * Math.PI / 4 * FIL.ame ** 2 / L, cf = 2 * 0.25 * Math.sqrt(kf * d.m); let s = graine * 16807 % 2147483647; const ph = []; for (let i = 0; i < 8; i++) { s = s * 16807 % 2147483647; ph.push(s / 2147483647 * 6.283); }
  const Rr = Math.min(p.az * 0.8, L * 0.7), Hr = Math.sqrt(L * L - Rr * Rr) * 0.9, chemin = (u, c) => { if (mode === 'rond') { c[0] = Rr * Math.cos(u); c[1] = Rr * Math.sin(u); c[2] = Hr; return; } const f = p.az * RAD * Math.sin(u), h = Math.max(p.el * RAD + p.b * RAD * Math.sin(2 * u), 8 / L), R = L * p.ro; c[0] = R * Math.cos(h) * Math.cos(f); c[1] = R * Math.cos(h) * Math.sin(f); c[2] = R * Math.sin(h); };
  const c = [0, 0, 0], c2 = [0, 0, 0]; let u = 0, x, y, z, vx, vy, vz; chemin(0, c); chemin(0.02, c2); { const k = mode === 'huit' ? Math.min(1, 1 / p.ro) : 1; x = c[0] * k; y = c[1] * k; z = c[2] * k; const l = Math.hypot(c2[0] - c[0], c2[1] - c[1], c2[2] - c[2]), v0 = p.vr; vx = (c2[0] - c[0]) / l * v0; vy = (c2[1] - c[1]) / l * v0; vz = (c2[2] - c[2]) / l * v0; if (mode === 'fixe') { const e = p.el * RAD; x = L * Math.cos(e); y = 0; z = L * Math.sin(e); vx = vy = vz = 0; } }
  const x0 = x, z0 = z; let Vv = p.vr, n = 0, zmin = 1e9, zmax = 0, Tmax = 0, Vm = 0, gen = 0, mot = 0, t = 0, sat = 0; const N = duree / dt, chauffe = 10 / dt, Pz = d.m * G + FIL.lin * L * G * 0.5, clm = aile.clmax * 0.92, pente = 2 * Math.PI * 0.9;
  for (let i = 0; i < N; i++) {
    t = i * dt; const prof = Math.pow(Math.max(z, 1) / 100, 0.18), g1 = Math.sin(t * 0.7 + y / 19 + ph[0]) + 0.6 * Math.sin(t * 1.9 + z / 8 + ph[1]) + 0.4 * Math.sin(t * 4.1 + y / 5 + ph[2]);
    const wx = w100 * prof * (1 + 0.09 * g1 + 0.10 * Math.sin(t * 0.09 + ph[3])), wy = w100 * 0.08 * (Math.sin(t * 0.5 + ph[4]) + 0.5 * Math.sin(t * 1.3 + ph[5])), wz = w100 * 0.05 * (Math.sin(t * 0.8 + ph[6]) + 0.5 * Math.sin(t * 2.3 + ph[7]));
    const ax = vx - wx, ay = vy - wy, az = vz - wz, V = Math.hypot(ax, ay, az) + 1e-6, ix = ax / V, iy = ay / V, iz = az / V, r = Math.hypot(x, y, z), rx = x / r, ry = y / r, rz = z / r, vg2 = vx * vx + vy * vy + vz * vz, vg = Math.sqrt(vg2) + 1e-6;
    const T = r > L ? Math.max(0, kf * (r - L) + cf * (vx * rx + vy * ry + vz * rz)) : 0; let gx, gy, gz;
    if (mode === 'fixe') { gx = 0; gy = lim(-0.5 * y - 1.1 * vy, -4, 4); gz = lim(0.5 * (z0 - z) - 1.1 * vz, -4, 4); }        // se tient au même endroit
    else {                                     // vise un point du chemin en avant de lui
      for (let k = 0; k < 40; k++) { chemin(u, c); if (Math.hypot(c[0] - x, c[1] - y, c[2] - z) > p.l1) break; u += 0.02; } const dx = c[0] - x, dy = c[1] - y, dz = c[2] - z, l = Math.hypot(dx, dy, dz) + 1e-6, co = (dx * vx + dy * vy + dz * vz) / (l * vg), k = 2 * vg2 / l; gx = k * (dx / l - co * vx / vg); gy = k * (dy / l - co * vy / vg); gz = k * (dz / l - co * vz / vg); if (co < 0) { gx *= 2; gy *= 2; gz *= 2; }
    }
    /* force d'air voulue, puis angle d'aile pour l'obtenir */
    let fx = d.m * gx + T * rx, fy = d.m * gy + T * ry, fz = d.m * gz + T * rz + Pz; const dd = fx * ix + fy * iy + fz * iz; fx -= dd * ix; fy -= dd * iy; fz -= dd * iz; const Fv = Math.hypot(fx, fy, fz) + 1e-9, q = 0.5 * RHO * V * V, cl = lim(Fv / (q * d.S), 0.1, clm), al = cl / pente - 0.10; fx /= Fv; fy /= Fv; fz /= Fv;
    polaire(al, V, d, aile, o); const Lf = q * d.S * o.cl;
    /* les hélices tiennent la vitesse : moteur si trop lent, moulin si trop vite */
    const dv = p.vr - V; let Th = lim(0.35 * dv, 0, POUSSEE); const a = lim(-0.10 * (dv + 0.4), 0, 0.33), ct = 4 * a * (1 - a), Df = q * (d.S * o.cd + F0 + ct * A_HEL + 0.25 * FIL.cd * FIL.d * r) - Th;
    vx += (Lf * fx - Df * ix - T * rx) / d.m * dt; vy += (Lf * fy - Df * iy - T * ry) / d.m * dt; vz += (Lf * fz - Df * iz - T * rz - Pz) / d.m * dt; x += vx * dt; y += vy * dt; z += vz * dt;
    if (i > chauffe) { gen += q * V * A_HEL * 4 * a * (1 - a) ** 2 * ETA_MOULIN; mot += Th * V / RDT_VOL; Vm += V; n++; if (Fv / (q * d.S) > clm) sat++; Tmax = Math.max(Tmax, T); zmin = Math.min(zmin, z); zmax = Math.max(zmax, z); }
    if (trace && i % 12 === 0) trace.push([+x.toFixed(1), +y.toFixed(1), +z.toFixed(1), +V.toFixed(1)]);
    if (z < 6 || !(V < 70)) return { ok: false, t, P: -9 + t / duree, Tmax };
  }
  return { ok: true, t, P: (gen - mot) / n - P_AV, gen: gen / n, mot: mot / n, V: Vm / n, zmin, zmax, Tmax, sat: sat / n };
}
function hasard(s) { return () => (s = s * 16807 % 2147483647) / 2147483647; }
/* il apprend son 8 : entropie croisée, même méthode que le sandbox */
function apprend(d, aile, w, o = {}) {
  const { gen = 14, pop = 26, elite = 6, duree = 60, graine = 5, dep, mode = 'huit' } = o, al = hasard(graine * 7919 + 13), N = () => Math.sqrt(-2 * Math.log(al() + 1e-9)) * Math.cos(6.283 * al()); let mu = REG.map(r => dep ? (dep[r[0]] - r[1]) / (r[2] - r[1]) : (r[3] - r[1]) / (r[2] - r[1])), sg = REG.map(() => 0.28), best = null;
  const P = v => { const p = {}; REG.forEach((r, i) => p[r[0]] = r[1] + lim(v[i], 0, 1) * (r[2] - r[1])); return p; };
  for (let g = 0; g < gen; g++) { const L = []; for (let k = 0; k < pop; k++) { const v = mu.map((m, i) => lim(k ? m + sg[i] * N() : m, 0, 1)), p = P(v); let s = 0; for (const h of [1, 2]) { const f = vole(d, aile, w, p, duree, graine * 10 + h, null, mode); s += (f.P - Math.max(0, f.Tmax - FIL.rupture * 0.6) * 2 - (f.ok ? 6 * Math.max(0, f.sat - 0.02) + Math.max(0, 14 - f.zmin) * 0.3 : 0)) / 2; if (!f.ok) { s -= 5; break; } } L.push({ v, s, p, mode }); }
    L.sort((a, b) => b.s - a.s); if (!best || L[0].s > best.s) best = L[0]; const E = L.slice(0, elite); mu = mu.map((_, i) => E.reduce((a, e) => a + e.v[i], 0) / elite); sg = sg.map((s, i) => Math.max(0.03, 0.3 * s + 0.7 * Math.sqrt(E.reduce((a, e) => a + (e.v[i] - mu[i]) ** 2, 0) / elite))); }
  return best;
}
module.exports = { DRONES, AILE, FIL, REG, vole, apprend, polaire, P_AV, A_HEL, F0, lim, ETA_MOULIN };
if (require.main === module) {
  const [, , nom = 'infini', a = 'moyenne', vents = '12,10,8,6,5,4,3,2,0.5'] = process.argv, d = DRONES[nom]; console.log(`${nom}, aile ${a}, fil ${(FIL.d * 1e3).toFixed(2)} mm, rupture ${FIL.rupture.toFixed(1)} N`);
for (const w of vents.split(',').map(Number)) { let m = null; for (const mode of ['rond', 'huit', 'fixe']) { if (mode === 'fixe' && w < 7) continue; const b = apprend(d, AILE[a], w, { mode, gen: mode === "huit" ? 12 : 8, pop: mode === "huit" ? 24 : 14 }); let ok = 0, P = 0, T = 0, z0 = 1e9, z1 = 0, V = 0, g_ = 0, mo = 0; for (let g = 1; g <= 4; g++) { const f = vole(d, AILE[a], w, b.p, 300, 900 + g, null, mode); ok += f.ok; P += f.P / 4; T = Math.max(T, f.Tmax); if (f.ok) { z0 = Math.min(z0, f.zmin); z1 = Math.max(z1, f.zmax); V = f.V; g_ = f.gen; mo = f.mot; } }
    const q = { mode, ok, P, t: `vent ${w} m/s ${mode} : tient ${ok}/4, bilan sans soleil ${P.toFixed(2)} W (moulin ${g_.toFixed(2)}, moteur ${mo.toFixed(2)}), vitesse ${V.toFixed(1)}, hauteur ${z0.toFixed(0)}-${z1.toFixed(0)} m, tension max ${T.toFixed(1)} N | ` + Object.entries(b.p).map(([k, v]) => k + ' ' + v.toFixed(2)).join(' ') }; if (process.argv[5]) console.log('   ', q.t); if (!m || q.ok > m.ok || (q.ok === m.ok && q.P > m.P)) m = q; } console.log(m.t); }
}
