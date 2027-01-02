// Alle 3D-Modelle entstehen hier im Code, es gibt keine Modelldateien.
import * as T from '../vendor/three.js';
import { gear, TURN, turning } from './gear.js';
import { heroBlades, heroGear, heroHull, heroToy } from './hero.js';
import { LAMPS, PAINTS, STICKERS } from './look.js';
import { bulbs, CONE_FRAGMENT, CONE_VERTEX, LED_FRAGMENT, LED_VERTEX, MARK_FRAGMENT, GEAR, RAY_VERTEX, rich, seaMaterial, uniforms } from './shaders.js';

export function random(seed) {
  let a = seed * 2654435761 >>> 0;
  return () => {
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/** Färbt eine Geometrie ein, damit viele Teile zu einem Netz verschmelzen können. */
export function part(geometry, color, { at = [0, 0, 0], turn = [0, 0, 0], scale = [1, 1, 1] } = {}) {
  let g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(...at),
    new T.Quaternion().setFromEuler(new T.Euler(...turn)), new T.Vector3(...scale)));
  const c = new T.Color(color), n = g.attributes.position.count, data = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i += 3) { data[i] = c.r; data[i + 1] = c.g; data[i + 2] = c.b; }
  g.setAttribute('color', new T.BufferAttribute(data, 3));
  g.deleteAttribute('uv');
  return g;
}

/** Weiche Schattierung für eine Form aus einzelnen Dreiecken. computeVertexNormals() macht dort jede Fläche für sich platt.
    Nachbarn, die um mehr als `edge` Grad abknicken, behalten ihre Kante. */
export function soften(g, edge = 62) {
  const p = g.attributes.position.array, count = p.length / 3, faces = new Float32Array(p.length), size = new Float32Array(count), out = new Float32Array(p.length), at = new Map(), limit = Math.cos(edge * Math.PI / 180);
  for (let i = 0; i < p.length; i += 9) {
    const ux = p[i + 3] - p[i], uy = p[i + 4] - p[i + 1], uz = p[i + 5] - p[i + 2], vx = p[i + 6] - p[i], vy = p[i + 7] - p[i + 1], vz = p[i + 8] - p[i + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, long = Math.hypot(x, y, z), k = long || 1;
    for (let j = 0; j < 3; j++) { faces[i + j * 3] = x / k; faces[i + j * 3 + 1] = y / k; faces[i + j * 3 + 2] = z / k; size[i / 3 + j] = long; }
  }
  const key = (i) => `${Math.round(p[i * 3] * 5e4)},${Math.round(p[i * 3 + 1] * 5e4)},${Math.round(p[i * 3 + 2] * 5e4)}`, keys = Array.from({ length: count }, (_, i) => key(i));
  keys.forEach((k, i) => { const all = at.get(k); if (all) all.push(i); else at.set(k, [i]); });
  for (let i = 0; i < count; i++) {
    const a = i * 3; let x = 0, y = 0, z = 0;
    for (const n of at.get(keys[i])) { const b = n * 3; if (faces[a] * faces[b] + faces[a + 1] * faces[b + 1] + faces[a + 2] * faces[b + 2] >= limit) { x += faces[b] * size[n]; y += faces[b + 1] * size[n]; z += faces[b + 2] * size[n]; } }
    const long = Math.hypot(x, y, z); out.set(long ? [x / long, y / long, z / long] : faces.subarray(a, a + 3), a);
  }
  g.setAttribute('normal', new T.BufferAttribute(out, 3));
  return g;
}

/** Fasst gleiche Ecken zusammen: Die Grafikkarte muss jede dann nur einmal berechnen. */
export function weld(g) {
  if (g.index || g.attributes.aState) return g;
  g.deleteAttribute('uv');
  const names = Object.keys(g.attributes), arrays = names.map((n) => g.attributes[n].array), count = g.attributes.position.count, wide = names.length * 3, index = [], keep = [];
  const size = 2 ** Math.ceil(Math.log2(count * 2 + 2)), table = new Int32Array(size).fill(-1), rounded = new Int32Array(count * wide);   // eigene Tabelle statt Map mit Texten: viel schneller, und das zählt beim Start
  arrays.forEach((a, j) => { for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) rounded[i * wide + j * 3 + k] = Math.round(a[i * 3 + k] * 2000); });
  for (let i = 0; i < count; i++) {
    const from = i * wide;
    let hash = 7;
    for (let k = 0; k < wide; k++) hash = Math.imul(hash ^ rounded[from + k], 0x01000193) ^ (hash >>> 15);
    let slot = (hash >>> 0) & (size - 1);
    for (; table[slot] >= 0; slot = (slot + 1) & (size - 1)) {
      const other = keep[table[slot]] * wide;
      let k = 0;
      while (k < wide && rounded[from + k] === rounded[other + k]) k++;
      if (k === wide) break;
    }
    if (table[slot] < 0) { table[slot] = keep.length; keep.push(i); }
    index.push(table[slot]);
  }
  const out = new T.BufferGeometry();
  names.forEach((n, j) => {
    const data = new Float32Array(keep.length * 3);
    keep.forEach((i, k) => data.set(arrays[j].subarray(i * 3, i * 3 + 3), k * 3));
    out.setAttribute(n, new T.BufferAttribute(data, 3));
  });
  out.setIndex(index);
  return out;
}

export const cylinder = (top, bottom, height, sides = 20) => new T.CylinderGeometry(top, bottom, height, sides);

