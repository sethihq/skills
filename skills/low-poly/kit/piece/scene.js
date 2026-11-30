// An example piece: a box of safety matches with two matches lying beside it. Tap the box and its tray slides out, showing the
// match heads packed inside. It shows the contract every piece follows:
// real sizes, Lambert materials that the PS1 treatment bakes unlit, textures
// drawn small, blob shadows that enter with their things, and one tap action.
//
// Its textures are drawn in code so the example ships without photos. A real
// piece textures from crops of photos of the real thing (tools/dither.sh), and
// credits them in textures/CREDITS.md.
import * as THREE from 'three';
import { merge, mesh, noise3, paintVertices, random, sculpt, settle } from '../lib/kit.js';
import { mix, paint, rgb, smoothstep } from '../lib/paint.js';
import { shadows } from '../lib/parts.js';

// One unit is 5 cm. A small Indian safety-match box: 5.3 x 3.6 x 1.6 cm.
const BOX = { length: 1.06, width: 0.72, height: 0.32 };
const TRAY = { inset: 0.012, slide: 0.45 }; // slid out 45%, so its middle stays over the sleeve and it never tips
const MATCH = { length: 0.88, side: 0.04, head: 0.034 }; // 4.4 cm sticks, 2 mm square

const INK = {
  label: rgb(0xd9452b),
  labelDark: rgb(0xa8301f),
  cream: rgb(0xf3e6c4),
  striker: rgb(0x5a3a26),
  strikerGrit: rgb(0x2e1d14),
  card: rgb(0xd8c49c),
  cardDark: rgb(0xb59e74),
  wood: rgb(0xe7cf9c),
  head: rgb(0xb3262a),
};

// The sleeve's label: a red panel with a cream border and a plain star.
function labelTexture() {
  return paint(128, 88, (u, v) => {
    const x = u * 2 - 1;
    const y = v * 2 - 1;
    const border = Math.min(1 - Math.abs(x), (1 - Math.abs(y)) * 0.69);
    if (border < 0.05) return INK.cream;
    if (border < 0.075) return INK.labelDark;
    const a = Math.atan2(y, x * 1.45) + Math.PI / 2;
    const r = Math.hypot(x * 1.45, y);
    const star = 0.26 + 0.3 * (0.5 + 0.5 * Math.cos(5 * a)) ** 2;
    if (r < star) return INK.cream;
    return mix(INK.label, INK.labelDark, smoothstep(0.2, 1, Math.abs(y)) * 0.35);
  });
}

// The striker on each long side: dark brown with coarser grit.
function strikerTexture(n) {
  return paint(128, 40, (u, v) => {
    const grit = n(u * 90, v * 30, 3);
    const edge = Math.min(v, 1 - v);
    if (edge < 0.12) return INK.label;
    return mix(INK.striker, INK.strikerGrit, smoothstep(0.1, 0.6, grit));
  });
}

// The tray seen from above: rows of matches, heads alternating ends, drawn
// rather than modelled, since 40 sticks would cost more than the whole piece.
function trayTopTexture() {
  const rows = 11;
  return paint(128, 88, (u, v) => {
    const wall = Math.min(u, 1 - u, (v * 88) / 128, ((1 - v) * 88) / 128);
    if (wall < 0.03) return INK.cardDark;
    const row = Math.floor(v * rows);
    const across = v * rows - row;
    if (across < 0.18 || across > 0.82) return mix(INK.card, INK.cardDark, 0.6); // the gaps between sticks
    const headAtLeft = row % 2 === 0;
    const along = headAtLeft ? u : 1 - u;
    if (along < 0.13) return INK.head;
    return mix(INK.wood, INK.cardDark, (Math.abs(across - 0.5) / 0.32) * 0.35);
  });
}

function cardTexture() {
  return paint(32, 32, () => INK.card, 1);
}

// The sleeve: four thin panels round the tray, open at both ends, printed
// outside and plain card inside (seen when the tray slides out). Each panel
// is a one-sided plane facing out, plus a card plane a hair inside facing in.
function sleeve(materials) {
  const { length, width, height } = BOX;
  const group = new THREE.Group();
  group.name = 'sleeve';
  const card = 0.004; // the card's thickness, 0.2 mm
  // A panel of size w x h, its outside facing `out` (+y, -y, +z or -z), at distance `d` from the middle.
  const panel = (w, h, out, d, material, name) => {
    const face = (sign, offset) => {
      const geo = new THREE.PlaneGeometry(w, h);
      if (out === 'y') geo.rotateX(sign > 0 ? -Math.PI / 2 : Math.PI / 2);
      else if (sign < 0) geo.rotateY(Math.PI);
      const at = d + offset;
      return out === 'y' ? geo.translate(0, at, 0) : geo.translate(0, height / 2, at);
    };
    const sign = Math.sign(d) || (out === 'y' ? -1 : 1);
    const outside = mesh(face(sign, 0), material, name);
    const inside = mesh(face(-sign, -sign * card), materials.card, `${name}-inside`);
    return [outside, inside];
  };
  group.add(
    ...panel(length, width, 'y', height, materials.label, 'sleeve-top'),
    ...panel(length, width, 'y', 0, materials.label, 'sleeve-bottom'),
    ...panel(length, height, 'z', width / 2, materials.striker, 'striker-front'),
    ...panel(length, height, 'z', -width / 2, materials.striker, 'striker-back'),
  );
  return group;
}

