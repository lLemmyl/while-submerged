// Stufe „Tiefsee“: Was im Hof der Meridian auf den anderen Stufen nur angedeutet ist, bekommt hier eine eigene Form.
// Adas Muscheln sind dieselben wie auf dem Feld, mit Perlmutt und Mantel, und über der Werkbank hängt richtiges Segeltuch.
import * as T from '../vendor/three.js';
import { brass, can, dark, ring, rope, steel, wood } from './forms.js';
import { strut, toys, weld } from './models.js';
import { tube } from './nature.js';
import { named, refined } from './polish.js';
import { gemstone } from './crevice.js';
import { seaMaterial } from './shaders.js';
import { DEEP, LOW, PEARL, fineBowl, fineLid, pearlMaterial, shellMaterial, shellTone } from './shell.js';

const smooth = T.MathUtils.smoothstep, CANVAS = '#8f5215', TONE = new T.Color(CANVAS), V = (x, y, z) => new T.Vector3(x, y, z);

/** Platz einer Sache im Hof als Matrix, genau wie shapes() in meridian.js sie hinstellt */
function placed(thing) {
  const size = thing.size ?? 1;
  return new T.Matrix4().compose(V(...thing.root), new T.Quaternion().setFromAxisAngle(V(0, 1, 0), thing.turn ?? 0), V(size, size, size));
}

