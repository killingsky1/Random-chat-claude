/* Entraînement complet : 96 vols, puis la comparaison. Tourne à part (Worker) pour que l'image reste fluide, ou dans la page si le navigateur refuse. */
if (typeof importScripts === 'function' && typeof AESHNA === 'undefined') importScripts('sim.js');
function* apprendTout(q) {
  const A = AESHNA; if (q.corps) Object.assign(A.VERSIONS.evolue, q.corps); if (A.D.nom !== (q.version || 'actuel') || q.corps) A.version(q.version); const c = new A.Carte(q.carte); let pol = q.pol;
  const juge = function* (p, k) { let w = 0, mn = 0, pl = 0, vol = 0, ch = 0; for (let g = 1; g <= 3; g++) { const d = A.essai(q.regl, p, new A.Carte(k), 9000 + g + q.graine, 3600); w += d.watts / 3; mn += d.t / 180; pl += d.b.plane; vol += d.b.vol; ch += d.b.chocs; yield {}; } return { w, mn, plane: 100 * pl / vol, chocs: ch }; };
  const avant = yield* juge(A.debutant(), new A.Carte());
  for (const e of A.entraine(q.regl, q.pol, c, { graine: q.graine })) { if (e.fin) pol = e.pol; yield e; }
  yield { termine: true, avant, apres: yield* juge(pol, c), pol, carte: { w: c.w, n: c.n } };
}
if (typeof document === 'undefined') onmessage = ({ data }) => { for (const e of apprendTout(data)) if (e.vols || e.termine) postMessage(e); };