// The tray: a box a hair smaller than the sleeve. BoxGeometry's groups run
// +x, -x, +y, -y, +z, -z, so the top (+y) wears the matches.
function tray(materials) {
  const { length, width, height } = BOX;
  const h = height - 2 * TRAY.inset;
  const geo = new THREE.BoxGeometry(length - 0.01, h, width - 2 * TRAY.inset).translate(0, h / 2 + 0.004, 0);
  const card = materials.card;
  return mesh(geo, [card, card, materials.trayTop, card, card, card], 'tray');
}

// One match: a square stick with a rounded red head. Its origin is under its
// middle, on the table.
function match(n, material, name) {
  const { length, side, head } = MATCH;
  const stick = new THREE.BoxGeometry(length, side, side).toNonIndexed();
  stick.translate(0, side / 2, 0);
  paintVertices(stick, (_p, _normal, color) => color.copy(new THREE.Color(0xe7cf9c)));
  const blob = sculpt(1, (v) => {
    const lump = 1 + 0.08 * n(v.x * 3, v.y * 3, v.z * 3);
    v.set(v.x * head * 1.5 * lump, v.y * head * lump, v.z * head * lump);
  }).toNonIndexed();
  blob.translate(length / 2, side / 2, 0);
  paintVertices(blob, (_p, _normal, color) => color.copy(new THREE.Color(0xb3262a)));
  for (const geo of [stick, blob]) {
    geo.deleteAttribute('uv');
    geo.computeVertexNormals();
  }
  return mesh(merge([stick, blob]), material, name);
}

export function build() {
  const rand = random(20261130);
  const n = noise3(7);
  const lambert = (map) => new THREE.MeshLambertMaterial({ map });
  const materials = {
    label: lambert(labelTexture()),
    striker: lambert(strikerTexture(n)),
    trayTop: lambert(trayTopTexture()),
    card: lambert(cardTexture()),
    match: new THREE.MeshLambertMaterial({ vertexColors: true }),
  };

  const root = new THREE.Group();
  root.name = 'matchbox-piece';

  // The box: its origin on the table under its middle, so its landing squash
  // presses it into the table rather than lifting it off.
  const box = new THREE.Group();
  box.name = 'matchbox';
  const inner = tray(materials);
  box.add(sleeve(materials), inner);
  box.rotation.y = -0.35; // the slide-out end turns toward the first view
  const open = (_object, k) => {
    inner.position.x = k * TRAY.slide * BOX.length;
  };
  open(box, 0);

  // Two matches in front, lying flat, close but touching nothing.
  const lay = (object, x, z, turn) => {
    object.position.set(x, 0, z);
    object.rotation.y = turn;
    return settle(object, 0);
  };
  const matchA = lay(match(n, materials.match, 'match-a'), -0.15, 0.78, 0.18 + rand() * 0.1);
  const matchB = lay(match(n, materials.match, 'match-b'), 0.5, 1.08, -0.42);

  const shade = shadows();
  const boxShadow = shade.decal(0.38, { x: 0, z: 0, w: BOX.length * 1.15, d: BOX.width * 1.2, yaw: -0.35 });
  const shadowA = shade.decal(0.28, { x: -0.15, z: 0.78, w: MATCH.length * 1.1, d: 0.12, yaw: matchA.rotation.y });
  const shadowB = shade.decal(0.28, { x: 0.5, z: 1.08, w: MATCH.length * 1.1, d: 0.12, yaw: matchB.rotation.y });

  root.add(boxShadow, shadowA, shadowB, box, matchA, matchB);

  // Each shadow is an item too, popping in as its thing lands: a shadow added
  // to root alone would sit on the white page from the very first frame.
  const enter = (object, shadow, spec) => [
    { object, ...spec },
    { object: shadow, enter: 'pop', at: spec.at + Math.sqrt((2 * (spec.height ?? 1.6)) / 20) },
  ];
  return {
    root,
    fit: { radius: 1.05, target: [0.2, 0.12, 0.35] },
    items: [
      ...enter(box, boxShadow, { enter: 'drop', at: 0.15, height: 1.2, squash: 0.08, open, openAt: 1.6 }),
      ...enter(matchA, shadowA, { enter: 'drop', at: 0.55, height: 0.8, squash: 0.05, tap: 0.25 }),
      ...enter(matchB, shadowB, { enter: 'drop', at: 0.7, height: 0.8, squash: 0.05, tap: 0.25 }),
    ],
  };
}
