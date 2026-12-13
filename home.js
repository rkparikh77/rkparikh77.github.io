// Home: the name, and where to go from here. Sweep the pointer fast across the name, or click a letter, and it
// flies off, falls and comes to rest on the bottom edge of the window. Then the robots put the name back:
//   an ANYmal C walks to a letter and carries it on its back; a Skydio X2 lifts another and drops it by an arm;
//   a Franka Panda at each bottom corner picks up whatever is within its reach and sets it back in place.
// The page is the wall behind them: the camera is straight-on and orthographic, so one metre is K pixels and a
// robot's hand lines up with the page's own (DOM) letters. All models are real ones baked from MuJoCo Menagerie
// (robots.js). The ANYmal's gait is the recorded Isaac Lab rollout the work page also replays (anymal.json).
// index.html loads this only with WebGL and without reduced motion; in a window too small for the arms
// (see measure) nothing is shown and nothing can be knocked off.
import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {loadRobot} from './robots.js';

const root = document.documentElement, canvas = document.getElementById('arms'), note = document.getElementById('note');
const pieces = [...document.querySelectorAll('h1 .p')].map(el => ({el, hx: 0, hy: 0, w: 0, h: 0, x: 0, y: 0, a: 0, vx: 0, vy: 0, va: 0, state: 'home', side: -1, rest: 0, claim: null}));

const renderer = new THREE.WebGLRenderer({canvas, antialias: true, alpha: true});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(0, 1, 1, 0, -50, 50); // world = metres, x right, y up, floor at y = 0
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .55;
const key = new THREE.DirectionalLight(0xfff4e8, 2.6); key.position.set(-.5, .9, .8); scene.add(key);
const fill = new THREE.DirectionalLight(0xbcd2ff, .6); fill.position.set(.8, -.2, .5); scene.add(fill);

const paint = new THREE.MeshPhysicalMaterial({vertexColors: true, roughness: .42, clearcoat: .45, clearcoatRoughness: .3});
const [mkPanda, mkAnymal, mkX2, GAIT] = await Promise.all([loadRobot('panda', paint), loadRobot('anymal', paint), loadRobot('x2', paint, .9),
  fetch('/anymal.json').then(r => r.json())]);

// ---------- geometry of the page ----------
let W = 0, H = 0, K = 0, on = false, now = 0, lastMess = -9;
const FLOOR = 6;                                   // px the floor sits above the bottom edge
const ext = p => Math.abs(Math.cos(p.a)) * p.h / 2 + Math.abs(Math.sin(p.a)) * p.w / 2; // half height of a letter as it lies
const X = p => p.hx + p.x, Y = p => p.hy + p.y;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const ease = u => u * u * u * (u * (u * 6 - 15) + 10); // minimum jerk

