// Der Bau der Station am Ende von Kapitel 2: Das Schiff schickt sie in Stücken herunter, an Hebeballons. Drohnen führen sie, Taucher winken sie ein,
// dann wird verschraubt, geschweißt, leergepumpt und Licht gemacht. Alles rechnet in den Maßen der Station (x, y über dem Grund, z zur Kamera).
// Er endet genau auf dem Bild, das man danach im Spiel sieht. Die Stücke selbst baut station.js, die Tonspur steht in yard.js.
import * as T from '../vendor/three.js';
import { createDiver } from './diver.js';
import { ball, can, dark, ring, V } from './forms.js';
import { createDrone, part, random, soften, weld } from './models.js';
import { named } from './polish.js';
import { seaMaterial, SUITED, TARP, uniforms, WATER } from './shaders.js';
import { DOCK, GARDEN, LAB, PIECES, screw, screws } from './station.js';

/** Acht Einstellungen: Blick nach oben, der große Raum setzt auf, alles hängt, verschrauben, Baum und Kuppel, abpumpen, Lichter, die ganze Station */
export const CUT = { look: 0, seat: 6, hang: 12, weld: 18, dome: 24, pump: 30, light: 36, back: 42, end: 47.5 }, SECONDS = CUT.end;
/** Wann jedes Stück aufsetzt, immer auf einem Schlag der Musik */
export const LANDS = { gardenLegs: 5, labLegs: 7.5, garden: 9.5, dockLegs: 11, lab: 13.5, dock: 15, east: 16.5, tower: 17.5, west: 18.75, dish: 22.5, dockDome: 23, lines: CUT.dome, bolts: CUT.dome, beds: 25, power: 26.5, dome: 28.5, guest: CUT.back + 0.6 };
/** Wann der Schweißbrenner an welchem Flansch brennt, wann die Schrauben hineingehen, wann das Wasser sinkt (Garten, Labor, Werft), wann die Lichter angehen */
export const WELDS = [[20.0, 21.5, 0], [21.8, 23.7, 1]], TURN = [19.1, 21.1], PATTERN = 0.17, DRAIN = [[31.0, 35.4], [36.2, 38.2], [35.8, 37.6]], LIGHTS = [36.6, 41.4], HOME = [38.2, 41.6];

const { smootherstep: smooth, clamp, lerp } = T.MathUtils, TAU = Math.PI * 2, NAMES = Object.keys(PIECES), either = () => Math.random() - 0.5, v = V(0, 0, 0), w = V(0, 0, 0), q = new T.Quaternion(), up = V(0, 1, 0), m = new T.Matrix4(), one = V(1, 1, 1), tint = new T.Color(), nowhere = new T.Matrix4().makeScale(0, 0, 0);
const REACH = 7.2, FLOAT = 0.95;   // so lange sinkt ein Stück, so lang ist ein Seil

/** Wo ein Stück zur Zeit s ist: Es sinkt zügig, bleibt kurz über seinem Platz stehen und setzt dann sanft auf */
export function hang(name, s) {
  const left = LANDS[name] - s, i = NAMES.indexOf(name);
  if (left <= 0) return { on: true, x: 0, y: 0, z: 0, lean: 0, turn: 0 };
  if (left > REACH || !PIECES[name][4]) return { on: false, x: 0, y: 40, z: 0, lean: 0, turn: 0 };
  const far = clamp((left - 1.5) / (REACH - 1.5), 0, 1), loose = smooth(left, 0, 2.2), side = i % 2 ? 1 : -1;
  return { on: true, x: Math.sin(s * 0.9 + i) * 0.10 * loose + side * 0.9 * far ** 2, y: 0.34 * smooth(left, 0.02, 1.25) + 15 * far ** 1.55, z: Math.cos(s * 0.7 + i * 2) * 0.08 * loose - 0.7 * far ** 2, lean: Math.sin(s * 1.25 + i * 1.7) * 0.045 * loose, turn: side * (0.55 * smooth(left, 0.5, 4.5) + 0.03 * Math.sin(s + i) * loose) };
}
/** Punkt x, y, z an einem Stück, das gerade so hängt. Rechnet dasselbe wie LAND in station.js */
function where(name, at, x, y, z, out) {
  const [hx, hz] = PIECES[name], px = x - hx, pz = z - hz, c = Math.cos(at.turn), s = Math.sin(at.turn);
  return out.set(hx + c * px + s * pz + at.lean * 0.8 * (y - 1.6) + at.x, y - at.lean * (0.8 * px + 0.6 * pz) + at.y, hz + c * pz - s * px + at.lean * 0.6 * (y - 1.6) + at.z);
}

/** Hebeballon: gelbe Birne mit Nähten und schwarzem Gurt, unten offen. Der Nullpunkt ist der Haken */
function bag() {
  const rows = [[0.055, 0.10], [0.075, 0.13], [0.125, 0.22], [0.185, 0.34], [0.215, 0.45], [0.205, 0.56], [0.155, 0.65], [0.080, 0.70], [0, 0.715]].map(([r, y]) => new T.Vector2(r, y));
  const g = part(new T.LatheGeometry(new T.CatmullRomCurve3(rows.map((p) => V(p.x, p.y, 0))).getPoints(26).map((p) => new T.Vector2(Math.max(0, p.x), p.y)), 32), '#e8b52c').toNonIndexed(), { position: p, color: c } = g.attributes;
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)) / TAU * 8, seam = Math.abs(a - Math.round(a)), bulge = 1 - 0.07 * Math.exp(-seam * seam * 90); p.setX(i, p.getX(i) * bulge); p.setZ(i, p.getZ(i) * bulge); if (Math.floor((i % (32 * 6 * 26)) / 6 / 32) === 13) c.setXYZ(i, 0.55, 0.10, 0.04); }
  soften(g);
  const more = [ring(0.058, 0.010, dark, [0, 0.10, 0], [Math.PI / 2, 0, 0]), can(0.022, 0.014, 0.05, dark, [0, 0.0, 0], [0, 0, 0], 10), ...Array.from({ length: 6 }, (_, i) => { const a = i / 6 * TAU; return can(0.004, 0.004, 0.11, dark, [Math.cos(a) * 0.028, 0.052, Math.sin(a) * 0.028], [-Math.sin(a) * -0.45, 0, -Math.cos(a) * 0.45], 5); })];
  for (const x of [g, ...more]) x.deleteAttribute('uv');
  const all = T.mergeGeometries([g, ...more.map((x) => x.toNonIndexed())]); all.userData.better = () => named('yard-liftbag'); return all;   // Tiefsee: richpack/liftbag.py
}

