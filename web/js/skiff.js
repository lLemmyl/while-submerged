// Das eigene Boot, mit dem alles anfing: ein kleines Forschungsboot für eine Person. Bug bei +x, die Mitte des Rumpfs liegt auf Höhe UP.
// Es kommt dreimal vor und muss jedes Mal dasselbe sein: im Film (prologue.js), im Sand neben dem Feld und später als halbe Hülle (wreckage).
import * as T from '../vendor/three.js';
import { ball, box, brass, can, cream, dark, flat, orange, red, ring, steel, V, wood } from './forms.js';
import { cylinder, part, random, soften, strut, toys } from './models.js';
import { tube, wing } from './nature.js';
import { GEAR, seaMaterial } from './shaders.js';

export const LEAN = [0.17, -0.10];   // so liegt es im Sand
export const PROPS = [-1, 1].map((s) => [-1.015, 0.74, s * 0.575]);
const UP = 0.72, TANK = [0.50, 0.545], shell = '#cfd0c2', petrol = '#1f6472', coal = '#1c262c', bare = '#7d8a8f', across = [0, 0, Math.PI / 2], TAU = Math.PI * 2;
const around = (n, make, from = 0) => Array.from({ length: n }, (_, i) => make(from + i / n * TAU, i));

/** Merkt sich an jeder Ecke, wo am Boot sie sitzt. Danach malt der Shader Platten, Nieten und Kratzer. kind: 1 Rumpf, 2 Tank, 0 alles andere */
function skin(g, kind = 0) {
  const p = g.attributes.position, at = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { at[i * 3] = p.getX(i) + kind * 10; at[i * 3 + 1] = p.getY(i); at[i * 3 + 2] = p.getZ(i); }
  g.setAttribute('aPart', new T.BufferAttribute(at, 3));
  return g;
}
/** Drehteil längs: points = [[Radius, x], ...] */
const turned = (points, color, at = [0, UP, 0], sides = 64, from = 0, arc = TAU) => part(new T.LatheGeometry(points.map(([r, x]) => new T.Vector2(r, x)), sides, from, arc), color, { at, turn: [0, 0, -Math.PI / 2] });

/** Ein Propellerflügel: innen steil angestellt, außen flach, die Spitze läuft nach hinten */
function blade() {
  return wing(12, 12, (t) => { const r = 0.036 + 0.128 * t, chord = (0.052 + 0.062 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.10))) * (1 - 0.35 * t ** 6), sweep = -0.034 * t * t, thick = 0.0085 * (1 - t) + 0.0028; return [r, chord / 2 + sweep, -chord / 2 + sweep, thick, thick]; });
}
/** Der ganze Propeller, dreht sich um x. Seine Mitte ist der Nullpunkt */
export function propeller(hand = 1) {
  const g = [turned([[0, -0.060], [0.016, -0.055], [0.030, -0.034], [0.038, 0], [0.038, 0.040], [0, 0.040]], '#8d6a31', [0, 0, 0], 22)], c = new T.Color('#b98a3d');
  for (let k = 0; k < 4; k++) {
    const b = blade(), p = b.attributes.position, col = b.attributes.color;
    for (let i = 0; i < p.count; i++) {   // jeder Schnitt wird um seine eigene Steigung verdreht
      const r = p.getX(i), a = hand * (Math.PI / 2 - Math.atan2(0.062, r)), y = p.getY(i), z = p.getZ(i), q = Math.min(1, (r - 0.036) / 0.128);
      p.setXYZ(i, z * Math.cos(a) - y * Math.sin(a), r, z * Math.sin(a) + y * Math.cos(a));
      const tone = 0.72 + 0.42 * q; col.setXYZ(i, c.r * tone, c.g * tone, c.b * tone);
    }
    soften(b);
    g.push(b.applyMatrix4(new T.Matrix4().makeRotationX(k * Math.PI / 2)));
  }
  for (const x of g) x.deleteAttribute('uv');
  return g;
}

/** Schutzdüse: innen bauchig wie ein Flügel, außen lackiert, vorn und hinten blanke Lippen */
const nozzle = (at) => [skin(turned([[0.176, -0.088], [0.186, -0.086], [0.197, -0.060], [0.211, -0.010], [0.217, 0.040], [0.213, 0.068], [0.203, 0.080]], orange, at, 48)),
  skin(turned([[0.203, 0.080], [0.192, 0.077], [0.183, 0.050], [0.179, 0.010], [0.177, -0.040], [0.176, -0.088]], '#3b4549', at, 48))];

/** Ein Rundinstrument am Pult: helles Blatt, Strichkranz, roter Bereich, Zeiger, Messingrand und Schraubenkranz */
function gauge(cab, [x, y, z], seed) {
  const lift = (h) => [x - Math.sin(1.07) * h, y + Math.cos(1.07) * h, z], frame = new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, 0, 1.07)), V(1, 1, 1)), on = (g) => cab(g.applyMatrix4(frame)), a0 = 2.2 + seed * 9;
  cab(part(cylinder(0.0275, 0.0275, 0.0012, 40), '#e6dec6', { at: lift(0.0068), turn: [0, 0, 1.07] })); on(ring(0.0290, 0.0030, brass, [0, 0.0085, 0], flat)); on(ring(0.0325, 0.0016, '#2a2f30', [0, 0.0050, 0], flat));
  for (let i = 0; i <= 20; i++) { const a = 0.75 + i / 20 * 4.78, long = i % 5 ? 0.0028 : 0.0055, r = 0.0245 - long / 2, red_ = i > 16; on(box(long, 0.0006, i % 5 ? 0.0005 : 0.0010, red_ ? '#b3271c' : '#1d2122', [Math.cos(a) * r, 0.0076, -Math.sin(a) * r], [0, a, 0], 0.0001)); }
  on(box(0.0230, 0.0007, 0.0013, '#b3271c', [Math.cos(a0) * 0.0075, 0.0089, -Math.sin(a0) * 0.0075], [0, a0, 0], 0.0002)); on(can(0.0026, 0.0030, 0.0022, '#1d2122', [0, 0.0088, 0], [0, 0, 0], 16)); on(box(0.0100, 0.0005, 0.0036, '#54595a', [-0.0085, 0.0076, 0], [0, Math.PI / 2, 0], 0.0001));
  for (let i = 0; i < 6; i++) on(can(0.0016, 0.0016, 0.0020, '#8d9698', [Math.cos(i * 1.047) * 0.0350, 0.0045, Math.sin(i * 1.047) * 0.0350], [0, 0, 0], 8));
}

