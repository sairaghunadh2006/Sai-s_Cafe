// One scene, one camera. Everything is a function of t, the position along the scroll (0 to 6).
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { createDrink } from './glass.js';
import { createRoom, TABLE_X } from './props.js';

// Camera stops. look = point looked at, h = visible height there, sx/sy = where it sits on screen (0..1)
const K = (look, h, pitch, yaw, sx, sy) => ({ look, h, pitch, yaw, sx, sy });
const WIDE = [
  K([0, 1.7, 0], 6.2, 0.16, 0.06, 0.7, 0.54),      // 0 morning counter
  K([0, 2.05, 0], 4.7, 0.36, -0.1, 0.7, 0.52),     // 1 pour and craft
  K([8, 10.15, -5.8], 11, 0.0, 0.05, 0.5, 0.5),        // 2 menu board, start
  K([15, 10.15, -5.8], 11, 0.0, -0.05, 0.5, 0.5),      // 3 menu board, end
  K([24, 0.8, -0.4], 6.2, 1.02, 0.0, 0.72, 0.52),  // 4 roast, hot
  K([24, 0.8, -0.4], 5.6, 0.95, 0.1, 0.72, 0.52),  // 5 roast, settled
  K([38.4, 1.3, -0.4], 7.8, 0.3, -0.08, 0.72, 0.52), // 6 the table
];
const TALL = [
  K([0, 1.7, 0], 8.2, 0.2, 0.04, 0.5, 0.36),
  K([0, 1.8, 0], 7.4, 0.42, -0.06, 0.5, 0.33),
  K([8, 13, -5.8], 14, 0.0, 0.05, 0.5, 0.5),
  K([15, 13, -5.8], 14, 0.0, -0.05, 0.5, 0.5),
  K([24, 0.8, -0.4], 11.5, 0.92, 0.0, 0.5, 0.3),
  K([24, 0.8, -0.4], 10, 1.0, 0.1, 0.5, 0.3),
  K([38.5, 1, -0.4], 13.6, 0.34, -0.05, 0.5, 0.27),
];
// where the glass stands at each stop: it slides along the counter
const GLASS = [[0, 0], [0, 0], [3, 0], [21, -1], [31.5, -1], [31.5, -1], [TABLE_X, 0]];

const mix = THREE.MathUtils.lerp;
const ease = x => x * x * (3 - 2 * x);

export function createStage(canvas, textures, { lite, calm }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  let ratio = Math.min(devicePixelRatio, lite ? 1.5 : 1.75);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = !lite;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.transmissionResolutionScale = 0.5;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0e4b48');
  scene.environment = textures.env;
  scene.environmentIntensity = 0.7;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 200);

  const sun = new THREE.DirectionalLight('#ffc27a', 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
  sun.shadow.bias = -0.0004;
  sun.shadow.radius = 5;
  const back = new THREE.DirectionalLight('#f4ac20', 1.4);
  scene.add(sun, sun.target, back, back.target, new THREE.HemisphereLight('#9fd6cc', '#2f1a12', 0.7));

  const drink = createDrink(scene, { lite, textures });
  const room = createRoom(scene, textures, { lite });

  let composer;
  if (!lite) {
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 2 });
    composer = new EffectComposer(renderer, target);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.2, 0.45, 1.3)); // only embers bloom
    composer.addPass(new OutputPass());
  }

  let width = 1, height = 1;
  function resize() {
    width = canvas.clientWidth; height = canvas.clientHeight;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    composer?.setPixelRatio(ratio);
    composer?.setSize(width, height);
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  const pointer = new THREE.Vector2(), eased = new THREE.Vector2();
  addEventListener('pointermove', e => pointer.set(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5), { passive: true });

  const look = new THREE.Vector3();
  function placeCamera(t) {
    const tall = width / height < 0.9;
    const keys = tall ? TALL : WIDE;
    const i = Math.min(Math.floor(t), keys.length - 2);
    const f = ease(t - i);
    const a = keys[i], b = keys[i + 1];
    look.set(...a.look).lerp(new THREE.Vector3(...b.look), f);
    let h = mix(a.h, b.h, f);
    if (!tall) h *= Math.max(1, 1.62 / (width / height));
    const pitch = mix(a.pitch, b.pitch, f), yaw = mix(a.yaw, b.yaw, f);
    const dist = h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    camera.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist).add(look);
    camera.lookAt(look);
    camera.aspect = width / height;
    camera.setViewOffset(width, height, (0.5 - mix(a.sx, b.sx, f)) * width, (0.5 - mix(a.sy, b.sy, f)) * height, width, height);
    drink.group.position.set(mix(GLASS[i][0], GLASS[i + 1][0], f), 0, mix(GLASS[i][1], GLASS[i + 1][1], f));
  }

  let shadowKey = '', last;
  function render({ t, drink: recipe, swap, time }) {
    eased.lerp(pointer, 0.05);
    placeCamera(t);
    // the morning light leans towards the mouse
    const fx = drink.group.position.x;
    const mx = calm ? 0 : eased.x, my = calm ? 0 : eased.y;
    sun.position.set(fx - 6 + mx * 6, 9 - my * 4, 6);
    sun.target.position.set(fx, 0.5, 0);
    back.position.set(fx + 7 - mx * 3, 4, -3);
    back.target.position.set(fx, 2, 0);
    drink.update({ drink: recipe, pour: ease(THREE.MathUtils.clamp((t - 0.05) / 0.9, 0, 1)), swap, time, calm });
    room.update({ t, time, calm, pixels: height * ratio, tall: width / height < 0.9 });
    const key = `${t.toFixed(3)}|${swap.toFixed(3)}|${recipe === last}|${mx.toFixed(2)}|${my.toFixed(2)}`;
    if (key !== shadowKey) { renderer.shadowMap.needsUpdate = true; shadowKey = key; last = recipe; }
    // the bloom pass only costs anything while the roast is on screen
    if (composer && t > 3.3 && t < 5) composer.render(); else renderer.render(scene, camera);
  }

  // Shadows only need redrawing when something has moved
  renderer.shadowMap.autoUpdate = false;

  // If frames run slow, render fewer pixels
  let slow = 0;
  function adapt(dt) {
    slow = dt > 0.024 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 90 && ratio > 1) { ratio = Math.max(1, ratio - 0.25); slow = 0; resize(); }
  }

  return { render, adapt, renderer, compile: () => renderer.compileAsync(scene, camera) };
}
