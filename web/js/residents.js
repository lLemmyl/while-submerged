// Tiere, die nach und nach ans Spielfeld ziehen und dann bleiben: eine Art je Abschnitt, siehe `from` unten.
// Alle benutzen dasselbe Material. Wie sich ein Tier bewegt, steckt in seiner Form: Jede Ecke kennt ihren Ausschlag (aBend),
// jedes Tier bringt seine Uhr mit (aLife). So kostet eine neue Art keinen neuen Shader.
import * as T from '../vendor/three.js';
import { CHAPTERS } from './meridian.js';
import { part, random, soften, weld } from './models.js';
import { fbm, grass, wing } from './nature.js';
import { Octopus } from './octopus.js';
import { CHITIN, FLESH, GRAINS, MARINE, rich, SCALY, seaMaterial } from './shaders.js';
import { paddling } from './visitors.js';

const V = (x, y, z) => new T.Vector3(x, y, z), clamp = T.MathUtils.clamp, TAU = Math.PI * 2;
/** Weicher Übergang von 0 bei a nach 1 bei b, auch abwärts (a größer als b) */
const smooth = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a, b, t, out = new T.Color()) => out.set(a).lerp(new T.Color(b), t);
const ball = (r, color, at, scale = [1, 1, 1], detail = 12) => part(new T.SphereGeometry(r, r < 0.02 && detail === 12 ? 7 : detail, r < 0.02 && detail === 12 ? 5 : Math.round(detail * 0.7)), color, { at, scale });

/** Schlauch entlang einer Linie. radius(t) und color(t, a) gelten je Stelle, a = Winkel um die Mitte, 0 = oben. */
function snake(points, radius, color, sides = 10, segments = 40) {
  const g = new T.TubeGeometry(new T.CatmullRomCurve3(points), segments, 1, sides), p = g.attributes.position, n = g.attributes.normal, c = [], curve = g.parameters.path;
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / (sides + 1)) / segments, q = curve.getPointAt(t), r = radius(t);
    color(t, n.getY(i)).toArray(c, i * 3);
    p.setXYZ(i, q.x + n.getX(i) * r, q.y + n.getY(i) * r, q.z + n.getZ(i) * r);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  g.deleteAttribute('uv');
  return soften(g.toNonIndexed());
}
/** Malt eine Form neu an: paint(x, y, z, alte Farbe) gibt die neue zurück */
function paint(g, how) {
  const p = g.attributes.position, c = g.attributes.color, old = new T.Color();
  for (let i = 0; i < p.count; i++) how(p.getX(i), p.getY(i), p.getZ(i), old.fromBufferAttribute(c, i)).toArray(c.array, i * 3);
  return g;
}
/** Ausschlag jeder Ecke: [x, y, z, Phase]. Glatte Normalen kommen aus der Form in Ruhe. */
function bend(g, how) {
  const p = g.attributes.position, b = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) b.set(how(p.getX(i), p.getY(i), p.getZ(i)), i * 4);
  g.setAttribute('aBend', new T.BufferAttribute(b, 4));
  return g;
}

// ------------------------------------------------------------------------------------------------ Die Formen
/** Krabbe, läuft seitwärts entlang x und schaut nach +z */
function crab() {
  const shell = part(new T.SphereGeometry(1, 56, 26), '#fff'), p = shell.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), rim = 1 + 0.05 * Math.cos(Math.atan2(z, x) * 14) * smooth(1 - Math.abs(y), 0.3, 0.9);
    p.setXYZ(i, x * 0.155 * rim * (1 + z * 0.12), y * (y > 0 ? 0.075 : 0.045) + 0.085 + 0.006 * fbm(x * 4, y * 4, z * 4), z * 0.115 * rim);
  }
  soften(shell);
  paint(shell, (x, y, z) => mix('#e9c9a0', mix('#c2391c', '#7a1f12', smooth(fbm(x * 16, 3, z * 16), -0.05, 0.3)), smooth(y, 0.07, 0.10)));
  const p2 = [shell], red = () => (t) => mix('#8f2512', '#d9552c', t);
  for (const s of [-1, 1]) {
    p2.push(snake([V(s * 0.045, 0.12, 0.095), V(s * 0.05, 0.155, 0.115), V(s * 0.052, 0.185, 0.12)], () => 0.009, red(), 10, 10), ball(0.017, '#0a0708', [s * 0.053, 0.197, 0.122], [1, 1, 1], 16), ball(0.0042, '#ffffff', [s * 0.053 + 0.006, 0.205, 0.134], [1, 1, 1], 8));
    p2.push(snake([V(s * 0.12, 0.08, 0.06), V(s * 0.215, 0.10, 0.10), V(s * 0.225, 0.095, 0.17), V(s * 0.17, 0.085, 0.215)], (t) => 0.02 + 0.008 * Math.sin(t * 9) ** 2, red(), 12, 20));
    // Schere: ein dicker und ein beweglicher Finger
    p2.push(ball(1, '#d4502a', [s * 0.15, 0.09, 0.235], [0.05, 0.036, 0.042], 16),
      snake([V(s * 0.155, 0.095, 0.255), V(s * 0.135, 0.10, 0.31), V(s * 0.09, 0.095, 0.335)], (t) => 0.023 * (1 - t * 0.85), (t) => mix('#d4502a', '#f0d9b8', t), 10, 10),
      snake([V(s * 0.115, 0.085, 0.245), V(s * 0.085, 0.085, 0.285), V(s * 0.075, 0.09, 0.325)], (t) => 0.018 * (1 - t * 0.85), (t) => mix('#d4502a', '#f0d9b8', t), 10, 10));
    for (let i = 0; i < 4; i++) {
      const z = 0.045 - i * 0.042, out = 1 - Math.abs(i - 1.3) * 0.08;
      p2.push(snake([V(s * 0.12, 0.08, z), V(s * 0.22 * out, 0.145, z * 1.7 - 0.01), V(s * 0.275 * out, 0.10, z * 2.3 - 0.02), V(s * 0.315 * out, 0.0, z * 2.9 - 0.03)], (t) => 0.0155 - 0.012 * t + 0.0022 * Math.max(0, Math.cos(t * 12.6)) * (1 - t), red(), 9, 15));
    }
  }
  return bend(weld(T.mergeGeometries(p2)), (x, y, z) => {
    const a = Math.abs(x), leg = smooth(a, 0.15, 0.31);
    if (z > 0.13 && a < 0.24) return [Math.sign(x) * 0.05 * smooth(z, 0.10, 0.32), 0.17 * smooth(z, 0.10, 0.30), -0.05 * smooth(z, 0.12, 0.3), x > 0 ? 100 : 102.4];
    return leg ? [0.035 * leg, 0.032 * leg, 0, Math.round((z / (0.4 + a * 5)) * 16) * Math.PI + (x > 0 ? 0 : 1.6)] : [0, 0, 0, 0];
  });
}

