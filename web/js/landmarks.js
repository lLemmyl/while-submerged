// Wahrzeichen am Rand des Spielfelds, eins je Stimmung (siehe surroundings.js). Boden bei y = 0, die Kamera schaut von +z.
import * as T from '../vendor/three.js';
import { cylinder, part, weld } from './models.js';
import { branching, fbm, sponge, table, tube } from './nature.js';

const V = (x, y, z) => new T.Vector3(x, y, z);
const UP = V(0, 1, 0);

/** Stange von a nach b */
function strut(a, b, r, color, sides = 6) {
  const way = b.clone().sub(a), g = cylinder(r, r, way.length(), sides);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(UP, way.normalize()));
  return part(g, color, { at: a.clone().add(b).multiplyScalar(0.5).toArray() });
}

/** Graue Form aus nature.js einfärben und hinstellen */
function grown(g, color, x, y, z, size, lean = 0) {
  const c = new T.Color(color), p = g.attributes.color;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * c.r, p.getY(i) * c.g, p.getZ(i) * c.b);
  return g.scale(size, size, size).rotateZ(lean).translate(x, y, z);
}

/** Felsbogen, von Korallen und Schwämmen bewachsen */
function arch() {
  const curve = new T.CatmullRomCurve3([V(-2.9, -0.8, 0.2), V(-2.6, 1.1, 0.1), V(-1.5, 2.7, -0.1), V(0.3, 3.2, 0), V(1.9, 2.5, 0.2), V(2.6, 0.9, 0), V(3.0, -0.8, -0.2)]);
  let g = new T.TubeGeometry(curve, 84, 1, 26);
  const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / 27) / 84, q = curve.getPointAt(t), foot = Math.abs(t - 0.5) * 2;
    const x = q.x + n.getX(i) * 0.7, y = q.y + n.getY(i) * 0.7, z = q.z + n.getZ(i) * 0.7;
    const r = 0.58 + 0.62 * foot ** 3 + fbm(x * 0.8, y * 0.8, z * 0.8) * 0.7 + fbm(x * 3, y * 3, z * 3, 3) * 0.16 + Math.sin(y * 9 + x) * 0.018;
    p.setXYZ(i, q.x + n.getX(i) * r, q.y + n.getY(i) * r, q.z + n.getZ(i) * r * 1.15);
  }
  g.deleteAttribute('normal');
  g = weld(g.toNonIndexed());
  g.computeVertexNormals();
  return { stone: [part(g, '#6b6252'),
    grown(table(5), '#c07a4a', -1.35, 3.05, 0.45, 0.85, 0.35), grown(sponge(9), '#e0a83a', 0.35, 3.6, 0.35, 1.0), grown(sponge(12), '#c8508a', 1.5, 3.15, 0.4, 0.8, -0.35),
    grown(branching(6), '#e0603c', -2.75, 1.7, 0.75, 1.0, 0.5), grown(branching(4), '#a06ad8', 2.5, 1.9, 0.6, 0.9, -0.5)] };
}

