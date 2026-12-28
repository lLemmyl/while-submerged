// Die Meridian: das alte U-Boot neben dem Spielfeld. Mit jedem Abschnitt der Missionen verändert sich hier genau das, was
// der Logbuch-Eintrag in game/story.py erzählt. Wer dort einen Abschnitt ändert, ändert ihn hier mit (test_the_meridian_knows_every_chapter).
import * as T from '../vendor/three.js';
import { cylinder, part, random, strut, toyDrone, toys, weld } from './models.js';
import { cabins, panes } from './cabins.js';
import { createDiver } from './diver.js';
import { furnish } from './salons.js';
import { cleft, crevice, gemstone } from './crevice.js';
import { DISH, dishHead, dishMount, lampBeam, lampBulb, lampGlass, lampHead, lampMirror, lampMounts, LAMPS, patch, sweep } from './fixtures.js';
import { bare, Finery, bunting, fitting, gathered, screw, settlers, towerFittings, whole } from './finery.js';
import { named } from './polish.js';
import { ball, box, brass, can, cream, dark, flat, orange, red, ring, rope, side, steel, V, wood } from './forms.js';
import { shellModel } from './shell.js';
import { anemone, barnacles, branching, crag, grass, handrail, rock, sponge, submarine, tube } from './nature.js';
import { bulbs, GEAR, OWNSUIT, rich, seaMaterial, uniforms } from './shaders.js';
import { acrylic, hide, LEAN, propeller, PROPS, skiff, wreckage } from './skiff.js';
import { plan } from './station.js';

