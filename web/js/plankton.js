// Meeresleuchten, einer der seltenen großen Momente (siehe wonders.js). Es wird dunkel, erst gehen einzelne Lichter an, dann steht ein ganzer
// Himmel im Wasser. Wellen aus Licht laufen hindurch, und was sich bewegt, zieht eine leuchtende Spur. Alle Orte in den Maßen der Umgebung.
import * as T from '../vendor/three.js';
import { rich, uniforms } from './shaders.js';

export const PLANKTON_SECONDS = 96;
const clamp = T.MathUtils.clamp, smooth = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** [Sekunde, Ort x und z, Stärke]: Von hier läuft jede Welle los. Der Klang in audio.js schlägt zur selben Zeit an */
export const WAVES = [[16, -13, -9, 0.75], [23, 14, -6, 0.95], [30.5, -4, -17, 1.1], [39, 10, 9, 0.9], [47, -15, 3, 0.9], [55, 5, -15, 1.1], [63.5, -9, -12, 1.0], [71.5, 13, -3, 0.85]], RUN = 3.4;   // so viele Meter läuft sie in der Sekunde
const ROOM = [30, 8.5, 26], SMALL = 2300, DUST = 11000, CHAINS = 13, LINKS = 26, NEAR = 44, TRAIL = 3800, LIFE = 2.6;

const HEAD = /* glsl */`
  uniform float uTime, uScale, uFill, uPart, uRich; uniform vec4 uTide[4]; varying vec4 vLight; varying float vSoft;
  /** Wie hell das Wasser hier gerade aufleuchtet: vorn eine scharfe Kante, dahinter klingt es langsam ab */
  float tide(vec2 at) { float sum = 0.0; for (int i = 0; i < 4; i++) { float d = (distance(at, uTide[i].xy) - uTide[i].z) / uPart; sum += uTide[i].w * exp(d > 0.0 ? -d * d * 3.0 : -d * d * 0.16); } return sum; }
  vec3 tone(float k) { if (uRich > 0.5) return mix(vec3(0.02, 0.30, 1.15), vec3(0.06, 0.80, 1.20), k * k);   // echtes Meeresleuchten ist blau
    return k < 0.74 ? mix(vec3(0.06, 0.62, 1.25), vec3(0.10, 1.05, 1.10), k / 0.74) : k < 0.92 ? vec3(0.20, 1.20, 0.62) : vec3(0.55, 0.42, 1.45); }`;
const DOT = /* glsl */`
  varying vec4 vLight; varying float vSoft;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard;
    float sharp = 0.42 * pow(1.0 - d, 2.4) + 2.4 * smoothstep(0.30, 0.0, d), blurred = smoothstep(1.0, 0.86, d) * (0.62 + 0.38 * smoothstep(0.35, 0.95, d));   // unscharf wird ein Licht zur Scheibe mit hellem Rand
    gl_FragColor = vec4(vLight.rgb, vLight.a * mix(sharp, blurred, vSoft));
  }`;