// Wer wann was tut. Drohne: [von, bis, 'guide', Stück, Winkel, Abstand, Höhe] oder [von, bis, 'path', Punkte, wohin sie schaut]
const FLIGHTS = [
  [[0, 6, 'guide', 'gardenLegs', 0.75, 1.75, 0.55], [6, 12, 'guide', 'garden', 0.85, 1.85, 0.75], [12, 14.4, 'guide', 'lab', -0.4, 1.3, 0.8], [14.4, 18, 'guide', 'tower', -0.5, 1.25, 1.25], [18, 24, 'path', [[-2.15, 1.25, 2.00], [-2.02, 1.02, 1.62], [-1.96, 0.94, 1.46], [-2.00, 0.98, 1.52]], [-1.49, 0.60, 0.55]],
    [24, 26, 'guide', 'beds', 1.5, 1.55, 0.9], [26, 30, 'guide', 'dome', 1.25, 1.55, 0.15], [30, 36, 'path', [[2.1, 1.9, -0.6], [1.75, 1.75, 0.6], [1.62, 1.7, 0.85], [1.9, 1.9, 0.2]], [0, 1.4, 0]], [36, 42, 'path', [[-3.0, 1.9, 1.0], [-3.1, 1.8, 0.9], [-3.0, 1.9, 1.0]], [-1, 1.2, 1]], [42, 48, 'path', [[-0.6, 2.7, 0.9], [1.4, 3.1, 0.2], [4.6, 3.7, -1.6], [9.5, 4.6, -4.5]], [12, 5, -6]]],
  [[0, 6, 'guide', 'gardenLegs', -2.0, 1.85, 0.75], [6, 12, 'guide', 'garden', -1.35, 1.9, 0.9], [12, 15.6, 'guide', 'dock', 1.9, 1.35, 0.8], [15.6, 18, 'guide', 'east', 0.3, 1.1, 1.0], [18, 24, 'path', [[-0.45, 1.75, 0.35], [-0.66, 1.44, 0.22], [-0.72, 1.36, 0.18], [-0.68, 1.39, 0.20]], [-1.25, 0.62, 0.45]],
    [24, 30, 'guide', 'dome', -1.15, 1.6, 0.25], [30, 36, 'path', [[-1.6, 2.2, 0.2], [-1.7, 2.1, 0.3], [-1.6, 2.2, 0.2]], [0, 1.2, 0]], [36, 42, 'path', [[1.0, 1.55, 2.9], [1.6, 1.60, 3.05], [2.2, 1.62, 2.95], [2.6, 1.50, 2.75]], [3.1, 0.40, 1.9]], [42, 48, 'path', [[2.98, 0.60, 2.15], [2.96, 0.42, 2.11], [2.96, 0.40, 2.11]], [3.5, 0.40, 2.7]]],
  [[0, 6, 'guide', 'garden', 2.4, 1.9, 0.6], [6, 12, 'guide', 'labLegs', -0.9, 1.3, 0.75], [12, 18, 'guide', 'tower', 2.2, 1.3, 1.4], [18, 24, 'guide', 'dish', 2.6, 1.1, 1.6], [24, 30, 'guide', 'dome', 2.75, 1.6, 0.2], [30, 36, 'path', [[-2.6, 2.6, -1.2], [-2.4, 2.7, -1.4]], [0, 1.2, 0]], [36, 42, 'path', [[4.4, 1.7, 0.4], [4.2, 1.6, 0.6]], [2, 0.8, 1]], [42, 48, 'path', [[2.6, 2.4, 0.3], [4.4, 2.9, -0.6], [7.0, 3.6, -2.0], [11, 4.6, -4]], [14, 5, -5]]]];
/** Taucher: [von, bis, Punkte, Ziel des Blicks, stehend, Größe]. Der erste weist ein, später schwimmen beide durchs Tor nach Hause */
const GATE = [DOCK.x + Math.sin(DOCK.turn) * DOCK.r * 1.02, 0.50, DOCK.z + Math.cos(DOCK.turn) * DOCK.r * 1.02];
const CREW = [[[0, 6, [[-0.95, 0.34, 1.75], [-1.02, 0.36, 1.85]], [0, 1.6, 0], 1], [6, 12, [[0.42, 0.34, 1.95], [0.36, 0.34, 2.05]], [0, 1.0, 0], 1], [12, 18, [[0.75, 0.30, 2.35], [0.85, 0.30, 2.4]], [1.6, 1.2, 0.5], 1], [24, 30, [[1.40, 1.27, 1.13], [1.44, 1.30, 1.19]], [0, 1.5, 0], 0.7], [HOME[0], HOME[1] - 0.7, [[0.9, 1.05, 3.0], [1.9, 0.72, 2.75], [2.55, 0.52, 2.2], GATE], null, 0]],
  [[6, 12, [[-1.35, 0.34, 1.9], [-1.4, 0.34, 1.95]], [-2.25, 1.0, 0.7], 1], [12, 18, [[-1.0, 0.30, 2.15], [-1.0, 0.30, 2.2]], [-2.2, 1.3, 0.7], 1], [HOME[0] + 0.7, HOME[1], [[0.45, 0.70, 3.15], [1.6, 0.55, 2.95], [2.45, 0.45, 2.45], GATE], null, 0]]];
const way = (points, u, out) => { const n = points.length - 1, k = Math.min(n - 1, Math.floor(u * n)), t = u * n - k, p = (i) => points[clamp(i, 0, n)]; for (let a = 0; a < 3; a++) { const [p0, p1, p2, p3] = [p(k - 1)[a], p(k)[a], p(k + 1)[a], p(k + 2)[a]]; out.setComponent(a, p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)))); } return out; };

