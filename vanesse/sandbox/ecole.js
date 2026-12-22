/* L'école : 32 Vanesses partent avec un cerveau au hasard. On garde les 8 meilleures, on mélange, on recommence. Le vent monte d'un cran quand la classe tient en l'air. */
(() => {
const N = typeof require !== 'undefined', F = N ? require('./vol.js') : self.VOL, P = N ? require('./pilote.js') : self.PILOTE, VENTS = [0.5, 3, 5, 6.5];
class Classe {
  constructor(d, graine = 1, n = 32) { this.d = d; this.e = new P.Ecole(d, graine, n); this.hist = []; this.dur = 14; this.g0 = graine; this.niv = 0; this.lance(); }
  lance() { const p = this.e.enfants(), g = this.e.gen; this.U = VENTS[this.niv]; this.vent = new F.Vent(this.U, 40 + g * 77 % 360, this.g0 * 100 + g, 0.2); this.c0 = g * 1.7 % 6.283; this.t = 0; this.i = 0; this.v = p.map((q, k) => { const v = new F.Vanesse(this.d), b = { cap: this.c0, z: 12, V: P.allure(this.U), vz: 1.3 }, x = ((k % 8) - 3.5) * 1.1, y = ((k / 8 | 0) - 1.5) * 1.1; v.remet(x, y, 12, this.c0, 3.5); v.t0 = g * 13; const o = this.vent.en(x, y, 12, v.t0, [0, 0, 0]); for (let i = 0; i < 3; i++) v.v[i] += o[i]; return { v, b, w: q.w, n: 0, mort: 0 }; }); this.fini = false; }
  pas(sol) { /* un pas de 1/250 s pour toute la classe ; vrai quand la génération est finie */
    if (this.fini) return true; let vivants = 0; for (const q of this.v) { if (q.mort) continue; vivants++; if (this.i % 5 === 0) { P.ordre(q.b, q.v.t, this.c0); const a = P.decide(q.v, q.w, q.b); q.n += P.juge(q.v, q.b, a, 5 * F.PAS); } q.v.pas(F.PAS, this.vent); if (q.v.p[2] < (sol ? sol(q.v.p[0], q.v.p[1]) : 0) + 0.05 || !(q.v.V < 60)) { q.mort = q.v.t || 0.1; q.n -= 3; if (!(q.v.V < 60)) q.n = -20; } }
    this.i++; this.t += F.PAS; if (!vivants || this.t >= this.dur) this.fini = true; return this.fini; }
  tombes() { return this.v.reduce((a, q) => a + (q.mort ? 1 : 0), 0); }
  suivante() { this.v.forEach((q, k) => { this.e.pop[k].n = q.n; }); this.hist.push({ tombes: this.tombes(), note: Math.max(...this.v.map(q => q.n)), U: this.U }); if (this.tombes() <= 6) this.niv = Math.min(VENTS.length - 1, this.niv + 1); this.e.trie(); const h = this.hist; this.neuf = 0; if (this.e.gen >= 9 && h.slice(-3).every(q => q.tombes >= 31)) { this.g0 += 100; this.e = new P.Ecole(this.d, this.g0, this.e.N); this.neuf = 1; }      // lignée bloquée : on repart d'autres cerveaux au hasard
    this.meilleur = Float64Array.from(this.e.m); this.lance(); }
}
/* examen : mêmes vents pour tout le monde, jamais vus à l'école */
function examen(d, w, n = 12) { let t = 0, P_ = 0, s = 0; for (let k = 0; k < n; k++) { const r = P.essai(d, w, [1, 4, 6.5][k % 3], 500 + k, 14, 0.2); t += r.tombe; P_ += r.P; s += Math.max(0, r.n) / (14 * 1.2) * 10; } return { tombes: t, n, P: P_ / n, note: s / n }; }      // note sur 10 : tenir le cap, la hauteur, l'équilibre, sans gaspiller
const API = { Classe, examen, VENTS }; if (N) module.exports = API; else self.ECOLE = API;
})();
