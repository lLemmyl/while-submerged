// Tiere, die nach und nach ans Spielfeld ziehen und dann bleiben: eine Art je Abschnitt, siehe `from` unten.
// Alle benutzen dasselbe Material. Wie sich ein Tier bewegt, steckt in seiner Form: Jede Ecke kennt ihren Ausschlag (aBend),
// jedes Tier bringt seine Uhr mit (aLife). So kostet eine neue Art keinen neuen Shader.
import * as T from '../vendor/three.js';
import { CHAPTERS } from './meridian.js';
import { part, random, weld } from './models.js';
import { body, fbm, fin, fish, grass } from './nature.js';
import { seaMaterial } from './shaders.js';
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
  const out = g.toNonIndexed();
  out.computeVertexNormals();
  return out;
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
  const shell = part(new T.SphereGeometry(1, 26, 14), '#fff'), p = shell.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), rim = 1 + 0.05 * Math.cos(Math.atan2(z, x) * 14) * smooth(1 - Math.abs(y), 0.3, 0.9);
    p.setXYZ(i, x * 0.155 * rim * (1 + z * 0.12), y * (y > 0 ? 0.075 : 0.045) + 0.085 + 0.006 * fbm(x * 4, y * 4, z * 4), z * 0.115 * rim);
  }
  shell.computeVertexNormals();
  paint(shell, (x, y, z) => mix('#e9c9a0', mix('#c2391c', '#7a1f12', smooth(fbm(x * 16, 3, z * 16), -0.05, 0.3)), smooth(y, 0.07, 0.10)));
  const p2 = [shell], red = () => (t) => mix('#8f2512', '#d9552c', t);
  for (const s of [-1, 1]) {
    p2.push(snake([V(s * 0.045, 0.12, 0.095), V(s * 0.05, 0.155, 0.115), V(s * 0.052, 0.185, 0.12)], () => 0.009, red(), 6, 6), ball(0.017, '#0a0708', [s * 0.053, 0.197, 0.122]));
    p2.push(snake([V(s * 0.12, 0.08, 0.06), V(s * 0.215, 0.10, 0.10), V(s * 0.225, 0.095, 0.17), V(s * 0.17, 0.085, 0.215)], (t) => 0.02 + 0.008 * Math.sin(t * 9) ** 2, red(), 7, 10));
    // Schere: ein dicker und ein beweglicher Finger
    p2.push(ball(1, '#d4502a', [s * 0.15, 0.09, 0.235], [0.05, 0.036, 0.042], 16),
      snake([V(s * 0.155, 0.095, 0.255), V(s * 0.135, 0.10, 0.31), V(s * 0.09, 0.095, 0.335)], (t) => 0.023 * (1 - t * 0.85), (t) => mix('#d4502a', '#f0d9b8', t), 6, 6),
      snake([V(s * 0.115, 0.085, 0.245), V(s * 0.085, 0.085, 0.285), V(s * 0.075, 0.09, 0.325)], (t) => 0.018 * (1 - t * 0.85), (t) => mix('#d4502a', '#f0d9b8', t), 6, 6));
    for (let i = 0; i < 4; i++) {
      const z = 0.045 - i * 0.042, out = 1 - Math.abs(i - 1.3) * 0.08;
      p2.push(snake([V(s * 0.12, 0.08, z), V(s * 0.22 * out, 0.145, z * 1.7 - 0.01), V(s * 0.275 * out, 0.10, z * 2.3 - 0.02), V(s * 0.315 * out, 0.0, z * 2.9 - 0.03)], (t) => 0.0155 - 0.012 * t, red(), 5, 7));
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

/** Zwei Seepferdchen halten sich an einem Halm fest. */
function seahorse(color, belly) {
  const tone = (t, up) => mix(color, belly, 0.35 + 0.35 * Math.cos(t * 150) * smooth(t, 0.08, 0.2)), parts = [];
  parts.push(snake([V(0.075, 0.50, 0), V(0.02, 0.535, 0), V(-0.025, 0.49, 0), V(-0.012, 0.41, 0), V(0.03, 0.33, 0), V(0.025, 0.24, 0), V(-0.025, 0.16, 0), V(-0.03, 0.08, 0), V(0.02, 0.025, 0.012), V(0.075, 0.05, 0.02), V(0.07, 0.10, 0.0), V(0.03, 0.09, -0.015)],
    (t) => (0.022 + 0.026 * Math.exp(-(((t - 0.07) / 0.05) ** 2)) + 0.040 * Math.exp(-(((t - 0.31) / 0.12) ** 2)) - 0.013 * smooth(t, 0.5, 1)) * (1 + 0.09 * Math.cos(t * 150) * smooth(t, 0.1, 0.2)), tone, 10, 96));
  parts.push(snake([V(0.07, 0.508, 0), V(0.115, 0.488, 0), V(0.15, 0.473, 0)], (t) => 0.015 - 0.005 * Math.sin(t * Math.PI), tone, 9, 8), ball(0.014, belly, [0.153, 0.472, 0]));
  for (const s of [-1, 1]) parts.push(ball(0.013, '#f3e3b0', [0.045, 0.528, s * 0.030]), ball(0.009, '#060606', [0.048, 0.529, s * 0.038]));
  for (let i = 0; i < 4; i++) parts.push(snake([V(0.028 - i * 0.022, 0.56, 0), V(0.022 - i * 0.028, 0.60 - i * 0.008, 0)], (t) => 0.009 * (1 - t * 0.7), () => new T.Color(belly), 5, 3));
  parts.push(fin([[0, 0.055], [-0.062, 0.045], [-0.075, 0.0], [-0.062, -0.045], [0, -0.055]], belly, { at: [-0.014, 0.335, 0] }, 0.004));
  return parts;
}
function seahorses() {
  const parts = [];
  for (const [dx, y, dz, turn, k, a, b] of [[0, 0.16, 0, 0.25, 1, '#d98a1e', '#ffe08a'], [0.34, 0.34, 0.14, 2.7, 0.82, '#c24a6e', '#ffc0c8'], [-0.33, 0.05, 0.2, -0.5, 0.68, '#7a6ad0', '#d8ceff']]) {
    const m = new T.Matrix4().compose(V(dx, y, dz), new T.Quaternion().setFromEuler(new T.Euler(0, turn, 0)), V(k, k, k)), hold = V(0.045, 0.06, 0).applyMatrix4(m);
    for (const g of seahorse(a, b)) parts.push(g.applyMatrix4(m));
    parts.push(snake([V(hold.x + 0.02, -0.12, hold.z), V(hold.x, hold.y * 0.5, hold.z), hold, V(hold.x - 0.015, hold.y + 0.45, hold.z - 0.01), V(hold.x + 0.03, hold.y + 0.85, hold.z)], (t) => 0.013 - 0.010 * t, (t) => mix('#1d4a22', '#6fae3a', t), 5, 12));
  }
  const tuft = weld(grass(4)).toNonIndexed(); tuft.deleteAttribute('uv');
  parts.push(paint(tuft.scale(0.75, 0.75, 0.75), (x, y, z, c) => c.multiply(new T.Color('#4f8a35'))));
  return bend(weld(T.mergeGeometries(parts)), (x, y) => { const h = Math.max(0, y) ** 1.5; return [0.085 * h, 0, 0.05 * h, y * 0.8]; });
}

/** Krake auf einem Felsen. Fels, Haut und Arme rechnen mit derselben Oberfläche, deshalb liegt alles wirklich auf. sand(x, z) = Höhe des Bodens um ihn herum. */
function octopus(sand) {
  const parts = [], spot = (x, y, z, base = '#c9572f') => mix(mix(base, '#f0a15a', smooth(fbm(x * 9, y * 9, z * 9), 0.0, 0.3)), '#6a1f1c', smooth(fbm(x * 21 + 4, y * 21, z * 21), 0.05, 0.3) * 0.8);
  /** Punkt auf dem Fels: down = Winkel ab der Spitze, a = Richtung, off = Abstand zur Oberfläche */
  const rock = (down, a, off = 0) => {
    const x = Math.sin(down) * Math.cos(a), y = Math.cos(down), z = Math.sin(down) * Math.sin(a), r = 1 + 0.16 * fbm(x * 1.7 + 3, y * 1.7, z * 1.7) + 0.05 * fbm(x * 5, y * 5 + 7, z * 5);
    return V(x * (0.44 * r + off), y * (0.40 * r + off), z * (0.38 * r + off));
  };
  const stone = part(new T.SphereGeometry(1, 48, 34), '#fff'), q = stone.attributes.position;
  for (let i = 0; i < q.count; i++) q.setXYZ(i, ...rock(Math.acos(clamp(q.getY(i), -1, 1)), Math.atan2(q.getZ(i), q.getX(i))).toArray());
  stone.computeVertexNormals();
  parts.push(paint(stone, (x, y, z) => mix(mix('#5a5f63', '#8b8a80', smooth(fbm(x * 6, y * 6, z * 6), -0.2, 0.3)), '#5d7a3e', smooth(fbm(x * 4 + 9, y * 4, z * 4) + y * 0.35, 0.12, 0.42) * 0.85)));
  for (let i = 0; i < 16; i++) { const at = rock(0.95 + 0.7 * ((i * 0.37) % 1), i * 2.39996, 0.004); parts.push(ball(1, i % 3 ? '#a89f8a' : '#8d8371', at.toArray(), [0.009 + 0.004 * (i % 3), 0.008, 0.009 + 0.004 * (i % 3)], 7)); }   // Seepocken
  // Mantel: ein weicher Sack, der nach hinten hängt
  const top = rock(0, 0).y, head = part(new T.SphereGeometry(1, 40, 28), '#fff'), p = head.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), up = smooth(y, -0.9, 0.7), wide = 0.105 + 0.075 * up;
    p.setXYZ(i, x * wide + 0.004 * fbm(x * 8, y * 8, z * 8), top + 0.115 + y * 0.155 - 0.05 * smooth(-z, 0.2, 1) * up, z * wide * 1.12 - 0.15 * up);
  }
  head.computeVertexNormals();
  parts.push(paint(head, (x, y, z) => spot(x, y, z)));
  const eye = top + 0.115;
  for (const s of [-1, 1]) parts.push(ball(0.047, '#b0502c', [s * 0.083, eye, 0.055]), ball(0.031, '#d9a838', [s * 0.096, eye + 0.010, 0.078]), ball(1, '#050505', [s * 0.102, eye + 0.014, 0.103], [0.018, 0.0075, 0.009]),
    snake([V(s * 0.05, eye + 0.030, 0.082), V(s * 0.088, eye + 0.047, 0.092), V(s * 0.125, eye + 0.030, 0.070)], () => 0.014, () => new T.Color('#b0502c'), 7, 8));   // schweres Lid
  parts.push(snake([V(0.09, top + 0.06, -0.02), V(0.145, top + 0.07, 0.02), V(0.165, top + 0.085, 0.05)], (t) => 0.026 - 0.008 * t, () => new T.Color('#a8472a'), 9, 8));   // Atemrohr
  // Acht Arme: liegen am Fels an, laufen auf den Sand aus und rollen sich dort ein
  const arms = Array.from({ length: 8 }, (_, i) => ({ a: (i + 0.5) / 8 * TAU + 0.10 * Math.sin(i * 2.7), turn: (i % 2 ? 1 : -1) * (0.30 + 0.22 * Math.cos(i * 1.7)), far: 0.10 + 0.13 * (0.5 + 0.5 * Math.sin(i * 2.4)) }));
  const thick = (t) => 0.050 * (1 - t) ** 0.75 + 0.008, floor = (at, up = 0) => at.setY(Math.max(at.y, sand(at.x, at.z) + 0.022 + up));
  arms.forEach(({ a, turn, far }, i) => {
    const way = [];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8, down = 0.16 + 1.30 * t, b = a + turn * t * t + 0.13 * Math.sin(t * 8 + i), at = rock(down, b, thick(t * 0.62) * 0.72);
      way.push(floor(at, thick(0.6)));
    }
    const foot = way[8], out = V(Math.cos(a + turn), 0, Math.sin(a + turn)), side = V(-out.z, 0, out.x).multiplyScalar(Math.sign(turn)), on = (u, v, y) => way.push(foot.clone().addScaledVector(out, u).addScaledVector(side, v).setY(-9)) && floor(way.at(-1), y);
    on(far * 0.6, 0.02, 0.012); on(far, 0.07, 0.008); on(far + 0.02, 0.135, 0.010); on(far - 0.035, 0.165, 0.024); on(far - 0.065, 0.125, 0.040); on(far - 0.035, 0.095, 0.050);
    parts.push(snake(way, thick, (t, up) => mix('#f3c9a6', spot(Math.cos(a) + t, up, i), smooth(up, -0.55, -0.05)), 10, 54));
  });
  // Haut zwischen den Armen, am weitesten dort, wo ein Arm liegt
  const web = new T.PlaneGeometry(1, 1, 96, 12), w = web.attributes.position;
  for (let i = 0; i < w.count; i++) {
    const a = (w.getX(i) + 0.5) * TAU, t = 0.5 - w.getY(i), near = Math.max(...arms.map((arm) => Math.cos(clamp((((a - arm.a + Math.PI) % TAU + TAU) % TAU - Math.PI) * 4, -Math.PI, Math.PI)))), at = rock(0.05 + t * (0.60 + 0.24 * near), a, 0.075 * (1 - t) ** 1.4 + 0.006 + 0.016 * Math.max(0, near) * (1 - t));
    w.setXYZ(i, at.x, at.y, at.z);
  }
  web.computeVertexNormals();
  parts.push(paint(part(web, '#fff'), (x, y, z) => spot(x, y, z, '#bf4f2b')));
  return bend(weld(T.mergeGeometries(parts)), (x, y, z) => {
    const r = Math.hypot(x, z), a = Math.atan2(z, x);
    if (y > top + 0.13) return [x * 0.10, 0.010, (z + 0.12) * 0.10, 0];   // atmen
    const tip = smooth(r, 0.54, 0.66);   // was am Fels liegt, bleibt liegen, nur die Spitzen spielen
    return [-Math.sin(a) * 0.030 * tip, 0.012 * tip, Math.cos(a) * 0.030 * tip, a * 3 - r * 7];
  });
}