// Der Wasserspiegel in der Kuppel, während abgepumpt wird: Er spiegelt das Meer draußen, die Rippen der Kuppel und den Lampenreif, und wer steil hineinsieht, sieht den Grund.
// Zum Schluss bleiben Pfützen stehen, die auslaufen. Gerechnet wird in den Maßen der Station, uLevel ist die Höhe des Spiegels über dem Grund.
const SURFACE = { vertexShader: 'varying vec3 vPoint, vHere; uniform float uSize, uLevel; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vPoint = p.xyz; vHere = (p.xyz - modelMatrix[3].xyz) / uSize + vec3(0.0, uLevel, 0.0); gl_Position = projectionMatrix * viewMatrix * p; }',
  fragmentShader: /* glsl */`varying vec3 vPoint, vHere; uniform float uTime, uFade, uLevel, uTurn, uPump; uniform vec3 uWater; uniform sampler2D tCaustic; ${WATER}
  float line(float d, float w) { float e = fwidth(d) + 0.0015; return 1.0 - smoothstep(w - e, w + e, abs(d)); }
  void main() {
    vec2 p = vHere.xz, s = vec2(0.0), d = vec2(0.6, 0.8); float k = 8.0, high = 0.016;
    for (int i = 0; i < 7; i++) { s += d * cos(dot(p, d) * k + uTime * sqrt(k) * 1.25 + float(i) * 1.7) * high * 2.2; d = mat2(-0.74, 0.67, -0.67, -0.74) * d; k *= 1.52; high *= 0.90; }
    for (int i = 0; i < 3; i++) { float a = uTurn + 1.15 + float(i) * 1.95; vec2 q = p - vec2(sin(a), cos(a)) * 1.06; float r = length(q) + 0.02; s += q / r * sin(r * 62.0 - uTime * 15.0) * 0.085 * uPump * exp(-r * 4.2); }   // an den Absaugrohren zittert er
    vec3 ray = normalize(vPoint - cameraPosition), n = normalize(vec3(s.x, 1.0, s.y)); if (ray.y > 0.0) n = -n;
    float facing = max(0.02, -dot(ray, n)), fresnel = 0.02 + 0.98 * pow(1.0 - facing, 5.0); vec3 back = reflect(ray, n); back.y = abs(back.y);
    vec3 mirror = waterColor(normalize(back * vec3(1.0, 0.8, 1.0) + vec3(0.0, 0.06, 0.0))) * uWater * 1.15;
    // Was sich darin spiegelt, wird wirklich getroffen: der Strahl läuft bis zur Kuppel und zum Reif
    vec3 o = (vHere - vec3(0.0, 0.85, 0.0)) / vec3(1.2, 1.1, 1.2), w = back / vec3(1.2, 1.1, 1.2); float A = dot(w, w), B = dot(o, w), t = (-B + sqrt(max(0.0, B * B - A * (dot(o, o) - 1.0)))) / A; vec3 hit = o + w * t;
    float turn = (atan(hit.x, hit.z) - uTurn) / 0.5235988, rib = abs(fract(turn + 0.5) - 0.5) * 0.5235988 * length(hit.xz) * 1.2, soft = 0.002 + fwidth(hit.y) * 0.8, bars = 1.0 - smoothstep(0.015 - soft * 0.4, 0.015 + soft, rib);
    bars = max(bars, max(line(hit.y - 0.454, 0.013), line(hit.y - 0.809, 0.013))); bars = max(bars, smoothstep(0.965, 0.985, hit.y)); mirror = mix(mirror, vec3(0.010, 0.020, 0.022) * uWater + 0.0015, bars * 0.92);
    float up = (1.740 - vHere.y) / max(0.02, back.y); vec2 at = vHere.xz + back.xz * up; if (up > 0.0) mirror = mix(mirror, vec3(0.16, 0.19, 0.19) * uWater + 0.004, line(length(at) - 0.5, 0.026));
    float deep = ray.y < 0.0 ? 0.0 : max(0.0, uLevel - 0.90) / 0.10, gone = 1.0 - exp(-deep * 0.75); vec3 body = (waterColor(vec3(ray.x, 0.02, ray.z)) * 1.25 + vec3(0.002, 0.016, 0.018) * texture2D(tCaustic, p * 0.45 + s * 0.4 + uTime * 0.008).r) * uWater;
    // Schaumbläschen am Rand und dort, wo die Pumpen ziehen
    float rim = length(vHere.xz), edge = 1.20 * sqrt(max(0.0, 1.0 - pow(max(0.0, uLevel - 0.85) / 1.1, 2.0))), foam = texture2D(tCaustic, p * 1.9 + s * 0.5 + uTime * vec2(0.013, -0.009)).r * texture2D(tCaustic, p * 3.7 - uTime * vec2(0.011, 0.017)).r;
    foam = smoothstep(0.32, 0.95, foam * 1.8) * (smoothstep(edge - 0.13, edge - 0.03, rim) * 0.7 + 0.10) * uPump;
    float cover = 1.0 - (1.0 - fresnel) * (1.0 - gone); vec3 c = mirror * fresnel + body * gone * (1.0 - fresnel); c = mix(c, waterColor(vec3(0.0, 0.7, 0.0)) * uWater * 1.7, foam * 0.55); cover = mix(cover, 1.0, foam * 0.55);
    float puddle = texture2D(tCaustic, p * 0.21 + 0.37).r * 0.6 + texture2D(tCaustic, p * 0.67 + 0.11).r * 0.4; cover *= smoothstep(0.0, 0.10, uFade * 1.25 - puddle * 0.9 + 0.02); if (cover < 0.002) discard;
    gl_FragColor = vec4(c / max(cover, 0.02) * (cover > 0.02 ? 1.0 : cover / 0.02), cover);
  }` };

/** Das Wasser unter dem Spiegel als Körper: Für jeden Blick wird gerechnet, wie weit er darin läuft. Am Glas steht ein feiner Rand, unten auf den Beeten tanzt das Lichtnetz */
const VOLUME = { vertexShader: 'varying vec3 vPoint, vHere, vEye; uniform float uSize; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vec3 base = modelMatrix[3].xyz - vec3(0.0, 0.85 * uSize, 0.0); vPoint = p.xyz; vHere = (p.xyz - base) / uSize; vEye = (cameraPosition - base) / uSize; gl_Position = projectionMatrix * viewMatrix * p; }',
  fragmentShader: /* glsl */`varying vec3 vPoint, vHere, vEye; uniform float uTime, uLevel, uFade; uniform vec3 uWater; uniform sampler2D tCaustic; ${WATER}
  void main() {
    vec3 d = normalize(vHere - vEye), o = (vEye - vec3(0.0, 0.85, 0.0)) / vec3(1.19, 1.09, 1.19), w = d / vec3(1.19, 1.09, 1.19); float A = dot(w, w), B = dot(o, w), root = sqrt(max(0.0, B * B - A * (dot(o, o) - 1.0))), near = max(0.0, (-B - root) / A), far = (-B + root) / A;
    float floor_ = d.y < 0.0 ? (0.99 - vEye.y) / d.y : 1e3, top = (uLevel - vEye.y) / (abs(d.y) < 1e-4 ? 1e-4 : d.y); far = min(far, floor_);
    if (d.y < 0.0) near = max(near, top); else far = min(far, top); float run = max(0.0, far - near); if (run <= 0.0 && abs(vHere.y - uLevel) > 0.02) discard;
    float gone = 1.0 - exp(-run * 0.62), deep = clamp((uLevel - 0.95) * 0.9, 0.0, 1.0); vec3 end = vEye + d * far, c = (waterColor(vec3(d.x, 0.02 - 0.12 * deep, d.z)) * 1.2 + vec3(0.001, 0.010, 0.012)) * uWater;
    float net = texture2D(tCaustic, end.xz * 0.42 + uTime * vec2(0.012, 0.007)).r * texture2D(tCaustic, end.zx * 0.61 - uTime * vec2(0.009, 0.013)).r; vec3 glint = vec3(0.10, 0.30, 0.29) * uWater * net * net * 2.6 * exp(-run * 0.9) * step(floor_ - 1e-3, far) * smoothstep(0.0, 0.12, run);
    float wave = uLevel + 0.0035 * sin(atan(vHere.x, vHere.z) * 34.0 + uTime * 3.1) + 0.0025 * sin(atan(vHere.x, vHere.z) * 61.0 - uTime * 4.3), edge = abs(vHere.y - wave), rim = smoothstep(0.0095, 0.002, edge) * 0.55;
    gone = max(gone, rim * 0.8); c = mix(c, waterColor(vec3(0.0, 0.7, 0.0)) * uWater * 1.9, rim); gone *= smoothstep(0.0, 0.35, uFade); if (gone < 0.002) discard; gl_FragColor = vec4(c + glint / max(gone, 0.08), gone);
  }` };