export function lump(seed, detail = 2, roughness = 0.22) {
  const g = new T.IcosahedronGeometry(1, detail), p = g.attributes.position, v = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = Math.sin(v.x * 3.1 + seed) * Math.sin(v.y * 3.7 + seed * 2) * Math.sin(v.z * 3.3 + seed * 3)
      + 0.4 * Math.sin(v.x * 7 + seed * 5) * Math.sin(v.y * 8 - seed) * Math.sin(v.z * 7.5);
    v.multiplyScalar(1 + n * roughness);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

export function noduleGeometry() {
  const g = lump(1.7, 5, 0.16), p = g.attributes.position, v = new T.Vector3();
  g.deleteAttribute('uv');
  for (let i = 0; i < p.count; i++) {   // knubbelige Oberfläche
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(1 + 0.05 * Math.sin(v.x * 11) * Math.sin(v.y * 12 + 1) * Math.sin(v.z * 11 + 2));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.deleteAttribute('normal');
  g.setAttribute('normal', new T.BufferAttribute(new Float32Array(p.count * 3), 3));
  const w = weld(g);
  w.computeVertexNormals();
  return w;
}

/** Stange von a nach b, r0 unten bei a, r1 oben bei b */
export function strut(a, b, r0, color, sides = 6, r1 = r0) {
  const from = new T.Vector3(...a), way = new T.Vector3(...b).sub(from), g = cylinder(r1, r0, way.length(), sides);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), way.clone().normalize()));
  return part(g, color, { at: from.addScaledVector(way, 0.5).toArray() });
}
const lathe = (rows, sides) => new T.LatheGeometry(rows.map(([r, y]) => new T.Vector2(r, y)), sides);

/** Kleiner runder Brocken */
function pebble(seed) {
  const g = lump(seed + 21, 1, 0.42);
  for (const name of Object.keys(g.attributes)) if (name !== 'position') g.deleteAttribute(name);
  const w = weld(g.index ? g.toNonIndexed() : g);
  w.computeVertexNormals();
  return w;
}
/** Bohrer: vier Beine auf Füßen, Motor mit Haube, dazwischen der glühende Kern. Nicht höher als 0,62, darüber schwebt die Drohne. */
export function drillBody() {
  const steel = '#a9bdc8', dark = '#43545f', orange = '#f39a34', flat = [Math.PI / 2, 0, 0], parts = [];
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * Math.PI / 2, x = Math.cos(a), z = Math.sin(a), at = (r, y) => [x * r, y, z * r];
    // Fuß: Gummiteller mit Rand, darin sitzt das Kugelgelenk. Das Bein steckt in einer Manschette, deshalb gibt es keine offene Kante
    parts.push(part(lathe([[0.070, 0], [0.071, 0.012], [0.062, 0.020], [0.046, 0.024], [0.040, 0.040], [0, 0.044]], 16), dark, { at: at(0.315, 0) }), part(new T.SphereGeometry(0.030, 14, 9), steel, { at: at(0.315, 0.052) }),
      strut(at(0.309, 0.062), at(0.297, 0.086), 0.030, dark, 12, 0.025), strut(at(0.302, 0.076), at(0.235, 0.20), 0.0215, orange, 12), strut(at(0.243, 0.186), at(0.229, 0.214), 0.0275, dark, 12), strut(at(0.236, 0.20), at(0.141, 0.373), 0.0140, steel, 9), strut(at(0.172, 0.317), at(0.156, 0.347), 0.021, dark, 9));
  }
  parts.push(part(new T.TorusGeometry(0.232, 0.010, 5, 22), steel, { at: [0, 0.205, 0], turn: flat }),
    part(lathe([[0.098, 0.338], [0.150, 0.340], [0.166, 0.352], [0.166, 0.378], [0.150, 0.392], [0.098, 0.392]], 20), orange),
    part(lathe([[0.098, 0.482], [0.146, 0.484], [0.156, 0.498], [0.156, 0.512], [0.147, 0.520], [0.140, 0.560], [0.112, 0.592], [0.060, 0.604], [0, 0.606]], 20), orange),
    part(new T.TorusGeometry(0.152, 0.009, 5, 20), dark, { at: [0, 0.516, 0], turn: flat }), part(lathe([[0.040, 0.600], [0.040, 0.615], [0.030, 0.620], [0, 0.620]], 6), steel));
  for (let i = 0; i < 8; i++) {   // Gitter um den Kern
    const a = i * Math.PI / 4 + Math.PI / 8, x = Math.cos(a), z = Math.sin(a);
    parts.push(strut([x * 0.126, 0.385, z * 0.126], [x * 0.126, 0.49, z * 0.126], 0.0085, dark, 4));
  }
  for (const s of [-1, 1]) {   // Schläuche vom Motor zum Kragen
    const curve = new T.CatmullRomCurve3([[0.130, 0.55], [0.215, 0.545], [0.222, 0.45], [0.160, 0.366]].map(([r, y]) => new T.Vector3(r * s, y, 0)));
    parts.push(part(new T.TubeGeometry(curve, 9, 0.012, 5), dark));
  }
  // Bohrloch mit Aushub
  parts.push(part(new T.CircleGeometry(0.135, 20), '#0c1013', { at: [0, 0.004, 0], turn: [-Math.PI / 2, 0, 0] }));
  for (let i = 0; i < 8; i++) {
    const a = i * 0.7854 + 0.2 * Math.sin(i * 7), r = 0.145 + 0.03 * Math.sin(i * 5), s = 0.020 + 0.012 * Math.abs(Math.sin(i * 3));
    parts.push(part(pebble(i % 3), i % 3 ? '#6a5a48' : '#c9743a', { at: [Math.cos(a) * r, s * 0.45, Math.sin(a) * r], turn: [i, i * 2, 0], scale: [s * 1.2, s * 0.85, s] }));
  }
  return T.mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
}

