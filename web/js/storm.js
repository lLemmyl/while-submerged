// Der Anfang der Geschichte, über Wasser: eine Sturmnacht vor sechzig Jahren. Das U-Boot kämpft sich durch die See, eine
// riesige Welle schlägt es quer, der Bug hebt sich und es rutscht mit dem Heck voran hinab. Wie es weitergeht, zeigt prologue.js.
// Eine eigene kleine Welt wie horizon.js, die die Scene statt des Meeresgrunds zeichnet (siehe Scene.above).
import * as T from '../vendor/three.js';
import { random } from './models.js';
import { uniforms } from './shaders.js';

export const STORM = 11.2;   // Sekunden, bis sie untergegangen ist
const HIT = 5.5;             // da trifft die große Welle
const smooth = T.MathUtils.smoothstep, f = (n) => n.toFixed(5);

/** Blitze: Sekunde, Stärke, Richtung am Himmel (0 = geradeaus), sichtbare Zacke. Höchstens zwei kurz nacheinander, nie ein Flackern */
export const BOLTS = [[1.5, 0.75, -0.34, 1], [4.7, 0.5, 0.5, 0], [6.1, 1, 0.22, 1], [9.4, 0.8, -0.12, 1], [13.2, 0.8, 0, 0], [16.4, 0.6, 0, 0]];
/** Helligkeit des Blitzes: schnell da, ein Nachzucken, dann langsam weg */
export function bolt(t, calm = false) {
  let light = 0, last = BOLTS[0];
  for (const one of BOLTS) { const u = t - one[0]; if (u < 0) break; last = one; light = one[1] * (Math.exp(-u * 5.5) + 0.35 * Math.exp(-Math.max(0, u - 0.24) * 4.2) * smooth(u, 0.18, 0.26)) * smooth(u, -0.001, 0.04); }
  return [calm ? 0.35 : light, last[2], last[3], last[0]];
}

/** Fünf lange Wellen mit spitzen Kämmen: Richtung x, Richtung z, Länge, Höhe. Boot, Kamera und Wasser rechnen mit denselben Zahlen. */
const WAVES = [[0.42, 0.91, 27, 0.78], [-0.30, 0.95, 16, 0.46], [0.88, 0.47, 9.6, 0.22], [-0.80, 0.60, 6.1, 0.12], [0.15, 0.99, 3.9, 0.06]], PACE = 0.92;
const speed = (length) => Math.sqrt(9.81 * 2 * Math.PI / length) * PACE;
/** Die eine große Welle: rollt von hinten links heran. Abstand ihres Kamms vom Boot zur Zeit t */
const ROGUE = [0.55, 0.835], rogue = (t) => (HIT - t) * 7.4;
/** Am Boot bricht sie, danach läuft sie aus */
const breaker = (x, z, age) => 2.7 * Math.exp(-Math.max(0, age - HIT + 0.25) * 1.9) * Math.exp(-(((ROGUE[0] * x + ROGUE[1] * z + rogue(age)) / 4.3) ** 2));
export const swell = (x, z, t, age) => WAVES.reduce((sum, [a, b, length, size]) => sum + (2.2 * Math.exp(Math.sin((a * x + b * z) * 2 * Math.PI / length - t * speed(length)) - 1) - 1.03) * size, 0)
  + breaker(x, z, age);