export class Assembly {
  constructor(scene) {
    const { environment: env } = this.scene = scene, sea = (g, material, extra = {}) => seaMaterial(material, extra);
    this.s = 0; this.last = 0; this.lens = [1, 30, 20]; this.at = env.station.position.clone();
    env.staged = true; env.parade = 'go'; env.meridian.settled(true);
    for (const mesh of env.base.meshes) mesh.frustumCulled = false;
    this.group = new T.Group(); env.group.add(this.group);
    const here = this.here = new T.Group(); here.position.copy(this.at); this.group.add(here);
    // Ballons, Seile und ihre Lämpchen
    const rnd = random(12); this.lines = NAMES.flatMap((name) => { const [x, z, y, r, n] = PIECES[name]; return Array.from({ length: n }, (_, i) => { const a = i / n * TAU + 0.5 + NAMES.indexOf(name), out = n > 1 ? Math.max(r, 0.25 / Math.sin(Math.PI / n)) : 0; return { name, from: [x + Math.sin(a) * r, y, z + Math.cos(a) * r], to: [x + Math.sin(a) * out, y + FLOAT * (0.82 + rnd() * 0.42), z + Math.cos(a) * out], late: 0.35 + rnd() * 0.75, seed: rnd() * 9 }; }); });
    const count = this.lines.length, many = (g, material, n = count) => { const mesh = new T.InstancedMesh(g, material, n); mesh.frustumCulled = false; here.add(mesh); return mesh; };
    this.bags = many(bag(), sea(0, new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.4, side: T.DoubleSide }), { caustics: '0.6', thin: '0.10', fine: '0.16', silt: '0.10', skin: TARP }));
    this.ropes = many(part(new T.CylinderGeometry(0.0055, 0.0055, 1, 6), '#c9bd94', { at: [0, 0.5, 0] }), sea(0, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })));
    this.lamps = many(new T.SphereGeometry(0.016, 10, 8), new T.MeshBasicMaterial({ color: new T.Color(5, 3.3, 1.5) }));
    this.bolts = many(weld(T.mergeGeometries(screw().map((g) => { g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; }))), sea(0, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.75, envMapIntensity: 1.6 })), 40); this.holes = screws();
    // Was vom Schiff herunterhing, wird erst einmal hochgezogen
    this.rig = env.meridian.rigging(); for (const [mesh] of this.rig) this.group.add(mesh);
    this.water = new T.Mesh(new T.CircleGeometry(1, 72).rotateX(-Math.PI / 2), new T.ShaderMaterial({ ...SURFACE, transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uTime: uniforms.uTime, tCaustic: uniforms.tCaustic, uSize: { value: 1 }, uFade: { value: 1 }, uLevel: { value: 2 }, uTurn: { value: GARDEN.turn }, uPump: { value: 0 }, uWater: env.skyMesh.material.uniforms.uWater } })); this.water.renderOrder = 2; this.water.visible = false; here.add(this.water);
    this.pool = new T.Mesh(new T.SphereGeometry(1, 72, 40), new T.ShaderMaterial({ ...VOLUME, transparent: true, depthWrite: false, uniforms: this.water.material.uniforms })); this.pool.scale.set(1.19, 1.09, 1.19); this.pool.position.set(0, 0.85, 0); this.pool.renderOrder = 1.9; this.pool.visible = false; here.add(this.pool);
    this.drones = [0, 1, 2].map((id) => { const d = createDrone(id); if (id === 1) d.paint.color.set('#e8b52c'); d.group.scale.setScalar(0.82); d.mark.visible = false; d.group.traverse((o) => { o.frustumCulled = false; }); here.add(d.group); return d; });
    this.crew = CREW.map(() => { const d = createDiver({ whole: true, dress: (c) => seaMaterial(c, { caustics: '0.6', skin: SUITED }) }); d.group.scale.setScalar(0.62); here.add(d.group); return d; });
    this.glow = [0, 1].map(() => { const mesh = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uPower: { value: 0 } }, vertexShader: 'varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 vAt; uniform float uPower; void main() { float d = length(vAt); if (d > 1.0) discard; float soft = 1.0 - d; gl_FragColor = vec4((vec3(1.0, 0.72, 0.42) * pow(soft, 4.0) * 0.20 + vec3(3.2, 3.4, 4.0) * smoothstep(0.050, 0.012, d) + vec3(1.0, 0.85, 0.7) * exp(-abs(vAt.y) * 70.0) * soft * soft * 0.5) * uPower, 1.0); }' })); mesh.renderOrder = 6; here.add(mesh); return mesh; });
    // Am Flansch entlang läuft der Brenner
    const dx = GARDEN.x - LAB.x, dz = GARDEN.z - LAB.z, long = Math.hypot(dx, dz), ux = dx / long, uz = dz / long, seam = (t) => (a) => [LAB.x + ux * t - uz * Math.sin(a) * 0.29, 0.52 + Math.cos(a) * 0.29, LAB.z + uz * t + ux * Math.sin(a) * 0.29];
    this.seams = [seam(LAB.r * 0.96 + 0.022), seam(long - GARDEN.r * 0.96 - 0.022)];
    this.set(0, 0); this.route();
  }

  /** Wo Drohne i zur Zeit s laut Plan ist (nach v) und wohin sie schaut (nach w). Ist sie zu sehen? */
  plan(i, s, time) {
    const task = FLIGHTS[i].find(([a, b]) => s >= a && s < b) ?? FLIGHTS[i].at(-1), [a, b, kind, what, one_, two, three] = task, { on } = hang(kind === 'guide' ? what : 'garden', s);
    if (kind !== 'guide') { way(what, clamp((s - a) / (b - a), 0, 1), v); w.set(...one_); return true; }
    const p = hang(what, s), [hx, hz, hy] = PIECES[what], landed = Math.max(0, s - LANDS[what]), away = 1 + 0.12 * Math.min(1, landed), turn = one_ + p.turn * 0.5 + Math.sin(time * 0.5 + i * 2) * 0.05;
    v.set(hx + p.x * 0.8 + Math.sin(turn) * two * away, Math.max(three, (what === 'dome' ? 0.95 : 0) + three + (p.on ? p.y : 9)), hz + p.z * 0.8 + Math.cos(turn) * two * away); w.set(hx, (what === 'dome' ? 1.5 : hy) + (p.on ? p.y : 9), hz); return p.on || on;
  }
  /** Rechnet vorher aus, wie weit Drohnen und Taucher ausweichen müssen, damit nie etwas in etwas anderem steckt: für jede Zehntelsekunde ein Versatz, innerhalb einer Einstellung geglättet */
  route() {
    const rnd = random(5), dots = [], here = V(0, 0, 0), a = V(0, 0, 0), b = V(0, 0, 0), c = V(0, 0, 0), { meshes } = this.scene.environment.base;
    for (const [mesh, count] of [[meshes[0], 4200], [meshes.at(-1), 900]]) {   // Punkte auf allen Blechen und Scheiben, nach Fläche verteilt
      const { position: p, aStep } = (mesh.userData.coarse ?? mesh.geometry).attributes, index = (mesh.userData.coarse ?? mesh.geometry).index, n = index ? index.count : p.count, at = (k) => (index ? index.getX(k) : k), sums = [];
      let all = 0; for (let k = 0; k < n; k += 3) { a.fromBufferAttribute(p, at(k)); b.fromBufferAttribute(p, at(k + 1)).sub(a); c.fromBufferAttribute(p, at(k + 2)).sub(a); all += b.cross(c).length(); sums.push(all); }
      for (let i = 0, k = 0; i < count; i++) { const goal = (i + rnd()) / count * all; while (k < sums.length - 1 && sums[k] < goal) k++; let u = rnd(), t = rnd(); if (u + t > 1) { u = 1 - u; t = 1 - t; } a.fromBufferAttribute(p, at(k * 3)); b.fromBufferAttribute(p, at(k * 3 + 1)).sub(a); c.fromBufferAttribute(p, at(k * 3 + 2)).sub(a); a.addScaledVector(b, u).addScaledVector(c, t); dots.push([NAMES[Math.round(aStep.getX(at(k * 3)))], a.x, a.y, a.z]); }
    }
    const STEP = 0.1, steps = Math.ceil(SECONDS / STEP) + 1, FAR = 0.46, cloud = new Float32Array((dots.length + this.lines.length * 12) * 4); let used = 0;
    this.offsets = [...FLIGHTS, ...CREW].map(() => new Float32Array(steps * 3));
    const fixed = (i, s) => (i === 1 && s > CUT.light) || (i > 2 && s >= HOME[0]);   // wer anlegt oder durchs Tor schwimmt, bleibt auf seinem Weg
    const raw = this.offsets.map(() => new Float32Array(steps * 3)), seen = this.offsets.map(() => new Uint8Array(steps));
    for (let k = 0; k < steps; k++) {
      const s = k * STEP, pose = {}; for (const name of NAMES) pose[name] = hang(name, s); used = 0;
      const put = (x, y, z, r) => { cloud[used++] = x; cloud[used++] = y; cloud[used++] = z; cloud[used++] = r; };
      for (const [name, x, y, z] of dots) { const p = pose[name]; if (!p.on || p.y > 9) continue; if (p.y === 0 && p.x === 0) put(x, y, z, FAR); else { where(name, p, x, y, z, here); put(here.x, here.y, here.z, FAR); } }
      for (const { name, from, to, late } of this.lines) { const p = pose[name]; if (!p.on || p.y > 9 || s - LANDS[name] - late > 1) continue; where(name, p, ...from, a); where(name, p, ...to, b); for (let t = 0; t <= 8; t++) put(a.x + (b.x - a.x) * t / 8, a.y + (b.y - a.y) * t / 8, a.z + (b.z - a.z) * t / 8, 0.34); put(b.x, b.y + 0.42, b.z, 0.56); }
      const others = [];
      raw.forEach((out, i) => {
        if (i < 3) { if (!this.plan(i, s, 0)) return; } else { const task = CREW[i - 3].find(([from, until]) => s >= from && s < until); if (!task) return; way(task[2], clamp((s - task[0]) / (task[1] - task[0]), 0, 1), v); }
        seen[i][k] = 1; const x0 = v.x, y0 = v.y, z0 = v.z; if (fixed(i, s)) { others.push([x0, y0, z0]); return; }
        let x = x0, y = y0, z = z0; if (k && seen[i][k - 1] && Math.abs(out[k * 3 - 3]) + Math.abs(out[k * 3 - 1]) > 0) { x += out[k * 3 - 3] * 0.9; y += out[k * 3 - 2] * 0.9; z += out[k * 3 - 1] * 0.9; }
        for (let round = 0; round < 14; round++) {
          let px = 0, py = 0, pz = 0, worst = 0; const push = (dx, dy, dz, r) => { const d2 = dx * dx + dy * dy + dz * dz; if (d2 >= r * r) return; const d = Math.sqrt(d2) || 1e-3, deep = r - d; if (deep > worst) worst = deep; px += dx / d * deep; py += dy / d * deep * 0.6; pz += dz / d * deep; };
          for (let j = 0; j < used; j += 4) { const dx = x - cloud[j], dz = z - cloud[j + 2]; if (dx > 0.6 || dx < -0.6 || dz > 0.6 || dz < -0.6) continue; push(dx, y - cloud[j + 1], dz, cloud[j + 3]); }
          for (const [ox, oy, oz] of others) push(x - ox, y - oy, z - oz, 0.78);
          if (worst < 0.004) break; const far = Math.hypot(px, py, pz) || 1; x += px / far * (worst + 0.004); y += py / far * (worst + 0.004); z += pz / far * (worst + 0.004); y = Math.max(y, this.ground(x, z) + 0.30);
        }
        out[k * 3] = x - x0; out[k * 3 + 1] = y - y0; out[k * 3 + 2] = z - z0; others.push([x, y, z]);
      });
    }
    // Glätten, ohne über einen Schnitt hinweg zu verwischen
    const cuts = Object.values(CUT), shot = (k) => cuts.findIndex((t, i) => k * STEP + 1e-6 >= t && k * STEP + 1e-6 < (cuts[i + 1] ?? 99));
    this.offsets.forEach((out, i) => { for (let k = 0; k < steps; k++) { let all = 0; for (let j = Math.max(0, k - 7); j <= Math.min(steps - 1, k + 7); j++) { if (!seen[i][j] || shot(j) !== shot(k)) continue; const f = Math.exp(-(((j - k) / 4) ** 2)); all += f; for (let q_ = 0; q_ < 3; q_++) out[k * 3 + q_] += raw[i][j * 3 + q_] * f; } if (all) for (let q_ = 0; q_ < 3; q_++) out[k * 3 + q_] /= all; } });
  }
  /** Versatz aus route() auf p anwenden */
  dodge(i, s, p) {
    const out = this.offsets[i], x = clamp(s * 10, 0, out.length / 3 - 1.001), k = Math.floor(x), t = x - k, cut = Object.values(CUT).some((c_) => c_ > k / 10 + 1e-6 && c_ <= (k + 1) / 10 + 1e-6), u = cut ? (s >= (k + 1) / 10 ? 1 : 0) : t;
    p.x += lerp(out[k * 3], out[k * 3 + 3], u); p.y += lerp(out[k * 3 + 1], out[k * 3 + 4], u); p.z += lerp(out[k * 3 + 2], out[k * 3 + 5], u); return p;
  }

  ground(x, z) { return this.scene.environment.height(this.at.x + x, this.at.z + z) - this.at.y; }
  /** Lässt den Film um dt Sekunden weiterlaufen */
  advance(dt) { this.s = Math.min(SECONDS, this.s + dt); }
  get over() { return this.s >= SECONDS; }

  /** Der Brenner: Platz und Kraft zur Zeit s */
  torch(i, s) { const { s: b } = this, [from, to, seam] = WELDS[i], on = smooth(s, from, from + 0.12) * (1 - smooth(s, to - 0.12, to)), u = clamp((s - from) / (to - from), 0, 1); return { at: this.seams[seam](0.25 + u * 1.15), power: on * (0.72 + 0.28 * Math.sin(b * 71) * Math.sin(b * 43 + 1)) }; }

  /** Die Kamera. Gibt zurück, wie sehr der Film sie führt: 0 heißt, es ist die gewöhnliche */
  film(z, aspect, eye, look) {
    const { s } = this;
    if (!s) return 0;
    const far = Math.max(1, 1.45 / aspect), t = uniforms.uTime.value, sway = [Math.sin(t * 0.47) * 0.018, Math.sin(t * 0.63 + 1) * 0.014], to = (e, l, k = 1) => { v.set(...e).lerp(w.set(...l), 1 - k); v.x += sway[0]; v.y += sway[1]; v.y = Math.max(v.y, this.ground(v.x, v.z) + 0.16); eye.copy(v).add(this.at).multiplyScalar(z); look.set(...l).add(this.at).multiplyScalar(z); };
    const cut = (from, until) => clamp((s - from) / (until - from), 0, 1), mix = (a, b, u) => a.map((p, i) => lerp(p, b[i], u)), ease = (u) => u * u * (3 - 2 * u);
    let shake = 0; for (const name of NAMES) { const age = s - LANDS[name]; if (PIECES[name][4] && age > 0 && age < 1) shake += Math.exp(-age * 6) * (PIECES[name][3] > 0.7 ? 0.018 : 0.007); }
    let part_ = 1;
    if (s < CUT.seat) {   // vom Grund aus nach oben: Aus dem Licht kommt etwas
      const u = cut(0, CUT.seat), go = smooth(s, 0, 2.4), e0 = eye.clone(), l0 = look.clone(), down = ease(cut(1.6, 5.2));
      to(mix([0.95, 0.40, 3.05], [0.45, 0.44, 2.95], u), mix([-0.25, 3.0, -0.3], [-0.10, 0.80, 0], down), far); eye.lerpVectors(e0, eye, go); look.lerpVectors(l0, look, go); this.lens = [0.4, 40, 30];
    } else if (s < CUT.hang) {   // ganz nah: Der große Raum setzt auf seine Beine
      const u = cut(CUT.seat, CUT.hang), down = ease(cut(6.4, 9.6)); to(mix([1.62, 0.36, 3.15], [1.18, 0.50, 3.35], u), mix([-0.05, 1.55, 0], [0.02, 0.72, 0.2], down), far); this.lens = [1.0, 5.5, 7];
    } else if (s < CUT.weld) {   // von weit: überall hängt etwas
      const u = cut(CUT.hang, CUT.weld); to(mix([3.9, 1.75, 7.4], [2.7, 2.05, 7.7], u), mix([0.05, 1.70, 0], [0.0, 1.45, 0], u), far); this.lens = [2, 14, 20];
    } else if (s < CUT.dome) {   // Schrauben und Funken
      const u = cut(CUT.weld, CUT.dome); to(mix([-0.86, 0.92, 2.42], [-1.42, 0.74, 2.28], ease(u)), mix([-1.36, 0.70, 0.55], [-1.38, 0.64, 0.50], u), lerp(1, far, 0.6)); this.lens = [0.5, 2.3, 2.2];
    } else if (s < CUT.pump) {   // der Baum steht, dann kommt das Glas
      const u = cut(CUT.dome, CUT.pump); to(mix([1.35, 1.70, 3.35], [0.15, 2.05, 3.55], u), mix([0, 1.75, 0], [0, 1.42, 0], ease(cut(CUT.dome, 28.4))), far); this.lens = [1.6, 6, 7];
    } else if (s < CUT.light) {   // das Wasser sinkt
      const u = cut(CUT.pump, CUT.light); to(mix([0.85, 1.72, 2.62], [0.35, 1.38, 2.42], ease(u)), mix([0, 1.55, 0], [0.02, 1.20, 0], ease(u)), far); this.lens = [0.9, 3.8, 4];
    } else {   // an den Fenstern entlang, dann zurück, bis alles im Bild ist
      const u = cut(CUT.light, CUT.back), end = smooth(s, CUT.back - 0.4, CUT.end - 0.2), e0 = eye.clone(), l0 = look.clone(), track = [[-1.75, 0.70, 2.30], [-0.85, 0.72, 2.28], [0.50, 0.76, 2.50], [1.75, 0.90, 3.15]], aim = [[-2.30, 0.66, 0.75], [-1.10, 0.60, 0.60], [0.75, 0.58, 0.80], [2.45, 0.62, 1.15]];
      to(way(track, ease(u), w.clone()).toArray(), way(aim, ease(u), w.clone()).toArray(), far); eye.lerp(e0, end); look.lerp(l0, end); part_ = 1 - end; this.lens = [1.0, 5, 5];
    }
    if (shake) { eye.x += either() * shake * z; eye.y += either() * shake * z; }
    return part_;
  }

  /** Stellt alles so hin, wie es zur Zeit s ist */
  set(s, time) {
    const { base } = this.scene.environment, { look } = base, pose = {};
    for (const name of NAMES) { const p = pose[name] = hang(name, s); base.place(name, p.x, p.y, p.z, p.lean, p.turn, p.on); }
    look.uGreen.value = s >= CUT.light ? 1 : 0;   // gepflanzt wird erst, wenn die Kuppel dicht und das Wasser draußen ist
    look.uLit.value = smooth(s, ...LIGHTS); look.uCrew.value = smooth(s, LIGHTS[0] + 1.2, LIGHTS[0] + 3.4); look.uDry.value.set(...DRAIN.map(([a, b]) => smooth(s, a, b)));
    // Seile und Ballons: straff bis zum Aufsetzen, dann klinkt sich einer nach dem anderen aus und steigt auf
    this.lines.forEach(({ name, from, to, late, seed }, i) => {
      const p = pose[name], free = Math.max(0, s - LANDS[name] - late);
      if (!p.on || free > 6) { for (const mesh of [this.bags, this.ropes, this.lamps]) mesh.setMatrixAt(i, nowhere); return; }
      const slack = Math.max(0, s - LANDS[name]), a = where(name, p, ...from, V(0, 0, 0)), b = where(name, p, ...to, V(0, 0, 0)), bob = Math.sin(time * 1.3 + seed) * 0.02;
      b.x += Math.sin(time * 0.8 + seed) * 0.03 + free * free * 0.05 * Math.sin(seed * 7); b.z += free * free * 0.05 * Math.cos(seed * 7); b.y += bob + 0.06 * Math.min(1, slack * 3) + 1.9 * free * free / (1 + 0.42 * free);
      if (free) a.set(b.x + Math.sin(time * 5 + seed) * 0.03 * Math.min(1, free * 3), b.y - (to[1] - from[1]) * 0.92, b.z + Math.cos(time * 4 + seed) * 0.03 * Math.min(1, free * 3));
      const long = v.subVectors(b, a).length(); q.setFromUnitVectors(up, v.divideScalar(long)); const puff = 1 + 0.02 * Math.sin(time * 2.1 + seed);
      this.ropes.setMatrixAt(i, m.compose(a, q, w.set(1, long, 1))); this.bags.setMatrixAt(i, m.compose(b, q, w.set(puff, 2 - puff, puff))); this.lamps.setMatrixAt(i, m.compose(b, q, one));
    });
    for (const mesh of [this.bags, this.ropes, this.lamps]) mesh.instanceMatrix.needsUpdate = true;
    // Vierzig Schrauben. An jedem Gang erst der linke Flansch, dann der rechte
    const turning = s > CUT.weld - 0.2 && s < CUT.dome; this.bolts.visible = turning;
    if (turning) { this.holes.forEach(({ at, turn }, i) => { const start = TURN[Math.floor(i / 10) % 2] + (i % 10) * PATTERN, u = clamp((s - start) / 0.75, 0, 1), into = 1 - (1 - u) ** 1.6; if (!u) { this.bolts.setMatrixAt(i, nowhere); return; } q.setFromAxisAngle(up, turn); v.set(Math.sin(turn), 0, Math.cos(turn)).multiplyScalar(0.17 * (1 - into)).add(w.set(...at)); m.compose(v, q.multiply(new T.Quaternion().setFromAxisAngle(w.set(0, 0, 1), into * 17)), w.setScalar(Math.min(1, u * 6))); this.bolts.setMatrixAt(i, m); }); this.bolts.instanceMatrix.needsUpdate = true; }
    // Die Seile vom Schiff gehen nach oben, das Licht bleibt noch, bis die Räume stehen
    for (const [mesh, name] of this.rig) { if (name === 'beam') { mesh.material.uniforms.uPower.value = 2.0 * (1 - smooth(s, 15, CUT.weld)); mesh.visible = s < CUT.weld; } else if (name === 'mark') mesh.visible = s < CUT.weld; else { mesh.position.y = 1.6 * Math.max(0, s - 0.5) ** 1.5; mesh.visible = mesh.position.y < 16; } }
    // Der Spiegel in der Kuppel, so breit wie sie auf dieser Höhe ist
    const dry = look.uDry.value.x, level = Math.max(lerp(2.02, 0.84, dry), 0.862), on = s > CUT.pump - 0.5 && dry > 0.001 && s < DRAIN[0][1] + 3.4; this.water.visible = this.pool.visible = on;   // zuletzt bleiben Pfützen auf den Dielen
    if (on) { const u = this.water.material.uniforms, r = 1.195 * Math.sqrt(Math.max(0.02, 1 - ((level - 0.85) / 1.10) ** 2)); this.water.position.set(0, level, 0); this.water.scale.set(r, 1, r); u.uLevel.value = level; u.uFade.value = 1 - smooth(s, DRAIN[0][1] - 0.7, DRAIN[0][1] + 3.2); u.uPump.value = smooth(s, DRAIN[0][0], DRAIN[0][0] + 0.8) * (1 - smooth(s, DRAIN[0][1] - 0.6, DRAIN[0][1] + 0.5)); }
  }

  /** Drohnen und Taucher */
  people(s, dt, time) {
    for (const d of this.crew) d.equip();
    this.drones.forEach((d, i) => {
      const g = d.group, aim = w; g.visible = this.plan(i, s, time); this.dodge(i, s, v);
      v.y += Math.sin(time * 1.4 + i * 2.1) * 0.022; v.x += Math.sin(time * 0.9 + i) * 0.015;
      if (i === 1 && s > CUT.back - 0.2) { v.y -= Math.sin(time * 1.4 + i * 2.1) * 0.022 * smooth(s, CUT.back - 0.2, CUT.back + 0.5); v.x -= Math.sin(time * 0.9 + i) * 0.015 * smooth(s, CUT.back - 0.2, CUT.back + 0.5); g.visible = s < LANDS.guest; }   // sie legt an und bleibt
      const speed = dt > 0 ? g.position.distanceTo(v) / dt : 0, jumped = speed > 9, yaw = Math.atan2(aim.x - v.x, aim.z - v.z), pitch = Math.atan2(v.y - aim.y, Math.hypot(aim.x - v.x, aim.z - v.z));
      g.position.copy(v); const turn = Math.atan2(Math.sin(yaw - g.rotation.y), Math.cos(yaw - g.rotation.y)); g.rotation.y += jumped || this.fresh ? turn : turn * Math.min(1, dt * 5);
      d.body.rotation.x = clamp(pitch * 0.7, -0.6, 0.5); d.body.rotation.z = Math.sin(time * 0.8 + i) * 0.05; d.propeller.rotation.z += dt * (9 + 12 * Math.min(1.5, jumped ? 0 : speed)); d.beacon.visible = Math.sin(time * 4 + i) > 0.55;
      if (g.visible && Math.random() < dt * 16) this.bubble(g.position.x - Math.sin(g.rotation.y) * 0.32, g.position.y, g.position.z - Math.cos(g.rotation.y) * 0.32, 0.03, 0.020);
    });
    this.crew.forEach((d, i) => {
      const task = CREW[i].find(([a, b]) => s >= a && s < b), g = d.group; g.visible = Boolean(task); if (!task) return;
      const [a, b, points, aim, stand] = task, u = clamp((s - a) / (b - a), 0, 1); way(points, u, v); this.dodge(i + 3, s, v); const ahead = way(points, Math.min(1, u + 0.02), V(0, 0, 0)), old = g.position.clone();
      if (aim) {   // im Wasser schwebend, mit den Armen gibt man Zeichen: tiefer, tiefer, halt
        v.y = Math.max(v.y, this.ground(v.x, v.z) + 0.30) + Math.sin(time * 1.1 + i) * 0.015; g.position.copy(v); g.rotation.set(0.10 * (1 - stand), Math.atan2(aim[0] - v.x, aim[2] - v.z), 0, 'YXZ'); d.kick(time + i, 0.22, stand);
        const next = Object.entries(LANDS).filter(([name]) => PIECES[name][4]).reduce((best, [, at]) => (at > s - 0.8 && at < best ? at : best), 99) - s, halt = smooth(next, 0.9, 0.3) * 0 + (next < 0.7 ? smooth(next, 0.7, 0.35) || 1 - smooth(next, 0.35, 0.7) : 0), beat = 0.5 + 0.5 * Math.sin(time * 2.6 + i);
        d.head.rotation.set(clamp(-0.55 * smooth(next, 0.2, 3), -0.6, 0.1), Math.sin(time * 0.4 + i) * 0.12, 0, 'YXZ');
        for (const { shoulder, elbow, side } of d.arms) { const wide = side > 0 || i ? 1 : 0.55; shoulder.rotation.set(-0.25, 0, side * lerp(1.05 + 0.75 * beat * wide, 2.75, halt)); elbow.rotation.set(-0.15, 0, side * lerp(0.15 + 0.25 * beat, -0.75, halt)); }
      } else {   // kräftig hinüber und durchs Tor
        g.position.copy(v); const dir = ahead.sub(v); if (dir.lengthSq() > 1e-8) { dir.normalize(); g.rotation.set(Math.PI / 2 - Math.asin(clamp(dir.y, -1, 1)) * 0.8 - 0.12, Math.atan2(dir.x, dir.z), 0, 'YXZ'); g.rotateY(Math.sin(time * 1.3 + i) * 0.10); }
        d.kick(time * 1.25 + i, 0.75); d.head.rotation.set(-0.95, 0, 0); for (const { shoulder, elbow, side } of d.arms) { shoulder.rotation.set(0.12, 0, side * (0.10 + 0.05 * Math.sin(time * 2))); elbow.rotation.set(-0.12, 0, 0); }
        const inside = smooth(u, 0.93, 1); g.scale.setScalar(0.62 * (1 - 0.25 * inside)); g.visible = u < 0.985;
      }
      if (old.distanceTo(v) > 0.4) g.scale.setScalar(0.62);
      if ((time * 0.42 + i * 0.5) % 1 < 0.30 && Math.random() < dt * 42) { d.head.getWorldPosition(w); this.here.worldToLocal(w); this.bubble(w.x, w.y + 0.03, w.z, 0.03, 0.026); }   // Atemluft in Schüben
    });
  }

  bubble(x, y, z_, spread, size) { const { z } = this; this.scene.ascent.bubbles.spawn((this.at.x + x + either() * spread) * z, (this.at.y + y + either() * spread) * z, (this.at.z + z_ + either() * spread) * z, either() * 0.12 * z, 0.1 * z, either() * 0.12 * z, 1.8 + Math.random() * 1.8, size * (0.5 + Math.random() ** 2 * 1.4) * z, tint.setRGB(0.55, 0.95, 1.0), 0.8, (1.1 + Math.random() * 0.7) * z); }

  update(dt, z, time) {
    const { s, last } = this; this.z = z; this.water.material.uniforms.uSize.value = z;
    if (!s) return;
    const { scene } = this, { environment: env, particles, ascent, sun, sky } = scene, many = (rate) => { const n = rate * dt; return Math.floor(n) + Number(Math.random() < n % 1); }, near = s - last > 0 && s - last < 0.4;
    ascent.bubbles.points.visible = true; this.fresh = !near && s !== last;
    this.set(s, time); this.people(s, dt, time);
    // Sand beim Aufsetzen
    if (near) for (const name of NAMES) if (last < LANDS[name] && s >= LANDS[name] && PIECES[name][4]) { const [x, zz, , r] = PIECES[name], foot = name.endsWith('Legs') || name === 'power'; if (foot) scene.dust(this.at.x + x, this.at.y + 0.06, this.at.z + zz, r * 1.35, 190, z); else for (let i = 40; i--;) { const a = Math.random() * TAU, y = PIECES[name][2] - 0.5; this.bubble(x + Math.sin(a) * r, y, zz + Math.cos(a) * r, 0.05, 0.022); } }
    if (s < 5 && s > 1) for (let i = many(14); i--;) scene.dust(this.at.x + either() * 2.6, this.at.y + 0.04, this.at.z + either() * 2.2, 0.25, 1, z);
    // Aus den Ballons perlt es
    for (const { name, to } of this.lines) { const p = hang(name, s); if (p.on && s < LANDS[name] && p.y < 9 && Math.random() < dt * 5) { where(name, p, ...to, w); this.bubble(w.x, w.y + 0.1, w.z, 0.08, 0.020); } }
    // Funken
    WELDS.forEach((_, i) => {
      const { at, power } = this.torch(i, s), glow = this.glow[i]; glow.visible = power > 0.01; env.base.look.uWeld.value[i].set(...at, power * 0.34); if (!glow.visible) return;
      glow.position.set(...at); glow.position.x += 0.02; glow.position.z += 0.05; glow.quaternion.copy(scene.camera.quaternion); glow.scale.setScalar(0.85 + 0.2 * Math.random()); glow.material.uniforms.uPower.value = power;
      for (let k = many(150 * power); k--;) { const a = Math.random() * TAU, hard = (0.3 + Math.random()) * 1.1 * z; particles.spawn((this.at.x + at[0]) * z, (this.at.y + at[1]) * z, (this.at.z + at[2] + 0.03) * z, Math.cos(a) * hard, (Math.random() * 1.1 - 0.1) * z, (0.35 + Math.random()) * hard * 0.8, 0.35 + Math.random() * 0.6, (0.008 + Math.random() * 0.014) * z, tint.setRGB(9, 4.6 + Math.random() * 2, 1.4), 1, -2.4 * z); }
      for (let k = many(26 * power); k--;) this.bubble(...at.map((p, j) => p + (j === 2 ? 0.03 : 0)), 0.03, 0.016);
    });
    // Pumpen: Aus den Ventilen strömt das Wasser mit Blasen hinaus
    DRAIN.forEach(([a, b], i) => { const on = smooth(s, a - 0.2, a + 0.5) * (1 - smooth(s, b - 0.6, b + 0.2)), room = [GARDEN, LAB, DOCK][i]; for (let k = many(150 * on); k--;) { const side = [1.15, 2.7, -1.9, -0.75][Math.floor(Math.random() * 4)] + room.turn; this.bubble(room.x + Math.sin(side) * room.r * 1.08, 0.30 + Math.random() * 0.06, room.z + Math.cos(side) * room.r * 1.08, 0.06, 0.024); } });
    ascent.bubbles.update(dt);
    // Der Abend vor dem Fest: Solange gearbeitet wird, ist es dunkler. Mit den Lichtern kommt auch das Meer zurück
    const night = smooth(s, 0, 2.6) * (1 - smooth(s, CUT.back, CUT.end - 0.3));
    sun.color.multiplyScalar(1 - 0.86 * night); sky.color.multiplyScalar(1 - 0.66 * night); scene.scene.fog.color.multiplyScalar(1 - 0.68 * night); env.skyMesh.material.uniforms.uWater.value.multiplyScalar(1 - 0.68 * night);
    scene.scene.environmentIntensity *= 1 - 0.42 * night; scene.post.shared.uBeam.value.multiplyScalar(1 - 0.55 * night);
    this.last = s;
  }

  end() {
    const { environment: env, ascent } = this.scene; env.staged = false;
    env.base.show(1); for (const mesh of env.base.meshes) mesh.frustumCulled = true;
    this.group.removeFromParent(); ascent.bubbles.points.visible = false; ascent.bubbles.data.fill(0);
    for (const mesh of [this.bags, this.ropes, this.lamps, this.bolts, this.water, this.pool, ...this.glow, ...this.rig.map(([r]) => r)]) mesh.geometry.dispose();
    for (const mesh of [this.bags, this.ropes, this.lamps, this.bolts]) { mesh.material.dispose(); mesh.dispose(); }
    for (const [mesh, name] of this.rig) if (name === 'beam') mesh.material.dispose();
    for (const mesh of [this.water, this.pool, ...this.glow]) mesh.material.dispose();
    for (const d of this.drones) { d.paint.dispose(); d.mark.material.dispose(); }
    for (const d of this.crew) d.group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  }
}
