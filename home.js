// Home: the name, and where to go from here. Sweep the pointer fast across the name, or click a letter, and it
// flies off, falls and comes to rest on the floor. Then the two Franka Pandas put the name back: each picks up the
// letters lying on its half of the floor; one that belongs to the other half of the name is tossed across to its
// partner. A small Booster T1 humanoid walks the floor after the pointer, steps out of the way of falling letters
// and watches the hands work.
// It is one 3D room seen through one camera. The plane the arms work in (z = 0) maps exactly onto the page: there
// one metre is K pixels, so a hand lines up with the page's own (DOM) letters, and the room recedes behind it.
// Two canvases share the camera: the room behind the text (#world) and the robots in front of it (#arms).
// Models are baked from MuJoCo Menagerie (robots.js); the T1's stride is replayed from a recorded rollout of
// MuJoCo Playground's released walking policy (t1walk.json, cut by tools from humanoid-push-demo).
// index.html loads this only with WebGL and without reduced motion; in a window too small for the arms
// (see measure) nothing is shown and nothing can be knocked off.
import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {loadRobot} from './robots.js';

const root = document.documentElement, canvas = document.getElementById('arms'), note = document.getElementById('note'), say = document.getElementById('say');
const pieces = [...document.querySelectorAll('h1 .p')].map(el => ({el, hx: 0, hy: 0, w: 0, h: 0, x: 0, y: 0, a: 0, vx: 0, vy: 0, va: 0, state: 'home', side: -1, rest: 0, claim: null}));

const renderer = new THREE.WebGLRenderer({canvas, antialias: true, alpha: true});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(); // world = metres, x right, y up, z towards the viewer; projection set by view()
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .55;
const key = new THREE.DirectionalLight(0xfff4e8, 2.6); key.position.set(-.5, .9, .8); scene.add(key);
const fill = new THREE.DirectionalLight(0xbcd2ff, .6); fill.position.set(.8, -.2, .5); scene.add(fill);

const paint = new THREE.MeshPhysicalMaterial({vertexColors: true, roughness: .42, clearcoat: .45, clearcoatRoughness: .3});
const [mkPanda, mkT1, WALK] = await Promise.all([loadRobot('panda', paint), loadRobot('t1', paint, .8),
  fetch('/t1walk.json').then(r => r.json())]);

