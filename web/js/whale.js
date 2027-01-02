// Der Buckelwal: einmal weit draußen und einmal ganz nah als seltener großer Moment (siehe wonders.js). Seine Haut entsteht im Shader.
// Er schwimmt nicht wie ein Brett: Sein Körper folgt seiner Bahn wie eine lange Kette, und der Schlag läuft vom Kopf bis zur Fluke hindurch.
import * as T from '../vendor/three.js';
import { part } from './models.js';
import { fbm } from './nature.js';
import { FLESH, MARINE, seaMaterial } from './shaders.js';

const V = (x, y, z) => new T.Vector3(x, y, z), clamp = T.MathUtils.clamp, smooth = T.MathUtils.smoothstep, bell = (x, m, w) => Math.exp(-(((x - m) / w) ** 2));
const NOSE = 3.30, TAIL = -4.10, LONG = NOSE - TAIL, NODES = 16, AROUND = 72, GROOVES = 24;
const DARK = new T.Color('#26313a'), PALE = new T.Color('#aebbbd');

/** Weiche Kurve durch Stützwerte [Stelle, Wert, Wert, …], ohne überzuschwingen */
function curve(rows) {
  const n = rows.length, wide = rows[0].length - 1, step = (i, k) => (rows[i + 1][k] - rows[i][k]) / (rows[i + 1][0] - rows[i][0]);
  const slope = rows.map((_, i) => Array.from({ length: wide }, (_, j) => { const a = step(Math.max(0, i - 1), j + 1), b = step(Math.min(n - 2, i), j + 1); return a * b <= 0 ? 0 : 2 * a * b / (a + b); }));
  return (x) => {
    let i = 0; while (i < n - 2 && (rows[i + 1][0] - x) * (rows[1][0] - rows[0][0]) < 0) i++;
    const d = rows[i + 1][0] - rows[i][0], t = clamp((x - rows[i][0]) / d, 0, 1), u = 1 - t;
    return slope[0].map((_, j) => (1 + 2 * t) * u * u * rows[i][j + 1] + t * u * u * d * slope[i][j] + t * t * (3 - 2 * t) * rows[i + 1][j + 1] - t * t * u * d * slope[i + 1][j]);
  };
}
/** Umriss: [z, halbe Breite oben, Höhe über der Mitte, halbe Breite unten, Tiefe, Lage der Mitte]. Vorn ist die Mitte die Mundlinie */
const SHAPE = curve([[3.30, 0.02, 0.01, 0.03, 0.02, 0.05], [3.24, 0.15, 0.05, 0.20, 0.10, 0.05], [3.05, 0.28, 0.10, 0.36, 0.22, 0.04], [2.70, 0.41, 0.17, 0.51, 0.40, 0.01], [2.25, 0.52, 0.27, 0.64, 0.58, -0.04], [1.80, 0.62, 0.42, 0.75, 0.70, -0.12],
  [1.45, 0.72, 0.56, 0.82, 0.74, -0.13], [1.00, 0.83, 0.69, 0.89, 0.80, -0.07], [0.35, 0.92, 0.83, 0.93, 0.82, 0], [-0.40, 0.88, 0.84, 0.87, 0.74, 0], [-1.10, 0.73, 0.73, 0.72, 0.59, 0.02], [-1.80, 0.51, 0.56, 0.50, 0.44, 0.05], [-2.45, 0.31, 0.41, 0.31, 0.33, 0.08],
  [-3.00, 0.185, 0.29, 0.18, 0.25, 0.10], [-3.45, 0.115, 0.175, 0.115, 0.155, 0.10], [-3.80, 0.06, 0.06, 0.06, 0.06, 0.10], [-3.92, 0.01, 0.01, 0.01, 0.01, 0.10]]);
const EYE_Z = 1.52, EYE_A = 0.10, SHOULDER = V(0.74, -0.42, 0.92);

/** Punkt auf der Haut. a: 0 = rechte Seite (+x), 90 Grad = Rücken */
function skinAt(z, a) {
  const [wt, ht, wb, hb, mid] = SHAPE(z), c = Math.cos(a), s = Math.sin(a), side = Math.atan2(s, Math.abs(c));   // side: −90 Grad Bauch, 0 Seite, 90 Grad Rücken
  const head = smooth(z, 1.25, 1.9), low = 1 - smooth(side, -0.10 - 0.25 * (1 - head), 0.03 + 0.25 * (1 - head));   // die Unterlippe steht über den Oberkiefer hinaus
  let w = wt + (wb - wt) * low, h = s > 0 ? ht : hb, x = c * w, y = mid + s * h;
  if (s > 0) { y += head * 0.035 * bell(x, 0, 0.05) * smooth(z, 1.3, 1.7) * (1 - smooth(z, 2.9, 3.15)); y += 0.075 * bell(z, 1.42, 0.17) * bell(x, 0, 0.20); }   // Grat auf dem Kopf, Wulst vor dem Blasloch
  if (s > 0) y += 0.10 * bell(z, -1.18, 0.34) * bell(x, 0, 0.22) + 0.022 * bell(x, 0, 0.09) * smooth(z, -1.5, -1.7) * smooth(z, -3.35, -3.0) * (0.5 + 0.5 * Math.cos((z + 1.7) * 21));   // Höcker und Knöchel vor der Fluke
  const [wt0, , wb0] = SHAPE(EYE_Z), brow = bell(z, EYE_Z, 0.17) * bell(side, EYE_A + 0.06, 0.16); x += Math.sign(c) * brow * 0.035 * (wt0 + wb0) / 1.5;
  const bump = (fbm(x * 1.3 + 7, y * 1.3, z * 0.9, 3) - 0.45) * 0.045 * smooth(w, 0.1, 0.5); return V(x * (1 + bump), mid + (y - mid) * (1 + bump), z);
}

