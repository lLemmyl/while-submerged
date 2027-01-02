// Was man sammelt und kauft, sieht man rund ums Feld: rechts ein Lagerplatz mit einem Behälter für jeden Rohstoff, der sich füllt,
// hinten Geräte und das Stromkabel zur Meridian, links die Ladeplätze der Flotte, dazu Scheinwerfer für jede Vergrößerung.
// Alles steckt in vier Netzen. Welches Stück schon da ist, entscheidet der Shader (uHave): Etwas Neues kostet deshalb keine Rechenzeit.
import * as T from '../vendor/three.js';
import { crystalGeometry, cylinder, lens, lump, part, random, strut, weld } from './models.js';
import { tube } from './nature.js';
import { bulbs, GEAR as OLD, QUARTZ, seaMaterial, TIMBER, uniforms } from './shaders.js';

const TAU = Math.PI * 2, V = (x, y, z) => new T.Vector3(x, y, z), flat = [Math.PI / 2, 0, 0], side = [0, 0, Math.PI / 2];
const steel = '#8f9ea4', dark = '#27343c', brass = '#a86f2c', orange = '#b8601f', wood = '#7d5a38', cream = '#cfc6b0', blue = '#3f7f96', rubber = '#141b20';
// Kleines darf eckig sein: Abgerundet hat ein Kasten zehnmal so viele Dreiecke, und das sieht man bei einem Brettchen nicht
const box = (w, h, d, color, at, turn = [0, 0, 0], round = 0.012) => part(Math.min(w, h, d) < 0.04 || Math.max(w, h, d) < 0.12 ? new T.BoxGeometry(w, h, d) : new T.RoundedBoxGeometry(w, h, d, 1, Math.min(round, w / 3, h / 3, d / 3)), color, { at, turn });
const ball = (r, color, at, scale = [1, 1, 1], sides = 12) => part(new T.SphereGeometry(r, sides, Math.round(sides * 0.7)), color, { at, scale });
const ring = (r, thick, color, at, turn = [0, 0, 0], sides = 22) => part(new T.TorusGeometry(r, thick, thick < 0.011 ? 4 : 6, sides), color, { at, turn });
const can = (top, bottom, h, color, at, turn = [0, 0, 0], sides = 16) => part(cylinder(top, bottom, h, sides), color, { at, turn });
const lathe = (rows, color, at, turn = [0, 0, 0], sides = 24) => part(new T.LatheGeometry(rows.map(([r, h]) => new T.Vector2(r, h)), sides), color, { at, turn });
const around = (n, make, from = 0) => Array.from({ length: n }, (_, i) => { const a = from + i / n * TAU; return make(Math.cos(a), Math.sin(a), a, i); }).flat();

/** Rohstoffe: ab wie viel insgesamt Gesammeltem der erste Brocken liegt und wann der Behälter voll ist */
const FULL = { nodule: [6, 30000], ore: [6, 60000], crystal: [10, 200000], data: [5, 5000], relic: [1, 1000], pearl: [2, 4000], coin: [2, 5000], alloy: [1, 60], glass: [1, 60], circuit: [1, 60], engine: [1, 20], module: [1, 10] };
const ITEMS = Object.keys(FULL), GEAR = ['drive', 'speed', 'size', 'growth', 'cooling', 'beacons', 'sonar', 'tuner', 'lookout', 'fast_forward', 'fleet'], SLOTS = [...ITEMS, ...GEAR];
const HALF = 3.6, POST = 3.71;   // für diese halbe Feldbreite sind die Plätze unten gedacht, und dort steht dann der Eckpfosten. Ist das Feld gerade kleiner, rückt alles nach
/** Wie weit alles nachrückt [hinten, an den Seiten, an den Ecken]. half: halbe Feldbreite, scale: Größe der Umgebung. Das Lager bleibt immer neben dem Eckpfosten, der seine Größe nicht ändert. */
export function shifts(half, scale) { const post = half + 0.2 / scale; return [half - HALF, Math.max(half - HALF, post + 0.17 / scale - 3.80), post - POST]; }

/** Ein Brocken Gestein mit weichen Kanten */
function stone(seed, rough, color, pose) {
  const g = lump(seed, 1, rough);
  for (const name of Object.keys(g.attributes)) if (name !== 'position') g.deleteAttribute(name);
  const w = weld(bare(g));
  w.computeVertexNormals();
  return part(w, color, pose);
}
/** Alle Behälter stehen im Raster rechts vom Feld, die ersten hinten, wo man sie am besten sieht */
/** Womit ein Gerät mitrückt: an der Ecke mit dem Pfosten, sonst zur Seite oder nach hinten */
const pushOf = (x, z) => (Math.abs(x) > 3.9 ? (Math.abs(z) > 3 ? [2 * Math.sign(x), 2 * Math.sign(z)] : [Math.sign(x), 0]) : [0, -1]);
const spotOf = (i) => [4.24 + (i % 2) * 0.82, -2.72 + Math.floor(i / 2) * 0.86];

