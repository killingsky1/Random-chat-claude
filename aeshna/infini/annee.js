/* Une année de vraie météo, heure par heure : combien de temps vole-t-il sans se poser ? Il reste au fil toute l'année (prudent : ses vols libres seraient en plus).
   node annee.js meteo_ville.json ...   Fichier : { ville, vent[] m/s à 10 m, soleil[] W/m2, pluie[] mm/h, temp[] °C, givre[] et orage[] 0 ou 1 }
   Vent, température, givre, orage : relevés 2025 d'Environnement Canada. Soleil : calculé (hauteur du soleil et ciel observé), pas mesuré ; refait à 70 % pour voir si la réponse tient. */
const fs = require('fs'), lim = (x, a, b) => x < a ? a : x > b ? b : x;
/* bilan mesuré par essai_fil.js : le pire de 3 vols par vent (W, sans soleil, électronique comprise) */
const T = JSON.parse(fs.readFileSync(__dirname + '/cout_fil.json')), cout = w => { let i = 0; while (i < T.length - 2 && T[i + 1][0] < w) i++; const [a, b] = [T[i], T[i + 1]], u = lim((w - a[0]) / (b[0] - a[0]), 0, 1); return a[1] + (b[1] - a[1]) * u; };
const PV = 0.030 * 0.70 * 0.22 * 0.9 * 0.85, ETA = 0.80, VMAX = T[T.length - 1][0];      // ailes ; pertes du fil et du convertisseur ; vent maxi essayé
function an(m, B, panneau, mur, ks = 1, eta = ETA, sens = false) {      // sens : la lumière ne va que vers le haut, il ne peut rien renvoyer               // B : batterie au sol (Wh)
  let e = B * 0.8, vol = 0, suite = 0, record = 0, vide = 0, givre = 0, tempete = 0, poses = 0, enVol = true, gagne = 0, conso = 0; const n = m.vent.length, fins = [];
  for (let i = 0; i < n; i++) {
    const s = ks * (m.soleil[i] || 0), p = cout(m.vent[i]) + PV * s, sol = mur ? 0 : panneau * 0.85 * s / 1000, gel = m.givre[i] || m.pluie[i] > 0.1 && m.temp[i] > -6 && m.temp[i] < 0, fort = m.vent[i] > VMAX || m.orage[i];
    const f = p < 0 ? -p / eta : sens ? 0 : -p * eta; let ok = !gel && !fort; if (gel) givre++; else if (fort) tempete++; if (ok && !mur && e + sol < f) { ok = false; vide++; }
    if (ok) { vol++; suite++; record = Math.max(record, suite); if (f < 0) gagne++; conso += f; if (!mur) e = lim(e + sol - f, 0, B); } else { if (enVol) poses++; if (suite) fins.push(suite); suite = 0; if (!mur) e = Math.min(B, e + sol); } enVol = ok;
  }
  return { vol: 100 * vol / n, record: record / 24, vide, givre, tempete, poses, gagne: 100 * gagne / n, conso: conso / (n / 24) };
}
module.exports = an;
if (require.main === module) for (const f of process.argv.slice(2)) { const m = JSON.parse(fs.readFileSync(f)), moy = a => a.reduce((x, y) => x + y, 0) / a.length; console.log(`${m.ville} : ${m.vent.length} h, vent moyen ${(moy(m.vent) * 3.6).toFixed(0)} km/h, soleil ${(moy(m.soleil) * 24 / 1000).toFixed(1)} kWh/m2/jour`);
  for (const [n, B, p, mur, ks] of [['300 Wh + 60 W', 300, 60], ['600 Wh + 100 W', 600, 100], ['1 kWh + 200 W', 1000, 200], ['idem, soleil 70 %', 1000, 200, false, 0.7], ['prise murale', 0, 0, true]]) { const r = an(m, B, p, mur, ks); console.log(`   ${n.padEnd(17)} en l'air ${r.vol.toFixed(1)} %, plus long vol ${r.record.toFixed(1)} j, ${r.poses} poses (givre ${r.givre} h, vent fort ou orage ${r.tempete} h, base vide ${r.vide} h) | ${r.conso.toFixed(0)} Wh/j, ${r.gagne.toFixed(0)} % du temps il produit`); } }
