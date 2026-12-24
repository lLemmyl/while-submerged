// Die Meridian: das alte U-Boot neben dem Spielfeld. Mit jedem Abschnitt der Missionen verändert sich hier genau das, was
// der Logbuch-Eintrag in game/story.py erzählt. Wer dort einen Abschnitt ändert, ändert ihn hier mit (test_the_meridian_knows_every_chapter).
import * as T from '../vendor/three.js';
import { crystalGeometry, cylinder, musselShell, part, random, strut, toyDrone, weld } from './models.js';
import { cabins, panes } from './cabins.js';
import { anemone, branching, grass, rock, sponge, submarine, tube, wing } from './nature.js';
import { seaMaterial, uniforms } from './shaders.js';
import { plan } from './station.js';

const V = (x, y, z) => new T.Vector3(x, y, z), flat = [Math.PI / 2, 0, 0], side = [0, 0, Math.PI / 2];
const steel = '#8f9ea4', dark = '#27343c', brass = '#c2913f', orange = '#e8892b', red = '#b8432e', wood = '#7d5a38', cream = '#cfc6b0', rope = '#8d8468';
const box = (w, h, d, color, at, turn = [0, 0, 0], round = 0.02) => part(new T.RoundedBoxGeometry(w, h, d, Math.min(w, h, d) > 0.2 ? 2 : 1, Math.min(round, w / 3, h / 3, d / 3)), color, { at, turn });
const ball = (r, color, at, scale = [1, 1, 1]) => part(new T.SphereGeometry(r, 16, 12), color, { at, scale });
const ring = (r, thick, color, at, turn = [0, 0, 0], arc = Math.PI * 2) => part(new T.TorusGeometry(r, thick, 8, Math.max(12, Math.round(arc * 6)), arc), color, { at, turn });
const can = (top, bottom, h, color, at, turn = [0, 0, 0], sides = 20) => part(cylinder(top, bottom, h, sides), color, { at, turn });
const place = (parts, x, z, { turn = 0, size = 1, y = 0 } = {}) => parts.map((g) => g.scale(size, size, size).rotateY(turn).translate(x, y, z));
/** Graue Form aus nature.js einfärben und hinstellen */
function grown(g, color, x, y, z, size, turn = [0, 0, 0]) {
  const c = new T.Color(color), p = g.attributes.color;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * c.r, p.getY(i) * c.g, p.getZ(i) * c.b);
  return g.applyMatrix4(new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(...turn)), V(size, size, size)));
}
/** Punkt auf dem Rumpf: x längs, a = Winkel von oben zur Kamera hin */
const skin = (x, a, out = 0) => { const r = (x < -1.7 ? 0.62 + (x + 1.7) * 0.32 : x < -0.6 ? 0.8 - (-0.6 - x) * 0.164 : x < 1.9 ? 0.81 : 0.8 - (x - 1.9) * 0.17) + out; return [x, Math.cos(a) * r, Math.sin(a) * r]; };

