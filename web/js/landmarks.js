// Wahrzeichen am Rand des Spielfelds, eins nach dem anderen (siehe surroundings.js). Boden bei y = 0, die Kamera schaut von +z.
import * as T from '../vendor/three.js';
import { cylinder, part, strut, weld } from './models.js';
import { rich } from './shaders.js';
import { anemone as stings, branching as twigs, fbm, sponge as pipes, table as plates, tube } from './nature.js';

const V = (x, y, z) => new T.Vector3(x, y, z);

/** Jede Pflanze weiß, was sie ist: Auf „Tiefsee“ steht dort die echte aus dem Riff, siehe relics.js */
const known = (make, kind) => (...how) => { const g = make(...how); g.userData.kind = kind(...how); return g; };
const anemone = known(stings, () => 'anemone'), sponge = known(pipes, () => 'sponge'), table = known(plates, () => 'table'), branching = known(twigs, (seed, { flat } = {}) => (flat ? 'fan' : seed % 2 ? 'branch1' : 'branch2'));
/** Graue Form aus nature.js einfärben und hinstellen */
function grown(g, color, x, y, z, size, lean = 0, tilt = 0) {
  const c = new T.Color(color), p = g.attributes.color;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * c.r, p.getY(i) * c.g, p.getZ(i) * c.b);
  g.userData.plant = { kind: g.userData.kind, color, matrix: new T.Matrix4().makeTranslation(x, y, z).multiply(new T.Matrix4().makeRotationX(tilt)).multiply(new T.Matrix4().makeRotationZ(lean)).multiply(new T.Matrix4().makeScale(size, size, size)) };
  return g.scale(size, size, size).rotateZ(lean).rotateX(tilt).translate(x, y, z);
}

/** Felsbogen, von Korallen und Schwämmen bewachsen */
function arch() {
  const curve = new T.CatmullRomCurve3([V(-2.9, -0.8, 0.2), V(-2.6, 1.1, 0.1), V(-1.5, 2.7, -0.1), V(0.3, 3.2, 0), V(1.9, 2.5, 0.2), V(2.6, 0.9, 0), V(3.0, -0.8, -0.2)]);
  const long = rich.on ? 380 : 84, round = rich.on ? 132 : 26; let g = new T.TubeGeometry(curve, long, 1, round);
  const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / (round + 1)) / long, q = curve.getPointAt(t), foot = Math.abs(t - 0.5) * 2;
    const x = q.x + n.getX(i) * 0.7, y = q.y + n.getY(i) * 0.7, z = q.z + n.getZ(i) * 0.7;
    let r = 0.58 + 0.62 * foot ** 3 + fbm(x * 0.8, y * 0.8, z * 0.8) * 0.7 + fbm(x * 3, y * 3, z * 3, 3) * 0.16 + Math.sin(y * 9 + x) * 0.018;
    if (rich.on) {   // Tiefsee: Schichten, ausgewaschene Löcher, Risse und raue Kanten statt eines glatten Bogens
      const bed = y * 3.1 + fbm(x * 1.3 + 7, y * 1.3, z * 1.3) * 4.4, step = bed - Math.floor(bed), crack = Math.abs(fbm(x * 1.5 + 9, y * 1.5, z * 1.5 + 4, 3) - 0.45);
      r += (step < 0.78 ? step / 0.78 : (1 - step) / 0.22) * 0.055 - Math.max(0, 1 - crack / 0.022) * 0.10 - Math.max(0, fbm(x * 4.2 + 3, y * 4.2, z * 4.2, 3) - 0.54) * 0.9 + (fbm(x * 1.7 + 5, y * 1.7, z * 1.7, 3) - 0.45) * 0.42 + (fbm(x * 7, y * 7, z * 7, 2) - 0.45) * 0.075;   // Feineres macht der Stoff: Kleiner als die Maschen gäbe es Schlieren
    }
    p.setXYZ(i, q.x + n.getX(i) * r, q.y + n.getY(i) * r, q.z + n.getZ(i) * r * 1.15);
  }
  g.deleteAttribute('normal');
  g = weld(g.toNonIndexed());
  g.computeVertexNormals();
  return { stone: [part(g, '#6b6252'),
    grown(table(5), '#d08a55', -1.35, 3.0, 0.45, 0.85, 0.22, 0.42), grown(sponge(9), '#e0a83a', 0.35, 3.6, 0.35, 1.0), grown(sponge(12), '#c8508a', 1.5, 3.15, 0.4, 0.8, -0.35),
    grown(branching(6), '#e0603c', -2.75, 1.7, 0.75, 1.0, 0.5), grown(branching(4), '#a06ad8', 2.5, 1.9, 0.6, 0.9, -0.5)] };
}

