// A project card as a piece of cloth (work page, orbit.js): an nx × ny grid of particles moved by Verlet integration,
// held together by distance constraints (neighbours, and two apart for bending stiffness) and pulled softly back
// towards its flat rest shape around its own centre, so it ripples while dragged and lies flat again when let go.
// No gravity: the projects drift in zero g. Plain arrays, no three.js, so tools/test_cloth.mjs can run it in Node.
export function makeCloth(nx, ny, w, h) {
  const n = nx * ny, p = new Float32Array(3 * n), o = new Float32Array(2 * n), cons = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; o[2 * k] = (i / (nx - 1) - .5) * w; o[2 * k + 1] = (.5 - j / (ny - 1)) * h; } // rows top to bottom, as PlaneGeometry
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) for (const [di, dj] of [[1, 0], [0, 1], [1, 1], [1, -1], [2, 0], [0, 2]]) {
    const i2 = i + di, j2 = j + dj; if (i2 >= nx || j2 < 0 || j2 >= ny) continue;
    const a = j * nx + i, b = j2 * nx + i2; cons.push(a, b, Math.hypot(o[2 * a] - o[2 * b], o[2 * a + 1] - o[2 * b + 1]));
  }
  return {nx, ny, n, p, q: new Float32Array(3 * n), o, cons, c: [0, 0, 0]};
}
// put the cloth flat at centre c in the plane spanned by unit vectors ex, ey, at rest
export function place(C, c, ex, ey) {
  for (let k = 0; k < C.n; k++) for (let d = 0; d < 3; d++) C.p[3 * k + d] = C.q[3 * k + d] = c[d] + ex[d] * C.o[2 * k] + ey[d] * C.o[2 * k + 1];
  C.c = [...c];
}
// one step. home: where its centre should drift to (null: stay). grab: {k, x: [x,y,z]} pins particle k there.
export function step(C, {ex, ey, home = null, grab = null, shape = .12, pull = .02, damp = .965, iters = 4}) {
  const {p, q, o, n, cons} = C, c = [0, 0, 0];
  for (let k = 0; k < 3 * n; k++) { const v = (p[k] - q[k]) * damp; q[k] = p[k]; p[k] += v; c[k % 3] += p[k] / n; }
  const h = home ? [0, 1, 2].map(d => (home[d] - c[d]) * pull) : [0, 0, 0];
  for (let k = 0; k < n; k++) for (let d = 0; d < 3; d++) { const t = c[d] + ex[d] * o[2 * k] + ey[d] * o[2 * k + 1]; p[3 * k + d] += (t - p[3 * k + d]) * shape + h[d]; }
  const pin = () => { if (grab) for (let d = 0; d < 3; d++) p[3 * grab.k + d] = grab.x[d]; };
  pin();
  for (let it = 0; it < iters; it++) {
    for (let m = 0; m < cons.length; m += 3) {
      const a = 3 * cons[m], b = 3 * cons[m + 1], dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], l = Math.hypot(dx, dy, dz) || 1e-9, f = (l - cons[m + 2]) / l * .5;
      p[a] += dx * f; p[a + 1] += dy * f; p[a + 2] += dz * f; p[b] -= dx * f; p[b + 1] -= dy * f; p[b + 2] -= dz * f;
    }
    pin();
  }
  C.c = [0, 1, 2].map(d => { let s = 0; for (let k = 0; k < n; k++) s += p[3 * k + d]; return s / n; });
}
// how far the cloth is from lying flat at its centre (m): 0 when at rest
export function wrinkle(C, ex, ey) {
  let m = 0; for (let k = 0; k < C.n; k++) m = Math.max(m, Math.hypot(...[0, 1, 2].map(d => C.p[3 * k + d] - (C.c[d] + ex[d] * C.o[2 * k] + ey[d] * C.o[2 * k + 1]))));
  return m;
}