/** Was von einer Sache verschwindet, weil es hier eine eigene Form hat: in ihren eigenen Maßen, Mitte eines Dreiecks und Farbe */
const GONE = {
  mussels: (x, y) => y > 0.375,
  bench: (x, y, z, r, g, b) => Math.abs(x) < 0.80 && y < 1.30 && !(y > 0.86 && z > 0.10) || Math.abs(r - TONE.r) + Math.abs(g - TONE.g) + Math.abs(b - TONE.b) < 0.03 || Math.hypot(x, z - 0.05) < 0.03 && y > 1.44 && y < 1.8,
};
/** Was die Werkstatt neu gebaut hat (richpack/workshop.py): Name der Form, und wo sie an der Sache sitzt [Ort, Drehung, Farbe] */
const MADE = { bench: [['bench']], shelf: [['shelf']], board: [['board']], cargo: [['container', [0, 1.75, 0], 0.35, '#b4503a'], ['container', [0.1, 0.24, 0.1], -0.2, '#3a758c']] };
const near = (r, g, b, color) => { const c = new T.Color(color); return Math.abs(r - c.r) + Math.abs(g - c.g) + Math.abs(b - c.b) < 0.03; };
Object.assign(GONE, { flags: (x, y, z, ...c) => !near(...c, rope), legs: () => true, saddles: () => true, shelf: () => true, board: () => true, cargo: (x, y, z, ...c) => near(...c, '#c4573a') || near(...c, '#3f7f96') });
const LADEN = [['container', [0, 0.245, 0], 0.10, '#a8462e'], ['container', [0.12, 0.735, 0.02], -0.12, '#b88a2c'], ['container', [1.12, 0.245, 0.16], 0.42, '#2f6a80'], ['goods']];
Object.assign(MADE, { nook: [['nook'], ['nook_cloth']], plans: [['plans'], ['plans_paper']], wreckage: [['debris'], ['hulk']], tankframe: [['tankframe']], tankhalf: [['tankhalf']], freight: LADEN, lampions: [['mast0'], ['mast1']], bench: [['bench'], ['poles']], welder: [['bench'], ['poles'], ['arm']], hoist: [['hoist']], crevice: [['crevice_gem']], lantern: [['lantern']], floodlight: [['floodlight']], buoy: [['buoy']], yard: [['buoybody'], ['scaffold']] });
const shade = (x, y, z) => Math.hypot(x, z - 0.05) < 0.12 && y > 1.36 && y < 1.44, bench = (x, y, z) => !shade(x, y, z);
Object.assign(GONE, { nook: () => true, plans: () => true, wreckage: () => true, tankframe: () => true, tankhalf: () => true, freight: () => true, bench, welder: bench, lampions: (x, y, z, ...c) => near(...c, '#1d2429') || (Math.hypot(x + 0.42, z + 8.5) < 0.2 || Math.hypot(x - 3.42, z + 7.02) < 0.2) && (near(...c, wood) || near(...c, brass) || y < -0.2), hoist: () => true, lantern: () => true, floodlight: () => true, buoy: () => true, yard: () => true });
const dyed = new Map();
function made(name, color) {
  if (!color) return named(`yard-${name}`); if (dyed.has(color)) return dyed.get(color);
  const g = named(`yard-${name}`).clone(), a = g.attributes.color.clone(), c = new T.Color(color); for (let i = 0; i < a.count; i++) a.setXYZ(i, a.getX(i) * 2 * c.r, a.getY(i) * 2 * c.g, a.getZ(i) * 2 * c.b);
  g.setAttribute('color', a); dyed.set(color, g); return g;
}
/** Dieselbe Sache als ein einziges Netz an ihrem Platz, für den Film vom Bau */
export const whole = (thing) => made(MADE[thing.fine][0][0]).clone().applyMatrix4(placed(thing));
/** Eine Sache ohne das, was hier eine eigene Form hat */
const dot = (g) => { for (const [k, { itemSize, array }] of Object.entries(g.attributes)) g.setAttribute(k, new T.BufferAttribute(k === 'position' ? new Float32Array(9) : array.slice(0, 3 * itemSize), itemSize)); return g.setIndex(null); };
export const bare = (thing, name, g) => (name === 'hide' && thing.sight === 'wreckage' || (name === 'cleft' || name === 'gem') && thing.sight === 'crevice' ? dot(g.toNonIndexed?.() ?? g) : name === 'steel' && GONE[thing.fine ?? thing.sight] ? without(g, GONE[thing.fine ?? thing.sight]) : g);
/** Tang und Krusten der Meridian sind hier Tausende kleine Tiere, siehe settlers() */
const GROWN = new Set(['weeds', 'crust', 'coaming']), NOTHING = new T.BufferGeometry(); for (const [k, wide] of [['position', 3], ['normal', 3], ['color', 3], ['aWear', 4]]) NOTHING.setAttribute(k, new T.BufferAttribute(new Float32Array(3 * wide), wide)); NOTHING.setIndex([0, 1, 2]);
/** Alle Dinge zusammen in einem Netz, jedes mit seiner feinen Form (richpack/polish.py). So stimmt der Hof in jedem Abschnitt, egal was gerade darin steht. things: [Sache, Form in ihren eigenen Maßen] */
export function gathered(things) {
  things = things.filter(([thing]) => !GROWN.has(thing.fine)); if (!things.length) return NOTHING.clone();
  const parts = things.map(([thing, raw]) => { let g = refined(raw) ?? raw.clone(); if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i)); return [g, placed(thing)]; });
  const count = parts.reduce((n, [g]) => n + g.attributes.position.count, 0), many = parts.reduce((n, [g]) => n + g.index.count, 0), out = new T.BufferGeometry();
  const position = new Float32Array(count * 3), normal = new Int8Array(count * 4), color = new Float32Array(count * 3).fill(1), wear = new Uint8Array(count * 4), index = new Uint32Array(many), v = V(0, 0, 0), turn = new T.Matrix3(); let at = 0, to = 0;
  for (const [g, m] of parts) {
    const { position: p, normal: n, color: c, aWear: w } = g.attributes; turn.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) {
      const k = at + i; v.fromBufferAttribute(p, i).applyMatrix4(m).toArray(position, k * 3); v.fromBufferAttribute(n, i).applyMatrix3(turn).normalize(); normal[k * 4] = v.x * 127; normal[k * 4 + 1] = v.y * 127; normal[k * 4 + 2] = v.z * 127;
      if (c) { color[k * 3] = c.getX(i); color[k * 3 + 1] = c.getY(i); color[k * 3 + 2] = c.getZ(i); } if (w) for (let j = 0; j < 4; j++) wear[k * 4 + j] = w.array[i * 4 + j];
    }
    const f = g.index.array; for (let i = 0; i < f.length; i++) index[to + i] = f[i] + at; at += p.count; to += f.length;
  }
  out.setAttribute('position', new T.BufferAttribute(position, 3)).setAttribute('normal', new T.BufferAttribute(normal, 4, true)).setAttribute('color', new T.BufferAttribute(color, 3)).setAttribute('aWear', new T.BufferAttribute(wear, 4, true)).setIndex(new T.BufferAttribute(index, 1));
  out.computeBoundingSphere(); return out;
}
/** Dieselbe Form ohne die Dreiecke, für die es hier etwas Besseres gibt */
function without(g, gone) {
  const p = g.attributes.position, c = g.attributes.color, old = g.index.array, kept = [];
  for (let i = 0; i < old.length; i += 3) {
    const [a, b, d] = [old[i], old[i + 1], old[i + 2]], mid = [0, 1, 2].map((k) => (p.getComponent(a, k) + p.getComponent(b, k) + p.getComponent(d, k)) / 3);
    if (!gone(...mid, c.getX(a), c.getY(a), c.getZ(a))) kept.push(a, b, d);
  }
  if (!kept.length) return dot(g.toNonIndexed()); g.setIndex(kept); return g.toNonIndexed();
}

