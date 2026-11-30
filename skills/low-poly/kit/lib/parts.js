// Small parts most pieces need: blob shadows to ground things on the white
// page, and a soft dollop (a heap of sauce, cream, or anything that slumps).
import * as THREE from 'three';
import { mesh, planarUV, sculpt } from './kit.js';
import { blobShadowTexture } from './paint.js';

// A blob shadow decal lying at height `y`, nudged a little away from the
// light (`away` is a unit [x, z] pointing from the key light across the
// ground). Size it to about 1.15 times the footprint of what casts it: much
// wider reads as a grey halo round the thing, not as its shadow.
export function shadowDecal(geometry, material, { x, z, w, d, yaw = 0, y = 0.002, away = [0.421, -0.337] }) {
  const shadow = new THREE.Mesh(geometry, material);
  shadow.position.set(x + away[0] * 0.12, y, z + away[1] * 0.12);
  shadow.rotation.y = yaw;
  shadow.scale.set(w, 1, d);
  shadow.renderOrder = 1;
  shadow.userData.decal = true;
  shadow.raycast = () => {};
  return shadow;
}

// Everything a piece needs to make its shadows: one shared plane and texture,
// and `shade(opacity)` for a material in a warm dark tint.
export function shadows(tint = 0x3b2818) {
  const geometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const texture = blobShadowTexture();
  const shade = (opacity) =>
    new THREE.MeshBasicMaterial({ map: texture, color: tint, transparent: true, opacity, depthWrite: false });
  return { geometry, shade, decal: (opacity, spec) => shadowDecal(geometry, shade(opacity), spec) };
}

// A dollop: a blob with a flat underside and a wobbly edge, textured from
// above. `n` is a noise3 function, rx and rz its half widths, top its height.
export function dollop(n, { rx, rz, top, seed = 0 }, material, name) {
  const geo = sculpt(1, (v) => {
    const a = Math.atan2(v.z, v.x);
    const edge = 1 + 0.12 * n(Math.cos(a) * 1.3 + seed, Math.sin(a) * 1.3, seed);
    v.set(v.x * rx * edge, v.y > 0 ? top * v.y ** 1.2 : 0, v.z * rz * edge);
  });
  geo.computeVertexNormals();
  planarUV(geo, { rx: rx * 1.15, rz: rz * 1.15 });
  return mesh(geo, material, name);
}