const GLSL = `
  uniform float uSwell, uAge; uniform vec4 uBoat, uSink; uniform vec3 uBolt;
  /** x Höhe, yz Steigung, w wie nah am Kamm */
  vec4 waves(vec2 p) { vec4 w = vec4(0.0);
    ${WAVES.map(([a, b, length, size]) => `{ float q = dot(p, vec2(${f(a)}, ${f(b)})) * ${f(2 * Math.PI / length)} - uSwell * ${f(speed(length))}, e = exp(sin(q) - 1.0);
      w.x += (2.2 * e - 1.03) * ${f(size)}; w.yz += 2.2 * e * cos(q) * ${f(size * 2 * Math.PI / length)} * vec2(${f(a)}, ${f(b)}); w.w += e * e * ${f(size)}; }`).join('\n')}
    float g = (dot(p, vec2(${f(ROGUE[0])}, ${f(ROGUE[1])})) + (${f(HIT)} - uAge) * 7.4) / 4.3, h = 2.7 * exp(-max(0.0, uAge - ${f(HIT - 0.25)}) * 1.9) * exp(-g * g);
    w.x += h; w.yz += h * -2.0 * g / 4.3 * vec2(${f(ROGUE[0])}, ${f(ROGUE[1])}); w.w += h * 0.36;
    vec2 d = p - uSink.xy; float r = length(d);   // der Strudel, wo sie untergeht
    w.x -= uSink.z * 0.9 * exp(-r * r * 0.10); w.yz += uSink.z * 0.18 * d * exp(-r * r * 0.10);
    return w; }`;

// Himmel, Dunst und Spiegelung benutzen dieselbe Funktion: jagende Wolken, von innen erhellt, wenn es blitzt
const HEAVEN = /* glsl */`
  uniform sampler2D tSand;
  vec3 heaven(vec3 d, float detail) {
    float h = max(d.y, 0.0); vec2 p = d.xz / (h + 0.16), wind = vec2(uSwell * 0.016, uSwell * 0.007);
    float a = texture2D(tSand, p * 0.030 + wind).a, b = texture2D(tSand, p * 0.085 + wind * 1.9 + a * 0.12).a, k = texture2D(tSand, p * 0.23 + wind * 2.6 + b * 0.10).a;
    float body = mix(0.5, a * 0.52 + b * 0.32 + k * 0.16, detail), thick = smoothstep(0.30, 0.68, body);
    vec3 c = mix(vec3(0.030, 0.046, 0.058), vec3(0.0065, 0.010, 0.0150), smoothstep(0.0, 0.42, h));
    c *= mix(1.75, 0.50, thick);
    float side = atan(d.x, -d.z) - uBolt.y, near = exp(-side * side * 3.2);
    c += vec3(0.30, 0.40, 0.62) * uBolt.x * (0.10 + 0.90 * near) * mix(1.25, 0.28, thick) * (0.35 + 0.65 * smoothstep(0.75, 0.05, h));
    return c;
  }`;