/** Die Plane: an vier Stangen festgebunden, dazwischen hängt sie durch, wirft Falten zu den Ecken hin, und der Saum fällt locker herunter. Maße wie in workbench() */
function awning() {
  const N = 280, M = 180, HALF = [1.09, 0.68], position = [], index = [], hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return T.MathUtils.lerp(T.MathUtils.lerp(hash(i, j), hash(i + 1, j), a), T.MathUtils.lerp(hash(i, j + 1), hash(i + 1, j + 1), a), b); };
  const ties = [[-0.95, -0.53], [0.95, -0.53], [-0.95, 0.54], [0.95, 0.54]];
  const at = (u, v) => {
    const x = u * HALF[0], z = v * HALF[1], edge = Math.max(smooth(Math.abs(u), 0.90, 1), smooth(Math.abs(v), 0.88, 1)), round = (Math.abs(u) > 0.90 ? z : x);
    let y = 1.655 - 0.235 * (z + 0.0) - 0.105 * (1 - (x / 0.95) ** 2) * (0.75 + 0.25 * (z / 0.54) ** 2) - 0.045 * (1 - (z / 0.54) ** 2) * (1 - 0.4 * (x / 0.95) ** 2);
    for (const [k, [tx, tz]] of ties.entries()) {   // Falten laufen von jeder Öse weg und werden breiter und flacher
      const dx = x - tx, dz = z - tz, d = Math.hypot(dx, dz), a = Math.atan2(dz, dx);
      y += 0.017 * Math.sin(a * 15 + k * 1.7 + 1.5 * noise(d * 4 + k * 9, a * 2)) * smooth(d, 0.03, 0.22) * Math.exp(-d * 2.1);
    }
    y += 0.022 * (noise(x * 2.3 + 5, z * 3.1) - 0.5) + 0.010 * (noise(x * 7 + 1, z * 8 + 4) - 0.5) + 0.005 * (noise(x * 21, z * 19) - 0.5) + 0.0022 * (noise(x * 47, z * 43) - 0.5);
    for (const s of [-0.345, 0.345]) { const d = Math.abs(x - s - 0.012 * Math.sin(z * 6)); y += 0.0035 * Math.exp(-((d / 0.007) ** 2)) + 0.0030 * Math.sin(z * 95 + 3 * noise(z * 14, s)) * Math.exp(-((d / 0.035) ** 2)); }   // zwei Nähte ziehen das Tuch kraus
    y -= edge * (0.055 + 0.022 * Math.sin(round * 17 + 2 * noise(round * 3, 7)) + 0.020 * noise(round * 5, 3));   // der Saum hängt über
    return [x * (1 - 0.012 * edge), y, z * (1 - 0.018 * edge) + 0.08];
  };
  for (let s = 0; s < 2; s++) for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const p = at(i / N * 2 - 1, j / M * 2 - 1); position.push(p[0], p[1] - s * 0.007, p[2]); }
  const row = N + 1, back = row * (M + 1), quad = (a, b, c, d) => index.push(a, b, c, b, d, c);
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * row + i; quad(a, a + row, a + 1, a + row + 1); quad(back + a, back + a + 1, back + a + row, back + a + row + 1); }
  for (let i = 0; i < N; i++) { const a = i, b = M * row + i; quad(a, a + 1, back + a, back + a + 1); quad(b, b + 1, back + b, back + b + 1); }
  for (let j = 0; j < M; j++) { const a = j * row, b = a + N; quad(a, a + row, back + a, back + a + row); quad(b, back + b, b + row, back + b + row); }
  const cloth = new T.BufferGeometry(), tone = new T.Color(CANVAS), color = new Float32Array(position.length); for (let i = 0; i < color.length; i += 3) tone.toArray(color, i);
  cloth.setAttribute('position', new T.Float32BufferAttribute(position, 3)).setAttribute('color', new T.BufferAttribute(color, 3)).setIndex(index); cloth.computeVertexNormals();
  const hang = new Float32Array(position.length / 3); for (let i = 0; i < hang.length; i++) { const u = Math.abs(position[i * 3]) / HALF[0], v = Math.abs(position[i * 3 + 2] - 0.08) / HALF[1]; hang[i] = Math.max(smooth(u, 0.90, 1), smooth(v, 0.88, 1)); }
  cloth.setAttribute('aHang', new T.BufferAttribute(hang, 1)).setAttribute('aWear', new T.BufferAttribute(new Uint8Array(hang.length * 4), 4, true));
  const parts = [];
  for (const [tx, tz] of ties) {   // Öse, Knoten und ein Ende Seil
    const [x, y, z] = at(tx / HALF[0], tz / HALF[1]), pole = V(Math.sign(tx) * 0.95, tz < 0 ? 1.755 : 1.505, tz < 0 ? -0.45 : 0.62);
    parts.push(ring(0.020, 0.006, brass, [x, y + 0.005, z], [Math.PI / 2 - 0.2, 0, 0]), strut([x, y + 0.004, z], pole.toArray(), 0.007, rope, 7), ring(0.034, 0.008, rope, [pole.x, pole.y - 0.03, pole.z], [Math.PI / 2, 0, 0]), ring(0.034, 0.008, rope, [pole.x, pole.y - 0.045, pole.z], [Math.PI / 2 + 0.15, 0, 0]), strut([pole.x + 0.03, pole.y - 0.04, pole.z + 0.01], [pole.x + 0.05, pole.y - 0.19, pole.z + 0.03], 0.006, rope, 6, 0.004));
  }
  const low = at(0, -0.045)[1]; parts.push(strut([0, 1.44, 0.05], [0, low, 0.05], 0.005, rope, 6));   // daran hängt die Lampe
  return [cloth, T.mergeGeometries(parts.map((g) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); return q; }))];
}
/** Altes Segeltuch: Leinwandbindung, doppelt genähte Säume, ein Flicken, ausgeblichen, mit Wasserrändern und Algen in den Falten */
const canvas = () => seaMaterial(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0 }), { relief: true, thin: '0.30', vertexHead: 'attribute float aHang;',
  vertex: '{ transformed.y += aHang * 0.006 * sin(uTime * 1.3 + position.x * 5.0 + position.z * 3.0) + (1.0 - aHang) * 0.0025 * sin(uTime * 0.7 + position.x * 2.0); transformed.z += aHang * 0.005 * sin(uTime * 1.1 + position.x * 4.0); }',
  skin: `{ vec2 q = vRaw.xz - vec2(0.0, 0.08), at_ = abs(q) / vec2(1.09, 0.68); float close_ = smoothstep(2.6, 0.5, distance(cameraPosition, vWorld));
    float px = fwidth(q.x * 900.0) + fwidth(q.y * 900.0), seen = smoothstep(2.2, 0.5, px); vec2 yarn = q * 900.0; float over = step(0.0, sin(yarn.x * 0.5) * sin(yarn.y * 0.5));
    vec2 round_ = vec2(cos(yarn.x), cos(yarn.y)); float slub = texture2D(tRock, vec2(q.x * 22.0, q.y * 0.9)).a * 0.5 + texture2D(tRock, vec2(q.x * 0.9, q.y * 22.0) + 0.37).a * 0.5;
    vec3 bump_ = vec3(round_.x * mix(1.0, 0.35, over), 0.0, round_.y * mix(0.35, 1.0, over)); nw = normalize(nw + vTurned * bump_ * 0.34 * seen * close_ + vTurned * vec3(slub - 0.5, 0.0, 0.5 - slub) * 0.18);
    float edge = min((1.0 - at_.x) * 1.09, (1.0 - at_.y) * 0.68), bend = 0.012 * sin(q.y * 6.0), panel = min(abs(q.x - 0.345 - bend), abs(q.x + 0.345 - bend));
    float hem = smoothstep(0.034, 0.031, edge), join = smoothstep(0.013, 0.011, panel), along = at_.x > 0.955 ? q.y : q.x;
    float stitch = max((smoothstep(0.0016, 0.0008, abs(edge - 0.028)) + smoothstep(0.0016, 0.0008, abs(edge - 0.008))) * smoothstep(-0.2, 0.2, sin(along * 620.0)), smoothstep(0.0016, 0.0008, abs(panel - 0.009)) * smoothstep(-0.2, 0.2, sin(q.y * 620.0)));
    vec2 p = mat2(0.985, 0.174, -0.174, 0.985) * (q - vec2(0.60, 0.14)), sq = abs(p) - vec2(0.105, 0.080); float sheet = max(sq.x, sq.y), patch_ = smoothstep(0.0015, -0.0015, sheet), sewn = smoothstep(0.0018, 0.0009, abs(sheet + 0.008)) * smoothstep(-0.2, 0.2, sin((sq.x > sq.y ? p.y : p.x) * 480.0));
    float grime = texture2D(tRock, q * 0.55 + 0.2).a, spots = texture2D(tRock, q * 3.1 + 0.6).a, ring_ = texture2D(tRock, q * 0.9 + 0.71).a;
    vec3 tone = mix(vec3(0.082, 0.064, 0.036), vec3(0.170, 0.146, 0.098), smoothstep(0.30, 0.72, grime * 0.7 + spots * 0.3)); tone = mix(tone, vec3(0.060, 0.078, 0.082), patch_ * 0.8);
    tone *= 0.80 + 0.40 * slub; tone *= 1.0 - 0.20 * seen * (0.5 - 0.5 * round_.x * round_.y); tone *= 1.0 - 0.22 * hem - 0.20 * join; tone *= 1.0 - 0.45 * smoothstep(0.004, 0.0, abs(sheet)) - 0.35 * smoothstep(0.003, 0.0, abs(edge - 0.033));
    tone = mix(tone, tone * vec3(0.66, 0.56, 0.42), smoothstep(0.50, 0.535, ring_) * smoothstep(0.72, 0.535, ring_) * (0.25 + 0.6 * spots)); tone = mix(tone, vec3(0.030, 0.046, 0.018), smoothstep(0.42, 0.72, spots * 0.6 + grime * 0.35 + 0.22 * smoothstep(0.10, 0.0, edge)) * 0.75);
    tone = mix(tone, vec3(0.075, 0.030, 0.012), 0.75 * smoothstep(0.085, 0.015, distance(abs(q), vec2(0.95, 0.53))) * smoothstep(0.25, 0.65, spots));
    tone = mix(tone, vec3(0.27, 0.24, 0.18), clamp(stitch + sewn, 0.0, 1.0) * 0.8 * smoothstep(0.004, 0.001, fwidth(q.x))); diffuseColor.rgb = tone; roughnessFactor = 0.97; metalnessFactor = 0.0; high = 0.5; }` });

