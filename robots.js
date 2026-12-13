// Loads a robot baked by tools/bake_robot.py (models/<name>.json + .bin: MuJoCo joint tree, welded meshes,
// per-vertex colours) and builds jointed three.js copies of it. Everything stays in the MuJoCo frame (z up, metres).
import * as THREE from 'three';
import {toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js';

const lin = c => { c /= 255; return c < .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }; // baked colours are sRGB

export async function loadRobot(name, material, crease = .6) {
  const [meta, buf] = await Promise.all([fetch(`/models/${name}.json`).then(r => r.json()), fetch(`/models/${name}.bin`).then(r => r.arrayBuffer())]);
  const geos = meta.parts.map(p => {
    const g = new THREE.BufferGeometry(), c8 = new Uint8Array(buf, p.c, p.nv * 4), c = new Float32Array(p.nv * 3);
    for (let i = 0; i < p.nv; i++) for (let k = 0; k < 3; k++) c[i * 3 + k] = lin(c8[i * 4 + k]);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buf, p.v, p.nv * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, p.f, p.nf * 3), 1));
    return toCreasedNormals(g, crease); // welded meshes carry no normals: smooth ones, with edges sharper than the crease kept sharp
  });
  // one jointed copy: root (MuJoCo frame), body(name) → that body's moving frame, set(joint, q)
  return () => {
    const root = new THREE.Group(), B = [], J = {}, byName = {};
    meta.bodies.forEach(b => {
      const g = new THREE.Group(), j = new THREE.Group(); g.add(j);
      g.position.fromArray(b.pos); g.quaternion.set(b.quat[1], b.quat[2], b.quat[3], b.quat[0]);
      (b.parent < 0 ? root : B[b.parent].j).add(g); B.push({g, j}); byName[b.name] = j;
      if (b.joint) J[b.joint.name] = {o: j, axis: new THREE.Vector3(...b.joint.axis), slide: b.joint.slide, range: b.joint.range};
    });
    meta.parts.forEach((p, k) => { const m = new THREE.Mesh(geos[k], material); m.position.fromArray(p.pos); m.quaternion.set(p.quat[1], p.quat[2], p.quat[3], p.quat[0]); B[p.body].j.add(m); });
    return {root, joints: J, body: n => byName[n], frame: n => B[meta.bodies.findIndex(b => b.name === n)].g,
      set(n, q) { const j = J[n]; if (j.slide) j.o.position.copy(j.axis).multiplyScalar(q); else j.o.quaternion.setFromAxisAngle(j.axis, q); }};
  };
}
