// Formen der Umgebung: Felsen, Korallen, Pflanzen, Tiere und das gesunkene U-Boot. Die Station steht in station.js.
import * as T from '../vendor/three.js';
import { cylinder, part, random, soften, weld } from './models.js';

const V = (x, y, z) => new T.Vector3(x, y, z);
const UP = V(0, 1, 0), HALF = Math.PI / 2;

/** Kachelfreies 3D-Rauschen, -1..1 */
function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = x - i, g = y - j, h = z - k;
  const r = (a, b, c) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
  const u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), w = h * h * (3 - 2 * h), m = (a, b, t) => a + (b - a) * t;
  return m(m(m(r(i, j, k), r(i + 1, j, k), u), m(r(i, j + 1, k), r(i + 1, j + 1, k), u), v),
    m(m(r(i, j, k + 1), r(i + 1, j, k + 1), u), m(r(i, j + 1, k + 1), r(i + 1, j + 1, k + 1), u), v), w);
}
export const fbm = (x, y, z, n = 4) => { let s = 0, a = 0.5; for (; n--; a /= 2, x *= 2.03, y *= 2.03, z *= 2.03) s += a * noise(x, y, z); return s; };

/** Kugel, deren Radius eine Funktion der Richtung ist, mit weichen Normalen. */
function blob(detail, radius) {
  const sphere = new T.IcosahedronGeometry(1, detail);
  sphere.deleteAttribute('normal');
  const g = weld(sphere), p = g.attributes.position, n = new T.BufferAttribute(new Float32Array(p.count * 3), 3);
  g.setAttribute('normal', n);
  const v = V(), a = V(), b = V(), at = (d) => d.clone().multiplyScalar(radius(d));
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    a.crossVectors(v, Math.abs(v.y) > 0.9 ? V(1, 0, 0) : UP).normalize();
    b.crossVectors(v, a);
    const o = at(v), e = 0.03;
    const s = at(v.clone().addScaledVector(a, e).normalize()).sub(o), t = at(v.clone().addScaledVector(b, e).normalize()).sub(o);
    s.cross(t).normalize();
    if (s.dot(v) < 0) s.negate();
    p.setXYZ(i, o.x, o.y, o.z);
    n.setXYZ(i, s.x, s.y, s.z);
  }
  return g;
}

/** Derselbe Brocken für „Tiefsee“: viel feiner, mit Bruchstufen, Rissen und ausgewaschenen Löchern */
export function crag(seed, detail) {
  const cuts = [], r = random(seed + 40);
  for (let i = 0; i < 7; i++) cuts.push([V(r() - 0.5, (r() - 0.4) * 0.8, r() - 0.5).normalize(), 0.62 + r() * 0.3]);
  for (let i = 0; i < 9; i++) cuts.push([V(r() - 0.5, (r() - 0.3) * 0.9, r() - 0.5).normalize(), 0.78 + r() * 0.2]);
  return blob(detail, (d) => {
    let s = 1.05;
    for (const [c, h] of cuts) { const k = d.dot(c); if (k > 0.05) s = Math.min(s, h / k + 0.05 * fbm(d.x * 3 + c.x * 9, d.y * 3, d.z * 3 + c.z * 9, 3)); }
    const bed = d.y * 7 + fbm(d.x * 2 + seed, d.y * 2, d.z * 2) * 4, step = bed - Math.floor(bed), ledge = (step < 0.8 ? step / 0.8 : (1 - step) / 0.2) * 0.040;
    const crack = Math.abs(fbm(d.x * 2.6 + seed, d.y * 2.6 + 4, d.z * 2.6, 3) - 0.44), split = Math.max(0, 1 - crack / 0.020) * 0.050, pit = Math.max(0, fbm(d.x * 7 + 3, d.y * 7 + seed, d.z * 7, 2) - 0.47) * 0.42;
    return s * (0.92 + fbm(d.x * 1.7 + seed * 3, d.y * 1.7, d.z * 1.7) * 0.42 + fbm(d.x * 6 + seed, d.y * 6, d.z * 6, 3) * 0.13 + fbm(d.x * 21, d.y * 21 + seed, d.z * 21, 3) * 0.045) + ledge - split - pit;
  });
}
export function rock(seed, detail) {
  const cuts = [], r = random(seed + 40);
  for (let i = 0; i < 7; i++) cuts.push([V(r() - 0.5, (r() - 0.4) * 0.8, r() - 0.5).normalize(), 0.62 + r() * 0.3]);
  return blob(detail, (d) => {
    let s = 1.05;
    for (const [c, h] of cuts) { const k = d.dot(c); if (k > 0.05) s = Math.min(s, h / k + 0.02); }   // Bruchflächen
    const layer = Math.sin(d.y * 11 + fbm(d.x * 2 + seed, d.y * 2, d.z * 2) * 5) * 0.022;
    return s * (0.92 + fbm(d.x * 1.7 + seed * 3, d.y * 1.7, d.z * 1.7) * 0.42 + fbm(d.x * 6 + seed, d.y * 6, d.z * 6, 3) * 0.1) + layer;
  });
}

