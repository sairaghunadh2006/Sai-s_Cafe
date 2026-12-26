// The tumbler, what is inside it, and its saucer.
import * as THREE from 'three';
import { LAYERS } from '../menu.js';
import { uvVertex, cremaFragment, steamFragment } from './shaders.js';

const H = 3;          // 9 cm glass: 1 unit = 3 cm
const BASE = 0.3;
const ROOM = 2.55;    // liquid height at 100%
const MAX = 6;
const outer = y => 0.83 + 0.34 * (y / H);
const V = (x, y) => new THREE.Vector2(x, y);
export const addLight = {
  transparent: true, depthWrite: false, blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
};

// One closed wall with thickness, a rounded rim, a thick base and low flutes
function tumblerGeometry() {
  const pts = [V(0, 0.02), V(0.76, 0.0), V(0.81, 0.015), V(0.835, 0.07)];
  for (let i = 1; i <= 40; i++) { const y = 0.07 + (H - 0.11) * i / 40; pts.push(V(outer(y), y)); }
  pts.push(V(1.168, 2.985), V(1.152, 3.01), V(1.128, 3.018), V(1.106, 3.005), V(1.095, 2.975));
  for (let i = 1; i <= 20; i++) { const y = 2.975 - (2.975 - BASE - 0.05) * i / 20; pts.push(V(outer(y) - 0.07, y)); }
  pts.push(V(0.74, BASE), V(0.68, BASE - 0.02), V(0, BASE - 0.02));
  const geo = new THREE.LatheGeometry(pts, 192);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const r = Math.hypot(x, z);
    if (r < outer(y) - 0.02 || y < 0.1) continue;
    const fade = THREE.MathUtils.smoothstep(y, 0.15, 0.4) * (1 - THREE.MathUtils.smoothstep(y, 1.05, 1.35));
    const k = 1 + fade * 0.022 * Math.cos(Math.atan2(z, x) * 16) / r;
    p.setX(i, x * k);
    p.setZ(i, z * k);
  }
  geo.computeVertexNormals();
  return geo;
}

