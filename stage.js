// The studio tour: five robots under one key light, the camera moving between them as the page scrolls.
// Scroll position maps to the camera; nothing is hijacked. Each stop holds while its caption is read.
import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

const $ = id => document.getElementById(id);
const tour = document.querySelector('.tour'), caps = [...document.querySelectorAll('.cap')];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const STOPS = caps.length;
window.__stage = true;
// Pause: freezes every robot (WCAG 2.2.2); the page's other loops read the same class.
let paused = false;
$('pause').onclick = e => { paused = !paused; document.documentElement.classList.toggle('paused', paused); e.currentTarget.textContent = paused ? 'Play motion' : 'Pause motion'; };
if (reduce) $('pause').hidden = true; // nothing moves under reduced motion

// ---------- scroll → tour position s in [0, STOPS-1] ----------
let s = 0, shown = '';
const bar = $('bar'), cnt = $('cnt'), read = $('read');
const readScroll = () => { // reads layout once, then writes only what changed (no thrash)
  const r = tour.getBoundingClientRect(), span = tour.offsetHeight - innerHeight;
  const p = Math.min(1, Math.max(0, -r.top / span));
  s = p * (STOPS - 1);
  bar.style.transform = `scaleY(${p})`; // compositor-only, no layout
  const idx = Math.round(s), on = Math.abs(s - idx) < 0.34, key = idx + '' + on;
  if (key === shown) return; shown = key;
  caps.forEach((c, i) => c.classList.toggle('on', on && i === idx));
  cnt.textContent = String(idx + 1).padStart(2, '0');
  read.style.opacity = s < 1.5 ? 1 : 0;
  canvas.style.cursor = on && idx === 3 ? 'crosshair' : '';
};
let rq = 0;
addEventListener('scroll', () => { if (!rq) rq = requestAnimationFrame(() => { rq = 0; readScroll(); }); }, {passive: true});
addEventListener('resize', readScroll);
// hold at each stop: the middle 40% of a segment moves, the rest rests
const hold = x => { const k = Math.floor(x), f = x - k, e = Math.min(1, Math.max(0, (f - 0.3) / 0.4)); return k + e * e * (3 - 2 * e); };

