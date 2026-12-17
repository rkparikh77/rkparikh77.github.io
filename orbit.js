// Work page, Projects: every project card drifts in zero gravity around a floating Booster T1, and each card is a
// piece of cloth (cloth.js): grab one and it ripples and follows the hand, let go and it lies flat and glides back
// to its orbit. Click a card to open its write-up in the list below, which stays the page's real, accessible index.
// work/index.html loads this only with WebGL, a fine pointer, a wide window and without reduced motion.
import * as THREE from 'three';
import {loadRobot} from './robots.js';
import {makeCloth, place, step, wrinkle} from './cloth.js';

const box = document.getElementById('orbit'), cv = box.querySelector('canvas'), pauseB = document.getElementById('orbitPause');
const [C, mkT1] = await Promise.all([window.SITE.ready.then(() => window.SITE.C),
  loadRobot('t1', new THREE.MeshPhysicalMaterial({vertexColors: true, roughness: .42, clearcoat: .45, clearcoatRoughness: .3}), .8)]);
const {CAT, catOf} = window.SITE, GROUP = {featured: 'Featured robotics', oss: 'Open source', studies: 'Research study', learning: 'Machine learning', earlier: 'Earlier work'};
const projects = Object.keys(CAT).flatMap(k => C.projects.filter(p => catOf(p.id) === k));

const renderer = new THREE.WebGLRenderer({canvas: cv, antialias: true});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(36, 1, .1, 60);
scene.background = new THREE.Color(0x0b0b0f); cam.position.set(0, 0, 6.2);
scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x20202a, 2.2));
{ const l = new THREE.DirectionalLight(0xffffff, 2.2); l.position.set(-2, 3, 4); scene.add(l); }
{ // stars, far behind
  const n = 900, a = new Float32Array(3 * n); for (let i = 0; i < n; i++) { a[3 * i] = (Math.random() - .5) * 40; a[3 * i + 1] = (Math.random() - .5) * 24; a[3 * i + 2] = -8 - Math.random() * 20; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({color: 0x9aa0b4, size: .045, sizeAttenuation: true})));
}

// the astronaut: the T1 in a loose, arms-out float pose, turning slowly (pose set by hand, not a policy)
const T1 = mkT1(), bot = new THREE.Group(); T1.root.rotation.x = -Math.PI / 2; bot.add(T1.root); scene.add(bot);
const FLOAT = {Left_Shoulder_Roll: -.9, Right_Shoulder_Roll: .9, Left_Shoulder_Pitch: -.5, Right_Shoulder_Pitch: -.2, Left_Elbow_Pitch: .7, Right_Elbow_Pitch: .9,
  Left_Hip_Pitch: -.5, Right_Hip_Pitch: -.2, Left_Knee_Pitch: .9, Right_Knee_Pitch: .4, Left_Hip_Roll: .15, Right_Hip_Roll: -.15, Head_pitch: .15};
const pose = t => { for (const j in FLOAT) T1.set(j, FLOAT[j] + .12 * Math.sin(t * .7 + j.length)); };
pose(0); { const b = new THREE.Box3().setFromObject(T1.root), c = b.getCenter(new THREE.Vector3()); T1.root.position.sub(c); bot.scale.setScalar(1.75 / (b.max.y - b.min.y)); }

// the cards: a face drawn on a canvas, on a cloth mesh
const NX = 9, NY = 6, CW = .72, CH = .45;
const face = p => {
  const c = document.createElement('canvas'), w = c.width = 720, h = c.height = 448, g = c.getContext('2d'), F = '-apple-system,BlinkMacSystemFont,"SF Pro Text",Inter,"Helvetica Neue",Arial,sans-serif';
  g.fillStyle = '#f5f5f7'; g.beginPath(); g.roundRect(0, 0, w, h, 34); g.fill();
  g.fillStyle = '#ff6a1a'; g.font = `600 24px ${F}`; g.fillText(GROUP[catOf(p.id)].toUpperCase(), 40, 62);
  g.fillStyle = '#6e6e73'; g.font = `500 24px ui-monospace,Menlo,monospace`; g.textAlign = 'right'; g.fillText(p.date, w - 40, 62); g.textAlign = 'left';
  const wrap = (s, font, size, y, max, col) => { // up to max lines, the last cut with an ellipsis
    g.font = `${font} ${size}px ${F}`; g.fillStyle = col; const lines = [];
    for (const word of s.split(' ')) { const l = lines.length ? lines[lines.length - 1] + ' ' + word : word;
      if (lines.length && g.measureText(l).width <= w - 80) lines[lines.length - 1] = l; else lines.push(word); }
    if (lines.length > max) { lines.length = max; lines[max - 1] += '…'; }
    lines.forEach((l, n) => g.fillText(l, 40, y + n * size * 1.15)); return y + lines.length * size * 1.15; };
  const y = wrap(window.SITE.label(p.title), 650, 46, 128, 3, '#1d1d1f');
  wrap(p.desc, 400, 27, y + 10, 3, '#6e6e73');
  g.fillStyle = '#0066cc'; g.font = `500 25px ${F}`; g.fillText('Click to read ›', 40, h - 36);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};