// ------------------------------------------------------------------------------------------------ Was im Hof steht
function lantern() {   // Laterne an einem gebogenen Mast
  return { steel: [can(0.16, 0.22, 0.12, dark, [0, 0.05, 0]), tube([V(0, 0, 0), V(0, 0.7, 0), V(0.05, 1.15, 0.02), V(0.3, 1.3, 0.05)], 0.028, 0.02, steel, steel, 8, 14),
    can(0.075, 0.1, 0.05, dark, [0.32, 1.25, 0.05]), can(0.09, 0.07, 0.03, dark, [0.32, 1.05, 0.05]), ...[0, 1, 2, 3].map((i) => strut([0.32 + Math.cos(i * 1.571) * 0.075, 1.06, 0.05 + Math.sin(i * 1.571) * 0.075], [0.32 + Math.cos(i * 1.571) * 0.075, 1.24, 0.05 + Math.sin(i * 1.571) * 0.075], 0.007, steel, 5))],
  light: [can(0.055, 0.055, 0.15, '#ffd08a', [0.32, 1.15, 0.05])] };
}
function crate(color = wood, open = false) {
  const p = [];
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) p.push(box(0.6, 0.12, 0.03, color, [0, 0.08 + i * 0.135, s * 0.2]), box(0.03, 0.12, 0.37, color, [s * 0.285, 0.08 + i * 0.135, 0]));
  for (const x of [-1, 1]) for (const z of [-1, 1]) p.push(box(0.05, 0.42, 0.05, dark, [x * 0.285, 0.2, z * 0.2]));
  p.push(box(0.58, 0.03, 0.38, color, [0, 0.03, 0]), open ? box(0.62, 0.035, 0.42, color, [0, 0.36, -0.36], [-1.15, 0, 0]) : box(0.62, 0.035, 0.42, color, [0, 0.43, 0]));
  return p;
}
function plans() {   // offene Kiste mit gerollten Bauplänen
  const p = crate(wood, true);
  for (let i = 0; i < 5; i++) p.push(can(0.035, 0.035, 0.52, i % 2 ? '#a3976f' : '#8f8360', [-0.17 + i * 0.085, 0.4 + (i % 2) * 0.03, 0.02 * i - 0.04], [0.35 - i * 0.12, 0, 0.12 * i - 0.24], 12));
  p.push(box(0.5, 0.012, 0.34, '#8c825f', [0.55, 0.02, 0.28], [0, 0.5, 0], 0.004));
  return { steel: p };
}
function floodlight() {
  const p = [can(0.17, 0.24, 0.1, dark, [0, 0.04, 0])];
  for (let i = 0; i < 3; i++) p.push(strut([Math.cos(i * 2.094) * 0.32, 0, Math.sin(i * 2.094) * 0.32], [0, 0.7, 0], 0.022, steel, 7));
  p.push(strut([0, 0.55, 0], [0, 1.35, 0], 0.03, steel, 10), box(0.62, 0.05, 0.06, dark, [0, 1.36, 0]));
  const light = [];
  for (const s of [-1, 1]) {
    p.push(can(0.15, 0.09, 0.17, orange, [s * 0.2, 1.42, -0.05], [-1.25, 0, 0]), ring(0.15, 0.016, dark, [s * 0.2, 1.445, -0.13], [0.32, 0, 0]));
    light.push(can(0.13, 0.13, 0.012, '#fff0cc', [s * 0.2, 1.447, -0.135], [-1.25, 0, 0]));
  }
  return { steel: p, light };
}
function posts() {   // die alte Reihe Pfosten, mit einem Seil verbunden
  const p = [], tops = [];
  for (let i = 0; i < 6; i++) {
    const h = 0.75 + (i * 7 % 3) * 0.08, lean = ((i * 5) % 4 - 1.5) * 0.06, x = i * 0.78;
    p.push(part(cylinder(0.05, 0.065, h + 0.3, 9), '#5d4a35', { at: [x, h / 2 - 0.15, 0], turn: [lean, 0, lean * 0.8] }), ring(0.06, 0.012, '#6d3d28', [x - lean * h * 0.8, h - 0.09, lean * h], flat));
    tops.push(V(x - lean * h * 0.8, h - 0.09, lean * h + 0.05));
  }
  for (let i = 0; i < 5; i++) if (i !== 3) p.push(tube([tops[i], tops[i].clone().lerp(tops[i + 1], 0.5).add(V(0, -0.16, 0)), tops[i + 1]], 0.012, 0.012, rope, rope, 6, 10));
  return { rust: p };
}
function crystals() {   // die Kristalle in der Felsspalte
  const light = [], stone = [];
  [[0, 0, 1.25, '#4fe0ff', 0], [0.42, 0.16, 0.8, '#a06bff', 1.3], [-0.4, 0.12, 0.7, '#5fb8ff', 2.6], [0.12, 0.4, 0.55, '#c78bff', 4]].forEach(([x, z, size, color, turn]) =>
    light.push(part(crystalGeometry(), new T.Color(color).multiplyScalar(0.62), { at: [x, 0.05, z], scale: [size, size, size], turn: [0, turn, 0] })));
  for (const [x, z, s] of [[-0.55, -0.2, 0.34], [0.62, -0.12, 0.38], [0.1, -0.42, 0.42], [-0.62, 0.36, 0.2], [0.66, 0.42, 0.22]]) stone.push(part(new T.IcosahedronGeometry(s, 3), '#4f5458', { at: [x, 0.02, z], scale: [1, 0.8, 1], turn: [s * 9, s * 21, 0] }));
  return { light, stone };
}
function buoyBody(y = 0) {
  return [can(0.26, 0.3, 0.12, dark, [0, y + 0.06, 0]), can(0.24, 0.26, 0.26, orange, [0, y + 0.24, 0]), can(0.23, 0.24, 0.06, cream, [0, y + 0.4, 0]), can(0.1, 0.23, 0.1, orange, [0, y + 0.48, 0]),
    ...[0, 1, 2].map((i) => strut([Math.cos(i * 2.094) * 0.17, y + 0.46, Math.sin(i * 2.094) * 0.17], [Math.cos(i * 2.094) * 0.05, y + 0.95, Math.sin(i * 2.094) * 0.05], 0.013, steel, 6)), ring(0.1, 0.01, steel, [0, y + 0.76, 0], flat),
    // Die Tauchtanks des eigenen Boots tragen sie, siehe skiff()
    ...[-1, 1].flatMap((s) => [part(new T.CapsuleGeometry(0.112, 0.60, 8, 22), '#1f6472', { at: [0, y + 0.14, s * 0.35], turn: side }), ...[-0.22, 0.22].flatMap((x) => [ring(0.115, 0.012, dark, [x, y + 0.14, s * 0.35], [0, Math.PI / 2, 0]), strut([x, y + 0.20, s * 0.26], [x * 0.7, y + 0.32, s * 0.20], 0.013, steel, 7)])])];
}
/** Was vom eigenen Boot übrig ist, während aus ihm die Boje wird: eine halbe Hülle voller Teile, ein Schutzring, der Sitz */
function wreckage() {
  const shell = '#cfd0c2', p = [], hull = (points, color) => part(new T.LatheGeometry(points.map(([r, x]) => new T.Vector2(r, x)), 26, 0, Math.PI), color, { at: [0, 0.42, 0], turn: [0, Math.PI / 2, -Math.PI / 2] });
  p.push(hull([[0.475, -0.42], [0.475, 0.42], [0.448, 0.42], [0.448, -0.42], [0.475, -0.42]], shell), hull([[0.4751, -0.24], [0.482, -0.22], [0.482, -0.06], [0.4751, -0.04]], '#1f6472'));
  for (const x of [-0.30, 0, 0.30]) p.push(hull([[0.449, x - 0.018], [0.425, x - 0.018], [0.425, x + 0.018], [0.449, x + 0.018]], '#6d7269'));
  // Darin liegen Rohre, der Sitz und eine Kufe, daneben lehnt ein Schutzring vom Antrieb
  p.push(box(0.09, 0.34, 0.28, '#7a3b26', [0.12, 0.36, 0.05], [0.25, 0.4, 1.15], 0.04), strut([-0.52, 0.30, -0.16], [0.46, 0.62, 0.22], 0.026, dark, 10), strut([-0.34, 0.62, 0.20], [0.30, 0.16, -0.08], 0.013, '#a8552a', 8), strut([-0.40, 0.50, -0.06], [0.40, 0.24, 0.12], 0.012, steel, 8),
    part(new T.TorusGeometry(0.185, 0.030, 10, 34), orange, { at: [0.62, 0.17, 0.30], turn: [0.32, 0.5, 0], scale: [1, 1, 2.0] }), ...[0, 1, 2].map((k) => strut([0.62, 0.17, 0.30], [0.62 + Math.cos(k * 2.09 + 0.5) * 0.17 * 0.88, 0.17 + Math.sin(k * 2.09 + 0.5) * 0.17, 0.30 - Math.cos(k * 2.09 + 0.5) * 0.17 * 0.48], 0.010, steel, 6)));
  return { steel: p };
}
function yardFrame() {   // Gerüst, in dem die Funkboje entsteht
  const p = [...buoyBody(0.12)];
  for (const x of [-0.5, 0.5]) for (const z of [-0.42, 0.42]) p.push(strut([x, -0.1, z], [x * 0.92, 1.3, z * 0.92], 0.024, brass, 8));
  for (const y of [0.55, 1.28]) for (const s of [-1, 1]) p.push(strut([-0.49, y, s * 0.4], [0.49, y, s * 0.4], 0.016, brass, 6), strut([s * 0.48, y, -0.4], [s * 0.48, y, 0.4], 0.016, brass, 6));
  p.push(strut([0, 1.28, -0.4], [0, 1.28, 0.4], 0.02, brass, 6), strut([0, 1.27, 0], [0, 1.08, 0], 0.008, rope, 5));
  for (let i = 0; i < 4; i++) p.push(box(0.62, 0.028, 0.4, i % 2 ? steel : '#a9b4b6', [1.05, 0.03 + i * 0.034, 0.1 + (i % 3) * 0.03], [0, 0.1 * i, 0], 0.008));
  return { steel: p, light: [ball(0.04, '#ffcf8a', [-0.46, 1.36, 0.38])] };
}
function radioBuoy() {   // schwebt am Seil über dem Boot
  return { steel: [...buoyBody(3.0), tube([V(0, -0.1, 0), V(0.1, 1.2, 0.05), V(-0.06, 2.2, 0), V(0, 3.05, 0)], 0.014, 0.014, rope, rope, 6, 24), can(0.2, 0.27, 0.2, dark, [0, 0.05, 0]), ring(0.07, 0.018, steel, [0, 0.2, 0])], light: [ball(0.055, '#ff6a4a', [0, 4.0, 0])] };
}
/** Ein Auftriebstank für die Meridian, liegend auf zwei Böcken: erst nur Spanten, dann halb beplankt. done: 0 bis 1 */
function tank(done) {
  const p = [], light = [], y = 0.86, r = 0.5, half = 1.15, around = (n, make) => Array.from({ length: n }, (_, i) => make(i / n * Math.PI * 2, i));
  const at = (x, a, out = 0) => { const end = Math.max(0, Math.abs(x) - half) / 0.36, q = (r + out) * Math.sqrt(Math.max(0, 1 - end * end)); return V(x, y + Math.cos(a) * q, Math.sin(a) * q); };
  for (const x of [-0.72, 0.72]) {   // die Böcke
    for (const z of [-1, 1]) p.push(strut([x, -0.12, z * 0.62], [x, 0.52, z * 0.30], 0.045, wood, 8), can(0.09, 0.12, 0.05, dark, [x, 0.02, z * 0.6]));
    p.push(box(0.09, 0.09, 0.86, wood, [x, 0.30, 0]), ring(r + 0.03, 0.03, dark, [x, y, 0], [0, Math.PI / 2, 0]));
  }
  for (const x of [-1.15, -0.77, -0.38, 0, 0.38, 0.77, 1.15]) p.push(ring(r - 0.01, 0.018, brass, [x, y, 0], [0, Math.PI / 2, 0]));
  p.push(...around(12, (a) => tube(Array.from({ length: 15 }, (_, i) => at(-1.5 + i * 3 / 14, a, -0.012)), 0.014, 0.014, brass, brass, 6, 28)));
  for (const s of [-1, 1]) p.push(can(0.11, 0.11, 0.07, dark, [s * 1.51, y, 0], side), ring(0.085, 0.014, brass, [s * 1.55, y, 0], [0, Math.PI / 2, 0]));
  if (done) {   // Platten, von unten nach oben angesetzt, die oberste lehnt noch daneben
    for (let row = 0; row < 8; row++) for (let k = 0; k < 3; k++) {
      const a0 = -Math.PI / 2 - 0.38 + (row % 2 ? 1 : -1) * Math.ceil(row / 2) * 0.785, x0 = -1.15 + k * 0.767;
      if ((row + k * 0.34) / 8 > done) continue;
      for (const inner of [false, true]) {   // außen lackiert, innen blankes Blech
        const g = new T.CylinderGeometry(r + (inner ? 0.006 : 0.014), r + (inner ? 0.006 : 0.014), 0.745, 10, 1, true, a0, 0.76);
        if (inner) { const n = g.index.array; for (let i = 0; i < n.length; i += 3) [n[i], n[i + 1]] = [n[i + 1], n[i]]; g.computeVertexNormals(); }
        p.push(part(g, inner ? '#6d7b80' : (row * 3 + k * 5) % 7 < 2 ? '#a9b4b6' : cream, { at: [x0 + 0.383, y, 0], turn: side }));
      }
    }
    p.push(box(0.70, 0.025, 0.42, cream, [0.2, 0.25, 0.86], [-1.15, 0.05, 0.03], 0.008), box(0.62, 0.025, 0.40, '#a9b4b6', [0.34, 0.21, 0.94], [-1.10, -0.08, -0.04], 0.008));
  }
  p.push(can(0.15, 0.18, 0.34, '#4d8fae', [-1.75, 0.17, 0.55], [0, 0, 0], 22), can(0.03, 0.03, 0.10, brass, [-1.75, 0.39, 0.55]), ring(0.05, 0.012, brass, [-1.75, 0.45, 0.55], flat),   // Pressluftflasche mit Schlauch
    tube([V(-1.75, 0.38, 0.55), V(-1.95, 0.62, 0.42), V(-1.85, 0.92, 0.14), V(-1.56, y, 0)], 0.02, 0.02, dark, dark, 7, 22));
  p.push(strut([1.75, -0.1, -0.35], [1.75, 1.72, -0.35], 0.03, steel, 8), strut([1.75, 1.72, -0.35], [1.25, 1.66, -0.10], 0.022, steel, 8), can(0.05, 0.12, 0.09, dark, [1.22, 1.60, -0.08])); light.push(can(0.09, 0.10, 0.015, '#ffe0a0', [1.22, 1.55, -0.08]));
  return { steel: p, light };
}
/** Die beiden fertigen Tanks unten am Rumpf, mit Schellen, Ventilen und Leitungen */
function saddles() {
  const p = [], light = [];
  for (const s of [-1, 1]) {
    const y = -0.50, z = s * 0.80, r = 0.225;
    p.push(part(new T.CapsuleGeometry(r, 2.5, 12, 28), '#b9601c', { at: [0.05, y, z], turn: side }));
    for (const x of [-1.05, -0.35, 0.45, 1.15]) p.push(can(r + 0.012, r + 0.012, 0.07, x === 0.45 || x === -0.35 ? cream : dark, [x, y, z], side, 28));
    for (const x of [-1.05, 1.15]) p.push(strut([x, y + 0.12, z - s * 0.12], [x, -0.10, s * 0.80], 0.032, dark, 8), strut([x, y - 0.06, z - s * 0.16], [x, -0.62, s * 0.46], 0.032, dark, 8));
    p.push(tube([V(1.36, y + 0.12, z), V(1.62, y + 0.34, z), V(1.55, -0.02, s * 0.84), V(1.45, 0.12, s * 0.80)], 0.022, 0.022, brass, brass, 8, 20));
    for (const x of [-0.68, 0.08, 0.80]) p.push(can(0.035, 0.045, 0.06, brass, [x, y + r + 0.02, z], [0, 0, 0], 12), ring(0.05, 0.011, red, [x, y + r + 0.06, z], flat));
    p.push(can(0.055, 0.055, 0.04, brass, [0.08, y + 0.03, z + s * r], flat)); light.push(part(new T.CircleGeometry(0.04, 18), '#9dffb0', { at: [0.08, y + 0.03, z + s * (r + 0.024)], turn: [0, s > 0 ? 0 : Math.PI, 0] }));
  }
  return { steel: p, light };
}
function drones() {   // drei Drohnen aus dem Bauch der Meridian, ordentlich aufgereiht
  const p = [box(2.3, 0.05, 0.12, dark, [0, 0.1, -0.2]), box(2.3, 0.05, 0.12, dark, [0, 0.1, 0.2])], light = [];
  ['#e07a2c', '#3f86c4', '#8a63c8'].forEach((color, i) => {
    const x = (i - 1) * 0.78;
    for (const z of [-0.2, 0.2]) p.push(strut([x - 0.14, 0.1, z], [x - 0.07, 0.3, z], 0.018, steel, 6), strut([x + 0.14, 0.1, z], [x + 0.07, 0.3, z], 0.018, steel, 6));
    const d = toyDrone(color); d.scale(1.25, 1.25, 1.25).rotateY(0.12).translate(x, 0.58, 0); p.push(d);
    light.push(ball(0.03, '#8dff9a', [x + 0.24, 0.16, 0.27]));
  });
  return { steel: p, light };
}
/** Lampen an einem durchhängenden Seil von a nach b. bulb(i, Ort) macht die Lampe */
function garland(a, b, sag, n, bulb) {
  const at = (t) => V(...a).lerp(V(...b), t).add(V(0, -sag * Math.sin(t * Math.PI), 0)), steel = [tube(Array.from({ length: 17 }, (_, i) => at(i / 16)), 0.011, 0.011, dark, dark, 5, 40)], light = [];
  for (let i = 1; i < n; i++) { const [body, glow] = bulb(i, at(i / n)); steel.push(...body); light.push(...glow); }
  return { steel, light };
}
function lights() {   // in der Meridian brennt wieder Licht, und eine Kette reicht bis hinüber zum Felsbogen
  return garland([0.45, 2.42, 0], [6.15, 2.42, -1.0], 0.62, 17, (i, q) => [[can(0.022, 0.030, 0.05, dark, [q.x, q.y - 0.035, q.z], [0, 0, 0], 10)], [ball(0.052, i % 3 ? '#ffc56a' : '#ffe6b0', [q.x, q.y - 0.09, q.z], [1, 1.2, 1])]]);
}
const LAMPIONS = ['#e2503a', '#f0a03a', '#3fb8a8', '#8a6be0', '#e87a9a'];
function lampions() {   // bunte Papierlaternen vom Turm bis zu einem Mast vor der Muschelbank
  const paper = (i, q) => { const c = new T.Color(LAMPIONS[i % 5]).multiplyScalar(0.8), y = q.y - 0.17, r = 0.115; return [[can(0.045, 0.045, 0.02, dark, [q.x, y + r * 0.86, q.z], [0, 0, 0], 12), can(0.045, 0.045, 0.02, dark, [q.x, y - r * 0.86, q.z], [0, 0, 0], 12), ...[-0.5, 0, 0.5].map((k) => ring(Math.sqrt(1 - k * k * 0.8) * r * 1.02, 0.004, dark, [q.x, y + k * r * 1.2, q.z], flat))], [ball(r, c, [q.x, y, q.z], [1, 0.92, 1])]]; };
  const a = garland([0.45, 2.42, 0], [3.45, 1.66, 1.35], 0.32, 8, paper), b = garland([3.45, 1.66, 1.35], [6.3, 1.72, 1.15], 0.34, 8, (i, q) => paper(i + 2, q));
  for (const [x, z, h] of [[3.45, 1.35, 1.72], [6.3, 1.15, 1.78]]) a.steel.push(strut([x, -0.1, z], [x, h, z], 0.028, wood, 8), ball(0.045, brass, [x, h + 0.02, z]), can(0.11, 0.15, 0.09, dark, [x, 0.03, z]));
  return { steel: [...a.steel, ...b.steel], light: [...a.light, ...b.light] };
}
function nook() {   // Feierabend: ein Liegestuhl, Tee, ein Buch, und für die Drohne ein Platz gleich daneben
  const p = [], light = [], cloth = ['#9c3a28', '#8f866c'];
  for (const s of [-1, 1]) p.push(strut([s * 0.27, 0.0, 0.42], [s * 0.27, 0.72, -0.34], 0.020, wood, 7), strut([s * 0.24, 0.0, -0.36], [s * 0.24, 0.46, 0.34], 0.020, wood, 7));
  p.push(strut([-0.27, 0.72, -0.34], [0.27, 0.72, -0.34], 0.020, wood, 7), strut([-0.24, 0.46, 0.34], [0.24, 0.46, 0.34], 0.020, wood, 7));
  for (let i = 0; i < 6; i++) { const sheet = new T.PlaneGeometry(0.078, 0.98, 1, 14), q = sheet.attributes.position; for (let k = 0; k < q.count; k++) { const t = q.getY(k) / 0.98 + 0.5; q.setXYZ(k, q.getX(k) + (i - 2.5) * 0.078, 0.45 + t * 0.26 - 0.20 * Math.sin(t * Math.PI), 0.33 - t * 0.66); } sheet.computeVertexNormals(); const under = sheet.clone(), n = under.index.array; for (let k = 0; k < n.length; k += 3) [n[k], n[k + 1]] = [n[k + 1], n[k]]; under.computeVertexNormals(); p.push(part(sheet, cloth[i % 2]), part(under, cloth[i % 2])); }
  p.push(can(0.27, 0.27, 0.03, wood, [0.72, 0.40, 0.05], [0, 0, 0], 24), can(0.03, 0.05, 0.40, dark, [0.72, 0.20, 0.05]), can(0.17, 0.20, 0.03, dark, [0.72, 0.01, 0.05]));   // Tischchen
  p.push(ball(0.075, '#3f7f96', [0.66, 0.49, 0.10], [1, 0.85, 1]), can(0.022, 0.05, 0.02, '#3f7f96', [0.66, 0.555, 0.10]), ball(0.012, brass, [0.66, 0.575, 0.10]), strut([0.72, 0.48, 0.13], [0.785, 0.54, 0.16], 0.011, '#3f7f96', 7), ring(0.036, 0.009, '#3f7f96', [0.585, 0.49, 0.065], [0, 0.45, 0]));   // Teekanne
  for (const [x, z] of [[0.83, 0.16], [0.86, -0.02]]) p.push(can(0.032, 0.022, 0.045, cream, [x, 0.44, z], [0, 0, 0], 14), can(0.05, 0.04, 0.008, cream, [x, 0.42, z], [0, 0, 0], 16));
  p.push(box(0.17, 0.022, 0.12, '#6b2f22', [0.68, 0.427, -0.11], [0, 0.4, 0], 0.004), box(0.16, 0.014, 0.11, '#a89c78', [0.68, 0.436, -0.108], [0, 0.4, 0], 0.003));
  p.push(can(0.05, 0.06, 0.02, dark, [0.90, 0.42, 0.06]), can(0.03, 0.055, 0.03, dark, [0.90, 0.56, 0.06])); light.push(can(0.034, 0.034, 0.10, '#ffc56a', [0.90, 0.48, 0.06]));
  p.push(can(0.30, 0.34, 0.06, dark, [1.45, 0.05, 0.15], [0, 0, 0], 26), ring(0.30, 0.018, brass, [1.45, 0.09, 0.15], flat), box(0.34, 0.09, 0.012, wood, [1.45, 0.17, 0.50], [-0.35, 0, 0]), box(0.27, 0.02, 0.006, cream, [1.45, 0.175, 0.509], [-0.35, 0, 0], 0.002)); light.push(ring(0.22, 0.012, '#7fe8ff', [1.45, 0.085, 0.15], flat));   // der Platz der Drohne, mit Namensschild
  const toy = toyDrone('#e8b42c'); toy.scale(1.05, 1.05, 1.05).rotateY(-0.7).translate(1.45, 0.36, 0.15); p.push(toy);
  return { steel: p, light };
}
function freight() {   // die ersten Lieferungen der Forschungsschiffe: gestapelte Container mit Frachtzetteln
  const p = [], light = [], one = (x, y, z, color, turn) => { const c = Math.cos(turn), s = Math.sin(turn), put = (g) => g.rotateY(turn).translate(x, y, z); p.push(put(box(1.0, 0.46, 0.50, color, [0, 0.24, 0], [0, 0, 0], 0.025))); for (let i = -4; i <= 4; i++) p.push(put(box(0.030, 0.40, 0.53, color, [i * 0.108, 0.24, 0], [0, 0, 0], 0.006))); for (const a of [-1, 1]) for (const b of [-1, 1]) for (const h of [0.03, 0.45]) p.push(put(box(0.07, 0.055, 0.07, dark, [a * 0.475, h, b * 0.235], [0, 0, 0], 0.01))); p.push(put(box(0.16, 0.12, 0.006, '#a89c78', [0.22, 0.27, 0.268], [0, 0, 0], 0.002)), put(box(0.13, 0.13, 0.006, '#d8ccaa', [-0.30, 0.27, 0.267], [0, 0, 0.785], 0.002))); return [c, s]; };
  one(0, 0, 0, '#a8462e', 0.10); one(0.12, 0.48, 0.02, '#b88a2c', -0.12); one(1.12, 0, 0.16, '#2f6a80', 0.42);
  p.push(...crate(wood).map((g) => g.scale(0.72, 0.72, 0.72).rotateY(0.5).translate(-0.86, 0, 0.30)), can(0.14, 0.14, 0.34, '#4d8fae', [-0.78, 0.17, -0.22]), ...[0.08, 0.26].map((y) => ring(0.143, 0.010, dark, [-0.78, y, -0.22], flat)));
  p.push(strut([0.12, 0.94, 0.0], [0.12, 1.22, 0.0], 0.012, dark, 6)); light.push(ball(0.045, '#ffcf8a', [0.12, 1.25, 0]), ball(0.028, '#7dffb0', [1.12, 0.52, 0.16]));
  return { steel: p, light };
}
const boulders = {};   // dieselben Brocken in allen drei Schritten
/** Hebeballon mit Leinen: top = Öse, an der die Last hängt */
function lifter(p, light, [x, top, z], bag, color) {
  const up = top + 0.42 + bag;
  for (let k = 0; k < 6; k++) { const a = k * 1.047, c = Math.cos(a), s = Math.sin(a); p.push(strut([x, top, z], [x + c * bag * 0.52, up - bag * 0.55, z + s * bag * 0.52], 0.008, rope, 4)); }
  p.push(ring(0.045, 0.014, steel, [x, top, z]), part(new T.LatheGeometry([[0.02, 1.02], [0.45, 0.92], [0.80, 0.62], [0.96, 0.22], [0.90, -0.18], [0.70, -0.45], [0.55, -0.56], [0.50, -0.55]].map(([q, h]) => new T.Vector2(q * bag, h * bag)).reverse(), 26), color, { at: [x, up, z] }), ring(0.97 * bag, 0.012, dark, [x, up + 0.18 * bag, z], flat));
  for (let k = 0; k < 8; k++) { const a = k * 0.785; p.push(tube([V(x + Math.cos(a) * 0.55 * bag, up - 0.555 * bag, z + Math.sin(a) * 0.55 * bag), V(x + Math.cos(a) * 0.975 * bag, up + 0.1 * bag, z + Math.sin(a) * 0.975 * bag), V(x + Math.cos(a) * 0.62 * bag, up + 0.83 * bag, z + Math.sin(a) * 0.62 * bag), V(x, up + 1.03 * bag, z)], 0.008, 0.008, dark, dark, 4, 9)); }
  light.push(ball(0.035, '#ff5a3a', [x, up + bag * 1.08, z]));
}
/** Der Bauplatz der Station, bevor er frei ist. stage 0: Felsen und alte Träger, 1: abgesteckt, die ersten Brocken heben ab, 2: fast alles hängt an Hebeballons */
function rubble(stage) {
  const stone = [], p = [], light = [], rnd = random(21);
  const spots = [[-1.9, 0.7, 0.62], [-0.9, -0.2, 0.92], [0.35, 0.6, 0.74], [1.3, -0.35, 0.98], [-2.4, -0.65, 0.55], [2.35, 0.55, 0.60], [0.15, -1.1, 0.70], [-1.25, 1.35, 0.40], [1.35, 1.25, 0.46], [-0.35, 1.55, 0.30]];
  spots.forEach(([x, z, r], i) => {
    const lift = stage === 2 ? (i % 5 === 4 ? -1 : [1.35, 2.1, 0.75, 2.75, 0, 1.6, 3.3, 0.5, 1.1, 0][i]) : stage === 1 && (i === 0 || i === 5) ? 0.45 + i * 0.12 : 0;
    if (lift < 0) return;
    const y = (lift ? lift : 0) + r * 0.32;
    stone.push(part((boulders[i] ??= rock(i + 3, 8)).clone(), ['#6b6252', '#5c5a50', '#756a58'][i % 3], { at: [x, y, z], scale: [r, r * 0.78, r * 0.92], turn: [rnd() * 0.5, rnd() * 6, 0] }));
    if (!lift) return;
    // Netz um den Brocken, darüber ein gelber Hebeballon
    const top = y + r * 1.25, bag = 0.30 + r * 0.42;
    for (let k = 0; k < 6; k++) { const a = k * 1.047, c = Math.cos(a), s = Math.sin(a); p.push(tube([V(x, y - r * 0.80, z), V(x + c * r * 0.95, y - r * 0.15, z + s * r * 0.92), V(x + c * r * 0.72, y + r * 0.55, z + s * r * 0.70), V(x, top, z)], 0.012, 0.012, rope, rope, 5, 12)); }
    lifter(p, light, [x, top, z], bag, i % 3 ? '#c8871f' : '#b8432e');
  });
  if (stage < 2) for (const [a, b] of [[[-2.9, 0.05, 0.1], [-1.2, 0.95, 0.4]], [[1.9, 0.05, 1.3], [3.0, 0.75, -0.2]], [[-0.4, 0.1, 1.1], [0.9, 0.6, 1.5]]]) p.push(strut(a, b, 0.055, '#6a4030', 6), ...[0.25, 0.75].map((t) => box(0.16, 0.16, 0.03, '#6a4030', a.map((v, k) => v + (b[k] - v) * t))));   // alte Träger von damals
  if (stage) for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + 0.2, x = Math.cos(a) * 3.35, z = Math.sin(a) * 2.0; p.push(strut([x, -0.1, z], [x, 0.62, z], 0.016, i % 2 ? orange : cream, 6), box(0.20, 0.12, 0.008, i % 2 ? red : orange, [x + 0.10, 0.55, z], [0, 0.2 * (i % 3), 0], 0.002)); }   // abgesteckt mit Fähnchen
  if (stage) for (const [x, z, turn, color] of [[-2.65, 1.45, 0.9, '#e07a2c'], [2.75, 1.35, -0.8, '#3f86c4']]) { const d = toyDrone(color); d.scale(1.15, 1.15, 1.15).rotateY(turn).translate(x, 0.75, z); p.push(d); }
  return { rock: stone, steel: p, light };
}
function mussels() {   // Adas Garten: Muscheln auf Gestellen
  const p = [], shells = [];
  for (let r = 0; r < 2; r++) {
    const z = r * 0.72;
    for (const x of [-1.05, 0, 1.05]) p.push(strut([x, -0.12, z], [x, 0.34, z], 0.026, wood, 7));
    p.push(box(2.3, 0.04, 0.34, wood, [0, 0.35, z]));
    for (let i = 0; i < 4; i++) shells.push(part(musselShell(), ['#b98fc9', '#7fb3c9', '#d9a08a', '#93bf9a'][(i + r) % 4], { at: [-0.83 + i * 0.55, 0.37, z + 0.02], scale: [0.72, 0.72, 0.72], turn: [0, 0.3 - i * 0.2, 0] }));
  }
  return { steel: [...p, ...shells] };
}
function shelf() {   // jede Schublade hat ihren Platz und ihr Schild
  const p = [], light = [];
  for (const x of [-0.72, 0.72]) p.push(box(0.05, 1.25, 0.46, dark, [x, 0.58, 0]));
  for (let r = 0; r < 4; r++) {
    p.push(box(1.44, 0.035, 0.46, dark, [0, 0.06 + r * 0.38, 0]));
    if (r < 3) for (let i = 0; i < 4; i++) p.push(box(0.31, 0.27, 0.4, [orange, '#4d8fae', brass, '#6f9a5b'][(i + r) % 4], [-0.525 + i * 0.35, 0.22 + r * 0.38, 0.03]), box(0.17, 0.075, 0.01, '#efe6c8', [-0.525 + i * 0.35, 0.25 + r * 0.38, 0.236], [0, 0, 0], 0.003), can(0.014, 0.014, 0.09, steel, [-0.525 + i * 0.35, 0.165 + r * 0.38, 0.245], side, 8));
  }
  light.push(box(1.2, 0.02, 0.03, '#ffe2a8', [0, 1.16, 0.2], [0, 0, 0], 0.004));
  return { steel: p, light };
}
/** Das eigene Boot, mit dem alles anfing: ein kleines Tauchboot für eine Person, Bug bei +x. lean: so liegt es im Sand */
const LEAN = [0.17, -0.10];
function skiff(lean = true) {
  const shell = '#cfd0c2', petrol = '#1f6472', coal = '#1c262c', p = [], cabin = [], light = [], glass = [], side = [Math.PI / 2, 0, 0], across = [0, 0, Math.PI / 2], up = 0.72;
  const hull = (points, color, sides = 40) => part(new T.LatheGeometry(points.map(([r, y]) => new T.Vector2(r, y)), sides), color, { at: [0, up, 0], turn: [0, 0, -Math.PI / 2] });
  p.push(hull([[0, -1.18], [0.10, -1.17], [0.24, -1.06], [0.37, -0.82], [0.455, -0.45], [0.475, -0.10], [0.475, 0.34], [0.468, 0.37]], shell), hull([[0.480, -0.30], [0.4845, -0.28], [0.4845, -0.12], [0.480, -0.10]], petrol),
    hull([[0.478, 0.33], [0.505, 0.345], [0.505, 0.415], [0.478, 0.43], [0.44, 0.43], [0.44, 0.33]], coal));
  cabin.push(hull([[0.44, 0.36], [0.34, 0.345], [0.22, 0.325], [0.10, 0.305], [0, 0.30]], '#4d534e'));
  // Rückwand: Spanten, Rohre, ein Druckmesser, die Luftflasche und ein Fach mit dem Logbuch
  for (const y of [-0.16, 0.13]) cabin.push(box(0.022, 0.028, 0.70 - Math.abs(y) * 0.5, '#6d7269', [0.352, up + y, 0], [0, 0, 0], 0.006));
  for (const [z, color] of [[-0.255, '#a8552a'], [-0.215, '#8f9a98'], [0.275, '#a8552a']]) cabin.push(tube([V(0.375, up - 0.30, z), V(0.375, up, z), V(0.372, up + 0.24, z * 0.86), V(0.36, up + 0.33, z * 0.5)], 0.011, 0.011, color, color, 7, 18));
  cabin.push(can(0.052, 0.052, 0.022, '#b08a3c', [0.368, up + 0.055, -0.235], across, 22), can(0.042, 0.042, 0.024, '#e9e2cc', [0.370, up + 0.055, -0.235], across, 22), strut([0.384, up + 0.055, -0.235], [0.384, up + 0.082, -0.215], 0.004, red, 5),
    can(0.040, 0.040, 0.25, '#c8871f', [0.40, up - 0.03, 0.245], [0, 0, 0], 16), ball(0.040, '#c8871f', [0.40, up + 0.095, 0.245]), can(0.014, 0.014, 0.05, brass, [0.40, up + 0.145, 0.245], [0, 0, 0], 8),
    box(0.05, 0.016, 0.20, wood, [0.372, up + 0.205, 0.10], [0, 0, 0], 0.004), box(0.036, 0.085, 0.026, '#7a2f22', [0.378, up + 0.256, 0.055], [0, 0, 0], 0.004), box(0.036, 0.075, 0.022, '#2c5a68', [0.378, up + 0.251, 0.084], [0, 0, 0], 0.004), box(0.036, 0.08, 0.028, '#c9b98c', [0.378, up + 0.252, 0.118], [0.16, 0, 0], 0.004));   // Rumpf, Streifen, Ring der Kuppel, Rückwand
  for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; p.push(part(cylinder(0.012, 0.012, 0.018, 6), brass, { at: [0.437, up + Math.cos(a) * 0.473, Math.sin(a) * 0.473], turn: across })); }
  glass.push(part(new T.SphereGeometry(0.455, 40, 20, 0, Math.PI * 2, 0, 1.72), '#ffffff', { at: [0.50, up, 0], turn: [0, 0, -Math.PI / 2] }));
  // Innen: Sitz, Pult mit Anzeigen, zwei Hebel
  cabin.push(box(0.09, 0.36, 0.30, '#7a3b26', [0.40, up - 0.02, 0], [0, 0, 0.18], 0.04), box(0.26, 0.08, 0.30, '#7a3b26', [0.50, up - 0.20, 0], [0, 0, 0.05], 0.03), box(0.12, 0.16, 0.44, coal, [0.72, up - 0.24, 0], [0, 0, -0.5], 0.025));
  for (const z of [-0.13, 0, 0.13]) light.push(part(cylinder(0.034, 0.034, 0.012, 16), '#ffd59a', { at: [0.692, up - 0.165, z], turn: [0, 0, 1.07] }));
  for (const z of [-0.19, 0.19]) cabin.push(strut([0.62, up - 0.25, z], [0.60, up - 0.08, z], 0.011, steel, 8), ball(0.024, red, [0.60, up - 0.07, z]));
  light.push(part(new T.SphereGeometry(0.030, 12, 8), '#ffe7bd', { at: [0.42, up + 0.33, 0] }));
  if (!lean) {   // Solange das Boot fährt, sitzt man am Steuer: im Taucheranzug mit Haube, beide Hände an den Hebeln
    const suit = '#c9622a', hood = '#22424c', skin_ = '#b98463', limb = (points, r, color) => cabin.push(tube(points.map(([x, y, z]) => V(x, up + y, z)), r, r * 0.86, color, color, 10, 18));
    cabin.push(part(new T.CapsuleGeometry(0.078, 0.15, 8, 20), suit, { at: [0.485, up - 0.045, 0], turn: [0, 0, 0.10], scale: [0.86, 1, 1.22] }), ring(0.052, 0.017, hood, [0.474, up + 0.085, 0], [Math.PI / 2, 0.1, 0]),
      part(new T.SphereGeometry(0.066, 26, 20), hood, { at: [0.478, up + 0.150, 0], scale: [1, 1.12, 0.96] }), part(new T.SphereGeometry(0.056, 24, 18), skin_, { at: [0.497, up + 0.144, 0], scale: [0.92, 1.05, 0.80] }),
      box(0.020, 0.030, 0.082, coal, [0.545, up + 0.160, 0], [0, 0, 0], 0.012), box(0.012, 0.019, 0.068, '#8fd0dc', [0.552, up + 0.160, 0], [0, 0, 0], 0.006), box(0.012, 0.022, 0.158, cream, [0.548, up - 0.055, 0], [0, 0, 0.1], 0.004));
    for (const s of [-1, 1]) {
      limb([[0.478, 0.045, s * 0.088], [0.505, -0.035, s * 0.158], [0.560, -0.075, s * 0.185], [0.598, -0.062, s * 0.190]], 0.027, suit); cabin.push(ball(0.027, hood, [0.600, up - 0.060, s * 0.190]));
      limb([[0.480, -0.135, s * 0.055], [0.590, -0.130, s * 0.075], [0.640, -0.170, s * 0.075], [0.650, -0.27, s * 0.070]], 0.038, suit);
    }
  }
  // Tauchtanks links und rechts mit Bändern, Kufen, Streben
  for (const s of [-1, 1]) {
    p.push(part(new T.CapsuleGeometry(0.165, 1.16, 8, 20), petrol, { at: [-0.12, up - 0.22, s * 0.545], turn: across }), part(new T.CapsuleGeometry(0.042, 1.72, 6, 12), coal, { at: [0.02, 0.045, s * 0.46], turn: across }));
    for (const x of [-0.52, -0.02, 0.36]) p.push(ring(0.169, 0.014, coal, [x, up - 0.22, s * 0.545], [0, Math.PI / 2, 0]));
    for (const x of [-0.55, 0.45]) p.push(strut([x, 0.06, s * 0.46], [x * 0.92, up - 0.36, s * 0.30], 0.024, steel, 9), strut([x, 0.06, s * 0.46], [x * 0.92 + 0.16, up - 0.34, s * 0.30], 0.016, steel, 8));
    // Antrieb im Schutzring
    p.push(part(new T.TorusGeometry(0.185, 0.028, 10, 32), orange, { at: [-1.02, up + 0.02, s * 0.44], turn: [0, Math.PI / 2, 0], scale: [1, 1, 2.0] }), can(0.050, 0.038, 0.24, coal, [-1.02, up + 0.02, s * 0.44], across, 14), strut([-0.80, up, s * 0.30], [-0.98, up + 0.02, s * 0.40], 0.030, steel, 9));
    for (let k = 0; k < 3; k++) p.push(strut([-1.05, up + 0.02, s * 0.44], [-1.05, up + 0.02 + Math.cos(k * 2.09) * 0.18, s * 0.44 + Math.sin(k * 2.09) * 0.18], 0.010, steel, 6));
    for (let k = 0; k < 4; k++) p.push(part(new T.BoxGeometry(0.018, 0.135, 0.055), brass, { at: [0, 0.088, 0], turn: [0, 0.6, 0] }).applyMatrix4(new T.Matrix4().makeRotationX(k * 1.571 + s)).translate(-0.94, up + 0.02, s * 0.44));
    // Scheinwerfer am Bügel über der Kuppel, Haltegriffe
    p.push(can(0.064, 0.048, 0.10, coal, [0.44, up + 0.60, s * 0.20], across, 16)); light.push(can(0.054, 0.054, 0.012, '#fff2d2', [0.496, up + 0.60, s * 0.20], across, 18));
    p.push(tube([V(-0.55, up + 0.40, s * 0.20), V(-0.52, up + 0.49, s * 0.23), V(-0.22, up + 0.52, s * 0.24), V(-0.18, up + 0.43, s * 0.20)], 0.013, 0.013, steel, steel, 7, 14));
  }
  p.push(tube([V(0.38, up + 0.36, -0.33), V(0.39, up + 0.58, -0.30), V(0.40, up + 0.60, 0), V(0.39, up + 0.58, 0.30), V(0.38, up + 0.36, 0.33)], 0.020, 0.020, orange, orange, 9, 26));
  // Luke, Halterung für die Drohne, Leitwerk, Antenne, Kiste
  p.push(can(0.185, 0.205, 0.10, coal, [0.06, up + 0.49, 0], [0, 0, 0], 28), part(new T.SphereGeometry(0.178, 28, 9, 0, Math.PI * 2, 0, 1.2), shell, { at: [0.06, up + 0.478, 0], scale: [1, 0.55, 1] }), ring(0.062, 0.013, steel, [0.06, up + 0.605, 0], flat), strut([0.06, up + 0.56, 0], [0.06, up + 0.605, 0], 0.014, steel, 7));
  for (const z of [-0.17, 0.17]) p.push(strut([-0.78, up + 0.235, z * 0.9], [-0.78, up + 0.40, z], 0.018, steel, 8), strut([-0.28, up + 0.40, z * 0.9], [-0.28, up + 0.43, z], 0.018, steel, 8));
  p.push(wing(10, 10, (t) => { const front = 0.17 - 0.12 * t; return [t * 0.42, front, front - 0.34 + 0.10 * t, 0.020, 0.020]; }).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).translate(-1.02, up + 0.12, 0));
  p.push(strut([-0.62, up + 0.36, -0.24], [-0.66, up + 1.00, -0.28], 0.008, steel, 6), ball(0.018, red, [-0.66, up + 1.01, -0.28]), box(0.34, 0.17, 0.24, wood, [0.80, 0.14, 0], [0, 0, 0], 0.02), box(0.36, 0.025, 0.05, coal, [0.80, 0.16, 0.10]), box(0.36, 0.025, 0.05, coal, [0.80, 0.16, -0.10]));
  const plain = (g) => { if (!g.attributes.color) g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(0.6), 3)); return g; };
  if (lean) for (const g of light) { const c = g.attributes.color; for (let i = 0; i < c.count; i++) c.setXYZ(i, 0.20, 0.23, 0.22); }   // kein Strom: Die Lampen sind nur noch Glas
  const out = lean ? { steel: [...p, ...cabin, ...light].map(plain), glass } : { steel: p.map(plain), cabin: cabin.map(plain), light, glass };
  if (lean) { const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(LEAN[0], 0, LEAN[1])).setPosition(0, -0.05, 0); for (const parts of Object.values(out)) for (const g of parts) g.applyMatrix4(m); }
  return out;
}
function cargo() {   // Handel: ein Container schwebt am Hebeballon herab, der andere steht schon
  const p = [], light = [ball(0.04, '#ffcf8a', [0, 2.72, 0])], hang = (x, y, color, turn) => {
    p.push(box(1.0, 0.5, 0.52, color, [x, y, 0], [0, turn, 0], 0.03));
    for (let i = -3; i <= 3; i++) p.push(box(0.035, 0.44, 0.55, color, [x + i * 0.13 * Math.cos(turn), y, -i * 0.13 * Math.sin(turn)], [0, turn, 0], 0.008));
    for (const s of [-1, 1]) for (const q of [-1, 1]) p.push(strut([x + s * 0.46 * Math.cos(turn) + q * 0.24 * Math.sin(turn), y + 0.25, -s * 0.46 * Math.sin(turn) + q * 0.24 * Math.cos(turn)], [x, y + 0.85, 0], 0.01, rope, 5));
    p.push(ring(0.06, 0.016, steel, [x, y + 0.9, 0]));
    lifter(p, light, [x, y + 0.96, 0], 0.52, '#c8871f');
  };
  hang(0, 1.75, '#c4573a', 0.35);
  p.push(box(1.0, 0.5, 0.52, '#3f7f96', [0.1, 0.24, 0.1], [0, -0.2, 0], 0.03)); for (let i = -3; i <= 3; i++) p.push(box(0.035, 0.44, 0.55, '#3f7f96', [0.1 + i * 0.13, 0.24, 0.1 + i * 0.026], [0, -0.2, 0], 0.008));
  return { steel: p, light };
}
function workbench(running) {
  const p = [box(1.5, 0.07, 0.62, wood, [0, 0.62, 0]), box(1.4, 0.04, 0.5, wood, [0, 0.2, 0])], light = [];
  for (const x of [-0.68, 0.68]) for (const z of [-0.25, 0.25]) p.push(box(0.07, 0.62, 0.07, dark, [x, 0.3, z]));
  p.push(box(1.5, 0.6, 0.03, '#5c6e72', [0, 0.98, -0.3]));   // Werkzeugwand
  for (let i = 0; i < 7; i++) p.push(strut([-0.6 + i * 0.2, 1.2, -0.27], [-0.6 + i * 0.2, 0.98 - (i % 3) * 0.05, -0.27], 0.014, i % 2 ? steel : brass, 6), box(0.07, 0.045, 0.03, i % 2 ? dark : steel, [-0.6 + i * 0.2, 1.2, -0.27]));
  p.push(box(0.2, 0.12, 0.16, '#4d8fae', [-0.5, 0.72, 0.05]), can(0.045, 0.045, 0.2, steel, [-0.5, 0.82, 0.05], side), can(0.09, 0.09, 0.05, brass, [0.5, 0.68, 0.1]), ring(0.07, 0.02, steel, [0.28, 0.68, 0.16], flat));
  for (const x of [-0.95, 0.95]) p.push(strut([x, -0.1, -0.45], [x, 1.75, -0.45], 0.028, steel, 8), strut([x, -0.1, 0.62], [x, 1.5, 0.62], 0.028, steel, 8));
  const roof = new T.PlaneGeometry(2.1, 1.25, 10, 6), r = roof.attributes.position;   // Plane über der Werkbank
  for (let i = 0; i < r.count; i++) r.setZ(i, 0.05 * Math.sin(r.getX(i) * 3) - 0.09 * (1 - (r.getX(i) / 1.05) ** 2));
  roof.computeVertexNormals();
  p.push(part(roof, '#8f5215', { at: [0, 1.64, 0.08], turn: [-Math.PI / 2 + 0.22, 0, 0] }));
  light.push(can(0.05, 0.08, 0.06, '#ffe0a0', [0, 1.38, 0.05]));
  p.push(can(0.03, 0.1, 0.07, dark, [0, 1.42, 0.05]), strut([0, 1.45, 0.05], [0, 1.58, 0.05], 0.008, dark, 5));
  if (running) p.push(can(0.16, 0.2, 0.06, dark, [1.35, 0.02, 0.1]), strut([1.35, 0, 0.1], [1.35, 1.2, 0.1], 0.05, orange, 10), strut([1.35, 1.2, 0.1], [0.62, 1.32, 0.2], 0.04, orange, 10), strut([0.62, 1.32, 0.2], [0.3, 0.98, 0.18], 0.026, steel, 8), ball(0.065, dark, [1.35, 1.2, 0.1]), ball(0.05, dark, [0.62, 1.32, 0.2]), can(0.02, 0.035, 0.1, brass, [0.28, 0.93, 0.18]));
  return { steel: p, light };
}
function drawingBoard() {   // der eigene Bauplan, groß an der Tafel
  const p = [strut([-0.62, -0.1, 0.25], [-0.5, 1.6, -0.06], 0.03, wood, 7), strut([0.62, -0.1, 0.25], [0.5, 1.6, -0.06], 0.03, wood, 7), strut([0, -0.1, -0.6], [0, 1.45, -0.08], 0.026, wood, 7), box(1.56, 1.05, 0.04, '#16457a', [0, 1.05, 0.06], [-0.18, 0, 0]), box(1.64, 0.05, 0.08, wood, [0, 0.52, 0.18])];
  const line = (x0, y0, x1, y1) => { const a = V(x0, y0, 0.026), b = V(x1, y1, 0.026), g = part(new T.BoxGeometry(a.distanceTo(b), 0.011, 0.006), '#bfe4ff', { at: a.clone().lerp(b, 0.5).toArray(), turn: [0, 0, Math.atan2(y1 - y0, x1 - x0)] }); return g.rotateX(-0.18).translate(0, 1.05, 0.06); };
  // Die Station von der Seite, genau wie sie einmal dasteht, darüber die Wellen mit dem Schiff, unten Maß und Schriftfeld
  const k = 0.198, light = plan().map(([a, b, c, d]) => line(a * k, b * k - 0.30, c * k, d * k - 0.30));
  for (let i = 0; i < 16; i++) { const wave = (x) => 0.415 + 0.012 * Math.sin(x * 34), x = -0.7 + i * 0.0875; light.push(line(x, wave(x), x + 0.0875, wave(x + 0.0875))); }
  light.push(line(0.24, 0.43, 0.50, 0.43), line(0.24, 0.43, 0.20, 0.475), line(0.50, 0.43, 0.54, 0.475), line(0.20, 0.475, 0.54, 0.475), line(0.33, 0.475, 0.33, 0.51), line(0.33, 0.51, 0.42, 0.51), line(0.42, 0.51, 0.42, 0.475));
  for (let i = 0; i < 5; i++) light.push(line(0.46, 0.40 - i * 0.075, 0.46, 0.365 - i * 0.075));   // das Seil, an dem die Räume herunterkommen
  light.push(line(-0.69, -0.40, 0.30, -0.40), line(-0.69, -0.385, -0.69, -0.415), line(0.30, -0.385, 0.30, -0.415), line(0.44, -0.375, 0.70, -0.375), line(0.44, -0.475, 0.70, -0.475), line(0.44, -0.375, 0.44, -0.475), line(0.70, -0.375, 0.70, -0.475), line(0.48, -0.41, 0.64, -0.41), line(0.48, -0.44, 0.58, -0.44));
  return { steel: p, light };
}
function site() {   // der freigeräumte Platz für die Station
  const p = [], light = [];
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, x = Math.cos(a) * 3.7, z = Math.sin(a) * 2.2; p.push(can(0.09, 0.13, 0.16, dark, [x, 0.05, z], [0, 0, 0], 10), can(0.07, 0.09, 0.05, orange, [x, 0.15, z], [0, 0, 0], 10)); light.push(ball(0.05, i % 2 ? '#ffd48a' : '#7fe8ff', [x, 0.21, z])); }
  // Das Schiff über uns leuchtet herunter, vier Seile mit Haken warten schon auf die Räume
  const beam = [];
  for (const [x, z, sx] of [[-2.25, 0.35, -0.9], [0, -0.45, 0.2], [2.3, 0.40, 1.0]]) {
    const cone = part(new T.CylinderGeometry(0.16, 1.15, 13, 48, 24, true), '#ffeec8', { at: [x + sx * 0.5, 6.4, z - 0.6], turn: [0.09, 0, sx * 0.075] }), { position, color } = cone.attributes;
    for (let i = 0; i < position.count; i++) {   // Wasser schluckt Licht: Nach unten wird es schwächer und kühler
      const y = T.MathUtils.clamp(position.getY(i) / 13, 0, 1), k = 0.16 + 0.62 * y ** 1.5;
      color.setXYZ(i, k * (0.62 + 0.38 * y), k * (0.92 + 0.02 * y), k * (0.90 - 0.12 * y));
    }
    beam.push(cone);
    p.push(tube([V(x, 1.5, z), V(x + 0.05, 5, z - 0.1), V(x + sx * 0.4, 13, z - 0.6)], 0.030, 0.030, rope, '#b3a987', 8, 30), can(0.07, 0.09, 0.16, orange, [x, 1.46, z]), ring(0.075, 0.022, steel, [x, 1.28, z], [0, 0.4, 0], 5.0));
    light.push(ball(0.045, '#ff8a5a', [x, 1.60, z + 0.05]));
  }
  p.push(...Array.from({ length: 3 }, (_, i) => ring([1.32, 0.86, 0.78][i], 0.022, orange, [[0, 2.3, -2.25][i], 0.05, [-0.4, 0.38, 0.32][i]], flat)), ...[0, 1, 2, 3].map((i) => box(0.9, 0.05, 0.16, '#5d6d73', [-0.6 + i * 0.4, 0.04 + i * 0.05, 1.75], [0, 0.08 * i, 0])));   // hier kommt jeder Raum hin
  return { steel: p, light, beam };
}