/** Die alte Funkschüssel der Meridian-Leute, halb im Sand, mit Empfänger, Kabelrolle und Gerätekisten */
function relay() {
  const rust = [], light = [], coral = [], pale = '#b9b39c', dark = '#2f3a40', iron = '#7d4a34', R = 1.9, pose = (g) => g.rotateX(0.92).rotateY(-0.42).translate(0.1, 2.05, 0);
  const rows = Array.from({ length: 13 }, (_, i) => new T.Vector2(Math.max(0.001, R * i / 12), 0.62 * (i / 12) ** 2)), bowl = new T.LatheGeometry(rows, 56), back = bowl.clone().translate(0, -0.035, 0);
  { const k = back.index.array; for (let i = 0; i < k.length; i += 3) [k[i], k[i + 1]] = [k[i + 1], k[i]]; back.computeVertexNormals(); }
  rust.push(pose(part(bowl, pale)), pose(part(back, iron)), pose(part(new T.TorusGeometry(R, 0.05, 8, 60), dark, { at: [0, 0.62, 0], turn: [Math.PI / 2, 0, 0] })));
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, at = (r, y) => [Math.cos(a) * r, y, Math.sin(a) * r]; rust.push(pose(strut(at(0.15, -0.10), at(R * 0.98, 0.55), 0.022, dark, 5)), pose(strut(at(0.3, 0.030), at(R * 0.97, 0.605), 0.010, '#8c8468', 4))); }
  for (const [r, y] of [[0.7, 0.045], [1.3, 0.26]]) rust.push(pose(part(new T.TorusGeometry(r, 0.024, 5, 40), dark, { at: [0, y, 0], turn: [Math.PI / 2, 0, 0] })));
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; rust.push(pose(strut([Math.cos(a) * R * 0.92, 0.55, Math.sin(a) * R * 0.92], [0, 1.75, 0], 0.028, iron, 7))); }
  rust.push(pose(part(cylinder(0.17, 0.24, 0.30, 20), dark, { at: [0, 1.72, 0] })), pose(part(cylinder(0.24, 0.10, 0.12, 20), pale, { at: [0, 1.53, 0] })), pose(part(cylinder(0.30, 0.42, 0.30, 18), dark, { at: [0, -0.16, 0] })));
  light.push(pose(part(new T.SphereGeometry(0.09, 14, 10), '#ff5a3a', { at: [0, 1.95, 0] })));
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; light.push(pose(part(new T.SphereGeometry(0.045, 10, 7), i % 2 ? '#ffd48a' : '#7fe8ff', { at: [Math.cos(a) * R * 1.02, 0.66, Math.sin(a) * R * 1.02] }))); }
  for (const [x, z] of [[-1.15, 0.75], [1.2, 0.7], [-0.95, -1.05], [1.05, -1.1]]) rust.push(strut([x, -0.5, z], [x * 0.16, 1.92, z * 0.16], 0.075, iron, 9), part(cylinder(0.22, 0.30, 0.16, 12), dark, { at: [x, 0.02, z] }));
  for (const y of [0.55, 1.1]) for (let i = 0; i < 4; i++) { const c = [[-1.15, 0.75], [1.2, 0.7], [1.05, -1.1], [-0.95, -1.05]], k = 1 - y / 2.3, [a, b] = [c[i], c[(i + 1) % 4]]; rust.push(strut([a[0] * k, y, a[1] * k], [b[0] * k, y, b[1] * k], 0.030, dark, 6)); }
  // Gerätekisten und eine Rolle Kabel, das zur Meridian hinüberführt
  for (const [x, z, a, w] of [[2.35, 0.95, 0.3, 0.7], [2.05, 1.70, -0.25, 0.55], [-2.25, 1.35, 0.5, 0.6]]) rust.push(part(new T.RoundedBoxGeometry(w, w * 0.62, w * 0.72, 2, 0.04), '#55665f', { at: [x, w * 0.28, z], turn: [0, a, 0] }), part(new T.BoxGeometry(w * 1.02, 0.05, w * 0.74), dark, { at: [x, w * 0.42, z], turn: [0, a, 0] })), light.push(part(new T.BoxGeometry(0.16, 0.05, 0.02), '#7dffb0', { at: [x + Math.sin(a) * w * 0.37, w * 0.26, z + Math.cos(a) * w * 0.37], turn: [0, a, 0] }));
  for (const s of [-1, 1]) rust.push(part(cylinder(0.46, 0.46, 0.06, 26), '#7d5a38', { at: [-1.0, 0.40, 2.05 + s * 0.22], turn: [Math.PI / 2, 0, 0] }));
  rust.push(part(cylinder(0.33, 0.33, 0.40, 22), dark, { at: [-1.0, 0.40, 2.05], turn: [Math.PI / 2, 0, 0] }), tube([V(-1.3, 0.35, 2.05), V(-2.0, 0.04, 2.1), V(-3.1, 0.03, 1.7), V(-4.1, 0.03, 2.0)], 0.035, 0.035, dark, dark, 7, 26));
  coral.push(grown(sponge(9), '#e0a83a', 1.35, 0, -0.9, 0.9), grown(branching(6), '#e0603c', -1.7, -0.05, -0.4, 1.0), grown(table(5), '#8a9a5a', 0.65, 3.22, -0.80, 0.55, -0.2, -0.3), grown(branching(4), '#a06ad8', 2.7, 0, 0.0, 0.9));
  return { rust, light, coral };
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
    light.push(part(cylinder(0.14, 0.14, 0.18, 18), new T.Color('#ffd48a').multiplyScalar(0.6), { at: [x + drift, y + 0.05, z] }));
  }
  return { steel, light };
}