// aKind: 0 schwebt einzeln, 1 gehört zu einer Kette, 2 treibt ganz nah und unscharf vorbei. aSeed: vier Zufallszahlen, x ist die Reihenfolge beim Angehen
const LIGHTS = /* glsl */`${HEAD}
  attribute vec4 aSeed; attribute vec2 aKind;
  void main() {
    float s = length(modelMatrix[0].xyz), order = 0.94 * pow(aSeed.x, 0.40), on = smoothstep(order, order + 0.06, uFill), size, glow; vec3 p = position;
    vSoft = 0.0;
    if (aKind.x > 1.5) {   // vor der Kamera: Ort im Blickfeld statt im Meer
      float deep = 1.1 + 1.9 * aSeed.y, x = fract(position.x + uTime * (0.006 + 0.010 * aSeed.z)), y = fract(position.y - uTime * 0.007 * (0.5 + aSeed.w));
      vec4 mv = vec4((x * 2.4 - 1.2) * deep / projectionMatrix[0][0], (y * 2.4 - 1.2) * deep / projectionMatrix[1][1], -deep, 1.0);
      float edge = smoothstep(0.0, 0.10, x) * smoothstep(1.0, 0.90, x) * smoothstep(0.0, 0.10, y) * smoothstep(1.0, 0.90, y);
      edge *= 0.35 + 0.65 * smoothstep(0.35, 0.9, length(vec2(x, y) * 2.4 - 1.2));   // mitten im Bild liegt das Feld
      vSoft = 1.0; vLight = vec4(tone(aSeed.w), (1.0 - 0.75 * uRich) * on * edge * (0.020 + 0.045 * aSeed.z) * (0.75 + 0.25 * sin(uTime * 0.5 + aSeed.y * 40.0)));
      gl_PointSize = (0.04 + 0.075 * aSeed.z * aSeed.z) * uScale / deep; gl_Position = projectionMatrix * mv; return;
    }
    float slow = uTime * (0.20 + 0.25 * aSeed.y);
    p.x = mod(p.x + uTime * (0.05 + 0.10 * aSeed.z) + ${(ROOM[0] / 2).toFixed(1)}, ${ROOM[0].toFixed(1)}) - ${(ROOM[0] / 2).toFixed(1)};
    p.y = mod(p.y - uTime * 0.05 * (0.4 + aSeed.w), ${ROOM[1].toFixed(1)}) - 0.3;
    float edge = smoothstep(${(ROOM[0] / 2).toFixed(1)}, ${(ROOM[0] / 2 - 2).toFixed(1)}, abs(p.x)) * smoothstep(${(ROOM[1] - 0.4).toFixed(1)}, ${(ROOM[1] - 1.8).toFixed(1)}, p.y) * smoothstep(-0.3, 0.2, p.y);
    if (aKind.x > 0.5) {   // Kette: windet sich langsam, ein Lichtpuls läuft an ihr entlang
      float k = aKind.y, a = aSeed.z * 6.283 + 0.25 * sin(uTime * 0.10 + aSeed.w * 9.0), bend = sin(uTime * 0.45 + k * 0.33 + aSeed.y * 30.0) * 0.20 * smoothstep(0.0, 9.0, k);
      p += vec3(cos(a), 0.0, sin(a)) * (k * 0.105) + vec3(-sin(a) * bend, 0.6 * sin(uTime * 0.31 + k * 0.21 + aSeed.w * 20.0) * 0.4, cos(a) * bend);
      glow = 0.40 + 1.3 * pow(0.5 + 0.5 * sin(k * 0.42 - uTime * 1.3 + aSeed.y * 20.0), 5.0); size = 0.14 * (1.0 - 0.018 * k);
    } else {
      p += vec3(sin(slow + aSeed.w * 50.0), 0.5 * sin(slow * 0.8 + aSeed.z * 40.0), cos(slow * 0.9 + aSeed.y * 80.0)) * 0.34;
      glow = 0.34 + 0.75 * pow(0.5 + 0.5 * sin(uTime * (0.45 + 0.5 * aSeed.z) + aSeed.w * 90.0), 2.0); size = 0.075 + 0.150 * pow(aSeed.w, 4.0);
      if (uRich > 0.5) { size *= 0.62; glow *= 0.25 + 1.6 * pow(aSeed.w, 3.0) * pow(0.5 + 0.5 * sin(uTime * (0.9 + 1.7 * aSeed.y) + aSeed.z * 60.0), 6.0); if (aKind.y > 0.5) { size *= 0.42; glow *= 1.3; } }   // sie blitzen einzeln auf und verlöschen wieder, dazwischen feiner leuchtender Staub
    }
    vec4 at = modelMatrix * vec4(p, 1.0); float wave = tide(at.xz);
    at.y += 0.10 * s * min(wave, 1.0);
    vec4 mv = viewMatrix * at; float far = -mv.z / s;
    vec2 desk = abs(p.xz); float over = (1.0 - smoothstep(3.0, 4.4, max(desk.x, desk.y))) * (1.0 - smoothstep(0.8, 3.0, p.y));   // über dem Feld zurückhaltend
    vLight = vec4(tone(fract(aSeed.w * 7.0 + aSeed.y)) * (1.0 + 0.9 * wave), on * edge * (glow + 1.1 * wave) * exp(-far * far * 0.0022) * (1.0 - 0.55 * over) * smoothstep(1.0, 3.0, far));
    gl_PointSize = max(2.4, size * (1.0 + 0.45 * min(wave, 1.4)) * s * uScale / -mv.z);
    gl_Position = projectionMatrix * mv;
  }`;