// ---------- the room (drawn behind the text by its own renderer) ----------
const back = new THREE.WebGLRenderer({canvas: document.getElementById('world'), antialias: true});
back.setPixelRatio(Math.min(devicePixelRatio, 1.5));
const world = new THREE.Scene(), land = new THREE.Group(), FOG = 0x17171d; world.add(land); // land: origin on the floor under the middle of the page
world.background = new THREE.Color(FOG); world.fog = new THREE.Fog(FOG, 5, 34);
world.add(new THREE.HemisphereLight(0xc4d2ff, 0x16161c, 2.6)); { const l = new THREE.DirectionalLight(0xffffff, 1.4); l.position.set(-3, 6, 4); world.add(l); }
const blobs = [];
{
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({color: 0x30303a, roughness: .55, metalness: .2}));
  floor.position.z = -30; land.add(floor);
  const grid = new THREE.GridHelper(90, 180, 0x7a7a90, 0x4a4a59); grid.position.set(0, .003, -30); land.add(grid); // half-metre squares
  const col = new THREE.MeshStandardMaterial({color: 0x4a4a58, roughness: .7}), bar = new THREE.MeshBasicMaterial({color: 0xaec4ff});
  for (const z of [-2.5, -7, -11.5, -16, -20.5]) for (const sx of [-1, 1]) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(.45, 7, .45), col); c.position.set(sx * 3.1, 3.5, z); land.add(c);
    const b = new THREE.Mesh(new THREE.BoxGeometry(.08, .04, 2.6), bar); b.position.set(sx * 1.5, 4.6, z); land.add(b); // ceiling lights
  }
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(240, 6), new THREE.MeshBasicMaterial({color: 0x1b2033, fog: false})); glow.position.set(0, 3, -46); land.add(glow); // a lit far wall, so the floor has a horizon
  // soft contact shadows under the arms' bases and the humanoid
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(0,0,0,.75)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const sm = new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, fog: false});
  for (const r of [.3, .3, .13]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), sm); b.scale.set(r, 1, r * .6); b.position.y = .006; world.add(b); blobs.push(b); }
}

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
  return {side, R, holder, tcp, q: [-.2, -2.3, 2.2], pose: {...REST}, queue: [], seg: null, open: 1, grip: 1, piece: null, busy: false, rested: true, off: [0, 0], pq: [0, 0, 0], pd: [0, 0, 0]};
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
    const M = [0, 1, 2].map(r => [0, 1, 2].map(c => J[0][r] * J[0][c] + J[1][r] * J[1][c] + J[2][r] * J[2][c] + (r === c ? 3e-3 : 0)));
    const b = [0, 1, 2].map(r => J[0][r] * e[0] + J[1][r] * e[1] + J[2][r] * e[2]);
    const det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
    const D = det(M);
    for (let j = 0; j < 3; j++) { const Mj = M.map((r, i) => r.map((c, k) => k === j ? b[i] : c)), dq = Math.max(-.1, Math.min(.1, .7 * det(Mj) / D)); // damped and short steps: at the edge of its reach the solver must settle, not flip between two poses
      A.q[j] = Math.max(QLIM[j][0], Math.min(QLIM[j][1], A.q[j] + dq)); }
  }
  return fk(A, f0);
}
// self-check: from the rest pose the solver must put the hand on points across the working area (3 mm)
const IKCHECK = [[.33, .05, -1.57], [.45, .06, -1.57], [.7, .05, -1.2], [.58, .3, -1.57], [.4, .45, -1.57], [.62, .62, -1.57], [.74, .6, -1.2]].map(([u, v, p]) => {
  const A = ARMS[0]; A.q = [-.2, -2.3, 2.2]; const f = ik(A, {u, v, p}, 60); return +(Math.hypot(f.u - u, f.v - v) * 1000).toFixed(2); });
console.assert(IKCHECK.every(e => e < 3), 'Panda IK self-check failed (mm):', IKCHECK);
ARMS.forEach(A => { A.q = [-.2, -2.3, 2.2]; ik(A, REST, 60); });

// page px ↔ an arm's plane
const armUV = (A, px, py) => ({u: -A.side * (px / K - A.holder.position.x), v: (H - FLOOR - py) / K});
const tcpPage = A => { A.tcp.getWorldPosition(v1); return [v1.x * K, H - v1.y * K]; };
// The hand points straight down close in, and leans forward as the wrist would near the end of the arm's reach
// (0.855 m from the shoulder), so the elbow stays bent and the joints never have to race near full stretch.
const lean = (u, v) => -Math.PI / 2 + Math.max(0, Math.min(1.1, (Math.hypot(u, v + .21 - .333) - .62) * 5));
const go = (A, to, done, T) => A.queue.push({to: to === REST ? REST : {u: to.u, v: to.v, p: lean(to.u, to.v)}, done, T});