/** Baut den Behälter eines Rohstoffs um den Nullpunkt: feste Teile und die Stücke, die nach und nach hineinkommen */
const STORES = {
  nodule() {   // Drahtkorb
    const p = [], h = 0.38, w = 0.27, pieces = [], rnd = random(3);
    for (const [x, z] of [[-w, -w], [w, -w], [-w, w], [w, w]]) p.push(strut([x, 0.05, z], [x, h + 0.05, z], 0.016, orange, 7));
    for (const y of [0.07, 0.20, 0.32, h + 0.04]) for (const s of [-1, 1]) p.push(strut([-w, y, s * w], [w, y, s * w], y > 0.4 ? 0.014 : 0.006, y > 0.4 ? orange : steel, 5), strut([s * w, y, -w], [s * w, y, w], y > 0.4 ? 0.014 : 0.006, y > 0.4 ? orange : steel, 5));
    for (let i = 1; i < 7; i++) for (const s of [-1, 1]) p.push(strut([-w + i * w / 3.5, 0.07, s * w], [-w + i * w / 3.5, h + 0.03, s * w], 0.005, steel, 4), strut([s * w, 0.07, -w + i * w / 3.5], [s * w, h + 0.03, -w + i * w / 3.5], 0.005, steel, 4));
    for (let i = 0; i < 40; i++) { const layer = Math.floor(i / 11), r = 0.075 + rnd() * 0.02, k = i % 11, q = k < 3 ? 0.08 : 0.185, a = k * (k < 3 ? 2.09 : 0.785) + layer * 0.5; pieces.push([stone(i % 5 + 2, 0.16, ['#7a5836', '#96714a', '#5e4530'][i % 3], { at: [Math.cos(a) * q, 0.11 + layer * 0.105, Math.sin(a) * q], scale: [r, r * 0.86, r], turn: [i, i * 2, 0] }), -1]); }
    return { p, pieces };
  },
  ore() {   // Lore mit Erz
    const p = [], pieces = [], rnd = random(8), tub = new T.CylinderGeometry(0.40, 0.27, 0.32, 4, 1, true, Math.PI / 4), inner = new T.CylinderGeometry(0.385, 0.255, 0.31, 4, 1, true, Math.PI / 4);
    { const k = inner.index.array; for (let i = 0; i < k.length; i += 3) [k[i], k[i + 1]] = [k[i + 1], k[i]]; inner.computeVertexNormals(); }
    p.push(part(tub, '#5e6d73', { at: [0, 0.31, 0] }), part(inner, dark, { at: [0, 0.31, 0] }), box(0.38, 0.02, 0.38, dark, [0, 0.165, 0]));
    for (const s of [-1, 1]) p.push(strut([-0.285, 0.47, s * 0.285], [0.285, 0.47, s * 0.285], 0.017, orange, 7), strut([s * 0.285, 0.47, -0.285], [s * 0.285, 0.47, 0.285], 0.017, orange, 7), box(0.03, 0.30, 0.022, dark, [s * 0.10, 0.31, 0.248], [0.30, 0, 0]), strut([-0.36, 0.035, s * 0.17], [0.36, 0.035, s * 0.17], 0.016, steel, 6));
    for (const x of [-0.16, 0.16]) for (const z of [-0.17, 0.17]) p.push(can(0.075, 0.075, 0.035, dark, [x, 0.115, z], flat, 18), can(0.03, 0.03, 0.045, brass, [x, 0.115, z], flat, 10));
    for (let i = 0; i < 34; i++) { const layer = Math.floor(i / 12), k = i % 12, q = (k < 4 ? 0.075 : 0.19) + layer * 0.012, a = k * (k < 4 ? 1.57 : 0.785) + layer * 0.7, r = 0.070 + rnd() * 0.026; pieces.push([stone(i % 7 + 11, 0.55, ['#8f3f1a', '#b05a26', '#5c4a44', '#7a4a30'][i % 4], { at: [Math.cos(a) * q, 0.24 + layer * 0.105, Math.sin(a) * q], turn: [i * 1.3, i * 2.1, i], scale: [r * 1.05, r * 0.9, r] }), -1]); }
    return { p, pieces };
  },
  crystal() {   // gepolsterte Kiste, jeder Kristall steckt in seinem Loch
    const p = [box(0.60, 0.20, 0.60, blue, [0, 0.13, 0], [0, 0, 0], 0.02), box(0.53, 0.02, 0.53, rubber, [0, 0.235, 0])], pieces = [], tones = ['#7ad8ff', '#b58cff', '#8f9bff', '#c9a0ff'];
    for (const s of [-1, 1]) p.push(box(0.62, 0.035, 0.035, orange, [0, 0.235, s * 0.292]), box(0.035, 0.035, 0.62, orange, [s * 0.292, 0.235, 0]), ring(0.045, 0.010, steel, [0, 0.14, s * 0.315], [0, 0, 0], 14));
    for (let i = 0; i < 16; i++) { const g = crystalGeometry(), s = 0.40 + (i * 7 % 5) * 0.05; p.push(ring(0.036, 0.007, steel, [-0.195 + (i % 4) * 0.13, 0.245, -0.195 + Math.floor(i / 4) * 0.13], flat, 12)); pieces.push([part(g, tones[i % 4], { at: [-0.195 + (i % 4) * 0.13, 0.235, -0.195 + Math.floor(i / 4) * 0.13], scale: [s, s, s], turn: [0, i * 1.9, 0] }), 0.30]); }
    return { p, pieces };
  },
  data() {   // Schrank mit Speicherkassetten
    const p = [box(0.54, 0.62, 0.04, dark, [0, 0.36, -0.20]), box(0.60, 0.04, 0.46, dark, [0, 0.055, 0]), box(0.60, 0.045, 0.46, '#44555e', [0, 0.69, 0]), box(0.605, 0.022, 0.012, orange, [0, 0.69, 0.228]), ...[-1, 1].map((s) => strut([s * 0.12, 0.735, -0.05], [s * 0.12, 0.735, 0.05], 0.010, steel, 6)), strut([-0.12, 0.735, 0], [0.12, 0.735, 0], 0.009, steel, 6)], light = [], pieces = [];
    for (const s of [-1, 1]) p.push(box(0.04, 0.62, 0.44, '#44555e', [s * 0.28, 0.37, 0]));
    for (let r = 0; r < 5; r++) p.push(box(0.52, 0.010, 0.38, steel, [0, 0.085 + r * 0.118, 0]));
    for (let i = 0; i < 20; i++) { const x = -0.195 + (i % 4) * 0.13, y = 0.140 + Math.floor(i / 4) * 0.118; pieces.push([box(0.112, 0.092, 0.34, i % 3 ? '#8c9aa0' : cream, [x, y, 0.02]), 0, box(0.066, 0.012, 0.006, i % 5 ? '#3ff0d0' : '#ffc56a', [x, y + 0.018, 0.194], [0, 0, 0], 0.002), -1 - i]); }
    light.push(ball(0.016, '#3ff0d0', [0.24, 0.72, 0.19]));
    return { p, light, pieces, turn: -0.35 };
  },
  relic() {   // Sandkiste, in der die Fundstücke liegen
    const p = [box(0.62, 0.15, 0.62, wood, [0, 0.10, 0]), box(0.54, 0.02, 0.54, '#b9a47c', [0, 0.172, 0])], gold = '#d8a83c', clay = '#a8593a', jade = '#4f8f6c', pieces = [];
    for (const s of [-1, 1]) p.push(box(0.65, 0.05, 0.05, wood, [0, 0.185, s * 0.30]), box(0.05, 0.05, 0.65, wood, [s * 0.30, 0.185, 0]));
    const amphora = (color, x, z, k, turn) => [lathe([[0.001, 0], [0.028, 0.004], [0.075, 0.09], [0.088, 0.16], [0.060, 0.225], [0.026, 0.255], [0.026, 0.30], [0.042, 0.315], [0.030, 0.315]].map((q) => q.map((v) => v * k)), color, [x, 0.17, z], turn), ...[-1, 1].map((s) => ring(0.045 * k, 0.009 * k, color, [x + s * 0.052 * k, 0.17 + 0.245 * k, z], [0, 0, 0], 14))];
    pieces.push([T.mergeGeometries(amphora(clay, -0.16, -0.15, 1.15).map(bare))],
      [T.mergeGeometries([can(0.10, 0.12, 0.03, gold, [0.13, 0.19, -0.16]), lathe([[0.001, 0], [0.05, 0.01], [0.018, 0.05], [0.02, 0.10], [0.08, 0.17], [0.085, 0.22], [0.072, 0.22], [0.06, 0.17], [0.001, 0.12]], gold, [0.13, 0.20, -0.16])].map(bare))],
      [T.mergeGeometries([ball(0.085, gold, [0.0, 0.225, 0.02], [1, 1.25, 0.55], 18), ...[-1, 1].map((s) => ball(0.018, rubber, [s * 0.03, 0.245, 0.062], [1.3, 0.7, 0.5])), box(0.045, 0.010, 0.010, rubber, [0, 0.185, 0.058]), ring(0.095, 0.012, jade, [0, 0.235, 0.0], [0, 0, 0], 20)].map(bare))],
      [T.mergeGeometries([box(0.10, 0.03, 0.10, '#6d7b80', [0.19, 0.19, 0.12]), part(new T.CylinderGeometry(0.026, 0.050, 0.26, 4), '#7f8c90', { at: [0.19, 0.33, 0.12], turn: [0, 0.6, 0] }), part(new T.ConeGeometry(0.027, 0.04, 4), gold, { at: [0.19, 0.48, 0.12], turn: [0, 0.6, 0] })].map(bare))],
      [T.mergeGeometries(amphora(jade, -0.19, 0.15, 0.8, [0.15, 0, -1.2]).map(bare))],
      [T.mergeGeometries([ring(0.05, 0.016, gold, [-0.02, 0.20, 0.20], [1.35, 0, 0], 20), ...around(6, (c, s) => [ball(0.013, '#c23a4a', [-0.02 + c * 0.05, 0.215, 0.20 + s * 0.05])])].map(bare))]);
    return { p, pieces };
  },
  pearl() {   // offene Glasschale auf einem Fuß
    const p = [can(0.16, 0.22, 0.05, dark, [0, 0.055, 0]), lathe([[0.12, 0], [0.045, 0.05], [0.04, 0.12], [0.10, 0.17]], brass, [0, 0.08, 0]), ring(0.268, 0.013, brass, [0, 0.47, 0], flat, 30)], pieces = [], rnd = random(4);
    const glass = [lathe([[0.02, 0], [0.13, 0.018], [0.22, 0.08], [0.262, 0.17], [0.266, 0.25]], '#ffffff', [0, 0.225, 0], [0, 0, 0], 30)];
    for (let i = 0; i < 48; i++) { const layer = i < 9 ? 0 : i < 26 ? 1 : 2, k = i - [0, 9, 26][layer], n = [8, 11, 14][layer], outer = k < n, m = outer ? n : [1, 6, 8][layer], q = outer ? [0.10, 0.165, 0.205][layer] : [0, 0.08, 0.11][layer], a = k / m * TAU + layer; pieces.push([ball(0.036 + rnd() * 0.008, ['#b98f96', '#c2a08c', '#9c8fae', '#b8ab98'][i % 4], [Math.cos(a) * q, 0.285 + layer * 0.066, Math.sin(a) * q], [1, 1, 1], 9), 0.03]); }
    return { p, glass, pieces };
  },
  coin() {   // kleine Truhe, der Deckel steht offen
    const p = [box(0.52, 0.22, 0.36, '#6b4526', [0, 0.15, 0]), box(0.45, 0.02, 0.29, '#3a2616', [0, 0.262, 0])], pieces = [], lid = new T.CylinderGeometry(0.18, 0.18, 0.52, 14, 1, false, 0, Math.PI);
    p.push(part(lid, '#7a4f2c', { at: [0, 0.28, -0.22], turn: [0.95, 0, Math.PI / 2] }));
    for (const x of [-0.2, 0.2]) p.push(box(0.045, 0.24, 0.38, brass, [x, 0.15, 0]));
    for (let i = 0; i < 40; i++) { const a = i * 2.4, q = 0.022 * Math.sqrt(i) * 1.15; pieces.push([can(0.038, 0.038, 0.012, i % 4 ? '#c08a28' : '#cfa050', [Math.cos(a) * q * 1.45, 0.285 + 0.075 * Math.max(0, 1 - q / 0.13) + (i % 3) * 0.006, Math.sin(a) * q * 0.88], [0.5 * Math.sin(i * 3), 0, 0.5 * Math.cos(i * 5)], 14), 0.05]); }
    for (let k = 0; k < 2; k++) for (let i = 0; i < 6; i++) pieces.push([can(0.040, 0.040, 0.016, i % 2 ? '#e3b64a' : '#d2a03a', [0.33 + k * 0.03 - 0.02 * (i % 2), 0.05 + i * 0.017, 0.16 - k * 0.12], [0, 0, 0], 14), 0.05]);
    return { p, pieces };
  },
  alloy() {   // Barren auf einer Palette
    const p = pallet(), pieces = [];
    for (let layer = 0, i = 0; layer < 3; layer++) for (let k = 0; k < 4 - layer; k++) for (let j = 0; j < 2; j++, i++) { const g = new T.CylinderGeometry(0.052, 0.072, 0.075, 4, 1, false, Math.PI / 4); pieces.push([part(g, i % 3 ? '#6f8089' : '#5a6d78', { at: [(k - (3 - layer) / 2) * 0.125, 0.158 + layer * 0.078, (j - 0.5) * 0.27], scale: [1, 1, 2.35] })]); }
    return { p, pieces };
  },
  glass() {   // Scheiben, schräg an ein Gestell gelehnt
    const p = [box(0.60, 0.05, 0.50, dark, [0, 0.06, 0])], glass = [], pieces = [];
    for (const s of [-1, 1]) p.push(strut([s * 0.26, 0.07, -0.20], [s * 0.26, 0.62, -0.12], 0.016, orange, 7), strut([s * 0.26, 0.07, 0.20], [s * 0.26, 0.62, -0.12], 0.014, orange, 7), box(0.04, 0.03, 0.44, rubber, [s * 0.16, 0.095, 0.0]));
    p.push(strut([-0.26, 0.62, -0.12], [0.26, 0.62, -0.12], 0.016, orange, 7));
    for (let i = 0; i < 8; i++) { const z = -0.10 + i * 0.038, tall = 0.42 - (i % 3) * 0.05; pieces.push([box(0.46, tall, 0.016, '#7fd6ea', [0, 0.11 + tall / 2, z], [-0.16, 0, 0], 0.004), 0.16]); }
    return { p, glass, pieces };
  },
  circuit() {   // Platinen stehen aufgereiht im Halter
    const p = pallet(), pieces = [];
    for (const s of [-1, 1]) p.push(box(0.50, 0.05, 0.03, dark, [0, 0.16, s * 0.13]));
    for (let i = 0; i < 10; i++) {
      const x = -0.205 + i * 0.0455, g = [box(0.010, 0.25, 0.36, '#1f7a46', [x, 0.29, 0], [0, 0, 0], 0.003), box(0.018, 0.075, 0.075, rubber, [x + 0.006, 0.31, 0.04], [0, 0, 0], 0.003), box(0.014, 0.03, 0.10, brass, [x + 0.004, 0.37, -0.09], [0, 0, 0], 0.003), box(0.014, 0.012, 0.30, '#a88a3a', [x + 0.003, 0.415, 0], [0, 0, 0], 0.003)];
      pieces.push([T.mergeGeometries(g.map(bare)), 0.10]);
    }
    return { p, pieces, turn: 0.5 };
  },
  engine() {   // Motoren auf Böcken
    const p = pallet(), pieces = [];
    for (let i = 0; i < 4; i++) {
      const x = (i % 2 - 0.5) * 0.27, z = (Math.floor(i / 2) - 0.5) * 0.28, y = 0.245, g = [can(0.085, 0.085, 0.17, '#c4573a', [x, y, z], side, 20), can(0.055, 0.075, 0.05, dark, [x + 0.105, y, z], side, 16), can(0.016, 0.016, 0.08, steel, [x + 0.15, y, z], side, 8), box(0.16, 0.03, 0.14, dark, [x, 0.145, z]), box(0.06, 0.05, 0.06, dark, [x - 0.02, y + 0.095, z])];
      for (let k = 0; k < 5; k++) g.push(ring(0.088, 0.007, '#e07a4c', [x - 0.065 + k * 0.032, y, z], [0, Math.PI / 2, 0], 18));
      pieces.push([T.mergeGeometries(g.map(bare))]);
    }
    return { p, pieces };
  },
  module() {   // kleine Räume für die Station, noch in der Transportsicherung
    const p = pallet(), pieces = [];
    for (let i = 0; i < 4; i++) {
      const x = (i % 2 - 0.5) * 0.30, z = (Math.floor(i / 2) - 0.5) * 0.30, g = [can(0.125, 0.125, 0.17, cream, [x, 0.225, z], [0, 0, 0], 24), lathe([[0.128, 0], [0.112, 0.055], [0.06, 0.095], [0.001, 0.105]], '#5c7470', [x, 0.31, z]), ring(0.128, 0.012, orange, [x, 0.31, z], flat), ring(0.128, 0.012, orange, [x, 0.145, z], flat)], light = [];
      g.push(...around(5, (c, s, a) => [ring(0.030, 0.008, brass, [x + c * 0.126, 0.23, z + s * 0.126], [0, Math.PI / 2 - a, 0], 12)], 0.3));
      light.push(...around(5, (c, s, a) => [part(new T.CircleGeometry(0.026, 12), '#ffcf8a', { at: [x + c * 0.129, 0.23, z + s * 0.129], turn: [0, Math.PI / 2 - a, 0] })], 0.3));
      pieces.push([T.mergeGeometries(g.map(bare)), 0, T.mergeGeometries(light.map(bare)), 0]);
    }
    return { p, pieces };
  },
};
function pallet() {
  const p = [];
  for (let i = 0; i < 5; i++) p.push(box(0.60, 0.022, 0.095, i % 2 ? '#8a6540' : wood, [0, 0.11, -0.24 + i * 0.12]));
  for (const x of [-0.25, 0, 0.25]) p.push(box(0.07, 0.07, 0.58, '#5d4a35', [x, 0.065, 0]));
  return p;
}
/** Zum Zusammenfügen: ohne Verzeichnis der Ecken, ohne Bildplätze */
function bare(g) { const out = g.index ? g.toNonIndexed() : g; out.deleteAttribute('uv'); return out; }

