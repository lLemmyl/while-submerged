// Die Tiefseestation, das große Ziel des Spiels: Adas Entwurf mit Garten, Labor und Werft. Was sie zeigt, muss zum Text am
// Ende von Kapitel 2 passen (game/story.py) und zur Zeichnung an der Tafel neben der Meridian (plan() unten).
import * as T from '../vendor/three.js';
import { cylinder, part, random, strut, toyDrone, weld } from './models.js';
import { tube } from './nature.js';
import { seaMaterial, uniforms } from './shaders.js';

const V = (x, y, z) => new T.Vector3(x, y, z), TAU = Math.PI * 2, flat = [Math.PI / 2, 0, 0], smooth = T.MathUtils.smoothstep, clamp = T.MathUtils.clamp;
const cream = '#ddd2b4', roof = '#5c7470', shade = '#9fa79f', dark = '#27343c', steel = '#8f9ea4', brass = '#cf9038', orange = '#e07a24', soil = '#3a2a1c', wood = '#8a6238';
const can = (top, bottom, h, color, at, turn = [0, 0, 0], sides = 20) => part(cylinder(top, bottom, h, sides), color, { at, turn });
const ring = (r, thick, color, at, turn = flat, sides = 6, arc = TAU) => part(new T.TorusGeometry(r, thick, sides, Math.round(arc * (r * 7 + 2.6)) + 2, arc), color, { at, turn });
const ball = (r, color, at, scale = [1, 1, 1]) => part(new T.SphereGeometry(r, 14, 10), color, { at, scale });
const box = (w, h, d, color, at, turn = [0, 0, 0]) => part(new T.BoxGeometry(w, h, d), color, { at, turn });
const lathe = (rows, color, [x, y, z], sides = 56) => part(new T.LatheGeometry(rows.map(([r, h]) => new T.Vector2(r, h)), sides), color, { at: [x, y, z] });
const around = (n, make, from = 0) => Array.from({ length: n }, (_, i) => { const a = from + i / n * TAU; return make(Math.sin(a), Math.cos(a), a, i); }).flat();

/** Die drei Räume: Platz (z zur Kamera), Radius, wann sie beim Bau landen */
const GARDEN = { x: 0, z: 0, r: 1.32, turn: 0.10 }, LAB = { x: -2.25, z: 0.72, r: 0.78, turn: 0.34 }, DOCK = { x: 2.3, z: 0.78, r: 0.86, turn: 0.46 };
const FLOOR = 0.26, WALL = 0.80;   // Unterkante und Oberkante der Wände

/** Rundes Fenster: Fassung mit Schrauben. Die Scheibe mit dem Zimmer dahinter kommt in rooms. */
function porthole(out, module, a, y, r, order, seed) {
  const { x, z } = module, R = module.wall ?? module.r, s = Math.sin(a), c = Math.cos(a), at = [x + s * (R + 0.005), y, z + c * (R + 0.005)];
  out.steel.push(ring(r * 1.12, r * 0.20, brass, at, [0, a, 0], 8));
  for (let i = 0; i < 8; i++) { const b = i * TAU / 8 + 0.39, q = r * 1.13; out.steel.push(part(new T.SphereGeometry(r * 0.085, 6, 4), dark, { at: [at[0] + Math.cos(b) * q * c + s * r * 0.2, y + Math.sin(b) * q, at[2] - Math.cos(b) * q * s + c * r * 0.2] })); }
  out.rooms.push({ at: [x + s * (R + 0.012), y, z + c * (R + 0.012)], a, r: r * 1.0, order, seed });
}

/** Ein gebogenes Blatt entlang +z, in der Mitte am breitesten */
function leaf(length, width, bend, low, high) {
  const g = new T.PlaneGeometry(1, 1, 2, 4), p = g.attributes.position, c = [], a = new T.Color(low), b = new T.Color(high), m = new T.Color();
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) + 0.5, e = p.getX(i) * 2, w = width * Math.sin(Math.min(1, t * 1.05 + 0.10) * Math.PI) ** 0.75;
    p.setXYZ(i, e * w * 0.5, Math.sin(t * bend) / Math.max(0.01, bend) * length * 0.9 + Math.abs(e) * w * 0.18, (1 - Math.cos(t * bend)) / Math.max(0.01, bend) * length * 0.9);
    m.lerpColors(a, b, t * 0.7 + 0.3 * Math.abs(e)).multiplyScalar(e ? 1 : 0.78).toArray(c, i * 3);
  }
  g.computeVertexNormals();
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  g.deleteAttribute('uv');
  return g.toNonIndexed();
}
/** Pflanzen für den Garten. Jede ist erkennbar etwas: Salat, Farn, Tomate, Mais, Blume */
function plant(kind, rnd) {
  const p = [], blades = (n, length, width, bend, lean, low, high, y = 0) => { for (let i = 0; i < n; i++) p.push(leaf(length * (0.8 + rnd() * 0.4), width, bend, low, high).rotateX(lean * (0.6 + 0.8 * i / n)).rotateY(i * 2.39996 + rnd() * 0.4).translate(0, y, 0)); };
  if (kind === 'salad') blades(16, 0.17, 0.12, 1.5, 0.75, '#2f6a1c', '#9fd04a');
  else if (kind === 'fern') blades(13, 0.42, 0.075, 1.9, 0.5, '#1d5a26', '#5fb04a');
  else if (kind === 'corn') { p.push(tube([V(0, 0, 0), V(0.01, 0.3, 0), V(0, 0.62, 0)], 0.016, 0.008, '#4a7a2a', '#8fb04a', 5, 4)); for (let i = 0; i < 9; i++) p.push(leaf(0.34, 0.05, 1.8, '#2f6f22', '#8fc04a').rotateX(0.45).rotateY(i * 2.6).translate(0, 0.08 + i * 0.058, 0)); p.push(part(new T.CapsuleGeometry(0.024, 0.07, 3, 7), '#f0c23c', { at: [0.035, 0.36, 0.01], turn: [0, 0, -0.35] })); }
  else if (kind === 'tomato') {
    for (let k = 0; k < 3; k++) { const a = k * 2.1, x = Math.cos(a) * 0.06, z = Math.sin(a) * 0.06, h = 0.44 + rnd() * 0.12; p.push(tube([V(x * 0.4, 0, z * 0.4), V(x, h * 0.5, z), V(x * 0.7, h, z * 0.7)], 0.011, 0.006, '#4a7a2a', '#6fa03a', 5, 4)); for (let i = 0; i < 8; i++) p.push(leaf(0.13, 0.075, 1.2, '#24591f', '#6fae3a').rotateX(0.9).rotateY(i * 2.4 + k).translate(x, 0.06 + i * h / 8.5, z)); }
    for (let i = 0; i < 7; i++) { const a = i * 2.4 + 0.5; p.push(part(new T.SphereGeometry(0.029, 9, 7), i % 4 ? '#d8301c' : '#e8902a', { at: [Math.cos(a) * 0.105, 0.10 + i * 0.052, Math.sin(a) * 0.105] })); }
  } else {   // Blume
    blades(6, 0.2, 0.06, 1.3, 0.8, '#2a6424', '#6fb04a');
    for (let k = 0; k < 3; k++) { const a = k * 2.3, x = Math.cos(a) * 0.05, z = Math.sin(a) * 0.05, h = 0.3 + k * 0.07; p.push(tube([V(0, 0, 0), V(x, h * 0.6, z), V(x * 1.3, h, z * 1.3)], 0.008, 0.006, '#3f7a2a', '#6fa03a', 4, 4), part(new T.SphereGeometry(0.02, 8, 6), '#f3c23a', { at: [x * 1.3, h + 0.008, z * 1.3] })); for (let i = 0; i < 7; i++) p.push(leaf(0.07, 0.042, 0.6, kind, '#ffffff').rotateX(1.15).rotateY(i * TAU / 7).translate(x * 1.3, h, z * 1.3)); }
  }
  return p;
}
/** Ein kleiner Orangenbaum: Stamm, Äste und viele einzelne Blätter */
function tree(rnd) {
  const p = [tube([V(0, 0, 0), V(0.03, 0.18, 0.01), V(-0.01, 0.36, 0), V(0.02, 0.52, 0.01)], 0.045, 0.026, '#4a3423', '#7a5a3a', 8, 9)], tips = [];
  for (let i = 0; i < 7; i++) { const a = i * 2.4, o = 0.20 + rnd() * 0.12, y = 0.60 + (i % 3) * 0.09, to = V(Math.cos(a) * o, y, Math.sin(a) * o); p.push(tube([V(0, 0.34 + i * 0.025, 0), V(to.x * 0.45, 0.48 + i * 0.02, to.z * 0.45), to], 0.018, 0.007, '#5a4028', '#7a5a3a', 5, 5)); tips.push(to); }
  tips.push(V(0.02, 0.84, 0));
  for (const [k, tip] of tips.entries()) {
    for (let i = 0; i < 64; i++) { const a = i * 2.39996 + k, u = 1 - 2 * (i + 0.5) / 64, q = Math.sqrt(1 - u * u), r = i % 3 ? 0.13 + 0.05 * rnd() : 0.07; p.push(leaf(0.125, 0.082, 0.9, '#1f5a22', i % 5 ? '#5fa838' : '#a8cc4a').rotateX(1.1 - u * 0.9).rotateY(Math.atan2(Math.cos(a), Math.sin(a))).translate(tip.x + Math.cos(a) * q * r, tip.y + u * r * 0.8, tip.z + Math.sin(a) * q * r)); }
    if (k % 2 === 0) p.push(part(new T.SphereGeometry(0.034, 10, 8), '#f08a1c', { at: [tip.x * 1.55, tip.y - 0.10, tip.z * 1.55] }));
  }
  return p;
}
const moved = (parts, x, y, z, size = 1, turn = 0) => parts.map((g) => g.scale(size, size, size).rotateY(turn).translate(x, y, z));

