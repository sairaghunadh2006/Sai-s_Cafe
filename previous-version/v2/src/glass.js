import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { LAYERS } from './menu.js';

// Glass dimensions (scene units)
const H = 3.2;        // height
const R0 = 0.78;      // bottom radius
const R1 = 1.14;      // top radius
const BASE = 0.26;    // thick glass base
const ROOM = 2.75;    // liquid height when the glass is 100% full
const radius = y => R0 + (R1 - R0) * (y / H);
const MAX = 6;

// Outer wall with vertical flutes low down, like a tea-stall tumbler
function wallGeometry() {
  const geo = new THREE.CylinderGeometry(1, 1, 1, 288, 48, true);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = (p.getY(i) + 0.5) * H;
    const angle = Math.atan2(p.getZ(i), p.getX(i));
    const fade = THREE.MathUtils.smoothstep(y, 0.12, 0.35) * (1 - THREE.MathUtils.smoothstep(y, 1.15, 1.45));
    const r = radius(y) + fade * 0.022 * Math.cos(angle * 16);
    p.setXYZ(i, Math.cos(angle) * r, y, Math.sin(angle) * r);
  }
  geo.computeVertexNormals();
  return geo;
}

function liquidMaterial(uniforms) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.38, metalness: 0, envMapIntensity: 0.4 });
  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = 'varying vec3 vLocal;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position;');
    shader.fragmentShader = `
      varying vec3 vLocal;
      uniform float uTops[${MAX}];
      uniform vec3 uColors[${MAX}];
      uniform float uFoam;   // height where foam starts
      float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
    ` + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      float angle = atan(vLocal.z, vLocal.x);
      float y = vLocal.y + 0.018 * sin(angle * 3.0) + 0.009 * sin(angle * 7.0 + 1.7);
      vec3 col = uColors[0];
      for (int i = 1; i < ${MAX}; i++) {
        col = mix(col, uColors[i], smoothstep(uTops[i - 1] - 0.06, uTops[i - 1] + 0.06, y));
      }
      if (vLocal.y > uFoam - 0.02) {
        float bubble = hash(floor(vLocal * 38.0));
        col *= 0.93 + 0.12 * bubble;
      }
      diffuseColor.rgb = col;
    `);
  };
  return mat;
}

function shadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 10, 128, 128, 128);
  grad.addColorStop(0, 'rgba(2,20,18,.75)');
  grad.addColorStop(0.55, 'rgba(2,20,18,.35)');
  grad.addColorStop(1, 'rgba(2,20,18,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

export function createGlass(canvas, { reducedMotion }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);

  new HDRLoader().load(`${import.meta.env.BASE_URL}hdri/studio_small_08_1k.hdr`, hdr => {
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    scene.environment = hdr;
    canvas.dataset.ready = 'true';
  });

  // Warm key light, soft fill, marigold rim from behind on both sides
  const key = new THREE.DirectionalLight('#ffe2bd', 1.25);
  key.position.set(-3, 5, 5);
  const rimR = new THREE.DirectionalLight('#f4ac20', 2.0);
  rimR.position.set(5, 3, -3);
  const rimL = new THREE.DirectionalLight('#f4ac20', 0.8);
  rimL.position.set(-5, 1, -3);
  scene.add(key, rimR, rimL, new THREE.AmbientLight('#fff3e0', 0.25));

  const tumbler = new THREE.Group();
  scene.add(tumbler);

  // ---- Liquid ----
  const uniforms = {
    uTops: { value: new Array(MAX).fill(99) },
    uColors: { value: Array.from({ length: MAX }, () => new THREE.Color()) },
    uFoam: { value: 99 },
  };
  const liquidGeo = new THREE.CylinderGeometry(1, 1, 1, 96, 1, false);
  const unit = liquidGeo.attributes.position.array.slice();
  const liquid = new THREE.Mesh(liquidGeo, liquidMaterial(uniforms));
  liquid.frustumCulled = false;
  tumbler.add(liquid);

  function shapeLiquid(height, wobble, time) {
    const p = liquidGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const ux = unit[i * 3], uy = unit[i * 3 + 1], uz = unit[i * 3 + 2];
      const top = uy > 0;
      let y = top ? BASE + height : BASE;
      const r = radius(y) - 0.055;
      if (top) y += wobble * (ux * Math.sin(time * 9) + uz * Math.cos(time * 7));
      p.setXYZ(i, ux * r, y, uz * r);
    }
    p.needsUpdate = true;
  }

  // ---- Ice cream scoop ----
  const scoopGeo = new THREE.SphereGeometry(0.52, 64, 48);
  const sp = scoopGeo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < sp.count; i++) {
    v.fromBufferAttribute(sp, i);
    const bump = 1 + 0.045 * Math.sin(v.x * 17) * Math.sin(v.y * 13) * Math.sin(v.z * 15) + 0.03 * Math.sin(v.x * 7 + v.z * 9);
    v.multiplyScalar(bump);
    sp.setXYZ(i, v.x, v.y * 0.82, v.z);
  }
  scoopGeo.computeVertexNormals();
  const scoop = new THREE.Mesh(scoopGeo, new THREE.MeshStandardMaterial({ color: LAYERS.icecream.color, roughness: 0.7, envMapIntensity: 0.6 }));
  tumbler.add(scoop);

  // ---- Glass: only its reflections are drawn, so the liquid stays clear ----
  const addLight = {
    transparent: true, depthWrite: false, blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  };
  const shine = new THREE.MeshPhysicalMaterial({
    color: '#000000', roughness: 0.04, ior: 1.5, envMapIntensity: 0.55,
    ...addLight,
  });
  shine.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <dithering_fragment>', `
      #include <dithering_fragment>
      vec3 glint = min(gl_FragColor.rgb, vec3(0.8));
      gl_FragColor = vec4(glint, max(glint.r, max(glint.g, glint.b)));`);
  };
  // Edge tint so the silhouette reads against the dark background
  const edge = new THREE.ShaderMaterial({
    ...addLight, side: THREE.DoubleSide,
    vertexShader: `
      varying vec3 vN; varying vec3 vV;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal); vV = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec3 vN; varying vec3 vV;
      void main() {
        float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.6);
        vec3 tint = mix(vec3(0.75, 0.92, 0.88), vec3(1.0, 0.72, 0.25), step(0.0, vN.x));
        float a = f * 0.42 + 0.012;
        gl_FragColor = vec4(tint * a, a);
      }`,
  });

  const wall = wallGeometry();
  const inner = new THREE.CylinderGeometry(R1 - 0.05, radius(BASE) - 0.05, H - BASE, 96, 1, true);
  inner.translate(0, BASE + (H - BASE) / 2, 0);
  for (const [geo, mat] of [[wall, edge], [wall, shine], [inner, edge]]) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 2;
    tumbler.add(mesh);
  }
  const ring = (r, thick, y, mat) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, thick, 16, 128), mat);
    m.rotation.x = Math.PI / 2;
    m.position.y = y;
    m.renderOrder = 3;
    tumbler.add(m);
  };
  const lip = new THREE.MeshPhysicalMaterial({ color: '#dff5ee', roughness: 0.05, transparent: true, opacity: 0.5, envMapIntensity: 2 });
  ring(R1 - 0.025, 0.033, H, lip);
  ring(R0 - 0.03, 0.035, 0.035, lip);

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(radius(BASE) - 0.02, R0 - 0.02, BASE, 96),
    new THREE.MeshPhysicalMaterial({ color: '#a9d6cc', roughness: 0.02, transparent: true, opacity: 0.28, envMapIntensity: 2.5, depthWrite: false }),
  );
  base.position.y = BASE / 2;
  base.renderOrder = 1;
  tumbler.add(base);

  // ---- Pour stream and soft floor shadow ----
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.035, 1, 20, 1, true), new THREE.MeshStandardMaterial({ roughness: 0.2 }));
  scene.add(stream);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.3, 3.3),
    new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -0.06;
  scene.add(shadow);

  // ---- State set by the page ----
  const state = { drink: null, pour: 0, scroll: 1, spin: 0 };
  let wobble = 0, previous = 0, visible = true;

  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas.parentElement;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Fit the glass to whichever of height or width is tighter
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const dist = Math.max(4.5 / (2 * tan), 2.9 / (2 * tan * camera.aspect));
    camera.position.set(0, 1.65 + dist * 0.23, dist);
    camera.lookAt(0, 1.68, 0);
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas.parentElement);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);
  resize();

  // Fill each layer in order, bottom to top
  function layersNow() {
    const parts = Object.entries(state.drink.parts);
    const total = parts.reduce((sum, [, n]) => sum + n, 0);
    let left = total * Math.min(state.pour, state.scroll);
    return parts.map(([key, n]) => {
      const amount = Math.min(n, Math.max(0, left));
      left -= amount;
      return { key, amount, full: n };
    });
  }

  function frame(ms) {
    if (!visible || !state.drink) return;
    const time = ms / 1000;


    const layers = layersNow();
    const liquidLayers = layers.filter(l => l.key !== 'icecream' && l.amount > 0.01);
    let top = BASE;
    for (let i = 0; i < MAX; i++) {
      const l = liquidLayers[Math.min(i, liquidLayers.length - 1)];
      if (i < liquidLayers.length) top += (liquidLayers[i].amount / 100) * ROOM;
      uniforms.uTops.value[i] = i < liquidLayers.length - 1 ? top : 99;
      if (l) uniforms.uColors.value[i].set(LAYERS[l.key].color);
    }
    const height = top - BASE;
    const foam = liquidLayers.find(l => l.key === 'foam');
    uniforms.uFoam.value = foam ? top - (foam.amount / 100) * ROOM : 99;

    const total = layers.reduce((sum, l) => sum + l.amount, 0);
    const flow = Math.abs(total - previous);
    previous = total;
    wobble = reducedMotion ? 0 : Math.min(0.06, wobble * 0.94 + flow * 0.004);
    liquid.visible = height > 0.01;
    if (liquid.visible) shapeLiquid(height, wobble, time);

    const ice = layers.find(l => l.key === 'icecream');
    const iceAmount = ice ? ice.amount / ice.full : 0;
    scoop.visible = iceAmount > 0.01;
    scoop.position.set(0.04, top + 0.12 + (1 - iceAmount) * 1.6, 0);
    scoop.scale.setScalar(0.4 + 0.6 * iceAmount);

    const pouring = layers.find(l => l.amount > 0.01 && l.amount < l.full - 0.01);
    stream.visible = !reducedMotion && !!pouring && pouring.key !== 'icecream' && flow > 0.02;
    if (stream.visible) {
      const from = 5.6;
      stream.scale.y = from - top;
      stream.position.set(0, (from + top) / 2, 0);
      stream.material.color.set(LAYERS[pouring.key].color);
    }

    tumbler.rotation.y = state.spin;
    if (!reducedMotion) {
      tumbler.position.y = Math.sin(time * 0.9) * 0.035;
      stream.position.y += tumbler.position.y;
    }
    stream.position.y = Math.max(stream.position.y, top);
    renderer.render(scene, camera);
  }
  renderer.setAnimationLoop(frame);

  return { state };
}