/** Was in der Kabine auf „Tiefsee“ dazukommt: Spanten, Nieten, Kabel mit Schellen, Nähte am Sitz, ein Ventilator, Zettel und eine Thermoskanne */
function details(cab, soft) {
  const rnd = random(7), at = (x, y, z) => [x, UP + y, z], wall = [[0.445, 0.374], [0.34, 0.350], [0.22, 0.328], [0.10, 0.308]], deep = (r) => { for (let i = 1; i < wall.length; i++) if (r >= wall[i][0]) { const [a, x] = wall[i - 1], [b, y] = wall[i]; return y + (x - y) * Math.min(1, (r - b) / (a - b)); } return 0.306; };
  const cord = (points, r, color, n = 26) => cab(tube(points.map((q) => V(...at(...q))), r, r, color, color, 8, n));
  // Rückwand: Spanten vom Rand zur Mitte, zwei Reihen Nieten, dazwischen aufgesetzte Bleche
  for (let i = 0; i < 12; i++) { const a = 0.26 + i * TAU / 12, line = [0.438, 0.36, 0.28, 0.19, 0.12].map((r) => [deep(r) + 0.004, Math.cos(a) * r, Math.sin(a) * r]); cord(line, 0.0075, '#5b615b', 14); for (const r of [0.42, 0.385, 0.35, 0.315, 0.28, 0.245, 0.21]) for (const q of [-1, 1]) cab(can(0.0032, 0.0040, 0.004, '#747a73', at(deep(r) + 0.002, Math.cos(a) * r - Math.sin(a) * q * 0.013, Math.sin(a) * r + Math.cos(a) * q * 0.013), across, 8)); }
  for (const r of [0.300, 0.405]) cab(ring(r, 0.0055, '#5b615b', at(deep(r) + 0.003, 0, 0), [0, Math.PI / 2, 0]));
  cab(...[0.52, 1.57, 2.62, 3.67, 4.71, 5.76].map((a) => can(0.010, 0.012, 0.010, brass, at(0.402, Math.cos(a) * 0.437, Math.sin(a) * 0.437), across, 6)));
  // Kabelbaum vom Sicherungskasten zur Lampe und zum Pult, alle Handbreit eine Schelle
  ['#1b2023', '#8c2f22', '#c9a227', '#2c5a68', '#1b2023'].forEach((color, i) => { const o = (i - 2) * 0.0062; cord([[0.376, 0.082, 0.150 + o], [0.380, 0.145, 0.166 + o], [0.374, 0.190, 0.182 + o * 0.6], [0.372, 0.270, 0.120 + o * 0.5], [0.382, 0.335, 0.030 + o * 0.4], [0.405, 0.352, 0.006 + o * 0.3]], 0.0027, color, 30); cord([[0.378, -0.018, 0.140 + o], [0.392, -0.10, 0.138 + o], [0.400, -0.215, 0.150 + o * 0.6], [0.440, -0.300, 0.150 + o * 0.4], [0.560, -0.318, 0.120 + o * 0.4], [0.668, -0.292, 0.080 + o]], 0.0027, color, 34); });
  for (const [x, y, z, t] of [[0.379, 0.135, 0.163, 0], [0.373, 0.232, 0.150, 0.8], [0.376, 0.302, 0.076, 0.9], [0.396, -0.120, 0.139, 0]]) cab(box(0.010, 0.010, 0.044, '#3a4246', at(x + 0.004, y, z), [t, 0, 0], 0.003));
  // Luftflasche: zwei Spannbänder, Ventil, Schlauch; Lampe mit Drahtkorb und Wendelkabel
  for (const y of [-0.115, 0.045]) cab(can(0.0425, 0.0425, 0.016, '#30383a', at(0.40, y, 0.245), [0, 0, 0], 26), box(0.020, 0.022, 0.014, brass, at(0.440, y, 0.262), [0, 0, 0], 0.003));
  cab(can(0.011, 0.011, 0.034, brass, at(0.420, 0.140, 0.245), across, 10)); cord([[0.436, 0.140, 0.245], [0.470, 0.135, 0.240], [0.480, 0.060, 0.225], [0.462, -0.060, 0.190], [0.440, -0.150, 0.150]], 0.0058, '#14181a', 30);
  for (let i = 0; i < 6; i++) { const a = i * TAU / 6; cord([[0.42 + Math.cos(a) * 0.024, 0.342, Math.sin(a) * 0.024], [0.42 + Math.cos(a) * 0.034, 0.322, Math.sin(a) * 0.034], [0.42 + Math.cos(a) * 0.026, 0.296, Math.sin(a) * 0.026], [0.42, 0.288, 0]], 0.0016, bare, 12); } cab(ring(0.0345, 0.0018, bare, at(0.42, 0.322, 0), flat));
  // Sitz: Keder an den Kanten, Nähte, Knöpfe, zwei Stangen für die Kopfstütze, Gurtschlösser
  for (const [y, h] of [[-0.115, 0.105], [-0.010, 0.095], [0.085, 0.085]]) { const x = 0.4405 - y * 0.18; for (const q of [-1, 1]) soft(tube([V(...at(x - 0.004, y + q * h * 0.44, -0.122)), V(...at(x + 0.001, y + q * h * 0.44, 0)), V(...at(x - 0.004, y + q * h * 0.44, 0.122))], 0.0032, 0.0032, '#4a2115', '#4a2115', 7, 20)); for (const z of [-0.075, 0, 0.075]) soft(ball(0.0062, '#3b1a10', at(x + 0.0005, y, z), [0.5, 1, 1])); }
  for (const z of [-0.040, 0.040]) cab(strut(at(0.384, 0.115, z), at(0.374, 0.165, z), 0.0062, bare, 10)); for (const s of [-1, 1]) cab(box(0.012, 0.030, 0.034, bare, at(0.452, -0.105, s * 0.075), [0, 0, 0.18], 0.004), box(0.006, 0.012, 0.016, red, at(0.460, -0.105, s * 0.075), [0, 0, 0.18], 0.002));
  // Armlehnen mit Polster, Hebel mit Gummibalg und Schaltkabel
  for (const s of [-1, 1]) { soft(box(0.150, 0.014, 0.034, '#3a2018', at(0.515, -0.1285, s * 0.175), [0, 0, 0.06], 0.006)); for (let i = 0; i < 5; i++) cab(ring(0.026 - i * 0.0034, 0.0046, '#1a1f21', at(0.6195 - i * 0.0011, -0.222 + i * 0.0085, s * 0.19), flat)); cord([[0.62, -0.250, s * 0.19], [0.60, -0.290, s * 0.180], [0.66, -0.300, s * 0.130]], 0.0050, '#14181a', 16); cab(ring(0.0135, 0.0035, bare, at(0.602, -0.093, s * 0.19), flat)); }
  // Pult von vorn: verschraubte Klappe mit Lüftungsschlitzen, Typenschild, zwei dicke Stecker
  const c = Math.cos(0.5), sn = Math.sin(0.5), desk = (x, y, z) => at(0.700 + c * x + sn * y, -0.225 - sn * x + c * y, z), tilt = [0, 0, -0.5];
  cab(box(0.005, 0.088, 0.286, '#46534d', desk(0.0565, 0.002, 0), tilt, 0.002)); for (const y of [-0.036, 0.040]) for (const z of [-0.134, -0.045, 0.045, 0.134]) cab(can(0.0048, 0.0048, 0.004, bare, desk(0.0600, y, z), [0, 0, Math.PI / 2 - 0.5], 10));
  for (let i = 0; i < 7; i++) for (const z of [-0.088, 0.088]) cab(box(0.003, 0.0040, 0.060, '#0d1112', desk(0.0588, -0.024 + i * 0.0085, z), tilt, 0.001)); cab(box(0.002, 0.026, 0.056, '#b9ae90', desk(0.0596, 0.010, 0), tilt, 0.001)); for (let i = 0; i < 3; i++) cab(box(0.001, 0.0022, 0.040 - i * 0.008, '#2a2a26', desk(0.0610, 0.017 - i * 0.007, -0.002 * i), tilt, 0.0004));
  for (const z of [-0.075, 0.020]) { cab(can(0.013, 0.015, 0.022, bare, desk(0.030, -0.068, z), [0, 0, -0.5], 6)); const q = desk(0.030, -0.080, z); cord([[q[0], q[1] - UP, z], [q[0] - 0.012, q[1] - UP - 0.022, z], [q[0] - 0.070, q[1] - UP - 0.030, z * 0.7]], 0.0070, '#14181a', 14); }
  cord([[0.722, -0.158, -0.150], [0.742, -0.150, -0.150], [0.742, -0.150, 0.150], [0.722, -0.158, 0.150]], 0.0052, brass, 26);   // Haltestange über dem Pult
  // Kleiner Ventilator gegen das Beschlagen, Zettel, Thermoskanne, Kopfhörer am Haken
  const [fx, fy, fz] = [0.470, 0.285, -0.200]; cab(...[0.036, 0.024, 0.012].map((r) => ring(r, 0.0016, bare, at(fx + 0.012, fy, fz), [0, Math.PI / 2, 0])), ring(0.037, 0.0034, '#33403f', at(fx, fy, fz), [0, Math.PI / 2, 0]), can(0.014, 0.018, 0.034, '#33403f', at(fx - 0.020, fy, fz), across, 16)); for (let i = 0; i < 3; i++) { const a = i * TAU / 3; cab(box(0.004, 0.028, 0.017, '#c8b46a', at(fx + 0.003, fy + Math.cos(a) * 0.018, fz + Math.sin(a) * 0.018), [a, 0.5, 0], 0.002)); } cord([[fx - 0.03, fy, fz], [0.415, 0.320, -0.215], [0.392, 0.345, -0.205]], 0.0060, '#33403f', 12);
  for (const [y, z, h, w, a, color] of [[0.205, -0.075, 0.052, 0.038, 0.06, '#d8d0b4'], [0.196, -0.122, 0.040, 0.046, -0.09, '#cbbf98'], [0.140, -0.115, 0.034, 0.030, 0.12, '#b8c4bd']]) { cab(box(0.0012, h, w, color, at(deep(Math.hypot(y, z)) + 0.0115, y, z), [a, 0, 0], 0.0004)); for (let i = 0; i < 4; i++) cab(box(0.0008, 0.0011, w * (0.45 + 0.35 * rnd()), '#3b4044', at(deep(Math.hypot(y, z)) + 0.0126, y + h * (0.30 - i * 0.17), z), [a, 0, 0], 0.0002)); }
  cab(can(0.0165, 0.0165, 0.066, '#3f5b48', at(0.373, 0.246, 0.166), [0, 0, 0], 20), can(0.0140, 0.0165, 0.018, '#a9b0ad', at(0.373, 0.288, 0.166), [0, 0, 0], 20), ring(0.0168, 0.0016, bare, at(0.373, 0.225, 0.166), flat)); cab(box(0.004, 0.012, 0.200, '#5d4129', at(0.394, 0.224, 0.10), [0, 0, 0], 0.001));
  cab(ring(0.034, 0.0036, '#1a1f21', at(0.392, 0.180, -0.205), [0, Math.PI / 2, 0], Math.PI)); for (const s of [-1, 1]) cab(can(0.0150, 0.0150, 0.014, '#1a1f21', at(0.392, 0.178, -0.205 + s * 0.034), flat, 18)); cab(can(0.004, 0.004, 0.030, brass, at(0.384, 0.216, -0.205), across, 8));
}