/** Verlassener Bohrturm mit Tanks, eine Lampe brennt noch */
function rig() {
  const rust = [], light = [], steel = '#8a4a34', dark = '#30363a', pale = '#8f9a96', H = 5.2;
  const at = (i, y) => { const w = 1.15 - 0.8 * y / H; return V([-1, 1, 1, -1][i % 4] * w, y, [-1, -1, 1, 1][i % 4] * w); };
  for (let i = 0; i < 4; i++) {
    rust.push(strut(at(i, -0.6), at(i, H), 0.055, steel));
    for (let k = 0; k < 5; k++) {
      const y = 1.1 + k * 0.82;
      rust.push(strut(at(i, y), at(i + 1, y), 0.032, steel), strut(at(i, y), at(i + 1, y + 0.82), 0.022, dark, 5), strut(at(i + 1, y), at(i, y + 0.82), 0.022, dark, 5));
    }
  }
  rust.push(part(new T.BoxGeometry(2.9, 0.1, 2.5), dark, { at: [0, 1.08, 0] }), part(new T.BoxGeometry(0.95, 0.12, 0.95), pale, { at: [0, H, 0] }),
    part(cylinder(0.2, 0.2, 0.12, 18), dark, { at: [0, H + 0.22, 0], turn: [Math.PI / 2, 0, 0] }), strut(V(0, -0.6, 0), V(0, H, 0), 0.05, pale, 8),
    part(cylinder(0.17, 0.12, 0.5, 14), dark, { at: [0, 2.3, 0] }), part(new T.BoxGeometry(0.75, 0.65, 0.6), pale, { at: [-1.0, 1.45, 0.75] }));
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) rust.push(strut(V(-1.42 + i * 0.57, 1.1, s * 1.22), V(-1.42 + i * 0.57, 1.5, s * 1.22), 0.014, dark, 4));
  for (const s of [-1, 1]) rust.push(strut(V(-1.42, 1.5, s * 1.22), V(1.42, 1.5, s * 1.22), 0.018, dark, 5));
  // Tanks und Rohre auf dem Grund
  for (const [x, z, a] of [[2.6, 0.7, 0.2], [2.75, -0.7, 0.1]]) {
    rust.push(part(new T.CapsuleGeometry(0.5, 1.5, 6, 20), pale, { at: [x, 0.35, z], turn: [0, a, Math.PI / 2] }));
    for (const o of [-0.5, 0.5]) rust.push(part(new T.TorusGeometry(0.51, 0.035, 6, 24), dark, { at: [x + o * Math.cos(a), 0.35, z - o * Math.sin(a)], turn: [0, Math.PI / 2 + a, 0] }));
  }
  rust.push(tube([V(1.4, 1.0, 0.5), V(1.8, 0.95, 0.6), V(2.0, 0.6, 0.7), V(2.1, 0.4, 0.7)], 0.06, 0.06, '#30363a', '#30363a', 8));
  for (let i = 0; i < 5; i++) rust.push(strut(V(-3.2 + i * 0.05, 0.05 + (i % 2) * 0.13, 0.5 + i * 0.17), V(-1.5 + i * 0.1, 0.1 + (i % 2) * 0.13, 1.4 + i * 0.13), 0.06, i % 2 ? steel : dark, 8));
  light.push(part(new T.SphereGeometry(0.1, 12, 8), '#ffb55a', { at: [-1.0, 1.95, 1.05] }), part(new T.BoxGeometry(0.34, 0.2, 0.02), '#ffcf8a', { at: [-1.0, 1.5, 1.06] }),
    part(new T.SphereGeometry(0.09, 12, 8), '#ff4a2c', { at: [0, H + 0.45, 0] }));
  return { rust, light };
}