// ===================================================================================
// Arms: Franka Panda, working in its own sagittal plane (joints 2, 4, 6), which is the page. The hand's pose in
// that plane is (u forward from the base, v up from the floor, p pitch), solved by damped least squares on a
// finite-difference Jacobian of the model's own forward kinematics.
// ===================================================================================
const QLIM = [[-1.76, 1.76], [-3.07, -.07], [-.02, 3.75]], QJ = ['joint2', 'joint4', 'joint6'], REST = {u: .25, v: .16, p: -Math.PI / 2};
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
const ARMS = [-1, 1].map(side => {
  const R = mkPanda(), holder = new THREE.Group(), tcp = new THREE.Object3D();
  R.root.rotation.x = -Math.PI / 2; holder.add(R.root); if (side > 0) holder.rotation.y = Math.PI; scene.add(holder); // z up → y up; the right arm faces left
  tcp.position.z = .1034; R.body('hand').add(tcp);                                                                     // between the fingertips
  ['joint1', 'joint3', 'joint5'].forEach(j => R.set(j, 0)); R.set('joint7', .785);                                      // fingers open across the page, one in front of a letter and one behind
  return {side, R, holder, tcp, q: [-.2, -2.3, 2.2], pose: {...REST}, queue: [], seg: null, open: 1, grip: 1, piece: null, busy: false, off: [0, 0]};
});
function fk(A, out) {
  QJ.forEach((j, i) => A.R.set(j, A.q[i])); A.holder.updateMatrixWorld(true);
  A.tcp.getWorldPosition(v1); A.tcp.getWorldDirection(v2);
  out.u = -A.side * (v1.x - A.holder.position.x); out.v = v1.y - A.holder.position.y; out.p = Math.atan2(v2.y, -A.side * v2.x); return out;
}
const WP = .12, f0 = {}, f1 = {}; // a radian of pitch error weighs as 12 cm: position first, pitch as far as the reach allows
function ik(A, T, iters = 3) {
  for (let it = 0; it < iters; it++) {
    fk(A, f0); const e = [T.u - f0.u, T.v - f0.v, WP * wrap(T.p - f0.p)];
    if (Math.hypot(e[0], e[1]) < 2e-4 && Math.abs(e[2]) < 1e-3) break;
    const J = [[], [], []], d = 1e-3;
    for (let j = 0; j < 3; j++) { A.q[j] += d; fk(A, f1); A.q[j] -= d; J[0][j] = (f1.u - f0.u) / d; J[1][j] = (f1.v - f0.v) / d; J[2][j] = WP * wrap(f1.p - f0.p) / d; }
    // (JᵀJ + λ²I) dq = Jᵀe, 3 × 3 by Cramer's rule
    const M = [0, 1, 2].map(r => [0, 1, 2].map(c => J[0][r] * J[0][c] + J[1][r] * J[1][c] + J[2][r] * J[2][c] + (r === c ? 4e-4 : 0)));
    const b = [0, 1, 2].map(r => J[0][r] * e[0] + J[1][r] * e[1] + J[2][r] * e[2]);
    const det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
    const D = det(M);
    for (let j = 0; j < 3; j++) { const Mj = M.map((r, i) => r.map((c, k) => k === j ? b[i] : c)), dq = Math.max(-.25, Math.min(.25, det(Mj) / D));
      A.q[j] = Math.max(QLIM[j][0], Math.min(QLIM[j][1], A.q[j] + dq)); }
  }
  return fk(A, f0);
}
// self-check: from the rest pose the solver must put the hand on points across the working area (3 mm)
const IKCHECK = [[.45, .06, -1.57], [.58, .3, -1.57], [.4, .45, -1.57], [.62, .62, -1.57], [.74, .6, -1.2]].map(([u, v, p]) => {
  const A = ARMS[0]; A.q = [-.2, -2.3, 2.2]; const f = ik(A, {u, v, p}, 60); return +(Math.hypot(f.u - u, f.v - v) * 1000).toFixed(2); });
console.assert(IKCHECK.every(e => e < 3), 'Panda IK self-check failed (mm):', IKCHECK);
ARMS.forEach(A => { A.q = [-.2, -2.3, 2.2]; ik(A, REST, 60); });

// page px ↔ an arm's plane
const armUV = (A, px, py) => ({u: -A.side * (px / K - A.holder.position.x), v: (H - FLOOR - py) / K});
const tcpPage = A => { A.tcp.getWorldPosition(v1); return [v1.x * K, H - v1.y * K]; };
const go = (A, to, done, T) => A.queue.push({to, done, T});
const inZone = (A, p) => { const {u} = armUV(A, X(p), Y(p)); return u > .3 && u < .56; }; // floor an arm can pick from
const armOf = p => ARMS[p.side < 0 ? 0 : 1];

