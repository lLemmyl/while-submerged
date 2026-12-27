// Nachbearbeitung: Szene mit Kantenglättung -> Umgebungsverdeckung und Lichtschächte -> Tiefenschärfe -> Leuchten
// -> Schärfung, Farbe, Vignette, Korn. Auch das Wasserlicht wird hier einmal pro Bild als Textur berechnet.
import * as T from '../vendor/three.js';
import { uniforms } from './shaders.js';

const VERTEX = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const CAUSTIC = /* glsl */`
  varying vec2 vUv; uniform float uTime;
  void main() {
    vec2 p = vUv * 6.2831853 - 250.0, i = p;
    float c = 1.0, t = uTime * 0.45;
    for (int n = 0; n < 5; n++) {
      float a = t * (1.0 - 3.5 / float(n + 1));
      i = p + vec2(cos(a - i.x) + sin(a + i.y), sin(a - i.y) + cos(a + i.x));
      vec2 q = p * 0.005 / (abs(vec2(sin(i.x + a), cos(i.y + a))) + 1e-4);
      c += 1.0 / max(1e-3, length(q));
    }
    c = 1.17 - pow(c / 5.0, 1.4);
    gl_FragColor = vec4(vec3(clamp(pow(abs(c), 8.0), 0.0, 1.0)), 1.0);
  }`;

const DEPTH = /* glsl */`
  uniform sampler2D tDepth; uniform mat4 uUnproject; uniform vec2 uClip;
  float linear(float z) { return uClip.x * uClip.y / (uClip.y - z * (uClip.y - uClip.x)); }
  float depthAt(vec2 uv) { return linear(texture2D(tDepth, uv).r); }
  vec3 viewAt(vec2 uv) {
    vec4 p = uUnproject * vec4(vec3(uv, texture2D(tDepth, uv).r) * 2.0 - 1.0, 1.0);
    return p.xyz / p.w;
  }`;