const WAKE = /* glsl */`${HEAD}
  attribute vec4 aBorn;   // Geburt, Größe, Kraft, Zufall
  void main() {
    float t = (uTime - aBorn.x) / ${LIFE.toFixed(1)}, s = length(modelMatrix[0].xyz); vSoft = 0.0;
    if (t < 0.0 || t > 1.0 || uFill <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vLight = vec4(0.0); return; }
    vec3 p = position; float r = aBorn.w * 6.283;
    p += (vec3(cos(r * 7.0), 0.6 * sin(r * 11.0), sin(r * 5.0)) * 0.16 + vec3(0.0, 0.05, 0.0)) * (1.0 - exp(-t * 3.0)) * (0.5 + aBorn.y * 6.0);
    vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0); float far = -mv.z / s;
    vLight = vec4(mix(vec3(0.16, 1.05, 1.50), vec3(0.04, 0.40, 1.15), t), aBorn.z * smoothstep(0.0, 0.05, t) * pow(1.0 - t, 1.7) * smoothstep(0.0, 0.3, uFill) * exp(-far * far * 0.0022));
    gl_PointSize = max(2.2, 1.8 * aBorn.y * (1.0 - 0.4 * t) * s * uScale / -mv.z);
    gl_Position = projectionMatrix * mv;
  }`;

