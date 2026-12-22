// 3D project viewer: real component models inside each case, with part toggles, a take-apart slider and lighting.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PROJECTS, fromLegacyPath } from './models.js';

const $ = (id) => document.getElementById(id);
const stage = $('viewer');
const statusEl = $('viewer-status');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const toThree = ([x, y, z]) => new THREE.Vector3(x, z, -y);
const LIGHTS = {
  studio: { env: 0.75, key: 2.2, color: 0xffffff, dir: [-0.6, 1.5, 0.9], rim: 0.5, rimColor: 0xffffff },
  sun: { env: 0.3, key: 4.6, color: 0xffdcae, dir: [1.4, 1, 0.75], rim: 0.35, rimColor: 0x9dbdff },
  night: { env: 0.12, key: 1.7, color: 0xffc48a, dir: [-0.8, 1.1, 0.9], rim: 3.2, rimColor: 0x5b8cff },
};
const OPEN = 0.6; // how far apart a project starts, 0 to 1

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
} catch (err) {
  statusEl.textContent = 'This browser could not start 3D graphics (WebGL).';
  throw err;
}
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 1, 5000);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = !calm;
controls.autoRotateSpeed = 1.4;
controls.addEventListener('change', redraw);

const envMap = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const key = new THREE.DirectionalLight();
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.radius = 5;
key.shadow.normalBias = 0.25;
const rim = new THREE.DirectionalLight();
const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.ShadowMaterial({ opacity: 0.28 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(key, key.target, rim, rim.target, ground);

const loader = new GLTFLoader().setDRACOLoader(
  new DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/')
);
const cache = new Map();
let project, model, selected = null, caseMode = 'solid', light = 'studio', apart = 0, apartGoal = OPEN, dirty = true, request = 0;

function redraw() { dirty = true; }

function load(p) {
  if (!cache.has(p.id)) {
    const job = loader.loadAsync('models/viewer/' + p.id + '.glb').then(({ scene: root }) => {
      const parts = p.parts.map((def) => {
        const nodes = Object.entries(def.nodes || { [def.id]: def.move }).map(([name, move]) => {
          const object = root.getObjectByName(name);
          return { object, home: object.position.clone(), move: toThree(move), box: new THREE.Box3().setFromObject(object) };
        });
        const meshes = [];
        nodes.forEach((n) => n.object.traverse((o) => {
          if (!o.isMesh) return;
          o.material = o.material.clone(); // parts fade separately, so they cannot share materials
          o.material.envMap = envMap;
          o.receiveShadow = true;
          o.userData.part = def.id;
          meshes.push(o);
        }));
        return { def, nodes, meshes, shown: true };
      });
      return { root, parts };
    });
    job.catch(() => cache.delete(p.id)); // let a failed download be retried
    cache.set(p.id, job);
  }
  return cache.get(p.id);
}

const eachNode = (fn) => model.parts.forEach((part) => part.nodes.forEach((n) => fn(n, part)));
const boxAt = (amount) => {
  const box = new THREE.Box3();
  eachNode((n) => box.union(n.box.clone().translate(n.move.clone().multiplyScalar(amount))));
  return box;
};

// Where the camera has to be to fit the whole model, taken apart by `amount`.
function fit(amount) {
  const box = boxAt(amount);
  const center = box.getCenter(new THREE.Vector3());
  const dir = toThree(project.view).normalize();
  const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize();
  const up = new THREE.Vector3().crossVectors(dir, right);
  const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const tanH = tanV * camera.aspect;
  let distance = 0;
  for (let i = 0; i < 8; i++) {
    const c = new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(center);
    distance = Math.max(distance, c.dot(dir) + Math.max(Math.abs(c.dot(right)) / tanH, Math.abs(c.dot(up)) / tanV));
  }
  return { center, dir, distance: distance * 1.12 };
}

function frame() {
  const { center, dir, distance } = fit(apart);
  controls.target.copy(center);
  camera.position.copy(center).addScaledVector(dir, distance);
  controls.minDistance = distance * 0.12;
  controls.maxDistance = distance * 5;
  controls.update();
  redraw();
}

function pose() {
  eachNode((n) => n.object.position.copy(n.home).addScaledVector(n.move, apart));
  ground.position.y = boxAt(apart).min.y - 0.4;
  redraw();
}

// Move the parts and back the camera off to match, keeping the visitor's own angle, zoom and pan.
function setApart(amount) {
  const before = fit(apart);
  const after = fit(amount);
  const offset = camera.position.clone().sub(controls.target).multiplyScalar(after.distance / before.distance);
  controls.target.add(after.center).sub(before.center);
  camera.position.copy(controls.target).add(offset);
  apart = amount;
  pose();
}

function look() {
  model.parts.forEach((part) => {
    const faded = selected && selected !== part.def.id;
    const clear = part.def.case && caseMode === 'clear' && selected !== part.def.id;
    const opacity = faded ? 0.1 : clear ? 0.2 : 1;
    part.meshes.forEach((m) => {
      m.visible = part.shown;
      m.castShadow = opacity === 1;
      m.material.transparent = opacity < 1;
      m.material.opacity = opacity;
      m.material.depthWrite = opacity === 1;
      m.material.needsUpdate = true;
    });
  });
  redraw();
}

function relight() {
  const l = LIGHTS[light];
  const span = boxAt(1).getSize(new THREE.Vector3()).length();
  const at = boxAt(OPEN).getCenter(new THREE.Vector3());
  const facing = Math.atan2(project.view[0], -project.view[1]); // light each project from the side it is viewed from
  const aim = (x, y, z) => new THREE.Vector3(x, y, z).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), facing);
  key.color.set(l.color);
  key.intensity = l.key;
  key.target.position.copy(at);
  key.position.copy(at).addScaledVector(aim(...l.dir), span);
  Object.assign(key.shadow.camera, { left: -span * 0.7, right: span * 0.7, top: span * 0.7, bottom: -span * 0.7, near: 1, far: span * 3 });
  key.shadow.camera.updateProjectionMatrix();
  rim.color.set(l.rimColor);
  rim.intensity = l.rim;
  rim.target.position.copy(at);
  rim.position.copy(at).addScaledVector(aim(-1, 0.7, -1.2), span);
  model.parts.forEach((part) => part.meshes.forEach((m) => { m.material.envMapIntensity = l.env; }));
  stage.dataset.light = light;
  redraw();
}