/** Clownfisch: kurz, hoch und rund, mit stumpfem Kopf und runden Flossen. Die Ränder der drei Binden liegen genau auf Kanten der Form, deshalb sind sie scharf. */
function clown() {
  const parts = [], orange = (x, y, z) => mix('#f0560c', '#ff9a2e', smooth(y, 0.03, -0.07)).lerp(new T.Color('#d8430a'), 0.5 * smooth(y, 0.05, 0.10) + 0.25 * smooth(fbm(x * 30, y * 30, z * 30), 0, 0.3));
  // Umriss von der Schnauze (z = 0,17) bis zur Schwanzwurzel: [z, halbe Breite, halbe Höhe, Mitte]
  const outline = [[0.172, 0.005, 0.007, -0.010], [0.166, 0.018, 0.022, -0.009], [0.150, 0.030, 0.043, -0.005], [0.120, 0.041, 0.065, 0], [0.075, 0.047, 0.083, 0.003], [0.020, 0.046, 0.090, 0.003], [-0.035, 0.039, 0.083, 0.002], [-0.080, 0.028, 0.062, 0.001], [-0.112, 0.018, 0.040, 0.001], [-0.135, 0.013, 0.033, 0.001], [-0.150, 0.010, 0.033, 0.001]];
  const at = (z) => { const i = Math.min(outline.length - 2, Math.max(0, outline.findIndex((r) => r[0] <= z) - 1)), k = clamp((outline[i][0] - z) / (outline[i][0] - outline[i + 1][0]), 0, 1), g = (j) => outline[Math.min(outline.length - 1, Math.max(0, i + j))]; return [1, 2, 3].map((c) => { const [p, q, r, s_] = [g(-1)[c], g(0)[c], g(1)[c], g(2)[c]]; return q + 0.5 * k * (r - p + k * (2 * p - 5 * q + 4 * r - s_ + k * (3 * (q - r) + s_ - p))); }); };
  // Binden: hinter dem Auge, um die Mitte (dort nach vorn ausgebuchtet) und an der Schwanzwurzel, jede mit dünnem schwarzem Rand
  const bands = [[0.086, 0.052], [0.022, -0.022], [-0.106, -0.124]], rim = 0.0065, stops = [];
  for (let i = 0; i <= 26; i++) stops.push(0.172 - i / 26 * 0.322);
  for (const [front, back] of bands) for (const z of [front + rim, front, back, back - rim]) stops.push(z + 0.0004, z - 0.0004);
  stops.sort((p, q) => q - p);
  const tone_ = (z, x, y) => { for (const [front, back] of bands) { if (z <= front && z >= back) return new T.Color('#f3f6f4'); if (z <= front + rim && z >= back - rim) return new T.Color('#0d0a09'); } return orange(x, y, z); };
  const sides = 26, position = [], color = [], index = [];
  stops.forEach((z, i) => { const [w, h, mid] = at(z); for (let k = 0; k <= sides; k++) {
    const a = k / sides * TAU, c = Math.cos(a), s = Math.sin(a), y = mid + s * h, x = c * w * (1 - 0.10 * s * s), q = y / 0.09;
    const slip = (z > 0.03 ? -0.020 * q * q + 0.010 : z > -0.06 ? 0.018 * Math.exp(-((q / 0.42) ** 2)) * smooth(z, -0.03, 0.02) - 0.006 * q * q : 0) * smooth(z, 0.172, 0.10) * smooth(z, -0.15, -0.09);
    position.push(x, y, z + slip); tone_(z, x, y).toArray(color, color.length); if (i && k) { const n = i * (sides + 1) + k, m = n - sides - 1; index.push(m - 1, m, n - 1, n - 1, m, n); } } });
  const trunk = new T.BufferGeometry(); trunk.setAttribute('position', new T.Float32BufferAttribute(position, 3)); trunk.setAttribute('color', new T.Float32BufferAttribute(color, 3)); trunk.setIndex(index); trunk.computeVertexNormals();
  parts.push(trunk.toNonIndexed());
  /** Flosse als Fläche: root(u) sitzt am Körper, edge(u) ist der runde Rand. Außen ein schwarzer Saum, dazwischen Strahlen */
  const sheet = (root, edge, nu = 22, nv = 8) => { const p = [], c = [], id = []; for (let i = 0; i <= nu; i++) for (let k = 0; k <= nv; k++) { const u = i / nu, v = [0, 0.22, 0.44, 0.62, 0.76, 0.80, 0.805, 0.93, 1][k], a = root(u), b = edge(u), ray = 0.84 + 0.16 * Math.cos(u * TAU * 11);
    p.push(...a.map((q, j) => q + (b[j] - q) * v)); (k > 5 ? new T.Color(k === 8 ? '#3a2a24' : '#0d0a09') : mix('#f26a14', '#ff9a34', v).multiplyScalar(ray)).toArray(c, c.length); if (i && k) { const n = i * (nv + 1) + k, m = n - nv - 1; id.push(m - 1, n - 1, m, m, n - 1, n); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(id); g.computeVertexNormals(); return g.toNonIndexed(); };
  const back_ = (z, s) => { const [, h, mid] = at(z); return mid + s * h * 0.94; };
  parts.push(
    sheet((u) => { const z = 0.085 - 0.180 * u; return [0, back_(z, 1), z]; }, (u) => { const z = 0.085 - 0.180 * u, spiny = 0.036 * Math.sin(Math.PI * Math.min(1, u / 0.58)) ** 0.6 * (u < 0.58), soft = 0.052 * Math.sin(Math.PI * clamp((u - 0.52) / 0.48, 0, 1)) ** 0.55; return [0, back_(z, 1) + Math.max(spiny, soft, 0.004), z - 0.012 - 0.030 * smooth(u, 0.5, 1)]; }, 34),   // Rückenfinne: vorn niedrig, dann eine Kerbe, hinten rund
    sheet((u) => { const z = -0.012 - 0.082 * u; return [0, back_(z, -1), z]; }, (u) => { const z = -0.012 - 0.082 * u; return [0, back_(z, -1) - 0.050 * Math.sin(Math.PI * (0.06 + 0.94 * u)) ** 0.6 - 0.002, z - 0.028]; }),
    sheet((u) => [0, 0.001 + (0.5 - u) * 0.060, -0.146], (u) => { const a = (0.5 - u) * 2.35; return [0, 0.001 + Math.sin(a) * 0.066, -0.146 - 0.074 * Math.cos(a) ** 0.5]; }, 26));   // Schwanz: ein runder Fächer
  for (const s of [-1, 1]) {
    const arm = (u) => [s * (0.043 + 0.003 * Math.sin(u * 3)), -0.012 + (0.5 - u) * 0.040, 0.046 - 0.006 * u];
    parts.push(sheet(arm, (u) => { const a = (0.5 - u) * 2.7, p = arm(0.5); return [p[0] + s * (0.030 + 0.030 * Math.cos(a)), p[1] - 0.006 + Math.sin(a) * 0.052, p[2] - 0.022 - 0.046 * Math.cos(a) ** 0.6]; }, 20),
      sheet((u) => [s * 0.014, -0.078, 0.050 - u * 0.028], (u) => [s * (0.026 + 0.006 * u), -0.128 + 0.026 * u, 0.034 - u * 0.052 - 0.010 * Math.sin(u * 3.1)], 10));
    // Auge: goldbrauner Ring, große dunkle Pupille, ein Lichtpunkt
    parts.push(ball(0.0145, '#c8741a', [s * 0.0315, 0.018, 0.126], [0.45, 1, 1], 16), ball(0.0110, '#070605', [s * 0.0345, 0.018, 0.127], [0.45, 1, 1], 14), ball(0.0026, '#ffffff', [s * 0.0392, 0.0225, 0.1305], [0.6, 1, 1], 6));
  }
  parts.push(ball(1, '#7a2a08', [0, -0.017, 0.1685], [0.012, 0.0022, 0.004], 10));   // Maul
  return bend(weld(T.mergeGeometries(parts)), (x, y, z) => (Math.abs(x) > 0.050 && z < 0.06 && z > -0.08 ? [Math.sign(x) * 0.35 * (Math.abs(x) - 0.048), 0, 0.9 * (Math.abs(x) - 0.048), x > 0 ? 0 : 2.6] : [0.045 * smooth(z, 0.10, -0.22) + 0.010 * smooth(z, 0.08, 0.17), 0, 0, -z * 8]));
}

/** Seepferdchen, schaut nach +x. Mit GRIP hält es sich am Halm fest. Der Kopf ist ein eigenes Teil und dreht sich um NECK, so kann es sich umsehen. Die Farbe kommt je Tier dazu */
const GRIP = V(0.045, 0.06, 0), NECK = V(-0.018, 0.468, 0);
function seahorse() {
  const skin = '#a89c94', belly = '#fff6ea', ridge = (t) => Math.max(0, Math.cos(t * 210)) ** 3, tone = (t, up) => mix(skin, belly, 0.18 + 0.50 * ridge(t) + 0.25 * smooth(up, 0.2, -0.9));
  const trunk = snake([V(-0.030, 0.500, 0), V(-0.018, 0.455, 0), V(-0.004, 0.40, 0), V(0.03, 0.33, 0), V(0.025, 0.24, 0), V(-0.025, 0.16, 0), V(-0.03, 0.08, 0), V(0.02, 0.025, 0.012), V(0.075, 0.05, 0.02), V(0.07, 0.10, 0.0), V(0.03, 0.09, -0.015)],
    (t) => (0.021 + 0.043 * Math.exp(-(((t - 0.24) / 0.125) ** 2)) + 0.004 * smooth(t, 0.1, 0) - 0.0135 * smooth(t, 0.42, 1)) * (1 + 0.15 * ridge(t) * smooth(t, 0.02, 0.08)) * (0.45 + 0.55 * smooth(t, 0, 0.05)), tone, 14, 132);
  const parts = [trunk];
  // Kleine Dornen auf dem Rücken
  for (let i = 0; i < 9; i++) { const y = 0.42 - i * 0.034, x = -0.040 + 0.012 * Math.sin(i * 0.5) - 0.018 * Math.exp(-(((y - 0.32) / 0.07) ** 2)); parts.push(snake([V(x + 0.02, y, 0), V(x - 0.004, y + 0.006, 0), V(x - 0.013, y + 0.011, 0)], (t) => 0.007 * (1 - t * 0.85), () => new T.Color(belly), 5, 3)); }
  // Rückenflosse: ein kleiner Fächer, der so schnell schlägt, dass man ihn kaum sieht
  const fan = (at, size, turn) => { const p = [], c = [], id = []; for (let i = 0; i <= 14; i++) for (let k = 0; k <= 3; k++) { const a = (i / 14 - 0.5) * 2.0, v = k / 3, q = V(-Math.cos(a) * v * size, Math.sin(a) * (0.35 + 0.65 * v) * size * 0.95, 0).applyAxisAngle(V(0, 1, 0), turn).add(at); p.push(q.x, q.y, q.z); new T.Color(belly).multiplyScalar(0.70 + 0.30 * Math.cos(i * Math.PI)).toArray(c, c.length); if (i && k) { const n = i * 4 + k, m = n - 4; id.push(m - 1, m, n - 1, n - 1, m, n); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(id); g.computeVertexNormals(); return g.toNonIndexed(); };
  parts.push(fan(V(-0.020, 0.325, 0), 0.070, 0));
  const body_ = bend(weld(T.mergeGeometries(parts)), (x, y, z) => (x < -0.045 && y > 0.25 && y < 0.40 && Math.abs(z) < 0.004 ? [0, 0, 0.55 * (-0.045 - x) + 0.004, 60 + y * 38] : y > 0.22 && y < 0.40 && x > 0.03 ? [0.0045 * smooth(x, 0.03, 0.07), 0, 0, 0] : [0, 0, 0, 0]));   // die Flosse flattert, der Bauch atmet
  const head = [ball(0.024, skin, [-0.016, 0.474, 0], [0.95, 1.1, 0.92], 14), ball(0.036, skin, [0.020, 0.517, 0], [1.12, 0.92, 0.80], 18),
    snake([V(0.030, 0.514, 0), V(0.075, 0.497, 0), V(0.115, 0.484, 0), V(0.150, 0.474, 0)], (t) => 0.0205 - 0.0105 * smooth(t, 0, 0.55) + 0.0032 * smooth(t, 0.82, 0.97), (t) => mix(skin, belly, 0.25 + 0.5 * Math.max(0, Math.cos(t * 26)) ** 4), 11, 18), ball(0.0085, '#3a2c28', [0.1515, 0.4735, 0], [0.5, 1, 1])];
  for (const q of [-1, 1]) head.push(ball(0.0145, belly, [0.033, 0.528, q * 0.0225], [1, 1, 0.7], 14), ball(0.0100, '#f2c93c', [0.0345, 0.5285, q * 0.0288], [1, 1, 0.55], 12), ball(0.0062, '#050505', [0.0355, 0.5290, q * 0.0328], [1, 1, 0.5], 10), ball(0.0018, '#ffffff', [0.0372, 0.5318, q * 0.0355], [1, 1, 1], 5),
    fan(V(0.004, 0.500, q * 0.026), 0.034, q * 0.75), snake([V(0.010, 0.496, q * 0.024), V(0.006, 0.488, q * 0.036)], (t) => 0.005 * (1 - t * 0.8), () => new T.Color(belly), 5, 2));
  for (let i = 0; i < 5; i++) { const a = 1.05 + i * 0.33; head.push(snake([V(0.004 + Math.cos(a) * 0.028, 0.522 + Math.sin(a) * 0.026, 0), V(-0.004 + Math.cos(a) * 0.044, 0.528 + Math.sin(a) * 0.050, 0), V(-0.010 + Math.cos(a) * 0.050, 0.532 + Math.sin(a) * 0.066, 0)], (t) => 0.0085 * (1 - t * 0.8), (t) => mix(skin, belly, 0.4 + 0.6 * t), 6, 5)); }   // Krönchen
  const h = weld(T.mergeGeometries(head).translate(-NECK.x, -NECK.y, 0));
  return [body_, bend(h, (x, y, z) => { const eye = Math.hypot(x - 0.0525, y - 0.0605) < 0.0115 && Math.abs(z) > 0.027; return eye ? [0.0026, 0.0012, 0, 0.5] : Math.abs(z) > 0.027 && x < 0.022 && x > -0.03 && y > 0.0 ? [0, 0, 0.18 * (Math.abs(z) - 0.024), 60] : [0, 0, 0, 0]; })];   // die Pupillen wandern, die Kiemenflossen flattern
}
/** Halme, an denen sie sich festhalten: [x, z, Höhe des Griffs]. swing: wie weit sich ein Halm in der Höhe y neigt, der Shader rechnet dasselbe aus aBend */
const STALKS = [[0, 0, 0.30], [0.50, 0.18, 0.46], [-0.46, 0.24, 0.22], [0.08, -0.46, 0.38]], swing = (y) => Math.max(0, y) ** 1.5;
function stalks() {
  const parts = [];
  STALKS.forEach(([x, z, hold], i) => { for (const [dx, dz, high, thick] of [[0, 0, 1.05 + hold * 0.4, 0.0125], [0.05, 0.03, 0.62, 0.008], [-0.04, 0.045, 0.48, 0.007]]) parts.push(snake([V(x + dx, -0.12, z + dz), V(x + dx * 1.3, high * 0.3, z + dz * 1.4), V(x + dx * 1.9 + 0.012 * (i % 2 ? 1 : -1), high * 0.68, z + dz * 2), V(x + dx * 3 + 0.03, high, z + dz * 3)], (t) => thick * (1 - 0.78 * t), (t) => mix('#1d4a22', i % 2 ? '#7fae3a' : '#5f9f4a', t), 6, 14)); });
  const tuft = weld(grass(4)).toNonIndexed(); tuft.deleteAttribute('uv');
  parts.push(paint(tuft.scale(0.75, 0.75, 0.75), (x, y, z, c) => c.multiply(new T.Color('#4f8a35'))));
  return bend(weld(T.mergeGeometries(parts)), (x, y) => { const h = swing(y); return [0.085 * h, 0, 0.05 * h, y * 0.8]; });
}

/** Röhrenaal: steht im Sand und schaut in die Strömung */
function eel() {
  // Ringe um den Körper, zum Kopf hin schmaler, und darüber feine Tupfen
  const skin = (t, up) => mix('#d8ceb2', '#26242e', Math.max(smooth(Math.abs(Math.sin(t * 22)), 0.80, 0.90) * smooth(t, 0.97, 0.86), 0.45 * smooth(Math.sin(t * 173) * Math.sin(up * 9 + t * 40), 0.45, 0.75))).lerp(new T.Color('#b88a3a'), 0.55 * smooth(t, 0.90, 0.97) * smooth(up, -0.3, 0.5));
  const nose = (t) => Math.sqrt(Math.max(0, 1 - (Math.max(0, t - 0.945) / 0.055) ** 2));   // die Schnauze ist rund und zu
  const spine = [V(0, -0.35, 0), V(0, 0.1, 0), V(0.01, 0.42, 0), V(0.05, 0.60, 0), V(0.115, 0.655, 0), V(0.175, 0.640, 0)], thick = (t) => (0.021 + 0.009 * smooth(t, 0.75, 0.90) - 0.010 * smooth(t, 0.90, 0.99)) * nose(t) + 0.0004, line = new T.CatmullRomCurve3(spine);
  const parts = [snake(spine, thick, skin, 14, 150)];
  for (const s of [-1, 1]) parts.push(ball(0.0118, '#f4e7b0', [0.135, 0.664, s * 0.0205], [1, 1, 0.8], 14), ball(0.0078, '#050505', [0.1375, 0.6655, s * 0.0262], [1, 1, 0.7], 12), ball(0.0020, '#ffffff', [0.1405, 0.6695, s * 0.0305], [1, 1, 1], 6),
    snake([0.999, 0.99, 0.975, 0.955, 0.93].map((t) => { const q = line.getPointAt(t), r = thick(t); return V(q.x, q.y - r * 0.30, s * r * 0.95); }), () => 0.0011, () => new T.Color('#2a1c18'), 5, 10));   // Maul
  return bend(weld(T.mergeGeometries(parts)), (x, y) => { const h = Math.max(0, y); return [0.10 * h * h, 0, 0.13 * h * h, -h * 3]; });
}

/** Für „Tiefsee“ der Gefleckte Röhrenaal: hell und ledrig, über und über fein getupft, drei große dunkle Flecken, an den Kiemen, darunter und in der Mitte */
function spotted() {
  const SIDES = 36, dice = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); }, top = new T.Color('#cfc6ab'), belly = new T.Color('#e4dfd0'), ink = new T.Color('#2b211b'), out = new T.Color();
  const nose = (t) => Math.sqrt(Math.max(0, 1 - (Math.max(0, t - 0.945) / 0.055) ** 2)), thick = (t) => (0.0165 + 0.0075 * smooth(t, 0.80, 0.905) - 0.0085 * smooth(t, 0.905, 0.985) + 0.0005 * Math.sin(t * 260)) * nose(t) + 0.0003;
  const spine = [V(0, -0.35, 0), V(0, 0.1, 0), V(0.01, 0.42, 0), V(0.05, 0.60, 0), V(0.115, 0.655, 0), V(0.175, 0.640, 0)], line = new T.CatmullRomCurve3(spine); let at = 0;
  const skin = (t, up) => {   // Reihe für Reihe rundherum. Die Tupfen sitzen in einem lockeren Gitter, jeder etwas daneben
    const side = at++ % (SIDES + 1) / SIDES, x = t * 92, y = side * 11; let spot = 0;
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const i = Math.floor(x) + a, j = Math.floor(y) + b, k = (j + 11) % 11, d = Math.hypot(x - i - 0.2 - 0.6 * dice(i, k), y - j - 0.2 - 0.6 * dice(k + 40, i)), r = 0.17 + 0.17 * dice(i + 7, k + 3); spot = Math.max(spot, 1 - smooth(d, r * 0.7, r * 1.25)); }
    const patch = Math.max(...[[0.905, 0.020], [0.815, 0.016], [0.60, 0.018]].map(([m, w]) => 1 - smooth(Math.hypot((t - m) / w, (Math.abs(((side * 2 + 0.5) % 1) - 0.5) - 0.0) * 2.2) + 0.25 * Math.sin(side * 40 + m * 90), 0.75, 1.15)));
    out.copy(belly).lerp(top, smooth(up, -0.5, 0.6)).multiplyScalar(0.93 + 0.10 * dice(Math.floor(t * 300), Math.floor(side * 9)));
    return out.lerp(ink, Math.max(0.86 * spot, 0.95 * patch)).clone();
  };
  const parts = [snake(spine, thick, skin, SIDES, 460)];
  for (const s of [-1, 1]) parts.push(ball(0.0092, '#cbbd8c', [0.1375, 0.6600, s * 0.0165], [1, 1, 0.75], 22), ball(0.0064, '#040404', [0.1395, 0.6610, s * 0.0205], [1, 1, 0.75], 18),
    snake([0.999, 0.99, 0.975, 0.955, 0.93].map((t) => { const q = line.getPointAt(t), r = thick(t); return V(q.x, q.y - r * 0.30, s * r * 0.95); }), () => 0.0008, () => new T.Color('#3a2a22'), 8, 24), ball(0.0016, '#2a1c18', [0.1700, 0.6455, s * 0.0052], [1, 1, 1], 10));   // Maul und Nasenloch
  return bend(weld(T.mergeGeometries(parts)), (x, y) => [0, 0, 0, -100.01 - 10 * Math.max(0, y)]);   // siehe lean() im Shader
}

/** Delfin, schaut nach +z: dunkler Sattel unter der Rückenflosse, graue Flanke, heller Bauch, Streifen vom Auge zur Brustflosse */
function dolphin() {
  // Umriss von der Schnauze zur Schwanzwurzel: [z, halbe Breite, halbe Höhe, Mitte]
  const line = new T.CatmullRomCurve3([[1.125, 0.004, -0.056], [1.115, 0.020, -0.056], [1.07, 0.037, -0.053], [0.99, 0.047, -0.048], [0.91, 0.062, -0.040], [0.85, 0.095, -0.018], [0.78, 0.136, 0.010], [0.62, 0.178, 0.020], [0.35, 0.215, 0.012], [0.05, 0.219, 0.002], [-0.30, 0.172, 0.004], [-0.65, 0.096, 0.012], [-0.92, 0.042, 0.016], [-1.08, 0.022, 0.016]].map(([z, w, mid]) => V(w, mid, z)));
  const rings = 96, sides = 40, position = [], color = [], index = [], dark = new T.Color('#22313d'), grey = new T.Color('#6f8a99'), pale = new T.Color('#e4ece9'), out = new T.Color(), bell = (x, m, w) => Math.exp(-(((x - m) / w) ** 2));
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, { x: w, y: mid, z } = line.getPoint(t < 0.12 ? t * 0.8 : 0.096 + (t - 0.12) / 0.88 * 0.904), tall = 1 + 0.05 * smooth(z, 0.7, 0.3) + 0.35 * smooth(z, -0.45, -0.9);
    for (let k = 0; k <= sides; k++) {
      const a = k / sides * TAU - Math.PI / 2, c = Math.cos(a), h = Math.sin(a), melon = 1 + 0.10 * bell(z, 0.80, 0.07) * Math.max(0, h);   // Stirn
      position.push(c * w * (1 - 0.06 * h * h), mid + h * w * tall * melon, z);
      const wave = 0.035 * Math.sin(z * 8 + c * 2.5) + 0.02 * Math.sin(z * 19), cape = smooth(h, 0.62 - 0.62 * bell(z, 0.02, 0.36) - 0.25 * smooth(z, 0.5, 0.8) + wave, 0.80 - 0.62 * bell(z, 0.02, 0.36) - 0.25 * smooth(z, 0.5, 0.8) + wave);
      const belly = smooth(h, -0.18 + 0.12 * bell(z, 0.25, 0.4) - 0.45 * smooth(z, -0.35, -0.75) + wave, -0.42 + 0.12 * bell(z, 0.25, 0.4) - 0.45 * smooth(z, -0.35, -0.75) + wave), stripe = bell(h, -0.02 - 0.55 * smooth(z, 0.74, 0.46), 0.075) * smooth(z, 0.42, 0.50) * smooth(z, 0.80, 0.74);
      out.copy(grey).lerp(dark, 0.9 * cape).lerp(pale, belly).lerp(dark, 0.75 * stripe).lerp(dark, 0.45 * smooth(z, 0.93, 1.05) * smooth(h, 0.0, 0.3)).toArray(color, color.length);
      if (i && k) { const n = i * (sides + 1) + k, m = n - sides - 1; index.push(m - 1, m, n - 1, n - 1, m, n); }
    }
  }
  const trunk = new T.BufferGeometry(); trunk.setAttribute('position', new T.Float32BufferAttribute(position, 3)); trunk.setAttribute('color', new T.Float32BufferAttribute(color, 3)); trunk.setIndex(index);
  const blade = (at, tone = '#26353f') => { const g = wing(26, 14, at), c = g.attributes.color, q = new T.Color(tone); for (let i = 0; i < c.count; i++) c.setXYZ(i, q.r, q.g, q.b); return g; }, thin = (t, a) => [a * Math.sqrt(Math.max(0.02, 1 - t)), a * Math.sqrt(Math.max(0.02, 1 - t))];
  const parts = [soften(trunk.toNonIndexed()), blade((t) => [0.235 * t, 0.17 - 0.315 * t ** 1.45, -0.115 + 0.060 * Math.sin(Math.PI * t) - 0.045 * t, ...thin(t, 0.018)]).rotateZ(Math.PI / 2).translate(0, 0.200, 0.02),
    ball(0.013, '#10181e', [0, 0.1925, 0.66], [1.4, 0.22, 0.7], 12)];   // Blasloch
  for (const s of [-1, 1]) {
    parts.push(blade((t) => [s * 0.36 * t, 0.10 - 0.265 * t ** 1.3, -0.020 - 0.075 * Math.sin(Math.min(1, t * 2.2) * Math.PI / 2) - 0.080 * t * t, ...thin(t, 0.014)]).translate(0, 0.016, -1.05),
      blade((t) => [s * 0.36 * t, 0.080 - 0.20 * t ** 1.4, -0.080 - 0.050 * t, ...thin(t, 0.017)]).rotateZ(-s * 0.62).rotateY(s * 0.25).translate(s * 0.150, -0.105, 0.43),
      ball(0.0185, '#131a1f', [s * 0.134, 0.004, 0.745], [0.7, 0.85, 1.25], 16), ball(0.0125, '#050708', [s * 0.141, 0.005, 0.748], [0.7, 1, 1.1], 14), ball(0.0030, '#ffffff', [s * 0.1495, 0.0095, 0.7525], [1, 1, 1], 8),
      snake([V(s * 0.004, -0.064, 1.124), V(s * 0.030, -0.066, 1.085), V(s * 0.0465, -0.063, 0.99), V(s * 0.064, -0.054, 0.905), V(s * 0.099, -0.036, 0.845)], () => 0.0022, () => new T.Color('#10181e'), 6, 26));   // der lange, lächelnde Mund
  }
  return bend(weld(T.mergeGeometries(parts)), (x, y, z) => [0, 0.17 * smooth(z, 0.35, -1.1) + 0.02 * smooth(z, 0.4, 1.1), 0, z * 1.9]);
}