/** Der große Anker eines Segelschiffs, viel älter als die Meridian, mit einem Stück Kette */
function anchor() {
  const rust = [], stone = [], iron = '#8a4a34', dark = '#4a3730', wood = '#6a5038', up = (p, m) => p.map((g) => g.applyMatrix4(m));
  const body = [tube([V(0, 0, 0), V(0, 2.2, 0), V(0, 4.1, 0)], 0.19, 0.13, dark, iron, 14, 12), part(new T.TorusGeometry(0.34, 0.06, 10, 34), iron, { at: [0, 4.42, 0], turn: [0, 0.5, 0] }), part(cylinder(0.17, 0.17, 0.26, 14), dark, { at: [0, 4.1, 0], turn: [0, 0, Math.PI / 2] }),
    tube([V(-1.75, 0.95, 0), V(-1.35, 0.32, 0), V(-0.65, -0.06, 0), V(0, -0.16, 0)], 0.10, 0.23, iron, dark, 14, 20, 1), tube([V(1.75, 0.95, 0), V(1.35, 0.32, 0), V(0.65, -0.06, 0), V(0, -0.16, 0)], 0.10, 0.23, iron, dark, 14, 20, 1)];
  for (const s of [-1, 1]) {   // Flunken: spitze Schaufeln an beiden Armen
    const shape = new T.Shape([[0, 0.62], [0.36, 0.05], [0.26, -0.34], [0, -0.42], [-0.26, -0.34], [-0.36, 0.05]].map(([x, y]) => new T.Vector2(x, y)));
    body.push(part(new T.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }), iron, { at: [s * 1.62, 0.92, 0], turn: [0, s * Math.PI / 2, 0] }).applyMatrix4(new T.Matrix4().makeTranslation(-s * 1.62, -0.92, 0)).rotateZ(s * -0.55).translate(s * 1.62, 0.92, 0));
  }
  body.push(tube([V(0, 3.62, -1.6), V(0, 3.62, 0), V(0, 3.62, 1.6)], 0.13, 0.13, wood, wood, 12, 14, 1));   // der Stock aus Holz, quer dazu
  for (const z of [-1.1, -0.35, 0.35, 1.1]) body.push(part(new T.TorusGeometry(0.135, 0.028, 8, 22), dark, { at: [0, 3.62, z] }));
  rust.push(...up(body, new T.Matrix4().compose(V(-0.2, 0.55, 0), new T.Quaternion().setFromEuler(new T.Euler(-0.34, 0.25, 0.42)), V(1, 1, 1))));
  const path = new T.CatmullRomCurve3([V(-1.99, 4.18, -0.71), V(-2.10, 3.2, -0.68), V(-2.42, 2.1, -0.70), V(-2.62, 0.42, -0.25), V(-1.9, 0.12, 0.9), V(-0.3, 0.14, 1.35), V(1.2, 0.10, 1.05), V(2.3, 0.12, 1.5), V(3.3, 0.06, 1.2)]);
  for (let i = 0; i < 40; i++) {   // Glieder stehen abwechselnd hochkant und flach
    const t = (i + 0.5) / 40, q = path.getPointAt(t), d = path.getTangentAt(t), g = part(new T.TorusGeometry(0.125, 0.036, 8, 18), i % 3 ? iron : dark, { scale: [1.45, 0.9, 1] });
    g.rotateX(i % 2 ? 1.45 : 0.1).applyQuaternion(new T.Quaternion().setFromUnitVectors(V(1, 0, 0), d)).translate(q.x, q.y, q.z);
    rust.push(g);
  }
  stone.push(grown(sponge(7), '#d9a03a', 0.35, 0.35, 0.55, 0.85, -0.2), grown(branching(9), '#d85a78', -1.35, 0.35, 0.65, 0.95, 0.2), grown(branching(12), '#7a62d0', 1.55, 0.2, -0.5, 0.8), grown(anemone(), '#4fc0a8', 0.95, 0.08, 1.0, 1.1), grown(table(8), '#c8824a', -0.55, 2.35, -0.35, 0.5, 0.5, 0.2));
  return { rust, stone };
}