/** Röhrenaal: steht im Sand und schaut in die Strömung */
function eel() {
  const skin = (t, up) => mix('#c4bca4', '#2c2a34', smooth(Math.abs(Math.sin(t * 22 + up * 1.2)), 0.72, 0.9));
  const parts = [snake([V(0, -0.35, 0), V(0, 0.1, 0), V(0.01, 0.42, 0), V(0.05, 0.60, 0), V(0.115, 0.655, 0), V(0.17, 0.645, 0)], (t) => 0.021 + 0.009 * smooth(t, 0.75, 0.92) - 0.012 * smooth(t, 0.95, 1), skin, 7, 26)];
  for (const s of [-1, 1]) parts.push(ball(0.0125, '#f4e7b0', [0.135, 0.667, s * 0.022]), ball(0.008, '#050505', [0.139, 0.670, s * 0.029]));
  return bend(weld(T.mergeGeometries(parts)), (x, y) => { const h = Math.max(0, y); return [0.10 * h * h, 0, 0.13 * h * h, -h * 3]; });
}

/** Delfin, schaut nach +z */
function dolphin() {
  const back = '#3f5866', parts = [
    body([[1.12, 0.012, 0.012, -0.055], [1.08, 0.040, 0.034, -0.052], [0.93, 0.056, 0.044, -0.045], [0.86, 0.085, 0.075, -0.025], [0.78, 0.135, 0.140, 0.012], [0.62, 0.175, 0.185, 0.02], [0.35, 0.215, 0.225, 0.01], [0.05, 0.215, 0.230, 0], [-0.30, 0.165, 0.185, 0.005],
      [-0.65, 0.092, 0.115, 0.012], [-0.92, 0.042, 0.062, 0.016], [-1.05, 0.026, 0.034, 0.016]], back, '#dfe8e8', 30),
    fin([[0, 0.10], [0.14, 0.05], [0.34, -0.14], [0.10, -0.08], [0, -0.035], [-0.10, -0.08], [-0.34, -0.14], [-0.14, 0.05]], back, { at: [0, 0.016, -1.02], turn: [Math.PI / 2, 0, 0] }, 0.022),
    fin([[0.17, -0.02], [0.02, 0.10], [-0.12, 0.215], [-0.135, 0.20], [-0.10, 0.09], [-0.12, -0.02]], back, { at: [0, 0.205, 0.0], turn: [0, -Math.PI / 2, 0] }, 0.02)];
  for (const s of [-1, 1]) parts.push(fin([[0, 0.09], [s * 0.18, 0.0], [s * 0.34, -0.17], [s * 0.17, -0.13], [0, -0.06]], back, { at: [s * 0.155, -0.10, 0.42], turn: [Math.PI / 2, s * 0.45, 0] }, 0.02), ball(0.017, '#050708', [s * 0.128, 0.018, 0.745]));
  const g = T.mergeGeometries(parts);
  return bend(weld(g), (x, y, z) => [0, 0.17 * smooth(z, 0.35, -1.1) + 0.02 * smooth(z, 0.4, 1.1), 0, z * 1.9]);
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

export class Residents {
  /** env: die Umgebung mit height und anemones, turtle: die Schildkröte aus visitors.js */
  constructor(env, turtle) {
    this.env = env;
    this.group = new T.Group();
    env.group.add(this.group);
    this.material = seaMaterial(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.52, metalness: 0.05, side: T.DoubleSide }), { caustics: '0.6',
      vertexHead: 'attribute vec4 aBend; attribute vec2 aLife;', vertex: 'transformed += aBend.w > 90.0 ? aBend.xyz * floor(aLife.y * 0.1) * 0.1 * (0.6 + 0.4 * sin(aLife.x * 0.42 + aBend.w)) : aBend.xyz * sin(aLife.x + aBend.w) * mod(aLife.y, 10.0);' });   // ab 90 sind es die Scheren einer Krabbe, die sie zum Winken hebt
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
      dummy.position.set(c.at.x, ground(c.at.x, c.at.z) + 0.012 - 0.055 * c.duck, c.at.z);
      dummy.rotation.set((ground(c.at.x, c.at.z - 0.1) - ground(c.at.x, c.at.z + 0.1)) * 5, c.yaw, 0);
      life[0] = time * 15 + i * 3; life[1] = Math.min(1.4, c.speed * 2.6) + 10 * Math.round(c.wave * 10);
      return c.size;
    }, ['#ffffff', '#ffd9b0', '#ffb0a0']);

    // Clownfische bleiben dicht an ihrer Anemone. Je zwei Große und Kleine, sie stehen über den Armen, watscheln ein Stück und schlüpfen immer wieder hinein
    const homes = env.anemones, CLOWNS = [[0, 1.0], [1, 0.95], [2, 1.05], [0, 0.70], [1, 0.62], [2, 0.74], [2, 0.48]], spot = V(0, 0, 0), next = V(0, 0, 0);
    const hover = (i, t, out) => {
      const [x, y, z, s] = homes[CLOWNS[i][0]], shy = this.fear(x, z, 3.0), nap = smooth(Math.sin(t * 0.23 + i * 2.3) + 0.35 * Math.sin(t * 0.61 + i), 0.72, 1.05), deep = Math.max(shy, nap);
      const a = i * 2.4 + Math.sin(t * 0.21 + i) * 1.6 + Math.sin(t * 0.093 + i * 3) * 2.2, r = (0.24 + 0.07 * Math.sin(t * 0.47 + i * 1.7)) * s * (1 - 0.72 * deep);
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

    const stalks = [[6.0, -3.1, 0.9], [-5.75, -1.9, 0.78]];
    this.add('counting', seahorses(), stalks.length, (i, time, life) => {
      const [x, z, size] = stalks[i];
      dummy.position.set(x, ground(x, z), z);
      dummy.rotation.set(0, i ? 0.5 : -0.35, 0);
      life[0] = time * 0.8 + i * 2; life[1] = 1;
      return size * 1.25;
    });

    const seat = [5.35, -5.7, -0.3, 1.12], low = ground(seat[0], seat[1]) - 0.03;
    this.add('ping', octopus((x, z) => (ground(seat[0] + (x * Math.cos(seat[2]) + z * Math.sin(seat[2])) * seat[3], seat[1] + (z * Math.cos(seat[2]) - x * Math.sin(seat[2])) * seat[3]) - low) / seat[3]), 1, (i, time, life) => {
      dummy.position.set(seat[0], low, seat[1]);
      dummy.rotation.set(0, seat[2], 0);
      life[0] = time * 1.15; life[1] = 1;
      return seat[3];
    });
    this.octopus = this.kinds.at(-1);

    const eels = Array.from({ length: 15 }, (_, i) => { const a = i * 2.39996, r = 0.24 * Math.sqrt(i) + 0.05; return [4.02 + Math.cos(a) * r * 1.0, -6.45 + Math.sin(a) * r * 0.62, 0.72 + (i * 7 % 5) * 0.09, 0]; });
    this.add('radio_2', eel(), eels.length, (i, time, life, dt) => {
      const e = eels[i], [x, z, size] = e, dive = Math.max(this.fear(x, z, 3.4), Math.sin(time * 0.31 + i * 1.9) > 0.96 ? 1 : 0);
      e[3] += (dive - e[3]) * (1 - Math.exp(-dt * (dive > e[3] ? 9 : 1.1)));   // schnell weg, vorsichtig zurück
      dummy.position.set(x, ground(x, z) - e[3] * 0.72 * size * 1.05, z);
      dummy.rotation.set(0, 2.7 + 0.35 * Math.sin(time * 0.25 + i), 0);
      life[0] = time * 1.6 + x * 1.3; life[1] = 1;
      return size * 1.05;
    });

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
      dummy.position.set(...free(q));
      dummy.lookAt(...free(q + 0.01));
      life[0] = time * 5.5 + i * 1.3; life[1] = 1;
      return smooth(q, 0, 0.06) * smooth(q, 1, 0.94) * (i === 2 ? 0.72 : 1.08);
    });
  }

  add(from, geometry, count, step, colors = ['#ffffff']) {
    const mesh = new T.InstancedMesh(geometry, this.material, count), life = new T.InstancedBufferAttribute(new Float32Array(count * 2), 2);
    life.setUsage(T.DynamicDrawUsage);
    geometry.setAttribute('aLife', life);
    for (let i = 0; i < count; i++) mesh.setColorAt(i, tone.set(colors[i % colors.length]));
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.visible = false;
    this.group.add(mesh);
    this.kinds.push({ from: at(from), size: 0, mesh, life, step, count });
  }

  /** 0 bis 1: wie nah eine Drohne ist */
  fear(x, z, far) { let k = 0; for (const [dx, dz] of this.near) k = Math.max(k, 1 - Math.hypot(x - dx, z - dz) / far); return smooth(k, 0.12, 0.45); }

  /** Beim ersten Mal sind alle schon da, danach kommen neue Tiere langsam dazu. */
  set(chapter) {
    if (this.chapter === null) for (const k of [...this.kinds, this.home]) k.size = Number(chapter >= k.from);
    this.chapter = chapter;
  }

  /** drones: Plätze der Drohnen in der Szene, scale: Größe der Umgebung */
  update(dt, drones, scale, slow) {
    this.near = drones.map(([x, z]) => [x / scale, z / scale]);
    const time = this.clock += dt * (slow ? 0.35 : 1);
    const pair = [0, 0];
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
    if (this.octopus.mesh.visible) {   // wechselt gemächlich die Farbe
      tone.setRGB(1, 1, 1).lerp(new T.Color('#7fc4b4'), smooth(Math.sin(time * 0.11), 0.35, 0.8) * 0.75).lerp(new T.Color('#c9a0ff'), smooth(Math.sin(time * 0.11 + 2.4), 0.5, 0.9) * 0.6);
      this.octopus.mesh.setColorAt(0, tone);
      this.octopus.mesh.instanceColor.needsUpdate = true;
    }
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