const SEA_VERTEX = /* glsl */`
  varying vec3 vPoint; ${GLSL}
  void main() {
    vec3 p = position; float far = length(p.xz);
    p.y += waves(p.xz).x * (1.0 - smoothstep(90.0, 320.0, far));
    vPoint = p;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;
const SEA_FRAGMENT = /* glsl */`
  varying vec3 vPoint; uniform vec4 uLamps; ${GLSL} ${HEAVEN}
  vec3 ripples(vec2 p, float t) {   // kleine Wellen, vom Wind zu Graten gezogen. z: wie spitz es hier gerade ist
    vec2 sum = vec2(0.0), d = vec2(0.42, 0.91); float k = 1.9, a = 0.26, top = 0.0;
    for (int i = 0; i < 9; i++) {
      float q = dot(p, d) * k - t * sqrt(9.81 * k) * 0.85, e = exp(sin(q) - 1.0);
      vec2 s = d * cos(q) * e * a; sum += s; top += e * e * a; p += s * 2.6 / k;
      d = mat2(-0.55, 0.835, -0.835, -0.55) * d; k *= 1.43; a *= 0.86;
    }
    return vec3(sum, top);
  }
  void main() {
    vec3 eye = cameraPosition - vPoint, view = normalize(eye); float away = length(eye), calm = 1.0 / (1.0 + away * 0.028);
    vec4 w = waves(vPoint.xz); vec3 small = ripples(vPoint.xz, uSwell);
    // Regen: überall kleine Ringe, nah an der Kamera einzeln zu sehen
    vec2 cell = vPoint.xz * 2.6, id = floor(cell), h2 = fract(sin(vec2(dot(id, vec2(127.1, 311.7)), dot(id, vec2(269.5, 183.3)))) * 43758.5453);
    float beat = fract(uSwell * 1.7 + h2.x), ring = length(fract(cell) - 0.25 - 0.5 * h2) - beat * 0.42; vec2 toward = normalize(fract(cell) - 0.25 - 0.5 * h2 + 1e-3);
    vec2 drop = toward * cos(ring * 42.0) * exp(-ring * ring * 420.0) * (1.0 - beat) * 0.9 * smoothstep(17.0, 6.0, away);
    vec2 slope = w.yz * mix(0.45, 1.0, calm) + small.xy * calm + drop;
    vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y)), mirror = reflect(-view, n); mirror.y = abs(mirror.y) + 0.02;
    float fresnel = 0.02 + 0.98 * pow(clamp(1.0 - dot(n, view), 0.0, 1.0), 5.0), crest = smoothstep(0.1, 1.6, w.x);
    vec3 sky = heaven(normalize(mirror), 0.6), deep = mix(vec3(0.0018, 0.0080, 0.0115), vec3(0.006, 0.040, 0.046), crest) * (1.0 + 3.2 * uBolt.x);
    vec3 c = mix(deep, sky, min(fresnel, 0.82));
    vec3 light = normalize(vec3(sin(uBolt.y), 0.30, -cos(uBolt.y))); c += vec3(0.70, 0.86, 1.15) * uBolt.x * pow(max(dot(mirror, light), 0.0), 26.0) * 0.9;
    // Schaum: Kämme brechen, der Wind zieht lange Fäden, und am Rumpf kocht es
    vec2 streak = vec2(dot(vPoint.xz, vec2(0.835, -0.55)), dot(vPoint.xz, vec2(0.55, 0.835)));
    float t1 = texture2D(tSand, vPoint.xz * 0.16 + slope * 0.06 - uSwell * 0.02).a, t2 = texture2D(tSand, mat2(0.80, 0.60, -0.60, 0.80) * vPoint.xz * 0.57 + slope * 0.10 + t1 * 0.07 + uSwell * 0.013).a, t3 = texture2D(tSand, mat2(0.36, 0.93, -0.93, 0.36) * vPoint.xz * 1.9 + t2 * 0.05).a, lace = t1 * 0.40 + t2 * 0.36 + t3 * 0.24, thread = texture2D(tSand, streak * vec2(0.42, 0.045) + 0.2).a;
    float breaking = smoothstep(0.80, 1.45, w.w + (small.z - 0.32) * 0.55 + (t1 - 0.5) * 0.7), wind = smoothstep(0.60, 0.84, thread) * 0.36 * smoothstep(60.0, 14.0, away);
    vec2 q = vPoint.xz - uBoat.xy; q = vec2(dot(q, uBoat.zw), dot(q, vec2(-uBoat.w, uBoat.z))); float hull = length(vec2(max(abs(q.x) - 2.4, 0.0), q.y)) - 0.7 + (t1 - 0.5) * 1.4;
    float boil = uLamps.w * smoothstep(3.6, 0.0, hull), sunk = uSink.w * smoothstep(5.2, 0.5, length(vPoint.xz - uSink.xy) + (t1 - 0.5) * 3.0);
    float cover = clamp(max(max(breaking, wind), max(boil * 0.85, sunk)), 0.0, 1.0), least = mix(0.80, 0.27, cover), foam = smoothstep(least, least + 0.22, lace) * smoothstep(0.0, 0.10, cover);
    vec3 froth = (vec3(0.050, 0.068, 0.082) + vec3(0.34, 0.45, 0.66) * uBolt.x) * (0.45 + 0.8 * t3 + 0.3 * t2) * (0.7 + 0.5 * max(0.0, n.y));
    // Die Lampen des Boots liegen warm auf dem Wasser und leuchten noch, wenn es schon darunter ist
    vec3 to = vec3(uBoat.x, uLamps.x, uBoat.y) - vPoint; float reach = dot(to, to); vec3 warm = vec3(1.0, 0.62, 0.26) * uLamps.y;
    froth += warm * 0.55 / (1.0 + reach * 0.16) * max(0.0, 0.35 + 0.65 * dot(n, normalize(to)));
    c += warm * pow(max(dot(mirror, normalize(to)), 0.0), 20.0) * 0.9 / (1.0 + reach * 0.03) + warm * uLamps.z * vec3(0.35, 0.85, 1.0) * exp(-dot(q, q) * 0.10) * 0.55 * (0.7 + 0.6 * t2);
    c = mix(c, froth, foam * 0.88 * mix(1.0, 0.30, smoothstep(18.0, 80.0, away)));
    vec3 far = heaven(normalize(vec3(-view.x, 0.010, -view.z)), 0.0); c = mix(c, far, smoothstep(24.0, 190.0, away) * 0.94);   // Regen und Gischt schlucken die Ferne
    gl_FragColor = vec4(c, 1.0);
  }`;

const DOME_FRAGMENT = /* glsl */`
  varying vec3 vDir; ${GLSL} ${HEAVEN}
  float edge(float y, float seed) { float x = 0.0, a = 0.10, k = 5.0; for (int i = 0; i < 6; i++) { x += a * (texture2D(tSand, vec2(y * k * 0.11 + seed, seed * 3.7)).a - 0.5); a *= 0.62; k *= 2.1; } return x; }
  void main() {
    vec3 d = normalize(vDir), c = heaven(d, 1.0);
    if (uBolt.z > 0.01 && d.y > -0.02 && d.y < 0.55) {   // die Zacke mit zwei Ästen, unten dicker und heller
      float side = atan(d.x, -d.z) - uBolt.y, y = d.y, seed = floor(uBolt.y * 97.0) * 0.137, x = edge(y, seed) - edge(0.0, seed) * 0.0, near = abs(side - x), line = smoothstep(0.0030, 0.0006, near) + 0.42 * exp(-near * 95.0) + 0.10 * exp(-near * 22.0);
      for (int i = 0; i < 2; i++) { float at = i == 0 ? 0.20 : 0.31, run = at - y, way = edge(at, seed) + (i == 0 ? 1.0 : -1.0) * run * 0.62 + edge(y * 1.7, seed + float(i) + 0.5) * smoothstep(0.0, 0.05, run); line += step(0.0, run) * smoothstep(0.17, 0.02, run) * (smoothstep(0.0022, 0.0005, abs(side - way)) * 0.8 + 0.2 * exp(-abs(side - way) * 110.0)); }
      c += vec3(1.5, 1.9, 2.7) * line * uBolt.z * smoothstep(0.55, 0.36, y);
    }
    gl_FragColor = vec4(c, 1.0);
  }`;

/** Regen: lange dünne Streifen rund um die Kamera. Den Fall rechnet die Grafikkarte */
const RAIN_VERTEX = /* glsl */`
  attribute vec4 aSeed; uniform float uSwell, uAspect; varying float vShade;
  void main() {
    vec3 box = vec3(26.0, 15.0, 26.0), fall = vec3(3.6, -17.0 - aSeed.w * 6.0, 2.2), p = mod(aSeed.xyz * box + fall * uSwell - cameraPosition, box) - box * 0.5 + cameraPosition;
    vec4 a = viewMatrix * vec4(p, 1.0), b = viewMatrix * vec4(p - fall * 0.030, 1.0); vec4 pa = projectionMatrix * a, pb = projectionMatrix * b;
    vec2 way = normalize((pb.xy / pb.w - pa.xy / pa.w) * vec2(uAspect, 1.0) + 1e-5), wide = vec2(-way.y / uAspect, way.x) * position.x * 0.0011 * (1.0 + 5.0 / max(-a.z, 1.0));
    gl_Position = position.y > 0.5 ? pb : pa; gl_Position.xy += wide * gl_Position.w;
    vShade = (0.25 + 0.75 * aSeed.w) * smoothstep(1.2, 3.5, -a.z) * smoothstep(16.0, 7.0, -a.z) * (1.0 - position.y * 0.8);
    if (a.z > -1.0 || b.z > -1.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }`;
function rain() {
  const next = random(41), g = new T.InstancedBufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
  g.setAttribute('aSeed', new T.InstancedBufferAttribute(Float32Array.from({ length: 4200 * 4 }, next), 4)); g.instanceCount = 4200;
  return g;
}

/** Gischt, die der Wind von den Kämmen reißt, und der Aufschlag der großen Welle am Rumpf. z in aBorn: 0 fliegende Tropfen, 1 Dunst */
function spray() {
  const next = random(63), either = () => next() * 2 - 1, from = [], push = [], born = [];
  const add = (at, v, time, life, size, mist) => { from.push(...at); push.push(...v); born.push(time, life, size, mist); };
  for (let i = 0; i < 5200; i++) {   // die Welle bricht über das Boot
    const mist = i % 14 === 0, t = HIT - 0.55 + next() ** 1.4 * 1.1, x = -3 + next() * 6;
    add([x * 0.93, 0.7 + next() * 1.1, x * 0.36 - 0.6 + either() * 0.6], [1.6 + next() * 3.4, mist ? 1.2 + next() * 2 : 1.6 + next() ** 1.6 * 6.4, 2.0 + next() * 4.2], t, mist ? 2 + next() : 1.5 + next(), mist ? 0.7 + next() * 1.1 : 0.010 + next() ** 4 * 0.055, Number(mist));
  }
  for (let i = 0; i < 1500; i++) {   // Luft, die aus ihr herausschießt, wenn sie sinkt
    const mist = i % 9 === 0, a = next() * 6.283, r = next() * 1.3;
    add([Math.cos(a) * r - 0.6, 0, Math.sin(a) * r], [Math.cos(a) * 0.8 + 0.6, 1.0 + next() ** 1.5 * 4.2, Math.sin(a) * 0.8 + 0.4], 7.4 + next() * 2.8, mist ? 1.8 : 1.3, mist ? 0.5 + next() * 0.7 : 0.010 + next() ** 4 * 0.045, Number(mist));
  }
  const g = new T.BufferGeometry();
  return g.setAttribute('position', new T.Float32BufferAttribute(from, 3)).setAttribute('aPush', new T.Float32BufferAttribute(push, 3)).setAttribute('aBorn', new T.Float32BufferAttribute(born, 4));
}
const SPRAY_VERTEX = /* glsl */`
  attribute vec3 aPush; attribute vec4 aBorn; uniform float uAge, uScale; varying vec3 vLook;
  void main() {
    float t = uAge - aBorn.x, part = t / aBorn.y, slow = mix(0.6, 1.4, aBorn.w);
    vec3 p = position + aPush * (1.0 - exp(-slow * t)) / slow + vec3(1.9, 0.0, 1.2) * t * mix(0.4, 1.0, aBorn.w) - vec3(0.0, mix(4.6, 0.35, aBorn.w) * t * t, 0.0);
    bool gone = t < 0.0 || part > 1.0; vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vLook = vec3(aBorn.w, mix(0.75 * (1.0 - part * part), 0.16 * smoothstep(0.0, 0.2, part) * (1.0 - part), aBorn.w), fract(aBorn.x * 91.7));
    gl_PointSize = gone ? 0.0 : max(mix(1.3, 0.0, aBorn.w), aBorn.z * (1.0 + aBorn.w * t * 1.3) * uScale / -mv.z);
    gl_Position = gone ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
  }`;
const SPRAY_FRAGMENT = /* glsl */`
  varying vec3 vLook; uniform vec3 uBolt; uniform sampler2D tSand;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0; float d = length(p); if (d > 1.0) discard;
    float n = vLook.x > 0.5 ? texture2D(tSand, p * 0.21 + vLook.z * 7.0).a : 0.6;
    gl_FragColor = vec4((vec3(0.075, 0.105, 0.130) + vec3(0.60, 0.80, 1.15) * uBolt.x) * (0.6 + 0.9 * n), vLook.y * (vLook.x > 0.5 ? pow(1.0 - d, 1.3) * smoothstep(0.25, 0.65, n) * 1.6 : smoothstep(1.0, 0.4, d)));
  }`;

const HEADING = -0.36, along = [Math.cos(HEADING), -Math.sin(HEADING)];   // zum Bug hin, als x und z

export class Storm {
  constructor(renderer) {
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(36, 1, 0.3, 1200);
    this.still = 4.1;   // so sieht es bei „Weniger Bewegung“ aus
    const shared = this.shared = { tSand: uniforms.tSand, uSwell: { value: 0 }, uAge: { value: 0 }, uScale: this.scale = { value: 800 }, uAspect: { value: 1.6 }, uBolt: { value: new T.Vector3() },
      uBoat: { value: new T.Vector4(0, 0, along[0], along[1]) }, uSink: { value: new T.Vector4() }, uLamps: { value: new T.Vector4(0.5, 1, 0, 1) } };
    const dome = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: shared, fragmentShader: DOME_FRAGMENT,
      vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }' });
    this.sky = new T.Mesh(new T.SphereGeometry(900, 48, 32), dome);
    this.sky.renderOrder = 2;
    const room = new T.Scene(), pmrem = new T.PMREMGenerator(renderer);
    room.add(new T.Mesh(new T.SphereGeometry(10, 48, 32), dome));
    this.scene.environment = pmrem.fromScene(room, 0.02).texture;
    this.scene.environmentIntensity = 2.2;
    pmrem.dispose();
    this.flash = new T.DirectionalLight('#b9d2ff', 0);
    const rim = new T.DirectionalLight('#86a9c8', 0.85), front = new T.DirectionalLight('#5d7f9c', 0.42);   // ein Rest Mondlicht hinter den Wolken
    rim.position.set(-5, 5, -9); front.position.set(6, 5, 9);
    this.scene.add(this.sky, this.flash, rim, front, new T.HemisphereLight('#5b7890', '#0b1a20', 0.55));

    const n = 190, g = new T.PlaneGeometry(2, 2, n, n).rotateX(-Math.PI / 2), p = g.attributes.position;
    const spread = (v) => Math.sign(v) * (Math.abs(v) * 34 + Math.abs(v) ** 5 * 800);
    for (let i = 0; i < p.count; i++) p.setXYZ(i, spread(p.getX(i)), 0, spread(p.getZ(i)));
    const sea = new T.Mesh(g, new T.ShaderMaterial({ uniforms: shared, vertexShader: SEA_VERTEX, fragmentShader: SEA_FRAGMENT }));
    const drops = new T.Points(spray(), new T.ShaderMaterial({ uniforms: shared, vertexShader: SPRAY_VERTEX, fragmentShader: SPRAY_FRAGMENT, transparent: true, depthWrite: false }));
    const streaks = new T.Mesh(rain(), new T.ShaderMaterial({ uniforms: shared, vertexShader: RAIN_VERTEX, transparent: true, depthWrite: false, depthTest: true, side: T.DoubleSide, blending: T.AdditiveBlending,
      fragmentShader: 'varying float vShade; uniform vec3 uBolt; void main() { gl_FragColor = vec4((vec3(0.085, 0.115, 0.145) + vec3(0.45, 0.62, 0.90) * uBolt.x) * vShade, 1.0); }' }));
    sea.frustumCulled = drops.frustumCulled = streaks.frustumCulled = false;
    drops.renderOrder = 5; streaks.renderOrder = 6;
    this.boat = new T.Group(); this.boat.rotation.order = 'YXZ';
    this.lamp = new T.PointLight('#ffb35c', 5, 7, 1.6);
    this.scene.add(sea, this.boat, drops, streaks);
  }

  /** Das Boot, wie es damals war, siehe twin() in meridian.js */
  moor(meridian) {
    this.boat.clear();
    this.boat.add(meridian.twin(), this.lamp);
    this.lamp.position.set(0.7, 1.1, 1.3);
    this.propeller = this.boat.getObjectByName('propeller');
  }

  /** Gibt den Speicher der Grafikkarte wieder frei. Das Boot gehört der Meridian und bleibt */
  done() {
    this.boat.removeFromParent();
    this.scene.environment.dispose();
    this.scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  }

  update(time, age, aspect) {
    const { shared, boat } = this, [light, side, seen] = bolt(age, age === this.still);
    shared.uSwell.value = time; shared.uAge.value = age; shared.uAspect.value = aspect;
    shared.uBolt.value.set(light, side, seen * light);
    this.flash.intensity = light * 5.5; this.flash.position.set(Math.sin(side) * 9, 5, -Math.cos(side) * 7 + 5);
    // Erst tanzt sie auf den Wellen, dann wirft die große Welle sie auf die Seite, der Bug steigt, und sie rutscht rückwärts hinab
    const tip = (reach, a, b) => (swell(a * reach, b * reach, time, age) - swell(-a * reach, -b * reach, time, age)) / reach / 2, down = smooth(age, 6.8, STORM - 0.4), slide = Math.max(0, age - 7.0);
    const ride = 1 - smooth(age, 6.9, 8.4), roll = 0.95 * Math.exp(-(((age - HIT - 0.55) / 0.75) ** 2)) + 0.42 * Math.exp(-Math.max(0, age - HIT - 0.6) * 0.8) * Math.sin(Math.max(0, age - HIT - 0.6) * 2.3) + 0.22 * smooth(age, 7, 9);
    const back = -0.55 * slide - 0.10 * slide * slide, height = (swell(0, 0, time, age) - 0.62 * breaker(0, 0, age)) * (0.35 + 0.65 * ride) + 0.22 - 0.30 * smooth(age, HIT, 7.2) - 0.30 * slide - 0.33 * slide * slide;
    boat.position.set(along[0] * back * 0.6, height, along[1] * back * 0.6);
    boat.rotation.set(Math.atan(tip(1.4, -along[1], along[0])) * 0.8 * ride + roll + Math.sin(time * 1.3) * 0.07 * ride, HEADING, Math.atan(tip(2.4, along[0], along[1])) * 0.85 * ride + 0.72 * smooth(age, 6.6, 9.2));
    if (this.propeller) this.propeller.rotation.x = -time * 7 * (1 - smooth(age, HIT, 8)) - time;
    const blink = age > 8.3 ? 0.55 + 0.45 * Math.sign(Math.sin(age * 9) + Math.sin(age * 5.3) + 0.9) : 1, under = smooth(-height, 0.4, 1.8);   // die Lampen beginnen zu flackern
    this.lamp.intensity = 5 * blink * (1 - 0.7 * under);
    shared.uBoat.value.set(boat.position.x, boat.position.z, along[0], along[1]);
    shared.uLamps.value.set(height + 0.4, 0.9 * blink * (1 - under), blink * under * (1 - smooth(-height, 3, 7.5)), 1 - 0.8 * down);
    shared.uSink.value.set(boat.position.x * 0.8, boat.position.z * 0.8, smooth(age, 7.6, 9.4) * (1 - 0.6 * smooth(age, 10, 12)), smooth(age, 7.0, 8.6));
    // Der Blick schwankt mit, wie von einem anderen Boot aus, und bleibt über den Kämmen
    const t = smooth(age, 0, STORM), far = Math.max(1, 1.5 / aspect), c = this.camera, sway = Math.exp(-Math.max(0, age - HIT) * 1.4) * Number(age > HIT) * 0.10;
    const x = 4.6 - t * 3.4, z = (13.8 - t * 2.2) * far, floor = swell(x, z, time, age);
    this.eye = this.eye === undefined || age < 0.1 ? floor : this.eye + (floor - this.eye) * 0.055;
    c.aspect = aspect;
    c.position.set(x + Math.sin(age * 31) * sway, Math.max(1.9 + this.eye * 0.62, floor + 0.85) + Math.sin(age * 37 + 1) * sway, z);
    c.up.set(Math.sin(time * 0.55) * 0.045, 1, 0);
    c.lookAt(boat.position.x * 0.5 + 0.2, 0.75 + 0.25 * swell(0, 0, time, age) * ride - 0.35 * down, 0);
    c.updateProjectionMatrix();
    this.sky.position.copy(c.position);
  }
}
