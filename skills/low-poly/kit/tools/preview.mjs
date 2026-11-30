// Previews a PS1 piece without a browser: a tiny software rasterizer that draws
// it the way the PS1 look does, unlit, nearest-sampled (blob shadows bilinear),
// no anti-aliasing, on white. `k` is how far tappable items are open (0 to 1), `azimuth` turns the
// camera round in degrees, and `elevation` scales its height (5 is near top-down).
//   node --import ./tools/register.mjs tools/preview.mjs <scene.js> <out.png> <width> <height> <k> <azimuth> [elevation]
// Photo textures load from disk through ImageMagick; the output PNG too. Set HIDE
// to a comma-separated list of object names to leave them out. Matcaps are looked
// up by the view-space normal, a touch simpler than three.js's own lookup.
import { execFileSync } from 'node:child_process';
import { resolve as resolvePath } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';

const [, , scenePath, out, W0, H0, K, AZ, ELEV] = process.argv;
const W = Number(W0);
const H = Number(H0);

const images = new Map();
function readImage(path) {
  if (!images.has(path)) {
    const [w, h] = execFileSync('magick', ['identify', '-format', '%w %h', path]).toString().split(' ').map(Number);
    const data = execFileSync('magick', [path, '-depth', '8', 'rgba:-'], { maxBuffer: 1 << 28 });
    images.set(path, { data: new Uint8Array(data), width: w, height: h });
  }
  return images.get(path);
}
THREE.TextureLoader.prototype.load = function (url) {
  const texture = new THREE.Texture();
  texture.image = readImage(fileURLToPath(url));
  return texture;
};

const { toPS1 } = await import(new URL('../lib/ps1.js', import.meta.url).href);
const { build } = await import(pathToFileURL(resolvePath(scenePath)).href);
const { root, items, fit } = build();
// HIDE (comma separated names) leaves parts out, to see what is under them.
for (const name of (process.env.HIDE ?? '').split(',').filter(Boolean)) root.getObjectByName(name).visible = false;
toPS1(root);
for (const item of items) if (item.open) item.open(item.object, Number(K));
root.updateMatrixWorld(true);

const camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 200);
const vertical = THREE.MathUtils.degToRad(30);
const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * camera.aspect);
const distance = (fit.radius / Math.sin(Math.min(vertical, horizontal) / 2)) * 1.04;
const direction = new THREE.Vector3(...(fit.direction ?? [0.27, 0.62, 0.74]));
if (ELEV) direction.y *= Number(ELEV);
direction.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(Number(AZ)));
const target = new THREE.Vector3(...fit.target);
camera.position.copy(target).addScaledVector(direction, distance);
camera.lookAt(target);
camera.updateMatrixWorld();

const toLinear = new Float32Array(256).map((_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});
const toSRGB = (c) => {
  const x = Math.min(1, Math.max(0, c));
  return x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055;
};
const frame = new Float32Array(W * H * 3).fill(1);
const depth = new Float32Array(W * H).fill(Number.POSITIVE_INFINITY);