/** lean: im Sand liegend und ohne Strom, sonst fahrbereit mit jemandem am Steuer. Die Propeller fehlen dann, denn sie drehen sich einzeln */
export function skiff(lean = true, manned = false) {   // manned: Den Menschen am Steuer bringt meridian.js mit
  const hide = [], p = [], cabin = [], light = [], dome = [], coat = (g, kind = 0) => hide.push(skin(g, kind));
  const bolt = (x, y, z, r, turn = across, color = steel) => p.push(can(r, r, r * 1.1, color, [x, y, z], turn, 6));
  const pipe = (points, r, color, n = 18) => p.push(tube(points.map((q) => V(...q)), r, r, color, color, 9, n));

  // ---------------------------------------------------------------- Rumpf: Schüsse, die leicht übereinander liegen, mit Schweißraupen
  const line = [[0.10, -1.170], [0.17, -1.125], [0.24, -1.062], [0.305, -0.960], [0.37, -0.822], [0.415, -0.660], [0.448, -0.480], [0.466, -0.300], [0.4745, -0.100], [0.475, 0.120], [0.475, 0.330]];
  const radius = (x) => { let i = 1; while (i < line.length - 1 && line[i][1] < x) i++; const [r0, x0] = line[i - 1], [r1, x1] = line[i]; return r0 + (r1 - r0) * Math.min(1, Math.max(0, (x - x0) / (x1 - x0))); };
  const course = (a, b, out, color) => { const n = Math.max(3, Math.round((b - a) / 0.045)); coat(turned([[radius(a) + out - 0.006, a], ...Array.from({ length: n + 1 }, (_, i) => { const x = a + (b - a) * i / n; return [radius(x) + out, x]; }), [radius(b) + out - 0.006, b]], color), 1); };
  course(-1.125, -0.822, 0.002, shell); course(-0.830, -0.480, 0.005, shell); course(-0.488, -0.300, 0.002, shell); course(-0.302, -0.100, 0.007, petrol); course(-0.102, 0.336, 0.002, shell);
  coat(turned([[0, -1.196], [0.05, -1.192], [0.085, -1.170], [0.105, -1.140], [0.165, -1.122]], coal), 0);   // Heckkappe mit Opferanode
  p.push(can(0.026, 0.030, 0.05, '#a9adab', [-1.215, UP, 0], across, 14));
  // Ring der Kuppel: Flansch, Gummi, 24 Schrauben, vier Spannhaken
  coat(turned([[0.470, 0.318], [0.508, 0.330], [0.512, 0.352], [0.512, 0.386], [0.503, 0.396], [0.476, 0.398]], coal)); p.push(turned([[0.482, 0.396], [0.489, 0.404], [0.486, 0.418], [0.474, 0.424], [0.462, 0.420]], '#101416'));
  p.push(turned([[0.478, 0.420], [0.485, 0.424], [0.485, 0.436], [0.474, 0.442], [0.458, 0.440]], bare));
  p.push(...around(24, (a) => can(0.0105, 0.0105, 0.014, brass, [0.402, UP + Math.cos(a) * 0.494, Math.sin(a) * 0.494], across, 6), 0.13));
  for (const a of [0.80, 2.34, 3.94, 5.48]) p.push(strut([0.36, UP + Math.cos(a) * 0.515, Math.sin(a) * 0.515], [0.44, UP + Math.cos(a) * 0.505, Math.sin(a) * 0.505], 0.013, steel, 7), can(0.018, 0.018, 0.03, brass, [0.355, UP + Math.cos(a) * 0.516, Math.sin(a) * 0.516], across, 10));
  // Kleine Klappen im Rumpf, jede mit Scharnier und Verschluss: hinten beidseits die Batterien, oben hinten der Ballast
  for (const [x, a, w, h] of [[-0.62, 0.92, 0.17, 0.15], [-0.62, -0.92, 0.17, 0.15]]) {
    const r = radius(x) + 0.008, at = [x, UP + Math.cos(a) * r, Math.sin(a) * r], turn = new T.Matrix4().makeRotationX(a), g = [box(w, 0.012, h, shell, [0, 0, 0], [0, 0, 0], 0.005), ...[-1, 1].map((q) => can(0.008, 0.008, 0.05, steel, [q * w * 0.30, 0.004, -h / 2 - 0.004], across, 8)), can(0.014, 0.014, 0.012, bare, [0, 0.010, h * 0.36], [0, 0, 0], 14)];
    g.forEach((q, i) => { q.applyMatrix4(turn).translate(...at).applyMatrix4(new T.Matrix4()); if (i) p.push(q); else coat(q); });
  }

  // ---------------------------------------------------------------- Kuppel aus dickem Acryl: außen, innen und die Kante dazwischen
  const bubble = (r, inside) => { const g = new T.SphereGeometry(r, 56, 26, 0, TAU, 0, 1.745); if (inside) g.index.array.reverse(); if (inside) for (let i = 0, n = g.attributes.normal; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); return part(g, '#ffffff', { at: [0.505, UP, 0], turn: [0, 0, -Math.PI / 2] }); };
  dome.push(bubble(0.462), bubble(0.440, true));

  // ---------------------------------------------------------------- Innen
  const more = manned || toys.mark, pads = [], cab = (...g) => cabin.push(...g), soft = (...g) => (manned ? pads : cabin).push(...g), wire = (points, r, color) => cab(tube(points.map(([x, y, z]) => V(x, UP + y, z)), r, r, color, color, 7, 20));
  cab(turned([[0.452, 0.415], [0.448, 0.375], [0.34, 0.350], [0.22, 0.328], [0.10, 0.308], [0, 0.303]], '#4d534e', undefined, 44));
  cab(turned([[0.455, 0.418], [0.430, 0.416], [0.430, 0.398], [0.452, 0.392]], '#6d7269', undefined, 44));   // Spant, an dem die Kuppel sitzt
  for (const y of [-0.16, 0.13]) cab(box(0.022, 0.028, 0.70 - Math.abs(y) * 0.5, '#6d7269', [0.352, UP + y, 0], [0, 0, 0], 0.006));
  for (const [z, color] of [[-0.255, '#a8552a'], [-0.215, '#8f9a98'], [0.275, '#a8552a']]) wire([[0.375, -0.30, z], [0.375, 0, z], [0.372, 0.24, z * 0.86], [0.36, 0.33, z * 0.5]], 0.011, color);
  wire([[0.40, -0.28, -0.30], [0.47, -0.30, -0.27], [0.62, -0.31, -0.21], [0.70, -0.30, -0.14]], 0.008, '#22282a'); wire([[0.40, -0.26, 0.31], [0.48, -0.30, 0.27], [0.62, -0.32, 0.20], [0.70, -0.30, 0.10]], 0.008, '#7a3322');
  // Rückwand: Druckmesser, Sicherungskasten, Luftflasche, ein Fach mit dem Logbuch
  for (const [y, z, r] of [[0.055, -0.235, 0.052], [-0.060, -0.250, 0.034]]) cab(can(r, r, 0.022, '#b08a3c', [0.368, UP + y, z], across, 26)), cab(can(r * 0.82, r * 0.82, 0.024, '#e9e2cc', [0.370, UP + y, z], across, 26)), cab(strut([0.384, UP + y, z], [0.384, UP + y + r * 0.55, z + r * 0.4], 0.0035, red, 5));
  cab(box(0.035, 0.10, 0.085, '#59625d', [0.372, UP + 0.03, 0.155], [0, 0, 0], 0.006)); for (let i = 0; i < 6; i++) cab(box(0.012, 0.016, 0.010, i === 2 ? red : '#d9d3bd', [0.392, UP + 0.052 - (i % 2) * 0.042, 0.130 + (i >> 1) * 0.025], [0, 0, 0.3], 0.002));
  cab(can(0.040, 0.040, 0.25, '#c8871f', [0.40, UP - 0.03, 0.245], [0, 0, 0], 18)); cab(ball(0.040, '#c8871f', [0.40, UP + 0.095, 0.245])); cab(can(0.014, 0.014, 0.05, brass, [0.40, UP + 0.145, 0.245], [0, 0, 0], 8)); cab(ring(0.018, 0.005, red, [0.40, UP + 0.172, 0.245], flat));
  cab(box(0.05, 0.016, 0.20, wood, [0.372, UP + 0.205, 0.10], [0, 0, 0], 0.004)); cab(box(0.036, 0.085, 0.026, '#7a2f22', [0.378, UP + 0.256, 0.055], [0, 0, 0], 0.004)); cab(box(0.036, 0.075, 0.022, '#2c5a68', [0.378, UP + 0.251, 0.084], [0, 0, 0], 0.004)); cab(box(0.036, 0.08, 0.028, '#c9b98c', [0.378, UP + 0.252, 0.118], [0.16, 0, 0], 0.004));
  // Sitz mit Nähten, Kopfstütze und Gurten, davor das Pult
  if (more) details(cab, soft);
  for (const [y, h] of [[-0.115, 0.105], [-0.010, 0.095], [0.085, 0.085]]) soft(box(0.075, h, 0.27, '#7a3b26', [0.400 - y * 0.18, UP + y, 0], [0, 0, 0.18], 0.028));
  soft(box(0.055, 0.075, 0.15, '#6b321f', [0.372, UP + 0.180, 0], [0, 0, 0.18], 0.024)); for (const x of [0.445, 0.535]) soft(box(0.095, 0.075, 0.28, '#7a3b26', [x, UP - 0.20 + (x - 0.49) * 0.1, 0], [0, 0, 0.05], 0.028));
  for (const s of [-1, 1]) cab(box(0.010, 0.27, 0.026, '#c9b98c', [0.446, UP - 0.02, s * 0.075], [0, 0, 0.18], 0.003)), cab(box(0.30, 0.022, 0.030, '#59625d', [0.52, UP - 0.145, s * 0.175], [0, 0, 0.06], 0.008)), cab(strut([0.42, UP - 0.30, s * 0.12], [0.44, UP - 0.22, s * 0.12], 0.014, steel, 8));
  // Das Pult bleibt ganz unter der Kuppel (innen 0,44 um x = 0,505) und steht auf zwei Streben
  cab(box(0.11, 0.12, 0.34, '#39443f', [0.700, UP - 0.225, 0], [0, 0, -0.5], 0.018)); cab(box(0.018, 0.108, 0.31, '#20282a', [0.652, UP - 0.199, 0], [0, 0, -0.5], 0.006)); for (const z of [-0.09, 0.09]) cab(strut([0.690, UP - 0.275, z], [0.430, UP - 0.315, z], 0.012, steel, 8));
  for (const z of [-0.10, 0, 0.10]) { cab(part(cylinder(0.032, 0.032, 0.012, 24), '#a88a4a', { at: [0.661, UP - 0.172, z], turn: [0, 0, 1.07] })); if (manned) { gauge(cab, [0.661, UP - 0.172, z], z); continue; } light.push(part(cylinder(0.025, 0.025, 0.014, 20), '#ffd59a', { at: [0.6605, UP - 0.171, z], turn: [0, 0, 1.07] })); }
  for (let i = 0; i < 7; i++) cab(can(0.008, 0.008, 0.016, [red, cream, cream, '#7fae6a', cream, orange, cream][i], [0.630, UP - 0.228, -0.12 + i * 0.04], [0, 0, 1.07], 10));
  for (const z of [-0.19, 0.19]) cab(strut([0.62, UP - 0.25, z], [0.60, UP - 0.08, z], 0.011, steel, 8)), cab(ball(0.024, red, [0.60, UP - 0.07, z])), cab(can(0.026, 0.032, 0.030, '#14191b', [0.62, UP - 0.24, z], [0, 0, 0], 14));
  light.push(part(new T.SphereGeometry(0.026, 12, 8), '#ffe7bd', { at: [0.42, UP + 0.325, 0] })); cab(can(0.034, 0.040, 0.022, '#59625d', [0.41, UP + 0.350, 0], [0, 0, 0], 16));
  if (!lean && !manned) {   // Solange das Boot fährt, sitzt man am Steuer: im Taucheranzug mit Haube, beide Hände an den Hebeln
    const suit = '#c9622a', hood = '#22424c', limb = (points, r, color) => cab(tube(points.map(([x, y, z]) => V(x, UP + y, z)), r, r * 0.86, color, color, 10, 18));
    cab(part(new T.CapsuleGeometry(0.078, 0.15, 8, 20), suit, { at: [0.485, UP - 0.045, 0], turn: [0, 0, 0.10], scale: [0.86, 1, 1.22] })); cab(ring(0.052, 0.017, hood, [0.474, UP + 0.085, 0], [Math.PI / 2, 0.1, 0]));
    cab(part(new T.SphereGeometry(0.066, 26, 20), hood, { at: [0.478, UP + 0.150, 0], scale: [1, 1.12, 0.96] })); cab(part(new T.SphereGeometry(0.056, 24, 18), '#b98463', { at: [0.497, UP + 0.144, 0], scale: [0.92, 1.05, 0.80] }));
    cab(box(0.020, 0.030, 0.082, coal, [0.545, UP + 0.160, 0], [0, 0, 0], 0.012)); cab(box(0.012, 0.019, 0.068, '#8fd0dc', [0.552, UP + 0.160, 0], [0, 0, 0], 0.006)); cab(box(0.012, 0.022, 0.158, cream, [0.548, UP - 0.055, 0], [0, 0, 0.1], 0.004));
    for (const s of [-1, 1]) {
      limb([[0.478, 0.045, s * 0.088], [0.505, -0.035, s * 0.158], [0.560, -0.075, s * 0.185], [0.598, -0.062, s * 0.190]], 0.027, suit); cab(ball(0.027, hood, [0.600, UP - 0.060, s * 0.190]));
      limb([[0.480, -0.135, s * 0.055], [0.590, -0.130, s * 0.075], [0.612, -0.185, s * 0.075], [0.600, -0.285, s * 0.070]], 0.038, suit);
    }
  }

  // ---------------------------------------------------------------- Links und rechts: Tank, Kufe, Antrieb, Lampe, Griffe
  for (const s of [-1, 1]) {
    const [ty, tz] = [TANK[0], s * TANK[1]];
    coat(part(new T.CapsuleGeometry(0.165, 1.16, 12, 36, 10), petrol, { at: [-0.12, ty, tz], turn: across }), 2);
    for (const x of [-0.52, 0.30]) {   // Sattel am Rumpf, Spannband mit Schloss
      p.push(ring(0.1695, 0.0075, bare, [x - 0.018, ty, tz], [0, Math.PI / 2, 0]), ring(0.1695, 0.0075, bare, [x + 0.018, ty, tz], [0, Math.PI / 2, 0]));
      coat(box(0.085, 0.13, 0.12, coal, [x, ty + 0.055, s * 0.415], [s * 0.35, 0, 0], 0.012)); coat(box(0.085, 0.035, 0.14, coal, [x, ty - 0.085, s * 0.395], [s * -0.25, 0, 0], 0.010));
      p.push(box(0.050, 0.040, 0.030, steel, [x, ty + 0.045, tz + s * 0.170], [0, 0, 0], 0.006), can(0.007, 0.007, 0.075, brass, [x, ty + 0.045, tz + s * 0.186], [0, 0, 0], 8)); for (const q of [-0.028, 0.028]) bolt(x + q, ty + 0.115, s * 0.455, 0.009, [s * 0.35, 0, 0]);
    }
    p.push(can(0.030, 0.036, 0.035, brass, [0.16, ty + 0.172, tz], [0, 0, 0], 14), can(0.012, 0.012, 0.03, steel, [0.16, ty + 0.200, tz], [0, 0, 0], 8), ring(0.030, 0.006, red, [0.16, ty + 0.212, tz], flat));   // Ventil und Druckluftleitung zum Rumpf
    pipe([[0.16, ty + 0.176, tz - s * 0.030], [0.16, ty + 0.205, tz - s * 0.075], [0.13, ty + 0.250, s * 0.440], [0.09, ty + 0.300, s * 0.428]], 0.0095, brass); p.push(can(0.018, 0.018, 0.022, brass, [0.088, ty + 0.302, s * 0.424], [s * 1.05, 0, 0], 6));
    pipe([[-0.755, ty + 0.03, tz - s * 0.04], [-0.835, ty + 0.05, tz - s * 0.06], [-0.850, ty + 0.12, s * 0.42], [-0.800, ty + 0.17, s * 0.345]], 0.009, '#8a4b2b'); p.push(can(0.020, 0.024, 0.030, brass, [-0.752, ty + 0.03, tz - s * 0.03], across, 12));
    // Kufe: gebogenes Rohr mit Gummisohle, zwei Beine mit Füßen und einer Strebe dazwischen
    const z = s * 0.46; p.push(tube([V(-0.90, 0.115, z), V(-0.84, 0.050, z), V(-0.70, 0.030, z), V(0, 0.030, z), V(0.74, 0.030, z), V(0.90, 0.062, z), V(0.985, 0.150, z)], 0.025, 0.025, bare, bare, 12, 40), box(1.30, 0.020, 0.052, '#14191b', [-0.02, 0.010, z], [0, 0, 0], 0.008));
    for (const x of [-0.905, 0.990]) p.push(ball(0.0262, '#14191b', [x, x < 0 ? 0.122 : 0.157, z]));
    for (const x of [-0.50, 0.30]) {
      p.push(strut([x, 0.05, z], [x * 0.96, 0.315, s * 0.335], 0.019, steel, 12), strut([x + 0.20, 0.05, z], [x * 0.96 + 0.05, 0.315, s * 0.335], 0.012, steel, 9)); coat(box(0.150, 0.022, 0.080, coal, [x * 0.96 + 0.02, 0.322, s * 0.318], [s * 0.95, 0, 0], 0.008));
      p.push(can(0.033, 0.033, 0.050, steel, [x, 0.034, z], across, 16), can(0.031, 0.031, 0.040, steel, [x + 0.20, 0.034, z], across, 16)); for (const q of [-0.030, 0.070]) bolt(x * 0.96 + q, 0.340, s * 0.345, 0.008, [s * 0.95, 0, 0]);
    }
    // Antrieb: Motorgondel an einem breiten Arm, Kabel, Düse, drei Leitbleche. Der Propeller selbst dreht sich einzeln
    const at = PROPS[(s + 1) / 2], [mx, my, mz] = at; hide.push(...nozzle(at));
    p.push(turned([[0, 0.165], [0.018, 0.160], [0.036, 0.140], [0.046, 0.105], [0.047, 0.055], [0.040, 0.046], [0, 0.046]], coal, at, 24), ring(0.047, 0.005, steel, [mx + 0.112, my, mz], [0, Math.PI / 2, 0]));
    const vane = (a) => { const g = box(0.085, 0.150, 0.0085, steel, [0, 0.108, 0], [0, 0, 0], 0.004); return g.applyMatrix4(new T.Matrix4().makeRotationX(a)).translate(mx + 0.062, my, mz); };
    p.push(...around(3, vane, s * 0.52));
    coat(wing(8, 14, (t) => [0.030 + t * 0.175, 0.075 - t * 0.012, -0.075 + t * 0.012, 0.016, 0.016]).rotateX(-Math.PI / 2).applyMatrix4(new T.Matrix4().makeRotationY(0)).applyMatrix4(new T.Matrix4().set(0, 1, 0, mx + 0.235, 0, 0, 1, my - 0.012, -s, 0, 0, mz - s * 0.02, 0, 0, 0, 1)));
    coat(turned([[0.0, 0.245], [0.020, 0.238], [0.034, 0.205], [0.036, 0.140]], coal, at, 20));
    pipe([[mx + 0.15, my + 0.040, mz - s * 0.010], [mx + 0.19, my + 0.095, mz - s * 0.045], [mx + 0.26, my + 0.115, s * 0.345], [mx + 0.31, my + 0.105, s * 0.300]], 0.0085, '#14191b'); p.push(can(0.016, 0.019, 0.026, brass, [mx + 0.312, my + 0.105, s * 0.298], [s * 1.1, 0, 0], 8));
    for (const a of [0.52, 2.61, 4.71]) bolt(mx + 0.062, my + Math.cos(a * s) * 0.214, mz + Math.sin(a * s) * 0.214, 0.010, [a * s, 0, 0], steel);
    // Scheinwerfer: Gehäuse mit Kühlrippen, Fassung, Bügel mit Klemme, Kabel am Rohr entlang
    const [lx, ly, lz] = [0.45, UP + 0.612, s * 0.20];
    p.push(turned([[0, -0.070], [0.030, -0.066], [0.042, -0.045], [0.050, 0.010], [0.066, 0.040], [0.066, 0.058], [0.058, 0.060], [0.054, 0.046]], coal, [lx, ly, lz], 26)); for (const q of [-0.040, -0.026, -0.012]) p.push(can(0.055, 0.055, 0.005, bare, [lx + q, ly, lz], across, 22));
    p.push(ring(0.062, 0.006, brass, [lx + 0.058, ly, lz], [0, Math.PI / 2, 0]), strut([0.405, UP + 0.572, lz - 0.055], [lx, ly, lz - 0.055], 0.008, steel, 7), strut([0.405, UP + 0.572, lz + 0.055], [lx, ly, lz + 0.055], 0.008, steel, 7), can(0.030, 0.030, 0.140, steel, [0.402, UP + 0.578, lz], flat, 14));
    light.push(more ? part(new T.SphereGeometry(0.0545, 30, 10, 0, TAU, 0, Math.PI / 2), '#fff2d2', { at: [lx + 0.046, ly, lz], turn: [0, 0, -Math.PI / 2], scale: [1, 0.26, 1] }) : can(0.054, 0.054, 0.010, '#fff2d2', [lx + 0.052, ly, lz], across, 24)); pipe([[lx - 0.068, ly, lz], [lx - 0.110, ly - 0.010, lz + s * 0.02], [0.345, UP + 0.500, s * 0.255], [0.310, UP + 0.440, s * 0.240]], 0.007, '#14191b', 22); p.push(can(0.014, 0.017, 0.022, brass, [0.308, UP + 0.430, s * 0.236], [s * 0.5, 0, 0], 8));
    // Haltegriff auf zwei Füßen
    p.push(tube([V(-0.58, UP + 0.395, s * 0.215), V(-0.565, UP + 0.475, s * 0.245), V(-0.40, UP + 0.500, s * 0.255), V(-0.22, UP + 0.510, s * 0.255), V(-0.185, UP + 0.430, s * 0.220)], 0.0125, 0.0125, orange, orange, 10, 26), can(0.026, 0.030, 0.016, steel, [-0.58, UP + 0.392, s * 0.213], [s * 0.5, 0, 0], 14), can(0.026, 0.030, 0.016, steel, [-0.185, UP + 0.430, s * 0.220], [s * 0.45, 0, 0], 14));
    if (lean) p.push(...propeller(s).map((g) => g.applyMatrix4(new T.Matrix4().makeRotationX(s * 0.7)).translate(...at)));
  }
  // Bügel über der Kuppel, mit Schellen am Ring
  coat(tube([V(0.375, UP + 0.355, -0.365), V(0.385, UP + 0.535, -0.325), V(0.40, UP + 0.578, -0.20), V(0.40, UP + 0.580, 0), V(0.40, UP + 0.578, 0.20), V(0.385, UP + 0.535, 0.325), V(0.375, UP + 0.355, 0.365)], 0.0205, 0.0205, orange, orange, 14, 48));
  for (const s of [-1, 1]) p.push(box(0.055, 0.060, 0.040, steel, [0.372, UP + 0.355, s * 0.360], [s * 0.8, 0, 0], 0.008));

  // ---------------------------------------------------------------- Oben: Luke mit Handrad und Riegeln, Wiege für die Drohne, Antenne, Heckflosse
  const ly = UP + 0.470;
  coat(turned([[0.215, -0.030], [0.222, 0.002], [0.205, 0.018], [0.196, 0.050], [0.188, 0.056]], coal, [0, 0, 0], 40).applyMatrix4(new T.Matrix4().makeRotationZ(Math.PI / 2)).translate(0.06, ly, 0)); p.push(can(0.191, 0.191, 0.012, '#101416', [0.06, ly + 0.058, 0], [0, 0, 0], 40));
  coat(part(new T.LatheGeometry([[0.194, 0], [0.196, 0.016], [0.180, 0.036], [0.130, 0.058], [0.070, 0.070], [0, 0.073]].map(([r, y]) => new T.Vector2(r, y)), 40), shell, { at: [0.06, ly + 0.062, 0] }));
  p.push(...around(12, (a) => can(0.0095, 0.0095, 0.012, steel, [0.06 + Math.cos(a) * 0.211, ly + 0.012, Math.sin(a) * 0.211], [0, 0, 0], 6), 0.26));
  for (const a of [0.8, 2.35, 3.95, 5.5]) p.push(box(0.055, 0.016, 0.022, steel, [0.06 + Math.cos(a) * 0.190, ly + 0.092, Math.sin(a) * 0.190], [0, -a, 0.18], 0.005));
  p.push(box(0.060, 0.026, 0.100, steel, [-0.150, ly + 0.070, 0], [0, 0, 0], 0.008), can(0.011, 0.011, 0.130, brass, [-0.165, ly + 0.082, 0], flat, 10), can(0.018, 0.022, 0.050, steel, [0.06, ly + 0.152, 0], [0, 0, 0], 12), ring(0.066, 0.0095, red, [0.06, ly + 0.182, 0], flat), ...around(4, (a) => strut([0.06, ly + 0.174, 0], [0.06 + Math.cos(a) * 0.062, ly + 0.182, Math.sin(a) * 0.062], 0.0055, red, 6), 0.4));
  for (const z of [-0.17, 0.17]) {   // Wiege: vier Stützen mit Gummiauflagen und eine Querstrebe
    for (const [x, y0, y1] of [[-0.78, 0.235, 0.385], [-0.28, 0.405, 0.418]]) p.push(strut([x, UP + y0 + 0.02, z * 0.88], [x, UP + y1, z], 0.015, steel, 10), box(0.090, 0.022, 0.048, '#14191b', [x, UP + y1 + 0.008, z], [z > 0 ? 0.35 : -0.35, 0, 0], 0.008), can(0.030, 0.034, 0.014, steel, [x, UP + y0 + 0.030, z * 0.87], [z > 0 ? 0.5 : -0.5, 0, 0], 14));
  }
  p.push(strut([-0.78, UP + 0.335, -0.160], [-0.78, UP + 0.335, 0.160], 0.009, steel, 8));
  coat(wing(12, 14, (t) => { const front = 0.17 - 0.12 * t; return [t * 0.42, front, front - 0.34 + 0.10 * t, 0.020 - 0.006 * t, 0.020 - 0.006 * t]; }).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).translate(-1.02, UP + 0.12, 0));
  p.push(strut([-1.160, UP + 0.18, 0], [-1.110, UP + 0.52, 0], 0.012, steel, 8), box(0.075, 0.020, 0.060, red, [-1.050, UP + 0.548, 0], [0, 0, 0], 0.006));
  pipe([[-0.62, UP + 0.36, -0.24], [-0.63, UP + 0.55, -0.248], [-0.645, UP + 0.80, -0.264], [-0.66, UP + 1.00, -0.28]], 0.0065, '#3b4549'); p.push(can(0.020, 0.026, 0.045, coal, [-0.62, UP + 0.375, -0.241], [-0.4, 0, 0], 14), ring(0.014, 0.005, brass, [-0.622, UP + 0.41, -0.242], flat), ball(0.018, red, [-0.66, UP + 1.01, -0.28]));
  p.push(ring(0.034, 0.010, steel, [0.255, UP + 0.500, 0], [0, 0, 0]), can(0.030, 0.034, 0.014, steel, [0.255, UP + 0.478, 0], [0, 0, 0], 14), ring(0.030, 0.010, steel, [-1.235, UP - 0.10, 0], [0, Math.PI / 2, 0]), strut([-1.10, UP - 0.09, 0], [-1.215, UP - 0.09, 0], 0.014, steel, 8));   // Ösen zum Heben und Schleppen

  // ---------------------------------------------------------------- Vorn unten: Korb für Fundstücke und ein eingeklappter Greifarm
  const by = 0.150; for (const y of [0.075, 0.165, 0.250]) p.push(...[[0.62, -0.17, 0.62, 0.17], [1.00, -0.17, 1.00, 0.17], [0.62, -0.17, 1.00, -0.17], [0.62, 0.17, 1.00, 0.17]].map(([a, b, c, d]) => strut([a, y, b], [c, y, d], y > 0.2 ? 0.009 : 0.006, y > 0.2 ? orange : bare, 7)));
  for (let i = 0; i <= 5; i++) p.push(...[-0.17, 0.17].map((z) => strut([0.62 + i * 0.076, 0.075, z], [0.62 + i * 0.076, 0.250, z], 0.005, bare, 6))); for (let i = 1; i < 5; i++) p.push(...[0.62, 1.00].map((x) => strut([x, 0.075, -0.17 + i * 0.068], [x, 0.250, -0.17 + i * 0.068], 0.005, bare, 6)));
  p.push(box(0.38, 0.010, 0.34, '#59646a', [0.81, 0.072, 0], [0, 0, 0], 0.004), strut([0.62, 0.20, -0.12], [0.36, 0.33, -0.12], 0.012, steel, 8), strut([0.62, 0.20, 0.12], [0.36, 0.33, 0.12], 0.012, steel, 8), box(0.17, 0.11, 0.15, wood, [0.74, 0.135, 0.05], [0, 0.25, 0], 0.012), box(0.18, 0.016, 0.030, coal, [0.74, 0.150, 0.05], [0, 0.25, 0], 0.004), ball(0.040, '#5b5148', [0.90, 0.115, -0.06], [1.2, 0.8, 1]), ball(0.030, '#6d6256', [0.92, 0.105, 0.05], [1, 0.8, 1.2]));
  p.push(can(0.036, 0.036, 0.060, coal, [0.42, by + 0.140, -0.285], flat, 18), strut([0.42, by + 0.140, -0.300], [0.72, by + 0.185, -0.330], 0.022, orange, 14, 0.018), strut([0.44, by + 0.105, -0.300], [0.62, by + 0.140, -0.322], 0.009, steel, 8), can(0.030, 0.030, 0.055, coal, [0.72, by + 0.185, -0.330], flat, 18), strut([0.72, by + 0.185, -0.330], [0.95, by + 0.080, -0.300], 0.016, orange, 14, 0.013), can(0.020, 0.020, 0.040, steel, [0.955, by + 0.078, -0.299], [0, 0, 1.14], 14));
  for (const q of [-1, 1]) p.push(tube([V(0.965, by + 0.074, -0.299 + q * 0.008), V(1.005, by + 0.066, -0.299 + q * 0.036), V(1.050, by + 0.030, -0.299 + q * 0.030), V(1.066, by + 0.008, -0.299 + q * 0.006)], 0.0085, 0.0055, steel, steel, 8, 14));

  const plain = (g) => { if (!g.attributes.color) g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(0.6), 3)); return g; };
  if (lean) for (const g of light) { const c = g.attributes.color; for (let i = 0; i < c.count; i++) c.setXYZ(i, 0.20, 0.23, 0.22); }   // kein Strom: Die Lampen sind nur noch Glas
  const out = lean ? { hide: hide.map(plain), steel: [...p, ...cabin, ...light].map(plain), dome } : { hide: hide.map(plain), steel: p.map(plain), cabin: cabin.map(plain), light, dome, ...(pads.length && { soft: pads.map(plain) }) };
  if (lean) { const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(LEAN[0], 0, LEAN[1])).setPosition(0, -0.05, 0); for (const parts of Object.values(out)) for (const g of parts) g.applyMatrix4(m); }
  return out;
}