/** Ein kleines Wasserflugzeug, im Sand gelandet und längst bewohnt */
function plane() {
  const rust = [], stone = [], light = [], red = '#b0301c', cream = '#b9a67c', dark = '#2c3338', steel = '#76858a';
  const rows = [[-3.1, 0.05, 0.12], [-2.6, 0.13, 0.24], [-1.6, 0.30, 0.40], [-0.6, 0.47, 0.55], [0.4, 0.55, 0.62], [1.2, 0.55, 0.58], [1.75, 0.52, 0.52], [1.95, 0.40, 0.40], [2.0, 0.06, 0.06]];
  const hull = new T.CylinderGeometry(1, 1, 1, 34, 44, true), p = hull.attributes.position, curve = new T.CatmullRomCurve3(rows.map(([x, w, h]) => V(x, w, h)));
  for (let i = 0; i < p.count; i++) { const q = curve.getPoint(Math.floor(i / 35) / 44), a = p.getX(i), b = p.getZ(i); p.setXYZ(i, q.x, Math.sign(a) * Math.abs(a) ** 0.82 * q.z, Math.sign(b) * Math.abs(b) ** 0.82 * q.y); }
  hull.computeVertexNormals();
  const skin = part(hull, cream), k = skin.attributes.color, s = skin.attributes.position, c = new T.Color();
  for (let i = 0; i < s.count; i++) { const x = s.getX(i), y = s.getY(i); c.set(x > 1.45 || (Math.abs(y - 0.02) < 0.085 && x < 1.45) || x < -2.2 ? red : cream).toArray(k.array, i * 3); }
  const air = (span, chord, thick) => { const g = new T.CylinderGeometry(1, 1, span, 26, 60), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const o = Math.abs(q.getY(i)) / (span / 2), e = (1 - 0.22 * o) * Math.sqrt(Math.max(0.0004, 1 - o ** 14)); q.setXYZ(i, q.getX(i) * chord * e, q.getZ(i) * thick * (0.75 + 0.35 * q.getX(i)), q.getY(i)); } g.computeVertexNormals(); return g; };
  const wing = part(air(5.6, 0.46, 0.075), red, { at: [0.55, 1.12, 0.1], turn: [0.05, 0, 0] });
  rust.push(skin, wing, part(air(1.5, 0.30, 0.04), red, { at: [-2.75, 0.22, 0] }), part(new T.ExtrudeGeometry(new T.Shape([[0, 0], [0.62, 0], [0.30, 0.95], [-0.08, 1.0]].map(([x, y]) => new T.Vector2(x, y))), { depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02 }), red, { at: [-3.08, 0.12, -0.025] }));
  for (const q of [-1, 1]) {
    rust.push(strut(V(0.85, 0.3, q * 0.5), V(0.75, 1.08, q * 1.7), 0.03, dark, 7), strut(V(0.2, 0.3, q * 0.5), V(0.3, 1.08, q * 1.7), 0.03, dark, 7));
    const float = part(new T.CapsuleGeometry(0.2, 2.1, 8, 20), steel, { turn: [0, 0, Math.PI / 2], scale: [1, 0.9, 1] });
    if (q > 0) float.rotateY(0.5).rotateZ(0.1).translate(0.4, -0.38, 2.0); else float.translate(0.3, -0.72, -0.75);   // ein Schwimmer ist abgebrochen
    rust.push(float);
  }
  rust.push(part(new T.SphereGeometry(0.40, 24, 14), dark, { at: [0.35, 0.60, 0], scale: [1.35, 0.72, 0.9] }));
  for (let i = -1; i < 3; i++) rust.push(part(new T.TorusGeometry(0.375, 0.022, 6, 26, Math.PI), cream, { at: [0.15 + i * 0.26, 0.60, 0], turn: [0, Math.PI / 2, 0], scale: [0.92, 0.80 - Math.abs(i - 0.6) * 0.07, 1] }));
  // Sternmotor, Haube und der verbogene Propeller
  rust.push(part(new T.TorusGeometry(0.43, 0.10, 12, 34), red, { at: [1.98, 0, 0], turn: [0, Math.PI / 2, 0] }), part(cylinder(0.14, 0.20, 0.3, 16), steel, { at: [2.1, 0, 0], turn: [0, 0, -Math.PI / 2] }), part(new T.SphereGeometry(0.13, 16, 10), red, { at: [2.28, 0, 0], scale: [1.5, 1, 1] }));
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; rust.push(strut(V(2.02, Math.cos(a) * 0.12, Math.sin(a) * 0.12), V(2.02, Math.cos(a) * 0.37, Math.sin(a) * 0.37), 0.06, dark, 8)); }
  for (const [a, b] of [[0.5, 0.05], [0.5 + Math.PI, 0.5]]) { const g = part(new T.BoxGeometry(0.035, 1.05, 0.17, 1, 10, 1), dark, { at: [0, 0.58, 0], turn: [0, 0.45, 0] }), q = g.attributes.position; for (let i = 0; i < q.count; i++) q.setX(i, q.getX(i) + b * Math.max(0, q.getY(i) - 0.35) ** 2 * 1.4); g.computeVertexNormals(); rust.push(g.rotateX(a).translate(2.24, 0, 0)); }
  const moss = new T.Color('#4c5a34'), worn = new T.Color('#5a3a28');   // Jahrzehnte unter Wasser: Flecken aus Rost und Algen
  for (const g of rust) {
    const q = g.attributes.position, k = g.attributes.color;
    for (let i = 0; i < q.count; i++) {
      const x = q.getX(i), y = q.getY(i), z = q.getZ(i), n = fbm(x * 1.5, y * 1.5, z * 1.5), m = fbm(x * 3.2 + 7, y * 3.2, z * 3.2);
      c.fromBufferAttribute(k, i).multiplyScalar(0.62 + 0.25 * n).lerp(moss, T.MathUtils.smoothstep(n, 0.02, 0.28) * 0.85).lerp(worn, T.MathUtils.smoothstep(m, 0.08, 0.26) * 0.8).toArray(k.array, i * 3);
    }
  }
  const tilt = new T.Matrix4().compose(V(0, 0.62, 0), new T.Quaternion().setFromEuler(new T.Euler(0.10, 0, -0.13)), V(1, 1, 1));
  for (const g of rust) g.applyMatrix4(tilt);
  stone.push(grown(branching(7), '#d85a4a', -0.75, 1.0, 0.15, 0.85, 0.2), grown(sponge(5), '#dca83a', -1.6, 0.95, 0.05, 0.75, 0.1), grown(table(4), '#5f8fb0', 0.2, 1.78, 1.7, 0.6), grown(anemone(), '#e0709a', 0.95, 1.62, -1.1, 0.8), grown(branching(5, { depth: 5, flat: 0.1, ways: 3, spread: 0.62, thick: 0.035, length: 0.27 }), '#9a4fc0', -2.2, 0.0, 0.9, 1.2), grown(sponge(9), '#c8508a', 2.7, 0.0, 0.85, 0.8));
  light.push(part(new T.SphereGeometry(0.055, 12, 8), '#7dffb0', { at: [0.66, 1.22, 2.62] }));   // Das Positionslicht glimmt noch
  return { steel: rust, stone, light };
}

