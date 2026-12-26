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

// Nur für die höchste Stufe. Feines: Körner, Poren, Haarrisse. Kruste: Flecken aus Bewuchs mit scharfem Rand
const FINE = /* glsl */`
  float height(vec2 p) {
    vec2 w = p + 0.012 * vec2(fbm(p, 9.0), fbm(p + 0.5, 9.0));
    vec3 c = cells(w, 46.0), d = cells(w + 0.3, 110.0), e = cells(w + 0.05 * fbm(p, 6.0), 9.0);
    float pores = smoothstep(0.05, 0.34, c.x) * 0.5 + smoothstep(0.04, 0.40, d.x) * 0.3, hair = smoothstep(0.0, 0.035, e.y - e.x);
    return 0.18 + 0.42 * pores + 0.22 * hair + fbm(p, 60.0) * 0.55 + fbm(p, 14.0) * 0.35;
  }
  float tint(vec2 p) { return 0.5 + 1.3 * fbm(p + 0.41, 7.0); }
  const float SLOPE = 0.0075;`;
const CRUST = /* glsl */`
  float height(vec2 p) {
    vec2 w = p + 0.06 * vec2(fbm(p, 5.0), fbm(p + 0.5, 5.0));
    vec3 c = cells(w, 7.0), d = cells(w, 19.0);
    return 0.5 + fbm(w, 5.0) * 0.9 + (0.5 - c.x) * 0.26 * step(0.45, c.z) + (0.45 - d.x) * 0.16 + fbm(p, 70.0) * 0.22;
  }
  float tint(vec2 p) { return 0.5 + 1.25 * fbm(p + 0.77, 3.0) + 0.4 * fbm(p, 21.0); }
  const float SLOPE = 0.011;`;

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

/** Kosten Speicher und Zeit, deshalb erst, wenn jemand die Stufe wählt */
export const bakeRich = (renderer) => ({ fine: bake(renderer, FINE, 2048), crust: bake(renderer, CRUST, 2048) });
export const bakeTextures = (renderer) => ({ sand: bake(renderer, SAND, 1024), rock: bake(renderer, ROCK, 1024) });