// ---- Page controls ----

function press(group, value) {
  document.querySelectorAll('[data-' + group + ']').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset[group] === value)));
}

function select(id) {
  selected = selected === id ? null : id;
  const part = model.parts.find((p) => p.def.id === selected);
  if (part && !part.shown) part.shown = true;
  syncParts();
  look();
}

function syncParts() {
  model.parts.forEach(({ def, shown }) => {
    const row = $('part-' + def.id);
    row.classList.toggle('is-selected', selected === def.id);
    row.classList.toggle('is-off', !shown);
    row.querySelector('input').checked = shown;
    row.querySelector('button').setAttribute('aria-expanded', String(selected === def.id));
    row.querySelector('p').hidden = selected !== def.id;
  });
  const part = model.parts.find((p) => p.def.id === selected);
  $('viewer-label').textContent = part ? part.def.name : '';
  const cases = model.parts.filter((p) => p.def.case);
  press('case', cases.some((p) => p.shown) ? caseMode : 'off');
}

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function buildPanel() {
  $('model-title').textContent = project.title;
  const row = ({ def }) => {
    const box = el('input', { type: 'checkbox', checked: true });
    box.setAttribute('aria-label', 'Show ' + def.name);
    box.addEventListener('change', () => {
      model.parts.find((p) => p.def === def).shown = box.checked;
      if (!box.checked && selected === def.id) selected = null;
      syncParts();
      look();
    });
    const name = el('button', { type: 'button', textContent: def.name });
    name.addEventListener('click', () => select(def.id));
    return el('li', { id: 'part-' + def.id }, box, name, el('p', { textContent: def.text, hidden: true }));
  };
  $('parts-electronics').replaceChildren(...model.parts.filter((p) => !p.def.case).map(row));
  $('parts-case').replaceChildren(...model.parts.filter((p) => p.def.case).map(row));
  const links = [el('a', { href: project.page, textContent: 'Read the write-up' }), el('a', { href: project.repo, textContent: 'Code on GitHub' })];
  $('model-links').replaceChildren(...links.map((a) => el('li', {}, a)));
  const files = Object.entries(project.files || {});
  $('model-files').hidden = !files.length;
  $('model-files-list').replaceChildren(...files.map(([label, href]) => el('li', {}, el('a', { href, textContent: label, download: '' }))));
}

