// Tiere, die nach und nach ans Spielfeld ziehen und dann bleiben: eine Art je Abschnitt, siehe `from` unten.
// Alle benutzen dasselbe Material. Wie sich ein Tier bewegt, steckt in seiner Form: Jede Ecke kennt ihren Ausschlag (aBend),
// jedes Tier bringt seine Uhr mit (aLife). So kostet eine neue Art keinen neuen Shader.
import * as T from '../vendor/three.js';
import { CHAPTERS } from './meridian.js';
import { part, weld } from './models.js';
import { body, fbm, fin, fish, grass } from './nature.js';
import { seaMaterial } from './shaders.js';
import { paddling } from './visitors.js';

const V = (x, y, z) => new T.Vector3(x, y, z), clamp = T.MathUtils.clamp, TAU = Math.PI * 2;
/** Weicher Übergang von 0 bei a nach 1 bei b, auch abwärts (a größer als b) */
const smooth = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a, b, t, out = new T.Color()) => out.set(a).lerp(new T.Color(b), t);
const ball = (r, color, at, scale = [1, 1, 1], detail = 12) => part(new T.SphereGeometry(r, r < 0.02 && detail === 12 ? 7 : detail, r < 0.02 && detail === 12 ? 5 : Math.round(detail * 0.7)), color, { at, scale });

/** Schlauch entlang einer Linie. radius(t) und color(t, a) gelten je Stelle, a = Winkel um die Mitte, 0 = oben. */
function snake(points, radius, color, sides = 10, segments = 40) {
  const g = new T.TubeGeometry(new T.CatmullRomCurve3(points), segments, 1, sides), p = g.attributes.position, n = g.attributes.normal, c = [], curve = g.parameters.path;
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / (sides + 1)) / segments, q = curve.getPointAt(t), r = radius(t);
    color(t, n.getY(i)).toArray(c, i * 3);
    p.setXYZ(i, q.x + n.getX(i) * r, q.y + n.getY(i) * r, q.z + n.getZ(i) * r);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  g.deleteAttribute('uv');
  const out = g.toNonIndexed();
  out.computeVertexNormals();
  return out;
}
/** Malt eine Form neu an: paint(x, y, z, alte Farbe) gibt die neue zurück */
function paint(g, how) {
  const p = g.attributes.position, c = g.attributes.color, old = new T.Color();
  for (let i = 0; i < p.count; i++) how(p.getX(i), p.getY(i), p.getZ(i), old.fromBufferAttribute(c, i)).toArray(c.array, i * 3);
  return g;
}
/** Ausschlag jeder Ecke: [x, y, z, Phase]. Glatte Normalen kommen aus der Form in Ruhe. */
function bend(g, how) {
  const p = g.attributes.position, b = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) b.set(how(p.getX(i), p.getY(i), p.getZ(i)), i * 4);
  g.setAttribute('aBend', new T.BufferAttribute(b, 4));
  return g;
}