/** Skelett eines Wals, auf dem leuchtende Bakterien leben */
function bones() {
  const stone = [], light = [], bone = '#d8d2bc', shade = '#8f8a74', spine = (t) => V(-3.6 + t * 7.4, 0.14 + 0.16 * Math.sin(t * 3.1), Math.sin(t * 2.6) * 0.5);
  for (let i = 0; i < 26; i++) {
    const t = i / 25, q = spine(t), k = 1 - 0.75 * Math.abs(t - 0.35) ** 1.2;
    stone.push(part(cylinder(0.17 * k, 0.17 * k, 0.2, 10), i % 2 ? bone : '#c8c0a6', { at: q.toArray(), turn: [0, 0, Math.PI / 2] }),
      part(new T.BoxGeometry(0.07, 0.42 * k, 0.05), shade, { at: [q.x, q.y + 0.24 * k, q.z], turn: [0, 0, 0.35] }));
  }
  for (let i = 0; i < 10; i++) {
    const t = 0.2 + i * 0.052, q = spine(t), k = Math.sin((i + 1.6) / 12 * Math.PI) ** 0.6, lean = (i - 4) * 0.05;
    for (const s of [-1, 1]) {
      if (i === 7 && s > 0) continue;   // eine Rippe fehlt, eine ist abgebrochen
      const short = i === 3 && s > 0 ? 0.55 : 1, way = [[0.1, 0], [0.75, 0.25], [1.2, 1.0], [1.15, 1.85], [0.65, 2.5]].map(([z, y], j) => V(q.x + lean * j * 0.6, q.y + y * k * (j > 2 ? short : 1), q.z + s * z * k));
      stone.push(tube(short < 1 ? way.slice(0, 4) : way, 0.085, 0.04, shade, bone, 7, 14));
      if ((i + (s > 0)) % 2) light.push(part(new T.SphereGeometry(0.035, 8, 6), '#37e0cf', { at: [way[2].x, way[2].y, way[2].z - s * 0.08] }));
    }
  }
  // Schädel: zwei lange Kieferbögen und das Hinterhaupt
  const head = spine(0);
  stone.push(part(new T.SphereGeometry(0.55, 20, 14), bone, { at: [head.x - 0.35, 0.32, head.z], scale: [1.15, 0.7, 0.95] }));
  for (const s of [-1, 1]) {
    stone.push(tube([V(head.x - 0.3, 0.25, head.z + s * 0.45), V(head.x - 1.3, 0.4, head.z + s * 0.85), V(head.x - 2.3, 0.35, head.z + s * 0.55), V(head.x - 2.95, 0.2, head.z + s * 0.08)], 0.15, 0.07, bone, bone, 9, 16),
      tube([V(head.x - 0.6, 0.6, head.z + s * 0.2), V(head.x - 1.6, 0.72, head.z + s * 0.25), V(head.x - 2.7, 0.4, head.z + s * 0.06)], 0.17, 0.06, bone, bone, 8, 12));
  }
  for (const [t, y, z] of [[0.02, 0.6, 0.4], [0.3, 0.45, 0.2], [0.5, 0.42, -0.2], [0.66, 0.3, 0.2], [0.8, 0.25, 0.15], [0.95, 0.2, 0.1]]) {
    const q = spine(t); light.push(part(new T.SphereGeometry(0.045, 8, 6), '#4fb8ff', { at: [q.x, q.y + y, q.z + z] }));
  }
  return { stone, light };
}

/** Bojen mit Lampen, die an langen Seilen nach oben zur Wasseroberfläche führen */
function buoys() {
  const steel = [], light = [], dark = '#26343d', orange = '#f09a2c';
  for (let i = 0; i < 7; i++) {
    const x = -3 + i * 1.05, z = Math.sin(i * 1.3) * 0.9, y = 1.5 + i * 1.05, drift = 0.25 * Math.sin(i * 2.1);
    steel.push(part(cylinder(0.24, 0.32, 0.34, 8), dark, { at: [x, 0.08, z] }), part(new T.TorusGeometry(0.09, 0.022, 6, 16), orange, { at: [x, 0.3, z] }),
      tube([V(x, 0.2, z), V(x + drift * 0.4, y * 0.5, z), V(x + drift, y - 0.2, z)], 0.014, 0.014, '#6f7f84', '#9fb0b4', 5, 10),
      part(cylinder(0.17, 0.1, 0.16, 18), orange, { at: [x + drift, y - 0.12, z] }), part(cylinder(0.07, 0.17, 0.12, 18), '#dfe8ea', { at: [x + drift, y + 0.2, z] }));
    light.push(part(cylinder(0.14, 0.14, 0.18, 18), '#ffd48a', { at: [x + drift, y + 0.05, z] }));
  }
  return { steel, light };
}

/** Alle Wahrzeichen: Form, Platz, Drehung, Größe und wie tief es versinkt, wenn es gerade nicht zu sehen ist. */
export const LANDMARKS = [
  null,
  { make: arch, at: [2.7, -8.4], turn: -0.2, size: 0.62, height: 5.2 },
  { make: rig, at: [2.6, -8.6], turn: 0.35, size: 0.6, height: 6.6 },
  { make: bones, at: [2.7, -8.5], turn: 0.2, size: 0.62, height: 3.6 },
  { make: buoys, at: [-0.1, -9.6], turn: 1.35, size: 0.75, height: 9.2 },
];