/** Bohrschnecke: ein Blech, das sich um die Welle windet */
export function drillBit() {
  const steel = '#8b9ea9', turns = 3.25, steps = 64, position = [[], [], []], parts = [part(cylinder(0.026, 0.022, 0.40, 10), '#5f717c', { at: [0, 0.18, 0] }), part(lathe([[0, -0.075], [0.022, -0.035], [0.040, -0.004], [0.022, 0.012]], 10), '#aebcc4')];
  const ring = (i) => {   // Querschnitt: innen oben, außen oben, außen unten, innen unten
    const t = i / steps, a = -t * turns * Math.PI * 2, y = 0.005 + t * 0.325, r = 0.052 + 0.046 * Math.min(1, t * 1.6), c = Math.cos(a), s = Math.sin(a);
    return [[0.018, 0.010], [r, 0.004], [r, -0.006], [0.018, -0.006]].map(([q, h]) => [c * q, y + h, s * q]);
  };
  for (let i = 0; i < steps; i++) {
    const a = ring(i), b = ring(i + 1);
    for (let k = 0; k < 3; k++) position[k].push(...a[k], ...b[k], ...a[k + 1], ...b[k], ...b[k + 1], ...a[k + 1]);
  }
  for (const side of position) {   // jede Fläche für sich geglättet: Die Schnecke ist rund, ihre Kante bleibt scharf
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(side, 3));
    const round = weld(g);
    round.computeVertexNormals();
    parts.push(part(round, steel));
  }
  return T.mergeGeometries(parts);
}

export function drillCore() { return cylinder(0.106, 0.106, 0.096, 24).translate(0, 0.437, 0); }

export function crystalGeometry() {
  const parts = [], spike = (r, h, at, turn) => {
    parts.push(part(cylinder(r * 0.86, r * 0.66, h, 6), '#ffffff', { at: [0, h / 2, 0] })
      .applyMatrix4(pose(at, turn)));
    parts.push(part(new T.ConeGeometry(r * 0.86, r * 1.7, 6), '#ffffff', { at: [0, h + r * 0.85, 0] })
      .applyMatrix4(pose(at, turn)));
  };
  const pose = (at, turn) => new T.Matrix4().compose(new T.Vector3(...at),
    new T.Quaternion().setFromEuler(new T.Euler(...turn)), new T.Vector3(1, 1, 1));
  spike(0.125, 0.44, [0, -0.02, 0], [0.05, 0.3, -0.04]);
  spike(0.085, 0.27, [0.1, -0.02, 0.06], [0.28, 0.1, -0.5]);
  spike(0.078, 0.24, [-0.1, -0.02, 0.07], [0.32, 0.8, 0.48]);
  spike(0.07, 0.2, [-0.05, -0.02, -0.12], [-0.55, 0.4, 0.18]);
  spike(0.055, 0.14, [0.1, -0.02, -0.1], [-0.45, 0.2, -0.45]);
  const g = T.mergeGeometries(parts);
  g.computeVertexNormals();
  return g;
}

/** Eckpfosten des Spielfelds mit Lampenkorb */
export function cornerPost() {
  const dark = '#22323c', steel = '#7f95a1', orange = '#e98a2b', parts = [
    part(cylinder(0.13, 0.17, 0.5, 8), dark, { at: [0, 0.2, 0] }), part(cylinder(0.14, 0.14, 0.05, 8), orange, { at: [0, 0.47, 0] }),
    part(cylinder(0.05, 0.06, 0.3, 14), steel, { at: [0, 0.64, 0] }), part(cylinder(0.085, 0.07, 0.04, 18), dark, { at: [0, 0.8, 0] }),
    part(cylinder(0.05, 0.085, 0.04, 18), dark, { at: [0, 0.98, 0] })];
  for (let i = 0; i < 4; i++) parts.push(part(cylinder(0.008, 0.008, 0.17, 5), steel,
    { at: [Math.cos(i * 1.5708) * 0.073, 0.89, Math.sin(i * 1.5708) * 0.073] }));
  return T.mergeGeometries(parts);
}

