/* AESHNA, évolution : un corps à partir de ses gènes, une année de vraie météo, et la sélection. Sert à la page, au Worker et à Node (../plusloin).
   Même polaire que sim.js, aile « moyenne ». Masses calées sur les deux versions connues. HYP = hypothèse à mesurer. */
var EVOLUE = (() => {
'use strict';
const G = 9.81, RHO = 1.225, MU = 1.789e-5, F = 0.0013876, lim = (x, a, b) => x < a ? a : x > b ? b : x;
const CDX = 0.03, CLMAX = 0.92, FIXE = 26e-3;                       // électronique, capteurs, tête, prise du fil, bras (g)
const TECH = { eb: 1, pv: 0.22, mpv: 0.49, libre: false };                 // batterie (x 350 Wh/kg), rendement et kg/m2 des cellules, taille libre
function corps(g) {                                                        // g : { b envergure m, S m2, cov part en cellules, bat kg, r rayon hélice m, tw poussée/poids }
  const c = g.S / g.b, plis = Math.max(0, Math.ceil(g.b / 2 / 0.15) - 1); let m = 0.085;
  for (let i = 0; i < 25; i++) { const aile = 0.20 * g.S + 0.01225 * m * g.b * g.b / c + 4 * 0.5e-3 * plis; m = FIXE + g.bat + 12.5e-3 * m / 0.0817 * g.tw / 2.5 + 3.6e-3 * (g.r / 0.0325) ** 2 + 9e-3 * (m / 0.0817) ** 0.7 + aile + TECH.mpv * g.S * g.cov + 2.5e-3; if (!(m < 1)) return null; }
  const d = { ...g, m, W: m * G, c, plis, AR: g.b * g.b / g.S, A: 4 * Math.PI * g.r * g.r, E: g.bat * 1.071e6 * (g.eb || 1) * TECH.eb, PV: g.S * g.cov * TECH.pv * 0.9, P_AV: 0.25 };
  /* replié dans une main : segments de 15 cm, corde 7 cm au plus, épaisseur 2,2 mm par couche, 2 paires d'ailes */
  d.epais = (plis + 1) * 2 * 2.2e-3; d.main = TECH.libre ? plis < 9 : c <= 0.07 && plis <= 3 && d.epais <= 0.020 && g.r <= 0.045;
  return d;
}
/* même polaire que sandbox/sim.js, décrochage progressif compris : traînée de forme en fonction de la portance, en table */
const FORME = (() => { const t = new Float64Array(121), a = 2 * Math.PI * 0.9; let k = 0; for (let x = 0; x < 0.4 && k <= 120; x += 1e-4) { const w = 1 / (1 + Math.exp(-(x - 1.1 / a) / (2 * Math.PI / 180))), cl = (1 - w) * a * x + w * 1.7 * Math.sin(2 * x), e = (1 - w) * 0.03 * (a * x) ** 2 + w * 2 * Math.sin(x) ** 2; while (k <= 120 && cl >= k / 120 * 1.02) t[k++] = e; } while (k <= 120) t[k++] = 9; return t; })();
const forme = cl => { const u = Math.min(119.999, Math.abs(cl) / 1.02 * 120), i = u | 0; return FORME[i] + (FORME[i + 1] - FORME[i]) * (u - i); };
const cdDe = (d, V, cl) => 2.656 / Math.sqrt(Math.max(30, RHO * V * d.c / MU)) + CDX + forme(cl) + cl * cl / (Math.PI * d.AR * 0.75);
function vol(d, V, n = 1) {                                                // palier à la vitesse V : traînée N, W mécaniques, W électriques
  const q = 0.5 * RHO * V * V, cl = d.W * n / (q * d.S); if (cl > CLMAX) return null; const D = q * (d.S * cdDe(d, V, cl) + F), id = 2 / (1 + Math.sqrt(1 + D / (q * d.A)));
  return { V, D, mec: D * V, elec: D * V / (0.49 * id) + d.P_AV, finesse: d.W / D };
}
function mieux(d, V0 = 0) { let b = null, V = Math.max(V0, 3); for (; V < Math.max(V0, 3) + 14; V += 0.15) { const v = vol(d, V); if (v && (!b || v.elec < b.elec)) b = v; else if (b && v && v.elec > b.elec * 1.3) break; } return b; }
const stat = d => Math.sqrt(d.W ** 3 / (2 * RHO * d.A)) / 0.45;            // stationnaire, W électriques
const CONNUS = { 'premier concept': { b: 0.30, S: 0.01422, cov: 0.584, bat: 25e-3, eb: 0.38, r: 0.0325, tw: 2.5 }, 'vol infini': { b: 0.56, S: 0.0300, cov: 0.70, bat: 10e-3, r: 0.0325, tw: 2.5 } };
const GENES = { b: [0.2, 1.2], S: [0.01, 0.10], cov: [0, 0.80], bat: [3e-3, 60e-3], r: [0.02, 0.045], tw: [1.8, 3] }, CLES = Object.keys(GENES);
function decode(L) { const f = (s, k) => Float32Array.from(s, c => { const n = c.charCodeAt(0); return (n - 35 - (n > 92 ? 1 : 0)) * k; }); return L.map(m => ({ ville: m.ville, vent: f(m.vent, 0.25), soleil: f(m.soleil, 11), mal: Uint8Array.from(m.mal, Number) })); }
/* une année : libre contre le vent à 60 m tant que la batterie tient, puis au fil jusqu'à 95 %, 10 min au moins. Ni pente ni air chaud : prudent */
function vie(d, m) {
  const P = []; for (let w = 0; w <= 16; w++) { const v = mieux(d, w); P.push(v ? v.elec : 1e3); } const C = 12 - 1.5 * P[0], bas = 0.15 * d.E, haut = 0.95 * d.E, n = m.vent.length; if (C < 0.5) return { libre: 0, rec: 0 };      // au fil, voler coûte 1,5 fois plus (mesuré : essai_fil.js)
  let E = haut, libre = true, tot = 0, suite = 0, rec = 0, att = 0;
  for (let i = 0; i < n; i++) { const w = Math.min(15.99, m.vent[i] * 1.43), k = w | 0, p = P[k] + (P[k + 1] - P[k]) * (w - k), s = d.PV * m.soleil[i]; let t = 3600; if (m.mal[i] || p > 40) { if (libre) { libre = false; att = 600; suite = 0; } E = Math.min(haut, E + (C + s) * 3600); continue; }
    while (t > 1) { if (libre) { const q = p - s, dt = q <= 0 ? t : Math.min(t, (E - bas) / q); E = Math.min(d.E, E - q * dt); t -= dt; tot += dt; suite += dt; if (suite > rec) rec = suite; if (t > 1) { libre = false; att = 600 + 90 + stat(d) * 90 / C; suite = 0; } } else { const dt = Math.min(t, Math.max(att, (haut - E) / (C + s))); E = Math.min(haut, E + (C + s) * dt); att -= dt; t -= dt; if (t > 1) libre = true; } } }
  return { libre: 100 * tot / 3600 / n, rec: Math.round(rec / 360) / 10 }; }
function note(g, M, record) { const d = corps(g); if (!d || !d.main || !mieux(d) || !TECH.libre && stat(d) > 16) return { f: -1 }; const v = M.map(m => vie(d, m)); const f = record ? Math.max(...v.map(x => x.rec)) : v.reduce((a, x) => a + x.libre, 0) / v.length; return { f: f || 0.1 / mieux(d).elec, d, v, g }; }      // aucun ne vole libre ? le moins gourmand gagne
/* la sélection : les 5 % meilleurs restent, les 25 % meilleurs ont des petits, avec des mutations de plus en plus fines */
function* evolution({ M, graine = 1, pop: NB = 120, gen: GE = 60, record = false, depuis = null }) {      // depuis : un ancêtre ; sinon, des corps au hasard
  let s = graine * 7919 % 2147483647; const al = () => (s = s * 16807 % 2147483647) / 2147483647, ga = () => Math.sqrt(-2 * Math.log(al() + 1e-12)) * Math.cos(6.2831853 * al()); let essais = 0, pop = [], NP = Math.round(NB / 4);
  while (pop.length < NB) { const n = note(Object.fromEntries(CLES.map(k => { const [lo, hi] = GENES[k]; return [k, depuis ? lim(depuis[k] + (pop.length ? ga() * 0.006 * (hi - lo) : 0), lo, hi) : lo + (hi - lo) * al()]; })), M, record); essais++; if (n.f > 0) pop.push(n); }
  for (let G_ = 0; G_ <= GE; G_++) { pop.sort((a, b) => b.f - a.f); yield { gen: G_, total: GE, essais, m: pop[0] }; if (G_ === GE) return; const parents = pop.slice(0, NP), sig = depuis ? 0.022 : 0.12 * (1 - G_ / GE) + 0.008, fils = parents.slice(0, Math.ceil(NB / 20));
    while (fils.length < NB) { const a = parents[al() * NP | 0].g, b = parents[al() * NP | 0].g, g = {}; for (const k of CLES) { const [lo, hi] = GENES[k]; g[k] = lim((al() < 0.5 ? a[k] : b[k]) + (al() < 0.6 ? ga() * sig * (depuis && al() < 0.08 ? 5 : 1) * (hi - lo) : 0), lo, hi); } const n = note(g, M, record); essais++; if (n.f > 0) fils.push(n); } pop = fils; } }
/* ce que le moteur de vol attend */
const version = d => ({ m: d.m, S: d.S, env: d.b, COUV: d.cov, P_AV: d.P_AV, E: d.E, INCL: true, A: d.A, r: d.r, PATR: true, PF: 12, EF: 0.75 });
return { TECH, GENES, G, RHO, MU, F, CLMAX, corps, cdDe, vol, mieux, stat, CONNUS, lim, vie, note, decode, evolution, version };
})();
if (typeof module !== 'undefined') module.exports = EVOLUE;
if (typeof importScripts === 'function' && typeof document === 'undefined') { importScripts('annee.js'); onmessage = ({ data }) => { for (const e of EVOLUE.evolution({ M: EVOLUE.decode(ANNEE), ...data, depuis: EVOLUE.CONNUS[data.depuis] })) postMessage({ gen: e.gen, total: e.total, essais: e.essais, f: e.m.f, d: e.m.d }); }; }