/** Was auch als Tuschezeichnung im Logbuch steht, siehe packaging/drawings.mjs. Nach einer Änderung hier die Zeichnung neu machen. */
export const YARD = { lantern, plans, posts, yard: yardFrame, buoy: radioBuoy, tank: () => tank(0.55), tanks: saddles, shelf, cargo, bench: () => workbench(true), oldbench: () => workbench(false), board: drawingBoard };

// ------------------------------------------------------------------------------------------------ Was am Boot hängt
const deck = {
  weeds: () => { const p = []; const rnd = random(5); for (let i = 0; i < 15; i++) { const x = -2.4 + i * 0.35, tall = rnd(), a = Math.abs(x) < 1.75 ? -0.15 - Math.abs(tall - 0.45) * 1.1 : (tall - 0.45) * 1.5; p.push(grown(i % 3 ? grass(i % 2 + 3) : branching(i + 2, { depth: 3 }), i % 3 ? '#4f8a35' : '#7a7a46', ...skin(x, a, -0.03), 0.55 + rnd() * 0.5, [a * 0.9, rnd() * 6, 0])); } return { stone: p }; },
  crust: () => ({ stone: [grown(sponge(4), '#c9983a', ...skin(2.1, 0.5), 0.75, [0.5, 0, -0.2]), grown(anemone(), '#c86a9a', ...skin(-1.95, 0.35), 0.8, [0.35, 0, 0.2]), grown(branching(6), '#c9583a', 0.45, 1.5, 0.35, 0.55, [0.4, 0, 0]), grown(sponge(9), '#8a63b8', ...skin(1.5, -0.2), 0.7)] }),
  hatchOpen: () => ({ steel: [can(0.24, 0.26, 0.05, dark, [0.45, 1.585, 0]), can(0.23, 0.23, 0.05, brass, [0.12, 1.82, 0], [0, 0, 1.25]), ring(0.08, 0.014, steel, [0.09, 1.86, 0], [0, 1.571, 0.32])], light: [can(0.2, 0.2, 0.01, '#ffc56a', [0.45, 1.615, 0])] }),
  chain: () => { const steel = [], light = [], at = (i) => V(-2.0 + i * 0.36, 1.16 - 0.05 * Math.sin((i % 3) * 1.05), 0.3); steel.push(tube(Array.from({ length: 13 }, (_, i) => at(i)), 0.008, 0.008, dark, dark, 5, 48)); for (let i = 0; i < 13; i++) { const q = at(i); light.push(ball(0.034, i % 2 ? '#ffc56a' : '#ffe6b0', [q.x, q.y - 0.045, q.z])); } return { steel, light }; },
  antenna: () => ({ steel: [strut([0.1, 1.5, -0.12], [0.1, 3.1, -0.12], 0.018, steel, 7), ...[2.4, 2.7, 2.95].map((y, i) => strut([0.1, y, -0.42 + i * 0.07], [0.1, y, 0.18 - i * 0.07], 0.009, steel, 5)), strut([0.1, 2.9, -0.12], [-1.9, 0.9, 0.1], 0.005, rope, 4), strut([0.1, 2.9, -0.12], [2.3, 0.7, 0.05], 0.005, rope, 4)], light: [ball(0.045, '#ff5a40', [0.1, 3.14, -0.12])] }),
  patches: () => { const p = []; for (const [x, a, w, h] of [[-1.95, 0.75, 0.4, 0.34], [1.78, 0.5, 0.36, 0.3], [2.3, 1.0, 0.3, 0.32]]) { const q = skin(x, a, 0.012), t = [a - Math.PI / 2, 0, 0]; p.push(box(w, h, 0.03, '#66747a', q, t, 0.02)); for (let i = 0; i < 8; i++) { const u = (i % 4 - 1.5) / 1.6 * w * 0.5, v = (i < 4 ? 0.42 : -0.42) * h; p.push(part(new T.SphereGeometry(0.014, 8, 6), steel, { at: [q[0] + u, q[1] + v * Math.sin(a), q[2] - v * Math.cos(a) + 0.016] })); } } return { steel: p }; },
  dish: () => ({ steel: [strut([0.95, 1.5, -0.1], [0.95, 1.95, -0.1], 0.03, steel, 8), ring(0.05, 0.016, dark, [0.95, 1.95, -0.1], flat)] }),
  flags: () => { const p = [], colors = [red, cream, '#3f86c4', brass, '#6f9a5b', cream, red, '#3f86c4', brass]; const from = V(0.8, 2.45, 0.02), to = V(3.0, 0.62, 0.05), at = (t) => from.clone().lerp(to, t).add(V(0, -0.22 * Math.sin(t * Math.PI), 0)); p.push(tube(Array.from({ length: 9 }, (_, i) => at(i / 8)), 0.006, 0.006, rope, rope, 5, 20)); colors.forEach((color, i) => { const q = at((i + 0.8) / 10.2); p.push(part(new T.BoxGeometry(0.17, 0.15, 0.01), color, { at: [q.x, q.y - 0.09, q.z], turn: [0, 0.25 * Math.sin(i * 2), -0.66 + 0.9 * i / 9 * 0.4] })); }); return { steel: p }; },
  searchlight: () => ({ steel: [strut([0.45, 1.55, 0.3], [0.45, 1.78, 0.34], 0.03, dark, 8), can(0.14, 0.1, 0.2, brass, [0.5, 1.88, 0.38], [1.1, 0, -0.5])], light: [can(0.125, 0.125, 0.012, '#fff4d8', [0.555, 1.93, 0.475], [1.1, 0, -0.5])] }),
};