export function beaconBody() {
  const white = '#a9b4b6', red = '#c8432f', dark = '#1d2d39', steel = '#6f8898', brass = '#b98a3a', flat = [Math.PI / 2, 0, 0], parts = [
    // Gummiring mit Rillen, darüber der Schwimmkörper mit Kante, Nähten und Deckel
    part(lathe([[0.205, 0], [0.250, 0.004], [0.258, 0.022], [0.246, 0.032], [0.258, 0.042], [0.250, 0.062], [0.212, 0.070]], 32), dark),
    part(lathe([[0.206, 0.068], [0.203, 0.084], [0.183, 0.156], [0.174, 0.160]], 32), red), part(new T.TorusGeometry(0.1815, 0.006, 5, 32), dark, { at: [0, 0.160, 0], turn: flat }),
    part(lathe([[0.177, 0.163], [0.166, 0.214], [0.158, 0.224], [0.120, 0.228], [0.112, 0.222], [0.060, 0.222], [0.052, 0.236], [0, 0.238]], 32), white), part(new T.TorusGeometry(0.114, 0.006, 5, 28), dark, { at: [0, 0.226, 0], turn: flat }),
    part(cylinder(0.014, 0.020, 0.40, 12), steel, { at: [0, 0.42, 0] }), part(new T.TorusGeometry(0.083, 0.0085, 7, 28), steel, { at: [0, 0.36, 0], turn: flat }), part(new T.TorusGeometry(0.052, 0.0065, 6, 22), steel, { at: [0, 0.49, 0], turn: flat }),
    part(new T.RoundedBoxGeometry(0.075, 0.052, 0.050, 1, 0.008), dark, { at: [0.040, 0.262, 0.040], turn: [0, -0.8, 0] })];
  for (let i = 0; i < 3; i++) {   // Mastbeine mit Schellen
    const a = i * Math.PI * 2 / 3, c = Math.cos(a), z = Math.sin(a);
    parts.push(strut([c * 0.128, 0.222, z * 0.128], [c * 0.012, 0.590, z * 0.012], 0.0105, steel, 9), part(cylinder(0.021, 0.024, 0.016, 12), dark, { at: [c * 0.127, 0.232, z * 0.127] }));
  }
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; parts.push(part(cylinder(0.0065, 0.0065, 0.008, 6), brass, { at: [Math.cos(a) * 0.138, 0.230, Math.sin(a) * 0.138] })); }   // Schrauben im Deckel
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.5; parts.push(part(new T.TorusGeometry(0.030, 0.0065, 5, 12, Math.PI), steel, { at: [Math.cos(a) * 0.193, 0.108, Math.sin(a) * 0.193], turn: [0, Math.PI / 2 - a, 0], scale: [1, 0.8, 1.1] })); }   // Griffe
  // Kabel vom Kasten zur Lampe hinauf, ein gelbes Schild auf der roten Wand
  parts.push(part(new T.TubeGeometry(new T.CatmullRomCurve3([[0.05, 0.28, 0.05], [0.034, 0.34, 0.036], [0.022, 0.42, 0.014], [0.016, 0.59, 0.004]].map((q) => new T.Vector3(...q))), 10, 0.0055, 5), dark), part(new T.CylinderGeometry(0.1935, 0.2055, 0.046, 8, 1, true, -0.24, 0.48), '#c79a2c', { at: [0, 0.113, 0] }));
  for (const k of [-1, 0, 1]) parts.push(part(new T.CylinderGeometry(0.1950, 0.2060, 0.032, 2, 1, true, k * 0.13 - 0.025, 0.05), dark, { at: [0, 0.113, 0] }));
  return T.mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
}

// ---------------------------------------------------------------- Drohne
// Die erste Drohne trägt die gewählte Farbe, die anderen der Reihe nach die übrigen
const HULLS = ['yellow', 'orange', 'blue', 'violet', 'green', 'pink', 'white', 'teal', 'red', 'lime', 'indigo', 'copper'];
let shared, chosen = 'yellow';
export function hullColor(id) {
  const rest = HULLS.filter((key) => key !== chosen);
  const key = id === 0 ? chosen : rest[(id - 1) % rest.length], color = new T.Color(PAINTS[key][0]);
  if (!rich.on || key === 'yellow') return color;
  const grey = color.r * 0.3 + color.g * 0.59 + color.b * 0.11, tone = Math.min(1, 0.46 / Math.max(color.b, 0.6 * color.g, 0.4 * color.r));   // Auf „Tiefsee“ Schiffslack statt Leuchtfarbe: matter und dunkler, vor allem Blau und Weiß, denn das Licht hier unten ist selbst blau
  return color.lerp(new T.Color(grey, grey, grey), 0.18).multiplyScalar(tone);
}

/** Aufkleber: flache Vielecke, die sich an beide Seiten des Rumpfs schmiegen. */
function stickerParts(key, tone = 1) {
  const [color, , , shapes] = STICKERS[key] ?? STICKERS.none, size = 0.062, middle = [-0.065, 0.72], corners = [];
  const place = ([x, y], s) => { const a = middle[1] + y * size / 0.17; return [s * Math.cos(a) * 0.1745, Math.sin(a) * 0.1745, middle[0] + s * -x * size]; };
  for (const shape of shapes) {
    const center = [0, 1].map((k) => shape.reduce((sum, p) => sum + p[k], 0) / shape.length);
    for (const s of [-1, 1]) for (let i = 0; i < shape.length; i++) {
      const pair = [shape[i], shape[(i + 1) % shape.length]];
      const turn = (pair[0][0] - center[0]) * (pair[1][1] - center[1]) - (pair[0][1] - center[1]) * (pair[1][0] - center[0]);
      if (turn < 0) pair.reverse();
      corners.push(...place(center, s), ...place(pair[0], s), ...place(pair[1], s));
    }
  }
  if (!corners.length) return [];
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(corners), 3));
  g.setAttribute('normal', new T.BufferAttribute(new Float32Array(corners.map((v, i) => (i % 3 === 2 ? 0 : v / 0.1745))), 3));   // glatt wie der Rumpf
  return [part(g, new T.Color(color).multiplyScalar(tone))];
}

/** Aussehen aller Drohnen. look: siehe look.js, levels: gekaufte Stufen. Gibt true zurück, wenn sich die Form geändert hat. */
export function dress(look, levels) {
  const p = droneParts(), lamp = LAMPS[look.lamp][3], key = JSON.stringify([look.sticker, levels]);
  chosen = look.paint;
  p.lampMaterial.color.setRGB(...lamp.glow).multiplyScalar(0.45);
  const most = Math.max(...lamp.glow); p.beamMaterial.uniforms.uTone.value.set(...lamp.glow.map((v) => 1.45 * v / most));
  p.coneMaterial.uniforms.uTint.value.setRGB(...lamp.beam);
  if (p.dressed === key) return false;
  const parts = [...gear(levels), ...stickerParts(look.sticker).map((g) => turning(g))], old = p.details;
  p.details = parts.length ? T.mergeGeometries([p.bare, weld(T.mergeGeometries(parts))]) : p.bare;
  p.details.userData.better = () => { const more = [...gear(levels, 3), ...stickerParts(look.sticker, 0.40).map((g) => turning(g))]; return heroGear([...(more.length ? [weld(T.mergeGeometries(more))] : []), ].filter((g) => g.attributes.position?.count)); };   // ganz am Anfang hat sie noch gar nichts
  if (old !== p.bare) old.dispose();
  p.dressed = key;
  return true;
}
export const droneDetails = () => droneParts().details;

