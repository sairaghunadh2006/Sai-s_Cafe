export const NOISE = `
  float hash21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
    return v;
  }
`;

export const uvVertex = `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

// Swirling crema on top of a drink. uSettle: 0 = glowing roast, 1 = velvet crema
export const cremaFragment = `
  uniform float uTime, uSettle, uArt;
  uniform vec3 uBase, uStripe;
  varying vec2 vUv;
  ${NOISE}
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float a = atan(p.y, p.x) + (1.0 - r) * 3.2 + uTime * 0.12;
    vec2 q = vec2(cos(a), sin(a)) * r;
    float n = fbm(q * 3.0 + fbm(q * 2.0 + uTime * 0.05) * 1.6);
    vec3 crema = mix(uBase, uStripe, smoothstep(0.42, 0.72, n) * uArt);
    crema *= 0.92 + 0.14 * noise(p * 60.0);                        // fine bubbles
    crema = mix(crema, uBase * 0.72, smoothstep(0.82, 1.0, r));    // darker meniscus

    float cracks = 1.0 - smoothstep(0.0, 0.035, abs(fbm(q * 6.5 + fbm(p * 5.0) * 2.0 + uTime * 0.09) - 0.5));
    vec3 ember = vec3(0.045, 0.01, 0.003) + vec3(0.16, 0.035, 0.0) * smoothstep(0.45, 0.8, fbm(p * 3.0 - uTime * 0.07)) + cracks * vec3(1.45, 0.38, 0.03) * (0.7 + 0.3 * sin(uTime * 1.7 + n * 12.0));
    float spread = smoothstep(uSettle * 1.5 - 0.35, uSettle * 1.5, r + (n - 0.5) * 0.4);
    float hot = uSettle >= 0.999 ? 0.0 : mix(spread, 1.0, 1.0 - smoothstep(0.0, 0.25, uSettle));
    gl_FragColor = vec4(mix(crema, ember, hot), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export const steamFragment = `
  uniform float uTime, uStrength;
  varying vec2 vUv;
  ${NOISE}
  void main() {
    vec2 p = vUv;
    p.x += (fbm(vec2(p.y * 2.5 - uTime * 0.25, 1.0)) - 0.5) * 0.55 * p.y;
    float n = fbm(vec2(p.x * 5.0, p.y * 3.0 - uTime * 0.45));
    float shape = smoothstep(0.34, 0.0, abs(p.x - 0.5)) * smoothstep(0.0, 0.2, p.y) * smoothstep(1.0, 0.35, p.y);
    gl_FragColor = vec4(vec3(0.95, 0.93, 0.88), shape * smoothstep(0.42, 0.85, n) * 0.3 * uStrength);
  }
`;

export const shaftFragment = `
  uniform float uTime, uStrength;
  varying vec2 vUv;
  ${NOISE}
  void main() {
    float across = smoothstep(0.0, 0.35, vUv.x) * smoothstep(1.0, 0.55, vUv.x);
    float streak = 0.65 + 0.35 * noise(vec2(vUv.x * 9.0, uTime * 0.05));
    float fade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.7, vUv.y);
    float a = across * streak * fade * 0.17 * uStrength;
    gl_FragColor = vec4(vec3(1.0, 0.66, 0.2) * a, a);
  }
`;

export const moteVertex = `
  uniform float uTime, uSize;
  attribute float aSeed;
  varying float vAlpha;
  void main() {
    vec3 p = position;
    p.y = mod(p.y + uTime * (0.06 + aSeed * 0.08), 8.0);
    p.x += sin(uTime * 0.3 + aSeed * 30.0) * 0.35;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (0.5 + aSeed) / -mv.z;
    vAlpha = smoothstep(0.0, 1.0, p.y) * smoothstep(8.0, 6.0, p.y) * (0.25 + 0.5 * aSeed);
  }
`;
export const moteFragment = `
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d) * vAlpha;
    gl_FragColor = vec4(vec3(1.0, 0.82, 0.5) * a, a);
  }
`;