// ------------------------------------------------------------------------------------------------ Wer wann einzieht
const dummy = new T.Object3D(), tone = new T.Color(), at = (key) => CHAPTERS.indexOf(key);
/** Eine Krabbe auf ihrem Weg: kurze Sprints, dann bleibt sie stehen, winkt manchmal mit den Scheren, und vor der Drohne rennt sie weg und duckt sich in den Sand.
    way: Punkte (x, z), immer etwa quer zum Blick, denn Krabben laufen seitwärts */
class Stroller {
  constructor(way, size, seed) {
    const curve = new T.CatmullRomCurve3(way.map(([x, z]) => V(x, 0, z)));
    Object.assign(this, { curve, size, long: curve.getLength(), rnd: random(seed), s: 0.5, goal: 0.5, speed: 0, wait: seed % 3, wave: 0, waves: false, duck: 0, yaw: null, at: V(0, 0, 0), to: V(0, 0, 0) });
  }

  /** fear: Angst vor der Drohne, 0 bis 1. away: in welche Richtung des Wegs es von ihr weggeht */
  step(dt, fear, away) {
    const { long, rnd } = this, scared = fear > 0.25;
    if (scared && !this.scared) { this.goal = clamp(this.s + away * (0.6 + 0.5 * rnd()) / long, 0, 1); this.wait = 0; this.waves = false; }
    this.scared = scared;
    const left = (this.goal - this.s) * long;
    if (Math.abs(left) < 0.012) {
      this.speed = 0;
      this.wait -= dt;
      if (this.wait < 0 && !scared) {   // mal ein paar Schritte, mal ein ganzes Stück
        const far = (rnd() < 0.6 ? 0.12 + 0.2 * rnd() : 0.4 + 0.6 * rnd()) / long, way = this.s < 0.15 ? 1 : this.s > 0.85 ? -1 : rnd() < 0.5 ? -1 : 1;
        this.goal = clamp(this.s + way * far, 0, 1);
        this.wait = rnd() < 0.45 ? 0.25 + 0.5 * rnd() : 1.5 + 4 * rnd();
        this.waves = this.wait > 1.5 && rnd() < 0.55;
      }
    } else {
      this.speed += (Math.min(scared ? 1.15 : 0.55, Math.abs(left) * 7) - this.speed) * (1 - Math.exp(-dt * 12));
      this.s = clamp(this.s + Math.sign(left) * Math.min(Math.abs(left), this.speed * dt) / long, 0, 1);
    }
    const still = this.speed < 0.05, ease = 1 - Math.exp(-dt * 5);
    this.wave += (Number(still && this.waves && this.wait > 0.4) - this.wave) * ease;
    this.duck += (Number(still && scared) - this.duck) * ease;
    this.curve.getPointAt(this.s, this.at); this.curve.getTangentAt(this.s, this.to);
    const yaw = Math.atan2(-this.to.z, this.to.x);
    this.yaw = this.yaw === null ? yaw : this.yaw + (yaw - this.yaw) * (1 - Math.exp(-dt * 6));
  }
}