/** Nieten, Steigeisen, Geländer, Deckel und Ösen am Turm */
export const towerFittings = (material) => fitting('tower', material);

/** Was auf dem alten Rumpf wohnt (richpack/fouling.py). aGrow: Wurzel und wann es weggeputzt ist. uMoss: wie bewachsen sie ist, uAge: im Zeitraffer 0 bis 1 */
export const settlers = (own) => seaMaterial(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, side: T.DoubleSide }), { relief: true, thin: '0.22', silt: '0.8', uniforms: own, vertexHead: 'attribute vec4 aGrow; uniform float uMoss, uAge;',
  vertex: `{ float left_ = min(smoothstep(aGrow.w - 0.06, aGrow.w + 0.02, uMoss * 1.06), smoothstep(0.34 + 0.5 * aGrow.w, 0.48 + 0.52 * aGrow.w, uAge * 1.0001)); vec3 way_ = transformed - aGrow.xyz; float tall_ = length(way_), soft_ = smoothstep(0.025, 0.16, tall_) * tall_;
    transformed = aGrow.xyz + way_ * left_ + vec3(sin(uTime * 0.9 + aGrow.x * 3.1 + aGrow.z * 2.0), 0.0, cos(uTime * 0.7 + aGrow.x * 2.3)) * soft_ * 0.13 * left_; }`,
  skin: '{ float grit_ = texture2D(tRock, stuck.xy * 7.0 + stuck.z * 5.0).a, big_ = texture2D(tRock, stuck.xz * 1.7 + stuck.y).a; diffuseColor.rgb *= 0.62 + 0.55 * grit_ + 0.30 * big_; roughnessFactor = 0.93; }' });
