# Runs the tour's arm planner (arm.js) headless in node and asserts it reaches sampled reachable targets:
# within 3 cm (arm units) in 135 steps, and settling within 1.2 cm in 240.
# Usage: python3 tools/test_arm_mppi.py
import pathlib, subprocess, tempfile
arm = (pathlib.Path(__file__).parent.parent / 'arm.js').read_text()
check = """
const reach = (tol, steps) => { let ok = 0; for (let g = 0; g < 100; g++) { const P = planner();
  fk(LIM.map(l => (Math.random() * 2 - 1) * l * .8), P.G); let e; for (let i = 0; i < steps; i++) { e = P.step(); if (e < tol) break; } if (e < tol) ok++; } return ok; };
const a = reach(.03, 135), b = reach(.012, 240);
console.log('reached 3 cm in 135 steps:', a, '/ 100;  1.2 cm in 240 steps:', b, '/ 100');
if (a < 85 || b < 85) process.exit(1);
"""
with tempfile.NamedTemporaryFile('w', suffix='.mjs', delete=False) as f: f.write(arm + check)
r = subprocess.run(['node', f.name]); raise SystemExit(r.returncode)