function armTask(A, p, gx, gy) { // pick the letter at page point (gx, gy), set it back at its home
  A.busy = true; A.piece = p; p.claim = A;
  const g = armUV(A, gx, gy), hgy = p.hy - p.h * .22, h = armUV(A, p.hx, hgy), D = -Math.PI / 2;
  const quit = () => { A.queue.length = 0; p.claim = null; A.piece = null; go(A, REST, () => A.busy = false); };
  go(A, {u: g.u, v: g.v + .12, p: D}, () => { A.open = 1; });
  go(A, {u: g.u, v: g.v, p: D}, () => { if (p.state === 'held' || Math.hypot(X(p) - gx, Y(p) - gy) > 30) return quit(); // it was knocked away again
    const t = tcpPage(A); p.state = 'held'; p.holder = A; A.off = [X(p) - t[0], Y(p) - t[1]]; A.open = 0; });
  go(A, {u: g.u, v: g.v, p: D}, null, .22);                                  // fingers close
  go(A, {u: g.u, v: Math.max(g.v + .16, .3), p: D});
  go(A, {u: h.u, v: h.v + .09, p: D});
  go(A, {u: h.u, v: h.v, p: D}, () => { p.state = 'back'; p.claim = null; A.piece = null; A.open = 1; });
  go(A, {u: h.u, v: h.v, p: D}, null, .2);                                   // fingers open
  go(A, {u: h.u, v: h.v + .1, p: D});
  go(A, REST, () => A.busy = false);
}
function armStep(A, dt) {
  if (!A.busy && now - lastMess > .5) { // anything of mine lying in reach, or riding a parked ANYmal?
    const mine = pieces.filter(p => p.side === A.side && !p.claim && p.state === 'loose' && p.rest > .3 && inZone(A, p));
    if (mine.length) { const p = mine[0]; armTask(A, p, X(p), Y(p) - ext(p) * .35); }
    else if (DOG.state === 'wait' && DOG.piece.side === A.side && DOG.piece.state === 'riding' && DOG.t > .25) { const p = DOG.piece; armTask(A, p, X(p), Y(p) - p.h * .22); }
  }
  if (!A.seg && A.queue.length) { const s = A.seg = A.queue.shift(); s.from = {...A.pose}; s.t = 0;
    s.T = s.T || Math.max(.28, Math.hypot(s.to.u - s.from.u, s.to.v - s.from.v) / .85); }
  if (A.seg) { const s = A.seg; s.t += dt; const k = ease(Math.min(1, s.t / s.T));
    for (const c of 'uvp') A.pose[c] = s.from[c] + (s.to[c] - s.from[c]) * k;
    if (s.t >= s.T) { A.seg = null; s.done && s.done(); } }
  ik(A, A.pose);
  A.grip += (A.open - A.grip) * (1 - Math.exp(-dt * 16)); const f = .008 + .032 * A.grip; A.R.set('finger_joint1', f); A.R.set('finger_joint2', f);
}

