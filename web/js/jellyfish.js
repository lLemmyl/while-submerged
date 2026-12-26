// Quallen: vier Arten mit durchsichtiger Glocke, sichtbarem Inneren, gerüschten Armen und feinen Fäden. Sie schwimmen durch Zusammenziehen:
// ein Stoß, dann gleiten und langsam sinken. Arme und Fäden folgen mit Verzögerung, je länger, desto später.
import * as T from '../vendor/three.js';
import { random } from './models.js';
import { seaMaterial } from './shaders.js';

const TAU = Math.PI * 2, smooth = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Höhe innerhalb eines Schlags: schnell hinauf, langsam zurück. Der Shader rechnet mit derselben Formel, siehe lift() unten */
const lift = (c) => { c -= Math.floor(c); return smooth(c, 0.05, 0.48) - c; };

/** Die Arten. high: Höhe der Glocke, lobes: Lappen am Rand, threads: [Anzahl, Länge, Dicke], arms: [Anzahl, Länge, Breite], rate: Schläge je Sekunde,
    skin/mark/inner/thread: Farben, pattern: Zeichnung der Glocke, deep: wie stark sie in der Tiefe leuchtet */
const KINDS = {
  moon: { high: 0.20, lobes: 8, threads: [72, 0.26, 0.0032], arms: [4, 0.42, 0.055], rate: 0.42, skin: '#a9d4ec', mark: '#e6f4ff', inner: '#e58ab8', thread: '#cfe8f6', pattern: 0, deep: 0.5 },
  compass: { high: 0.33, lobes: 32, threads: [24, 2.1, 0.0052], arms: [4, 1.75, 0.085], rate: 0.55, skin: '#e8b27a', mark: '#8a3517', inner: '#d9793e', thread: '#b5522a', pattern: 1, deep: 0.6 },
  stinger: { high: 0.36, lobes: 16, threads: [8, 1.7, 0.0060], arms: [4, 0.95, 0.075], rate: 0.75, skin: '#c58be0', mark: '#f3b2dc', inner: '#d2498f', thread: '#a45bc4', pattern: 2, deep: 1.1 },
  crystal: { high: 0.27, lobes: 1, threads: [52, 0.95, 0.0030], arms: [0, 0, 0], rate: 0.62, skin: '#8fe0e6', mark: '#d8fff8', inner: '#8fd6d8', thread: '#9be8e2', pattern: 3, deep: 1.6 },
};

