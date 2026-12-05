# Runs the arm's MPPI planner from stage.js headless (node) and asserts it reaches sampled targets.
# Usage: python3 test_arm_mppi.py
import pathlib, subprocess, tempfile
src = (pathlib.Path(__file__).parent.parent / 'stage.js').read_text()
a, b = src.index('const fk = (q, out)'), src.index('console.assert(Math.abs(fk(')
body = '\n'.join(l for l in src[a:b].split('\n') if not l.startswith(('const fan', 'fan.geometry.setAttribute', 'const best', 'best.geometry.setAttribute')))
stub = """const LK=[.13,.11,.08].map(l=>l*3.6), LIM=[85,75,75].map(d=>d*Math.PI/180), TOP=.62;
const mk=n=>({geometry:{attributes:{position:{array:new Float32Array(n),needsUpdate:false}}}});
const fan=mk(48*13*6), best=mk(14*3), goal={position:{set(){}}}, joints=[{rotation:{}},{rotation:{}},{rotation:{}}];
"""
check = """
let ok=0; for (let g=0; g<100; g++){ newGoal(); let e; for(let i=0;i<135;i++){ e=mppi(); if(e<.03) break;} if(e<.03) ok++; }
console.log('reached', ok, '/ 100'); if (ok < 85) process.exit(1);
"""
with tempfile.NamedTemporaryFile('w', suffix='.mjs', delete=False) as f: f.write(stub + body + check)
r = subprocess.run(['node', f.name]); raise SystemExit(r.returncode)