/** Alles, was dazukommt: from/to = ab und bis vor welchem Abschnitt, make = Form, at = Platz neben dem Boot (x längs, z zur Kamera). Ohne at hängt es am Boot. */
export const CHAPTERS = ['first_run', 'first_move', 'ask', 'first_drill', 'edge', 'first_crystal', 'counting', 'part_nodules', 'first_signal', 'ping', 'directions', 'second_drone',
  'radio_2', 'cut', 'radio_3', 'places', 'mussel_bed', 'own_file', 'trade', 'ask_name', 'part_pearls', 'first_part', 'blueprint', 'part_make'];
const when = (key) => CHAPTERS.indexOf(key);
const THINGS = [
  { to: 'counting', make: deck.weeds, old: true }, { to: 'cut', make: deck.crust, old: true },
  { to: 'part_nodules', make: skiff, at: [3.88, 2.82], turn: -0.45 },   // danach steht dort das Gestell für die Funkboje
  { from: 'first_move', make: lantern, at: [3.5, 1.0], turn: 2.6 },
  { from: 'counting', make: deck.hatchOpen }, { from: 'first_drill', to: 'own_file', make: plans, at: [1.2, 1.75], turn: 0.3 },
  { from: 'edge', make: floodlight, at: [-0.4, 2.7], turn: 0.1, size: 0.66 }, { from: 'edge', make: posts, at: [-3.1, 3.5], turn: 0.06, size: 0.9 },
  { from: 'first_crystal', make: crystals, at: [2.45, 1.75], turn: 0.4 },
  { from: 'counting', make: deck.chain },
  { from: 'counting', to: 'first_signal', make: lights, at: [0, 0] },
  { from: 'part_nodules', to: 'first_signal', make: yardFrame, at: [4.0, 2.35], turn: 0.3, size: 1.2 },
  { from: 'part_nodules', to: 'first_signal', make: wreckage, at: [5.05, 1.30], turn: 0.5 },
  { from: 'first_signal', make: radioBuoy, at: [-2.6, 1.7] }, { from: 'first_signal', make: deck.antenna },
  { from: 'ping', make: deck.dish },
  { from: 'directions', to: 'radio_3', make: () => tank(0), at: [4.75, 0.55], turn: -0.5, size: 0.9 },
  { from: 'radio_3', to: 'places', make: () => tank(0.55), at: [4.75, 0.55], turn: -0.5, size: 0.9 },
  { from: 'places', make: saddles },
  { from: 'second_drone', make: drones, at: [-1.35, 1.65], turn: 0.05, size: 0.85 },
  { from: 'radio_2', make: deck.patches },
  { from: 'mussel_bed', make: mussels, at: [4.5, 0.5], turn: -0.12, size: 0.95 },
  { from: 'own_file', make: shelf, at: [1.15, 1.75], turn: 0.12 },
  { from: 'trade', make: cargo, at: [-3.6, 2.1], turn: 0.2, size: 0.9 },
  { from: 'trade', to: 'blueprint', make: freight, at: [5.15, 2.45], turn: 0.32, size: 0.92 },
  { from: 'ask_name', make: deck.flags }, { from: 'ask_name', to: 'first_part', make: lampions, at: [0, 0] }, { from: 'part_make', make: lampions, at: [0, 0] },
  { from: 'ask_name', to: 'blueprint', make: nook, at: [2.35, 3.15], turn: 0.32, size: 1.05 },
  { from: 'part_pearls', to: 'first_part', make: () => rubble(0), station: true }, { from: 'first_part', to: 'blueprint', make: () => rubble(1), station: true }, { from: 'blueprint', to: 'part_make', make: () => rubble(2), station: true },
  { from: 'part_pearls', to: 'first_part', make: () => workbench(false), at: [0.5, 3.1], turn: 0.1 },
  { from: 'first_part', make: () => workbench(true), at: [0.5, 3.1], turn: 0.1, sparks: [0.28, 0.9, 0.18] },
  { from: 'blueprint', make: drawingBoard, at: [2.75, 3.0], turn: -0.15, size: 0.95 }, { from: 'blueprint', make: deck.searchlight },
  { from: 'part_make', make: site, station: true },
];
// Wie der Rumpf aussieht: [Abschnitt, Bewuchs, Rost, neue Farbe, Schräglage, brennende Bullaugen]. Dazwischen wird gemittelt.
const HULL = [['first_run', 1, 1, 0, 1, 0], ['ask', 0.95, 1, 0, 1, 1], ['counting', 0.7, 0.95, 0, 0.95, 2], ['directions', 0.45, 0.85, 0, 0.85, 2], ['cut', 0.12, 0.7, 0.18, 0.75, 4],
  ['places', 0.05, 0.5, 0.35, 0.6, 5], ['mussel_bed', 0, 0.35, 0.5, 0.15, 5], ['first_part', 0, 0.12, 0.85, 0.05, 5], ['blueprint', 0, 0, 1, 0, 5], ['part_make', 0, 0, 1, 0, 5]].map(([key, ...v]) => [when(key), ...v]);
