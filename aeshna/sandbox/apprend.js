/* Le drone apprend-il vraiment ? Débutant contre entraîné sur 4 météos jamais vues, 60 min de vol au plus (arrêt quand il rentre). node apprend.js [numéro du cas] */
const A = require('./sim.js');
const cas = [['vent sur la falaise', { vent: 7, chaud: 0 }], ['air chaud, peu de vent', { vent: 2, chaud: 4 }], ['réglages de départ', { vent: 7, chaud: 3 }], ['air calme', { vent: 0, chaud: 0 }], ['nuageux', { vent: 7, chaud: 3, nuages: 1 }], ['aile prudente', { vent: 7, chaud: 3, aile: 'prudente' }], ['aile lisse', { vent: 7, chaud: 3, aile: 'lisse' }], ['vent limite', { vent: 8.5, chaud: 3 }]];
const juge = (r, p, c) => { let w = 0, ch = 0, pl = 0, vol = 0, E = 0; for (let g = 1; g <= 4; g++) { const d = A.essai(r, p, new A.Carte(c), 9000 + g, 3600); w += d.watts / 4; E += d.t / 240; ch += d.b.chocs; pl += d.b.plane; vol += d.b.vol; } return { w, ch, pl: 100 * pl / vol, mn: E }; };
cas.forEach(([n, r0], i) => {
  if (process.argv[2] !== undefined && +process.argv[2] !== i) return; const r = { heure: 12, nuages: 0, aile: 'moyenne', ...r0 }, t = Date.now(), c = new A.Carte(), cb = []; let pol;
  for (const e of A.entraine(r, A.debutant(), c, {})) if (e.fin) { pol = e.pol; cb.push(e.moy.toFixed(1)); } const ms = Date.now() - t;
  const d = juge(r, A.debutant(), new A.Carte()), e = juge(r, pol, c);
  console.log(`${n.padEnd(24)} débutant ${d.w.toFixed(2)} W, ${d.pl.toFixed(0)} % plané, ${d.mn.toFixed(0)} min | entraîné ${e.w.toFixed(2)} W, ${e.pl.toFixed(0)} % plané, ${e.mn.toFixed(0)} min | chocs ${d.ch}/${e.ch} | courbe ${cb.join(' ')} | ${(ms / 1000).toFixed(1)} s`);
});