/** Alle Teile in einer Form. aPart: [Teil, wie weit außen oder unten 0 bis 1, Winkel, quer 0 bis 1]. Teile: 0 Fäden, 1 Arme, 2 Inneres, 3 Glocke */
function shape({ high, lobes, threads: [threads, reach, thin], arms: [arms, long, wide] }) {
  const position = [], normal = [], part = [], index = [], rnd = random(17);
  const grid = (rows, cols, at) => {
    const start = position.length / 3;
    for (let i = 0; i <= rows; i++) for (let k = 0; k <= cols; k++) { const [p, tag] = at(i / rows, k / cols); position.push(...p); part.push(...tag); normal.push(0, 1, 0); }
    for (let i = 0; i < rows; i++) for (let k = 0; k < cols; k++) { const a = start + i * (cols + 1) + k, b = a + cols + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
  };
  // Umriss der Glocke: oben rund, zum Rand hin steiler, der Rand zieht sich ein wenig nach innen
  const dome = (t) => { const a = t * 1.72; return [0.5 * Math.sin(Math.min(a, 1.5708)) - 0.045 * smooth(t, 0.9, 1), high * Math.cos(a) - 0.02 * smooth(t, 0.85, 1)]; };
  // Fäden hängen am Rand
  for (let i = 0; i < threads; i++) {
    const a = (i + 0.5) / threads * TAU, l = reach * (0.72 + 0.5 * rnd()), [r, y] = dome(0.985), turn = rnd() * TAU, w = thin * (0.8 + 0.4 * rnd());
    for (const flat of [0, Math.PI / 2]) grid(Math.ceil(8 + l * 13), 1, (t, u) => { const side = (u - 0.5) * 2 * w * (1 - 0.75 * t), b = turn + flat + t * 2; return [[Math.cos(a) * r + Math.cos(b) * side, y - t * l, Math.sin(a) * r + Math.sin(b) * side], [0, t, a, l]]; });
  }
  // Arme: gerüschte Bänder rund um den Mund, die Ränder sind viel länger als die Mitte und werfen deshalb Falten
  for (let i = 0; i < arms; i++) {
    const a = (i + 0.5) / arms * TAU, l = long * (0.85 + 0.3 * rnd()), seed = rnd() * TAU;
    grid(Math.ceil(30 + l * 85), 8, (t, u) => {
      const q = (u - 0.5) * 2, w = wide * (0.55 + 0.75 * smooth(t, 0, 0.12)) * (1 - 0.86 * smooth(t, 0.18, 1)) * (0.82 + 0.18 * Math.sin(t * l * 15 + i * 2) * Math.sin(t * l * 7.3 + i)), b = a + seed + t * l * 2.6, s = t * l, frill = (0.55 * Math.sin(s * 61 + seed + q * 2.6) + 0.35 * Math.sin(s * 97 - seed * 2 - q * 3.1) + 0.30 * Math.sin(s * 23 + seed * 3 + q)) * w * 0.75 * Math.abs(q) ** 1.6, r = 0.055 + 0.045 * smooth(t, 0, 0.3);
      return [[Math.cos(a) * r + Math.cos(b) * q * w - Math.sin(b) * frill, high * 0.40 - t * l, Math.sin(a) * r + Math.sin(b) * q * w + Math.cos(b) * frill], [1, t, a, Math.abs(q)]];
    });
  }
  // Inneres: vier Hufeisen (Keimdrüsen) und der Magen
  if (lobes > 1) for (let i = 0; i < 4; i++) {
    const a = i / 4 * TAU + 0.4;
    grid(18, 7, (t, u) => { const b = (t - 0.5) * 4.6, r = 0.072, o = u * TAU, tube = 0.019 * Math.sin(Math.PI / 2 * Math.min(1, Math.min(t, 1 - t) * 6 + 0.05)), x = 0.150 + Math.cos(b) * r, z = Math.sin(b) * r * 1.05, out = Math.cos(o) * tube; return [[Math.cos(a) * (x + Math.cos(b) * out) - Math.sin(a) * (z + Math.sin(b) * out), high * 0.58 + Math.sin(o) * tube, Math.sin(a) * (x + Math.cos(b) * out) + Math.cos(a) * (z + Math.sin(b) * out)], [2, t, a, u]]; });
  }
  grid(10, 20, (t, u) => { const a = u * TAU, r = 0.115 * Math.sin(t * Math.PI) * (0.75 + 0.25 * Math.cos(a * 4)) + 0.02; return [[Math.cos(a) * r, high * (0.70 - 0.36 * t), Math.sin(a) * r], [2, t, a, 0.5]]; });
  // Glocke: innen und außen, dazwischen ein klein wenig Gallerte
  for (const inner of [1, 0]) grid(26, 96, (t, u) => {
    const a = u * TAU, [r, y] = dome(t), lap = lobes > 1 ? 0.35 / (lobes + 8) * smooth(t, 0.86, 1) * (Math.abs(Math.sin(a * lobes / 2)) ** 0.8 * -1 + 0.6) : 0, thick = inner * 0.05 * (1 - t) ** 0.8;
    return [[Math.cos(a) * r * (1 - thick), y * (1 - inner * 0.24 * (1 - t)) + lap, Math.sin(a) * r * (1 - thick)], [3 + inner * 0.25, t, a, u]];
  });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3)); g.setAttribute('aPart', new T.Float32BufferAttribute(part, 4)); g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

const MOVE = /* glsl */`
  attribute vec4 aPart; varying vec4 vPart; varying vec3 vShape; uniform float uSeed, uRate;
  float squeeze(float c) { c = fract(c); return smoothstep(0.0, 0.20, c) * (1.0 - smoothstep(0.22, 0.86, c)); }
  float lift(float c) { c = fract(c); return smoothstep(0.05, 0.48, c) - c; }`;
