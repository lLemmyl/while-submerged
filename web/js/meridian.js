// Die Meridian: das alte U-Boot neben dem Spielfeld. Mit jedem Abschnitt der Missionen verändert sich hier genau das, was
// der Logbuch-Eintrag in game/story.py erzählt. Wer dort einen Abschnitt ändert, ändert ihn hier mit (test_the_meridian_knows_every_chapter).
import * as T from '../vendor/three.js';
import { crystalGeometry, cylinder, musselShell, part, random, strut, toyDrone, weld } from './models.js';
import { anemone, branching, grass, portholes, sponge, submarine, tube } from './nature.js';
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
  for (let i = 0; i < 5; i++) p.push(can(0.035, 0.035, 0.52, i % 2 ? '#e8dcb8' : '#d6c79c', [-0.17 + i * 0.085, 0.4 + (i % 2) * 0.03, 0.02 * i - 0.04], [0.35 - i * 0.12, 0, 0.12 * i - 0.24], 12));
  p.push(box(0.5, 0.012, 0.34, '#e8dcb8', [0.55, 0.02, 0.28], [0, 0.5, 0], 0.004));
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
    ...[0, 1, 2].map((i) => strut([Math.cos(i * 2.094) * 0.17, y + 0.46, Math.sin(i * 2.094) * 0.17], [Math.cos(i * 2.094) * 0.05, y + 0.95, Math.sin(i * 2.094) * 0.05], 0.013, steel, 6)), ring(0.1, 0.01, steel, [0, y + 0.76, 0], flat)];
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
const capsuleRing = (y) => 0.52 * Math.sin(Math.min(1, (y + 0.12) / 0.62) * Math.PI / 2) * (y > 0.8 ? Math.sqrt(Math.max(0, 1 - ((y - 0.8) / 0.72) ** 2)) : 1);
function cradle() {
  const p = [];
  for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785, x = Math.cos(a), z = Math.sin(a); p.push(strut([x * 0.75, -0.1, z * 0.75], [x * 0.46, 0.42, z * 0.46], 0.035, dark, 8), can(0.09, 0.12, 0.05, dark, [x * 0.75, 0.02, z * 0.75])); }
  p.push(ring(0.5, 0.03, dark, [0, 0.4, 0], flat));
  return p;
}
/** Die Rettungskapsel: erst Spanten, dann halb beplankt, dann fertig. */
function capsule(done) {
  const p = cradle(), light = [], lift = 0.28, rows = Array.from({ length: 21 }, (_, i) => i / 20 * 1.5).map((y) => new T.Vector2(Math.max(0.001, capsuleRing(y)), y + lift));
  if (done < 1) for (let i = 0; i < 10; i++) { const a = i * 0.6283; p.push(tube([0, 0.2, 0.5, 0.8, 1.1, 1.35, 1.5].map((y) => V(Math.cos(a) * capsuleRing(y), y + lift, Math.sin(a) * capsuleRing(y))), 0.018, 0.018, brass, brass, 6, 18)); }
  if (done < 1) for (const y of [0.3, 0.62, 0.95, 1.25]) p.push(ring(capsuleRing(y), 0.014, brass, [0, y + lift, 0], flat));
  if (done > 0) {
    const shell = new T.LatheGeometry(rows, 40, 0, Math.PI * 2 * done), c = part(shell, '#ffffff'), y = c.attributes.position, k = c.attributes.color, tone = new T.Color();
    for (let i = 0; i < y.count; i++) { const h = y.getY(i) - lift; tone.set(h > 0.62 && h < 0.8 ? orange : cream).toArray(k.array, i * 3); }
    p.push(c);
    for (const h of [0.3, 0.95]) p.push(ring(capsuleRing(h) + 0.004, 0.012, steel, [0, h + lift, 0], flat, Math.PI * 2 * done));
  }
  if (done === 1) {
    for (let i = 0; i < 5; i++) { const a = 0.35 + i * 1.2566; p.push(ring(0.11, 0.022, brass, [Math.sin(a) * 0.49, 1.0 + lift - 0.12, Math.cos(a) * 0.49], [0, a, 0])); light.push(part(new T.CircleGeometry(0.1, 20), '#ffd48a', { at: [Math.sin(a) * 0.5, 1.0 + lift - 0.12, Math.cos(a) * 0.5], turn: [0, a, 0] })); }
    p.push(can(0.14, 0.18, 0.08, dark, [0, 1.52 + lift, 0]), ring(0.09, 0.014, brass, [0, 1.6 + lift, 0], [0, 0.6, 0]));
    light.push(ball(0.035, '#ff6a4a', [0, 1.72 + lift, 0]));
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
function cargo() {   // Handel: Container am Seil vom Schiff
  const p = [], hang = (x, y, color, turn) => {
    p.push(box(1.0, 0.5, 0.52, color, [x, y, 0], [0, turn, 0], 0.03));
    for (let i = -3; i <= 3; i++) p.push(box(0.035, 0.44, 0.55, color, [x + i * 0.13 * Math.cos(turn), y, -i * 0.13 * Math.sin(turn)], [0, turn, 0], 0.008));
    for (const s of [-1, 1]) for (const q of [-1, 1]) p.push(strut([x + s * 0.46 * Math.cos(turn) + q * 0.24 * Math.sin(turn), y + 0.25, -s * 0.46 * Math.sin(turn) + q * 0.24 * Math.cos(turn)], [x, y + 0.85, 0], 0.01, rope, 5));
    p.push(ring(0.06, 0.016, steel, [x, y + 0.9, 0]), strut([x, y + 0.95, 0], [x, 13, 0], 0.014, rope, 6));
  };
  hang(0, 1.75, '#c4573a', 0.35);
  p.push(box(1.0, 0.5, 0.52, '#3f7f96', [0.1, 0.24, 0.1], [0, -0.2, 0], 0.03)); for (let i = -3; i <= 3; i++) p.push(box(0.035, 0.44, 0.55, '#3f7f96', [0.1 + i * 0.13, 0.24, 0.1 + i * 0.026], [0, -0.2, 0], 0.008));
  return { steel: p, light: [ball(0.04, '#ffcf8a', [0, 2.72, 0])] };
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
  return { steel: p, light };
}

/** Was auch als Tuschezeichnung im Logbuch steht, siehe packaging/drawings.mjs. Nach einer Änderung hier die Zeichnung neu machen. */
export const YARD = { lantern, plans, posts, yard: yardFrame, buoy: radioBuoy, capsule: () => capsule(1), hull: () => capsule(0.55), shelf, cargo, bench: () => workbench(true), oldbench: () => workbench(false), board: drawingBoard };

// ------------------------------------------------------------------------------------------------ Was am Boot hängt
const deck = {
  weeds: () => { const p = []; const rnd = random(5); for (let i = 0; i < 15; i++) { const x = -2.4 + i * 0.35, a = (rnd() - 0.45) * 1.5; p.push(grown(i % 3 ? grass(i % 2 + 3) : branching(i + 2, { depth: 3 }), i % 3 ? '#4f8a35' : '#7a7a46', ...skin(x, a, -0.03), 0.55 + rnd() * 0.5, [a * 0.9, rnd() * 6, 0])); } return { stone: p }; },
  crust: () => ({ stone: [grown(sponge(4), '#c9983a', ...skin(2.1, 0.5), 0.75, [0.5, 0, -0.2]), grown(anemone(), '#c86a9a', ...skin(-1.3, 0.25), 0.8, [0.25, 0, 0]), grown(branching(6), '#c9583a', 0.45, 1.5, 0.35, 0.55, [0.4, 0, 0]), grown(sponge(9), '#8a63b8', ...skin(1.5, -0.2), 0.7)] }),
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
  { to: 'counting', make: deck.weeds }, { to: 'cut', make: deck.crust },
  { from: 'first_move', make: lantern, at: [3.5, 1.0], turn: 2.6 },
  { from: 'first_drill', make: deck.hatchOpen }, { from: 'first_drill', to: 'own_file', make: plans, at: [1.2, 1.75], turn: 0.3 },
  { from: 'edge', make: floodlight, at: [-0.4, 2.7], turn: 0.1 }, { from: 'edge', make: posts, at: [-3.1, 3.5], turn: 0.06, size: 0.9 },
  { from: 'first_crystal', make: crystals, at: [2.45, 1.75], turn: 0.4 },
  { from: 'counting', make: deck.chain },
  { from: 'part_nodules', to: 'first_signal', make: yardFrame, at: [-1.75, 2.0], turn: -0.1 },
  { from: 'first_signal', make: radioBuoy, at: [-2.6, 1.7] }, { from: 'first_signal', make: deck.antenna },
  { from: 'ping', make: deck.dish },
  { from: 'directions', to: 'radio_3', make: () => capsule(0), at: [4.6, 0.4], size: 0.95 },
  { from: 'radio_3', to: 'places', make: () => capsule(0.55), at: [4.6, 0.4], turn: 1.2, size: 0.95 },
  { from: 'places', to: 'mussel_bed', make: () => capsule(1), at: [4.6, 0.4], size: 0.95 },
  { from: 'second_drone', make: drones, at: [-1.35, 1.65], turn: 0.05, size: 0.85 },
  { from: 'radio_2', make: deck.patches },
  { from: 'mussel_bed', make: mussels, at: [4.5, 0.5], turn: -0.12, size: 0.95 },
  { from: 'own_file', make: shelf, at: [1.15, 1.75], turn: 0.12 },
  { from: 'trade', make: cargo, at: [-3.6, 2.1], turn: 0.2, size: 0.9 },
  { from: 'ask_name', make: deck.flags },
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
  const map = new T.CanvasTexture(c); map.anisotropy = 8;
  return map;
}

const GROW = 1.6;   // so viele Sekunden braucht etwas Neues, bis es steht
export class Meridian {
  /** env: die Umgebung mit height, group und den gemeinsamen Materialien. at: Platz, station: Platz der Station */
  constructor(env, [x, z], station, turn) {
    Object.assign(this, { env, x, z, station, turn, chapter: null, now: hullAt(0), t: 1, news: [] });
    this.look = { uMoss: { value: 1 }, uRust: { value: 1 }, uPaint: { value: 0 }, uName: { value: 0 }, uFlood: { value: 0 }, tName: { value: nameplate() } };
    this.hull = seaMaterial(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.35 }), { relief: true, uniforms: this.look, vertexHead: 'varying vec3 vPart;', vertex: 'vPart = position;',
      fragmentHead: 'varying vec3 vPart; uniform float uMoss, uRust, uPaint, uName, uFlood; uniform sampler2D tName;', fragment: /* glsl */`
      { float up = nw.y, a = atan(vPart.z, vPart.y), body = step(length(vPart.yz), 0.9); vec3 plain = nw; vec2 r = rockRelief(vWorld * 0.55, nw, mix(0.22, 0.65, uRust));
        // Neue Farbe wächst vom Bug nach hinten: unten Rostschutz, darüber ein heller Streifen, oben Creme. Der Turm wird orange
        float front = smoothstep(-0.25, 0.25, (vPart.x + 3.4) / 6.8 - 1.0 + uPaint * 1.5 - 0.25 + (r.y - 0.5) * 0.35) * step(0.001, uPaint);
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
        float ink = body * step(0.0, vPart.z) * step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0) * texture2D(tName, uv).r;
        float wipe = body * smoothstep(1.55, 1.15, length(vec2(vPart.x * 0.95, (a - 0.81) * 3.2))) * uName;   // hier wurde gewischt
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.62, 0.55, 0.38), vec3(0.010, 0.026, 0.045), front), ink * uName * (0.78 + 0.22 * r.x));
        float moss = smoothstep(0.35, 0.9, up + (r.x - 0.5) * 0.7 + (uMoss - 1.0) * 1.1) * (1.0 - wipe) * step(0.01, uMoss);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.125, 0.070) * (0.5 + r.x), moss * 0.72);
        metalnessFactor *= 1.0 - max(worn, moss); roughnessFactor = mix(mix(0.5, 0.34, front), 0.95, max(worn, moss));
        // Die Scheinwerfer im Hof strahlen den Rumpf von vorn an
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1.25, 1.05, 0.72) * mix(0.62, 0.4, front) * uFlood * max(0.0, nw.z * 0.8 + 0.25) * smoothstep(3.1, 0.3, length(vec2(vPart.x + 0.4, vPart.y * 1.3))) * 0.8; }` });
    const boat = this.boat = new T.Group(), yard = this.yard = new T.Group();
    this.tower = [x + 0.45 * Math.cos(turn), env.height(x, z) + 0.62 + 1.75, z - 0.45 * Math.sin(turn)];   // Spitze des Turms, siehe frameField in scene.js
    const ship = new T.Mesh(weld(submarine()), this.hull);
    this.glass = new T.Mesh(portholes(), new T.MeshBasicMaterial({ vertexColors: true }));
    this.tones = Array.from({ length: 5 }, () => ({ now: 0, goal: 0 }));
    ship.receiveShadow = true;
    boat.add(ship, this.glass);
    this.ground = env.height(x, z) + 0.62;
    boat.position.set(x, this.ground, z);
    yard.position.set(x, 0, z);
    yard.rotation.y = turn;
    env.group.add(boat, yard);
    // Fest gebaut ist alles Alte in je einem Netz pro Material, Neues wächst daneben kurz heran und kommt dann dazu
    this.materials = { steel: env.steel, rust: env.rust, light: env.light, stone: env.coral };
    this.fixed = Object.fromEntries(['boat', 'yard'].map((where) => [where, Object.fromEntries(Object.keys(this.materials).map((name) => {
      const mesh = new T.Mesh(new T.BufferGeometry(), this.materials[name]);
      mesh.castShadow = false; mesh.receiveShadow = name !== 'light'; mesh.visible = false;
      this[where].add(mesh);
      return [name, mesh];
    }))]));
    const p = [], dish = new T.SphereGeometry(0.3, 28, 10, 0, 6.2832, 0, 1.05);   // die drehende Sonarschüssel
    p.push(part(dish, cream, { at: [0, 0.18, 0.2], turn: [-1.25, 0, 0] }), strut([0, 0, 0], [0, 0.2, 0], 0.025, dark, 8), strut([0, 0.2, 0], [0, 0.28, 0.34], 0.012, steel, 6), ball(0.035, orange, [0, 0.29, 0.37]));
    this.dish = new T.Mesh(weld(T.mergeGeometries(p)), env.steel);
    this.dish.position.set(0.95, 1.95, -0.1);
    boat.add(this.dish);
    const blades = [ball(0.1, brass, [0, 0, 0], [1.3, 1, 1])];
    for (let i = 0; i < 5; i++) blades.push(part(new T.BoxGeometry(0.05, 0.46, 0.17), brass, { at: [0, 0.24, 0], turn: [0, 0.6, 0] }).applyMatrix4(new T.Matrix4().makeRotationX(i * 1.2566)));
    this.propeller = new T.Mesh(weld(T.mergeGeometries(blades)), env.steel);
    this.propeller.position.set(-3.37, 0, 0);
    boat.add(this.propeller);
    this.show();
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
      const mesh = new T.Mesh(g.clone().translate(...thing.root.map((v) => -v)), this.materials[name]);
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
    return !first;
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
    boat.position.y = this.ground + 0.12 * (1 - now.tilt);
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
    const weak = this.chapter < when('counting') && Math.sin(time * 1.7) + Math.sin(time * 4.1) > 1.55 ? 0.2 : 1, colors = this.glass.geometry.attributes.color, each = colors.count / 10;
    this.tones.forEach((tone, i) => {
      tone.now += (tone.goal * weak - tone.now) * Math.min(1, dt * 9);
      if (Math.abs(tone.now - (tone.drawn ?? -1)) < 0.004) return;
      tone.drawn = tone.now;
      for (const start of [i, i + 5]) for (let k = start * each; k < (start + 1) * each; k++) colors.setXYZ(k, 0.02 + 1.5 * tone.now, 0.03 + 1.05 * tone.now, 0.035 + 0.45 * tone.now);
      colors.needsUpdate = true;
    });
    if (this.dish.visible) this.dish.rotation.y = time * 0.7;
    if (this.propeller.visible) this.propeller.rotation.x = time * 1.6;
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