// ------------------------------------------------------------------------------------------------ Die Formen
/** Krabbe, läuft seitwärts entlang x und schaut nach +z */
function crab() {
  const shell = part(new T.SphereGeometry(1, 26, 14), '#fff'), p = shell.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), rim = 1 + 0.05 * Math.cos(Math.atan2(z, x) * 14) * smooth(1 - Math.abs(y), 0.3, 0.9);
    p.setXYZ(i, x * 0.155 * rim * (1 + z * 0.12), y * (y > 0 ? 0.075 : 0.045) + 0.085 + 0.006 * fbm(x * 4, y * 4, z * 4), z * 0.115 * rim);
  }
  shell.computeVertexNormals();
  paint(shell, (x, y, z) => mix('#e9c9a0', mix('#c2391c', '#7a1f12', smooth(fbm(x * 16, 3, z * 16), -0.05, 0.3)), smooth(y, 0.07, 0.10)));
  const p2 = [shell], red = () => (t) => mix('#8f2512', '#d9552c', t);
  for (const s of [-1, 1]) {
    p2.push(snake([V(s * 0.045, 0.12, 0.095), V(s * 0.05, 0.155, 0.115), V(s * 0.052, 0.185, 0.12)], () => 0.009, red(), 6, 6), ball(0.017, '#0a0708', [s * 0.053, 0.197, 0.122]));
    p2.push(snake([V(s * 0.12, 0.08, 0.06), V(s * 0.215, 0.10, 0.10), V(s * 0.225, 0.095, 0.17), V(s * 0.17, 0.085, 0.215)], (t) => 0.02 + 0.008 * Math.sin(t * 9) ** 2, red(), 7, 10));
    // Schere: ein dicker und ein beweglicher Finger
    p2.push(ball(1, '#d4502a', [s * 0.15, 0.09, 0.235], [0.05, 0.036, 0.042], 16),
      snake([V(s * 0.155, 0.095, 0.255), V(s * 0.135, 0.10, 0.31), V(s * 0.09, 0.095, 0.335)], (t) => 0.023 * (1 - t * 0.85), (t) => mix('#d4502a', '#f0d9b8', t), 6, 6),
      snake([V(s * 0.115, 0.085, 0.245), V(s * 0.085, 0.085, 0.285), V(s * 0.075, 0.09, 0.325)], (t) => 0.018 * (1 - t * 0.85), (t) => mix('#d4502a', '#f0d9b8', t), 6, 6));
    for (let i = 0; i < 4; i++) {
      const z = 0.045 - i * 0.042, out = 1 - Math.abs(i - 1.3) * 0.08;
      p2.push(snake([V(s * 0.12, 0.08, z), V(s * 0.22 * out, 0.145, z * 1.7 - 0.01), V(s * 0.275 * out, 0.10, z * 2.3 - 0.02), V(s * 0.315 * out, 0.0, z * 2.9 - 0.03)], (t) => 0.0155 - 0.012 * t, red(), 5, 7));
    }
  }
  return bend(weld(T.mergeGeometries(p2)), (x, y, z) => {
    const a = Math.abs(x), leg = smooth(a, 0.15, 0.31);
    if (z > 0.13 && a < 0.24) return [0, 0.012 * smooth(z, 0.18, 0.3), 0, x > 0 ? 0 : 2];
    return leg ? [0.035 * leg, 0.032 * leg, 0, Math.round((z / (0.4 + a * 5)) * 16) * Math.PI + (x > 0 ? 0 : 1.6)] : [0, 0, 0, 0];
  });
}

/** Clownfisch: der Fisch aus nature.js, orange mit drei weißen Binden und schwarzen Rändern */
function clown() {
  const g = paint(fish(), (x, y, z, old) => {
    if (old.r + old.g + old.b < 0.02) return old;
    const at = z + y * y * 3, d = Math.min(Math.abs(at - 0.105) - 0.017, Math.abs(at - 0.0) - 0.022, Math.abs(at + 0.118) - 0.012), c = mix('#ff5a0a', '#ff8a1c', smooth(y, 0.05, -0.05));
    if (d < 0) return c.set('#f4f7f7');
    return z < -0.225 || Math.abs(y) > 0.10 ? c.set('#1a1210') : c.lerp(new T.Color('#120c0a'), smooth(d, 0.012, 0.004));
  });
  return bend(weld(g), (x, y, z) => [0.04 * smooth(z, 0.12, -0.22), 0, 0, -z * 9]);
}