const place = (parts, x, z, { turn = 0, size = 1, y = 0 } = {}) => parts.map((g) => g.scale(size, size, size).rotateY(turn).translate(x, y, z));
/** Graue Form aus nature.js einfärben und hinstellen */
function grown(g, color, x, y, z, size, turn = [0, 0, 0]) {
  const c = new T.Color(color), p = g.attributes.color;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * c.r, p.getY(i) * c.g, p.getZ(i) * c.b);
  g.userData.root = [x, y, z];   // von hier aus wächst sie im Film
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
  p.push(box(0.58, 0.03, 0.38, color, [0, 0.03, 0]), open ? box(0.62, 0.035, 0.42, color, [0, 0.20, -0.296], [-1.28, 0, 0]) : box(0.62, 0.035, 0.42, color, [0, 0.43, 0]));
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
    light.push(part(new T.SphereGeometry(0.262, 40, 12, 0, Math.PI * 2, 0, 0.52), '#fff0cc', { at: [s * 0.2, 1.447 - 0.226 * Math.cos(1.25), -0.135 + 0.226 * Math.sin(1.25)], turn: [-1.25, 0, 0] }));   // gewölbte Streuscheibe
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
/** Vom Boot kommt der Strom über einen kleinen Kasten im Hof. [px, py, pz]: wo die Leitung aus dem Rumpf kommt, vom Kasten aus gesehen, way: wo sie danach im Sand liegt */
const BOX = [-3.3, -7.95];
function lead(env, berth, way) {
  const seat = new T.Vector3(...[0.42, 0.06, 0.815]).applyEuler(new T.Euler(...(berth ? [0, BERTHS[1].turn, 0] : [-0.16, BERTHS[0].turn, 0.09]))).add(V(BERTHS[berth].at[0] - BOX[0], env.height(...BERTHS[berth].at) + BERTHS[berth].lift + 0.12 * berth - env.height(...BOX), BERTHS[berth].at[1] - BOX[1])), [px, py, pz] = seat.toArray();
  const p = [box(0.26, 0.24, 0.20, '#6f7f86', [0, 0.17, 0]), box(0.30, 0.03, 0.24, orange, [0, 0.30, 0]), box(0.30, 0.05, 0.24, dark, [0, 0.04, 0]), can(0.035, 0.045, 0.06, dark, [0, 0.34, -0.03]), ring(0.045, 0.011, brass, [0, 0.17, 0.105])];
  const low = env.height(...BOX), lie = way.map(([x, z]) => V(x, env.height(BOX[0] + x, BOX[1] + z) - low + 0.045, z));
  p.push(tube([V(px, py, pz - 0.01), V(px, py - 0.03, pz + 0.12), V(px, py - 0.22, pz + 0.27), V(px - 0.03, Math.max(0.12, py - 0.55), pz + 0.33), ...lie, V(0, 0.12, -0.20), V(0, 0.18, -0.08)], 0.026, 0.026, dark, dark, 12, 110), can(0.050, 0.062, 0.07, brass, [px, py - 0.006, pz + 0.03], [Math.PI / 2 + 0.2, 0, 0]));
  return { steel: p, light: [ball(0.022, '#8dff9a', [0.08, 0.22, 0.105])] };
}
function buoyBody(y = 0) {
  return [can(0.26, 0.3, 0.12, dark, [0, y + 0.06, 0]), can(0.24, 0.26, 0.26, orange, [0, y + 0.24, 0]), can(0.23, 0.24, 0.06, cream, [0, y + 0.4, 0]), can(0.1, 0.23, 0.1, orange, [0, y + 0.48, 0]),
    ...[0, 1, 2].map((i) => strut([Math.cos(i * 2.094) * 0.17, y + 0.46, Math.sin(i * 2.094) * 0.17], [Math.cos(i * 2.094) * 0.05, y + 0.95, Math.sin(i * 2.094) * 0.05], 0.013, steel, 6)), ring(0.1, 0.01, steel, [0, y + 0.76, 0], flat),
    // Die Tauchtanks des eigenen Boots tragen sie, siehe skiff()
    ...[-1, 1].flatMap((s) => [part(new T.CapsuleGeometry(0.112, 0.60, 8, 22), '#1f6472', { at: [0, y + 0.14, s * 0.35], turn: side }), ...[-0.22, 0.22].flatMap((x) => [ring(0.115, 0.012, dark, [x, y + 0.14, s * 0.35], [0, Math.PI / 2, 0]), strut([x, y + 0.20, s * 0.26], [x * 0.7, y + 0.32, s * 0.20], 0.013, steel, 7)])])];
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
  return { steel: [...buoyBody(1.9), tube([V(0, -0.1, 0), V(0.08, 0.7, 0.05), V(-0.05, 1.4, 0), V(0, 1.95, 0)], 0.014, 0.014, rope, rope, 6, 24), can(0.2, 0.27, 0.2, dark, [0, 0.05, 0]), ring(0.07, 0.018, steel, [0, 0.2, 0])], light: [ball(0.055, '#ff6a4a', [0, 2.9, 0])] };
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
    p.push(...[[0.02, cream, 0], [0.16, '#a9b4b6', 0.032]].map(([x, color, d]) => { const low = [0.02, 0.74 + d * 1.6], high = [0.66, 0.495 + d], a = Math.atan2(low[1] - high[1], high[0] - low[0]), long = Math.hypot(low[1] - high[1], high[0] - low[0]) + 0.10; return box(0.66, long, 0.022, color, [x, (low[0] + high[0]) / 2, (low[1] + high[1]) / 2], [-a, 0, 0], 0.008); }));
  }
  p.push(can(0.15, 0.18, 0.34, '#4d8fae', [-1.75, 0.17, 0.55], [0, 0, 0], 22), can(0.03, 0.03, 0.10, brass, [-1.75, 0.39, 0.55]), ring(0.05, 0.012, brass, [-1.75, 0.45, 0.55], flat),   // Pressluftflasche mit Schlauch
    tube([V(-1.75, 0.38, 0.55), V(-1.95, 0.62, 0.42), V(-1.85, 0.92, 0.14), V(-1.56, y, 0)], 0.02, 0.02, dark, dark, 7, 22));
  p.push(strut([1.75, -0.1, -0.35], [1.75, 1.72, -0.35], 0.03, steel, 8), strut([1.75, 1.72, -0.35], [1.25, 1.66, -0.10], 0.022, steel, 8), can(0.05, 0.12, 0.09, dark, [1.22, 1.60, -0.08])); light.push(can(0.09, 0.10, 0.015, '#ffe0a0', [1.22, 1.55, -0.08]));
  return { steel: p, light };
}
/** Die Landebeine: vier Stelzen mit Federbein und Teller, damit das Boot nicht wieder im Sand liegt */
function legs() {
  const p = [], foot = -0.88;
  for (const x of [-1.55, 1.62]) for (const s of [-1, 1]) {
    const hip = [x, -0.46, s * 0.42], knee = [x + Math.sign(x) * 0.16, -0.70, s * 0.78], toe = [x + Math.sign(x) * 0.24, foot + 0.05, s * 1.04];
    p.push(ball(0.085, dark, hip), strut(hip, knee, 0.062, orange, 12), strut(knee, toe, 0.038, '#c9d2d5', 12), ball(0.066, dark, knee), strut([x - Math.sign(x) * 0.42, -0.56, s * 0.46], knee, 0.026, steel, 9), strut([knee[0], knee[1], knee[2]], [toe[0], toe[1] + 0.09, toe[2]], 0.050, brass, 12));
    p.push(can(0.20, 0.24, 0.045, dark, [toe[0], foot + 0.02, toe[2]], [0, 0, 0], 26), ring(0.215, 0.014, orange, [toe[0], foot + 0.042, toe[2]], flat), ball(0.055, steel, toe));
  }
  return { steel: p };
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
    for (const x of [-0.68, 0.08, 0.80]) { const at = (d) => [x, y + Math.cos(0.75) * (r + d), z + s * Math.sin(0.75) * (r + d)]; p.push(can(0.035, 0.045, 0.06, brass, at(0.02), [s * 0.75, 0, 0], 12), ring(0.05, 0.011, red, at(0.06), [Math.PI / 2 + s * 0.75, 0, 0])); }   // nach außen gedreht, damit man an die Räder kommt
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
function garland(a, b, sag, n, bulb, from = 1) {
  const at = (t) => V(...a).lerp(V(...b), t).add(V(0, -sag * Math.sin(t * Math.PI), 0)), steel = [tube(Array.from({ length: 17 }, (_, i) => at(i / 16)), 0.011, 0.011, dark, dark, 5, 40)], light = [];
  for (let i = from; i < n; i++) { const [body, glow] = bulb(i, at(i / n)); steel.push(...body); light.push(...glow); }
  return { steel, light };
}
/** Wo die Ketten am Turm festgemacht sind: erst an einer Öse auf seinem Rand, später mit einer Schelle am Sehrohr, damit nichts über die Luke hängt */
const EYE = [0.62, 1.66, -0.28], CLAMP = [0.80, 2.30, 0.02];
const masthead = (env, berth, at = CLAMP) => { const [x, z] = beside(berth, at[0], at[2]); return [x, env.height(...berth.at) + berth.lift + at[1], z]; };
/** Schelle oder Öse, an der die Leine wirklich hängt */
const holdfast = ([x, y, z], low) => (low ? [strut([x, y - 0.12, z], [x, y - 0.02, z], 0.009, steel, 8), ring(0.020, 0.006, steel, [x, y, z])] : [can(0.056, 0.056, 0.040, steel, [x, y, z], [0, 0, 0], 20), ring(0.060, 0.006, steel, [x, y, z], flat), ring(0.017, 0.005, steel, [x, y - 0.004, z + 0.070])]);
function lights(env) {   // in der Meridian brennt wieder Licht, und eine Kette reicht bis hinüber zum Felsbogen
  const eye = masthead(env, BERTHS[0], EYE), chain = garland(eye, [2.05, 3.0, -11.5], 0.62, 17, (i, q) => [[can(0.022, 0.030, 0.05, dark, [q.x, q.y - 0.035, q.z], [0, 0, 0], 10)], [ball(0.052, i % 3 ? '#ffc56a' : '#ffe6b0', [q.x, q.y - 0.09, q.z], [1, 1.2, 1])]]);
  chain.steel.push(...holdfast(eye, true)); return chain;
}
const MASTS = [[-0.42, -8.50, 1.75, -0.42], [3.42, -7.02, 1.32, -0.47]];   // Platz, Höhe des Seils, Boden
const WIRE = '#1d2429';   // Gestell der Lampions, auf „Tiefsee“ gibt es dafür ein feineres (finery.js)
const LAMPIONS = ['#e2503a', '#f0a03a', '#3fb8a8', '#8a6be0', '#e87a9a'];
function lampions(env) {   // bunte Papierlaternen vom Turm bis zu einem Mast bei der Muschelbank
  const paper = (i, q) => { const c = new T.Color(LAMPIONS[i % 5]).multiplyScalar(0.8), y = q.y - 0.17, r = 0.115; return [[strut([q.x, y + r * 0.86, q.z], [q.x, q.y, q.z], 0.005, WIRE, 6), can(0.045, 0.045, 0.02, WIRE, [q.x, y + r * 0.86, q.z], [0, 0, 0], 12), can(0.045, 0.045, 0.02, WIRE, [q.x, y - r * 0.86, q.z], [0, 0, 0], 12), ...[-0.5, 0, 0.5].map((k) => ring(Math.sqrt(1 - k * k * 0.8) * r * 1.02, 0.004, WIRE, [q.x, y + k * r * 1.2, q.z], flat))], [ball(r, c, [q.x, y, q.z], [1, 0.92, 1])]]; };
  const m = MASTS.map(([x, z, h]) => [x, h, z]), a = garland(masthead(env, BERTHS[1]), m[0], 0.32, 8, paper, 2), b = garland(m[0], m[1], 0.34, 8, (i, q) => paper(i + 2, q));
  const hung = [[masthead(env, BERTHS[1]), m[0], 0.32, 2, 0], [m[0], m[1], 0.34, 1, 2]].flatMap(([p, q, sag, from, more]) => Array.from({ length: 8 - from }, (_, k) => { const t = (k + from) / 8, c = V(...p).lerp(V(...q), t); return [c.x, c.y - sag * Math.sin(t * Math.PI) - 0.17, c.z, LAMPIONS[(k + from + more) % 5]]; }));
  a.steel.push(...holdfast(masthead(env, BERTHS[1])));
  for (const [x, z, h, low] of MASTS) a.steel.push(strut([x, low - 0.1, z], [x, h + 0.06, z], 0.028, wood, 8), ball(0.045, brass, [x, h + 0.08, z]), can(0.11, 0.15, 0.09, dark, [x, low + 0.03, z]));
  return { steel: [...a.steel, ...b.steel], light: [...a.light, ...b.light], ...(toys.mark ? { paper: hung } : {}) };   // die Orte braucht nur Finery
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
  p.push(strut([0.12, 0.94, 0.0], [0.12, 1.22, 0.0], 0.012, dark, 6)); light.push(ball(0.045, '#ffcf8a', [0.12, 1.25, 0]), ball(0.032, '#7dffb0', [1.12, 0.505, 0.16]));
  return { steel: p, light };
}
const boulders = {}, crags = {};   // dieselben Brocken in allen drei Schritten
/** Hebeballon mit Leinen: top = Öse, an der die Last hängt */
function lifter(p, light, [x, top, z], bag, color) {
  const up = top + 0.42 + bag;
  for (let k = 0; k < 6; k++) { const a = k * 1.047, c = Math.cos(a), s = Math.sin(a); p.push(strut([x, top, z], [x + c * bag * 0.52, up - bag * 0.55, z + s * bag * 0.52], 0.008, rope, 4)); }
  p.push(ring(0.045, 0.014, steel, [x, top, z]), part(new T.LatheGeometry([[0.02, 1.02], [0.45, 0.92], [0.80, 0.62], [0.96, 0.22], [0.90, -0.18], [0.70, -0.45], [0.55, -0.56], [0.50, -0.55]].map(([q, h]) => new T.Vector2(q * bag, h * bag)).reverse(), 26), color, { at: [x, up, z] }), ring(0.97 * bag, 0.012, dark, [x, up + 0.18 * bag, z], flat));
  for (let k = 0; k < 8; k++) { const a = k * 0.785; p.push(tube([V(x + Math.cos(a) * 0.55 * bag, up - 0.555 * bag, z + Math.sin(a) * 0.55 * bag), V(x + Math.cos(a) * 0.975 * bag, up + 0.1 * bag, z + Math.sin(a) * 0.975 * bag), V(x + Math.cos(a) * 0.62 * bag, up + 0.83 * bag, z + Math.sin(a) * 0.62 * bag), V(x, up + 1.03 * bag, z)], 0.008, 0.008, dark, dark, 4, 9)); }
  light.push(ball(0.035, '#ff5a3a', [x, up + bag * 1.08, z]));
}
/** Am Fuß der Brocken hat die Strömung Sand angeweht, oben auf den Stufen liegt er dünn. Ein ausgefranster Rand, keine Linie */
const BURIED = /* glsl */`{ float wave_ = texture2D(tRock, stuck.xz * 0.9).a * 0.6 + texture2D(tRock, stuck.xz * 3.7 + 0.4).a * 0.4, deep_ = above() - 0.01 - 0.11 * (wave_ - 0.35); float ledge_ = smoothstep(0.62, 0.92, vWorldNormal.y + 0.3 * (0.5 - high)) * smoothstep(0.46, 0.60, wave_) * 0.8, sand_ = max(smoothstep(0.045, -0.02, deep_ + 0.07 * (high - 0.5)), ledge_), wet_ = smoothstep(0.24, 0.02, deep_); Skin g_ = skin(SAND, stuck * 1.3, sides);
      diffuseColor.rgb *= 1.0 - 0.35 * wet_ * (1.0 - sand_); diffuseColor.rgb = mix(diffuseColor.rgb, g_.color * 0.78, sand_ * 0.94); nw = normalize(mix(nw, normalize(vec3(0.0, 1.0, 0.0) + vTurned * g_.slope * 0.8), sand_ * 0.75)); roughnessFactor = mix(roughnessFactor, 0.95, sand_); }`;
/** Ein straffes Seil von der Öse um den Brocken bis unter seine Mitte: Es liegt auf den Kanten auf und spannt sich über die Mulden. Punkte [Abstand, Höhe] in der Richtung a */
function hug(g, [x, , z], top, a, wide) {
  const c = Math.cos(a), s = Math.sin(a), p = g.attributes.position, all = []; let low = 9;
  for (let i = 0; i < p.count; i++) { const dx = p.getX(i) - x, dz = p.getZ(i) - z, y = p.getY(i); if (Math.hypot(dx, dz) < wide) low = Math.min(low, y); if (Math.abs(dz * c - dx * s) < wide && dx * c + dz * s > 0) all.push([dx * c + dz * s + 0.008, y]); }
  const taut = []; for (const q of [[0, low - 0.008], ...all.filter(([, y]) => y > low).sort((u, v) => u[1] - v[1]), [0, top]]) { while (taut.length > 1) { const [u, v] = taut.slice(-2); if ((v[0] - u[0]) * (q[1] - u[1]) - (v[1] - u[1]) * (q[0] - u[0]) > 0) break; taut.pop(); } taut.push(q); }
  const out = []; for (let i = 1; i < taut.length; i++) { const [u, v] = [taut[i - 1], taut[i]], n = Math.max(1, Math.round(Math.hypot(v[0] - u[0], v[1] - u[1]) / 0.05)); for (let k = i > 1 ? 1 : 0; k <= n; k++) out.push(V(x + c * (u[0] + (v[0] - u[0]) * k / n), u[1] + (v[1] - u[1]) * k / n, z + s * (u[0] + (v[0] - u[0]) * k / n))); }
  return out;
}
/** Der Bauplatz der Station, bevor er frei ist. stage 0: Felsen und alte Träger, 1: abgesteckt, die ersten Brocken heben ab, 2: fast alles hängt an Hebeballons */
function rubble(stage) {
  const stone = [], p = [], light = [], rnd = random(21);
  const spots = [[-1.9, 0.7, 0.62], [-0.9, -0.2, 0.92], [0.35, 0.6, 0.74], [1.3, -0.35, 0.98], [-2.4, -0.65, 0.55], [2.35, 0.55, 0.60], [0.15, -1.1, 0.70], [-1.25, 1.35, 0.40], [1.35, 1.25, 0.46], [-0.35, 1.55, 0.30]];
  spots.forEach(([x, z, r], i) => {
    const lift = stage === 2 ? (i % 5 === 4 ? -1 : [1.35, 2.1, 0.75, 2.75, 0, 1.6, 3.3, 0.5, 1.1, 0][i]) : stage === 1 && (i === 0 || i === 5) ? 0.45 + i * 0.12 : 0;
    if (lift < 0) return;
    const y = (lift ? lift : 0) + r * (rich.on && !lift ? 0.24 : 0.32);
    stone.push(part((rich.on ? crags[i] ??= crag(i + 3, 30) : boulders[i] ??= rock(i + 3, 8)).clone(), ['#6b6252', '#5c5a50', '#756a58'][i % 3], { at: [x, y, z], scale: [r, r * 0.78, r * 0.92], turn: [rnd() * 0.5, rnd() * 6, 0] }));
    if (!lift) return;
    // Netz um den Brocken, darüber ein gelber Hebeballon
    const top = y + r * 1.25, bag = 0.30 + r * 0.42;
    for (let k = 0; k < 6; k++) { p.push(tube(hug(stone.at(-1), [x, y, z], top, k * 1.047, r * 0.15), 0.011, 0.011, rope, rope, 6, 40)); }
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
    for (let i = 0; i < 5; i++) {
      const large = ((i * 3 + r) % 5) / 4, s = 0.33 + 0.15 * large, at = [-0.90 + i * 0.45, 0.37, z + 0.01];
      shells.push(shellModel(large, 0.35 + 0.2 * ((i + r) % 3)).scale(s, s, s).rotateY(0.3 - i * 0.15).translate(...at));
      if ((i + r) % 3) shells.push(ball(0.085 * s, '#e6dcd6', [at[0], at[1] + 0.165 * s, at[2] + 0.03 * s]));
    }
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
/** Wie hoch der Sand auf dem Bauplatz an dieser Stelle über seiner Mitte liegt */
const slope = (env, x, z) => env.height(4.05 + x, -9.35 + z) - env.height(4.05, -9.35);
/** Legt eine Form auf den Sand: Jede Ecke rückt um das Gefälle */
const lying = (env, g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + slope(env, p.getX(i), p.getZ(i))); return g; };
function site(env) {   // der freigeräumte Platz für die Station
  const p = [], light = [];
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, x = Math.cos(a) * 3.7, z = Math.sin(a) * 1.8, y = slope(env, x, z); p.push(can(0.09, 0.13, 0.16, dark, [x, y + 0.05, z], [0, 0, 0], 10), can(0.07, 0.09, 0.05, orange, [x, y + 0.15, z], [0, 0, 0], 10)); light.push(ball(0.05, i % 2 ? '#ffd48a' : '#7fe8ff', [x, y + 0.21, z])); }
  return { steel: p, light };
}
/** Das Schiff über uns leuchtet herunter, drei Seile mit Haken warten auf die Räume. Steht die Station, ist das wieder weg */
export function hoist() {
  const p = [], light = [], beam = [];
  for (const [x, z, sx] of [[-2.25, 0.35, -0.9], [0, -0.45, 0.2], [2.3, 0.40, 1.0]]) {
    const cone = part(new T.CylinderGeometry(0.16, 1.15, 13, 48, 24, true), '#ffeec8', { at: [x + sx * 0.5, 6.4, z - 0.6], turn: [0.09, 0, sx * 0.075] }), { position, color } = cone.attributes;
    for (let i = 0; i < position.count; i++) {   // Wasser schluckt Licht: Nach unten wird es schwächer und kühler
      const y = T.MathUtils.clamp(position.getY(i) / 13, 0, 1), k = 0.16 + 0.62 * y ** 1.5;
      color.setXYZ(i, k * (0.62 + 0.38 * y), k * (0.92 + 0.02 * y), k * (0.90 - 0.12 * y));
    }
    beam.push(cone);
    p.push(tube([V(x, 1.5, z), V(x + 0.05, 5, z - 0.1), V(x + sx * 0.4, 13, z - 0.6)], 0.030, 0.030, rope, '#b3a987', 8, 30), can(0.07, 0.09, 0.16, orange, [x, 1.46, z]), ring(0.075, 0.022, steel, [x, 1.28, z], [0, 0.4, 0], 5.0));
    light.push(ball(0.040, '#ff6a3a', [x, 1.60, z + 0.0775]), ball(0.040, '#ff6a3a', [x, 1.60, z - 0.0775]));
  }
  return { steel: p, light, beam };
}
/** Ringe und Bretter am Boden: Hier kommt jeder Raum hin */
export function marks(env) {
  return { steel: [...Array.from({ length: 3 }, (_, i) => ring([1.32, 0.86, 0.78][i], 0.022, orange, [[0, 2.3, -2.25][i], 0.016, [-0.4, 0.38, 0.32][i]], flat)), ...[0, 1, 2, 3].map((i) => box(0.9, 0.05, 0.16, '#5d6d73', [-0.6 + i * 0.4, 0.04 + i * 0.05, 1.75], [0, 0.08 * i, 0]))].map((g) => lying(env, g)) };
}

/** Was auch als Tuschezeichnung im Logbuch steht, siehe packaging/drawings.mjs. Nach einer Änderung hier die Zeichnung neu machen. */
export const YARD = { lantern, plans, posts, yard: yardFrame, buoy: radioBuoy, tank: () => tank(0.55), tanks: saddles, shelf, cargo, bench: () => workbench(true), oldbench: () => workbench(false), board: drawingBoard };

/** Kleines, das flach auf dem Rumpf sitzt, dem Blech nach gebogen. Jedes Stück wächst an seinem eigenen Platz */
function stuck(parts, color, x, a) {
  return parts.map((g) => { const [u, , w] = g.userData.middle, [px, py, pz] = skin(x + u, a + w / 0.8); return grown(g.translate(-u, 0, -w), color, px, py, pz, 1, [a + w / 0.8, 0, 0]); });
}
/** Seepocken [x, Winkel, wie viele, wie weit längs und um den Rumpf herum]: an Nähten und am Bauch, nie auf Namen oder Bullaugen */
const POCKS = [[1.90, 1.12, 34, 0.13, 0.42], [2.58, 0.92, 24, 0.12, 0.34], [-1.86, 1.36, 26, 0.12, 0.30], [-2.55, 0.80, 18, 0.10, 0.22], [0.21, 1.72, 32, 0.40, 0.16], [-0.52, 1.80, 28, 0.13, 0.30], [1.24, 1.70, 30, 0.14, 0.34], [1.62, 0.34, 18, 0.24, 0.11], [-1.52, 0.30, 15, 0.22, 0.10], [2.22, 1.74, 22, 0.32, 0.14]];

/** Womit der Antennenmast auf dem Turmdeck steht: Flansch mit Schrauben, Rohrhülse, Schellen an den Querstangen, Isolatoren in den Drähten. Nur in der feinen Fassung */
function mastfoot() {
  const x = 0.1, z = -0.12, wire = (to, t) => [0, 1, 2].map((i) => [x, 2.9, z][i] + (to[i] - [x, 2.9, z][i]) * t), p = [can(0.056, 0.058, 0.014, dark, [x, 1.567, z], [0, 0, 0], 28), can(0.027, 0.031, 0.13, dark, [x, 1.635, z], [0, 0, 0], 24), can(0.033, 0.033, 0.016, dark, [x, 1.694, z], [0, 0, 0], 24)];
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.3; p.push(can(0.0065, 0.0065, 0.012, steel, [x + Math.cos(a) * 0.044, 1.579, z + Math.sin(a) * 0.044], [0, a, 0], 6)); }
  for (const y of [2.4, 2.7, 2.95]) p.push(can(0.026, 0.026, 0.034, dark, [x, y, z], [0, 0, 0], 18));
  p.push(can(0.024, 0.020, 0.040, dark, [x, 3.095, z], [0, 0, 0], 18), box(0.05, 0.075, 0.034, dark, [x - 0.036, 1.86, z]));
  for (const to of [[-1.9, 0.9, 0.1], [2.3, 0.7, 0.05]]) for (const t of [0.09, 0.115, 0.90]) p.push(ball(0.0135, cream, wire(to, t), [1, 1.25, 1]));
  return p;
}

// ------------------------------------------------------------------------------------------------ Was am Boot hängt
const deck = {
  weeds: () => { const p = []; const rnd = random(5); for (let i = 0; i < 15; i++) { const x = -2.4 + i * 0.35, tall = rnd(), a = Math.abs(x) < 1.75 ? -0.15 - Math.abs(tall - 0.45) * 1.1 : (tall - 0.45) * 1.5; p.push(grown(i % 3 ? grass(i % 2 + 3) : branching(i + 2, { depth: 3 }), i % 3 ? '#4f8a35' : '#7a7a46', ...skin(x, a, -0.03), 0.55 + rnd() * 0.5, [a * 0.9, rnd() * 6, 0])); } return { stone: p }; },
  crust: () => ({ stone: [grown(sponge(4), '#c9983a', ...skin(2.1, 0.5), 0.75, [0.5, 0, -0.2]), grown(anemone(), '#c86a9a', ...skin(-1.95, 0.35), 0.8, [0.35, 0, 0.2]), grown(branching(6), '#c9583a', 0.45, 1.5, 0.35, 0.55, [0.4, 0, 0]), grown(sponge(9), '#8a63b8', ...skin(1.5, -0.2), 0.7), ...POCKS.flatMap(([x, a, count, long, wide], i) => stuck(barnacles(i + 3, count, long, wide), ['#a08556', '#8c7049', '#ab9370'][i % 3], x, a))] }),
  coaming: () => ({ steel: [can(0.225, 0.245, 0.05, dark, [0.50, 1.585, 0], [0, 0, 0], 32), ring(0.196, 0.020, brass, [0.50, 1.622, 0], flat), box(0.13, 0.05, 0.05, dark, [0.50, 1.610, -0.225])] }),
  chain: () => { const steel = [], light = [], at = (i) => { const x = -1.84 + i * 0.32; return V(x, (x > 0.08 && x < 0.82 ? 1.09 : handrail(x)) - 0.012 - 0.045 * Math.sin((i % 3) * 1.05), 0.292); }; for (const [a, b] of [[0, 6], [9, 12]]) steel.push(tube(Array.from({ length: b - a + 1 }, (_, i) => at(a + i)), 0.007, 0.007, dark, dark, 5, 40)); for (const i of [0, 1, 2, 3, 4, 5, 6, 9, 10, 11, 12]) { const q = at(i); light.push(ball(0.034, i % 2 ? '#ffc56a' : '#ffe6b0', [q.x, q.y - 0.045, q.z])); } return { steel, light }; },
  antenna: () => ({ steel: [strut([0.1, 1.5, -0.12], [0.1, 3.1, -0.12], 0.018, steel, 7), ...[2.4, 2.7, 2.95].map((y, i) => strut([0.1, y, -0.42 + i * 0.07], [0.1, y, 0.18 - i * 0.07], 0.009, steel, 5)), strut([0.1, 2.9, -0.12], [-1.9, 0.9, 0.1], 0.005, rope, 4), strut([0.1, 2.9, -0.12], [2.3, 0.7, 0.05], 0.005, rope, 4), ...(toys.mark ? mastfoot() : [])], light: [ball(0.045, '#ff5a40', [0.1, 3.14, -0.12])] }),
  patches: () => ({ steel: [[-1.94, 0.72, 0.20, 0.17, '#47545a', 3], [1.87, 0.50, 0.17, 0.16, '#5d4c3a', 8], [2.44, 0.98, 0.14, 0.13, '#42575a', 5], [-2.46, 0.38, 0.12, 0.11, '#55483c', 11]].flatMap((shape) => patch(skin, shape)) }),   // neben Namen und Bullaugen
  dish: () => ({ steel: dishMount() }),
  flags: () => { const p = [], colors = [red, cream, '#3f86c4', brass, '#6f9a5b', cream, red, '#3f86c4', brass]; const from = V(0.8, 2.45, 0.02), to = V(3.0, 0.62, 0.05), at = (t) => from.clone().lerp(to, t).add(V(0, -0.22 * Math.sin(t * Math.PI), 0)); p.push(tube(Array.from({ length: 9 }, (_, i) => at(i / 8)), 0.006, 0.006, rope, rope, 5, 20)); colors.forEach((color, i) => { const q = at((i + 0.8) / 10.2); p.push(part(new T.BoxGeometry(0.17, 0.15, 0.01), color, { at: [q.x, q.y - 0.09, q.z], turn: [0, 0.25 * Math.sin(i * 2), -0.66 + 0.9 * i / 9 * 0.4] })); }); return { steel: p }; },
  searchlights: () => ({ steel: lampMounts() }),
};

/** Alles, was dazukommt: from/to = ab und bis vor welchem Abschnitt, make = Form, at = Platz auf dem Meeresgrund (x, z). Ohne at hängt es am Boot.
    sight = unter diesem Namen steht in game/sights.py, was es ist.
    keep = Schutzkörper [Höhe, halbe Breite, halbe Tiefe, dazu wenn nötig verschoben um x, z]: Tiere schwimmen darum herum.
    Nichts darf ineinanderstecken, bei keiner Feldgröße: tests/clicks/apart.mjs rechnet das nach und zeichnet mit PLAN= einen Lageplan. */
export const CHAPTERS = ['first_run', 'first_move', 'ask', 'first_drill', 'edge', 'first_crystal', 'counting', 'part_nodules', 'first_signal', 'ping', 'directions', 'second_drone',
  'radio_2', 'cut', 'radio_3', 'places', 'mussel_bed', 'own_file', 'trade', 'ask_name', 'part_pearls', 'first_part', 'blueprint', 'part_make'];
export const BOARD = [-0.85, -5.62];   // der Bauplan
const when = (key) => CHAPTERS.indexOf(key);
/** Wo die Meridian liegt [x, z, Drehung, wie hoch über dem Grund]: erst das alte Wrack im Sand, im zweiten Kapitel ein Stück weiter hinten auf ihren eigenen Beinen */
export const BERTHS = [{ from: 'first_run', at: [-3.7, -9.4], turn: -0.32, lift: 0.62 }, { from: 'mussel_bed', at: [-3.6, -10.3], turn: -0.15, lift: 0.90 }];
/** Punkt am Boot (x längs, z zur Kamera) auf dem Meeresgrund, je nach Liegeplatz */
const beside = ({ at: [x, z], turn }, a, b) => [x + a * Math.cos(turn) + b * Math.sin(turn), z - a * Math.sin(turn) + b * Math.cos(turn)];
export const THINGS = [
  { to: 'counting', make: deck.weeds, fine: 'weeds', old: true }, { to: 'cut', make: deck.crust, fine: 'crust', old: true },
  { to: 'part_nodules', make: skiff, sight: 'skiff', at: [0.35, -5.95], turn: -0.77, keep: [2.2, 1.6, 1.15] },   // danach steht dort das Gestell für die Funkboje
  { from: 'first_move', to: 'mussel_bed', make: lantern, sight: 'lantern', at: [-0.58, -7.98], turn: -0.6, keep: [1.6, 0.35, 0.35] }, { from: 'mussel_bed', make: lantern, sight: 'lantern', at: [-0.88, -7.88], turn: 0.3, keep: [1.6, 0.35, 0.35] },
  { to: 'mussel_bed', wire: true, make: (env) => lead(env, 0, [[-0.10, -0.30]]), at: BOX }, { from: 'mussel_bed', make: (env) => lead(env, 1, [[-0.02, -0.80], [-0.26, -0.55], [-0.12, -0.36]]), at: BOX },
  { make: deck.coaming, fine: 'coaming' }, { from: 'first_drill', to: 'own_file', make: plans, sight: 'plans', at: [-4.25, -7.6], turn: 0.05 },
  { from: 'edge', make: floodlight, sight: 'floodlight', at: [-5.15, -7.30], turn: -0.22, size: 0.66 },
  { from: 'edge', to: 'part_pearls', make: posts, sight: 'posts', at: [-7.05, -6.55], turn: -0.08, size: 0.9 }, { from: 'part_pearls', make: posts, sight: 'posts', at: [-9.35, -6.65], turn: -0.05, size: 0.9 },   // die Werkbank braucht den Platz
  { from: 'first_crystal', make: crevice, sight: 'crevice', at: [-1.78, -7.10], turn: 0.08, keep: [1.3, 1.2, 0.9] },
  { from: 'counting', make: deck.chain },
  { from: 'counting', to: 'first_signal', make: lights, at: [0, 0], flat: true },
  { from: 'part_nodules', to: 'first_signal', make: yardFrame, sight: 'yard', at: [-0.35, -5.75], turn: -0.02, size: 1.2, keep: [2.2, 1.4, 0.8] },
  { from: 'part_nodules', to: 'first_signal', make: wreckage, sight: 'wreckage', at: [1.45, -7.15], turn: 0.18 },
  { from: 'first_signal', to: 'mussel_bed', make: radioBuoy, sight: 'buoy', at: [0.35, -9.75], keep: [3.9, 0.65, 0.65] }, { from: 'mussel_bed', make: radioBuoy, sight: 'buoy', at: [1.75, -13.2], keep: [3.9, 0.65, 0.65] }, { from: 'first_signal', make: deck.antenna },
  { from: 'ping', make: deck.dish, sight: 'sonar' },
  { from: 'directions', to: 'radio_3', make: () => tank(0), sight: 'tank', fine: 'tankframe', at: [1.5, -7.35], turn: -0.40, size: 0.9, keep: [2.1, 2.1, 1.0] },
  { from: 'radio_3', to: 'places', make: () => tank(0.55), sight: 'tank', fine: 'tankhalf', at: [1.5, -7.35], turn: -0.40, size: 0.9, keep: [2.1, 2.1, 1.0] },
  { from: 'places', make: saddles, sight: 'tanks', fine: 'saddles' }, { from: 'mussel_bed', make: legs, fine: 'legs' },
  { from: 'second_drone', to: 'mussel_bed', make: drones, sight: 'fleet', at: [-5.70, -8.28], turn: -0.27, size: 0.85 }, { from: 'mussel_bed', make: drones, sight: 'fleet', at: [-2.25, -8.22], turn: -0.10, size: 0.80 },
  { from: 'radio_2', make: deck.patches },
  { from: 'mussel_bed', make: mussels, sight: 'mussels', at: [2.10, -7.28], turn: -0.12, size: 0.95, keep: [1.0, 1.4, 0.9] },
  { from: 'own_file', make: shelf, sight: 'shelf', at: [-0.02, -7.30], turn: 0.05, keep: [1.8, 0.95, 0.5] },
  { from: 'trade', make: cargo, sight: 'cargo', at: [0.45, -10.95], turn: -0.12, size: 0.9, keep: [4.8, 0.85, 0.8] },
  { from: 'trade', to: 'blueprint', make: freight, sight: 'freight', at: [0.06, -5.65], turn: 0.05, size: 0.81, keep: [1.4, 1.4, 0.6] },
  { from: 'ask_name', make: deck.flags, fine: 'flags' }, { from: 'ask_name', to: 'first_part', make: lampions, sight: 'lampions', at: [0, 0], flat: true, keep: [2.2, 0.45, 0.45, 3.42, -7.02] }, { from: 'part_make', make: lampions, sight: 'lampions', at: [0, 0], flat: true, keep: [2.2, 0.45, 0.45, 3.42, -7.02] },
  { from: 'ask_name', to: 'blueprint', make: nook, sight: 'nook', at: [-2.58, -5.60], turn: 0.0, size: 1.0 },
  { from: 'part_pearls', to: 'first_part', make: () => rubble(0), sight: 'ground', station: true, keep: [1.5, 3.7, 2.3] }, { from: 'first_part', to: 'blueprint', make: () => rubble(1), sight: 'ground', station: true, keep: [5.2, 4.4, 3.2] }, { from: 'blueprint', to: 'part_make', make: () => rubble(2), sight: 'ground', station: true, keep: [7.6, 4.1, 2.9] },
  { from: 'part_pearls', to: 'first_part', make: () => workbench(false), sight: 'bench', at: [-4.72, -6.25], turn: 0.04, keep: [2.4, 1.4, 1.0] },
  { from: 'first_part', make: () => workbench(true), sight: 'bench', fine: 'welder', at: [-4.72, -6.25], turn: 0.04, keep: [2.4, 1.4, 1.0], sparks: [0.28, 0.9, 0.18] },
  { from: 'blueprint', make: drawingBoard, sight: 'board', at: BOARD, turn: -0.12, size: 0.88, keep: [1.9, 0.9, 0.6] }, { from: 'blueprint', make: deck.searchlights },
  { from: 'part_make', make: site, sight: 'ground', fine: 'site', station: true, keep: [20, 4.2, 2.6] }, { from: 'part_make', make: hoist, sight: 'ground', fine: 'hoist', station: true, until: true }, { from: 'part_make', make: marks, sight: 'ground', station: true, until: true },
];
// Wie der Rumpf aussieht: [Abschnitt, Bewuchs, Rost, neue Farbe, Schräglage, brennende Bullaugen]. Dazwischen wird gemittelt.
const HULL = [['first_run', 1, 1, 0, 1, 0], ['ask', 0.95, 1, 0, 1, 1], ['counting', 0.7, 0.95, 0, 0.95, 2], ['directions', 0.45, 0.85, 0, 0.85, 2], ['cut', 0.12, 0.7, 0.18, 0.75, 4],
  ['places', 0.05, 0.5, 0.35, 0.6, 5], ['mussel_bed', 0, 0.35, 0.5, 0, 5], ['first_part', 0, 0.12, 0.85, 0, 5], ['blueprint', 0, 0, 1, 0, 5], ['part_make', 0, 0, 1, 0, 5]].map(([key, ...v]) => [when(key), ...v]);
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

const clamp01 = (v) => T.MathUtils.clamp(v, 0, 1);
const GROW = 1.6;   // so viele Sekunden braucht etwas Neues, bis es steht
/** Der Deckel der Luke. Er dreht sich um x, sein Scharnier ist der Nullpunkt. Auf der Unterseite das Handrad und die Riegel */
export const HATCH = [0.50, 1.645, -0.225];
function lid() {
  const p = [can(0.198, 0.212, 0.030, dark, [0, 0.022, 0.225], [0, 0, 0], 36), can(0.150, 0.190, 0.020, '#3a4850', [0, 0.046, 0.225], [0, 0, 0], 36), can(0.182, 0.182, 0.010, brass, [0, 0.003, 0.225], [0, 0, 0], 36), box(0.10, 0.028, 0.10, dark, [0, 0.020, 0.030]), can(0.014, 0.014, 0.16, steel, [0, 0, 0], side, 12),
    can(0.012, 0.012, 0.050, steel, [0, -0.022, 0.225], [0, 0, 0], 10), ring(0.074, 0.009, red, [0, -0.044, 0.225], flat), ring(0.050, 0.010, steel, [0, 0.062, 0.225], [0, 0.5, 0], 3.2)];
  for (let i = 0; i < 3; i++) p.push(strut([0, -0.044, 0.225], [0.074 * Math.cos(i * 2.094), -0.044, 0.225 + 0.074 * Math.sin(i * 2.094)], 0.006, red, 6));
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.5; p.push(box(0.050, 0.014, 0.020, steel, [0.150 * Math.cos(a), -0.008, 0.225 + 0.150 * Math.sin(a)], [0, -a, 0], 0.004)); }
  return weld(T.mergeGeometries(p.map((g) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); return q; })));
}
/** Wie weit die Luke offen steht, 0 bis 1 */
export const swing = (mesh, open) => { mesh.rotation.x = -2.45 * open; };