/** Nummer am Rumpf und Druckangabe am Tank */
function lettering() {
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: 256 }), g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '700 170px "Barlow Semi Condensed", "Arial Narrow", sans-serif'; g.letterSpacing = '8px'; g.fillText('S-07', 260, 92);
  g.font = '700 44px "Barlow Semi Condensed", "Arial Narrow", sans-serif'; g.letterSpacing = '5px'; g.fillText('200 BAR', 256, 222);
  const map = new T.CanvasTexture(c); map.anisotropy = 8;
  return map;
}
let letters;

/** Lack auf Blech. crash: 0 fahrbereit, 1 abgestürzt, mit Beulen, Schrammen und Sand */
export function hide(crash = { value: 1 }) {
  letters ??= lettering();
  return seaMaterial(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.1 }), { relief: true, silt: '0.25', skin: GEAR(1.1, 0.5), caustics: '0.62', uniforms: { uCrash: crash, tLetters: { value: letters } }, vertexHead: 'attribute vec3 aPart; varying vec3 vPart;', vertex: 'vPart = aPart;',
    fragmentHead: /* glsl */`varying vec3 vPart; uniform float uCrash; uniform sampler2D tLetters;
      float dent(vec3 p, vec3 at, float r) { float d = 1.0 - min(1.0, dot(p - at, p - at) / (r * r)); return d * d; }`, fragment: /* glsl */`
      { float kind = floor(vPart.x / 10.0 + 0.5); vec3 p = vec3(vPart.x - kind * 10.0, vPart.yz), still = nw;
        float px = length(fwidth(p)), hull = step(0.5, kind) * step(kind, 1.5), tank = step(1.5, kind);
        vec2 q = hull > 0.5 ? vec2(p.y - 0.72, p.z) : vec2(p.y - 0.50, abs(p.z) - 0.545);
        float a = atan(q.y, q.x), R = max(length(q), 0.02), arc = a * R;
        vec2 big = rockRelief(p * 0.9, still, 0.0), fine = rockRelief(p * 3.7 + 0.31, still, 0.0), grain = rockRelief(vec3(p.x * 0.8, p.y * 7.0, p.z * 7.0), still, 0.0);
        float h = 0.0, edge = 0.0, line = 0.0;
        if (kind > 0.5) {   // Platten: Ringnähte, versetzte Längsnähte, Nieten daneben
          float step_ = hull > 0.5 ? 0.205 : 0.40, run = (p.x + 0.302) / step_, row = floor(run), dx = (fract(run + 0.5) - 0.5) * step_;
          float n = hull > 0.5 ? 5.0 : 2.0, lap = a / 6.28318 * n + mod(row, 2.0) * 0.5 + 0.15, dy = (fract(lap) - 0.5) / n * 6.28318 * R, near = min(abs(dx), abs(dy));
          float shown = smoothstep(0.016, 0.004, px);
          line = smoothstep(0.0045 + px, 0.0015, near); h += 0.0016 * smoothstep(0.009, 0.003, near) * shown;
          vec2 cell = abs(dx) < abs(dy) ? vec2(abs(dx) - 0.020, (fract(arc / 0.042) - 0.5) * 0.042) : vec2(abs(dy) - 0.020, (fract(p.x / 0.042) - 0.5) * 0.042);
          float head = smoothstep(0.0068, 0.0030, length(cell)) * hull; h += 0.0024 * head * shown;
          edge = max(smoothstep(0.034, 0.0, near) * 0.75, head * shown);
          diffuseColor.rgb *= 0.93 + 0.14 * fract(sin(row * 12.9 + floor(lap) * 78.2) * 437.5);   // jede Platte ist ein wenig anders
          diffuseColor.rgb *= 1.0 - 0.30 * line - 0.10 * smoothstep(0.012, 0.007, length(cell)) * (1.0 - head) * hull * shown;
          // Schrift
          vec2 uv = hull > 0.5 ? vec2(sign(p.z) * (p.x - 0.112) / 0.36 + 0.5, 1.0 - (abs(a) - 0.72) / 0.50 * 0.70) : vec2(sign(p.z) * (p.x + 0.10) / 0.42 + 0.5, 0.27 - (sign(p.z) * a - 1.20) * 0.36);
          float in_ = step(0.0, uv.x) * step(uv.x, 1.0) * (hull > 0.5 ? step(0.30, uv.y) * step(uv.y, 1.0) : step(0.02, uv.y) * step(uv.y, 0.27) * step(0.0, sign(p.z) * a));
          float ink = in_ * texture2D(tLetters, uv).r * smoothstep(0.24, 0.38, fine.y + 0.18);
          diffuseColor.rgb = mix(diffuseColor.rgb, hull > 0.5 ? vec3(0.010, 0.060, 0.080) : vec3(0.55, 0.56, 0.50), ink * 0.92);
          // Beulen vom Aufprall
          if (hull > 0.5) h -= uCrash * (0.026 * dent(p, vec3(0.16, 0.50, 0.42), 0.17) + 0.020 * dent(p, vec3(-0.40, 0.98, 0.36), 0.13) + 0.022 * dent(p, vec3(-0.72, 0.62, 0.36), 0.15) + 0.018 * dent(p, vec3(0.05, 1.04, -0.34), 0.14));
          else h -= uCrash * (0.020 * dent(p, vec3(0.22, 0.55, 0.70), 0.13) + 0.014 * dent(p, vec3(-0.44, 0.44, 0.69), 0.11));
        }
        // Lack: erst Grundierung, dann blankes Blech, das rostet. Zuerst an Nähten, Nieten und Schrammen
        float rub = fine.y * 0.55 + big.y * 0.45 + edge * 0.075 + uCrash * 0.008, gone = smoothstep(0.668, 0.695, rub), under = smoothstep(0.645, 0.668, rub);
        float scratch = smoothstep(0.735, 0.775, grain.y + uCrash * 0.030) * smoothstep(0.42, 0.62, big.x); gone = max(gone, scratch * 0.55); under = max(under, scratch * 0.4);
        vec3 raw = mix(vec3(0.27, 0.29, 0.30), vec3(0.23, 0.080, 0.028) * (0.6 + 0.8 * fine.x), smoothstep(0.48, 0.74, big.x + (fine.x - 0.5) * 0.6));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.300, 0.095, 0.048), under * 0.85); diffuseColor.rgb = mix(diffuseColor.rgb, raw, gone);
        h -= 0.0009 * gone;
        // Rostfahnen laufen von den Nähten nach unten, unten sammelt sich Schmutz, oben nach dem Absturz Sand
        float streak = smoothstep(0.56, 0.80, texture2D(tRock, vec2(p.x * 2.3, p.y * 0.16 + 0.2)).a) * smoothstep(1.05, 0.15, abs(still.y)) * 0.34;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.62, 0.42, 0.28), streak);
        float dirt = smoothstep(0.15, -0.75, still.y) * 0.55 + smoothstep(0.52, 0.78, big.x + line * 0.2) * 0.22;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.060, 0.072, 0.048), dirt);
        float sand = uCrash * smoothstep(0.78, 1.0, still.y + (fine.x - 0.5) * 0.5) * smoothstep(0.53, 0.62, big.y * 0.6 + fine.y * 0.4 + (grain.y - 0.5) * 0.25) * 0.55;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.31, 0.22) * (0.75 + 0.5 * fine.x), sand);
        diffuseColor.rgb *= 0.90 + 0.20 * fine.x;
        metalnessFactor = mix(0.08, 0.75, gone * (1.0 - sand)); roughnessFactor = mix(mix(0.36 + 0.16 * fine.x, 0.55, gone), 0.95, max(max(dirt, sand), streak));
        // Höhen in Normalen verwandeln. Das geht über die Nachbarpunkte im Bild und stimmt deshalb auch für das liegende Boot
        vec3 sx = dFdx(vWorld), sy = dFdy(vWorld), rx = cross(sy, nw), ry = cross(nw, sx); float det = dot(sx, rx), size = length(sx) / max(length(dFdx(p)), 1e-6);
        nw = normalize(abs(det) * nw - sign(det) * size * (dFdx(h) * rx + dFdy(h) * ry) + 1e-9 * nw);
        rockRelief(p * 1.8, nw, 0.05); }` });
}