/** Ein Seepferdchen: hält sich fest, sieht sich um, dreht sich zur Drohne (dann steht der Halm dazwischen), wechselt den Halm und tanzt manchmal mit einem anderen */
class Horse {
  constructor(garden, stalk, seed) {
    Object.assign(this, { garden, stalk, seed, rnd: random(40 + seed), size: garden.size * [1, 0.82, 0.70][seed % 3], at: V(0, 0, 0), from: V(0, 0, 0), yaw: seed * 1.7, lean: 0, look: 0, nod: 0, low: 0, t: 1, long: 1, dance: null });
    this.wait = 12 + 30 * this.rnd();
    this.turn = this.yaw;
  }

  /** Wo der Halm in Griffhöhe gerade ist */
  grip(stalk, time, out, down = 0) {
    const { x, y, z, size, turn, i } = this.garden, [sx, sz, hold] = STALKS[stalk], h = hold * (1 - 0.45 * down), sway = Math.sin(time * 0.8 + i * 2 + h * 0.8) * swing(h), px = sx + 0.085 * sway, pz = sz + 0.05 * sway;
    return out.set(x + (px * Math.cos(turn) + pz * Math.sin(turn)) * size, y + h * size, z + (pz * Math.cos(turn) - px * Math.sin(turn)) * size);
  }

