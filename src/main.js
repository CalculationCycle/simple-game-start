// Startscenen: två figurer på en platta, styrda med var sin handkontroll.
// Byt ut innehållet i "Spelet" nedan mot ditt eget spel. Resten är grunden som
// alla spel behöver: kontroller, foto, inställningar, versionsskylt och omladdning.
import * as THREE from 'three';
import { NAMN } from './spel.js';
import { VERSION } from './version.js';
import { pollInput, reloadHeld } from './input.js';
import { capture, savePhoto } from './photos.js';
import { openSettings, settingsOpen, updateSettings } from './settings.js';

const $ = (id) => document.getElementById(id);
document.title = NAMN;
$('titel').textContent = NAMN;
$('version').textContent = `version ${VERSION} · historik`;

// --- Scen -------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xbfe3f2);
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
camera.position.set(0, 11, 15);
camera.lookAt(0, 0.5, 0);

scene.add(new THREE.HemisphereLight(0xffffff, 0x8fae7a, 1.5));
const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
sun.position.set(6, 14, 8);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12 });
scene.add(sun);

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// --- Spelet (byt ut det här) --------------------------------------------------
const ARENA = 8;
const ground = new THREE.Mesh(new THREE.CircleGeometry(ARENA + 1, 48), new THREE.MeshStandardMaterial({ color: 0xa8d98f, roughness: 1 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const players = [
  { name: 'Spelare 1', color: 0x2f7fd1, css: '#2f7fd1', start: -2 },
  { name: 'Spelare 2', color: 0xd8362a, css: '#d8362a', start: 2 },
].map((p, index) => {
  const figure = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 0.7, 6, 14), new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.6 }));
  body.position.y = 0.8;
  body.castShadow = true;
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff }));
  nose.position.set(0, 1.05, 0.42); // visar åt vilket håll figuren tittar
  figure.add(body, nose);
  figure.position.set(p.start, 0, 0);
  figure.visible = false;
  scene.add(figure);
  return { ...p, index, figure, joined: false, height: 0, vy: 0, prev: {} };
});

function updateGame(dt, inputs) {
  for (const p of players) {
    const input = inputs[p.index];
    if (!p.joined && input.active) { p.joined = true; p.figure.visible = true; }
    if (!p.joined || settingsOpen()) continue;
    const f = p.figure;
    f.position.x = THREE.MathUtils.clamp(f.position.x + input.x * 5 * dt, -ARENA, ARENA);
    f.position.z = THREE.MathUtils.clamp(f.position.z + input.y * 5 * dt, -ARENA, ARENA);
    if (Math.hypot(input.x, input.y) > 0.2) f.rotation.y = Math.atan2(input.x, input.y);
    if (input.a && !p.prev.a && p.height === 0) p.vy = 7; // A = hoppa
    p.vy -= 20 * dt;
    p.height = Math.max(0, p.height + p.vy * dt);
    if (p.height === 0) p.vy = 0;
    f.position.y = p.height;
  }
}

// --- Grunden: foto, inställningar, omladdning ---------------------------------
let toastTimer;
function toast(text) {
  $('toast').textContent = text;
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), 2400);
}

let photoBy = null;
let photoBusy = false;
async function takePhoto(by) {
  if (photoBusy) return;
  photoBusy = true;
  const pending = capture(renderer.domElement); // bilden läses av direkt efter att scenen ritats
  $('flash').classList.remove('go');
  void $('flash').offsetWidth;
  $('flash').classList.add('go');
  const where = await savePhoto(await pending, by);
  toast(where === 'moln' ? `Klick! ${by} tog ett foto. Sparat i molnet.`
    : where === 'ingen-kod' ? 'Fotot sparades inte. Skriv in familjekoden under Inställningar (Select).'
      : 'Fotot kunde inte sparas. Kontrollera nätet och familjekoden.');
  setTimeout(() => { photoBusy = false; }, 500);
}

// Håll Back + Start en sekund för att ladda om sidan från soffan.
let reloadTimer = 0;
function updateReload(dt) {
  reloadTimer = reloadHeld() ? reloadTimer + dt : 0;
  if (reloadTimer > 1) { reloadTimer = -100; toast('Laddar om …'); location.reload(); }
}
// Spelet kollar själv om en nyare version har publicerats.
async function checkVersion() {
  try {
    const { version } = await fetch('./version.json', { cache: 'no-store' }).then((r) => r.json());
    if (version > VERSION) { $('update').hidden = false; $('update').textContent = `Version ${version} finns! Håll Back + Start för att ladda om`; }
  } catch { /* inget nät just nu */ }
}
setInterval(checkVersion, 30000);

function updateBasics(dt, inputs) {
  updateReload(dt);
  for (const p of players) {
    const input = inputs[p.index];
    const pressed = (name) => p.joined && input[name] && !p.prev[name];
    const dir = input.x > 0.5 ? 1 : input.x < -0.5 ? -1 : 0, dirY = input.y > 0.5 ? 1 : input.y < -0.5 ? -1 : 0;
    if (settingsOpen()) {
      // Inställningarna styrs med handkontroll. Med tangentbord skriver man direkt.
      if (input.source === 'pad') {
        updateSettings({
          dir: dir !== p.prev.dir ? dir : 0, dirY: dirY !== p.prev.dirY ? dirY : 0,
          confirm: pressed('a'), back: pressed('b'), bell: pressed('xKnapp'), photo: pressed('yKnapp'),
        });
      }
    } else {
      if (pressed('yKnapp')) photoBy ??= p.name; // Y = foto
      if (pressed('back') && !input.start) openSettings($('settings')); // Select = inställningar
    }
    p.prev = { ...input, dir, dirY };
  }
  $('hint').hidden = players.some((p) => p.joined);
}

// --- Spelloop ---------------------------------------------------------------
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  const inputs = pollInput();
  updateGame(dt, inputs);
  updateBasics(dt, inputs);
  renderer.render(scene, camera);
  if (photoBy) { takePhoto(photoBy); photoBy = null; }
});

// Används av skärmbildsskriptet och vid felsökning: lägg till #debug i adressen.
if (location.hash === '#debug') window.__game = { players, scene, camera };