// ===================================================================================
// ANYmal C: walks along the floor replaying the recorded rollout's joints; standing, it eases to the rollout's
// mean pose. To fetch a letter it stops over it, the letter hops onto its back, and it parks by the letter's arm.
// ===================================================================================
const SQ = .36, N = GAIT.pos.length / 3, LEGS = ['LF', 'LH', 'RF', 'RH']; // drawn at 36 % so it fits under the name
const qMean = Array.from({length: 12}, (_, k) => { let s = 0; for (let i = 0; i < N; i++) s += GAIT.q[12 * i + k]; return s / N; });
const zMean = (() => { let s = 0; for (let i = 0; i < N; i++) s += GAIT.pos[3 * i + 2]; return s / N; })();
const DOG = (() => {
  const R = mkAnymal(), holder = new THREE.Group(); R.root.rotation.x = -Math.PI / 2; R.root.scale.setScalar(SQ); holder.add(R.root); scene.add(holder); holder.position.z = 1;
  return {R, holder, base: R.frame('base'), x: 0, dir: 1, yaw: -.3, f: 0, walk: 0, state: 'idle', piece: null, t: 0, back: 0, lift: 0};
})();
const qy = new THREE.Quaternion(), qI = new THREE.Quaternion(), zAxis = new THREE.Vector3(0, 0, 1);
function dogPose(D) {
  const i = Math.floor(D.f) % N, w = D.walk;
  LEGS.forEach((l, k) => ['HAA', 'HFE', 'KFE'].forEach((j, r) => D.R.set(`${l}_${j}`, qMean[4 * r + k] + (GAIT.q[12 * i + 4 * r + k] - qMean[4 * r + k]) * w)));
  const q = GAIT.quat, o = 4 * i; qy.set(q[o + 1], q[o + 2], q[o + 3], q[o]); // heading dropped: it always walks along the floor
  const yaw = Math.atan2(2 * (qy.w * qy.z + qy.x * qy.y), 1 - 2 * (qy.y * qy.y + qy.z * qy.z));
  D.base.quaternion.setFromAxisAngle(zAxis, -yaw).multiply(qy).slerp(qI, 1 - w);
  D.base.position.set(0, 0, zMean + (GAIT.pos[3 * i + 2] - zMean) * w);
}
{ // stand it on the floor: lowest point of the standing pose at y = 0; note the height of its back
  dogPose(DOG); DOG.holder.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(DOG.holder);
  DOG.lift = -b.min.y; DOG.back = (zMean + .13) * SQ + DOG.lift;
}
const DOGV = .42; // m/s on the page
function dogStep(D, dt) {
  D.t += dt; let tx = W * .39, p = D.piece;
  if (D.state === 'idle') {
    const c = pieces.filter(p => p.state === 'loose' && p.rest > .3 && !p.claim && !inZone(armOf(p), p));
    if (c.length && now - lastMess > .5) { p = D.piece = c.reduce((b, p) => Math.abs(X(p) - D.x) < Math.abs(X(b) - D.x) ? p : b); p.claim = D; D.state = 'go'; }
  }
  if (D.state === 'go') { if (p.state !== 'loose') { p.claim = null; D.piece = null; D.state = 'idle'; } else { tx = X(p); if (Math.abs(tx - D.x) < 3 && p.rest > .2) { p.state = 'riding'; D.state = 'load'; D.t = 0; } } }
  else if (D.state === 'load') { tx = D.x; if (D.t > .55) D.state = 'carry'; }
  else if (D.state === 'carry' || D.state === 'wait') { const A = armOf(p); tx = (A.holder.position.x - A.side * .5) * K;
    if (D.state === 'carry' && Math.abs(tx - D.x) < 3) { D.state = 'wait'; D.t = 0; }
    if (p.state !== 'riding') { D.piece = null; D.state = 'idle'; } }
  const dx = tx - D.x, v = Math.sign(dx) * Math.min(DOGV * K, Math.abs(dx) * 4), moving = Math.abs(dx) > 2;
  D.x += v * dt; if (moving) D.dir = Math.sign(dx);
  D.walk += ((moving ? 1 : 0) - D.walk) * (1 - Math.exp(-dt * 7));
  D.f += Math.abs(v) / K / SQ / .0161 * dt; // one rollout frame is 1.61 cm of travel, so the feet do not slide
  const want = D.dir > 0 ? -.3 : Math.PI + .3; D.yaw += (want - D.yaw) * (1 - Math.exp(-dt * 7)); // nose a little towards the camera
  dogPose(D); D.holder.rotation.y = D.yaw; D.holder.position.set(D.x / K, D.lift + FLOOR / K, 1);
}