/** Buckel auf Oberkiefer und Kinn, in jedem sitzt beim echten Tier ein Tasthaar: [z, Winkel, Größe] */
const KNOBS = [[3.02, 1.05, 0.034], [2.78, 0.95, 0.040], [2.52, 0.86, 0.042], [2.24, 0.80, 0.040], [1.96, 0.76, 0.034], [2.90, 0.42, 0.034], [2.66, 0.36, 0.040], [2.40, 0.32, 0.042], [2.12, 0.30, 0.040], [1.84, 0.30, 0.032], [3.10, -0.42, 0.036], [2.92, -0.60, 0.042], [2.74, -0.38, 0.040], [2.50, -0.34, 0.040], [2.22, -0.30, 0.036], [3.12, -0.85, 0.036], ...[2.98, 2.72, 2.46, 2.20, 1.94].map((z) => [z, Math.PI / 2, 0.040])].map(([z, a, r]) => [skinAt(z, a), r]);

/** Rumpf. skin: [wie weiß, Lage rundherum: −0,5 Rücken, 0 Lippe, 0,5 Bauch, Stoff, Flosse] */
function trunk(rich) {
  const at = [], position = [], skin = [], index = [], a0 = [];
  for (let z = NOSE; z > -3.92; z -= (z > 1.75 ? 0.022 : z > 1.1 ? 0.040 : 0.075) / (rich ? 3 : 1)) at.push(z); at.push(-3.92);
  const around = rich ? 336 : AROUND;
  for (let k = 0; k < around; k++) { const t = k / around * Math.PI * 2; a0.push(rich ? t + 0.42 * Math.cos(t) : t - 0.16 * Math.sin(2 * t)); }   // an den Seiten enger: dort sitzen Lippe und Auge. In der höchsten Stufe unten: dort sind die Kehlfurchen wirklich tief
  at.forEach((z, i) => a0.forEach((a, k) => {
    const p = skinAt(z, a), s = Math.sin(a), down = Math.atan2(-s, Math.abs(Math.cos(a))) / Math.PI;
    if (z > 1.7) { let high = 0; for (const [q, r] of KNOBS) { const far = Math.hypot(Math.abs(p.x) - q.x, p.y - q.y, p.z - q.z) / (r * 1.25); if (far < 3) high += r * 0.95 * Math.exp(-(far ** 2.6)); } const flat = Math.hypot(p.x, p.y) || 1; p.x += p.x / flat * high; p.y += p.y / flat * high; }
    if (rich) {   // Kehlfurchen, Lippe und Speckfalten als echte Form, genau dort, wo der Shader sie zeichnet
      const lane = down * GROOVES, id = Math.floor(lane), h = Math.sin(id * 12.99) * 43758.55, wild = h - Math.floor(h), off = Math.abs(lane - id - 0.5), pleat = smooth(down, 0.03, 0.09) * smooth(z, -0.75 + 0.7 * wild, -0.25 + 0.7 * wild) * (1 - smooth(z, 3.02, 3.22));
      const flat = Math.hypot(p.x, p.y) || 1, slack = 0.010 * Math.abs(fbm(z * 5 + 3, down * 9, 2, 3)) * smooth(z, 1.0, 0.2) + 0.006 * fbm(p.x * 9, p.y * 9, z * 9, 3), high = pleat * (0.012 - 0.040 * (1 - smooth(off, 0.03, 0.24))) + slack - 0.022 * smooth(z, 1.58, 1.80) * Math.exp(-(((down - 0.004) / 0.0045) ** 2)); p.x += p.x / flat * high; p.y += p.y / flat * high;
    }
    position.push(p.x, p.y, p.z);
    const belly = smooth(-s, 0.02, 0.55) * (0.30 + 0.50 * smooth(z, -2.6, -0.4)) + 0.25 * smooth(-s, 0.4, 0.95) * smooth(z, 0.2, 1.8);
    skin.push(belly, down, 0, 0);
    if (i) { const p0 = (i - 1) * around, n = (k + 1) % around; index.push(p0 + k, i * around + k, p0 + n, p0 + n, i * around + k, i * around + n); }
  }));
  return finish(position, skin, index);
}
function finish(position, skin, index) {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(position, 3)); g.setAttribute('aSkin', new T.Float32BufferAttribute(skin, 4)); g.setIndex(index); g.computeVertexNormals(); return tone(g);
}
/** Einfache Farben für die Zeichnung im Logbuch, im Meer malt der Shader */
function tone(g) {
  const s = g.attributes.aSkin, c = new Float32Array(s.count * 3), m = new T.Color(); for (let i = 0; i < s.count; i++) m.copy(DARK).lerp(PALE, smooth(s.getX(i), 0.3, 0.6)).toArray(c, i * 3);
  g.setAttribute('color', new T.BufferAttribute(c, 3)); return g;
}