/** Kuppel aus Glas: Rippen, Reifen, Kappe. h: Höhe über dem Rand */
function dome(out, { x, z }, y, r, h, ribs, turn) {
  const k = h / r, arc = (t) => [Math.cos(t * Math.PI / 2) * r, y + Math.sin(t * Math.PI / 2) * h];
  out.glass.push(part(new T.SphereGeometry(r * 0.985, 44, 16, 0, TAU, 0, Math.PI / 2), '#ffffff', { at: [x, y, z], scale: [1, k, 1] }));
  for (let i = 0; i < ribs; i++) { const a = turn + i / ribs * TAU; out.steel.push(tube(Array.from({ length: 7 }, (_, j) => { const [q, up] = arc(j / 6 * 0.93); return V(x + Math.sin(a) * q, up, z + Math.cos(a) * q); }), 0.024, 0.018, shade, shade, 6, 14, 1)); }
  for (const t of [0.30, 0.60]) { const [q, up] = arc(t); out.steel.push(ring(q, 0.016, shade, [x, up, z])); }
  for (let i = 0; i < ribs; i++) for (const t of [0.30, 0.60]) { const a = turn + i / ribs * TAU, [q, up] = arc(t); out.steel.push(part(new T.SphereGeometry(0.030, 7, 5), brass, { at: [x + Math.sin(a) * q, up, z + Math.cos(a) * q] })); }   // Knoten
  const [q, top] = arc(0.93);
  out.steel.push(lathe([[q + 0.03, -0.03], [q + 0.05, 0.0], [q + 0.04, 0.05], [q * 0.7, 0.085], [q * 0.45, 0.10], [q * 0.4, 0.16], [0, 0.165]], cream, [x, top, z], 28), ring(q + 0.045, 0.014, orange, [x, top + 0.012, z]));
  return top + 0.16;
}