const cards = projects.map((p, i) => {
  const geo = new THREE.PlaneGeometry(CW, CH, NX - 1, NY - 1), mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({map: face(p), roughness: .75, side: THREE.DoubleSide}));
  scene.add(mesh);
  // four rings, alternate ways round; each card its own wobble
  const ring = i % 4, N = Math.ceil(projects.length / 4);
  return {p, mesh, cloth: makeCloth(NX, NY, CW, CH), a0: Math.floor(i / 4) / N * Math.PI * 2 + ring * .8, ring, dir: ring % 2 ? -1 : 1, ph: i * 1.7};
});
const home = (c, t) => { const a = c.a0 + c.dir * t * .04, r = [.95, 1.08, 1.02, .9][c.ring];
  return [Math.cos(a) * 2.9 * r, [1.15, .4, -.4, -1.15][c.ring] + Math.sin(a * 2 + c.ph) * .08, Math.sin(a) * 2.2 * r - .6]; };

// the plane a card lies in: facing the camera, with a little roll of its own
const ex = [1, 0, 0], ey = [0, 1, 0], R = new THREE.Vector3(), U = new THREE.Vector3();
const frame = (c, t) => { const r = .08 * Math.sin(t * .4 + c.ph), cr = Math.cos(r), sr = Math.sin(r);
  return [[R.x * cr + U.x * sr, R.y * cr + U.y * sr, R.z * cr + U.z * sr], [U.x * cr - R.x * sr, U.y * cr - R.y * sr, U.z * cr - R.z * sr]]; };

let W = 0, H = 0, t = 0, last = 0, paused = false, visible = false, grab = null;
function size() { W = box.clientWidth; H = box.clientHeight; renderer.setSize(W, H, false); cam.aspect = W / H; cam.fov = W / H < 1.6 ? 44 : 36; cam.updateProjectionMatrix();
  cam.updateMatrixWorld(); R.setFromMatrixColumn(cam.matrixWorld, 0); U.setFromMatrixColumn(cam.matrixWorld, 1); }
size(); new ResizeObserver(size).observe(box);
cards.forEach(c => { const [a, b] = frame(c, 0); place(c.cloth, home(c, 0), a, b); });

// pointer: grab a card where it is hit, drag it in a plane facing the camera; a short press without a drag opens it
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(), hitP = new THREE.Vector3();
const aim = e => { const r = cv.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, cam); };
const pick = e => { aim(e); return ray.intersectObjects(cards.map(c => c.mesh))[0]; };
cv.addEventListener('pointerdown', e => {
  const h = pick(e); if (!h) return;
  const c = cards.find(c => c.mesh === h.object), k = Math.round((1 - h.uv.y) * (NY - 1)) * NX + Math.round(h.uv.x * (NX - 1));
  plane.setFromNormalAndCoplanarPoint(cam.getWorldDirection(new THREE.Vector3()).negate(), h.point);
  grab = {c, k, x: h.point.toArray(), sx: e.clientX, sy: e.clientY, t0: performance.now(), moved: false};
  try { cv.setPointerCapture(e.pointerId); } catch {} cv.style.cursor = 'grabbing';
});
cv.addEventListener('pointermove', e => {
  if (grab) { aim(e); if (ray.ray.intersectPlane(plane, hitP)) grab.x = hitP.toArray(); grab.moved ||= Math.hypot(e.clientX - grab.sx, e.clientY - grab.sy) > 6; return; }
  cv.style.cursor = pick(e) ? 'grab' : '';
});
const drop = () => {
  if (!grab) return; const {c, moved, t0} = grab; grab = null; cv.style.cursor = '';
  if (!moved && performance.now() - t0 < 400) { // a click: open the card's write-up in the list
    const el = document.getElementById('p-' + c.p.id); if (!el) return;
    if (!el.classList.contains('open')) el.querySelector('button').click();
    el.scrollIntoView({behavior: 'smooth', block: 'center'}); el.querySelector('button').focus({preventScroll: true});
  }
};
cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);
pauseB.onclick = () => { paused = !paused; pauseB.textContent = paused ? 'Play' : 'Pause'; }; // WCAG 2.2.2
new IntersectionObserver(es => visible = es[0].isIntersecting).observe(box);

function advance(dt) {
  t += dt; pose(t); bot.rotation.y = t * .18; bot.rotation.z = .18 * Math.sin(t * .23); bot.position.y = .06 * Math.sin(t * .5);
  for (const c of cards) {
    const [a, b] = frame(c, t), held = grab && grab.c === c;
    step(c.cloth, held ? {ex: a, ey: b, grab: {k: grab.k, x: grab.x}, shape: .015, pull: 0} : {ex: a, ey: b, home: home(c, t), pull: .015});
  }
}
function frameLoop(now) {
  requestAnimationFrame(frameLoop);
  const dt = Math.min(.033, (now - last) / 1000); last = now;
  if (!visible) return;
  if (!paused || grab) advance(paused && !grab ? 0 : dt);
  for (const c of cards) { const pos = c.mesh.geometry.attributes.position; pos.array.set(c.cloth.p); pos.needsUpdate = true; c.mesh.geometry.computeVertexNormals(); c.mesh.geometry.computeBoundingSphere(); }
  renderer.render(scene, cam);
}
requestAnimationFrame(n => { last = n; frameLoop(n); });
box.classList.add('on');
window.__orbit = {cards: cards.length, step: s => { for (let i = 0; i < s * 60; i++) advance(1 / 60); }, grabbed: () => !!grab, // tests
  at: i => { const v = new THREE.Vector3(...cards[i].cloth.c).project(cam), r = cv.getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; },
  id: i => cards[i].p.id, bend: i => { const C = cards[i].cloth, [a, b] = frame(cards[i], t); return wrinkle(C, a, b); }};
