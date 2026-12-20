// Oberflächen entstehen beim Start auf der Grafikkarte: kachelbare Texturen mit Gefälle (rg), Höhe (b) und Farbton (a).
import * as T from '../vendor/three.js';

const NOISE = /* glsl */`
  varying vec2 vUv;
  vec2 hash(vec2 p, float n) { p = mod(p, n); return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
  float noise(vec2 p, float n) {
    vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    #define G(o) dot(hash(i + o, n) * 2.0 - 1.0, f - o)
    return mix(mix(G(vec2(0.0, 0.0)), G(vec2(1.0, 0.0)), u.x), mix(G(vec2(0.0, 1.0)), G(vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p, float n) {
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 6; i++) { s += a * noise(p * n, n); n *= 2.0; a *= 0.5; }
    return s;
  }
  float ridge(vec2 p, float n) {
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 6; i++) { s += a * (1.0 - abs(noise(p * n, n)) * 2.2); n *= 2.0; a *= 0.5; }
    return s;
  }
  vec3 cells(vec2 p, float n) {   // Abstand zum nächsten und übernächsten Punkt, Zufallszahl
    p *= n; vec2 i = floor(p), f = fract(p); vec3 r = vec3(8.0, 8.0, 0.0);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 o = vec2(x, y), h = hash(i + o, n); float d = length(o + h * 0.8 + 0.1 - f);
      if (d < r.x) r = vec3(d, r.x, h.x); else if (d < r.y) r.y = d;
    }
    return r;
  }`;

const SAND = /* glsl */`
  float height(vec2 p) {
    float warp = fbm(p, 3.0);
    float wave = p.y * 13.0 + warp * 4.2 + 0.4 * sin(p.x * 12.566);
    float ripple = pow(0.5 + 0.5 * sin(wave * 6.28318 + 0.9 * sin(wave * 6.28318)), 1.35);
    ripple *= 0.35 + 0.65 * smoothstep(-0.28, 0.2, fbm(p + 0.37, 4.0));
    vec3 c = cells(p, 34.0);
    float pebble = step(0.86, c.z) * sqrt(max(0.0, 1.0 - pow(c.x / 0.3, 2.0)));
    return ripple * 0.55 + fbm(p, 24.0) * 0.16 + fbm(p, 90.0) * 0.14 + pebble * 0.13;
  }
  float tint(vec2 p) { return 0.5 + 1.1 * fbm(p + 0.61, 4.0); }
  const float SLOPE = 0.011;`;

const ROCK = /* glsl */`
  float height(vec2 p) {
    vec2 w = p + 0.05 * vec2(fbm(p, 4.0), fbm(p + 0.5, 4.0));
    vec3 c = cells(w, 5.0), d = cells(w, 13.0);
    float crack = smoothstep(0.0, 0.10, c.y - c.x) * 0.22 + smoothstep(0.0, 0.14, d.y - d.x) * 0.08;
    return ridge(w, 4.0) * 0.75 + crack + fbm(p, 48.0) * 0.16;
  }
  float tint(vec2 p) { return 0.5 + 1.2 * fbm(p + 0.2, 3.0); }
  const float SLOPE = 0.014;`;

function bake(renderer, code, size) {
  const target = new T.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: true,
    wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, minFilter: T.LinearMipmapLinearFilter });
  target.texture.anisotropy = 8;
  const material = new T.ShaderMaterial({ depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `${NOISE}${code}
      void main() {
        const float e = 1.0 / 1024.0;
        float h = height(vUv);
        vec2 g = vec2(height(vUv + vec2(e, 0.0)) - h, height(vUv + vec2(0.0, e)) - h) / e * SLOPE;
        gl_FragColor = vec4(clamp(g * 0.5 + 0.5, 0.0, 1.0), clamp(h, 0.0, 1.0), clamp(tint(vUv), 0.0, 1.0));
      }` });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  renderer.setRenderTarget(target);
  renderer.render(quad, new T.OrthographicCamera(-1, 1, 1, -1, 0, 1));
  renderer.setRenderTarget(null);
  material.dispose();
  quad.geometry.dispose();
  return target.texture;
}

export const bakeTextures = (renderer) => ({ sand: bake(renderer, SAND, 1024), rock: bake(renderer, ROCK, 1024) });
