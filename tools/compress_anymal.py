# Shrinks anymal.json by rounding (poses to 4 decimals, foot forces to 1) and checks the replay is unchanged:
# the contact pattern (force > 1 N, what the site draws) must match exactly and poses must stay within 1e-4.
# Usage: python3 tools/compress_anymal.py [--check]   (--check only verifies the file is already compressed)
import json, pathlib, sys
f = pathlib.Path(__file__).parent.parent / 'anymal.json'
D = json.loads(f.read_text())
R = {k: [round(v, 1 if k == 'force' else 4) for v in D[k]] for k in ('pos', 'quat', 'q', 'force')}
R = {**D, **R}
assert [v > 1 for v in R['force']] == [v > 1 for v in D['force']], 'contact pattern changed'
for k in ('pos', 'quat', 'q'): assert max(abs(a - b) for a, b in zip(R[k], D[k])) <= 5e-5 + 1e-12, k
assert all(len(R[k]) == len(D[k]) for k in D if isinstance(D[k], list))
out = json.dumps(R, separators=(',', ':'))
if '--check' in sys.argv:
    assert out == f.read_text(), 'anymal.json is not compressed; run without --check'; print('anymal.json compressed, replay identical')
else:
    before = f.stat().st_size; f.write_text(out); print(f'{before} -> {len(out)} bytes; contact pattern identical, pose error <= 5e-5')