/** Riesenmuschel mit leuchtendem Mantel und einer Perle, darum herum ein kleiner Garten */
function clam() {
  const stone = [], light = [];
  const half = (open, seed, deep = 1, tone = 1) => {   // eine Schale: tiefe Falten, die zum Rand hin wachsen, der Rand schwingt in Wellen
    const n = 150, rings = 40, position = [], colors = [], index = [], c = new T.Color(), a0 = new T.Color('#8d8570'), a1 = new T.Color('#e2d8bd'), moss = new T.Color('#5d6b46');
    for (let j = 0; j <= rings; j++) for (let i = 0; i <= n; i++) {
      const t = j / rings, a = (i / n - 0.5) * 2.9, fold = Math.cos(a * 8.7 + 0.2), wide = 1.75 * t * (1 + 0.13 * fold * t) * (1 - 0.18 * Math.abs(a / 1.45) ** 3);
      const y = 0.78 * Math.sin(Math.PI * t ** 0.8) ** 0.85 * (1 - 0.35 * Math.abs(a / 1.45) ** 2) + 0.27 * deep * fold * t ** 2.4 + 0.014 * Math.sin(t * 60);
      position.push(Math.sin(a) * wide * 1.12, y, Math.cos(a) * wide - 0.35);
      c.copy(a0).lerp(a1, 0.35 + 0.35 * fold + 0.3 * t + 0.12 * Math.sin(t * 60)).lerp(moss, T.MathUtils.smoothstep(fbm(Math.sin(a) * wide * 2 + seed, y * 2, Math.cos(a) * wide * 2), 0.02, 0.3) * 0.7).multiplyScalar(tone).toArray(colors, colors.length);
      if (j < rings && i < n) { const q = j * (n + 1) + i; index.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2); }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(position, 3)); g.setIndex(index); g.computeVertexNormals(); g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    return g.toNonIndexed().rotateX(open);
  };
  const top = half(-0.78, 3).translate(0, 0.62, -0.45), low = half(0, 8, 0.4, 0.6); low.scale(1, -1, 1); { const p = low.attributes.position, n = low.attributes.normal; for (let i = 0; i < p.count; i += 3) for (const q of [p, n]) { const x = q.getX(i + 1), y = q.getY(i + 1), z = q.getZ(i + 1); q.setXYZ(i + 1, q.getX(i + 2), q.getY(i + 2), q.getZ(i + 2)); q.setXYZ(i + 2, x, y, z); } }
  stone.push(top, low.translate(0, 0.52, 0));
  // Der Mantel: weiches, gewelltes Polster zwischen den Schalen, mit leuchtenden Tupfen
  const pad = new T.SphereGeometry(1, 96, 30), p = pad.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), q = Math.hypot(x, z); p.setXYZ(i, x * 1.5, y * 0.20 + 0.66 + (0.10 * Math.cos(a * 8.7 + 0.2) + 0.05 * Math.sin(a * 13)) * q ** 4 + 0.10 * q * q, z * 1.22 + 0.22); }
  pad.computeVertexNormals();
  const soft = part(pad, '#fff'), k = soft.attributes.color, s = soft.attributes.position, c = new T.Color(), blue = new T.Color('#12309a'), violet = new T.Color('#4a1f86'), teal = new T.Color('#149a94');
  for (let i = 0; i < s.count; i++) { const x = s.getX(i), z = s.getZ(i), q = Math.hypot(x / 1.5, (z - 0.22) / 1.22); c.copy(violet).lerp(blue, T.MathUtils.smoothstep(q, 0.35, 0.8)).lerp(teal, T.MathUtils.smoothstep(fbm(x * 5, 1, z * 5), 0.02, 0.28) * 0.8).toArray(k.array, i * 3); }
  stone.push(soft);
  stone.push(part(new T.SphereGeometry(0.29, 34, 24), new T.Color('#fff1e6').multiplyScalar(0.85), { at: [0, 1.06, 0.42] }));
  for (let i = 0; i < 26; i++) { const a = -1.25 + i * 0.1, q = 1.0 + 0.10 * Math.sin(i * 2.7); light.push(part(new T.SphereGeometry(0.022 + 0.012 * (i % 3), 8, 6), i % 2 ? '#38f0e0' : '#7fb0ff', { at: [Math.sin(a) * q * 1.32, 0.90 + 0.09 * Math.cos(a * 8.7 + 0.2), Math.cos(a) * q * 1.06 + 0.24] })); }
  stone.push(grown(branching(3), '#3fa7a0', -2.55, 0.0, -0.65, 1.2), grown(branching(8, { depth: 5, ways: 2, spread: 0.6, thick: 0.035, length: 0.26 }), '#8a5bd8', 3.05, 0.0, -0.75, 1.15), grown(sponge(4), '#4a78c8', -2.6, 0.0, 0.75, 1.0), grown(table(2), '#5f6fa8', 2.65, 0.0, 0.95, 0.8), grown(anemone(), '#b060e0', -1.75, 0.0, 1.45, 1.1), grown(sponge(11), '#b04a9c', 1.5, 0, 1.6, 0.6));
  return { coral: stone, light };
}