const BODY = /* glsl */`{
  float clock = uTime * uRate + uSeed, down = max(0.0, -transformed.y), t = aPart.y; vPart = aPart; vShape = transformed;
  if (aPart.x > 2.6) {   // Glocke: Der Rand zieht sich zuletzt und am stärksten zusammen
    float k = squeeze(clock - 0.05 * t), rim = pow(t, 1.6); vec3 was = transformed;
    transformed.xz *= 1.0 - 0.30 * k * rim; transformed.y += 0.045 * k * (1.0 - t) - 0.085 * k * rim;
    transformed.xz *= 1.0 + 0.012 * sin(aPart.z * 5.0 + uTime * 1.3) * rim;
    objectNormal = normalize(objectNormal + vec3(0.0, 0.55 * k * rim, 0.0));
  } else {
    // Was hängt, macht jede Bewegung später mit: Der Schlag läuft als Welle nach unten, und die Strömung wiegt alles
    float lag = down * 0.30, k = squeeze(clock - 0.06 - lag), hang = smoothstep(0.0, 0.5, down);
    transformed.xz *= 1.0 - (aPart.x < 0.5 ? 0.28 : 0.10) * k * exp(-down * 0.9);
    transformed.y += (aPart.x < 0.5 ? -0.085 * k * exp(-down * 3.0) : 0.0) + 0.22 * (lift(clock - lag) - lift(clock)) * smoothstep(0.0, 1.0, down * 2.0);
    float way = aPart.x < 0.5 ? aPart.z * 3.0 : aPart.z;
    transformed.x += hang * down * (0.10 * sin(uTime * 0.55 + uSeed * 9.0 - down * 1.7) + 0.045 * sin(uTime * 1.1 - down * 4.2 + way));
    transformed.z += hang * down * (0.10 * cos(uTime * 0.43 + uSeed * 7.0 - down * 1.4) + 0.045 * cos(uTime * 0.9 - down * 3.7 + way * 1.7));
  } }`;
const LOOK = /* glsl */`{
  float t = vPart.y, a = vPart.z, k = squeeze(uTime * uRate + uSeed), alpha, glow = 0.0; vec3 c; vec3 eye = normalize(vWorld - cameraPosition);
  float edge = 1.0 - abs(dot(nw, eye)); edge *= edge;
  if (vPart.x > 2.6) {
    float inner = step(3.1, vPart.x), skirt = smoothstep(0.90, 0.99, t); c = uSkin;
    alpha = 0.10 + 0.52 * edge + 0.16 * skirt;
    vec2 q = vec2(a * 4.0, t * 7.0);
    float grain = texture2D(tRock, vShape.xz * 1.7 + uSeed).b;
    if (uPattern < 0.5) {   // Ohrenqualle: feine verzweigte Kanäle
      float ray = pow(0.5 + 0.5 * cos(a * 32.0 + sin(t * 9.0) * 0.6), 9.0) * smoothstep(0.42, 0.75, t); c = mix(c, uMark, ray * 0.7); alpha += ray * 0.16;
    } else if (uPattern < 1.5) {   // Kompassqualle: sechzehn braune Winkel, dunkle Lappen
      float s = abs(fract(a / 6.28318 * 16.0) - 0.5) * 2.0, v = smoothstep(0.10, 0.0, abs(s - mix(0.02, 0.62, smoothstep(0.30, 0.95, t))) - 0.10 * smoothstep(0.2, 0.9, t)) * smoothstep(0.24, 0.36, t);
      float top = smoothstep(0.17, 0.13, t); v = max(max(v, top * 0.8), smoothstep(0.915, 0.935, t) * 0.85) * (0.7 + 0.5 * grain); c = mix(c, uMark, v); alpha += v * 0.42;
    } else if (uPattern < 2.5) {   // Leuchtqualle: kleine Warzen
      vec2 cell = vec2(a / 6.28318 * floor(8.0 + 34.0 * t), t * 15.0), id = floor(cell); cell.x += 0.5 * mod(id.y, 2.0); float wart = smoothstep(0.34, 0.12, length(fract(cell) - 0.5)) * smoothstep(0.06, 0.2, t) * (1.0 - skirt); c = mix(c, uMark, wart * 0.8); alpha += wart * 0.30 + 0.06; glow += wart * 0.5;
    } else {   // Kristallqualle: viele gerade Kanäle, der Rand leuchtet
      float ray = pow(0.5 + 0.5 * cos(a * 64.0), 7.0) * smoothstep(0.16, 0.30, t); c = mix(c, uMark, ray); alpha += ray * 0.20; glow += smoothstep(0.93, 1.0, t) * (0.6 + 0.4 * cos(a * 52.0)) * 2.2;
    }
    alpha *= mix(1.0, 0.45, inner);
  } else if (vPart.x > 1.6) { c = uInner * (0.8 + 0.4 * sin(vPart.w * 6.28318)); alpha = 0.62; glow = 0.25; }
  else if (vPart.x > 0.6) { float frill = smoothstep(0.35, 1.0, vPart.w); c = mix(uInner, uSkin * 1.25, frill); alpha = (0.42 + 0.30 * frill) * (1.0 - 0.75 * smoothstep(0.45, 1.0, t)); }
  else { c = uThread; alpha = 0.55 * (1.0 - smoothstep(0.35, 1.0, t)) * (0.75 + 0.45 * sin(t * vPart.w * 60.0)); glow = 0.15; }
  diffuseColor = vec4(c * 0.62, clamp(alpha, 0.0, 0.92) * uFade);
  // Licht fällt durch die Gallerte hindurch, in der Tiefe leuchten sie selbst ein wenig
  totalEmissiveRadiance += c * (0.10 + 0.20 * edge + 0.16 * max(0.0, nw.y)) * uDim + c * (0.35 + glow) * uDeep * (uGlow - 0.7) * (0.16 + 0.10 * k); }`;

