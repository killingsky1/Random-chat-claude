/* Réflexes : pilotages au hasard, tous les vents, journée complète. Aucun choc, jamais à plat, retour au perchoir. node securite.js [part] */
const A = require('./sim.js'), part = +process.argv[2] || 0; let s = 77 + part * 1000; const al = () => (s = s * 16807 % 2147483647) / 2147483647; let chocs = 0, plat = 0, n = 0, mini = 1, retours = 0, nf = 0, hmax = 0, pire = '';
for (let k = 0; k < 25; k++) {
  const r = { vent: al() * 9, dir: al() * 360, chaud: al() * 5, heure: 8 + al() * 6, nuages: al(), aile: ['prudente', 'moyenne', 'lisse'][k % 3] }, p = {}; for (const q of A.REGL) p[q[0]] = q[1] + al() * (q[2] - q[1]);
  const d = new A.Drone(new A.Monde({ ...r, graine: k + 1 }), p, new A.Carte()); d.depart = true; let perche = false; for (let i = 0; i < 3600 * 2 / .03; i++) { d.pas(.03); mini = Math.min(mini, d.E / A.D.E); nf = Math.max(nf, d.nf || 0); if (d.etat === 'perche' && d.t > 5) { perche = true; break; } }
  n++; hmax = Math.max(hmax, d.b.haut); chocs += d.b.chocs; plat += d.b.pannes; if (perche) retours++; if (d.b.chocs || !perche || d.b.pannes) pire += `\n   k${k} vent ${r.vent.toFixed(1)} dir ${r.dir.toFixed(0)} chocs ${d.b.chocs} ${d.etat} E ${(100 * d.E / A.D.E).toFixed(0)}% x${d.x.toFixed(0)} y${d.y.toFixed(0)}`;
}
console.log(`part ${part}: ${n} vols, ${chocs} chocs, ${plat} à plat, ${retours} retours, batterie mini ${(mini * 100).toFixed(0)} %, effort max ${nf.toFixed(1)} g, hauteur max ${hmax.toFixed(0)} m${pire}`);