/** Alle Wahrzeichen: Form, Platz, Drehung, Größe, from/to = in welchen Abschnitten es zu sehen ist, keep = Schutzkörper [Höhe, halbe Breite, halbe Tiefe, Mitte x, Mitte z], darum schwimmen Tiere herum, height = wie tief es sonst versinkt. */
export const LANDMARKS = [
  { make: anchor, sight: 'anchor', from: 1, to: 5, at: [3.0, -10.0], turn: 0.25, size: 0.60, height: 6.0, keep: [3.7, 2.2, 1.2, 0.2, 0] },
  { make: arch, sight: 'arch', from: 5, to: 8, at: [3.4, -10.9], turn: -0.2, size: 0.66, height: 5.2, keep: [3.8, 3.0, 1.4, 0.06, 0] },
  { make: relay, sight: 'relay', from: 8, to: 10, at: [3.4, -10.8], turn: 0, size: 0.62, height: 5.6, keep: [3.2, 2.6, 1.4, -0.3, 0.3] },
  { make: rig, sight: 'rig', from: 10, to: 13, at: [3.5, -10.2], turn: 0.35, size: 0.56, height: 6.6, keep: [4.6, 2.2, 1.6, 0.3, 0] },
  { make: plane, sight: 'plane', from: 13, to: 15, at: [3.7, -11.7], turn: -0.75, size: 0.74, height: 4.4, keep: [2.4, 2.3, 2.3, -0.15, 0.2] },
  { make: bones, sight: 'bones', from: 15, to: 18, at: [3.9, -11.7], turn: 0.06, size: 0.76, height: 3.6, keep: [2.9, 4.3, 1.3, -1.0, 0.4] },
  { make: clam, sight: 'clam', from: 18, to: 20, at: [3.6, -10.8], turn: -0.12, size: 0.80, height: 3.4, keep: [2.3, 2.6, 1.6, 0, 0.3] },
  { make: buoys, sight: 'buoys', from: 20, at: [0.7, -14.6], turn: 1.0, size: 0.75, height: 9.2, keep: [7.5, 2.1, 2.4, 0.35, 0.1] },
];