// Halbe Auflösung: r = Lichtschacht, g = Umgebungsverdeckung, b = Entfernung
const LIGHT = /* glsl */`
  varying vec2 vUv; ${DEPTH}
  uniform mat4 uWorld; uniform vec2 uTexel; uniform float uReach; uniform sampler2D tCaustic; uniform vec3 uSunDir; uniform float uTime;
  #ifdef RICH
  uniform highp sampler2DShadow tShade; uniform mat4 uShadeAt; uniform float uShadeOn;
  float open(vec3 w) { vec3 q = (uShadeAt * vec4(w, 1.0)).xyz; if (uShadeOn < 0.5 || any(lessThan(q, vec3(0.0))) || any(greaterThan(q, vec3(1.0)))) return 1.0; return textureLod(tShade, vec3(q.xy, q.z - 0.0008), 0.0); }
  #endif
  float jitter(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
  void main() {
    vec3 p = viewAt(vUv);
    float far = -p.z, noise = jitter(gl_FragCoord.xy);
    float ao = 1.0;
    if (far < 60.0) {
      vec3 l = p - viewAt(vUv - vec2(uTexel.x, 0.0)), r = viewAt(vUv + vec2(uTexel.x, 0.0)) - p;
      vec3 d = p - viewAt(vUv - vec2(0.0, uTexel.y)), u = viewAt(vUv + vec2(0.0, uTexel.y)) - p;
      vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(d.z) < abs(u.z) ? d : u));
      float radius = 0.38 + far * 0.022, sum = 0.0;
      vec2 size = radius * uReach / far * vec2(uTexel.x / uTexel.y, 1.0);
      for (int i = 0; i < SAMPLES; i++) {
        float k = (float(i) + noise) / float(SAMPLES), a = float(i) * 2.39996 + noise * 6.28318;
        vec3 v = viewAt(vUv + vec2(cos(a), sin(a)) * size * (0.06 + 0.94 * k)) - p;
        float q = dot(v, v);
        sum += max(0.0, dot(v, n) - 0.012 - far * 0.0012) / (q + 0.015) * max(0.0, 1.0 - q / (radius * radius)) * sqrt(q + 0.02);
      }
      ao = pow(clamp(1.0 - sum * 2.6 / float(SAMPLES), 0.0, 1.0), 1.35);
      #ifdef RICH   // dort, wo etwas aufliegt, wird es noch einmal enger und dunkler
      float tight = 0.055 + far * 0.007, hold = 0.0; vec2 span = tight * uReach / far * vec2(uTexel.x / uTexel.y, 1.0);
      for (int i = 0; i < 14; i++) {
        float k = (float(i) + noise) / 14.0, a = float(i) * 2.39996 + noise * 6.28318 + 1.0; vec3 v = viewAt(vUv + vec2(cos(a), sin(a)) * span * (0.10 + 0.90 * k)) - p; float q = dot(v, v);
        hold += max(0.0, dot(v, n) - 0.0025 - far * 0.0007) / sqrt(q + 1e-5) * max(0.0, 1.0 - q / (tight * tight * 1.6));
      }
      ao *= pow(clamp(1.0 - hold * 1.75 / 14.0, 0.0, 1.0), 1.2);
      #endif
      ao = mix(ao, 1.0, smoothstep(30.0, 60.0, far));
    }
    vec3 eye = uWorld[3].xyz, ray = (uWorld * vec4(p, 1.0)).xyz - eye;
    float len = length(ray), reach = min(len, 46.0), light = 0.0;
    ray /= len;
    for (int i = 0; i < STEPS; i++) {
      vec3 w = eye + ray * reach * (float(i) + noise) / float(STEPS);
      vec2 q = w.xz - uSunDir.xz / uSunDir.y * w.y;
      #ifdef RICH   // schmalere Strahlen, und wo ein Boot, ein Fels oder ein Wal davor ist, bleibt das Wasser dunkel
      float beam = (0.35 * textureLod(tCaustic, q * 0.035 + uTime * 0.0035, 3.0).r + 1.15 * pow(textureLod(tCaustic, q * 0.052 - uTime * 0.0028, 1.6).r, 1.5)) * textureLod(tCaustic, q * 0.013 - uTime * 0.002, 2.0).r * open(w);
      #else
      float beam = textureLod(tCaustic, q * 0.035 + uTime * 0.0035, 3.0).r * textureLod(tCaustic, q * 0.013 - uTime * 0.002, 2.0).r;
      #endif
      light += beam * exp((min(w.y, 14.0) - 14.0) * 0.075);
    }
    light *= reach / float(STEPS) * (0.55 + 1.6 * pow(max(0.0, dot(ray, uSunDir) * 0.5 + 0.5), 3.0));
    gl_FragColor = vec4(light, ao, far, 1.0);
  }`;

const BLUR = /* glsl */`
  varying vec2 vUv; uniform sampler2D tSource; uniform vec2 uStep;
  void main() {
    vec3 c = texture2D(tSource, vUv).rgb; vec2 sum = c.rg; float total = 1.0;
    for (int i = -3; i <= 3; i++) {
      if (i == 0) continue;
      vec3 s = texture2D(tSource, vUv + uStep * float(i)).rgb;
      float w = exp(-float(i * i) * 0.13) * max(0.0, 1.0 - abs(s.b - c.b) / (0.12 + c.b * 0.02));
      sum += s.rg * w; total += w;
    }
    gl_FragColor = vec4(sum / total, c.b, 1.0);
  }`;

const COMPOSE = /* glsl */`
  uniform sampler2D tScene, tLight; uniform vec4 uFocus; uniform float uShafts, uCrease; uniform vec3 uBeam;
  vec3 apply(vec3 c, vec2 light) {
    float keep = smoothstep(0.35, 1.4, max(c.r, max(c.g, c.b)));   // Leuchtendes wird nicht verdeckt
    return c * mix(mix(vec3(0.03, 0.06, 0.08), vec3(1.0), light.g), vec3(1.0), max(keep, 1.0 - uCrease)) + uBeam * max(0.0, light.r - 0.22) / (1.0 + light.r * 0.45) * uShafts;
  }
  // Unschärfe hinter (x, y) und vor (z, w) dem Spielfeld
  float blurAt(float d) { return clamp(max((d - uFocus.x) * uFocus.y, (uFocus.z - d) * uFocus.w), 0.0, 1.0); }`;