/** Eine Flosse als gewölbte Fläche mit zwei Seiten. at(u): [Vorderkante, Hinterkante, Dicke, Hebung]; skin(u, v, unten): [weiß, Flosse] */
function blade(steps, across, at, skin, place) {
  const position = [], data = [], index = [], ring = across * 2;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps, [front, rear, thick, lift] = at(u);
    for (let k = 0; k < ring; k++) {
      const t = k / ring * Math.PI * 2, v = 0.5 + 0.5 * Math.cos(t), up = Math.sin(t), foil = Math.abs(up) * (0.55 + 0.75 * v) * thick;   // Profil: vorn rund, hinten scharf
      const p = place(u, lift + Math.sign(up) * foil, rear + (front - rear) * v); position.push(...p); const [w, f] = skin(u, v, up < 0); data.push(w, -9, 0, f);
      if (i) { const a = (i - 1) * ring, b = i * ring, n = (k + 1) % ring; index.push(a + k, b + k, a + n, a + n, b + k, b + n); }
    }
  }
  return finish(position, data, index);
}
const flip = (g) => { for (const n of ['position', 'normal']) { const p = g.attributes[n]; for (let i = 0; i < p.count; i++) p.setX(i, -p.getX(i)); } const s = g.attributes.aSkin; for (let i = 0; i < s.count; i++) s.setW(i, -s.getW(i)); if (g.index) { const q = g.index.array; for (let i = 0; i < q.length; i += 3) [q[i], q[i + 1]] = [q[i + 1], q[i]]; } else for (const { array: q, itemSize: d } of Object.values(g.attributes)) for (let i = 0; i < q.length; i += 3 * d) for (let k = 0; k < d; k++) [q[i + k], q[i + d + k]] = [q[i + d + k], q[i + k]]; return g; };

/** Vorderkante der Brustflosse mit ihren Buckeln, u = 0 Schulter, 1 Spitze */
const FLIPPER = 2.35, fore = (u) => 0.30 - 0.10 * u - 0.62 * u ** 2.2 + 0.034 * Math.max(0, Math.cos(u * 60)) * smooth(u, 0.10, 0.2) * smooth(1 - u, 0, 0.12), aft = (u) => -0.30 + 0.10 * u - 0.36 * u ** 1.6 + 0.012 * Math.sin(u * 47);
const reach = (u, lift, z) => { const q = V(u * FLIPPER, lift - 0.16 * u * u, z), tilt = -0.42, sweep = 0.34; q.applyAxisAngle(V(0, 0, 1), tilt).applyAxisAngle(V(0, 1, 0), sweep); return q.add(SHOULDER).toArray(); };
function flipper(rich) {
  const tip = (u) => Math.sqrt(1 - clamp((u - 0.84) / 0.16, 0, 1) ** 2 * 0.995);
  return blade(rich ? 260 : 64, rich ? 26 : 9, (u) => { const mid = (fore(u) + aft(u)) / 2, t = tip(u); return [mid + (fore(u) - mid) * t, mid + (aft(u) - mid) * t, (0.085 * (1 - u) ** 0.8 + 0.022) * (0.3 + 0.7 * t), 0]; }, (u, v, under) => [under ? 0.86 : 0.18 + 0.34 * u + 0.30 * smooth(v, 0.8, 1), Math.max(0.001, u)], reach);
}
/** Umriss der Fluke, w = 0 Mitte, 1 Spitze: Die Spitzen sind nach hinten gezogen, die Hinterkante schwingt neben der Kerbe erst nach hinten, dann nach vorn */
const LEAD = (w) => 0.46 - 0.30 * w - 0.80 * w ** 2.2, TRAIL = (w) => -0.27 - 0.25 * bell(w, 0.20, 0.17) - 0.47 * w ** 3.8;
/** Fluke: breit, gekerbt, Hinterkante leicht ausgefranst */
function flukes(rich) {
  const wide = 1.42;
  return blade(rich ? 900 : 96, rich ? 30 : 8, (u) => {
    const w = Math.abs(u * 2 - 1), tip = Math.sqrt(1 - clamp((w - 0.80) / 0.20, 0, 1) ** 2 * 0.995), front = LEAD(w), ragged = rich ? smooth(w, 0.05, 0.16) * smooth(w, 1, 0.86) * (0.050 * (0.5 - Math.abs(Math.sin(u * 61 + 2.2 * Math.sin(u * 17 + 1))) ** 0.6) + 0.024 * (0.5 - Math.abs(Math.sin(u * 151 + 1.7 * Math.sin(u * 41)))) + 0.060 * bell(w, 0.52 + 0.05 * Math.sign(u - 0.5), 0.018)) : 0.016 * Math.sin(w * 70) * smooth(w, 0.08, 0.2),
      rear = TRAIL(w) + 0.24 * bell(w, 0, 0.055) + ragged, mid = (front + rear) / 2;
    return [mid + (front - mid) * tip, mid + (rear - mid) * tip, (0.085 * (1 - w) ** 1.2 + 0.016) * (0.35 + 0.65 * tip), 0.10 * w * w];
  }, (u, v, under) => [under ? 0.66 - 0.30 * smooth(Math.abs(u * 2 - 1), 0.75, 1) - 0.3 * smooth(v, 0.75, 1) : 0.08, 0], (u, lift, z) => [(u * 2 - 1) * wide, 0.10 + lift, -3.62 + z]);
}
/** Kleine Rückenfinne auf ihrem Höcker, nach hinten gebogen */
function dorsal(rich) {
  return blade(rich ? 60 : 16, rich ? 22 : 7, (u) => { const tip = Math.sqrt(1 - clamp((u - 0.6) / 0.4, 0, 1) ** 2 * 0.99), front = 0.34 - 0.60 * u ** 0.85, rear = -0.24 - 0.12 * u + 0.09 * Math.sin(u * Math.PI), mid = (front + rear) / 2; return [mid + (front - mid) * tip, mid + (rear - mid) * tip, 0.075 * (1 - u) + 0.012, 0]; }, () => [0.05, 0], (u, lift, z) => [-lift, 0.70 + u * 0.36, -1.22 + z]);
}