/** Wand mit Boden, Kante und umlaufender Zierlinie */
function drum(out, m, low, high) {
  const { x, z, r } = m;
  out.steel.push(lathe([[0, low - 0.13], [r * 0.62, low - 0.13], [r * 0.90, low - 0.07], [r * 0.985, low - 0.01], [r, low + 0.02], [r, high - 0.05], [r * 1.02, high - 0.03], [r * 1.02, high], [r * 0.9, high]], cream, [x, 0, z]),
    ring(r * 1.005, 0.030, orange, [x, low + 0.045, z]), ring(r * 1.02, 0.022, dark, [x, high - 0.015, z]));
}
/** Beine: Strebe, Kolben, Gelenk und Fußteller, der auf dem Boden steht, egal wie hoch der ist */
function legs(out, m, n, from, ground) {
  const feet = around(n, (s, c) => { const R = m.r * 1.30, x = m.x + s * R, z = m.z + c * R; return [[x, ground(x, z) + 0.03, z, s, c]]; }, from);
  feet.forEach(([x, y, z, s, c], i) => {
    const hip = [m.x + s * m.r * 0.96, FLOOR + 0.02, m.z + c * m.r * 0.96], belly = [m.x + s * m.r * 0.62, FLOOR - 0.11, m.z + c * m.r * 0.62], knee = [x, y + 0.06, z], half = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);
    out.steel.push(strut(knee, hip, 0.052, dark, 9, 0.062), strut(knee, half(knee, belly, 0.55), 0.034, steel, 8), strut(half(knee, belly, 0.45), belly, 0.050, orange, 9),
      ball(0.075, dark, hip), ball(0.066, steel, knee), can(0.15, 0.21, 0.05, dark, [x, y, z], [0, 0, 0], 16), can(0.10, 0.13, 0.05, brass, [x, y + 0.04, z], [0, 0, 0], 14));
    const [nx, ny, nz] = feet[(i + 1) % n];
    out.steel.push(strut([x, y + 0.10, z], [(hip[0] + m.x + Math.sin(from + (i + 1) / n * TAU) * m.r * 0.96) / 2, FLOOR - 0.03, (hip[2] + m.z + Math.cos(from + (i + 1) / n * TAU) * m.r * 0.96) / 2], 0.013, shade, 5),
      strut([nx, ny + 0.10, nz], [(hip[0] + m.x + Math.sin(from + (i + 1) / n * TAU) * m.r * 0.96) / 2, FLOOR - 0.03, (hip[2] + m.z + Math.cos(from + (i + 1) / n * TAU) * m.r * 0.96) / 2], 0.013, shade, 5));
  });
}
/** Geländer um einen Raum, mit kleinen Lampen an jedem zweiten Pfosten */
function railing(out, { x, z }, r, y, n) {
  out.steel.push(lathe([[r - 0.17, 0], [r + 0.03, 0], [r + 0.03, 0.022], [r - 0.17, 0.022]], '#5d6d73', [x, y, z]), ring(r, 0.009, steel, [x, y + 0.17, z]), ring(r, 0.006, steel, [x, y + 0.095, z]),
    ...around(n, (s, c, a, i) => { if (i % 2 === 0) out.light.push([ball(0.020, '#ffd48a', [x + s * r, y + 0.195, z + c * r]), 0.2 + i / n * 0.7]); return [can(0.007, 0.007, 0.17, steel, [x + s * r, y + 0.095, z + c * r], [0, 0, 0], 5)]; }));
}
/** Gang zwischen zwei Räumen: Rippen, Flansche, Stütze und drei kleine Fenster nach vorn */
function tunnel(out, a, b, ground, order) {
  const y = 0.52, d = V(b.x - a.x, 0, b.z - a.z), length = d.length(), dir = d.clone().normalize(), turn = Math.atan2(dir.x, dir.z), at = (t) => [a.x + dir.x * t, y, a.z + dir.z * t], from = a.r * 0.96, to = length - b.r * 0.96, mid = (from + to) / 2;
  const along = (r, w, color, t) => part(cylinder(r, r, w, 26), color, { at: [0, 0, 0], turn: flat }).rotateY(turn).translate(...at(t));
  out.steel.push(along(0.225, to - from + 0.1, cream, mid));
  for (const t of [from + 0.05, to - 0.05]) out.steel.push(along(0.285, 0.05, orange, t), along(0.262, 0.10, dark, t));
  const n = Math.max(2, Math.round((to - from) / 0.24));
  for (let i = 1; i < n; i++) out.steel.push(ring(0.232, 0.018, shade, at(from + (to - from) * i / n), [0, turn, 0], 6));
  const foot = at(mid), low = ground(foot[0], foot[2]);
  out.steel.push(strut([foot[0], low, foot[2]], [foot[0], y - 0.2, foot[2]], 0.05, dark, 9), can(0.11, 0.16, 0.05, dark, [foot[0], low + 0.03, foot[2]], [0, 0, 0], 14));
  const face = Math.abs(Math.sin(turn)) > 0 ? turn - Math.sign(dir.x) * Math.PI / 2 : 0;   // Seite zur Kamera
  for (const t of [(from + mid) / 2 + 0.04, (to + mid) / 2 - 0.04]) { const [x, , z] = at(t); porthole(out, { x, z, r: 0.225 }, face, y + 0.03, 0.075, order, t * 7); }
}
/** Die Buchstaben am Labor, aus Messing geschnitten: A und D */
function letters(out, m, y, word) {
  [...word].forEach((letter, i) => {
    const a = m.turn + (i - (word.length - 1) / 2) * 0.235, w = 0.06, h = 0.085, put = (g) => g.rotateY(a).translate(m.x + Math.sin(a) * (m.wall + 0.012), y, m.z + Math.cos(a) * (m.wall + 0.012)), bar = (x0, y0, x1, y1) => put(box(Math.hypot(x1 - x0, y1 - y0) + 0.014, 0.022, 0.018, '#17304a', [(x0 + x1) / 2, (y0 + y1) / 2, 0], [0, 0, Math.atan2(y1 - y0, x1 - x0)]));
    if (letter === 'A') out.steel.push(bar(-w, -h, 0, h), bar(w, -h, 0, h), bar(-w * 0.55, -h * 0.2, w * 0.55, -h * 0.2));
    else out.steel.push(bar(-w * 0.8, -h, -w * 0.8, h), put(part(new T.TorusGeometry(h * 0.92, 0.011, 5, 14, Math.PI), '#17304a', { at: [-w * 0.75, 0, 0], turn: [0, 0, -Math.PI / 2] })));
  });
}

