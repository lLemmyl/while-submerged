// Die Tiefseestation, das große Ziel des Spiels: Adas Entwurf mit Garten, Labor und Werft. Was sie zeigt, muss zum Text am
// Ende von Kapitel 2 passen (game/story.py) und zur Zeichnung an der Tafel neben der Meridian (plan() unten).
import * as T from '../vendor/three.js';
import { garden, grown, SHEET, sprout, twigs } from './garden.js';
import { cylinder, part, random, strut, toyDrone, weld } from './models.js';
import { tube } from './nature.js';
import { named } from './polish.js';
import { furnished, PANE, PANE_HEAD, QUARTERS, quarters } from './quarters.js';
import { furnish, INSIDE, inside } from './salons.js';
import { bulbs, GEAR, rich, seaMaterial, TIMBER, uniforms } from './shaders.js';

const V = (x, y, z) => new T.Vector3(x, y, z), TAU = Math.PI * 2, flat = [Math.PI / 2, 0, 0], smooth = T.MathUtils.smoothstep, clamp = T.MathUtils.clamp;
const cream = '#ddd2b4', roof = '#5c7470', shade = '#9fa79f', dark = '#27343c', steel = '#8f9ea4', brass = '#cf9038', orange = '#e07a24', soil = '#3a2a1c', wood = '#8a6238';
const can = (top, bottom, h, color, at, turn = [0, 0, 0], sides = 20) => part(cylinder(top, bottom, h, sides), color, { at, turn });
const ring = (r, thick, color, at, turn = flat, sides = 6, arc = TAU) => part(new T.TorusGeometry(r, thick, sides, Math.round(arc * (r * 7 + 2.6)) + 2, arc), color, { at, turn });
const ball = (r, color, at, scale = [1, 1, 1]) => part(new T.SphereGeometry(r, 14, 10), color, { at, scale });
const box = (w, h, d, color, at, turn = [0, 0, 0]) => part(new T.BoxGeometry(w, h, d), color, { at, turn });
const lathe = (rows, color, [x, y, z], sides = 56) => part(new T.LatheGeometry(rows.map(([r, h]) => new T.Vector2(r, h)), sides), color, { at: [x, y, z] });
const around = (n, make, from = 0) => Array.from({ length: n }, (_, i) => { const a = from + i / n * TAU; return make(Math.sin(a), Math.cos(a), a, i); }).flat();

/** Die drei Räume: Platz (z zur Kamera), Radius, wann sie beim Bau landen */
export const GARDEN = { x: 0, z: 0, r: 1.32, turn: 0.10 }, LAB = { x: -2.25, z: 0.72, r: 0.78, turn: 0.34 }, DOCK = { x: 2.3, z: 0.78, r: 0.86, turn: 0.46 };
const FLOOR = 0.26, WALL = 0.80;   // Unterkante und Oberkante der Wände

/** Rundes Fenster: Fassung mit Schrauben. Die Scheibe mit dem Zimmer dahinter kommt in rooms. */
function porthole(out, module, a, y, r, order, seed) {
  const { x, z } = module, R = module.wall ?? module.r, s = Math.sin(a), c = Math.cos(a), at = [x + s * (R + 0.005), y, z + c * (R + 0.005)];
  out.steel.push(ring(r * 1.12, r * 0.20, brass, at, [0, a, 0], 8));
  for (let i = 0; i < 8; i++) { const b = i * TAU / 8 + 0.39, q = r * 1.13; out.steel.push(part(new T.SphereGeometry(r * 0.085, 6, 4), dark, { at: [at[0] + Math.cos(b) * q * c + s * r * 0.2, y + Math.sin(b) * q, at[2] - Math.cos(b) * q * s + c * r * 0.2] })); }
  out.rooms.push({ at: [x + s * (R + 0.012), y, z + c * (R + 0.012)], a, r: r * 1.0, order, seed });
}

/** Ein gebogenes Blatt entlang +z, in der Mitte am breitesten */
let fine = false;   // Stufe „Tiefsee“: runde Blätter mit welligem Rand, dazu aLeaf = Platz quer und längs im Blatt und was es ist
const LEAVES = { plain: 0, fern: 1, corn: 2, petal: 3, tomato: 4 }, OTHERS = { stem: 5, fruit: 6, cob: 7, bark: 8 };
const mark = (g, what) => { g.userData.what = OTHERS[what]; return g; }, berry = (r) => new T.SphereGeometry(r, ...(fine ? [26, 18] : [9, 7]));
function leaf(length, width, bend, low, high, what = 'plain') {
  if (fine) return fineLeaf(length, width, bend, low, high, LEAVES[what]);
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
let nth = 0;
function fineLeaf(length, width, bend, low, high, what) {
  const g = new T.PlaneGeometry(1, 1, 8, 18), p = g.attributes.position, c = [], at = [], a = new T.Color(low), b = new T.Color(high), m = new T.Color(), s = ++nth * 1.7, wild = (k) => 0.5 + 0.5 * Math.sin(s * k);
  const turn = (wild(3.1) - 0.5) * 0.5, wave = what === 3 ? 0.10 : 0.16, folds = 5 + 4 * wild(5.3), arc = bend * (0.85 + 0.4 * wild(7.7)), dry = wild(9.1) ** 6;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) + 0.5, e = p.getX(i) * 2, side = Math.abs(e);
    let w = width * Math.sin(Math.min(1, t * (what === 2 ? 0.98 : 1.03) + (what === 3 ? 0.16 : 0.05)) * Math.PI) ** (what === 2 ? 0.55 : 0.8);
    if (what === 4) w *= 0.72 + 0.42 * Math.abs(Math.sin(t * Math.PI * 2.6 + 0.4));   // Tomate: gelappt
    const ripple = Math.sin(t * folds * 2.2 + s + (e > 0 ? 1.3 : 0)) * side * side * w * wave * 1.6, x = e * w * 0.5, y = Math.sin(t * arc) / Math.max(0.01, arc) * length * 0.9, z = (1 - Math.cos(t * arc)) / Math.max(0.01, arc) * length * 0.9, lift = side * w * 0.20 - side * side * w * 0.10 + ripple;
    p.setXYZ(i, x * Math.cos(turn * t) + lift * Math.sin(turn * t), y + lift, z - x * Math.sin(turn * t)); at.push(e, t, what + 0.98 * wild(2.3) * 0.5);
    m.lerpColors(a, b, 0.25 + t * 0.5 + 0.2 * side).lerp(new T.Color(what === 3 ? '#fff4ea' : '#b58a35'), what === 3 ? 0 : dry * 0.6 * Math.max(0, t * 1.4 + side * 0.4 - 0.7)).toArray(c, i * 3);
  }
  g.computeVertexNormals(); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setAttribute('aLeaf', new T.Float32BufferAttribute(at, 3)); g.deleteAttribute('uv');
  return g.toNonIndexed();
}
/** Eine Frucht am Stiel, oben mit Kelch */
const hung = (at, r, color, drop) => [mark(part(berry(r), color, { at: [at.x, at.y - drop - r, at.z], scale: [1, 0.93, 1] }), 'fruit'), tube([V(at.x, at.y, at.z), V(at.x + 0.004, at.y - drop * 0.5, at.z), V(at.x, at.y - drop - r * 0.10, at.z)], 0.0030, 0.0036, '#4a6a26', '#5d7a2c', 6, 5),
  ...around(5, (s, c, a) => [leaf(r * 0.95, r * 0.42, 1.7, '#35591c', '#5d7a2c').rotateX(1.25).rotateY(a).translate(at.x, at.y - drop - r * 0.12, at.z)])];
