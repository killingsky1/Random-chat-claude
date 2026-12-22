/* L'idée de la cavité : une bulle d'argon dans l'eau, écrasée par le son (équation de Keller-Miksis), dans une cavité qui ne laisse rien sortir.
   Combien de chaleur, combien de lumière, et combien il en faudrait pour le drone ? node bulle.js */
const P0 = 101325, RHO = 998, C = 1481, MU = 1.0e-3, SIG = 0.0725, KB = 1.380649e-23, SB = 5.670374e-8;
function cycle(R0, Pa, f) {                    // un cycle de son ; gaz adiabatique pendant l'écrasement (gamma 5/3), isotherme avant, coeur dur de van der Waals
  const w = 2 * Math.PI * f, h = R0 / 8.86, Pg0 = P0 + 2 * SIG / R0; let R = R0, V = 0, t = 0, Rmax = R0, Tm = 293, Rmin = R0, chute = false, Rad = 0, Tad = 293, lum = 0, vmax = 0, fini = false;
  const pg = (R, chaud) => chaud ? Pg0 * ((R0 ** 3 - h ** 3) / (Rad ** 3 - h ** 3)) * ((Rad ** 3 - h ** 3) / (R ** 3 - h ** 3)) ** (5 / 3) : Pg0 * (R0 ** 3 - h ** 3) / (R ** 3 - h ** 3);
  const acc = (t, R, V) => { const ch = chute, p = pg(R, ch), dp = -(ch ? 5 : 3) * p * R * R * V / (R ** 3 - h ** 3), pl = p - 2 * SIG / R - 4 * MU * V / R, Ps = -Pa * Math.sin(w * t); const g = (1 + V / C) * (pl - P0 - Ps) / RHO + R / (RHO * C) * (dp + 2 * SIG * V / (R * R) + 4 * MU * V * V / (R * R)) + R / (RHO * C) * Pa * w * Math.cos(w * t) - 1.5 * V * V * (1 - V / (3 * C)); return g / ((1 - V / C) * R + 4 * MU / (RHO * C)); };
  const T = 1 / f; while (t < T && !fini) {
    const dt = Math.min(2e-9, 0.002 * R / (Math.abs(V) + 1)); const a1 = acc(t, R, V), R2 = R + V * dt / 2, V2 = V + a1 * dt / 2, a2 = acc(t + dt / 2, R2, V2); R += V2 * dt; V += a2 * dt; t += dt;
    if (R > Rmax) Rmax = R; if (!chute && V < 0 && R < R0 * 1.5 && Rmax > 3 * R0) { chute = true; Rad = R; } vmax = Math.max(vmax, -V);
    if (chute) { Tad = 293 * ((Rad ** 3 - h ** 3) / (R ** 3 - h ** 3)) ** (2 / 3); Tm = Math.max(Tm, Tad); Rmin = Math.min(Rmin, R); lum += 4 * Math.PI * R * R * SB * Tad ** 4 * dt; if (V > 0 && R > R0) fini = true; }
  }
  return { Rmax, Rmin, Tm, vmax, lum, Epot: 4 / 3 * Math.PI * Rmax ** 3 * P0 };
}
const b = cycle(4.5e-6, 1.32e5, 26500), f = 26500, MES = 1.6e-12;                 // éclat mesuré : environ 1 million de photons, 10 MeV = 1,6 pJ
console.log(`bulle de 4,5 µm gonflée à ${(b.Rmax * 1e6).toFixed(0)} µm puis écrasée à ${(b.Rmin * 1e6).toFixed(2)} µm à ${b.vmax.toFixed(0)} m/s : ${Math.round(b.Tm)} K (surface du Soleil : 5772 K)`);
console.log(`énergie d'un écrasement ${(b.Epot * 1e9).toFixed(1)} nJ, soit ${(b.Epot * f * 1e3).toFixed(2)} mW à ${f} fois/s ; lumière mesurée ${(MES * 1e12).toFixed(1)} pJ, soit ${(MES * f * 1e9).toFixed(0)} nW ; part devenue lumière ${(100 * MES / b.Epot).toFixed(4)} %`);
const besoin = 4.3; console.log(`pour ${besoin} W de lumière convertie à 60 % : ${(besoin / 0.6 / (MES * f) / 1e6).toFixed(0)} millions de bulles, et ${(besoin / 0.6 / (MES * f) * b.Epot * f / 1e3).toFixed(0)} kW de son dans une cavité parfaite`);
console.log(`cavité parfaite : 1 J de son donne 1 J de chaleur, jamais plus. Rendue en électricité : lumière ${(MES / b.Epot * 0.6 * 100).toFixed(4)} %, chaleur au mieux ${(100 * (1 - 293 / 373)).toFixed(0)} % (eau à 100 °C) ; une batterie rend plus de 90 %`);
console.log(`fusion : il faudrait environ 100 millions de degrés, la bulle en fait ${(1e8 / b.Tm).toFixed(0)} fois moins`);
