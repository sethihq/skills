// The low-poly kit: seeded noise, one flat colour per triangle, and the shape
// builders every piece is sculpted from.
import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;

// mulberry32, so the same seed bakes the same scene on every load.
export function random(seed = 1) {
  let s = seed >>> 0;
  const rand = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  rand.range = (min, max) => min + (max - min) * rand();
  return rand;
}

// Smooth 3D value noise in [-1, 1].
export function noise3(seed = 1) {
  const hash = (x, y, z) => {
    let h =
      (Math.imul(x, 0x27d4eb2d) + Math.imul(y, 0x165667b1) + Math.imul(z, 0x9e3779b1) + Math.imul(seed, 0x85ebca6b)) |
      0;
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
    h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
    return ((h ^ (h >>> 15)) >>> 0) / 4294967295;
  };
  const fade = (t) => t * t * (3 - 2 * t);
  const lerp = (a, b, t) => a + (b - a) * t;
  return (x, y, z) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const zi = Math.floor(z);
    const u = fade(x - xi);
    const v = fade(y - yi);
    const w = fade(z - zi);
    const c = (dx, dy, dz) => hash(xi + dx, yi + dy, zi + dz);
    const near = lerp(lerp(c(0, 0, 0), c(1, 0, 0), u), lerp(c(0, 1, 0), c(1, 1, 0), u), v);
    const far = lerp(lerp(c(0, 0, 1), c(1, 0, 1), u), lerp(c(0, 1, 1), c(1, 1, 1), u), v);
    return lerp(near, far, w) * 2 - 1;
  };
}

export function fbm(noise, x, y, z, octaves = 3) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise(x * freq, y * freq, z * freq);
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return sum / norm;
}

// Seeded points inside a disc, no two closer than `gap`.
export function scatter(rand, count, radius, gap, tries = count * 40) {
  const points = [];
  for (let i = 0; i < tries && points.length < count; i++) {
    const r = radius * Math.sqrt(rand());
    const a = rand() * TAU;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (points.every((p) => (p.x - x) ** 2 + (p.z - z) ** 2 >= gap * gap)) points.push({ x, z });
  }
  return points;
}

export function tumble(rand) {
  return new THREE.Quaternion().setFromEuler(new THREE.Euler(rand() * TAU, rand() * TAU, rand() * TAU));
}

export function jitter(color, rand, amount) {
  return color.multiplyScalar(1 + (rand() - 0.5) * amount);
}

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _ab = new THREE.Vector3();
const _cb = new THREE.Vector3();

// Calls `visit(center, normal, face)` for each triangle of an unindexed geometry.
export function eachFace(geometry, visit) {
  const position = geometry.attributes.position;
  const center = new THREE.Vector3();
  const normal = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 3) {
    _a.fromBufferAttribute(position, i);
    _b.fromBufferAttribute(position, i + 1);
    _c.fromBufferAttribute(position, i + 2);
    center.copy(_a).add(_b).add(_c).divideScalar(3);
    normal.crossVectors(_cb.subVectors(_c, _b), _ab.subVectors(_a, _b)).normalize();
    visit(center, normal, i / 3);
  }
}

// One flat colour per triangle: `paint(center, normal, color, face)` fills in
// `color` for each face. Returns an unindexed geometry with face normals.
export function facets(geometry, paint) {
  const geo = geometry.index ? geometry.toNonIndexed() : geometry;
  const colors = new Float32Array(geo.attributes.position.count * 3);
  const color = new THREE.Color();
  eachFace(geo, (center, normal, face) => {
    paint(center, normal, color, face);
    for (let k = 0; k < 3; k++) color.toArray(colors, (face * 3 + k) * 3);
  });
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

// An icosphere pushed into shape: `shape(v)` gets each welded vertex on the
// unit sphere and moves it in place, so the faces stay shut.
export function sculpt(detail, shape) {
  let geo = new THREE.IcosahedronGeometry(1, detail);
  geo.deleteAttribute('normal');
  geo.deleteAttribute('uv');
  geo = mergeVertices(geo);
  const position = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i).normalize();
    shape(v);
    position.setXYZ(i, v.x, v.y, v.z);
  }
  return geo;
}

export function hull(points) {
  return new ConvexGeometry(points);
}

// A rounded chunk: the hull of jittered, evenly spread points on an ellipsoid.
export function pebble(rand, { points = 16, size = [1, 1, 1], chip = 0.14 } = {}) {
  const golden = Math.PI * (3 - Math.sqrt(5));
  const twist = rand() * TAU;
  const cloud = [];
  for (let i = 0; i < points; i++) {
    const y = 1 - (2 * (i + 0.5)) / points;
    const r = Math.sqrt(1 - y * y);
    const a = twist + i * golden + (rand() - 0.5) * 0.5;
    const k = 1 - chip * rand();
    cloud.push(new THREE.Vector3(Math.cos(a) * r * k * size[0], y * k * size[1], Math.sin(a) * r * k * size[2]));
  }
  return new ConvexGeometry(cloud);
}