const HALF = /* glsl */`
  varying vec2 vUv; ${DEPTH} ${COMPOSE}
  void main() {
    vec3 c = clamp(apply(clamp(texture2D(tScene, vUv).rgb, 0.0, 14.0), texture2D(tLight, vUv).rg), 0.0, 14.0);   // clamp statt min: Eine ungültige Zahl wird 0 und nicht zum hellsten Punkt
    gl_FragColor = vec4(c, blurAt(depthAt(vUv)));
  }`;

const LENS = /* glsl */`
  varying vec2 vUv; uniform sampler2D tSource; uniform vec2 uTexel; uniform float uSize, uFilm;
  void main() {
    vec4 c = texture2D(tSource, vUv); vec4 sum = vec4(c.rgb, 1.0); int many = uFilm > 0.5 ? 72 : 22;   // auf der höchsten Stufe so viele Proben, dass ein Lichtkreis wirklich rund ist
    for (int i = 1; i < many; i++) {
      float r = sqrt(float(i) / float(many)), a = float(i) * 2.39996;
      vec4 s = texture2D(tSource, vUv + vec2(cos(a), sin(a)) * r * uSize * uTexel);
      float w = smoothstep(r - 0.35, r, s.a) * (1.0 + 0.6 * max(s.r, max(s.g, s.b)));   // Helles zeichnet Lichtkreise
      sum += vec4(s.rgb, 1.0) * w;
    }
    gl_FragColor = vec4(sum.rgb / sum.a, c.a);
  }`;

const DOWN = /* glsl */`
  varying vec2 vUv; uniform sampler2D tSource; uniform vec2 uTexel; uniform float uThreshold;
  vec3 tap(float x, float y) { return clamp(texture2D(tSource, vUv + vec2(x, y) * uTexel).rgb, 0.0, 14.0); }
  void main() {
    vec3 c = tap(0.0, 0.0) * 0.25 + (tap(-1.0, -1.0) + tap(1.0, -1.0) + tap(-1.0, 1.0) + tap(1.0, 1.0)) * 0.125
      + (tap(-2.0, 0.0) + tap(2.0, 0.0) + tap(0.0, -2.0) + tap(0.0, 2.0)) * 0.0625;
    if (uThreshold > 0.0) {
      float l = max(c.r, max(c.g, c.b)), soft = clamp(l - uThreshold * 0.5, 0.0, uThreshold);
      c *= max(l - uThreshold, soft * soft / (2.0 * uThreshold)) / max(l, 1e-4);
    }
    gl_FragColor = vec4(c, 1.0);
  }`;

const UP = /* glsl */`
  varying vec2 vUv; uniform sampler2D tSource; uniform vec2 uTexel;
  vec3 tap(float x, float y) { return texture2D(tSource, vUv + vec2(x, y) * uTexel).rgb; }
  void main() {
    gl_FragColor = vec4((tap(-1.0, -1.0) + tap(1.0, -1.0) + tap(-1.0, 1.0) + tap(1.0, 1.0)
      + (tap(-1.0, 0.0) + tap(1.0, 0.0) + tap(0.0, -1.0) + tap(0.0, 1.0)) * 2.0 + tap(0.0, 0.0) * 4.0) / 16.0, 1.0);
  }`;