  /** Ort des Tiers, wenn sein Griff bei p liegt */
  hang(p) { const c = Math.cos(this.yaw) * GRIP.x * this.size, s = Math.sin(this.yaw) * GRIP.x * this.size; return p.set(p.x - c, p.y - GRIP.y * this.size, p.z + s); }

  step(dt, time, drones, calm) {
    const { rnd, garden } = this, drone = drones.reduce((a, b) => (!a || Math.hypot(b[0] - garden.x, b[1] - garden.z) < Math.hypot(a[0] - garden.x, a[1] - garden.z) ? b : a), null);
    const far = drone ? Math.hypot(drone[0] - this.at.x, drone[1] - this.at.z) : 99, shy = smooth(far, 3.2, 1.6), ease = (k) => 1 - Math.exp(-dt * k), to = V(0, 0, 0);
    const face = (goal, k) => { this.yaw += Math.atan2(Math.sin(goal - this.yaw), Math.cos(goal - this.yaw)) * ease(k); };
    if (this.dance) {   // Zwei steigen nebeneinander auf und drehen sich umeinander
      const d = this.dance, q = (d.t += dt * 0.5) / 13, a = d.side * Math.PI + d.t * 0.42, r = 0.17 * garden.size;
      if (q >= 1) { this.dance = null; this.leave(d.back); }
      else {
        to.set(garden.x + Math.cos(a) * r, garden.y + (0.78 + 0.16 * Math.sin(d.t * 0.5)) * garden.size, garden.z + Math.sin(a) * r);
        this.at.lerpVectors(this.from, to, smooth(q, 0, 0.22));
        face(Math.atan2(Math.sin(a), -Math.cos(a)), 2.2);
        this.lean += (-0.10 * Math.sin(d.t * 1.1) - this.lean) * ease(2); this.look += (0 - this.look) * ease(3); this.nod += (0.14 * Math.sin(d.t * 1.6 + d.side) - this.nod) * ease(4);
        return;
      }
    }
    if (this.t < 1) {   // unterwegs: aufrecht, etwas nach vorn geneigt, in einem Bogen
      this.t = Math.min(1, this.t + dt / this.long);
      const k = smooth(this.t, 0, 1), was = this.at.clone();
      this.hang(this.grip(this.stalk, time, to));
      this.at.lerpVectors(this.from, to, k); this.at.y += 0.24 * garden.size * Math.sin(Math.PI * k) + 0.012 * Math.sin(time * 2.6 + this.seed);
      const gx = to.x - this.from.x, gz = to.z - this.from.z;
      face(this.t < 0.75 ? Math.atan2(-gz, gx) : this.turn, 2);
      this.lean += (-0.30 * Math.sin(Math.PI * this.t) - this.lean) * ease(3); this.look += (0 - this.look) * ease(2); this.nod += (0.10 - this.nod) * ease(2);
      if (this.t === 1) { this.wait = 25 + 50 * rnd(); this.from.copy(was); }
      return;
    }
    // Es hält sich fest. Ist die Drohne nah, dreht es sich zu ihr hin: So steht der Halm dazwischen, und es rutscht tiefer
    this.low += (shy - this.low) * ease(shy > this.low ? 3 : 0.8);
    const wander = this.turn + 0.55 * Math.sin(time * 0.13 + this.seed * 2.1) + 0.25 * Math.sin(time * 0.31 + this.seed);
    face(shy > 0.05 && drone ? Math.atan2(-(drone[1] - this.at.z), drone[0] - this.at.x) : wander, shy > 0.05 ? 4 : 1);
    this.hang(this.grip(this.stalk, time, this.at, this.low));
    this.lean += (0.05 * Math.sin(time * 0.8 + garden.i * 2) - this.lean) * ease(3);
    const glance = Math.sin(time * 0.29 + this.seed * 3), peek = smooth(Math.abs(glance), 0.45, 0.75) * Math.sign(glance) * 0.60;   // sieht mal nach links, mal nach rechts
    this.look += (peek * (1 - shy) - this.look) * ease(2.5); this.nod += (0.09 * Math.sin(time * 0.53 + this.seed) - this.nod) * ease(2);
    if (calm || shy > 0.05 || (this.wait -= dt) > 0) return;
    this.wait = 20 + 40 * rnd();
    const free = STALKS.findIndex((_, k) => garden.herd.every((h) => h.stalk !== k)), mate = garden.herd.find((h) => h !== this && !h.dance && h.t === 1 && h.low < 0.05);
    if (mate && rnd() < 0.35 && garden.herd.every((h) => !h.dance && h.t === 1)) for (const [side, h] of [this, mate].entries()) { h.dance = { t: 0, side, back: h.stalk }; h.from.copy(h.at); }
    else if (free >= 0 && garden.herd.every((h) => !h.dance)) this.leave(free);
  }