// A tube along `curve` whose radius follows `radius(t)`. An end that tapers to
// zero closes to a point; any other end gets a flat cap.
export function taperedTube(curve, { segments = 12, sides = 6, radius }) {
  const frames = curve.computeFrenetFrames(segments, false);
  const vertices = [];
  const index = [];
  const p = new THREE.Vector3();
  for (let i = 0; i <= segments; i++) {
    curve.getPointAt(i / segments, p);
    const r = radius(i / segments);
    const n = frames.normals[i];
    const b = frames.binormals[i];
    for (let j = 0; j < sides; j++) {
      // Same sense as TubeGeometry, so the walls wind outward.
      const cos = -Math.cos((j / sides) * TAU);
      const sin = Math.sin((j / sides) * TAU);
      vertices.push(
        p.x + r * (cos * n.x + sin * b.x),
        p.y + r * (cos * n.y + sin * b.y),
        p.z + r * (cos * n.z + sin * b.z),
      );
    }
  }
  const at = (i, j) => i * sides + (j % sides);
  for (let i = 1; i <= segments; i++) {
    for (let j = 1; j <= sides; j++) {
      const a = at(i - 1, j - 1);
      const b = at(i, j - 1);
      const c = at(i, j);
      const d = at(i - 1, j);
      index.push(a, b, d, b, c, d);
    }
  }
  const cap = (i, facingForward) => {
    const center = vertices.length / 3;
    curve.getPointAt(i / segments, p);
    vertices.push(p.x, p.y, p.z);
    for (let j = 0; j < sides; j++) {
      if (facingForward) index.push(center, at(i, j + 1), at(i, j));
      else index.push(center, at(i, j), at(i, j + 1));
    }
  };
  if (radius(0) > 0) cap(0, false);
  if (radius(1) > 0) cap(segments, true);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setIndex(index);
  return geo;
}

// Profiles are [x, y] pairs. Running one from the axis around to the axis
// gives a closed solid whose faces point outward.
export function lathe(profile, segments, phase = 0) {
  return new THREE.LatheGeometry(
    profile.map(([x, y]) => new THREE.Vector2(x, y)),
    segments,
    phase,
  );
}