/** Formen der Station. ground(x, z): Höhe des Bodens neben ihrer Mitte. Liefert je Material Teile und dazu, wann sie landen. */
function build(ground) {
  const rnd = random(77), pieces = [];
  const piece = (turn, make) => { const out = { steel: [], glass: [], light: [], leaf: [], rooms: [] }; make(out); pieces.push([turn, out]); };

  piece(0, (out) => {   // Garten: der größte Raum, unten Zimmer, oben das Gewächshaus
    const m = GARDEN, n = 12;
    legs(out, m, 6, 0.36, ground);
    drum(out, m, FLOOR, WALL);
    for (let i = 0; i < n; i++) porthole(out, m, m.turn + i / n * TAU, 0.545, 0.118, i <= n / 2 ? i / n * 1.1 : (n - i) / n * 1.1, i * 3.7 + 1);
    for (let i = 0; i < n; i++) { const a = m.turn + (i + 0.5) / n * TAU; out.steel.push(box(0.03, 0.44, 0.02, shade, [m.x + Math.sin(a) * (m.r + 0.008), 0.52, m.z + Math.cos(a) * (m.r + 0.008)], [0, a, 0])); }
    railing(out, m, m.r * 1.10, WALL + 0.01, 28);
    const y = WALL + 0.05, top = dome(out, m, y, 1.20, 1.10, 12, m.turn);
    out.steel.push(can(1.19, 1.19, 0.05, '#6d6250', [0, y - 0.02, 0], [0, 0, 0], 48), ring(1.20, 0.035, orange, [0, y, 0]),
      lathe([[1.09, 0.02], [1.09, 0.12], [1.06, 0.135], [1.03, 0.12], [1.03, 0.08]], wood, [0, y, 0]), lathe([[0.76, 0.08], [0.76, 0.12], [0.73, 0.135], [0.70, 0.12], [0.70, 0.02]], wood, [0, y, 0]), lathe([[1.04, 0.105], [0.75, 0.105]], soil, [0, y, 0]),
      lathe([[0.30, 0.0], [0.32, 0.16], [0.30, 0.175], [0.27, 0.16], [0.27, 0.12]], wood, [0, y, 0], 28), lathe([[0.28, 0.145], [0, 0.155]], soil, [0, y, 0], 20));
    out.leaf.push(...moved(tree(rnd), 0, y + 0.13, 0, 0.92, 0.4));
    const beds = ['tomato', '#e85a8a', 'salad', 'corn', 'fern', 'salad', 'tomato', '#8a6ae0', 'corn', 'salad', 'fern', 'tomato', '#e8a03a', 'salad', 'corn', 'fern', 'salad', '#e85a8a'];
    beds.forEach((kind, i) => { const a = i / beds.length * TAU + 0.12, r = 0.82 + (i % 2) * 0.13; out.leaf.push(...moved(plant(kind, rnd), Math.sin(a) * r, y + 0.11, Math.cos(a) * r, 0.86 + rnd() * 0.25, rnd() * 6)); });
    // Pflanzenlicht: ein Reif, der von der Kappe hängt
    for (let i = 0; i < 3; i++) out.steel.push(strut([Math.cos(i * 2.094) * 0.5, y + 0.90, Math.sin(i * 2.094) * 0.5], [0, y + 1.08, 0], 0.006, dark, 4));
    out.steel.push(ring(0.50, 0.026, dark, [0, y + 0.905, 0]));
    out.light.push([ring(0.50, 0.018, '#ffe2f0', [0, y + 0.882, 0]), 0.45]);
    // Auf der Kappe: Blinklicht im Korb
    out.steel.push(...around(4, (s, c) => [can(0.006, 0.006, 0.11, dark, [s * 0.05, top + 0.05, c * 0.05], [0, 0, 0], 5)]), can(0.03, 0.06, 0.025, dark, [0, top + 0.11, 0]));
    out.light.push([ball(0.036, '#ff6a40', [0, top + 0.05, 0]), 0]);
  });

  piece(0.30, (out) => {   // Labor: ein Turm mit zwei Stockwerken, Schüssel und Funkmast
    const m = LAB, r = m.r * 0.90, high = 1.42;
    legs(out, m, 5, 0.65, ground);
    drum(out, m, FLOOR, WALL);
    m.wall = r;
    out.steel.push(lathe([[r, WALL], [r, high - 0.05], [r * 1.05, high - 0.03]], cream, [m.x, 0, m.z], 44),
      lathe([[r * 1.05, high - 0.03], [r * 1.05, high + 0.015], [r * 0.95, high + 0.05], [r * 0.55, high + 0.13], [r * 0.30, high + 0.15], [0, high + 0.155]], roof, [m.x, 0, m.z], 44),
      ...around(12, (s, c) => [strut([m.x + s * r * 0.97, high + 0.048, m.z + c * r * 0.97], [m.x + s * r * 0.28, high + 0.155, m.z + c * r * 0.28], 0.007, shade, 4)]),   // Stehfalze auf dem Blechdach
     
      ring(r * 1.05, 0.024, orange, [m.x, high, m.z]), ring(r * 1.005, 0.012, shade, [m.x, 1.24, m.z]));
    for (let i = 0; i < 8; i++) porthole(out, { ...m, wall: m.r }, m.turn + i / 8 * TAU, 0.535, 0.112, 0.25 + Math.min(i, 8 - i) * 0.13, i * 5.1 + 40);
    for (let i = 0; i < 8; i++) if (i) porthole(out, m, m.turn + i / 8 * TAU, 1.04, 0.098, 0.40 + Math.min(i, 8 - i) * 0.12, i * 2.9 + 71);
    letters(out, m, 1.05, 'ADA');
    railing(out, m, m.r * 1.08, WALL + 0.01, 18);
    // Leiter vom Umlauf aufs Dach
    const a = m.turn + 0.62, side = (d, y, q = r + 0.05) => [m.x + Math.sin(a) * q + Math.cos(a) * d, y, m.z + Math.cos(a) * q - Math.sin(a) * d];
    for (const d of [-0.055, 0.055]) out.steel.push(strut(side(d, WALL + 0.02), side(d, high + 0.12), 0.009, dark, 5));
    for (let i = 0; i < 7; i++) out.steel.push(strut(side(-0.055, 0.90 + i * 0.085), side(0.055, 0.90 + i * 0.085), 0.006, steel, 4));
    // Schüssel: dünne Schale mit Rand, Speichen dahinter und dem Empfänger auf drei Beinen davor
    const bowl = [], face = new T.LatheGeometry(Array.from({ length: 9 }, (_, i) => { const q = 0.36 * i / 8; return new T.Vector2(Math.max(0.0001, q), q * q * 0.95); }), 34), back = face.clone().translate(0, -0.012, 0);
    { const k = back.index.array; for (let i = 0; i < k.length; i += 3) [k[i], k[i + 1]] = [k[i + 1], k[i]]; back.computeVertexNormals(); }
    bowl.push(part(face, '#8d958c'), part(back, shade), ring(0.36, 0.013, orange, [0, 0.123, 0]), ...around(8, (s, c) => [strut([s * 0.07, -0.03, c * 0.07], [s * 0.33, 0.085, c * 0.33], 0.007, steel, 4)]), can(0.05, 0.08, 0.06, dark, [0, -0.04, 0]),
      ...around(3, (s, c) => [strut([s * 0.33, 0.11, c * 0.33], [0, 0.31, 0], 0.006, steel, 4)]), can(0.026, 0.040, 0.07, dark, [0, 0.31, 0], [0, 0, 0], 12), can(0.036, 0.020, 0.03, brass, [0, 0.265, 0], [0, 0, 0], 12));
    for (const g of bowl) out.steel.push(g.rotateX(0.85).rotateY(-0.35).translate(m.x + 0.06, high + 0.37, m.z + 0.06));
    out.steel.push(can(0.07, 0.11, 0.10, dark, [m.x + 0.08, high + 0.18, m.z]), strut([m.x + 0.08, high + 0.18, m.z], [m.x + 0.06, high + 0.36, m.z + 0.02], 0.035, steel, 9), ball(0.05, dark, [m.x + 0.06, high + 0.36, m.z + 0.02]));
    // Gittermast mit rotem Licht und zwei Stabantennen
    const mx = m.x - 0.42, mz = m.z - 0.30, base = high - 0.02, tall = 0.95, w = (t) => 0.065 * (1 - t * 0.6), corner = (i, t) => [mx + Math.cos(i * 2.094) * w(t), base + tall * t, mz + Math.sin(i * 2.094) * w(t)];
    for (let i = 0; i < 3; i++) { out.steel.push(strut(corner(i, 0), corner(i, 1), 0.008, orange, 5)); for (let j = 0; j < 6; j++) out.steel.push(strut(corner(i, j / 6), corner((i + 1) % 3, (j + 1) / 6), 0.0045, j % 2 ? cream : orange, 4)); }
    out.steel.push(can(0.035, 0.035, 0.02, dark, [mx, base + tall, mz]));
    out.light.push([ball(0.030, '#ff5030', [mx, base + tall + 0.035, mz]), 0]);
    for (const [x, z, h] of [[0.45, -0.28, 0.62], [0.30, -0.45, 0.42]]) out.steel.push(can(0.022, 0.028, 0.06, dark, [m.x + x, high + 0.04, m.z + z], [0, 0, 0], 9), strut([m.x + x, high + 0.05, m.z + z], [m.x + x, high + 0.05 + h, m.z + z], 0.006, steel, 5, 0.003), ball(0.011, brass, [m.x + x, high + 0.05 + h, m.z + z]));
  });

  piece(0.52, (out) => {   // Werft: rundes Tor für die Drohnen, darüber die kleine Kuppel mit Adas Teetisch
    const m = DOCK;
    legs(out, m, 5, 1.1, ground);
    drum(out, m, FLOOR, WALL);
    for (let i = 1; i < 9; i++) porthole(out, m, m.turn + i / 9 * TAU, 0.545, 0.108, 0.35 + Math.min(i, 9 - i) * 0.13, i * 4.3 + 17);
    // Tor: schwerer Rahmen, offene Klappe, warmes Licht dahinter
    const a = m.turn, s = Math.sin(a), c = Math.cos(a), gate = (g) => g.rotateY(a).translate(m.x + s * m.r * 0.985, 0.53, m.z + c * m.r * 0.985);
    out.steel.push(gate(part(new T.TorusGeometry(0.235, 0.045, 9, 32), orange, { at: [0, 0, 0.03] })), gate(part(cylinder(0.235, 0.235, 0.08, 30, 1), dark, { at: [0, 0, 0.0], turn: flat })), gate(box(0.10, 0.05, 0.05, dark, [0, 0.265, 0.05])));
    for (let i = 0; i < 12; i++) { const b = i / 12 * TAU; out.steel.push(gate(part(new T.SphereGeometry(0.013, 6, 5), brass, { at: [Math.cos(b) * 0.235, Math.sin(b) * 0.235, 0.075] }))); }
    out.rooms.push({ at: [m.x + s * m.r * 1.045, 0.53, m.z + c * m.r * 1.045], a, r: 0.20, order: 0.30, seed: 9.5 });
    const door = (g) => gate(g.translate(0.23, 0, 0).rotateY(-1.95).translate(-0.27, 0, 0.05).scale(-1, 1, 1));
    const lid = [part(cylinder(0.215, 0.215, 0.045, 30), cream, { turn: flat }), ring(0.215, 0.018, dark, [0, 0, 0], [0, 0, 0]), ring(0.09, 0.012, brass, [0, 0, 0.045], [0, 0, 0]), ...[0, 1, 2].map((i) => box(0.17, 0.012, 0.012, brass, [0, 0, 0.045], [0, 0, i * 1.047]))];
    for (const g of lid) { const d = door(g), p = d.attributes.position, n = d.attributes.normal; for (let i = 0; i < p.count; i += 3) for (const q of [p, n]) { const t = [q.getX(i + 1), q.getY(i + 1), q.getZ(i + 1)]; q.setXYZ(i + 1, q.getX(i + 2), q.getY(i + 2), q.getZ(i + 2)); q.setXYZ(i + 2, ...t); } out.steel.push(d); }   // gespiegelt, also Dreiecke umdrehen
    // Rampe und Landeplatz mit angedockter Drohne
    const px = m.x + s * (m.r + 0.62), pz = m.z + c * (m.r + 0.62), low = ground(px, pz);
    out.steel.push(can(0.34, 0.38, 0.05, dark, [px, 0.10, pz], [0, 0, 0], 32), ring(0.34, 0.016, orange, [px, 0.125, pz]), ...around(4, (u, v) => [strut([px + u * 0.27, low - 0.05, pz + v * 0.27], [px + u * 0.27, 0.09, pz + v * 0.27], 0.025, steel, 7)], 0.5), gate(box(0.30, 0.025, 0.34, '#5d6d73', [0, -0.335, 0.20], [0.42, 0, 0])));
    out.steel.push(...moved([toyDrone('#e8b52c').toNonIndexed()], px, 0.40, pz, 0.82, a + 0.5));
    for (let i = 0; i < 8; i++) { const b = i / 8 * TAU; out.light.push([ball(0.017, i % 2 ? '#7fe8ff' : '#ffd48a', [px + Math.sin(b) * 0.34, 0.14, pz + Math.cos(b) * 0.34]), 0.5 + i * 0.03]); }
    railing(out, m, m.r * 1.08, WALL + 0.01, 20);
    const y = WALL + 0.04, top = dome(out, m, y, 0.76, 0.62, 9, 0.2);
    out.steel.push(can(0.755, 0.755, 0.04, '#7d5a38', [m.x, y - 0.01, m.z], [0, 0, 0], 40), ring(0.76, 0.030, orange, [m.x, y, m.z]));
    // Tisch, zwei Stühle, eine Kanne und zwei Tassen
    const tx = m.x + 0.05, tz = m.z + 0.16;
    out.steel.push(can(0.17, 0.17, 0.018, '#a9743f', [tx, y + 0.22, tz], [0, 0, 0], 24), can(0.018, 0.018, 0.2, dark, [tx, y + 0.12, tz], [0, 0, 0], 8), can(0.09, 0.10, 0.015, dark, [tx, y + 0.02, tz], [0, 0, 0], 16));
    for (const d of [-1, 1]) { const x = tx + d * 0.29; out.steel.push(can(0.075, 0.07, 0.02, '#b8432e', [x, y + 0.14, tz], [0, 0, 0], 16), can(0.012, 0.012, 0.12, dark, [x, y + 0.08, tz], [0, 0, 0], 6), can(0.055, 0.06, 0.012, dark, [x, y + 0.02, tz], [0, 0, 0], 12), box(0.016, 0.17, 0.13, '#b8432e', [x + d * 0.072, y + 0.235, tz], [0, 0, d * -0.14])); out.steel.push(can(0.018, 0.014, 0.024, '#f4efe0', [tx + d * 0.095, y + 0.242, tz + 0.05], [0, 0, 0], 10)); }
    out.steel.push(ball(0.042, '#3f7f96', [tx, y + 0.268, tz - 0.02], [1, 0.85, 1]), ball(0.012, brass, [tx, y + 0.309, tz - 0.02]), strut([tx + 0.035, y + 0.265, tz - 0.02], [tx + 0.075, y + 0.295, tz - 0.02], 0.009, '#3f7f96', 6, 0.006), ring(0.024, 0.005, '#3f7f96', [tx - 0.048, y + 0.268, tz - 0.02], [0, 0, 0], 5));
    out.steel.push(strut([tx, y + 0.40, tz], [m.x, top - 0.18, m.z], 0.004, dark, 4), can(0.022, 0.075, 0.05, orange, [tx, y + 0.42, tz], [0, 0, 0], 16));
    out.light.push([ball(0.026, '#ffe0a0', [tx, y + 0.395, tz]), 0.6]);
    out.leaf.push(...moved(plant('fern', rnd), m.x - 0.42, y + 0.09, m.z - 0.22, 0.85), ...moved(plant('fern', rnd), m.x + 0.46, y + 0.09, m.z - 0.18, 0.75), ...moved(plant('#e85a8a', rnd), m.x - 0.03, y + 0.09, m.z - 0.5, 0.9));
    for (const [x, z] of [[-0.42, -0.22], [0.46, -0.18], [-0.03, -0.5]]) out.steel.push(can(0.08, 0.055, 0.10, '#b8653a', [m.x + x, y + 0.05, m.z + z], [0, 0, 0], 14), can(0.07, 0.07, 0.01, soil, [m.x + x, y + 0.095, m.z + z], [0, 0, 0], 12));
    out.light.push([ball(0.028, '#7fe8ff', [m.x, top + 0.02, m.z]), 0.1]);
  });

  piece(0.72, (out) => {   // Gänge, Leitungen, Kristallspeicher und die Scheinwerfer davor
    tunnel(out, LAB, GARDEN, ground, 0.18);
    tunnel(out, GARDEN, DOCK, ground, 0.28);
    // Der Strom kommt aus Kristallen: ein Käfig hinter dem Gang, leuchtend gefüllt
    const kx = -1.15, kz = 1.55, ky = ground(kx, kz);
    out.steel.push(can(0.25, 0.30, 0.12, dark, [kx, ky + 0.06, kz], [0, 0, 0], 22), can(0.25, 0.25, 0.05, orange, [kx, ky + 0.60, kz], [0, 0, 0], 22), can(0.10, 0.22, 0.07, dark, [kx, ky + 0.66, kz], [0, 0, 0], 18), ring(0.235, 0.010, brass, [kx, ky + 0.36, kz]), ...around(8, (s, c) => [strut([kx + s * 0.235, ky + 0.12, kz + c * 0.235], [kx + s * 0.235, ky + 0.58, kz + c * 0.235], 0.010, steel, 5)]));
    for (let i = 0; i < 6; i++) { const a = i * 2.4, q = i ? 0.10 : 0, h = 0.36 - (i % 3) * 0.07; out.light.push([part(new T.CylinderGeometry(0.001, 0.045, h, 6), ['#58d8ee', '#8a6af0', '#58b8f0'][i % 3], { at: [kx + Math.cos(a) * q, ky + 0.12 + h / 2, kz + Math.sin(a) * q], turn: [Math.sin(a) * 0.25, a, Math.cos(a) * -0.25] }), 0]); }
    const pipe = (points, r = 0.026, color = '#4d5a60') => { const way = points.map(([x, up, z]) => V(x, ground(x, z) + up, z)); out.steel.push(tube(way, r, r, color, color, 7, points.length * 6, 1)); for (let i = 1; i < points.length - 1; i++) out.steel.push(ring(r + 0.008, 0.008, brass, way[i].toArray(), [0, Math.atan2(way[i + 1].x - way[i - 1].x, way[i + 1].z - way[i - 1].z), 0], 5)); };
    pipe([[kx + 0.22, 0.08, kz], [-0.75, 0.05, 1.62], [-0.45, 0.10, 1.35], [-0.35, 0.42, 1.22]]);
    pipe([[kx - 0.22, 0.08, kz], [-1.55, 0.05, 1.62], [-1.75, 0.12, 1.42], [-1.85, 0.40, 1.24]]);
    for (const [x, z, turn] of [[-1.75, 2.15, 2.75], [1.15, 1.95, 3.45]]) {   // zwei Scheinwerfer strahlen die Station an
      const y = ground(x, z), s = Math.sin(turn), c = Math.cos(turn);
      out.steel.push(can(0.11, 0.16, 0.06, dark, [x, y + 0.02, z], [0, 0, 0], 14), strut([x, y, z], [x, y + 0.42, z], 0.018, steel, 7), can(0.085, 0.055, 0.12, orange, [x, y + 0.47, z], [Math.PI / 2 - 0.45, 0, 0], 16).translate(-x, 0, -z).rotateY(turn).translate(x, 0, z));
      out.light.push([part(new T.CircleGeometry(0.074, 18), '#fff0cc', { turn: [-0.45, 0, 0] }).rotateY(turn).translate(x + s * 0.056, y + 0.497, z + c * 0.056), 0.05]);
    }
  });
  return pieces;
}