/** Dickes Acryl: zur Mitte hin fast unsichtbar, am Rand spiegelt es und man sieht seine Stärke */
export const acrylic = () => {
  const m = new T.MeshStandardMaterial({ color: '#9fd8e2', transparent: true, opacity: 1, roughness: 0.045, metalness: 0, envMapIntensity: 2.6, depthWrite: false });
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float rim = clamp(1.0 - abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0);
    diffuseColor.a = 0.055 + 0.50 * rim * rim * rim + 0.42 * smoothstep(0.93, 1.0, rim); outgoingLight = outgoingLight * (0.75 + 0.6 * rim) + reflectedLight.directSpecular * 1.5; diffuseColor.a = clamp(diffuseColor.a + dot(reflectedLight.directSpecular, vec3(0.5)), 0.0, 0.95);
    #include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'acrylic';
  return m;
};

/** Was vom Boot übrig ist, während aus ihm die Boje wird: eine halbe Hülle voller Teile, eine Schutzdüse mit Propeller, der Sitz */
export function wreckage() {
  const p = [], skins = [], hull = (points, color, kind = 1) => {
    const g = part(new T.LatheGeometry(points.map(([r, x]) => new T.Vector2(r, x)), 34, 0, Math.PI), color, { at: [0, 0.42, 0], turn: [0, Math.PI / 2, -Math.PI / 2] });
    if (kind) { const a = g.clone(); a.translate(-0.42, 0.30, 0); g.setAttribute('aPart', skin(a, kind).attributes.aPart); }   // dieselben Platten wie am ganzen Boot
    return g;
  };
  const run = (r, from, to, n = 12) => Array.from({ length: n + 1 }, (_, i) => [r, from + (to - from) * i / n]);
  skins.push(hull([...run(0.477, -0.42, 0.42), [0.448, 0.42]], shell), hull([[0.448, 0.42], [0.448, -0.42], [0.477, -0.42]], '#59625d'), hull([[0.478, -0.10], ...run(0.482, -0.10, 0.10, 4), [0.478, 0.10]], petrol));
  for (const x of [-0.30, 0, 0.30]) p.push(hull([[0.449, x - 0.018], [0.425, x - 0.018], [0.425, x + 0.018], [0.449, x + 0.018]], '#6d7269', 0));
  p.push(box(0.09, 0.34, 0.28, '#7a3b26', [0.12, 0.36, 0.05], [0.25, 0.4, 1.15], 0.04), strut([-0.52, 0.30, -0.16], [0.46, 0.62, 0.22], 0.026, dark, 10), strut([-0.34, 0.62, 0.20], [0.30, 0.16, -0.08], 0.013, '#a8552a', 8), strut([-0.40, 0.50, -0.06], [0.40, 0.24, 0.12], 0.012, steel, 8));
  const lie = new T.Matrix4().compose(V(0.66, 0.19, 0.32), new T.Quaternion().setFromEuler(new T.Euler(0.15, -1.05, 0.30)), V(1, 1, 1));
  for (const g of nozzle([0, 0, 0])) skins.push(g.applyMatrix4(lie)); for (const g of propeller(1)) p.push(g.applyMatrix4(lie));
  return { steel: p, hide: skins };
}