let shape = null;
/** Die ganze Form, einmal gebaut und von beiden Walen benutzt */
export function whale() {
  if (!shape) { shape = grown(false); shape.userData.better = () => grown(true); }
  return shape;
}
function grown(rich) {
  const parts = [trunk(rich), flukes(rich), dorsal(rich)], add = (g, white, kind, fin = 0, both = true) => {
    g.deleteAttribute('uv'); g.deleteAttribute('color'); const n = g.attributes.position.count, s = new Float32Array(n * 4); for (let i = 0; i < n; i++) s.set([typeof white === 'number' ? white : white(i), -9, kind, fin], i * 4);
    g.setAttribute('aSkin', new T.BufferAttribute(s, 4)); tone(g); parts.push(g); if (both) parts.push(flip(g.clone()));
  };
  const out = (z, a) => { const e = 0.02, p = skinAt(z, a), n = skinAt(z, a + e).sub(p).cross(skinAt(z + e, a).sub(p)).normalize(); return [p, n.dot(V(p.x, p.y, 0)) < 0 ? n.negate() : n]; }, up = V(0, 1, 0), stand = (g, p, n) => g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, n)).translate(p.x, p.y, p.z);
  const fins = flipper(rich); parts.push(fins, flip(fins.clone()));
  // Auge: klein, dunkel, in einer Falte. Die Lider sind Haut
  const [eye, look] = out(EYE_Z, EYE_A), lid = (y, turn, thick) => new T.TorusGeometry(0.050, thick, 8, 26, Math.PI).scale(1.45, 0.72, 1).rotateZ(turn).applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 0, 1), look)).translate(eye.x - look.x * 0.004, eye.y + y, eye.z);
  add(new T.SphereGeometry(0.052, 26, 18).translate(eye.x - look.x * 0.022, eye.y - 0.002, eye.z), 0, 2);
  add(lid(0.004, 0, 0.017), 0.05, 0); add(lid(-0.002, Math.PI, 0.013), 0.12, 0);
  // Seepocken in Nestern: kleine Kegel mit Öffnung. Am Kinn, auf dem Kopf, an den Vorderkanten der Flossen und an den Spitzen der Fluke
  const cone = (r, p, n, tone_, fin = 0, both = true) => add(stand(new T.LatheGeometry([[r, -0.5 * r], [r * 0.90, r * 0.25], [r * 0.56, r * 0.80], [r * 0.40, r * 0.72], [0.001, r * 0.30]].map(([x, y]) => new T.Vector2(x, y)), 10), p, n), (i) => tone_ * [0.35, 0.75, 1.25, 0.10, 0][i % 5] * (Math.floor(i / 5) % 2 ? 0.72 : 1.1), 1, fin, both);
  for (const [z, a, count, wide] of [[3.06, -1.02, 15, 0.13], [2.80, -0.72, 9, 0.10], [2.62, 1.22, 8, 0.09], [1.62, 0.95, 6, 0.09], [2.30, -0.52, 6, 0.07]]) for (let i = 0; i < count; i++) { const t = i * 2.4 + a, far = Math.sqrt(i / count) * wide, [p, n] = out(z + Math.cos(t) * far, a + Math.sin(t) * far * 2.1); cone(0.030 * (1 - 0.5 * far / wide) + 0.007 * Math.sin(i * 5), p, n, i % 3 ? 0.75 : 0.45); }
  for (let i = 0; i < 22; i++) { const u = 0.18 + 0.80 * ((i * 0.618) % 1), p = V(...reach(u, 0.012 * Math.sin(i * 3), fore(u) * Math.sqrt(1 - clamp((u - 0.84) / 0.16, 0, 1) ** 2) - 0.012)); cone(0.020 + 0.008 * Math.sin(i * 7), p, V(0.30, 0.35 * Math.sin(i * 2.3), 1).normalize(), i % 2 ? 0.7 : 0.5, u); }
  if (rich) {   // viel mehr Seepocken, dicht an dicht wie am echten Tier, dazwischen kleine
    let seed = 7; const dice = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (const [z, a, count, wide] of [[3.02, -1.05, 60, 0.20], [2.78, -0.70, 40, 0.16], [2.62, 1.22, 34, 0.15], [1.64, 0.95, 26, 0.14], [2.30, -0.50, 26, 0.13], [3.12, 0.55, 22, 0.10]]) for (let i = 0; i < count; i++) { const t = dice() * 6.283, far = Math.sqrt(dice()) * wide, [p, n] = out(z + Math.cos(t) * far, a + Math.sin(t) * far * 2.1); cone((0.009 + 0.018 * dice() ** 2) * (1.2 - 0.6 * far / wide), p, n, 0.4 + 0.4 * dice()); }
    for (let i = 0; i < 46; i++) { const w = 0.86 + 0.13 * dice(), s = dice() < 0.5 ? -1 : 1, front = LEAD(w), rear = TRAIL(w), tip = Math.sqrt(1 - clamp((w - 0.80) / 0.20, 0, 1) ** 2 * 0.995), m = (front + rear) / 2; cone(0.008 + 0.010 * dice(), V(s * w * 1.42, 0.10 + 0.10 * w * w + 0.012, -3.62 + m + (front - m) * tip * (0.75 + 0.22 * dice())), V(0, 0.8, 0.4).normalize(), 0.4 + 0.4 * dice(), 0, false); }
  }
  return T.mergeGeometries(parts);
}

