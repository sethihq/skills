// The stage every piece runs on: the PS1 look, a camera that keeps the piece
// framed at any window size, entrances, tap to bounce or open, a turntable,
// and a wireframe toggle with a triangle count.
//
// A piece's build() returns { root, fit, items }:
//   root   the model; meshes with userData.decal (blob shadows) are left out of
//          the wireframe, the triangle count and the PS1 treatment
//   fit    { radius, target, direction? }, a sphere the camera keeps in frame
//   items  [{ object, enter, at, tap?, height?, squash?, open?, openAt? }]
//          enter is 'rise', 'drop', 'puff' or 'pop'; at is its start in seconds;
//          tap is the bounce strength when tapped (leave it out to make it inert);
//          open(object, k) makes a tap toggle k between 0 and 1 on a spring
//          instead, and openAt (seconds) opens it once by itself on load
//
// createStage({ build, label, turntable }) also wires the page's
// [data-triangles], [data-wireframe] and [data-turntable] controls when they
// are there.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { toPS1 } from './ps1.js';

const PAGE = 0xffffff; // every render sits on white
const ROWS = 420; // the PS1 look draws about this many rows, whatever the window
const SETTLED = 8; // seconds; every entrance is over long before this

const lerp = THREE.MathUtils.lerp;
const spring = (t, damping, frequency) => 1 - Math.exp(-damping * t) * Math.cos(frequency * t);
const pixelRatio = () => Math.min(window.devicePixelRatio, ROWS / window.innerHeight);

// Scale and lift for one item, t seconds into its entrance. Squash scales about
// the object's origin, so put origins where things touch what they stand on.
function pose(item, t, tapAge) {
  let lift = 0;
  let grow = 1;
  let puff = 1;
  let spread = 1;
  let squash = 0;
  switch (item.enter) {
    case 'rise':
      grow = lerp(0.86, 1, spring(t, 8, 10));
      break;
    case 'pop':
      grow = Math.max(0.001, spring(t, 8, 13));
      break;
    case 'puff': {
      const k = spring(t, 6, 10);
      puff = lerp(0.15, 1, k);
      spread = lerp(0.9, 1, k);
      break;
    }
    case 'drop': {
      // A real fall: from rest at `height`, under one gravity for the whole stage.
      const height = item.height ?? 1.6;
      const gravity = 20;
      const fall = Math.sqrt((2 * height) / gravity);
      if (t < fall) lift = height - 0.5 * gravity * t * t;
      else squash += (item.squash ?? 0.16) * Math.sin(16 * (t - fall)) * Math.exp(-7 * (t - fall));
      break;
    }
  }
  if (item.tap && tapAge < 1.5) squash += item.tap * Math.sin(15 * tapAge) * Math.exp(-5.5 * tapAge);
  return { lift, y: grow * puff * (1 - squash), xz: grow * spread * (1 + squash * 0.5) };
}

