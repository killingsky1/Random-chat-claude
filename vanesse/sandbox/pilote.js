/* Le cerveau : un petit réseau (8 sens, 4 muscles, 32 liens) qui apprend à voler par sélection. Rien n'est réglé à la main, sauf ce qu'on lui demande : un cap, une hauteur, une vitesse. */
(() => {
const N = typeof require !== 'undefined', M = N ? require('./modele.js') : self.MODELE, F = N ? require('./vol.js') : self.VOL, { lim } = M, NE = 8, NS = 4, NP = NE * NS;
const but = { cap: 0, z: 10, V: 3.8 };
/* une décision, 50 fois par seconde */
function decide(v, w, b) {
  const a = v.angles(); let e = b.cap - a.cap; e = Math.atan2(Math.sin(e), Math.cos(e)); const pd = lim(1.1 * e, -0.62, 0.62), vzd = lim((b.z - v.p[2]) * 0.5, -0.9, b.vz || 1.3);
  const x = [a.roulis - pd, v.w[0] * 0.15, a.tangage, v.w[1] * 0.15, v.w[2] * 0.3, (v.V - b.V) * 0.4, (v.v[2] - vzd) * 0.7, 0.5]; for (let i = 0; i < 7; i++) x[i] = lim(x[i], -2, 2);
  for (let s = 0; s < NS; s++) { let u = 0; for (let i = 0; i < NE; i++) u += w[s * NE + i] * x[i]; v.cmd[s] = s === 2 ? 0.5 + 0.5 * Math.tanh(u) : Math.tanh(u); } return a; }
/* un essai : tenir un cap et une hauteur qui changent, dans un vent qu'il n'a jamais vu */
/* plus l'air brasse, plus elle vole vite : une rafale change alors moins l'angle de l'aile */
const allure = (U, k = REGLE.k) => lim(3.7 + k * Math.max(0, U - 1), 3.7, 7.5), REGLE = { k: 0.6 };
function juge(v, b, a, dt) { let e = b.cap - a.cap; e = Math.abs(Math.atan2(Math.sin(e), Math.cos(e))); return dt * (1.2 - 0.35 * Math.min(2, e) - 0.25 * Math.min(3, Math.abs(b.z - v.p[2]) / 2) - 0.25 * Math.min(2, Math.abs(a.roulis)) - 0.6 * Math.min(1, v.P / 2) - 0.05 * Math.min(6, Math.hypot(v.w[0], v.w[1])) - (Math.cos(a.roulis) < 0 ? 1.5 : 0)); }
function ordre(b, t, c0) { const k = t / 4 | 0; b.cap = c0 + [0, 1.4, 1.4, -0.6, -2.6][k % 5]; b.z = 12 + [0, 0, 3, 3, -2][k % 5]; }
function essai(d, w, U, graine, dur = 14, it = 0.2, doux = 0) { const v = new F.Vanesse(d), V = new F.Vent(U, graine * 77 % 360, graine, it), b = { ...but, V: allure(U) }, c0 = graine * 1.7 % 6.28; v.remet(0, 0, 12, c0, 3.5); v.t0 = graine; V.en(0, 0, 12, graine, v._A = [0, 0, 0]); for (let i = 0; i < 3; i++) v.v[i] += v._A[i];      // il part avec sa vitesse dans l'air, pas au sol
  let n = 0, a, s = 0, P = 0, env = 0; const T = Math.round(dur / F.PAS); for (let i = 0; i < T; i++) { if (i % 5 === 0) { if (doux) { b.cap = c0 + v.t * 0.12; b.V = doux; } else ordre(b, v.t, c0); a = decide(v, w, b); n += juge(v, b, a, 5 * F.PAS); if (Math.cos(a.roulis) < 0) env++; } v.pas(F.PAS, V); P += v.P; if (v.p[2] < 0.3 || !(v.V < 60)) return { n: n - 3, t: v.t, tombe: 1, P: P / (i + 1), env, v }; } return { n, t: v.t, tombe: 0, P: P / T, env, v }; }
/* sélection : une génération */
class Ecole { constructor(d, graine = 1, N = 32) { let s = graine * 16807 % 2147483647; this.al = () => (s = s * 16807 % 2147483647) / 2147483647; this.d = d; this.N = N; this.m = new Float64Array(NP); this.s = new Float64Array(NP).fill(0.9); this.gen = 0; }
  ga() { return Math.sqrt(-2 * Math.log(this.al() + 1e-12)) * Math.cos(6.283 * this.al()); }
  enfants() { this.pop = Array.from({ length: this.N }, (_, k) => { const w = new Float64Array(NP); for (let i = 0; i < NP; i++) w[i] = this.m[i] + (k ? this.s[i] * this.ga() : 0); return { w, n: 0 }; }); return this.pop; }
  trie() { const p = this.pop.sort((a, b) => b.n - a.n), E = Math.max(4, this.N / 4 | 0); let W = 0; const po = []; for (let i = 0; i < E; i++) { po.push(Math.log(E + 0.5) - Math.log(i + 1)); W += po[i]; } for (let i = 0; i < NP; i++) { let m = 0, v = 0; for (let k = 0; k < E; k++) m += po[k] / W * p[k].w[i]; for (let k = 0; k < E; k++) v += po[k] / W * (p[k].w[i] - m) ** 2; this.s[i] = Math.max(0.03, 0.35 * this.s[i] + 0.65 * Math.sqrt(v) * 1.15); this.m[i] = 0.2 * this.m[i] + 0.8 * m; } this.gen++; return p[0]; } }
const API = { NP, NE, NS, decide, allure, REGLE, juge, ordre, essai, Ecole, but }; if (N) module.exports = API; else self.PILOTE = API;
})();