/** Pflanzen, die von ihrer Wurzel aus wachsen, Äste von innen nach außen. aGrow: Wurzel und wann sie anfangen, aFar: wie weit sie reichen. uAge 1: fertig */
const sprouting = (age) => seaMaterial(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0, side: T.DoubleSide }), { relief: true, uniforms: { uAge: age }, vertexHead: 'attribute vec4 aGrow; attribute float aFar; uniform float uAge;',
  vertex: '{ float g = clamp((uAge - aGrow.w) / max(0.001, 0.98 - aGrow.w) * 1.35, 0.0, 1.0); g = g * g * (3.0 - 2.0 * g); vec3 way = transformed - aGrow.xyz; transformed = aGrow.xyz + way * min(1.0, g * 1.001 * aFar / max(length(way), 0.0001)); }', fragment: '{ vec2 r = rockRelief(vWorld * 1.7, nw, 0.7); diffuseColor.rgb *= 0.65 + 0.7 * r.x; }' });

/** Altes Leder: genarbt, auf den Kanten heller gescheuert, in den Falten dunkel */
const LEATHER = `{ vec3 q = stuck; float worn_ = speck(q * 5.0, sides).a * 0.6 + speck(q * 17.0, sides).a * 0.4; diffuseColor.rgb *= 0.62 + 0.62 * worn_; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.165, 0.095), smoothstep(0.54, 0.72, worn_) * 0.45);
  nw = normalize(nw + vTurned * (vec3(speck(q * 38.0, sides).a, speck(q * 38.0 + 0.37, sides).a, speck(q * 38.0 + 0.71, sides).a) - 0.5) * 0.42); roughnessFactor = 0.50 + 0.35 * (1.0 - worn_); }`;