/** Rohr durch Punkte mit veränderlichem Radius; die Farbe läuft von unten nach oben. tip: wie weit das Ende zuläuft */
export function tube(points, r0, r1, low, high, sides = 6, segments = points.length * 2, tip = 0.35) {
  const curve = new T.CatmullRomCurve3(points), g = new T.TubeGeometry(curve, segments, 1, sides);
  const p = g.attributes.position, n = g.attributes.normal, colors = [], a = new T.Color(low), b = new T.Color(high), c = new T.Color();
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / (sides + 1)) / segments, q = curve.getPointAt(t), r = (r0 + (r1 - r0) * t) * (t > 0.999 ? tip : 1);
    p.setXYZ(i, q.x + n.getX(i) * r, q.y + n.getY(i) * r, q.z + n.getZ(i) * r);
    c.lerpColors(a, b, t ** 2).toArray(colors, i * 3);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.deleteAttribute('uv');
  return g.toNonIndexed();
}

/** Verzweigte Koralle. flat drückt sie zu einem Fächer. */
export function branching(seed, { depth = 4, flat = 1, spread = 0.75, thick = 0.05, length = 0.3, ways = 3 } = {}) {
  const rnd = random(seed), parts = [];
  const grow = (from, dir, len, r, left) => {
    const bend = V(rnd() - 0.5, rnd() * 0.4, (rnd() - 0.5) * flat).multiplyScalar(len * 0.5);
    const mid = from.clone().addScaledVector(dir, len / 2).add(bend.multiplyScalar(0.5)), to = from.clone().addScaledVector(dir, len);
    const t0 = 1 - (left + 1) / (depth + 1), t1 = 1 - left / (depth + 1), shade = (t) => new T.Color().setScalar(0.25 + 0.75 * t ** 1.6);
    const start = left === depth ? from : from.clone().addScaledVector(dir, -r * 0.55);   // steckt ein Stück im vorigen Ast
    parts.push(tube([start, mid, to], r, r * 0.76, shade(t0), shade(t1), left > 1 ? 6 : 4, left > 1 ? 3 : 2, left ? 1.04 : 0.35));
    if (!left) return;
    const n = left === depth ? ways + 1 : 2 + Math.floor(rnd() * (ways - 1));
    for (let i = 0; i < n; i++) {
      const a = (i + rnd() * 0.7) / n * Math.PI * 2;
      const d = dir.clone().add(V(Math.cos(a) * spread, 0.25 * rnd(), Math.sin(a) * spread * flat)).normalize();
      d.y = Math.max(d.y, 0.12);
      grow(to, d, len * (0.7 + rnd() * 0.25), r * 0.74, left - 1);
    }
  };
  grow(V(0, -0.05, 0), UP, length, thick, depth);
  return T.mergeGeometries(parts);
}