/** Alle Stücke in ein Netz, jedes weiß seinen Platz in uHave. Von Hand statt mit mergeGeometries, denn das hier läuft beim Start */
function join(pieces) {
  const count = pieces.reduce((n, [g]) => n + g.attributes.position.count, 0), make = () => new Float32Array(count * 3), position = make(), normal = make(), color = make(), have = make(), from = make(), move = make();
  let at = 0;
  for (const [g, slot, order, drop, root, push, phase] of pieces) {
    const { array } = g.attributes.position, end = at + array.length, pull = typeof push === 'function';
    position.set(array, at); normal.set(g.attributes.normal.array, at); color.set(g.attributes.color.array, at);
    for (let i = at; i < end; i += 3) {
      have[i] = slot; have[i + 1] = order; have[i + 2] = drop;
      from[i] = root[0]; from[i + 1] = root[1]; from[i + 2] = root[2];
      move[i] = pull ? 0 : push[0]; move[i + 1] = phase; move[i + 2] = pull ? push(position[i + 2]) : push[1];
    }
    at = end;
  }
  const g = new T.BufferGeometry();
  for (const [name, data] of Object.entries({ position, normal, color, aHave: have, aRoot: from, aPush: move })) g.setAttribute(name, new T.BufferAttribute(data, 3));
  return weld(g);
}

