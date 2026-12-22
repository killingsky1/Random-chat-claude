/* Vol de la Vanesse : corps rigide à 6 degrés de liberté, aile en 8 bandes, chaque bande sent son propre vent. Repère corps : x avant, y gauche, z haut. Monde : x est, y nord, z haut. */
(() => {
const M = typeof require !== 'undefined' ? require('./modele.js') : self.MODELE, { G, RHO, lim } = M;
const NB = 8, PAS = 1 / 250;
/* vent : profil près du sol et tourbillons figés portés par le vent (somme de modes, de 0,5 à 40 m). it : intensité de turbulence */
class Vent {
  constructor(U = 3, dir = 270, graine = 1, it = 0.2, abri = 1) { this.U = U; this.it = it; this.abri = abri; let s = graine * 48271 % 2147483647; const al = () => (s = s * 48271 % 2147483647) / 2147483647; this.oriente(dir); this.m = [];
    for (let i = 0; i < 14; i++) { const L = 0.6 * Math.pow(70, i / 13), k = 6.283 / L, a = al() * 6.283, z = al() * 1.2 - 0.6, kx = k * Math.cos(a) * Math.cos(z), ky = k * Math.sin(a) * Math.cos(z), kz = k * Math.sin(z), e = [al() - .5, al() - .5, al() - .5], d = (e[0] * kx + e[1] * ky + e[2] * kz) / (k * k), v = [e[0] - d * kx, e[1] - d * ky, e[2] - d * kz], n = Math.hypot(...v), A = Math.pow(L, 1 / 3); this.m.push([kx, ky, kz, v[0] / n * A, v[1] / n * A, v[2] / n * A, al() * 6.283]); }
    const s2 = this.m.reduce((q, m) => q + (m[3] ** 2 + m[4] ** 2 + m[5] ** 2) / 2, 0); this.nor = Math.sqrt(3 / s2) * 0.8; }      // écart type par axe = it x vent moyen
  oriente(dir) { this.dir = dir; const a = dir * Math.PI / 180; this.dx = -Math.sin(a); this.dy = -Math.cos(a); }
  moyen(z) { const k = this.lisiere ? 0.45 + 0.55 * lim((z - 5) / 11, 0, 1) : 1; return this.U * this.abri * k * Math.pow(lim(z, 0.4, 200) / 10, 0.22); }      // lisiere : dans la clairière, les arbres coupent le vent
  en(x, y, z, t, o) { const u = this.moyen(z), X = x - this.dx * u * t, Y = y - this.dy * u * t; let a = 0, b = 0, c = 0; for (const m of this.m) { const s = Math.sin(m[0] * X + m[1] * Y + m[2] * z + m[6]); a += m[3] * s; b += m[4] * s; c += m[5] * s; } const g = this.nor * this.it * Math.max(u, 0.3 * this.U), w = Math.min(1, z / 3); o[0] = this.dx * u + a * g; o[1] = this.dy * u + b * g; o[2] = c * g * w * 0.7; return o; }
}
/* géométrie des bandes, inerties */
function cellule(d) {
  const L = [], h = d.b / 2, di = 7 * Math.PI / 180; for (let i = 0; i < NB; i++) { const y = -h + (i + 0.5) * d.b / NB, r = Math.abs(y) / h, c = d.c * (r < 0.4 ? 1.12 : r < 0.7 ? 1.12 : 0.64), bout = r > 0.8 ? 1 : 0; L.push({ y, r, z: Math.abs(y) * Math.tan(di) - 0.006, S: c * d.b / NB, c, ny: -Math.sign(y) * Math.sin(di * (1 + bout)), nz: Math.cos(di * (1 + bout)), vr: -0.035 * r }); }
  const S = L.reduce((a, b) => a + b.S, 0); for (const b of L) b.S *= d.S / S; const mw = d.mw, I = [mw * d.b * d.b / 12 + 2 * (d.mot + 0.00015) * 0.048 ** 2 + 4e-7, d.m * 0.024 ** 2, 0]; I[2] = I[0] + I[1] * 0.9; return { L, I, ma: RHO * Math.PI / 4 * d.c * d.c * d.b * 0.55 }; }
class Vanesse {
  constructor(d) { this.d = d; this.g = cellule(d); this.sm = 0.09; this.nid = [0, 0, 0]; this.remet(0, 0, 8, 0, 3.6); this.E = d.E * 0.6; }
  remet(x, y, z, cap, V) { this.p = [x, y, z]; this.v = [Math.sin(cap) * V, Math.cos(cap) * V, 0]; const a = Math.PI / 2 - cap; this.q = [Math.cos(a / 2), 0, 0, Math.sin(a / 2)]; this.w = [0, 0, 0]; this.u = [0, 0, 0.3, 0]; this.cmd = [0, 0, 0.3, 0]; this.t = 0; this.P = 0; this.a_ = [0, 0, 0]; this.al = 0; this.V = V; this.nf = 1; this.ouv = 1; this.ouvC = 1; }
  R() { const [w, x, y, z] = this.q; return [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x), 2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]; }
  angles() { const r = this.R(); return { roulis: Math.atan2(r[7], r[8]), tangage: Math.asin(lim(r[6], -1, 1)), cap: Math.atan2(r[0], r[3]) }; }      // roulis > 0 : penche à droite
  /* cmd : [roulis, tangage, gaz 0..1, lacet], de -1 à 1 */
  pas(dt, vent) {
    const d = this.d, g = this.g, r = this.R(), v = this.v, w = this.w, A = this._A || (this._A = [0, 0, 0]); for (let i = 0; i < 4; i++) this.u[i] += (lim(this.cmd[i], i === 2 ? 0 : -1, 1) - this.u[i]) * Math.min(1, dt / (i === 2 ? 0.06 : 0.03));
    this.ouv += lim(this.ouvC - this.ouv, -dt / 0.25, dt / 0.25); let fx = 0, fy = 0, fz = 0, mx = 0, my = 0, mz = 0, al = 0, Vm = 0; const xa = -this.sm * d.c, [ua, ue, ug, ur] = this.u;
    for (const b of g.L) {
      const wx = this.p[0] + r[1] * b.y, wy = this.p[1] + r[4] * b.y, wz = this.p[2] + r[7] * b.y; vent.en(wx, wy, wz, this.t0 + this.t, A); const ax = v[0] - A[0], ay = v[1] - A[1], az = v[2] - A[2];
      const bx = r[0] * ax + r[3] * ay + r[6] * az - w[2] * b.y + w[1] * b.z, by = r[1] * ax + r[4] * ay + r[7] * az + w[2] * xa - w[0] * b.z, bz = r[2] * ax + r[5] * ay + r[8] * az + w[0] * b.y - w[1] * xa;      // vitesse de l'air vue par la bande
      const un = by * b.ny + bz * b.nz, V2 = bx * bx + un * un + 1e-6, V = Math.sqrt(V2), a0 = Math.atan2(-un, bx) + b.vr, a = (a0 - 0.03) / (1 + this.souple * b.r * RHO * V2 * 0.05) + 0.03 + Math.sign(b.y) * ua * this.vrille, q = 0.5 * RHO * V2 * b.S * this.ouv;
      const lin = 2.9 * (a + 0.075), sat = Math.abs(a) < 0.30 ? 1 : Math.max(0, 1 - (Math.abs(a) - 0.30) / 0.22), CL = sat * lim(lin, -0.75, 1.05) + (1 - sat) * 1.0 * Math.sin(2 * a), CDp = 1.35 * 2.656 / Math.sqrt(Math.max(500, V * b.c / M.NU)) + 0.006 + 0.00028 / d.S * Math.sqrt(d.m / 0.005) + CL * CL * (0.028 + 1 / (Math.PI * 0.85 * d.AR)) + (1 - sat) * 1.7 * Math.sin(a) ** 2 + (Math.abs(lin) > 0.75 ? 1.6 * (Math.min(1.05, Math.abs(lin)) - 0.75) ** 2 : 0);
      const lx = -un / V, ln = bx / V, F = q * CL, D = q * CDp, X = F * lx - D * bx / V, N = F * ln - D * un / V, Fy = N * b.ny, Fz = N * b.nz, xc = xa - (1 - sat) * 0.18 * b.c; fx += X; fy += Fy; fz += Fz; mx += b.y * Fz - b.z * Fy; my += b.z * X - xc * Fz; mz += xc * Fy - b.y * X;
      al += a / NB; Vm += V / NB; const e = -(b.y > 0 ? ue - ua * 0.8 : ue + ua * 0.8) * 0.30, Sg = Math.abs(b.y) < d.b * 0.32 ? 1 : 0; if (Sg) { const dF = q * 1.05 * e * Math.max(0, bx / V); fz += dF; my += 0.42 * b.c * dF; mx += b.y * dF; fx -= Math.abs(dF * e) * 0.5; }      // gouverne : l'arrière de l'aile du bas
    }
    my -= this.cm0 * 0.5 * RHO * Vm * Vm * d.S * d.c; const vx = r[0] * v[0] + r[3] * v[1] + r[6] * v[2], bv = r[1] * (v[0] - A[0]) + r[4] * (v[1] - A[1]) + r[7] * (v[2] - A[2]); const Yq = -0.5 * RHO * Vm * bv * d.S * 0.18; fy += Yq; mz -= 0.035 * Yq;      // queues : un peu de girouette
    const Tm = (this.ouv < 0.6 ? 0 : 1) * this.Tmax * ug * lim(1.25 - Vm / 14, 0.2, 1), dT = Tm * 0.5 * ur * 0.6; this.T = Tm; fx += Tm; mz -= 0.048 * dT * 2;
    const m = d.m, I = g.I; this.nf = Math.hypot(fx, fy, fz) / d.W; const az_ = (r[6] * fx + r[7] * fy + r[8] * fz) / m - G, k = m / (m + g.ma * 0.5);
    v[0] += (r[0] * fx + r[1] * fy + r[2] * fz) / m * dt; v[1] += (r[3] * fx + r[4] * fy + r[5] * fz) / m * dt; v[2] += az_ * dt;
    const Im = [I[0] + g.ma * d.b * d.b / 40, I[1] + g.ma * d.c * d.c / 30, I[2]]; w[0] += (mx - (Im[2] - Im[1]) * w[1] * w[2]) / Im[0] * dt; w[1] += (my - (Im[0] - Im[2]) * w[2] * w[0]) / Im[1] * dt; w[2] += (mz - (Im[1] - Im[0]) * w[0] * w[1]) / Im[2] * dt; for (let i = 0; i < 3; i++) w[i] = lim(w[i], -60, 60);
    const [a, b, c, e] = this.q, h = dt / 2; this.q = [a - h * (b * w[0] + c * w[1] + e * w[2]), b + h * (a * w[0] + c * w[2] - e * w[1]), c + h * (a * w[1] + e * w[0] - b * w[2]), e + h * (a * w[2] + b * w[1] - c * w[0])]; const n = Math.hypot(...this.q); for (let i = 0; i < 4; i++) this.q[i] /= n;
    for (let i = 0; i < 3; i++) this.p[i] += v[i] * dt; this.t += dt; this.al = al; this.V = Vm; this.vx = vx; this.P = M.pousse(d, Tm, Vm) + d.T.Pbord; return this;
  }
}
/* chaque aile tourne d'un bloc à sa racine (+/- vrille, rad) ; les bouts cèdent sous la charge (souple) */
Vanesse.prototype.vrille = 0.17; Vanesse.prototype.souple = 0.6; Vanesse.prototype.t0 = 0; Vanesse.prototype.Tmax = 0.055; Vanesse.prototype.cm0 = 0.045;
const API = { Vent, Vanesse, PAS, cellule }; if (typeof module !== 'undefined') module.exports = API; else self.VOL = API;
})();
