/* Pour chaque vent : la meilleure façon de voler au fil, vérifiée sur 6 vols de 5 min jamais vus. node table.js aile vent,vent sortie.json */
const C = require('./cerf.js'), fs = require('fs'), [, , a, vs, f] = process.argv, d = C.DRONES.infini, R = [];
for (const w of vs.split(',').map(Number)) { let m = null; for (const mode of w < 8.5 ? ['rond'] : ['huit', 'fixe']) for (const graine of [5, 9]) {
  const b = C.apprend(d, C.AILE[a], w, { mode, graine, gen: mode === 'huit' ? 12 : 9, pop: mode === 'huit' ? 24 : 14 }), q = { w, mode, p: b.p, ok: 0, P: 0, T: 0, z0: 1e9, V: 0 }; for (let g = 1; g <= 6; g++) { const v = C.vole(d, C.AILE[a], w, b.p, 300, 900 + g, null, mode); q.ok += v.ok; q.P += v.P / 6; q.T = Math.max(q.T, v.Tmax); if (v.ok) { q.z0 = Math.min(q.z0, v.zmin); q.V = v.V; } }
  if (!m || q.ok > m.ok || (q.ok === m.ok && q.P > m.P)) m = q; } R.push(m); console.log(`${a} vent ${w} ${m.mode} : ${m.ok}/6, ${m.P.toFixed(2)} W, ${m.V.toFixed(1)} m/s, tension ${m.T.toFixed(1)} N, hauteur mini ${m.z0.toFixed(0)} m, fil ${m.p.L.toFixed(0)} m`); }
fs.writeFileSync(f, JSON.stringify(R));