// An organically triangulated disc, lifted into a surface by `height(x, z)`.
// The Delaunay triangulation falls out of the lower hull of the points lifted
// onto a paraboloid. Pass `phase` to space the rim evenly from that angle, so it
// can line up with a lathed bowl's wall.
export function disc(rand, { radius, rim = 24, points = 40, gap = radius * 0.22, phase, height }) {
  const flat = [];
  for (let i = 0; i < rim; i++) {
    const a = phase === undefined ? ((i + rand() * 0.3) / rim) * TAU : phase + (i / rim) * TAU;
    flat.push({ x: Math.cos(a) * radius, z: Math.sin(a) * radius });
  }
  flat.push(...scatter(rand, points, radius * 0.84, gap));
  const lifted = new ConvexGeometry(flat.map(({ x, z }) => new THREE.Vector3(x, x * x + z * z, z)));
  const src = lifted.attributes.position;
  const out = [];
  for (let i = 0; i < src.count; i += 3) {
    _a.fromBufferAttribute(src, i);
    _b.fromBufferAttribute(src, i + 1);
    _c.fromBufferAttribute(src, i + 2);
    // Faces looking up belong to the hull's lid, not the triangulation.
    if (_cb.subVectors(_c, _b).cross(_ab.subVectors(_a, _b)).y >= 0) continue;
    for (const v of [_a, _b, _c]) v.y = height(v.x, v.z);
    const up = _cb.subVectors(_c, _b).cross(_ab.subVectors(_a, _b)).y > 0;
    for (const v of up ? [_a, _b, _c] : [_a, _c, _b]) out.push(v.x, v.y, v.z);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  return geo;
}

// Merge coloured pieces into a single geometry for one mesh. Pieces must all be
// indexed or all unindexed.
export function merge(geometries) {
  return mergeGeometries(
    geometries.map((geometry) => {
      const lean = new THREE.BufferGeometry();
      for (const name of ['position', 'normal', 'color']) lean.setAttribute(name, geometry.attributes[name]);
      if (geometry.index) lean.setIndex(geometry.index);
      return lean;
    }),
  );
}

// Weld a geometry's vertices and give it soft, averaged normals.
export function smooth(geometry) {
  for (const name of Object.keys(geometry.attributes)) if (name !== 'position') geometry.deleteAttribute(name);
  const geo = mergeVertices(geometry);
  geo.computeVertexNormals();
  return geo;
}

// One colour per vertex: `paint(position, normal, color)` fills in `color`.
export function paintVertices(geometry, paint) {
  const position = geometry.attributes.position;
  const normals = geometry.attributes.normal;
  const colors = new Float32Array(position.count * 3);
  const p = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const color = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    if (normals) normal.fromBufferAttribute(normals, i);
    paint(p, normal, color);
    color.toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

// Top-down UVs: local x across [-rx, rx] and z across [-rz, rz] land on the
// `u` by `v` patch of the texture.
export function planarUV(geometry, { rx, rz, u = [0, 1], v = [0, 1] }) {
  const position = geometry.attributes.position;
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    uv[i * 2] = u[0] + (u[1] - u[0]) * (position.getX(i) / (2 * rx) + 0.5);
    uv[i * 2 + 1] = v[0] + (v[1] - v[0]) * (position.getZ(i) / (2 * rz) + 0.5);
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometry;
}

// Reorder an indexed geometry's faces so those passing `test(normal)` come
// first as material group 0, and the rest follow as group 1.
export function splitFaces(geometry, test) {
  const index = geometry.index.array;
  const position = geometry.attributes.position;
  const normal = new THREE.Vector3();
  const first = [];
  const rest = [];
  for (let i = 0; i < index.length; i += 3) {
    _a.fromBufferAttribute(position, index[i]);
    _b.fromBufferAttribute(position, index[i + 1]);
    _c.fromBufferAttribute(position, index[i + 2]);
    normal.crossVectors(_cb.subVectors(_c, _b), _ab.subVectors(_a, _b)).normalize();
    (test(normal) ? first : rest).push(index[i], index[i + 1], index[i + 2]);
  }
  geometry.setIndex([...first, ...rest]);
  geometry.clearGroups();
  geometry.addGroup(0, first.length, 0);
  geometry.addGroup(first.length, rest.length, 1);
  return geometry;
}

// "Project from view", per triangle: each takes its UVs from the
// axis its normal points along most, with local positions across [-half, half]
// landing on [0, 1]. `group(normal)` gives each triangle's material index, and
// triangles are sorted into one group per index. Takes an unindexed geometry
// with normals and returns a new one.
export function projectFromView(geometry, half, group) {
  const position = geometry.attributes.position;
  const normals = geometry.attributes.normal;
  const n = new THREE.Vector3();
  const faces = [];
  for (let i = 0; i < position.count; i += 3) {
    _a.fromBufferAttribute(position, i);
    _b.fromBufferAttribute(position, i + 1);
    _c.fromBufferAttribute(position, i + 2);
    n.subVectors(_c, _b).cross(_a.sub(_b)).normalize();
    const axis = Math.abs(n.y) >= Math.max(Math.abs(n.x), Math.abs(n.z)) ? 'y' : Math.abs(n.x) > Math.abs(n.z) ? 'x' : 'z';
    faces.push({ i, axis, group: group(n) });
  }
  faces.sort((p, q) => p.group - q.group);
  const across = (value) => value / (2 * half) + 0.5;
  const positions = [];
  const normalList = [];
  const uvs = [];
  for (const { i, axis } of faces) {
    for (let k = 0; k < 3; k++) {
      const x = position.getX(i + k);
      const y = position.getY(i + k);
      const z = position.getZ(i + k);
      positions.push(x, y, z);
      normalList.push(normals.getX(i + k), normals.getY(i + k), normals.getZ(i + k));
      if (axis === 'y') uvs.push(across(x), across(z));
      else if (axis === 'x') uvs.push(across(z), across(y));
      else uvs.push(across(x), across(y));
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normalList, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  let start = 0;
  const last = faces.length ? faces[faces.length - 1].group : -1;
  for (let index = 0; index <= last; index++) {
    const count = faces.filter((face) => face.group === index).length * 3;
    geo.addGroup(start, count, index);
    start += count;
  }
  return geo;
}

// Raise or lower `object` until its lowest vertex sits at height `y`.
export function settle(object, y) {
  const box = new THREE.Box3().setFromObject(object, true);
  object.position.y += y - box.min.y;
  return object;
}

export function mesh(geometry, material, name = '') {
  const m = new THREE.Mesh(geometry, material);
  m.name = name;
  return m;
}

export function faceted(roughness, options = {}) {
  return new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness, metalness: 0, ...options });
}

export function steel(color = 0xd3d6db) {
  return new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: 0.24, flatShading: true });
}