export class Plankton {
  constructor(environment) {
    this.environment = environment;
    this.group = new T.Group(); this.group.visible = false;
    this.fill = { value: 0 }; this.next = 0; this.trails = new Map(); this.t = null;
    const shared = { uTime: uniforms.uTime, uTide: uniforms.uTide, uScale: environment.snowMaterial.uniforms.uScale, uFill: this.fill, uRich: uniforms.uRich, uPart: uniforms.uTidePart };
    const make = (vertexShader, attributes) => {
      const g = new T.BufferGeometry(); for (const [name, [array, size]] of Object.entries(attributes)) g.setAttribute(name, new T.BufferAttribute(array, size));
      const points = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: shared, vertexShader, fragmentShader: DOT }));
      points.frustumCulled = false; points.renderOrder = 4; this.group.add(points); return points;
    };
    const count = NEAR + CHAINS * LINKS + SMALL + DUST, position = new Float32Array(count * 3), seed = new Float32Array(count * 4), kind = new Float32Array(count * 2), dice = Math.random;
    for (let i = 0; i < count; i++) {
      const link = i - NEAR, chain = link >= 0 && link < CHAINS * LINKS;
      if (chain && link % LINKS) { position.copyWithin(i * 3, i * 3 - 3, i * 3); seed.copyWithin(i * 4, i * 4 - 4, i * 4); } else {   // alle Glieder einer Kette teilen sich Ort und Zufall
        const a = dice() * 6.283, r = 5.2 + 6.5 * dice();
        position.set(i < NEAR ? [dice(), dice(), 0] : chain ? [Math.cos(a) * r * 1.15, 1.2 + 4.2 * dice(), Math.sin(a) * r - 1.5] : [(dice() - 0.5) * ROOM[0], dice() * ROOM[1], (dice() - 0.5) * ROOM[2] - 3], i * 3);
        seed.set([i < NEAR ? 0.25 + 0.75 * dice() : chain ? 0.10 + 0.6 * dice() : dice(), dice(), dice(), dice()], i * 4);
      }
      kind.set([i < NEAR ? 2 : chain ? 1 : 0, chain ? link % LINKS : i >= count - DUST ? 1 : 0], i * 2);
    }
    this.lights = make(LIGHTS, { position: [position, 3], aSeed: [seed, 4], aKind: [kind, 2] });
    this.wake = make(WAKE, { position: [new Float32Array(TRAIL * 3), 3], aBorn: [new Float32Array(TRAIL * 4).fill(-99), 4] });
  }

  /** Ein Lichtpunkt, der aufglimmt, weil hier gerade etwas vorbeikommt */
  stir(x, y, z, size, power) {
    const { position, aBorn } = this.wake.geometry.attributes, i = this.next; this.next = (i + 1) % TRAIL;
    position.setXYZ(i, x, y, z); aBorn.setXYZW(i, uniforms.uTime.value, size, power, Math.random());
  }

  /** Legt entlang des Wegs seit dem letzten Bild Punkte aus. many: Punkte je Meter, wide: wie breit die Spur ist */
  trace(key, x, y, z, many, wide, size, power) {
    let was = this.trails.get(key);
    if (!was) { this.trails.set(key, was = [x, y, z, 0]); return; }
    const dx = x - was[0], dy = y - was[1], dz = z - was[2], far = Math.hypot(dx, dy, dz);
    if (far < 1.5) for (was[3] += far * many; was[3] >= 1; was[3]--) {
      const k = Math.random(), bright = Math.random() ** 3; this.stir(was[0] + dx * k + (Math.random() - 0.5) * wide, was[1] + dy * k + (Math.random() - 0.5) * wide, was[2] + dz * k + (Math.random() - 0.5) * wide, size * (0.6 + 1.1 * bright), power * (0.55 + 0.9 * bright));
    }
    was[0] = x; was[1] = y; was[2] = z;
  }

  /** t: Sekunden seit dem Beginn, null = gerade nicht. drones: [x, y, z] in den Maßen der Umgebung. bubbles: die Teilchen der Szene, dort sind die Blasen */
  update(t, scale, drones, bubbles) {
    const { environment: env } = this, tide = uniforms.uTide.value, here = t !== null;
    this.group.visible = here;
    if (!here) { if (this.t !== null) { this.t = null; uniforms.uBloom.value = 0; for (const w of tide) w.w = 0; this.trails.clear(); this.wake.geometry.attributes.aBorn.array.fill(-99); } return; }
    this.t = t;
    const fill = this.fill.value = smooth(t, 4, 23) * smooth(t, PLANKTON_SECONDS - 1, PLANKTON_SECONDS - 18);
    uniforms.uBloom.value = fill; uniforms.uTidePart.value = 1.7 * scale;
    this.lights.geometry.setDrawRange(0, NEAR + CHAINS * LINKS + Math.round(rich.on ? SMALL + DUST : SMALL * env.lush));   // schwache Rechner zeigen weniger, die Ketten bleiben
    tide.forEach((w, i) => { const [start, x, z, power] = WAVES.findLast(([at], n) => n % tide.length === i && (at <= t || n < tide.length)), age = t - start; w.set(x * scale, z * scale, Math.max(0, age) * RUN * scale, age > 0 ? power * smooth(age, 0, 1.6) * smooth(age, 11, 6.5) : 0); });
    drones.forEach(([x, y, z], i) => this.trace(`d${i}`, x, y, z, 34, 0.42, 0.055, 0.85));
    if (fill > 0.02) {
      const fish = env.fishMesh.instanceMatrix.array, all = env.fishCount, wide = 0.05;
      for (let i = 0; i < all; i++) if (fish[i * 16] || fish[i * 16 + 2]) this.trace(i, fish[i * 16 + 12], fish[i * 16 + 13], fish[i * 16 + 14], 10 * env.lush, wide, 0.046, 0.95);
      env.travellers.forEach((it, i) => { if (!it.whale) this.trace(`t${i}`, it.mesh.position.x, it.mesh.position.y, it.mesh.position.z, 46 * env.lush, it.size * 0.8, 0.060, 0.95); });
      const { data, position, count } = bubbles;
      for (let n = 0; n < 40; n++) { const i = Math.floor(Math.random() * count), k = i * 8; if (data[k + 3] > 0 && data[k + 6] > 1 && Math.random() < 0.5) this.stir(position.array[i * 3] / scale, position.array[i * 3 + 1] / scale, position.array[i * 3 + 2] / scale, 0.032, 0.6); }
    }
    const { position, aBorn } = this.wake.geometry.attributes; position.needsUpdate = aBorn.needsUpdate = true;
  }
}
