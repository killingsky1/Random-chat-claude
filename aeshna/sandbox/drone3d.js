/* Le drone à l'écran : corps exporté de Blender (drone.glb), ailes calculées ici avec les formules de modele3d.Aile.
   Repère du modèle : x avant, y gauche, z haut, en cm. Repère three : (x, z, -y). */
class Drone3D {
  constructor() { this.g = new THREE.Group(); this.c = new THREE.Group(); this.c.scale.setScalar(0.01); this.g.add(this.c); this.ouv = -1; this.kl = 1; this.kc = 1; this.kr = 1; this.inc = 0; this.spin = 0; this.pli = 0; this.rotors = []; this.ailes = []; this.q = new THREE.Quaternion(); this.pret = false; }
  charge(url, env) {
    return new Promise((ok, ko) => new THREE.GLTFLoader().load(url, x => { this.monte(x.scene); ok(); }, null, ko));
  }
  monte(sc) {
    const P = {}; sc.traverse(o => { const n = o.name.replace(/_\d+$/, ''); if (/^(corps|tete|pattes_sorties|pattes_rentrees|pale_p|pale_m)$/.test(o.name)) P[o.name] = o; });
    const mats = {}; sc.traverse(o => { if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true; const m = o.material, k = m.name; if (!mats[k]) { const q = mats[k] = new THREE.MeshPhysicalMaterial({ name: k, color: m.color, side: m.side, roughness: m.roughness, metalness: m.metalness, vertexColors: k === 'Ecailles', envMapIntensity: 1 });
        if (k === 'Ecailles') { q.color.set(0xffffff); q.color.multiplyScalar(2.2); q.metalness = 0.15; q.envMapIntensity = 1.5; q.clearcoat = 0.6; q.clearcoatRoughness = 0.22; } if (k === 'Oeil' || k === 'Lentille' || k === 'Carbone') { q.clearcoat = 1; q.clearcoatRoughness = 0.06; } } o.material = mats[k]; });
    this.P = P; this.c.add(P.corps, P.pattes_sorties, P.pattes_rentrees); this.tete = new THREE.Group(); this.tete.position.set(4.75, 0.08, 0); P.tete.position.set(0, 0, 0); P.tete.rotation.set(0, 0, 0); this.tete.add(P.tete); this.c.add(this.tete);
    const flou = new THREE.MeshBasicMaterial({ color: 0x20262a, transparent: true, opacity: 0.2, side: 2, depthWrite: false }), disque = new THREE.RingGeometry(0.5, 3.2, 40);
    for (const sx of [1, -1]) for (const sy of [1, -1]) {
      const bras = new THREE.Group(), r = new THREE.Group(); bras.position.set(sx * 5.4, 0.45, -sy * 4.8); r.position.y = 0.55; bras.add(r); const src = sx * sy > 0 ? P.pale_p : P.pale_m, pales = [];
      for (let k = 0; k < 2; k++) { const piv = new THREE.Group(), b = src.clone(); b.position.set(0, 0, 0); b.rotation.set(0, 0, 0); piv.position.set(k ? -0.33 : 0.33, 0, 0); piv.add(b); piv.userData.base = k ? Math.PI : 0; r.add(piv); pales.push(piv); }
      const d = new THREE.Mesh(disque, flou); d.rotation.x = -Math.PI / 2; r.add(d); this.c.add(bras); this.rotors.push({ bras, r, pales, d, sens: sx * sy });
    }
    const tx = Drone3D.texture(); this.mAile = new THREE.MeshPhysicalMaterial({ map: tx, transparent: true, side: 2, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.15, flatShading: true, alphaTest: 0.02 }); this.mNerv = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.4, side: 2, flatShading: true }); this.mAmbre = mats.Ambre || new THREE.MeshStandardMaterial({ color: 0xc25a10 });
    for (const av of [true, false]) for (const co of [1, -1]) this.ailes.push(this.aile(av, co)); this.regleAiles(1); this.pret = true;
  }
  static texture() {                         // une bande de pli : film clair, cellules solaires, nodus orange
    const W = 1024, Hh = 64, c = document.createElement('canvas'); c.width = W; c.height = Hh; const g = c.getContext('2d'), X = y => y / 14.05 * W;
    g.fillStyle = 'rgba(216,186,128,.62)'; g.fillRect(0, 0, W, Hh); g.strokeStyle = 'rgba(70,38,16,.75)'; g.lineWidth = 1.6; g.beginPath(); for (let x = 0; x < W; x += 15) { g.moveTo(x, 0); g.lineTo(x + 7, Hh * 0.5); g.lineTo(x - 2, Hh); g.moveTo(x + 7, Hh * 0.5); g.lineTo(x + 15, Hh * 0.5 - 5); } g.stroke();
    for (const [y0, l, n] of [[1.0, 1.35, 4], [7.35, 1.02, 5]]) for (let k = 0; k < n; k++) { const a = X(y0 + k * l + 0.05), b = X(y0 + (k + 1) * l - 0.05); g.fillStyle = '#0b1733'; g.fillRect(a, 6, b - a, Hh - 12); g.strokeStyle = 'rgba(150,170,200,.5)'; g.lineWidth = 1; g.beginPath(); for (let i = 1; i < 9; i++) { const x = a + (b - a) * i / 9; g.moveTo(x, 6); g.lineTo(x, Hh - 6); } g.moveTo(a, Hh / 2); g.lineTo(b, Hh / 2); g.stroke(); }
    g.fillStyle = '#c4560d'; g.fillRect(X(6.72), 0, X(7.1) - X(6.72), Hh); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t;
  }
  bords(av, y) {
    const li = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, t = li((y - 5.4) / 4.2), r = 0.45 + 0.55 * li(y / 1.6); let le, te;
    if (av) { le = 1.72 + 1.75 * t; te = 0.06 + 0.05 * t; } else { le = -0.06 - 0.05 * t; te = -1.72 - 3.35 * t; }
    const ax = av ? 0.45 : -0.45, yt = 14.05, dep = av ? 10.6 : 9.2; le = ax + (le - ax) * r; te = ax + (te - ax) * r;
    if (y > dep) { const k = Math.sqrt(Math.max(0, 1 - Math.pow(Math.min(1, (y - dep) / (yt - dep)), 3))), mi = le + (te - le) * (av ? 0.30 : 0.38); le = mi + (le - mi) * k; te = mi + (te - mi) * k; } return [le, te];
  }
  pt(A, y, j, o, k) {                        // point de l'aile, ouverture this.ouv ; j : pli
    const u = this.ouv, av = A.av, [le, te] = A.b[y] || (A.b[y] = this.bords(av, y)), c = le - te, w = c / A.nf, f = 0.11 + 0.875 * u, ax = av ? 0.45 : -0.45, t = j / A.nf;
    const dz = w * Math.sqrt(Math.max(0, 1 - f * f)); let z = (j % 2 ? dz : 0) - dz / 2 + 0.055 * c * 4 * t * (1 - t) * u + (0.085 * y + 0.00105 * y * y) * Math.sqrt(u), xl = (le - c * t - ax) * f, yy = y;
    const s = Math.min(1, u / 0.4), del = Math.PI * (1 - s * s * (3 - 2 * s)); if (y > 6.9) { yy = 6.9 + (y - 6.9) * Math.cos(del); z += (y - 6.9) * Math.sin(del) + 0.26 * (1 - Math.cos(del)); }
    yy *= 1 + (this.kl - 1) * s; xl *= 1 + (this.kc - 1) * s; const a = (1 - u) * Math.PI / 2 + (av ? -4 : 5) * Math.PI / 180 * u, X = ax + xl * Math.cos(a) - yy * Math.sin(a), Y = xl * Math.sin(a) + yy * Math.cos(a) - (av ? 0 : 0.52 * (1 - s)); z += (-0.042 * yy + (av ? 0.06 : 0)) * (1 - s);
    o[k] = X; o[k + 1] = 1.62 + z; o[k + 2] = -A.co * (0.95 + Y);
  }
  aile(av, co) {
    const nf = av ? 6 : 8, ys = [0, 0.5, 1.1, 2, 3.4, 5, 6, 6.89, 6.91, 7.8, 8.8, 9.8, 10.8, 11.7, 12.5, 13.1, 13.6, 13.98], n = ys.length, A = { av, co, nf, ys, b: {} };
    const g = new THREE.BufferGeometry(), uv = [], id = []; A.film = new Float32Array(nf * 2 * n * 3); for (let j = 0; j < nf; j++) for (let i = 0; i < n; i++) uv.push(ys[i] / 14.05, 0, ys[i] / 14.05, 1);
    for (let j = 0; j < nf; j++) for (let i = 0; i < n - 1; i++) { const b = j * n * 2 + i * 2; id.push(b, b + 1, b + 3, b, b + 3, b + 2); }
    g.setAttribute('position', new THREE.BufferAttribute(A.film, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(id); const m = new THREE.Mesh(g, this.mAile); m.castShadow = true; m.frustumCulled = false; m.renderOrder = 1; this.c.add(m); A.gf = g;
    const gn = new THREE.BufferGeometry(), idn = []; A.nerv = new Float32Array((nf + 1) * n * 3 * 3); for (let j = 0; j <= nf; j++) for (let i = 0; i < n - 1; i++) for (let k = 0; k < 3; k++) { const b = (j * n + i) * 3, k2 = (k + 1) % 3; idn.push(b + k, b + k2, b + 3 + k2, b + k, b + 3 + k2, b + 3 + k); }
    gn.setAttribute('position', new THREE.BufferAttribute(A.nerv, 3)); gn.setIndex(idn); const mn = new THREE.Mesh(gn, this.mNerv); mn.frustumCulled = false; this.c.add(mn); A.gn = gn;
    A.pt = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), this.mAmbre); A.pt.scale.set(0.12, 0.1, 0.5); this.c.add(A.pt); return A;
  }
  regleAiles(u) {
    if (Math.abs(u - this.ouv) < 1e-4) return; this.ouv = u; const o = [0, 0, 0];
    for (const A of this.ailes) {
      const n = A.ys.length; let k = 0; for (let j = 0; j < A.nf; j++) for (let i = 0; i < n; i++) { this.pt(A, A.ys[i], j, A.film, k); this.pt(A, A.ys[i], j + 1, A.film, k + 3); k += 6; } k = 0;
      for (let j = 0; j <= A.nf; j++) for (let i = 0; i < n; i++) { this.pt(A, A.ys[i], j, o, 0); const r = (j ? 0.04 : 0.065) * (1 - 0.6 * i / n); A.nerv[k++] = o[0] + r; A.nerv[k++] = o[1] - r * 0.6; A.nerv[k++] = o[2]; A.nerv[k++] = o[0] - r; A.nerv[k++] = o[1] - r * 0.6; A.nerv[k++] = o[2]; A.nerv[k++] = o[0]; A.nerv[k++] = o[1] + r; A.nerv[k++] = o[2]; }
      A.gf.attributes.position.needsUpdate = A.gn.attributes.position.needsUpdate = true; const y = A.av ? 11.85 : 11.35; this.pt(A, y, 0, o, 0); A.pt.position.set(o[0] - 0.12, o[1] + 0.03, o[2]);
    }
  }
  /* recopie l'état du simulateur */
  suit(d, dtr, immediat) {
    if (!this.pret) return; this.g.position.set(d.x, d.z, -d.y); const V3 = THREE.Vector3, planeur = d.etat === 'plane' || d.etat === 'chute' || (d.etat === 'fil' && !(d.T > 0.02)); let av, up;
    if (planeur && d.V > 2) { const i = new V3(d.ix, d.iz, -d.iy), l = new V3(d.nx, d.nz, -d.ny), a = d.al; av = i.clone().multiplyScalar(Math.cos(a)).addScaledVector(l, Math.sin(a)); up = l.multiplyScalar(Math.cos(a)).addScaledVector(i, -Math.sin(a)); }
    else { up = d.etat === 'perche' ? new V3(0, 1, 0) : new V3(d.nx || 0, d.nz || 1, -(d.ny || 0)); av = new V3(Math.sin(d.cap), 0, -Math.cos(d.cap)); }
    up.normalize(); av.addScaledVector(up, -av.dot(up)).normalize(); const dr = new V3().crossVectors(av, up), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(av, up, dr)); this.g.quaternion.slerp(q, immediat ? 1 : 1 - Math.exp(-9 * dtr));
    const tang = Math.asin(Math.max(-1, Math.min(1, new V3(1, 0, 0).applyQuaternion(this.g.quaternion).y))); this.tete.rotation.z += (Math.max(-0.9, Math.min(1.2, -tang - 0.12)) - this.tete.rotation.z) * Math.min(1, 8 * dtr);
    this.regleAiles(d.ouv); const pousse = planeur && d.Pd > 0.8, moulin = planeur && d.Pg > 0.05, tourne = d.T > 0.02 || pousse, cible = tourne || moulin ? 0 : planeur ? 1 : 0; this.inc += ((pousse || moulin ? 1 : 0) - this.inc) * Math.min(1, 4 * dtr); this.pli += (cible - this.pli) * Math.min(1, 7 * dtr); const vit = tourne ? 1 : moulin ? 0.45 : d.etat === 'generatrice' ? 0.6 : 0; this.vh = (this.vh || 0) + (vit - (this.vh || 0)) * Math.min(1, 6 * dtr); this.spin += this.vh * 46 * dtr;
    for (const R of this.rotors) { R.bras.rotation.z = -this.inc * Math.PI / 2; R.r.scale.setScalar(this.kr); let a = this.spin * R.sens; if (this.vh < 0.05 && this.pli > 0.02) { const e = Math.PI / 2 - R.r.rotation.y; a = R.r.rotation.y + Math.atan2(Math.sin(e), Math.cos(e)) * Math.min(1, 8 * dtr); } R.r.rotation.y = a; R.pales.forEach((p, k) => p.rotation.y = p.userData.base + (k ? -1 : 1) * this.pli * (Math.PI / 2 - 0.04)); R.d.material.opacity = 0.22 * this.vh; R.d.visible = this.vh > 0.05; }
    const sol = d.etat === 'perche' || d.etat === 'pose' || (d.agl < 3 && !planeur); this.P.pattes_sorties.visible = sol; this.P.pattes_rentrees.visible = !sol;
  }
}