const FINAL = /* glsl */`
  varying vec2 vUv; uniform sampler2D tBloom, tLens; uniform float uTime, uFlash, uBloom, uSharpen; uniform vec2 uTexel, uLightTexel; uniform vec3 uTint; uniform vec4 uHaze; uniform float uFilm;   // uHaze: Ort im Bild, Größe, Stärke. uFilm: 1 = wie von einer echten Kamera aufgenommen, siehe film()
  ${DEPTH} ${COMPOSE}
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  vec3 fit(vec3 v) { return (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.4329510) + 0.238081); }
  vec3 aces(vec3 c) {
    const mat3 a = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
    const mat3 b = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
    return clamp(b * fit(a * c), 0.0, 1.0);
  }
  vec3 at(vec2 uv) { return clamp(texture2D(tScene, uv).rgb, 0.0, 14.0); }
  /** Belichtung wie auf einem Kamerasensor (AgX): Helles bleicht weich aus, statt bunt anzuschlagen */
  vec3 film(vec3 c) {
    c = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104) * c;
    c = clamp((log2(max(c, vec3(1e-9))) + 12.47393) / 16.5, 0.0, 1.0); vec3 q = c * c, r = q * q;
    c = 15.5 * r * q - 40.14 * r * c + 31.96 * r - 6.868 * q * c + 0.4298 * q + 0.1191 * c - 0.00232;
    c = pow(max(c, vec3(0.0)), vec3(1.38)); c = max(vec3(0.0), mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.28));
    return clamp(mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116) * c, 0.0, 1.0);
  }
  /** Licht und Verdeckung für einen Bildpunkt mit Entfernung z: nur aus den Nachbarn, die gleich weit weg sind. Passt keiner, zählt der ähnlichste */
  vec2 lightAt(vec2 uv, float z) {
    vec2 at = uv / uLightTexel - 0.5, f = fract(at); ivec2 o = ivec2(floor(at)), most = textureSize(tLight, 0) - 1; vec2 sum = vec2(0.0), near = vec2(0.0, 1.0); float total = 0.0, best = 1e9;
    for (int y = -1; y <= 2; y++) for (int x = -1; x <= 2; x++) {
      vec3 s = texelFetch(tLight, clamp(o + ivec2(x, y), ivec2(0), most), 0).rgb; float off = abs(s.b - z); vec2 q = vec2(x, y) - f;
      float w = max(0.0, 1.0 - off / (0.06 + z * 0.025)) * exp(-dot(q, q) * 0.9);
      sum += s.rg * w; total += w; if (off < best) { best = off; near = s.rg; }
    }
    return total > 0.02 ? sum / total : near;
  }
  void main() {
    vec2 uv = vUv, d = vUv - 0.5;
    if (uHaze.w > 0.0) {   // heißes Wasser über dem Ausbruch flimmert
      vec2 q = (vUv - uHaze.xy) / vec2(uHaze.z, uHaze.z * 1.9); q.y -= 0.35; float hot = uHaze.w * exp(-dot(q, q) * 1.6);
      uv += hot * uHaze.z * 0.030 * vec2(sin(q.y * 13.0 - uTime * 4.1 + sin(q.x * 7.0 + uTime * 1.3) * 1.4), 0.6 * cos(q.x * 11.0 - uTime * 2.6 + q.y * 6.0));
    }
    float r2 = dot(d, d), depth = depthAt(uv);
    vec2 shift = d * r2 * mix(0.0045, 0.0014, uFilm);   // Farbsaum der Linse. Auf der höchsten Stufe unter einem Bildpunkt, sonst bekommen dünne Seile grüne Kanten
    vec3 c = at(uv);
    if (uSharpen > 0.0) {
      vec3 blur = (at(uv + vec2(uTexel.x, 0.0)) + at(uv - vec2(uTexel.x, 0.0)) + at(uv + vec2(0.0, uTexel.y)) + at(uv - vec2(0.0, uTexel.y))) * 0.25;
      vec3 more = (c - blur) * uSharpen;
      c = max(vec3(0.0), c + clamp(more, -0.12 * (c + 0.02), 0.25 * (c + 0.02)));
    }
    c.r += at(uv + shift).r - at(uv).r;
    c.b += at(uv - shift).b - at(uv).b;
    c = max(c, vec3(0.0));
    // Halbe Auflösung kantenscharf hochrechnen
    vec2 light = vec2(0.0); float total = 1e-4;
    if (uFilm > 0.5) {   // An Umrissen wird das Licht beider Seiten gemischt wie die Farbe auch, sonst zeigen sich Treppen
      float a = depthAt(uv + vec2(uTexel.x, 0.0)), b = depthAt(uv - vec2(uTexel.x, 0.0)), e = depthAt(uv + vec2(0.0, uTexel.y)), g = depthAt(uv - vec2(0.0, uTexel.y));
      light = lightAt(uv, depth); total = 1.0;
      if (max(max(a, b), max(e, g)) - min(min(a, b), min(e, g)) > 0.10 + depth * 0.06) light = light * 0.34 + (lightAt(uv, a) + lightAt(uv, b) + lightAt(uv, e) + lightAt(uv, g)) * 0.165;
    } else for (int i = 0; i < 4; i++) {
      vec3 s = texture2D(tLight, uv + (vec2(i & 1, i >> 1) - 0.5) * uLightTexel).rgb;
      float w = 1e-3 + max(0.0, 1.0 - abs(s.b - depth) / (0.1 + depth * 0.03));
      light += s.rg * w; total += w;
    }
    c = apply(c, light / total);
    vec4 lens = texture2D(tLens, uv);
    c = mix(c, lens.rgb, smoothstep(0.08, 0.5, max(lens.a, blurAt(depth))) * step(1e-5, uFocus.y));
    c *= mix(uTint, vec3(1.0), smoothstep(0.30, 1.3, max(c.r, max(c.g, c.b))));   // Licht der Tageszeit. Was selbst leuchtet, bleibt hell
    if (uFilm > 0.5) {
      c = c + texture2D(tBloom, vUv).rgb * uBloom * 0.55; c *= 1.0 - smoothstep(0.10, 0.70, r2) * 0.42; c = film(c * 2.25); float l = dot(c, vec3(0.21, 0.72, 0.07));
      vec2 px = floor(gl_FragCoord.xy / 1.5); float t = floor(uTime * 24.0) * 7.31, n = hash(px + fract(t * 0.013) * 91.0) + hash(px * 1.37 + fract(t * 0.017) * 53.0) - 1.0;   // Rauschen des Sensors, in den dunklen Stellen stärker
      c += n * (0.022 - 0.014 * l); c = mix(c, vec3(0.85, 1.0, 1.0), uFlash); gl_FragColor = vec4(c, 1.0); return;
    }
    c += texture2D(tBloom, vUv).rgb * uBloom;
    c *= 1.0 - smoothstep(0.12, 0.66, r2) * 0.68;
    c = aces(c * 1.7);
    // Farbstimmung: kühle Tiefen, warme Lichter
    float l = dot(c, vec3(0.21, 0.72, 0.07));
    c = mix(vec3(l), c, 1.16);
    c += (vec3(-0.010, 0.004, 0.014) * (1.0 - l) + vec3(0.030, 0.012, -0.020) * l) * smoothstep(0.0, 0.15, l);
    c = max(c, 0.0);
    c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
    c = mix(c, vec3(0.85, 1.0, 1.0), uFlash);
    c += (hash(gl_FragCoord.xy + fract(uTime) * 100.0) - 0.5) / 95.0;
    gl_FragColor = vec4(c, 1.0);
  }`;