/** Hirnkoralle mit gewundenen Furchen */
export function brain() {
  const g = blob(20, (d) => 0.5 * (1 + fbm(d.x * 1.4 + 3, d.y * 1.4, d.z * 1.4) * 0.22
    - 0.06 * Math.abs(Math.sin(fbm(d.x * 2.6, d.y * 2.6, d.z * 2.6, 2) * 26)) ** 0.6));
  const p = g.attributes.position, c = [];
  for (let i = 0; i < p.count; i++) {
    const d = V().fromBufferAttribute(p, i), r = d.length(); d.normalize();
    const base = 0.5 * (1 + fbm(d.x * 1.4 + 3, d.y * 1.4, d.z * 1.4) * 0.22), k = 0.3 + 0.7 * T.MathUtils.smoothstep(r / base, 0.945, 0.985);
    c.push(k, k, k);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  return g.scale(1, 0.8, 1);
}

/** Tischkoralle: gestaffelte, gewellte Platten mit rundem Rand */
export function table(seed) {
  const rnd = random(seed), parts = [tube([V(0, -0.1, 0), V(0.02, 0.2, 0), V(0, 0.52, 0)], 0.10, 0.15, '#555', '#888', 8)];
  // Halber Querschnitt von unten nach oben: Abstand zur Mitte, Höhe, Helligkeit
  const profile = [[0.10, -0.12, 0.45], [0.52, -0.045, 0.62], [0.90, 0.012, 0.85], [0.985, 0.034, 1], [1, 0.052, 1], [0.965, 0.066, 0.95], [0.72, 0.048, 0.62], [0.36, 0.036, 0.46], [0, 0.034, 0.40]];
  for (let k = 0; k < 3; k++) {
    const r = 0.62 - k * 0.14, g = new T.LatheGeometry(profile.map(([x, y]) => new T.Vector2(x * r, y)), 44), p = g.attributes.position, c = [];
    for (let i = 0; i < p.count; i++) {
      const [q, y, l] = profile[i % profile.length], a = Math.atan2(p.getZ(i), p.getX(i));
      const s = 1 + (0.13 * Math.sin(a * 3 + k * 2 + seed) + 0.05 * Math.sin(a * 11)) * q * q;
      p.setXYZ(i, p.getX(i) * s, y + q * q * 0.05 + Math.sin(a * 7 + k) * 0.016 * q * q, p.getZ(i) * s);
      c.push(l, l, l);
    }
    g.computeVertexNormals();
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    g.deleteAttribute('uv');
    parts.push(g.toNonIndexed().translate((rnd() - 0.5) * 0.3, 0.3 + k * 0.17, (rnd() - 0.5) * 0.3));
  }
  return T.mergeGeometries(parts);
}

/** Röhrenschwämme */
/** Eine Gruppe Seepocken auf y = 0: kleine geriffelte Krater, in der Mitte dicht und groß, am Rand vereinzelt */
export function barnacles(seed, count = 20, long = 0.13, wide = 0.13) {
  const rnd = random(seed), spots = [];
  for (let tries = 0; spots.length < count && tries < count * 30; tries++) {
    const a = rnd() * 6.283, far = rnd() ** 0.8, bay = 0.65 + 0.35 * Math.sin(a * 2 + seed) + 0.25 * Math.sin(a * 3 + seed * 2), stray = rnd() < 0.14 ? 1.7 : 1, r = (0.016 + 0.024 * (1 - far) + 0.016 * rnd() ** 2) / stray ** 0.7, x = Math.cos(a) * far * bay * stray * long, z = Math.sin(a) * far * bay * stray * wide;
    if (spots.every(([u, w, q]) => Math.hypot(u - x, w - z) > (q + r) * 0.8)) spots.push([x, z, r]);
  }
  return spots.map(([x, z, r]) => {
    const g = new T.LatheGeometry([[1.05, -0.3], [0.88, 0.36], [0.62, 0.86], [0.48, 0.84], [0.40, 0.30], [0, 0.24]].map(([a, b]) => new T.Vector2(a, b)), 16), p = g.attributes.position, c = [], tall = 0.8 + rnd() * 0.4;
    for (let k = 0; k < p.count; k++) {
      const row = k % 6, rib = row < 3 && Math.floor(k / 6) % 2 ? 0.93 : 1, l = [0.30, 0.62, 1, 0.62, 0.05, 0.03][row] * (rib < 1 ? 0.62 : 1);
      p.setXYZ(k, p.getX(k) * rib * r, p.getY(k) * tall * r, p.getZ(k) * rib * r); c.push(l, l, l);
    }
    g.computeVertexNormals(); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.deleteAttribute('uv');
    const one = g.toNonIndexed().rotateX((rnd() - 0.5) * 0.4).rotateZ((rnd() - 0.5) * 0.4).translate(x, 0, z); one.userData.middle = [x, 0, z]; return one;
  });
}

export function sponge(seed) {
  const rnd = random(seed), parts = [];
  for (let i = 0; i < 7; i++) {
    const h = 0.35 + rnd() * 0.5, r = 0.07 + rnd() * 0.035, a = i * 2.4, d = i ? 0.1 + rnd() * 0.14 : 0;
    const profile = [[r * 0.6, 0], [r * 0.85, h * 0.3], [r * 0.95, h * 0.7], [r * 1.12, h * 0.96], [r * 1.02, h], [r * 0.75, h * 0.97], [r * 0.62, h * 0.6]];
    const g = new T.LatheGeometry(profile.map(([x, y]) => new T.Vector2(x, y)), 18), p = g.attributes.position, c = [];
    for (let k = 0; k < p.count; k++) {
      const y = p.getY(k) / h, inner = k % 7 === 6, s = 1 + 0.04 * Math.sin(Math.atan2(p.getZ(k), p.getX(k)) * 3 + y * 5);
      p.setX(k, p.getX(k) * s); p.setZ(k, p.getZ(k) * s);
      const l = inner ? 0.06 : 0.3 + 0.7 * y * y; c.push(l, l, l);
    }
    g.computeVertexNormals();
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    g.deleteAttribute('uv');
    parts.push(g.toNonIndexed().rotateX(Math.sin(a) * 0.28).rotateZ(-Math.cos(a) * 0.28).translate(Math.cos(a) * d, -0.04, Math.sin(a) * d));
  }
  return T.mergeGeometries(parts);
}

/** fine: so genau wie die drei, bei denen die Clownfische wohnen */
export function anemone(fine = false) {
  const parts = [part(new T.CylinderGeometry(0.16, 0.2, 0.18, 18), '#665', { at: [0, 0.06, 0] })], rand = random(61), COUNT = 58;
  for (let i = 0; i < COUNT; i++) {
    const a = i * 2.39996 + (rand() - 0.5) * 0.35, q = Math.sqrt((i + 0.5) / COUNT), r = q * 0.16, h = (0.35 - q * 0.13) * (0.84 + rand() * 0.32), o = (0.03 + q * 0.21) * (0.8 + rand() * 0.4);
    const x = Math.cos(a), z = Math.sin(a), side = (rand() - 0.5) * 0.11, hang = q * q * 0.05;   // jeder Arm biegt sich anders, die äußeren hängen etwas
    const g = tube([V(x * r, 0.12, z * r), V(x * (r + o * 0.35) - z * side * 0.3, 0.13 + h * 0.52, z * (r + o * 0.35) + x * side * 0.3), V(x * (r + o * 0.8) - z * side, 0.13 + h * 0.93, z * (r + o * 0.8) + x * side),
      V(x * (r + o * 1.15) - z * side * 0.6, 0.13 + h - hang, z * (r + o * 1.15) + x * side * 0.6)], 0.019, 0.0125, '#2e2e2e', '#ffffff', fine ? 10 : 6, fine ? 14 : 7, fine ? 0.95 : 0.55);
    if (fine) parts.push(knob([x * (r + o * 1.15) - z * side * 0.6, 0.13 + h - hang, z * (r + o * 1.15) + x * side * 0.6]));   // runde, etwas dickere Spitze
    parts.push(g);
  }
  return T.mergeGeometries(parts);
}
const knob = (at) => part(new T.SphereGeometry(0.0152, 10, 8), '#ffffff', { at });

export function starfish() {
  const g = new T.SphereGeometry(1, 60, 12), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), q = Math.hypot(x, z);
    const s = 0.3 + 0.7 * (0.5 + 0.5 * Math.cos(a * 5)) ** 1.7;
    p.setXYZ(i, x * s, p.getY(i) * 0.17 * (1.3 - q * 0.75) + Math.cos(q * 22) * 0.012, z * s);
  }
  g.computeVertexNormals();
  g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(p.count * 3).fill(1), 3));
  return g.scale(0.2, 0.2, 0.2);
}