function sample(texture, u, v) {
  const wrap = (x, mode) => {
    if (mode === THREE.RepeatWrapping) return x - Math.floor(x);
    if (mode === THREE.MirroredRepeatWrapping) return 1 - Math.abs((((x % 2) + 2) % 2) - 1);
    return Math.min(1, Math.max(0, x));
  };
  const { data, width, height } = texture.image;
  const s = wrap(u, texture.wrapS);
  const t = wrap(v, texture.wrapT);
  const row = texture.flipY ? 1 - t : t;
  if (texture.magFilter === THREE.LinearFilter) {
    // Bilinear, as the GPU samples a texture the PS1 treatment leaves smooth.
    const index = (i, n, mode) => (mode === THREE.RepeatWrapping ? ((i % n) + n) % n : Math.min(n - 1, Math.max(0, i)));
    const x = s * width - 0.5;
    const y = row * height - 0.5;
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const at = (i, j) => (index(j, height, texture.wrapT) * width + index(i, width, texture.wrapS)) * 4;
    const corners = [at(x0, y0), at(x0 + 1, y0), at(x0, y0 + 1), at(x0 + 1, y0 + 1)];
    const weights = [(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy];
    // Colours stay whole numbers for the sRGB lookup; alpha keeps its fraction.
    return [0, 1, 2, 3].map((c) => {
      const value = corners.reduce((sum, i, k) => sum + data[i + c] * weights[k], 0);
      return c < 3 ? Math.round(value) : value;
    });
  }
  const x = Math.min(width - 1, Math.floor(s * width));
  const y = Math.min(height - 1, Math.floor(row * height));
  const i = (y * width + x) * 4;
  return [data[i], data[i + 1], data[i + 2], data[i + 3]];
}

const clip = new THREE.Vector4();
const p = new THREE.Vector3();
const q = new THREE.Vector3();
function drawMesh(mesh, transparentPass) {
  const g = mesh.geometry;
  const position = g.attributes.position;
  const morph = g.morphAttributes.position?.[0];
  const influence = mesh.morphTargetInfluences?.[0] ?? 0;
  const uv = g.attributes.uv;
  const normals = g.attributes.normal;
  const colors = g.attributes.color;
  const normalMatrix = new THREE.Matrix3().getNormalMatrix(new THREE.Matrix4().multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld));
  const nv = new THREE.Vector3();
  const index = g.index;
  const mvp = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(mesh.matrixWorld);
  const materials = [mesh.material].flat();
  const groups = g.groups.length ? g.groups : [{ start: 0, count: index ? index.count : position.count, materialIndex: 0 }];
  for (const group of groups) {
    const material = Array.isArray(mesh.material) ? materials[group.materialIndex] : materials[0];
    if (!material || material.transparent !== transparentPass) continue;
    for (let f = group.start; f < group.start + group.count; f += 3) {
      const vs = [];
      for (let k = 0; k < 3; k++) {
        const i = index ? index.getX(f + k) : f + k;
        p.fromBufferAttribute(position, i);
        if (morph && influence) p.lerp(q.fromBufferAttribute(morph, i), influence);
        clip.set(p.x, p.y, p.z, 1).applyMatrix4(mvp);
        if (clip.w <= 0) break;
        vs.push({
          x: (clip.x / clip.w * 0.5 + 0.5) * W,
          y: (1 - (clip.y / clip.w * 0.5 + 0.5)) * H,
          z: clip.z / clip.w,
          iw: 1 / clip.w,
          u: uv ? uv.getX(i) : 0,
          v: uv ? uv.getY(i) : 0,
          ...(material.matcap && normals && { m: nv.fromBufferAttribute(normals, i).applyMatrix3(normalMatrix).normalize().toArray() }),
          c: colors && material.vertexColors ? [colors.getX(i), colors.getY(i), colors.getZ(i)] : [1, 1, 1],
        });
      }
      if (vs.length < 3) continue;
      const [a, b, c] = vs;
      const area = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
      if (area === 0) continue;
      if (material.side === THREE.FrontSide && area > 0) continue; // screen y runs down, so front faces wind negative
      const x0 = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x)));
      const x1 = Math.min(W - 1, Math.ceil(Math.max(a.x, b.x, c.x)));
      const y0 = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y)));
      const y1 = Math.min(H - 1, Math.ceil(Math.max(a.y, b.y, c.y)));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const px = x + 0.5;
          const py = y + 0.5;
          const wa = ((b.x - px) * (c.y - py) - (c.x - px) * (b.y - py)) / area;
          const wb = ((c.x - px) * (a.y - py) - (a.x - px) * (c.y - py)) / area;
          const wc = 1 - wa - wb;
          if (wa < 0 || wb < 0 || wc < 0) continue;
          const z = wa * a.z + wb * b.z + wc * c.z;
          const at = y * W + x;
          if (z >= depth[at] || z < -1 || z > 1) continue;
          const iw = wa * a.iw + wb * b.iw + wc * c.iw;
          const pa = (wa * a.iw) / iw;
          const pb = (wb * b.iw) / iw;
          const pc = (wc * c.iw) / iw;
          let r = material.color.r;
          let gg = material.color.g;
          let bb = material.color.b;
          let alpha = material.opacity;
          if (material.matcap && a.m) {
            const nx = pa * a.m[0] + pb * b.m[0] + pc * c.m[0];
            const ny = pa * a.m[1] + pb * b.m[1] + pc * c.m[1];
            const t = sample(material.matcap, nx * 0.495 + 0.5, ny * 0.495 + 0.5);
            r *= toLinear[t[0]];
            gg *= toLinear[t[1]];
            bb *= toLinear[t[2]];
          }
          if (material.map) {
            const t = sample(material.map, pa * a.u + pb * b.u + pc * c.u, pa * a.v + pb * b.v + pc * c.v);
            r *= toLinear[t[0]];
            gg *= toLinear[t[1]];
            bb *= toLinear[t[2]];
            alpha *= t[3] / 255;
            if (material.alphaTest && t[3] / 255 < material.alphaTest) continue;
          }
          r *= pa * a.c[0] + pb * b.c[0] + pc * c.c[0];
          gg *= pa * a.c[1] + pb * b.c[1] + pc * c.c[1];
          bb *= pa * a.c[2] + pb * b.c[2] + pc * c.c[2];
          const o = at * 3;
          if (transparentPass) {
            frame[o] = toSRGB(r) * alpha + frame[o] * (1 - alpha);
            frame[o + 1] = toSRGB(gg) * alpha + frame[o + 1] * (1 - alpha);
            frame[o + 2] = toSRGB(bb) * alpha + frame[o + 2] * (1 - alpha);
          } else {
            frame[o] = toSRGB(r);
            frame[o + 1] = toSRGB(gg);
            frame[o + 2] = toSRGB(bb);
            depth[at] = z;
          }
        }
      }
    }
  }
}

const meshes = [];
root.traverse((object) => {
  let visible = true;
  for (let o = object; o; o = o.parent) visible &&= o.visible;
  if (object.isMesh && visible) meshes.push(object);
});
for (const mesh of meshes) drawMesh(mesh, false);
for (const mesh of meshes.sort((m, n) => m.renderOrder - n.renderOrder)) drawMesh(mesh, true);

const bytes = Buffer.alloc(W * H * 3);
for (let i = 0; i < frame.length; i++) bytes[i] = Math.round(frame[i] * 255);
execFileSync('magick', ['-size', `${W}x${H}`, '-depth', '8', 'rgb:-', out], { input: bytes });
console.log('wrote', out);
