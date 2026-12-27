// Quallen: vier Arten mit durchsichtiger Glocke, sichtbarem Inneren, gerüschten Armen und feinen Fäden. Sie schwimmen durch Zusammenziehen:
// ein Stoß, dann gleiten und langsam sinken. Arme und Fäden folgen mit Verzögerung, je länger, desto später.
import * as T from '../vendor/three.js';
import { random } from './models.js';
import { looks, rich, seaMaterial } from './shaders.js';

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
function shape({ high, lobes, threads: [threads, reach, thin], arms: [arms, long, wide] }, fine) {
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
    const a = (i + 0.5) / threads * TAU, l = reach * (fine ? 0.30 + 0.95 * rnd() ** 1.4 : 0.72 + 0.5 * rnd()), [r, y] = dome(0.985), turn = rnd() * TAU, w = thin * (0.8 + 0.4 * rnd());
    if (fine) {   // rund, unregelmäßig zusammengezogen, mit Knoten aus Nesselzellen
      const curl = rnd() * 0.022 * Math.min(1, l), turns = 5 + rnd() * 9;
      grid(Math.ceil(14 + l * 70), 6, (t, u) => { const b = u * TAU, k = w * 0.9 * (1 - 0.72 * t) * (1 + 0.35 * Math.max(0, Math.sin(t * l * 88 + turn)) ** 3), c = curl * smooth(t, 0.05, 0.5), x = Math.cos(t * turns * l + turn) * c, z = Math.sin(t * turns * l * 0.8 + turn) * c; return [[Math.cos(a) * r + x + Math.cos(b) * k, y - t * l, Math.sin(a) * r + z + Math.sin(b) * k], [0, t, a, l]]; });
    } else for (const flat of [0, Math.PI / 2]) grid(Math.ceil(8 + l * 13), 1, (t, u) => { const side = (u - 0.5) * 2 * w * (1 - 0.75 * t), b = turn + flat + t * 2; return [[Math.cos(a) * r + Math.cos(b) * side, y - t * l, Math.sin(a) * r + Math.sin(b) * side], [0, t, a, l]]; });
  }
  // Arme: gerüschte Bänder rund um den Mund, die Ränder sind viel länger als die Mitte und werfen deshalb Falten
  for (let i = 0; i < arms; i++) {
    const a = (i + 0.5) / arms * TAU, l = long * (0.85 + 0.3 * rnd()), seed = rnd() * TAU;
    if (fine) {
      // Der Rand ist viele Male länger als die Mitte. Deshalb legt er sich in große Wellen, darauf kleine und darauf noch kleinere, wie der Saum eines Schleiers
      const wild = Array.from({ length: 6 }, () => rnd() * TAU), wander = (s, k) => 0.8 * Math.sin(s * 3.1 + wild[k]) + 0.5 * Math.sin(s * 7.7 + wild[(k + 3) % 6]);
      grid(Math.ceil(60 + l * 300), 26, (t, u) => {
        const q = (u - 0.5) * 2, e = Math.abs(q), s = t * l, side = q < 0 ? 0 : 1, w = wide * (0.70 + 1.05 * smooth(t, 0, 0.12)) * (1 - 0.86 * smooth(t, 0.10, 1)) * (0.80 + 0.20 * Math.sin(s * 9 + wild[1]) * Math.sin(s * 5.3 + wild[2])) * (1 - 0.7 * smooth(t, 0.985, 1));
        const b = a + seed + s * 2.1 + 0.5 * Math.sin(s * 3.3 + wild[0]), r = 0.050 + 0.045 * smooth(t, 0, 0.3), big = Math.sin(s * 20 + 2.2 * wander(s, side) + side * 2.4), mid = Math.sin((s + 0.012 * e * Math.sin(s * 11 + wild[3])) * 46 + 2.6 * wander(s * 1.7, 2 + side) + side), small = Math.sin(s * 112 + 3.0 * wander(s * 2.3, 4 + side));
        const fold = w * (0.50 * big * e ** 1.15 + 0.24 * mid * (0.55 + 0.45 * Math.sin(s * 13 + wild[5])) * e ** 1.8 + 0.07 * small * (0.5 + 0.5 * Math.sin(s * 19 + wild[4] + side * 2)) * e ** 3.0) + w * 0.10 * Math.sin(s * 34 + q * 4), out = w * q * (1 - 0.16 * mid * mid * e), droop = w * e * e * (0.22 * Math.cos(s * 20 + 1.1 + side * 2) + 0.10 * mid);
        return [[Math.cos(a) * r + Math.cos(b) * out - Math.sin(b) * fold, high * 0.40 - s + droop, Math.sin(a) * r + Math.sin(b) * out + Math.cos(b) * fold], [1, t, a, e]];
      });
    } else grid(Math.ceil(30 + l * 85), 8, (t, u) => {
      const q = (u - 0.5) * 2, w = wide * (0.55 + 0.75 * smooth(t, 0, 0.12)) * (1 - 0.86 * smooth(t, 0.18, 1)) * (0.82 + 0.18 * Math.sin(t * l * 15 + i * 2) * Math.sin(t * l * 7.3 + i)), b = a + seed + t * l * 2.6, s = t * l, frill = (0.55 * Math.sin(s * 61 + seed + q * 2.6) + 0.35 * Math.sin(s * 97 - seed * 2 - q * 3.1) + 0.30 * Math.sin(s * 23 + seed * 3 + q)) * w * 0.75 * Math.abs(q) ** 1.6, r = 0.055 + 0.045 * smooth(t, 0, 0.3);
      return [[Math.cos(a) * r + Math.cos(b) * q * w - Math.sin(b) * frill, high * 0.40 - t * l, Math.sin(a) * r + Math.sin(b) * q * w + Math.cos(b) * frill], [1, t, a, Math.abs(q)]];
    });
  }
  // Inneres: vier Hufeisen (Keimdrüsen) und der Magen
  if (lobes > 1) for (let i = 0; i < 4; i++) {
    const a = i / 4 * TAU + 0.4;
    grid(fine ? 90 : 18, fine ? 18 : 7, (t, u) => { const b = (t - 0.5) * 4.6, r = 0.072 + (fine ? 0.006 * Math.sin(b * 11 + i) + 0.004 * Math.sin(b * 23) : 0), o = u * TAU, tube = (fine ? 0.019 * (0.8 + 0.3 * Math.sin(b * 19 + i * 2) * Math.sin(o + b * 5)) : 0.019) * Math.sin(Math.PI / 2 * Math.min(1, Math.min(t, 1 - t) * 6 + 0.05)), x = 0.150 + Math.cos(b) * r, z = Math.sin(b) * r * 1.05, out = Math.cos(o) * tube; return [[Math.cos(a) * (x + Math.cos(b) * out) - Math.sin(a) * (z + Math.sin(b) * out), high * 0.58 + Math.sin(o) * tube, Math.sin(a) * (x + Math.cos(b) * out) + Math.cos(a) * (z + Math.sin(b) * out)], [2, t, a, u]]; });
  }
  // Kristallqualle: ein breiter, runder Magen dicht unter der Glocke, in Falten gelegt, unten ein kurzer Mund mit gekräuselten Lippen
  if (fine && lobes === 1) grid(56, 240, (t, u) => {
    const a = u * TAU, lip = smooth(t, 0.80, 1), pleat = Math.sin(a * 22 + 1.6 * Math.sin(a * 3)) * 0.6 + 0.4 * Math.sin(a * 41 + 2 * Math.sin(a * 5)), body = 0.150 * Math.sqrt(Math.max(0, 1 - (t / 1.02) ** 2)) + 0.030;
    const r = body * (1 + 0.035 * pleat * smooth(t, 0.05, 0.5)) + lip * (0.022 + 0.014 * Math.sin(a * 17 + 2 * Math.sin(a * 4)) + 0.006 * pleat);
    return [[Math.cos(a) * r, high * (0.745 - 0.10 * t - 0.17 * t * t) - 0.012 * lip * (1 + Math.sin(a * 13 + 1)), Math.sin(a) * r], [2, t, a, 0.5]];
  });
  else grid(fine ? 40 : 10, fine ? 80 : 20, (t, u) => { const a = u * TAU, r = 0.115 * Math.sin(t * Math.PI) * (0.75 + 0.25 * Math.cos(a * 4)) + 0.02; return [[Math.cos(a) * r, high * (0.70 - 0.36 * t), Math.sin(a) * r], [2, t, a, 0.5]]; });
  // Glocke: innen und außen, dazwischen ein klein wenig Gallerte
  for (const inner of [1, 0]) grid(fine ? 84 : 26, fine ? 384 : 96, (t, u) => {
    const a = u * TAU, [r, y] = dome(t), lap = lobes > 1 ? 0.35 / (lobes + 8) * smooth(t, 0.86, 1) * (Math.abs(Math.sin(a * lobes / 2)) ** 0.8 * -1 + 0.6) : 0, thick = inner * 0.05 * (1 - t) ** 0.8;
    if (fine) {   // Ringmuskel mit feinen Falten, weiche Dellen, und zwischen den Lappen ziehen Furchen ein Stück hinauf
      const ring = 0.0011 * (1 + 0.8 * Math.sin(a * 11 + t * 9)) * Math.sin(t * 150 + 2.6 * Math.sin(a * 5) + 1.4 * Math.sin(a * 13)) * smooth(t, 0.55, 0.70) * (1 - smooth(t, 0.86, 0.93)), soft = 0.006 * Math.sin(a * 3 + 1) * Math.sin(t * 5) + 0.004 * Math.sin(a * 7 + t * 4), rib = lobes > 1 ? -0.005 * Math.abs(Math.cos(a * lobes / 2)) ** 7 * smooth(t, 0.55, 0.95) : 0, k = 1 - thick + ring + soft * t + rib;
      return [[Math.cos(a) * r * k, y * (1 - inner * 0.24 * (1 - t)) + lap + soft * (1 - t) + ring, Math.sin(a) * r * k], [3 + inner * 0.25, t, a, u]];
    }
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
    float k = squeeze(clock - 0.05 * t + 0.030 * sin(aPart.z + uSeed * 6.0)), rim = pow(t, 1.6); vec3 was = transformed;
    transformed.xz *= 1.0 - 0.30 * k * rim; transformed.y += 0.045 * k * (1.0 - t) - 0.085 * k * rim;
    transformed.xz *= 1.0 + 0.012 * sin(aPart.z * 5.0 + uTime * 1.3) * rim;
    objectNormal = normalize(objectNormal + vec3(0.0, 0.55 * k * rim, 0.0));
  } else {
    // Was hängt, macht jede Bewegung später mit: Der Schlag läuft als Welle nach unten, und die Strömung wiegt alles
    float lag = down * 0.30, k = squeeze(clock - 0.06 - lag), hang = smoothstep(0.0, 0.5, down);
    transformed.xz *= 1.0 - (aPart.x < 0.5 ? 0.28 : 0.10) * k * exp(-down * 0.9);
    transformed.y += (aPart.x < 0.5 ? -0.085 * k * exp(-down * 3.0) : 0.0) + 0.22 * (lift(clock - lag) - lift(clock)) * smoothstep(0.0, 1.0, down * 2.0);
    float way = aPart.x < 0.5 ? aPart.z * 3.0 : aPart.z;
    transformed.x += hang * down * down * 0.16 * (0.7 + 0.3 * sin(uSeed * 11.0)); transformed.x += hang * down * (0.14 * sin(uTime * 0.40 + uSeed * 9.0 - down * 1.7) + 0.045 * sin(uTime * 1.1 - down * 4.2 + way));
    transformed.z += hang * down * down * 0.09 * cos(uSeed * 7.0); transformed.z += hang * down * (0.14 * cos(uTime * 0.33 + uSeed * 7.0 - down * 1.4) + 0.045 * cos(uTime * 0.9 - down * 3.7 + way * 1.7));
  } }`;
// Tiefsee: Gallerte statt Seifenblase. Je flacher man hindurchsieht, desto mehr davon liegt im Weg, und Licht von oben und hinten bleibt darin hängen
const GEL = /* glsl */`{
  float t = vPart.y, a = vPart.z, turn_ = a / 6.28318, k = squeeze(uTime * uRate + uSeed), alpha, glow = 0.0; vec3 c, eye = normalize(vWorld - cameraPosition); if (dot(nw, eye) > 0.0) nw = -nw;
  vec4 soft_ = texture2D(tRock, vShape.xz * 0.9 + uSeed), fine_ = texture2D(tRock, vShape.xz * 5.3 + vShape.y * 1.7 + uSeed * 3.0); float near_ = smoothstep(9.0, 2.5, distance(vWorld, cameraPosition));
  nw = normalize(nw + vec3(fine_.a - 0.5, 0.0, texture2D(tRock, vShape.zx * 5.3 + 0.37).a - 0.5) * 0.30 * near_ + vec3(soft_.a - 0.5, 0.0, soft_.b - 0.5) * 0.25);
  float ndv = max(0.10, -dot(nw, eye)), rim_ = pow(1.0 - ndv, 3.0), sunny = pow(max(0.0, dot(eye, vec3(0.32, 0.90, 0.28))), 3.0);
  if (vPart.x > 2.6) {
    float inner = step(3.1, vPart.x), skirt = smoothstep(0.90, 0.99, t), dots_ = smoothstep(0.60, 0.74, fine_.a) * near_, dense = mix(0.17, 0.085, smoothstep(0.0, 0.9, t)); c = uSkin; float mark_ = 0.0;
    if (uPattern < 0.5) {   // Ohrenqualle: Kanäle, die sich zum Rand hin immer weiter gabeln
      float bend_ = (soft_.a - 0.5) * 0.10, r1 = abs(fract(turn_ * 16.0 + bend_ + 0.2 * sin(t * 13.0)) - 0.5), r2 = abs(fract(turn_ * 48.0 + bend_ * 3.0 + 0.35 * sin(t * 19.0 + floor(turn_ * 16.0))) - 0.5), r3 = abs(fract(turn_ * 112.0 + bend_ * 6.0) - 0.5);
      mark_ = max(max(smoothstep(0.47, 0.495, r1) * smoothstep(0.30, 0.45, t), smoothstep(0.43, 0.49, r2) * smoothstep(0.55, 0.68, t) * 0.8), smoothstep(0.36, 0.48, r3) * smoothstep(0.76, 0.86, t) * 0.6); mark_ = max(mark_ * 0.8, smoothstep(0.965, 0.99, t) * 0.8); dense *= 1.25;
    } else if (uPattern < 1.5) {   // Kompassqualle: sechzehn Winkel mit ausgefransten Rändern, aus lauter feinen Pünktchen gemalt
      float s = abs(fract(turn_ * 16.0) - 0.5) * 2.0, fray = (fine_.a - 0.5) * 0.16 + (soft_.a - 0.5) * 0.12, v = smoothstep(0.075, 0.0, abs(s + fray - mix(0.03, 0.60, smoothstep(0.30, 0.95, t))) - 0.085 * smoothstep(0.2, 0.9, t)) * smoothstep(0.24, 0.38, t + fray * 0.4);
      mark_ = max(max(v, smoothstep(0.175, 0.125, t + fray * 0.3) * 0.75), smoothstep(0.915, 0.945, t + fray * 0.15) * 0.9) * (0.45 + 0.75 * smoothstep(0.36, 0.60, fine_.a)); mark_ = min(1.0, mark_);
    } else if (uPattern < 2.5) {   // Leuchtqualle: Warzen, jede anders groß und nirgends im Raster
      for (int i = 0; i < 2; i++) { float rows_ = i == 0 ? 17.0 : 31.0, row = floor(t * rows_), many = floor(6.0 + (i == 0 ? 44.0 : 84.0) * sin(min(1.57, (row + 0.5) / rows_ * 1.72))); vec2 cell = vec2(turn_ * many + 0.37 * row, t * rows_), id = vec2(mod(floor(cell.x), many), row), dice = fract(sin(vec2(dot(id, vec2(127.1, 311.7)), dot(id, vec2(269.5, 183.3)))) * 43758.5453);
        float far_ = length((fract(cell) - 0.5 - (dice - 0.5) * 0.5) * vec2(1.0, 0.8)), size_ = 0.16 + 0.20 * fract(dice.x * 7.3 + dice.y); mark_ = max(mark_, smoothstep(size_, size_ * 0.35, far_) * step(0.35, dice.y) * (i == 0 ? 1.0 : 0.7)); }
      mark_ *= smoothstep(0.03, 0.15, t) * (1.0 - 0.7 * skirt); glow += mark_ * 0.35;
    } else {   // Kristallqualle: fast nur Wasser, haarfeine Kanäle, der Rand leuchtet
      float bent_ = turn_ * 88.0 + 0.45 * sin(a * 9.0 + uSeed * 5.0) + 0.30 * sin(a * 23.0 + t * 3.0) + (soft_.a - 0.5) * 0.9 * t, ray = abs(fract(bent_) - 0.5), own_ = fract(sin(floor(bent_ + 0.5) * 12.9898) * 43758.5453); mark_ = smoothstep(0.42, 0.495, ray) * smoothstep(0.10 + 0.35 * own_, 0.34 + 0.35 * own_, t) * (0.12 + 0.55 * own_) * (0.6 + 0.8 * fine_.a); dense *= 0.62; float bead = smoothstep(0.35, 0.10, abs(fract(turn_ * 88.0) - 0.5)); mark_ = max(mark_, smoothstep(0.955, 0.985, t) * bead); glow += smoothstep(0.955, 1.0, t) * bead * 2.0;
    }
    c = mix(c * (0.80 + 0.40 * soft_.b), uMark, mark_ * 0.92); alpha = 1.0 - exp(-dense * (0.75 + 0.6 * soft_.a) / ndv); alpha = max(alpha, 1.0 - (1.0 - alpha) * (1.0 - mark_ * 0.55 * (uPattern > 0.5 && uPattern < 1.5 ? 1.25 : 0.8))); alpha = max(alpha, skirt * 0.22); alpha += dots_ * 0.12 * (1.0 - mark_); c = mix(c, vec3(0.85, 0.90, 0.88), dots_ * 0.35 * (1.0 - mark_)); alpha *= mix(1.0, 0.50, inner);
  } else if (vPart.x > 1.6) { float knot = 0.6 + 0.7 * fine_.a; c = uInner * knot; alpha = 1.0 - exp(-0.42 / ndv); glow = 0.12; }
  else if (vPart.x > 0.6) {   // Mundarme: hauchdünner, milchiger Saum an einer festen Mitte, feine Adern laufen zum Rand
    float frill = smoothstep(0.10, 0.85, vPart.w), vein = texture2D(tRock, vec2(vPart.y * 9.0 + a, vPart.w * 0.35)).a, end_ = 1.0 - 0.80 * smoothstep(0.55, 1.0, t);
    c = mix(uInner * 0.80, mix(uInner, vec3(0.92, 0.88, 0.82), 0.62), frill) * (0.72 + 0.55 * vein); alpha = (1.0 - exp(-mix(0.95, 0.27, frill) * (0.7 + 0.7 * vein) / ndv)) * end_; alpha *= 1.0 - 0.80 * smoothstep(0.62 + 0.25 * vein, 1.0, vPart.w); }
  else { c = mix(uThread, vec3(0.85, 0.80, 0.74), 0.25) * (0.75 + 0.5 * fine_.a); alpha = 0.72 * (1.0 - 0.75 * smoothstep(0.35, 1.0, t)) * (0.65 + 0.35 * sin(t * vPart.w * 88.0)); glow = 0.08; }
  diffuseColor = vec4(c * 0.52, clamp(alpha, 0.0, 0.96) * uFade); roughnessFactor = vPart.x > 2.6 ? 0.20 : 0.45;
  float below = smoothstep(-0.15, 0.75, eye.y); alpha = 1.0 - (1.0 - alpha) * (1.0 - below * 0.10); diffuseColor.a = clamp(alpha, 0.0, 0.96) * uFade;   // von unten steht sie vor der hellen Oberfläche: dort sammelt sich das Licht in ihr
  vec3 through = vec3(0.30, 0.62, 0.62) * (0.30 + 0.40 * max(0.0, nw.y) + 0.75 * below) + vec3(1.0, 0.95, 0.80) * (0.22 * rim_ + 0.85 * sunny) * (0.5 + caustic(vWorld) * 1.6);   // das Himmelslicht steckt in der Gallerte, zur Sonne hin glüht sie auf
  totalEmissiveRadiance += c * through * uDim * 0.62 + c * (0.35 + glow) * uDeep * (uGlow - 0.7) * (0.16 + 0.10 * k); }`;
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

const TRUE_COLORS = { moon: { skin: '#c4d6e2', mark: '#f0f4f6', inner: '#b98aa6', thread: '#dfe6ea' }, compass: { skin: '#dcbf98', mark: '#54260f', inner: '#dfae7c', thread: '#8d4a26' }, stinger: { skin: '#c79bbd', mark: '#c4588a', inner: '#b0607e', thread: '#a0607e' }, crystal: { skin: '#b4d8dc', mark: '#e4f4f2', inner: '#a9cfd0', thread: '#cfe6e6' } };
/** Welche Qualle wo treibt: [x, Höhe, z, Art, Größe]. Nur eine ist wirklich groß, und die zieht hinten vorbei */
const PLACES = [[-7.2, 2.7, -5.4, 'stinger', 0.52], [6.3, 2.9, -7.4, 'compass', 0.60], [-7.6, 2.7, -1.2, 'crystal', 0.52], [3.4, 5.0, -15.4, 'compass', 1.05], [0.9, 2.15, -8.9, 'moon', 0.62], [7.8, 2.8, -2.2, 'crystal', 0.50]];

export function jellyfish() {
  const shapes = new Map();
  return PLACES.map(([x, y, z, kind, size], i) => {
    const look = KINDS[kind], g = new T.Group(), seed = { value: i * 0.37 }, fade = { value: 1 };
    if (!shapes.has(kind)) { shapes.set(kind, shape(look)); shapes.get(kind).userData.better = () => shape(look, true); }
    const material = seaMaterial(new T.MeshStandardMaterial({ transparent: true, roughness: 0.32, metalness: 0, envMapIntensity: 0.7, side: T.DoubleSide }), { relief: true, caustics: '0.5', vertexHead: MOVE, vertex: BODY, fragment: `\n#ifdef RICH\n${GEL}\n#else\n${LOOK}\n#endif\n`,
      fragmentHead: 'varying vec4 vPart; varying vec3 vShape; uniform vec3 uSkin, uMark, uInner, uThread; uniform float uSeed, uRate, uPattern, uFade, uDeep; float squeeze(float c) { c = fract(c); return smoothstep(0.0, 0.20, c) * (1.0 - smoothstep(0.22, 0.86, c)); }',
      uniforms: { uSeed: seed, uRate: { value: look.rate }, uPattern: { value: look.pattern }, uFade: fade, uDeep: { value: look.deep }, ...Object.fromEntries([['uSkin', 'skin'], ['uMark', 'mark'], ['uInner', 'inner'], ['uThread', 'thread']].map(([name, key]) => [name, { value: new T.Color(look[key]) }])) } });
    const mesh = new T.Mesh(shapes.get(kind), material), tints = looks.get(material).uniforms;
    // Tiefsee: Schleier liegen hinter Schleiern, keiner darf den nächsten verdecken. Dazu die Farben echter Tiere statt der gemalten
    mesh.onBeforeRender = () => { if (material.depthWrite !== rich.on) return; material.depthWrite = !rich.on; for (const [name, key] of [['uSkin', 'skin'], ['uMark', 'mark'], ['uInner', 'inner'], ['uThread', 'thread']]) tints[name].value.set((rich.on && TRUE_COLORS[kind][key]) || look[key]); };
    mesh.frustumCulled = false;   // die Fäden hängen weit aus der Form heraus
    mesh.renderOrder = 3;
    g.add(mesh);
    g.position.set(x, y, z); g.scale.setScalar(size);
    const long = Math.max(look.threads[1], look.arms[1]) * 1.2;
    /** Höhe dazu, im Takt mit dem Schlag im Shader */
    return { g, x, y, z, seed: i * 2, size, long, stroke: (time) => 0.22 * size * lift(time * look.rate + seed.value) };
  });
}