/** Ein Büschel Seegras */
export function grass(seed) {
  const rnd = random(seed), parts = [];
  for (let i = 0; i < 16; i++) {
    const h = 0.3 + rnd() * 0.5, g = new T.PlaneGeometry(0.022 + rnd() * 0.016, h, 1, 5).translate(0, h / 2, 0), p = g.attributes.position, c = [];
    const lean = rnd() * 0.3;
    for (let k = 0; k < p.count; k++) {
      const t = p.getY(k) / h;
      p.setX(k, p.getX(k) * (1 - t ** 3));
      p.setZ(k, p.getZ(k) + lean * t * t);
      const l = 0.18 + 0.82 * t; c.push(l, l, l * 0.9);
    }
    g.computeVertexNormals();
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    g.deleteAttribute('uv');
    const a = rnd() * 6.28, d = Math.sqrt(rnd()) * 0.24;
    parts.push(g.toNonIndexed().rotateY(rnd() * 6.28).translate(Math.cos(a) * d, 0, Math.sin(a) * d));
  }
  return T.mergeGeometries(parts);
}

/** Kelp: Stängel mit gewellten Blättern und Schwimmblasen */
export function kelp(seed) {
  const rnd = random(seed), parts = [], H = 4.2, at = (y) => V(Math.sin(y * 1.1) * 0.08, y, Math.cos(y * 0.9) * 0.08 - 0.08);
  parts.push(tube(Array.from({ length: 8 }, (_, i) => at(i * H / 7)), 0.022, 0.01, '#4a4a30', '#9a9a60', 5));
  for (let i = 0; i < 24; i++) {
    const y = 0.35 + i * (H - 0.3) / 24, l = 0.75 * (1 - 0.45 * y / H) * (0.8 + rnd() * 0.4), g = new T.PlaneGeometry(0.16, l, 2, 7).translate(0, l / 2, 0);
    const p = g.attributes.position, c = [];
    for (let k = 0; k < p.count; k++) {
      const t = p.getY(k) / l, e = p.getX(k) / 0.08;
      p.setXYZ(k, e * 0.085 * Math.sin(Math.min(1, t * 1.15 + 0.06) * Math.PI) ** 0.7, p.getY(k) * (1 - 0.25 * t), Math.abs(e) * 0.03 * Math.sin(t * 17 + i + e) + 0.26 * t * t * l);
      const s = (0.55 + 0.45 * t) * (0.75 + 0.25 * Math.abs(e)); c.push(s, s, s * 0.8);
    }
    g.computeVertexNormals();
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    g.deleteAttribute('uv');
    const o = at(y), a = i * 2.4 + rnd();
    parts.push(g.toNonIndexed().rotateX(0.95).rotateY(a).translate(o.x, o.y, o.z),
      part(new T.SphereGeometry(0.026, 6, 5), '#b9b570', { at: [o.x + Math.sin(a) * 0.04, o.y + 0.02, o.z + Math.cos(a) * 0.04] }));
  }
  return T.mergeGeometries(parts);
}