/** Am Steuer des kleinen Boots: beide Hände an den Hebeln, der Blick geht am alten Rumpf entlang. alarm 0..1: Der Strom fällt aus, still 0..1: aufgesetzt */
const lerp = T.MathUtils.lerp, lever = new T.Vector3();
function steer({ pose, reach, group, arms, legs, head }, lit, boat, s, z, alarm, still) {
  boat.localToWorld(lit.uBulb.value.set(0.44, 1.03, 0)); lit.uUnit.value = z;
  const breath = Math.sin(s * 1.5), look = 0.34 * Math.sin(s * 0.62) + 0.16 * Math.sin(s * 1.37 + 1), start = alarm * (1 - still);
  pose(s, { rest: 0, yaw: lerp(look, 0.55 * Math.sin(s * 2.3), start) * (1 - 0.5 * still), nod: lerp(0.06 + 0.05 * Math.sin(s * 0.9), 0.26 + 0.12 * Math.sin(s * 3.1), alarm) + 0.10 * still });
  group.rotation.x = 0.05 + 0.010 * breath + 0.07 * start + 0.05 * still; group.rotation.z = 0.03 * Math.sin(s * 1.6 + 0.4) * (1 - still);
  for (const leg of legs) { leg.hip.rotation.set(-1.24 - group.rotation.x, 0, leg.side * 0.16); leg.knee.rotation.set(1.30 + 0.03 * Math.sin(s * 0.7 + leg.side), 0, 0); leg.foot.rotation.set(0.05, 0, 0); }
  // Die Hebel stehen fest, die Hände arbeiten daran: kleine Bewegungen, im Alarm kräftiges Rütteln
  group.updateMatrixWorld();
  for (const arm of arms) { const k = arm.side, tug = (0.004 * Math.sin(s * 2.1 + k) + 0.012 * start * Math.sin(s * 11 + k * 2)); const [x, y, w] = group.worldToLocal(boat.localToWorld(lever.set(0.604 + tug * 0.4, 0.661, -k * 0.190))).toArray(); reach(arm, { at: [x, y, w], palm: [-k * 0.30, -0.85, -0.25], fingers: [-k * 0.20, -0.30, 1], pole: [k * 0.9, -0.55, -0.35], hand: 'grip' }, 1); }
}