const POSE = /* glsl */`
attribute vec4 aSkin; uniform vec4 uSpine[${NODES}]; uniform vec4 uFins; uniform float uBulk;
vec3 turned(vec3 v, vec3 axis, float a) { return v * cos(a) + cross(axis, v) * sin(a) + axis * dot(axis, v) * (1.0 - cos(a)); }
/** Biegt den Wal: erst drehen sich die Brustflossen in der Schulter, dann legt sich der Körper um seine Wirbelsäule */
vec3 pose(inout vec3 p, inout vec3 n) {
  float fin = aSkin.w;
  if (fin != 0.0) {
    float s = sign(fin), u = abs(fin), beat = s > 0.0 ? uFins.x : uFins.y, pitch = s > 0.0 ? uFins.z : uFins.w; vec3 joint = vec3(s * ${SHOULDER.x.toFixed(3)}, ${SHOULDER.y.toFixed(3)}, ${SHOULDER.z.toFixed(3)}), along = normalize(vec3(s * 0.86, -0.38, -0.30));
    float bend = s * beat * (0.35 + 0.65 * u) * smoothstep(0.0, 0.14, u), twist = s * pitch * smoothstep(0.02, 0.30, u);
    p = turned(turned(p - joint, along, twist), vec3(0.0, 0.0, 1.0), bend) + joint; n = turned(turned(n, along, twist), vec3(0.0, 0.0, 1.0), bend);
  }
  float past = max((${NOSE.toFixed(2)} - p.z) - ${LONG.toFixed(2)}, 0.0);   // Die Spitzen der Fluke reichen weiter zurück als die Wirbelsäule
  float f = clamp((${NOSE.toFixed(2)} - p.z) / ${LONG.toFixed(2)}, 0.0, 0.9999) * ${(NODES - 1).toFixed(1)}; int i = int(f); float t = f - float(i);
  vec4 a = uSpine[max(i - 1, 0)], b = uSpine[i], c = uSpine[i + 1], d = uSpine[min(i + 2, ${NODES - 1})];
  if (i == 0) a = 2.0 * b - c; if (i == ${NODES - 2}) d = 2.0 * c - b;
  vec4 at = b + 0.5 * t * (c - a + t * (2.0 * a - 5.0 * b + 4.0 * c - d + t * (3.0 * (b - c) + d - a)));
  vec3 dir = -normalize((c - a + 2.0 * t * (2.0 * a - 5.0 * b + 4.0 * c - d) + 3.0 * t * t * (3.0 * (b - c) + d - a)).xyz), side = normalize(cross(vec3(0.0, 1.0, 0.0), dir)), up = cross(dir, side);
  side = turned(side, dir, at.w); up = turned(up, dir, at.w);
  p = at.xyz + (side * p.x + up * p.y - dir * past) * uBulk; n = normalize(side * n.x + up * n.y + dir * n.z); return dir;
}`;
const SKIN = /* glsl */`{
  #ifdef RICH
  #define GLINT 0.0
  #else
  #define GLINT 4.5
  #endif
  vec3 q = vPart; float kind = vSkin.z, z = q.z, near = 1.0 - smoothstep(0.012, 0.045, length(fwidth(q)));
  bool hull = vSkin.y > -2.0; float half_ = sign(q.x), arc = hull ? vSkin.y * 2.5 : -q.x * 0.9; vec2 lie = vec2(z, arc);   // Haut abgerollt: längs und rundherum, nichts verzerrt
  vec4 broad = texture2D(tRock, lie * 0.13 + half_ * 0.21), mid = texture2D(tRock, lie * vec2(0.42, 0.60) + half_ * 0.13), fine = texture2D(tRock, lie * vec2(1.3, 2.0) + half_ * 0.37), skin = texture2D(tRock, lie * vec2(0.75, 3.6) + half_ * 0.11);
  // Weiß ist am Bauch, unter den Flossen und unter der Fluke, der Rand dazwischen ist wild gezackt und gesprenkelt
  float white = smoothstep(0.44, 0.56, vSkin.x + (mid.a - 0.5) * 0.62 + (broad.a - 0.5) * 0.35 + (fine.a - 0.5) * 0.22);
  #ifdef RICH
    white *= smoothstep(0.10, 0.27, vSkin.x);   // oben bleibt er dunkel, keine einzelnen hellen Inseln
  #endif
  float freckle = smoothstep(0.66, 0.74, fine.a) * smoothstep(0.15, 0.5, vSkin.x) * 0.75;
  vec3 dark = mix(vec3(0.020, 0.027, 0.034), vec3(0.062, 0.074, 0.082), smoothstep(0.25, 0.8, mid.b) * 0.65 + 0.35 * broad.a), pale = mix(vec3(0.34, 0.37, 0.36), vec3(0.60, 0.63, 0.61), mid.a);
  // Kehlfurchen: von der Lippe bis hinter die Flossen, jede hört woanders auf
  float lane = vSkin.y * ${GROOVES.toFixed(1)}, id = floor(lane), wild = fract(sin(id * 12.99) * 43758.55), wide = fwidth(lane);
  float pleat = smoothstep(0.03, 0.09, vSkin.y) * smoothstep(-0.75 + 0.7 * wild, -0.25 + 0.7 * wild, z) * smoothstep(3.22, 3.02, z);
  float off = fract(lane) - 0.5, sharp = pleat * (1.0 - smoothstep(0.35, 0.9, wide)), cut = smoothstep(0.24, 0.02, abs(off)) * sharp; white *= 1.0 - 0.45 * cut;
  // Narben: Kratzspuren von Artgenossen, zu dritt nebeneinander, und runde Male alter Seepocken
  float scar = 0.0, ring = 0.0;
  if (kind < 0.5) for (int i = 0; i < 2; i++) {
    vec2 g = lie * (0.85 + float(i) * 0.95) + float(i) * 5.3 + half_ * 2.7, c = floor(g), h = fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453), e = fract(g) - 0.5; float turn = (h.x - 0.5) * 2.6;
    vec2 r = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * (e - (h - 0.5) * 0.25); r.y += r.x * r.x * (h.y - 0.5) * 1.1; float many = step(0.55, h.x) * 2.0, row = clamp(floor(r.y / 0.045 + 0.5), -0.5 * many, 0.5 * many);
    scar += step(0.60, h.y) * smoothstep(0.0085, 0.001, abs(r.y - row * 0.045)) * smoothstep(0.36 - 0.05 * abs(row), 0.10, abs(r.x)) * (0.45 + 0.55 * h.x);
    float o = length(e - (h.yx - 0.5) * 0.55), big = 0.035 + 0.045 * h.x; ring += step(h.y, 0.22) * smoothstep(0.012, 0.004, abs(o - big)) * 0.75 + step(h.y, 0.22) * smoothstep(big, big - 0.02, o) * 0.18;
  }
  scar = min(scar, 1.0) * near; ring = min(ring, 1.0) * near;
  // Mundlinie, Fältchen um das Auge, zwei Schlitze des Blaslochs
  float lip = smoothstep(0.020, 0.004, abs(vSkin.y - 0.004)) * smoothstep(1.58, 1.80, z) * step(kind, 0.5), eye = length((vec2(z, q.y) - vec2(${EYE_Z.toFixed(2)}, ${skinAt(EYE_Z, EYE_A).y.toFixed(3)})) * vec2(1.0, 1.5)), fold = (0.5 + 0.5 * sin(eye * 95.0 + mid.a * 5.0)) * smoothstep(0.30, 0.09, eye) * step(0.4, abs(q.x)) * near;
  float blow = smoothstep(0.016, 0.004, abs(abs(q.x) - 0.045 - (1.34 - z) * 0.18)) * smoothstep(0.13, 0.09, abs(z - 1.30)) * step(0.4, q.y) * step(kind, 0.5);
  vec3 c = mix(dark, pale, clamp(white + freckle * (1.0 - white), 0.0, 1.0)); c = mix(c, vec3(0.42, 0.45, 0.45), scar * 0.46 * (1.0 - 0.6 * white)); c = mix(c, vec3(0.40, 0.42, 0.41), ring * 0.36);
  c *= (1.0 - 0.62 * cut) * (1.0 - 0.85 * lip) * (1.0 - 0.45 * fold) * (1.0 - 0.9 * blow) * (0.80 + 0.40 * fine.b) * (0.90 + 0.20 * skin.b); float rough = 0.42 + 0.22 * mid.b + 0.12 * white;
  if (kind > 1.5) { c = vec3(0.012, 0.008, 0.006); rough = 0.06; }   // Auge
  else if (kind > 0.5) { c = mix(vec3(0.045, 0.043, 0.038), vec3(0.50, 0.48, 0.41), clamp(vSkin.x, 0.0, 1.0)) * (0.7 + 0.6 * fine.a); rough = 0.9; }
  diffuseColor.rgb = c; roughnessFactor = rough;
  if (kind < 0.5) {   // Furchen und Hautfalten als Neigung der Oberfläche, along: Richtung zum Kopf, round_: rundherum nach unten
    vec3 along = normalize(vAlong), round_ = cross(nw, along) * half_; float groove = -sign(off) * smoothstep(0.0, 0.10, abs(off)) * smoothstep(0.34, 0.12, abs(off)) * sharp;
    vec2 tilt = (skin.xy - 0.5) * vec2(0.18, 0.50) * near + (fine.xy - 0.5) * 0.26 * near + (mid.xy - 0.5) * 0.22 + vec2(0.0, 0.62 * groove - 0.8 * lip * sign(vSkin.y - 0.004));
    nw = normalize(nw + along * tilt.x + round_ * tilt.y);
  }
  #ifdef RICH
  roughnessFactor = min(0.9, roughnessFactor + 0.14);
  #endif
  // Licht, das Wasser und heller Sand von allen Seiten zurückwerfen, unten mit wandernden Kringeln
  vec2 drift = q.zx * 0.30 + vec2(uTime * 0.020, -uTime * 0.016); float net = min(texture2D(tCaustic, drift).r, texture2D(tCaustic, drift.yx * 1.21 + 0.3).r), under = smoothstep(0.25, -0.6, nw.y);
  float rim = pow(1.0 - max(dot(nw, normalize(cameraPosition - vWorld)), 0.0), 3.0);
  totalEmissiveRadiance += c * vec3(0.16, 0.30, 0.33) * (0.55 + under * (0.7 + 2.2 * net)) * uFill + c * vec3(0.55, 1.05, 1.10) * smoothstep(0.05, 0.75, nw.y) * pow(net, 1.4) * GLINT * uFill + vec3(0.006, 0.026, 0.034) * rim * uFill;
}`;