/** Körper entlang z aus Querschnitten [z, Breite, Höhe, Mitte]; Bauch hell, Rücken dunkel. */
export function body(rows, back, belly, sides = 14) {
  const g = new T.CylinderGeometry(1, 1, 1, sides, rows.length - 1, true), p = g.attributes.position, c = [];
  const a = new T.Color(back), b = new T.Color(belly), m = new T.Color();
  for (let i = 0; i < p.count; i++) {
    const [z, w, h, y = 0] = rows[Math.floor(i / (sides + 1))], s = -p.getX(i), t = p.getZ(i);
    p.setXYZ(i, s * w, t * h + y, z);
    m.lerpColors(b, a, T.MathUtils.smoothstep(t, -0.45, 0.25)).toArray(c, i * 3);
  }
  g.computeVertexNormals();
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  g.deleteAttribute('uv');
  return g.toNonIndexed();
}

/** Flosse: flaches Vieleck mit etwas Dicke */
export function fin(points, color, pose = {}, thick = 0.006) {
  const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
  return part(new T.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, -thick / 2), color, pose);
}

export function fish() {
  const side = [0, Math.PI / 2, 0];
  return T.mergeGeometries([
    body([[0.2, 0.002, 0.004], [0.175, 0.018, 0.03], [0.1, 0.036, 0.066], [0.02, 0.04, 0.078], [-0.07, 0.028, 0.056], [-0.14, 0.012, 0.024], [-0.175, 0.006, 0.02]], '#5a7080', '#ffffff', 9),
    fin([[0, 0.012], [0.1, 0.085], [0.075, 0], [0.1, -0.085], [0, -0.012]], '#9fb0b8', { at: [0, 0, -0.165], turn: side }),
    fin([[-0.08, 0.068], [0.0, 0.115], [0.07, 0.085], [0.09, 0.045]], '#7d919c', { at: [0, 0, 0], turn: side }),
    fin([[0.0, -0.05], [0.06, -0.1], [0.08, -0.045]], '#c8d4d8', { at: [0, 0, 0], turn: side }),
    ...[-1, 1].map((s) => fin([[0, 0], [0.08, -0.02], [0.06, -0.05]], '#dfe8ea', { at: [s * 0.034, -0.015, 0.07], turn: [0.3, s > 0 ? 0.9 : 2.2, 0] })),
    ...[-1, 1].map((s) => part(new T.SphereGeometry(0.009, 5, 3), '#050505', { at: [s * 0.026, 0.014, 0.148] })),
  ]);
}

/** Flügel oder Flosse entlang x: at(t) liefert [x, vorn, hinten, Dicke oben, Dicke unten] für t von 0 bis 1. Überall rund. */
export function wing(spans, sides, at) {
  const position = [], index = [], flip = at(1)[0] < at(0)[0];
  for (let i = 0; i <= spans; i++) {
    const [x, front, rear, top, bottom] = at(i / spans), q = i * sides;
    for (let k = 0; k < sides; k++) {
      const p = k / sides * Math.PI * 2, along = Math.cos(p), up = Math.sin(p), n = (k + 1) % sides;   // vorn dicker als hinten
      position.push(x, up * (up > 0 ? top : bottom) * (0.80 + 0.28 * along), (front + rear) / 2 + along * (front - rear) / 2);
      if (i === spans) continue;
      const face = [q + k, q + sides + k, q + n, q + n, q + sides + k, q + sides + n];
      index.push(...(flip ? face.reverse() : face));
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(position.length).fill(1), 3));
  return g.toNonIndexed();
}

/** Rochen: runder Körper, der weich in die Flügel übergeht. Die Zeichnung malt der Shader, siehe giants(). */
export function manta(fine) {
  if (fine) return ray();
  const parts = [wing(46, 22, (t) => {
    const w = t * 2 - 1, u = Math.sign(w) * Math.abs(w) ** 0.9, a = Math.abs(u), out = Math.max(0, a - 0.13) / 0.87, swell = T.MathUtils.smoothstep(a, 0.02, 0.5);
    const front = 0.42 - 0.02 * Math.cos(Math.min(1, a / 0.13) * Math.PI) - 0.70 * out ** 1.75, rear = -0.47 + 0.27 * swell - 0.10 * Math.max(0, a - 0.5) ** 1.5;
    const thick = 0.115 * Math.exp(-((a / 0.21) ** 2)) + 0.042 * (1 - a) ** 0.8 + 0.002;
    return [u, front, Math.min(rear, front - 0.008), thick, thick * 0.62];
  })];
  parts.push(tube([V(0, 0.02, -0.40), V(0, 0.03, -0.75), V(0, 0.0, -1.15), V(0, -0.03, -1.5)], 0.026, 0.004, '#20262b', '#2b3338', 8, 14),
    fin([[0, 0], [0.13, 0], [0.02, 0.085]], '#20262b', { at: [0, 0.045, -0.42], turn: [0, HALF, 0] }, 0.012));
  for (const s of [-1, 1]) {   // Kopflappen, die das Futter in das Maul lenken, und Augen
    const lobe = wing(18, 14, (t) => { const round = Math.sqrt(1 - Math.max(0, (t - 0.72) / 0.28) ** 2 * 0.985), half = (0.058 - 0.016 * t) * round; return [0.12 + t * 0.47, half, -half, 0.024 * round, 0.018 * round]; });
    const p = lobe.attributes.position; for (let i = 0; i < p.count; i++) { const along = p.getX(i), side = p.getZ(i), curl = Math.max(0, (along - 0.30) / 0.29) ** 2; p.setXYZ(i, s * (0.098 + 0.10 * (along - 0.12) - 0.055 * curl) + side, p.getY(i) - 0.055 * curl - s * side * 0.55 * curl, along); }
    soften(lobe);
    parts.push(lobe, part(new T.SphereGeometry(0.022, 12, 8), '#07090a', { at: [s * 0.182, 0.016, 0.30] }));
  }
  parts.push(part(new T.SphereGeometry(1, 20, 8), '#0a0d0f', { at: [0, -0.012, 0.405], scale: [0.100, 0.013, 0.03] }));   // Maul
  return T.mergeGeometries(parts);
}