// ===================================================================================
// Skydio X2: flies to a letter, lifts it, and lets it go over the floor in front of the letter's arm.
// ===================================================================================
const SD = .34;
const UAV = (() => {
  const R = mkX2(), holder = new THREE.Group(), tilt = new THREE.Group(); R.root.rotation.x = -Math.PI / 2; R.root.scale.setScalar(SD);
  tilt.add(R.root); holder.add(tilt); scene.add(holder);
  return {R, holder, tilt, x: 0, y: 0, vx: 0, vy: 0, state: 'idle', piece: null, t: 0, tx: 0};
})();
const HANG = () => .07 * SD * K + 14; // px from the drone's centre down to the top of the letter it carries
function uavStep(U, dt) {
  U.t += dt; let p = U.piece, tx = W * .56, ty = H - FLOOR - .06 * SD * K, slow = false; // parked on the floor
  if (U.state === 'idle') {
    const c = pieces.filter(p => p.state === 'loose' && p.rest > .3 && !p.claim && !inZone(armOf(p), p));
    if (c.length && now - lastMess > .5) { p = U.piece = c.reduce((b, p) => Math.hypot(X(p) - U.x, Y(p) - U.y) < Math.hypot(X(b) - U.x, Y(b) - U.y) ? p : b); p.claim = U; U.state = 'go'; }
  }
  if (U.state === 'go') { if (p.state !== 'loose') { p.claim = null; U.piece = null; U.state = 'idle'; } else { tx = X(p); ty = Y(p) - ext(p) - HANG(); slow = true;
    if (Math.hypot(tx - U.x, ty - U.y) < 5 && Math.hypot(U.vx, U.vy) < 40) { p.state = 'hanging'; U.state = 'carry'; U.t = 0; const A = armOf(p); U.tx = (A.holder.position.x - A.side * (.36 + Math.random() * .12)) * K; } } }
  else if (U.state === 'carry' && p.state !== 'hanging') { U.piece = null; U.state = 'idle'; }
  else if (U.state === 'carry') { tx = U.t < .25 ? U.x : U.tx; ty = H - FLOOR - 2 * ext(p) - HANG() - (U.t < .25 ? 0 : Math.min(.16 * K, 40 + Math.abs(U.tx - U.x) * .5)); slow = Math.abs(tx - U.x) < 60;
    if (U.t > .4 && Math.abs(tx - U.x) < 6 && Math.abs(U.vx) < 40 && Math.abs(ty - U.y) < 12) { p.state = 'loose'; p.vx = p.vy = p.va = 0; p.rest = 0; p.claim = null; U.piece = null; U.state = 'idle'; } }
  const kp = 26, kd = 9, amax = (slow ? 2.2 : 3.4) * K; // a damped pull to the target, with a ceiling on acceleration
  let ax = kp * (tx - U.x) - kd * U.vx, ay = kp * (ty - U.y) - kd * U.vy; const a = Math.hypot(ax, ay); if (a > amax) { ax *= amax / a; ay *= amax / a; }
  U.vx += ax * dt; U.vy += ay * dt; U.x += U.vx * dt; U.y += U.vy * dt;
  const flying = U.state !== 'idle' || Math.hypot(tx - U.x, ty - U.y) > 3, bob = flying ? Math.sin(now * 5) * 2.5 : 0;
  U.holder.position.set(U.x / K, (H - U.y - bob) / K, 2);
  U.tilt.rotation.x = .5; U.holder.rotation.z = -Math.max(-.45, Math.min(.45, ax / K * .09)); // top towards the camera; banks into its acceleration
}

// ===================================================================================
// Letters: rigid things under gravity, bouncing on the floor and the side walls, coming to rest on an edge.
// ===================================================================================
const knock = (p, vx, vy) => {
  if (p.state === 'held' || p.state === 'riding' || p.state === 'hanging') return;
  const v = Math.hypot(vx, vy) || 1, k = Math.min(1, 1500 / v);
  p.vx = vx * k * .75 + (Math.random() - .5) * 500; p.vy = vy * k * .5 - 250 - Math.random() * 450; p.va = (Math.random() - .5) * 16;
  p.state = 'loose'; p.rest = 0; lastMess = now;
};
function fall(p, dt) {
  const s = K / 830, wl = ARMS[0].holder.position.x * K + .22 * K, wr = ARMS[1].holder.position.x * K - .22 * K; // the arms' bases are the side walls
  p.vy += 2800 * s * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
  const e = ext(p), fy = H - FLOOR - e - p.hy;
  let down = false;
  if (p.y >= fy) { p.y = fy; down = Math.abs(p.vy) < 140 * s; p.vy = down ? 0 : -p.vy * .42; if (!down) { p.vx *= .8; p.va = p.va * .5 + p.vx * .006; } }
  if (X(p) < wl + p.w / 2) { p.x = wl + p.w / 2 - p.hx; p.vx = Math.abs(p.vx) * .5; }
  if (X(p) > wr - p.w / 2) { p.x = wr - p.w / 2 - p.hx; p.vx = -Math.abs(p.vx) * .5; }
  if (Y(p) < e) { p.y = e - p.hy; p.vy = Math.abs(p.vy) * .4; }
  if (down) { const flat = Math.round(p.a / (Math.PI / 2)) * Math.PI / 2, k = 1 - Math.exp(-dt * 12); // tips onto its nearest edge and slides to a stop
    p.a += (flat - p.a) * k; p.va = 0; p.vx *= Math.exp(-dt * 7);
    p.rest = Math.abs(p.vx) < 10 && Math.abs(flat - p.a) < .03 ? p.rest + dt : 0; } else p.rest = 0;
}
function carry(p, dt) { // a letter that something is holding follows it and turns upright
  const k = 1 - Math.exp(-dt * 20); let cx, cy;
  if (p.state === 'riding') { cx = DOG.x; cy = H - FLOOR - DOG.back * K - p.h / 2 + 4; if (DOG.state === 'load') cy -= Math.sin(Math.min(1, DOG.t / .5) * Math.PI) * 46; }
  else if (p.state === 'hanging') { cx = UAV.x; cy = UAV.y + HANG() + ext(p); }
  else { const t = tcpPage(p.holder), o = p.holder.off, kk = 1 - Math.exp(-dt * 6); o[0] -= o[0] * kk; o[1] += (p.h * .22 - o[1]) * kk; cx = t[0] + o[0]; cy = t[1] + o[1]; }
  p.x += (cx - p.hx - p.x) * k; p.y += (cy - p.hy - p.y) * k; p.a = wrap(p.a) * Math.exp(-dt * (p.state === 'hanging' ? 2 : 6));
}
const draw = p => { p.el.style.transform = p.state === 'home' ? '' : `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) rotate(${p.a.toFixed(3)}rad)`; };