// ---------- renderer ----------
const canvas = $('stage');
readScroll();
let renderer;
try { renderer = new THREE.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance'}); }
catch (e) { canvas.style.display = 'none'; $('boot').classList.add('done'); throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);
scene.fog = new THREE.Fog(0x000000, 7, 16);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;
const cam = new THREE.PerspectiveCamera(32, 1, 0.05, 60);

// ---------- light: one warm key that follows the active robot, a cool rim ----------
const key = new THREE.DirectionalLight(0xfff4ea, 0);
key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
Object.assign(key.shadow.camera, {left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 0.5, far: 20});
const rim = new THREE.DirectionalLight(0x9cc4ff, 0);
scene.add(key, key.target, rim, rim.target);

// ---------- floor: matte black with a fine engineering grid fading out from the subject ----------
const floorMat = new THREE.ShaderMaterial({
  uniforms: {uFocus: {value: new THREE.Vector3()}, uFog: {value: 1}},
  vertexShader: `varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `uniform vec3 uFocus;varying vec3 vW;
  float g(vec2 p,float s){vec2 q=abs(fract(p/s-.5)-.5)/fwidth(p/s);return 1.-min(min(q.x,q.y),1.);}
  void main(){float d=length(vW.xz-uFocus.xz);float fade=exp(-d*d*.09);
   float l=g(vW.xz,.25)*.35+g(vW.xz,1.)*.65;
   vec3 c=vec3(.028,.03,.034)+vec3(.20,.22,.25)*l*fade+vec3(.05,.055,.06)*exp(-d*d*.35);
   gl_FragColor=vec4(c,1.);}`
});
const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 30), floorMat); floor.rotation.x = -Math.PI / 2; scene.add(floor);
const shadowCatch = new THREE.Mesh(new THREE.PlaneGeometry(80, 30), new THREE.ShadowMaterial({opacity: .55}));
shadowCatch.rotation.x = -Math.PI / 2; shadowCatch.position.y = .001; shadowCatch.receiveShadow = true; scene.add(shadowCatch);

// ---------- materials (one family across every robot) ----------
const shell = new THREE.MeshPhysicalMaterial({color: 0xe9e9ec, roughness: .34, metalness: 0, clearcoat: 1, clearcoatRoughness: .18});
const graphite = new THREE.MeshPhysicalMaterial({color: 0x2b2b30, roughness: .42, metalness: .65});
const glass = new THREE.MeshPhysicalMaterial({color: 0x050506, roughness: .06, metalness: .9, clearcoat: 1});
const signal = new THREE.MeshStandardMaterial({color: 0xff6a1a, emissive: 0xff5a0a, emissiveIntensity: .9, roughness: .4});
const sh = m => (m.castShadow = true, m.receiveShadow = true, m);
const cap = (r, len, m) => sh(new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(.001, len - 2 * r), 6, 16), m));
const rbox = (w, h, d, r, m) => sh(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, r), m));
const cyl = (r, h, m, seg = 28) => sh(new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m));

const ST = {Q: new THREE.Vector3(0, 0, 0), H: new THREE.Vector3(7, 0, -1.5), A: new THREE.Vector3(14, 0, 0), D: new THREE.Vector3(21, 0, -1.5), M: new THREE.Vector3(28, 0, -1)};

// ===================================================================================
// Quadruped: ANYmal-C replaying the recorded flat-terrain rollout (anymal.json).
// Isaac frame (z up, x forward) sits in a group turned -90° about x, so world = (x, z, -y).
// ===================================================================================
const D = await fetch('anymal.json').then(r => r.json());
const N = D.pos.length / 3;
const P = i => [D.pos[3 * i], D.pos[3 * i + 1], D.pos[3 * i + 2]];
const J = (i, k) => D.q[12 * i + k], F = (i, k) => D.force[4 * i + k];
const yawFree = i => { // drop heading so it always walks along +x; footprints carry the motion instead
  const q = new THREE.Quaternion(D.quat[4 * i + 1], D.quat[4 * i + 2], D.quat[4 * i + 3], D.quat[4 * i]);
  const yaw = Math.atan2(2 * (q.w * q.z + q.x * q.y), 1 - 2 * (q.y * q.y + q.z * q.z));
  return new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -yaw).multiply(q);
};
const quad = new THREE.Group(); quad.position.copy(ST.Q); scene.add(quad);
const rig = new THREE.Group(); rig.rotation.x = -Math.PI / 2; quad.add(rig);
const base = new THREE.Group(); rig.add(base);
{ // trunk: shell with graphite belly, head sensor and lit status strip
  base.add(rbox(.56, .25, .17, .05, shell));
  const belly = rbox(.44, .2, .05, .02, graphite); belly.position.z = -.09; base.add(belly);
  const head = rbox(.08, .17, .1, .03, graphite); head.position.set(.31, 0, .01); base.add(head);
  const lens = new THREE.Mesh(new THREE.BoxGeometry(.012, .12, .035), glass); lens.position.set(.352, 0, .015); base.add(lens);
  const tail = rbox(.06, .15, .09, .03, graphite); tail.position.set(-.31, 0, .01); base.add(tail);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(.3, .006, .01), signal); strip.position.set(0, .126, .04); base.add(strip);
  const strip2 = strip.clone(); strip2.position.y = -.126; base.add(strip2);
}
const HIP = {LF: [.277, .116], LH: [-.277, .116], RF: [.277, -.116], RH: [-.277, -.116]}, TH = .285, SHK = .33, FR = .03;
const limb = (len, r, m) => { const x = cap(r, len, m); x.rotation.x = Math.PI / 2; x.position.z = -len / 2; return x; };
const legs = ['LF', 'LH', 'RF', 'RH'].map(n => {
  const side = n[0] === 'L' ? 1 : -1;
  const haa = new THREE.Group(); haa.position.set(HIP[n][0], HIP[n][1], 0); base.add(haa);
  { const c = cyl(.058, .11, graphite); c.rotation.z = Math.PI / 2; haa.add(c); }
  const hfe = new THREE.Group(); hfe.position.set(0, side * .09, 0); haa.add(hfe);
  { const c = cyl(.06, .07, graphite); hfe.add(c); hfe.add(limb(TH, .038, shell)); }
  const kfe = new THREE.Group(); kfe.position.z = -TH; hfe.add(kfe);
  { const c = cyl(.045, .06, graphite); kfe.add(c); kfe.add(limb(SHK, .022, graphite)); }
  const foot = sh(new THREE.Mesh(new THREE.SphereGeometry(FR, 18, 12), graphite)); foot.position.z = -SHK; kfe.add(foot);
  return {haa, hfe, kfe, foot};
});
function pose(i) {
  base.position.set(0, 0, P(i)[2]); base.quaternion.copy(yawFree(i));
  legs.forEach((L, k) => { L.haa.rotation.x = J(i, k); L.hfe.rotation.y = J(i, 4 + k); L.kfe.rotation.y = J(i, 8 + k); L.foot.material = F(i, k) > 1 ? signal : graphite; });
}
const tmp = new THREE.Vector3();
{ // ground the rollout: its lowest foot touches the floor
  let zmin = 1e9;
  for (let i = 0; i < N; i += 2) { pose(i); quad.updateMatrixWorld(true); legs.forEach(L => { L.foot.getWorldPosition(tmp); zmin = Math.min(zmin, tmp.y); }); }
  rig.position.y = -(zmin - FR);
}
const step = []; for (let i = 0; i < N; i++) { const a = P(i), b = P((i + N - 1) % N); step.push(i ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0); }
// footprints: dropped where a foot touches down, then carried back at the walking speed
const FP = 48, prints = new THREE.InstancedMesh(new THREE.CircleGeometry(.035, 24), new THREE.MeshBasicMaterial({color: 0xff6a1a, transparent: true, opacity: .75, depthWrite: false}), FP);
prints.rotation.x = -Math.PI / 2; prints.position.y = .002; quad.add(prints);
const fp = Array.from({length: FP}, () => ({x: 0, z: 0, age: 99})); let fpN = 0;
const m4 = new THREE.Matrix4();
const dropPrint = k => { legs[k].foot.getWorldPosition(tmp); quad.worldToLocal(tmp); fp[fpN] = {x: tmp.x, z: tmp.z, age: 0}; fpN = (fpN + 1) % FP; };
const drawPrints = dx => fp.forEach((f, i) => { f.x -= dx; const sc = Math.max(0, 1 - f.age / 2.4); f.age += 1 / 50;
  m4.makeScale(sc, sc, sc).setPosition(f.x, -f.z, 0); prints.setMatrixAt(i, m4); }); // instanced mesh lives in the rotated plane: (x, -z)
prints.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

// contact schedule (rows LF, RF, LH, RH; data order is LF, LH, RF, RH)
const gaitCv = $('gait'), gx = gaitCv.getContext('2d'), ROW = [0, 2, 1, 3], WIN = 150;
const drawGait = f => {
  const d = Math.min(devicePixelRatio, 2), w = gaitCv.clientWidth, h = gaitCv.clientHeight;
  if (gaitCv.width !== w * d) { gaitCv.width = w * d; gaitCv.height = h * d; }
  gx.setTransform(d, 0, 0, d, 0, 0); gx.clearRect(0, 0, w, h);
  const lw = 26, rh = h / 4, cw = (w - lw) / WIN;
  gx.font = '11px -apple-system,Inter,sans-serif'; gx.textBaseline = 'middle';
  ['LF', 'RF', 'LH', 'RH'].forEach((n, r) => {
    gx.fillStyle = '#8e8e93'; gx.fillText(n, 0, r * rh + rh / 2);
    gx.fillStyle = 'rgba(255,255,255,.08)'; gx.fillRect(lw, r * rh + rh * .2, w - lw, rh * .6);
    gx.fillStyle = '#ff6a1a';
    for (let j = 0; j < WIN; j++) { const i = (f - WIN + 1 + j + N) % N; if (F(i, ROW[r]) > 1) gx.fillRect(lw + j * cw, r * rh + rh * .2, cw + .6, rh * .6); }
  });
};

// ===================================================================================
// Humanoid: G1-proportioned, walking a circle. Schematic gait: analytic 2-link leg IK with a
// planted stance foot (no foot slide), arms in counter-swing. Not CLIP2CONTACT output.
// ===================================================================================
const hum = new THREE.Group(); hum.position.copy(ST.H); scene.add(hum);
const body = new THREE.Group(); hum.add(body); // faces +z
const L1 = .3, L2 = .3, ANK = .055, HH = .57;
const pelvis = new THREE.Group(); body.add(pelvis);
pelvis.add(rbox(.24, .1, .15, .04, graphite));
const torso = new THREE.Group(); torso.position.y = .06; pelvis.add(torso);
{ const t = rbox(.3, .32, .18, .06, shell); t.position.y = .2; torso.add(t);
  const w = rbox(.18, .08, .14, .03, graphite); w.position.y = .03; torso.add(w);
  const panel = new THREE.Mesh(new THREE.BoxGeometry(.12, .006, .004), signal); panel.position.set(0, .26, .092); torso.add(panel);
  const neck = cyl(.035, .06, graphite); neck.position.y = .39; torso.add(neck);
  const head = rbox(.15, .17, .16, .06, shell); head.position.y = .5; torso.add(head);
  const visor = rbox(.13, .07, .02, .01, glass); visor.position.set(0, .51, .075); torso.add(visor); }
const arm = side => {
  const sh0 = new THREE.Group(); sh0.position.set(side * .2, .34, 0); torso.add(sh0);
  sh0.add(sh(new THREE.Mesh(new THREE.SphereGeometry(.05, 20, 14), graphite)));
  const up = cap(.042, .24, shell); up.position.y = -.12; sh0.add(up);
  const el = new THREE.Group(); el.position.y = -.24; sh0.add(el);
  el.add(sh(new THREE.Mesh(new THREE.SphereGeometry(.036, 16, 12), graphite)));
  const lo = cap(.034, .22, graphite); lo.position.y = -.11; el.add(lo);
  const hand = rbox(.05, .07, .04, .015, shell); hand.position.y = -.25; el.add(hand);
  sh0.rotation.z = side * .08; return {sh0, el};
};
const arms = [arm(-1), arm(1)];
const leg = side => {
  const hip = new THREE.Group(); hip.position.set(side * .09, -.04, 0); pelvis.add(hip);
  { const c = cyl(.05, .09, graphite); c.rotation.z = Math.PI / 2; hip.add(c); }
  const th = cap(.055, L1, shell); th.position.y = -L1 / 2; hip.add(th);
  const knee = new THREE.Group(); knee.position.y = -L1; hip.add(knee);
  { const c = cyl(.045, .08, graphite); c.rotation.z = Math.PI / 2; knee.add(c); }
  const sn = cap(.042, L2, graphite); sn.position.y = -L2 / 2; knee.add(sn);
  const ank = new THREE.Group(); ank.position.y = -L2; knee.add(ank);
  const foot = rbox(.09, .045, .21, .015, shell); foot.position.set(0, -ANK + .0225, .035); ank.add(foot);
  return {hip, knee, ank};
};
const hlegs = [leg(-1), leg(1)];
const ik = (dx, dy) => { // foot target relative to hip in the sagittal plane (dx forward, dy down<0); returns joint angles
  const d = Math.min(L1 + L2 - 1e-4, Math.hypot(dx, dy)), a = Math.atan2(dx, -dy);
  const b = Math.acos((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d));
  const t1 = a + b, kx = L1 * Math.sin(t1), ky = -L1 * Math.cos(t1), t2 = Math.atan2(dx - kx, -(dy - ky));
  return [t1, t2];
};
const GT = 1.15, STRIDE = .44, LIFT = .07, RAD = 1.1, V = STRIDE / (GT / 2);
const ring = new THREE.Mesh(new THREE.RingGeometry(RAD - .004, RAD + .004, 160), new THREE.MeshBasicMaterial({color: 0x3a3a40}));
ring.rotation.x = -Math.PI / 2; ring.position.y = .002; hum.add(ring);
let hT = 0;
function humPose(t) {
  const phi = V * t / RAD;
  body.position.set(RAD * Math.cos(phi), 0, RAD * Math.sin(phi)); body.rotation.y = -phi;
  const ph = (t / GT) % 1, bob = .012 * Math.cos(4 * Math.PI * ph);
  pelvis.position.y = HH + bob; pelvis.rotation.z = .035 * Math.sin(2 * Math.PI * ph); torso.rotation.y = .1 * Math.sin(2 * Math.PI * ph);
  hlegs.forEach((L, k) => {
    const p = (ph + k * .5) % 1; let x, y = 0;
    if (p < .5) x = STRIDE / 2 - STRIDE * (p / .5);
    else { const u = (p - .5) / .5, e = u * u * (3 - 2 * u); x = -STRIDE / 2 + STRIDE * e; y = LIFT * Math.sin(Math.PI * u); }
    const [t1, t2] = ik(x, -(HH + bob + .04 - ANK - y));
    L.hip.rotation.x = -t1; L.knee.rotation.x = -(t2 - t1); L.ank.rotation.x = t2;
    const sw = Math.sin(2 * Math.PI * (p + .25)); // arm opposite to its leg
    arms[k].sh0.rotation.x = .32 * sw; arms[k].el.rotation.x = -.35 - .15 * Math.max(0, sw);
  });
}

// ===================================================================================
// Arm: the robot-world-model arm (env.py), link for link: planar 3-link, 0.13 / 0.11 / 0.08 m,
// hinges about the vertical, link colours from the MJCF. Scaled ×3.6 to read on screen.
// MPPI runs here on its exact kinematics; the grey fan is its sampled rollouts.
// ===================================================================================
const ARM = new THREE.Group(); ARM.position.copy(ST.A); scene.add(ARM);
const SC = 3.6, LK = [.13, .11, .08].map(l => l * SC), TOP = .62, LIM = [85, 75, 75].map(d => d * Math.PI / 180);
{ const ped = cyl(.16, TOP, graphite, 48); ped.position.y = TOP / 2; ARM.add(ped);
  const baseC = cyl(.09, .08, new THREE.MeshPhysicalMaterial({color: 0x8c8c99, roughness: .3, metalness: .6}), 32); baseC.position.y = TOP + .04; ARM.add(baseC); }
const LC = [0x40bfff, 0xff8c33, 0x80ff80].map(c => new THREE.MeshPhysicalMaterial({color: c, roughness: .3, clearcoat: 1, clearcoatRoughness: .12}));
const joints = []; let parent = ARM;
LK.forEach((len, i) => {
  const j = new THREE.Group(); j.position.set(i ? LK[i - 1] : 0, i ? 0 : TOP + .1, 0); parent.add(j);
  const hub = cyl(.045, .07, graphite); j.add(hub);
  const l = cap(.03, len, LC[i]); l.rotation.z = Math.PI / 2; l.position.x = len / 2; j.add(l);
  joints.push(j); parent = j;
});
{ const tip = sh(new THREE.Mesh(new THREE.SphereGeometry(.035, 18, 12), graphite)); tip.position.x = LK[2]; joints[2].add(tip); }
const goal = new THREE.Group(); ARM.add(goal);
goal.add(new THREE.Mesh(new THREE.SphereGeometry(.035, 18, 12), signal));
{ const r = new THREE.Mesh(new THREE.RingGeometry(.06, .072, 48), new THREE.MeshBasicMaterial({color: 0xff6a1a, transparent: true, opacity: .6})); r.rotation.x = -Math.PI / 2; r.position.y = -.09; goal.add(r); }
const fk = (q, out) => { let a = 0, x = 0, z = 0; for (let i = 0; i < 3; i++) { a += q[i]; x += LK[i] * Math.cos(a); z -= LK[i] * Math.sin(a); } out[0] = x; out[1] = z; return out; };
const K = 48, HZ = 14, DTc = .06, SIG = .9, LAM = .05, UMAX = 2.5;
const q = [.4, -.8, .6], U = Array.from({length: HZ}, () => [0, 0, 0]);
const eps = new Float32Array(K * HZ * 3), cost = new Float32Array(K), tips = new Float32Array(K * HZ * 2);
const fan = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({color: 0xb4b4bc, transparent: true, opacity: .45}));
fan.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(K * (HZ - 1) * 6), 3)); fan.frustumCulled = false; ARM.add(fan);
const best = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({color: 0xff6a1a}));
best.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(HZ * 3), 3)); best.frustumCulled = false; ARM.add(best);
const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
let G = [0, 0], goalT = 0;
const newGoal = () => { // sample a reachable pose, so every target can be hit inside the joint limits
  G = fk(LIM.map(l => (Math.random() * 2 - 1) * l * .8), [0, 0]); goal.position.set(G[0], TOP + .1, G[1]); goalT = 0; };
newGoal();
function mppi() {
  const qs = [0, 0, 0], tp = [0, 0];
  let cmin = Infinity;
  for (let k = 0; k < K; k++) {
    qs[0] = q[0]; qs[1] = q[1]; qs[2] = q[2]; let c = 0;
    for (let h = 0; h < HZ; h++) for (let i = 0; i < 3; i++) {
      const e = eps[(k * HZ + h) * 3 + i] = SIG * gauss(), u = U[h][i] + e;
      const nq = qs[i] + u * DTc; qs[i] = Math.max(-LIM[i], Math.min(LIM[i], nq)); c += 4 * Math.abs(nq - qs[i]); // pushing into a joint limit costs
      if (i === 2) { fk(qs, tp); tips[(k * HZ + h) * 2] = tp[0]; tips[(k * HZ + h) * 2 + 1] = tp[1];
        const dx = tp[0] - G[0], dz = tp[1] - G[1]; c += (dx * dx + dz * dz) * (h === HZ - 1 ? 8 : 1) + .002 * (U[h][0] ** 2 + U[h][1] ** 2 + U[h][2] ** 2); }
    }
    cost[k] = c; cmin = Math.min(cmin, c);
  }
  let wsum = 0, kb = 0; for (let k = 0; k < K; k++) { cost[k] = Math.exp(-(cost[k] - cmin) / LAM); wsum += cost[k]; if (cost[k] === 1) kb = k; }
  for (let h = 0; h < HZ; h++) for (let i = 0; i < 3; i++) { let a = 0; for (let k = 0; k < K; k++) a += cost[k] * eps[(k * HZ + h) * 3 + i]; U[h][i] = Math.max(-UMAX, Math.min(UMAX, U[h][i] + a / wsum)); }
  for (let i = 0; i < 3; i++) q[i] = Math.max(-LIM[i], Math.min(LIM[i], q[i] + U[0][i] * DTc));
  U.push(U.shift().fill(0));
  const fa = fan.geometry.attributes.position.array, y = TOP + .1; let o = 0;
  for (let k = 0; k < K; k++) for (let h = 0; h < HZ - 1; h++) { const a = (k * HZ + h) * 2, b = a + 2;
    fa[o++] = tips[a]; fa[o++] = y; fa[o++] = tips[a + 1]; fa[o++] = tips[b]; fa[o++] = y; fa[o++] = tips[b + 1]; }
  fan.geometry.attributes.position.needsUpdate = true;
  const ba = best.geometry.attributes.position.array; for (let h = 0; h < HZ; h++) { ba[h * 3] = tips[(kb * HZ + h) * 2]; ba[h * 3 + 1] = y + .002; ba[h * 3 + 2] = tips[(kb * HZ + h) * 2 + 1]; }
  best.geometry.attributes.position.needsUpdate = true;
  joints.forEach((j, i) => j.rotation.y = q[i]);
  fk(q, tp); return Math.hypot(tp[0] - G[0], tp[1] - G[1]);
}
console.assert(Math.abs(fk([0, 0, 0], [0, 0])[0] - (LK[0] + LK[1] + LK[2])) < 1e-9, 'arm FK: straight arm must reach the summed link length');
// Click or drag on the floor at the arm stop to place the target; auto targets pause for 6 s after.
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(TOP + .1)), hit = new THREE.Vector3();
const REACH = LK[0] + LK[1] + LK[2];
const placeGoal = e => {
  if (Math.round(s) !== 3 || !caps[3].classList.contains('on')) return false;
  const r = canvas.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
  ray.setFromCamera(ndc, cam);
  if (!ray.ray.intersectPlane(plane, hit)) return false;
  ARM.worldToLocal(hit);
  const d = Math.hypot(hit.x, hit.z), c = Math.min(.95 * REACH, Math.max(.25 * REACH, d)) / (d || 1);
  G = [hit.x * c, hit.z * c]; goal.position.set(G[0], TOP + .1, G[1]); goalT = -6;
  if (reduce) for (let i = 0; i < 150; i++) mppi(); // reduced motion: jump to the settled pose, no animation
  return true;
};
let dragging = false;
canvas.addEventListener('pointerdown', e => { dragging = placeGoal(e) && e.pointerType === 'mouse'; });
addEventListener('pointermove', e => { if (dragging && e.buttons === 1) placeGoal(e); }, {passive: true});
addEventListener('pointerup', () => dragging = false);

// ===================================================================================
// Drone: ModLab's tiny UAV with its 360° camera pod. The ring marks the time-synced sample schedule.
// ===================================================================================
const DR = new THREE.Group(); DR.position.copy(ST.D); scene.add(DR);
const craft = new THREE.Group(); craft.scale.setScalar(2.2); craft.position.y = 1.15; DR.add(craft);
craft.add(rbox(.16, .05, .2, .022, shell));
{ const top = rbox(.1, .02, .12, .008, graphite); top.position.y = .033; craft.add(top);
  const led = new THREE.Mesh(new THREE.BoxGeometry(.04, .004, .004), signal); led.position.set(0, .01, .101); craft.add(led); }
const props = [];
[[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz], i) => {
  const a = Math.atan2(sz, sx), armM = cap(.009, .17, graphite); armM.rotation.z = Math.PI / 2; armM.rotation.y = -a;
  armM.position.set(sx * .06, 0, sz * .06); craft.add(armM);
  const m = cyl(.018, .03, graphite); m.position.set(sx * .12, .012, sz * .12); craft.add(m);
  const guard = new THREE.Mesh(new THREE.TorusGeometry(.068, .004, 8, 48), shell); guard.rotation.x = Math.PI / 2; guard.position.set(sx * .12, .03, sz * .12); sh(guard); craft.add(guard);
  const p = new THREE.Group(); p.position.set(sx * .12, .032, sz * .12); craft.add(p);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(.12, .002, .012), graphite); p.add(blade);
  const blur = new THREE.Mesh(new THREE.CircleGeometry(.062, 40), new THREE.MeshBasicMaterial({color: 0x9a9aa2, transparent: true, opacity: .1, depthWrite: false, side: THREE.DoubleSide}));
  blur.rotation.x = -Math.PI / 2; p.add(blur); p.userData.dir = i % 3 ? 1 : -1; props.push(p);
});
const pod = new THREE.Group(); pod.position.y = -.045; craft.add(pod);
pod.add(sh(new THREE.Mesh(new THREE.SphereGeometry(.028, 24, 16), graphite)));
[-1, 1].forEach(s => { const l = new THREE.Mesh(new THREE.SphereGeometry(.014, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), glass); l.rotation.z = -s * Math.PI / 2; l.position.x = s * .024; pod.add(l); });
const ticks = new THREE.InstancedMesh(new THREE.BoxGeometry(.004, .004, .012), new THREE.MeshBasicMaterial({color: 0xffffff}), 40);
for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; m4.makeRotationY(-a).setPosition(.075 * Math.cos(a), 0, .075 * Math.sin(a)); ticks.setMatrixAt(i, m4); ticks.setColorAt(i, new THREE.Color(0x3a3a40)); }
pod.add(ticks);
const lit = new THREE.Color(0xff6a1a), off = new THREE.Color(0x3a3a40);

// ===================================================================================
// M20: DEEP Robotics' wheeled-legged quadruped, schematic. It drives a planned loop around two
// obstacles; the bright stretch ahead of it is the MPC's 20-step horizon. Motion illustrative.
// ===================================================================================
const M20 = new THREE.Group(); M20.position.copy(ST.M); scene.add(M20);
const rover = new THREE.Group(); M20.add(rover); // faces +x
const BH = .4, WR = .075;
{ const b = rbox(.56, .15, .3, .05, shell); b.position.y = BH; rover.add(b);
  const belly = rbox(.46, .05, .24, .02, graphite); belly.position.y = BH - .09; rover.add(belly);
  const lid = rbox(.18, .02, .2, .008, graphite); lid.position.set(-.05, BH + .085, 0); rover.add(lid);
  const eye = rbox(.035, .08, .22, .015, glass); eye.position.set(.29, BH + .01, 0); rover.add(eye);
  const led = new THREE.Mesh(new THREE.BoxGeometry(.004, .006, .16), signal); led.position.set(.305, BH + .06, 0); rover.add(led); }
const seg = (a, b, r, m) => { const d = new THREE.Vector3().subVectors(b, a), c = cap(r, d.length(), m);
  c.position.copy(a).addScaledVector(d, .5); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return c; };
const wheels = [];
[[.21, .2], [.21, -.2], [-.21, .2], [-.21, -.2]].forEach(([x, z]) => {
  const hip = new THREE.Vector3(x, BH - .02, z), knee = new THREE.Vector3(x - .1, BH - .17, z), foot = new THREE.Vector3(x, WR, z);
  rover.add(seg(hip, knee, .035, shell), seg(knee, foot, .026, graphite));
  const kc = cyl(.04, .06, graphite); kc.rotation.x = Math.PI / 2; kc.position.copy(knee); rover.add(kc);
  const w = new THREE.Group(); w.position.set(x, WR, z + Math.sign(z) * .045); rover.add(w);
  const tire = cyl(WR, .045, graphite, 32); tire.rotation.x = Math.PI / 2; w.add(tire);
  const hub = rbox(.08, .03, .05, .01, shell); hub.position.z = Math.sign(z) * .002; w.add(hub); // the bar shows the spin
  wheels.push(w);
});
const obst = [[-.15, .1, .45, .4], [.8, -.2, .34, .34]];
obst.forEach(([x, z, w, d]) => { const o = rbox(w, .32, d, .03, graphite); o.position.set(x, .16, z); M20.add(o); });
const route = new THREE.CatmullRomCurve3([[-1.6, 0, -.3], [-1.1, 0, .85], [.3, 0, .95], [1.7, 0, .7], [2, 0, -.4], [1.1, 0, -.95], [-.1, 0, -.55], [-1.1, 0, -.95]]
  .map(v => new THREE.Vector3(...v).multiplyScalar(.75)), true, 'centripetal');
const RL = route.getLength(), path = new THREE.Line(new THREE.BufferGeometry().setFromPoints(route.getSpacedPoints(240)),
  new THREE.LineBasicMaterial({color: 0xff6a1a, transparent: true, opacity: .6}));
path.position.y = .004; M20.add(path);
// the MPC horizon as 20 dots (WebGL lines are 1 px, too thin to read)
const HOR = 20, horizon = new THREE.InstancedMesh(new THREE.CircleGeometry(.03, 16), new THREE.MeshBasicMaterial({color: 0xff6a1a}), HOR);
horizon.rotation.x = -Math.PI / 2; horizon.position.y = .006; horizon.frustumCulled = false; M20.add(horizon);
let mU = .1;
const roverPose = () => {
  route.getPointAt(mU, rover.position); const tg = route.getTangentAt(mU);
  rover.rotation.y = Math.atan2(-tg.z, tg.x);
  for (let h = 0; h < HOR; h++) { route.getPointAt((mU + .03 + h * .006) % 1, tmp); const sc = 1 - h / HOR * .6;
    horizon.setMatrixAt(h, m4.makeScale(sc, sc, sc).setPosition(tmp.x, -tmp.z, 0)); } // rotated plane: (x, -z)
  horizon.instanceMatrix.needsUpdate = true;
};
roverPose();

// ---------- camera stops: [station, camera offset, look offset] ----------
const STOP = [
  [ST.Q, [2.3, 1.05, 3.3], [0, .32, 0]],
  [ST.Q, [-1.85, .62, 2.25], [.05, .3, 0]],
  [ST.H, [-.7, 1.75, 6.2], [-.7, .66, 0]],
  [ST.A, [.35, 3.1, 2.5], [.35, .55, -.05]],
  [ST.D, [1.9, 1.75, 3.3], [0, 1.1, 0]],
  [ST.M, [.15, 5.4, 6.5], [.15, 0, -.1], true], // true: wide scene, back off on narrow desktop frames
];
let W = 0, Hh = 0, phone = false;
const camP = new THREE.Vector3(), camT = new THREE.Vector3(), vA = new THREE.Vector3(), vB = new THREE.Vector3(), focus = new THREE.Vector3();
const back = i => phone ? 1.5 : STOP[i][3] ? Math.max(1, (1.6 / cam.aspect) ** 2) : 1;
const at = (i, w) => w === 'p' ? vA.copy(STOP[i][0]).add(new THREE.Vector3(...STOP[i][1]).multiplyScalar(back(i))) : vB.copy(STOP[i][0]).add(new THREE.Vector3(...STOP[i][2]));
const pose0 = () => { const x = reduce ? Math.round(s) : hold(s), k = Math.min(STOPS - 2, Math.floor(x)), f = x - k;
  const p = at(k, 'p').clone().lerp(at(k + 1, 'p'), f), t = at(k, 't').clone().lerp(at(k + 1, 't'), f); return [p, t]; };

const size = () => {
  const r = canvas.parentElement.getBoundingClientRect(); W = r.width; Hh = r.height; phone = W < 1000; // below this the caption sits at the bottom (matches the CSS)
  renderer.setSize(W, Hh, false); cam.aspect = W / Hh; cam.fov = phone ? 44 : 32;
  // text owns the left (desktop) or the bottom (phone); shift the frame so the robot sits in the free space
  if (phone) cam.setViewOffset(W, Hh, 0, Hh * .2, W, Hh); else cam.setViewOffset(W, Hh, -W * (W < 1200 ? .2 : .17), 0, W, Hh);
  cam.updateProjectionMatrix();
};
new ResizeObserver(size).observe(canvas.parentElement); size();

let mx = 0, my = 0, pmx = 0, pmy = 0;
addEventListener('pointermove', e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; }, {passive: true});
let visible = true;
new IntersectionObserver(es => visible = es[0].isIntersecting).observe(tour);

// ---------- loop ----------
let armErr = 0, dT = .6 / .18, qf = 0, acc = 0, mAcc = 0, last = performance.now(), t0 = last, armT = 0;
pose(0); humPose(0); drawGait(0);
if (reduce) for (let i = 0; i < 150; i++) mppi(); // reduced motion: settle once on a target, then hold still
[camP, camT].forEach((v, i) => v.copy(pose0()[i]));
let frames = 0;
function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (!visible || document.hidden) return;
  // studio light comes up over the first second
  const up = Math.min(1, (now - t0) / 900), e = 1 - Math.pow(1 - up, 3);
  key.intensity = 3.2 * e; rim.intensity = 1.6 * e; scene.environmentIntensity = .55 * e;
  const [p, t] = pose0(), k = reduce ? 1 : 1 - Math.exp(-dt * 6);
  camP.lerp(p, k); camT.lerp(t, k);
  pmx += (mx - pmx) * .05; pmy += (my - pmy) * .05;
  cam.position.copy(camP).add(vA.set(pmx * .35, -pmy * .2, 0)); cam.lookAt(camT);
  focus.copy(camT); floorMat.uniforms.uFocus.value.copy(focus);
  scene.fog.near = Math.max(7, camP.distanceTo(camT) - .5); scene.fog.far = scene.fog.near + 9; // a far-backed camera keeps its subject out of the fog
  key.position.copy(focus).add(vB.set(2.5, 5.5, 3)); key.target.position.copy(focus);
  rim.position.copy(focus).add(vB.set(-3, 2.5, -4)); rim.target.position.copy(focus);
  const near = st => st.distanceTo(focus) < 6, live = !reduce && !paused;
  // quadruped: advance the recording at 50 steps per second
  if (near(ST.Q) && live) {
    acc += dt * 50;
    while (acc >= 1) { acc -= 1; const prev = qf; qf = (qf + 1) % N; pose(qf); quad.updateMatrixWorld(true);
      for (let k2 = 0; k2 < 4; k2++) if (F(qf, k2) > 1 && F(prev, k2) <= 1) dropPrint(k2);
      drawPrints(step[qf]); prints.instanceMatrix.needsUpdate = true; }
    if (Math.round(s) === 1) drawGait(qf);
    $('rt').textContent = String(qf).padStart(3, '0'); $('rs').textContent = [0, 1, 2, 3].filter(k2 => F(qf, k2) > 1).length + '/4';
  }
  if (near(ST.H) && live) { hT += dt; humPose(hT); }
  if (near(ST.A)) { mAcc += dt; armT += dt; goalT += dt;
    if (mAcc > 1 / 30 && live) { mAcc = 0; const err = armErr = mppi(); if ((err < .03 && goalT > 1.2) || goalT > 4.5) newGoal(); }
    if (live) goal.children[1].scale.setScalar(1 + .15 * Math.sin(armT * 4)); }
  if (near(ST.D)) { if (live) dT += dt; const tt = dT; // own clock, so pausing freezes it in place
    craft.position.y = 1.15 + .035 * Math.sin(tt * 1.3); craft.rotation.y = tt * .18;
    craft.rotation.z = .03 * Math.sin(tt * .9); craft.rotation.x = .025 * Math.sin(tt * 1.1);
    if (live) props.forEach(pr => pr.rotation.y += pr.userData.dir * dt * 60);
    if (live) { const n = Math.floor(tt * 10) % 40; for (let i = 0; i < 40; i++) ticks.setColorAt(i, (i - n + 40) % 40 < 6 ? lit : off); ticks.instanceColor.needsUpdate = true; } }
  if (near(ST.M) && live) { const v = .55; mU = (mU + v * dt / RL) % 1; roverPose(); wheels.forEach(w => w.rotation.z -= v * dt / WR); }
  renderer.render(scene, cam);
  if (++frames === 2) $('boot').classList.add('done');
}
requestAnimationFrame(tick);
window.__stageInfo = () => ({stops: STOPS, s, hold: hold(s), cam: cam.position.toArray(), qf, mU, paused, frames, goal: G.slice(), goalT, armErr});