/** Zwei Seepferdchen halten sich an einem Halm fest. */
function seahorse(color, belly) {
  const tone = (t, up) => mix(color, belly, 0.35 + 0.35 * Math.cos(t * 150) * smooth(t, 0.08, 0.2)), parts = [];
  parts.push(snake([V(0.075, 0.50, 0), V(0.02, 0.535, 0), V(-0.025, 0.49, 0), V(-0.012, 0.41, 0), V(0.03, 0.33, 0), V(0.025, 0.24, 0), V(-0.025, 0.16, 0), V(-0.03, 0.08, 0), V(0.02, 0.025, 0.012), V(0.075, 0.05, 0.02), V(0.07, 0.10, 0.0), V(0.03, 0.09, -0.015)],
    (t) => (0.022 + 0.026 * Math.exp(-(((t - 0.07) / 0.05) ** 2)) + 0.040 * Math.exp(-(((t - 0.31) / 0.12) ** 2)) - 0.013 * smooth(t, 0.5, 1)) * (1 + 0.09 * Math.cos(t * 150) * smooth(t, 0.1, 0.2)), tone, 10, 96));
  parts.push(snake([V(0.07, 0.508, 0), V(0.115, 0.488, 0), V(0.15, 0.473, 0)], (t) => 0.015 - 0.005 * Math.sin(t * Math.PI), tone, 9, 8), ball(0.014, belly, [0.153, 0.472, 0]));
  for (const s of [-1, 1]) parts.push(ball(0.013, '#f3e3b0', [0.045, 0.528, s * 0.030]), ball(0.009, '#060606', [0.048, 0.529, s * 0.038]));
  for (let i = 0; i < 4; i++) parts.push(snake([V(0.028 - i * 0.022, 0.56, 0), V(0.022 - i * 0.028, 0.60 - i * 0.008, 0)], (t) => 0.009 * (1 - t * 0.7), () => new T.Color(belly), 5, 3));
  parts.push(fin([[0, 0.055], [-0.062, 0.045], [-0.075, 0.0], [-0.062, -0.045], [0, -0.055]], belly, { at: [-0.014, 0.335, 0] }, 0.004));
  return parts;
}
function seahorses() {
  const parts = [];
  for (const [dx, y, dz, turn, k, a, b] of [[0, 0.16, 0, 0.25, 1, '#d98a1e', '#ffe08a'], [0.34, 0.34, 0.14, 2.7, 0.82, '#c24a6e', '#ffc0c8'], [-0.33, 0.05, 0.2, -0.5, 0.68, '#7a6ad0', '#d8ceff']]) {
    const m = new T.Matrix4().compose(V(dx, y, dz), new T.Quaternion().setFromEuler(new T.Euler(0, turn, 0)), V(k, k, k)), hold = V(0.045, 0.06, 0).applyMatrix4(m);
    for (const g of seahorse(a, b)) parts.push(g.applyMatrix4(m));
    parts.push(snake([V(hold.x + 0.02, -0.12, hold.z), V(hold.x, hold.y * 0.5, hold.z), hold, V(hold.x - 0.015, hold.y + 0.45, hold.z - 0.01), V(hold.x + 0.03, hold.y + 0.85, hold.z)], (t) => 0.013 - 0.010 * t, (t) => mix('#1d4a22', '#6fae3a', t), 5, 12));
  }
  const tuft = weld(grass(4)).toNonIndexed(); tuft.deleteAttribute('uv');
  parts.push(paint(tuft.scale(0.75, 0.75, 0.75), (x, y, z, c) => c.multiply(new T.Color('#4f8a35'))));
  return bend(weld(T.mergeGeometries(parts)), (x, y) => { const h = Math.max(0, y) ** 1.5; return [0.085 * h, 0, 0.05 * h, y * 0.8]; });
}

