// Home: the name, and where to go from here. Sweep the pointer fast across the name, or click a letter, and it
// flies off, falls and comes to rest on the floor. Then the two Franka Pandas put the name back: each picks up the
// letters lying on its half of the floor; one that belongs to the other half of the name is carried to the middle and handed
// to its partner. A small Booster T1 humanoid walks the floor after the pointer, steps out of the way of falling letters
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
const world = new THREE.Scene(), land = new THREE.Group(), FOG = 0x15121a; world.add(land); // land: origin on the floor under the middle of the page
world.background = new THREE.Color(FOG); world.fog = new THREE.Fog(FOG, 7, 44);
world.add(new THREE.HemisphereLight(0xc4d2ff, 0x16161c, 2.6)); { const l = new THREE.DirectionalLight(0xffffff, 1.4); l.position.set(-3, 6, 4); world.add(l); }
const blobs = [];
{
  // A Penn robotics hall: red brick, tall arched windows at dusk, lab banners, chalkboards of the control maths the
  // page itself runs on, motion-capture cameras on the beams, and a hardwood court floor lettered PENN.
  // Everything is drawn here (canvas textures); the lettering is this page's own, not a university mark.
  const BLUE = 0x011f5b, RED = 0x990000, tex = (w, h, draw, rx = 1, ry = 1) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t; };
  const WZ = -14; // the back wall
  const wood = tex(512, 512, (g, w, h) => { // maple boards running back from the viewer
    for (let x = 0; x < w; x += 32) { const v = 150 + Math.random() * 26; g.fillStyle = `rgb(${v + 34},${v - 6},${v - 62})`; g.fillRect(x, 0, 32, h);
      g.fillStyle = 'rgba(70,40,15,.35)'; g.fillRect(x, 0, 1.5, h); for (let k = 0; k < 3; k++) g.fillRect(x, Math.random() * h, 32, 1.5); } }, 36, 12);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({map: wood, color: 0x9a9a9a, roughness: .35, metalness: .05}));
  floor.position.z = -17; land.add(floor);
  // the court's lettering, a decal lying on the boards. From this low it is squeezed about eight times in depth,
  // so it is drawn eight times too tall and runs from just behind the arms' plane most of the way to the wall.
  const court = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({transparent: true, depthWrite: false, opacity: .9, map: tex(460, 1000, (g, w, h) => {
    g.font = '900 150px Georgia,"Times New Roman",serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.translate(w / 2, h / 2); g.scale(1, 8.2);
    g.fillStyle = '#011f5b'; g.fillText('PENN', 0, 4); g.lineWidth = 3; g.strokeStyle = '#990000'; g.strokeText('PENN', 0, 4); })}));
  court.position.set(0, .004, -3.1); land.add(court);
  for (const z of [-.45, -6.2]) { const l = new THREE.Mesh(new THREE.PlaneGeometry(60, z < -1 ? .12 : .035).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: RED})); l.position.set(0, .004, z); land.add(l); } // court lines
  const brick = tex(256, 256, (g, w, h) => { g.fillStyle = '#2a1512'; g.fillRect(0, 0, w, h);
    for (let r = 0; r < 16; r++) for (let c = -1; c < 7; c++) { const v = 78 + Math.random() * 44; g.fillStyle = `rgb(${v + 30},${v * .42},${v * .34})`; g.fillRect(c * 40 + (r % 2) * 20 + 1.5, r * 16 + 1.5, 37, 13); } }, 30, 12);
  const wallM = new THREE.MeshStandardMaterial({map: brick, roughness: .9});
  const bw = new THREE.Mesh(new THREE.PlaneGeometry(60, 14), wallM); bw.position.set(0, 7, WZ); land.add(bw);
  for (const sx of [-1, 1]) { const sw = new THREE.Mesh(new THREE.PlaneGeometry(20, 14), wallM); sw.position.set(sx * 9, 7, WZ + 10); sw.rotation.y = -sx * Math.PI / 2; land.add(sw); } // side walls
  // arched windows: a unit-wide arch, 2.5 tall; stone surround behind the glass
  const arch = new THREE.Shape(); arch.moveTo(0, 0); arch.lineTo(1, 0); arch.lineTo(1, 2); arch.absarc(.5, 2, .5, 0, Math.PI); arch.lineTo(0, 0);
  const archG = new THREE.ShapeGeometry(arch, 24), stone = new THREE.MeshStandardMaterial({color: 0xa59a86, roughness: .85});
  const glass = new THREE.MeshBasicMaterial({map: tex(128, 320, (g, w, h) => { const d = g.createLinearGradient(0, 0, 0, h); d.addColorStop(0, '#1d2c5e'); d.addColorStop(.55, '#55528a'); d.addColorStop(1, '#e3a071'); g.fillStyle = d; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#17120f'; g.lineWidth = 5; for (let x = 0; x <= w; x += w / 3) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y <= h; y += h / 6) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } }, 1, 1 / 2.5)});
  for (const x of [-6.2, -4.75, 4.75, 6.2]) { // none behind the name, so the text keeps a dark ground
    const f = new THREE.Mesh(archG, stone); f.scale.setScalar(1.02); f.position.set(x - .51, .84, WZ + .02); land.add(f);
    const w = new THREE.Mesh(archG, glass); w.scale.setScalar(.88); w.position.set(x - .44, .98, WZ + .04); land.add(w); }
  const banner = (x, c, word) => { const b = new THREE.Mesh(new THREE.PlaneGeometry(.4, 1.35), new THREE.MeshBasicMaterial({map: tex(128, 432, (g, w, h) => { g.fillStyle = '#' + c.toString(16).padStart(6, '0'); g.fillRect(0, 0, w, h);
    g.fillStyle = '#f4f1ea'; g.font = '700 58px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.translate(w / 2, h / 2); g.rotate(-Math.PI / 2); g.fillText(word, 0, 4); })})); b.position.set(x, 2.7, WZ + .06); land.add(b); };
  banner(.75, BLUE, 'PENN'); banner(-2.75, RED, 'GRASP'); banner(-3.5, BLUE, 'xLAB'); banner(3.5, RED, 'ModLab');
  // a chalkboard, upper left of the name: the equations this page and the work behind it run on
  { const col2 = [['inverse kinematics', 1], ['Δq = (JᵀJ + λ²I)⁻¹ Jᵀe'], ['rigid-body dynamics', 1], ['M(q)q̈ + C(q,q̇)q̇ + g(q) = τ + Jᵀλ']],
      col3 = [['model predictive control', 1], ['min Σ ‖xₖ − xᵣ‖²_Q + ‖uₖ‖²_R'], ['s.t.  xₖ₊₁ = f(xₖ, uₖ)'], ['MPPI', 1], ['wᵢ ∝ exp(−Sᵢ / λ)']];
    const b = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.2), new THREE.MeshBasicMaterial({map: tex(920, 480, (g, w, h) => {
      g.fillStyle = '#6b4a2a'; g.fillRect(0, 0, w, h); g.fillStyle = '#14231d'; g.fillRect(12, 12, w - 24, h - 24); g.textBaseline = 'middle';
      [col2, col3].forEach((c, k) => c.forEach(([t, head], i) => { g.fillStyle = head ? '#f2d98a' : '#e9efe9'; g.font = (head ? '600 24px' : 'italic 28px') + ' Georgia,"Times New Roman",serif'; g.fillText(t, 34 + k * 500, 62 + i * 78); }));
      g.strokeStyle = 'rgba(233,239,233,.85)'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(300, 440); g.lineTo(335, 370); g.lineTo(400, 362); g.lineTo(420, 405); g.stroke(); // a three-link arm
      [[300, 440], [335, 370], [400, 362]].forEach(([px, py]) => { g.beginPath(); g.arc(px, py, 7, 0, 7); g.stroke(); }); })}));
    b.position.set(-1, 2.72, WZ + .07); land.add(b); }
  const col = new THREE.MeshStandardMaterial({color: 0x39435c, roughness: .6, metalness: .3}), bar = new THREE.MeshBasicMaterial({color: 0xffe6c4});
  for (const z of [-2.5, -6.5, -10.5]) { for (const sx of [-1, 1]) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(.3, 9, .3), col); c.position.set(sx * 4.7, 4.5, z); land.add(c);
    const b = new THREE.Mesh(new THREE.BoxGeometry(.1, .05, 2.2), bar); b.position.set(sx * 1.6, 5.2, z); land.add(b); } // ceiling lights
    const t = new THREE.Mesh(new THREE.BoxGeometry(9.7, .3, .3), col); t.position.set(0, 6, z); land.add(t); } // roof beams
  const cam0 = new THREE.MeshStandardMaterial({color: 0x15151a, roughness: .4}), ring = new THREE.MeshBasicMaterial({color: 0xff3b30}); // motion-capture cameras on the columns, ringed in red
  for (const z of [-2.5, -6.5, -10.5]) for (const sx of [-1, 1]) { const c = new THREE.Mesh(new THREE.BoxGeometry(.22, .16, .2), cam0); c.position.set(sx * 4.45, 3.1, z); c.rotation.y = sx * .9; land.add(c);
    const r = new THREE.Mesh(new THREE.RingGeometry(.035, .06, 20), ring); r.position.set(sx * 4.36, 3.1, z + .08); r.rotation.y = -sx * .9; land.add(r); }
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
const QLIM = [[-1.76, 1.76], [-3.07, -.07], [-.02, 3.75]], QJ = ['joint2', 'joint4', 'joint6'], REST = {u: .29, v: .23, p: -Math.PI / 2}; // clear of joint 4's limit: resting on the limit, the arm left rest with a jerk as the joint came unstuck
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
const go = (A, to, done, T, until) => A.queue.push({to: to === REST ? REST : {u: to.u, v: to.v, p: lean(to.u, to.v)}, done, T, until}); // until: stay at the end of the move until this holds

const mine = (A, p) => (X(p) < W / 2) === (A.side < 0); // each arm works its own half of the floor
function armTask(A, p, gx, gy) { // pick the letter at page point (gx, gy); set it back at its home, or hand it to the arm whose half of the name it belongs to
  A.busy = true; A.rested = false; A.piece = p; p.claim = A;
  const g = armUV(A, gx, gy), hgy = p.hy - p.h * .22, h = armUV(A, p.hx, hgy), D = -Math.PI / 2;
  const quit = () => { A.queue.length = 0; p.claim = null; A.piece = null; A.busy = false; if (GIVE && GIVE.from === A) GIVE = null; };
  go(A, {u: g.u, v: g.v + .12, p: D}, () => { A.open = 1; });
  go(A, {u: g.u, v: g.v, p: D}, () => { if (p.state === 'held' || Math.hypot(X(p) - gx, Y(p) - gy) > 30) return quit(); /* it was knocked away again */
    const t = tcpPage(A); p.state = 'held'; p.holder = A; A.off = [X(p) - t[0], Y(p) - t[1]]; A.open = 0; });
  go(A, {u: g.u, v: g.v, p: D}, null, .22);                                  // fingers close
  if (p.side === A.side) place(A, p, g);
  else { // it belongs to the other half of the name: carry it to the middle and hand it to the other arm
    const B = ARMS[A.side < 0 ? 1 : 0], m = meet(A); GIVE = {p, from: A, to: B, there: false, got: false, taken: false};
    go(A, {u: g.u, v: Math.max(g.v + .16, .3), p: D});
    go(A, m, () => GIVE.there = true);
    go(A, m, () => { A.piece = null; A.open = 1; }, .1, () => !GIVE || GIVE.got || GIVE.p.state !== 'held'); // holds it out until the other hand has it
    go(A, m, null, .22);                                                     // fingers open
    go(A, {u: m.u - .12, v: m.v + .1, p: D}, () => { A.busy = false; GIVE = null; });
  }
}
let GIVE = null; // the one hand-over in progress
const meet = A => { const g = armUV(A, W / 2 + A.side * 24, 0); return {u: g.u, v: .36}; }; // each hand just its own side of the middle, at the same height
function place(A, p, g) { // from where the hand is holding the letter (g), set it back in the name
  const hgy = p.hy - p.h * .22, h = armUV(A, p.hx, hgy), D = 0;
  go(A, {u: g.u, v: Math.max(g.v + .16, .3), p: D});
  go(A, {u: h.u, v: h.v + .09, p: D});
  go(A, {u: h.u, v: h.v, p: D}, () => { p.state = 'back'; p.claim = null; A.piece = null; A.open = 1; say2(`placed '${p.el.textContent}'  ${++BOT.done}/${BOT.n}`); });
  go(A, {u: h.u, v: h.v, p: D}, () => A.busy = false, .2);                    // fingers open; then straight on to the next letter
}
function take(B) { // receive the letter the other arm is holding out
  const G = GIVE, p = G.p, m = meet(B); G.taken = true; B.busy = true; B.rested = false;
  const quit = () => { B.queue.length = 0; B.busy = false; };
  go(B, {u: m.u, v: m.v + .1}, () => { B.open = 1; }, 0, () => GIVE !== G || G.there);
  go(B, m, () => { if (GIVE !== G || p.state !== 'held') return quit(); B.open = 0; });
  go(B, m, () => { if (GIVE !== G || p.state !== 'held') return quit(); /* it was knocked out of the other hand */
    const t = tcpPage(B); p.holder = B; p.claim = B; B.piece = p; B.off = [X(p) - t[0], Y(p) - t[1]]; G.got = true; say2(`hand '${p.el.textContent}' to the ${B.side < 0 ? 'left' : 'right'} arm`); }, .22); // fingers close, then it is mine
  go(B, m, null, .25);                                                       // the other hand lets go
  place(B, p, m);
}
const STAT = {v: 0, a: 0}; // fastest joint speed (rad/s) and acceleration (rad/s²) seen: the self-test's measure of smooth motion
function armStep(A, dt) {
  if (!A.busy && GIVE && GIVE.to === A && !GIVE.taken) take(A); // the other arm is bringing me a letter: that first
  if (!A.busy && GO && now - lastMess > .4) { // the command is in: a letter at rest on my half of the floor; one of my own before one to hand over, and one hand-over at a time
    const c = pieces.filter(p => p.state === 'loose' && p.rest > .3 && !p.claim && mine(A, p)), p = c.find(p => p.side === A.side) || (GIVE ? null : c[0]); if (p) armTask(A, p, X(p), Y(p) - ext(p) * .35); }
  if (!A.busy && !A.seg && !A.queue.length && !A.rested) { A.rested = true; go(A, REST); }
  if (!A.seg && A.queue.length) { const s = A.seg = A.queue.shift(); s.from = {...A.pose}; s.t = 0;
    s.T = s.T || Math.max(.3, Math.hypot(s.to.u - s.from.u, s.to.v - s.from.v) / .65, Math.abs(s.to.p - s.from.p) / 2); } // a turn of the wrist takes time too
  if (A.seg) { const s = A.seg, vj = Math.max(...A.pd.map(Math.abs));
    A.rate = Math.max(.25, Math.min(1, (A.rate || 1) * (vj > 2.7 ? .92 : 1.03))); s.t += dt * A.rate; /* ease off whenever a joint nears 3 rad/s (folded up, a small hand move is a big joint move) */ const k = ease(Math.min(1, s.t / s.T));
    for (const c of 'uvp') A.pose[c] = s.from[c] + (s.to[c] - s.from[c]) * k;
    if (s.t >= s.T && (!s.until || s.until())) { A.seg = null; s.done && s.done(); } }
  ik(A, A.pose);
  if (dt > 0) for (let j = 0; j < 3; j++) { const d = (A.q[j] - A.pq[j]) / dt; STAT.v = Math.max(STAT.v, Math.abs(d)); STAT.a = Math.max(STAT.a, Math.abs(d - A.pd[j]) / dt); A.pd[j] = d; A.pq[j] = A.q[j]; }
  A.grip += (A.open - A.grip) * (1 - Math.exp(-dt * 16)); const f = .008 + .032 * A.grip; A.R.set('finger_joint1', f); A.R.set('finger_joint2', f);
}

// ===================================================================================
// Booster T1, drawn small. Idle, it walks the front of the floor after the pointer and faces the viewer when it
// stops. When letters fall it runs back to its desk, sits, and types the command that starts the arms; the
// terminal (on its laptop and mirrored on the wall screen) logs what the arms do; when the name is whole it
// stands and cheers. Walking replays one recorded stride (frames advance with distance travelled, so the feet do
// not slide); sitting and cheering are poses set by hand on the same joints.
// ===================================================================================
let SH = .28, GO = false; // SH: its size, set by measure to fit under the links. GO: the command has been entered, the arms may work
const NW = WALK.n, NJ = WALK.joints.length, BZ = -.38, CMD = 'python arms.py --tidy';
const POSE = {
  sit: {Left_Hip_Pitch: -1.5, Right_Hip_Pitch: -1.5, Left_Knee_Pitch: 1.5, Right_Knee_Pitch: 1.5, Left_Ankle_Pitch: 0, Right_Ankle_Pitch: 0,
    Left_Shoulder_Pitch: -.9, Right_Shoulder_Pitch: -.9, Left_Elbow_Pitch: .6, Right_Elbow_Pitch: .6},
  cheer: {Left_Shoulder_Pitch: -2.8, Right_Shoulder_Pitch: -2.8, Left_Shoulder_Roll: -1.1, Right_Shoulder_Roll: 1.1}};
const BOT = (() => {
  const R = mkT1(), holder = new THREE.Group(); R.root.rotation.x = -Math.PI / 2; holder.add(R.root); scene.add(holder);
  return {R, holder, trunk: R.frame('Trunk'), x: 0, z: BZ, yaw: -Math.PI / 2, f: 0, walk: 0, moving: false, mode: 'roam', sit: 0, cheer: 0, typed: 0, t: 0, t0: 0, n: 0, done: 0,
    hy: 0, hp: 0, top1: 1, seat1: .3, q: {}};
})();
const qy = new THREE.Quaternion(), qI = new THREE.Quaternion(), zAxis = new THREE.Vector3(0, 0, 1), bbox = new THREE.Box3();
function botPose(B) {
  const i = Math.floor(B.f) % NW, w = B.walk, q = B.q;
  WALK.joints.forEach((j, k) => q[j] = WALK.stand[k] + (WALK.q[NJ * i + k] - WALK.stand[k]) * w);
  for (const j in POSE.sit) q[j] += (POSE.sit[j] - q[j]) * B.sit;
  for (const j in POSE.cheer) q[j] += (POSE.cheer[j] - q[j]) * B.cheer;
  if (B.sit > .9 && B.typed < CMD.length) { const tap = Math.sin(now * 40) * .13; q.Left_Elbow_Pitch += tap; q.Right_Elbow_Pitch -= tap; } // typing
  q.AAHead_yaw = B.hy; q.Head_pitch = B.hp;
  for (const j in q) B.R.set(j, q[j]);
  const Q = WALK.quat, o = 4 * i; qy.set(Q[o + 1], Q[o + 2], Q[o + 3], Q[o]); // heading dropped: where it faces is the holder's business
  const yaw = Math.atan2(2 * (qy.w * qy.z + qy.x * qy.y), 1 - 2 * (qy.y * qy.y + qy.z * qy.z));
  B.trunk.quaternion.setFromAxisAngle(zAxis, -yaw).multiply(qy).slerp(qI, 1 - w);
  B.trunk.position.set(0, 0, WALK.standz + (WALK.z[i] - WALK.standz) * w);
}
{ // at full size: how tall it stands, and how high its knees are when it sits (that is the height of its stool)
  botPose(BOT); BOT.holder.updateMatrixWorld(true); bbox.setFromObject(BOT.holder); BOT.top1 = bbox.max.y - bbox.min.y;
  BOT.sit = 1; botPose(BOT); BOT.holder.updateMatrixWorld(true); bbox.setFromObject(BOT.holder);
  BOT.seat1 = BOT.R.frame('Shank_Left').getWorldPosition(v1).y - bbox.min.y - .06; BOT.sit = 0;
}

// the terminal: one canvas, shown on the laptop and on the wall screen
const term = {cv: document.createElement('canvas'), lines: [], dirty: true, blink: 0};
term.cv.width = 512; term.cv.height = 300; term.tex = new THREE.CanvasTexture(term.cv); term.tex.colorSpace = THREE.SRGBColorSpace;
const say2 = (...l) => { term.lines.push(...l); while (term.lines.length > 8) term.lines.shift(); term.dirty = true; };
function termDraw() {
  const g = term.cv.getContext('2d'); g.fillStyle = '#0a0d12'; g.fillRect(0, 0, 512, 300); g.fillStyle = '#1a2029'; g.fillRect(0, 0, 512, 30);
  ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(20 + i * 20, 15, 6, 0, 7); g.fill(); });
  g.font = '600 13px ui-monospace,Menlo,monospace'; g.fillStyle = '#7d8794'; g.fillText('t1@lab: ~/home', 190, 20); g.font = '500 21px ui-monospace,Menlo,monospace';
  term.lines.forEach((l, i) => { g.fillStyle = l[0] === '$' ? '#f2f4f7' : l[0] === '#' ? '#7d8794' : '#7ee29a'; g.fillText(l + (i === term.lines.length - 1 && term.blink ? '█' : ''), 16, 62 + i * 30); });
  term.tex.needsUpdate = true; term.dirty = false;
}
const tmat = new THREE.MeshBasicMaterial({map: term.tex, fog: false, side: THREE.DoubleSide}), wood = new THREE.MeshStandardMaterial({color: 0x5a5a6a, roughness: .6});
const wall = new THREE.Group(), desk = new THREE.Group(); world.add(wall, desk);
{ // wall screen: a unit-wide panel, placed and sized by measure
  const f = new THREE.Mesh(new THREE.BoxGeometry(1.06, 300 / 512 + .06, .04), new THREE.MeshStandardMaterial({color: 0x23232b, roughness: .5})); f.position.z = -.03;
  wall.add(f, new THREE.Mesh(new THREE.PlaneGeometry(1, 300 / 512), tmat));
  // desk, stool and laptop, built for a humanoid of size 1 and scaled with it; the origin is the stool, the desk is on its +x side (measure mirrors it)
  const box = (w, h, d, x, y, z, m = wood) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); desk.add(b); return b; };
  const sh = BOT.seat1, dh = sh + .28;
  const st = new THREE.Mesh(new THREE.CylinderGeometry(.13, .11, sh, 20), wood); st.position.y = sh / 2; desk.add(st);
  box(.62, .04, .5, .62, dh, 0); box(.04, dh, .46, .9, dh / 2, 0); box(.04, dh, .46, .36, dh / 2, 0);
  box(.3, .02, .24, .6, dh + .03, 0, new THREE.MeshStandardMaterial({color: 0x9a9aa8, roughness: .4, metalness: .6}));
  const lid = new THREE.Mesh(new THREE.PlaneGeometry(.3, .2), tmat); lid.position.set(.74, dh + .14, 0); lid.rotation.y = -Math.PI / 2 + .55; lid.rotation.order = 'YXZ'; lid.rotation.x = -.2; desk.add(lid);
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function botStep(B, dt) {
  const wl = ARMS[0].holder.position.x * K + .34 * K, wr = ARMS[1].holder.position.x * K - .34 * K, k = 1 - Math.exp(-dt * 7);
  const messy = pieces.some(p => p.state !== 'home'), seatX = desk.position.x * K, seatZ = desk.position.z;
  let tx = seen ? clamp(px, wl, wr) : W / 2, tz = BZ, vmax = .26, rest = -Math.PI / 2, msg = '';
  if (messy && B.mode !== 'desk') { B.mode = 'desk'; B.typed = 0; B.t0 = now; B.n = B.done = 0; GO = false; term.lines = ['$ ']; term.dirty = true; }
  if (B.mode === 'desk') {
    tx = seatX; tz = seatZ; vmax = .75; rest = Math.PI; // runs; sits side-on, facing the desk
    const there = Math.hypot((tx - B.x) / K, tz - B.z) < .02;
    B.sit += ((there ? 1 : 0) - B.sit) * k;
    if (B.sit > .9 && !GO) { B.typed = Math.min(CMD.length, B.typed + dt * 26); const l = '$ ' + CMD.slice(0, Math.floor(B.typed)); if (l !== term.lines[term.lines.length - 1]) { term.lines[term.lines.length - 1] = l; term.dirty = true; } }
    if (!GO && (B.typed >= CMD.length || now - B.t0 > 6)) { GO = true; B.typed = CMD.length; B.n = pieces.filter(p => p.state !== 'home').length; say2('ik: damped least squares, 2 arms', `fallen: ${B.n} letter${B.n > 1 ? 's' : ''}`); } // 6 s: the arms never wait long for it
    if (!GO) msg = 'Fallen objects detected';
    if (GO && !messy && !ARMS.some(A => A.busy)) { B.mode = 'cheer'; B.t = 0; say2(`name restored in ${(now - B.t0).toFixed(1)} s`, '$ '); }
  } else if (B.mode === 'cheer') { tx = B.x; tz = B.z; B.t += dt; B.sit += (0 - B.sit) * k; if (B.t > 1.9) B.mode = 'roam'; }
  B.cheer += ((B.mode === 'cheer' && B.t > .25 ? 1 : 0) - B.cheer) * k;
  // walk towards (tx, tz) on the floor
  const dx = (tx - B.x) / K, dz = tz - B.z, dist = Math.hypot(dx, dz);
  if (dist > (B.mode === 'roam' ? .05 : .02)) B.moving = true; else if (dist < .012) B.moving = false; // idle, it does not shuffle after every small move of the pointer
  const v = B.moving && B.sit < .3 ? Math.min(vmax, dist * 5) : 0;
  if (v > 0) { B.x += dx / dist * v * dt * K; B.z += dz / dist * v * dt; }
  B.walk += ((v > .02 ? 1 : 0) - B.walk) * k; B.f += v / SH / WALK.step * dt;
  B.yaw += wrap((v > .02 ? Math.atan2(-dz, dx) : rest) - B.yaw) * k;
  // head: at the laptop when seated; else a hand that is carrying, else the pointer
  const sc = EYE.d / (EYE.d - B.z), sx = (EYE.x + (B.x / K - EYE.x) * sc) * K, headY = H - (EYE.y + (FLOOR / K + B.top1 * SH - EYE.y) * sc) * K; // where its head is on the page
  const A = ARMS.find(A => A.piece && A.piece.state === 'held'), [ix, iy] = A ? tcpPage(A) : seen ? [px, py] : [sx, headY], face = B.sit > .5 ? 0 : Math.sin(-B.yaw);
  B.hy += (clamp((ix - sx) / W * 3.2, -1.1, 1.1) * face - B.hy) * k; B.hp += ((B.sit > .5 ? .25 : clamp((iy - headY) / H * 1.3, -.35, .5)) - B.hp) * k;
  botPose(B); B.holder.rotation.y = B.yaw; B.holder.position.set(B.x / K, 0, B.z); B.holder.updateMatrixWorld(true); bbox.setFromObject(B.holder);
  B.holder.position.y = FLOOR / K - bbox.min.y + Math.abs(Math.sin(now * 10)) * .018 * B.cheer; // feet on the floor in every pose; a bounce when cheering
  blobs[2].position.set(B.x / K, FLOOR / K + .006, B.z);
  const bl = B.mode === 'desk' && Math.floor(now * 2.5) % 2; if (bl !== term.blink) { term.blink = bl; term.dirty = true; }
  if (term.dirty) termDraw();
  if (say.textContent !== msg) { say.textContent = msg; say.hidden = !msg; }
  if (msg) say.style.transform = `translate(${sx.toFixed(1)}px,${(headY - 34).toFixed(1)}px) translateX(-50%)`;
}

// ===================================================================================
// Letters: rigid things under gravity, bouncing on the floor and the side walls, coming to rest on an edge.
// ===================================================================================
const knock = (p, vx, vy) => {
  if (p.state === 'held') return;
  const v = Math.hypot(vx, vy) || 1, k = Math.min(1, 1500 / v);
  p.vx = vx * k * .75 + (Math.random() - .5) * 500; p.vy = vy * k * .5 - 250 - Math.random() * 450; p.va = (Math.random() - .5) * 16;
  if (GO && p.state === 'home') BOT.n++;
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
  // the humanoid: as tall as the gap under the links allows (it stands a little way back, so perspective shrinks it)
  const nav = document.querySelector('nav').getBoundingClientRect(), sb = EYE.d / (EYE.d - BZ), un = (x, up, z) => { const c = (EYE.d - z) / EYE.d; return [EYE.x + (x / K - EYE.x) * c, EYE.y + (up / K - EYE.y) * c]; }; // page px → world, at depth z
  SH = clamp((H - FLOOR - nav.bottom) * .9 / (K * BOT.top1 * sb), .18, .3); BOT.R.root.scale.setScalar(SH);
  desk.scale.set(-SH, SH, SH); desk.position.set(un(Math.min(nav.right + 70, W * .74), 0, -.8)[0], FLOOR / K, -.8); // mirrored: the stool just right of the links, the desk under them
  { const [x, y] = un(W * .845, H * .8, -3), w = W * .245 / K * (EYE.d + 3) / EYE.d; wall.position.set(x, y, -3); wall.scale.setScalar(w); }
  Object.assign(BOT, {x: W * .5, z: BZ, mode: 'roam', sit: 0, cheer: 0, moving: false}); GO = false; GIVE = null; STAT.v = STAT.a = 0;
  term.lines = ['# sweep the pointer fast', '# across the name', '$ ']; term.dirty = true;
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
  const busy = drift || pieces.some(p => p.state !== 'home') || ARMS.some(A => A.busy || A.seg) || BOT.walk > .02 || BOT.moving || BOT.mode !== 'roam';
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
  bot: {x: Math.round(BOT.x), z: +BOT.z.toFixed(2), mode: BOT.mode, sit: +BOT.sit.toFixed(2), go: GO, give: GIVE && (GIVE.got ? 'got' : GIVE.there ? 'there' : 'coming'), size: +SH.toFixed(3), term: term.lines.slice(-3)}, stat: {v: +STAT.v.toFixed(1), a: +STAT.a.toFixed(0)}, pieces: pieces.map(p => p.state)});
window.__step = (secs, dt = 1 / 60) => { for (let i = 0; i < secs / dt; i++) advance(dt); show(); return window.__home(); }; // tests: run ahead without waiting
window.__knock = (i, vx, vy) => knock(pieces[i], vx, vy);
window.__bot = BOT;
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
