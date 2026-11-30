// A tiny texel-by-texel painter for small, hand-painted looking textures: the
// kind an N64 would stretch over a model and soften with bilinear filtering.
// Colours are [r, g, b] in 0 to 1, sRGB.
import * as THREE from 'three';
import { scatter } from './kit.js';

const TAU = Math.PI * 2;
const clamp01 = (x) => Math.min(1, Math.max(0, x));

// Round features scattered over a disc in the middle of a texture, as
// { x, y, r, turn } in UV units.
export function spots(rand, count, within, gap, [rMin, rMax]) {
  return scatter(rand, count, within, gap).map(({ x, z }) => ({
    x: 0.5 + x,
    y: 0.5 + z,
    r: rand.range(rMin, rMax),
    turn: rand() * TAU,
  }));
}

export const smoothstep = (edge0, edge1, x) => {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};
export const rgb = (hex) => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

// Calls `texel(u, v)` for every texel, averaging a `samples` by `samples` grid,
// and returns the texture. `texel` returns [r, g, b] or [r, g, b, a].
export function paint(width, height, texel, samples = 2) {
  const data = new Uint8Array(width * height * 4);
  const sum = [0, 0, 0, 0];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      sum.fill(0);
      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const c = texel((x + (sx + 0.5) / samples) / width, (y + (sy + 0.5) / samples) / height);
          sum[0] += c[0];
          sum[1] += c[1];
          sum[2] += c[2];
          sum[3] += c[3] ?? 1;
        }
      }
      const i = (y * width + x) * 4;
      for (let k = 0; k < 4; k++) data[i + k] = Math.round(clamp01(sum[k] / (samples * samples)) * 255);
    }
  }
  const texture = new THREE.DataTexture(data, width, height);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

// Light a painted ball of radius `r` at offset (dx, dy) from its centre, with
// `light` a unit [u, v, up] vector toward the light. Null outside the ball.
export function ball(dx, dy, r, light) {
  const q2 = (dx * dx + dy * dy) / (r * r);
  if (q2 >= 1) return null;
  const nx = dx / r;
  const ny = dy / r;
  const nz = Math.sqrt(1 - q2);
  const lambert = Math.max(0, nx * light[0] + ny * light[1] + nz * light[2]);
  // Blinn highlight, with the viewer straight above the surface.
  const hz = light[2] + 1;
  const h = Math.hypot(light[0], light[1], hz);
  const spec = Math.max(0, (nx * light[0] + ny * light[1] + nz * hz) / h) ** 24;
  return { lambert, spec, edge: Math.sqrt(q2) };
}

// Polished steel as a matcap: bright sky overhead, a hard dark horizon, a warm
// bounce from the table below, and a hot spot from the key light.
export function steelMatcap(size = 128) {
  const sky = rgb(0xf4f6f8);
  const upper = rgb(0xc4c9cf);
  const horizon = rgb(0x5c6269);
  const floor = rgb(0xbab4ab);
  return paint(size, size, (u, v) => {
    const x = u * 2 - 1;
    const y = v * 2 - 1;
    let c = y > -0.08 ? mix(upper, sky, smoothstep(0, 0.9, y)) : mix(horizon, floor, smoothstep(-0.12, -0.85, y));
    c = mix(c, horizon, (1 - smoothstep(0, 0.14, Math.abs(y + 0.08))) * 0.5);
    c = mix(c, [1, 1, 1], (1 - smoothstep(0.05, 0.32, Math.hypot(x + 0.38, y - 0.42))) * 0.85);
    return mul(c, 1 - smoothstep(0.86, 1, Math.hypot(x, y)) * 0.25);
  });
}

// A blob shadow: white with a solid core whose alpha falls away to the edge.
// Tint it with the material colour.
export function blobShadowTexture(size = 64) {
  return paint(size, size, (u, v) => [1, 1, 1, (1 - smoothstep(0.45, 1, Math.hypot(u * 2 - 1, v * 2 - 1))) ** 1.3]);
}