/** Abfotografierte Pflanzen, siehe garden.js. Tomaten ranken am Stab */
const SPROUTS = { salad: ['salad1', 'salad2', 'salad3', 'salad2'], fern: ['fern1', 'fern3', 'fern2', 'fern4'], tomato: ['tomato1', 'tomato2', 'tomato3'], '#e85a8a': ['pink1', 'pink2', 'pink3'], '#8a6ae0': ['purple1', 'purple2', 'purple3'], '#e8a03a': ['orange1', 'orange3', 'orange2'] };
/** Feines Beet: krümelige Erde, Rand aus einzelnen Brettern, Dielen auf dem Weg. Bilder 11 und 12 in garden.webp */
function soiled(y) {
  const quads = (rows, sheet) => {   // Gitter aus [x, y, z, u, v]
    const position = [], at = []; for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < rows[i].length; j++) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) { const v = rows[i + a][j + b]; position.push(v[0], v[1], v[2]); at.push(v[3], v[4], SHEET + sheet + 0.25); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(position, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(new Float32Array(position.length), 3)); g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(position.length).fill(1), 3)); g.setAttribute('aLeaf', new T.Float32BufferAttribute(at, 3)); return g; };
  const smooth_ = (g) => { const w = weld(g.deleteAttribute('normal')); w.computeVertexNormals(); return w.toNonIndexed(); }, flat_ = (g) => { g.computeVertexNormals(); return g; };
  const lump = (x, z) => 0.5 * Math.sin(x * 23 + 3 * Math.sin(z * 9)) * Math.sin(z * 27 + 2 * Math.sin(x * 11)) + 0.32 * Math.sin(x * 61 + z * 17) * Math.sin(z * 57 - x * 23) + 0.18 * Math.sin(x * 131 - z * 71) * Math.sin(z * 149 + x * 37);
  const annulus = (from, to, rings, sides, make, sheet, size) => quads(Array.from({ length: sides + 1 }, (_, i) => Array.from({ length: rings + 1 }, (_, j) => { const a = (i % sides) / sides * TAU, r = from + (to - from) * j / rings, x = Math.sin(a) * r, z = Math.cos(a) * r; return [x, y + make(x, z, (r - from) / (to - from)), z, x / size, z / size]; })), sheet);
  const heap = (h) => (x, z, t) => h + 0.012 * Math.sin(t * Math.PI) ** 0.5 + 0.011 * lump(x, z), out = [smooth_(annulus(0.75, 1.04, 16, 220, heap(0.106), 11, 0.62)), smooth_(annulus(0.0, 0.28, 12, 72, heap(0.150), 11, 0.62)), flat_(annulus(0.31, 0.71, 1, 96, () => 0.0085, 12, 0.62)), flat_(annulus(1.08, 1.185, 1, 120, () => 0.0085, 12, 0.62))];
  const wall = (r, high, n, side) => { for (let i = 0; i < n; i++) {   // Bretter hochkant im Kreis, jedes etwas anders
    const a = i / n * TAU, wide = TAU * r / n * 0.485, w = (k) => 0.5 + 0.5 * Math.sin(i * k + r * 9), h = high + 0.007 * (w(2.7) - 0.5), lean = 0.004 * (w(4.1) - 0.5), v = (Math.floor(w(7.3) * 12.99) + 0.06) / 13, s = Math.sin(a), c = Math.cos(a), u = w(5.9);
    const at = (x, d, up) => [s * (r + d) + c * x, y + up, c * (r + d) - s * x], row = [[0.004, 0], [0.010 + lean, 0.003], [0.010 + lean, h - 0.004], [0.006 + lean, h], [-0.006 + lean, h], [-0.010 + lean, h - 0.004], [-0.010, 0.003]].map(([d, up], k) => [d * side, up, u + k * 0.03 + up * 1.6]);
    for (const rows of [[-wide, wide].map((x, e) => row.map(([d, up, uu]) => [...at(x, d, up), uu, v + e * 0.066]))]) out.push(flat_(quads(side > 0 ? rows : rows.toReversed(), 12)));
    for (const e of [-1, 1]) { const face = [[0.010 + lean, 0.003], [0.010 + lean, h - 0.004], [0.006 + lean, h]].map(([d, up]) => [[...at(wide * e, d * side, up), u + up * 1.6, v], [...at(wide * e, -d * side, up), u + up * 1.6, v + 0.02]]); out.push(flat_(quads(e * side > 0 ? face : face.toReversed(), 12))); } } };
  wall(1.10, 0.136, 62, 1); wall(1.035, 0.134, 58, -1); wall(0.765, 0.134, 44, 1); wall(0.70, 0.136, 40, -1); wall(0.315, 0.176, 20, 1); wall(0.275, 0.174, 17, -1);
  return out;
}
let row = 0;
function scanned(kind, rnd) {
  const list = SPROUTS[kind], n = ++row, one = (i, x, z, size) => sprout(list[(n + i) % list.length]).scale(size, size, size).rotateY(rnd() * TAU).translate(x, 0, z);
  if (kind === 'salad') return [one(0, 0, 0, 0.92), one(1, 0.10, 0.09, 0.55), sprout('low2').scale(0.6, 0.6, 0.6).rotateY(n).translate(-0.12, 0, 0.09)];
  if (kind === 'fern') return [one(0, 0, 0, 0.95), sprout('low2').scale(0.7, 0.7, 0.7).rotateY(n).translate(0.10, 0, 0.10)];
  if (kind !== 'tomato') return [one(0, 0, 0, 1), one(1, 0.09, 0.07, 0.85), one(2, -0.09, 0.06, 0.8), one(3, 0.01, -0.10, 0.8)];
  const p = [];
  for (let k = 0; k < 3; k++) {
    const x = Math.cos(k * 2.1) * 0.075, z = Math.sin(k * 2.1) * 0.075, g = one(k, 0, 0, 1);
    p.push(tube([V(x + 0.012, -0.01, z), V(x + 0.012, 0.31, z), V(x + 0.012, 0.62, z)], 0.0042, 0.0036, '#7a6238', '#8f7646', 8, 7));
    for (const at of twigs(g, 3, 0.12, 0.42)) { const s = 0.021 + 0.006 * rnd(); p.push(...hung(at.multiply(V(0.55, 1, 0.55)), s, rnd() < 0.72 ? '#c9260f' : rnd() < 0.5 ? '#d9781e' : '#7d9a34', 0.018).map((q) => q.translate(x, 0, z))); }
    p.push(g.translate(x, 0, z));
  }
  return p;
}
/** Pflanzen für den Garten. Jede ist erkennbar etwas: Salat, Farn, Tomate, Mais, Blume */
function plant(kind, rnd) {
  if (fine && grown() && kind !== 'corn') return scanned(kind, rnd);
  const p = [], blades = (n, length, width, bend, lean, low, high, y = 0) => { for (let i = 0; i < n; i++) p.push(leaf(length * (0.8 + rnd() * 0.4), width, bend, low, high, kind === 'fern' ? 'fern' : 'plain').rotateX(lean * (0.6 + 0.8 * i / n)).rotateY(i * 2.39996 + rnd() * 0.4).translate(0, y, 0)); };
  if (kind === 'salad') blades(16, 0.17, 0.12, 1.5, 0.75, '#2f6a1c', '#9fd04a');
  else if (kind === 'fern') blades(13, 0.42, 0.075, 1.9, 0.5, '#1d5a26', '#5fb04a');
  else if (kind === 'corn') { p.push(tube([V(0, 0, 0), V(0.01, 0.3, 0), V(0, 0.62, 0)], 0.016, 0.008, '#4a7a2a', '#8fb04a', 5, 4)); for (let i = 0; i < 9; i++) p.push(leaf(0.34, 0.05, 1.8, '#2f6f22', '#8fc04a', 'corn').rotateX(0.45).rotateY(i * 2.6).translate(0, 0.08 + i * 0.058, 0)); p.push(mark(part(new T.CapsuleGeometry(0.024, 0.07, ...(fine ? [12, 28] : [3, 7])), '#f0c23c', { at: [0.035, 0.36, 0.01], turn: [0, 0, -0.35] }), 'cob')); }
  else if (kind === 'tomato') {
    for (let k = 0; k < 3; k++) { const a = k * 2.1, x = Math.cos(a) * 0.06, z = Math.sin(a) * 0.06, h = 0.44 + rnd() * 0.12; p.push(tube([V(x * 0.4, 0, z * 0.4), V(x, h * 0.5, z), V(x * 0.7, h, z * 0.7)], 0.011, 0.006, '#4a7a2a', '#6fa03a', 5, 4)); for (let i = 0; i < 8; i++) p.push(leaf(0.13, 0.075, 1.2, '#24591f', '#6fae3a', 'tomato').rotateX(0.9).rotateY(i * 2.4 + k).translate(x, 0.06 + i * h / 8.5, z)); }
    for (let i = 0; i < 7; i++) { const a = i * 2.4 + 0.5; p.push(mark(part(berry(0.029), i % 4 ? '#d8301c' : '#e8902a', { at: [Math.cos(a) * 0.105, 0.10 + i * 0.052, Math.sin(a) * 0.105] }), 'fruit')); }
  } else {   // Blume
    blades(6, 0.2, 0.06, 1.3, 0.8, '#2a6424', '#6fb04a');
    for (let k = 0; k < 3; k++) { const a = k * 2.3, x = Math.cos(a) * 0.05, z = Math.sin(a) * 0.05, h = 0.3 + k * 0.07; p.push(tube([V(0, 0, 0), V(x, h * 0.6, z), V(x * 1.3, h, z * 1.3)], 0.008, 0.006, '#3f7a2a', '#6fa03a', 4, 4), part(new T.SphereGeometry(0.02, 8, 6), '#f3c23a', { at: [x * 1.3, h + 0.008, z * 1.3] })); for (let i = 0; i < 7; i++) p.push(leaf(0.07, 0.042, 0.6, kind, '#ffffff', 'petal').rotateX(1.15).rotateY(i * TAU / 7).translate(x * 1.3, h, z * 1.3)); }
  }
  return p;
}
/** Ein kleiner Orangenbaum: Stamm, Äste und viele einzelne Blätter */
function tree(rnd) {
  if (fine && grown()) { const g = sprout('tree'); return [g, ...twigs(g, 11, 0.50, 0.92).flatMap((at) => hung(at.multiplyScalar(0.96), 0.034, '#f08a1c', 0.035))]; }
  const p = [tube([V(0, 0, 0), V(0.03, 0.18, 0.01), V(-0.01, 0.36, 0), V(0.02, 0.52, 0.01)], 0.045, 0.026, '#4a3423', '#7a5a3a', ...(fine ? [24, 24] : [8, 9]))].map((g) => mark(g, 'bark')), tips = [];
  for (let i = 0; i < 7; i++) { const a = i * 2.4, o = 0.20 + rnd() * 0.12, y = 0.60 + (i % 3) * 0.09, to = V(Math.cos(a) * o, y, Math.sin(a) * o); p.push(mark(tube([V(0, 0.34 + i * 0.025, 0), V(to.x * 0.45, 0.48 + i * 0.02, to.z * 0.45), to], 0.018, 0.007, '#5a4028', '#7a5a3a', ...(fine ? [14, 12] : [5, 5])), 'bark')); tips.push(to); }
  tips.push(V(0.02, 0.84, 0));
  for (const [k, tip] of tips.entries()) {
    for (let i = 0; i < 64; i++) { const a = i * 2.39996 + k, u = 1 - 2 * (i + 0.5) / 64, q = Math.sqrt(1 - u * u), r = i % 3 ? 0.13 + 0.05 * rnd() : 0.07; p.push(leaf(0.125, 0.082, 0.9, '#1f5a22', i % 5 ? '#5fa838' : '#a8cc4a').rotateX(1.1 - u * 0.9).rotateY(Math.atan2(Math.cos(a), Math.sin(a))).translate(tip.x + Math.cos(a) * q * r, tip.y + u * r * 0.8, tip.z + Math.sin(a) * q * r)); }
    if (k % 2 === 0) p.push(mark(part(fine ? berry(0.034) : new T.SphereGeometry(0.034, 10, 8), '#f08a1c', { at: [tip.x * 1.55, tip.y - 0.10, tip.z * 1.55] }), 'fruit'));
  }
  return p;
}
const moved = (parts, x, y, z, size = 1, turn = 0) => parts.map((g) => g.scale(size, size, size).rotateY(turn).translate(x, y, z));