/** Der Rochen für „Tiefsee“ aus einem Guss: Rückgrat, Schultern, Augenhöcker, Muskelstränge in den Flügeln, Rückenflosse und Schwanz wachsen weich aus dem Körper */
function ray() {
  const merged = (g) => {   // gleiche Ecken nur einmal, damit die Haut überall weich weiterläuft
    const p = g.attributes.position, seen = new Map(), at = [], index = new Uint32Array(g.index?.count ?? p.count);
    for (let i = 0; i < index.length; i++) { const v = g.index ? g.index.getX(i) : i, key = `${Math.round(p.getX(v) * 1e5)} ${Math.round(p.getY(v) * 1e5)} ${Math.round(p.getZ(v) * 1e5)}`; let k = seen.get(key); if (k === undefined) { k = at.length / 3; seen.set(key, k); at.push(p.getX(v), p.getY(v), p.getZ(v)); } index[i] = k; }
    const out = new T.BufferGeometry(); out.setAttribute('position', new T.Float32BufferAttribute(at, 3)); return out.setIndex(new T.BufferAttribute(index, 1));
  };
  const smooth = T.MathUtils.smoothstep, bell = (x, m, w) => Math.exp(-(((x - m) / w) ** 2)), tint = (g, c) => { const k = new T.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); return g; };
  const flat = (g) => { const f = merged(g), c = g.attributes.color; if (c) tint(f, new T.Color(c.getX(0), c.getY(0), c.getZ(0))); f.computeVertexNormals(); return f; };
  const skin = merged(wing(260, 120, (t) => {
    const w = t * 2 - 1, u = Math.sign(w) * Math.abs(w) ** 0.9, a = Math.abs(u), out = Math.max(0, a - 0.13) / 0.87, swell = smooth(a, 0.02, 0.5);
    const front = 0.42 - 0.02 * Math.cos(Math.min(1, a / 0.13) * Math.PI) - 0.62 * out ** 1.75 - 0.14 * smooth(a, 0.80, 1) ** 2, rear = -0.47 + 0.27 * swell - 0.10 * Math.max(0, a - 0.5) ** 1.5 - 0.10 * smooth(a, 0.78, 1) ** 2;
    const thick = 0.115 * Math.exp(-((a / 0.21) ** 2)) + 0.042 * (1 - a) ** 0.8 + 0.0015; return [u, front, Math.min(rear, front - 0.006), thick, thick * 0.62];
  }));
  const p = skin.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.abs(x), back = y > 0 ? 1 : 0, wild = fbm(x * 3 + 9, z * 3, 4, 3) - 0.45; let h = 0;
    h += back * (0.016 * bell(x, 0, 0.030) * smooth(z, 0.25, 0.0) + 0.014 * bell(a, 0.150, 0.045) * bell(z, 0.10, 0.20) - 0.010 * bell(a, 0.075, 0.030) * smooth(z, 0.30, 0.1));   // Rückgrat, Schultern und die Mulden dazwischen
    h += 0.016 * bell(a, 0.178, 0.028) * bell(z, 0.300, 0.045);   // Augenhöcker
    const lines = Math.sin((z + a * 0.55) * 62 + 3 * wild) * smooth(a, 0.22, 0.40) * (1 - smooth(a, 0.75, 0.97)); h += 0.0014 * lines + 0.014 * wild * smooth(a, 0.1, 0.4) * (1 - smooth(a, 0.8, 1));   // Muskelstränge und Beulen in den Flügeln
    if (!back) for (let k = 0; k < 5; k++) h -= 0.013 * bell(z, 0.235 - k * 0.055 - 0.15 * (a - 0.10), 0.009) * smooth(a, 0.075, 0.090) * (1 - smooth(a, 0.155, 0.175));   // Kiemen
    p.setY(i, y + (back ? h : -h * 0.8) * smooth(Math.abs(y), 0.0005, 0.006) + 0.03 * smooth(a, 0.80, 1) ** 2);
  }
  const parts = [flat(skin)], white = '#ffffff';
  const tail = new T.TubeGeometry(new T.CatmullRomCurve3([V(0, 0.018, -0.36), V(0, 0.020, -0.55), V(0.004, 0.022, -0.80), V(-0.006, 0.004, -1.15), V(0.004, -0.03, -1.5)]), 160, 1, 20), q = tail.attributes.position, mid = new T.Vector3(), path = tail.parameters.path;
  for (let i = 0; i < q.count; i++) { const t = Math.floor(i / 21) / 160; path.getPointAt(t, mid); const r = 0.0035 + 0.017 * (1 - t) ** 1.4 + 0.050 * Math.exp(-t * 16), k = r * (1 + 0.05 * Math.sin(t * 210) * smooth(t, 0.2, 0.3)); q.setXYZ(i, mid.x + (q.getX(i) - mid.x) * k * (1 + 0.9 * Math.exp(-t * 14)), mid.y + (q.getY(i) - mid.y) * k * 0.92, mid.z + (q.getZ(i) - mid.z) * k); }
  parts.push(flat(tint(tail, '#20262b')));
  // Rückenflosse: klein, weich, nach hinten geneigt, die Spitze rund
  const fin_ = wing(40, 40, (t) => { const lean = 0.075 * t ** 1.3, end = Math.sqrt(Math.max(0.002, 1 - t ** 4)); return [t * 0.085, 0.075 - lean - 0.045 * (1 - end), -0.055 - lean * 0.55 + 0.030 * (1 - end), 0.0085 * end * (1 - 0.6 * t) + 0.010 * Math.exp(-t * 14), 0.0085 * end * (1 - 0.6 * t) + 0.010 * Math.exp(-t * 14)]; });
  parts.push(flat(tint(merged(fin_).rotateZ(HALF).translate(0, 0.030, -0.44), '#20262b')));
  for (const s of [-1, 1]) {   // Kopflappen wie aufgerolltes Leder
    const lobe = merged(wing(90, 48, (t) => { const round = Math.sqrt(1 - Math.max(0, (t - 0.72) / 0.28) ** 2 * 0.985), half = (0.060 - 0.016 * t) * round; return [0.08 + t * 0.51, half, -half, 0.026 * round * (1 - 0.35 * t), 0.020 * round * (1 - 0.35 * t)]; })), l = lobe.attributes.position;
    for (let i = 0; i < l.count; i++) { const along = l.getX(i), side = l.getZ(i), curl = Math.max(0, (along - 0.28) / 0.31) ** 2, roll = side * side * 5.5 * smooth(along, 0.2, 0.5), fold = 0.0016 * Math.sin(along * 150 + side * 40) * smooth(along, 0.25, 0.4); l.setXYZ(i, s * (0.098 + 0.10 * (along - 0.12) - 0.062 * curl - roll) + side, l.getY(i) - 0.060 * curl - s * side * 0.70 * curl + fold, along); }
    parts.push(flat(tint(lobe, white)), flat(tint(new T.SphereGeometry(0.0155, 40, 28).translate(s * 0.192, 0.018, 0.302), '#05070a')));
    if (s < 0) parts.at(-2).index.array.reverse(), parts.at(-2).computeVertexNormals();
  }
  parts.push(flat(tint(new T.SphereGeometry(1, 60, 30).scale(0.104, 0.015, 0.03).translate(0, -0.012, 0.408), '#0a0d0f')));
  return T.mergeGeometries(parts.map((g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); if (!g.attributes.color) tint(g, white); return g; }));
}