/** Die Geräte: je Upgrade eine Liste von [Stufe, x, z, Form]. Form: { p: Stahl, light, glass, beam }. `pull` = welche Seite nachrückt */
const flood = (yaw) => () => {   // Scheinwerfer auf Dreibein, leuchtet aufs Feld
  const p = [can(0.05, 0.07, 0.06, dark, [0, 0.47, 0])], y = 1.02;
  p.push(...around(3, (c, s) => [strut([c * 0.24, 0, s * 0.24], [0, 0.48, 0], 0.016, steel, 7), can(0.035, 0.05, 0.03, dark, [c * 0.24, 0.03, s * 0.24], [0, 0, 0], 10)], 0.5), strut([0, 0.45, 0], [0, y - 0.07, 0], 0.022, steel, 9), ring(0.028, 0.010, orange, [0, 0.66, 0], flat, 12));
  const head = [can(0.115, 0.070, 0.13, orange, [0, 0, 0], flat, 18), ring(0.116, 0.013, dark, [0, 0, 0.066], [0, 0, 0], 18), can(0.035, 0.05, 0.05, dark, [0, 0, -0.085], [-Math.PI / 2, 0, 0], 14), ...[-1, 1].map((s) => box(0.012, 0.15, 0.03, dark, [s * 0.125, -0.03, 0])), box(0.26, 0.018, 0.03, dark, [0, -0.105, 0])];
  for (let i = 0; i < 4; i++) head.push(ring(0.078 + i * 0.010, 0.005, dark, [0, 0, -0.05 + i * 0.026], [0, 0, 0], 14));
  const pose = (g) => g.rotateX(0.62).rotateY(yaw).translate(0, y, 0);
  const cone = new T.CylinderGeometry(0.10, 0.62, 2.1, 24, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 1.12);
  p.push(...head.map(pose), tube([V(0.02, 0.05, 0.02), V(-0.10, 0.02, -0.18), V(-0.05, 0.01, -0.42)], 0.012, 0.012, rubber, rubber, 5, 8));
  return { p, light: [pose(lens(0.103, '#fff0cc', [0, 0, 0.058]))], beam: [pose(part(cone, '#ffe2a8'))] };
};
const PARTS = {
  drive: [[0, -2.75, -4.42, () => {   // Verteilerkasten: Hier kommt der Strom vom Boot an
    const p = [box(0.42, 0.40, 0.26, '#6f7f86', [0, 0.27, 0], [0, 0, 0], 0.02), box(0.46, 0.035, 0.30, orange, [0, 0.485, 0]), box(0.48, 0.06, 0.32, dark, [0, 0.05, 0]), box(0.30, 0.26, 0.012, '#8c9aa0', [-0.03, 0.29, 0.134]), can(0.016, 0.016, 0.04, brass, [0.155, 0.28, 0.14], flat, 10)];
    p.push(part(new T.CircleGeometry(0.055, 3), '#ffd23e', { at: [-0.10, 0.31, 0.142], turn: [0, 0, Math.PI / 2] }), ...[-1, 0, 1].map((k) => can(0.022, 0.028, 0.07, rubber, [k * 0.12, 0.53, -0.04], [0, 0, 0], 10)));
    return { p, light: [ball(0.018, '#7dffb0', [0.03, 0.365, 0.145]), ball(0.018, '#7dffb0', [0.09, 0.365, 0.145]), box(0.10, 0.045, 0.006, '#ffb45a', [0.06, 0.29, 0.142])] };
  }]],
  speed: [0, 1, 2].map((i) => [i * 3, -2.08 + i * 0.36, -4.44, () => {   // Trafos, je drei Stufen einer mehr
    const p = [can(0.105, 0.115, 0.30, '#4d6a76', [0, 0.24, 0], [0, 0, 0], 20), can(0.09, 0.11, 0.05, dark, [0, 0.41, 0]), can(0.14, 0.15, 0.05, dark, [0, 0.05, 0])];
    p.push(...around(10, (c, s, a) => [box(0.05, 0.24, 0.012, '#5f7f8c', [c * 0.128, 0.235, s * 0.128], [0, -a, 0], 0.003)]));
    for (let k = 0; k < 4; k++) p.push(can(0.034 - k * 0.003, 0.036 - k * 0.003, 0.014, '#b8623a', [0, 0.45 + k * 0.024, 0], [0, 0, 0], 14));
    p.push(ball(0.020, brass, [0, 0.553, 0]));
    return { p, light: [ring(0.112, 0.008, '#ffb45a', [0, 0.40, 0], flat, 56)], phase: 0.2 + i * 0.3 };
  }]),
  size: [[0, 4.80, -4.26, flood(-0.95)], [1, -4.24, -4.22, flood(0.95)], [2, 4.20, 3.68, flood(-2.2)], [3, -4.22, 3.78, flood(2.2)], [4, -4.98, -0.30, flood(1.571)], [5, 5.74, 1.35, flood(-1.571)]],
  growth: [0, 1, 2].map((i) => [i, -0.88 + i * 0.34, -4.46, () => {   // Nährstoffe in Glaszylindern
    const h = 0.40 - i * 0.04, p = [can(0.135, 0.15, 0.07, dark, [0, 0.05, 0]), can(0.12, 0.13, 0.05, brass, [0, 0.105 + h, 0]), can(0.03, 0.03, 0.06, steel, [0, 0.155 + h, 0], [0, 0, 0], 10), ring(0.04, 0.010, '#b8432e', [0, 0.195 + h, 0], flat, 14)];
    p.push(...around(3, (c, s) => [strut([c * 0.128, 0.08, s * 0.128], [c * 0.128, 0.10 + h, s * 0.128], 0.008, brass, 6)]));
    if (i) p.push(tube([V(0, 0.14 + h, 0), V(-0.12, 0.24 + h, -0.05), V(-0.24, 0.24 + h, -0.05), V(-0.34, 0.18 + h, 0)], 0.012, 0.012, '#6f9a5b', '#6f9a5b', 6, 12));
    const liquid = can(0.100, 0.100, h * 0.86, '#58c42a', [0, 0.085 + h * 0.43, 0], [0, 0, 0], 20);
    return { p, soft: [[liquid, 0.30], ...Array.from({ length: 7 }, (_, k) => [ball(0.010 + (k % 3) * 0.004, '#d8ff9a', [Math.cos(k * 2.4) * 0.098, 0.12 + k / 7 * h * 0.78, Math.sin(k * 2.4) * 0.098], [1, 1, 1], 8), 0.6])], glass: [can(0.118, 0.118, h, '#ffffff', [0, 0.085 + h / 2, 0], [0, 0, 0], 24)] };
  }]),
  cooling: [0, 1, 2].map((i) => [i, 0.42 + i * 0.27, -4.46, () => {   // Rippenkühler
    const p = [box(0.055, 0.50, 0.32, '#4d6a76', [0, 0.31, 0], [0, 0, 0], 0.02), box(0.16, 0.05, 0.38, dark, [0, 0.045, 0])];
    for (let k = 0; k < 8; k++) p.push(box(0.15, 0.010, 0.31, '#a9bdc6', [0, 0.12 + k * 0.055, 0], [0, 0, 0], 0.003));
    p.push(tube([V(0, 0.54, 0.10), V(0.05, 0.62, 0.10), V(0.22, 0.62, 0.10), V(0.27, 0.54, 0.10)], 0.018, 0.018, '#b8623a', '#b8623a', 7, 12));
    return { p, light: [box(0.03, 0.10, 0.008, '#58d8ff', [0, 0.36, 0.164], [0, 0, 0], 0.003)] };
  }]),
  beacons: [0, 1, 2, 3].map((i) => [i, 1.42, -4.46, () => {   // Funkmast, jede Stufe setzt ein Stück darauf
    const y = 0.10 + i * 0.27, w = 0.085 - i * 0.012, p = i ? [] : [box(0.34, 0.07, 0.34, dark, [0, 0.05, 0])];
    p.push(...around(3, (c, s, a, k) => { const c2 = Math.cos(a + TAU / 3), s2 = Math.sin(a + TAU / 3); return [strut([c * w, y, s * w], [c * (w - 0.012), y + 0.27, s * (w - 0.012)], 0.009, i % 2 ? cream : '#c4573a', 6), strut([c * w, y, s * w], [c2 * (w - 0.012), y + 0.27, s2 * (w - 0.012)], 0.005, steel, 4)]; }));
    if (i) {   // eine kleine Schüssel mit Empfänger davor, jede schaut woanders hin
      const r = 0.055 + i * 0.012, a = 0.5 - i * 0.95, pose = (g) => g.rotateX(1.15).rotateY(a).translate(Math.sin(a) * 0.10, y + 0.13, Math.cos(a) * 0.10), rows = Array.from({ length: 7 }, (_, k) => [Math.max(0.001, r * k / 6), r * 0.42 * (k / 6) ** 2]);
      p.push(pose(lathe(rows, '#a8a290', [0, 0, 0])), pose(lathe([...rows].reverse().map(([q, h]) => [q, h - 0.006]), '#4d6a76', [0, 0, 0])), pose(ring(r, 0.006, orange, [0, r * 0.42, 0], flat, 22)), pose(strut([0, 0, 0], [0, r * 0.95, 0], 0.005, steel, 5)), pose(ball(0.012, dark, [0, r * 0.95, 0])), strut([0, y + 0.13, 0], [Math.sin(a) * 0.10, y + 0.13, Math.cos(a) * 0.10], 0.012, steel, 6));
    }
    return { p, light: [ball(0.024, '#ff5a3a', [0, y + 0.29, 0])], phase: -30 - i, root: y };
  }]),
  sonar: [0, 1, 2, 3].map((i) => [i, 2.02, -4.46, () => {   // Lauschgerät: ein Horn, das mit jeder Stufe einen Ring mehr bekommt
    const p = i ? [] : [...around(3, (c, s) => [strut([c * 0.17, 0, s * 0.17], [0, 0.34, 0], 0.014, steel, 7)], 0.5), ball(0.04, dark, [0, 0.35, 0]), can(0.028, 0.10, 0.11, brass, [0, 0.40, 0.035], [-2.2, 0, 0], 22)];
    const r = 0.115 + i * 0.042, out = 0.052 + i * 0.030;
    p.push(ring(r, 0.012, i % 2 ? brass : cream, [0, 0.40 + out * 0.58, 0.045 + out], [-0.62, 0, 0], 28));
    if (i) p.push(...around(4, (c, s) => [strut([c * (r - 0.042), 0.40 + (out - 0.03) * 0.58 + s * (r - 0.042) * 0.81, 0.045 + out - 0.03 + s * (r - 0.042) * -0.58], [c * r, 0.40 + out * 0.58 + s * r * 0.81, 0.045 + out - s * r * 0.58], 0.006, steel, 5)]));
    return { p, light: i ? [] : [ball(0.030, '#3ff0d0', [0, 0.455, 0.10])], phase: 0.1, root: 0.40 };
  }]),
  tuner: [0, 1].map((i) => [i, 2.52 + i * 0.26, -4.46, () => {   // Stimmgabel auf ihrem Klangkasten
    const k = 1 - i * 0.22, p = [box(0.20 * k, 0.10, 0.28 * k, '#8a5a30', [0, 0.07, 0]), can(0.012, 0.014, 0.12 * k, steel, [0, 0.12 + 0.06 * k, 0], [0, 0, 0], 10), ...[-1, 1].map((s) => strut([s * 0.048 * k, 0.12 + 0.17 * k, 0], [s * 0.048 * k, 0.12 + 0.46 * k, 0], 0.013, '#c9d6dc', 8)), part(new T.TorusGeometry(0.048 * k, 0.013, 8, 16, Math.PI), '#c9d6dc', { at: [0, 0.12 + 0.17 * k, 0], turn: [Math.PI, 0, 0] })];
    return { p, light: [can(0.026, 0.026, 0.006, '#b58cff', [0, 0.07, 0.143 * k], flat, 14)], phase: 0.6 + i * 0.2 };
  }]),
  lookout: [[0, 3.08, -4.42, () => {   // Fernrohr auf Dreibein
    const p = [...around(3, (c, s) => [strut([c * 0.20, 0, s * 0.20], [0, 0.46, 0], 0.013, wood, 7)], 0.2), ball(0.035, brass, [0, 0.47, 0]), can(0.034, 0.034, 0.22, brass, [0, 0.52, 0.02], [1.15, 0, 0], 18), can(0.045, 0.045, 0.18, '#6b4526', [0, 0.60, 0.20], [1.15, 0, 0], 18), ring(0.047, 0.009, brass, [0, 0.635, 0.28], [-0.42, 0, 0], 18), ring(0.047, 0.009, brass, [0, 0.565, 0.12], [-0.42, 0, 0], 18), can(0.045, 0.03, 0.03, rubber, [0, 0.465, -0.10], [1.15, 0, 0], 14)];
    return { p, light: [part(new T.CircleGeometry(0.040, 18), '#9fe8ff', { at: [0, 0.639, 0.289], turn: [-0.42, 0, 0] })], phase: 0.1 };
  }]],
  fast_forward: [[0, 3.50, -4.38, () => {   // die Schiffsuhr für den Zeitraffer
    const p = [can(0.11, 0.15, 0.06, dark, [0, 0.04, 0]), can(0.024, 0.030, 0.52, brass, [0, 0.30, 0], [0, 0, 0], 12), can(0.135, 0.135, 0.07, brass, [0, 0.66, 0], flat, 30), can(0.115, 0.115, 0.006, '#efe6c8', [0, 0.66, 0.036], flat, 28), ring(0.120, 0.010, '#8a6420', [0, 0.66, 0.037], [0, 0, 0], 28), box(0.010, 0.075, 0.006, rubber, [0.014, 0.69, 0.043], [0, 0, -0.45], 0.002), box(0.008, 0.095, 0.006, '#b8432e', [-0.034, 0.645, 0.044], [0, 0, 1.15], 0.002)];
    p.push(...around(12, (c, s, a, i) => [box(i % 3 ? 0.005 : 0.009, 0.020, 0.004, rubber, [c * 0.096, 0.66 + s * 0.096, 0.041], [0, 0, a - Math.PI / 2], 0.001)]));
    return { p, turn: -0.25 };
  }]],
  fleet: Array.from({ length: 6 }, (_, i) => [i, -4.18, -2.55 + i * 0.93, () => {   // Ladeplatz: Platte mit Leuchtring, Ladearm und Nummer
    const p = [can(0.30, 0.33, 0.05, dark, [0, 0.045, 0], [0, 0, 0], 8), can(0.225, 0.225, 0.012, '#5f7078', [0, 0.075, 0], [0, 0, 0], 30), ...[-1, 1].map((s) => box(0.05, 0.05, 0.30, orange, [s * 0.16, 0.095, 0], [0, 0, 0], 0.01)), strut([-0.27, 0.05, 0], [-0.27, 0.36, 0], 0.024, steel, 9), strut([-0.27, 0.36, 0], [-0.10, 0.42, 0], 0.017, steel, 8), ball(0.034, dark, [-0.27, 0.36, 0]), can(0.018, 0.035, 0.05, brass, [-0.09, 0.40, 0], [0, 0, 0], 12)], light = [ring(0.252, 0.010, '#7fe8ff', [0, 0.076, 0], flat, 34)];
    for (let k = 0; k <= i; k++) light.push(box(0.010, 0.05, 0.006, '#ffe2a8', [-0.27 + (k - i / 2) * 0.022, 0.24, 0.026], [0, 0, 0], 0.002));   // so viele Striche wie Plätze
    return { p, light, phase: 0.12 + i * 0.13 };
  }]),
};