export const screw = () => named('yard-screw');
/** Ein eigenes Stück am Boot: planes, legs, saddles */
export function fitting(name, material) { const mesh = new T.Mesh(named(`yard-${name}`), material); mesh.castShadow = mesh.receiveShadow = true; return mesh; }

/** Signalflaggen aus Wolltuch, oben an die Leine genäht. Sie wehen weich, und je Flagge ein eigenes Muster. Leine wie flags() in meridian.js */
const RED = '#9c2f22', CREAM = '#cbbf9f', BLUE = '#27507f', GOLD = '#b5832f', GREEN = '#4f7a45', SIGNALS = [
  () => RED, (u, v) => (u > 0.5 ? BLUE : CREAM), (u, v) => (Math.abs(v - 0.5) < 0.17 || Math.abs(u - 0.5) < 0.17 ? CREAM : BLUE), () => GOLD, (u, v) => (Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5)) < 0.22 ? CREAM : GREEN),
  (u, v) => (Math.abs(u - v) < 0.14 || Math.abs(1 - u - v) < 0.14 ? RED : CREAM), (u, v) => (u + v > 1 ? GOLD : RED), (u, v) => ((u > 0.5) === (v > 0.5) ? BLUE : CREAM), (u) => (u * 5 % 2 < 1 ? GOLD : BLUE)];