/** Ein Wal. fill: wie stark ihn das Wasser aufhellt, 1 = ganz nah am Feld */
export class Whale {
  constructor(size, fill = 1) {
    const spine = Array.from({ length: NODES }, () => new T.Vector4()), extra = { relief: true, caustics: '1.7', calm: '0.75', skin: `${FLESH(0.9, 0.45)} ${MARINE(0.75, 0.8)}`, uniforms: { uSpine: { value: spine }, uFins: { value: new T.Vector4() }, uBulk: { value: size }, uFill: { value: fill } } };
    const material = seaMaterial(new T.MeshStandardMaterial({ roughness: 0.5, envMapIntensity: 0.55 }), { ...extra, vertexHead: `varying vec3 vPart, vAlong; varying vec4 vSkin; ${POSE}`, fragmentHead: 'varying vec3 vPart, vAlong; varying vec4 vSkin; uniform float uFill;', vertex: 'vPart = position; vSkin = aSkin; vAlong = pose(transformed, objectNormal);', fragment: SKIN });
    // Der Schatten biegt sich mit
    const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); depth.customProgramCacheKey = () => 'whale';
    depth.onBeforeCompile = (shader) => { Object.assign(shader.uniforms, extra.uniforms); shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${POSE}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 way = vec3(0.0, 1.0, 0.0); pose(transformed, way);'); };
    Object.assign(this, { size, spine, fins: extra.uniforms.uFins.value, long: LONG * size, stroke: 0, force: 1, veer: 0, rise: 0, lift: 0, mesh: new T.Mesh(whale(), material) });
    this.mesh.customDepthMaterial = depth; this.mesh.frustumCulled = false;
  }