/** Das Kabel vom Kasten im Hof (lead in meridian.js) zum Verteiler und weiter unter das Feld, mit kleinen Lampen. Es liegt auf dem Sand auf und ist hier und da festgemacht */
function cable(ground) {
  const p = [], light = [], way = [[-3.30, -7.90], [-3.10, -7.45], [-2.98, -6.90], [-2.90, -6.35], [-3.08, -5.75], [-3.02, -5.18], [-2.80, -4.82], [-2.75, -4.50]].map(([x, z], i) => V(x, i ? ground(x, z) + 0.035 : ground(x, z) + 0.12, z));
  const curve = new T.CatmullRomCurve3(way), points = curve.getSpacedPoints(46), push = (z) => T.MathUtils.smoothstep(z, -6.4, -4.7);
  points.forEach((q, i) => { if (i > 3) q.y = Math.max(q.y, ground(q.x, q.z) + 0.03); });
  p.push([tube(points, 0.034, 0.034, rubber, '#26323a', 9, 92), push]);
  for (let i = 3; i < 46; i += 3) { const q = points[i]; p.push([ring(0.037, 0.010, i % 2 ? orange : steel, [q.x, q.y, q.z], [0, Math.atan2(points[i + 1 > 46 ? 46 : i + 1].x - q.x, points[i + 1 > 46 ? 46 : i + 1].z - q.z), 0], 14), push]); light.push([ball(0.030, '#ffc56a', [q.x, q.y + 0.040, q.z], [1, 0.8, 1], 10), push, 0.02 + 0.96 * (1 - i / 46)]); }
  for (const i of [9, 20, 31]) { const q = points[i]; p.push([can(0.09, 0.12, 0.07, '#4d5a60', [q.x, q.y - 0.02, q.z], [0, i, 0], 8), push]); }
  // Vom Verteiler unter das Feld
  p.push([tube([V(-2.62, -0.36, -4.38), V(-2.45, -0.47, -4.05), V(-2.45, -0.50, -3.6), V(-2.45, -0.46, -3.0)], 0.030, 0.030, rubber, '#26323a', 8, 18), () => 1]);
  return { p, light };
}

