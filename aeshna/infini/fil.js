/* Fil de cuivre ou fil de lumière ? Pertes d'un bout à l'autre, puis l'année réelle avec chacun. node fil.js */
const fs = require('fs'), an = require('./annee.js');
const cuivre = (P, L, U) => { const r = 10.9 * L, q = U * U - 4 * r * P / 0.93; if (q < 0) return 0; const I = (U - Math.sqrt(q)) / (2 * r); return P / (U * I) * 0.95; };      // 10,9 ohms/m aller-retour, convertisseurs 93 % en haut et 95 % en bas (HYP)
for (const U of [48, 120, 200]) console.log(`cuivre ${U} V : ${[36, 60].map(L => { const e = cuivre(4.8, L, U); return L + ' m ' + (e > 0 && e < 1 ? (100 * e).toFixed(0) + ' %' : 'impossible'); }).join(', ')}`);
const lum = c => 0.50 * 0.97 * c * 0.60 * 0.95;      // laser 50 %, fibre et prises 97 %, captée par la cellule, cellule 60 %, convertisseur 95 % (HYP, sauf la part captée : cavite.js)
console.log(`lumière : cellule nue ${(100 * lum(0.70)).toFixed(0)} %, dans la cavité miroir ${(100 * lum(0.958)).toFixed(0)} %`);
console.log(`largeur dans le vent : cuivre 0,20 mm, fibre 0,155 mm, soit ${(100 * (1 - 0.155 / 0.20)).toFixed(0)} % de traînée du fil en moins`);
for (const v of ['madeleine', 'sherbrooke', 'septiles']) { const m = JSON.parse(fs.readFileSync(__dirname + `/meteo/${v}.json`)); const l = (n, e, B, p, mur, sens) => { const r = an(m, B, p, mur, 1, e, sens); return `${n} ${r.vol.toFixed(1)} % en l'air, record ${r.record.toFixed(0)} j, ${(r.conso * 365 / 1000).toFixed(0)} kWh/an, vide ${r.vide} h`; };
  console.log(m.ville + '\n   ' + [l('cuivre 80 %, 1 kWh + 200 W :', 0.80, 1000, 200), l('cuivre 80 %, prise :', 0.80, 0, 0, true), l('lumière 27 %, 1 kWh + 200 W :', 0.265, 1000, 200, false, true), l('lumière 27 %, prise :', 0.265, 0, 0, true, true)].join('\n   ')); }