  /** place(d): Ort auf der Bahn, d Einheiten hinter der Schnauze. Ein Schlag dauert fünf bis sechs Sekunden, dazwischen gleitet er */
  swim(dt, time, place) {
    this.force += ((0.52 + 0.48 * Math.sin(time * 0.31 + this.size * 3)) - this.force) * (1 - Math.exp(-dt * 0.5));
    this.stroke += dt * (0.75 + 0.45 * this.force); this.beat = this.force * (1 - 0.45 * this.lift); const { spine, size, fins } = this, gap = this.long / (NODES - 1);
    for (let i = 0; i < NODES; i++) {
      const u = i / (NODES - 1), p = place(i * gap), swing = (0.035 + 0.05 * (1 - u) ** 2 + 0.56 * u ** 2.3) * this.beat;
      spine[i].set(p[0], p[1] + swing * Math.sin(this.stroke - u * 3.1) * size, p[2], 0);
    }
    // Wie stark biegt die Bahn ab? Danach legt er sich in die Kurve, und die Flossen steuern
    const [a, b, c] = [spine[0], spine[4], spine[8]], one = Math.atan2(a.x - b.x, a.z - b.z), two = Math.atan2(b.x - c.x, b.z - c.z), veer = clamp(Math.atan2(Math.sin(one - two), Math.cos(one - two)) * 2.2, -1, 1), rise = clamp((a.y - c.y) / (this.long * 0.5), -0.5, 0.5), ease = 1 - Math.exp(-dt * 0.8);
    this.veer += (veer - this.veer) * ease; this.rise += (rise - this.rise) * ease;
    const roll = -this.veer * 0.42 + 0.08 * Math.sin(time * 0.37 + size) - 0.24 * this.lift; for (let i = 0; i < NODES; i++) spine[i].w = roll * (1 - 0.35 * i / (NODES - 1)) + 0.05 * Math.sin(time * 0.37 - i * 0.12);
    const idle = 0.10 * Math.sin(this.stroke * 0.5), row = 0.13 * Math.sin(this.stroke + 0.6) * this.beat;
    fins.set(idle + row + this.veer * 0.30 + 0.34 * this.lift, idle * 0.8 + row - this.veer * 0.30 + 0.95 * this.lift, 0.16 * Math.sin(time * 0.41) - this.rise * 0.8 + this.veer * 0.35, 0.16 * Math.sin(time * 0.41 + 0.7) - this.rise * 0.8 - this.veer * 0.35);
  }

