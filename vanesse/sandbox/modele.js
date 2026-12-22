/* VANESSE : un drone-papillon qui vit de la lumière. Modèle de poids, d'aile, de moteur et de lumière. Unités SI.
   HYP = hypothèse d'ingénierie, à mesurer. Tout le reste est de la physique ou une mesure publiée (voir RAPPORT.md). */
(() => {
const G = 9.81, RHO = 1.2, NU = 1.5e-5, lim = (x, a, b) => x < a ? a : x > b ? b : x;
const TECH = {
  cell: 0.22, gCell: 0.060,          // cellules minces : 22 % et 60 g/m2 posées, câblées (HYP ; publiés : 20,1 % à 44 W/g, GaAs 22 à 29 %, 32 g/m2 nue)
  dos: 0.7,                          // rendement de la face du dessous, éclairée par le sol (HYP)
  eb: 300 * 3600, cycle: 0.95,       // batterie : 300 Wh/kg à cette taille (HYP ; 450 vendu en grand)
  cadre: 0.030, os: 0.0028,          // film et nervures g/m2, longerons kg/m d'envergure (HYP, calé sur un avion de salon de 3 g)
  bord: 0.0008, Pbord: 0.030,        // pilote, caméra, radio : 0,8 g, 30 mW (publié : caméra + radio 0,25 g)
  km: 1.1e-3 / Math.sqrt(1.9e-3), P0: 0.008,   // moteur : constante par racine de masse, pertes à vide par moteur (HYP)
  chaine: 1.45,                      // tout ce que ce calcul oublie : 1,45 = 35 % de rendement total (visé), 2,5 = 20 % (déjà mesuré sur un engin de 4 g)
  red: 4, engr: 0.93, helice: 0.62, gmot: 0.15e-3   // engrenage 4:1, rendement d'hélice à petite échelle, hélice + bras (HYP)
};
/* corps : b envergure, S surface, bat, mot masse d'un moteur (2), dh diamètre d'hélice, cov part couverte */
function corps(g, T = TECH) {
  const { b, S, bat, mot, dh, cov } = g, c = S / b, AR = b * b / S;
  const mw = S * (T.cadre + T.gCell * cov) + T.os * b * Math.pow(b / 0.2, 0.7), mh = 2 * (T.gmot * Math.pow(dh / 0.06, 1.5)), m = mw + mh + 2 * mot + bat + T.bord + 0.00065;      // corps, pattes, fils 0,4 g ; quatre muscles d'aile 0,25 g (HYP)
  return { ...g, c, AR, m, W: m * G, E: bat * T.eb, mw, T };
}
/* aile mince cambrée à bas Reynolds : frottement laminaire deux faces, forme, portance. Calé sur la graine d'alsomitra (finesse 3 à 4,6) et le monarque (4) */
function cd(d, CL, V) { const Re = Math.max(500, V * d.c / NU), cf = 2 * 1.328 / Math.sqrt(Re); return 1.35 * cf + 0.006 + 0.028 * CL * CL + CL * CL / (Math.PI * 0.85 * d.AR) + (CL > 0.75 ? 1.6 * (CL - 0.75) ** 2 : 0) + 0.00028 / d.S * Math.pow(d.m / 0.005, 0.5) * 1.0; }      // dernier terme : corps, moteurs, pattes
/* puissance électrique pour pousser D newtons à la vitesse V : hélice, engrenage, cuivre, pertes à vide */
function pousse(d, D, V) {
  const T = d.T, A = 2 * Math.PI * d.dh * d.dh / 4; if (D <= 1e-5) return 0; V = Math.max(V, 0.5);
  const vi = -V / 2 + Math.sqrt(V * V / 4 + D / (2 * RHO * A)), Pp = D * (V + vi) / (T.helice / 0.85), om = 2 * Math.PI * Math.max(V, 2.2 * vi) / (0.75 * d.dh), Q = Pp / om / 2 / T.red / T.engr, km = T.km * Math.sqrt(d.mot);
  return T.chaine * 2 * (Pp / 2 / T.engr + (Q / km) ** 2 + T.P0 * Math.pow(om * T.red / 2500, 1.3) * d.mot / 0.0005) / 0.95; }
/* pour voler droit à V */
function elec(d, V) { const q = 0.5 * RHO * V * V, CL = d.W / (q * d.S); if (CL > 1.0) return null; const c = cd(d, CL, V), D = q * d.S * c, P = pousse(d, D, V); return { V, CL, D, finesse: CL / c, P, chaine: D * V / P, vz: D * V / d.W }; }
function table(d) { const L = []; for (let V = 1; V <= 18; V += 0.1) { const e = elec(d, V); if (e) L.push(e); } let b = L[0]; for (const e of L) if (e.P < b.P) b = e; return { L, b }; }
/* lumière reçue par les deux faces ; alb : part renvoyée par le sol */
const solaire = (d, G0, alb = 0.2) => d.S * d.cov * d.T.cell * G0 * 0.92 * (1 + d.T.dos * alb);
const API = { TECH, G, RHO, NU, lim, corps, cd, pousse, elec, table, solaire, CHOIX: { b: 0.20, S: 0.0159, bat: 0.0036, mot: 0.00035, dh: 0.062, cov: 0.83 } };
if (typeof module !== 'undefined') module.exports = API; else (typeof self !== 'undefined' ? self : this).MODELE = API;
if (typeof require !== 'undefined' && require.main === module) {
  // 1. contrôle contre la nature et le réel
  const s = { m: 0.00025, W: 0.00025 * G, S: 0.0055, b: 0.14, c: 0.0055 / 0.14, AR: 0.14 ** 2 / 0.0055 }, mon = { m: 0.0005, W: 0.0005 * G, S: 0.0030, b: 0.095, c: 0.0316, AR: 3 };
  for (const [n, d] of [['graine alsomitra', s], ['monarque', mon]]) { let b = { f: 0 }; for (let V = 0.5; V < 6; V += 0.02) { const CL = d.W / (0.5 * RHO * V * V * d.S); if (CL > 1) continue; const f = CL / cd(d, CL, V); if (f > b.f) b = { f, V, CL }; } console.log(n, 'finesse', b.f.toFixed(1), 'à', b.V.toFixed(2), 'm/s, chute', (b.V / b.f).toFixed(2), 'm/s, CL', b.CL.toFixed(2)); }
  // 2. la taille : même forme, de 12 cm à 1 m
  for (const b of [0.12, 0.15, 0.18, 0.20, 0.25, 0.30, 0.40, 0.60, 1.0]) { const S = b * b / 2.9, k = b / 0.18, d = corps({ b, S, bat: 0.0015 * k ** 2.4, mot: Math.max(0.0003, 0.0005 * k ** 2.4), dh: 0.35 * b, cov: 0.85 }), t = table(d).b, sol = solaire(d, 1000); console.log((b * 100).toFixed(0).padStart(4), 'cm', (d.m * 1e3).toFixed(1).padStart(6), 'g | vole à', (t.V * 3.6).toFixed(0), 'km/h avec', (t.P * 1e3).toFixed(0), 'mW, chaîne', (100 * t.chaine).toFixed(0), '%, finesse', t.finesse.toFixed(1), '| plein soleil', (sol).toFixed(2), 'W =', (sol / (t.P + 0.03)).toFixed(1), '× | vole dès', (1000 * (t.P + 0.03) / sol).toFixed(0), 'W/m2 | nuit', (d.E * 0.95 / (t.P + 0.03) / 3600).toFixed(1), 'h'); }
}
})();