const LOOK = (n) => ({ vertexHead: `attribute vec3 aHave, aRoot, aPush; uniform float uHave[${n}]; uniform vec3 uShift; varying float vPhase;`, fragmentHead: 'varying float vPhase; uniform float uRun;',
  // aHave: Platz in uHave, ab welchem Wert es da ist, wie hoch es herabfällt. aRoot: worum es wächst. aPush: wie es mit dem Feldrand rückt, dazwischen das Leuchten. x mit den Seiten, z nach hinten, ±2 mit der Ecke
  vertex: /* glsl */`{ float k = clamp(uHave[int(aHave.x + 0.5)] - aHave.y, 0.0, 1.0), q = k - 1.0, left = q * q;
      transformed = aRoot + (transformed - aRoot) * max(0.0, 1.0 + 2.2 * q * left + 1.2 * left);
      transformed.y += aHave.z * left * step(0.001, k); transformed.xz += abs(aPush.x) > 1.5 ? aPush.xz * 0.5 * uShift.z : aPush.xz * uShift.yx; vPhase = aPush.y; }` });

// Tiefsee: woraus eine Stelle besteht, sagt vWear.z (richpack/stores.py). 0 = Stahl, 0,1 bis 0,3 = Holz (quer, längs, aufrecht), 0,4 = Stein, 0,5 = Sand, 0,6 = blankes Metall, 0,8 = Ton, Papier, Gummi, 1 = Perle und glatter Kunststoff
export const GOODS = /* glsl */`else if (vWear.z > 0.25 && vWear.z < 0.35) ${TIMBER.replace('vWear.z', '0.5')} else if (vWear.z > 0.05 && vWear.z < 0.35) ${TIMBER}
  else if (vWear.z > 0.92 && vWear.z < 0.97) {   // Nährlösung im Glas: Man sieht hinein. Wo der Zylinder dick ist, schluckt sie das Licht, am Rand scheint das Meer durch. Die hellen Stellen sind Gasblasen
    vec3 n_ = normalize(vWorldNormal), ray_ = normalize(vWorld - cameraPosition); float c_ = clamp(-dot(ray_, n_), 0.0, 1.0), gas_ = smoothstep(0.35, 0.55, vColor.r), swirl_ = texture2D(tRock, vec2(vStick.x + vStick.z, vStick.y * 0.55) * 2.1 + vec2(0.0, -uTime * 0.012)).a, fine_ = texture2D(tRock, vec2(vStick.x - vStick.z, vStick.y * 0.7) * 6.7 + swirl_ + vec2(0.0, -uTime * 0.03)).a;
    // Der Blick knickt an der Wand ab und geht einmal quer durch das Glas: Dahinter stehen die Stangen, unten liegt der Sockel, oben scheint das Meer herein
    vec3 in_ = refract(ray_, n_, 0.75); float flat_2 = max(dot(in_.xz, in_.xz), 1e-3), long_ = max(-2.0 * dot(in_.xz, n_.xz) * 0.1130 / flat_2, 0.0), down_ = in_.y < -1e-3 ? max(vStick.y - 0.09, 0.0) / -in_.y : 1e3; if (abs(n_.y) > 0.6) long_ = 0.16; bool floor_ = down_ < long_; long_ = min(long_, down_);
    vec2 exit_ = n_.xz * 0.1130 + in_.xz * long_; float post_ = abs(mod(atan(exit_.y, exit_.x) - 0.1 + 0.5236, 1.0472) - 0.5236), bar_ = smoothstep(0.075, 0.055, post_), tall_ = clamp((vStick.y + in_.y * long_ - 0.09) / 0.30, 0.0, 1.0);
    vec3 beyond_ = waterColor(ray_) * 0.55 + vec3(0.24, 0.27, 0.22) * smoothstep(0.10, -0.30, ray_.y); beyond_ *= 0.55 + 0.6 * tall_; beyond_ = mix(beyond_, vec3(0.035, 0.030, 0.018), bar_ * 0.85); if (floor_) beyond_ = vec3(0.045, 0.042, 0.022) * (0.5 + 1.2 * fine_);
    float murk_ = (0.55 + 1.7 * swirl_ * swirl_) * (1.30 - 0.55 * smoothstep(0.06, 0.40, vStick.y)); vec3 gone_ = exp(-long_ * murk_ * vec3(9.5, 5.2, 14.0)), cloud_ = vec3(0.034, 0.044, 0.011) * (0.25 + 2.6 * swirl_ * fine_) * (0.40 + 0.90 * smoothstep(0.08, 0.42, vStick.y));
    vec3 through_ = (beyond_ * gone_ + cloud_ * (1.0 - gone_.g)) * uDim, back_ = reflect(ray_, n_); float rim_ = pow(1.0 - c_, 2.5);
    float film_ = smoothstep(0.50, 0.66, texture2D(tRock, vec2(atan(vStick.x, vStick.z) * 0.9, vStick.y * 1.3) * 1.9).a * 0.65 + fine_ * 0.45 + 0.22 * smoothstep(0.19, 0.09, vStick.y)) * (1.0 - gas_);   // Algenbelag innen am Glas, unten liegt Bodensatz
    through_ *= 1.0 - 0.88 * film_; diffuseColor.rgb = mix(mix(vec3(0.015, 0.030, 0.010), vec3(0.085, 0.092, 0.030) * (0.4 + 1.2 * fine_), film_), vec3(0.05), gas_); totalEmissiveRadiance = mix(through_, through_ * (0.55 + 0.75 * smoothstep(0.6, -0.8, n_.y)) + waterColor(back_) * (0.10 + 1.5 * rim_) * uDim + vec3(0.55) * smoothstep(0.90, 0.98, dot(back_, normalize(vec3(-0.3, 1.0, 0.35)))) * uDim, gas_); roughnessFactor = 0.12; metalnessFactor = 0.0; }
  else if (vWear.z > 0.9) { vec3 n_ = normalize(vWorldNormal), look_ = normalize(cameraPosition - vWorld); float facing = clamp(dot(n_, look_), 0.0, 1.0), pearl = smoothstep(0.18, 0.34, min(vColor.r, vColor.b)); vec3 sheen = 0.5 + 0.5 * cos(6.283 * (facing * 0.8 + vec3(0.05, 0.36, 0.68)));
    nw = normalize(mix(nw, n_, 0.8)); float skin_ = texture2D(tRock, vStick.xy * 9.0 + vStick.z * 5.0).a, deep_ = vWear.x; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.12, 0.98, 0.82) * (0.93 + 0.10 * sheen) * (0.62 + 0.42 * facing) * (0.86 + 0.28 * skin_) * (1.0 - 0.62 * deep_), pearl); totalEmissiveRadiance += pearl * vColor.rgb * vec3(0.060, 0.050, 0.038) * pow(facing, 3.0) * (1.0 - deep_) * uDim; { vec3 up_ = reflect(-look_, n_), sea_ = waterColor(up_); float glare_ = dot(up_, normalize(vec3(-0.35, 1.0, 0.30))), edge_ = pow(1.0 - facing, 3.0); totalEmissiveRadiance += pearl * (1.0 - 0.85 * deep_) * uDim * (mix(vec3(dot(sea_, vec3(0.33))), sea_, 0.45) * vec3(1.25, 1.0, 0.92) * (0.16 + 0.50 * edge_) + mix(vec3(0.5), sheen, 0.6) * vec3(0.15, 0.10, 0.12) * smoothstep(0.95, 0.35, facing) + vec3(0.95, 0.92, 0.86) * (0.20 * smoothstep(0.70, 0.98, glare_) + 0.95 * smoothstep(0.965, 0.998, glare_))); }   // Lüster wie in shell.js
    diffuseColor.rgb *= 1.0 - 0.28 * pearl; roughnessFactor = mix(0.34 + 0.25 * blot, 0.17 + 0.10 * skin_, pearl); nw = normalize(nw + pearl * vTurned * vec3(skin_ - 0.5, blot - 0.5, stain - 0.5) * 0.035); metalnessFactor = 0.0; }
  else if (vWear.z > 0.7) { roughnessFactor = 0.62 + 0.30 * blot; metalnessFactor = 0.0; diffuseColor.rgb *= 0.80 + 0.40 * blot; vec2 r = rockRelief(vStick * 2.6, nw, 0.16); high = r.x; }
  else if (vWear.z > 0.55) { float scratch = texture2D(tRock, vStick.xy * vec2(13.0, 1.7) + vStick.z * 5.0).a, tarnish = smoothstep(0.46, 0.68, stain * 0.5 + blot * 0.5); diffuseColor.rgb *= mix(vec3(1.0), vec3(0.55, 0.46, 0.38), tarnish) * (0.85 + 0.3 * scratch); roughnessFactor = 0.34 + 0.14 * scratch + 0.34 * tarnish; metalnessFactor = 0.94 - 0.35 * tarnish; high = scratch;
    if (vWear.z < 0.63) {   // Messing und Kupfer: erst stumpf und braun, in Ecken und wo Wasser steht grün, Eisen nur dunkler. Gold (0,65) bleibt blank
      vec3 q_ = vStick; float a_ = texture2D(tRock, q_.xz * 1.9 + q_.y * vec2(0.63, 0.41)).a, b_ = texture2D(tRock, q_.zy * 7.3 + q_.x * vec2(0.71, 1.13)).a, c_ = texture2D(tRock, q_.xy * 23.0 + q_.z * 9.0).a, run_ = texture2D(tRock, vec2((q_.x + q_.z) * 6.1 + 0.1 * b_, q_.y * 0.55)).a, warm_ = smoothstep(1.35, 2.2, vColor.r / max(vColor.b, 0.01));
      float wet_ = a_ * 0.42 + b_ * 0.28 + run_ * 0.30 + vWear.x * 0.42 - vWear.y * 0.20, dull_ = smoothstep(0.36, 0.52, wet_), green_ = smoothstep(0.555, 0.68, wet_ + (c_ - 0.5) * 0.16) * warm_;
      diffuseColor.rgb = mix(diffuseColor.rgb, vColor.rgb * mix(vec3(0.30, 0.32, 0.32), vec3(0.36, 0.27, 0.22), warm_) * (0.7 + 0.6 * c_), dull_ * 0.78); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.075, 0.150, 0.118), vec3(0.190, 0.300, 0.245), c_) * (0.75 + 0.5 * b_), green_ * 0.86);
      metalnessFactor = mix(metalnessFactor, 0.55, dull_ * 0.7) * (1.0 - 0.92 * green_); roughnessFactor = mix(mix(roughnessFactor, 0.62, dull_ * 0.8), 0.93, green_); nw = normalize(nw + vTurned * vec3(b_ - 0.5, c_ - 0.5, a_ - 0.5) * (0.16 + 0.30 * green_)); } }
  else if (vWear.z > 0.45) { roughnessFactor = 0.95; dress(SAND, 1.6, 0.35, 0.9, diffuseColor, nw, roughnessFactor, high); metalnessFactor = 0.0; }
  else if (vWear.z > 0.35) { roughnessFactor = 0.82; dress(ROCK, 2.3, 0.18, 1.25, diffuseColor, nw, roughnessFactor, high); metalnessFactor = 0.0; }`;