export function createStage({ build, label = '', turntable = true, mount = document.body }) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: false });
  } catch {
    mount.insertAdjacentHTML('beforeend', '<p class="fallback">This piece needs WebGL, which is turned off here.</p>');
    return null;
  }
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setPixelRatio(pixelRatio());
  renderer.setSize(window.innerWidth, window.innerHeight);
  const canvas = renderer.domElement;
  canvas.className = 'stage';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', label);
  mount.prepend(canvas);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PAGE);

  const { root, fit, items } = build();
  toPS1(root);
  const solids = [];
  root.traverse((object) => {
    if (object.isMesh && !object.userData.decal) solids.push(object);
  });
  scene.add(root);

  // Camera: fit the sphere to whichever field of view is narrower.
  const target = new THREE.Vector3(...fit.target);
  const camera = new THREE.PerspectiveCamera(30, window.innerWidth / window.innerHeight, 0.1, 200);
  const framing = (aspect = camera.aspect) => {
    const vertical = THREE.MathUtils.degToRad(camera.fov);
    const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * aspect);
    return (fit.radius / Math.sin(Math.min(vertical, horizontal) / 2)) * 1.04;
  };
  let distance = framing();
  const direction = new THREE.Vector3(...(fit.direction ?? [0.27, 0.62, 0.74])).normalize();
  camera.position.copy(target).addScaledVector(direction, distance);

  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(target);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minPolarAngle = 0.15;
  controls.maxPolarAngle = 1.38; // stays above the table
  const limit = () => {
    controls.minDistance = distance * 0.5;
    controls.maxDistance = distance * 1.6;
  };
  limit();
  controls.update();

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(pixelRatio());
    renderer.setSize(window.innerWidth, window.innerHeight);
    const zoom = camera.position.distanceTo(controls.target) / distance;
    distance = framing();
    limit();
    camera.position.sub(controls.target).setLength(distance * zoom).add(controls.target);
  });

  // Wireframe toggle and triangle count, if the page has them.
  const ink = new THREE.LineBasicMaterial({ color: 0x1c1c1e, transparent: true, opacity: 0.3 });
  const wires = solids.map((solid) => {
    const wire = new THREE.LineSegments(new THREE.WireframeGeometry(solid.geometry), ink);
    wire.visible = false;
    wire.raycast = () => {};
    solid.add(wire);
    return wire;
  });
  const triangles = solids.reduce((sum, { geometry }) => sum + (geometry.index ?? geometry.attributes.position).count / 3, 0);
  const count = document.querySelector('[data-triangles]');
  if (count) count.textContent = `${Math.round(triangles).toLocaleString('en-US')} triangles`;
  const toggle = document.querySelector('[data-wireframe]');
  toggle?.addEventListener('click', () => {
    const on = toggle.getAttribute('aria-pressed') !== 'true';
    toggle.setAttribute('aria-pressed', String(on));
    for (const wire of wires) wire.visible = on;
    // Push the faces back a hair so the lines draw cleanly on top.
    for (const { material } of solids) {
      for (const each of [material].flat()) Object.assign(each, { polygonOffset: on, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    }
  });

  // Entrances and taps.
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const start = performance.now();
  const clock = () => (performance.now() - start) / 1000;
  const acts = items.map((item) => ({
    ...item,
    at: item.at ?? 0,
    tappedAt: Number.NEGATIVE_INFINITY,
    openTarget: 0,
    openK: 0,
    openVelocity: 0,
    rest: { position: item.object.position.clone(), scale: item.object.scale.clone() },
  }));
  for (const act of acts) if (act.tap || act.open) act.object.userData.act = act;

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const pick = (event) => {
    const rect = canvas.getBoundingClientRect();
    pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    for (let object = raycaster.intersectObject(root, true)[0]?.object; object; object = object.parent) {
      if (object.userData.act) return object.userData.act;
    }
    return null;
  };
  let press = null;
  canvas.addEventListener('pointerdown', (event) => {
    press = { x: event.clientX, y: event.clientY };
    canvas.style.cursor = 'grabbing';
  });
  canvas.addEventListener('pointerup', (event) => {
    const tapped = press && Math.hypot(event.clientX - press.x, event.clientY - press.y) < 6;
    press = null;
    const act = pick(event);
    if (tapped && act) {
      if (act.open) act.openTarget = act.openTarget > 0.5 ? 0 : 1;
      else if (!reduced) act.tappedAt = clock();
    }
    canvas.style.cursor = act ? 'pointer' : 'grab';
  });
  canvas.addEventListener('pointercancel', () => {
    press = null;
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!press && event.pointerType === 'mouse') canvas.style.cursor = pick(event) ? 'pointer' : 'grab';
  });

  const place = (act, t, tapAge) => {
    const { lift, y, xz } = pose(act, t, tapAge);
    const { position, scale } = act.rest;
    act.object.position.set(position.x, position.y + lift, position.z);
    act.object.scale.set(scale.x * xz, scale.y * y, scale.z * xz);
  };

  // The turntable: a steady turn once the entrances end, one turn every 12 s.
  const spin = { on: turntable && !reduced };
  const spinToggle = document.querySelector('[data-turntable]');
  spinToggle?.setAttribute('aria-pressed', String(spin.on));
  spinToggle?.addEventListener('click', () => {
    spin.on = !spin.on;
    spinToggle.setAttribute('aria-pressed', String(spin.on));
  });
  controls.autoRotateSpeed = 5;

  let last = 0;
  const frame = () => {
    const now = clock();
    const dt = Math.min(now - last, 1 / 20);
    last = now;
    for (const act of acts) {
      const t = reduced ? SETTLED : Math.min(now - act.at, SETTLED);
      act.object.visible = t >= 0;
      if (t < 0) continue;
      place(act, t, now - act.tappedAt);
      if (!act.open) continue;
      if (act.openAt !== undefined && now >= act.openAt) {
        act.openTarget = 1;
        act.openAt = undefined;
      }
      if (reduced) {
        act.openK = act.openTarget;
      } else {
        act.openVelocity += (140 * (act.openTarget - act.openK) - 16 * act.openVelocity) * dt;
        act.openK += act.openVelocity * dt;
      }
      act.open(act.object, act.openK);
    }
    controls.autoRotate = spin.on && now > 2.4;
    controls.update(dt);
    renderer.render(scene, camera);
  };
  renderer.setAnimationLoop(frame);

  return { scene, camera, controls, renderer, root };
}