const LEVELS = 6;
const size = (t, w, h) => t.setSize(Math.max(1, Math.floor(w)), Math.max(1, Math.floor(h)));

export class Post {
  constructor(renderer) {
    this.renderer = renderer;
    renderer.toneMapping = T.NoToneMapping;       // macht FINAL
    renderer.outputColorSpace = T.LinearSRGBColorSpace;
    this.camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.shared = { tDepth: { value: null }, uUnproject: { value: new T.Matrix4() }, uWorld: { value: new T.Matrix4() },
      uClip: { value: new T.Vector2(0.5, 220) }, tScene: { value: null }, tLight: { value: null },
      uFocus: { value: new T.Vector4(1e3, 0, 0, 0) }, uShafts: { value: 1 }, uCrease: { value: 1 }, uBeam: { value: new T.Vector3(0.030, 0.165, 0.190) }, uTint: { value: new T.Vector3(1, 1, 1) }, uHaze: { value: new T.Vector4(0, 0, 0.1, 0) }, uFilm: { value: 0 }, uTime: uniforms.uTime, uSunDir: uniforms.uSunDir,
      tCaustic: uniforms.tCaustic };
    const material = (fragmentShader, values = {}, extra = {}) => new T.ShaderMaterial({ vertexShader: VERTEX, fragmentShader,
      uniforms: { ...this.shared, ...Object.fromEntries(Object.entries(values).map(([k, value]) => [k, { value }])) },
      depthTest: false, depthWrite: false, ...extra });
    this.caustic = material(CAUSTIC);
    // Je Grafikstufe ein eigener Lichtschacht-Shader: Ein Wechsel muss dann nichts neu übersetzen
    this.lighting = new Map();
    this.lightFor = (light, rich) => {
      const defines = { SAMPLES: light || 1, STEPS: rich ? 36 : light > 10 ? 20 : 12, ...(rich && { RICH: 1 }) }, key = JSON.stringify(defines);
      if (!this.lighting.has(key)) this.lighting.set(key, material(LIGHT, { uTexel: new T.Vector2(), uReach: 1, ...(rich && { tShade: null, uShadeAt: new T.Matrix4(), uShadeOn: 0 }) }, { defines }));
      return this.lighting.get(key);
    };
    this.blur = material(BLUR, { tSource: null, uStep: new T.Vector2() });
    this.compose = material(HALF);
    this.lens = material(LENS, { tSource: null, uTexel: new T.Vector2(), uSize: 8 });
    this.down = material(DOWN, { tSource: null, uTexel: new T.Vector2(), uThreshold: 0 });
    this.up = material(UP, { tSource: null, uTexel: new T.Vector2() }, { blending: T.AdditiveBlending, transparent: true });
    this.final = material(FINAL, { tBloom: null, tLens: null, uFlash: 0, uBloom: 0.5, uSharpen: 0.6,
      uTexel: new T.Vector2(), uLightTexel: new T.Vector2() });
    this.water = new T.WebGLRenderTarget(256, 256, { depthBuffer: false, generateMipmaps: true,
      wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, minFilter: T.LinearMipmapLinearFilter });
    this.water.texture.anisotropy = 4;
    uniforms.tCaustic.value = this.water.texture;
    const pixel = (...c) => Object.assign(new T.DataTexture(new Uint8Array(c), 1, 1), { needsUpdate: true });
    this.black = pixel(0, 0, 0, 0);
    this.lit = pixel(0, 255, 0, 255);   // kein Lichtschacht, keine Verdeckung
  }