/** Eine Drohne als ein einziges Netz, für die Reihe neben der Meridian */
/** Gewölbte Streuscheibe eines Scheinwerfers, schaut nach +z */
export const lens = (r, color, at, turn = [0, 0, 0]) => part(new T.SphereGeometry(r, 30, 9, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.22), color, { at, turn });
/** Auf „Tiefsee“ steht dort die echte Drohne (hero.js). Beim Bauen bleibt dann nur ihr Platz: Nullpunkt und drei Achsen */
export const toys = { mark: false, dome: () => [droneParts().dome, droneParts().domeMaterial], make: (color) => heroToy(color, []) };
export function toyDrone(color) {
  if (toys.mark) { const g = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1], 3)); g.setAttribute('normal', g.attributes.position.clone()); g.userData.toy = color; return g; }
  const p = droneParts(), hull = p.hull.toNonIndexed(), tint = new T.Color(color), c = hull.attributes.color;
  for (let i = 0; i < c.count; i++) c.setXYZ(i, tint.r, tint.g, tint.b);
  const bare = p.bare.toNonIndexed(); bare.deleteAttribute('aTurn');
  return T.mergeGeometries([hull, bare, part(p.dome.clone(), '#123a4a', { at: [0, 0, 0.21] })]);
}

// Arbeitslampe vorn: Plätze der sieben LEDs, wie Bienenwaben
const LEDS = [[0, 0], ...Array.from({ length: 6 }, (_, i) => { const a = i / 6 * Math.PI * 2 + Math.PI / 6; return [Math.cos(a) * 0.0365, Math.sin(a) * 0.0365]; })], CUP = 0.0163, FACE = 0.262;
/** Die sieben Reflektoren mit ihren Chips. Wie sie leuchten, steht in LED_FRAGMENT in shaders.js */
function cluster() {
  const all = LEDS.map(([x, y], i) => {
    const cup = new T.LatheGeometry(Array.from({ length: 8 }, (_, k) => new T.Vector2(0.0042 + (CUP - 0.0042) * k / 7, -0.0165 + 0.0165 * (k / 7) ** 1.7)), 26), chip = new T.SphereGeometry(0.0050, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, -0.0172, 0);
    const parts = [cup, chip].map((g) => g.toNonIndexed()), n = parts.map((g) => g.attributes.position.count), g = T.mergeGeometries(parts.map((q) => { q.deleteAttribute('uv'); return q; })), p = g.attributes.position, led = new Float32Array(p.count * 2);
    for (let q = 0; q < p.count; q++) led.set([i, q < n[0] ? 0.03 + 0.97 * (Math.hypot(p.getX(q), p.getZ(q)) - 0.0042) / (CUP - 0.0042) : 0], q * 2);
    g.setAttribute('aLed', new T.BufferAttribute(led, 2));
    return g.rotateX(Math.PI / 2).translate(x, y, FACE);
  });
  return T.mergeGeometries(all);
}
/** Auf „Tiefsee“: die Leiste mit zwei Reihen Reflektoren (Plätze wie inner() in richpack/drone.py) und der Reflektor der Scheinwerfer */
const lit = (cup, chip, nth, inner, outer) => { const parts = [cup, chip].map((g) => { const q = g.toNonIndexed(); q.deleteAttribute('uv'); return q; }), n = parts[0].attributes.position.count, g = T.mergeGeometries(parts), p = g.attributes.position, led = new Float32Array(p.count * 2); for (let q = 0; q < p.count; q++) led.set([nth, q < n ? 0.03 + 0.97 * (Math.hypot(p.getX(q), p.getZ(q)) - inner) / (outer - inner) : 0], q * 2); return g.setAttribute('aLed', new T.BufferAttribute(led, 2)).rotateX(Math.PI / 2); };
const bowl = (rows) => new T.LatheGeometry(rows.map(([r, y]) => new T.Vector2(r, y)), 48);
const bar = () => T.mergeGeometries(Array.from({ length: 10 }, (_, i) => lit(bowl([[0.0028, -0.0072], [0.0042, -0.0070], [0.0062, -0.0056], [0.0080, -0.0034], [0.0098, 0]]), new T.SphereGeometry(0.0034, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, -0.0070, 0), i * 0.66, 0.0028, 0.0098).translate((i % 5 - 2) * 0.0236, 0.026 + (Math.floor(i / 5) - 0.5) * 0.0236, 0.2624)));
const beam = () => lit(bowl([[0.0065, -0.0330], [0.0110, -0.0318], [0.0180, -0.0270], [0.0250, -0.0190], [0.0310, -0.0090], [0.0345, 0.0010], [0.0358, 0.0035]]), new T.CapsuleGeometry(0.0062, 0.010, 8, 20).translate(0, -0.0230, 0), 0, 0.0065, 0.0358);
/** Gehäuse dazu: Topf mit Kühlrippen, gelochte Blende, Rand mit Schrauben */
function housing(dark, steel) {
  const flat = [Math.PI / 2, 0, 0], brass = '#b98a3a', plate = new T.Shape().absarc(0, 0, 0.0640, 0, Math.PI * 2), p = [];
  for (const [x, y] of LEDS) plate.holes.push(new T.Path().absarc(x, y, CUP - 0.0003, 0, Math.PI * 2, true));
  p.push(part(new T.ExtrudeGeometry(plate, { depth: 0.0035, bevelEnabled: false, curveSegments: 26 }), '#39454c', { at: [0, 0, FACE - 0.0025] }), part(new T.CylinderGeometry(0.0650, 0.0560, 0.075, 32, 1, true), dark, { at: [0, 0, FACE - 0.0375], turn: flat }), part(new T.CircleGeometry(0.0565, 28), dark, { at: [0, 0, FACE - 0.072], turn: [0, Math.PI, 0] }));
  for (let i = 0; i < 4; i++) p.push(part(new T.TorusGeometry(0.0625 - i * 0.0014, 0.0032, 6, 32), steel, { at: [0, 0, FACE - 0.016 - i * 0.0125] }));
  p.push(part(new T.TorusGeometry(0.0655, 0.0058, 10, 40), steel, { at: [0, 0, FACE + 0.001] }));
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; p.push(part(cylinder(0.0042, 0.0042, 0.006, 6), brass, { at: [Math.cos(a) * 0.0552, Math.sin(a) * 0.0552, FACE + 0.003], turn: flat })); }
  return p;
}