  /** Wo eine Ecke der Form gerade ist, dieselbe Rechnung wie im Shader (POSE). Der Test prüft damit, dass er nichts berührt */
  point(p, fin, out = V(0, 0, 0)) {
    out.copy(p);
    if (fin) { const s = Math.sign(fin), u = Math.abs(fin), k = s > 0 ? 0 : 1, joint = V(s * SHOULDER.x, SHOULDER.y, SHOULDER.z), beat = k ? this.fins.y : this.fins.x, pitch = k ? this.fins.w : this.fins.z; out.sub(joint).applyAxisAngle(V(s * 0.86, -0.38, -0.30).normalize(), s * pitch * smooth(u, 0.02, 0.30)).applyAxisAngle(V(0, 0, 1), s * beat * (0.35 + 0.65 * u) * smooth(u, 0, 0.14)).add(joint); }
    const f = clamp((NOSE - out.z) / LONG, 0, 0.9999) * (NODES - 1), i = Math.floor(f), t = f - i, { spine } = this, a = spine[i], b = spine[i + 1], dir = V(a.x - b.x, a.y - b.y, a.z - b.z).normalize(), roll = a.w + (b.w - a.w) * t;
    const side = V(0, 1, 0).cross(dir).normalize().applyAxisAngle(dir, roll), up = dir.clone().cross(side);
    const { x, y } = out; return out.set(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t).addScaledVector(side, x * this.size).addScaledVector(up, y * this.size);
  }

  /** Eiförmige Hüllen um Kopf, Rumpf und Schwanz: Andere Tiere machen ihm damit Platz */
  hulls(k = 1) {
    const { spine, size } = this; return [[1, 1.9, 1.15], [4, 2.3, 1.45], [8, 2.0, 1.2], [12, 1.8, 0.9]].map(([i, long, wide]) => { const a = spine[i - 1], b = spine[i + 1]; return { at: [spine[i].x, spine[i].y, spine[i].z], r: [long * size, wide * size, wide * size], turn: Math.atan2(-(a.z - b.z), a.x - b.x), k }; });
  }
}