async function show(p, partId) {
  const mine = ++request;
  document.querySelectorAll('[data-project]').forEach((a) => {
    if (a.dataset.project === p.id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
  });
  statusEl.textContent = 'Loading ' + p.title + '\u2026';
  let next;
  try {
    next = await load(p);
  } catch (err) {
    if (mine === request) statusEl.textContent = 'Could not load this model. Check your connection and pick it again.';
    return;
  }
  if (mine !== request) return; // a newer pick won
  if (model) scene.remove(model.root);
  project = p;
  model = next;
  model.parts.forEach((part) => { part.shown = true; });
  selected = null;
  caseMode = 'solid';
  apartGoal = OPEN;
  apart = calm ? OPEN : 0;
  $('apart').value = String(OPEN * 100);
  scene.add(model.root);
  buildPanel();
  pose();
  relight();
  frame();
  if (partId) select(partId); else { syncParts(); look(); }
  statusEl.textContent = '';
}

document.querySelectorAll('[data-project]').forEach((a) => a.addEventListener('click', (e) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  history.replaceState(null, '', a.href);
  show(PROJECTS.find((p) => p.id === a.dataset.project));
}));
$('apart').addEventListener('input', (e) => { apartGoal = e.target.value / 100; if (calm && model) setApart(apartGoal); });
document.querySelectorAll('[data-case]').forEach((b) => b.addEventListener('click', () => {
  if (!model) return;
  const off = b.dataset.case === 'off';
  if (!off) caseMode = b.dataset.case;
  const cases = model.parts.filter((p) => p.def.case);
  if (off || !cases.some((p) => p.shown)) cases.forEach((p) => { p.shown = !off; });
  selected = null;
  syncParts();
  look();
}));
document.querySelectorAll('[data-light-mode]').forEach((b) => b.addEventListener('click', () => {
  light = b.dataset.lightMode;
  document.querySelectorAll('[data-light-mode]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  if (model) relight();
}));
$('spin').addEventListener('click', (e) => {
  controls.autoRotate = !controls.autoRotate;
  e.currentTarget.setAttribute('aria-pressed', String(controls.autoRotate));
});
$('reset').addEventListener('click', () => { if (model) show(project); });

// A click that did not drag picks the part under the pointer.
const ray = new THREE.Raycaster();
let down = null;
renderer.domElement.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!model || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
  const r = renderer.domElement.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
  const hits = ray.intersectObjects(model.parts.filter((p) => p.shown).flatMap((p) => p.meshes));
  const hit = hits.find((h) => h.object.material.opacity === 1) || (selected ? null : hits[0]);
  if (hit) select(hit.object.userData.part);
  else if (selected) select(selected);
});

new ResizeObserver(() => {
  const { clientWidth: w, clientHeight: h } = stage;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (model) frame();
}).observe(stage);

renderer.setAnimationLoop(() => {
  if (!model) return;
  if (Math.abs(apartGoal - apart) > 0.0005) {
    setApart(apart + (apartGoal - apart) * 0.1);
  }
  controls.update(); // fires 'change' while moving
  if (dirty) {
    dirty = false;
    renderer.render(scene, camera);
  }
});

const query = new URLSearchParams(location.search);
const legacy = query.get('model') && fromLegacyPath(query.get('model'));
const first = legacy ? legacy.project : PROJECTS.find((p) => p.id === query.get('project')) || PROJECTS.find((p) => p.id === 'aqm2');
show(first, legacy ? legacy.part : null);