function droneParts() {
  if (shared) return shared;
  const dark = '#1a2732', steel = '#8ea4b1', white = '#8796a0';   // Reinweiß würde unter der hellen Wasseroberfläche ausbrennen
  // Vorne ist +Z
  const profile = [[0, -0.36], [0.07, -0.35], [0.115, -0.28], [0.155, -0.14], [0.17, 0.02], [0.16, 0.15],
    [0.135, 0.22]].map(([r, y]) => new T.Vector2(r, y));
  const hull = [
    part(new T.LatheGeometry(profile, 36), '#ffffff', { turn: [Math.PI / 2, 0, 0] }),
    part(new T.CapsuleGeometry(0.055, 0.16, 6, 16), '#ffffff', { at: [0, 0.165, -0.04], turn: [Math.PI / 2, 0, 0] }),
    part(new T.RoundedBoxGeometry(0.025, 0.15, 0.1, 2, 0.01), '#ffffff', { at: [0, 0.13, -0.3], turn: [0.35, 0, 0] }),
  ];
  const details = [
    part(new T.TorusGeometry(0.142, 0.02, 10, 36), dark, { at: [0, 0, 0.215] }),
    part(new T.TorusGeometry(0.164, 0.008, 6, 36), dark, { at: [0, 0, 0.1] }),
    part(new T.TorusGeometry(0.162, 0.008, 6, 36), dark, { at: [0, 0, -0.1] }),
    part(new T.TorusGeometry(0.115, 0.016, 8, 32), dark, { at: [0, 0, -0.4] }),
    part(cylinder(0.02, 0.02, 0.12, 8), steel, { at: [0, 0, -0.39], turn: [Math.PI / 2, 0, 0] }),
    part(cylinder(0.007, 0.007, 0.13, 6), steel, { at: [0.02, 0.27, -0.08] }),
  ];
  // Sensorkopf, Kabelkanal, Griffbügel
  details.push(part(new T.SphereGeometry(0.03, 14, 10), dark, { at: [0.02, 0.34, -0.08] }),
    part(new T.TorusGeometry(0.06, 0.008, 6, 20, Math.PI), steel, { at: [0, 0.2, 0.07], turn: [0, Math.PI / 2, 0] }),
    part(new T.RoundedBoxGeometry(0.09, 0.05, 0.2, 2, 0.012), dark, { at: [0, -0.165, -0.04] }),
    part(new T.TorusGeometry(0.135, 0.009, 6, 36), steel, { at: [0, 0, -0.27] }),
    part(new T.TorusGeometry(0.125, 0.012, 8, 32), steel, { at: [0, 0, -0.44] }));
  for (let i = 0; i < 10; i++) details.push(part(cylinder(0.007, 0.007, 0.012, 6), steel,
    { at: [Math.cos(i * 0.6283) * 0.148, Math.sin(i * 0.6283) * 0.148, 0.236], turn: [Math.PI / 2, 0, 0] }));
  for (const s of [-1, 1]) {
    // Greifarm: Schulter, Ellenbogen, Handgelenk, Klaue. Die Stangen reichen genau von Gelenk zu Gelenk.
    const shoulder = [s * 0.085, -0.14, 0.15], elbow = [s * 0.128, -0.212, 0.265], wrist = [s * 0.092, -0.236, 0.375];
    details.push(part(new T.SphereGeometry(0.026, 12, 8), steel, { at: shoulder }), strut(shoulder, elbow, 0.014, white, 10),
      part(new T.SphereGeometry(0.021, 12, 8), dark, { at: elbow }), strut(elbow, wrist, 0.011, white, 10),
      part(new T.SphereGeometry(0.016, 12, 8), dark, { at: wrist }));
    for (const f of [-1, 1]) details.push(part(new T.BoxGeometry(0.009, 0.018, 0.045), steel, { at: [wrist[0] + f * 0.013, wrist[1] - 0.003, 0.4], turn: [0.1, f * 0.6, 0] }),
      part(new T.BoxGeometry(0.008, 0.016, 0.034), steel, { at: [wrist[0] + f * 0.018, wrist[1] - 0.006, 0.431], turn: [0.1, f * -0.55, 0] }));
    hull.push(part(new T.RoundedBoxGeometry(0.16, 0.022, 0.11, 2, 0.01), '#ffffff',
      { at: [s * 0.2, 0, -0.17], turn: [0, s * 0.3, s * -0.1] }));
    details.push(
      part(new T.CapsuleGeometry(0.034, 0.28, 6, 14), dark, { at: [s * 0.13, -0.16, -0.02], turn: [Math.PI / 2, 0, 0] }),
      part(cylinder(0.01, 0.01, 0.09, 6), steel, { at: [s * 0.115, -0.11, 0.08] }),
      part(cylinder(0.01, 0.01, 0.09, 6), steel, { at: [s * 0.115, -0.11, -0.1] }),
      part(cylinder(0.04, 0.03, 0.05, 16), steel, { at: [s * 0.125, 0.1, 0.205], turn: [Math.PI / 2, 0, 0] }),
      strut([s * 0.036, -0.166, 0.045], [s * 0.083, -0.142, 0.140], 0.0085, steel, 10), part(new T.SphereGeometry(0.0125, 10, 7), dark, { at: [s * 0.036, -0.166, 0.047] }));   // Strebe vom Bauchkasten zur Schulter
  }
  // Arbeitslampe hinter dem Glas, von drei Streben gehalten
  details.push(...housing(dark, steel));
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + Math.PI / 2, c = Math.cos(a), n = Math.sin(a); details.push(strut([c * 0.074, n * 0.074, 0.236], [c * 0.134, n * 0.134, 0.216], 0.007, steel, 8), part(new T.SphereGeometry(0.011, 10, 7), '#b98a3a', { at: [c * 0.076, n * 0.076, 0.238] })); }
  const blades = [];
  for (let i = 0; i < 4; i++) {
    blades.push(part(new T.BoxGeometry(0.035, 0.1, 0.008), steel, { at: [0, 0.05, 0], turn: [0, 0.6, 0] })
      .applyMatrix4(new T.Matrix4().makeRotationZ(i * Math.PI / 2)));
  }
  const cone = new T.ConeGeometry(0.34, 1.25, 28, 1, true);
  cone.translate(0, -0.625, 0).rotateX(-Math.PI / 2);
  shared = {
    hull: weld(T.mergeGeometries(hull)), bare: weld(turning(T.mergeGeometries(details))), blades: weld(turning(T.mergeGeometries(blades))),
    dome: new T.SphereGeometry(0.133, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2),
    mark: new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), inside: cluster(), lamp: new T.SphereGeometry(0.032, 14, 10), cone,
    detailMaterial: seaMaterial(new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.65, roughness: 0.36 }), { caustics: '0.4', silt: '0.10', skin: GEAR(2.4, 0.7), vertexHead: `${TURN.vertexHead} varying vec3 vPart;`, vertex: `vPart = position; ${TURN.vertex}`, fragmentHead: 'varying vec3 vPart;', fragment: /* glsl */`{
      float hot = max(vColor.r, max(vColor.g, vColor.b)); vec4 grit = texture2D(tRock, vPart.zx * 2.6 + vPart.y * vec2(1.3, 0.9));
      if (hot > 1.02) {   // leuchtende Teile. Ein Aufkleber in voller Farbe (genau 1,0) ist keins
        #ifdef RICH   // Glas und Kristall: innen Schlieren und Risse, jede Fläche fängt anderes Licht, am Fuß und an den Kanten trüb
          float face_ = clamp(dot(nw, normalize(cameraPosition - vWorld)), 0.0, 1.0), vein_ = texture2D(tRock, vPart.xy * 9.0 + vPart.z * 7.0).a, milk_ = texture2D(tRock, vPart.zy * 23.0 + vPart.x * 17.0).a, crack_ = smoothstep(0.030, 0.0, abs(texture2D(tRock, vPart.zy * 14.0 + vPart.x * 5.0).a - 0.5)); vec3 pure_ = vColor.rgb / hot;
          totalEmissiveRadiance += vColor.rgb * (0.05 + 0.30 * pow(face_, 1.6) * smoothstep(0.30, 0.70, vein_) + 0.10 * milk_) + (pure_ * 0.5 + 0.10) * crack_ * 0.55 + waterColor(reflect(-normalize(cameraPosition - vWorld), nw)) * (0.10 + 0.9 * pow(1.0 - face_, 3.0)) * uDim;
          diffuseColor.rgb = pure_ * (0.25 + 0.5 * milk_) * (1.0 - 0.5 * vWear.x); metalnessFactor = 0.0; roughnessFactor = 0.16 + 0.25 * milk_;
        #else
          totalEmissiveRadiance += vColor.rgb * 0.42; diffuseColor.rgb /= hot; metalnessFactor = 0.0; roughnessFactor = 0.25;
        #endif
      }
      else { diffuseColor.rgb *= 0.82 + 0.36 * grit.b; roughnessFactor = clamp(roughnessFactor + 0.30 * (grit.a - 0.45), 0.2, 0.8); } }` }),
    domeMaterial: new T.MeshPhysicalMaterial({ color: '#0d4a63', metalness: 0.1, roughness: 0.04, clearcoat: 1,
      transparent: true, opacity: 0.62, envMapIntensity: 3 }),
    insideMaterial: new T.ShaderMaterial({ uniforms: { uTime: uniforms.uTime, uWake: uniforms.uWake, uTone: { value: new T.Vector3(0.46, 1.0, 0.93) } }, vertexShader: LED_VERTEX, fragmentShader: LED_FRAGMENT, side: T.DoubleSide }), bar: null, beam: null,
    portMaterial: bulbs(new T.MeshBasicMaterial({ color: new T.Color(3.5, 0.25, 0.15) })),
    starMaterial: bulbs(new T.MeshBasicMaterial({ color: new T.Color(0.2, 3.2, 0.7) })),
    beaconMaterial: bulbs(new T.MeshBasicMaterial({ color: new T.Color(5, 1.2, 0.5) })),
    lampMaterial: bulbs(new T.MeshBasicMaterial({ color: new T.Color(2.2, 2, 1.35) })),
    coneMaterial: new T.ShaderMaterial({ vertexShader: CONE_VERTEX, fragmentShader: CONE_FRAGMENT,
      uniforms: { uTime: uniforms.uTime, uRich: uniforms.uRich, tSand: uniforms.tSand, uTint: { value: new T.Color(1, 0.9, 0.66) } }, transparent: true,
      depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }),
  };
  shared.beamMaterial = shared.insideMaterial.clone(); Object.assign(shared.beamMaterial.uniforms, { uTime: uniforms.uTime, uWake: { value: 1 }, uTone: { value: new T.Vector3(1.45, 1.25, 0.84) } });
  shared.details = shared.bare; shared.hull.userData.better = heroHull; shared.blades.userData.better = heroBlades; shared.bare.userData.better = () => heroGear([]);
  return shared;
}

