/* AESHNA - moteur du sandbox. Sans affichage : sert à la page, à l'entraînement (worker) et aux tests Node.
   Repère : x est, y nord, z haut, en mètres. Modèle : masse ponctuelle avec angles d'attaque et de roulis.
   Valeurs du drone : ../resultats.json (étude). HYP = hypothèse à mesurer. */
(function (g) {
'use strict';
const G = 9.81, RHO = 1.225, MU = 1.789e-5, RAD = Math.PI / 180;
const D = { m: 0.081679, S: 0.014217, env: 0.30, COUV: 0.5843, PV: 0.22 * 0.90, RDT: 0.45, P_AV: 0.6, A: 4 * Math.PI * 0.0325 * 0.0325,
  E: 10189.8, F: 0.5 * 24e-3 * 24e-3 + 4 * 14e-3 * 14e-3 + 4 * 0.6 * 45e-3 * 4e-3 + 4 * 6e-3 * 3e-3, F_QUAD: 0.0022, RDT_CHUTE: 0.30, V_GEN: 20, P_VEILLE: 0.05 };
/* version 2, « infini » : grandes ailes à deux plis, 10 g de batterie, bras inclinables (hélices en poussée ou en moulin), veille économe. HYP, voir ../infini */
const VERSIONS = { actuel: { m: D.m, S: D.S, env: D.env, COUV: D.COUV, P_AV: D.P_AV, E: D.E, INCL: false }, infini: { m: 0.086, S: 0.0300, env: 0.56, COUV: 0.70, P_AV: 0.25, E: 10710, INCL: true },
  /* version 3 : corps trouvé par ../plusloin/evolution.js, 6 lignées sur 6 y arrivent. PATR : il part en patrouille dès qu'il est plein, même la nuit */
  evolue: { m: 0.08619, S: 0.04193, env: 0.5997, COUV: 0.5124, P_AV: 0.25, E: 8842, INCL: true, A: 0.01567, PATR: true, PF: 12, EF: 0.75 } }, A0 = D.A;
const RDT_VOL = 0.45, MOULIN = 0.35;         // hélice × moteur en croisière ; hélice en moulin × génératrice (HYP)
function version(n) { Object.assign(D, { A: A0, PATR: false, PF: 9, EF: 0.80, AMORTI: 0.35 }, VERSIONS[n] || VERSIONS.actuel); D.nom = n; D.W = D.m * G; D.corde = D.S / D.env; D.AR = D.env * D.env / D.S; }
version('actuel');
const AILES = { prudente: { cdx: 0.06, clmax: 1.0 }, moyenne: { cdx: 0.03, clmax: 1.1 }, lisse: { cdx: 0, clmax: 1.2 } };
const lim = (x, a, b) => x < a ? a : x > b ? b : x;

/* ---- aérodynamique : même polaire que samare/modele.py ---- */
function polaire(al, V, aile, o) {
  const a = 2 * Math.PI * 0.9, x = al + 0.10, Re = Math.max(RHO * V * D.corde / MU, 30);
  const cl1 = a * x, cl2 = 1.7 * Math.sin(2 * x), cd0 = 2.656 / Math.sqrt(Re) + aile.cdx, s = Math.sin(x);
  const w = 1 / (1 + Math.exp(-(Math.abs(x) - aile.clmax / a) / (2 * RAD)));
  o.cl = (1 - w) * cl1 + w * cl2;
  o.cd = (1 - w) * (cd0 + 0.03 * cl1 * cl1) + w * (cd0 + 2 * s * s) + o.cl * o.cl / (Math.PI * D.AR * 0.75);
  return o;
}
/* plané équilibré à un angle donné : vitesse et taux de chute dans l'air calme */
function equilibre(al, aile, charge) {
  const o = {}; let V = 10, n = charge || 1;
  for (let i = 0; i < 40; i++) { polaire(al, V, aile, o); V = Math.sqrt(2 * D.W * n / (RHO * D.S * Math.hypot(o.cl, o.cd + D.F / D.S))); }
  const cd = o.cd + D.F / D.S;
  return { V, vz: V * cd / Math.hypot(o.cl, cd), finesse: o.cl / cd };
}
function meilleurAngle(aile) {
  let b = null; for (let a = -4; a < 14; a += 0.25) { const e = equilibre(a * RAD, aile); if (e.finesse > 0 && (!b || e.vz < b.vz)) b = { al: a * RAD, ...e }; } return b;
}
function pRotors(T, vc, vt) {               // poussée, vitesse le long de l'axe, vitesse en travers -> W électriques
  if (T <= 1e-4) return 0;
  const vh2 = T / (2 * RHO * D.A); let vi = Math.sqrt(vh2);
  for (let i = 0; i < 6; i++) vi = 0.5 * vi + 0.5 * vh2 / Math.sqrt(vt * vt + (vc + vi) * (vc + vi) + 1e-6);
  return T * Math.max(vc + vi, 0.25 * Math.sqrt(vh2)) / D.RDT;
}

/* ---- monde : relief, vent, ascendances, soleil ---- */
const DEMI = 1000, PAS = 10, NG = 2 * DEMI / PAS + 1;
function relief(x, y) {
  const d = x - (240 + 45 * Math.sin(y / 230)), w = d < 0 ? 105 : 210;
  let h = 112 * Math.exp(-(d / w) * (d / w)) * Math.exp(-Math.pow(Math.abs(y) / 600, 4));
  h += 34 * Math.exp(-((x + 470) ** 2 + (y - 430) ** 2) / 45000) + 40 * Math.exp(-((x - 760) ** 2 + (y + 560) ** 2) / 60000);
  h += 4 * Math.sin(x / 90 + 1) * Math.sin(y / 110) + 1.8 * Math.sin(x / 37) * Math.cos(y / 41 + 2) + 8;
  h -= 20 * Math.exp(-(((x + 330) / 210) ** 2 + ((y + 170) / 270) ** 2));
  return h;
}
const H = new Float32Array(NG * NG);
for (let i = 0; i < NG; i++) for (let j = 0; j < NG; j++) H[i * NG + j] = Math.max(0, relief(i * PAS - DEMI, j * PAS - DEMI));
function sol(x, y, o) {                      // hauteur du sol et pente
  const u = lim((x + DEMI) / PAS, 0, NG - 1.001), v = lim((y + DEMI) / PAS, 0, NG - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = i * NG + j;
  const p = H[k], q = H[k + 1], r = H[k + NG], s = H[k + NG + 1];
  if (o) { o.gx = ((r - p) * (1 - b) + (s - q) * b) / PAS; o.gy = ((q - p) * (1 - a) + (s - r) * a) / PAS; }
  return (p * (1 - b) + q * b) * (1 - a) + (r * (1 - b) + s * b) * a;
}
const COLONNES = [[-60, 330, 48], [30, -300, 44], [-150, -520, 55], [560, 210, 50], [520, -250, 42], [-560, 150, 46], [-250, 640, 52]];
const MAISON = { x: 236, y: -40 }; MAISON.z = sol(MAISON.x, MAISON.y); const MAISON2 = { x: 236, y: 75 }; MAISON2.z = sol(MAISON2.x, MAISON2.y);      // deuxième mât, à 115 m : les deux fils ne peuvent pas se toucher

class Monde {
  constructor(r) { this.r = Object.assign({ vent: 6, dir: 270, chaud: 3, heure: 13, nuages: 0, aile: 'moyenne' }, r); this.g = {}; this.graine(r && r.graine || 1); }
  graine(n) { let s = n * 16807 % 2147483647 || 7; this.ph = []; for (let i = 0; i < 24; i++) { s = s * 16807 % 2147483647; this.ph.push(s / 2147483647 * 6.283); } }
  soleil(t) {                                // hauteur du soleil l'été au sud du Québec, éclairement W/m2
    const h = this.r.heure + t / 3600, a = (h - 13) * 15 * RAD, dec = 21 * RAD, lat = 45.5 * RAD;
    const s = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(a), el = Math.asin(s);
    const az = Math.atan2(-Math.cos(dec) * Math.sin(a), Math.sin(dec) * Math.cos(lat) - Math.cos(dec) * Math.sin(lat) * Math.cos(a));   // depuis le nord, vers l'est
    const direct = s > 0.01 ? 1165 * Math.exp(-0.15 / s) : 0, n = this.r.nuages;
    return { heure: ((h % 24) + 24) % 24, el, az, x: Math.sin(az) * Math.cos(el), y: Math.cos(az) * Math.cos(el), z: s, direct: direct * (1 - n) * (1 - n * 0.6), diffus: Math.max(0, s) * (85 + 75 * n) };
  }
  air(x, y, z, t, o) {                       // vitesse de l'air
    const r = this.r, g = this.g, h = sol(x, y, g), agl = Math.max(z - h, 0.5), ph = this.ph;
    const V = r.vent * Math.min(1.45, Math.pow(agl / 10, 0.14)), a = r.dir * RAD, dx = -Math.sin(a), dy = -Math.cos(a);
    let w = (dx * g.gx + dy * g.gy) * V * Math.exp(-agl / 95); w *= w > 0 ? 0.65 : 0.45;
    const so = this._s && this._st === (t / 20 | 0) ? this._s : (this._st = t / 20 | 0, this._s = this.soleil(t));
    const force = r.chaud * lim((so.direct * so.z + so.diffus) / 950, 0, 1.05), pr = Math.min(1, Math.pow(agl / 60, 0.4)) * lim(1.5 - agl / 400, 0, 1);
    if (force > 0.02) {
      w -= 0.10 * force * pr;
      for (let i = 0; i < COLONNES.length; i++) {
        const c = COLONNES[i], ex = x - c[0] - dx * V * agl * 0.05, ey = y - c[1] - dy * V * agl * 0.05, q = (ex * ex + ey * ey) / (c[2] * c[2]);
        if (q < 6) w += force * pr * (0.85 + 0.25 * Math.sin(t / 97 + ph[i])) * 1.1 * Math.exp(-q);
      }
    }
    const k = 0.05 * r.vent + 0.10 * force, s1 = Math.sin(x / 23 + t * 0.61 + ph[8]) * Math.sin(y / 29 - t * 0.43 + ph[9]), s2 = Math.sin(y / 17 + t * 0.9 + ph[10]) * Math.sin(z / 13 + t * 0.7 + ph[11]), s3 = Math.sin(x / 11 - t * 1.3 + ph[12]) * Math.sin(y / 9 + t * 1.1 + ph[13]);
    o.x = dx * V + k * 1.5 * (s2 + 0.5 * s3); o.y = dy * V + k * 1.5 * (s1 - 0.5 * s3); o.z = w + k * (s1 + 0.6 * s3) * Math.min(1, agl / 20); return o;
  }
}

/* ---- ce que le drone apprend ---- */
const REGL = [                               // réglages de pilotage appris : [clé, min, max, débutant, nom]
  ['vc', 2, 8, 4, 'Vitesse de montée', 'm/s'], ['haut', 50, 115, 100, 'Hauteur où il coupe les moteurs', 'm'], ['bas', 25, 60, 40, 'Hauteur où il les rallume', 'm'],
  ['dal', -3, 2, 0, "Angle de l'aile en plané", '°'], ['phi', 15, 50, 30, 'Inclinaison en virage', '°'], ['ray', 12, 45, 25, 'Rayon de ses cercles', 'm'], ['kap', 0, 4, 1.5, 'Goût de l’exploration', ''], ['lam', 0.1, 3, 1, 'Importance de la distance', '']];
const debutant = () => { const p = {}; for (const r of REGL) p[r[0]] = r[3]; return p; };
const CEL = 40, NC = 50;                     // carte de l'air : 50 x 50 cases de 40 m
class Carte {
  constructor(o) { this.w = new Float32Array(NC * NC); this.n = new Float32Array(NC * NC); if (o) { this.w.set(o.w); this.n.set(o.n); } }
  cle(x, y) { return lim((x + DEMI) / CEL | 0, 0, NC - 1) * NC + lim((y + DEMI) / CEL | 0, 0, NC - 1); }
  note(x, y, w, p) { const k = this.cle(x, y); this.n[k] = Math.min(this.n[k] + p, 60); this.w[k] += (w - this.w[k]) * p / this.n[k]; }
  oublie(f) { for (let i = 0; i < this.n.length; i++) this.n[i] *= f; }
  /* réunit ce que plusieurs vols partis de la même carte ont vu de nouveau */
  fusion(L) { for (let i = 0; i < this.n.length; i++) { let n = this.n[i], w = this.w[i] * n; const n0 = n, w0 = w; for (const c of L) { const q = c.n[i] - n0; if (q > 0) { n += q; w += c.w[i] * c.n[i] - w0; } } if (n > n0) { this.w[i] = lim(w / n, -8, 8); this.n[i] = Math.min(n, 40); } } }
  vues() { let c = 0; for (const v of this.n) if (v > 0.5) c++; return c; }
}

/* ---- fil : âme Dyneema 0,11 mm (0,08 cassait presque dans les rafales) et deux conducteurs de 0,08 mm. Réglages appris dans ../infini/cerf.js ---- */
const FIL = { k: 90e9 * Math.PI / 4 * 0.11e-3 ** 2, d: 0.22e-3, cd: 1.1, lin: 5.0e-5, casse: 17, mat: 2.5, L: 36 };
const BASES = { petite: { E: 100 * 3600, PV: 20 }, moyenne: { E: 300 * 3600, PV: 60 }, prise: { E: 1000 * 3600, PV: 0, mur: true } }, BASE = { ...BASES.moyenne };      // au pied du mât : batterie (J), panneau (W), ou prise de courant
/* météo changeante, inventée : vent de 0 à 40 km/h et nuages, par vagues de 3 h à 5 jours */
function meteo(t, g, r) { const h = t / 3600; r.vent = Math.max(0.3, 5 + 3.2 * Math.sin(h / 19 + g) + 2.2 * Math.sin(h / 7.3 + 2 * g) + 1.3 * Math.sin(h / 2.9 + 3 * g)); r.nuages = lim(0.4 + 0.7 * Math.sin(h / 24 * 2.1 + g), 0, 1); return r; }
/* ---- drone ---- */
class Drone {
  constructor(monde, politique, carte, nid) {
    this.nid = nid || MAISON;
    this.M = monde; this.p = politique || debutant(); this.carte = carte || new Carte(); this.a = {}; this.o = {}; this.g = {};
    this.auto = true; this.chute = 'ailes'; this.cmd = { avant: 0, cote: 0, monte: 0, tourne: 0 }; this.t = 0; this.choisitAile(); this.maison();
  }
  choisitAile() { this.aile = AILES[this.M.r.aile] || AILES.moyenne; this.best = meilleurAngle(this.aile); this.angle(); }
  angle() { this.al0 = this.best.al + (this.auto ? this.p.dal : 0) * RAD; this.eq = equilibre(this.al0, this.aile); }
  maison() {
    this.x = this.nid.x; this.y = this.nid.y; this.z = this.nid.z + 0.04; this.vx = this.vy = this.vz = 0; this.cap = Math.PI * 1.5; this.tx = this.ty = 0; this.al = this.al0; this.phi = 0;
    this.T = 0; this.ouv = 1; this.E = D.E; this.etat = 'perche'; this.te = 0; this.cible = { x: this.nid.x, y: this.nid.y }; this.Pd = 0; this.Ps = 0; this.Pg = 0; this.wEst = 0; this.tc = 0; this.rentre = false; this.depart = false; this.vide = false; this.agl = 0; this.besoin = 0; this.pousse = false; this.base = this.base === undefined ? BASE.E * 0.6 : this.base; this.sansPoser = 0; this.record = this.record || 0; this.Pf = 0;
    this.b = { moteurs: 0, bord: 0, soleil: 0, chute: 0, air: 0, vol: 0, plane: 0, dist: 0, haut: 0, chocs: 0, cycles: 0, pannes: 0 }; this.raison = 'Prêt à décoller.';
  }
  loin() { return Math.hypot(this.x - this.nid.x, this.y - this.nid.y) > 5; }
  va(s, r) { if (s !== this.etat) { this.etat = s; this.te = 0; } if (r) this.raison = r; }

  /* choisit où aller : meilleure case connue, plus un bonus pour l'inconnu, moins la distance */
  choisitCible() {
    const c = this.carte, p = this.p, w = this.M.r, a = w.dir * RAD, wx = -Math.sin(a) * w.vent, wy = -Math.cos(a) * w.vent; let b = -1e9, bi = 0;
    for (let i = 1; i < NC - 1; i++) for (let j = 1; j < NC - 1; j++) {
      const X = (i + 0.5) * CEL - DEMI, Y = (j + 0.5) * CEL - DEMI, hx = X - this.nid.x, hy = Y - this.nid.y; if (hx * hx + hy * hy > (D.PATR ? 160000 : 490000) || D.PATR && (hx * wx + hy * wy) / (w.vent + 0.1) > 260 - 32 * w.vent || this.ami && (Y - (this.nid.y + this.ami.nid.y) / 2) * Math.sign(this.nid.y - this.ami.nid.y) < 45) continue;      // chacun son côté : ils ne se croisent jamais
      const ex = X - this.x, ey = Y - this.y, d = Math.hypot(ex, ey), contre = d > 1 ? -(ex * wx + ey * wy) / d : 0;
      const k = i * NC + j, n = c.n[k], v = c.w[k] * n / (n + 1.5) + p.kap / Math.sqrt(1 + n) - p.lam * d / 100 * (1 + Math.max(0, contre) / 8);
      if (v > b) { b = v; bi = k; }
    }
    /* centre plus précis que la case : moyenne des voisines connues, pondérée par l'air qui monte */
    let sw = 0, sx = 0, sy = 0; const i0 = bi / NC | 0, j0 = bi % NC;
    for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) { const k = i * NC + j, q = k === bi ? 1 : c.n[k] > 1 ? Math.exp(lim((c.w[k] - c.w[bi]) * 1.5, -6, 0)) : 0; sw += q; sx += q * i; sy += q * j; }
    this.cible.x = (sx / sw + 0.5) * CEL - DEMI; this.cible.y = (sy / sw + 0.5) * CEL - DEMI; this.connue = c.n[bi] > 3; this.wCible = c.w[bi];
  }

  /* cerveau : réflexes fixes d'abord, puis pilotage appris. Appelé 10 fois par seconde */
  decide() {
    const h = sol(this.x, this.y), agl = this.z - h, p = this.p, s = this.etat, dev = sol(this.x + this.vx * 2.5, this.y + this.vy * 2.5), aglD = this.z + this.vz * 1.2 - Math.max(dev, h);
    const pct = this.E / D.E; this.agl = agl;
    this.besoin = s === 'perche' ? 0 : this.pourRentrer() / D.E;
    if (s !== 'perche' && this.vide) { if (s !== 'plane' && s !== 'chute') this.va('plane', 'Batterie vide : il se pose en planant.'); return; }
    if (this.auto && !this.rentre && s !== 'perche' && pct < (D.PATR ? Math.max(0.15, 1.8 * this.besoin + 0.08) : Math.max(0.12, 1.5 * this.besoin + 0.06))) { this.rentre = true; this.raison = 'Réflexe : il garde de quoi rentrer (' + Math.round(100 * this.besoin) + ' % de batterie) et fait demi-tour.'; }
    if (s === 'fil') { this.auFil(); return; }
    if (D.PATR && this.auto && !this.rentre && s === 'plane' && Math.hypot(this.x - this.nid.x, this.y - this.nid.y) > 600) { this.rentre = true; this.raison = 'Le vent l’emporte : il revient au mât.'; }
    if (this.auto && !D.INCL && !this.rentre && s !== 'perche' && this.M._s && this.M._s.el < 0.03) { this.rentre = true; this.raison = 'Le soleil se couche, il rentre.'; }
    if (s === 'perche') { if (this.auto && (this.depart || (this.te > 3 && pct > (this.loin() ? 0.35 : 0.9) && (D.INCL || this.M.soleil(this.t).el > 0.12)))) {
      if (this.M.r.vent > (D.INCL ? 13 : 9)) { this.depart = false; this.raison = 'Réflexe : vent trop fort pour planer, il reste perché.'; return; }
      this.depart = false; this.rentre = false; if (this.loin()) { this.rentre = true; this.va('monte', 'Assez rechargé, il rentre au perchoir.'); } else { this.va('monte', 'Batterie chargée, il décolle.'); this.choisitCible(); } } return; }
    const planeur = s === 'plane' || s === 'chute' || s === 'generatrice';
    if (D.INCL && s === 'plane') { if (this.pousse ? agl > p.haut || this.vzm > 1.6 : agl < p.bas) this.pousse = !this.pousse; }
    if (planeur && !this.vide && (aglD < 12 || agl < 14)) { this.va('monte', 'Réflexe : le sol approche, il rallume les moteurs.'); return; }
    if (!this.auto) return;
    if (this.rentre) {
      const d = Math.hypot(this.x - this.nid.x, this.y - this.nid.y); this.cible.x = this.nid.x; this.cible.y = this.nid.y;
      if (s === 'plane' && (d < 60 || agl < p.bas || D.INCL)) this.va(d < 60 || D.INCL ? 'retour' : 'monte'); else if (s !== 'plane' && s !== 'monte' && s !== 'pose') this.va(d < 3 ? 'pose' : 'retour');
      if (s === 'monte' && agl > 40) this.va('retour'); return;
    }
    if (s === 'monte') { if (agl > p.haut) { this.b.cycles++; this.choisitCible(); this.va(this.chute === 'ailes' ? 'chute' : 'generatrice', this.chute === 'ailes' ? 'Assez haut : il se laisse tomber pour prendre de la vitesse.' : 'Il tombe, les hélices freinent et rechargent.'); } }
    else if (s === 'generatrice') { if (agl < p.bas + 22) this.va('monte', 'Il freine et remonte.'); }
    else if (s === 'plane') {
      if (this.te - this.tc > 2.5 || this.te < this.tc) { this.tc = this.te; this.choisitCible(); const q = this.ami; if (q && q.etat !== 'perche') { const ex = this.x - q.x, ey = this.y - q.y, l = Math.hypot(ex, ey) + 1e-6; if (l < 90 && Math.abs(this.z - q.z) < 40) { this.cible.x = this.x + ex / l * 160; this.cible.y = this.y + ey / l * 160; this.tc -= 1.5; } } }      // il s'écarte de son compagnon
      const net = this.vzm; 
      if (this.pousse) { if (this.te > 4) this.raison = 'Bras inclinés vers l’avant : il remonte doucement, ailes ouvertes.'; }
      else if (agl < p.bas) this.va('monte', 'Trop bas pour continuer à planer, il remonte.');
      else if (this.te > 4) this.raison = this.Pg > 0.05 ? "L'air monte plus qu'il n'en faut : ses hélices font éolienne." : net > 0.15 ? "L'air le porte : il monte sans moteur." : this.wEst > 1.2 ? "L'air monte de " + this.wEst.toFixed(1).replace('.', ',') + ' m/s ici, il en profite.' : this.connue && this.wCible > 1 ? 'Il va vers un endroit où il se rappelle que l’air monte.' : 'Il explore et note où l’air monte.';
    }
  }

  /* énergie pour revenir au perchoir à 9 m/s contre le vent actuel, montée comprise */
  pourRentrer() {
    const ex = this.nid.x - this.x, ey = this.nid.y - this.y, d = Math.hypot(ex, ey) + 1e-6, a = this.a, ax = ex / d * 9 - (a.x || 0), ay = ey / d * 9 - (a.y || 0), v = Math.hypot(ax, ay), tr = 0.5 * RHO * v * v * D.F_QUAD, T = Math.hypot(D.W, tr);
    return (pRotors(T, v * tr / T, v * D.W / T) + D.P_AV) * (d / 9 + 25) + Math.max(0, this.nid.z + 18 - this.z) * 3.6 * Math.max(1, D.m / 0.086);
  }

  /* un pas de temps */
  pas(dt) {
    const M = this.M, b = this.b; this.t += dt; this.te += dt; this.td = (this.td || 0) + dt; if (this.td >= 0.1) { this.td %= 0.1; this.decide(); }
    let s = this.etat; const so = M._sd && Math.abs(M._sdt - this.t) < 5 ? M._sd : (M._sdt = this.t, M._sd = M.soleil(this.t));
    const veutOuv = s === 'perche' || s === 'fil' ? 1 : s === 'plane' ? lim(1 - (this.agl - 108) / 10, 0.15, 1) : 0; this.ouv += lim(veutOuv - this.ouv, -dt / 0.35, dt / (s === 'perche' ? 1.2 : 0.35));
    if (s === 'perche' && !this.auto && this.cmd.monte > 0.3) { this.z += 0.05; this.va('libre', 'Tu pilotes.'); s = 'libre'; }
    if (s === 'libre' && this.cmd.monte < -0.3 && this.te > 1 && this.agl < 0.12 && this.V < 6) { this.va('perche', 'Posé. Pousse vers le haut pour décoller.'); s = 'perche'; }
    if (s === 'perche') { this.vx = this.vy = this.vz = 0; this.T = 0; this.Pd = D.P_VEILLE; this.Ps = this.ouv * D.S * D.COUV * D.PV * (so.direct * Math.max(0, so.z) + so.diffus); this.Pg = 0; this.bilan(dt, 0); return; }
    if (s === 'fil') { this.vole_fil(dt, so); return; }
    dt = Math.min(dt, 0.05);                 // les grands pas ne servent qu'au perchoir
    M.air(this.x, this.y, this.z, this.t, this.a); const A = this.a, ux = this.vx - A.x, uy = this.vy - A.y, uz = this.vz - A.z, V = Math.hypot(ux, uy, uz) + 1e-6;
    this.ix = ux / V; this.iy = uy / V; this.iz = uz / V;
    let fx = 0, fy = 0, fz = -D.W; this.Pg = 0; let Pm = 0, nx = 0, ny = 0, nz = 1; const h = sol(this.x, this.y);
    if (s === 'monte' || s === 'retour' || s === 'pose' || s === 'libre') {
      let gx = 0, gy = 0, gz = 0; const ex = this.cible.x - this.x, ey = this.cible.y - this.y, d = Math.hypot(ex, ey) + 1e-6;
      if (s === 'libre') { const c = this.cmd, q = 12; gx = (Math.sin(this.cap) * c.avant + Math.cos(this.cap) * c.cote) * q; gy = (Math.cos(this.cap) * c.avant - Math.sin(this.cap) * c.cote) * q; gz = c.monte * (c.monte > 0 ? 5 : 2.5); this.cap += c.tourne * 1.8 * dt; if (this.z - h < 1.5 && gz < 0) gz *= 0.3; }
      else if (s === 'monte') { const q = Math.min(4, d * 0.2); gx = ex / d * q; gy = ey / d * q; gz = this.auto ? this.p.vc : 4; this.tourneVers(Math.atan2(ex, ey), 2 * dt); if (!this.auto && this.te > 1.2) { this.va('libre'); } }
      else if (s === 'retour') { const q = Math.min(9, d * 0.5); gx = ex / d * q; gy = ey / d * q; const zc = Math.max(h, sol(this.x + ex / d * 25, this.y + ey / d * 25), this.nid.z) + (this.nid === MAISON2 ? 32 : 18); gz = lim((zc - this.z) * 0.6, -2, 4); this.tourneVers(Math.atan2(ex, ey), 2 * dt); }
      else { gx = ex * 0.9; gy = ey * 0.9; const hh = this.z - this.nid.z; gz = -lim(hh * 0.5, 0.25, 2); if (D.INCL && hh < FIL.mat + 0.3 && d < 0.5) { this.filT = this.t; this.va('fil', 'Il accroche le fil au bout du mât, sans se poser.'); return; } if (hh < 0.06) { this.z = this.nid.z + 0.04; this.phi = 0; this.va('perche', 'Perché : ailes ouvertes au soleil, il se recharge.'); return; } }
      const dq = 0.5 * RHO * V * D.F_QUAD, k = 2.2; let ax = lim((gx - this.vx) * k, -7, 7) + dq * ux / D.m, ay = lim((gy - this.vy) * k, -7, 7) + dq * uy / D.m, az = Math.max(2, G + lim((gz - this.vz) * 3, -6, 12) + dq * uz / D.m);
      const inc = Math.hypot(ax, ay) / az; if (inc > 1) { ax /= inc; ay /= inc; }
      const r = Math.min(1, dt / 0.12); this.tx += (ax / az - this.tx) * r; this.ty += (ay / az - this.ty) * r;      // inclinaison réelle, avec retard
      const no = Math.hypot(this.tx, this.ty, 1); nx = this.tx / no; ny = this.ty / no; nz = 1 / no;
      const Tc = Math.min(D.m * az * no, 3.5 * D.W) * lim(this.te / 0.25 + (s === 'monte' ? 0.2 : 1), 0, 1); this.T += (Tc - this.T) * Math.min(1, dt / 0.08);
      fx += this.T * nx - dq * ux; fy += this.T * ny - dq * uy; fz += this.T * nz - dq * uz;
      const vc = ux * nx + uy * ny + uz * nz; Pm = pRotors(this.T, vc, Math.sqrt(Math.max(0, V * V - vc * vc))); this.al = this.al0; this.phi *= 1 - 3 * dt;
    } else if (s === 'generatrice') {
      this.T = 0; const cda = D.W / (0.5 * RHO * D.V_GEN * D.V_GEN), q = 0.5 * RHO * V * cda; fx -= q * ux; fy -= q * uy; fz -= q * uz; this.Pg = D.RDT_CHUTE * q * V * V * lim(V / 8 - 0.4, 0, 1); this.tx *= 1 - 4 * dt; this.ty *= 1 - 4 * dt;
    } else {                                // chute puis plané
      this.T = 0; const o = polaire(this.al, V, this.aile, this.o), q = 0.5 * RHO * V * V, vh = Math.hypot(ux, uy);
      let ph = 0, al = this.al0;
      if (s === 'chute') { if (V > this.eq.V * 0.97 || this.te > 2.5) this.va('plane', 'Il ouvre ses ailes.'); this.cap = this.capCible(); }
      else {
        if (vh > 1) this.cap = Math.atan2(ux, uy);
        if (this.auto) { let e = this.capCible() - this.cap; e = Math.atan2(Math.sin(e), Math.cos(e)); ph = lim(e * 1.3, -1, 1) * this.p.phi * RAD; if (this.agl > 110) al -= 0.03; }
        else { ph = lim(this.cmd.cote + this.cmd.tourne, -1, 1) * 45 * RAD; al -= this.cmd.avant * 0.06; }
        let vv = this.eq.V; if (D.PATR && this.auto) { const w = Math.hypot(A.x, A.y); this.wv = (this.wv || w) + (w - (this.wv || w)) * Math.min(1, dt / 8); vv = lim(this.wv + 1.8, vv, 10.5); if (this.agl <= 110) al = (al + 0.10) * (this.eq.V / vv) ** 2 - 0.10; }      // contre le vent, il baisse le nez et va plus vite
        al += lim((V - vv) * 0.012, -0.05, 0.06);
        if (D.AMORTI) { const g = Math.asin(lim(uz / V, -1, 1)), g0 = this.pousse ? 1.0 / V : -1 / this.eq.finesse; al -= lim((g - g0) * D.AMORTI, -0.12, 0.12); }      // amortisseur : il cabre moins quand il monte trop, sinon il fait des montagnes russes
      }
      this.al += (al - this.al) * Math.min(1, dt / 0.12); this.phi += lim((ph - this.phi) / 0.25, -4, 4) * dt;
      let a = 0, Th = 0; if (D.INCL && s === 'plane' && !this.vide) { if (this.pousse) { Th = lim(q * (D.S * o.cd + D.F) + D.W * (1.3 - Math.max(0, A.z) * 0.5) / V, 0, 0.6); Pm = Th * V / RDT_VOL; } else if (this.auto) a = lim((this.agl - 88) / 14, 0, 1) * lim(this.vzm * 0.5 + 0.25, 0, 1) * 0.33; this.Pg = q * V * D.A * 4 * a * (1 - a) ** 2 * MOULIN; }
      const Lf = q * D.S * this.ouv * o.cl, Df = q * (D.S * this.ouv * o.cd + D.F + 4 * a * (1 - a) * D.A) - Th; this.att = -Df * V / D.W;      // montée attendue en air calme, moteurs compris
      const ix = ux / V, iy = uy / V, iz = uz / V, cg = Math.max(vh / V, 1e-3), sx = vh > 1e-3 ? uy / vh : Math.cos(this.cap), sy = vh > 1e-3 ? -ux / vh : -Math.sin(this.cap);   // s : droite horizontale
      const hx = vh > 1e-3 ? ux / vh : Math.sin(this.cap), hy = vh > 1e-3 ? uy / vh : Math.cos(this.cap);
      const lx = -iz * hx, ly = -iz * hy, lz = cg, cp = Math.cos(this.phi), sp = Math.sin(this.phi);     // l : portance, perpendiculaire à l'air
      nx = lx * cp + sx * sp; ny = ly * cp + sy * sp; nz = lz * cp; fx += Lf * nx - Df * ix; fy += Lf * ny - Df * iy; fz += Lf * nz - Df * iz;
    }
    const az = fz / D.m; this.nf = Math.hypot(fx, fy, fz + D.W) / D.W;
    this.vx += fx / D.m * dt; this.vy += fy / D.m * dt; this.vz += az * dt; this.x += this.vx * dt; this.y += this.vy * dt; this.z += this.vz * dt;
    this.x = lim(this.x, -DEMI + 5, DEMI - 5); this.y = lim(this.y, -DEMI + 5, DEMI - 5);
    this.nx = nx; this.ny = ny; this.nz = nz; this.V = V; this.vzm = (this.vzm || 0) + (this.vz - (this.vzm || 0)) * Math.min(1, dt / 1.5);
    /* capteur : l'air monte-t-il ? vitesse verticale mesurée moins celle attendue en air calme, filtrée 0,8 s */
    if (s === 'plane' && this.te > 1.5) {
      const Lz = Math.max(0.35, Math.cos(this.phi)), att = D.INCL ? this.att : -this.eq.vz * Math.pow(Lz, -1.5) * Math.pow(V / this.eq.V, 1), w = this.vz - att - (this.V - (this._V || this.V)) / dt * V / G * -1 * 0; this.wEst += (w - this.wEst) * Math.min(1, dt / 0.8);
      this.tn = (this.tn || 0) + dt; if (this.te > 3 && this.tn > 0.5) { this.tn = 0; this.carte.note(this.x, this.y, this.wEst, 0.5); }
    } else if (s !== 'plane') this.wEst *= 1 - 0.5 * dt;
    this._V = V;
    const inc = s === 'plane' ? Math.max(0, nx * so.x + ny * so.y + nz * so.z) : 0;
    this.Ps = this.ouv > 0.3 && s === 'plane' ? this.ouv * D.S * D.COUV * D.PV * (so.direct * inc + so.diffus) : 0; this.Pd = Pm + D.P_AV;
    this.bilan(dt, A.z);
    const h2 = sol(this.x, this.y); if (this.z < h2 + 0.05) { this.z = h2 + 0.05; if (this.vide) { this.phi = 0; this.vide = false; this.vx = this.vy = this.vz = 0; this.cap = this.cap || 0; this.b.pannes++; this.va('perche', 'Posé loin du perchoir, batterie vide : il se recharge au soleil.'); return; }
      if (this.vz < -1.5 || s === 'plane' || s === 'chute') { b.chocs++; this.va(this.auto ? 'monte' : 'libre', 'Il a touché le sol et redécolle.'); } this.vz = Math.max(0, this.vz); this.vx *= 0.9; this.vy *= 0.9; }
    if (this.E <= 1 && this.etat !== 'perche') { this.E = 1; this.vide = true; }
  }
  bilan(dt, wa) {
    if (D.INCL) { const so = this.M._sd; if (BASE.mur) this.base = BASE.E; else if (so) this.base = Math.min(BASE.E, this.base + BASE.PV * 0.85 * (so.direct * Math.max(0, so.z) + so.diffus) / 1000 * dt); }      // panneau au sol
    if (this.etat === 'perche') this.sansPoser = 0; else { this.sansPoser += dt; this.record = Math.max(this.record, this.sansPoser); }
    const b = this.b; this.E = lim(this.E + (this.Ps + this.Pg - this.Pd) * dt, 0, D.E); b.soleil += this.Ps * dt; b.chute += this.Pg * dt; b.moteurs += Math.max(0, this.Pd - D.P_AV) * dt; b.bord += Math.min(this.Pd, D.P_AV) * dt;
    if (this.etat !== 'perche') { b.vol += dt; b.dist += Math.hypot(this.vx, this.vy) * dt; if (this.etat === 'plane') { b.plane += dt; if (wa > 0) b.air += wa * D.W * dt; } b.haut = Math.max(b.haut, this.z - sol(this.x, this.y)); }
  }
  /* au fil : quand le quitter, et comment y voler selon le vent */
  auFil() {
    const M = this.M, v = Math.hypot(this.a.x || 0, this.a.y || 0), so = M._sd, pct = this.E / D.E, w = this.vf = (this.vf || v) + (v - (this.vf || v)) * 0.004;      // vent moyen sur 25 s
    this.mode = w > (this.mode === 'fixe' ? 4.5 : 5.1) ? 'fixe' : 'rond';
    this.raison = this.Pf < -0.1 ? 'Le vent le porte : ses hélices font éolienne et chargent la base par le fil.' : this.mode !== 'rond' ? 'Au fil, comme un cerf-volant : le vent fait presque tout.' : so && so.el < 0.05 ? 'Nuit sans assez de vent : il tourne au bout du fil, la base le nourrit.' : 'L’air ne porte pas assez : il tourne au bout du fil, la base le nourrit.';
    /* repart libre quand le soleil ou la pente peut le porter : seuil sur ce qu'il a mesuré */
    const libre = (so ? so.direct * Math.max(0, so.z) + so.diffus : 0) * D.S * D.COUV * D.PV, vent = M.r.vent; this.gain = libre / 3.2 + lim((vent - 4.5) / 2.5, 0, 1.2) * this.pente();
    const ami = this.ami, tour = D.PATR && w < 7.5 && (!ami || ami.etat === 'fil' || ami.etat === 'perche' || ami.rentre || ami.E / D.E < 0.3);      // relais : il part quand l'autre est au fil ou va rentrer
    if (this.auto && this.te > 600 && pct > 0.95 && (tour || this.gain > 1 && vent < 12)) { this.te = 0; this.rentre = false; this.va('plane', 'Il lâche le fil et repart libre.'); this.phi = 0; this.pousse = true; this.choisitCible(); }
  }
  pente() { let b = 0; const c = this.carte; for (let i = 0; i < c.n.length; i++) if (c.n[i] > 3 && c.w[i] > b) b = c.w[i]; return lim((b - 1.2) / 0.8, 0, 1); }      // connaît-il un endroit où l'air monte assez ?
  /* physique au fil : même pilote que ../infini/cerf.js, ancré au bout du mât */
  vole_fil(dt, so) {
    const M = this.M, n = Math.max(1, Math.ceil(dt / 0.01)), h = dt / n, fixe = this.mode === 'fixe', L = this.Lf = (this.Lf || 30) + lim((fixe ? 60 : 36) - (this.Lf || 30), -0.5 * dt, 0.5 * dt), clm = this.aile.clmax * 0.92, X0 = this.nid.x, Y0 = this.nid.y, Z0 = this.nid.z + FIL.mat; let Pm = 0, Pg = 0;
    const kf = FIL.k / L, cf = 0.5 * Math.sqrt(kf * D.m), Pz = D.W + FIL.lin * L * G * 0.5, a0 = this.a, dw = this.dirF = (() => { const c = Math.atan2(a0.y || 0, a0.x || 0); if (this.dirF === undefined) return c; let e = c - this.dirF; e = Math.atan2(Math.sin(e), Math.cos(e)); return this.dirF + e * Math.min(1, dt / 20); })(), cd = Math.cos(dw), sd = Math.sin(dw), vr = fixe ? 8.1 : 8.6;
    const chemin = (u, c) => { const R = Math.min(20, L * 0.7), x = R * Math.cos(u), y = R * Math.sin(u), z = Math.sqrt(L * L - R * R) * 0.92; c[0] = X0 + x * cd - y * sd; c[1] = Y0 + x * sd + y * cd; c[2] = Z0 + z; }, c = this.cf || (this.cf = [0, 0, 0]);
    for (let i = 0; i < n; i++) {
      M.air(this.x, this.y, this.z, this.t, this.a); const A = this.a, ux = this.vx - A.x, uy = this.vy - A.y, uz = this.vz - A.z, V = Math.hypot(ux, uy, uz) + 1e-6, ix = ux / V, iy = uy / V, iz = uz / V, qx = this.x - X0, qy = this.y - Y0, qz = this.z - Z0, r = Math.hypot(qx, qy, qz) + 1e-6, rx = qx / r, ry = qy / r, rz = qz / r, vg = Math.hypot(this.vx, this.vy, this.vz) + 1e-6;
      const haut = this.z - sol(this.x, this.y), dans1s = haut + this.z + this.vz - sol(this.x + this.vx, this.y + this.vy); if (dans1s < 17) this.sauve = true; else if (haut > 15) this.sauve = false;      // il voit le sol venir : il remonte aux moteurs
      if (this.te < 6 && V < 7.5 || qz < 6 || this.sauve) {      // décolle du mât aux moteurs
        const gz = 4, dq = 0.5 * RHO * V * D.F_QUAD, ax = lim((ix * 0 + Math.cos(this.te) - this.vx) * 2, -5, 5), ay = lim((Math.sin(this.te) - this.vy) * 2, -5, 5), az = G + lim((gz - this.vz) * 3, -4, 5); this.vx += ax * h; this.vy += ay * h; this.vz += (az - G) * h; const T = D.m * Math.hypot(ax, ay, az); Pm += pRotors(T, V * 0.7, V * 0.3) * h; this.T = T; this.nx = ax / az; this.ny = ay / az; this.nz = 1; this.phi = 0; this.sorti = false;
      } else {
        const Tf = r > L ? Math.max(0, kf * (r - L) + cf * (this.vx * rx + this.vy * ry + this.vz * rz)) : 0, l1 = 11; let u = this.uf || 0; for (let k = 0; k < 40; k++) { chemin(u, c); if (Math.hypot(c[0] - this.x, c[1] - this.y, c[2] - this.z) > l1) break; u += 0.02; } this.uf = u % 6.283185307;
        const dx = c[0] - this.x, dy = c[1] - this.y, dz = c[2] - this.z, l = Math.hypot(dx, dy, dz) + 1e-6, co = (dx * this.vx + dy * this.vy + dz * this.vz) / (l * vg), k = lim(2 * vg * vg / l * (co < 0 ? 2 : 1), 0, 40); let gx = k * (dx / l - co * this.vx / vg), gy = k * (dy / l - co * this.vy / vg), gz = k * (dz / l - co * this.vz / vg);
        if (fixe) {                              // face au vent : zigzag de côté si le vent est trop faible pour le porter sur place, immobile sinon
          const av = qx * cd + qy * sd, lat = -qx * sd + qy * cd, va = this.vx * cd + this.vy * sd, vl = -this.vx * sd + this.vy * cd, wa = A.x * cd + A.y * sd, cote = Math.sqrt(Math.max(0, 66 - wa * wa)); if (lat > 17) this.bf = -1; else if (lat < -17) this.bf = 1; else if (!this.bf) this.bf = 1;
          const ga = lim(1.3 * (lim(0.25 * (8 - av), -4, 4) - va), -5, 5), g = lim(1.3 * ((cote > 2 ? this.bf * cote : lim(-0.35 * lat, -3, 3)) - vl), -6, 6); gx = ga * cd - g * sd; gy = ga * sd + g * cd; gz = lim(1.3 * (lim(0.35 * (L * 0.62 - qz), -2, 2) - this.vz), -5, 5);
        }
        let fx = D.m * gx + Tf * rx, fy = D.m * gy + Tf * ry, fz = D.m * gz + Tf * rz + Pz; const dd = fx * ix + fy * iy + fz * iz; fx -= dd * ix; fy -= dd * iy; fz -= dd * iz; const F = Math.hypot(fx, fy, fz) + 1e-9, q = 0.5 * RHO * V * V, cl = lim(F / (q * D.S), 0.1, clm); fx /= F; fy /= F; fz /= F;
        this.al = cl / (2 * Math.PI * 0.9) - 0.10; const o = polaire(this.al, V, this.aile, this.o), Lf = q * D.S * o.cl, dv = vr - V, Th = lim(0.35 * dv, 0, 0.6), a = lim(-0.10 * (dv + 0.4), 0, 0.33), Df = q * (D.S * o.cd + D.F + 4 * a * (1 - a) * D.A + 0.25 * FIL.cd * FIL.d * r) - Th;
        this.vx += (Lf * fx - Df * ix - Tf * rx) / D.m * h; this.vy += (Lf * fy - Df * iy - Tf * ry) / D.m * h; this.vz += (Lf * fz - Df * iz - Tf * rz - Pz) / D.m * h; Pm += Th * V / RDT_VOL * h; Pg += q * V * D.A * 4 * a * (1 - a) ** 2 * MOULIN * h; this.nx = fx; this.ny = fy; this.nz = fz; this.T = 0; this.Tf = Tf;
      }
      this.x += this.vx * h; this.y += this.vy * h; this.z += this.vz * h; this.V = V; this.ix = ix; this.iy = iy; this.iz = iz;
    }
    this.cap = Math.atan2(this.vx, this.vy); this.vzm = this.vz; const sl = sol(this.x, this.y); if (this.z < sl + 0.05) { this.z = sl + 0.05; this.vz = 3; this.b.chocs++; this.te = 0; }
    const inc = Math.max(0, this.nx * so.x + this.ny * so.y + this.nz * so.z); this.Ps = D.S * D.COUV * D.PV * (so.direct * inc + so.diffus); this.Pg = Pg / dt; this.Pd = Pm / dt + D.P_AV; const net = this.Ps + this.Pg - this.Pd;
    /* le fil : la base complète et recharge le drone, ou reçoit le surplus */
    let f = net < 0 || this.E < 0.97 * D.E ? lim(-net + (this.E < 0.97 * D.E ? (D.PATR ? 7 : 3) : 0), 0, D.PF) : Math.max(-net, -D.PF); if (f > 0 && this.base <= 0) f = 0; this.Pf = f; this.base = lim(this.base - (f > 0 ? f / D.EF : f * D.EF) * dt, 0, BASE.E); this.bilan(dt, 0); this.E = lim(this.E + f * dt, 0, D.E); this.b.fil = (this.b.fil || 0) + f * dt; this.b.tfil = (this.b.tfil || 0) + dt; if (this.E <= 1) { this.E = 1; this.vide = true; this.va('plane'); }
  }
  tourneVers(c, m) { let e = c - this.cap; e = Math.atan2(Math.sin(e), Math.cos(e)); this.cap += lim(e, -m, m); }
  capCible() {                              // cap à tenir dans l'air pour que la trace au sol aille vers la cible
    if (!this.auto) return this.cap;
    let ex = this.cible.x - this.x, ey = this.cible.y - this.y, d = Math.hypot(ex, ey) + 1e-6; const a = this.a, V = Math.max(this.V || 10, 6), W = Math.hypot(a.x, a.y), R = this.p.ray;
    let gx, gy;
    if (d > R * 2.2 || this.etat === 'chute') { gx = ex / d; gy = ey / d; const tr = a.x * gy - a.y * gx; return Math.atan2(gx, gy) - Math.asin(lim(tr / V, -0.95, 0.95)); }
    if (W > 0.45 * V) {                     // vent fort : zigzag face au vent, comme un planeur le long d'une falaise
      const wx = -a.x / W, wy = -a.y / W, am = ex * wx + ey * wy, tr = ex * wy - ey * wx, Vh = V * 0.95;    // am : à remonter contre le vent, tr : de côté
      if (tr > R * 0.8) this.bord = 1; else if (tr < -R * 0.8) this.bord = -1; else if (!this.bord) this.bord = 1;
      const f = lim(W + am * 0.3, -Vh, Vh * 0.995), l = Math.sqrt(Vh * Vh - f * f) * this.bord; return Math.atan2(wx * f + wy * l, wy * f - wx * l);
    }
    if (this.ccx === undefined || Math.hypot(this.ccx - this.cible.x, this.ccy - this.cible.y) > CEL * 0.9) { this.ccx = this.cible.x; this.ccy = this.cible.y; this.wm = this.wEst; }
    ex = this.ccx - this.x; ey = this.ccy - this.y; d = Math.hypot(ex, ey) + 1e-6;      // recentre son cercle du côté où ça monte le plus
    this.wm += (this.wEst - this.wm) * 0.0025; const c = lim((this.wEst - this.wm) * 0.004, -0.01, 0.01); this.ccx -= ex * c; this.ccy -= ey * c;
    const s = this.sens || (this.sens = Math.sin(this.cap - Math.atan2(ex, ey)) > 0 ? -1 : 1), e = lim((d - R) / R, -1, 1);   // vent faible : cercle autour du centre
    gx = (ex * e + s * ey * (1.2 - Math.abs(e))) / d; gy = (ey * e - s * ex * (1.2 - Math.abs(e))) / d; const n = Math.hypot(gx, gy); return Math.atan2(gx / n * V * 0.9 - a.x, gy / n * V * 0.9 - a.y);
  }
}

/* ---- entraînement : essais en accéléré, on garde ce qui marche (méthode de l'entropie croisée) ---- */
function essai(regl, pol, carte, graine, duree, dt) {
  const M = new Monde(Object.assign({}, regl, { graine })), d = new Drone(M, pol, carte); d.E = D.E * 0.75; d.depart = true; const E0 = d.E, n = duree / (dt || 0.03);
  for (let i = 0; i < n && !d.rentre; i++) d.pas(dt || 0.03);
  const h = d.z - d.nid.z; d.watts = (E0 - d.E - h * 2.5) / d.t; return d;         // W nets en vol (arrêt au retour) ; la hauteur restante compte à 2,5 J/m
}
function* entraine(regl, pol, carte, opt) {
  const o = Object.assign({ gen: 8, pop: 12, elite: 4, duree: 600, graine: 100 }, opt); let mu = REGL.map(r => (pol[r[0]] - r[1]) / (r[2] - r[1])), sg = mu.map(() => 0.28), s = o.graine * 7919 % 2147483647;
  const al = () => (s = s * 16807 % 2147483647) / 2147483647, no = () => Math.sqrt(-2 * Math.log(al() + 1e-9)) * Math.cos(6.2832 * al()), enP = v => { const p = {}; REGL.forEach((r, i) => p[r[0]] = r[1] + lim(v[i], 0, 1) * (r[2] - r[1])); return p; };
  let vols = 0;
  for (let G_ = 0; G_ < o.gen; G_++) {
    const L = [], cartes = [];
    for (let k = 0; k < o.pop; k++) {
      const v = k === 0 ? mu.slice() : mu.map((m, i) => lim(m + sg[i] * no(), 0, 1)), c = new Carte(carte), d = essai(regl, enP(v), c, o.graine + G_ * 17, o.duree); vols++; cartes.push(c);     // même météo pour tous : comparaison juste
      L.push({ v, w: d.watts + d.b.chocs * 3 }); yield { vols, total: o.gen * o.pop, w: d.watts, chocs: d.b.chocs, gen: G_ };
    }
    carte.fusion(cartes); L.sort((a, b) => a.w - b.w); const E = L.slice(0, o.elite); mu = mu.map((m, i) => 0.25 * m + 0.75 * E.reduce((a, e) => a + e.v[i], 0) / o.elite);
    sg = sg.map((q, i) => Math.max(0.05, 0.3 * q + 0.7 * Math.sqrt(E.reduce((a, e) => a + (e.v[i] - mu[i]) ** 2, 0) / o.elite)));
    yield { fin: G_ + 1, moy: L.reduce((a, e) => a + e.w, 0) / L.length, best: L[0].w, pol: enP(mu), vols };
  }
}
g.AESHNA = { D, VERSIONS, FIL, BASE, BASES, version, meteo, G, RAD, AILES, REGL, DEMI, PAS, NG, H, CEL, NC, MAISON, MAISON2, COLONNES, lim, sol, relief, polaire, equilibre, meilleurAngle, pRotors, Monde, Carte, Drone, debutant, essai, entraine };
if (typeof module !== 'undefined') module.exports = g.AESHNA;
})(typeof self !== 'undefined' ? self : globalThis);
