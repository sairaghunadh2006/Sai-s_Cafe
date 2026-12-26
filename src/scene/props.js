// The room: counter, wall, rail, brass filter, canister, roast bowl, beans and the bun.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { uvVertex, cremaFragment, shaftFragment, moteVertex, moteFragment, NOISE } from './shaders.js';
import { addLight } from './glass.js';

const V = (x, y) => new THREE.Vector2(x, y);
export const ROAST_X = 24, TABLE_X = 37;

const lathe = (points, material, segments = 64) => {
  const m = new THREE.Mesh(new THREE.LatheGeometry(points.map(([x, y]) => V(x, y)), segments), material);
  m.castShadow = m.receiveShadow = true;
  return m;
};
const tiled = (tex, x, y) => {
  const t = tex.clone();
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(x, y);
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
};

// A soft dark patch where an object meets the counter
function contact(scene, x, z, size, strength = 0.7) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, `rgba(10,4,0,${strength})`);
  grad.addColorStop(1, 'rgba(10,4,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, 0.006, z);
  scene.add(m);
  return m;
}

// Raised lettering on brass
function plateTextures() {
  const draw = (bg, fg, shade) => {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = bg;
    g.fillRect(0, 0, 1024, 512);
    g.strokeStyle = fg;
    g.lineWidth = 14;
    g.strokeRect(46, 46, 932, 420);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const write = (text, size, y) => {
      g.font = `800 ${size}px "Bricolage Grotesque Variable", sans-serif`;
      if (shade) { g.fillStyle = shade; g.fillText(text, 516, y + 6); }
      g.fillStyle = fg;
      g.fillText(text, 512, y);
    };
    write("SAI'S CAFE", 158, 212);
    write('FRESH ROAST', 82, 364);
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 8;
    return t;
  };
  const map = draw('#a9772c', '#ffe3a1', '#4a2d0a');
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, bump: draw('#000', '#fff') };
}

