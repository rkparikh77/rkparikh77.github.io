// Work page, "Inside a Franka Panda": an exploded view driven by scroll. Over the pinned section the arm comes apart
// link by link, each part labelled with its joint and range, holds, then snaps back together.
// The labels are the section's own list (work/index.html), placed beside their parts; without this script they stay a list.
import * as THREE from 'three';
import {loadRobot} from './robots.js';

const box = document.getElementById('explode'), cv = box.querySelector('canvas'), stick = box.querySelector('.stick');
const mk = await loadRobot('panda', new THREE.MeshPhysicalMaterial({vertexColors: true, roughness: .42, clearcoat: .45, clearcoatRoughness: .3}));
const R = mk(), META = await fetch('/models/panda.json').then(r => r.json());

// the list must say what the model says: every joint range, in degrees or mm
const deg = r => Math.round(r * 180 / Math.PI), fmt = ([a, b], slide) => slide ? `${Math.round(a * 1000)}–${Math.round(b * 1000)} mm`
  : -a === b ? `±${deg(b)}°` : `${deg(a)}° to ${deg(b)}°`.replace(/-/g, '−');
const items = [...box.querySelectorAll('li')];
items.forEach(li => { const j = li.dataset.joint && META.bodies.find(b => b.joint && b.joint.name === li.dataset.joint).joint;
  if (j) console.assert(li.querySelector('span').textContent === fmt(j.range, j.slide), `explode: ${li.dataset.joint} label disagrees with the model`); });

const renderer = new THREE.WebGLRenderer({canvas: cv, antialias: true, alpha: true});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .05, 30);
scene.add(new THREE.HemisphereLight(0xe6ecff, 0x18181c, 2.4));
{ const l = new THREE.DirectionalLight(0xffffff, 2.4); l.position.set(-1.5, 2.5, 2); scene.add(l); const f = new THREE.DirectionalLight(0x9fb4ff, .8); f.position.set(2, .5, -1); scene.add(f); }
const holder = new THREE.Group(); R.root.rotation.x = -Math.PI / 2; holder.add(R.root); scene.add(holder);
// a working pose, elbow and wrist bent, so the parts spread in a column
R.set('joint2', -.35); R.set('joint4', -2.2); R.set('joint6', 2.0); R.set('joint7', .8); R.set('finger_joint1', .04); R.set('finger_joint2', .04);
holder.updateMatrixWorld(true);

// each part's rest place (world), and where it goes when apart: a column, alternately left and right of centre
const names = ['link0', 'link1', 'link2', 'link3', 'link4', 'link5', 'link6', 'link7', 'hand', 'left_finger', 'right_finger'];
const parts = names.map((n, k) => { const g = R.frame(n), meshes = R.body(n).children.filter(c => c.isMesh);
  const fin = n.endsWith('finger') ? (n[0] === 'l' ? 1 : -1) : 0, side = fin || (k % 2 ? 1 : -1);
  return {n, g, meshes, rest: g.getWorldPosition(new THREE.Vector3()), out: new THREE.Vector3(fin ? .08 * fin : k ? .15 * side : 0, .02 + Math.min(k, 8) * .12 + (fin ? .1 : 0), 0), side, // apart: a column facing the viewer
    li: items.find(li => li.dataset.body === n)}; });
const centre = new THREE.Box3().setFromObject(holder).getCenter(new THREE.Vector3());
const want = new THREE.Vector3(), c = new THREE.Vector3(), off = new THREE.Vector3(), to = new THREE.Vector3(), bb = new THREE.Box3();

function size() { const w = stick.clientWidth, h = stick.clientHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
size(); new ResizeObserver(size).observe(stick);

// scroll → how far apart (0..1): apart over the first third, hold, snap back near the end
const smooth = u => u * u * (3 - 2 * u), clamp = v => Math.max(0, Math.min(1, v));
const apart = p => p < .1 ? 0 : p < .42 ? smooth((p - .1) / .32) : p < .72 ? 1 : p < .84 ? 1 - smooth((p - .72) / .12) ** .6 : 0;
let s = 0;
function draw() {
  const r = box.getBoundingClientRect(), p = clamp(-r.top / (r.height - innerHeight + 48));
  s += (apart(p) - s) * .2; if (Math.abs(apart(p) - s) < 1e-3) s = apart(p);
  holder.rotation.y = -.6 + p * 1.1;
  cam.position.set(0, centre.y + (.62 - centre.y) * s, 2.3 + 1.3 * s); cam.lookAt(0, centre.y + (.6 - centre.y) * s, 0); cam.updateMatrixWorld();
  for (const q of parts) { // place each frame so the part sits at rest + out × s, whatever its parents did
    bb.makeEmpty(); q.meshes.forEach(m => bb.expandByObject(m)); bb.getCenter(off).sub(q.g.getWorldPosition(want)); // the column lines up the parts' middles, not their frames
    want.copy(q.rest).applyAxisAngle(THREE.Object3D.DEFAULT_UP, holder.rotation.y).lerp(to.copy(q.out).sub(off), s);
    const parent = q.g.parent; parent.updateWorldMatrix(true, false); q.g.position.copy(parent.worldToLocal(want.clone())); q.g.updateMatrixWorld(true);
  }
  renderer.render(scene, cam);
  // labels beside their parts once apart
  const lab = s > .85; box.classList.toggle('lab', lab);
  if (lab) for (const q of parts) { if (!q.li) continue;
    bb.makeEmpty(); q.meshes.forEach(m => bb.expandByObject(m)); bb.getCenter(c).project(cam);
    const x = (c.x + 1) / 2 * stick.clientWidth, y = (1 - c.y) / 2 * stick.clientHeight, right = x > stick.clientWidth / 2;
    q.li.style.transform = `translate(${right ? x + 60 : x - 60 - q.li.offsetWidth}px, ${y - q.li.offsetHeight}px)`; }
}
(function loop() { requestAnimationFrame(loop); const r = box.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) draw(); })(); // only while on screen
box.classList.add('on');
window.__explode = {parts: parts.length, at: () => +s.toFixed(3)}; // tests