export function createDrone(id) {
  const p = droneParts(), group = new T.Group(), body = new T.Group();
  const paint = seaMaterial(new T.MeshPhysicalMaterial({ color: hullColor(id), vertexColors: true,
    metalness: 0.15, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.12 }), { relief: true, caustics: '0.7', silt: '0.10', skin: GEAR(2.2, 0.62),
    vertexHead: 'varying vec3 vPart;', vertex: 'vPart = position;', fragmentHead: 'varying vec3 vPart;', fragment: /* glsl */`
      { // Blechfugen, dunkles Band, Warnstreifen am Heck, Kratzer
        float z = vPart.z, a = atan(vPart.x, vPart.y);
        float seam = min(min(abs(z - 0.02), abs(z + 0.19)), abs(abs(a) - 1.05) * 0.16);
        float line = smoothstep(0.005, 0.0015, seam);
        float band = smoothstep(0.004, 0.0, abs(z - 0.06) - 0.018);
        float warn = step(0.5, fract((a * 0.16 + z) * 14.0)) * smoothstep(0.004, 0.0, abs(z + 0.235) - 0.022);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.018, 0.022), max(line * 0.8, max(band, warn) * 0.94));
        vec2 wear = texture2D(tRock, vPart.zx * 1.7 + vPart.y).ba;
        float chip = smoothstep(0.80, 0.90, wear.x) * smoothstep(0.45, 0.65, wear.y);
        diffuseColor.rgb = mix(diffuseColor.rgb * (0.88 + 0.2 * wear.y), vec3(0.30, 0.33, 0.35), chip * 0.7);
        roughnessFactor = mix(0.26 + 0.2 * wear.y, 0.5, chip); metalnessFactor = mix(metalnessFactor, 0.8, chip);
        #ifdef RICH
        { float blot = texture2D(tRock, vPart.xz * 5.3 + vPart.y * vec2(2.9, 4.1)).a, run_ = smoothstep(0.08, 0.75, vWear.z * (0.45 + 1.1 * blot)), film = smoothstep(0.03, -0.15, vPart.y + 0.09 * (blot - 0.5));   // Rostfahnen aus den Nähten, unten ein Schleier aus Algen, der Lack ist vom Salz stumpf
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.066, 0.024) * (0.5 + blot), run_ * 0.62); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))) * vec3(0.92, 0.95, 0.72), 0.13 + 0.12 * blot); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.46, 0.52, 0.30), film * 0.65); roughnessFactor = max(roughnessFactor, mix(0.44 + 0.22 * blot, 0.92, max(run_, film * 0.7))); }
        #endif
        }` });
  const hull = new T.Mesh(p.hull, paint), details = new T.Mesh(p.details, p.detailMaterial);
  const propeller = new T.Mesh(p.blades, p.detailMaterial);
  propeller.position.z = -0.4;
  const dome = new T.Mesh(p.dome, p.domeMaterial);
  dome.position.z = 0.21;
  const inside = new T.Mesh(p.inside, p.insideMaterial);
  inside.userData.fine = () => [p.bar ??= bar(), p.insideMaterial];
  body.add(hull, details, propeller, inside, dome);
  for (const s of [-1, 1]) {
    const lamp = new T.Mesh(p.lamp, p.lampMaterial), cone = new T.Mesh(p.cone, p.coneMaterial);
    lamp.position.set(s * 0.125, 0.1, 0.23); lamp.userData.fine = () => [p.beam ??= beam(), p.beamMaterial];
    cone.position.copy(lamp.position);
    cone.rotation.set(0.42, s * 0.1, 0);
    body.add(lamp, cone);
  }
  for (const [s, material] of [[-1, p.portMaterial], [1, p.starMaterial]]) {
    const light = new T.Mesh(p.lamp, material);
    light.position.set(s * 0.285, 0.01, -0.17);
    light.scale.setScalar(0.42);
    body.add(light);
  }
  const beacon = new T.Mesh(p.lamp, p.beaconMaterial);
  beacon.position.set(0.02, 0.365, -0.08);
  beacon.scale.setScalar(0.6);
  body.add(beacon);
  const mark = new T.Mesh(p.mark, new T.ShaderMaterial({ vertexShader: RAY_VERTEX, fragmentShader: MARK_FRAGMENT, transparent: true, depthWrite: false,
    uniforms: { uColor: { value: paint.color }, uAlpha: { value: 0 } } }));
  mark.position.y = -0.33;
  mark.renderOrder = 3;
  mark.visible = false;
  group.add(mark);
  hull.castShadow = details.castShadow = true;
  body.scale.setScalar(1.12);
  group.add(body);
  return { group, body, propeller, paint, beacon, details, mark };
}