export class Meridian {
  /** env: die Umgebung mit height, group und den gemeinsamen Materialien. station: Platz der Station */
  constructor(env, station) {
    Object.assign(this, { env, station, chapter: null, now: hullAt(0), t: 1, news: [] });
    this.sprout = { value: 1 };
    this.look = { uMoss: { value: 1 }, uRust: { value: 1 }, uPaint: { value: 0 }, uFray: { value: 0 }, uName: { value: 0 }, uFlood: { value: 0 }, uWet: { value: 0 }, uWash: { value: 0 }, uCreep: { value: 1 }, tName: { value: nameplate() } };
    this.hull = seaMaterial(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.35 }), { relief: true, silt: '0.45 * mix(0.45, 1.0, uRust) * (1.0 - inked_)', skin: `vec3 before_ = diffuseColor.rgb; gear(0.62, mix(0.28, 0.95, uRust), diffuseColor, nw, roughnessFactor, metalnessFactor, high);
      { // Rost läuft aus Nieten und Fugen, siehe stains() in richpack/meridian.py. Auf neuer Farbe nur noch ein Hauch
        float run_ = smoothstep(0.04, 0.75, vWear.z * (0.55 + 0.9 * blot)) * mix(0.16, 1.0, uRust), pale_ = smoothstep(0.02, 0.10, vWear.z) * smoothstep(0.35, 0.12, vWear.z) * uRust;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.095, 0.040) * (0.6 + 0.8 * stain), pale_ * 0.35); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.26, 0.085, 0.022), vec3(0.075, 0.026, 0.013), smoothstep(0.35, 0.95, vWear.z + 0.4 * (stain - 0.5))), run_ * 0.88);
        roughnessFactor = mix(roughnessFactor, 0.95, run_); metalnessFactor *= 1.0 - run_; diffuseColor.rgb = mix(diffuseColor.rgb, before_ * (0.80 + 0.35 * blot), inked_ * 0.92); }`, uniforms: this.look, vertexHead: 'varying vec3 vPart;', vertex: 'vPart = position;',
      fragmentHead: 'float inked_ = 0.0; varying vec3 vPart; uniform float uMoss, uRust, uPaint, uFray, uName, uFlood, uWet, uWash, uCreep; uniform sampler2D tName;', fragment: /* glsl */`
      { float up = nw.y, a = atan(vPart.z, vPart.y), body = step(length(vPart.yz), 0.9); vec3 plain = nw; 
        #ifdef RICH
          vec3 flat_ = nw; vec2 r = rockRelief(vPart * 0.72, flat_, 0.2);   // die Platten sind echte Form, siehe richpack/meridian.py
        #else
          vec2 r = rockRelief(vPart * 0.72, nw, mix(0.22, 0.65, uRust));
        #endif
           // am Boot festgemacht, denn es bewegt sich auch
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
        #ifdef RICH
          seam = 0.10 - 0.10 * vWear.x;
        #endif
        diffuseColor.rgb *= 1.0 - 0.38 * smoothstep(0.012, 0.003, seam) * body;
        // Der Name über den Bullaugen
        vec2 uv = vec2((vPart.x + 1.30) / 2.6, (0.98 - a) / 0.34);
        vec2 ink = body * step(0.0, vPart.z) * step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0) * texture2D(tName, uv).rg * uName;
        float wipe = body * smoothstep(1.55, 1.15, length(vec2(vPart.x * 0.95, (a - 0.81) * 3.2))) * uName;   // hier wurde gewischt
        float moss = smoothstep(0.35, 0.9, up + (r.x - 0.5) * 0.7 + (uMoss - 1.0) * 1.1) * (1.0 - wipe) * step(0.01, uMoss);
        float isle = smoothstep(0.38, 0.62, texture2D(tSand, vPart.xy * 0.13 + vPart.z * 0.09).a * 0.7 + texture2D(tSand, vPart.zx * 0.47 + vPart.y * 0.31).a * 0.3), reach = uCreep * 1.35 - 0.47, edge = min(seam, abs(up - 0.72) * 0.9) + (isle - 0.5) * 0.7 + (r.y - 0.5) * 0.16, spread = uCreep >= 1.0 ? 1.0 : smoothstep(reach + 0.05, reach - 0.05, edge), rim = spread * smoothstep(reach - 0.14, reach, edge) * (1.0 - uCreep);   // im Zeitraffer kriecht der Bewuchs aus Nähten und Kanten hervor, vorn frisch und hellgrün
        moss *= spread;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.125, 0.070) * (0.5 + r.x), moss * 0.72);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.075, 0.125, 0.045) * (0.45 + 1.1 * r.x), max(rim, spread * (1.0 - uCreep) * 0.7) * smoothstep(-0.9, 0.3, up) * (1.0 - wipe) * 0.75);
        // Helle Buchstaben auf Rost, dunkle auf neuer Farbe, dazwischen nichts Halbes. Der Name kommt zuletzt: Kein Moos und kein Rost deckt ihn zu
        float navy = smoothstep(0.42, 0.58, front);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb * 0.42, vec3(0.42, 0.37, 0.27), navy), ink.g * mix(0.85, 0.25, navy));
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.70, 0.62, 0.43), vec3(0.006, 0.020, 0.042), navy), ink.r * (0.86 + 0.14 * r.x));
        inked_ = ink.r; moss *= 1.0 - ink.g; worn *= 1.0 - ink.r * 0.8;
        metalnessFactor *= 1.0 - max(worn, moss); roughnessFactor = mix(mix(0.5, 0.34, front), 0.95, max(worn, moss));
        metalnessFactor *= 1.0 - ink.r * navy; roughnessFactor = mix(roughnessFactor, 1.0, ink.r * navy);   // Buchstaben matt, sonst verschwinden sie im Glanz der neuen Farbe
        // Die Scheinwerfer im Hof strahlen den Rumpf von vorn an
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1.25, 1.05, 0.72) * mix(0.62, 0.4, front) * uFlood * max(0.0, nw.z * 0.8 + 0.25) * smoothstep(3.1, 0.3, length(vec2(vPart.x + 0.4, vPart.y * 1.3))) * 0.8;
        diffuseColor.rgb *= 1.0 - 0.22 * uWet; roughnessFactor = mix(roughnessFactor, 0.13, uWet * 0.8);
        if (uWash > 0.01) {   // im Sturm: Wasser läuft in Schleiern vom Deck
          float down = a * 1.1, run = texture2D(tSand, vec2(vPart.x * 0.55, abs(down) * 0.16 - uTime * 0.16)).a * 0.55 + texture2D(tSand, vec2(vPart.x * 1.9, abs(down) * 0.42 - uTime * 0.31)).a * 0.45, sheet = smoothstep(0.66 - 0.30 * uWash, 0.80 - 0.22 * uWash, run) * uWash * smoothstep(2.6, 1.2, abs(a));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 0.66, 0.70), sheet * 0.75); roughnessFactor = mix(roughnessFactor, 0.45, sheet); metalnessFactor *= 1.0 - sheet; } }` });
    this.fittings = seaMaterial(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.45 }), { relief: true, silt: '0.45', skin: GEAR(0.9, 0.9), uniforms: this.look, vertexHead: 'varying vec3 vPart;', vertex: 'vPart = position;',   // wie env.steel, nur am Boot festgemacht
      fragmentHead: 'varying vec3 vPart; uniform float uWet;', fragment: '{ vec2 r = rockRelief(vPart, nw, 0.12); diffuseColor.rgb *= (0.55 + 0.7 * r.x) * (1.0 - 0.2 * uWet); roughnessFactor = mix(roughnessFactor, 0.12, uWet * 0.8); }' });
    const boat = this.boat = new T.Group(), yard = this.yard = new T.Group();
    this.solids = [{ at: [0, 0, 0], r: [4.0, 1.25, 1.35], turn: 0 }, { at: [0, 0, 0], r: [2.3, 3.7, 0.9], turn: 0 }];   // Rumpf und Turm mit Antenne: Davor weichen Kamera und Tiere aus
    env.solids.push(...this.solids);
    this.blocks = THINGS.filter((thing) => thing.keep).map((thing) => {
      const [x, z] = thing.station ? [station[0], station[1] + 0.4] : thing.at, [high, wide, deep, dx = 0, dz = 0] = thing.keep;   // sie stehen auf dem Boden, deshalb drückt keiner ein Tier in den Sand
      return { thing, at: [x + dx, env.height(x + dx, z + dz), z + dz], r: [wide, high, deep], turn: thing.turn ?? 0, k: 0 };
    });
    env.solids.push(...this.blocks);
    this.moor(BERTHS[0]);
    const ship = this.ship = new T.Mesh(weld(submarine()), this.hull);
    this.lamps = { uTone: { value: [0, 0, 0, 0, 0] }, uCrew: { value: 0 } };
    this.glass = new T.Mesh(panes(), cabins(this.lamps)); furnish(this.glass, Array.from({ length: 10 }, (_, i) => ({ from: i * 33, kind: i % 5, turned: false })));
    this.tones = Array.from({ length: 5 }, () => ({ now: 0, goal: 0 }));
    ship.receiveShadow = true;
    boat.add(ship, this.glass);
    env.group.add(boat, yard);
    // Fest gebaut ist alles Alte in je einem Netz pro Material, Neues wächst daneben kurz heran und kommt dann dazu
    this.materials = { steel: env.steel, rust: env.rust, light: env.light, stone: env.coral, beam: this.shine(), glass: new T.MeshStandardMaterial({ color: '#8fd0dc', transparent: true, opacity: 0.20, roughness: 0.04, metalness: 0.1, envMapIntensity: 3, depthWrite: false }), rock: seaMaterial(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), { ...env.stone, skin: env.stone.skin + BURIED }), hide: hide(), dome: acrylic(), cleft: cleft(env.stone), gem: gemstone() };
    this.fixed = Object.fromEntries(['boat', 'yard'].map((where) => [where, Object.fromEntries(Object.keys(this.materials).map((name) => {
      const mesh = new T.Mesh(new T.BufferGeometry(), this.paint(name, where));
      mesh.castShadow = false; mesh.receiveShadow = !['light', 'beam', 'glass', 'dome'].includes(name); mesh.renderOrder = ['beam', 'glass', 'dome'].includes(name) ? 4 : 0; mesh.visible = false;
      this[where].add(mesh);
      return [name, mesh];
    }))]));
    this.dish = new T.Mesh(dishHead(), this.fittings);   // die drehende Sonarschüssel
    this.dish.geometry.userData.better = () => named('yard-dish');
    this.dish.position.set(...DISH);
    boat.add(this.dish);
    this.lid = new T.Mesh(lid(), this.fittings);
    this.lid.position.set(...HATCH);
    boat.add(this.lid);
    // Die beiden Suchscheinwerfer: Kopf, leuchtendes Glas und Lichtkegel schwenken zusammen, siehe sweep() in fixtures.js
    const head = lampHead(), glass = lampGlass(), mirror = lampMirror(), bulb = lampBulb(), cone = lampBeam(), rays = this.rays = this.shine();
    this.heads = LAMPS.map((at) => { const mesh = new T.Mesh(head, this.fittings), beam = Object.assign(new T.Mesh(cone, rays), { renderOrder: 5 }); mesh.position.set(...at); mesh.visible = false; mesh.add(new T.Mesh(glass, env.light), beam); boat.add(mesh); return mesh; });
    // Über Wasser sind sie aus, dann sieht man durch das Glas in den Spiegel, siehe twin()
    this.pane = Object.assign(new T.MeshStandardMaterial({ color: '#dfeee8', roughness: 0.06, metalness: 0, transparent: true, opacity: 0.24, depthWrite: false })); this.cold = new T.MeshStandardMaterial({ color: '#e9e2cf', roughness: 0.18, metalness: 0 });
    this.inside = () => [new T.Mesh(mirror, this.fittings), new T.Mesh(bulb, this.cold), Object.assign(new T.Mesh(glass, this.pane), { renderOrder: 6 })];
    const blades = [ball(0.1, brass, [0, 0, 0], [1.3, 1, 1])];
    for (let i = 0; i < 5; i++) blades.push(part(new T.BoxGeometry(0.05, 0.46, 0.17), brass, { at: [0, 0.24, 0], turn: [0, 0.6, 0] }).applyMatrix4(new T.Matrix4().makeRotationX(i * 1.2566)));
    this.propeller = new T.Mesh(weld(T.mergeGeometries(blades)), this.fittings);
    this.propeller.position.set(-3.37, 0, 0);
    boat.add(this.propeller);
    this.show();
  }

  /** Steht die Station? Dann braucht niemand mehr Seile und Haken auf ihrem Platz */
  settled(stands) {
    if (stands === Boolean(this.stands)) return;
    this.stands = stands;
    if (this.chapter === null) return;
    const rest = this.after.filter(({ until }) => !until);
    this.finish(); this.after = stands ? rest : [...rest, ...THINGS.filter(({ until, from }) => until && when(from) <= this.chapter)]; this.build(this.after);
  }
  /** Seile, Haken, Lichtkegel und was am Boden liegt (mark) als eigene Netze, die der Film bewegen kann: [Netz, Name] */
  rigging() { return THINGS.filter(({ until }) => until).flatMap((thing) => Object.entries(this.shapes(thing)).map(([name, shape]) => [Object.assign(new T.Mesh(Object.assign(shape.clone(), thing.fine && name === 'steel' ? { userData: { better: () => whole(thing) } } : {}), name === 'beam' ? this.shine() : this.materials[name]), { renderOrder: name === 'beam' ? 4 : 0, frustumCulled: false }), thing.make === marks ? 'mark' : name])); }

  /** Legt das Boot an einen Liegeplatz. Alle anderen fragen hier nach: x, z, turn, ground und tower */
  moor(berth) {
    const [x, z] = berth.at, { turn } = berth, ground = this.env.height(x, z) + berth.lift, [a, b] = beside(berth, 0.45, 0), [hull, top] = this.solids;
    Object.assign(this, { berth, x, z, turn, ground, tower: [a, ground + 1.75, b] });   // tower: Spitze des Turms, siehe frameField in scene.js
    this.env.hollow.value = Number(berth !== BERTHS[0]);   // die Mulde am alten Platz
    hull.at = [x, ground, z]; top.at = [a, ground, b]; hull.turn = top.turn = turn;
  }

  /** Lichtkegel: oben hell, nach unten und zum Rand hin aufgelöst */
  shine() {
    return new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexColors: true, uniforms: { uTime: uniforms.uTime, uRich: uniforms.uRich, tSand: uniforms.tSand, uPower: { value: 1 } },
      vertexShader: /* glsl */`varying vec3 vTone, vAt; varying float vEdge;
        void main() { vTone = color; vAt = (modelMatrix * vec4(position, 1.0)).xyz; vEdge = abs(dot(normalize((modelMatrix * vec4(normal, 0.0)).xyz), normalize(cameraPosition - vAt))); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }`,
      fragmentShader: /* glsl */`varying vec3 vTone, vAt; varying float vEdge; uniform float uTime, uPower, uRich; uniform sampler2D tSand;
        void main() { if (uRich > 0.5) { float tone = max(vTone.r, max(vTone.g, vTone.b)), murk = texture2D(tSand, vAt.xy * 0.23 + vec2(uTime * 0.010, -uTime * 0.017)).a * texture2D(tSand, vAt.zy * 0.57 - uTime * 0.013).a * 3.4; gl_FragColor = vec4(vTone * mix(vec3(0.42, 0.95, 0.92), vec3(0.72, 1.0, 1.02), min(tone, 1.0)) * (0.10 + 0.90 * tone * tone) * tone * uPower * 0.0072 * pow(clamp(vEdge, 0.0, 1.0), 4.2) * smoothstep(-0.6, 1.8, vAt.y) * murk, 1.0); return; } float dust = 0.82 + 0.18 * sin(vAt.x * 5.0 + vAt.y * 1.7 - uTime * 0.5) * sin(vAt.z * 4.0 + vAt.y * 2.3 + uTime * 0.4); gl_FragColor = vec4(vTone * uPower * 0.21 * pow(smoothstep(0.0, 1.0, vEdge), 1.7) * smoothstep(-0.6, 1.8, vAt.y) * dust, 1.0); }` });
  }

  /** Formen einer Sache, fertig verschoben: am Boot, im Hof oder am Platz der Station */
  shapes(thing) {
    if (thing.shapes) return thing.shapes;
    const made = thing.make(this.env), out = {}, [x, z] = thing.station ? [this.station[0], this.station[1] + 0.4] : thing.at ?? [0, 0], y = (thing.at || thing.station) && !thing.flat ? this.env.height(x, z) : 0;   // flat: Höhen stehen schon in der Form
    thing.where = thing.at || thing.station ? 'yard' : 'boat';
    thing.root = [x, y, z];
    for (const [name, parts] of Object.entries(made)) if (parts.length) out[name] = weld(T.mergeGeometries(place(parts.map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => { g.deleteAttribute('uv'); return g; }), x, z, { turn: thing.turn ?? 0, size: thing.size ?? 1, y })));
    thing.shapes = out;
    return out;
  }

  /** Dieselben Formen in ihren eigenen Maßen, für richpack/polish.py und finery.js */
  raw(thing) {
    if (thing.raw) return thing.raw;
    toys.mark = true; const made = thing.make(this.env); toys.mark = false; thing.toys = []; thing.paper = made.paper; delete made.paper;
    for (const parts of Object.values(made)) for (const g of parts.filter((q) => q.userData.toy)) {   // hier steht eine kleine Drohne, siehe Finery
      const p = g.attributes.position, [o, x, y, z] = [0, 1, 2, 3].map((i) => new T.Vector3().fromBufferAttribute(p, i)); thing.toys.push([g.userData.toy, new T.Matrix4().makeBasis(x.sub(o), y.sub(o), z.sub(o)).setPosition(o)]); parts.splice(parts.indexOf(g), 1);
    }
    thing.lamps = thing.paper || !thing.at && !thing.station || thing.fine === 'hoist' ? [] : (made.light ?? []).flatMap((g) => {   // nackte Leuchtkugeln bekommen Fassung und Schutzgitter, siehe Finery
      g.computeBoundingBox(); const { min, max } = g.boundingBox, [a, b, c] = [max.x - min.x, max.y - min.y, max.z - min.z]; return a > 0.058 && a < 0.13 && Math.abs(a - b) < 0.004 && Math.abs(a - c) < 0.004 && g.attributes.position.count > 200 ? [[(min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2, a / 2]] : []; });
    return thing.raw = Object.fromEntries(Object.entries(made).filter(([, parts]) => parts.length).map(([name, parts]) => [name, weld(bare(thing, name, weld(T.mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => { g.deleteAttribute('uv'); return g; })))))]));
  }

  paint(name, where) { return where === 'boat' && name === 'steel' ? this.fittings : this.materials[name]; }

  build(things) {
    for (const where of ['boat', 'yard']) for (const [name, mesh] of Object.entries(this.fixed[where])) {
      const here = things.filter((thing) => this.shapes(thing)[name] && thing.where === where), parts = here.map((thing) => this.shapes(thing)[name]);
      mesh.geometry.dispose();
      mesh.visible = parts.length > 0;
      mesh.geometry = parts.length ? T.mergeGeometries(parts) : new T.BufferGeometry();
      if (parts.length) mesh.geometry.userData.better = () => gathered(here.map((thing) => [thing, this.raw(thing)[name]]));
    }
    this.things = things; this.fresh = true;   // scene.js holt die feinen Formen noch im selben Bild
    if (this.finery) this.finery.set(things);
    if (this.bunting) { this.bunting.visible = this.rails.visible && this.fitted('flags'); for (const [name, mesh] of Object.entries(this.stand)) mesh.visible = this.rails.visible && this.fitted(name); }
  }

  fitted(fine) { return Boolean(this.things?.some((thing) => thing.fine === fine)); }

  /** Tiefsee: Muscheln und Segeltuch in echt, siehe finery.js */
  refine(on) {
    if (on && !this.finery) { this.finery = new Finery(this.yard, this.env.steel, (thing) => this.raw(thing)); if (this.things) this.finery.set(this.things); }
    if (on && !this.fins) { this.stand = { legs: fitting('legs', this.fittings), saddles: fitting('saddles', this.fittings), coaming: fitting('coaming', this.fittings) }; this.boat.add(this.fins = fitting('planes', this.hull), ...Object.values(this.stand)); const { ship, propeller } = this; ship.geometry.userData.better = () => named('yard-hull'); propeller.geometry.userData.better = screw; this.lid.geometry.userData.better = () => named('yard-lid'); }
    this.fine = on; this.propeller.visible = on || this.now.spin > 0; if (this.fins) { this.fins.visible = on; for (const [name, mesh] of Object.entries(this.stand)) mesh.visible = on && this.fitted(name); }
    if (on && !this.rails) this.boat.add(this.rails = towerFittings(this.fittings), this.guard_ = fitting('rail', this.fittings), this.growth = fitting('growth', settlers({ uMoss: this.look.uMoss, uAge: this.sprout })), this.bunting = bunting());
    if (this.finery) this.finery.group.visible = this.rails.visible = this.guard_.visible = this.growth.visible = on;
    if (this.bunting) this.bunting.visible = on && this.fitted('flags');
  }

  /** Beim ersten Mal steht gleich alles, danach wächst das Neue heran. Gibt true zurück, wenn es etwas zu sehen gibt. */
  set(chapter) {
    if (chapter === this.chapter) return false;
    const first = this.chapter === null, has = (at) => THINGS.filter(({ from, to, until }) => (!from || when(from) <= at) && (!to || when(to) > at) && !(until && this.stands)), after = has(chapter), before = first ? after : has(this.chapter);
    this.finish();
    this.from = structuredClone(this.now);
    this.to = hullAt(chapter);
    const berth = BERTHS.findLast(({ from }) => when(from) <= chapter), moved = !first && berth !== this.berth;
    this.moor(berth);
    if (moved) this.landing = { t: 0, down: false };   // sie ist aufgetaucht und kommt jetzt zurück: Das sieht man, siehe land()
    this.chapter = chapter;
    this.t = first ? 1 : 0;
    if (moved) this.from.tilt = this.now.tilt = this.to.tilt;
    const old = after.filter((thing) => before.includes(thing) || (moved && !thing.at && !thing.station));   // was am Rumpf hängt, bringt sie schon mit
    this.build(first ? after : old);
    this.after = after;
    this.news = first ? [] : after.filter((thing) => !old.includes(thing)).flatMap((thing) => Object.entries(this.shapes(thing)).map(([name, g]) => {
      const mesh = new T.Mesh(g.clone().translate(...thing.root.map((v) => -v)), this.paint(name, thing.where));
      mesh.geometry.userData.better = () => gathered([[thing, this.raw(thing)[name]]]).translate(...thing.root.map((v) => -v));
      mesh.position.set(...thing.root);
      mesh.scale.setScalar(0.001);
      this[thing.where].add(mesh);
      return mesh;
    }));
    this.fresh = true; this.sparks = after.find((thing) => thing.sparks);
    for (const block of this.blocks) block.on = after.includes(block.thing);
    this.env.replan();
    if (first) this.guard(1);
    this.spot = null;
    // Wohin die Kamera schaut, wenn sie Neues zeigt: zwischen das Boot und das, was dazukam
    const fresh = after.findLast((thing) => !before.includes(thing) && thing.where === 'yard' && !thing.flat)?.root ?? [this.x + 0.3, 0, this.z + 0.7];
    this.focus = [(this.x + fresh[0] * 1.6) / 2.6, this.ground + 0.35, (this.z + fresh[2] * 1.6) / 2.6];
    this.far = moved ? 4.2 : 0;   // bei der Landung schaut die Kamera von weiter weg zu
    if (moved) this.focus = [this.x + 1.5, this.ground + 0.1, this.z + 0.8];
    if (first || moved) { if (first) { this.now = structuredClone(this.to); this.landing = null; } this.show(); }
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
    swing(this.lid, 0);   // unter Wasser ist sie immer zu
    this.propeller.visible = now.spin > 0 || Boolean(this.fine);
  }

  /** Zweites Kapitel: Sie kommt mit Licht von oben, sinkt langsam auf ihre Beine, wirbelt Sand auf, dann ist es still */
  land(dt, reduced, time) {
    const { landing: l, boat, env } = this;
    l.t = reduced ? 1 : Math.min(1, l.t + dt / 8.5);
    const k = clamp01(l.t / 0.80), left = 1 - k * k * k * (k * (k * 6 - 15) + 10), after = clamp01((l.t - 0.80) / 0.08), sway = left * 0.05;
    boat.position.set(this.x - 1.9 * left, this.ground + 5.4 * left - 0.035 * Math.sin(after * Math.PI), this.z - 1.2 * left);
    boat.rotation.set(Math.sin(time * 0.9) * sway, this.turn + 0.22 * left, Math.sin(time * 0.7 + 1) * sway - 0.10 * Math.sin(left * Math.PI) * left);
    if (!this.beams) {
      const cones = [-1, 1].map((s) => { const g = new T.CylinderGeometry(0.07, 1.15, 6.5, 30, 12, true).translate(0, -3.25, 0).rotateZ(0.62).translate(2.75, -0.30, 0.30 * s), p = g.attributes.position, tone = []; for (let i = 0; i < p.count; i++) { const q = 0.85 * Math.max(0, 1 - Math.hypot(p.getX(i) - 2.75, p.getY(i) + 0.3) / 6.6) ** 1.6; tone.push(q, q * 0.92, q * 0.74); } g.deleteAttribute('uv'); return g.setAttribute('color', new T.Float32BufferAttribute(tone, 3)); });
      boat.add(this.beams = Object.assign(new T.Mesh(T.mergeGeometries(cones), this.shine()), { renderOrder: 5 }));
    }
    this.beams.material.uniforms.uPower.value = clamp01(l.t / 0.06) * (1 - clamp01((l.t - 0.88) / 0.10));
    env.hollow.value = clamp01(l.t / 0.25);
    env.movers = l.t < 1 ? [{ at: boat.position.toArray(), r: [3.9, 1.9, 1.6], turn: this.turn, k: 1 }] : [];   // Tiere machen Platz
    if (l.t >= 0.80 && !l.down) { l.down = true; this.touched = !reduced; }
    if (l.t < 1) return;
    this.landing = null;
    boat.remove(this.beams); this.beams.geometry.dispose(); this.beams.material.dispose(); this.beams = null;
    this.show();
  }

  /** Schutzkörper kommen und gehen langsam mit ihrer Sache, so weichen die Tiere ohne Ruck aus. share: Anteil des Wegs in diesem Schritt */
  guard(share) { for (const block of this.blocks) block.k = clamp01(block.k + (block.on ? share : -share)); }

  update(time, dt, reduced) {
    if (this.after) this.guard(dt / 3);
    if (this.landing) this.land(dt, reduced, time);   // solange wartet alles andere
    else if (this.t < 1) {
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
    if (this.now.spin > 0) this.propeller.rotation.x = time * 1.6;
    sweep(this.heads, this.chapter >= when('blueprint') && !this.landing, time, this.env.group, this.station, BOARD, reduced, this.cheap, T.MathUtils.smoothstep(this.boat.position.y - this.ground, 0.8, 6));
  }

  /** Für den Film am Anfang (prologue.js): Tang und Krusten am Rumpf einzeln, damit sie wachsen können. young() räumt sie wieder weg */
  old() {
    const things = this.after.filter((thing) => thing.old);
    this.build(this.after.filter((thing) => !thing.old && !thing.wire && thing.make !== skiff));
    // Kabel und Kasten legt erst, wer mit dem kleinen Boot kommt: siehe prologue.js
    this.wire = this.after.filter((thing) => thing.wire).flatMap((thing) => Object.entries(this.shapes(thing)).map(([name, g]) => { const mesh = new T.Mesh(g, this.paint(name, thing.where)); mesh.visible = false; this[thing.where].add(mesh); return mesh; }));
    if (this.fine) { this.age = this.sprout; return []; }
    this.age = { value: 1 }; const material = sprouting(this.age);
    return things.flatMap((thing, k) => Object.values(thing.make(this.env)).map((parts) => {   // Krusten zuerst, der hohe Tang zuletzt. Jede Pflanze hat ihre eigene Zeit
      const mesh = new T.Mesh(T.mergeGeometries(parts.map((part_, i) => {
        const g = part_.index ? part_.toNonIndexed() : part_, p = g.attributes.position, root = part_.userData.root, from = (thing.make === deck.crust ? 0.34 : 0.50) + ((i * 0.618 + k * 0.3) % 1) * 0.26, data = new Float32Array(p.count * 4), far = new Float32Array(p.count); let most = 0; g.deleteAttribute('uv');
        for (let j = 0; j < p.count; j++) { data.set([...root, from], j * 4); most = Math.max(most, Math.hypot(p.getX(j) - root[0], p.getY(j) - root[1], p.getZ(j) - root[2])); }
        g.setAttribute('aGrow', new T.BufferAttribute(data, 4)); g.setAttribute('aFar', new T.BufferAttribute(far.fill(most), 1)); return g; })), material);
      this.boat.add(mesh); return mesh; }));
  }
  young(meshes) { for (const mesh of this.wire ?? []) mesh.removeFromParent(); this.wire = null; for (const mesh of meshes) { mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); } this.build(this.after); }

  /** Wo ein Punkt des eigenen Boots liegt, solange es neben dem Feld im Sand steht, im Maß der Umgebung */
  aboard(x, y, z) {
    const thing = THINGS.find(({ make }) => make === skiff); this.shapes(thing);
    return V(x, y, z).applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(LEAN[0], 0, LEAN[1])).setPosition(0, -0.05, 0)).applyAxisAngle(V(0, 1, 0), thing.turn).add(V(...thing.root));
  }

  /** Das eigene Boot als bewegliche Gruppe. home: sein Platz, lean: wie es dort liegt */
  /** own: Man schaut mit den Augen dieses Menschen, darum fehlt sein Kopf */
  loose(own = false) {
    const thing = THINGS.find(({ make }) => make === skiff), [x, , z] = this.shapes(thing) && thing.root, group = new T.Group(), lamps = bulbs(this.materials.light.clone()), glow = { value: 0 }, crash = { value: 0 }, coat = hide(crash);
    // Innen brennt eine kleine Lampe über dem Sitz
    const [cabin, soft] = [[0.5, GEAR(4.6, 0.42)], [0.62, LEATHER]].map(([roughness, skin]) => seaMaterial(new T.MeshStandardMaterial({ vertexColors: true, roughness }), { uniforms: { uCabin: glow }, vertexHead: 'varying vec3 vPart, vFace;', vertex: 'vPart = position; vFace = normal;', fragmentHead: 'varying vec3 vPart, vFace; uniform float uCabin;',
      fragment: '{ vec3 to = vec3(0.60, 1.03, 0.0) - vPart; float far = dot(to, to); totalEmissiveRadiance += diffuseColor.rgb * vec3(2.3, 1.55, 0.85) * uCabin * (0.12 + max(0.0, dot(normalize(vFace), to / sqrt(far)))) / (0.45 + far * 5.0); }', skin }));
    // Auf „Tiefsee“ sitzt da ein richtiger Mensch, sonst die einfache Figur aus skiff.js
    const lit = { uCabin: glow, uBulb: { value: V() }, uUnit: { value: 1 } }, suited = [], dress = (cut) => (m) => { suited.push(m); return seaMaterial(m, { caustics: '0.0', uniforms: lit, fragmentHead: 'uniform float uCabin, uUnit; uniform vec3 uBulb;', skin: `${OWNSUIT()} ${cut} { vec3 to = (uBulb - vWorld) / uUnit; float far = dot(to, to); totalEmissiveRadiance += diffuseColor.rgb * vec3(2.3, 1.55, 0.85) * uCabin * (0.10 + max(0.0, dot(nw, to / sqrt(far)))) / (0.45 + far * 5.0); }` }); };
    const pilot = this.fine ? createDiver({ whole: true, boots: true, mine: true, dress: dress(`if (vStick.z < -0.069${own ? ' || vStick.y > 0.258 || (vStick.z > 0.084 && vStick.y > 0.10)' : ''}) discard;`) }) : null;   // die Flasche steckt in der Halterung hinter dem Sitz
    if (own && pilot) pilot.head.visible = false;
    if (pilot) { const hood = dress('')(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.05 })), [first] = suited; pilot.group.traverse((o) => { if (o.material === first && o.parent !== pilot.group) o.material = hood; }); pilot.group.position.set(0.474, 0.575, 0); pilot.group.rotation.set(0, Math.PI / 2, 0, 'YXZ'); pilot.group.scale.setScalar(0.88); group.add(pilot.group); }
    for (const [name, parts] of Object.entries(skiff(false, Boolean(pilot)))) {
      const mesh = new T.Mesh(weld(T.mergeGeometries(parts.map((g) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); return g; }))), name === 'light' ? lamps : name === 'cabin' ? cabin : name === 'soft' ? soft : name === 'hide' ? coat : name === 'steel' ? this.fittings : this.materials[name]);
      mesh.renderOrder = name === 'dome' ? 4 : 0;
      group.add(mesh);
    }
    const props = PROPS.map((at, i) => { const mesh = new T.Mesh(weld(T.mergeGeometries(propeller(i * 2 - 1))), this.fittings); mesh.position.set(...at); group.add(mesh); return mesh; });
    const rays = this.shine(), cones = [-1, 1].map((side_) => {   // die beiden Lichtkegel, nach vorn hin immer schwächer
      const g = new T.CylinderGeometry(0.06, 0.62, 4.2, 30, 14, true).translate(0, -2.1, 0).rotateZ(Math.PI / 2 - 0.16).rotateY(-0.07 * side_).translate(0.50, 1.32, 0.20 * side_), p = g.attributes.position, tone = [];
      for (let i = 0; i < p.count; i++) { const k = 1.35 * Math.max(0, 1 - (p.getX(i) - 0.5) / 4.2) ** 2.2; tone.push(k, k * 0.90, k * 0.68); }
      g.deleteAttribute('uv'); return g.setAttribute('color', new T.Float32BufferAttribute(tone, 3));
    });
    const beam = new T.Mesh(T.mergeGeometries(cones), rays); beam.renderOrder = 5; group.add(beam);
    this.env.group.add(group);
    const home = V(x, thing.root[1] - 0.05, z);
    return { group, home, lamps, beam, props, crash, pilot, cabin: glow, lean: LEAN, turn: thing.turn, steer: pilot && ((s, z, alarm, still) => steer(pilot, lit, group, s, z, alarm, still)),
      done: () => { group.removeFromParent(); for (const mesh of group.children) if (mesh.isMesh) mesh.geometry.dispose(); pilot?.group.traverse((o) => { if (o.isMesh && !o.geometry.userData.shared) o.geometry.dispose(); }); for (const m of [lamps, cabin, soft, rays, coat, ...suited]) m.dispose(); } };
  }

  /** Über Wasser ist der Rumpf nass und die Scheinwerfer vom Hof sind weit weg */
  soak(on) { this.look.uWet.value = Number(on); this.look.uFlood.value = on ? 0 : this.now.flood; this.look.uWash.value = 0; }

  /** Noch einmal dasselbe Boot für eine andere Szene, mit denselben Formen und Farben. Nach jedem Umbau neu holen. */
  twin() {
    this.finish();
    const g = new T.Group();
    const own = this.boat.children.filter((o) => o.visible && (this.chapter >= when('blueprint') || !this.heads.includes(o)));   // ohne ihre Halter hingen die Scheinwerfer frei in der Luft
    for (const o of own) g.add(Object.assign(new T.Mesh(o.geometry, o.material), { name: o === this.propeller ? 'propeller' : o === this.dish ? 'dish' : o === this.lid ? 'lid' : '' }));
    g.children.forEach((o, i) => { const from = own[i]; o.position.copy(from.position); o.rotation.copy(from.rotation); if (this.heads.includes(from)) o.add(...this.inside()); });
    return g;
  }

  /** Schweißfunken an der Werkbank, in Schüben */
  spray(particles, dt, scale, time) {
    if (!this.sparks || this.t < 1 || Math.sin(time * 0.55) + Math.sin(time * 1.3) < 0.5 || Math.random() > dt * 60) return;
    const { sparks, root, turn } = this.sparks, v = this.spot ??= this.yard.localToWorld(V(root[0] + sparks[0] * Math.cos(turn) + sparks[2] * Math.sin(turn), root[1] + sparks[1], root[2] - sparks[0] * Math.sin(turn) + sparks[2] * Math.cos(turn))).divideScalar(scale);
    const r = () => Math.random() - 0.5;
    if (rich.on) { for (let i = 0; i < 5; i++) particles.spawn(v.x * scale, v.y * scale, v.z * scale, r() * 2.6, 0.3 + Math.random() * 1.6, r() * 2.6, 0.12 + Math.random() * 0.38, (0.010 + 0.012 * Math.random()) * scale, hot, 1, -2.4); return; }   // feine Spritzer, die im Wasser schnell verglühen
    particles.spawn(v.x * scale, v.y * scale, v.z * scale, r() * 2.2, 0.5 + Math.random() * 1.1, r() * 2.2, 0.35 + Math.random() * 0.4, 0.07 * scale, spark, 1, -1.6);
  }

}
const spark = new T.Color(4, 2.4, 0.8), hot = new T.Color(14, 8.5, 3.2);
