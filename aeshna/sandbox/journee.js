/* Le drone laissé seul 36 h, nuit comprise. node journee.js [graine] [pas au perchoir, s] [apprend] */
const A = require('./sim.js'), g = +process.argv[2] || 1, pp = +process.argv[3] || 0.03, r = { vent: 7, chaud: 3, heure: 12, nuages: 0, aile: 'moyenne', graine: g };
let pol = A.debutant(); const c = new A.Carte(); if (process.argv[4]) for (const e of A.entraine(r, pol, c, {})) if (e.fin) pol = e.pol;
const d = new A.Drone(new A.Monde(r), pol, c); d.depart = true; let vol = 0, ch = 0, L = [], mini = 1;
while (d.t < 36 * 3600) { const dt = d.etat === 'perche' ? pp : 0.03, e = d.etat, z = d.z, vz = d.vz; d.pas(dt); if (d.etat !== 'perche') vol += dt; mini = Math.min(mini, d.E / A.D.E); if (d.b.chocs > ch) { ch = d.b.chocs; if (L.length < 4) L.push(`${e}→${d.etat} t ${(d.t / 3600).toFixed(2)} h te ${d.te.toFixed(2)} vz ${vz.toFixed(1)} agl ${d.agl.toFixed(1)}`); } }
console.log(`graine ${g} pas ${pp}${process.argv[4] ? ' entraîné' : ' débutant'} : vol ${(vol / 3600).toFixed(1)} h, chocs ${ch}, pannes ${d.b.pannes}, batterie mini ${(100 * mini).toFixed(0)} %, décollages/cycles ${d.b.cycles}`, L.join(' | '));