const SHINE = [3, 1, 0, 4, 2];   // in dieser Reihenfolge gehen die Bullaugen an
function hullAt(chapter) {
  const next = HULL.findIndex(([at]) => at >= chapter), b = HULL[next < 0 ? HULL.length - 1 : next], a = HULL[Math.max(0, next - 1)], t = b[0] === a[0] ? 1 : T.MathUtils.clamp((chapter - a[0]) / (b[0] - a[0]), 0, 1);
  const [moss, rust, paint, tilt] = [1, 2, 3, 4].map((i) => a[i] + (b[i] - a[i]) * t);
  return { moss, rust, paint, tilt, lit: t < 1 ? a[5] : b[5], name: Number(chapter >= when('ask')), flood: Number(chapter >= when('edge')), spin: Number(chapter >= when('first_part')) };
}
/** Der Schriftzug am Rumpf, von Hand gemalte Schiffsbuchstaben */
function nameplate() {
  const c = Object.assign(document.createElement('canvas'), { width: 1024, height: 160 }), g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 160);
  g.fillStyle = '#fff'; g.font = '700 128px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.letterSpacing = '26px'; g.fillText('MERIDIAN', 525, 86);
  // Grün: derselbe Schriftzug etwas dicker. Das wird die Kante rundherum, damit er auf Rost und auf frischer Farbe zu lesen ist
  const thin = g.getImageData(0, 0, 1024, 160); g.strokeStyle = '#fff'; g.lineWidth = 13; g.lineJoin = 'round'; g.strokeText('MERIDIAN', 525, 86);
  const bold = g.getImageData(0, 0, 1024, 160); for (let i = 0; i < bold.data.length; i += 4) bold.data[i] = thin.data[i];
  g.putImageData(bold, 0, 0);
  const map = new T.CanvasTexture(c); map.anisotropy = 8;
  return map;
}