const LAND = { vertexHead: 'attribute vec3 aStep; uniform float uBuild, uLit; varying vec3 vPart; varying float vOrder;', fragmentHead: 'uniform float uBuild, uLit; varying vec3 vPart; varying float vOrder;',
  // Jedes Teil sinkt an seinem Seil vom Schiff herab und setzt sanft auf. Was noch nicht dran ist, ist nicht da
  vertex: /* glsl */`vPart = position; vOrder = aStep.y;
    { float q = clamp((uBuild - aStep.x) / 0.28, 0.0, 1.0), left = 1.0 - q; transformed.y += left * left * 11.0; transformed.x += left * left * 1.4; transformed *= step(0.0001, q); }` };

/** Wann (Aufbau 0 bis 1) welcher Raum aufsetzt: Zeitpunkt, x, z, Radius. Dort wirbelt Sand auf, siehe land() in scene.js */
export const LANDINGS = [[0, GARDEN], [0.30, LAB], [0.52, DOCK]].map(([turn, { x, z, r }]) => [(turn + 0.24) / 1.02, x, z, r * 1.25]);

export class Station {
  /** ground(x, z): Höhe des Bodens neben der Mitte der Station */
  constructor(ground) {
    this.group = new T.Group();
    this.look = { uBuild: { value: 1.4 }, uLit: { value: 1 } };
    const all = { steel: [], glass: [], light: [], leaf: [] }, rooms = [];
    for (const [turn, out] of build(ground)) {
      const stamp = (g, order = 0) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const n = g.attributes.position.count, data = new Float32Array(n * 3); for (let i = 0; i < n; i++) { data[i * 3] = turn; data[i * 3 + 1] = order; } g.setAttribute('aStep', new T.BufferAttribute(data, 3)); return g; };
      for (const name of ['steel', 'glass', 'leaf']) all[name].push(...out[name].map((g) => stamp(g)));
      all.light.push(...out.light.map(([g, order]) => stamp(g, order)));
      rooms.push(...out.rooms.map((room) => ({ ...room, turn })));
    }
    const sea = (material, extra) => seaMaterial(material, { ...LAND, uniforms: this.look, ...extra });
    const centers = [GARDEN, LAB, DOCK].map(({ x, z, r }) => `vec3(${x.toFixed(3)}, ${z.toFixed(3)}, ${r.toFixed(3)})`);
    const hull = sea(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.35 }), { relief: true, caustics: '0.6', fragment: /* glsl */`
      { // Blech: Nähte mit Nieten rund um jeden Raum, darunter leichte Laufspuren
        vec3 m = ${centers[0]}; if (length(vPart.xz - ${centers[1]}.xy) < 1.0) m = ${centers[1]}; if (length(vPart.xz - ${centers[2]}.xy) < 1.05) m = ${centers[2]};
        vec2 off = vPart.xz - m.xy; float wall = smoothstep(0.55, 0.80, length(off) / m.z) * step(abs(nw.y), 0.45) * step(0.42, vColor.r) * step(vColor.b, vColor.r * 0.86), a = atan(off.x, off.y) * m.z;
        vec2 r = rockRelief(vWorld * 0.8, nw, 0.10);
        float seam = min(abs(fract(a * 2.9) - 0.5) / 2.9, min(abs(vPart.y - 0.68), abs(vPart.y - 0.38)));
        float rivet = smoothstep(0.0085, 0.0045, length(vec2(abs(fract(a * 2.9) - 0.5) / 2.9 - 0.016, (fract(vPart.y * 16.0) - 0.5) / 16.0)));
        float drip = smoothstep(0.55, 0.95, texture2D(tRock, vec2(a * 0.9, vPart.y * 0.10)).b) * 0.35;
        diffuseColor.rgb *= (0.66 + 0.5 * r.x) * (1.0 - wall * (0.42 * smoothstep(0.007, 0.002, seam) + drip * 0.5)) * (1.0 + wall * rivet * 0.22);
        float pale = smoothstep(0.35, 0.60, vColor.r) * smoothstep(0.30, 0.50, vColor.b);   // heller Lack ist matt, sonst brennt die Sonne einen weißen Fleck hinein
        roughnessFactor = mix(roughnessFactor, 0.80, pale); metalnessFactor *= 1.0 - 0.8 * pale;
        nw = normalize(nw + vec3(0.0, wall * rivet * 0.18, 0.0)); }` });
    const leaves = sea(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: T.DoubleSide }), { thin: '0.10', caustics: '0.5',
      fragment: 'totalEmissiveRadiance += diffuseColor.rgb * vec3(1.05, 0.90, 0.95) * uLit * 0.30;' });   // das Pflanzenlicht
    const glass = sea(new T.MeshPhysicalMaterial({ color: '#9fe8ee', roughness: 0.03, metalness: 0.1, transparent: true, opacity: 0.13, envMapIntensity: 5, depthWrite: false }), { caustics: '0.0', fragment: /* glsl */`
      { float edge = pow(max(1.0 - abs(dot(normalize(vViewPosition), normalize(vNormal))), 0.0), 2.0); diffuseColor.a = 0.05 + 0.34 * edge; totalEmissiveRadiance += vec3(1.0, 0.66, 0.36) * uLit * (0.035 + 0.10 * edge); }` });
    const light = new T.MeshBasicMaterial({ vertexColors: true });
    light.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms, this.look);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${LAND.vertexHead}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${LAND.vertex}`);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${LAND.fragmentHead}`)
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 0.05 + 1.25 * smoothstep(vOrder * 0.8, vOrder * 0.8 + 0.06, uLit);');
    };
    light.customProgramCacheKey = () => 'station light';
    this.meshes = [new T.Mesh(weld(T.mergeGeometries(all.steel)), hull), new T.Mesh(weld(T.mergeGeometries(all.leaf)), leaves), new T.Mesh(T.mergeGeometries(all.light), light), new T.Mesh(this.windows(rooms), this.rooms()), new T.Mesh(T.mergeGeometries(all.glass), glass)];
    this.meshes[0].receiveShadow = this.meshes[1].receiveShadow = true;
    this.meshes.at(-1).renderOrder = 3;
    this.group.add(...this.meshes);
  }

  /** Alle runden Scheiben als ein Netz. aRoom: Platz auf der Scheibe, wann das Licht angeht, welches Zimmer */
  windows(rooms) {
    const position = [], normal = [], side = [], room = [], step = [], index = [], n = 26;
    for (const { at: [x, y, z], a, r, order, seed, turn } of rooms) {
      const from = position.length / 3, s = Math.sin(a), c = Math.cos(a);
      for (let i = 0; i <= n; i++) {
        const u = i ? Math.cos(i / n * TAU) : 0, v = i ? Math.sin(i / n * TAU) : 0;
        position.push(x + u * r * c, y + v * r, z - u * r * s); normal.push(s, 0, c); side.push(c, 0, -s); room.push(u, v, seed); step.push(turn, order, 0);
        if (i) index.push(from, from + i, from + (i % n) + 1);
      }
    }
    const g = new T.BufferGeometry();
    for (const [name, data] of Object.entries({ position, normal, aSide: side, aRoom: room, aStep: step })) g.setAttribute(name, new T.Float32BufferAttribute(data, 3));
    return g.setIndex(index);
  }

  /** Hinter jeder Scheibe rechnet der Shader ein kleines Zimmer aus: Rückwand mit Regal oder Bett, Decke, Boden, Lampe. Kostet kein einziges Dreieck. */
  rooms() {
    const material = new T.MeshBasicMaterial();
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms, this.look);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${LAND.vertexHead}\nattribute vec3 aSide, aRoom; varying vec3 vRoom, vEye;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n${LAND.vertex}
          { vec3 eye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz - transformed; vRoom = aRoom; vEye = vec3(dot(eye, aSide), eye.y, dot(eye, normal)); }`);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${LAND.fragmentHead}\nuniform float uTime; varying vec3 vRoom, vEye;
        float dice(float n) { return fract(sin(n * 78.233) * 43758.5453); }
        float block(vec2 p, vec2 at, vec2 half_) { vec2 d = abs(p - at) - half_; return smoothstep(0.05, 0.0, max(d.x, d.y)); }
        vec3 inside(vec2 q, vec3 dir, float seed) {
          vec3 size = vec3(1.55, 1.25, 1.9), p = vec3(q, 0.0), d = normalize(dir);
          vec3 far = (sign(d) * size - p) / d; far.z = -size.z / d.z;
          float t = min(far.x, min(far.y, far.z)); vec3 hit = p + d * t;
          vec3 tint = mix(vec3(1.0, 0.70, 0.38), vec3(1.0, 0.82, 0.60), dice(seed)), c;
          float lamp = 1.0 / (0.55 + 0.75 * dot(hit - vec3(0.0, 0.75, -0.95), hit - vec3(0.0, 0.75, -0.95)));
          if (t == far.z) {   // Rückwand: mal ein Regal mit Büchern, mal ein Bild über dem Bett, mal eine Schalttafel
            float kind = floor(dice(seed + 3.1) * 3.0); vec2 w = hit.xy;
            c = vec3(0.62, 0.50, 0.36);
            if (kind < 1.0) { float row = floor(w.y * 1.9 + 0.2), book = floor(w.x * 7.0); vec3 back_ = 0.35 + 0.65 * vec3(dice(book + row * 7.0), dice(book * 2.3 + row), dice(book * 5.1 + row)); c = mix(c * 0.30, back_ * vec3(0.7, 0.45, 0.35), step(fract(w.y * 1.9 + 0.2), 0.50 + 0.35 * dice(book * 1.7 + row * 3.0)) * step(0.12, fract(w.x * 7.0))); c = mix(c, vec3(0.30, 0.18, 0.09), step(0.90, fract(w.y * 1.9 + 0.2))); }
            else if (kind < 2.0) { c = mix(c, vec3(0.10, 0.32, 0.42), block(w, vec2(0.15, 0.42), vec2(0.42, 0.26))); c = mix(c, vec3(0.75, 0.62, 0.30), block(w, vec2(0.30, 0.52), vec2(0.07, 0.07))); c = mix(c, vec3(0.62, 0.20, 0.14), block(w, vec2(0.0, -0.72), vec2(1.1, 0.24))); c = mix(c, vec3(0.90, 0.86, 0.76), block(w, vec2(-0.85, -0.45), vec2(0.28, 0.12))); }
            else { vec2 g = fract(w * 3.2) - 0.5; float on = step(0.5, dice(floor(w.x * 3.2) + floor(w.y * 3.2) * 9.0 + floor(uTime * 0.7 + seed))); c = mix(vec3(0.20, 0.27, 0.30), mix(vec3(0.10, 0.75, 0.60), vec3(1.0, 0.55, 0.15), on) * 1.5, smoothstep(0.22, 0.12, length(g)) * step(-0.55, w.y)); }
          } else if (t == far.y) c = d.y > 0.0 ? vec3(0.72, 0.64, 0.50) : vec3(0.34, 0.20, 0.11) * (0.8 + 0.4 * step(0.5, fract(hit.x * 2.5)));
          else c = vec3(0.56, 0.46, 0.34) * (0.85 + 0.15 * step(0.1, fract(hit.z * 2.0)));
          // Davor steht etwas auf der Fensterbank: Topfpflanze, Lampe oder Tasse
          float near = (-0.45 - p.z) / d.z; vec2 s = (p + d * near).xy; float thing = dice(seed + 8.7), shape = 0.0; vec3 what = vec3(0.10, 0.30, 0.08);
          if (thing < 0.4) { shape = block(s, vec2(0.38, -0.70), vec2(0.13, 0.14)); what = mix(what, vec3(0.55, 0.25, 0.12), shape); for (float k = -2.0; k < 3.0; k++) { vec2 l = s - vec2(0.38, -0.55), e = vec2(sin(k * 0.55), cos(k * 0.55)); float up = clamp(dot(l, e), 0.0, 0.52); shape = max(shape, smoothstep(0.10, 0.05, length(l - e * up) + up * 0.08)); } }
          else if (thing < 0.7) { float hood = smoothstep(0.02, -0.02, abs(s.x + 0.42) - 0.22 + (s.y + 0.30) * 0.30) * smoothstep(-0.32, -0.28, s.y) * smoothstep(0.06, 0.02, s.y); shape = max(hood, max(block(s, vec2(-0.42, -0.50), vec2(0.0, 0.22)), block(s, vec2(-0.42, -0.72), vec2(0.10, 0.02)))); what = mix(vec3(0.12, 0.08, 0.05), vec3(1.7, 0.95, 0.35), hood); }
          else if (thing < 0.85) { shape = max(block(s, vec2(0.30, -0.60), vec2(0.09, 0.12)), smoothstep(0.03, 0.0, abs(length(s - vec2(0.46, -0.58)) - 0.07))); what = vec3(0.70, 0.18, 0.12); }
          c *= tint * lamp * 1.9;
          c += vec3(2.6, 1.9, 1.1) * smoothstep(0.24, 0.16, length((p + d * ((-0.95 - p.z) / d.z)).xy - vec2(0.0, 0.92)) );   // die Lampe selbst
          return mix(c, what * (0.35 + 0.65 * tint), shape);
        }`).replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        { vec2 q = vRoom.xy; float r = length(q), start = vOrder * 0.8, on = smoothstep(start, start + 0.03, uLit);
          on *= 1.0 - 0.75 * step(0.5, fract((uLit - start) * 60.0)) * step(uLit, start + 0.055) * step(uLit, 0.999);   // flackert kurz, dann brennt es ruhig
          vec3 eye = normalize(vEye);
          float rim = pow(1.0 - clamp(eye.z, 0.0, 1.0), 3.0);
          vec3 c = inside(q, -vEye, vRoom.z) * mix(0.035, 1.65, on);
          c = mix(c, vec3(0.05, 0.22, 0.27), 0.10 + 0.55 * rim) + vec3(0.25, 0.42, 0.44) * smoothstep(0.10, 0.0, abs(q.y - q.x * 0.6 - 0.62) - 0.07) * 0.30 * smoothstep(1.0, 0.7, r);
          diffuseColor.rgb = c * (1.0 - 0.55 * smoothstep(0.80, 1.0, r)); }`);
    };
    material.customProgramCacheKey = () => 'station rooms';
    return material;
  }

  /** build: 0 bis 1 Aufbau, lit: 0 bis 1 Lichter */
  show(build, lit) { this.look.uBuild.value = build * 1.02; this.look.uLit.value = lit; }
}

/** Seitenansicht für die Tafel neben der Meridian: Striche [x0, y0, x1, y1], Boden bei y = 0 */
export function plan() {
  const lines = [], arc = (cx, cy, rx, ry, from, to, n = 12) => { for (let i = 0; i < n; i++) { const a = from + (to - from) * i / n, b = from + (to - from) * (i + 1) / n; lines.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, cx + Math.cos(b) * rx, cy + Math.sin(b) * ry]); } };
  for (const m of [GARDEN, LAB, DOCK]) {
    const { x, r } = m, lab = m === LAB, high = lab ? 1.42 : WALL;
    lines.push([x - r, FLOOR, x + r, FLOOR], [x - r, FLOOR, x - r, WALL], [x + r, FLOOR, x + r, WALL], [x - r, WALL, x + r, WALL], [x - r * 0.9, FLOOR, x - r * 1.2, 0], [x + r * 0.9, FLOOR, x + r * 1.2, 0]);
    if (lab) lines.push([x - r * 0.9, WALL, x - r * 0.9, high], [x + r * 0.9, WALL, x + r * 0.9, high], [x - r * 0.9, high, x + r * 0.9, high], [x, high, x, high + 0.3], [x - 0.5, high, x - 0.5, high + 0.95]);
    else arc(x, WALL, m === GARDEN ? 1.2 : 0.76, m === GARDEN ? 1.1 : 0.62, 0, Math.PI, m === GARDEN ? 14 : 10);
    const n = m === GARDEN ? 4 : 2;
    for (let i = 0; i < n; i++) arc(x + (i - (n - 1) / 2) * 0.6, 0.53, 0.11, 0.11, 0, TAU, 7);
  }
  arc(LAB.x, 1.42 + 0.62, 0.34, 0.34, Math.PI * 1.05, Math.PI * 1.95, 7);   // Schüssel
  lines.push([GARDEN.x - 0.5, WALL, GARDEN.x - 0.42, WALL + 1.0], [GARDEN.x + 0.5, WALL, GARDEN.x + 0.42, WALL + 1.0], [LAB.x + LAB.r, 0.42, -GARDEN.r, 0.42], [LAB.x + LAB.r, 0.64, -GARDEN.r, 0.64], [GARDEN.r, 0.42, DOCK.x - DOCK.r, 0.42], [GARDEN.r, 0.64, DOCK.x - DOCK.r, 0.64], [-3.5, 0, 3.6, 0]);
  return lines;
}
/** Höchster Punkt der Kuppel, für die Kamera im Spiel */
export const TOP = 2.0;