function liquidMaterial(uniforms) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.3, envMapIntensity: 0.5 });
  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = 'varying vec3 vLocal;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position;');
    shader.fragmentShader = `
      varying vec3 vLocal;
      uniform float uTops[${MAX}];
      uniform vec3 uColors[${MAX}];
      uniform float uFoam, uTime;
      float h3(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
    ` + shader.fragmentShader
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        float ang = atan(vLocal.z, vLocal.x);
        float y = vLocal.y + 0.03 * sin(ang * 3.0 + uTime * 0.25) + 0.015 * sin(ang * 7.0 + 1.7 - uTime * 0.4);
        vec3 col = uColors[0];
        for (int i = 1; i < ${MAX}; i++) col = mix(col, uColors[i], smoothstep(uTops[i - 1] - 0.09, uTops[i - 1] + 0.09, y));
        if (vLocal.y > uFoam - 0.02) col *= 0.9 + 0.17 * h3(floor(vLocal * 34.0));
        diffuseColor.rgb = col;
      `)
      // warmth coming from inside the drink, as light does through coffee
      .replace('#include <emissivemap_fragment>', `
        #include <emissivemap_fragment>
        float rim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0);
        totalEmissiveRadiance += diffuseColor.rgb * (0.06 + rim * 0.45) * vec3(1.0, 0.72, 0.42);
      `);
  };
  return mat;
}

export function createDrink(scene, { lite, textures }) {
  const group = new THREE.Group();
  scene.add(group);

  // Saucer
  const ceramic = new THREE.MeshPhysicalMaterial({ color: '#eef3ef', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.12 });
  const saucer = new THREE.Mesh(new THREE.LatheGeometry(
    [V(0, 0), V(1.15, 0), V(1.25, 0.04), V(1.78, 0.2), V(1.84, 0.235), V(1.8, 0.265), V(1.72, 0.255), V(1.22, 0.13), V(1.0, 0.115), V(0, 0.115)], 96), ceramic);
  saucer.castShadow = saucer.receiveShadow = true;
  group.add(saucer);
  const band = new THREE.Mesh(new THREE.TorusGeometry(1.79, 0.016, 8, 128), new THREE.MeshStandardMaterial({ color: '#c9963f', metalness: 1, roughness: 0.28 }));
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.262;
  group.add(band);

  const tumbler = new THREE.Group();
  tumbler.position.y = 0.115;
  group.add(tumbler);

  // Glass: true refraction on a laptop, reflections only on a phone
  if (lite) {
    const shine = new THREE.MeshPhysicalMaterial({ color: '#000000', roughness: 0.04, envMapIntensity: 0.9, ...addLight });
    shine.onBeforeCompile = s => {
      s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', `
        #include <dithering_fragment>
        float rim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.5);
        vec3 g = min(gl_FragColor.rgb + vec3(0.7, 0.9, 0.86) * rim * 0.4, vec3(0.8));
        gl_FragColor = vec4(g, max(g.r, max(g.g, g.b)));`);
    };
    const mesh = new THREE.Mesh(tumblerGeometry(), shine);
    mesh.renderOrder = 2;
    tumbler.add(mesh);
  } else {
    const glass = new THREE.MeshPhysicalMaterial({
      transmission: 1, thickness: 0.12, ior: 1.45, roughness: 0.02, envMapIntensity: 1.25,
      color: '#ffffff', specularIntensity: 1,
    });
    tumbler.add(new THREE.Mesh(tumblerGeometry(), glass));
  }
  const lip = new THREE.Mesh(new THREE.TorusGeometry(1.13, 0.02, 12, 160),
    new THREE.MeshPhysicalMaterial({ color: '#e8fff8', roughness: 0.04, transparent: true, opacity: 0.45, envMapIntensity: 2.4, depthWrite: false }));
  lip.rotation.x = Math.PI / 2;
  lip.position.y = 3.005;
  lip.renderOrder = 3;
  tumbler.add(lip);

  // Liquid
  const uniforms = {
    uTops: { value: new Array(MAX).fill(99) },
    uColors: { value: Array.from({ length: MAX }, () => new THREE.Color()) },
    uFoam: { value: 99 },
    uTime: { value: 0 },
  };
  const liquidGeo = new THREE.CylinderGeometry(1, 1, 1, 96, 1, true);
  const unit = liquidGeo.attributes.position.array.slice();
  const normals = liquidGeo.attributes.normal;
  const liquid = new THREE.Mesh(liquidGeo, liquidMaterial(uniforms));
  liquid.frustumCulled = false;
  tumbler.add(liquid);

  const crema = new THREE.ShaderMaterial({
    vertexShader: uvVertex, fragmentShader: cremaFragment,
    uniforms: { uTime: uniforms.uTime, uSettle: { value: 1 }, uArt: { value: 1 }, uBase: { value: new THREE.Color() }, uStripe: { value: new THREE.Color() } },
  });
  const surface = new THREE.Mesh(new THREE.CircleGeometry(1, 96), crema);
  surface.rotation.x = -Math.PI / 2;
  tumbler.add(surface);

  // Ice cream
  const scoopGeo = new THREE.SphereGeometry(0.5, 64, 48);
  const sp = scoopGeo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < sp.count; i++) {
    v.fromBufferAttribute(sp, i);
    v.multiplyScalar(1 + 0.05 * Math.sin(v.x * 17) * Math.sin(v.y * 13) * Math.sin(v.z * 15) + 0.035 * Math.sin(v.x * 8 + v.z * 9));
    sp.setXYZ(i, v.x, v.y * 0.85, v.z);
  }
  scoopGeo.computeVertexNormals();
  const scoop = new THREE.Mesh(scoopGeo, new THREE.MeshStandardMaterial({ color: LAYERS.icecream.color, roughness: 0.65 }));
  tumbler.add(scoop);

  // Pouring stream, with moving highlights so a paused scroll still looks alive
  const streamMat = new THREE.MeshStandardMaterial({ roughness: 0.15, envMapIntensity: 1.2 });
  streamMat.onBeforeCompile = s => {
    s.uniforms.uTime = uniforms.uTime;
    s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      transformed.xz *= 1.0 + 0.16 * sin(position.y * 38.0 + uTime * 22.0) + 0.3 * smoothstep(0.1, 0.5, position.y);
      transformed.x += 0.012 * sin(position.y * 14.0 + uTime * 9.0);`);
  };
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.038, 1, 16, 48, true), streamMat);
  stream.frustumCulled = false;
  tumbler.add(stream);

  // Steam
  const steamUniforms = { uTime: uniforms.uTime, uStrength: { value: 1 } };
  const steam = [0, 1].map(i => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 3.2), new THREE.ShaderMaterial({
      vertexShader: uvVertex, fragmentShader: steamFragment, uniforms: steamUniforms, transparent: true, depthWrite: false,
    }));
    m.position.set(i ? 0.22 : -0.2, 4.45, i ? -0.2 : 0.1);
    m.renderOrder = 4;
    group.add(m);
    return m;
  });

  const color = new THREE.Color();
  let previous = 0, wobble = 0;

  // pour: 0 = only the first layer is in the glass, 1 = the drink is complete
  // swap: 0..1 replays the whole pour after a drink is chosen
  function update({ drink, pour, swap, time, calm }) {
    uniforms.uTime.value = calm ? 0 : time;
    const parts = Object.entries(drink.parts);
    const total = parts.reduce((s, [, n]) => s + n, 0);
    let left = (parts[0][1] + (total - parts[0][1]) * pour) * swap;
    const layers = parts.map(([key, full]) => {
      const amount = Math.min(full, Math.max(0, left));
      left -= amount;
      return { key, full, amount };
    });

    const wet = layers.filter(l => l.key !== 'icecream' && l.amount > 0.01);
    let top = BASE;
    for (let i = 0; i < MAX; i++) {
      if (i < wet.length) top += wet[i].amount / 100 * ROOM;
      const l = wet[Math.min(i, wet.length - 1)];
      uniforms.uTops.value[i] = i < wet.length - 1 ? top : 99;
      if (l) uniforms.uColors.value[i].set(LAYERS[l.key].color);
    }
    const foam = wet.find(l => l.key === 'foam');
    uniforms.uFoam.value = foam ? top - foam.amount / 100 * ROOM : 99;

    const filled = layers.reduce((s, l) => s + l.amount, 0);
    const flow = Math.abs(filled - previous);
    previous = filled;
    wobble = calm ? 0 : Math.min(0.05, wobble * 0.93 + flow * 0.003);

    const height = top - BASE;
    liquid.visible = surface.visible = height > 0.01;
    const radiusAt = y => outer(y) - 0.085;
    const p = liquidGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const ux = unit[i * 3], uy = unit[i * 3 + 1], uz = unit[i * 3 + 2];
      let y = uy > 0 ? top : BASE;
      const r = radiusAt(y);
      if (uy > 0) y += wobble * (ux * Math.sin(time * 9) + uz * Math.cos(time * 7));
      p.setXYZ(i, ux * r, y, uz * r);
    }
    p.needsUpdate = true;
    normals.needsUpdate = false;
    surface.position.y = top + 0.001;
    surface.scale.setScalar(radiusAt(top));
    surface.rotation.x = -Math.PI / 2 + wobble * Math.sin(time * 7) * 0.6;

    const surfaceKey = wet.length ? wet[wet.length - 1].key : 'coffee';
    color.set(LAYERS[surfaceKey].color);
    if (surfaceKey === 'coffee') { color.set('#4a210c'); crema.uniforms.uStripe.value.set('#b9763a'); }
    else if (surfaceKey === 'foam') crema.uniforms.uStripe.value.set('#a86a35');
    else crema.uniforms.uStripe.value.copy(color).offsetHSL(0, 0, 0.1);
    crema.uniforms.uBase.value.copy(color);

    const ice = layers.find(l => l.key === 'icecream');
    const iceAmount = ice ? ice.amount / ice.full : 0;
    scoop.visible = iceAmount > 0.01;
    scoop.position.set(0.05, top + 0.1 + (1 - iceAmount) * 1.5, 0);
    scoop.scale.setScalar(0.4 + 0.6 * iceAmount);

    const pouring = layers.find(l => l.amount > 0.05 && l.amount < l.full - 0.05);
    stream.visible = !calm && !!pouring && pouring.key !== 'icecream';
    if (stream.visible) {
      stream.scale.y = 6.5 - top;
      stream.position.set(0, (6.5 + top) / 2, 0);
      streamMat.color.set(LAYERS[pouring.key].color);
    }

    const cold = !!drink.parts.icecream;
    steamUniforms.uStrength.value = cold || stream.visible ? 0 : Math.min(1, height);
    steam.forEach(s => { s.visible = !cold; });
  }

  return { group, update };
}
