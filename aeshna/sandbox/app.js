/* AESHNA sandbox : affichage, commandes, apprentissage. La physique est dans sim.js. */
{
const A = AESHNA, $ = i => document.getElementById(i), lim = A.lim, T = THREE, nb = (x, n = 0) => x.toFixed(n).replace('.', ',').replace('-', '−');
/* ---------- mémoire du drone (dans ce navigateur) ---------- */
let mem = {}; try { mem = JSON.parse(localStorage.getItem('aeshna1') || '{}'); } catch (e) {}
const etatInit = h => { mem = h && h.p ? h : mem; };
const R = Object.assign({ vent: 7, dir: 270, chaud: 3, heure: 12, nuages: 0, aile: 'moyenne' }, mem.r);
const monde = new A.Monde(R); R.graine = 1; monde.r = R;
let pol = Object.assign(A.debutant(), mem.p), carte = new A.Carte(mem.c), resultat = mem.res || null, courbe = mem.courbe || [];
const d = new A.Drone(monde, pol, carte); d.depart = true;
const instant = () => ({ r: { ...R }, p: { ...d.p }, c: { w: [...carte.w].map(v => +v.toFixed(2)), n: [...carte.n].map(v => +v.toFixed(1)) }, res: resultat, courbe });
const garde = () => { try { localStorage.setItem('aeshna1', JSON.stringify(instant())); } catch (e) {} };

/* ---------- scène ---------- */
const ren = new T.WebGLRenderer({ canvas: $('vue'), antialias: true, powerPreference: 'high-performance' }); ren.outputEncoding = T.sRGBEncoding; ren.toneMapping = T.ACESFilmicToneMapping; ren.toneMappingExposure = 0.78; ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap;
const sc = new T.Scene(), cam = new T.PerspectiveCamera(45, 1, 0.08, 6000); sc.fog = new T.Fog(0xbfd0d6, 500, 2600);
const soleil = new T.DirectionalLight(0xffffff, 3); soleil.castShadow = true; soleil.shadow.mapSize.set(1024, 1024); Object.assign(soleil.shadow.camera, { left: -0.45, right: 0.45, top: 0.45, bottom: -0.45, near: 0.5, far: 8 }); soleil.shadow.bias = -0.0006; soleil.shadow.normalBias = 0.002; sc.add(soleil, soleil.target);
const hemi = new T.HemisphereLight(0xcfe4f2, 0x5a5a3a, 0.5); sc.add(hemi);
const cielU = { s: { value: new T.Vector3(0, 1, 0) }, n: { value: 0 }, t: { value: 0 }, h: { value: new T.Color() } };
const cielM = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: cielU, vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 v;uniform vec3 s,h;uniform float n,t;float H(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float N(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(H(i),H(i+vec2(1,0)),f.x),mix(H(i+vec2(0,1)),H(i+vec2(1,1)),f.x),f.y);}float F(vec2 p){return .5*N(p)+.25*N(p*2.1)+.13*N(p*4.3)+.07*N(p*8.7);}
  void main(){vec3 d=normalize(v);float j=clamp(s.y*4.+.35,0.,1.),y=max(d.y,0.);vec3 z=mix(vec3(.012,.02,.05),vec3(.10,.26,.55),j),c=mix(h,z,pow(y,.48));float m=max(dot(d,s),0.);c+=vec3(1.,.72,.42)*(pow(m,14.)*.28+pow(m,900.)*9.)*j*(1.-n*.95);
  if(d.y>.015){vec2 p=d.xz/(d.y+.12)*1.7+t;float q=smoothstep(.60-.42*n,.82-.35*n,F(p));vec3 k=mix(vec3(.05,.06,.08),mix(vec3(.93,.94,.95),vec3(.55,.58,.61),n),j)+vec3(.5,.3,.12)*pow(m,6.)*(1.-n)*j;c=mix(c,k,q*smoothstep(.015,.22,d.y)*(.75+.25*n));}
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
  }` }); cielM.toneMapped = true;
const ciel = new T.Mesh(new T.SphereGeometry(5000, 40, 24), cielM); ciel.frustumCulled = false; ciel.renderOrder = -1; sc.add(ciel);
const pm = new T.PMREMGenerator(ren), scE = new T.Scene(), cielE = new T.Mesh(new T.SphereGeometry(50, 32, 16), cielM); scE.add(cielE); const solE = new T.Mesh(new T.CircleGeometry(50, 24), new T.MeshBasicMaterial({ color: 0x3a4326 })); solE.rotation.x = -Math.PI / 2; solE.position.y = -2; scE.add(solE); let envR = null, envCle = '';

/* relief */
const bruit = (x, y) => Math.sin(x * 0.031 + 1.7 * Math.sin(y * 0.021)) * Math.sin(y * 0.027 + 1.3 * Math.sin(x * 0.017 + 2)), hz = (i) => { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s); };
const champ = (x, y) => { let m = 9; for (const c of A.COLONNES) m = Math.min(m, Math.hypot(x - c[0], y - c[1]) / c[2]); return m; };
function terrain(n, pas, haut, bas) {
  const g = new T.BufferGeometry(), P = new Float32Array(n * n * 3), C = new Float32Array(n * n * 3), I = [], c = new T.Color(), m = (n - 1) / 2;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = (i - m) * pas, y = (j - m) * pas, h = haut(x, y), k = (i * n + j) * 3; P[k] = x; P[k + 1] = h - (bas && Math.max(Math.abs(x), Math.abs(y)) < A.DEMI - 5 ? 25 : 0); P[k + 2] = -y;
    const pe = Math.hypot(haut(x + 6, y) - haut(x - 6, y), haut(x, y + 6) - haut(x, y - 6)) / 12, b = bruit(x, y), q = champ(x, y), al = hz(i * 311 + j);
    if (q < 1.25) c.setRGB(0.42, 0.36, 0.13); else if (h < 1.6) c.setRGB(0.32, 0.27, 0.18); else if (pe > 0.62 + 0.3 * hz(Math.floor(x / 22) * 7 + Math.floor(y / 17) * 3) + 0.12 * b) c.setRGB(0.20 + 0.06 * al, 0.175 + 0.05 * al, 0.13 + 0.04 * al); else if (b > 0.42) c.setRGB(0.26, 0.17, 0.045); else c.setRGB(0.10, 0.155, 0.045);
    c.multiplyScalar(0.8 + 0.35 * al); C[k] = c.r; C[k + 1] = c.g; C[k + 2] = c.b;
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j; I.push(a, a + n, a + 1, a + n, a + n + 1, a + 1); }
  g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const grain = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), im = g.createImageData(256, 256); for (let i = 0; i < 65536; i++) { const v = 165 + 90 * hz(i * 1.37) * (0.6 + 0.4 * hz((i >> 3) + (i >> 11) * 97)); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t; })();
const mSol = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, map: grain, envMapIntensity: 0.3 }), g1 = terrain(A.NG, A.PAS, (x, y) => A.sol(x, y), false), uv = new Float32Array(A.NG * A.NG * 2); for (let i = 0; i < A.NG * A.NG; i++) { uv[i * 2] = g1.attributes.position.array[i * 3] / 9; uv[i * 2 + 1] = g1.attributes.position.array[i * 3 + 2] / 9; } g1.setAttribute('uv', new T.BufferAttribute(uv, 2));
const sol3 = new T.Mesh(g1, mSol); sc.add(sol3); sc.add(new T.Mesh(terrain(61, 150, (x, y) => Math.max(-1, A.relief(x, y)) + 26 * Math.max(0, Math.hypot(x, y) / 1000 - 1.3) * (1 + bruit(x * 0.2, y * 0.2)), true), new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: 0.3 })));
const eau = new T.Mesh(new T.CircleGeometry(360, 48), new T.MeshStandardMaterial({ color: 0x0a2a36, roughness: 0.16, metalness: 0, envMapIntensity: 0.75 })); eau.rotation.x = -Math.PI / 2; eau.position.set(-330, 0.5, 170); sc.add(eau);
/* arbres */
{
  /* réunit des volumes en une seule forme ; le bas est assombri, comme sous un vrai feuillage */
  const joint = L => { let n = 0; for (const c of L) n += c.attributes.position.array.length; const p = new Float32Array(n), q = new Float32Array(n), t = new Float32Array(n); let k = 0; for (const c of L) { p.set(c.attributes.position.array, k); q.set(c.attributes.normal.array, k); k += c.attributes.position.array.length; } for (let i = 0; i < n; i += 3) t[i] = t[i + 1] = t[i + 2] = lim(0.25 + p[i + 1] * 0.85 + 0.25 * (hz(i * 0.77) - 0.5), 0.15, 1.15); const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(q, 3)); g.setAttribute('color', new T.BufferAttribute(t, 3)); return g; };
  const sap = joint([[0.42, 0.42, 0.28], [0.34, 0.4, 0.47], [0.25, 0.36, 0.67], [0.15, 0.3, 0.86]].map(([r, h, y]) => { const c = new T.ConeGeometry(r, h, 7); c.translate(0, y, 0); return c.toNonIndexed(); }));
  const feu = joint([[0, 0.62, 0, 0.36], [0.24, 0.5, 0.1, 0.25], [-0.2, 0.47, 0.17, 0.26], [-0.04, 0.45, -0.24, 0.25]].map(([x, y, z, r]) => { const c = new T.IcosahedronGeometry(r, 1), a = c.attributes.position, q = c.attributes.normal; for (let i = 0; i < a.count; i++) { const X = a.getX(i) / r, Y = a.getY(i) / r, Z = a.getZ(i) / r, f = r * (0.82 + 0.36 * hz(Math.round(X * 40) + Math.round(Y * 40) * 7 + Math.round(Z * 40) * 13 + x * 9)); a.setXYZ(i, x + X * f, y + Y * f, z + Z * f); q.setXYZ(i, X, Y, Z); } return c; }).concat((() => { const c = new T.CylinderGeometry(0.035, 0.05, 0.4, 5); c.translate(0, 0.2, 0); return c.toNonIndexed(); })()));
  const L = [[], []]; let i = 0; const gr = {}; while (L[0].length + L[1].length < 4600 && i < 30000) { i++; const x = (hz(i) - 0.5) * 1960, y = (hz(i + 0.37) - 0.5) * 1960, h = A.sol(x, y, gr), b = bruit(x, y); if (h < 2.2 || champ(x, y) < 1.3 || Math.hypot(gr.gx, gr.gy) > 0.8 || Math.hypot(x - A.MAISON.x, y - A.MAISON.y) < 38) continue; L[b > 0.25 ? 1 : hz(i + 0.7) < 0.8 ? 0 : 1].push([x, y, h, i, b]); }
  const m4 = new T.Matrix4(), c = new T.Color(); [sap, feu].forEach((g, k) => { const M = new T.InstancedMesh(g, new T.MeshStandardMaterial({ roughness: 0.95, vertexColors: true, envMapIntensity: 0.35 }), L[k].length); L[k].forEach(([x, y, h, i, b], n) => { const s = 5 + 6 * hz(i + 0.11); m4.makeRotationY(i).scale(new T.Vector3(s * (k ? 0.95 : 0.62), s, s * (k ? 0.95 : 0.62))).setPosition(x, h - 0.4, -y); M.setMatrixAt(n, m4); const a = hz(i + 0.53); if (k) b > 0.25 ? c.setRGB(0.42 + 0.3 * a, 0.15 + 0.16 * hz(i + 0.9), 0.02) : c.setRGB(0.16, 0.24 + 0.1 * a, 0.04); else c.setRGB(0.045 + 0.03 * a, 0.12 + 0.07 * a, 0.045); M.setColorAt(n, c); }); sc.add(M); });
}
/* perchoir : une dalle et un cairn */
{ const m = new T.MeshStandardMaterial({ color: 0x8b8880, roughness: 0.9, flatShading: true, map: grain }), M = A.MAISON, dl = new T.Mesh(new T.CylinderGeometry(0.75, 0.85, 1.6, 11), m); dl.position.set(M.x, M.z - 0.8, -M.y); dl.receiveShadow = true; sc.add(dl); let y = M.z; [[0.2, 0.13], [0.15, 0.11], [0.11, 0.09], [0.07, 0.07]].forEach(([r, h], i) => { const p = new T.Mesh(new T.DodecahedronGeometry(1, 0), m); p.scale.set(r, h / 2 * 1.2, r * 0.9); p.position.set(M.x - 0.42, y + h / 2, -M.y - 0.38); p.rotation.y = i * 1.9; p.castShadow = p.receiveShadow = true; y += h * 0.92; sc.add(p); }); }
/* trace, air, repère */
const NT = 1400, tr = { p: new Float32Array(NT * 3), c: new Float32Array(NT * 3), n: 0, g: new T.BufferGeometry() }; tr.g.setAttribute('position', new T.BufferAttribute(tr.p, 3)); tr.g.setAttribute('color', new T.BufferAttribute(tr.c, 3)); const trace = new T.Line(tr.g, new T.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, fog: false, toneMapped: false })); trace.frustumCulled = false; sc.add(trace);
const NA = 320, ar = { p: new Float32Array(NA * 6), c: new Float32Array(NA * 6), s: [], g: new T.BufferGeometry() }; ar.g.setAttribute('position', new T.BufferAttribute(ar.p, 3)); ar.g.setAttribute('color', new T.BufferAttribute(ar.c, 3)); const air3 = new T.LineSegments(ar.g, new T.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, fog: false, toneMapped: false })); air3.frustumCulled = false; air3.visible = false; sc.add(air3);
const rep = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(32, 32, 24, 0, 7); g.stroke(); g.fillStyle = '#ff8a45'; g.beginPath(); g.arc(32, 32, 11, 0, 7); g.fill(); const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), depthTest: false, sizeAttenuation: false, fog: false, toneMapped: false })); s.scale.setScalar(0.045); sc.add(s); return s; })();
const D3 = new Drone3D(); sc.add(D3.g);

/* ---------- lumière selon l'heure ---------- */
function lumiere() {
  const so = monde.soleil(d.t), n = R.nuages, j = lim(so.el * 4 + 0.35, 0, 1), bas = lim(1 - so.el / 0.45, 0, 1); cielU.s.value.set(so.x, so.z, -so.y); cielU.n.value = n; cielU.t.value = d.t * 0.00025;
  const h = cielU.h.value.setRGB(0.52 + 0.2 * bas, 0.62 - 0.08 * bas, 0.70 - 0.28 * bas).lerp(new T.Color(0.5, 0.53, 0.56), n * 0.8).multiplyScalar(0.03 + 0.97 * j); sc.fog.color.copy(h); soleil.color.setRGB(1, 0.95 - 0.35 * bas, 0.87 - 0.6 * bas); soleil.intensity = so.direct / 1000 * 2.9; hemi.intensity = 0.05 + 0.22 * j * (1 + n * 0.8); dirS.set(so.x, so.z, -so.y);
  const k = [Math.round(so.el * 25), n, Math.round(so.az * 6)].join(); if (k !== envCle) { envCle = k; const e = pm.fromScene(scE, 0, 0.1, 100); if (envR) envR.dispose(); envR = e; sc.environment = e.texture; }
}
const dirS = new T.Vector3(0, 1, 0);

/* ---------- caméra ---------- */
const VUES = ['Suivre', 'Yeux du drone', 'Carte']; let vue = 0, vueAv = 0, vit = 1, cy = 2.45, cp = 0.24, cd = 0.85, capL = 0, dist = 1200, oy = 0, op = 0.95; const doigts = new Map(); let pince = 0;
const v = $('vue'); v.addEventListener('pointerdown', e => { v.setPointerCapture(e.pointerId); doigts.set(e.pointerId, [e.clientX, e.clientY]); pince = 0; fermeF(); });
v.addEventListener('pointermove', e => { const o = doigts.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; o[0] = e.clientX; o[1] = e.clientY; if (doigts.size === 1) { if (vue === 2) { oy -= dx * 0.006; op = lim(op + dy * 0.005, 0.15, 1.5); } else { cy -= dx * 0.008; cp = lim(cp + dy * 0.006, -0.5, 1.45); } } else { const [a, b] = [...doigts.values()], l = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pince) zoom(pince / l); pince = l; } });
for (const n of ['pointerup', 'pointercancel']) v.addEventListener(n, e => { doigts.delete(e.pointerId); pince = 0; }); v.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
const zoom = f => { if (vue === 2) dist = lim(dist * f, 120, 2600); else cd = lim(cd * f, 0.42, 40); };
const mv = (n, m) => { vue = n; if (!m) vueAv = n; $('cam').textContent = VUES[n] === 'Yeux du drone' ? 'Ses yeux' : VUES[n]; };
function regarde(dtr) {
  const p = D3.g.position; let e = d.cap - capL; e = Math.atan2(Math.sin(e), Math.cos(e)); if (vit <= 5 && d.etat !== 'perche') capL += e * Math.min(1, dtr * 0.9);
  if (vue === 1 && D3.pret) { D3.g.updateMatrixWorld(); const q = new T.Vector3(1.2, -0.2, 0); D3.tete.localToWorld(q); cam.position.copy(q); const a = new T.Vector3(1, -0.05, 0).transformDirection(D3.tete.matrixWorld); cam.up.set(0, 1, 0).lerp(new T.Vector3(0, 1, 0).transformDirection(D3.tete.matrixWorld), 0.7).normalize(); cam.lookAt(q.add(a)); cam.fov = 78; }
  else if (vue === 2) { cam.up.set(0, 1, 0); const L = dist * lim(1.15 / cam.aspect, 1, 1.9), c = new T.Vector3(p.x * 0.55 + 60, 40, p.z * 0.55); cam.position.set(c.x + Math.sin(oy) * Math.cos(op) * L, c.y + Math.sin(op) * L, c.z + Math.cos(oy) * Math.cos(op) * L); cam.lookAt(c); cam.fov = 45; }
  else { cam.up.set(0, 1, 0); const a = -capL + Math.PI / 2 + cy + Math.PI / 2, x = Math.cos(cp) * cd; cam.position.set(p.x + Math.sin(a) * x, p.y + Math.sin(cp) * cd + 0.02, p.z + Math.cos(a) * x); const h = A.sol(cam.position.x, -cam.position.z) + 0.12; const dal = Math.hypot(cam.position.x - A.MAISON.x, cam.position.z + A.MAISON.y) < 0.95 ? A.MAISON.z + 0.05 : h; if (cam.position.y < Math.max(h, dal)) cam.position.y = Math.max(h, dal); cam.lookAt(p.x, p.y + 0.015, p.z); cam.fov = innerWidth < innerHeight ? 52 : 42; }
  cam.near = vue === 2 ? 5 : vue === 1 ? 0.25 : lim(cd * 0.12, 0.05, 2); cam.updateProjectionMatrix(); const loin = cam.position.distanceTo(p); rep.visible = loin > 9; rep.position.copy(p); D3.g.visible = loin < 60; ciel.position.copy(cam.position);
}

/* ---------- tableau de bord ---------- */
const NOMS = { perche: 'Perché', monte: 'Monte aux moteurs', chute: 'Se laisse tomber', plane: 'Plane', generatrice: 'Tombe, hélices en génératrices', retour: 'Rentre', pose: 'Se pose', libre: 'Tu pilotes' }; let net = 0;
function tableau() {
  const E = d.E / A.D.E, n = d.Ps + d.Pg - d.Pd; net += (n - net) * 0.25; let nom = NOMS[d.etat]; if (d.etat === 'plane' && n > 0) nom = d.vzm > 0.1 ? "Monte sans moteur, se recharge" : 'Plane et se recharge'; else if (d.etat === 'plane' && d.vzm > 0.1) nom = "Monte sans moteur"; else if (d.etat === 'perche' && n > 0.05) nom = 'Perché, se recharge'; if (d.vide) nom = 'Batterie vide';
  $('nom').textContent = nom; $('rai').textContent = d.etat === 'perche' && d.Ps < 0.05 ? 'Pas de soleil : il attend le jour.' : d.auto || d.etat === 'perche' ? d.raison : d.etat === 'libre' ? 'Moteurs en marche. Prends de la hauteur, puis laisse-toi tomber.' : d.etat === 'plane' ? 'Moteurs arrêtés. Cherche l’air qui monte.' : d.raison;
  $('bat').firstChild.style.width = 100 * E + '%'; $('bat').firstChild.style.background = E < 0.2 ? '#ff8a45' : '#8fe08a'; $('bat').lastChild.style.left = lim(100 * Math.max(0.12, 1.5 * d.besoin + 0.06), 0, 99) + '%'; $('bat').lastChild.style.display = d.etat === 'perche' ? 'none' : '';
  $('c1').textContent = nb(100 * E) + ' %'; $('c2').textContent = (net > 0 ? '+' : '') + nb(net, 1) + ' W'; $('c2').style.color = net > 0 ? 'var(--plus)' : 'var(--acc)'; $('c3').textContent = nb(Math.max(0, d.z - A.sol(d.x, d.y) - 0.04)) + ' m'; $('c4').textContent = nb(d.etat === 'perche' ? 0 : Math.hypot(d.vx, d.vy, d.vz) * 3.6) + ' km/h';
  const s = d.etat === 'perche' && d.auto && E < 0.9 && !d.depart; $('saute').style.display = s ? '' : 'none'; if ($('fbil').classList.contains('on')) bilan(); if ($('fmet').classList.contains('on') && document.activeElement !== $('batt')) { $('batt').value = Math.round(100 * E); $('batt').previousElementSibling.textContent = Math.round(100 * E) + ' %'; }
}
function bilan() { const b = d.b, L = (a, c) => `<div class="g"><span>${a}</span><b>${c}</b></div>`, u = b.moteurs + b.bord, r = b.soleil + b.chute, m = s => s < 90 ? nb(s) + ' s' : s < 5400 ? nb(s / 60) + ' min' : nb(s / 3600, 1) + ' h';
  $('bil').innerHTML = L('Dépensé par les moteurs', nb(b.moteurs) + ' J') + L("Dépensé par l'ordinateur et la caméra", nb(b.bord) + ' J') + L('Reçu du soleil', '+' + nb(b.soleil) + ' J') + L('Reçu des hélices génératrices', '+' + nb(b.chute) + ' J') + L("Donné par l'air qui monte (hauteur gratuite)", nb(b.air) + ' J') + L('Remboursé, soleil et génératrices', nb(u ? 100 * r / u : 0) + ' %') + L('Temps de vol', m(b.vol)) + L('Moteurs arrêtés', nb(b.vol ? 100 * b.plane / b.vol : 0) + ' % du temps') + L('Distance', nb(b.dist / 1000, 1) + ' km') + L('Hauteur maximale', nb(b.haut) + ' m') + L('Chutes puis ouvertures', b.cycles) + L('Heure', (h => Math.floor(h) + ' h ' + String(Math.floor(h % 1 * 60)).padStart(2, '0'))(monde.soleil(d.t).heure)) + L('Batterie pleine', nb(A.D.E) + ' J'); }
/* petite carte : relief, puis ce qu'il sait de l'air */
const mc = $('mini').firstChild.getContext('2d'), fondC = (() => { const n = 100, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), im = g.createImageData(n, n), o = {}; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const h = A.sol((i + 0.5) * 20 - 1000, 1000 - (j + 0.5) * 20, o), k = (j * n + i) * 4, s = lim(0.55 - o.gx * 0.35 + o.gy * 0.2, 0.25, 1); im.data.set(h < 0.6 ? [22, 74, 92, 255] : [95 * s + h * 0.4, 128 * s + h * 0.4, 84 * s + h * 0.3, 255], k); } g.putImageData(im, 0, 0); return c; })();
function petite() { mc.drawImage(fondC, 0, 0, 200, 200); for (let i = 0; i < A.NC; i++) for (let j = 0; j < A.NC; j++) { const n = carte.n[i * A.NC + j]; if (n < 0.4) continue; const w = carte.w[i * A.NC + j], a = Math.min(0.85, 0.2 + n * 0.12) * Math.min(1, Math.abs(w) / 1.5 + 0.15); mc.fillStyle = w > 0 ? `rgba(255,150,50,${a})` : `rgba(90,150,255,${a})`; mc.fillRect(i * 4, 200 - (j + 1) * 4, 4, 4); }
  const X = x => (x + 1000) / 10, Y = y => (1000 - y) / 10; mc.fillStyle = '#fff'; mc.fillRect(X(A.MAISON.x) - 3, Y(A.MAISON.y) - 3, 6, 6); mc.strokeStyle = '#fff'; mc.lineWidth = 3; mc.fillStyle = '#ff5a10'; mc.beginPath(); mc.arc(X(d.x), Y(d.y), 7, 0, 7); mc.fill(); mc.stroke(); }
/* grande carte : mêmes couleurs, posées sur le relief */
const NG2 = A.NC * A.NC, tuiles = new T.InstancedMesh(new T.PlaneGeometry(A.CEL * 0.92, A.CEL * 0.92).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ transparent: true, opacity: 0.62, depthWrite: false, fog: false, toneMapped: false }), NG2); tuiles.frustumCulled = false; for (let k = 0; k < NG2; k++) tuiles.setColorAt(k, new T.Color(1, 1, 1)); tuiles.count = 0; sc.add(tuiles);
function grande() { const m = new T.Matrix4(), c = new T.Color(); let k = 0; for (let i = 0; i < A.NC; i++) for (let j = 0; j < A.NC; j++) { const q = i * A.NC + j; if (carte.n[q] < 0.4) continue; const w = carte.w[q], x = (i + 0.5) * A.CEL - 1000, y = (j + 0.5) * A.CEL - 1000, s = Math.min(1, 0.35 + Math.abs(w) / 3); m.makeScale(s, 1, s).setPosition(x, A.sol(x, y) + 16, -y); tuiles.setMatrixAt(k, m); w > 0 ? c.setRGB(1, 0.42, 0.06) : c.setRGB(0.2, 0.45, 1); tuiles.setColorAt(k++, c); } tuiles.count = k; tuiles.instanceMatrix.needsUpdate = true; if (tuiles.instanceColor) tuiles.instanceColor.needsUpdate = true; }

/* ---------- commandes ---------- */
const fermeF = () => document.querySelectorAll('.f').forEach(f => f.classList.remove('on')), ouvre = i => { const o = $(i).classList.contains('on'); fermeF(); if (!o) $(i).classList.add('on'); };
document.querySelectorAll('.x').forEach(b => b.onclick = fermeF); $('app').onclick = () => { ouvre('fapp'); apprentissage(); }; $('met').onclick = () => { ouvre('fmet'); reglages(); }; $('etat').onclick = () => { ouvre('fbil'); bilan(); };
function vitesse(n) { vit = n; document.querySelectorAll('#vit button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === n)); if (n >= 20 && vue !== 2) mv(2, true); else if (n > 0 && n < 20 && vue === 2 && vueAv !== 2) mv(vueAv); } document.querySelectorAll('#vit button').forEach(b => b.onclick = () => vitesse(+b.dataset.v));
$('cam').onclick = () => { if (vit >= 20) vitesse(5); mv((vue + 1) % 3); }; $('mini').onclick = () => { if (vue === 2 && vit < 20) mv(0); else mv(2); }; $('air').onclick = () => { air3.visible = !air3.visible; ar.s.length = 0; $('air').setAttribute('aria-pressed', air3.visible); };
function pilote(m) { d.auto = !m; d.angle(); document.body.classList.toggle('man', m); $('pil').textContent = m ? 'Auto' : 'Piloter'; $('pil').setAttribute('aria-pressed', m); Object.assign(d.cmd, { avant: 0, cote: 0, monte: 0, tourne: 0 }); d.rentre = false; if (m) { if (vit > 5) vitesse(1); if (d.etat === 'perche') { d.cmd.monte = 1; d.pas(0.01); d.cmd.monte = 0; d.vz = 2; } else if (d.etat !== 'plane' && d.etat !== 'chute') d.va('libre'); } else if (d.etat === 'libre') { d.choisitCible(); d.va('monte', 'Il reprend les commandes.'); } }
$('pil').onclick = () => pilote(d.auto);
const tomber = (g) => { if (d.vide || d.etat === 'perche') return; if (d.z - A.sol(d.x, d.y) < 30) { d.raison = 'Trop bas : monte à 30 m d’abord.'; $('rai').textContent = d.raison; return; } d.va(g ? 'generatrice' : 'chute', g ? 'Les hélices freinent et rechargent un peu.' : 'Il tombe pour prendre de la vitesse.'); };
$('tombe').onclick = () => tomber(0); $('gene').onclick = () => tomber(1); $('moteur').onclick = () => { if (!d.vide) d.va('libre'); };
$('rentre').onclick = () => { if (!d.auto) pilote(false); if (d.etat !== 'perche') { d.rentre = true; d.raison = 'Tu lui demandes de rentrer.'; } fermeF(); }; $('reset').onclick = () => { if (!d.auto) pilote(false); d.maison(); tr.n = 0; fermeF(); };
$('saute').onclick = () => { let n = 0; while (d.etat === 'perche' && !(d.E > 0.9 * A.D.E && monde.soleil(d.t).el > 0.2) && n++ < 20000) d.pas(5); if (d.loin()) d.rentre = true; lumiere(); };
/* manettes tactiles */
const manette = (el, f) => { const k = el.querySelector('i'); let id = null; const bouge = e => { const r = el.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / 48, y = (r.height / 2 - (e.clientY - r.top)) / 48; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } k.style.transform = `translate(${x * 44}px,${-y * 44}px)`; const z = q => Math.abs(q) < 0.1 ? 0 : q; f(z(x), z(y)); }; el.addEventListener('pointerdown', e => { id = e.pointerId; el.setPointerCapture(id); bouge(e); }); el.addEventListener('pointermove', e => e.pointerId === id && bouge(e)); for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { id = null; k.style.transform = ''; f(0, 0); }); };
manette($('sg'), (x, y) => { d.cmd.tourne = x; d.cmd.monte = y; }); manette($('sd'), (x, y) => { d.cmd.cote = x; d.cmd.avant = y; });
const TO = new Set(), clav = () => { const k = (a, b) => (TO.has(a) ? 1 : 0) - (TO.has(b) ? 1 : 0); Object.assign(d.cmd, { avant: k('ArrowUp', 'ArrowDown'), cote: k('ArrowRight', 'ArrowLeft'), monte: k('KeyW', 'KeyS'), tourne: k('KeyD', 'KeyA') }); };
addEventListener('keydown', e => { if (e.target.matches && e.target.matches('input') || e.repeat) return; if (/^(Arrow|Key[WASD]$)/.test(e.code)) { e.preventDefault(); if (d.auto) pilote(true); TO.add(e.code); clav(); } else if (e.code === 'Space' && !d.auto) { e.preventDefault(); d.etat === 'plane' ? d.va('libre') : tomber(0); } }); addEventListener('keyup', e => { if (TO.delete(e.code)) clav(); });
/* météo */
const VENTS = ['nord', 'nord-est', 'est', 'sud-est', 'sud', 'sud-ouest', 'ouest', 'nord-ouest'], TX = { vent: x => nb(x * 3.6) + ' km/h', dir: x => VENTS[Math.round(x / 45) % 8], chaud: x => x ? nb(x, 1) + ' m/s' : 'aucune', nuages: x => nb(x * 100) + ' %', heure: x => Math.floor(x) + ' h' + (x % 1 ? ' 30' : ''), batt: x => x + ' %' };
function reglages() { for (const k in TX) { const e = $(k); e.value = k === 'batt' ? Math.round(100 * d.E / A.D.E) : k === 'heure' ? Math.round(monde.soleil(d.t).heure * 2) / 2 : R[k]; e.previousElementSibling.textContent = TX[k](+e.value); } document.querySelectorAll('#aile button').forEach(b => b.setAttribute('aria-pressed', b.dataset.a === R.aile)); }
for (const k in TX) $(k).addEventListener('input', () => { const x = +$(k).value; $(k).previousElementSibling.textContent = TX[k](x); if (k === 'batt') { d.E = A.D.E * x / 100; return; } if (k === 'heure') R.heure = x - d.t / 3600; else { if ((k === 'vent' || k === 'dir') && R[k] !== x) carte.oublie(0.75); R[k] = x; } monde._st = -1; monde._sdt = -99; lumiere(); });
for (const k in TX) $(k).addEventListener('change', garde); document.querySelectorAll('#aile button').forEach(b => b.onclick = () => { R.aile = b.dataset.a; d.choisitAile(); reglages(); garde(); });

/* ---------- apprentissage ---------- */
let W = null;
function apprentissage() {
  const c = $('cour'), g = c.getContext('2d'), w = c.width = c.clientWidth * 2, h = c.height = 300; g.clearRect(0, 0, w, h); g.font = '26px "Red Hat Text",sans-serif'; g.fillStyle = '#a9c6bf';
  if (!courbe.length) g.fillText('Sa courbe de progrès apparaîtra ici.', 8, h / 2); else { const mx = Math.max(10, ...courbe) + 0.5, mn = Math.min(-1, ...courbe) - 0.5, Y = v => 20 + (mx - v) / (mx - mn) * (h - 60), X = i => 90 + i * (w - 130) / 7; g.strokeStyle = 'rgba(200,230,222,.3)'; g.lineWidth = 2; for (const q of [0, 5, 10]) if (q < mx) { g.beginPath(); g.moveTo(80, Y(q)); g.lineTo(w - 10, Y(q)); g.stroke(); g.fillText(q + ' W', 6, Y(q) + 9); } g.strokeStyle = g.fillStyle = '#ff8a45'; g.lineWidth = 6; g.lineJoin = 'round'; g.beginPath(); courbe.forEach((v, i) => i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v))); g.stroke(); courbe.forEach((v, i) => { g.beginPath(); g.arc(X(i), Y(v), 9, 0, 7); g.fill(); }); g.fillStyle = '#a9c6bf'; g.fillText('Énergie dépensée par vol, groupe après groupe. Sous 0, il se recharge.', 8, h - 6, w - 16); }
  const q = resultat, m = x => x >= 59 ? '60 min et +' : nb(x) + ' min'; $('cmp').innerHTML = q ? `<div>Débutant<b>${m(q.avant.mn)}</b>avant de rentrer, à ${nb(q.avant.w, 1)}\u00a0W</div><div>Entraîné<b>${m(q.apres.mn)}</b>avant de rentrer, ${q.apres.w < 0 ? 'en gagnant ' + nb(-q.apres.w, 1) : 'à ' + nb(q.apres.w, 1)}\u00a0W</div><p style="grid-column:1/-1;margin:0">Mesuré sur 3 vols qu'il n'avait jamais faits, départ à 75 % de batterie, arrêt à 60 min.</p>` : '';
  const de = A.debutant(); $('regl').innerHTML = A.REGL.map(([k, a, b, , n, u]) => `<div class="g"><span>${n}</span><b>${nb(d.p[k], 1)} ${u}</b><em><i style="left:${98 * (de[k] - a) / (b - a)}%"></i><i style="left:${98 * (d.p[k] - a) / (b - a)}%"></i></em></div>`).join('') + `<div class="g"><span>Cases d'air déjà visitées</span><b>${carte.vues()} sur ${A.NC * A.NC}</b></div>`;
}
$('train').onclick = () => {
  if (W) return; courbe = []; const b = $('train'); b.disabled = true; b.textContent = 'Vol 0 sur 96…'; apprentissage();
  const fin = () => { W && W.terminate && W.terminate(); W = null; b.disabled = false; b.textContent = 'Entraîner encore : 96 vols'; };
  const recoit = ({ data: e }) => { if (e.termine) { carte.w.set(e.carte.w); carte.n.set(e.carte.n); Object.assign(d.p, e.pol); d.angle(); resultat = { avant: e.avant, apres: e.apres }; fin(); garde(); grande(); d.raison = 'Entraînement fini : il vole avec ce qu’il a appris.'; } else if (e.fin) courbe.push(e.moy); else { b.textContent = `Vol ${e.vols} sur ${e.total}…`; return; } if ($('fapp').classList.contains('on')) apprentissage(); };
  const q = { regl: { ...R, heure: lim(monde.soleil(d.t).heure, 9, 15) }, pol: { ...d.p }, carte: { w: [...carte.w], n: [...carte.n] }, graine: 100 + (Math.random() * 800 | 0) };
  const ici = () => { if (W && W.ici) return; W && W.terminate && W.terminate(); W = { ici: true }; courbe = []; const g = apprendTout(q), pas = () => { const e = g.next().value; if (e && (e.vols || e.termine)) recoit({ data: e }); if (e && !e.termine) setTimeout(pas, 8); }; pas(); };      // secours : dans la page, un vol à la fois
  try { W = new Worker('worker.js'); W.onerror = ici; W.onmessage = recoit; W.postMessage(q); } catch (e) { ici(); }
};
$('oubli').onclick = () => { if (W) return; carte.w.fill(0); carte.n.fill(0); Object.assign(d.p, A.debutant()); d.angle(); resultat = null; courbe = []; $('train').textContent = 'Entraîner : 96 vols'; garde(); grande(); apprentissage(); };

