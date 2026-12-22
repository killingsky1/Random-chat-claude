/* L'idée de départ : que rapporte une chute de 100 m à 30 m, air calme, plein soleil ? Ailes contre hélices génératrices. node chutes.js */
const A = require('./sim.js');
for (const aile of ['prudente', 'moyenne', 'lisse']) for (const mode of ['chute', 'generatrice']) {
  if (mode === 'generatrice' && aile !== 'moyenne') continue;
  const d = new A.Drone(new A.Monde({ vent: 0, chaud: 0, heure: 12, nuages: 0, aile }), A.debutant(), new A.Carte()); d.auto = false; d.x = -100; d.y = -500; d.z = A.sol(d.x, d.y) + 100; d.cap = Math.PI; d.E = A.D.E / 2; d.va(mode);
  const E = d.E, z = d.z; let vz = 0; while (d.z - A.sol(d.x, d.y) > 30 && d.t < 200 && (d.etat === mode || d.etat === 'plane')) { d.pas(.01); vz = Math.max(vz, -d.vz); }
  console.log(`${mode === 'chute' ? 'ailes ' + aile : 'hélices génératrices'} : ${d.t.toFixed(1)} s en l'air, ${(z - d.z).toFixed(0)} m perdus, soleil +${d.b.soleil.toFixed(1)} J, hélices +${d.b.chute.toFixed(1)} J, ordinateur ${(-d.b.bord).toFixed(1)} J, batterie ${(d.E - E).toFixed(1)} J | tenir ce temps aux moteurs aurait coûté ${(d.t * (9.44)).toFixed(0)} J`);
}
