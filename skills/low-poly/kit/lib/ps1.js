// The PS1 treatment: bake the light into vertex colours so every material can
// be unlit, cut each texture to a small dithered palette, and sample it
// nearest-neighbour. Pieces build with Lambert materials and keep their models.
import * as THREE from 'three';

// The light baked into vertices: a white sky over a warm grey floor, and a warm
// key from above left, so a piece keeps its form once it is unlit.
export const RETRO_LIGHT = {
  sky: 0xffffff,
  ground: 0x8a7e72,
  hemi: 2.1,
  key: 0xfff0dc,
  keyIntensity: 1.4,
  keyPosition: [-5, 10, 4],
};

const sky = new THREE.Color(RETRO_LIGHT.sky);
const ground = new THREE.Color(RETRO_LIGHT.ground);
const key = new THREE.Color(RETRO_LIGHT.key);
const keyDirection = new THREE.Vector3(...RETRO_LIGHT.keyPosition).normalize();

// Lambert light per vertex, multiplied into the vertex colours.
export function bakeLight(mesh) {
  const geometry = mesh.geometry;
  const normals = geometry.attributes.normal;
  const count = geometry.attributes.position.count;
  const colors = geometry.attributes.color?.array.slice() ?? new Float32Array(count * 3).fill(1);
  const normalMatrix = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
  const n = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    n.fromBufferAttribute(normals, i).applyMatrix3(normalMatrix).normalize();
    const up = 0.5 * n.y + 0.5;
    const direct = Math.max(0, n.dot(keyDirection)) * RETRO_LIGHT.keyIntensity;
    colors[i * 3] *= ((ground.r + (sky.r - ground.r) * up) * RETRO_LIGHT.hemi + key.r * direct) / Math.PI;
    colors[i * 3 + 1] *= ((ground.g + (sky.g - ground.g) * up) * RETRO_LIGHT.hemi + key.g * direct) / Math.PI;
    colors[i * 3 + 2] *= ((ground.b + (sky.b - ground.b) * up) * RETRO_LIGHT.hemi + key.b * direct) / Math.PI;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

// Cut a DataTexture to `colors` colours by median cut, then Floyd-Steinberg
// dither it in place. Alpha stays.
// With `dither: false` the colours are banded instead.
export function quantize(texture, colors = 24, { dither = true } = {}) {
  const { data, width, height } = texture.image;
  const pixels = [];
  for (let i = 0; i < data.length; i += 4) pixels.push([data[i], data[i + 1], data[i + 2]]);
  const boxes = [pixels];
  while (boxes.length < colors) {
    // Split the box with the widest spread, along that channel.
    let pick = -1;
    let widest = 0;
    let channel = 0;
    for (let b = 0; b < boxes.length; b++) {
      for (let c = 0; c < 3; c++) {
        let lo = 255;
        let hi = 0;
        for (const p of boxes[b]) {
          if (p[c] < lo) lo = p[c];
          if (p[c] > hi) hi = p[c];
        }
        if (hi - lo > widest) {
          widest = hi - lo;
          pick = b;
          channel = c;
        }
      }
    }
    if (pick < 0) break;
    const box = boxes[pick].sort((p, q) => p[channel] - q[channel]);
    boxes.splice(pick, 1, box.slice(0, box.length >> 1), box.slice(box.length >> 1));
  }
  const palette = boxes.map((box) => [0, 1, 2].map((c) => box.reduce((sum, p) => sum + p[c], 0) / box.length));

  const buffer = Float32Array.from(data);
  const spread = (x, y, error, weight) => {
    if (x < 0 || x >= width || y >= height) return;
    const j = (y * width + x) * 4;
    for (let c = 0; c < 3; c++) buffer[j + c] += error[c] * weight;
  };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      let best = palette[0];
      let bestDistance = Number.POSITIVE_INFINITY;
      for (const p of palette) {
        const d = (p[0] - buffer[i]) ** 2 + (p[1] - buffer[i + 1]) ** 2 + (p[2] - buffer[i + 2]) ** 2;
        if (d < bestDistance) {
          bestDistance = d;
          best = p;
        }
      }
      const error = [buffer[i] - best[0], buffer[i + 1] - best[1], buffer[i + 2] - best[2]];
      for (let c = 0; c < 3; c++) data[i + c] = Math.round(best[c]);
      if (!dither) continue;
      spread(x + 1, y, error, 7 / 16);
      spread(x - 1, y + 1, error, 3 / 16);
      spread(x, y + 1, error, 5 / 16);
      spread(x + 1, y + 1, error, 1 / 16);
    }
  }
  texture.needsUpdate = true;
  return palette.length;
}

// Give a built piece the PS1 treatment: unlit materials with the light baked
// into vertex colours, and quantized, nearest-sampled textures. Matcaps (steel,
// glass) stay matcaps, since they never used the lights. Decals (blob shadows)
// are left alone, lit-free and smoothly sampled: one stretched under a whole
// plate would show its texels nearest-sampled, as a grid of grey streaks.
export function toPS1(root, { colors = 24 } = {}) {
  root.updateMatrixWorld(true);
  const textures = new Set();
  const matcaps = new Set();
  const unlit = new Map();
  const baked = new Set();
  root.traverse((object) => {
    if (!object.isMesh || object.userData.decal) return;
    const materials = [object.material].flat();
    for (const material of materials) {
      if (material.map) textures.add(material.map);
      if (material.matcap) matcaps.add(material.matcap);
    }
    if (materials.some((material) => material.isMeshLambertMaterial) && !baked.has(object.geometry)) {
      bakeLight(object);
      baked.add(object.geometry);
    }
    const swapped = materials.map((material) => {
      if (!material.isMeshLambertMaterial) return material;
      if (!unlit.has(material)) {
        unlit.set(
          material,
          new THREE.MeshBasicMaterial({
            map: material.map,
            vertexColors: true,
            side: material.side,
            transparent: material.transparent,
            opacity: material.opacity,
            alphaTest: material.alphaTest,
          }),
        );
      }
      return unlit.get(material);
    });
    object.material = Array.isArray(object.material) ? swapped : swapped[0];
  });
  // Matcaps are banded, never dithered: a flat surface looks up nearly the same
  // matcap texel across a whole triangle, so a dithered one paints each
  // triangle a different flat grey. No mipmaps either, as on the PS1.
  // Loaded photo textures arrive already dithered (tools/dither.sh).
  const crisp = (texture, dither) => {
    if (texture.isDataTexture) quantize(texture, colors, { dither });
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    texture.generateMipmaps = false;
    texture.needsUpdate = true;
  };
  for (const texture of textures) crisp(texture, true);
  for (const matcap of matcaps) crisp(matcap, false);
}