/** Welche Qualle wo treibt: [x, Höhe, z, Art, Größe]. Nur eine ist wirklich groß, und die zieht hinten vorbei */
const PLACES = [[-7.2, 2.7, -5.4, 'stinger', 0.52], [6.3, 2.9, -7.4, 'compass', 0.60], [-7.6, 2.7, -1.2, 'crystal', 0.52], [3.4, 5.0, -15.4, 'compass', 1.05], [0.9, 2.15, -8.9, 'moon', 0.62], [7.8, 2.8, -2.2, 'crystal', 0.50]];

export function jellyfish() {
  const shapes = new Map();
  return PLACES.map(([x, y, z, kind, size], i) => {
    const look = KINDS[kind], g = new T.Group(), seed = { value: i * 0.37 }, fade = { value: 1 };
    if (!shapes.has(kind)) shapes.set(kind, shape(look));
    const material = seaMaterial(new T.MeshStandardMaterial({ transparent: true, roughness: 0.32, metalness: 0, envMapIntensity: 0.7, side: T.DoubleSide }), { relief: true, caustics: '0.5', vertexHead: MOVE, vertex: BODY, fragment: LOOK,
      fragmentHead: 'varying vec4 vPart; varying vec3 vShape; uniform vec3 uSkin, uMark, uInner, uThread; uniform float uSeed, uRate, uPattern, uFade, uDeep; float squeeze(float c) { c = fract(c); return smoothstep(0.0, 0.20, c) * (1.0 - smoothstep(0.22, 0.86, c)); }',
      uniforms: { uSeed: seed, uRate: { value: look.rate }, uPattern: { value: look.pattern }, uFade: fade, uDeep: { value: look.deep }, ...Object.fromEntries([['uSkin', 'skin'], ['uMark', 'mark'], ['uInner', 'inner'], ['uThread', 'thread']].map(([name, key]) => [name, { value: new T.Color(look[key]) }])) } });
    const mesh = new T.Mesh(shapes.get(kind), material);
    mesh.frustumCulled = false;   // die Fäden hängen weit aus der Form heraus
    mesh.renderOrder = 3;
    g.add(mesh);
    g.position.set(x, y, z); g.scale.setScalar(size);
    const long = Math.max(look.threads[1], look.arms[1]) * 1.2;
    /** Höhe dazu, im Takt mit dem Schlag im Shader */
    return { g, x, y, z, seed: i * 2, size, long, stroke: (time) => 0.22 * size * lift(time * look.rate + seed.value) };
  });
}