  /** light: 0 aus, sonst Anzahl der Proben für Verdeckung; lens: Tiefenschärfe */
  configure({ samples, bloom, light, lens, sharpen, rich }) {
    this.dispose(); this.shared.uFilm.value = Number(Boolean(rich));
    const hdr = { type: T.HalfFloatType }, flat = { ...hdr, depthBuffer: false };
    this.target = new T.WebGLRenderTarget(4, 4, { ...hdr, samples, depthTexture: new T.DepthTexture(4, 4, T.UnsignedIntType) });
    const make = (n) => Array.from({ length: n }, () => new T.WebGLRenderTarget(4, 4, flat));
    this.lights = make(light ? 2 : 0);
    this.half = bloom || lens ? make(1)[0] : null;
    this.lensTarget = lens ? make(1)[0] : null;
    this.chain = make(bloom ? LEVELS : 0);
    this.light = this.lightFor(light, rich);
    this.final.uniforms.uSharpen.value = sharpen;
    if (this.w) this.setSize(this.w, this.h);
  }

  /** Alle Materialien, die render() mit diesen Einstellungen braucht */
  materials({ light, rich }) {
    return [this.caustic, this.lightFor(light, rich), this.blur, this.compose, this.lens, this.down, this.up, this.final];
  }

  /** Legt den Shader eines Materials an, siehe Scene.compile */
  prepare(material) {
    const before = this.quad.material;
    this.quad.material = material;
    try { return this.renderer.compile(this.quad, this.camera); } finally { this.quad.material = before; }
  }