export function createRoom(scene, textures, { lite }) {
  const brass = new THREE.MeshStandardMaterial({ color: '#d5a24e', metalness: 1, roughness: 0.3 });
  const darkCeramic = new THREE.MeshPhysicalMaterial({ color: '#2f1a12', roughness: 0.3, clearcoat: 1 });
  const cream = new THREE.MeshPhysicalMaterial({ color: '#eef3ef', roughness: 0.28, clearcoat: 1 });
  const rose = new THREE.MeshPhysicalMaterial({ color: '#b92f55', roughness: 0.3, clearcoat: 1 });

  // Counter
  const top = new THREE.MeshStandardMaterial({
    map: tiled(textures.woodDiff, 9, 1), normalMap: tiled(textures.woodNor, 9, 1),
    roughnessMap: tiled(textures.woodRough, 9, 1), color: '#c79a76', envMapIntensity: 0.5,
  });
  const counter = new THREE.Mesh(new RoundedBoxGeometry(80, 1.2, 10, 3, 0.09), top);
  counter.position.set(20, -0.6, -1.2);
  counter.receiveShadow = true;
  scene.add(counter);
  const trim = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 80, 12), brass);
  trim.rotation.z = Math.PI / 2;
  trim.position.set(20, -0.28, 3.84);
  scene.add(trim);

  // Plaster wall, painted deep teal
  const wallMat = new THREE.MeshStandardMaterial({
    color: '#146660', normalMap: tiled(textures.wallNor, 14, 7), normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: tiled(textures.wallRough, 14, 7), envMapIntensity: 0.25,
  });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(120, 60), wallMat);
  wall.position.set(20, 6, -6.3);
  wall.receiveShadow = true;
  scene.add(wall);

  // Brass rail with cups, seen along the menu glide
  const shelf = new THREE.Group();
  scene.add(shelf);
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 24, 16), brass);
  rail.rotation.z = Math.PI / 2;
  rail.position.set(11, 4.9, -5.8);
  shelf.add(rail);
  const cupPoints = [[0, 0], [0.42, 0], [0.5, 0.06], [0.62, 0.95], [0.6, 0.99], [0.55, 0.96], [0.45, 0.12], [0, 0.11]];
  [3.2, 5.2, 7.2, 9.2, 11.2, 13.2, 15.2, 17.2].forEach((x, i) => {
    const mat = [cream, darkCeramic, cream, rose][i % 4];
    const cup = lathe(cupPoints, mat, 48);
    cup.position.set(x, 3.45, -5.6);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.07, 12, 32), mat);
    handle.position.set(x + 0.6, 3.95, -5.6);
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 8, 24, Math.PI * 1.5), brass);
    hook.position.set(x + 0.72, 4.55, -5.68);
    const link = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.34, 8), brass);
    link.position.set(x + 0.72, 4.33, -5.64);
    shelf.add(cup, handle, hook, link);
  });

  // South Indian brass filter
  const filter = new THREE.Group();
  filter.add(
    lathe([[0, 0], [0.82, 0], [0.86, 0.06], [0.82, 0.12], [0.82, 1.55], [0.92, 1.62], [0.92, 1.72], [0.8, 1.74], [0.8, 3.0], [0.88, 3.05], [0.88, 3.14], [0.6, 3.3], [0.16, 3.38], [0.12, 3.52], [0.22, 3.64], [0.14, 3.74], [0, 3.76]], brass),
  );
  filter.position.set(5.1, 0, -2.4);
  scene.add(filter);
  contact(scene, 5.1, -2.4, 3);

  // Ceramic canister with an embossed brass plate
  const canister = new THREE.Group();
  canister.add(lathe([[0, 0], [1.05, 0], [1.15, 0.1], [1.15, 2.3], [1.05, 2.42], [0.9, 2.46], [0.9, 2.62], [1.0, 2.66], [1.0, 2.8], [0.9, 2.86], [0, 2.9]], darkCeramic));
  const { map, bump } = plateTextures();
  const plate = new THREE.Mesh(
    new THREE.CylinderGeometry(1.175, 1.175, 1.15, 64, 1, true, -0.98, 1.96),
    new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 4, metalness: 0.75, roughness: 0.34 }),
  );
  plate.position.y = 1.25;
  canister.add(plate);
  canister.position.set(2.85, 0, -3.7);
  canister.rotation.y = -0.3;
  scene.add(canister);
  contact(scene, 2.85, -3.7, 3.6);

  // On narrow screens the canister cannot fit, so the brass lettering stands in front of the saucer
  const sign = new THREE.Mesh(new RoundedBoxGeometry(1.7, 0.85, 0.08, 2, 0.03), [brass, brass, brass, brass,
    new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 4, metalness: 0.75, roughness: 0.34 }), brass]);
  sign.position.set(0, 0.3, 2.2);
  sign.scale.setScalar(0.82);
  sign.rotation.x = -0.5;
  sign.castShadow = true;
  scene.add(sign);

  // Roast bowl: its surface glows like embers and settles into crema
  const roastUniforms = { uTime: { value: 0 }, uSettle: { value: 0 }, uHeat: { value: 0 } };
  const bowl = lathe([[0, 0], [1.35, 0], [1.55, 0.1], [2.25, 1.1], [2.3, 1.2], [2.2, 1.26], [2.1, 1.18], [1.5, 0.45], [0, 0.4]], cream, 96);
  bowl.position.set(ROAST_X, 0, -0.4);
  scene.add(bowl);
  contact(scene, ROAST_X, -0.4, 6);
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(2.02, 96), new THREE.ShaderMaterial({
    vertexShader: uvVertex, fragmentShader: cremaFragment,
    uniforms: { ...roastUniforms, uArt: { value: 1 }, uBase: { value: new THREE.Color('#6a3414') }, uStripe: { value: new THREE.Color('#c98d4d') } },
  }));
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.set(ROAST_X, 1.08, -0.4);
  scene.add(coffee);

  // Roasted beans, lit from inside while hot
  const beanGeo = new THREE.SphereGeometry(0.2, 24, 18);
  const bp = beanGeo.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const x = bp.getX(i), y = bp.getY(i) * 0.6, z = bp.getZ(i) * 0.72;
    const crease = y > 0 ? 0.055 * Math.exp(-((z - 0.02 * Math.sin(x * 22)) ** 2) * 2600) : 0;
    bp.setXYZ(i, x, y - crease, z);
  }
  beanGeo.computeVertexNormals();
  const beanMat = new THREE.MeshStandardMaterial({ color: '#3a1c0e', roughness: 0.34, envMapIntensity: 0.7 });
  beanMat.onBeforeCompile = s => {
    Object.assign(s.uniforms, roastUniforms);
    s.vertexShader = 'varying vec3 vBean;\n' + s.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vBean = position + instanceMatrix[3].xyz;`);
    s.fragmentShader = 'varying vec3 vBean;\nuniform float uHeat, uTime;\n' + NOISE + s.fragmentShader.replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      float n = fbm(vBean.xz * 7.0 + vBean.y * 5.0);
      float crack = 1.0 - smoothstep(0.0, 0.028, abs(n - 0.48));
      float core = pow(abs(dot(normal, normalize(vViewPosition))), 2.0);
      float breathe = 0.75 + 0.25 * sin(uTime * 1.6 + vBean.x * 3.0);
      totalEmissiveRadiance += uHeat * breathe * (crack * vec3(1.6, 0.34, 0.02) + core * vec3(0.05, 0.006, 0.0));`);
  };
  const count = lite ? 160 : 300;
  const beans = new THREE.InstancedMesh(beanGeo, beanMat, count);
  const dummy = new THREE.Object3D();
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2;
    const spread = rand() ** 1.6;
    const r = 2.3 + spread * 1.5;
    dummy.position.set(ROAST_X + Math.cos(a) * r, 0.12 + (1 - spread) * rand() * 0.34, -0.4 + Math.sin(a) * r * 0.8);
    dummy.rotation.set((rand() - 0.5) * 0.9, rand() * 6.3, (rand() - 0.5) * 0.9);
    dummy.scale.setScalar(0.85 + rand() * 0.35);
    dummy.updateMatrix();
    beans.setMatrixAt(i, dummy.matrix);
  }
  beans.castShadow = beans.receiveShadow = true;
  scene.add(beans);
  const emberLight = new THREE.PointLight('#ff7a1a', 0, 14, 1.8);
  emberLight.position.set(ROAST_X, 2.4, 0);
  scene.add(emberLight);

  // Toasted butter bun on a plate
  const plateDish = lathe([[0, 0], [1.4, 0], [1.9, 0.16], [1.94, 0.2], [1.86, 0.22], [1.38, 0.09], [0, 0.09]], cream, 96);
  plateDish.position.set(TABLE_X + 2.95, 0, -1.1);
  scene.add(plateDish);
  const bunGeo = new THREE.SphereGeometry(1.3, 96, 64);
  const b = bunGeo.attributes.position;
  const colors = [];
  const pale = new THREE.Color('#e7b36a'), toast = new THREE.Color('#8a4513'), tmp = new THREE.Color();
  for (let i = 0; i < b.count; i++) {
    const x = b.getX(i), y = b.getY(i), z = b.getZ(i);
    const n = Math.sin(x * 9 + z * 4) * Math.sin(z * 11 - y * 6) * 0.012 + Math.sin(x * 3.1) * Math.sin(z * 2.7) * 0.03;
    const ny = y > 0 ? y * 0.68 : y * 0.22;
    b.setXYZ(i, x * (1 + n), ny * (1 + n), z * (1 + n));
    const t = THREE.MathUtils.smoothstep(y / 1.3, 0.05, 0.95) + Math.sin(x * 6) * Math.sin(z * 5) * 0.12;
    tmp.copy(pale).lerp(toast, THREE.MathUtils.clamp(t, 0, 1));
    colors.push(tmp.r, tmp.g, tmp.b);
  }
  bunGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  bunGeo.computeVertexNormals();
  const bun = new THREE.Mesh(bunGeo, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.48, clearcoat: 0.5, clearcoatRoughness: 0.35 }));
  bun.position.set(TABLE_X + 2.95, 0.36, -1.1);
  bun.castShadow = bun.receiveShadow = true;
  const butter = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.16, 0.52, 4, 0.06), new THREE.MeshPhysicalMaterial({ color: '#ffd45c', roughness: 0.25, clearcoat: 1 }));
  butter.position.set(TABLE_X + 2.9, 1.31, -1.05);
  butter.rotation.set(0.05, 0.5, -0.04);
  butter.castShadow = true;
  scene.add(bun, butter);
  contact(scene, TABLE_X + 2.95, -1.1, 4.6);

  const tableLight = new THREE.SpotLight('#f4ac20', 38, 30, 0.55, 0.9, 1.4);
  tableLight.position.set(TABLE_X - 3, 9, 3);
  tableLight.target.position.set(TABLE_X + 1, 0, -1);
  scene.add(tableLight, tableLight.target);

  // Morning sun shaft and drifting motes
  const air = { uTime: { value: 0 }, uStrength: { value: 1 } };
  const shaftMat = new THREE.ShaderMaterial({ vertexShader: uvVertex, fragmentShader: shaftFragment, uniforms: air, ...addLight });
  [[1.2, 2.6, -3.4], [3.4, 1.1, -4.4]].forEach(([x, w, z]) => {
    const shaft = new THREE.Mesh(new THREE.PlaneGeometry(w, 17), shaftMat);
    shaft.position.set(x, 4.5, z);
    shaft.rotation.z = -0.62;
    shaft.renderOrder = 1;
    scene.add(shaft);
  });
  const motes = lite ? 90 : 240;
  const pos = new Float32Array(motes * 3), seeds = new Float32Array(motes);
  for (let i = 0; i < motes; i++) {
    pos.set([-4 + rand() * 10, rand() * 8, -4 + rand() * 6], i * 3);
    seeds[i] = rand();
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  moteGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  const moteUniforms = { uTime: air.uTime, uSize: { value: 60 } };
  const points = new THREE.Points(moteGeo, new THREE.ShaderMaterial({ vertexShader: moteVertex, fragmentShader: moteFragment, uniforms: moteUniforms, ...addLight }));
  scene.add(points);

  // patches of morning light on the menu wall, so the glide can be felt
  const patch = new THREE.ShaderMaterial({ vertexShader: uvVertex, fragmentShader: shaftFragment, uniforms: { uTime: air.uTime, uStrength: { value: 0.55 } }, ...addLight });
  [[5, 2.2], [11.5, 4], [19, 2.8]].forEach(([x, w]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 22), patch);
    m.position.set(x, 11, -6.2);
    m.rotation.z = -0.62;
    scene.add(m);
  });

  const smooth = THREE.MathUtils.smoothstep;
  function update({ t, time, pixels, calm, tall }) {
    const clock = calm ? 0 : time;
    air.uTime.value = roastUniforms.uTime.value = clock;
    air.uStrength.value = 1 - smooth(t, 1.2, 2);
    moteUniforms.uSize.value = pixels * 0.09;
    points.position.x = t > 4.5 ? TABLE_X - 1 : 0;
    points.visible = t < 1.8 || t > 5.4;
    shelf.visible = t > 1.55 && t < 3.6;
    sign.visible = tall && t < 1.8;
    canister.visible = !tall;
    // t 4 = embers hot, t 5 = settled crema; all derived from scroll, so it reverses
    const settle = smooth(t, 4.08, 4.92);
    roastUniforms.uSettle.value = settle;
    roastUniforms.uHeat.value = smooth(t, 3.2, 3.9) * (1 - settle);
    emberLight.intensity = roastUniforms.uHeat.value * 16;
  }
  return { update };
}