/** Was unter einer Kuppel wächst, bleibt darunter: Blätter, die an das Glas kämen, biegen sich nach innen */
const under = (parts, { x, z }, y, r, h) => parts.map((g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const dx = p.getX(i) - x, dy = Math.max(0, p.getY(i) - y), dz = p.getZ(i) - z, far = Math.hypot(dx / r, dy / h, dz / r) / 0.945, k = far > 0.86 ? (0.86 + 0.14 * Math.tanh((far - 0.86) / 0.14)) / far : 1; p.setXYZ(i, x + dx * k, y + dy * k + Math.min(0, p.getY(i) - y), z + dz * k); } return g; });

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
  // Tragrahmen: Ring und Querträger. Daran hängen die Beine, wenn sie am Seil herunterkommen, und darauf setzt der Raum auf
  out.steel.push(ring(m.r * 0.975, 0.026, dark, [m.x, FLOOR - 0.06, m.z]), can(0.08, 0.15, 0.05, dark, [m.x, FLOOR - 0.19, m.z], [0, 0, 0], 14));
  for (const [,,, s, c] of feet) { const at = (f, h) => [m.x + s * m.r * f, FLOOR + h, m.z + c * m.r * f]; out.steel.push(strut(at(0, -0.16), at(0.6, -0.16), 0.02, dark, 6), strut(at(0.6, -0.16), at(0.965, -0.078), 0.02, dark, 6)); }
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
  // Am kurzen Gang wäre für zwei Fenster kein Platz
  for (const t of to - from > 0.5 ? [(from + mid) / 2 + 0.04, (to + mid) / 2 - 0.04] : [mid]) { const [x, , z] = at(t); porthole(out, { x, z, r: 0.225 }, face, y + 0.03, 0.075, order, t * 7); }
}
/** Die Schrauben an den Flanschen der Gänge: Platz und Richtung. Im Film werden sie einzeln hineingedreht */
export function screws() {
  return [[LAB, GARDEN], [GARDEN, DOCK]].flatMap(([a, b]) => {
    const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz), ux = dx / length, uz = dz / length, turn = Math.atan2(ux, uz);
    return [[a.r * 0.96 + 0.05, 1], [length - b.r * 0.96 - 0.05, -1]].flatMap(([t, way]) => Array.from({ length: 10 }, (_, i) => { const q = i / 10 * TAU + 0.3, across = Math.cos(q) * 0.255; return { at: [a.x + ux * (t + way * 0.027) + uz * across, 0.52 + Math.sin(q) * 0.255, a.z + uz * (t + way * 0.027) - ux * across], turn: way > 0 ? turn : turn + Math.PI }; }));
  });
}
/** Eine Schraube, der Kopf zeigt nach +z */
export const screw = () => [can(0.021, 0.021, 0.022, brass, [0, 0, 0.011], flat, 6), can(0.027, 0.027, 0.005, dark, [0, 0, 0.001], flat, 12)];
/** Die Buchstaben am Labor, aus Messing geschnitten: A und D */
function letters(out, m, y, word) {
  [...word].forEach((letter, i) => {
    const a = m.turn + (i - (word.length - 1) / 2) * 0.235, w = 0.06, h = 0.085, put = (g) => g.rotateY(a).translate(m.x + Math.sin(a) * (m.wall + 0.012), y, m.z + Math.cos(a) * (m.wall + 0.012)), bar = (x0, y0, x1, y1) => put(box(Math.hypot(x1 - x0, y1 - y0) + 0.014, 0.022, 0.018, '#17304a', [(x0 + x1) / 2, (y0 + y1) / 2, 0], [0, 0, Math.atan2(y1 - y0, x1 - x0)]));
    if (letter === 'A') out.steel.push(bar(-w, -h, 0, h), bar(w, -h, 0, h), bar(-w * 0.55, -h * 0.2, w * 0.55, -h * 0.2));
    else out.steel.push(bar(-w * 0.8, -h, -w * 0.8, h), put(part(new T.TorusGeometry(h * 0.92, 0.011, 5, 14, Math.PI), '#17304a', { at: [-w * 0.75, 0, 0], turn: [0, 0, -Math.PI / 2] })));
  });
}

/** Die Stücke, in denen sie vom Schiff herunterkommt. Woran jedes hängt: Mitte, Höhe und Abstand der Seile, wie viele Ballons. Der Film dazu steht in assembly.js */
export const PIECES = {
  gardenLegs: [0, 0, 0.36, 1.10, 3], garden: [0, 0, 0.86, 1.26, 5], beds: [0, 0, 0.98, 1.00, 4], dome: [0, 0, 2.00, 0.16, 3],
  labLegs: [LAB.x, LAB.z, 0.36, 0.66, 2], lab: [LAB.x, LAB.z, 0.86, 0.74, 3], tower: [LAB.x, LAB.z, 1.46, 0.60, 3], dish: [LAB.x - 0.08, LAB.z - 0.06, 1.62, 0.20, 1],
  dockLegs: [DOCK.x, DOCK.z, 0.36, 0.74, 2], dock: [DOCK.x, DOCK.z, 0.86, 0.82, 3], dockDome: [DOCK.x, DOCK.z, 1.48, 0.12, 2],
  west: [-1.28, 0.41, 0.76, 0.26, 2], east: [1.38, 0.47, 0.76, 0.26, 2], power: [-1.15, 1.55, 0.72, 0.16, 1], lines: [0, 1.6, 0, 0, 0], bolts: [0, 0, 0, 0, 0], guest: [DOCK.x + 0.66, DOCK.z + 1.33, 0.6, 0, 0] };
const NAMES = Object.keys(PIECES), MODULES = [GARDEN, LAB, DOCK];

