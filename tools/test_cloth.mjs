// The project cards' cloth (cloth.js): dragged by a corner it must bend but hold together, follow the hand, and once
// let go lie flat again and drift back home. Usage: node tools/test_cloth.mjs
import {makeCloth, place, step, wrinkle} from '../cloth.js';
const ex = [1, 0, 0], ey = [0, 1, 0], C = makeCloth(9, 6, .9, .56), fail = [];
place(C, [0, 0, 0], ex, ey);
for (let t = 0; t < 60; t++) step(C, {ex, ey, home: [0, 0, 0]});
if (wrinkle(C, ex, ey) > 1e-6) fail.push('not flat at rest');
// drag the top-left corner 0.4 m right and 0.3 m towards the viewer over one second, then hold it
const k = 0, x0 = [...C.p.slice(0, 3)];
let wr = 0;
for (let t = 0; t < 90; t++) { const s = Math.min(1, t / 60); step(C, {ex, ey, grab: {k, x: [x0[0] + .4 * s, x0[1], x0[2] + .3 * s]}, shape: .015, pull: 0}); wr = Math.max(wr, wrinkle(C, ex, ey)); }
let stretch = 0; for (let m = 0; m < C.cons.length; m += 3) { const a = 3 * C.cons[m], b = 3 * C.cons[m + 1]; stretch = Math.max(stretch, Math.abs(Math.hypot(C.p[b] - C.p[a], C.p[b + 1] - C.p[a + 1], C.p[b + 2] - C.p[a + 2]) / C.cons[m + 2] - 1)); }
if (wr < .02) fail.push(`did not bend while dragged (${wr.toFixed(3)} m)`);
if (stretch > .25) fail.push(`tore: an edge stretched ${(stretch * 100).toFixed(0)}%`);
if (C.c[0] < .2) fail.push(`did not follow the hand (centre x ${C.c[0].toFixed(2)} m)`);
// let go: flat again within 3 s, back home within 10 s
for (let t = 0; t < 180; t++) step(C, {ex, ey, home: [0, 0, 0]});
const flat = wrinkle(C, ex, ey);
for (let t = 0; t < 420; t++) step(C, {ex, ey, home: [0, 0, 0]});
const away = Math.hypot(...C.c);
if (flat > .005) fail.push(`still wrinkled 3 s after release (${(flat * 1000).toFixed(1)} mm)`);
if (away > .01) fail.push(`not home 10 s after release (${(away * 100).toFixed(1)} cm away)`);
if (!C.p.every(Number.isFinite)) fail.push('blew up');
console.log(`bend while dragged ${(wr * 100).toFixed(1)} cm, worst stretch ${(stretch * 100).toFixed(0)}%, wrinkle 3 s after release ${(flat * 1000).toFixed(2)} mm, home error after 10 s ${(away * 100).toFixed(2)} cm`);
if (fail.length) { console.error('FAILED: ' + fail.join('; ')); process.exit(1); }