/** Krake auf einem alten Tonkrug */
function octopus() {
  const parts = [], spot = (x, y, z, base = '#c9572f') => mix(mix(base, '#f0a15a', smooth(fbm(x * 9, y * 9, z * 9), 0.0, 0.3)), '#6a1f1c', smooth(fbm(x * 21 + 4, y * 21, z * 21), 0.05, 0.3) * 0.8);
  const jar = [[0.0, 0.0], [0.13, 0.0], [0.20, 0.06], [0.30, 0.22], [0.325, 0.36], [0.27, 0.50], [0.15, 0.60], [0.125, 0.66], [0.13, 0.76], [0.17, 0.79], [0.165, 0.81], [0.11, 0.79], [0.095, 0.66]].map(([r, y]) => new T.Vector2(r, y));
  const pot = part(new T.LatheGeometry(new T.SplineCurve(jar).getPoints(34), 30), '#fff');
  paint(pot, (x, y, z) => { const band = Math.abs(y - 0.40) < 0.035 || Math.abs(y - 0.30) < 0.012; return mix(band ? '#5c2b1c' : '#b4714a', '#5f6b48', smooth(fbm(x * 5, y * 5, z * 5) - y * 0.2, 0.0, 0.25)); });
  pot.rotateZ(1.32).translate(0.34, 0.24, 0.0);
  for (const s of [-1, 1]) parts.push(snake([V(-0.29, 0.30, s * 0.11), V(-0.27, 0.34, s * 0.23), V(-0.10, 0.36, s * 0.27), V(-0.04, 0.33, s * 0.23)], () => 0.022, () => new T.Color('#a8653f'), 8, 14));
  parts.push(pot);
  // Kopf und Mantel über dem Krug
  const head = part(new T.SphereGeometry(1, 32, 22), '#fff'), p = head.attributes.position, sit = V(0.03, 0.60, 0.03);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), wide = 0.15 + 0.055 * smooth(y, -0.3, 0.7);
    p.setXYZ(i, x * wide, y * 0.22 + 0.10 + 0.008 * fbm(x * 6, y * 6, z * 6), z * wide * 1.05 - 0.13 * smooth(y, -0.2, 1.0));
  }
  head.computeVertexNormals();
  parts.push(paint(head, (x, y, z) => spot(x, y, z)).translate(sit.x, sit.y, sit.z));
  for (const s of [-1, 1]) parts.push(ball(0.056, '#b0502c', [sit.x + s * 0.098, sit.y + 0.045, sit.z + 0.105]), ball(0.034, '#d9a838', [sit.x + s * 0.112, sit.y + 0.060, sit.z + 0.134]), ball(1, '#050505', [sit.x + s * 0.117, sit.y + 0.069, sit.z + 0.156], [0.021, 0.010, 0.013]));
  // Acht Arme hängen über den Krug und rollen sich am Ende auf
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU + 0.2, long = 0.95 + 0.42 * Math.sin(i * 2.4), turn = (i % 2 ? 1 : -1) * (0.9 + 0.5 * Math.cos(i * 1.7)), lift = 0.12 + 0.16 * Math.max(0, Math.sin(i * 3.1)), way = [];
    for (let k = 0; k <= 9; k++) {
      const t = k / 9, r = 0.05 + 0.44 * long * Math.sin(Math.min(1, t * 1.25) * 1.35), b = a + turn * t * t * 1.15 + 0.16 * Math.sin(t * 9 + i);
      way.push(V(sit.x + Math.cos(b) * r, sit.y - 0.09 + 0.05 * Math.sin(t * 5) - 0.48 * smooth(t, 0.12, 0.8) + lift * smooth(t, 0.68, 1), sit.z + Math.sin(b) * r));
    }
    const tip = way[9], out = V(Math.cos(a), 0, Math.sin(a));
    way.push(tip.clone().addScaledVector(out, -0.045).add(V(0, 0.075, 0)), tip.clone().addScaledVector(out, -0.115).add(V(0, 0.055, 0)), tip.clone().addScaledVector(out, -0.095).add(V(0, 0.0, 0)));
    parts.push(snake(way, (t) => 0.056 * (1 - t) ** 0.8 + 0.009, (t, up) => mix('#f3c9a6', spot(Math.cos(a) + t, up, i), smooth(up, -0.5, 0.0)), 9, 34));
  }
  return bend(weld(T.mergeGeometries(parts)), (x, y, z) => {
    const dx = x - sit.x, dz = z - sit.z, r = Math.hypot(dx, dz), a = Math.atan2(dz, dx);
    if (y > sit.y + 0.16) return [dx * 0.10, 0.012, dz * 0.10, 0];   // atmen
    const inside = smooth(y, 0.05, 0.2) * smooth(r, 0.24, 0.42);   // was am Krug liegt, bleibt liegen
    return x > 0.28 && Math.abs(z) < 0.33 ? [0, 0, 0, 0] : [-Math.sin(a) * 0.05 * inside, 0.045 * inside, Math.cos(a) * 0.05 * inside, a * 3 - r * 7];
  });
}