const mine = (A, p) => (X(p) < W / 2) === (A.side < 0); // each arm works its own half of the floor
function armTask(A, p, gx, gy) { // pick the letter at page point (gx, gy); set it back at its home, or toss it to the arm whose half of the name it belongs to
  A.busy = true; A.rested = false; A.piece = p; p.claim = A;
  const g = armUV(A, gx, gy), hgy = p.hy - p.h * .22, h = armUV(A, p.hx, hgy), D = -Math.PI / 2;
  const quit = () => { A.queue.length = 0; p.claim = null; A.piece = null; A.busy = false; };
  go(A, {u: g.u, v: g.v + .12, p: D}, () => { A.open = 1; });
  go(A, {u: g.u, v: g.v, p: D}, () => { if (p.state === 'held' || Math.hypot(X(p) - gx, Y(p) - gy) > 30) return quit(); /* it was knocked away again */
    const t = tcpPage(A); p.state = 'held'; p.holder = A; A.off = [X(p) - t[0], Y(p) - t[1]]; A.open = 0; });
  go(A, {u: g.u, v: g.v, p: D}, null, .22);                                  // fingers close
  if (p.side === A.side) {
    go(A, {u: g.u, v: Math.max(g.v + .16, .3), p: D});
    go(A, {u: h.u, v: h.v + .09, p: D});
    go(A, {u: h.u, v: h.v, p: D}, () => { p.state = 'back'; p.claim = null; A.piece = null; A.open = 1; });
    go(A, {u: h.u, v: h.v, p: D}, () => A.busy = false, .2);                  // fingers open; then straight on to the next letter
  } else {
    go(A, {u: .5, v: .4, p: D}, () => { // let go on a lob that comes down in front of the other arm
      const B = ARMS[A.side < 0 ? 1 : 0], tx = (B.holder.position.x - B.side * .42) * K, T = .8, gr = 2800 * K / 830, drop = H - FLOOR - p.h / 2 - Y(p);
      p.state = 'loose'; p.claim = null; p.rest = 0; A.piece = null; A.open = 1;
      p.vx = (tx - X(p)) / T * .9; p.vy = (drop - .5 * gr * T * T) / T; p.va = -A.side * 3; });
    go(A, {u: .5, v: .4, p: D}, () => A.busy = false, .15);
  }
}
const STAT = {v: 0, a: 0}; // fastest joint speed (rad/s) and acceleration (rad/s²) seen: the self-test's measure of smooth motion
function armStep(A, dt) {
  if (!A.busy && now - lastMess > .4) { // a letter at rest on my half of the floor
    const p = pieces.find(p => p.state === 'loose' && p.rest > .3 && !p.claim && mine(A, p)); if (p) armTask(A, p, X(p), Y(p) - ext(p) * .35); }
  if (!A.busy && !A.seg && !A.queue.length && !A.rested) { A.rested = true; go(A, REST); }
  if (!A.seg && A.queue.length) { const s = A.seg = A.queue.shift(); s.from = {...A.pose}; s.t = 0;
    s.T = s.T || Math.max(.3, Math.hypot(s.to.u - s.from.u, s.to.v - s.from.v) / .65, Math.abs(s.to.p - s.from.p) / 2); } // a turn of the wrist takes time too
  if (A.seg) { const s = A.seg, vj = Math.max(...A.pd.map(Math.abs));
    A.rate = Math.max(.25, Math.min(1, (A.rate || 1) * (vj > 3 ? .93 : 1.03))); s.t += dt * A.rate; /* ease off whenever a joint nears 3 rad/s (folded up, a small hand move is a big joint move) */ const k = ease(Math.min(1, s.t / s.T));
    for (const c of 'uvp') A.pose[c] = s.from[c] + (s.to[c] - s.from[c]) * k;
    if (s.t >= s.T) { A.seg = null; s.done && s.done(); } }
  ik(A, A.pose);
  if (dt > 0) for (let j = 0; j < 3; j++) { const d = (A.q[j] - A.pq[j]) / dt; STAT.v = Math.max(STAT.v, Math.abs(d)); STAT.a = Math.max(STAT.a, Math.abs(d - A.pd[j]) / dt); A.pd[j] = d; A.pq[j] = A.q[j]; }
  A.grip += (A.open - A.grip) * (1 - Math.exp(-dt * 16)); const f = .008 + .032 * A.grip; A.R.set('finger_joint1', f); A.R.set('finger_joint2', f);
}