// pointer: a fast sweep through a letter throws it along the sweep; a click pops it away from the click
let px = 0, py = 0, pt = 0;
const hit = (p, x, y) => Math.abs(x - X(p)) < p.w / 2 + 4 && Math.abs(y - Y(p)) < p.h / 2 + 4;
addEventListener('pointermove', e => {
  const t = e.timeStamp / 1000, dt = Math.max(.008, t - pt), vx = (e.clientX - px) / dt, vy = (e.clientY - py) / dt;
  if (on && t - pt < .1 && Math.hypot(vx, vy) > 260) for (let i = 0; i <= 4; i++) { const x = px + (e.clientX - px) * i / 4, y = py + (e.clientY - py) * i / 4;
    pieces.forEach(p => { if (hit(p, x, y)) knock(p, vx, vy); }); }
  px = e.clientX; py = e.clientY; pt = t;
}, {passive: true});
addEventListener('pointerdown', e => { if (on) pieces.forEach(p => { if (hit(p, e.clientX, e.clientY)) { const dx = X(p) - e.clientX; knock(p, dx * 14, -500); } }); });

// ---------- layout ----------
function measure() {
  W = innerWidth; H = innerHeight;
  pieces.forEach(p => { p.el.style.transform = ''; p.x = p.y = p.a = 0; p.state = 'home'; p.claim = null; });
  const r = pieces.map(p => p.el.getBoundingClientRect()), nm = document.querySelector('h1').getBoundingClientRect(), cy = nm.top + nm.height / 2;
  pieces.forEach((p, i) => { p.w = r[i].width; p.h = r[i].height; p.hx = r[i].left + p.w / 2; p.hy = r[i].top + p.h / 2; p.side = p.hx < W / 2 ? -1 : 1; });
  // one metre is K px: sized so a Panda standing 0.13 m in from a bottom corner reaches the middle of the name
  K = 900; for (let i = 0; i < 8; i++) K = Math.hypot(W / 2 - .13 * K, H - FLOOR - cy - .36 * K) / .74;
  on = W >= 1000 && H >= 640 && K < H * 1.25; // smaller, and the arms would rest on the links
  root.classList.toggle('arms', on); note.hidden = !on; still = 0; canvas.style.visibility = on ? '' : 'hidden';
  renderer.setSize(W, H, false); cam.right = W / K; cam.top = H / K; cam.updateProjectionMatrix();
  ARMS.forEach(A => { A.holder.position.set(A.side < 0 ? .13 : W / K - .13, FLOOR / K, 0); A.queue.length = 0; A.seg = null; A.busy = false; A.piece = null; A.pose = {...REST}; A.open = 1; });
  DOG.x = W * .39; DOG.state = 'idle'; DOG.piece = null; UAV.state = 'idle'; UAV.piece = null; UAV.x = W * .56; UAV.y = H - FLOOR - .06 * SD * K; UAV.vx = UAV.vy = 0;
}

