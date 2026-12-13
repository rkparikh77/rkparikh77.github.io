# Bakes a MuJoCo model's joint tree and visual meshes into models/<name>.json + .bin for the home page (robots.js).
# Meshes are welded on a small grid (vertex clustering) so the files stay small; textures become per-vertex colours.
# Usage: python3 tools/bake_robot.py <model.xml> <name> [grid_mm]      e.g. .../franka_emika_panda/panda.xml panda 2
# Sources: MuJoCo Menagerie (franka_emika_panda, anybotics_anymal_c, skydio_x2); their licences are copied to models/LICENSE-*.txt.
import json, pathlib, sys
import mujoco, numpy as np

xml, name = sys.argv[1], sys.argv[2]
grid = float(sys.argv[3]) / 1000 if len(sys.argv) > 3 else 0.002
m = mujoco.MjModel.from_xml_path(xml)
out = pathlib.Path(__file__).parent.parent / 'models'; out.mkdir(exist_ok=True)

def texture(matid):  # the material's colour image as an (h, w, c) array, or None
    if matid < 0: return None
    ids = np.atleast_1d(m.mat_texid[matid]); tid = next((int(t) for t in ids if t >= 0), -1)
    if tid < 0: return None
    h, w, c = int(m.tex_height[tid]), int(m.tex_width[tid]), int(m.tex_nchannel[tid]); a = int(m.tex_adr[tid])
    return m.tex_data[a:a + h * w * c].reshape(h, w, c)

chunks, off, parts = [], 0, []
def put(arr):
    global off
    b = arr.tobytes(); pad = (-len(b)) % 4; chunks.append(b + b'\0' * pad); o = off; off += len(b) + pad; return o

for g in range(m.ngeom):
    if m.geom_type[g] != mujoco.mjtGeom.mjGEOM_MESH or m.geom_contype[g] or m.geom_conaffinity[g]: continue  # visual meshes only
    i = m.geom_dataid[g]; va, vn, fa, fn = m.mesh_vertadr[i], m.mesh_vertnum[i], m.mesh_faceadr[i], m.mesh_facenum[i]
    V = m.mesh_vert[va:va + vn].astype(np.float64); F = m.mesh_face[fa:fa + fn].astype(np.int64)
    mat = int(m.geom_matid[g]); rgba = (m.mat_rgba[mat] if mat >= 0 else m.geom_rgba[g]).astype(np.float64)
    C = np.tile(rgba, (vn, 1)); tex = texture(mat)
    if tex is not None and m.mesh_texcoordadr[i] >= 0:
        ta = m.mesh_texcoordadr[i]; UV = m.mesh_texcoord[ta:ta + m.mesh_texcoordnum[i]]; FT = m.mesh_facetexcoord[fa:fa + fn]
        h, w, c = tex.shape; uv = UV[FT.reshape(-1)]
        px = tex[np.clip((uv[:, 1] * h).astype(int), 0, h - 1), np.clip((uv[:, 0] * w).astype(int), 0, w - 1)].astype(np.float64) / 255
        if c == 3: px = np.c_[px, np.ones(len(px))]
        acc = np.zeros((vn, 4)); cnt = np.zeros(vn); np.add.at(acc, F.reshape(-1), px); np.add.at(cnt, F.reshape(-1), 1)
        C = acc / np.maximum(cnt, 1)[:, None] * rgba
    # weld: every vertex in the same grid cell becomes one (the cell's mean); faces that collapse are dropped
    key = np.round(V / grid).astype(np.int64); _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.reshape(-1); n = inv.max() + 1
    cnt = np.bincount(inv, minlength=n)[:, None]
    Vw = np.zeros((n, 3)); np.add.at(Vw, inv, V); Vw /= cnt
    Cw = np.zeros((n, 4)); np.add.at(Cw, inv, C); Cw /= cnt
    Fd = inv[F]; ok = (Fd[:, 0] != Fd[:, 1]) & (Fd[:, 1] != Fd[:, 2]) & (Fd[:, 0] != Fd[:, 2]); Fd = Fd[ok]
    assert n < 65536
    Fd = Fd[np.sort(np.unique(np.sort(Fd, axis=1), axis=0, return_index=True)[1])]  # and exact duplicates
    parts.append({'body': int(m.geom_bodyid[g]), 'pos': m.geom_pos[g].round(6).tolist(), 'quat': m.geom_quat[g].round(6).tolist(),
                  'nv': int(n), 'nf': int(len(Fd)), 'v': put(Vw.astype(np.float32)), 'c': put((Cw.clip(0, 1) * 255).astype(np.uint8)), 'f': put(Fd.astype(np.uint16))})

bodies = []
for b in range(m.nbody):
    j = next((k for k in range(m.njnt) if m.jnt_bodyid[k] == b and m.jnt_type[k] in (2, 3)), None)  # slide or hinge
    bodies.append({'name': m.body(b).name, 'parent': int(m.body_parentid[b]) if b else -1, 'pos': m.body_pos[b].round(6).tolist(), 'quat': m.body_quat[b].round(6).tolist(),
                   'joint': None if j is None else {'name': m.joint(j).name, 'slide': bool(m.jnt_type[j] == 2), 'axis': m.jnt_axis[j].round(6).tolist(),
                                                    'pos': m.jnt_pos[j].round(6).tolist(), 'range': m.jnt_range[j].round(5).tolist()}})
key = m.key_qpos[0].round(5).tolist() if m.nkey else None
(out / f'{name}.json').write_text(json.dumps({'robot': name, 'source': 'MuJoCo Menagerie', 'bodies': bodies, 'parts': parts, 'home': key}, separators=(',', ':')))
(out / f'{name}.bin').write_bytes(b''.join(chunks))
print(name, 'parts', len(parts), 'verts', sum(p['nv'] for p in parts), 'faces', sum(p['nf'] for p in parts), 'bin', off // 1024, 'KB')