export class Traces {
  /** ground(x, z): Höhe des Bodens, material: das Stahl der Umgebung */
  constructor(ground) {
    const all = { steel: [], light: [], glass: [], beam: [] }, rnd = random(12);
    this.have = new Float32Array(SLOTS.length);
    this.goal = new Float32Array(SLOTS.length);
    this.known = false;
    this.count = {};
    this.roots = [];     // Platz jedes Behälters und Geräts, für den aufwirbelnden Sand
    this.run = 0;
    this.look = { uHave: { value: this.have }, uShift: { value: new T.Vector3() }, uRun: { value: 0 } };
    const stamp = (name, g, slot, order, drop, root, push, phase = 0) => all[name].push([bare(g), slot, order, drop, root, push, phase]);
    ITEMS.forEach((item, slot) => {
      const { p, light = [], glass = [], pieces, turn = 0 } = STORES[item](), [x, z] = spotOf(slot), y = ground(x, z) - 0.02, yaw = turn + (rnd() - 0.5) * 0.14, set = (g) => g.rotateY(yaw).translate(x, y, z), root = [x, y, z];
      this.count[item] = pieces.length;
      this.roots.push([[x, y, z, 1, 0]]);
      for (const g of [box(0.74, 0.045, 0.74, '#33414a', [0, 0.022, 0]), ...[-1, 1].flatMap((s) => [box(0.75, 0.048, 0.022, '#6d5a2c', [0, 0.024, s * 0.355]), box(0.022, 0.048, 0.75, '#6d5a2c', [s * 0.355, 0.024, 0]), ...[-1, 1].map((q) => can(0.020, 0.020, 0.02, steel, [s * 0.325, 0.050, q * 0.325], [0, 0, 0], 8))])]) stamp('steel', g.translate(x, y, z), slot, 0, 0, root, [1, 0]);   // jeder Behälter steht auf seiner Bodenplatte
      for (const [name, list] of [['steel', p], ['light', light], ['glass', glass]]) for (const g of list) stamp(name, set(g), slot, 0, 0, root, [1, 0]);
      pieces.forEach(([g, glow, shine, phase], i) => {
        set(g).computeBoundingBox();
        const c = g.boundingBox.getCenter(V(0, 0, 0)).toArray();
        stamp('steel', g, slot, 1 + i, 0.5, c, [1, 0], glow);
        if (shine) stamp('light', set(shine), slot, 1 + i, 0.5, c, [1, 0], phase);
      });
    });
    GEAR.forEach((name, i) => {
      const slot = ITEMS.length + i;
      this.roots.push(PARTS[name].map(([, x, z]) => [x, ground(x, z), z, ...pushOf(x, z)]));
      for (const [order, x, z, make] of PARTS[name]) {
        const { p, light = [], glass = [], beam = [], soft = [], phase = 0, turn = 0, root = 0 } = make(), y = ground(x, z) - 0.02, set = (g) => g.rotateY(turn).translate(x, y, z), foot = [x, y + root, z], push = pushOf(x, z);
        for (const [kind, list] of [['steel', p], ['light', light], ['glass', glass], ['beam', beam]]) for (const g of list) stamp(kind, set(g), slot, order, 0, foot, push, kind === 'light' ? phase : 0);
        for (const [g, glow] of soft) stamp('steel', set(g), slot, order, 0, foot, push, glow);
      }
    });
    const line = cable(ground), slot = SLOTS.indexOf('drive');
    for (const [g, push] of line.p) stamp('steel', g, slot, 0, 0, [-2.75, ground(-2.75, -4.4), -4.4], (z) => -push(z));
    for (const [g, push, phase] of line.light) stamp('light', g, slot, 0, 0, [-2.75, ground(-2.75, -4.4), -4.4], (z) => -push(z), 2 + phase);

    const look = LOOK(SLOTS.length), hull = seaMaterial(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.4 }), { ...look, uniforms: this.look, relief: true, silt: '(vWear.z > 0.55 || vPhase > 0.02 ? 0.0 : vWear.z > 0.05 ? 0.12 : 0.35)', skin: `if (abs(vPhase - 0.30) < 0.005) { vec3 core_ = vStick + vec3(0.0, 0.37, 0.0); ${QUARTZ.replaceAll('vStick', 'core_')} } ${GOODS} else { ${OLD(1.0, 0.8)} }`,   // 0,30: die Kristalle in ihrer Kiste
      caustics: '0.55', fragment: /* glsl */`
      #ifdef RICH
      if (abs(vPhase - 0.30) < 0.005) totalEmissiveRadiance += vColor.rgb * 0.04; else if (vWear.z > 0.05) totalEmissiveRadiance += vColor.rgb * max(vPhase, 0.0); else
      #endif
      { float rough = step(vPhase, -0.5); vec2 r = rockRelief(vWorld * mix(0.8, 2.3, rough), nw, mix(0.10, 0.75, rough));   // Knollen und Erz sind Stein, der Rest lackiertes Blech
        diffuseColor.rgb *= mix(0.62 + 0.6 * r.x, 0.35 + 1.25 * r.x, rough); totalEmissiveRadiance += vColor.rgb * max(vPhase, 0.0);
        float pale = smoothstep(0.30, 0.50, min(vColor.r, vColor.b));
        roughnessFactor = mix(mix(roughnessFactor, 0.80, max(pale, rough)), 0.16, step(0.02, vPhase)); metalnessFactor *= 1.0 - 0.85 * max(pale, rough); }` });
    const glow = (options, code) => {   // selbst leuchtende Teile: Lampen, Anzeigen, Lichtkegel
      const m = new T.MeshBasicMaterial({ vertexColors: true, ...options });
      m.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniforms, this.look);
        shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${look.vertexHead} varying float vSpan, vFace;`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${look.vertex}\nvSpan = length(position - aRoot); vFace = abs(dot(normal, normalize((inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz - transformed)));`);
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${look.fragmentHead} uniform float uTime, uRich; varying float vSpan, vFace;`).replace('#include <color_fragment>', `#include <color_fragment>\n${code}`);
      };
      m.customProgramCacheKey = () => code;
      return m;
    };
    // vPhase: 0 brennt ruhig, 0 bis 1 atmet, ab 2 läuft ein Licht das Kabel entlang (nur wenn ein Programm läuft), unter 0 blinkt es wie an einem Rechner
    const lamps = bulbs(glow({ color: new T.Color(1.25, 1.18, 1.05) }, /* glsl */`{ float b = 1.0;
      if (vPhase >= 2.0) b = 0.50 + 0.12 * sin(uTime * 1.3) + uRun * 1.9 * pow(fract((vPhase - 2.0) * 2.0 - uTime * 0.8), 5.0);
      else if (vPhase > 0.0) b = 0.80 + 0.32 * sin(uTime * 1.9 + vPhase * 9.0);
      else if (vPhase < -29.0) b = 0.25 + 1.1 * step(0.55, fract(uTime * 0.42 - vPhase * 0.21));
      else if (vPhase < 0.0) b = 0.35 + 0.85 * step(0.30, fract(sin(floor(uTime * 2.3 - vPhase * 0.37) * 7.1 + vPhase * 3.7) * 43.7));
      diffuseColor.rgb *= b; }`));
    const beams = glow({ transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }, 'if (uRich > 0.5) diffuseColor.rgb *= 0.30 * pow(clamp(vFace, 0.0, 1.0), 3.4) / (1.0 + vSpan * vSpan * 2.2) * smoothstep(2.7, 1.6, vSpan); else diffuseColor.rgb *= 0.16 * pow(clamp(1.0 - vSpan / 2.7, 0.0, 1.0), 1.6) * smoothstep(0.02, 0.85, vFace);');
    const glass = seaMaterial(new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.03, metalness: 0.1, transparent: true, opacity: 0.16, envMapIntensity: 4, depthWrite: false }), { ...look, uniforms: this.look, caustics: '0.0',
      fragment: '{ float edge = pow(max(1.0 - abs(dot(normalize(vViewPosition), normalize(vNormal))), 0.0), 2.0); diffuseColor.rgb *= vec3(0.62, 0.90, 0.93); diffuseColor.a = 0.06 + 0.40 * edge;\n#ifdef RICH\nfloat cut = smoothstep(0.3, 0.9, vWear.z), smear = smoothstep(0.50, 0.75, stain * 0.5 + blot * 0.5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.52, 0.44), cut); diffuseColor.a = mix(diffuseColor.a + 0.05 + 0.10 * smear, 0.88, cut); roughnessFactor += 0.25 * smear;\n#endif\n }' });
    this.group = new T.Group();
    this.group.add(...[['steel', hull], ['light', lamps], ['glass', glass], ['beam', beams]].map(([name, material], i) => { const mesh = new T.Mesh(join(all[name]), material); mesh.frustumCulled = false; mesh.receiveShadow = i === 0; mesh.renderOrder = [0, 0, 3, 4][i]; return mesh; }));
  }

  /** levels: gekaufte Stufen, total: insgesamt gesammelt. Beim ersten Mal steht gleich alles da, danach wächst das Neue. */
  set({ levels, total }) {
    ITEMS.forEach((item, i) => {
      const [first, full] = FULL[item], got = total[item] ?? 0, n = this.count[item];
      this.goal[i] = got < first ? (got > 0 ? 1 : 0) : 1 + Math.max(1, Math.min(n, Math.floor(1 + (n - 1) * Math.log(got / first) / Math.log(full / first))));
    });
    GEAR.forEach((name, i) => { this.goal[ITEMS.length + i] = levels[name] ?? 0; });
    if (this.known) return;
    this.known = true;
    this.have.set(this.goal);
  }

  /** half: halbe Feldbreite in den Maßen der Umgebung, puff(x, y, z): lässt Sand aufwirbeln */
  update(dt, half, scale, running, reduced, puff) {
    const [back, side_, corner] = shifts(half, scale);
    this.look.uShift.value.set(back, side_, corner);
    this.run += (Number(running) - this.run) * (1 - Math.exp(-dt * 3));
    this.look.uRun.value = reduced ? 0 : this.run;
    for (let i = 0; i < SLOTS.length; i++) {
      const now = this.have[i], goal = this.goal[i];
      if (now === goal) continue;
      const next = reduced || goal < now ? goal : Math.min(goal, now + dt * (i < ITEMS.length ? (now < 1 ? 0.9 : Math.max(3, (goal - now) * 1.5)) : 0.9));
      if (!reduced) (i < ITEMS.length ? [0] : PARTS[GEAR[i - ITEMS.length]].map(([order]) => order)).forEach((order, k) => { if (now <= order && next > order) { const [x, y, z, a, b] = this.roots[i][k]; puff(x + a * (Math.abs(a) > 1.5 ? corner / 2 : side_), y, z + b * (Math.abs(a) > 1.5 ? corner / 2 : back)); } });
      this.have[i] = next;
    }
  }
}