  leave(stalk) { this.stalk = stalk; this.from.copy(this.at); this.t = 0; this.turn = this.rnd() * TAU; this.long = 5 + 2.5 * this.rnd(); }
}

export class Residents {
  /** env: die Umgebung mit height und anemones, turtle: die Schildkröte aus visitors.js */
  constructor(env, turtle) {
    this.env = env;
    this.group = new T.Group();
    env.group.add(this.group);
    const skinned = (more) => seaMaterial(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.52, metalness: 0.05, side: T.DoubleSide }), { caustics: '0.6', ...more,
      vertexHead: `attribute vec4 aBend; attribute vec2 aLife;
        // Röhrenaal: ein weiches S in der Strömung, jeder anders, dazu eine Welle, die langsam an ihm hinaufläuft. h: Höhe über dem Sand
        vec3 lean(float h, float beat, float who) { float a = sin(who * 2.4), b = cos(who * 1.7), up = smoothstep(0.02, 0.30, h); return vec3(h * h * (0.20 + 0.16 * a) - 0.050 * up * sin(h * (7.0 + 1.6 * b) + 0.5 * a) + 0.020 * up * sin(beat * 0.8 - h * 7.0), -0.10 * h * h * h, up * (0.060 * a * sin(h * 7.5 + b * 2.0) + 0.030 * sin(beat * 0.55 - h * 6.0 + who))); }`, vertex: 'transformed += aBend.w < -90.0 ? lean(-aBend.w * 0.1 - 10.0, aLife.x, floor(aLife.y * 0.1)) : aBend.w > 90.0 ? aBend.xyz * floor(aLife.y * 0.1) * 0.1 * (0.6 + 0.4 * sin(aLife.x * 0.42 + aBend.w)) : aBend.w > 45.0 ? aBend.xyz * sin(uTime * 31.0 + aBend.w) : aBend.xyz * sin(aLife.x + aBend.w) * mod(aLife.y, 10.0);' });
    this.material = skinned({ skin: `if (vWear.z > 0.002) { ${SCALY(0.0062)} } else { ${FLESH(4.0, 0.7)} ${MARINE(2.4, 0.9)} }` }); this.shelled = skinned({ skin: CHITIN(150), fragmentHead: GRAINS });   // um 60 herum flattern feine Flossen, ab 90 sind es die Scheren einer Krabbe, die sie zum Winken hebt
    this.kinds = [];
    this.near = [];   // Drohnen, in den Maßen der Umgebung
    this.chapter = null;
    this.clock = 20;
    const ground = (x, z) => env.height(x, z);

    // Ihre Wege sind bei jeder Feldgröße und in jedem Abschnitt frei: rechts vor dem Lager, links neben den Ladeplätzen und hinten links am Hof
    const crabs = [[[[4.70, 3.02], [5.3, 2.82], [5.95, 3.10]], 0.80], [[[-6.10, 1.15], [-5.6, 1.0], [-5.08, 1.25]], 0.85], [[[-5.0, -5.22], [-4.3, -5.0], [-3.68, -5.22]], 0.92]].map(([way, size], i) => new Stroller(way, size, 7 + i * 5));
    this.add('first_move', crab(), crabs.length, (i, time, life, dt) => {
      const c = crabs[i], fear = this.fear(c.at.x, c.at.z, 2.4), near = this.near.reduce((a, b) => (a && Math.hypot(a[0] - c.at.x, a[1] - c.at.z) < Math.hypot(b[0] - c.at.x, b[1] - c.at.z) ? a : b), null);
      c.step(dt, fear, near && (near[0] - c.at.x) * c.to.x + (near[1] - c.at.z) * c.to.z > 0 ? -1 : 1);
      dummy.position.set(c.at.x, ground(c.at.x, c.at.z) + (rich.on ? -0.032 : 0.012) - 0.055 * c.duck, c.at.z);
      dummy.rotation.set((ground(c.at.x, c.at.z - 0.1) - ground(c.at.x, c.at.z + 0.1)) * 5, c.yaw, 0);
      life[0] = time * 15 + i * 3; life[1] = Math.min(1.4, c.speed * 2.6) + 10 * Math.round(c.wave * 10);
      return c.size;
    }, ['#ffffff', '#ffd9b0', '#ffb0a0'], 'Krabben');

    // Clownfische bleiben dicht an ihrer Anemone. Je zwei Große und Kleine, sie stehen über den Armen, watscheln ein Stück und schlüpfen immer wieder hinein
    const homes = env.anemones, CLOWNS = [[0, 1.0], [1, 0.95], [2, 1.05], [0, 0.70], [1, 0.62], [2, 0.74], [2, 0.48]], spot = V(0, 0, 0), next = V(0, 0, 0);
    const hover = (i, t, out) => {
      const [x, y, z, s] = homes[CLOWNS[i][0]], shy = this.fear(x, z, 3.0), nap = smooth(Math.sin(t * 0.23 + i * 2.3) + 0.35 * Math.sin(t * 0.61 + i), 0.72, 1.05), deep = Math.max(shy, nap);
      // Wer dieselbe Anemone bewohnt, zieht gemeinsam herum und bleibt sich gegenüber: So schwimmt keiner durch den anderen
      const h = CLOWNS[i][0], mates = CLOWNS.flatMap(([q], k) => (q === h ? [k] : [])), slot = mates.indexOf(i) / mates.length * TAU, a = h * 2.4 + slot + Math.sin(t * 0.21 + h) * 1.6 + Math.sin(t * 0.093 + h * 3) * 2.2 + 0.30 * Math.sin(t * 0.37 + i * 2.1), r = (0.25 + 0.05 * Math.sin(t * 0.47 + i * 1.7)) * s * (1 - 0.50 * deep);
      return out.set(x + Math.cos(a) * r, y + s * (0.50 + 0.07 * Math.sin(t * 0.55 + i * 1.7) + 0.05 * (i % 3) - 0.20 * deep), z + Math.sin(a) * r * 0.85);
    };
    const facing = CLOWNS.map(() => null);
    this.add('first_drill', clown(), CLOWNS.length, (i, time, life, dt) => {
      hover(i, time, spot); hover(i, time + 0.12, next);
      const go = next.clone().sub(spot), speed = Math.hypot(go.x, go.z) / 0.12, want = speed > 0.03 ? Math.atan2(go.x, go.z) : facing[i] ?? 0;
      facing[i] = facing[i] === null ? want : facing[i] + Math.atan2(Math.sin(want - facing[i]), Math.cos(want - facing[i])) * (1 - Math.exp(-dt * 3.5));
      const beat = time * (7.5 + (i % 3)) + i * 2;
      dummy.position.copy(spot);
      dummy.rotation.set(clamp(-go.y * 3, -0.45, 0.45), facing[i] + 0.10 * Math.sin(beat + 0.8), 0.13 * Math.sin(beat * 0.5));   // der watschelnde Gang
      life[0] = beat; life[1] = 0.8 + Math.min(0.7, speed * 1.4);
      return CLOWNS[i][1] * 0.95;
    });

    // Seepferdchen: zwei Gärten mit je vier Halmen und drei Tieren. Ab und zu lässt eins los und schwimmt aufrecht zum freien Halm
    const gardens = [[6.17, -2.60, 0.88, -0.35], [-5.75, -1.9, 0.82, 0.5]].map(([x, z, size, turn], i) => ({ x, z, y: ground(x, z), size, turn, i })), herd = gardens.flatMap((garden, i) => [0, 1, 2].map((k) => new Horse(garden, k, i * 3 + k)));
    this.horses = herd;
    for (const g of gardens) g.herd = herd.filter((h) => h.garden === g);
    this.add('counting', stalks(), gardens.length, (i, time, life) => {
      const { x, y, z, size, turn } = gardens[i];
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, turn, 0);
      life[0] = time * 0.8 + i * 2; life[1] = 1;
      return size;
    }, ['#ffffff'], 'Halme');
    const [horse, head] = seahorse(), tints = ['#f0a02c', '#e0608a', '#9a86ea', '#e8c83c', '#e87a3c', '#6fb8a8'];
    this.add('counting', horse, herd.length, (i, time, life, dt) => {
      const h = herd[i];
      h.step(dt, time, this.near, this.calm);
      dummy.position.copy(h.at); dummy.rotation.set(0, h.yaw, h.lean, 'YZX');
      life[0] = time * 1.7 + i; life[1] = 1;
      return h.size;
    }, tints, 'Seepferdchen');
    this.add('counting', head, herd.length, (i, time, life) => {
      const h = herd[i];
      dummy.rotation.set(0, h.yaw, h.lean, 'YZX');
      dummy.position.copy(NECK).multiplyScalar(h.size).applyEuler(dummy.rotation).add(h.at);
      dummy.rotation.set(0, h.yaw + h.look, h.lean * 0.4 + h.nod, 'YZX');
      life[0] = Math.sin(time * 0.37 + i * 2) * 3; life[1] = 1;
      return h.size;
    }, tints, 'Seepferdchen');

    this.octopus = new Octopus(env);   // hat eigene Felsen, siehe octopus.js

    const eels = Array.from({ length: 15 }, (_, i) => { const a = i * 2.39996, r = 0.24 * Math.sqrt(i) + 0.05; return [4.25 + Math.cos(a) * r * 0.58, -6.42 + Math.sin(a) * r * 0.70, 0.72 + (i * 7 % 5) * 0.09, 0]; });
    const plain = eel(); plain.userData.better = spotted;
    this.add('radio_2', plain, eels.length, (i, time, life, dt) => {
      const e = eels[i], [x, z, size] = e, dive = Math.max(this.fear(x, z, 3.4), Math.sin(time * 0.31 + i * 1.9) > 0.96 ? 1 : 0);
      e[3] += (dive - e[3]) * (1 - Math.exp(-dt * (dive > e[3] ? 9 : 1.1)));   // schnell weg, vorsichtig zurück
      dummy.position.set(x, ground(x, z) - e[3] * 0.72 * size * 1.05, z);
      dummy.rotation.set(0, 2.7 + 0.35 * Math.sin(time * 0.25 + i), 0);
      life[0] = time * 1.6 + x * 1.3; life[1] = 1 + 10 * i;
      return size * 1.05;
    }, ['#ffffff'], 'Röhrenaale');

    // Die Schildkröte kommt wieder und dreht ihre Runden hinter dem Feld
    this.turtle = turtle.clone();
    this.turtle.visible = true;
    this.track = env.lane((q) => { const t = q * TAU * 2; return [1.2 + Math.cos(t) * 6.6, 2.35 + Math.sin(t * 2.5) * 0.5, -8.6 + Math.sin(t) * 2.7]; }, { margin: 1.0, low: 1.2 });
    this.home = { from: at('mussel_bed'), size: 0, group: new T.Group() };
    this.home.group.add(this.turtle);
    this.home.group.visible = false;
    this.group.add(this.home.group);

    const pod = env.lane((t) => [-13 + 26 * t, 3.9 + Math.sin(t * 9) * 0.4, -10.9 + Math.sin(t * 5) * 1.6], { margin: 1.5, low: 1.6, loop: false, count: 80 });
    this.add('part_pearls', dolphin(), 3, (i, time, life) => {
      const q = ((time + 6) % 44) / 13 - i * 0.075, side = Math.floor((time + 6) / 44) % 2 ? -1 : 1;   // alle 44 Sekunden zieht die Gruppe vorbei
      if (q < 0 || q > 1) return 0;
      const free = (t) => { const p = pod.at(side > 0 ? t : 1 - t); p[1] += (i - 1) * 0.55 + Math.sin(t * 9 + i) * 0.3; p[2] -= (i - 1) * 1.1; return p; };
      // Sein Körper ist länger als jeder Knick der Bahn: Er folgt ihrem weichen Mittel und zeigt von dort, wo sein Schwanz ist, dorthin, wo er gleich ist
      const soft = (t) => { const sum = [0, 0, 0]; for (let k = -3; k <= 3; k++) { const p = free(t + k * 0.022), w = (4 - Math.abs(k)) / 16; for (let n = 0; n < 3; n++) sum[n] += p[n] * w; } return sum; };
      const back = soft(q - 0.03), front = soft(q + 0.03), here = dummy.position.set(...soft(q));
      dummy.lookAt(here.x + front[0] - back[0], here.y + front[1] - back[1], here.z + front[2] - back[2]);
      // Ein paar kräftige Schläge, dann gleiten sie. In der Kurve legen sie sich schräg, ab und zu rollt sich einer auf die Seite
      const pace = time * 0.62 + i * 2.1, turn = (front[2] - 2 * here.z + back[2]) * side; dummy.rotateZ(Math.max(-0.6, Math.min(0.6, turn * 7)) + 1.1 * smooth(Math.sin(time * 0.37 + i * 2.4), 0.80, 0.98));
      life[0] = time * 5.2 + 1.5 * Math.sin(pace) + i * 1.3; life[1] = 0.40 + 0.95 * smooth(Math.sin(pace + 0.9), -0.45, 0.55);
      return smooth(q, 0, 0.06) * smooth(q, 1, 0.94) * (i === 2 ? 0.72 : 1.08);
    });
  }

  /** Tiefsee: Seepferdchen in den Farben, die es im Meer wirklich gibt */
  refine(on) {
    const wild = ['#cdb08a', '#d8a888', '#c9bba0', '#efe3b8', '#cf9276', '#bfb98e'];
    for (const { mesh, count, name, colors } of this.kinds) if (name === 'Seepferdchen') { for (let i = 0; i < count; i++) mesh.setColorAt(i, tone.set((on ? wild : colors)[i % 6])); mesh.instanceColor.needsUpdate = true; }
  }

  add(from, geometry, count, step, colors = ['#ffffff'], name = '') {
    const mesh = new T.InstancedMesh(geometry, name === 'Krabben' ? this.shelled : this.material, count), life = new T.InstancedBufferAttribute(new Float32Array(count * 2), 2);
    life.setUsage(T.DynamicDrawUsage);
    geometry.setAttribute('aLife', life);
    for (let i = 0; i < count; i++) mesh.setColorAt(i, tone.set(colors[i % colors.length]));
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.visible = false;
    this.group.add(mesh);
    this.kinds.push({ from: at(from), size: 0, mesh, life, step, count, name, colors });
  }

  /** 0 bis 1: wie nah eine Drohne ist */
  fear(x, z, far) { let k = 0; for (const [dx, dz] of this.near) k = Math.max(k, 1 - Math.hypot(x - dx, z - dz) / far); return smooth(k, 0.12, 0.45); }

  /** Beim ersten Mal sind alle schon da, danach kommen neue Tiere langsam dazu. */
  set(chapter) {
    if (this.chapter === null) { for (const k of [...this.kinds, this.home]) k.size = Number(chapter >= k.from); this.octopus.size = Number(chapter >= at('ping')); }
    this.chapter = chapter;
  }

  /** drones: Plätze der Drohnen in der Szene, scale: Größe der Umgebung */
  update(dt, drones, scale, slow) {
    this.near = drones.map(([x, z]) => [x / scale, z / scale]);
    const time = this.clock += dt * (slow ? 0.35 : 1);
    const pair = [0, 0];
    this.calm = slow;
    for (const kind of this.kinds) {
      kind.size = clamp(kind.size + (this.chapter >= kind.from ? dt : -dt) / 2.4, 0, 1);
      const { mesh, life } = kind, grown = kind.size * kind.size * (3 - 2 * kind.size);
      if (!(mesh.visible = grown > 0)) continue;
      for (let i = 0; i < kind.count; i++) {
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(Math.max(1e-4, kind.step(i, time, pair, dt) * grown));
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        life.setXY(i, pair[0], pair[1]);
      }
      mesh.instanceMatrix.needsUpdate = life.needsUpdate = true;
    }
    this.octopus.update(dt, this.near, slow, this.chapter >= at('ping'));
    const { home, turtle } = this;
    home.size = clamp(home.size + (this.chapter >= home.from ? dt : -dt) / 2.4, 0, 1);
    if ((home.group.visible = home.size > 0)) {
      const way = (t) => this.track.at(t / TAU / 2), t = time * 0.085;
      home.group.position.set(...way(t));
      dummy.position.set(...way(t));
      dummy.lookAt(...way(t + 0.03));
      home.group.quaternion.copy(dummy.quaternion);
      home.group.scale.setScalar(1.15 * home.size);
      turtle.scale.setScalar(1);
      turtle.position.set(0, 0, 0);
      paddling(turtle.children.slice(1, 3), turtle.children.slice(3, 5), time + 1.7);
      turtle.rotation.set(Math.cos((time + 1.7) * 2.0) * -0.035, 0, -0.22);
    }
  }
}