  dispose() {
    this.target?.depthTexture.dispose();
    for (const t of [this.target, this.half, this.lensTarget, ...(this.lights ?? []), ...(this.chain ?? [])]) t?.dispose();
  }

  setSize(w, h) {
    this.w = w; this.h = h;
    size(this.target, w, h);
    for (const t of [this.half, this.lensTarget, ...this.lights]) if (t) size(t, w / 2, h / 2);
    this.chain.forEach((t, i) => size(t, w / 2 ** (i + 1), h / 2 ** (i + 1)));
  }

  /** Auf der höchsten Stufe werfen Dinge auch im Wasser Schatten: Schattenkarte der Sonne für die Lichtschächte */
  shade(sun) {
    const u = this.light?.uniforms; if (!u?.uShadeOn) return;
    const map = sun?.castShadow ? sun.shadow.map?.depthTexture : null; u.uShadeOn.value = Number(Boolean(map)); u.tShade.value = map ?? null; if (map) u.uShadeAt.value.copy(sun.shadow.matrix);
  }

  /** Scharf von near bis far, dahinter und davor weich. */
  focus(near, far, depth) {
    if (this.lensTarget) this.shared.uFocus.value.set(far, 1 / depth, near, 1.6 / depth);
    else this.shared.uFocus.value.set(1e3, 0, 0, 0);
  }

  pass(material, target) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quad, this.camera);
  }

  filter(material, source, target, dx = 1, dy = 1) {
    material.uniforms.tSource.value = source.texture;
    (material.uniforms.uTexel ?? material.uniforms.uStep).value.set(dx / source.width, dy / source.height);
    this.pass(material, target);
  }

  render(scene, camera) {
    const r = this.renderer, s = this.shared, f = this.final.uniforms, { width, height } = this.target;
    this.pass(this.caustic, this.water);
    r.setRenderTarget(this.target);
    r.render(scene, camera);
    s.tScene.value = this.target.texture;
    s.tDepth.value = this.target.depthTexture;
    s.uUnproject.value.copy(camera.projectionMatrixInverse);
    s.uWorld.value.copy(camera.matrixWorld);
    s.uClip.value.set(camera.near, camera.far);
    r.autoClear = false;
    if (this.lights.length) {
      const [a, b] = this.lights;
      this.light.uniforms.uTexel.value.set(1 / width, 1 / height);
      this.light.uniforms.uReach.value = camera.projectionMatrix.elements[5] / 2;
      this.pass(this.light, a);
      this.filter(this.blur, a, b, 1, 0);
      this.filter(this.blur, b, a, 0, 1);
      f.uLightTexel.value.set(1 / a.width, 1 / a.height);
    }
    s.tLight.value = this.lights[0]?.texture ?? this.lit;
    if (this.half) this.pass(this.compose, this.half);
    if (this.lensTarget) {
      this.lens.uniforms.uSize.value = this.half.height * 0.0125;
      this.filter(this.lens, this.half, this.lensTarget);
    }
    let source = this.half;
    this.chain.forEach((t, i) => {
      this.down.uniforms.uThreshold.value = i ? 0 : 0.8;
      this.filter(this.down, source, t);
      source = t;
    });
    for (let i = this.chain.length - 1; i > 0; i--) this.filter(this.up, this.chain[i], this.chain[i - 1]);
    r.autoClear = true;
    f.tBloom.value = this.chain[0]?.texture ?? this.black;
    f.tLens.value = this.lensTarget?.texture ?? this.black;
    f.uTexel.value.set(1 / width, 1 / height);
    this.pass(this.final, null);
  }
}