export function bunting() {
  const from = V(0.8, 2.45, 0.02), to = V(3.0, 0.62, 0.05), at = (t) => from.clone().lerp(to, t).add(V(0, -0.22 * Math.sin(t * Math.PI), 0)), N = 30, M = 26, position = [], color = [], hang = [], index = [], c = new T.Color(), edge = new T.Color(CREAM);
  SIGNALS.forEach((paint, i) => {
    const t0 = (i + 0.42) / 10.2, t1 = t0 + 0.066, start = position.length / 3;
    for (let j = 0; j <= M; j++) for (let k = 0; k <= N; k++) {
      const u = k / N, v = j / M, top = at(t0 + (t1 - t0) * u), long = 0.165 * v, ply = Math.sin(u * 9 + i * 2.1 + v * 2.6) * 0.012 * v + Math.sin(u * 17 + i + v * 5) * 0.004 * v;
      position.push(top.x - 0.018 * v * (u - 0.5) + 0.02 * v * Math.sin(i * 1.7), top.y - 0.004 - long * (1 - 0.06 * Math.sin(u * Math.PI)), top.z + ply + 0.03 * v * v * Math.cos(i * 2.3));
      const seam = Math.min(u, 1 - u, 1 - v) < 0.028 || v < 0.05; c.set(paint(u, v)); if (v < 0.05) c.lerp(edge, 0.7); if (seam) c.multiplyScalar(0.72); c.toArray(color, color.length); hang.push(v, i * 1.9 + u * 2.2, 0);
    }
    for (let j = 0; j < M; j++) for (let k = 0; k < N; k++) { const a = start + j * (N + 1) + k, b = a + N + 1; index.push(a, b, a + 1, b, b + 1, a + 1); }
  });
  const g = new T.BufferGeometry(); for (const [name, data] of Object.entries({ position, color, aHang: hang })) g.setAttribute(name, new T.Float32BufferAttribute(data, 3)); g.setIndex(index); g.computeVertexNormals();
  g.setAttribute('aWear', new T.BufferAttribute(new Uint8Array(position.length / 3 * 4), 4, true));
  const m = seaMaterial(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, side: T.DoubleSide }), { relief: true, thin: '0.35', vertexHead: 'attribute vec3 aHang;',
    vertex: '{ float w = uTime * 1.7 + aHang.y; transformed.z += aHang.x * (0.016 * sin(w * 1.3) + 0.010 * sin(w * 2.7 + aHang.x * 4.0)); transformed.x += aHang.x * 0.006 * sin(w * 0.9); }',
    skin: `{ vec2 q = stuck.xy; float near_ = smoothstep(2.5, 0.6, distance(cameraPosition, vWorld)); vec2 yarn = sin(q * 1700.0) * smoothstep(0.9, 0.25, fwidth(q.x * 1700.0) + fwidth(q.y * 1700.0)); nw = normalize(nw + vTurned * vec3(yarn, 0.0) * 0.14 * near_);
      diffuseColor.rgb *= 0.62 + 0.62 * texture2D(tRock, q * 1.9 + stuck.z).a; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))) * vec3(1.05, 1.0, 0.88), 0.18 + 0.30 * smoothstep(0.45, 0.70, texture2D(tRock, q * 0.8 + 0.3).a)); roughnessFactor = 0.95; high = 0.5; }` });
  const mesh = new T.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; return mesh;
}

/** Papierlaternen: Bambusreifen, dazwischen spannt sich das Papier. Innen brennt ein Licht, deshalb ist die Mitte am hellsten und jeder Reifen wirft einen Strich */
const RIBS = 11, BELLY = 0.119;
function paperLantern() {
  const rows = [], high = BELLY * 0.92, n = RIBS * 8; for (let i = 0; i <= n; i++) { const a = 0.36 + (Math.PI - 0.72) * i / n, bulge = Math.abs(Math.sin(i / 8 * Math.PI)); rows.push(new T.Vector2(BELLY * Math.sin(a) * (0.985 + 0.030 * bulge), -high * Math.cos(a))); }
  const g = new T.LatheGeometry(rows, 72); g.setAttribute('aWear', new T.BufferAttribute(new Uint8Array(g.attributes.position.count * 4), 4, true)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g;
}
/** Das Gestell: Ringe oben und unten aus Holz, ein Drahtbügel, der Haken an der Leine, darin Fassung und Birne */
function lanternFrame() {
  const y = BELLY * 0.92 * Math.cos(0.36), r = BELLY * Math.sin(0.36), wire = '#3a3f3e', p = [], loop = (pts, w, color, n = 40) => p.push(tube(pts.map((q) => V(...q)), w, w, color, color, 8, n));
  for (const s of [-1, 1]) p.push(ring(r * 1.02, 0.0042, wood, [0, s * y, 0], [Math.PI / 2, 0, 0]), ring(r * 0.99, 0.0022, brass, [0, s * (y - 0.004), 0], [Math.PI / 2, 0, 0]));
  loop([[-r, y, 0], [-r * 0.98, y + 0.022, 0], [-r * 0.5, y + 0.044, 0], [-0.006, y + 0.052, 0], [0, y + 0.057, 0], [0.006, y + 0.052, 0], [r * 0.5, y + 0.044, 0], [r * 0.98, y + 0.022, 0], [r, y, 0]], 0.0016, wire);
  const top = 0.17; loop([[0.006, y + 0.050, 0], [0, y + 0.046, 0], [-0.007, y + 0.053, 0], [-0.002, y + 0.062, 0], [0, top - 0.020, 0], [0.012, top - 0.006, 0], [0.013, top + 0.010, 0], [0, top + 0.017, 0], [-0.012, top + 0.009, 0], [-0.011, top - 0.004, 0]], 0.0019, steel, 60);   // der Haken greift um die Leine
  for (const a of [0, 2.09, 4.19]) p.push(strut([0, y + 0.002, 0], [r * Math.cos(a), y, r * Math.sin(a)], 0.0014, wire, 6));
  loop([[0.010, top + 0.004, 0.004], [0.014, y + 0.075, 0.008], [0.004, y + 0.030, 0.004], [0, y - 0.004, 0]], 0.0024, dark); p.push(can(0.011, 0.013, 0.034, dark, [0, y - 0.020, 0], [0, 0, 0], 18));
  loop([[0, -y, 0], [0.002, -y - 0.03, 0.001], [-0.002, -y - 0.058, 0], [0, -y - 0.085, 0.002]], 0.0012, rope); for (let i = 0; i < 9; i++) { const a = i * 0.7; loop([[0, -y - 0.082, 0], [0.005 * Math.cos(a), -y - 0.092, 0.005 * Math.sin(a)], [0.0075 * Math.cos(a), -y - 0.135 - 0.006 * Math.sin(i * 3), 0.0075 * Math.sin(a)]], 0.0013, '#a03a2c', 10); }   // Quaste
  const g = weld(T.mergeGeometries(p.map((q) => (q.index ? q.toNonIndexed() : q)).map((q) => { q.deleteAttribute('uv'); return q; }))); g.setAttribute('aWear', new T.BufferAttribute(new Uint8Array(g.attributes.position.count * 4), 4, true)); return g;
}
const paperMaterial = () => seaMaterial(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, side: T.DoubleSide }), { relief: true, caustics: '0.4', skin: `{ float a_ = 0.36 + 2.4216 * ((acos(clamp(-vRaw.y / ${(BELLY * 0.92).toFixed(4)}, -1.0, 1.0)) - 0.36) / 2.4216), rib_ = abs(fract((a_ - 0.36) / 2.4216 * ${RIBS}.0 + 0.5) - 0.5), turn_ = atan(vRaw.z, vRaw.x), wide_ = fwidth(a_) * 2.0;
      float hoop = 1.0 - smoothstep(0.035, 0.075 + wide_, rib_), seam = 1.0 - smoothstep(0.012, 0.022, abs(fract(turn_ * 1.2732) - 0.5) * 0.8), fibre = texture2D(tRock, vec2(turn_ * 1.9, vRaw.y * 19.0) + vStick.xy).a * 0.6 + texture2D(tRock, vec2(turn_ * 0.7, vRaw.y * 47.0) + vStick.zy).a * 0.4, wet = smoothstep(0.50, 0.72, texture2D(tRock, vec2(turn_ * 0.45, vRaw.y * 2.6) + vStick.yz).a);
      vec3 eye_ = normalize(cameraPosition - vWorld); float facing_ = abs(dot(eye_, normalize(vTurned * vec3(vRaw.x, vRaw.y * 1.18, vRaw.z)))), into = mix(facing_, abs(dot(eye_, vWorldNormal)), 0.22), core = smoothstep(0.58, 1.02, into);
      vec3 tone_ = pow(max(diffuseColor.rgb, 0.002), vec3(1.15)), hot = mix(tone_, tone_ * 0.95 + vec3(0.30, 0.19, 0.08) * (0.4 + 0.6 * dot(tone_, vec3(0.33))), core * core);
      totalEmissiveRadiance += hot * (0.16 + 0.60 * into * into + 0.95 * core * core) * (0.55 + 0.75 * fibre) * (1.0 - 0.72 * hoop) * (1.0 - 0.30 * seam) * (1.0 - 0.42 * wet);
      diffuseColor.rgb = mix(diffuseColor.rgb * (0.40 + 0.35 * fibre), vec3(0.07, 0.05, 0.03), hoop * 0.8) * (1.0 - 0.35 * wet); roughnessFactor = 0.88; metalnessFactor = 0.0; high = 0.5; }` });