/** Röhrenaal: steht im Sand und schaut in die Strömung */
function eel() {
  const skin = (t, up) => mix('#c4bca4', '#2c2a34', smooth(Math.abs(Math.sin(t * 22 + up * 1.2)), 0.72, 0.9));
  const parts = [snake([V(0, -0.35, 0), V(0, 0.1, 0), V(0.01, 0.42, 0), V(0.05, 0.60, 0), V(0.115, 0.655, 0), V(0.17, 0.645, 0)], (t) => 0.021 + 0.009 * smooth(t, 0.75, 0.92) - 0.012 * smooth(t, 0.95, 1), skin, 7, 26)];
  for (const s of [-1, 1]) parts.push(ball(0.0125, '#f4e7b0', [0.135, 0.667, s * 0.022]), ball(0.008, '#050505', [0.139, 0.670, s * 0.029]));
  return bend(weld(T.mergeGeometries(parts)), (x, y) => { const h = Math.max(0, y); return [0.10 * h * h, 0, 0.13 * h * h, -h * 3]; });
}

/** Delfin, schaut nach +z */
function dolphin() {
  const back = '#3f5866', parts = [
    body([[1.12, 0.012, 0.012, -0.055], [1.08, 0.040, 0.034, -0.052], [0.93, 0.056, 0.044, -0.045], [0.86, 0.085, 0.075, -0.025], [0.78, 0.135, 0.140, 0.012], [0.62, 0.175, 0.185, 0.02], [0.35, 0.215, 0.225, 0.01], [0.05, 0.215, 0.230, 0], [-0.30, 0.165, 0.185, 0.005],
      [-0.65, 0.092, 0.115, 0.012], [-0.92, 0.042, 0.062, 0.016], [-1.05, 0.026, 0.034, 0.016]], back, '#dfe8e8', 30),
    fin([[0, 0.10], [0.14, 0.05], [0.34, -0.14], [0.10, -0.08], [0, -0.035], [-0.10, -0.08], [-0.34, -0.14], [-0.14, 0.05]], back, { at: [0, 0.016, -1.02], turn: [Math.PI / 2, 0, 0] }, 0.022),
    fin([[0.17, -0.02], [0.02, 0.10], [-0.12, 0.215], [-0.135, 0.20], [-0.10, 0.09], [-0.12, -0.02]], back, { at: [0, 0.205, 0.0], turn: [0, -Math.PI / 2, 0] }, 0.02)];
  for (const s of [-1, 1]) parts.push(fin([[0, 0.09], [s * 0.18, 0.0], [s * 0.34, -0.17], [s * 0.17, -0.13], [0, -0.06]], back, { at: [s * 0.155, -0.10, 0.42], turn: [Math.PI / 2, s * 0.45, 0] }, 0.02), ball(0.017, '#050708', [s * 0.128, 0.018, 0.745]));
  const g = T.mergeGeometries(parts);
  return bend(weld(g), (x, y, z) => [0, 0.17 * smooth(z, 0.35, -1.1) + 0.02 * smooth(z, 0.4, 1.1), 0, z * 1.9]);
}

// ------------------------------------------------------------------------------------------------ Wer wann einzieht
const dummy = new T.Object3D(), tone = new T.Color(), at = (key) => CHAPTERS.indexOf(key);
/** Pause, hin, Pause, zurück: gibt Weg 0..1 und Tempo -1..1 für eine Krabbe */
function stroll(t, walk, rest) {
  const round = 2 * (walk + rest), q = ((t % round) + round) % round, half = q % (round / 2), k = clamp(half / walk, 0, 1), way = k * k * (3 - 2 * k);
  return [q < round / 2 ? way : 1 - way, half < walk ? Math.sin(k * Math.PI) : 0];
}