/** Formen der Station. ground(x, z): Höhe des Bodens neben ihrer Mitte. Liefert für jedes Stück Teile je Material */
function build(ground) {
  const rnd = random(77), pieces = [];
  const piece = (name, make) => { const out = { steel: [], glass: [], light: [], leaf: [], rooms: [] }; make(out); pieces.push([NAMES.indexOf(name), out]); };

  // Garten: der größte Raum, unten Zimmer, oben das Gewächshaus
  const bed = WALL + 0.05;
  piece('gardenLegs', (out) => legs(out, GARDEN, 6, 0.36, ground));
  piece('garden', (out) => {
    const m = GARDEN, n = 12;
    drum(out, m, FLOOR, WALL);
    for (let i = 0; i < n; i++) porthole(out, m, m.turn + i / n * TAU, 0.545, 0.118, i <= n / 2 ? i / n * 1.1 : (n - i) / n * 1.1, i * 3.7 + 1);
    for (let i = 0; i < n; i++) { const a = m.turn + (i + 0.5) / n * TAU; out.steel.push(box(0.03, 0.44, 0.02, shade, [m.x + Math.sin(a) * (m.r + 0.008), 0.52, m.z + Math.cos(a) * (m.r + 0.008)], [0, a, 0])); }
    railing(out, m, m.r * 1.10, WALL + 0.01, 28);
  });
  piece('beds', (out) => {
    const y = bed;
    out.steel.push(can(1.19, 1.19, 0.05, '#6d6250', [0, y - 0.02, 0], [0, 0, 0], 48), ring(1.20, 0.035, orange, [0, y, 0]),
      lathe([[1.09, 0.02], [1.09, 0.12], [1.06, 0.135], [1.03, 0.12], [1.03, 0.08]], wood, [0, y, 0]), lathe([[0.76, 0.08], [0.76, 0.12], [0.73, 0.135], [0.70, 0.12], [0.70, 0.02]], wood, [0, y, 0]), lathe([[1.04, 0.105], [0.75, 0.105]], soil, [0, y, 0]),
      lathe([[0.30, 0.0], [0.32, 0.16], [0.30, 0.175], [0.27, 0.16], [0.27, 0.12]], wood, [0, y, 0], 28), lathe([[0.28, 0.145], [0, 0.155]], soil, [0, y, 0], 20));
    out.leaf.push(...moved(tree(rnd), 0, y + 0.13, 0, 0.92, 0.4));
    if (fine && grown()) {
      out.leaf.push(...soiled(y));   // zwischen den großen Pflanzen wächst überall etwas
      for (let i = 0; i < 46; i++) { const a = i * 2.39996, r = 0.80 + 0.21 * ((i * 0.618) % 1), s = 0.42 + 0.5 * ((i * 0.377) % 1); out.leaf.push(sprout(['low2', 'salad1', 'purple2', 'low1', 'salad3', 'purple3'][i % 6]).scale(s, s, s).rotateY(i).translate(Math.sin(a) * r, y + 0.108, Math.cos(a) * r)); }
      for (let i = 0; i < 9; i++) { const a = i * 2.39996, r = 0.12 + 0.10 * ((i * 0.618) % 1), s = 0.40; out.leaf.push(sprout(['low2', 'purple2', 'salad1'][i % 3]).scale(s, s, s).rotateY(i).translate(Math.sin(a) * r, y + 0.150, Math.cos(a) * r)); }
    }
    const beds = ['tomato', '#e85a8a', 'salad', 'corn', 'fern', 'salad', 'tomato', '#8a6ae0', 'corn', 'salad', 'fern', 'tomato', '#e8a03a', 'salad', 'corn', 'fern', 'salad', '#e85a8a'];
    beds.forEach((kind, i) => { const a = i / beds.length * TAU + 0.12, r = 0.82 + (i % 2) * 0.13; out.leaf.push(...under(moved(plant(kind, rnd), Math.sin(a) * r, y + 0.11, Math.cos(a) * r, 0.86 + rnd() * 0.25, rnd() * 6), GARDEN, y, 1.20, 1.10)); });
  });
  piece('dome', (out) => {
    const y = bed, top = dome(out, GARDEN, y, 1.20, 1.10, 12, GARDEN.turn);
    // Pflanzenlicht: ein Reif, der von der Kappe hängt
    for (let i = 0; i < 3; i++) out.steel.push(strut([Math.cos(i * 2.094) * 0.5, y + 0.90, Math.sin(i * 2.094) * 0.5], [0, y + 1.08, 0], 0.006, dark, 4));
    out.steel.push(ring(0.50, 0.026, dark, [0, y + 0.905, 0]));
    out.light.push([ring(0.50, 0.018, '#ffe2f0', [0, y + 0.882, 0]), 0.45]);
    // Auf der Kappe: Blinklicht im Korb
    out.steel.push(...around(4, (s, c) => [can(0.006, 0.006, 0.11, dark, [s * 0.05, top + 0.05, c * 0.05], [0, 0, 0], 5)]), can(0.03, 0.06, 0.025, dark, [0, top + 0.11, 0]));
    out.light.push([ball(0.036, '#ff6a40', [0, top + 0.05, 0]), 0]);
  });

  // Labor: ein Turm mit zwei Stockwerken, Schüssel und Funkmast
  piece('labLegs', (out) => legs(out, LAB, 5, 0.65, ground));
  piece('lab', (out) => {
    drum(out, LAB, FLOOR, WALL);
    for (let i = 0; i < 8; i++) porthole(out, { ...LAB, wall: LAB.r }, LAB.turn + i / 8 * TAU, 0.535, 0.112, 0.25 + Math.min(i, 8 - i) * 0.13, i * 5.1 + 40);
    railing(out, LAB, LAB.r * 1.08, WALL + 0.01, 18);
  });
  const m = LAB, r = m.r * 0.90, high = 1.42; m.wall = r;
  piece('tower', (out) => {
    out.steel.push(lathe([[r, WALL], [r, high - 0.05], [r * 1.05, high - 0.03]], cream, [m.x, 0, m.z], 44),
      lathe([[r * 1.05, high - 0.03], [r * 1.05, high + 0.015], [r * 0.95, high + 0.05], [r * 0.55, high + 0.13], [r * 0.30, high + 0.15], [0, high + 0.155]], roof, [m.x, 0, m.z], 44),
      ...around(12, (s, c) => [strut([m.x + s * r * 0.97, high + 0.048, m.z + c * r * 0.97], [m.x + s * r * 0.28, high + 0.155, m.z + c * r * 0.28], 0.007, shade, 4)]),   // Stehfalze auf dem Blechdach
     
      ring(r * 1.05, 0.024, orange, [m.x, high, m.z]), ring(r * 1.005, 0.012, shade, [m.x, 1.24, m.z]));
    for (let i = 0; i < 8; i++) if (i) porthole(out, m, m.turn + i / 8 * TAU, 1.04, 0.098, 0.40 + Math.min(i, 8 - i) * 0.12, i * 2.9 + 71);
    letters(out, m, 1.05, 'ADA');
    // Leiter vom Umlauf aufs Dach
    const a = m.turn + 0.62, side = (d, y, q = r + 0.05) => [m.x + Math.sin(a) * q + Math.cos(a) * d, y, m.z + Math.cos(a) * q - Math.sin(a) * d];
    for (const d of [-0.055, 0.055]) out.steel.push(strut(side(d, WALL + 0.02), side(d, high + 0.12), 0.009, dark, 5));
    for (let i = 0; i < 7; i++) out.steel.push(strut(side(-0.055, 0.90 + i * 0.085), side(0.055, 0.90 + i * 0.085), 0.006, steel, 4));
  });
  piece('dish', (out) => {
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

  // Werft: rundes Tor für die Drohnen, darüber die kleine Kuppel mit Adas Teetisch
  const dockTop = [];
  piece('dockLegs', (out) => legs(out, DOCK, 5, 1.1, ground));
  piece('dock', (out) => {
    const m = DOCK;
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
    dockTop.push(...moved([toyDrone('#e8b52c').toNonIndexed()], px, 0.40, pz, 0.82, a + 0.5));   // sie kommt als Letzte angeflogen
    for (let i = 0; i < 8; i++) { const b = i / 8 * TAU; out.light.push([ball(0.017, i % 2 ? '#7fe8ff' : '#ffd48a', [px + Math.sin(b) * 0.34, 0.14, pz + Math.cos(b) * 0.34]), 0.5 + i * 0.03]); }
    railing(out, m, m.r * 1.08, WALL + 0.01, 20);
    const y = WALL + 0.04, top = 1.6;
    out.steel.push(can(0.755, 0.755, 0.04, '#7d5a38', [m.x, y - 0.01, m.z], [0, 0, 0], 40), ring(0.76, 0.030, orange, [m.x, y, m.z]));
    // Tisch, zwei Stühle, eine Kanne und zwei Tassen
    const tx = m.x + 0.05, tz = m.z + 0.16;
    out.steel.push(can(0.17, 0.17, 0.018, '#a9743f', [tx, y + 0.22, tz], [0, 0, 0], 24), can(0.018, 0.018, 0.2, dark, [tx, y + 0.12, tz], [0, 0, 0], 8), can(0.09, 0.10, 0.015, dark, [tx, y + 0.02, tz], [0, 0, 0], 16));
    for (const d of [-1, 1]) { const x = tx + d * 0.29; out.steel.push(can(0.075, 0.07, 0.02, '#b8432e', [x, y + 0.14, tz], [0, 0, 0], 16), can(0.012, 0.012, 0.12, dark, [x, y + 0.08, tz], [0, 0, 0], 6), can(0.055, 0.06, 0.012, dark, [x, y + 0.02, tz], [0, 0, 0], 12), box(0.016, 0.17, 0.13, '#b8432e', [x + d * 0.072, y + 0.235, tz], [0, 0, d * -0.14])); out.steel.push(can(0.018, 0.014, 0.024, '#f4efe0', [tx + d * 0.095, y + 0.242, tz + 0.05], [0, 0, 0], 10)); }
    out.steel.push(ball(0.042, '#3f7f96', [tx, y + 0.268, tz - 0.02], [1, 0.85, 1]), ball(0.012, brass, [tx, y + 0.309, tz - 0.02]), strut([tx + 0.035, y + 0.265, tz - 0.02], [tx + 0.075, y + 0.295, tz - 0.02], 0.009, '#3f7f96', 6, 0.006), ring(0.024, 0.005, '#3f7f96', [tx - 0.048, y + 0.268, tz - 0.02], [0, 0, 0], 5));
    out.steel.push(strut([tx, y + 0.40, tz], [m.x, y + 0.56, m.z], 0.004, dark, 4), can(0.022, 0.075, 0.05, orange, [tx, y + 0.42, tz], [0, 0, 0], 16));
    out.light.push([ball(0.026, '#ffe0a0', [tx, y + 0.395, tz]), 0.6]);
    out.leaf.push(...under([...moved(plant('fern', rnd), m.x - 0.42, y + 0.09, m.z - 0.22, 0.85), ...moved(plant('fern', rnd), m.x + 0.46, y + 0.09, m.z - 0.18, 0.75), ...moved(plant('#e85a8a', rnd), m.x - 0.03, y + 0.09, m.z - 0.5, 0.9)], m, y, 0.76, 0.62));
    for (const [x, z] of [[-0.42, -0.22], [0.46, -0.18], [-0.03, -0.5]]) out.steel.push(can(0.08, 0.055, 0.10, '#b8653a', [m.x + x, y + 0.05, m.z + z], [0, 0, 0], 14), can(0.07, 0.07, 0.01, soil, [m.x + x, y + 0.095, m.z + z], [0, 0, 0], 12));
  });
  piece('dockDome', (out) => { const top = dome(out, DOCK, WALL + 0.04, 0.76, 0.62, 9, 0.2); out.light.push([ball(0.028, '#7fe8ff', [DOCK.x, top + 0.02, DOCK.z]), 0.1]); });
  piece('guest', (out) => out.steel.push(...dockTop));

  // Gänge, Schrauben an ihren Flanschen, Kristallspeicher, Leitungen und die Scheinwerfer davor
  piece('west', (out) => tunnel(out, LAB, GARDEN, ground, 0.18));
  piece('east', (out) => tunnel(out, GARDEN, DOCK, ground, 0.28));
  piece('bolts', (out) => { for (const { at, turn } of screws()) for (const g of screw()) out.steel.push(g.rotateY(turn).translate(...at)); });
  const kx = -1.15, kz = 1.55, ky = ground(kx, kz);
  piece('power', (out) => {   // Der Strom kommt aus Kristallen: ein Käfig hinter dem Gang, leuchtend gefüllt
    out.steel.push(can(0.25, 0.30, 0.12, dark, [kx, ky + 0.06, kz], [0, 0, 0], 22), can(0.25, 0.25, 0.05, orange, [kx, ky + 0.60, kz], [0, 0, 0], 22), can(0.10, 0.22, 0.07, dark, [kx, ky + 0.66, kz], [0, 0, 0], 18), ring(0.235, 0.010, brass, [kx, ky + 0.36, kz]), ...around(8, (s, c) => [strut([kx + s * 0.235, ky + 0.12, kz + c * 0.235], [kx + s * 0.235, ky + 0.58, kz + c * 0.235], 0.010, steel, 5)]));
    for (let i = 0; i < 11; i++) {   // echte Kristallform: sechsseitige Säule, oben schief zugespitzt
      const a = i * 2.4, q = i ? 0.075 + 0.05 * (i % 4) / 3 : 0, r = i < 6 ? 0.036 - (i % 3) * 0.005 : 0.016 + (i % 3) * 0.003, h = i < 6 ? 0.37 - (i % 3) * 0.07 : 0.13 + (i % 3) * 0.03, body = new T.CylinderGeometry(r * 0.90, r, h * 0.78, 6, 1, true).translate(0, h * 0.39, 0), tip = new T.ConeGeometry(r * 0.90, h * 0.22, 6, 1, true).translate(0, h * 0.89, 0), p = tip.attributes.position;
      for (let k = 0; k < p.count; k++) if (p.getY(k) > h * 0.99) p.setX(k, r * 0.35);
      for (const g of [body, tip]) out.light.push([part(g, ['#58d8ee', '#8a6af0', '#58b8f0'][i % 3], { at: [kx + Math.cos(a) * q, ky + 0.11, kz + Math.sin(a) * q], turn: [Math.sin(a) * (0.10 + 1.6 * q), a, Math.cos(a) * -(0.10 + 1.6 * q)] }), 0]);
    }
  });
  piece('lines', (out) => {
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

const LAND = { vertexHead: `attribute vec3 aStep; uniform float uLit; uniform vec4 uMove[${NAMES.length}], uHang[${NAMES.length}]; uniform vec3 uDry; varying vec3 vPart; varying float vOrder, vRoomDry;`, fragmentHead: 'uniform float uLit, uCrew, uGate; uniform vec3 uDry; uniform vec4 uWeld[2]; varying vec3 vPart; varying float vOrder, vRoomDry;',
  // Jedes Stück hängt an seinen Ballons: uMove verschiebt es, w = 0 heißt noch nicht da. uHang: Es pendelt um seine Mitte (x, z) und dreht sich (w), z: Neigung
  vertex: /* glsl */`vPart = position; vOrder = aStep.y; vRoomDry = aStep.z < 0.5 ? uDry.x : aStep.z < 1.5 ? uDry.y : uDry.z;
    { vec4 go = uMove[int(aStep.x + 0.5)], hang = uHang[int(aStep.x + 0.5)]; vec2 p = transformed.xz - hang.xy; float c = cos(hang.w), s = sin(hang.w);
      transformed.xz = hang.xy + vec2(c * p.x + s * p.y, c * p.y - s * p.x) + hang.z * vec2(0.8, 0.6) * (transformed.y - 1.6); transformed.y += hang.z * dot(p, vec2(-0.8, -0.6)); transformed += go.xyz; transformed *= step(0.5, go.w); }` };

export class Station {
  /** ground(x, z): Höhe des Bodens neben der Mitte der Station */
  constructor(ground) {
    this.group = new T.Group();
    this.look = { uGate: { value: 0 }, uGreen: { value: 1 }, uLit: { value: 1 }, uCrew: { value: 1 }, uDry: { value: V(1, 1, 1) }, uWeld: { value: [new T.Vector4(), new T.Vector4()] }, uMove: { value: NAMES.map(() => new T.Vector4(0, 0, 0, 1)) }, uHang: { value: NAMES.map((name) => new T.Vector4(PIECES[name][0], PIECES[name][1], 0, 0)) } };
    const all = { steel: [], glass: [], light: [], leaf: [] }, rooms = [];
    for (const [turn, out] of build(ground)) {
      const module = (x) => (x < -1.3 ? 1 : x > 1.4 ? 2 : 0), stamp = (g, order = 0) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const n = g.attributes.position.count, data = new Float32Array(n * 3); for (let i = 0; i < n; i++) { data[i * 3] = turn; data[i * 3 + 1] = order; } g.setAttribute('aStep', new T.BufferAttribute(data, 3)); return g; };
      this.stamp = stamp;
      for (const name of ['steel', 'glass', 'leaf']) all[name].push(...out[name].map((g) => stamp(g)));
      all.light.push(...out.light.map(([g, order]) => stamp(g, order)));
      rooms.push(...out.rooms.map((room) => ({ ...room, turn, module: module(room.at[0]) })));
    }
    const sea = (material, extra) => seaMaterial(material, { ...LAND, ...(material.transparent ? {} : { silt: '0.12', skin: `if (vOrder > 1.5) ${TIMBER} else ${GEAR(0.8, 0.45)}` }), uniforms: this.look, ...extra });
    const centers = [GARDEN, LAB, DOCK].map(({ x, z, r }) => `vec3(${x.toFixed(3)}, ${z.toFixed(3)}, ${r.toFixed(3)})`);
    const hull = sea(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.35 }), { relief: true, caustics: '0.6', fragment: /* glsl */`
      if (uGate > 0.5) { vec3 in_ = vPart - vec3(${(DOCK.x + Math.sin(DOCK.turn) * DOCK.r * 0.985).toFixed(4)}, 0.53, ${(DOCK.z + Math.cos(DOCK.turn) * DOCK.r * 0.985).toFixed(4)}); float deep_ = dot(in_.xz, vec2(${Math.sin(DOCK.turn).toFixed(4)}, ${Math.cos(DOCK.turn).toFixed(4)})); if (deep_ < 0.03 && deep_ > -1.0 && length(vec3(in_.x, in_.y, in_.z) - deep_ * vec3(${Math.sin(DOCK.turn).toFixed(4)}, 0.0, ${Math.cos(DOCK.turn).toFixed(4)})) < 0.2035) discard; }   // beim Rundgang steht das Tor offen, siehe stroll.js
      { // Blech: Nähte mit Nieten rund um jeden Raum, darunter leichte Laufspuren
        vec3 m = ${centers[0]}; if (length(vPart.xz - ${centers[1]}.xy) < 1.0) m = ${centers[1]}; if (length(vPart.xz - ${centers[2]}.xy) < 1.05) m = ${centers[2]};
        vec2 off = vPart.xz - m.xy; float wall = smoothstep(0.55, 0.80, length(off) / m.z) * step(abs(nw.y), 0.45) * step(0.42, vColor.r) * step(vColor.b, vColor.r * 0.86), a = atan(off.x, off.y) * m.z;
        vec2 r = rockRelief(vWorld * 0.8, nw, 0.10);
        float seam = min(abs(fract(a * 2.9) - 0.5) / 2.9, min(abs(vPart.y - 0.68), abs(vPart.y - 0.38)));
        float rivet = smoothstep(0.0085, 0.0045, length(vec2(abs(fract(a * 2.9) - 0.5) / 2.9 - 0.016, (fract(vPart.y * 16.0) - 0.5) / 16.0)));
        float drip = smoothstep(0.55, 0.95, texture2D(tRock, vec2(a * 0.9, vPart.y * 0.10)).b) * 0.35;
        #ifdef RICH
        wall = 0.0;   // hier sind Bleche, Nieten und Fugen echte Formen (richpack/station.py), nur Rost, Kalk und Algen kommen dazu
        if (vOrder < 1.5) { float blot = texture2D(tRock, vPart.xz * 1.7 + vPart.y * vec2(0.9, 1.3)).a, stain = texture2D(tRock, vPart.zy * 5.3 + vPart.x * 3.1).a, run_ = smoothstep(0.10, 0.85, vWear.z * (0.45 + 1.0 * blot)), tide = smoothstep(0.44, 0.20, vPart.y + 0.16 * (blot - 0.5));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.110, 0.055) * (0.6 + 0.8 * stain), 0.30 * smoothstep(0.03, 0.25, vWear.z)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.24, 0.085, 0.026), vec3(0.075, 0.028, 0.014), stain), run_ * 0.72);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.42, 0.50, 0.27), tide * 0.62); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.42, 0.35), 0.16 * smoothstep(0.60, 0.80, blot) * (1.0 - tide)); roughnessFactor = mix(roughnessFactor, 0.93, max(run_, tide * 0.7)); metalnessFactor *= 1.0 - run_; }
        if (wall > 0.0) {   // echte Nietköpfe, eingezogene Fugen, zwischen den Spanten leicht verzogenes Blech, darunter Laufspuren
          vec3 along_ = vec3(off.y, 0.0, -off.x) / length(off); vec2 q = vec2((abs(fract(a * 2.9) - 0.5) / 2.9 - 0.016) * sign(fract(a * 2.9) - 0.5), (fract(vPart.y * 16.0) - 0.5) / 16.0) / 0.0078; float k = length(q), head = step(k, 1.0) * wall, id = floor(a * 2.9 + 0.5) * 7.0 + floor(vPart.y * 16.0);
          float cell = fract(a * 2.9 + 0.5) - 0.5, sunk = smoothstep(0.0075, 0.0015, seam), one = fract(sin(id * 12.9898) * 43758.5453), sheet_ = fract(sin(floor(a * 2.9 + 0.5) * 3.7 + step(0.68, vPart.y) * 5.1 + step(0.38, vPart.y) * 9.3) * 4375.85);
          nw = normalize(nw + wall * (along_ * (0.07 * sin(cell * 6.28) + 0.05 * (r.x - 0.5)) + vec3(0.0, 0.05 * sin(vPart.y * 21.0), 0.0)) * (1.0 - head));
          nw = normalize(mix(nw, nw * sqrt(max(0.02, 1.0 - 0.9 * k * k)) + along_ * q.x * 0.9 + vec3(0.0, q.y * 0.9, 0.0), head));
          diffuseColor.rgb *= 1.0 - wall * (0.55 * smoothstep(1.55, 1.0, k) * step(1.0, k) + 0.55 * sunk); diffuseColor.rgb *= 0.92 + 0.14 * sheet_;
          float below = fract(0.5 - vPart.y * 16.0) , run = smoothstep(0.55, 0.95, one) * smoothstep(0.0052, 0.0, abs(q.x * 0.0078 + 0.002 * sin(vPart.y * 90.0 + one * 6.0))) * smoothstep(1.0, 0.1, below) * step(1.0, k);
          float tears = smoothstep(0.60, 0.82, texture2D(tRock, vec2(a * 1.9, vPart.y * 0.11)).b * 0.65 + texture2D(tRock, vec2(a * 6.7, vPart.y * 0.23)).a * 0.35) * smoothstep(0.36, 0.78, vPart.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.080, 0.030), wall * (0.55 * run + 0.40 * tears * smoothstep(0.4, 0.7, one * 0.3 + r.x * 0.7)));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.50, 0.50, 0.42), wall * 0.22 * tears * smoothstep(0.5, 0.2, r.x));   // Kalk
          float slime = smoothstep(0.52, 0.27, vPart.y + 0.14 * (texture2D(tRock, vec2(a * 1.3, vPart.y * 1.1)).a - 0.5)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.40, 0.50, 0.26), wall * slime * 0.75); }
        float drawn_ = 0.0;
        #else
        float drawn_ = 1.0;
        #endif
        diffuseColor.rgb *= (0.66 + 0.5 * r.x) * (1.0 - drawn_ * wall * (0.42 * smoothstep(0.007, 0.002, seam) + drip * 0.5)) * (1.0 + drawn_ * wall * rivet * 0.22);
        float pale = smoothstep(0.35, 0.60, vColor.r) * smoothstep(0.30, 0.50, vColor.b);   // heller Lack ist matt, sonst brennt die Sonne einen weißen Fleck hinein
        roughnessFactor = mix(roughnessFactor, 0.80, pale); metalnessFactor *= 1.0 - 0.8 * pale;
        nw = normalize(nw + vec3(0.0, drawn_ * wall * rivet * 0.18, 0.0));
        for (int i = 0; i < 2; i++) if (uWeld[i].w > 0.0) { vec3 to = uWeld[i].xyz - vPart; float far = dot(to, to); totalEmissiveRadiance += (diffuseColor.rgb + 0.04) * vec3(1.0, 0.78, 0.52) * uWeld[i].w * (0.25 + 0.75 * max(0.0, dot(nw, to * inversesqrt(far + 1e-6)))) * 0.10 / (far + 0.012); } }` });   // hier wird gerade geschweißt
    const leaves = sea(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: T.DoubleSide }), { thin: '0.10', silt: '0.0', skin: '', caustics: '0.5', uniforms: { ...this.look, ...garden },
      vertexHead: `${LAND.vertexHead}\nuniform float uGreen;\n#ifdef RICH\nattribute vec3 aLeaf; varying vec3 vLeaf;\n#endif`,
      // uGreen 0: Es ist noch nichts gepflanzt, nur Erde und Bretter (11 und ab 21) liegen schon da
      vertex: `${LAND.vertex}\n#ifdef RICH\nvLeaf = aLeaf; { int kind_ = int(aLeaf.z + 0.01); if (uGreen < 0.5 && kind_ != 11 && kind_ <= 20) transformed = vec3(0.0, -9.0, 0.0); }\n#else\nif (uGreen < 0.5) transformed = vec3(0.0, -9.0, 0.0);\n#endif`, fragmentHead: `${LAND.fragmentHead}\n#ifdef RICH\nvarying vec3 vLeaf; uniform mediump sampler2DArray tGarden;\n#endif`,
      fragment: /* glsl */`
      #ifdef RICH
      { // Echtes Grün: Mittelrippe, Adern, gezackter Rand, Flecken; das Licht scheint durch das Blatt
        int what = int(vLeaf.z + 0.01); float seed = fract(vLeaf.z) * 12.0, e = abs(vLeaf.x), t = vLeaf.y, spots = texture2D(tRock, vPart.xz * 3.1 + vPart.y * 2.3).a, fine_ = texture2D(tRock, vPart.xy * 11.0 + vPart.z * 9.0).a; vec3 v = normalize(cameraPosition - vWorld);
        if (what >= 10) {   // abfotografiert: Farbe und Umriss aus dem Bild, dazu Wölbung aus der Helligkeit und Licht, das durch das Blatt scheint
          float sheet = float(what - 10); bool wood = what == 11, laid = what > 20; wood = wood || laid; vec4 c = texture(tGarden, vec3(vLeaf.xy, sheet));
          if (!wood && c.a < 0.42) discard;
          vec3 g = c.rgb; float l = dot(g, vec3(0.3, 0.6, 0.1)), high = dot(texture(tGarden, vec3(vLeaf.xy + vec2(0.0016, 0.0), sheet)).rgb, vec3(0.3, 0.6, 0.1)) - l, up = dot(texture(tGarden, vec3(vLeaf.xy + vec2(0.0, 0.0016), sheet)).rgb, vec3(0.3, 0.6, 0.1)) - l;
          if (laid) { high = (texture(tGarden, vec3(vLeaf.xy + vec2(0.002, 0.0), sheet)).a - c.a) * 0.30; up = (texture(tGarden, vec3(vLeaf.xy + vec2(0.0, 0.002), sheet)).a - c.a) * 0.30; g = mix(vec3(l), g, 0.72) * (what == 21 ? 0.62 : 0.80) * (0.55 + 0.6 * smoothstep(0.0, 0.5, c.a)); }
          vec3 px = dFdx(vWorld), py = dFdy(vWorld); vec2 ux = dFdx(vLeaf.xy), uy = dFdy(vLeaf.xy); vec3 t1 = normalize(px * uy.y - py * ux.y + 1e-9), t2 = normalize(py * ux.x - px * uy.x + 1e-9);
          nw = normalize(nw - (t1 * high + t2 * up) * (ux.x * uy.y - ux.y * uy.x < 0.0 ? -1.0 : 1.0) * (wood ? 5.0 : 3.0));
          diffuseColor.rgb = g * (wood ? 0.9 : 0.95); roughnessFactor = wood ? 0.9 : mix(0.52, 0.36, smoothstep(0.02, 0.20, l));
          float through = pow(clamp(dot(-v, uSunDir) * 0.5 + 0.5, 0.0, 1.0), 2.0);
          totalEmissiveRadiance += wood ? g * uLit * 0.08 : g * g * vec3(2.4, 2.9, 0.9) * (0.08 + 0.40 * through) + g * vec3(1.0, 0.80, 0.62) * uLit * 0.16;
        } else if (what < 5) {
          float teeth = what == 1 ? 0.0 : what == 2 ? 0.02 : what == 3 ? 0.03 : 0.10;
          if (what == 1) { float leaflet = abs(fract(t * 19.0 - e * 1.3) - 0.5) * 2.0; if (e > 0.08 && (leaflet > 1.02 - 0.42 * e * e || e > 0.97 - 0.10 * leaflet)) discard; }   // Farn: lauter Fiedern
          else if (e > 1.0 - teeth * abs(fract(t * 17.0 + seed) * 2.0 - 1.0) - teeth * 0.4 * abs(fract(t * 41.0) * 2.0 - 1.0)) discard;
          float rib = smoothstep(0.10 - 0.05 * t, 0.02, e), n = what == 2 ? 0.0 : what == 3 ? 0.0 : 9.0, side = n > 0.0 ? smoothstep(0.42, 0.50, abs(fract(t * n - e * 1.15 + 0.03 * sin(seed + t * 30.0)) - 0.5)) * smoothstep(1.0, 0.75, e) : smoothstep(0.25, 0.5, abs(fract(vLeaf.x * (what == 2 ? 11.0 : 7.0)) - 0.5)) * 0.6, net = smoothstep(0.62, 0.72, texture2D(tRock, vec2(vLeaf.x * 0.7, t * 1.9) + seed).a);
          vec3 c = diffuseColor.rgb; float l = dot(c, vec3(0.3, 0.6, 0.1));
          if (what != 3) { c = mix(c, vec3(l) * vec3(0.95, 1.05, 0.55), 0.35); c *= 0.55 + 0.75 * spots; c = mix(c, vec3(0.30, 0.26, 0.09), 0.55 * smoothstep(0.66, 0.80, fine_ * 0.6 + spots * 0.4 + 0.12 * e)); c = mix(c, c * 1.55 + vec3(0.03, 0.035, 0.008), max(rib * 0.8, side * 0.45)); c *= 1.0 - 0.20 * net; if (!gl_FrontFacing) c = mix(c, vec3(l) * vec3(1.0, 1.15, 0.80), 0.4) * 1.15; }
          else { c *= 0.80 + 0.35 * spots; c *= 1.0 - 0.25 * side; c = mix(c, vec3(0.75, 0.55, 0.12), smoothstep(0.22, 0.02, t) * 0.7); }
          c = mix(c, vec3(dot(c, vec3(0.3, 0.6, 0.1))) * vec3(1.02, 1.0, 0.86), 0.22); diffuseColor.rgb = c * 0.66; roughnessFactor = what == 3 ? 0.75 : mix(0.38, 0.62, spots);
          nw = normalize(nw + vec3(side - 0.3, rib * 0.4, net - 0.3) * 0.16);
          float through = pow(clamp(dot(-v, uSunDir) * 0.5 + 0.5, 0.0, 1.0), 2.0) * (1.0 - 0.6 * max(rib, side * 0.7));
          totalEmissiveRadiance += c * c * vec3(2.6, 3.2, 0.9) * (0.10 + 0.34 * through) + c * vec3(1.0, 0.80, 0.62) * uLit * 0.16 * (1.0 - 0.5 * rib);
        } else if (what == 6) {   // Frucht: glatte Haut mit feinen Punkten, unten etwas grüner
          float f = 1.0 - max(0.0, dot(v, nw)); diffuseColor.rgb *= 0.62 + 0.45 * spots; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.25, 0.30, 0.04), 0.30 * smoothstep(0.2, 0.9, nw.y)); diffuseColor.rgb *= 1.0 - 0.15 * smoothstep(0.6, 0.7, fine_); roughnessFactor = 0.24 + 0.2 * fine_; totalEmissiveRadiance += diffuseColor.rgb * diffuseColor.rgb * (0.10 + 0.55 * f * f) + diffuseColor.rgb * uLit * 0.07;
        } else if (what == 7) { vec2 k = vec2(atan(vPart.x * 57.0, vPart.z * 57.0) * 3.0, vPart.y * 150.0); float corn = length(fract(k) - 0.5); diffuseColor.rgb *= 0.35 + 0.8 * smoothstep(0.60, 0.20, corn); roughnessFactor = 0.35; totalEmissiveRadiance += diffuseColor.rgb * uLit * 0.10; }
        else if (what == 8) { float ridge = texture2D(tRock, vec2(atan(vPart.x, vPart.z) * 0.9, vPart.y * 1.1)).a; diffuseColor.rgb *= 0.35 + 1.1 * ridge; roughnessFactor = 0.92; nw = normalize(nw + (ridge - 0.5) * vec3(0.7, 0.2, 0.7)); totalEmissiveRadiance += diffuseColor.rgb * uLit * 0.10; }
        else { diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))) * vec3(1.05, 1.0, 0.70), 0.45) * (0.45 + 0.5 * spots) * (0.85 + 0.15 * sin(atan(vPart.x * 80.0, vPart.z * 80.0) * 9.0)); roughnessFactor = 0.6; totalEmissiveRadiance += diffuseColor.rgb * uLit * 0.12; }
      }
      #else
      totalEmissiveRadiance += diffuseColor.rgb * vec3(1.05, 0.90, 0.95) * uLit * 0.30;
      #endif` });   // das Pflanzenlicht
    const glass = sea(new T.MeshPhysicalMaterial({ color: '#9fe8ee', roughness: 0.03, metalness: 0.1, transparent: true, opacity: 0.13, envMapIntensity: 5, depthWrite: false }), { caustics: '0.0', fragment: /* glsl */`
      { float edge = pow(max(1.0 - abs(dot(normalize(vViewPosition), normalize(vNormal))), 0.0), 2.0); diffuseColor.a = 0.05 + 0.34 * edge; totalEmissiveRadiance += vec3(1.0, 0.66, 0.36) * uLit * (0.035 + 0.10 * edge);
        float dry = vPart.x > 1.2 ? uDry.z : uDry.x, level = mix(vPart.x > 1.2 ? 1.50 : 2.02, 0.84, dry), under = smoothstep(0.004, -0.004, vPart.y - level) * step(dry, 0.999);   // solange noch Wasser darin steht
        
        #ifdef RICH
        diffuseColor.a += 0.16 * under; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.06, 0.26, 0.29), under); float film = step(dry, 0.999) * step(0.001, dry), over = vPart.y - level;   // über dem Spiegel läuft das Wasser noch in Fäden an der Scheibe herunter
        diffuseColor.a += film * (0.16 * exp(-pow((over - 0.003) / 0.0035, 2.0)) + 0.20 * step(0.0, over) * exp(-over * 5.5) * smoothstep(0.60, 0.82, texture2D(tRock, vec2(atan(vPart.x, vPart.z) * 5.0, vPart.y * 0.22 + uTime * 0.035)).a));
        #else
        diffuseColor.a += 0.30 * under; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.10, 0.42, 0.44), under); totalEmissiveRadiance += vec3(0.25, 0.55, 0.55) * exp(-pow((vPart.y - level) / 0.008, 2.0)) * step(dry, 0.999) * step(0.001, dry);
        #endif
        }` });
    const light = new T.MeshBasicMaterial({ vertexColors: true });
    light.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms, this.look);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${LAND.vertexHead}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${LAND.vertex}`);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${LAND.fragmentHead}${rich.on ? ' uniform sampler2D tRock;' : ''}`)
        .replace('#include <color_fragment>', rich.on ? `#include <color_fragment>
{ float on_ = smoothstep(vOrder * 0.8, vOrder * 0.8 + 0.06, uLit); diffuseColor.rgb = mix(vec3(0.050, 0.062, 0.058) + 0.02 * min(diffuseColor.rgb, vec3(1.0)), diffuseColor.rgb * 1.30, on_);
        vec2 off_ = vPart.xz - vec2(-1.15, 1.55); if (dot(off_, off_) < 0.05) {   // die Kristalle im Käfig: jede Fläche fängt ihr eigenes Licht, innen glimmen Schlieren, der Fuß ist trüb
          vec3 dx_ = dFdx(vPart), dy_ = dFdy(vPart), n_ = normalize(cross(dx_, dy_)); float vein_ = texture2D(tRock, vPart.xy * 3.1 + vPart.z * 2.3).a, fine_ = texture2D(tRock, vec2(vPart.x + vPart.z, vPart.y * 9.0) * 2.7).a, face_ = 0.5 + 0.5 * dot(n_, normalize(vec3(0.5, 0.6, 0.6))), core_ = smoothstep(0.52, 0.66, vein_);
          diffuseColor.rgb *= 0.04 + 0.42 * face_ * face_ + 0.75 * core_ * (0.4 + 0.6 * face_) + 0.25 * (fine_ - 0.4); diffuseColor.rgb += vec3(0.30, 0.34, 0.36) * pow(face_, 14.0) * on_ * 0.55; } }` : '#include <color_fragment>\ndiffuseColor.rgb *= 0.05 + 1.25 * smoothstep(vOrder * 0.8, vOrder * 0.8 + 0.06, uLit);');
    };
    light.customProgramCacheKey = () => `station light${rich.on}`; bulbs(light);
    this.meshes = [new T.Mesh(weld(T.mergeGeometries(all.steel)), hull), new T.Mesh(weld(T.mergeGeometries(all.leaf)), leaves), new T.Mesh(T.mergeGeometries(all.light), light), new T.Mesh(this.windows(rooms), this.rooms()), new T.Mesh(T.mergeGeometries(all.glass), glass)];
    { const { aKind, aStep } = this.meshes[3].geometry.attributes, { uMove, uHang } = this.look; furnish(this.meshes[3], Array.from({ length: aKind.count / 27 }, (_, i) => { const kind = aKind.getX(i * 27); return { from: i * 27, kind: Math.floor(kind + 0.01), turned: kind % 1 > 0.25 }; }), (i, at, side, out) => {   // dieselbe Rechnung wie LAND.vertex
      const piece = Math.round(aStep.getX(i * 27)), go = uMove.value[piece], hang = uHang.value[piece], c = Math.cos(hang.w), s = Math.sin(hang.w), px = at.x - hang.x, pz = at.z - hang.y; if (go.w < 0.5) return false;
      const y = at.y; at.set(hang.x + c * px + s * pz + hang.z * 0.8 * (y - 1.6), 0, hang.y + c * pz - s * px + hang.z * 0.6 * (y - 1.6)); at.y = y - hang.z * (0.8 * px + 0.6 * pz); at.x += go.x; at.y += go.y; at.z += go.z;
      for (const v of [side, out]) v.set(c * v.x + s * v.z, v.y, c * v.z - s * v.x); return true; }); }
    this.meshes[0].geometry.userData.better = () => named('yard-station');
    this.meshes[1].geometry.userData.better = () => this.foliage(ground);
    this.meshes[0].receiveShadow = this.meshes[1].receiveShadow = true;
    this.meshes.at(-1).renderOrder = 3;
    this.group.add(...this.meshes);
  }

  /** Dieselben Pflanzen noch einmal mit feinen Blättern, erst wenn sie jemand sehen will (siehe polish.js) */
  foliage(ground) {
    fine = true; nth = row = 0; const all = [];
    try { for (const [turn, out] of build(ground)) for (const g of out.leaf) { const what = g.userData.what ?? OTHERS.stem, s = this.stamp(g); s.setAttribute('aStep', new T.BufferAttribute(s.attributes.aStep.array.map((v, i) => (i % 3 ? v : turn)), 3)); if (!s.attributes.aLeaf) { const n = s.attributes.position.count, data = new Float32Array(n * 3); for (let i = 0; i < n; i++) data[i * 3 + 2] = what; s.setAttribute('aLeaf', new T.BufferAttribute(data, 3)); } all.push(s); } }
    finally { fine = false; }
    return weld(T.mergeGeometries(all));
  }

  /** Alle runden Scheiben als ein Netz. aRoom: Platz auf der Scheibe, wann das Licht angeht, welches Zimmer */
  windows(rooms) {
    const position = [], normal = [], side = [], room = [], step = [], kind = [], index = [], n = 26;
    // Welches der echten Zimmer (quarters.js): im Labor das Labor, sonst Wohnzimmer, Bücherei, Küche, Kojen. + 0.5: gespiegelt, aber nie die Räume mit Schrift an den Geräten (Maschine, Labor, Kartentisch)
    const homes = [[7, 5, 2, 1, 7.5, 5.5], [6, 3, 6, 6, 3], [0, 7.5, 5, 0]];
    for (const [nth, { at: [x, y, z], a, r, order, seed, turn, module }] of rooms.entries()) {
      const from = position.length / 3, s = Math.sin(a), c = Math.cos(a), who = seed % 64 + 64 * (Math.hypot(x + 2.96, z - 0.38) < 0.06 ? 3 : Math.hypot(x - 1.60, z - 1.30) < 0.06 ? 2 : 0);   // Zwei aus der Mannschaft wohnen hier: Der eine steht im Labor, die andere an diesem Fenster, beide winken. Der Dritte bleibt in der Meridian (cabins.js), so ist niemand an zwei Orten zugleich
      for (let i = 0; i <= n; i++) {
        const u = i ? Math.cos(i / n * TAU) : 0, v = i ? Math.sin(i / n * TAU) : 0;
        position.push(x + u * r * c, y + v * r, z - u * r * s); normal.push(s, 0, c); side.push(c, 0, -s); room.push(u, v, who); step.push(turn, order, module); kind.push(homes[module][nth % homes[module].length]);
        if (i) index.push(from, from + i, from + (i % n) + 1);
      }
    }
    const g = new T.BufferGeometry();
    for (const [name, data] of Object.entries({ position, normal, aSide: side, aRoom: room, aStep: step, aKind: kind })) g.setAttribute(name, new T.Float32BufferAttribute(data, name === 'aKind' ? 1 : 3));
    return g.setIndex(index);
  }

  /** Hinter jeder Scheibe rechnet der Shader ein kleines Zimmer aus: Rückwand mit Regal oder Bett, Decke, Boden, Lampe. Kostet kein einziges Dreieck. */
  rooms() {
    const material = new T.MeshBasicMaterial(), fine = () => rich.on && furnished(); material.userData.glows = true;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms, this.look, quarters, inside);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${LAND.vertexHead}\nattribute vec3 aSide, aRoom; varying vec3 vRoom, vEye;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n${LAND.vertex}
          { vec3 eye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz - transformed; vRoom = aRoom; vEye = vec3(dot(eye, aSide), eye.y, dot(eye, normal)); }`);
      if (fine()) {   // echte Zimmer, siehe quarters.js
        shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${PANE_HEAD}\nattribute float aKind; varying float vKind;`).replace('#include <project_vertex>', `#include <project_vertex>\n${PANE} vKind = aKind;`);
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${LAND.fragmentHead}\nuniform float uTime; varying float vKind; varying vec3 vRoom, vEye;\n${QUARTERS}${INSIDE}
          float dice(float n) { return fract(sin(n * 78.233) * 43758.5453); }`).replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
          { vec2 q = vRoom.xy; float who = floor(vRoom.z / 64.0 + 0.001), seed = vRoom.z - who * 64.0, start = vOrder * 0.8, on = smoothstep(start, start + 0.03, uLit), depth;
            on *= 1.0 - 0.75 * step(0.5, fract((uLit - start) * 60.0)) * step(uLit, start + 0.055) * step(uLit, 0.999);
            vec3 way = bend(-vEye), c = look(q, way, int(vKind + 0.01), step(0.25, fract(vKind + 0.01)), depth) * mix(vec3(0.024, 0.042, 0.044), vec3(1.35), on);
            if (uCrew > 0.01 && who > 0.5 && depth > 0.9) {   // hier steht jemand, schaut hinaus und winkt
              float tell = sin(uTime * 0.31 + seed * 3.0); vec2 m = q + way.xy / -way.z * 0.9 - vec2(0.22 * tell, 0.05 + 0.010 * sin(uTime * 1.5 + seed) - (1.0 - uCrew) * 1.6);
              float wave = 0.15 + 0.35 * sin(uTime * 4.2 + seed) * smoothstep(-0.2, 0.5, sin(uTime * 0.55 + seed)); c = mix(c, guest(c, m / 1.25, (who - 0.5) / 3.0, wave, fwidth(q.y)), on); }
            if (vRoomDry < 0.999) {   // die Zimmer werden leergepumpt
              float level = mix(1.35, -1.35, vRoomDry) + 0.022 * sin(q.x * 5.0 + uTime * 4.0) + 0.012 * sin(q.x * 13.0 - uTime * 6.3), under = smoothstep(0.012, -0.012, q.y - level);
              c = mix(c, c * exp(-vec3(0.80, 0.24, 0.22) * (depth + 0.4)) + waterColor(vec3(way.x, 0.25, way.z)) * (0.055 + 0.10 * smoothstep(1.6, 0.0, length(q))) * (1.0 - exp(-0.7 * depth)) + vec3(0.10, 0.20, 0.17) * on * (1.0 - exp(-0.25 * depth)), under);   // drinnen ist das Wasser finster, nur vorn an der Scheibe fällt etwas Tageslicht hinein
              c += (waterColor(vec3(0.0, 0.6, 0.0)) * 0.35 + c * 0.8) * exp(-pow((q.y - level) / 0.012, 2.0)) * step(0.02, vRoomDry); }
            diffuseColor.rgb = pane(c, q, on, 1.0, seed); }`);
        return;
      }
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
          c = mix(c, what * (0.35 + 0.65 * tint), shape);
          if (uCrew > 0.01 && dice(seed + 5.5) < 0.42) {   // hier wohnt jemand und schaut hinaus. Das Zimmer leuchtet von hinten, deshalb liegt das Gesicht im Halbdunkel
            float a = dice(seed + 1.9), b = dice(seed + 6.3), tell = sin(uTime * 0.31 + seed * 3.0); vec2 m = (p + d * ((-0.60 - p.z) / d.z)).xy - vec2(0.22 * tell, -0.10 + 0.012 * sin(uTime * 1.5 + seed) - (1.0 - uCrew) * 1.6);
            vec3 skin_ = mix(vec3(0.78, 0.50, 0.36), vec3(0.24, 0.12, 0.07), a), hair = b < 0.4 ? vec3(0.045, 0.025, 0.018) : b < 0.75 ? vec3(0.20, 0.085, 0.030) : vec3(0.42, 0.40, 0.37), knit = b < 0.33 ? vec3(0.36, 0.075, 0.05) : b < 0.66 ? vec3(0.07, 0.15, 0.21) : vec3(0.48, 0.33, 0.12);
            vec2 f = m - vec2(0.035 * tell, 0.0), jaw = f * vec2(1.22 + 0.42 * smoothstep(0.0, -0.22, f.y), 0.98); float face = smoothstep(0.012, -0.012, length(jaw) - 0.215), neck = smoothstep(0.02, -0.02, abs(m.x) - 0.075 - 0.05 * smoothstep(-0.24, -0.36, m.y)) * step(m.y, -0.10) * step(-0.42, m.y);
            float slope = -0.36 - 0.42 * m.x * m.x - 0.16 * smoothstep(0.22, 0.46, abs(m.x)), torso = smoothstep(0.02, -0.02, m.y - slope) * smoothstep(0.02, -0.02, abs(m.x) - 0.46), collar = torso * smoothstep(0.03, 0.01, abs(length(m - vec2(0.0, -0.27)) - 0.135));
            float cap = length((m - vec2(0.0, 0.045)) * vec2(1.02, 0.92 - 0.10 * step(0.5, a))) - 0.238, long_ = step(0.62, dice(seed + 4.4)) * smoothstep(0.02, -0.01, abs(abs(m.x) - 0.18) - 0.055) * step(-0.34, m.y) * step(m.y, 0.05), crown = smoothstep(0.012, -0.012, cap), brow = smoothstep(-0.02, 0.03, f.y - 0.075 - 0.55 * f.x * f.x - 0.05 * sin(f.x * 9.0 + b * 6.0));
            vec2 e = vec2(abs(f.x) - 0.076, f.y - 0.005); float open_ = step(0.035, fract(uTime * 0.19 + a)), socket = exp(-dot(e * vec2(1.0, 1.5), e * vec2(1.0, 1.5)) * 320.0), eye = smoothstep(0.022, 0.012, length(e * vec2(1.0, mix(5.0, 1.45, open_)))), line_ = smoothstep(0.010, 0.003, abs(e.y - 0.045 + 1.6 * e.x * e.x)) * step(abs(e.x), 0.045), mouth = smoothstep(0.009, 0.002, abs(f.y + 0.112 - 1.1 * f.x * f.x)) * smoothstep(0.062, 0.045, abs(f.x)), nose = smoothstep(0.030, 0.0, length((f - vec2(0.012, -0.050)) * vec2(1.0, 0.7)));
            float side_ = smoothstep(0.02, 0.22, abs(f.x)), fill = 0.30 + 0.26 * side_ + 0.10 * smoothstep(-0.2, 0.2, f.y), shine = smoothstep(-0.055, 0.0, cap) * crown;   // die Lampe hinter dem Kopf säumt die Haare
            vec3 flesh = skin_ * tint * fill * (1.0 - 0.45 * socket) * (1.0 - 0.22 * nose); flesh = mix(flesh, flesh * 0.22, max(eye, max(line_ * 0.8, mouth * 0.7)));
            c = mix(c, hair * tint * 0.5, long_ * (1.0 - face)); c = mix(c, skin_ * tint * 0.24, neck); c = mix(c, knit * tint * (0.42 + 0.35 * smoothstep(0.15, 0.45, abs(m.x))) * (0.86 + 0.14 * sin(m.y * 120.0)), torso); c = mix(c, knit * tint * 0.32, collar);
            c = mix(c, flesh, face); c = mix(c, hair * tint * (0.45 + 1.9 * shine), crown * max(brow, 1.0 - face));
            float wave_ = step(0.60, dice(seed + 7.7)); vec2 h = m - vec2(0.36, -0.10); float swing_ = 0.35 * sin(uTime * 4.2 + seed) * smoothstep(-0.2, 0.5, sin(uTime * 0.55 + seed)); h = mat2(cos(swing_), sin(swing_), -sin(swing_), cos(swing_)) * (h + vec2(0.0, 0.28)) - vec2(0.0, 0.28);   // manche winken
            if (wave_ > 0.5) { float arm = smoothstep(0.012, -0.012, abs(h.x) - 0.058) * step(h.y, -0.055) * step(-0.62, h.y), palm = smoothstep(0.010, -0.010, length(h * vec2(1.15, 1.0)) - 0.062), k = 0.0; for (float i = -1.5; i < 2.0; i++) { vec2 r = h - vec2(i * 0.029, 0.045), e2 = vec2(sin(i * 0.13), cos(i * 0.13)); k = max(k, smoothstep(0.006, -0.004, length(r - e2 * clamp(dot(r, e2), 0.0, 0.085 - 0.008 * i * i)) - 0.0125)); } vec2 th = h - vec2(-0.050, -0.005), te = vec2(-0.72, 0.69); k = max(k, smoothstep(0.006, -0.004, length(th - te * clamp(dot(th, te), 0.0, 0.06)) - 0.014)); c = mix(c, knit * tint * 0.55, arm); c = mix(c, skin_ * tint * 0.50, max(palm, k)); }
          }
          return c;
        }`).replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        { vec2 q = vRoom.xy; float r = length(q), start = vOrder * 0.8, on = smoothstep(start, start + 0.03, uLit);
          on *= 1.0 - 0.75 * step(0.5, fract((uLit - start) * 60.0)) * step(uLit, start + 0.055) * step(uLit, 0.999);   // flackert kurz, dann brennt es ruhig
          vec3 eye = normalize(vEye);
          float rim = pow(1.0 - clamp(eye.z, 0.0, 1.0), 3.0);
          vec3 c = inside(q, -vEye, mod(vRoom.z, 64.0)) * mix(0.035, 1.65, on);
          if (vRoomDry < 0.999) {   // die Zimmer werden leergepumpt: Der Spiegel sinkt hinter der Scheibe
            float level = mix(1.35, -1.35, vRoomDry) + 0.035 * sin(q.x * 5.0 + uTime * 4.0) + 0.02 * sin(q.x * 11.0 - uTime * 6.3), under = smoothstep(0.02, -0.02, q.y - level);
            c = mix(c, vec3(0.030, 0.115, 0.125) + c * vec3(0.25, 0.75, 0.75) + vec3(0.10, 0.24, 0.24) * smoothstep(0.35, 1.0, sin(q.x * 6.0 + 2.0 * sin(uTime * 1.7 + q.y * 4.0)) * sin(q.y * 5.0 + q.x * 3.0 - uTime * 2.6)) * step(0.02, vRoomDry), under); c += vec3(0.30, 0.55, 0.55) * exp(-pow((q.y - level) / 0.05, 2.0)) * step(0.02, vRoomDry);
          }
          c = mix(c, vec3(0.05, 0.22, 0.27), 0.10 + 0.55 * rim) + vec3(0.25, 0.42, 0.44) * smoothstep(0.10, 0.0, abs(q.y - q.x * 0.6 - 0.62) - 0.07) * 0.30 * smoothstep(1.0, 0.7, r);
          diffuseColor.rgb = c * (1.0 - 0.55 * smoothstep(0.80, 1.0, r)); }`);
    };
    material.customProgramCacheKey = () => `station rooms${fine() ? ' rich' : ''}`;
    return material;
  }

  /** Fertig gebaut und trocken, lit: 0 bis 1 Lichter */
  show(lit) { const { look } = this; look.uLit.value = lit; look.uCrew.value = 1; look.uDry.value.setScalar(1); for (const w of look.uWeld.value) w.w = 0; look.uMove.value.forEach((v) => v.set(0, 0, 0, 1)); look.uHang.value.forEach((v) => { v.z = v.w = 0; }); }
  /** Ein Stück ist gerade um x, y, z verschoben, neigt sich um lean und ist um turn verdreht. on: Es ist schon da */
  place(name, x, y, z, lean, turn, on) { const i = NAMES.indexOf(name); this.look.uMove.value[i].set(x, y, z, Number(on)); this.look.uHang.value[i].z = lean; this.look.uHang.value[i].w = turn; }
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