/** Gestreiftes Leinen für den Liegestuhl, die Farben stehen in der Form */
const linen = (weave) => seaMaterial(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0 }), { relief: true, thin: '0.25', skin: `{ vec2 q = vec2(vRaw.x, vRaw.z * 1.12), yarn = q * 1500.0; float seen = smoothstep(2.4, 0.5, fwidth(yarn.x) + fwidth(yarn.y)), slub = texture2D(tRock, vec2(q.x * 26.0, q.y * 1.1)).a * 0.6 + texture2D(tRock, vec2(q.x * 1.3, q.y * 26.0) + 0.37).a * 0.4, grime = texture2D(tRock, q * 1.7 + 0.2).a, spots = texture2D(tRock, q * 5.3 + 0.6).a;
      nw = normalize(nw + vTurned * vec3(cos(yarn.x), 0.0, cos(yarn.y)) * ${weave.toFixed(2)} * seen + vTurned * vec3(slub - 0.5, 0.0, 0.5 - slub) * 0.20); diffuseColor.rgb *= (0.70 + 0.55 * slub) * (1.0 - ${(weave * 0.8).toFixed(3)} * seen * (0.5 - 0.5 * cos(yarn.x) * cos(yarn.y)));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))) * vec3(1.05, 1.0, 0.85), 0.25 + 0.35 * grime); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.030, 0.042, 0.018), 0.65 * smoothstep(0.48, 0.70, spots * 0.55 + grime * 0.45)); roughnessFactor = 0.96; metalnessFactor = 0.0; high = 0.5; }` });

export class Finery {
  constructor(yard, steel, raw) { this.group = new T.Group(); this.steel = steel; this.raw = raw; yard.add(this.group); }

