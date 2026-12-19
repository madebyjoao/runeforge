// Runeforge 3D: the wall, the ballista, the valley and the skeletons. Reads the run; never changes it.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as SU from 'three/examples/jsm/utils/SkeletonUtils.js';
import { ENEMIES, PATH, SPECIAL, PARTS, YARD, YARD_RULES, LEVELS, WORK, ROM } from './data.js';
import { HOME_POS, CROPS, ANIMALS, DECOR, VISITORS, FISH, ripe, canGive, ITEMS, HOUSES, SHOPS, VILLAGE, townLevel, nextHouse, canHouse } from './home.js';
import { front, ballistaPos } from './game.js';

export async function loadModels(url, onProgress) {
  const res = await fetch(url); const total = +res.headers.get('content-length') || 3.9e6; const rd = res.body?.getReader?.();
  let txt = '';
  if (rd) { const dec = new TextDecoder(); let got = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; got += value.length; txt += dec.decode(value, { stream: true }); onProgress(Math.min(.8, got / total * .8)); } }
  else txt = await res.text();
  const d = JSON.parse(txt.slice(txt.indexOf('{'))), out = {}, ks = Object.keys(d), L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); let n = 0;
  for (const k of ks) { const bin = Uint8Array.from(atob(d[k]), c => c.charCodeAt(0)); out[k] = await L.parseAsync(bin.buffer, ''); onProgress(.8 + .2 * (++n / ks.length)); }
  return out;
}
function canvasTex(w, h, draw, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); } return t; }
function srand(s) { return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
function fit(o, h, precise) { const g = new THREE.Group(); g.add(o); o.updateMatrixWorld(true); let b = new THREE.Box3().setFromObject(o, !!precise); const sz = b.getSize(new THREE.Vector3()); o.scale.multiplyScalar(h / sz.y); o.updateMatrixWorld(true); b = new THREE.Box3().setFromObject(o, !!precise); const c = b.getCenter(new THREE.Vector3()); o.position.x -= c.x; o.position.z -= c.z; o.position.y -= b.min.y; return g; }
function shadows(o, cast = true, recv = true) { o.traverse(m => { if (m.isMesh) { m.castShadow = cast; m.receiveShadow = recv; } }); return o; }

export function makeWorld(cv, host, fxEl, G, opt) {
  const homeRef = opt.home || (() => null);
  const low = opt.q === 'low';
  const R = new THREE.WebGLRenderer({ canvas: cv, antialias: !low, powerPreference: 'high-performance' });
  cv.addEventListener('webglcontextlost', (e) => e.preventDefault()); R.setPixelRatio(Math.min(devicePixelRatio, low ? 1.25 : 2)); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.shadowMap.enabled = true; R.shadowMap.type = low ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  const S = new THREE.Scene(); S.fog = new THREE.Fog(0xcfd9dc, 45, 150);
  const cam = new THREE.PerspectiveCamera(50, 1, .1, 600);
  const skyU = { top: { value: new THREE.Color(.28, .52, .82) }, hor: { value: new THREE.Color(.93, .88, .78) }, sunc: { value: new THREE.Color(1, .85, .6) } };
  S.add(new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 vp;void main(){vp=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 top;uniform vec3 hor;uniform vec3 sunc;varying vec3 vp;void main(){float h=max(vp.y,0.);vec3 c=mix(hor,top,pow(h,.55));vec3 sd=normalize(vec3(-.5,.35,-.8));float s=max(dot(normalize(vp),sd),0.);c+=sunc*pow(s,40.)*.6+sunc*pow(s,600.)*2.;gl_FragColor=vec4(c,1.);}' })));
  const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x4d5a2c, 1.15); S.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.6); sun.position.set(-18, 30, -22); sun.castShadow = true; const sm = low ? 1024 : 2048; sun.shadow.mapSize.set(sm, sm);
  Object.assign(sun.shadow.camera, { left: -28, right: 28, top: 30, bottom: -30, near: 1, far: 120 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; S.add(sun); S.add(sun.target); sun.target.position.set(0, 0, -14);

  // ground, path, hills
  const grassT = canvasTex(512, 512, (x, w, h) => { x.fillStyle = '#5f8f38'; x.fillRect(0, 0, w, h); const r = srand(7); for (let i = 0; i < 14000; i++) { const v = r(); x.fillStyle = v < .33 ? '#6f9e40' : v < .66 ? '#527f30' : '#7aa94a'; x.fillRect(r() * w, r() * h, 2 + r() * 3, 1 + r() * 3); } for (let i = 0; i < 60; i++) { x.fillStyle = 'rgba(40,70,20,.12)'; x.beginPath(); x.arc(r() * w, r() * h, 20 + r() * 50, 0, 7); x.fill(); } }, 70);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.MeshStandardMaterial({ map: grassT, roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; S.add(ground);
  const dirtT = canvasTex(256, 1024, (x, w, h) => { const r = srand(3); const gr = x.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(150,118,76,0)'); gr.addColorStop(.18, 'rgba(150,118,76,1)'); gr.addColorStop(.82, 'rgba(150,118,76,1)'); gr.addColorStop(1, 'rgba(150,118,76,0)'); x.fillStyle = gr; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 5000; i++) { x.fillStyle = r() < .5 ? 'rgba(110,84,52,.5)' : 'rgba(186,156,110,.5)'; x.fillRect(w * .15 + r() * w * .7, r() * h, 2 + r() * 4, 2 + r() * 4); } for (let i = 0; i < 140; i++) { x.fillStyle = 'rgba(120,120,115,.8)'; x.beginPath(); x.ellipse(w * .2 + r() * w * .6, r() * h, 2 + r() * 4, 2 + r() * 3, 0, 0, 7); x.fill(); } });
  dirtT.wrapT = THREE.RepeatWrapping; dirtT.repeat.set(1, 4);
  const path = new THREE.Mesh(new THREE.PlaneGeometry(9, 90), new THREE.MeshStandardMaterial({ map: dirtT, transparent: true, roughness: 1, depthWrite: false })); path.rotation.x = -Math.PI / 2; path.position.set(0, .02, -44); path.receiveShadow = true; S.add(path);
  const hillM = new THREE.MeshStandardMaterial({ color: 0x4f7a3a, roughness: 1, flatShading: true });
  [[-90, -170, 70, 22], [-10, -200, 90, 30], [80, -175, 75, 26], [150, -120, 60, 18], [-150, -110, 60, 20]].forEach(([x, z, r, h]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 8), hillM); m.scale.y = h / r; m.position.set(x, 0, z); S.add(m); });
  const mtM = new THREE.MeshStandardMaterial({ color: 0x7d8ea2, roughness: 1, flatShading: true });
  [[-60, -280, 70, 80], [30, -300, 90, 110], [120, -270, 70, 70]].forEach(([x, z, r, h]) => { const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), mtM); m.position.set(x, h / 2 - 6, z); S.add(m); });
  const rr = srand(42), prop = (k, h) => shadows(fit(SU.clone(G[k].scene), h)); const scatG = { green: new THREE.Group() }; S.add(scatG.green); const S0 = S; { const S = scatG.green;
  for (let i = 0; i < (low ? 40 : 70); i++) { const side = rr() < .5 ? -1 : 1; const t = prop(['Tree1', 'Tree2', 'Tree3'][i % 3], 5 + rr() * 3.5); t.position.set(side * (8 + rr() * 38), 0, -6 - rr() * 80); t.rotation.y = rr() * 6; S.add(t); }
  for (let i = 0; i < 26; i++) { const side = rr() < .5 ? -1 : 1; const t = prop(['RockA', 'RockB', 'RockC'][i % 3], .5 + rr() * 1.4); t.position.set(side * (5.2 + rr() * 14), 0, -4 - rr() * 60); t.rotation.y = rr() * 6; S.add(t); }
  for (let i = 0; i < (low ? 30 : 60); i++) { const side = rr() < .5 ? -1 : 1; const t = prop(i % 4 ? 'Grass' : 'Flowers', .45 + rr() * .3); t.position.set(side * (4.8 + rr() * 16), 0, -3 - rr() * 55); t.rotation.y = rr() * 6; shadows(t, false, true); S.add(t); }
  for (let i = 0; i < 14; i++) { const side = rr() < .5 ? -1 : 1; const t = prop('Bush', 1 + rr() * .6); t.position.set(side * (6 + rr() * 12), 0, -5 - rr() * 40); S.add(t); } }

  // the wall
  const wallG = new THREE.Group(); S.add(wallG);
  const w0 = fit(G.Wall.scene.clone(), 3.2); const ws = new THREE.Box3().setFromObject(w0).getSize(new THREE.Vector3());
  const wallRot = ws.z > ws.x ? Math.PI / 2 : 0, segW = Math.max(ws.x, ws.z) * .98, WH = ws.y;
  for (let i = -6; i <= 6; i++) { const w = fit((i === 0 ? G.Gate : G.Wall).scene.clone(), 3.2); w.rotation.y = wallRot; w.position.set(i * segW, 0, 0); shadows(w); wallG.add(w); }
  for (const sx of [-1, 1]) { const t = shadows(fit(G.Tower.scene.clone(), 7.5)); t.position.set(sx * (segW * 2.5), 0, .6); wallG.add(t); }
  const stoneT = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#8d8678'; x.fillRect(0, 0, w, h); const r = srand(9); for (let y = 0; y < 8; y++) for (let i = 0; i < 5; i++) { const ox = (y % 2) * 26; x.fillStyle = `hsl(35,${6 + r() * 6}%,${46 + r() * 12}%)`; x.fillRect(i * 52 + ox - 26 + 2, y * 32 + 2, 48, 28); } });
  const stoneM = new THREE.MeshStandardMaterial({ map: stoneT, roughness: .95 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(segW * 1.8, .3, 2.9), stoneM); deck.position.set(0, WH - .15, 1.65); shadows(deck); wallG.add(deck);
  const deckBack = new THREE.Mesh(new THREE.BoxGeometry(segW * 1.8, WH, .4), stoneM); deckBack.position.set(0, WH / 2, 3.05); shadows(deckBack); wallG.add(deckBack);
  for (let x = -segW * 6; x <= segW * 6; x += 1.25) { const m = new THREE.Mesh(new THREE.BoxGeometry(.75, .75, .55), stoneM); m.position.set(x, WH + .37, -.05); shadows(m); wallG.add(m); }
  const lip = new THREE.Mesh(new THREE.BoxGeometry(segW * 13, .18, .75), stoneM); lip.position.set(0, WH - .02, -.05); shadows(lip); wallG.add(lip);
  const banT = canvasTex(64, 128, (x, w, h) => { x.fillStyle = '#2c4f86'; x.fillRect(0, 0, w, h); x.fillStyle = '#e8c271'; x.fillRect(0, 0, w, 8); x.beginPath(); x.moveTo(32, 36); x.lineTo(46, 60); x.lineTo(32, 84); x.lineTo(18, 60); x.fill(); x.clearRect(0, h - 22, w, 22); x.fillStyle = '#2c4f86'; x.beginPath(); x.moveTo(0, h - 22); x.lineTo(32, h); x.lineTo(w, h - 22); x.fill(); });
  const banners = [];
  for (const sx of [-1, 1]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(1, 2, 1, 6), new THREE.MeshStandardMaterial({ map: banT, transparent: true, side: THREE.DoubleSide, roughness: .9 })); b.position.set(sx * segW * .75, WH - 1.1, -.36); b.rotation.y = Math.PI; wallG.add(b); banners.push(b); }

  // the ballista, built in code; parts on the grid show on it
  const woodT = canvasTex(128, 256, (x, w, h) => { x.fillStyle = '#8c5a30'; x.fillRect(0, 0, w, h); const r = srand(5); for (let i = 0; i < 60; i++) { x.strokeStyle = r() < .5 ? 'rgba(70,40,18,.35)' : 'rgba(190,140,90,.25)'; x.lineWidth = 1 + r() * 2; x.beginPath(); const sx = r() * w; x.moveTo(sx, 0); x.bezierCurveTo(sx + r() * 8 - 4, h * .3, sx + r() * 8 - 4, h * .7, sx + r() * 6 - 3, h); x.stroke(); } });
  const wood = new THREE.MeshStandardMaterial({ map: woodT, roughness: .75 }), woodD = new THREE.MeshStandardMaterial({ map: woodT, color: 0x8a6a55, roughness: .8 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x5c6068, metalness: .85, roughness: .38 }), brass = new THREE.MeshStandardMaterial({ color: 0xc9a24e, metalness: .9, roughness: .3 });
  const rope = new THREE.MeshStandardMaterial({ color: 0xe3d6b0, roughness: .9 });
  const bal = new THREE.Group(); bal.position.set(0, WH, 1.3); S.add(bal);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(.85, 1, .4, 16), woodD); base.position.y = .2; bal.add(base);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.9, .06, 8, 24), iron); ring.rotation.x = Math.PI / 2; ring.position.y = .38; bal.add(ring);
  const yaw = new THREE.Group(); yaw.position.y = .4; bal.add(yaw);
  const post = new THREE.Mesh(new THREE.BoxGeometry(.45, .7, .45), wood); post.position.y = .35; yaw.add(post);
  const cradle = new THREE.Group(); cradle.position.y = .78; cradle.rotation.x = .08; yaw.add(cradle);
  const kick = new THREE.Group(); cradle.add(kick);
  const stock = new THREE.Mesh(new THREE.BoxGeometry(.32, .22, 2.6), wood); stock.position.z = -.2; kick.add(stock);
  for (const z of [-1.2, -.4, .5]) { const band = new THREE.Mesh(new THREE.BoxGeometry(.36, .26, .1), iron); band.position.z = z; kick.add(band); }
  const groove = new THREE.Mesh(new THREE.BoxGeometry(.08, .02, 2.4), new THREE.MeshStandardMaterial({ color: 0x2b1a0e })); groove.position.set(0, .115, -.2); kick.add(groove);
  const head = new THREE.Mesh(new THREE.BoxGeometry(.5, .3, .3), woodD); head.position.z = -1.35; kick.add(head);
  let limbs = [], limbS = 1, strReady = false; const limbG = new THREE.Group(); limbG.position.z = -1.35; kick.add(limbG);
  const strGeo = new THREE.CylinderGeometry(.018, .018, 1, 5), strA = new THREE.Mesh(strGeo, rope), strB = new THREE.Mesh(strGeo, rope); kick.add(strA, strB);
  function buildLimbs(s, heavy) {
    limbs.forEach(l => { limbG.remove(l); l.geometry.dispose(); }); limbs = []; limbS = s;
    for (const sx of [-1, 1]) {
      const c = new THREE.CatmullRomCurve3([new THREE.Vector3(sx * .22, 0, 0), new THREE.Vector3(sx * .8 * s, 0, -.2), new THREE.Vector3(sx * 1.35 * s, 0, .1), new THREE.Vector3(sx * 1.6 * s, 0, .5)]);
      const m = new THREE.Mesh(new THREE.TubeGeometry(c, 24, .07 + .012 * s + (heavy ? .03 : 0), 8), heavy ? woodD : wood); m.castShadow = true; limbG.add(m); limbs.push(m);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(.09, 10, 8), brass); tip.position.set(sx * 1.6 * s, 0, .5); limbG.add(tip); limbs.push(tip);
      if (heavy) { const b = new THREE.Mesh(new THREE.TorusGeometry(.11, .03, 6, 12), iron); b.position.set(sx * .8 * s, 0, -.2); b.rotation.y = Math.PI / 2; limbG.add(b); limbs.push(b); }
    }
    if (strReady) setString(pullV);
  }
  const tipL = new THREE.Vector3(), tipR = new THREE.Vector3(), nock = new THREE.Vector3();
  function seg(m, a, b) { m.position.copy(a).add(b).multiplyScalar(.5); m.scale.set(1, a.distanceTo(b), 1); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); }
  // pull 0 = just fired, 1 = fully drawn: the limbs bend back and the string comes to the nock
  function setString(pull) {
    limbG.scale.set(1 - .07 * pull, 1, 1 + .35 * pull);
    tipL.set(-1.6 * limbS * limbG.scale.x, 0, -1.35 + .5 * limbG.scale.z); tipR.set(-tipL.x, 0, tipL.z); nock.set(0, .12, -.6 + .95 * pull);
    seg(strA, tipL, nock); seg(strB, nock, tipR); loaded.position.z = -1.33 + .95 * pull;
  }
  buildLimbs(1);
  const boltGeo = [new THREE.CylinderGeometry(.035, .035, 1.5, 6), new THREE.ConeGeometry(.08, .28, 8), new THREE.BoxGeometry(.16, .01, .22)];
  const mkBolt = (big) => { const g = new THREE.Group(); const sh = new THREE.Mesh(boltGeo[0], wood); sh.rotation.x = Math.PI / 2; g.add(sh); const hd = new THREE.Mesh(boltGeo[1], big ? runeM : iron); hd.rotation.x = -Math.PI / 2; hd.position.z = -.88; g.add(hd);
    for (const a of [0, Math.PI / 2]) { const f = new THREE.Mesh(boltGeo[2], rope); f.rotation.z = a; f.position.z = .65; g.add(f); } if (big) g.scale.setScalar(1.8); return g; };
  const runeM = new THREE.MeshStandardMaterial({ color: 0x6fa3d8, emissive: 0x3d7fd0, emissiveIntensity: 1.5, roughness: .3 });
  const loaded = mkBolt(); loaded.position.set(0, .17, -.45); kick.add(loaded); var pullV = 1; strReady = true; setString(1);
  const winch = new THREE.Group(); winch.position.set(0, 0, 1.05); kick.add(winch); const wc = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, .75, 12), woodD); wc.rotation.z = Math.PI / 2; winch.add(wc);
  for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(.04, .5, .04), iron); sp.position.x = sx * .4; sp.rotation.x = i * Math.PI / 4; winch.add(sp); }
  const gearM = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, .06, 12), brass); gearM.rotation.z = Math.PI / 2; gearM.position.set(.42, 0, 1.05); kick.add(gearM);
  const scope = new THREE.Group(); const st = new THREE.Mesh(new THREE.CylinderGeometry(.07, .09, .6, 12), brass); st.rotation.x = Math.PI / 2; scope.add(st); const lens = new THREE.Mesh(new THREE.CircleGeometry(.08, 16), new THREE.MeshStandardMaterial({ color: 0x9ed1ef, emissive: 0x2a6a90, emissiveIntensity: .8, metalness: .3, roughness: .1 })); lens.position.z = -.31; lens.rotation.y = Math.PI; scope.add(lens); scope.position.set(.3, .25, .1); kick.add(scope);
  const rune = new THREE.Mesh(new THREE.OctahedronGeometry(.13), runeM); rune.position.set(0, .3, -1.35); kick.add(rune); const runeL = new THREE.PointLight(0x6fb0ff, 0, 4); rune.add(runeL);
  const coil = new THREE.Mesh(new THREE.TorusGeometry(.2, .035, 6, 16), new THREE.MeshStandardMaterial({ color: 0x9aa8ff, emissive: 0x5060ff, emissiveIntensity: 1.2 })); coil.position.set(0, 0, .1); kick.add(coil);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(.45, .7), new THREE.MeshStandardMaterial({ map: banT, side: THREE.DoubleSide })); flag.position.set(-.45, 1.1, .9); yaw.add(flag); const pole = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, 1.6), iron); pole.position.set(-.22, .8, .9); yaw.add(pole);
  const rack = new THREE.Group(); rack.position.set(-.55, -.05, .3); kick.add(rack);
  const tipM = new THREE.Object3D(); tipM.position.set(0, .17, -1.4); kick.add(tipM);
  shadows(bal);
  const glowT = canvasTex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.4, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
  const flashRing = new THREE.Mesh(new THREE.RingGeometry(.6, 1.1, 40), new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); flashRing.rotation.x = -Math.PI / 2; flashRing.position.y = .45; bal.add(flashRing);
  // aim ring for the Runeshot
  const aimRing = new THREE.Mesh(new THREE.RingGeometry(SPECIAL.radius - .25, SPECIAL.radius, 48), new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: .85, depthWrite: false })); aimRing.rotation.x = -Math.PI / 2; aimRing.position.y = .06; aimRing.visible = false; S.add(aimRing);
  const aimDot = new THREE.Mesh(new THREE.CircleGeometry(.35, 20), aimRing.material); aimDot.rotation.x = -Math.PI / 2; aimRing.add(aimDot); aimDot.rotation.x = 0;

  function applyParts(r) {
    const sum = (t) => r.grid.filter(p => p.t === t).reduce((a, p) => a + p.l, 0);
    buildLimbs(1 + Math.min(.5, (sum('limbs') + sum('great') * 2) * .05), sum('great') > 0); shadows(kick);
    scope.visible = sum('scope') > 0; const rl = sum('rune'); rune.visible = rl > 0; runeM.emissiveIntensity = 1 + rl * .5; runeL.intensity = rl * 2.5;
    coil.visible = sum('coil') > 0; gearM.visible = sum('gears') > 0; flag.visible = pole.visible = sum('banner') > 0;
    rack.clear(); for (let b = 1; b < r.stats.bolts; b++) { const m = mkBolt(); m.scale.setScalar(.7); m.position.set(0, b * .09 - .1, 0); rack.add(m); }
  }


  /* ================= region looks ================= */
  const LOOKS = {
    green:   { top: [.28, .52, .82], hor: [.93, .88, .78], sun: [1, .85, .6], fog: 0xcfd9dc, hemi: [0xcfe3ff, 0x4d5a2c, 1.15], sunI: 2.6, sunC: 0xfff0d8, grass: ['#5f8f38', '#6f9e40', '#527f30', '#7aa94a'], path: 0xffffff, hill: 0x4f7a3a, mt: 0x7d8ea2 },
    marsh:   { top: [.32, .42, .4], hor: [.72, .78, .66], sun: [.8, .9, .6], fog: 0x9aa892, hemi: [0xb8c8b0, 0x3a4228, 1], sunI: 1.7, sunC: 0xe8f0d0, grass: ['#4a5a30', '#56663a', '#3e4a28', '#5e6a40'], path: 0x8a8a70, hill: 0x3c4a2c, mt: 0x5a6a62 },
    frost:   { top: [.42, .6, .86], hor: [.9, .94, .98], sun: [.9, .95, 1], fog: 0xdfe8f0, hemi: [0xeaf2ff, 0x8a9ab0, 1.25], sunI: 2.4, sunC: 0xf4f8ff, grass: ['#e6edf4', '#d6e0ea', '#f4f8fb', '#c8d4e0'], path: 0xb8c4d0, hill: 0xd8e2ec, mt: 0xb8c8dc },
    ember:   { top: [.42, .22, .2], hor: [.98, .62, .38], sun: [1, .55, .3], fog: 0xd89a70, hemi: [0xffc8a0, 0x5a2a18, 1.05], sunI: 2.4, sunC: 0xffb070, grass: ['#8a5a36', '#9a6a40', '#704428', '#a8764a'], path: 0xc88a60, hill: 0x7a4a2a, mt: 0x6a3a2a },
    citadel: { top: [.06, .07, .14], hor: [.24, .22, .34], sun: [.6, .5, .9], fog: 0x2e2c3e, hemi: [0x6a6a9a, 0x1a1820, .8], sunI: 1.1, sunC: 0xb0a8ff, grass: ['#34343c', '#2a2a32', '#3e3e48', '#262630'], path: 0x6a6070, hill: 0x24242c, mt: 0x34324a },
  };
  const grassC = grassT.image, gx = grassC.getContext('2d');
  function paintGrass(cols) { gx.fillStyle = cols[0]; gx.fillRect(0, 0, 512, 512); const r = srand(7); for (let i = 0; i < 14000; i++) { const v = r(); gx.fillStyle = v < .33 ? cols[1] : v < .66 ? cols[2] : cols[3]; gx.fillRect(r() * 512, r() * 512, 2 + r() * 3, 1 + r() * 3); } for (let i = 0; i < 60; i++) { gx.fillStyle = 'rgba(20,20,20,.1)'; gx.beginPath(); gx.arc(r() * 512, r() * 512, 20 + r() * 50, 0, 7); gx.fill(); } grassT.needsUpdate = true; }
  function scatterFor(look) {
    if (scatG[look]) return scatG[look]; const g = new THREE.Group(); scatG[look] = g; S.add(g); const r = srand(look.length * 97);
    const P = (k, h, x, z, snow) => { const t = prop(k, h); if (snow) t.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.color.lerp(new THREE.Color(1, 1, 1), snow); } }); t.position.set(x, 0, z); t.rotation.y = r() * 6; g.add(t); };
    const side = () => r() < .5 ? -1 : 1, n = low ? .6 : 1;
    if (look === 'frost') { for (let i = 0; i < 60 * n; i++) P(['Tree1', 'Tree2', 'Tree3'][i % 3], 5 + r() * 3.5, side() * (8 + r() * 38), -6 - r() * 80, .65); for (let i = 0; i < 26; i++) P(['RockA', 'RockC'][i % 2], .5 + r() * 1.4, side() * (5.2 + r() * 14), -4 - r() * 60, .55); }
    else if (look === 'ember') { for (let i = 0; i < 40 * n; i++) P(['Cactus1', 'Cactus2', 'Stump'][i % 3], 1.2 + r() * 1.8, side() * (6 + r() * 30), -6 - r() * 75); for (let i = 0; i < 40; i++) P(['RockA', 'RockB', 'RockC'][i % 3], .6 + r() * 2, side() * (5.2 + r() * 20), -4 - r() * 70); }
    else { for (let i = 0; i < 55 * n; i++) P(['Dead1', 'Dead2'][i % 2], 4 + r() * 3.5, side() * (8 + r() * 36), -6 - r() * 80); for (let i = 0; i < 30; i++) P(['RockB', 'RockA', 'Stump'][i % 3], .6 + r() * 1.4, side() * (5.2 + r() * 16), -4 - r() * 60); if (look === 'marsh') for (let i = 0; i < 16; i++) P('Bush', .8 + r() * .5, side() * (6 + r() * 12), -5 - r() * 40); }
    return g;
  }
  let lookNow = 'green';
  function setLook(look) {
    const L = LOOKS[look] || LOOKS.green; lookNow = look in LOOKS ? look : 'green';
    skyU.top.value.setRGB(...L.top); skyU.hor.value.setRGB(...L.hor); skyU.sunc.value.setRGB(...L.sun); S.fog.color.setHex(L.fog);
    hemi.color.setHex(L.hemi[0]); hemi.groundColor.setHex(L.hemi[1]); hemi.intensity = L.hemi[2]; sun.intensity = L.sunI; sun.color.setHex(L.sunC);
    paintGrass(L.grass); path.material.color.setHex(L.path); hillM.color.setHex(L.hill); mtM.color.setHex(L.mt);
    for (const [k, g] of Object.entries(scatG)) g.visible = false; scatterFor(lookNow).visible = true;
  }
  // frames change the look of the ballista a little
  const frameBits = new THREE.Group(); kick.add(frameBits);
  function setFrame(id) {
    frameBits.clear(); kick.scale.set(1, 1, 1);
    if (id === 'repeater') { kick.scale.set(.85, .85, .9); const box = new THREE.Mesh(new THREE.BoxGeometry(.5, .45, .7), woodD); box.position.set(0, .4, .2); frameBits.add(box); for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.52, .05, .72), iron); b.position.set(0, .22 + i * .13, .2); frameBits.add(b); } }
    else if (id === 'siege') { kick.scale.set(1.25, 1.2, 1.2); for (const sx of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .12, 14), iron); w.rotation.z = Math.PI / 2; w.position.set(sx * .45, -.2, .8); frameBits.add(w); } }
    else if (id === 'rune') { for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.OctahedronGeometry(.12), runeM); c.position.set((i - 1) * .25, .32, .6); frameBits.add(c); } const ringR = new THREE.Mesh(new THREE.TorusGeometry(.3, .04, 6, 18), runeM); ringR.position.set(0, .1, -.9); frameBits.add(ringR); }
    shadows(frameBits);
  }
  /* particles */
  const parts = [], pool = [];
  function puff(pos, vel, life, s0, s1, c0, c1, add = true) {
    let sp = pool.pop(); if (!sp) { sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, transparent: true, depthWrite: false })); S.add(sp); }
    if (parts.length > (low ? 140 : 320)) { pool.push(sp); return; }
    sp.material.blending = add ? THREE.AdditiveBlending : THREE.NormalBlending; sp.visible = true; sp.position.copy(pos); parts.push({ sp, vel: vel.clone(), t: 0, life, s0, s1, c0: new THREE.Color(c0), c1: new THREE.Color(c1), add });
  }
  function stepParts(dt) { for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.t += dt; const k = p.t / p.life; if (k >= 1) { p.sp.visible = false; pool.push(p.sp); parts.splice(i, 1); continue; }
    p.sp.position.addScaledVector(p.vel, dt); p.vel.multiplyScalar(1 - dt * 1.5); const s = p.s0 + (p.s1 - p.s0) * k; p.sp.scale.set(s, s, s); p.sp.material.color.copy(p.c0).lerp(p.c1, k); p.sp.material.opacity = (p.add ? 1 : .55) * (1 - k) * (k < .1 ? k * 10 : 1); } }
  const V = (x, y, z) => new THREE.Vector3(x, y, z), rnd = (a) => (Math.random() - .5) * a;
  const dust = (p, n = 5, c = 0xcfc8bb) => { for (let i = 0; i < n; i++) puff(p.clone().add(V(rnd(.6), .3 + Math.random() * .6, rnd(.6))), V(rnd(2), 1 + Math.random(), rnd(2)), .9, .5, 1.5, c, 0x8a857c, false); };

  /* enemies */
  const clipsM = [...G.MoveM.animations, ...G.GenM.animations], clipsL = [...G.MoveL.animations, ...G.GenL.animations];
  const clip = (rig, n, model) => rig === 'Q' ? G[model].animations.find(a => a.name.endsWith('|' + n)) : (rig === 'L' ? clipsL : clipsM).find(a => a.name === n);
  const mobs = new Map();
  function addMob(f) {
    const E = ENEMIES[f.type], o = SU.clone(G[E.model].scene), g = shadows(fit(o, E.h, E.rig === 'Q'), true, false);
    o.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.frustumCulled = false; } });
    if (E.big) o.traverse(m => { if (m.isMesh && m.material.color) m.material.color.multiplyScalar(.75).add(new THREE.Color(.12, .04, .02)); });
    if (E.tint) o.traverse(m => { if (m.isMesh && m.material.color) m.material.color.multiplyScalar(.55).add(new THREE.Color(...E.tint)); });
    if (f.type === 'wolf') o.traverse(m => { if (m.isMesh && m.material.color) m.material.color.multiplyScalar(.6); });
    g.position.set(f.x, 0, f.z); S.add(g);
    const mx = new THREE.AnimationMixer(o); const walk = mx.clipAction(clip(E.rig, E.walk, E.model)); walk.play(); walk.time = Math.random();
    const mats = []; o.traverse(m => { if (m.isMesh) mats.push(m.material); });
    const hb = document.createElement('div'); hb.className = 'hb' + (E.big || E.boss ? ' big' : '') + (E.ar ? ' ar' : ''); hb.innerHTML = '<i></i>'; fxEl.appendChild(hb);
    const mob = { g, o, mx, walk, mats, hb, E, state: 'walk', flash: 0 }; mobs.set(f.id, mob); return mob;
  }
  function removeMob(id) { const m = mobs.get(id); if (!m) return; S.remove(m.g); m.hb.remove(); mobs.delete(id); m.mx.stopAllAction(); m.mx.uncacheRoot(m.o); m.o.traverse(o => { if (o.isSkinnedMesh) o.skeleton.dispose(); }); m.mats.forEach(mt => mt.dispose()); }
  function clearMobs() { for (const id of [...mobs.keys()]) removeMob(id); for (const b of boltMeshes.values()) S.remove(b); boltMeshes.clear(); stuck.forEach(s => S.remove(s.m)); stuck.length = 0; if (blastMesh) { S.remove(blastMesh); blastMesh = null; } }

  /* bolts */
  const boltMeshes = new Map(), stuck = []; let blastMesh = null, blastFrom = null;
  const tip = new THREE.Vector3();

  /* numbers */
  const nums = [];
  function num(pos, txt, kind) { const e = document.createElement('div'); e.className = 'dn ' + (kind || ''); e.textContent = txt; fxEl.appendChild(e); nums.push({ e, pos: pos.clone().add(V(rnd(.6), 0, 0)), t: 0 }); if (nums.length > 40) { const o = nums.shift(); o.e.remove(); } }
  const tmp = new THREE.Vector3();
  function screen(p) { tmp.copy(p).project(cam); return [(tmp.x * .5 + .5) * host.clientWidth, (-tmp.y * .5 + .5) * host.clientHeight, tmp.z]; }

  let shake = 0, flashT = 0, view = 'home', t = 0, aiming = false, smokeT = 0;
  function onEvent(e, r) {
    if (e.e === 'shot') { kick.position.z = .28; tipM.getWorldPosition(tip); puff(tip, V(0, .6, -1), .5, .3, .9, 0xe8e0d0, 0xb8b0a0, false); for (const b of e.bolts) { const m = mkBolt(); m.userData.from = tip.clone(); S.add(m); boltMeshes.set(b.id, m); } }
    else if (e.e === 'hit') {
      const m = mobs.get(e.id); if (!m) return; m.flash = .12; const p = m.g.position.clone(); p.y = m.E.h * .55;
      for (let q = 0; q < (e.crit ? 10 : 5); q++) puff(p, V(rnd(4), Math.random() * 3, rnd(4)), .35, .25, .08, 0xfff2c0, 0xffa040);
      if (e.kind === 'burn') { num(m.g.position.clone().add(V(0, m.E.h * .8, 0)), Math.round(e.dmg), 'burn'); return; }
      num(m.g.position.clone().add(V(0, m.E.h + .3, 0)), Math.round(e.dmg) + (e.crit ? '!' : ''), e.crit ? 'crit' : e.kind === 'boom' ? 'boom' : m.E.ar && !r?.stats?.pierce ? 'arm' : '');
    }
    else if (e.e === 'miss') { const p = V(e.x, .1, e.z); dust(p, 4, 0xb59a72); if (!e.late) num(V(e.x, 1.2, e.z), 'miss', 'miss'); }
    else if (e.e === 'kill') { const m = mobs.get(e.id); if (!m) return; if (e.gold >= 1) num(m.g.position.clone().add(V(0, m.E.h + .9, 0)), '+' + e.gold + ' gold', 'gold'); m.state = 'dead'; m.dead = 0; m.walk.stop(); const d = m.mx.clipAction(clip(m.E.rig, m.E.rig === 'Q' ? 'Death' : 'Death_A', m.E.model)); d.setLoop(THREE.LoopOnce); d.clampWhenFinished = true; d.reset().play(); m.hb.style.display = 'none'; }
    else if (e.e === 'reach') { const m = mobs.get(e.id); if (!m) return; m.state = 'bash'; m.walk.fadeOut(.2); const a = m.mx.clipAction(clip(m.E.rig, m.E.rig === 'L' ? 'Idle_B' : m.E.rig === 'Q' ? 'Attack' : 'Throw', m.E.model)); a.reset().fadeIn(.2).play(); }
    else if (e.e === 'special') { tipM.getWorldPosition(tip); blastMesh = mkBolt(true); blastFrom = tip.clone(); S.add(blastMesh); kick.position.z = .45; shake = .15; }
    else if (e.e === 'boom') {
      const p = V(e.x, .3, e.z); shake = .6; if (blastMesh) { S.remove(blastMesh); blastMesh = null; }
      for (let q = 0; q < 40; q++) { const a = Math.random() * 6.3, s = Math.random() * 7; puff(p.clone().add(V(0, Math.random(), 0)), V(Math.cos(a) * s, 2 + Math.random() * 5, Math.sin(a) * s), .7 + Math.random() * .4, .8, 2.6, 0xbfe0ff, 0x3a6cff); }
      for (let q = 0; q < 14; q++) dust(p, 1, 0x9a8a70);
      boomRing.position.set(e.x, .08, e.z); boomRing.userData.t = 0; boomRing.visible = true;
    }
    else if (e.e === 'heal') { const m = mobs.get(e.id); if (!m) return; num(m.g.position.clone().add(V(0, m.E.h + .2, 0)), '+' + Math.round(e.amt), 'heal'); for (let q = 0; q < 4; q++) puff(m.g.position.clone().add(V(rnd(.6), m.E.h * Math.random(), rnd(.6))), V(0, 1.4, 0), .7, .3, .1, 0xffffff, 0xb8ffcf); }
    else if (e.e === 'healcast') { const m = mobs.get(e.id); if (!m) return; for (let q = 0; q < 14; q++) { const a = q / 14 * 6.28; puff(m.g.position.clone().add(V(Math.cos(a) * 1.5, .3, Math.sin(a) * 1.5)), V(Math.cos(a) * 2, 1, Math.sin(a) * 2), .6, .4, .2, 0xeaffea, 0x9adfaa); } }
    else if (e.e === 'summon') { const m = mobs.get(e.id); if (!m) return; shake = .25; for (let q = 0; q < 24; q++) puff(m.g.position.clone().add(V(rnd(3), .3, -1 + rnd(1.5))), V(rnd(1), 1.5 + Math.random() * 2, rnd(1)), .9, .6, 1.6, 0x9a6adf, 0x2a1440, false); }
    else if (e.e === 'merge' || e.e === 'place') flashT = e.e === 'merge' ? 1 : .5;
  }
  const boomRing = new THREE.Mesh(new THREE.RingGeometry(.8, 1.2, 48), new THREE.MeshBasicMaterial({ color: 0xbfe0ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); boomRing.rotation.x = -Math.PI / 2; boomRing.visible = false; S.add(boomRing);

  const yawTo = (from, to) => Math.atan2(-(to.x - from.x), -(to.z - from.z));
  function sync(r, dt, draw = true) {
    t += dt;
    // enemies
    if (r) {
      const seen = new Set();
      for (const f of r.foes) {
        seen.add(f.id); let m = mobs.get(f.id); if (!m) m = addMob(f);
        m.g.position.x = f.x; m.g.position.z = f.z;
        if (m.state === 'dead') { m.dead += dt; if (m.dead > 1.1) m.g.position.y = -(m.dead - 1.1) * 1.3; }
        else { const hp = f.hp / f.max; if (hp < 1 || m.E.big || m.E.boss) { const [sx, sy, sz] = screen(m.g.position.clone().setY(m.E.h + .15)); m.hb.style.display = sz < 1 ? 'block' : 'none'; m.hb.style.transform = `translate(${sx}px,${sy}px) translate(-50%,-100%)`; m.hb.firstChild.style.width = Math.max(0, hp * 100) + '%'; } else m.hb.style.display = 'none'; }
        const slowed = f.slowT > 0 && m.state !== 'dead';
        m.mx.update(dt * (m.state === 'walk' ? f.sp / m.E.sp * (slowed ? 1 - f.slow : 1) : 1));
        if (f.bt > 0 && m.state !== 'dead' && Math.random() < dt * 14) puff(m.g.position.clone().add(V(rnd(.5), m.E.h * (.3 + Math.random() * .5), rnd(.5))), V(rnd(.3), 1.4, rnd(.3)), .5, .35, .8, 0xffd27a, 0xff4a10);
        const fk = m.flash > 0 ? Math.max(0, (m.flash -= dt) / .12) : 0;
        if (fk > 0 || m.tint !== slowed) { m.tint = fk > 0 ? null : slowed; for (const mt of m.mats) mt.emissive?.setRGB(fk * .8 + (slowed ? .05 : 0), fk * .7 + (slowed ? .22 : 0), fk * .5 + (slowed ? .4 : 0)); }
      }
      for (const id of [...mobs.keys()]) if (!seen.has(id)) removeMob(id);
      // bolts in flight
      const live = new Set();
      for (const b of r.bolts) {
        live.add(b.id); const m = boltMeshes.get(b.id); if (!m) continue; const k = Math.min(1, b.t / b.fl), to = V(b.tx, b.miss ? .2 : 1, b.tz);
        const p = m.userData.from.clone().lerp(to, k); p.y += Math.sin(k * Math.PI) * .5; m.position.copy(p);
        const dir = to.clone().sub(m.userData.from).normalize(); m.lookAt(p.clone().sub(dir));
        m.userData.miss = b.miss;
      }
      for (const [id, m] of boltMeshes) if (!live.has(id)) { boltMeshes.delete(id); if (m.userData.miss) { m.position.y = .25; m.rotateX(.25); stuck.push({ m, t: 0 }); } else S.remove(m); }
      for (let i = stuck.length - 1; i >= 0; i--) { stuck[i].t += dt; if (stuck[i].t > 3) { S.remove(stuck[i].m); stuck.splice(i, 1); } }
      if (blastMesh && r.blast) { const B = r.blast, k = Math.min(1, B.t / B.fl), to = V(B.x, .3, B.z); const p = blastFrom.clone().lerp(to, k); p.y += Math.sin(k * Math.PI) * 2.2; const dir = p.clone().sub(blastMesh.position); blastMesh.position.copy(p); if (dir.lengthSq() > 1e-6) blastMesh.lookAt(p.clone().sub(dir)); puff(p, V(rnd(.5), rnd(.5), rnd(.5)), .45, .5, .1, 0xbfe0ff, 0x4060ff); }
      // aim the ballista
      const tg = r.phase === 'fight' ? front(r, 1)[0] : null;
      const want = tg ? yawTo(bal.position, V(tg.x, 0, tg.z)) : 0; yaw.rotation.y += (want - yaw.rotation.y) * Math.min(1, dt * 8);
      const wantP = r.phase === 'fight' ? Math.max(0, Math.min(1, 1 - r.cool * r.stats.rate * 1.15)) : 1; pullV += (wantP - pullV) * Math.min(1, dt * (wantP < pullV ? 40 : 10)); setString(pullV);
      winch.rotation.x = pullV * 4; loaded.visible = pullV > .25;
      // the wall burns as it takes damage
      const wk = r.wall / r.wallMax; smokeT -= dt;
      if (wk < .7 && smokeT <= 0) { smokeT = wk < .35 ? .08 : .22; const x = (Math.random() - .5) * 14, p = V(x, WH + .4, -.2);
        puff(p, V(rnd(.4), 1.2 + Math.random(), rnd(.4)), 1.8, .8, 2.6, 0x6a645c, 0x3a3834, false); if (wk < .35) puff(p.clone().setY(WH + .3), V(rnd(.6), 1.5, rnd(.6)), .6, .5, 1.2, 0xffc060, 0xff3a08); }
    }
    kick.position.z += (0 - kick.position.z) * Math.min(1, dt * 7);
    stepParts(dt);
    for (let i = nums.length - 1; i >= 0; i--) { const n = nums[i]; n.t += dt; if (n.t > .9) { n.e.remove(); nums.splice(i, 1); continue; } const p = n.pos.clone(); p.y += n.t * 1.4; const [sx, sy] = screen(p); n.e.style.transform = `translate(${sx}px,${sy}px) translate(-50%,-50%) scale(${n.t < .12 ? .6 + n.t * 3.3 : 1})`; n.e.style.opacity = n.t > .6 ? (.9 - n.t) / .3 : 1; }
    if (flashT > 0) { flashT -= dt; flashRing.material.opacity = Math.max(0, flashT); flashRing.scale.setScalar(1 + (1 - Math.max(0, flashT)) * 3); }
    if (boomRing.visible) { boomRing.userData.t += dt; const k = boomRing.userData.t / .6; boomRing.scale.setScalar(1 + k * SPECIAL.radius * 1.4); boomRing.material.opacity = 1 - k; if (k >= 1) boomRing.visible = false; }
    banners.forEach((b, i) => { const pa = b.geometry.attributes.position; for (let j = 0; j < pa.count; j++) { const y = pa.getY(j); pa.setZ(j, Math.sin(t * 2.4 + y * 2 + i) * .06 * (1 - y)); } pa.needsUpdate = true; });
    aimRing.material.opacity = .55 + Math.sin(t * 8) * .3;
    if (r && view === 'yard') { syncYard(r, dt); syncHome(homeRef(), r, dt, smith.position.z > YARD.bounds.fenceZ - 3); }
    placeCam(); if (shake > 0) { shake = Math.max(0, shake - dt * 1.6); cam.position.x += rnd(shake * .5); cam.position.y += rnd(shake * .4); }
    if (draw) R.render(S, cam);
  }
  const camRun = { p: V(1.7, WH + 3.6, 6.6), l: V(-.2, 1.2, -16) };
  const camP = new THREE.Vector3(), camL = new THREE.Vector3(), tP = new THREE.Vector3(), tL = new THREE.Vector3(); let camSnap = true, lastCamT = 0;
  function placeCam() {
    const portrait = host.clientWidth / host.clientHeight < 1;
    if (view === 'home') { const a = Math.sin(t * .08) * .5; tP.set(Math.sin(a) * 15, 10 + (portrait ? 3 : 0), 16 + Math.cos(a) * 3); tL.set(0, 2.5, -12); }
    else if (view === 'yard') { const p = smith.position, w = host.clientWidth / host.clientHeight; const k = w < .9 ? 1.25 : w < 1.3 ? 1.1 : 1; tP.set(p.x * .7, 13.5 * k, p.z + 10.5 * k); tL.set(p.x * .7, 0, p.z - .4); }
    else { tP.copy(camRun.p); if (portrait) { tP.y += .6; tP.z += .8; tP.x *= .45; } tL.copy(camRun.l); }
    const dt = Math.min(.1, t - lastCamT); lastCamT = t; const k = camSnap ? 1 : 1 - Math.exp(-dt * (view === 'yard' ? 7 : 3.2)); camSnap = false;
    camP.lerp(tP, k); camL.lerp(tL, k); cam.position.copy(camP); cam.lookAt(camL);
  }
  function resize() { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; R.setSize(w, h, false); cam.aspect = w / h; cam.fov = w / h < .9 ? 62 : w / h < 1.3 ? 54 : 46; cam.updateProjectionMatrix(); }
  new ResizeObserver(resize).observe(host); resize();
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(V(0, 1, 0), 0), hitP = new THREE.Vector3();
  function pick(cx, cy) { const rc = host.getBoundingClientRect(); ray.setFromCamera({ x: (cx - rc.left) / rc.width * 2 - 1, y: -(cy - rc.top) / rc.height * 2 + 1 }, cam); if (!ray.ray.intersectPlane(plane, hitP)) return null; return { x: Math.max(-PATH.half - 1, Math.min(PATH.half + 1, hitP.x)), z: Math.max(PATH.range, Math.min(PATH.wallZ, hitP.z)) }; }
  function setAim(on, p) { aiming = on; aimRing.visible = on && !!p; if (p) aimRing.position.set(p.x, .06, p.z); }

  /* ================= the castle yard ================= */
  const yardG = new THREE.Group(); S.add(yardG);
  const sandT = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#b89a6c'; x.fillRect(0, 0, w, h); const r = srand(11); for (let i = 0; i < 3000; i++) { x.fillStyle = r() < .5 ? 'rgba(140,110,70,.45)' : 'rgba(214,190,150,.45)'; x.fillRect(r() * w, r() * h, 2 + r() * 3, 2 + r() * 3); } }, 6);
  const B = YARD.bounds, court = new THREE.Mesh(new THREE.PlaneGeometry(B.x1 - B.x0 + 1.2, B.fenceZ - B.z0 + 1.2), new THREE.MeshStandardMaterial({ map: sandT, roughness: 1 }));
  court.rotation.x = -Math.PI / 2; court.position.set((B.x0 + B.x1) / 2, .025, (B.z0 + B.fenceZ) / 2 + .2); court.receiveShadow = true; yardG.add(court);
  // fence on three sides
  const f0 = fit(G.Fence.scene.clone(), 1.1), fs = new THREE.Box3().setFromObject(f0).getSize(new THREE.Vector3()), fRot = fs.z > fs.x ? Math.PI / 2 : 0, fLen = Math.max(fs.x, fs.z) * .97;
  const fence = (x, z, rot) => { const f = shadows(fit(G.Fence.scene.clone(), 1.1)); f.rotation.y = fRot + rot; f.position.set(x, 0, z); yardG.add(f); };
  for (let z = B.z0 - .2 + fLen / 2; z < B.z1 + 1.2; z += fLen) { fence(B.x0 - .6, z, Math.PI / 2); fence(B.x1 + .6, z, Math.PI / 2); }
  for (const fz of [B.fenceZ, B.villageZ, B.z1 + 1.4]) for (let x = B.x0 - .6 + fLen / 2; x < B.x1 + .6; x += fLen) if (Math.abs(x) > B.gate + .3) fence(x, fz, 0);
  // a sandy path through the Homestead
  const pathH = new THREE.Mesh(new THREE.PlaneGeometry(2.6, B.z1 - B.fenceZ + 2), new THREE.MeshStandardMaterial({ map: sandT, roughness: 1 })); pathH.rotation.x = -Math.PI / 2; pathH.position.set(0, .022, (B.fenceZ + B.z1) / 2 + .6); pathH.receiveShadow = true; yardG.add(pathH);
  // stairs up to the ballista
  const stairs = new THREE.Group(); for (let i = 0; i < 7; i++) { const st = new THREE.Mesh(new THREE.BoxGeometry(1.6, .46, .5), stoneM); st.position.set(0, .23 + i * .46, -i * .42); st.scale.y = 1; st.position.y = (i + .5) * .46; st.scale.set(1, 1, 1); stairs.add(st); const fill = new THREE.Mesh(new THREE.BoxGeometry(1.6, (i + 1) * .46, .42), stoneM); fill.position.set(0, (i + 1) * .23, -i * .42); stairs.add(fill); }
  stairs.position.set(YARD.ladder.at[0], 0, 6.0); shadows(stairs); yardG.add(stairs);
  // stations
  const H = { Chest: 1.1, Market: 3.3, Mine: 3.4, Tent: 2.4, Smithy: 3.8, Mason: 3.8, Archery: 3.2, Church: 5.2, Tavern: 4.2 };
  const station = {}, solids = [], boxes = [];
  for (const [id, S0] of Object.entries(YARD)) {
    if (id === 'bounds' || !S0.model) continue;
    const g = shadows(fit(SU.clone(G[S0.model].scene), H[S0.model] || 3)); const sz = new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3());
    g.position.set(S0.at[0], 0, S0.at[1]); g.rotation.y = Math.atan2(S0.pad[0] - S0.at[0], S0.pad[1] - S0.at[1]); yardG.add(g);
    g.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.transparent = true; } });
    station[id] = g; solids.push({ x: S0.at[0], z: S0.at[1], r: Math.max(.6, Math.min(sz.x, sz.z) * .45), id });
  }
  solids.push({ x: stairs.position.x, z: 4.6, r: .9, id: 'stairs' }, { x: stairs.position.x, z: 5.5, r: .8, id: 'stairs2' });
  const yprop = (k, h, x, z, ry = 0) => { const o = shadows(fit(SU.clone(G[k].scene), h)); o.position.set(x, 0, z); o.rotation.y = ry; yardG.add(o); return o; };
  yprop('Barrow', .9, 6.4, 7.2, 2.2); yprop('Barrel', .9, -9.2, 11.4); yprop('Barrel', .8, -9.4, 12.2, 1); yprop('Sack', .7, -9.3, 6.5); yprop('Rack', 1.3, -9.4, 16.2, Math.PI / 2);
  yprop('Arrows', .7, -5.8, 20.6); yprop('Flag', 2.6, -9.6, 4.8); yprop('Flag', 2.6, 9.6, 4.8); yprop('Crate', .7, 4.2, 4.6, .3); yprop('Crate', .55, 4.6, 5.2, 1.1); const well = yprop('Well', 2.2, 0, 14.6); solids.push({ x: 0, z: 14.6, r: .9, id: 'well' });
  // the ore pile at the mine and the parts table at the forge
  const ingotGeo = new THREE.BoxGeometry(.42, .15, .22), ingotM = new THREE.MeshStandardMaterial({ color: 0x6d7682, metalness: .7, roughness: .45 }), ingotHot = new THREE.MeshStandardMaterial({ color: 0x8a6a4a, emissive: 0xff6a20, emissiveIntensity: .9 });
  const pile = new THREE.Group(); pile.position.set(YARD.mine.pad[0] + 1.3, 0, YARD.mine.pad[1] + .6); yardG.add(pile);
  const pileM = []; for (let i = 0; i < YARD_RULES.oreMax; i++) { const m = new THREE.Mesh(ingotGeo, ingotM); const lay = Math.floor(i / 6), k = i % 6; m.position.set((k % 3 - 1) * .46 + (lay % 2) * .1, .08 + lay * .16, (Math.floor(k / 3) - .5) * .26); m.rotation.y = lay % 2 ? .2 : -.1; m.castShadow = true; m.visible = false; pile.add(m); pileM.push(m); }
  const table = new THREE.Group(); table.position.set(YARD.forge.pad[0] - .9, 0, YARD.forge.pad[1] + 1.4); yardG.add(table);
  const tTop = new THREE.Mesh(new THREE.BoxGeometry(1.8, .1, .9), wood); tTop.position.y = .8; table.add(tTop); for (const sx of [-.8, .8]) for (const sz of [-.35, .35]) { const l = new THREE.Mesh(new THREE.BoxGeometry(.1, .8, .1), woodD); l.position.set(sx, .4, sz); table.add(l); } shadows(table);
  const crateTpl = fit(SU.clone(G.Crate.scene), .42); shadows(crateTpl);
  const tableM = []; for (let i = 0; i < YARD_RULES.table; i++) { const c = crateTpl.clone(); c.position.set(-.6 + i * .4, .85, 0); c.visible = false; table.add(c); tableM.push(c); }
  const forgeL = new THREE.PointLight(0xff8a3a, 0, 6); forgeL.position.set(YARD.forge.at[0] + 1, 1.4, YARD.forge.at[1] + 1); yardG.add(forgeL);
  // pads
  const padT = canvasTex(128, 128, (x, w, h) => { x.fillStyle = 'rgba(30,26,22,.78)'; x.beginPath(); x.roundRect(6, 6, w - 12, h - 12, 22); x.fill(); x.strokeStyle = 'rgba(255,240,200,.85)'; x.lineWidth = 6; x.setLineDash([16, 12]); x.beginPath(); x.roundRect(10, 10, w - 20, h - 20, 18); x.stroke(); });
  const pads = {};
  for (const [id, S0] of Object.entries(YARD)) {
    if (id === 'bounds') continue;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), new THREE.MeshBasicMaterial({ map: padT, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(S0.pad[0], .04, S0.pad[1]); yardG.add(m);
    const ring = new THREE.Mesh(new THREE.RingGeometry(.9, 1.02, 40, 1, 0, .001), new THREE.MeshBasicMaterial({ color: 0xffd25a, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.set(S0.pad[0], .05, S0.pad[1]); yardG.add(ring);
    const lb = document.createElement('div'); lb.className = 'pl'; fxEl.appendChild(lb);
    pads[id] = { m, ring, lb, prog: -1, txt: '' };
  }
  // the smith
  const smith = new THREE.Group(); smith.position.set(0, 0, 7.2); yardG.add(smith);
  const smithO = SU.clone(G.Smith.scene); const smithF = shadows(fit(smithO, 1.75), true, false); smith.add(smithF);
  const sMx = new THREE.AnimationMixer(smithO); const sIdle = sMx.clipAction(clip('M', 'Idle_A')), sRun = sMx.clipAction(clip('M', 'Running_A')); sIdle.play(); sRun.play(); sRun.setEffectiveWeight(0);
  // the goal arrow: points where the things you carry should go
  const arShape = new THREE.Shape(); arShape.moveTo(0, .95); arShape.lineTo(.42, .45); arShape.lineTo(.16, .45); arShape.lineTo(.16, 0); arShape.lineTo(-.16, 0); arShape.lineTo(-.16, .45); arShape.lineTo(-.42, .45); arShape.closePath();
  const goalA = new THREE.Mesh(new THREE.ShapeGeometry(arShape), new THREE.MeshBasicMaterial({ color: 0xffd25a, transparent: true, opacity: .9, depthWrite: false, depthTest: false })); goalA.renderOrder = 10; goalA.rotation.x = -Math.PI / 2; const goalG = new THREE.Group(); goalG.add(goalA); goalA.position.z = 0; goalG.visible = false; yardG.add(goalG);
  let goalId = null;
  function goalOf(r) { const Y = r.yard; if (Y.carry.crates.length) return 'ladder'; if (Y.carry.ore) { if (r.hurt > 0 && Y.built.mason && !(Y.built.forge && Y.table.length < YARD_RULES.table && r.hurt < 6)) return 'mason'; if (Y.built.forge && Y.table.length < YARD_RULES.table) return 'forge'; if (!Y.built.forge) return 'forge'; if (Y.built.mason) return 'mason'; } if (Y.table.length && carried(r) < 1) return 'forge'; return null; }
  const carried = (r) => r.yard.carry.ore + r.yard.carry.crates.length;
  let sYaw = Math.PI, sSpeed = 0; const stack = new THREE.Group(); smith.add(stack); stack.position.set(0, 1.15, .32);
  const stackItems = []; let stackKey = '';
  function setStack(carry) {
    const key = carry.ore + '|' + carry.crates.length; if (key === stackKey) return; stackKey = key; stack.clear(); stackItems.length = 0;
    let y = 0; for (let i = 0; i < carry.crates.length; i++) { const c = crateTpl.clone(); c.position.y = y; stack.add(c); stackItems.push(c); y += .42; }
    for (let i = 0; i < carry.ore; i++) { const m = new THREE.Mesh(ingotGeo, ingotM); m.castShadow = true; m.position.y = y + .08; m.rotation.y = (i % 2) * .3; stack.add(m); stackItems.push(m); y += .16; }
  }
  // the smith walks; buildings, the well and the fence stop him
  function moveSmith(vx, vz, dt) {
    const sp = 6.2, mv = Math.hypot(vx, vz); sSpeed += ((mv > .05 ? 1 : 0) - sSpeed) * Math.min(1, dt * 10);
    if (mv > .05) { let nx = smith.position.x + vx * sp * dt, nz = smith.position.z + vz * sp * dt;
      for (const o of solids) { const dx = nx - o.x, dz = nz - o.z, d = Math.hypot(dx, dz), m = o.r + .45; if (d < m && d > 1e-4) { nx = o.x + dx / d * m; nz = o.z + dz / d * m; } }
      // the fence between yard and Homestead: only the gate lets you through
      const oz = smith.position.z; for (const fz of [B.fenceZ, B.villageZ]) if (Math.abs(nx) > B.gate - .1 && ((oz <= fz - .4 && nz > fz - .4) || (oz >= fz + .4 && nz < fz + .4))) nz = oz;
      for (const b of boxes) { if (nx > b.x0 - .45 && nx < b.x1 + .45 && nz > b.z0 - .45 && nz < b.z1 + .45) { const ox = smith.position.x, oz2 = smith.position.z; if (!(ox > b.x0 - .45 && ox < b.x1 + .45)) nx = ox; else nz = oz2; } }
      smith.position.x = Math.max(B.x0, Math.min(B.x1, nx)); smith.position.z = Math.max(B.z0, Math.min(B.z1, nz));
      const want = Math.atan2(vx, vz); let d = want - sYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); sYaw += d * Math.min(1, dt * 14); }
    smith.rotation.y = sYaw; sRun.setEffectiveWeight(sSpeed); sIdle.setEffectiveWeight(1 - sSpeed); sMx.update(dt * (.6 + sSpeed * .7));
    stackItems.forEach((m, i) => { m.position.z = -sSpeed * .02 * i * (1 + Math.sin(t * 9) * .3); m.position.x = Math.sin(t * 9 + i * .3) * sSpeed * .006 * i; });
    return smith.position;
  }
  const atPad = () => { for (const [id, S0] of Object.entries(YARD)) { if (id === 'bounds') continue; if (Math.hypot(smith.position.x - S0.pad[0], smith.position.z - S0.pad[1]) < .95) return id; } return null; };
  // coins and items fly between places
  const flyers = [], coinGeo = new THREE.CylinderGeometry(.13, .13, .04, 12), coinM = new THREE.MeshStandardMaterial({ color: 0xffcf3a, metalness: .8, roughness: .3, emissive: 0x553300 });
  function fly(kind, from, to, delay = 0) { const m = kind === 'coin' ? new THREE.Mesh(coinGeo, coinM) : kind === 'ore' ? new THREE.Mesh(ingotGeo, ingotM) : crateTpl.clone(); m.visible = false; yardG.add(m); flyers.push({ m, from: from.clone(), to, t: -delay, d: .35 }); }
  function stepFly(dt) { for (let i = flyers.length - 1; i >= 0; i--) { const f = flyers[i]; f.t += dt; if (f.t < 0) continue; f.m.visible = true; const k = Math.min(1, f.t / f.d), to = typeof f.to === 'function' ? f.to() : f.to; f.m.position.lerpVectors(f.from, to, k); f.m.position.y += Math.sin(k * Math.PI) * 1.2; f.m.rotation.x += dt * 12; if (k >= 1) { yardG.remove(f.m); flyers.splice(i, 1); } } }
  const smithTop = () => smith.position.clone().add(V(0, 1.6 + stackItems.length * .16, 0));
  const padP = (id) => V(YARD[id].pad[0], .6, YARD[id].pad[1]);
  function yardEvent(e, n = 1) {
    const sp = smith.position.clone().add(V(0, 1.2, 0));
    if (e === 'loot') for (let i = 0; i < Math.min(n, 4); i++) fly('coin', V(YARD.chest.at[0], 1, YARD.chest.at[1]), smithTop, i * .05);
    else if (e === 'pay') fly('coin', sp, padP(n), 0);
    else if (e === 'ore') fly('ore', V(pile.position.x, .4, pile.position.z), smithTop);
    else if (e === 'feed') fly('ore', sp, V(YARD.forge.at[0] + 1, 1, YARD.forge.at[1] + 1));
    else if (e === 'mason') { fly('ore', sp, V(YARD.mason.at[0] - 1, 1, YARD.mason.at[1])); }
    else if (e === 'crate') fly('crate', V(table.position.x, 1, table.position.z), smithTop);
    else if (e === 'deliver') fly('crate', sp, V(stairs.position.x, 3.4, 3.6));
    else if (e === 'built') { const g = station[n]; if (g) { g.userData.pop = 0; } const p = padP(n); for (let q = 0; q < 16; q++) dust(p, 1, 0xd9c49a); flashT = 1; }
    else if (e === 'forged') { for (let q = 0; q < 10; q++) puff(V(YARD.forge.at[0] + 1, 1.3, YARD.forge.at[1] + 1), V(rnd(3), 2 + Math.random() * 2, rnd(3)), .5, .25, .06, 0xffe0a0, 0xff6a10); }
  }

  const upCostOf = (Y, id) => { const l = Y.built[id] || 0; return LEVELS[id] && l >= 1 && l < 3 ? LEVELS[id].up[l - 1] : 0; };
  const hireOf = (r) => { const n = r.yard.workers.length; return r.yard.built.helper && n < Math.min(WORK.hire.length, r.workMax || 1) ? WORK.hire[n] : 0; };
  // workers: villagers who carry between stations (the rules move them; this draws them)
  const WLOOK = ['Rogue_Hooded', 'Knight', 'Mage'], workersM = [];
  function workerM(i) {
    if (workersM[i]) return workersM[i]; if (!HG) return null;
    const o = SU.clone(HG[WLOOK[i] || 'Ranger'].scene); const g = shadows(fit(o, 1.55), true, false); const mx = new THREE.AnimationMixer(o);
    const idle = mx.clipAction(clip('M', 'Idle_A')), run = mx.clipAction(clip('M', 'Walking_A')); idle.play(); run.play();
    const st = new THREE.Group(); st.position.set(0, 1.05, .3); g.add(st); yardG.add(g);
    return (workersM[i] = { g, mx, idle, run, st, key: '', px: null, pz: null });
  }
  function syncWorkers(Y, dt) {
    const ws = Y.workers || []; workersM.forEach((m, i) => { if (m) m.g.visible = i < ws.length; });
    ws.forEach((w, i) => { const m = workerM(i); if (!m) return;
      const px = m.px ?? w.x, pz = m.pz ?? w.z, dx = w.x - px, dz = w.z - pz, mv = Math.hypot(dx, dz) > .002; m.px = w.x; m.pz = w.z;
      m.g.position.set(w.x, 0, w.z); if (mv) { const want = Math.atan2(dx, dz); let d = want - m.g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); m.g.rotation.y += d * Math.min(1, dt * 12); }
      m.run.setEffectiveWeight(mv ? 1 : 0); m.idle.setEffectiveWeight(mv ? 0 : 1); m.mx.update(dt);
      const key = w.gold + '|' + w.ore + '|' + w.crates.length; if (key !== m.key) { m.key = key; m.st.clear(); let y = 0;
        for (let k = 0; k < w.crates.length; k++) { const c = crateTpl.clone(); c.position.y = y; m.st.add(c); y += .42; }
        for (let k = 0; k < w.ore; k++) { const o2 = new THREE.Mesh(ingotGeo, ingotM); o2.position.y = y + .08; o2.rotation.y = k * .3; m.st.add(o2); y += .16; }
        if (w.gold) { const bag = new THREE.Mesh(new THREE.SphereGeometry(.2, 10, 8), new THREE.MeshStandardMaterial({ color: 0x8a6a3a, roughness: .9 })); bag.scale.y = .9; bag.position.y = .15; m.st.add(bag); for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(coinGeo, coinM); c.position.set((k - 1) * .12, .36, 0); c.rotation.x = .4; m.st.add(c); } } } });
  }
  function syncYard(r, dt) {
    const Y = r.yard;
    for (const [id, S0] of Object.entries(YARD)) {
      if (id === 'bounds') continue; const P = pads[id], built = !!Y.built[id], g = station[id];
      const show = built || !S0.needs || Y.built[S0.needs]; const action = built && id !== 'pack' && id !== 'fletch' && id !== 'altar' && id !== 'helper' && !S0.needs;
      const upC = upCostOf(Y, id), hireC = id === 'helper' ? hireOf(r) : 0;
      P.m.visible = show && (action || !built || !!upC || !!hireC); P.ring.visible = P.m.visible;
      if (g) { g.visible = built; const base = 1 + .07 * ((Y.built[id] || 1) - 1); if (built && g.userData.lvl !== Y.built[id]) { if (g.userData.lvl) g.userData.pop = .25; g.userData.lvl = Y.built[id]; g.scale.setScalar(base); } if (built && g.userData.pop !== undefined) { g.userData.pop += dt; const k = Math.min(1, g.userData.pop / .5); g.scale.setScalar(base * (.3 + .7 * (1 - Math.pow(1 - k, 3)) + Math.sin(k * Math.PI) * .12)); if (k >= 1) { g.scale.setScalar(base); delete g.userData.pop; } } }
      const prog = built ? 0 : (Y.paid[id] || 0) / S0.cost; if (Math.abs(prog - P.prog) > .001) { P.prog = prog; P.ring.geometry.dispose(); P.ring.geometry = new THREE.RingGeometry(.9, 1.02, 40, 1, Math.PI / 2, Math.max(.001, prog * Math.PI * 2)); }
      let txt = '';
      if (P.m.visible) {
        if (!built) txt = `<b>${S0.n}</b><span class="c">${S0.cost - (Y.paid[id] || 0)}</span>`;
        else if (id === 'chest') txt = Y.loot >= 1 ? `<b>Loot</b><span class="c">${Math.floor(Y.loot)}</span>` : '<b>Loot Chest</b>';
        else if (id === 'mine') txt = `<b>Ore</b><span>${Y.ore}</span>`;
        else if (id === 'forge') txt = `<b>Forge</b><span>${Y.table.length ? Y.table.length + ' ready' : Y.forgeOre + '/' + YARD_RULES.forgeOre + ' ore'}</span>`;
        else if (id === 'mason') txt = `<b>Mason</b><span>${r.hurt > 0 ? 'Repair wall' : 'Wall is fine'}</span>`;
        else if (id === 'ladder') txt = `<b>To the ballista</b><span>${Y.carry.crates.length ? 'Deliver parts' : 'Parts go here'}</span>`;
        else if (id === 'market') txt = '<b>Merchant</b><span>Shop</span>';
        else if (id === 'helper') txt = `<b>Workers</b><span>${Y.workers.length} working${hireC ? ` · hire <span class="c">${hireC}</span>` : ''}</span>`;
        else txt = `<b>${S0.n}</b><span>Upgrade <span class="c">${upC}</span></span>`;
        if (LEVELS[id] && built) txt = txt.replace('</b>', ` <i class="lv">Lv ${ROM[Y.built[id]]}</i></b>`);
      }
      if (txt !== P.txt) { P.txt = txt; P.lb.innerHTML = txt; P.lb.style.display = txt ? '' : 'none'; }
      if (txt) { const near = id === goalId || (!goalId || atPad() === id) && (Math.hypot(smith.position.x - S0.pad[0], smith.position.z - S0.pad[1]) < 5 || (id === 'chest' && Y.loot >= 1) || (id === 'forge' && Y.table.length > 0)); const up = id === goalId && atPad() !== id; const [sx, sy, sz] = screen(V(S0.pad[0], 0, S0.pad[1] + (up ? -.9 : .85))); P.lb.style.display = near && sz < 1 && sx > -60 && sx < host.clientWidth + 60 ? '' : 'none'; P.lb.style.transform = `translate(${sx}px,${sy}px) translate(-50%,${up ? '-100%' : '0'})`; P.lb.classList.toggle('on', atPad() === id); P.lb.classList.toggle('goal', id === goalId); }
    }
    pileM.forEach((m, i) => m.visible = i < Y.ore); tableM.forEach((m, i) => m.visible = i < Y.table.length);
    const hot = Y.forgeOre > 0 || Y.table.length > 0; forgeL.intensity = Y.built.forge ? (hot ? 5 + Math.sin(t * 12) * 1.5 : 1.5) : 0;
    if (Y.built.forge && Math.random() < dt * 6) puff(V(YARD.forge.at[0] + .4, 3.6, YARD.forge.at[1] + .2), V(rnd(.3), 1.3, rnd(.3)), 1.6, .5, 1.6, 0x77716a, 0x3a3834, false);
    setStack(Y.carry); stepFly(dt); syncWorkers(Y, dt);
    goalId = goalOf(r); const here = atPad();
    if (goalId && here !== goalId) { const gp = YARD[goalId].pad, dx = gp[0] - smith.position.x, dz = gp[1] - smith.position.z, d = Math.hypot(dx, dz); const k = Math.min(2.3, d * .5);
      goalG.visible = true; goalG.position.set(smith.position.x + dx / d * k, .1, smith.position.z + dz / d * k); goalG.rotation.y = Math.atan2(dx, dz) + Math.PI; goalA.material.opacity = .65 + Math.sin(t * 7) * .3; goalG.scale.setScalar(1.8 + Math.sin(t * 7) * .1); }
    else goalG.visible = false;
    // buildings between the camera and the smith fade out
    for (const [id, g] of Object.entries(station)) { const want = YARD[id].at[1] - smith.position.z > 6.5 ? .28 : 1; g.traverse(m => { if (m.isMesh && Math.abs(m.material.opacity - want) > .01) { m.material.opacity += (want - m.material.opacity) * Math.min(1, dt * 6); m.material.depthWrite = m.material.opacity > .9; } }); }
  }

  /* ================= the Homestead (models arrive later, from assets/home.js) ================= */
  const homeG = new THREE.Group(); yardG.add(homeG); let HG = null; const hp = HOME_POS;
  const soilT = canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#5a3f26'; x.fillRect(0, 0, w, h); const r = srand(21); for (let i = 0; i < 16; i++) { x.fillStyle = 'rgba(40,26,14,.5)'; x.fillRect(0, i * 8 + 3, w, 3); } for (let i = 0; i < 400; i++) { x.fillStyle = r() < .5 ? 'rgba(110,80,50,.6)' : 'rgba(30,20,10,.5)'; x.fillRect(r() * w, r() * h, 2, 2); } });
  const plotM = new THREE.MeshStandardMaterial({ map: soilT, roughness: 1 }), plotLock = new THREE.MeshStandardMaterial({ color: 0x4a5a32, roughness: 1 });
  const plots = hp.plots.map(([x, z]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1.75, .14, 1.75), plotM); m.position.set(x, .07, z); m.receiveShadow = true; homeG.add(m); const g = new THREE.Group(); g.position.set(x, .14, z); homeG.add(g); return { m, g, key: '' }; });
  // the pond
  const waterM = new THREE.MeshStandardMaterial({ color: 0x3f7fa8, roughness: .12, metalness: .1, transparent: true, opacity: .88 });
  const pond = new THREE.Mesh(new THREE.CircleGeometry(hp.pond.r, 40), waterM); pond.rotation.x = -Math.PI / 2; pond.position.set(hp.pond.x, .05, hp.pond.z); homeG.add(pond);
  const bank = new THREE.Mesh(new THREE.RingGeometry(hp.pond.r, hp.pond.r + .5, 40), new THREE.MeshStandardMaterial({ color: 0x7d6a4a, roughness: 1 })); bank.rotation.x = -Math.PI / 2; bank.position.set(hp.pond.x, .04, hp.pond.z); homeG.add(bank);
  solids.push({ x: hp.pond.x, z: hp.pond.z, r: hp.pond.r - .2, id: 'pond' });
  // the pen
  const P = hp.pen; boxes.push({ x0: P.x0, x1: P.x1, z0: P.z0, z1: P.z1 });
  for (let x = P.x0 + fLen / 2; x < P.x1; x += fLen) { fence(x, P.z0, 0); fence(x, P.z1, 0); } for (let z = P.z0 + fLen / 2; z < P.z1; z += fLen) { fence(P.x0, z, Math.PI / 2); fence(P.x1, z, Math.PI / 2); }
  const penGrass = new THREE.Mesh(new THREE.PlaneGeometry(P.x1 - P.x0, P.z1 - P.z0), new THREE.MeshStandardMaterial({ color: 0x6f9a3c, roughness: 1 })); penGrass.rotation.x = -Math.PI / 2; penGrass.position.set((P.x0 + P.x1) / 2, .03, (P.z0 + P.z1) / 2); homeG.add(penGrass);
  const homePads = {}; const hPad = (id, x, z, n) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: padT, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, .045, z); homeG.add(m); const lb = document.createElement('div'); lb.className = 'pl'; fxEl.appendChild(lb); homePads[id] = { x, z, m, lb, txt: '', n }; };
  hPad('seeds', ...hp.seeds, 'Seeds'); hPad('carpenter', ...hp.carpenter, 'Carpenter'); hPad('pen', ...hp.pen.pad, 'Animals'); hPad('pond', ...hp.pond.pad, 'Fishing'); hPad('inn', ...hp.inn.pad, 'Inn');
  hp.visitors.forEach(([x, z], i) => hPad('v' + i, x, z - 1.1, 'Visitor'));
  // the village: lots, the builder, market stalls
  const VL = VILLAGE; hPad('builder', ...VL.builder, 'Builder'); for (const [id, [x, z]] of Object.entries(VL.stalls)) hPad(id, x + (x < 0 ? 1.7 : -1.7), z, 'Stall');
  const lotM = new THREE.MeshStandardMaterial({ color: 0x7a6040, roughness: 1 });
  const lots = VL.lots.map(([x, z], i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(4, .08, 4), lotM); m.position.set(x, .04, z); m.receiveShadow = true; homeG.add(m); const g = new THREE.Group(); g.position.set(x, .08, z); g.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2; homeG.add(g); solids.push({ x, z, r: 1.9, id: 'lot' + i }); const lb = Object.assign(document.createElement('div'), { className: 'pl' }); fxEl.appendChild(lb); return { m, g, lb, txt: '', x, z, key: '', house: null, scaf: null }; });
  const villagersM = {}; const stallM = {};
  hp.plots.forEach(([x, z], i) => { homePads['p' + i] = { x, z, m: plots[i].m, lb: Object.assign(document.createElement('div'), { className: 'pl' }), txt: '', n: 'Plot' }; fxEl.appendChild(homePads['p' + i].lb); });
  const animals = {}, visitorsM = {}, decorM = {}; let rodM = null, fishShow = null;
  function addHome(H) {
    HG = H; const fitH = (k, h) => shadows(fit(SU.clone(H[k].scene), h));
    // seeds stall and carpenter stack
    const b1 = fitH('bucket_water', .6); b1.position.set(hp.seeds[0] - .9, 0, hp.seeds[1] + .9); homeG.add(b1);
    for (const [k, h, x, z] of [['Sack', .7, -1.4, 23.2], ['Barrel', .9, -3, 23.3]]) yprop(k, h, x, z);
    for (const [k, h, x, z, r] of [['Crate', .8, 2.8, 23.3, .2], ['Crate', .6, 2.9, 23.9, 1], ['Barrow', .8, 0.9, 23.2, 1.6]]) yprop(k, h, x, z, r);
    const dock = fitH('Dock_Long', .7); const ds = new THREE.Box3().setFromObject(dock).getSize(new THREE.Vector3()); dock.rotation.y = ds.z > ds.x ? Math.PI / 2 : 0; dock.position.set(hp.pond.x + hp.pond.r - 1, 0, hp.pond.z); homeG.add(dock);
    const inn = fitH('home_A', 4); inn.position.set(...[hp.inn.at[0], 0, hp.inn.at[1]]); inn.rotation.y = Math.atan2(hp.inn.pad[0] - hp.inn.at[0], hp.inn.pad[1] - hp.inn.at[1]); homeG.add(inn); solids.push({ x: hp.inn.at[0], z: hp.inn.at[1], r: 1.6, id: 'inn' });
    const big = { gazebo: ['Gazebo', 3.6, 1.8], watermill: ['watermill', 3.6, 1.7], windmill: ['windmill', 5.2, 1.6], bell: ['Bell_Tower', 6, 1.4], stand: ['MarketStand_1', 2.2, .9], cart: ['Cart', 1.4, .9], cauldron: ['Cauldron', .9, .5], bonfire: ['Bonfire_Lit', 1, .5], bench: ['Bench_1', .8, .6], hay: ['Hay', 1, .7], flowers: ['Flowers', .7, 0], lilies: ['Lilypad', .25, 0] };
    for (const d of DECOR) { const [k, h, r] = big[d.id]; const [x, z] = hp.decor[d.id]; const g = new THREE.Group(); g.position.set(x, 0, z);
      if (d.id === 'flowers') { for (let i = 0; i < 6; i++) { const f = fitH(k, h); f.position.set((i % 3 - 1) * .7, 0, Math.floor(i / 3) * .7 - .35); g.add(f); } }
      else if (d.id === 'lilies') { for (let i = 0; i < 7; i++) { const f = fitH(k, h); const a = i * 0.9, rr = 1 + (i % 3) * .7; f.position.set(Math.cos(a) * rr, .02, Math.sin(a) * rr); f.rotation.y = a; f.scale.multiplyScalar(2.2); g.add(f); } g.position.y = .03; }
      else { const f = fitH(k, h); g.add(f); g.rotation.y = d.id === 'bench' ? Math.PI / 2 : d.id === 'stand' ? Math.PI / 2 : 0; }
      g.visible = false; homeG.add(g); decorM[d.id] = { g, r, x, z, on: false }; }
    for (const [a, A] of Object.entries(ANIMALS)) { const o = SU.clone(H[A.model].scene); const g = shadows(fit(o, a === 'cow' ? 1.6 : 1.7, true), true, false); const mx = new THREE.AnimationMixer(o); const cl = (n) => H[A.model].animations.find(c => c.name.endsWith('|' + n));
      const idle = mx.clipAction(cl('Idle')), walk = mx.clipAction(cl('Walk')), eat = mx.clipAction(cl('Eating')); idle.play(); g.visible = false; homeG.add(g);
      animals[a] = { g, mx, idle, walk, eat, x: (P.x0 + P.x1) / 2 + (a === 'cow' ? 1.2 : -1.2), z: (P.z0 + P.z1) / 2, tx: 0, tz: 0, t: 0, st: 'idle' }; }
    rodM = fitH('FishingRod_Lvl1', 1.4); rodM.visible = false; homeG.add(rodM);
    // village
    HOUSES.forEach((Hs, i) => { const L0 = lots[i]; const house = fitH(Hs.model, Hs.h); house.visible = false; house.userData.s0 = house.scale.x; L0.g.add(house); const sc = fitH('scaffolding', 2.4); sc.visible = false; L0.g.add(sc); L0.house = house; L0.scaf = sc; });
    for (const [id, [x, z]] of Object.entries(VL.stalls)) { const st = fitH('MarketStand_1', 2.2); st.position.set(x, 0, z); st.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2; homeG.add(st); stallM[id] = st; solids.push({ x, z, r: 1, id: 'st_' + id }); }
    const wl = shadows(fit(SU.clone(G.Well.scene), 2)); wl.position.set(VL.well[0], 0, VL.well[1]); homeG.add(wl); solids.push({ x: VL.well[0], z: VL.well[1], r: .9, id: 'vwell' });
    for (const [k, h, x, z, r] of [['Crate', .8, -4, 44, .3], ['Crate', .6, -4.4, 44.8, 1], ['Barrow', .8, -3.8, 45.8, 1.2], ['Barrel', .8, 4, 44.2]]) { const o = yprop(k, h, x, z, r); homeG.attach(o); }
  }
  function villagerM(i) {
    let m = villagersM[i]; if (m || !HG) return m; const Hs = HOUSES[i]; const o = SU.clone(HG[Hs.look].scene); const g = shadows(fit(o, 1.7), true, false); const mx = new THREE.AnimationMixer(o);
    const idle = mx.clipAction(clip('M', 'Idle_A')), run = mx.clipAction(clip('M', 'Walking_A')); idle.play(); run.play(); const [lx, lz] = VL.lots[i]; g.position.set(lx + (lx < 0 ? 2.6 : -2.6), 0, lz); homeG.add(g);
    const lb = Object.assign(document.createElement('div'), { className: 'pl nm' }); lb.innerHTML = `<b>${Hs.who}</b>`; fxEl.appendChild(lb);
    return (villagersM[i] = { g, mx, idle, run, lb, tx: g.position.x, tz: g.position.z, t: Math.random() * 3 });
  }
  function syncVillage(h, dt, inHome) {
    const lv = townLevel(h), nx = nextHouse(h);
    HOUSES.forEach((Hs, i) => { const L0 = lots[i], built = !!(h.houses || {})[Hs.id];
      if (L0.house) { if (built && !L0.house.visible) { L0.house.visible = true; if (L0.seen) L0.house.userData.pop = 0; } L0.seen = 1; L0.scaf.visible = !built && nx === Hs; const pp = L0.house.userData.pop; if (pp !== undefined) { L0.house.userData.pop += dt; const k = Math.min(1, pp / .6); L0.house.scale.setScalar(L0.house.userData.s0 * (.2 + .8 * (1 - Math.pow(1 - k, 3)) + Math.sin(k * Math.PI) * .1)); if (k >= 1) { L0.house.scale.setScalar(L0.house.userData.s0); delete L0.house.userData.pop; } } }
      const txt = built ? '' : nx === Hs ? `<b>${Hs.n}</b><span>Build it at the Builder</span>` : `<b>Empty lot</b>`;
      if (txt !== L0.txt) { L0.txt = txt; L0.lb.innerHTML = txt; } const near = Math.hypot(smith.position.x - L0.x, smith.position.z - L0.z) < 6; const [sx, sy, sz] = screen(V(L0.x, 0, L0.z)); L0.lb.style.display = inHome && near && txt && sz < 1 ? '' : 'none'; L0.lb.style.transform = `translate(${sx}px,${sy}px) translate(-50%,-50%)`;
      if (built) { const m = villagerM(i); if (m) { m.t -= dt; if (m.t <= 0 && Math.hypot(m.tx - m.g.position.x, m.tz - m.g.position.z) < .2) { m.t = 2 + Math.random() * 4; m.tx = -2.6 + Math.random() * 5.2; m.tz = VL.z0 + 1.6 + Math.random() * (VL.z1 - VL.z0 - 3); if (Math.random() < .35) { const [lx, lz] = VL.lots[i]; m.tx = lx + (lx < 0 ? 2.6 : -2.6); m.tz = lz; } }
        const dx = m.tx - m.g.position.x, dz = m.tz - m.g.position.z, d = Math.hypot(dx, dz), walk = d > .15 && m.t <= 0; if (walk) { m.g.position.x += dx / d * Math.min(d, dt * 1.3); m.g.position.z += dz / d * Math.min(d, dt * 1.3); m.g.rotation.y = Math.atan2(dx, dz); }
        m.run.setEffectiveWeight(walk ? 1 : 0); m.idle.setEffectiveWeight(walk ? 0 : 1); m.mx.update(dt);
        const nr = Math.hypot(smith.position.x - m.g.position.x, smith.position.z - m.g.position.z) < 3.5; const [vx, vy, vz] = screen(m.g.position.clone().setY(2)); m.lb.style.display = inHome && nr && vz < 1 ? '' : 'none'; m.lb.style.transform = `translate(${vx}px,${vy}px) translate(-50%,-100%)`; } } });
    for (const S0 of SHOPS) { const st = stallM[S0.id]; if (st) st.visible = lv >= S0.lv; }
  }
  function setCrop(i, plot) {
    const P0 = plots[i]; let key = !plot.open ? 'lock' : !plot.c ? 'empty' : plot.c + Math.min(4, ripe(plot) ? 4 : 1 + Math.floor(plot.age / CROPS[plot.c].days * 3));
    if (key === P0.key) return; P0.key = key; P0.g.clear(); P0.m.material = plot.open ? plotM : plotLock; if (!HG || !plot.c) return;
    const st = key.slice(-1), k = CROPS[plot.c].model + '_' + st; for (let j = 0; j < 4; j++) { const c = shadows(fit(SU.clone(HG[k].scene), st === '4' ? .8 : .35 + st * .12)); c.position.set((j % 2 - .5) * .75, 0, (Math.floor(j / 2) - .5) * .75); c.rotation.y = j; P0.g.add(c); }
  }
  function visitorM(v, i) {
    let m = visitorsM[v.id]; if (m) return m; const V0 = VISITORS.find(q => q.id === v.who); if (!HG || !V0) return null;
    const o = SU.clone(HG[V0.model].scene); const g = shadows(fit(o, 1.8), true, false); const mx = new THREE.AnimationMixer(o); const idle = mx.clipAction(clip('M', 'Idle_A')), run = mx.clipAction(clip('M', 'Walking_A')); idle.play(); run.play(); run.setEffectiveWeight(1); idle.setEffectiveWeight(0);
    g.position.set(hp.gate[0], 0, hp.gate[1] + 1); homeG.add(g); const lb = document.createElement('div'); lb.className = 'vb'; fxEl.appendChild(lb);
    m = visitorsM[v.id] = { g, mx, idle, run, lb, slot: i, leaving: false, key: '' }; return m;
  }
  const icon = (k) => `<i class="ii ii-${k}"></i>`;
  function syncHome(h, r, dt, inHome) {
    if (!h) return;
    h.plots.forEach((p, i) => setCrop(i, p));
    const showLb = (P, txt, on) => { if (txt !== P.txt) { P.txt = txt; P.lb.innerHTML = txt; } const near = Math.hypot(smith.position.x - P.x, smith.position.z - P.z) < 4.5; const [sx, sy, sz] = screen(V(P.x, 0, P.z + .8)); P.lb.style.display = inHome && near && txt && sz < 1 ? '' : 'none'; P.lb.style.transform = `translate(${sx}px,${sy}px) translate(-50%,0)`; P.lb.classList.toggle('on', on); };
    const here = homeAt();
    h.plots.forEach((p, i) => showLb(homePads['p' + i], !p.open ? '<b>Plot</b><span class="c">' + [0, 0, 12, 16, 20, 26][i] + '</span>' : !p.c ? '<b>Empty plot</b><span>Plant here</span>' : ripe(p) ? `<b>${CROPS[p.c].n}</b><span>Ready</span>` : `<b>${CROPS[p.c].n}</b><span>${CROPS[p.c].days - p.age} more wave${CROPS[p.c].days - p.age > 1 ? 's' : ''}</span>`, here === 'p' + i));
    showLb(homePads.seeds, `<b>Seeds</b><span>${icon('carrot')}${h.seeds.carrot} ${icon('corn')}${h.seeds.corn} ${icon('pumpkin')}${h.seeds.pumpkin}</span>`, here === 'seeds');
    showLb(homePads.carpenter, '<b>Carpenter</b><span>Decorations</span>', here === 'carpenter');
    const pr = h.pen.wool + h.pen.milk; showLb(homePads.pen, `<b>Animals</b><span>${pr ? pr + ' ready' : Object.keys(h.animals).length ? 'Feed them corn' : 'Buy an animal'}</span>`, here === 'pen');
    showLb(homePads.pond, `<b>Fishing</b><span>${h.casts ? h.casts + ' cast' + (h.casts > 1 ? 's' : '') + ' left' : 'Fish are shy'}</span>`, here === 'pond');
    const lv = townLevel(h), nh = nextHouse(h);
    showLb(homePads.builder, `<b>Builder</b><span>${nh ? 'Next: ' + nh.n : 'Village complete'} · level ${lv}</span>`, here === 'builder');
    for (const S0 of SHOPS) showLb(homePads[S0.id], lv >= S0.lv ? `<b>${S0.n}</b><span class="c">${S0.coins}</span>` : `<b>Stall</b><span>Town level ${S0.lv}</span>`, here === S0.id);
    syncVillage(h, dt, inHome);
    showLb(homePads.inn, `<b>Inn</b><span>${h.dice ? 'Dice: ' + h.dice + ' games' : 'Closed till next wave'}</span>`, here === 'inn');
    // decorations
    for (const [id, d] of Object.entries(decorM)) { const on = !!h.decor[id]; if (on !== d.on) { d.on = on; d.g.visible = on; const si = solids.findIndex(s0 => s0.id === 'd_' + id); if (on && d.r) { if (si < 0) solids.push({ x: d.x, z: d.z, r: d.r, id: 'd_' + id }); d.g.userData.pop = 0; } } if (d.g.userData.pop !== undefined) { d.g.userData.pop += dt; const k = Math.min(1, d.g.userData.pop / .5); d.g.scale.setScalar(.3 + .7 * k + Math.sin(k * Math.PI) * .15); if (k >= 1) delete d.g.userData.pop; } }
    // animals wander in the pen
    for (const [a, A] of Object.entries(animals)) { const own = !!h.animals[a]; A.g.visible = own; if (!own) continue; A.t -= dt;
      if (A.t <= 0) { if (A.st === 'walk' || Math.random() < .5) { A.st = Math.random() < .5 ? 'idle' : 'eat'; A.t = 2 + Math.random() * 3; } else { A.st = 'walk'; A.tx = P.x0 + .9 + Math.random() * (P.x1 - P.x0 - 1.8); A.tz = P.z0 + .9 + Math.random() * (P.z1 - P.z0 - 1.8); A.t = 6; } A.idle.setEffectiveWeight(A.st === 'idle' ? 1 : 0); A.walk.setEffectiveWeight(A.st === 'walk' ? 1 : 0); A.eat.setEffectiveWeight(A.st === 'eat' ? 1 : 0); A.walk.play(); A.eat.play(); }
      if (A.st === 'walk') { const dx = A.tx - A.x, dz = A.tz - A.z, d = Math.hypot(dx, dz); if (d < .1) A.t = 0; else { A.x += dx / d * dt * 1.1; A.z += dz / d * dt * 1.1; A.g.rotation.y = Math.atan2(dx, dz); } }
      A.g.position.set(A.x, 0, A.z); A.mx.update(dt); }
    // visitors walk in, wait with their request, walk out
    const live = new Set();
    h.visitors.forEach((v, i) => { live.add(v.id); const m = visitorM(v, i); if (!m) return; const [tx, tz] = hp.visitors[i % hp.visitors.length]; moveTo(m, tx, tz, dt);
      const req = Object.entries(v.req).map(([k, n]) => `<span class="${h.inv[k] >= n ? 'have' : ''}">${icon(k)}${h.inv[k] >= n ? n : Math.min(h.inv[k], n) + '/' + n}</span>`).join(''); const key = req + v.gold + canGive(h, v);
      if (key !== m.key) { m.key = key; m.lb.innerHTML = `<b>${VISITORS.find(q => q.id === v.who).n}</b><div class="rq">${req}</div><small>Pays <em class="c">${v.gold}</em> + ${v.shards} shard${v.shards > 1 ? 's' : ''}${v.seed ? ' + a seed' : ''}</small>`; }
      m.lb.classList.toggle('ok', canGive(h, v)); const [sx, sy, sz] = screen(m.g.position.clone().setY(2.1)); m.lb.style.display = inHome && sz < 1 && Math.hypot(smith.position.x - tx, smith.position.z - tz) < 9 ? '' : 'none'; m.lb.style.transform = `translate(${sx}px,${sy}px) translate(-50%,-100%)`; });
    for (const [id, m] of Object.entries(visitorsM)) if (!live.has(+id)) { m.lb.remove(); if (!m.leaving) { m.leaving = true; } if (moveTo(m, hp.gate[0], hp.gate[1] + 2, dt)) { homeG.remove(m.g); delete visitorsM[id]; } }
    for (const id of Object.keys(homePads)) if (id[0] === 'v') { const i = +id.slice(1), v = h.visitors[i]; homePads[id].m.visible = !!v; }
    if (fishShow) { fishShow.t += dt; const k = fishShow.t; fishShow.g.position.set(smith.position.x, 2.6 + Math.min(1, k * 3) * .6, smith.position.z); fishShow.g.rotation.y += dt * 3; fishShow.mx && fishShow.mx.update(dt); if (k > 2.4) { homeG.remove(fishShow.g); fishShow = null; } }
  }
  function moveTo(m, x, z, dt) { const dx = x - m.g.position.x, dz = z - m.g.position.z, d = Math.hypot(dx, dz); const walking = d > .15; if (walking) { m.g.position.x += dx / d * Math.min(d, dt * 2.6); m.g.position.z += dz / d * Math.min(d, dt * 2.6); m.g.rotation.y = Math.atan2(dx, dz); } else m.g.rotation.y += (Math.atan2(smith.position.x - x, smith.position.z - z) - m.g.rotation.y) * Math.min(1, dt * 3); m.run.setEffectiveWeight(walking ? 1 : 0); m.idle.setEffectiveWeight(walking ? 0 : 1); m.mx.update(dt); return !walking; }
  function homeAt() { for (const [id, P0] of Object.entries(homePads)) { if (id[0] === 'v' && !P0.m.visible) continue; if (Math.hypot(smith.position.x - P0.x, smith.position.z - P0.z) < .9) return id; } return null; }
  function showFish(id) { if (!HG) return; const F = FISH.find(f => f.id === id); const o = SU.clone(HG[F.model].scene); const g = fit(o, .55, true); const mx = new THREE.AnimationMixer(o); const c = HG[F.model].animations.find(a => a.name.endsWith('Out_Of_Water')); if (c) mx.clipAction(c).play(); homeG.add(g); if (fishShow) homeG.remove(fishShow.g); fishShow = { g, mx, t: 0 }; for (let q = 0; q < 12; q++) puff(V(hp.pond.x + 2, .2, hp.pond.z), V(rnd(2), 2 + Math.random() * 2, rnd(2)), .6, .3, .1, 0xcfe8ff, 0x7ab0e0); }
  function setRod(on) { if (!rodM) return; rodM.visible = on; if (on) { rodM.position.set(smith.position.x - .6, .9, smith.position.z); rodM.rotation.set(0, 0, .9); } }
  function showYard(on) { yardG.visible = true; for (const P of [...Object.values(pads), ...Object.values(homePads)]) if (!on) P.lb.style.display = 'none'; if (!on) [...Object.values(visitorsM), ...Object.values(villagersM), ...lots].forEach(m => m.lb.style.display = 'none'); if (!on) Object.values(homePads).forEach(P => { P.txt = '\u0000'; }); if (!on) Object.values(pads).forEach(P => { P.txt = '\u0000'; }); }
  return { applyParts, onEvent, sync, clearMobs, pick, setAim, setView(v) { if (v !== view) { view = v; if (v !== 'yard') showYard(false); } }, render: () => R.render(S, cam), R,
    moveSmith, atPad, yardEvent, syncYard, smithPos: () => smith.position, goal: () => goalId, setLook, setFrame, addHome, homeAt, showFish, setRod, homeReady: () => !!HG,
    reach(id, from) { if (from) smith.position.set(from[0], 0, from[1]); const hpd = homePads[id], gp = hpd ? [hpd.x, hpd.z] : YARD[id].pad, at = () => hpd ? homeAt() : atPad(); for (let i = 0; i < 400; i++) { if (at() === id) return true; const dx = gp[0] - smith.position.x, dz = gp[1] - smith.position.z, d = Math.hypot(dx, dz) || 1; moveSmith(dx / d, dz / d, 1 / 30); } return at() === id; }, setSmith(x, z) { smith.position.set(x, 0, z); }, snapCam() { camSnap = true; } };
}
