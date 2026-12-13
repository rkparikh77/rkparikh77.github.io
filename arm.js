// The robot-world-model arm (env.py), link for link: planar 3-link, 0.13 / 0.11 / 0.08 m with its joint limits,
// scaled ×3.6 to read on screen, and the MPPI planner that steers it on its exact kinematics.
// Used by the /work/ tour's arm stop (stage.js) and tested headless (tools/test_arm_mppi.py). No rendering here.
export const LK = [.13, .11, .08].map(l => l * 3.6), LIM = [85, 75, 75].map(d => d * Math.PI / 180), REACH = LK[0] + LK[1] + LK[2];
export const K = 48, HZ = 14, DT = .06;
const SIG = .9, LAM = .05, UMAX = 2.5;

// Tip position in the arm's plane: x along the zero pose, z to its right (joint angles count the other way).
export const fk = (q, out) => { let a = 0, x = 0, z = 0; for (let i = 0; i < 3; i++) { a += q[i]; x += LK[i] * Math.cos(a); z -= LK[i] * Math.sin(a); } out[0] = x; out[1] = z; return out; };

const gauss = () => { let u = 0; while (!u) u = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random()); };

// One planner per arm. step() runs one MPPI iteration toward G, moves q by the first control and returns the tip error.
// tips holds every sampled rollout's tip path (K × HZ × 2) and kb the lowest-cost one, for drawing the fan.
export function planner(q0 = [.4, -.8, .6]) {
  const q = q0.slice(), G = [0, 0], U = Array.from({length: HZ}, () => [0, 0, 0]);
  const eps = new Float32Array(K * HZ * 3), cost = new Float32Array(K), tips = new Float32Array(K * HZ * 2), qs = [0, 0, 0], tp = [0, 0];
  const P = {q, G, tips, kb: 0, step() {
    let cmin = Infinity;
    for (let k = 0; k < K; k++) {
      qs[0] = q[0]; qs[1] = q[1]; qs[2] = q[2]; let c = 0;
      for (let h = 0; h < HZ; h++) for (let i = 0; i < 3; i++) {
        const e = eps[(k * HZ + h) * 3 + i] = SIG * gauss(), u = U[h][i] + e;
        const nq = qs[i] + u * DT; qs[i] = Math.max(-LIM[i], Math.min(LIM[i], nq)); c += 4 * Math.abs(nq - qs[i]); // pushing into a joint limit costs
        if (i === 2) { fk(qs, tp); tips[(k * HZ + h) * 2] = tp[0]; tips[(k * HZ + h) * 2 + 1] = tp[1];
          const dx = tp[0] - G[0], dz = tp[1] - G[1]; c += (dx * dx + dz * dz) * (h === HZ - 1 ? 8 : 1) + .002 * (U[h][0] ** 2 + U[h][1] ** 2 + U[h][2] ** 2); }
      }
      cost[k] = c; cmin = Math.min(cmin, c);
    }
    let wsum = 0; for (let k = 0; k < K; k++) { cost[k] = Math.exp(-(cost[k] - cmin) / LAM); wsum += cost[k]; if (cost[k] === 1) P.kb = k; }
    for (let h = 0; h < HZ; h++) for (let i = 0; i < 3; i++) { let a = 0; for (let k = 0; k < K; k++) a += cost[k] * eps[(k * HZ + h) * 3 + i]; U[h][i] = Math.max(-UMAX, Math.min(UMAX, U[h][i] + a / wsum)); }
    for (let i = 0; i < 3; i++) q[i] = Math.max(-LIM[i], Math.min(LIM[i], q[i] + U[0][i] * DT));
    U.push(U.shift().fill(0));
    fk(q, tp); return Math.hypot(tp[0] - G[0], tp[1] - G[1]);
  }};
  return P;
}
console.assert(Math.abs(fk([0, 0, 0], [0, 0])[0] - REACH) < 1e-9, 'arm FK: straight arm must reach the summed link length');