  /** things: was gerade im Hof steht */
  set(things) {
    for (const m of [...this.group.children]) { m.removeFromParent(); m.dispose?.(); }
    const bench = things.find((t) => t.sight === 'bench');
    for (const thing of things) {
      this.raw(thing);
      for (const [color, matrix] of thing.toys) { const [dome, glass] = toys.dome(); for (const [g, m] of [[toys.make(color), this.steel], [dome, glass]]) { const mesh = new T.Mesh(g, m); mesh.applyMatrix4(placed(thing).multiply(matrix)); if (g === dome) mesh.translateZ(0.21 * mesh.scale.z); else mesh.castShadow = mesh.receiveShadow = true; this.group.add(mesh); } }
    }
    for (const thing of things) for (const [x, y, z, r] of thing.lamps ?? []) { const mesh = new T.Mesh(made('lampcage'), this.steel); mesh.applyMatrix4(placed(thing).multiply(new T.Matrix4().makeRotationY(x * 7 + z).scale(V(r / 0.05, r / 0.05, r / 0.05)).setPosition(x, y, z))); mesh.castShadow = mesh.receiveShadow = true; this.group.add(mesh); }
    for (const thing of things) if (thing.sight === 'mussels') this.shells(placed(thing));
    for (const thing of things) for (const [name, at = [0, 0, 0], turn = 0, color] of MADE[thing.fine ?? thing.sight] ?? []) {
      const mesh = new T.Mesh(made(name.replace('_gem', ''), color), name.endsWith('_gem') ? this.quartz ??= gemstone() : name.endsWith('_cloth') ? this.linen ??= linen(0.28) : name.endsWith('_paper') ? this.sheet ??= linen(0) : this.steel); mesh.applyMatrix4(placed(thing).multiply(new T.Matrix4().makeRotationY(turn).setPosition(...at))); mesh.castShadow = mesh.receiveShadow = true; this.group.add(mesh);
    }
    for (const { paper } of things) if (paper) {
      this.paper ??= [paperLantern(), paperMaterial()]; const mesh = new T.InstancedMesh(...this.paper, paper.length), m = new T.Matrix4(), c = new T.Color(); mesh.frustumCulled = false; mesh.applyMatrix4(placed(things.find((t) => t.paper === paper))); this.group.add(mesh);
      paper.forEach(([x, y, z, color], i) => { mesh.setMatrixAt(i, m.makeRotationFromEuler(new T.Euler(0.05 * Math.sin(i * 2.1), i * 1.9, 0.07 * Math.sin(i * 3.7))).setPosition(x, y, z)); mesh.setColorAt(i, c.set(color)); });
      const frame = new T.InstancedMesh(this.frame ??= lanternFrame(), this.steel, paper.length); frame.instanceMatrix.copy(mesh.instanceMatrix); frame.frustumCulled = false; frame.castShadow = frame.receiveShadow = true; frame.applyMatrix4(mesh.matrix); this.group.add(frame);
    }
    if (bench) { this.roof ??= awning().map((g, i) => [g, i ? this.steel : canvas()]); for (const [g, m] of this.roof) { const roof = new T.Mesh(g, m); roof.applyMatrix4(placed(bench)); roof.castShadow = roof.receiveShadow = true; this.group.add(roof); } }
  }

  shells(root) {
    this.make ??= [[fineBowl(), shellMaterial()], [fineLid(), null], [new T.SphereGeometry(0.092, 40, 28), pearlMaterial()]]; this.make[1][1] = this.make[0][1];
    const [bowls, lids, pearls] = this.make.map(([g, m]) => { const mesh = new T.InstancedMesh(g, m, 10); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; this.group.add(mesh); return mesh; });
    const m = new T.Matrix4(), one = new T.Matrix4(), tint = new T.Color(); let n = 0, k = 0;
    for (let r = 0; r < 2; r++) for (let i = 0; i < 5; i++, n++) {   // dieselbe Reihe wie in mussels()
      const large = ((i * 3 + r) % 5) / 4, s = 0.33 + 0.15 * large, gape = 0.42 + 0.17 * ((i + r) % 3) + 0.05 * Math.sin(n * 2.4);
      m.copy(root).multiply(one.makeTranslation(-0.90 + i * 0.45, 0.372, r * 0.72 + 0.01)).multiply(one.makeRotationY(0.3 - i * 0.15 + 0.25 * Math.sin(n * 5.1))).multiply(one.makeScale(s, s, s)).multiply(one.makeTranslation(0, LOW, -DEEP / 2));
      shellTone(large, tint).lerp(new T.Color('#6f5f48'), 0.45).multiplyScalar(0.80); bowls.setMatrixAt(n, m); bowls.setColorAt(n, tint); lids.setColorAt(n, tint);
      if ((i + r) % 3) { pearls.setColorAt(k, tint.set('#fff')); pearls.setMatrixAt(k++, one.copy(m).multiply(new T.Matrix4().makeTranslation(PEARL[0], PEARL[1], PEARL[2]))); }
      lids.setMatrixAt(n, m.multiply(one.makeRotationX(-gape)));
    }
    pearls.count = k;
  }
}