/* ---------- boucle ---------- */
function taille() { const p = Math.min(devicePixelRatio || 1, 2); ren.setPixelRatio(p * qual); ren.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); } let qual = 1; addEventListener('resize', taille); taille();
function souffle(dtr) {                      // brins d'air : orange si ça monte, bleu si ça descend
  const R_ = vue === 2 ? 420 : lim(cd * 14, 14, 80), o = {}, L = vue === 2 ? 5 : 0.35 * lim(cd, 0.6, 6); while (ar.s.length < NA) ar.s.push({ v: 0 });
  ar.s.forEach((s, i) => { s.v -= dtr; if (s.v <= 0) { const a = Math.random() * 6.283, r = R_ * Math.sqrt(Math.random()); s.x = d.x + Math.cos(a) * r; s.y = d.y + Math.sin(a) * r; s.z = Math.max(A.sol(s.x, s.y) + 1, d.z + (Math.random() - 0.5) * R_ * (vue === 2 ? 0.25 : 1)); s.v = 1 + Math.random() * 2; } monde.air(s.x, s.y, s.z, d.t, o); const f = vue === 2 ? 6 : 1; s.x += o.x * dtr * f * 0.5; s.y += o.y * dtr * f * 0.5; s.z += o.z * dtr * f * 0.5; const k = i * 6; ar.p[k] = s.x; ar.p[k + 1] = s.z; ar.p[k + 2] = -s.y; ar.p[k + 3] = s.x + o.x * L * 0.35; ar.p[k + 4] = s.z + o.z * L; ar.p[k + 5] = -(s.y + o.y * L * 0.35); const q = lim(o.z / 3, -1, 1), r = q > 0 ? 0.85 + 0.15 * q : 0.85 + q * 0.65, v = q > 0 ? 0.9 - 0.5 * q : 0.9 + q * 0.35, b = q > 0 ? 0.9 - 0.8 * q : 1; for (const z of [0, 3]) { const m = z ? 1 : 0.35; ar.c[k + z] = r * m; ar.c[k + z + 1] = v * m; ar.c[k + z + 2] = b * m; } });
  ar.g.attributes.position.needsUpdate = ar.g.attributes.color.needsUpdate = true;
}
let av = performance.now(), tt = 0, tl = 0, tg = 0, tc = 0, ips = 60;
function trait() { const n = d.Ps + d.Pg - d.Pd, c = d.etat === 'plane' ? (n > 0 ? [0.55, 1, 0.45] : [0.2, 0.9, 0.85]) : [1, 0.42, 0.1]; if (tr.n >= NT) { tr.p.copyWithin(0, 300); tr.c.copyWithin(0, 300); tr.n = NT - 100; } const k = tr.n * 3; tr.p[k] = d.x; tr.p[k + 1] = d.z; tr.p[k + 2] = -d.y; tr.c.set(c, k); tr.n++; tr.g.setDrawRange(0, tr.n); tr.g.attributes.position.needsUpdate = tr.g.attributes.color.needsUpdate = true; }
function image(t) {
  requestAnimationFrame(image); const dtr = lim((t - av) / 1000, 0, 0.1); av = t; if (dtr) ips += (1 / dtr - ips) * 0.03; if (ips < 24 && qual > 0.55 && t > 4000) { qual *= 0.85; ips = 40; taille(); }
  if (vit) { const dt = vit <= 5 ? 0.01 : vit <= 20 ? 0.02 : 0.03; let r = dtr * vit + (image.r || 0); while (r >= dt) { d.pas(dt); r -= dt; tc += dt; if (tc > 0.25) { tc = 0; if (d.etat !== 'perche') trait(); } } image.r = r; }
  D3.suit(d, vit ? dtr * Math.min(vit, 5) : 0); trace.visible = vue !== 1; tuiles.visible = vue === 2; if (vit) lumiere(); soleil.target.position.copy(D3.g.position); soleil.position.copy(D3.g.position).addScaledVector(dirS, 3);
  regarde(dtr); if (air3.visible) souffle(vit ? dtr : 0); ren.render(sc, cam); if (t - tt > 120) { tt = t; tableau(); } if (t - tl > 600) { tl = t; petite(); if (vue === 2) grande(); } if (t - tg > 10000) { tg = t; garde(); }
}
function part(h) {
  etatInit(h); if (h && h.p) { Object.assign(d.p, h.p); Object.assign(R, h.r); carte.w.set(h.c.w); carte.n.set(h.c.n); resultat = h.res; courbe = h.courbe || []; d.choisitAile(); if (h.E) d.E = h.E; }
  d.angle(); if (R.vent <= 9) d.depart = true; mv(0); vitesse(1); capL = d.cap; lumiere(); if (resultat) $('train').textContent = 'Entraîner encore : 96 vols'; else d.raison = "C'est un débutant. Touche Apprendre pour l'entraîner.";
  D3.charge('drone.glb').then(() => { D3.suit(d, 0, true); $('charge').remove(); requestAnimationFrame(image); }, () => { $('cht').textContent = "Le drone 3D ne s'est pas chargé. Recharge la page."; });
}
window.claude?.hot?.snapshot?.(() => ({ ...instant(), E: d.E })); window.AE = { d, monde, carte, R, cam, D3, vitesse, mv, pilote, get vue() { return vue; }, zoom(x) { cd = x; }, tourne(a, b) { cy = a; cp = b; }, get ips() { return ips; } };
window.claude?.hot?.ready ? window.claude.hot.ready(part) : part(window.claude?.hot?.data ?? {});
}
