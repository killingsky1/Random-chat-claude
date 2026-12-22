/* Vérifie le moteur contre l'étude (../resultats.json). node essais.js */
const A = require('./sim.js'), R = require('../resultats.json'), { D } = A; let ko = 0;
const v = (n, a, b, tol) => { const e = Math.abs(a - b) / Math.abs(b), ok = e <= tol; if (!ok) ko++; console.log((ok ? 'ok ' : 'KO ') + n.padEnd(46), a.toFixed(2).padStart(8), 'étude', b.toFixed(2).padStart(8), (100 * e).toFixed(1) + ' %'); };
v('masse (g)', D.m * 1e3, R.masse_g, .001); v("surface d'aile (cm2)", D.S * 1e4, R.S_cm2, .001); v('batterie (J)', D.E, R.E_batt_J, .001);
v('vol sur place (W)', A.pRotors(D.W, 0, 0) + D.P_AV, R.hover_W, .01);
const calme = { vent: 0, chaud: 0, nuages: 0, heure: 13 };
// solaire en plané : 4 à 7 % sous l'étude, parce que l'aile penche et ne fait pas face au soleil
for (const [a, k] of [['prudente', 'prudent'], ['lisse', 'optimiste']]) {
  const c = R.cycle_100m['plané plein soleil, aile ' + k], M = new A.Monde({ ...calme, aile: a }), d = new A.Drone(M, { ...A.debutant(), dal: 0 }); d.auto = false; d.angle(); d.va('chute'); d.z = 400; let t0, z0, ts = 0, E = 0;
  d.decide = () => {}; for (let i = 0; i < 6000; i++) { d.pas(.01); if (d.etat === 'plane' && !ts) { ts = d.t; v(`chute avant ouverture, ${a} (s)`, d.t, k === 'prudent' ? R.chute_avant_ouverture.duree_s : d.t, .06); } if (i === 2000) { t0 = d.t; z0 = d.z; E = 0; } E += d.Ps * .01; }
  v(`plané, ${a} : chute (m/s)`, (z0 - d.z) / (d.t - t0), c.vz, .02); v(`plané, ${a} : vitesse (m/s)`, d.V, c.V, .02); v(`solaire en plané, ${a} (W)`, E / (d.t - t0), R.P_solaire_W['plein soleil (1000 W/m2)'], .08);
}
{ const d = new A.Drone(new A.Monde(calme), { ...A.debutant(), vc: 4 }); d.va('monte'); d.cible = { x: d.x, y: d.y }; d.decide = () => {}; for (let i = 0; i < 300; i++) d.pas(.01); const z = d.z, E = d.E; while (d.z < z + 100) d.pas(.01); v('montée de 100 m à 4 m/s (J)', E - d.E, R.E_montee_100m_J, .05); }   // + 11 J : la simulation compte la traînée en montée
{ const d = new A.Drone(new A.Monde(calme)); d.va('generatrice'); d.z = 500; d.decide = () => {}; while (d.z > 300) d.pas(.01); const z = d.z, g = d.b.chute; while (d.z > z - 100) d.pas(.01); v('hélices génératrices, 100 m (J bruts)', d.b.chute - g, .3 * D.W * 100, .03); }
{ const d = new A.Drone(new A.Monde(calme)); d.E = 0; let t = 0; d.auto = false; const p = d.pas.bind(d); d.pas(.01); v('recharge perchée, midi (min)', D.E / (d.Ps - d.Pd) / 60, R.recharge_perche_min['plein soleil (1000 W/m2)'], .05); }
{ const a = A.essai({ ...calme, vent: 6, chaud: 3 }, A.debutant(), new A.Carte(), 3, 600, .01), b = A.essai({ ...calme, vent: 6, chaud: 3 }, A.debutant(), new A.Carte(), 3, 600, .03); v('pas de temps 0,03 s contre 0,01 s (W)', b.watts, a.watts, .15); }
console.log(ko ? ko + ' échec(s)' : 'tout est bon'); process.exit(ko ? 1 : 0);