// ---------- loop ----------
let last = 0, still = 0, paused = false;
const pause = document.getElementById('pause');
pause.onclick = () => { paused = !paused; pause.textContent = paused ? 'Play' : 'Pause'; }; // WCAG 2.2.2: the robots can be stopped
function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(.04, (t - last) / 1000); last = t;
  if (!on) return;
  if (!paused) advance(dt);
  const busy = pieces.some(p => p.state !== 'home') || ARMS.some(A => A.busy || A.seg) || DOG.walk > .02 || Math.hypot(UAV.vx, UAV.vy) > 2;
  still = busy ? 0 : still + 1; if (still < 40) renderer.render(scene, cam); // nothing moving: leave the last frame up
}
function advance(dt) { // one step of everything that moves; also driven directly by window.__step for tests
  now += dt; ARMS.forEach(A => armStep(A, dt)); dogStep(DOG, dt); uavStep(UAV, dt);
  pieces.forEach(p => {
    p.away = p.state === 'home' ? 0 : (p.away || 0) + dt;
    if (p.away > 45 && p.state !== 'back') { p.state = 'back'; p.claim = null; } // failsafe: a letter nobody has managed to return goes home by itself
    if (p.state === 'loose') fall(p, dt);
    else if (p.state === 'back') { const k = Math.exp(-dt * 16); p.x *= k; p.y *= k; p.a = wrap(p.a) * k; if (Math.hypot(p.x, p.y) < .5 && Math.abs(p.a) < .01) p.state = 'home'; }
    else if (p.state !== 'home') carry(p, dt);
    if (p.state !== 'home' || p.el.style.transform) draw(p);
  });
}

await document.fonts.ready; // letters are measured in the page's own face
measure();
addEventListener('resize', () => { clearTimeout(measure.t); measure.t = setTimeout(measure, 120); });
requestAnimationFrame(t => { last = t; frame(t); });
canvas.classList.add('on');
// open by throwing two letters off, so the page shows what it does
setTimeout(() => { if (on) { knock(pieces[1], -500, -300); knock(pieces[9], 700, -200); } }, 1400);
window.__home = () => ({on, K: Math.round(K), ik: IKCHECK, arms: ARMS.map(A => ({busy: A.busy, q: A.q.map(v => +v.toFixed(2)), pose: A.pose})),
  dog: {state: DOG.state, x: Math.round(DOG.x)}, uav: {state: UAV.state, x: Math.round(UAV.x), y: Math.round(UAV.y)}, pieces: pieces.map(p => p.state)});
window.__step = (secs, dt = 1 / 60) => { for (let i = 0; i < secs / dt; i++) advance(dt); renderer.render(scene, cam); return window.__home(); }; // tests: run ahead without waiting
window.__knock = (i, vx, vy) => knock(pieces[i], vx, vy);
if (location.hash === '#selftest') { // tools/test_home.py: throw every letter off at three frame rates, run ahead, report in the DOM
  for (let i = 0; i < 300; i++) advance(1 / 60);
  const secs = [1 / 60, .04, 1 / 120].map(dt => { pieces.forEach((p, i) => knock(p, (i % 3 - 1) * 900, -300)); let t = 0;
    while (t < 44 && pieces.some(p => p.state !== 'home')) { for (let i = 0; i < 1 / dt; i++) advance(dt); t++; } return t; }); // under 45 s, so the failsafe has not been what brought them home
  root.dataset.selftest = (on && secs.every(t => t < 44) && IKCHECK.every(e => e < 3) ? 'pass' : 'FAIL') + ' tidy s ' + secs.join(',') + ' ik mm ' + IKCHECK.join(',');
}