export class Residents {
  /** env: die Umgebung mit height und anemones, turtle: die Schildkröte aus visitors.js */
  constructor(env, turtle) {
    this.env = env;
    this.group = new T.Group();
    env.group.add(this.group);
    this.material = seaMaterial(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.52, metalness: 0.05, side: T.DoubleSide }), { caustics: '0.6',
      vertexHead: 'attribute vec4 aBend; attribute vec2 aLife;', vertex: 'transformed += aBend.xyz * sin(aLife.x + aBend.w) * aLife.y;' });
    this.kinds = [];
    this.near = [];   // Drohnen, in den Maßen der Umgebung
    this.chapter = null;
    this.clock = 20;
    const ground = (x, z) => env.height(x, z);

    const paths = [[-1.6, -5.15, 1.9, 0.62], [5.0, 3.2, 0.7, 0.5], [-5.35, 1.0, 0.6, 0.55]];
    this.add('first_move', crab(), paths.length, (i, time, life) => {
      const [x, z, far, size] = paths[i], [k, go] = stroll(time + i * 5.3, 3.4 + i * 0.6, 4.2 + i * 1.7), px = x + (k - 0.5) * 2 * far;
      dummy.position.set(px, ground(px, z) + 0.015, z);
      dummy.rotation.set(0, i * 0.2 - 0.1, 0);
      life[0] = time * 15; life[1] = 0.12 + go;
      return size * 1.55;
    }, ['#ffffff', '#ffd9b0', '#ffb0a0']);

    const homes = env.anemones, fishes = 7;
    this.add('first_drill', clown(), fishes, (i, time, life) => {
      const [x, y, z, s] = homes[i % homes.length], a = time * (0.55 + i * 0.07) * (i % 2 ? 1 : -1) + i * 2.1, shy = this.fear(x, z, 3.0);
      const r = (0.26 + 0.10 * Math.sin(time * 0.6 + i)) * s * (1 - shy * 0.75), up = y + s * (0.42 + 0.10 * Math.sin(time * 0.9 + i * 1.7)) - shy * 0.14 * s;
      dummy.position.set(x + Math.cos(a) * r, up, z + Math.sin(a) * r * 0.8);
      dummy.rotation.set(0, (i % 2 ? -a : Math.PI - a) + 0.3 * Math.sin(time + i), 0.0);
      life[0] = time * (9 + shy * 9) + i * 2; life[1] = 1;
      return 0.74 + (i % 3) * 0.16;
    });

    const stalks = [[5.55, -3.1, 0.9], [-5.75, -1.9, 0.78]];
    this.add('counting', seahorses(), stalks.length, (i, time, life) => {
      const [x, z, size] = stalks[i];
      dummy.position.set(x, ground(x, z), z);
      dummy.rotation.set(0, i ? 0.5 : -0.35, 0);
      life[0] = time * 0.8 + i * 2; life[1] = 1;
      return size * 1.25;
    });

    this.add('ping', octopus(), 1, (i, time, life) => {
      dummy.position.set(5.35, ground(5.35, -5.7) - 0.03, -5.7);
      dummy.rotation.set(0, -0.3, 0);
      life[0] = time * 1.15; life[1] = 1;
      return 1.12;
    });
    this.octopus = this.kinds.at(-1);

    const eels = Array.from({ length: 15 }, (_, i) => { const a = i * 2.39996, r = 0.24 * Math.sqrt(i) + 0.05; return [3.75 + Math.cos(a) * r * 1.35, -6.5 + Math.sin(a) * r * 0.75, 0.72 + (i * 7 % 5) * 0.09, 0]; });
    this.add('radio_2', eel(), eels.length, (i, time, life, dt) => {
      const e = eels[i], [x, z, size] = e, dive = Math.max(this.fear(x, z, 3.4), Math.sin(time * 0.31 + i * 1.9) > 0.96 ? 1 : 0);
      e[3] += (dive - e[3]) * (1 - Math.exp(-dt * (dive > e[3] ? 9 : 1.1)));   // schnell weg, vorsichtig zurück
      dummy.position.set(x, ground(x, z) - e[3] * 0.72 * size * 1.05, z);
      dummy.rotation.set(0, 2.7 + 0.35 * Math.sin(time * 0.25 + i), 0);
      life[0] = time * 1.6 + x * 1.3; life[1] = 1;
      return size * 1.05;
    });

    // Die Schildkröte kommt wieder und dreht ihre Runden hinter dem Feld
    this.turtle = turtle.clone();
    this.turtle.visible = true;
    this.home = { from: at('mussel_bed'), size: 0, group: new T.Group() };
    this.home.group.add(this.turtle);
    this.home.group.visible = false;
    this.group.add(this.home.group);

    this.add('part_pearls', dolphin(), 3, (i, time, life) => {
      const q = ((time + 6) % 44) / 13 - i * 0.075, side = Math.floor((time + 6) / 44) % 2 ? -1 : 1;   // alle 44 Sekunden zieht die Gruppe vorbei
      if (q < 0 || q > 1) return 0;
      const way = (t) => [(-13 + 26 * t) * side, 3.3 + i * 0.55 + Math.sin(t * 9 + i) * 0.65, -9.8 - i * 1.1 + Math.sin(t * 5) * 1.6];
      dummy.position.set(...way(q));
      dummy.lookAt(...way(q + 0.01));
      life[0] = time * 5.5 + i * 1.3; life[1] = 1;
      return smooth(q, 0, 0.06) * smooth(q, 1, 0.94) * (i === 2 ? 0.72 : 1.08);
    });
  }

  add(from, geometry, count, step, colors = ['#ffffff']) {
    const mesh = new T.InstancedMesh(geometry, this.material, count), life = new T.InstancedBufferAttribute(new Float32Array(count * 2), 2);
    life.setUsage(T.DynamicDrawUsage);
    geometry.setAttribute('aLife', life);
    for (let i = 0; i < count; i++) mesh.setColorAt(i, tone.set(colors[i % colors.length]));
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.visible = false;
    this.group.add(mesh);
    this.kinds.push({ from: at(from), size: 0, mesh, life, step, count });
  }

  /** 0 bis 1: wie nah eine Drohne ist */
  fear(x, z, far) { let k = 0; for (const [dx, dz] of this.near) k = Math.max(k, 1 - Math.hypot(x - dx, z - dz) / far); return smooth(k, 0.12, 0.45); }

  /** Beim ersten Mal sind alle schon da, danach kommen neue Tiere langsam dazu. */
  set(chapter) {
    if (this.chapter === null) for (const k of [...this.kinds, this.home]) k.size = Number(chapter >= k.from);
    this.chapter = chapter;
  }

  /** drones: Plätze der Drohnen in der Szene, scale: Größe der Umgebung */
  update(dt, drones, scale, slow) {
    this.near = drones.map(([x, z]) => [x / scale, z / scale]);
    const time = this.clock += dt * (slow ? 0.35 : 1);
    const pair = [0, 0];
    for (const kind of this.kinds) {
      kind.size = clamp(kind.size + (this.chapter >= kind.from ? dt : -dt) / 2.4, 0, 1);
      const { mesh, life } = kind, grown = kind.size * kind.size * (3 - 2 * kind.size);
      if (!(mesh.visible = grown > 0)) continue;
      for (let i = 0; i < kind.count; i++) {
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(Math.max(1e-4, kind.step(i, time, pair, dt) * grown));
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        life.setXY(i, pair[0], pair[1]);
      }
      mesh.instanceMatrix.needsUpdate = life.needsUpdate = true;
    }
    if (this.octopus.mesh.visible) {   // wechselt gemächlich die Farbe
      tone.setRGB(1, 1, 1).lerp(new T.Color('#7fc4b4'), smooth(Math.sin(time * 0.11), 0.35, 0.8) * 0.75).lerp(new T.Color('#c9a0ff'), smooth(Math.sin(time * 0.11 + 2.4), 0.5, 0.9) * 0.6);
      this.octopus.mesh.setColorAt(0, tone);
      this.octopus.mesh.instanceColor.needsUpdate = true;
    }
    const { home, turtle } = this;
    home.size = clamp(home.size + (this.chapter >= home.from ? dt : -dt) / 2.4, 0, 1);
    if ((home.group.visible = home.size > 0)) {
      const way = (t) => [1.2 + Math.cos(t) * 6.6, 2.35 + Math.sin(t * 2.3) * 0.5, -8.6 + Math.sin(t) * 2.7], t = time * 0.085;
      home.group.position.set(...way(t));
      dummy.position.set(...way(t));
      dummy.lookAt(...way(t + 0.03));
      home.group.quaternion.copy(dummy.quaternion);
      home.group.scale.setScalar(1.15 * home.size);
      turtle.scale.setScalar(1);
      turtle.position.set(0, 0, 0);
      paddling(turtle.children.slice(1, 3), turtle.children.slice(3, 5), time + 1.7);
      turtle.rotation.set(Math.cos((time + 1.7) * 2.0) * -0.035, 0, -0.22);
    }
  }
}