/** Höhe der Reling der Meridian: überall gleich weit über dem Deck */
export const handrail = (x) => { const r = x < -1.7 ? 0.62 + (x + 1.7) * 0.32 : x < -0.6 ? 0.8 + (x + 0.6) * 0.164 : x < 1.9 ? 0.81 : 0.8 - (x - 1.9) * 0.17; return Math.sqrt(r * r - 0.265 ** 2) + 0.30; };
/** Das U-Boot, mit dem alles anfing: liegt schräg im Sand. Bug bei +x. */
export function submarine() {
  const hull = '#7a3f2e', dark = '#2b2f33', pale = '#9aa39c', ring = [Math.PI / 2, 0, 0], across = [0, Math.PI / 2, 0], parts = [];
  const profile = [[0, -3.3], [0.16, -3.2], [0.3, -2.7], [0.62, -1.7], [0.8, -0.6], [0.82, 0.8], [0.8, 1.9], [0.68, 2.6], [0.42, 3.05], [0, 3.2]];
  parts.push(part(new T.LatheGeometry(profile.map(([r, y]) => new T.Vector2(r, y)), 44), hull, { turn: [0, 0, -Math.PI / 2] }));
  for (const x of [-1.6, -0.6, 0.5, 1.6]) parts.push(part(new T.TorusGeometry(x < -1 ? 0.66 : 0.815, 0.022, 6, 44), dark, { at: [x, 0, 0], turn: across }));
  // Turm mit Rohren
  parts.push(part(new T.CylinderGeometry(0.36, 0.44, 0.95, 28), hull, { at: [0.45, 1.08, 0], scale: [1.7, 1, 0.85] }),
    part(new T.TorusGeometry(0.37, 0.035, 8, 32), pale, { at: [0.45, 1.56, 0], turn: ring, scale: [1.7, 0.85, 1] }),
    part(cylinder(0.035, 0.035, 1.1), dark, { at: [0.75, 2.0, 0] }), part(cylinder(0.028, 0.028, 0.8), pale, { at: [0.25, 1.9, 0.08] }),
    part(cylinder(0.05, 0.05, 0.22), dark, { at: [0.82, 2.53, 0], turn: [0, 0, Math.PI / 2] }));
  for (const s of [-1, 1]) {
    parts.push(part(new T.RoundedBoxGeometry(0.7, 0.05, 1.15, 2, 0.02), dark, { at: [1.75, 0.1, s * 1.2] }),
      part(new T.RoundedBoxGeometry(0.55, 0.05, 0.85, 2, 0.02), dark, { at: [-2.85, 0, s * 0.6] }),
      part(new T.CapsuleGeometry(0.12, 3.2, 6, 14), dark, { at: [-0.1, -0.72, s * 0.5], turn: [0, 0, Math.PI / 2] }));
    for (let i = 0; i < 5; i++) parts.push(porthole([-0.95 + i * 0.62, 0.3, s * 0.775], s, pale, dark));
  }
  parts.push(part(new T.RoundedBoxGeometry(0.55, 1.3, 0.06, 2, 0.02), dark, { at: [-2.9, 0.1, 0] }),
    part(new T.TorusGeometry(0.5, 0.05, 8, 32), dark, { at: [-3.35, 0, 0], turn: across }));
  for (let i = 0; i < 5; i++) parts.push(part(new T.BoxGeometry(0.05, 0.46, 0.15), pale, { at: [0, 0.24, 0], turn: [0, 0.6, 0] })
    .applyMatrix4(new T.Matrix4().makeRotationX(i * 1.2566)).translate(-3.35, 0, 0));
  for (const s of [-1, 1]) for (const [from, to] of [[-1.86, 0.07], [0.83, 2.16]]) {   // Reling: gebogen wie das Deck, vorn und hinten geht sie bis zum Blech hinunter
    const line = Array.from({ length: 17 }, (_, i) => { const x = from + (to - from) * i / 16; return new T.Vector3(x, handrail(x), s * 0.265); }), foot = (x) => new T.Vector3(x, handrail(x) - 0.31, s * 0.265);
    if (from < 0) line.unshift(foot(from)); else line.push(foot(to));
    parts.push(tube(line, 0.012, 0.012, pale, pale, 7, 40)); for (let i = 1; i < 6; i++) { const x = from + (to - from) * i / 6; parts.push(part(cylinder(0.010, 0.010, 0.31, 6), pale, { at: [x, handrail(x) - 0.155, s * 0.265] })); }
  }
  return T.mergeGeometries(parts);
}
/** Fassung eines Bullauges mit acht Schrauben, dahinter eine dunkle Laibung. s: +1 oder -1, die Seite des Rumpfs */
function porthole(at, s, pale, dark) {
  const p = [part(new T.TorusGeometry(0.178, 0.030, 10, 40), pale), part(new T.CylinderGeometry(0.158, 0.158, 0.03, 40, 1, true), dark, { turn: [Math.PI / 2, 0, 0] })];
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) * Math.PI / 4; p.push(part(new T.SphereGeometry(0.012, 8, 6), dark, { at: [Math.cos(a) * 0.180, Math.sin(a) * 0.180, 0.027] })); }
  const g = T.mergeGeometries(p.map((q) => (q.index ? q.toNonIndexed() : q)));
  return (s < 0 ? g.rotateY(Math.PI) : g).applyMatrix4(new T.Matrix4().makeRotationX(s * -0.35)).translate(...at);
}
/** Einfache Scheiben für die Zeichnung im Logbuch. Im Spiel steckt dahinter ein Zimmer, siehe cabins.js */
export function portholes() {
  const parts = [];
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    parts.push(part(new T.CircleGeometry(0.158, 24), ['#ffd08a', '#ffd08a', '#241a10', '#ffc070', '#241a10'][i], { at: [-0.95 + i * 0.62, 0.3, s * 0.79], turn: [s > 0 ? -0.35 : 0.35, s > 0 ? 0 : Math.PI, 0] }));
  }
  return T.mergeGeometries(parts);
}