// ===================================================================================
// Booster T1, drawn small: walks the floor after the pointer replaying one recorded stride (frames advance with
// distance travelled, so the feet do not slide); standing, it eases to the policy's default pose and faces the
// viewer. It steps away from a letter falling on it, and its head follows a hand that is carrying, else the pointer.
// ===================================================================================
const SH = .22, NW = WALK.n, NJ = WALK.joints.length, BZ = -.38; // 22 % size; it stands a little behind the plane the arms work in
const BOT = (() => {
  const R = mkT1(), holder = new THREE.Group(); R.root.rotation.x = -Math.PI / 2; R.root.scale.setScalar(SH); holder.add(R.root); scene.add(holder);
  return {R, holder, trunk: R.frame('Trunk'), x: 0, tx: 0, dir: 1, yaw: -Math.PI / 2, f: 0, walk: 0, moving: false, dodge: 0, hy: 0, hp: 0, lift: 0, top: 0};
})();
const qy = new THREE.Quaternion(), qI = new THREE.Quaternion(), zAxis = new THREE.Vector3(0, 0, 1);
function botPose(B) {
  const i = Math.floor(B.f) % NW, w = B.walk;
  WALK.joints.forEach((j, k) => B.R.set(j, WALK.stand[k] + (WALK.q[NJ * i + k] - WALK.stand[k]) * w));
  B.R.set('AAHead_yaw', B.hy); B.R.set('Head_pitch', B.hp);
  const q = WALK.quat, o = 4 * i; qy.set(q[o + 1], q[o + 2], q[o + 3], q[o]); // heading dropped: it always walks along the floor
  const yaw = Math.atan2(2 * (qy.w * qy.z + qy.x * qy.y), 1 - 2 * (qy.y * qy.y + qy.z * qy.z));
  B.trunk.quaternion.setFromAxisAngle(zAxis, -yaw).multiply(qy).slerp(qI, 1 - w);
  B.trunk.position.set(0, 0, WALK.standz + (WALK.z[i] - WALK.standz) * w);
}
{ // stand it on the floor: lowest point of the standing pose at y = 0; note how tall it is
  botPose(BOT); BOT.holder.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(BOT.holder);
  BOT.lift = -b.min.y; BOT.top = b.max.y - b.min.y;
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function botStep(B, dt) {
  const wl = ARMS[0].holder.position.x * K + .34 * K, wr = ARMS[1].holder.position.x * K - .34 * K, headY = H - FLOOR - B.top * K;
  const hit = pieces.find(p => p.state === 'loose' && p.rest === 0 && Math.abs(X(p) - B.x) < 80 && Y(p) > headY - 170);
  if (hit && B.dodge <= 0) { B.dodge = .8; B.tx = B.x + (B.x >= X(hit) ? 1 : -1) * 170; } // a letter is coming down on it: step aside
  B.dodge -= dt; if (B.dodge <= 0 && seen) B.tx = px;
  const dx = clamp(B.tx, wl, wr) - B.x, vmax = (B.dodge > 0 ? .4 : .24) * K;
  if (Math.abs(dx) > 45) B.moving = true; else if (Math.abs(dx) < 8) B.moving = false; // does not shuffle after every small move of the pointer
  const v = B.moving ? Math.sign(dx) * Math.min(vmax, Math.abs(dx) * 4) : 0;
  B.x += v * dt; if (B.moving) B.dir = Math.sign(dx);
  B.walk += ((B.moving ? 1 : 0) - B.walk) * (1 - Math.exp(-dt * 8));
  B.f += Math.abs(v) / K / SH / WALK.step * dt;
  const want = B.moving ? (B.dir > 0 ? -.35 : -Math.PI + .35) : -Math.PI / 2, k = 1 - Math.exp(-dt * 6); B.yaw += (want - B.yaw) * k; // side-on to walk, facing the viewer to stand
  const A = ARMS.find(A => A.piece && A.piece.state === 'held'), [ix, iy] = A ? tcpPage(A) : seen ? [px, py] : [B.x, headY], face = Math.sin(-B.yaw);
  B.hy += (clamp((ix - B.x) / W * 3.2, -1.1, 1.1) * face - B.hy) * k; B.hp += (clamp((iy - headY) / H * 1.3, -.35, .5) - B.hp) * k;
  botPose(B); B.holder.rotation.y = B.yaw; B.holder.position.set(B.x / K, B.lift + FLOOR / K, BZ);
  blobs[2].position.set(B.x / K, FLOOR / K + .006, BZ);
  const msg = pieces.some(p => p.state === 'loose') ? 'Fallen objects detected' : '';
  if (say.textContent !== msg) { say.textContent = msg; say.hidden = !msg; }
  if (msg) { const sc = EYE.d / (EYE.d - BZ), sx = (EYE.x + (B.x / K - EYE.x) * sc) * K, sy = H - (EYE.y + (FLOOR / K + B.top - EYE.y) * sc) * K; // where its head is on the page
    say.style.transform = `translate(${sx.toFixed(1)}px,${(sy - 34).toFixed(1)}px) translateX(-50%)`; }
}

// ===================================================================================
// Letters: rigid things under gravity, bouncing on the floor and the side walls, coming to rest on an edge.
// ===================================================================================
const knock = (p, vx, vy) => {
  if (p.state === 'held') return;
  const v = Math.hypot(vx, vy) || 1, k = Math.min(1, 1500 / v);
  p.vx = vx * k * .75 + (Math.random() - .5) * 500; p.vy = vy * k * .5 - 250 - Math.random() * 450; p.va = (Math.random() - .5) * 16;
  p.state = 'loose'; p.rest = 0; lastMess = now;
};
function fall(p, dt) {
  const s = K / 830, wl = ARMS[0].holder.position.x * K + .3 * K, wr = ARMS[1].holder.position.x * K - .3 * K; // side walls a hand's reach in from the arms' bases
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
  const t = tcpPage(p.holder), o = p.holder.off, kk = 1 - Math.exp(-dt * 6); o[0] -= o[0] * kk; o[1] += (p.h * .22 - o[1]) * kk; cx = t[0] + o[0]; cy = t[1] + o[1];
  p.x += (cx - p.hx - p.x) * k; p.y += (cy - p.hy - p.y) * k; p.a = wrap(p.a) * Math.exp(-dt * 6);
}
const draw = p => { p.el.style.transform = p.state === 'home' ? '' : `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) rotate(${p.a.toFixed(3)}rad)`; };

// pointer: a fast sweep through a letter throws it along the sweep; a click pops it away from the click
let px = 0, py = 0, pt = 0, seen = false;
const hit = (p, x, y) => Math.abs(x - X(p)) < p.w / 2 + 4 && Math.abs(y - Y(p)) < p.h / 2 + 4;
addEventListener('pointermove', e => {
  const t = e.timeStamp / 1000, dt = Math.max(.008, t - pt), vx = (e.clientX - px) / dt, vy = (e.clientY - py) / dt;
  if (on && t - pt < .1 && Math.hypot(vx, vy) > 260) for (let i = 0; i <= 4; i++) { const x = px + (e.clientX - px) * i / 4, y = py + (e.clientY - py) * i / 4;
    pieces.forEach(p => { if (hit(p, x, y)) knock(p, vx, vy); }); }
  px = e.clientX; py = e.clientY; pt = t; seen = true; still = 0;
}, {passive: true});
addEventListener('pointerdown', e => { if (on) pieces.forEach(p => { if (hit(p, e.clientX, e.clientY)) { const dx = X(p) - e.clientX; knock(p, dx * 14, -500); } }); });

// ---------- camera ----------
// The eye stands EYE.d in front of the page plane (z = 0) and its frustum is cut so that plane fills the window at
// K px per metre, wherever the eye is. Moving the eye a little with the pointer shifts the room behind the page
// (parallax) while everything in the plane, the hands and the letters, stays put.
const EYE = {d: 3.2, x: 0, y: 0, ox: 0, oy: 0};
function view() {
  const n = .1, s = n / EYE.d; EYE.x = W / 2 / K + EYE.ox; EYE.y = .4 * H / K + EYE.oy;
  cam.position.set(EYE.x, EYE.y, EYE.d); cam.updateMatrixWorld();
  cam.projectionMatrix.makePerspective(-EYE.x * s, (W / K - EYE.x) * s, (H / K - EYE.y) * s, -EYE.y * s, n, 120);
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
}
const show = () => { back.render(world, cam); renderer.render(scene, cam); };

// ---------- layout ----------
function measure() {
  W = innerWidth; H = innerHeight;
  pieces.forEach(p => { p.el.style.transform = ''; p.x = p.y = p.a = 0; p.state = 'home'; p.claim = null; });
  const r = pieces.map(p => p.el.getBoundingClientRect()), nm = document.querySelector('h1').getBoundingClientRect(), cy = nm.top + nm.height / 2;
  pieces.forEach((p, i) => { p.w = r[i].width; p.h = r[i].height; p.hx = r[i].left + p.w / 2; p.hy = r[i].top + p.h / 2; p.side = p.hx < W / 2 ? -1 : 1; });
  // one metre is K px: sized so a Panda standing 0.13 m in from a bottom corner reaches the middle of the name
  K = 900; for (let i = 0; i < 8; i++) K = Math.hypot(W / 2 - .13 * K, H - FLOOR - cy - .36 * K) / .7;
  on = W >= 1000 && H >= 640 && K < H * 1.25; // smaller, and the arms would rest on the links
  root.classList.toggle('arms', on); note.hidden = !on; still = 0; canvas.style.visibility = back.domElement.style.visibility = on ? '' : 'hidden';
  renderer.setSize(W, H, false); back.setSize(W, H, false); land.position.set(W / 2 / K, FLOOR / K, 0); EYE.ox = EYE.oy = 0; view();
  ARMS.forEach(A => { A.holder.position.set(A.side < 0 ? .13 : W / K - .13, FLOOR / K, 0); A.queue.length = 0; A.seg = null; A.busy = false; A.piece = null; A.rested = true; A.pose = {...REST}; A.open = 1; ik(A, REST, 60); A.pq = [...A.q]; A.pd = [0, 0, 0]; });
  ARMS.forEach((A, i) => blobs[i].position.set(A.holder.position.x, FLOOR / K + .006, -.02));
  BOT.x = BOT.tx = W * .5; BOT.dodge = 0; BOT.moving = false; STAT.v = STAT.a = 0;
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
  const tx = seen ? (px / W - .5) * .3 : 0, ty = seen ? (.5 - py / H) * .12 : 0, kc = 1 - Math.exp(-dt * 5), drift = Math.abs(tx - EYE.ox) + Math.abs(ty - EYE.oy) > 2e-4;
  if (drift) { EYE.ox += (tx - EYE.ox) * kc; EYE.oy += (ty - EYE.oy) * kc; view(); }
  const busy = drift || pieces.some(p => p.state !== 'home') || ARMS.some(A => A.busy || A.seg) || BOT.walk > .02 || BOT.moving;
  still = busy ? 0 : still + 1; if (still < 40) show(); // nothing moving: leave the last frame up
}
function advance(dt) { // one step of everything that moves; also driven directly by window.__step for tests
  now += dt; ARMS.forEach(A => armStep(A, dt)); botStep(BOT, dt);
  pieces.forEach(p => {
    p.away = p.state === 'home' ? 0 : (p.away || 0) + dt;
    if (p.away > 90 && p.state !== 'back') { p.state = 'back'; p.claim = null; } // failsafe: a letter nobody has managed to return goes home by itself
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
  bot: {x: Math.round(BOT.x), moving: BOT.moving, say: say.textContent}, stat: {v: +STAT.v.toFixed(1), a: +STAT.a.toFixed(0)}, pieces: pieces.map(p => p.state)});
window.__step = (secs, dt = 1 / 60) => { for (let i = 0; i < secs / dt; i++) advance(dt); show(); return window.__home(); }; // tests: run ahead without waiting
window.__knock = (i, vx, vy) => knock(pieces[i], vx, vy);
window.__point = (x, y) => { px = x; py = y; seen = true; }; // tests: where the pointer is
if (location.hash === '#selftest') { // tools/test_home.py: throw every letter off at three frame rates, run ahead, report in the DOM
  for (let i = 0; i < 300; i++) advance(1 / 60);
  let smooth; const secs = [1 / 60, .04, 1 / 120].map((dt, n) => { STAT.v = STAT.a = 0; pieces.forEach((p, i) => knock(p, (i % 3 - 1) * 900, -300)); let t = 0;
    while (t < 85 && pieces.some(p => p.state !== 'home')) { for (let i = 0; i < 1 / dt; i++) advance(dt); t++; } // under 90 s, so the failsafe has not been what brought them home
    if (!n) smooth = {...STAT}; return t; });
  // smooth: at 60 frames a second no joint may exceed 4 rad/s or 150 rad/s² (a solver flipping between poses reads about 1800)
  root.dataset.selftest = (on && secs.every(t => t < 85) && IKCHECK.every(e => e < 3) && smooth.v < 4 && smooth.a < 150 ? 'pass' : 'FAIL') + ' tidy s ' + secs.join(',') + ' ik mm ' + IKCHECK.join(',')
    + ' joints rad/s ' + smooth.v.toFixed(1) + ' rad/s2 ' + smooth.a.toFixed(0);
}