const GROW = 1.6;   // so viele Sekunden braucht etwas Neues, bis es steht
export class Meridian {
  /** env: die Umgebung mit height, group und den gemeinsamen Materialien. at: Platz, station: Platz der Station */
  constructor(env, [x, z], station, turn) {
    Object.assign(this, { env, x, z, station, turn, chapter: null, now: hullAt(0), t: 1, news: [] });
    this.look = { uMoss: { value: 1 }, uRust: { value: 1 }, uPaint: { value: 0 }, uFray: { value: 0 }, uName: { value: 0 }, uFlood: { value: 0 }, uWet: { value: 0 }, tName: { value: nameplate() } };
    this.hull = seaMaterial(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.35 }), { relief: true, uniforms: this.look, vertexHead: 'varying vec3 vPart;', vertex: 'vPart = position;',
      fragmentHead: 'varying vec3 vPart; uniform float uMoss, uRust, uPaint, uFray, uName, uFlood, uWet; uniform sampler2D tName;', fragment: /* glsl */`
      { float up = nw.y, a = atan(vPart.z, vPart.y), body = step(length(vPart.yz), 0.9); vec3 plain = nw; vec2 r = rockRelief(vPart * 0.72, nw, mix(0.22, 0.65, uRust));   // am Boot festgemacht, denn es bewegt sich auch
        // Neue Farbe wächst vom Bug nach hinten: unten Rostschutz, darüber ein heller Streifen, oben Creme. Der Turm wird orange
        float front = smoothstep(-0.25, 0.25, (vPart.x + 3.4) / 6.8 - 1.0 + uPaint * 1.5 - 0.25 + (r.y - 0.5) * 0.35) * step(0.001, uPaint);
        front *= 1.0 - smoothstep(0.0, 0.22, uFray * 1.25 - 0.22 - (r.y * 0.62 + r.x * 0.38) * 0.98 + 0.10 * up);   // im Zeitraffer blättert sie in Flecken ab
        nw = normalize(mix(nw, plain, front * 0.85));
        vec3 fresh = mix(vec3(0.20, 0.036, 0.020), vec3(0.255, 0.222, 0.160), smoothstep(-0.205, -0.19, vPart.y));
        fresh = mix(mix(vec3(0.33, 0.120, 0.018), fresh, body), vec3(0.42, 0.150, 0.022), body * smoothstep(0.012, 0.0, abs(vPart.y + 0.15) - 0.042));
        vec3 painted = mix(diffuseColor.rgb, fresh, step(0.12, diffuseColor.r - diffuseColor.b));
        vec3 old = diffuseColor.rgb * vec3(0.55, 0.62, 0.66);
        float worn = smoothstep(0.35, 0.65, r.y + (r.x - 0.5) * 0.5) * mix(0.25, 1.0, uRust);
        old = mix(old, vec3(0.20, 0.075, 0.028) * (0.4 + r.x * 1.3), worn * 0.75);
        diffuseColor.rgb = mix(old, painted * (0.86 + 0.2 * r.x), front);
        worn *= 1.0 - front;
        // Schweißnähte und Nieten im Blech
        float seam = min(abs(fract(vPart.x * 1.45 + 0.2) - 0.5) / 1.45, abs(fract(a * 1.27) - 0.5) * 0.63);
        diffuseColor.rgb *= 1.0 - 0.38 * smoothstep(0.012, 0.003, seam) * body;
        // Der Name über den Bullaugen
        vec2 uv = vec2((vPart.x + 1.30) / 2.6, (0.98 - a) / 0.34);
        vec2 ink = body * step(0.0, vPart.z) * step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0) * texture2D(tName, uv).rg * uName;
        float wipe = body * smoothstep(1.55, 1.15, length(vec2(vPart.x * 0.95, (a - 0.81) * 3.2))) * uName;   // hier wurde gewischt
        float moss = smoothstep(0.35, 0.9, up + (r.x - 0.5) * 0.7 + (uMoss - 1.0) * 1.1) * (1.0 - wipe) * step(0.01, uMoss);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.125, 0.070) * (0.5 + r.x), moss * 0.72);
        // Helle Buchstaben auf Rost, dunkle auf neuer Farbe, dazwischen nichts Halbes. Der Name kommt zuletzt: Kein Moos und kein Rost deckt ihn zu
        float navy = smoothstep(0.42, 0.58, front);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb * 0.42, vec3(0.42, 0.37, 0.27), navy), ink.g * mix(0.85, 0.25, navy));
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.70, 0.62, 0.43), vec3(0.006, 0.020, 0.042), navy), ink.r * (0.86 + 0.14 * r.x));
        moss *= 1.0 - ink.g; worn *= 1.0 - ink.r * 0.8;
        metalnessFactor *= 1.0 - max(worn, moss); roughnessFactor = mix(mix(0.5, 0.34, front), 0.95, max(worn, moss));
        // Die Scheinwerfer im Hof strahlen den Rumpf von vorn an
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1.25, 1.05, 0.72) * mix(0.62, 0.4, front) * uFlood * max(0.0, nw.z * 0.8 + 0.25) * smoothstep(3.1, 0.3, length(vec2(vPart.x + 0.4, vPart.y * 1.3))) * 0.8;
        diffuseColor.rgb *= 1.0 - 0.22 * uWet; roughnessFactor = mix(roughnessFactor, 0.13, uWet * 0.8); }` });
    this.fittings = seaMaterial(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.45 }), { relief: true, uniforms: this.look, vertexHead: 'varying vec3 vPart;', vertex: 'vPart = position;',   // wie env.steel, nur am Boot festgemacht
      fragmentHead: 'varying vec3 vPart; uniform float uWet;', fragment: '{ vec2 r = rockRelief(vPart, nw, 0.12); diffuseColor.rgb *= (0.55 + 0.7 * r.x) * (1.0 - 0.2 * uWet); roughnessFactor = mix(roughnessFactor, 0.12, uWet * 0.8); }' });
    const boat = this.boat = new T.Group(), yard = this.yard = new T.Group();
    this.tower = [x + 0.45 * Math.cos(turn), env.height(x, z) + 0.62 + 1.75, z - 0.45 * Math.sin(turn)];   // Spitze des Turms, siehe frameField in scene.js
    const ship = new T.Mesh(weld(submarine()), this.hull);
    this.lamps = { uTone: { value: [0, 0, 0, 0, 0] }, uCrew: { value: 0 } };
    this.glass = new T.Mesh(panes(), cabins(this.lamps));
    this.tones = Array.from({ length: 5 }, () => ({ now: 0, goal: 0 }));
    ship.receiveShadow = true;
    boat.add(ship, this.glass);
    this.ground = env.height(x, z) + 0.62;
    boat.position.set(x, this.ground, z);
    yard.position.set(x, 0, z);
    yard.rotation.y = turn;
    env.group.add(boat, yard);
    // Fest gebaut ist alles Alte in je einem Netz pro Material, Neues wächst daneben kurz heran und kommt dann dazu
    this.materials = { steel: env.steel, rust: env.rust, light: env.light, stone: env.coral, beam: this.shine(), glass: new T.MeshStandardMaterial({ color: '#8fd0dc', transparent: true, opacity: 0.20, roughness: 0.04, metalness: 0.1, envMapIntensity: 3, depthWrite: false }), rock: seaMaterial(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), env.stone) };
    this.fixed = Object.fromEntries(['boat', 'yard'].map((where) => [where, Object.fromEntries(Object.keys(this.materials).map((name) => {
      const mesh = new T.Mesh(new T.BufferGeometry(), this.paint(name, where));
      mesh.castShadow = false; mesh.receiveShadow = name !== 'light' && name !== 'beam' && name !== 'glass'; mesh.renderOrder = name === 'beam' || name === 'glass' ? 4 : 0; mesh.visible = false;
      this[where].add(mesh);
      return [name, mesh];
    }))]));
    const p = [], dish = new T.SphereGeometry(0.3, 28, 10, 0, 6.2832, 0, 1.05);   // die drehende Sonarschüssel
    p.push(part(dish, cream, { at: [0, 0.18, 0.2], turn: [-1.25, 0, 0] }), strut([0, 0, 0], [0, 0.2, 0], 0.025, dark, 8), strut([0, 0.2, 0], [0, 0.28, 0.34], 0.012, steel, 6), ball(0.035, orange, [0, 0.29, 0.37]));
    this.dish = new T.Mesh(weld(T.mergeGeometries(p)), this.fittings);
    this.dish.position.set(0.95, 1.95, -0.1);
    boat.add(this.dish);
    const blades = [ball(0.1, brass, [0, 0, 0], [1.3, 1, 1])];
    for (let i = 0; i < 5; i++) blades.push(part(new T.BoxGeometry(0.05, 0.46, 0.17), brass, { at: [0, 0.24, 0], turn: [0, 0.6, 0] }).applyMatrix4(new T.Matrix4().makeRotationX(i * 1.2566)));
    this.propeller = new T.Mesh(weld(T.mergeGeometries(blades)), this.fittings);
    this.propeller.position.set(-3.37, 0, 0);
    boat.add(this.propeller);
    this.show();
  }

  /** Lichtkegel: oben hell, nach unten und zum Rand hin aufgelöst */
  shine() {
    return new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexColors: true, uniforms: { uTime: uniforms.uTime, uPower: { value: 1 } },
      vertexShader: /* glsl */`varying vec3 vTone, vAt; varying float vEdge;
        void main() { vTone = color; vAt = (modelMatrix * vec4(position, 1.0)).xyz; vEdge = abs(dot(normalize((modelMatrix * vec4(normal, 0.0)).xyz), normalize(cameraPosition - vAt))); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }`,
      fragmentShader: /* glsl */`varying vec3 vTone, vAt; varying float vEdge; uniform float uTime, uPower;
        void main() { float dust = 0.82 + 0.18 * sin(vAt.x * 5.0 + vAt.y * 1.7 - uTime * 0.5) * sin(vAt.z * 4.0 + vAt.y * 2.3 + uTime * 0.4); gl_FragColor = vec4(vTone * uPower * 0.21 * pow(smoothstep(0.0, 1.0, vEdge), 1.7) * smoothstep(-0.6, 1.8, vAt.y) * dust, 1.0); }` });
  }

  /** Formen einer Sache, fertig verschoben: am Boot, im Hof oder am Platz der Station */
  shapes(thing) {
    if (thing.shapes) return thing.shapes;
    const made = thing.make(), out = {}, c = Math.cos(this.turn), s = Math.sin(this.turn);
    let x = 0, z = 0, y = 0;
    if (thing.station) { const dx = this.station[0] - this.x, dz = this.station[1] + 0.4 - this.z; x = dx * c - dz * s; z = dx * s + dz * c; } else if (thing.at) [x, z] = thing.at;
    if (thing.at || thing.station) y = this.env.height(this.x + x * c + z * s, this.z - x * s + z * c);
    thing.where = thing.at || thing.station ? 'yard' : 'boat';
    thing.root = [x, y, z];
    for (const [name, parts] of Object.entries(made)) if (parts.length) out[name] = weld(T.mergeGeometries(place(parts.map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => { g.deleteAttribute('uv'); return g; }), x, z, { turn: thing.turn ?? 0, size: thing.size ?? 1, y })));
    thing.shapes = out;
    return out;
  }

  paint(name, where) { return where === 'boat' && name === 'steel' ? this.fittings : this.materials[name]; }

  build(things) {
    for (const where of ['boat', 'yard']) for (const [name, mesh] of Object.entries(this.fixed[where])) {
      const parts = things.map((thing) => [this.shapes(thing)[name], thing.where]).filter(([g, at]) => g && at === where).map(([g]) => g);
      mesh.geometry.dispose();
      mesh.visible = parts.length > 0;
      mesh.geometry = parts.length ? T.mergeGeometries(parts) : new T.BufferGeometry();
    }
  }

  /** Beim ersten Mal steht gleich alles, danach wächst das Neue heran. Gibt true zurück, wenn es etwas zu sehen gibt. */
  set(chapter) {
    if (chapter === this.chapter) return false;
    const first = this.chapter === null, has = (at) => THINGS.filter(({ from, to }) => (!from || when(from) <= at) && (!to || when(to) > at)), after = has(chapter), before = first ? after : has(this.chapter);
    this.finish();
    this.from = structuredClone(this.now);
    this.to = hullAt(chapter);
    this.chapter = chapter;
    this.t = first ? 1 : 0;
    const old = after.filter((thing) => before.includes(thing));
    this.build(first ? after : old);
    this.after = after;
    this.news = first ? [] : after.filter((thing) => !before.includes(thing)).flatMap((thing) => Object.entries(this.shapes(thing)).map(([name, g]) => {
      const mesh = new T.Mesh(g.clone().translate(...thing.root.map((v) => -v)), this.paint(name, thing.where));
      mesh.position.set(...thing.root);
      mesh.scale.setScalar(0.001);
      this[thing.where].add(mesh);
      return mesh;
    }));
    this.sparks = after.find((thing) => thing.sparks);
    this.spot = null;
    // Wohin die Kamera schaut, wenn sie Neues zeigt: zwischen das Boot und das, was dazukam
    const fresh = after.findLast((thing) => !before.includes(thing) && thing.where === 'yard')?.root ?? [0.3, 0, 0.6], c = Math.cos(this.turn), s = Math.sin(this.turn), [x, z] = [fresh[0] * 0.62, fresh[2] * 0.62];
    this.focus = [this.x + x * c + z * s, this.ground + 0.35, this.z - x * s + z * c];
    if (first) { this.now = structuredClone(this.to); this.show(); }
    this.ahead(has(chapter + 1).filter((thing) => !thing.shapes));
    return !first;
  }

  /** Was der nächste Abschnitt bringt, entsteht schon vorher, Stück für Stück in ruhigen Momenten. Sonst stockt das Bild, wenn es so weit ist. */
  ahead(things) {
    clearTimeout(this.later);
    if (!things.length) return;
    this.later = setTimeout(() => (globalThis.requestIdleCallback ?? ((run) => run()))(() => { this.shapes(things[0]); this.ahead(things.slice(1)); }), 1500);
  }

  /** Neues ist fertig gewachsen und kommt zum festen Netz */
  finish() {
    if (!this.news.length) return;
    for (const mesh of this.news) { mesh.removeFromParent(); mesh.geometry.dispose(); }
    this.news = [];
    this.build(this.after);
  }

  show() {
    const { now, look, boat } = this;
    look.uMoss.value = now.moss; look.uRust.value = now.rust; look.uPaint.value = now.paint; look.uName.value = now.name; look.uFlood.value = now.flood;
    boat.rotation.set(-0.16 * now.tilt, this.turn, 0.09 * now.tilt);
    boat.position.set(this.x, this.ground + 0.12 * (1 - now.tilt), this.z);
    this.lamps.uCrew.value = Number(this.chapter >= when('counting'));   // ab da wohnt jemand an Bord
    SHINE.forEach((i, k) => { this.tones[i].goal = Number(k < now.lit); });
    this.dish.visible = this.chapter >= when('ping');
    this.propeller.visible = now.spin > 0;
  }

  update(time, dt, reduced) {
    if (this.t < 1) {
      this.t = Math.min(1, this.t + dt / 3);
      const k = this.t * this.t * (3 - 2 * this.t);
      for (const key of Object.keys(this.now)) this.now[key] = key === 'lit' ? (this.t > 0.5 ? this.to.lit : this.from.lit) : this.from[key] + (this.to[key] - this.from[key]) * k;
      this.show();
      const grow = Math.min(1, this.t * 3 / GROW), size = reduced ? 1 : 1 + 2.2 * (grow - 1) ** 3 + 1.2 * (grow - 1) ** 2;   // schwingt ein wenig über
      for (const mesh of this.news) mesh.scale.setScalar(Math.max(0.001, size));
      if (grow === 1) this.finish();
    }
    // Bullaugen: Am Anfang flackert nur der Notstrom, mit den Kristallen brennt das Licht ruhig
    const weak = this.chapter < when('counting') && Math.sin(time * 1.7) + Math.sin(time * 4.1) > 1.55 ? 0.2 : 1;
    this.tones.forEach((tone, i) => {
      tone.now += (tone.goal * weak - tone.now) * Math.min(1, dt * 9);
      this.lamps.uTone.value[i] = tone.now;
    });
    if (this.dish.visible) this.dish.rotation.y = time * 0.7;
    if (this.propeller.visible) this.propeller.rotation.x = time * 1.6;
  }

  /** Für den Film am Anfang (prologue.js): Tang und Krusten am Rumpf einzeln, damit sie wachsen können. young() räumt sie wieder weg */
  old() {
    const things = this.after.filter((thing) => thing.old);
    this.build(this.after.filter((thing) => !thing.old && thing.make !== skiff));
    return things.flatMap((thing) => Object.entries(this.shapes(thing)).map(([name, g]) => { const mesh = new T.Mesh(g, this.paint(name, 'boat')); this.boat.add(mesh); return mesh; }));
  }
  young(meshes) { for (const mesh of meshes) mesh.removeFromParent(); this.build(this.after); }

  /** Das eigene Boot als bewegliche Gruppe. home: sein Platz, lean: wie es dort liegt */
  loose() {
    const thing = THINGS.find(({ make }) => make === skiff), [x, , z] = this.shapes(thing) && thing.root, c = Math.cos(this.turn), s = Math.sin(this.turn), group = new T.Group(), lamps = this.materials.light.clone(), glow = { value: 0 };
    // Innen brennt eine kleine Lampe über dem Sitz
    const cabin = seaMaterial(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), { uniforms: { uCabin: glow }, vertexHead: 'varying vec3 vPart, vFace;', vertex: 'vPart = position; vFace = normal;', fragmentHead: 'varying vec3 vPart, vFace; uniform float uCabin;',
      fragment: '{ vec3 to = vec3(0.60, 1.03, 0.0) - vPart; float far = dot(to, to); totalEmissiveRadiance += diffuseColor.rgb * vec3(2.3, 1.55, 0.85) * uCabin * (0.12 + max(0.0, dot(normalize(vFace), to / sqrt(far)))) / (0.45 + far * 5.0); }' });
    for (const [name, parts] of Object.entries(skiff(false))) {
      const mesh = new T.Mesh(weld(T.mergeGeometries(parts.map((g) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); return g; }))), name === 'light' ? lamps : name === 'cabin' ? cabin : name === 'steel' ? this.fittings : this.materials[name]);
      mesh.renderOrder = name === 'glass' ? 4 : 0;
      group.add(mesh);
    }
    const rays = this.shine(), cones = [-1, 1].map((side_) => {   // die beiden Lichtkegel, nach vorn hin immer schwächer
      const g = new T.CylinderGeometry(0.06, 0.62, 4.2, 30, 14, true).translate(0, -2.1, 0).rotateZ(Math.PI / 2 - 0.16).rotateY(-0.07 * side_).translate(0.50, 1.32, 0.20 * side_), p = g.attributes.position, tone = [];
      for (let i = 0; i < p.count; i++) { const k = 1.35 * Math.max(0, 1 - (p.getX(i) - 0.5) / 4.2) ** 2.2; tone.push(k, k * 0.90, k * 0.68); }
      g.deleteAttribute('uv'); return g.setAttribute('color', new T.Float32BufferAttribute(tone, 3));
    });
    const beam = new T.Mesh(T.mergeGeometries(cones), rays); beam.renderOrder = 5; group.add(beam);
    this.env.group.add(group);
    const home = V(this.x + x * c + z * s, thing.root[1] - 0.05, this.z - x * s + z * c);
    return { group, home, lamps, beam, cabin: glow, lean: LEAN, turn: this.turn + thing.turn, done: () => { group.removeFromParent(); for (const mesh of group.children) mesh.geometry.dispose(); lamps.dispose(); cabin.dispose(); rays.dispose(); } };
  }

  /** Über Wasser ist der Rumpf nass und die Scheinwerfer vom Hof sind weit weg */
  soak(on) { this.look.uWet.value = Number(on); this.look.uFlood.value = on ? 0 : this.now.flood; }

  /** Noch einmal dasselbe Boot für eine andere Szene, mit denselben Formen und Farben. Nach jedem Umbau neu holen. */
  twin() {
    this.finish();
    const g = new T.Group();
    for (const o of this.boat.children) if (o.visible) g.add(Object.assign(new T.Mesh(o.geometry, o.material), { name: o === this.propeller ? 'propeller' : o === this.dish ? 'dish' : '' }));
    g.children.forEach((o, i) => { const from = this.boat.children.filter((q) => q.visible)[i]; o.position.copy(from.position); o.rotation.copy(from.rotation); });
    return g;
  }

  /** Schweißfunken an der Werkbank, in Schüben */
  spray(particles, dt, scale, time) {
    if (!this.sparks || this.t < 1 || Math.sin(time * 0.55) + Math.sin(time * 1.3) < 0.5 || Math.random() > dt * 60) return;
    const { sparks, root, turn } = this.sparks, v = this.spot ??= this.yard.localToWorld(V(root[0] + sparks[0] * Math.cos(turn) + sparks[2] * Math.sin(turn), root[1] + sparks[1], root[2] - sparks[0] * Math.sin(turn) + sparks[2] * Math.cos(turn))).divideScalar(scale);
    const r = () => Math.random() - 0.5;
    particles.spawn(v.x * scale, v.y * scale, v.z * scale, r() * 2.2, 0.5 + Math.random() * 1.1, r() * 2.2, 0.35 + Math.random() * 0.4, 0.07 * scale, spark, 1, -1.6);
  }

}
const spark = new T.Color(4, 2.4, 0.8);
