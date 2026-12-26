// Downloads the 3D textures and reports real progress by bytes received.
import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';

const base = import.meta.env.BASE_URL;
const FILES = {
  env: 'hdri/comfy_cafe_1k.hdr',
  woodDiff: 'tex/wood_table_001_diff.jpg',
  woodNor: 'tex/wood_table_001_nor_gl.jpg',
  woodRough: 'tex/wood_table_001_rough.jpg',
  wallNor: 'tex/painted_plaster_wall_nor_gl.jpg',
  wallRough: 'tex/painted_plaster_wall_rough.jpg',
};

export async function loadAssets(onProgress) {
  const responses = await Promise.all(Object.values(FILES).map(async path => {
    const res = await fetch(base + path);
    if (!res.ok) throw new Error(`Could not load ${path}`);
    return res;
  }));
  const total = responses.reduce((sum, r) => sum + Number(r.headers.get('content-length') || 0), 0);
  let received = 0;
  const blobs = await Promise.all(responses.map(async res => {
    const reader = res.body.getReader();
    const chunks = [];
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.length;
      if (total) onProgress(Math.min(1, received / total));
    }
    return URL.createObjectURL(new Blob(chunks));
  }));
  const urls = Object.fromEntries(Object.keys(FILES).map((k, i) => [k, blobs[i]]));

  const tl = new THREE.TextureLoader();
  const out = {};
  await Promise.all(Object.entries(urls).map(async ([key, url]) => {
    out[key] = key === 'env' ? await new HDRLoader().loadAsync(url) : await tl.loadAsync(url);
    URL.revokeObjectURL(url);
  }));
  out.env.mapping = THREE.EquirectangularReflectionMapping;
  out.woodDiff.colorSpace = THREE.SRGBColorSpace;
  onProgress(1);
  return out;
}
