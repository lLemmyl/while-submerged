// Was man der Drohne an gekauften Upgrades ansieht. Jedes Teil sitzt auf einer Halterung mit Schrauben, hat sein Kabel und seinen eigenen
// Platz, auch wenn alles gekauft ist. Alles wird Teil ihrer Form und kostet kein weiteres Netz: Was sich dreht, dreht der Shader (aTurn).
import * as T from '../vendor/three.js';
import { cylinder as round, drillBit, lump, part, strut, weld } from './models.js';

const dark = '#1a2732', steel = '#8ea4b1', brass = '#c2913f', rubber = '#141b20', copper = '#b8693a', along = [Math.PI / 2, 0, 0], PI = Math.PI;
/** Halbmesser des Rumpfs an der Stelle z, wie sein Profil in models.js */
const HULL = [[-0.36, 0], [-0.35, 0.07], [-0.28, 0.115], [-0.14, 0.155], [0.02, 0.17], [0.15, 0.16], [0.22, 0.135]];
const radius = (z) => { const k = HULL.findIndex(([at]) => at > z), [a, r] = HULL[k - 1], [b, q] = HULL[k]; return r + (q - r) * (z - a) / (b - a); };
/** Punkt auf dem Rumpf: a = Winkel von oben zur Seite, out = so weit darüber */
const on = (z, a, out = 0) => { const r = radius(z) + out; return [Math.sin(a) * r, Math.cos(a) * r, z]; };
const glow = (hex, k) => new T.Color(hex).multiplyScalar(k), V = (p) => new T.Vector3(...p);
const turnedOn = (rows, sides = 18) => new T.LatheGeometry(rows.map(([r, y]) => new T.Vector2(r, y)), sides);

/** Bewegung eines Teils: speed über 0 dreht um z durch [x, y], unter 0 um y durch [x, z], unter −5 schwenkt es nur hin und her */
export const TURN = { vertexHead: 'attribute vec3 aTurn;', vertex: /* glsl */`if (aTurn.x != 0.0) {
    float spin = aTurn.x < -5.0 ? 1.15 * sin(uTime * 0.45) + 0.25 * sin(uTime * 1.3) : uTime * aTurn.x, c = cos(spin), s = sin(spin); mat2 m = mat2(c, s, -s, c);
    if (aTurn.x > 0.0) { transformed.xy = m * (transformed.xy - aTurn.yz) + aTurn.yz; objectNormal.xy = m * objectNormal.xy; }
    else { transformed.xz = m * (transformed.xz - aTurn.yz) + aTurn.yz; objectNormal.xz = m * objectNormal.xz; }
    vNormal = normalize(normalMatrix * objectNormal); }` };
/** Gibt einer Form das Bewegungs-Attribut, ohne Angabe steht sie still */
export function turning(g, motion) {
  const [speed, a, b] = motion ?? [0, 0, 0], n = g.attributes.position.count, data = new Float32Array(n * 3);
  if (speed) for (let i = 0; i < n; i++) data.set([speed, a, b], i * 3);
  g.setAttribute('aTurn', new T.BufferAttribute(data, 3));
  return g;
}

/** fine: so viel mal runder als sonst, für die Stufe „Ultra Ultra“ */
export function gear(levels, fine = 1) {
  const cylinder = (a, b, h, sides = 20, ...more) => round(a, b, h, sides > 6 ? sides * fine : sides, ...more), lathe = (rows, sides = 18) => turnedOn(rows, sides * fine);
  const parts = [], count = (key, most) => Math.min(levels[key] ?? 0, most), has = (key, least = 1) => (levels[key] ?? 0) >= least;
  let spin;   // gilt für alles, was gerade gebaut wird
  const put = (g) => parts.push(turning(g.index ? g.toNonIndexed() : g, spin)), add = (g, color, at = [0, 0, 0], turn = [0, 0, 0], scale) => put(part(g, color, { at, turn, scale }));
  const rod = (a, b, r, color, sides = 8, r1 = r) => put(strut(a, b, r, color, sides * fine, r1));
  const ring = (r, thick, color, at, turn, arc = PI * 2, steps = 22) => add(new T.TorusGeometry(r, thick, (thick < 0.0035 ? 4 : thick < 0.006 ? 5 : 7) * (fine > 1 ? 2 : 1), steps * fine, arc), color, at, turn);
  const cable = (points, r = 0.0042, color = rubber) => add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(V)), points.length * 4 * fine, r, 5 * (fine > 1 ? 2 : 1)), color);
  const box = (w, h, d, color, at, turn, soft = 0.004) => add(Math.min(w, h, d) < 0.0085 && fine < 2 ? new T.BoxGeometry(w, h, d) : new T.RoundedBoxGeometry(w, h, d, fine, Math.min(soft, w / 2.2, h / 2.2, d / 2.2)), color, at, turn);
  /** Fußplatte auf dem Rumpf mit Schrauben an den Ecken */
  const plate = (z, a, w, long, color = dark) => {
    box(w, 0.0084, long, color, on(z, a, 0.003), [0, 0, -a]);
    for (const i of [-1, 1]) for (const k of [-1, 1]) { const spot = V(on(z + k * (long / 2 - 0.006), a, 0.008)); spot.add(V([Math.cos(a), -Math.sin(a), 0]).multiplyScalar(i * (w / 2 - 0.006))); add(cylinder(0.0032, 0.0036, 0.005, 6), brass, spot.toArray(), [0, 0, -a]); }
  };

  if (has('drive')) for (const s of [-1, 1]) {   // zwei Gondeln am Heck: Einlauf, Rotor, Düse, gehalten von einem Ausleger
    const x = s * 0.166, y = 0.092, z = -0.325;
    add(lathe([[0.024, 0.078], [0.030, 0.080], [0.034, 0.070], [0.0355, 0.040], [0.0345, -0.010], [0.029, -0.048], [0.0265, -0.056], [0.022, -0.054], [0.022, -0.02]]), dark, [x, y, z], along);
    ring(0.0318, 0.0045, steel, [x, y, z + 0.076]); ring(0.0275, 0.0040, brass, [x, y, z - 0.054]); ring(0.0355, 0.0028, steel, [x, y, z + 0.018]);
    add(new T.CircleGeometry(0.024, 18), '#0b1115', [x, y, z + 0.052]); add(new T.CircleGeometry(0.022, 18), glow('#3fd9ff', 1.7), [x, y, z - 0.040], [0, PI, 0]);
    spin = [7 * s > 0 ? 7 : 6, x, y];
    add(new T.ConeGeometry(0.0085, 0.020, 12), brass, [x, y, z + 0.066], along);
    for (let i = 0; i < 5; i++) { const a = i * 1.2566; box(0.009, 0.020, 0.003, steel, [x - Math.sin(a) * 0.0145, y + Math.cos(a) * 0.0145, z + 0.062], [0.5, 0, a], 0.001); }
    spin = null;
    rod(on(-0.262, s * 1.05, -0.01), [x - s * 0.020, y - 0.012, z + 0.045], 0.011, steel, 10, 0.009); rod(on(-0.318, s * 1.05, -0.01), [x - s * 0.022, y - 0.012, z - 0.004], 0.008, steel, 10);
    cable([on(-0.215, s * 0.78, -0.004), on(-0.235, s * 0.80, 0.022), [x - s * 0.012, y + 0.044, z + 0.052], [x, y + 0.033, z + 0.034]]);
  }

  for (let i = 0; i < count('speed', 10); i++) {   // Beschleunigerspulen auf dem Propellerring, jede Stufe eine mehr
    const wide = 0.44, a = PI / 2 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.6283, z = -0.42;
    ring(0.148, 0.0098, glow('#35e4d6', 1.35), [0, 0, z], [0, 0, a - wide / 2], wide, 7);
    for (const k of [-1, 0, 1]) { const b = a + k * wide / 2; box(0.030, k ? 0.012 : 0.006, 0.028, k ? dark : steel, [Math.cos(b) * 0.146, Math.sin(b) * 0.146, z], [0, 0, b], 0.003); }
    rod([Math.cos(a) * 0.126, Math.sin(a) * 0.126, z], [Math.cos(a) * 0.138, Math.sin(a) * 0.138, z], 0.006, brass, 8);
  }

  if (has('size')) {   // Bügel mit Scheinwerfern über der Kuppel
    const lamps = 1 + count('size', 6), step = 0.200, r = 0.200, z = 0.178, span = (lamps - 1) * step + 0.16;
    ring(r, 0.0062, steel, [0, 0, z], [0, 0, PI / 2 - span / 2], span, 26);
    for (const s of [-1, 1]) { const a = s * Math.max(0.10, span / 2 - 0.10); rod(on(z - 0.012, a, -0.004), [Math.sin(a) * r, Math.cos(a) * r, z], 0.0075, dark, 8, 0.006); plate(z - 0.014, a, 0.030, 0.024); add(new T.SphereGeometry(0.0085, 10, 7), dark, [Math.sin(s * span / 2) * r, Math.cos(span / 2) * r, z]); }
    for (let i = 0; i < lamps; i++) {
      const a = (i - (lamps - 1) / 2) * step, at = (out, dz) => [Math.sin(a) * (r + out), Math.cos(a) * (r + out), z + dz];
      rod(at(0.004, 0), at(0.012, 0), 0.0055, dark, 8);
      add(lathe([[0, -0.020], [0.009, -0.019], [0.013, -0.010], [0.0175, 0.012], [0.0185, 0.018], [0.0165, 0.019], [0.014, 0.008]], 16), dark, at(0.024, 0.004), along);
      for (const k of [0, 1, 2]) ring(0.0125 + k * 0.0012, 0.0015, steel, at(0.024, -0.006 + k * 0.005), undefined, PI * 2, 14);
      add(new T.SphereGeometry(0.0152, 14, 6, 0, PI * 2, 0, PI / 2), glow('#fff3d0', 2.4), at(0.024, 0.013), along, [1, 0.45, 1]);
      ring(0.0168, 0.0022, brass, at(0.024, 0.0225), undefined, PI * 2, 16);
    }
    cable([[0, r - 0.003, z - 0.004], [0.010, r - 0.012, z - 0.030], on(0.125, 0.10, 0.006), on(0.105, 0.14, -0.004)]);
  }

  if (has('nodules')) {   // Korb unter dem Bauch, mit jeder Stufe länger und voller
    const half = 0.050 + count('nodules', 5) * 0.0075, z = -0.030, top = -0.202, low = -0.250, w = 0.062, posts = Math.round(half / 0.013);
    for (const y of [top, low]) { for (const s of [-1, 1]) { rod([s * w, y, z - half], [s * w, y, z + half], 0.0042, steel, 7); rod([-w, y, z + s * half], [w, y, z + s * half], 0.0042, steel, 7); } }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { rod([sx * w, top, z + sz * half], [sx * w, low, z + sz * half], 0.0048, steel, 7); for (const y of [top, low]) add(new T.SphereGeometry(0.0066, 9, 6), dark, [sx * w, y, z + sz * half]); }
    for (let i = 1; i < posts; i++) { const q = z - half + 2 * half * i / posts; for (const s of [-1, 1]) rod([s * w, top, q], [s * w, low, q], 0.0022, steel, 5); rod([-w, low, q], [w, low, q], 0.0022, steel, 5); }
    for (const x of [-0.04, -0.02, 0, 0.02, 0.04]) { rod([x, low, z - half], [x, low, z + half], 0.0020, steel, 5); for (const s of [-1, 1]) rod([x, top, z + s * half], [x, low, z + s * half], 0.0020, steel, 5); }
    for (const s of [-1, 1]) for (const q of [-0.034, 0.034]) { box(0.007, 0.040, 0.014, dark, [s * 0.050, -0.190, z + q], [0, 0, s * 0.35], 0.002); add(cylinder(0.0038, 0.0038, 0.006, 6), brass, [s * 0.0505, -0.180, z + q], [0, 0, PI / 2]); }
    const many = Math.min(14, 2 * count('nodules', 7)), across = Math.max(2, Math.round(half / 0.022));
    for (let i = 0; i < many; i++) { const g = lump(i % 4 + 3, 1, 0.5), k = i % (across * 2), layer = Math.floor(i / (across * 2)), r = 0.0195 - 0.003 * (i % 3); add(g, ['#6b5038', '#8a6a48', '#574536'][i % 3], [(k % 2 ? 0.026 : -0.026) + 0.007 * Math.sin(i * 5), low + 0.020 + layer * 0.026, z - half + 0.022 + Math.floor(k / 2) * ((2 * half - 0.044) / Math.max(1, across - 1))], [i, i * 2, 0], [r * 1.1, r * 0.85, r]); }
  }

  if (has('drills')) {   // Bohrkopf unter der Kuppel: Motor mit Kühlrippen, Spannfutter, Schnecke
    const y = -0.192, z = 0.205, gold = has('drills', 4);
    box(0.030, 0.016, 0.034, dark, [0, -0.152, 0.176], [0.42, 0, 0]); rod([0, -0.150, 0.176], [0, y + 0.016, z - 0.012], 0.0095, steel, 10); rod([0, -0.140, 0.202], [0, y + 0.016, z + 0.012], 0.0065, steel, 8);
    add(lathe([[0, -0.034], [0.017, -0.034], [0.0225, -0.028], [0.0225, 0.022], [0.018, 0.030], [0, 0.030]]), dark, [0, y, z], along);
    for (let i = 0; i < count('drills', 7); i++) ring(0.0232, 0.0020, i < 3 ? steel : brass, [0, y, z - 0.025 + i * 0.0072], undefined, PI * 2, 18);
    spin = [2.6, 0, y];
    add(cylinder(0.0125, 0.0175, 0.018, 6), brass, [0, y, z + 0.040], along);
    const bit = drillBit().rotateX(-PI / 2).scale(0.245, 0.245, 0.27), c = bit.attributes.color; bit.translate(0, y, z + 0.139);
    if (gold) for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * 1.55, c.getY(i) * 0.92, c.getZ(i) * 0.36);
    put(bit); spin = null;
    cable([[0.012, y + 0.018, z - 0.020], [0.030, -0.186, 0.172], [0.034, -0.172, 0.150], [0.030, -0.158, 0.135]]);
  }

  for (let i = 0; i < count('crystals', 6); i++) {   // Resonanzkristalle in Messingfassungen neben dem Tank
    const s = i % 2 ? 1 : -1, a = s * 0.53, z = 0.046 - Math.floor(i / 2) * 0.062, tall = 0.036 + 0.006 * ((i * 2) % 3), lean = [0, 0, -a], at = (out) => on(z, a, out);
    plate(z, a, 0.034, 0.034);
    add(lathe([[0.0145, 0.006], [0.0150, 0.014], [0.0125, 0.020], [0.0105, 0.019]], 14), brass, at(0), lean);
    add(cylinder(0.0090, 0.0072, tall, 6).toNonIndexed(), glow('#9a63ff', 1.15), at(0.012 + tall / 2), lean); add(new T.ConeGeometry(0.0090, 0.018, 6).toNonIndexed(), glow('#b98cff', 1.4), at(0.012 + tall + 0.009), lean);
    for (let k = 0; k < 3; k++) { const b = k * 2.094 + 0.5, n = V([Math.sin(a), Math.cos(a), 0]), side = V([Math.cos(a), -Math.sin(a), 0]).multiplyScalar(Math.cos(b) * 0.0105).add(V([0, 0, Math.sin(b) * 0.0105])); rod(V(at(0.014)).add(side).toArray(), V(at(0.014)).add(side.multiplyScalar(0.92)).addScaledVector(n, 0.020).toArray(), 0.0018, brass, 5); }
    if (i < 2) cable([on(z + 0.012, a, 0.004), on(z + 0.030, a * 0.90, 0.010), on(z + 0.040, a * 0.74, 0.002)], 0.0032, copper);
  }

  for (let i = 0; i < count('cooling', 3); i++) for (const s of [-1, 1]) {   // Kühler an den Flanken, mit Kupferrohren verbunden
    const a = s * 1.98, z = 0.048 - i * 0.056, turn = [0, 0, -a];
    box(0.062, 0.012, 0.044, dark, on(z, a, 0.004), turn);
    for (let k = 0; k < 6; k++) { const spot = V(on(z, a, 0.013)).add(V([Math.cos(a), -Math.sin(a), 0]).multiplyScalar(s * (k - 2.5) * 0.0098)); box(0.0032, 0.016, 0.039, k % 2 ? glow('#59b8e8', 1.15) : steel, spot.toArray(), turn, 0.001); }
    for (const k of [-1, 1]) { const p = V(on(z, a, 0.010)).add(V([Math.cos(a), -Math.sin(a), 0]).multiplyScalar(k * 0.031)); rod([p.x, p.y, z - 0.019], [p.x, p.y, z + 0.019], 0.0042, copper, 8); }
    if (i) for (const k of [-1, 1]) { const p = V(on(z, a, 0.010)).add(V([Math.cos(a), -Math.sin(a), 0]).multiplyScalar(k * 0.031)); rod([p.x, p.y, z + 0.018], [p.x, p.y, z + 0.040], 0.0034, copper, 7); }
    else cable([V(on(z, a, 0.010)).add(V([Math.cos(a), -Math.sin(a), 0]).multiplyScalar(s * 0.031)).add(V([0, 0, 0.019])).toArray(), on(z + 0.026, s * 2.28, 0.010), on(z + 0.018, s * 2.42, -0.004)], 0.0038, copper);
  }

  for (let i = 0; i < count('growth', 3); i++) {   // Nährstoff-Flaschen am Bauch hinter dem Korb
    const x = [0, -0.046, 0.046][i], y = -0.174 + Math.abs(x) * 0.22, z = -0.198;
    add(new T.CapsuleGeometry(0.0165, 0.052, 5, 14), glow('#45c85a', 1.05), [x, y, z], along);
    for (const k of [-1, 1]) add(lathe([[0.0175, -0.007], [0.0185, 0], [0.0175, 0.007]], 16), steel, [x, y, z + k * 0.022], along);
    add(cylinder(0.0062, 0.0085, 0.012, 10), brass, [x, y, z + 0.046], along); add(cylinder(0.0035, 0.0035, 0.018, 6), brass, [x, y, z + 0.050], [0, 0, PI / 2]);
    rod([x * 0.9, y + 0.014, z + 0.004], [x * 0.75, -Math.sqrt(0.142 ** 2 - x * x * 0.56) + 0.008, z + 0.004], 0.0075, dark, 8);
    cable([[x, y, z + 0.052], [x * 0.95, y + 0.006, z + 0.066], [x * 0.7, -0.160, -0.128]], 0.0040);
  }

  for (let i = 0; i < count('tuner', 2); i++) {   // Stimmgabel, die zweite Stufe bringt eine kleinere dazu
    const x = -0.088, z = -0.142 - i * 0.034, k = i ? 0.72 : 1, a = -0.62, foot = on(z, a, 0), bright = '#c9d8e0';
    plate(z, a, 0.026, 0.026); add(lathe([[0.009, 0], [0.0095, 0.012], [0.006, 0.020]], 12), brass, [x, foot[1] + 0.004, z]);
    const y = foot[1] + 0.018, gap = 0.0125 * k; rod([x, y, z], [x, y + 0.034 * k, z], 0.0042, bright, 9);
    add(new T.TorusGeometry(gap, 0.0050 * k, 8, 14, PI), bright, [x, y + 0.034 * k + gap, z], [0, 0, PI]);
    for (const s of [-1, 1]) { rod([x + s * gap, y + 0.034 * k + gap, z], [x + s * gap, y + (0.100 * k) + gap, z], 0.0050 * k, bright, 9); add(new T.SphereGeometry(0.0062 * k, 9, 6), bright, [x + s * gap, y + 0.100 * k + gap, z]); }
  }

  if (has('beacons')) {   // Funkschüssel auf einem Mast, sie sucht den Himmel ab
    const a = 0.62, z = -0.148, x = 0.088, foot = on(z, a, 0)[1], y = 0.226;
    plate(z, a, 0.030, 0.030); rod([x, foot, z], [x, y - 0.014, z], 0.0052, steel, 9); rod(on(z + 0.026, 0.50, 0), [x, y - 0.045, z], 0.0032, steel, 6);
    for (let i = 0; i < count('beacons', 4); i++) add(lathe([[0.005, -0.0035], [0.0105, -0.002], [0.0105, 0.002], [0.005, 0.0035]], 14), i % 2 ? '#c8c2b4' : '#b8432e', [x, foot + 0.022 + i * 0.0105, z]);
    spin = [-0.7, x, z];
    add(lathe([[0, -0.012], [0.010, -0.012], [0.011, 0.004], [0, 0.006]], 12), dark, [x, y - 0.004, z]);
    const dish = lathe([[0, 0], [0.016, 0.0022], [0.030, 0.0085], [0.040, 0.0170], [0.0412, 0.0162], [0.031, 0.0060], [0.016, -0.0016], [0, -0.004]], 24).rotateX(1.05).translate(x, y + 0.010, z - 0.001); put(part(dish, '#aeb9bd'));
    const face = new T.Vector3(0, 1, 0).applyAxisAngle(new T.Vector3(1, 0, 0), 1.05), root = V([x, y + 0.010, z]), tip = root.clone().addScaledVector(face, 0.032);
    for (let i = 0; i < 3; i++) { const b = i * 2.094, rim = V([Math.cos(b) * 0.034, 0.012, Math.sin(b) * 0.034]).applyAxisAngle(new T.Vector3(1, 0, 0), 1.05).add(root); rod(rim.toArray(), tip.toArray(), 0.0014, steel, 5); }
    add(new T.SphereGeometry(0.0052, 10, 7), glow('#ff6a4f', 1.6), tip.toArray());
    spin = null; cable([[x - 0.004, y - 0.030, z], [x - 0.016, y - 0.052, z + 0.014], on(z + 0.034, 0.42, 0.004)], 0.0030);
  }

  if (has('fast_forward')) {   // Schwungrad hinter dem Tank, jede Stufe bekommt mehr Speichen
    const y = 0.196, z = -0.196, spokes = 3 + count('fast_forward', 4);
    rod([0, 0.180, -0.166], [0, y, z + 0.014], 0.0065, steel, 9); for (const s of [-1, 1]) { rod(on(z + 0.013, s * 0.34, -0.004), [s * 0.006, y, z + 0.013], 0.0040, dark, 7); }
    add(cylinder(0.0085, 0.0085, 0.012, 12), dark, [0, y, z + 0.012], along);
    spin = [1.7, 0, y];
    ring(0.036, 0.0048, brass, [0, y, z], undefined, PI * 2, 30); add(cylinder(0.0085, 0.0085, 0.013, 12), brass, [0, y, z], along); add(cylinder(0.0035, 0.0035, 0.018, 8), steel, [0, y, z - 0.002], along);
    for (let i = 0; i < spokes; i++) { const a = i / spokes * PI * 2; rod([Math.cos(a) * 0.007, y + Math.sin(a) * 0.007, z], [Math.cos(a) * 0.034, y + Math.sin(a) * 0.034, z], 0.0026, brass, 6); }
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.4; add(cylinder(0.0062, 0.0062, 0.012, 10), copper, [Math.cos(a) * 0.036, y + Math.sin(a) * 0.036, z], along); }
    spin = null;
  }

  if (has('sonar')) {   // Lotkuppel hinter dem Bohrer, jede Stufe bringt zwei weitere Schallköpfe
    const y = -0.182, z = 0.112;
    add(lathe([[0.030, 0.026], [0.046, 0.016], [0.0485, 0.006], [0.0485, -0.004], [0.044, -0.008]], 24), dark, [0, y, z]); ring(0.0455, 0.0030, brass, [0, y - 0.006, z], along, PI * 2, 26);
    add(new T.SphereGeometry(0.0415, 22, 8, 0, PI * 2, 0, PI / 2), glow('#2fb8a4', 0.95), [0, y - 0.006, z], [PI, 0, 0], [1, 0.78, 1]);
    for (const k of [0.25, 0.62]) ring(0.0415 * Math.cos(k * 1.4), 0.0016, dark, [0, y - 0.006 - 0.0324 * Math.sin(k * 1.4), z], along, PI * 2, 24);
    for (let i = 0; i < 8; i++) { const a = i * PI / 4 + 0.2; add(cylinder(0.0024, 0.0024, 0.004, 6), brass, [Math.cos(a) * 0.0487, y + 0.001, z + Math.sin(a) * 0.0487], [0, 0, PI / 2]); }
    for (let i = 0; i < count('sonar', 4) - 1; i++) for (const s of [-1, 1]) { const q = z + 0.026 - i * 0.026, x = s * 0.066; rod([s * 0.046, y + 0.004, q], [x, y - 0.002, q], 0.0038, steel, 7); add(cylinder(0.0088, 0.0088, 0.014, 12), dark, [x, y - 0.006, q]); add(new T.SphereGeometry(0.0070, 10, 6), glow('#48e0c8', 1.3), [x, y - 0.014, q]); }
  }

  if (has('fleet')) {   // Leine vom Mast zur Heckflosse, je Drohne der Flotte ein Signalwimpel
    const from = V([0.020, 0.324, -0.088]), to = V([0.001, 0.196, -0.338]), at = (t) => from.clone().lerp(to, t).add(V([0, -0.030 * Math.sin(PI * t), 0]));
    add(new T.TubeGeometry(new T.CatmullRomCurve3([0, 0.2, 0.4, 0.6, 0.8, 1].map(at)), 24, 0.0016, 5), '#cfc6b0'); for (const p of [from, to]) add(new T.SphereGeometry(0.0055, 9, 6), brass, p.toArray());
    for (let i = 0; i < count('fleet', 6); i++) {
      const p = at(0.13 + i * 0.148), tone = ['#c9402f', '#e2c23c', '#3a78c2', '#e8e2d2', '#3f9a5c', '#e07a2c'][i];
      const flag = new T.BufferGeometry(), long = 0.030, wide = 0.0115, q = [];
      for (const side of [-1, 1]) for (let k = 0; k < 4; k++) { const f = (t) => [0.004 * Math.sin(t * 5 + i) * t, -t * long], a = f(k / 4), b = f((k + 1) / 4), wa = wide * (1 - k / 4 * 0.9), wb = wide * (1 - (k + 1) / 4 * 0.9), c = [[a[0], a[1], wa], [a[0], a[1], -wa], [b[0], b[1], wb], [b[0], b[1], -wb]]; q.push(...(side > 0 ? [c[0], c[2], c[1], c[1], c[2], c[3]] : [c[0], c[1], c[2], c[1], c[3], c[2]]).flat()); }
      flag.setAttribute('position', new T.Float32BufferAttribute(q, 3)); flag.computeVertexNormals(); add(flag, tone, p.toArray(), [-0.45, 0, 0]);
    }
  }

  if (has('lookout')) {   // Doppelkamera am Mast, sie schaut sich um
    const y = 0.300; spin = [-9, 0.020, -0.080];
    add(cylinder(0.0125, 0.0125, 0.020, 14), brass, [0.020, y, -0.080]); box(0.040, 0.019, 0.026, dark, [0.020, y, -0.058]);
    for (const s of [-1, 1]) { add(lathe([[0.0085, -0.010], [0.0095, 0.008], [0.0105, 0.012], [0.0080, 0.0125]], 14), steel, [0.020 + s * 0.0105, y, -0.040], along); add(new T.SphereGeometry(0.0080, 12, 6, 0, PI * 2, 0, PI / 2), glow('#2fa8d8', 1.2), [0.020 + s * 0.0105, y, -0.031], along, [1, 0.5, 1]); }
    spin = null;
  }

  for (let i = 0; i < count('mussels', 3); i++) for (const s of [-1, 1]) {   // Perlen in Messingkrallen außen an den Kufen
    const x = s * 0.166, y = -0.158, z = 0.078 - i * 0.050;
    box(0.010, 0.022, 0.026, dark, [x - s * 0.003, y, z]); add(lathe([[0.0065, 0], [0.0125, 0.005], [0.0135, 0.010]], 14), brass, [x, y, z], [0, 0, -s * PI / 2]);
    add(new T.SphereGeometry(0.0125, 16, 11), '#e9d8d6', [x + s * 0.0145, y, z]);
    for (let k = 0; k < 4; k++) { const a = k * PI / 2 + PI / 4, c = Math.cos(a) * 0.0128, n = Math.sin(a) * 0.0128; rod([x + s * 0.007, y + c, z + n], [x + s * 0.021, y + c * 0.82, z + n * 0.82], 0.0016, brass, 5); }
  }

  /** Auf den Flossen: s = Seite, x nach außen, y über dem Blech, z nach vorn */
  const wing = (g, color, s, [x, y, z], turn = [0, 0, 0]) => { const m = part(g, color, { at: [x * s, y + 0.011, z], turn }); m.applyMatrix4(new T.Matrix4().compose(V([s * 0.2, 0, -0.17]), new T.Quaternion().setFromEuler(new T.Euler(0, s * 0.3, s * -0.1)), V([1, 1, 1]))); put(m); };
  if (has('market')) {   // Peilrahmen für den Handelsfunk auf der rechten Flosse, je Stufe ein Ring mehr
    wing(new T.RoundedBoxGeometry(0.034, 0.012, 0.030, 1, 0.003), dark, 1, [0, 0.005, 0.004]); wing(cylinder(0.0045, 0.0060, 0.022, 10), steel, 1, [0, 0.020, 0.004]);
    for (const [i, r] of [0.029, 0.021, 0.013].slice(0, count('market', 3)).entries()) wing(new T.TorusGeometry(r, 0.0026, 7, 26), brass, 1, [0, 0.060, 0.004], [0, i * 0.5, 0]);
    wing(cylinder(0.0020, 0.0020, 0.060, 6), steel, 1, [0, 0.060, 0.004]); wing(new T.SphereGeometry(0.0050, 10, 7), glow('#ffc94a', 1.3), 1, [0, 0.0935, 0.004]);
    for (const k of [-1, 1]) wing(cylinder(0.0028, 0.0028, 0.004, 6), brass, 1, [k * 0.012, 0.012, 0.004]);
  }
  if (has('workshop')) {   // Werkzeug, auf der linken Flosse festgeklemmt
    const tools = [
      () => { wing(new T.RoundedBoxGeometry(0.062, 0.006, 0.011, 1, 0.002), steel, -1, [0, 0.008, 0.030]); wing(new T.TorusGeometry(0.0105, 0.0042, 7, 16, 4.7), steel, -1, [0.040, 0.008, 0.030], [PI / 2, 0, 0.8]); wing(new T.TorusGeometry(0.0080, 0.0036, 7, 16), steel, -1, [-0.036, 0.008, 0.030], [PI / 2, 0, 0]); },
      () => { wing(cylinder(0.0075, 0.0085, 0.036, 10), '#b8432e', -1, [-0.020, 0.010, 0.004], [0, 0, PI / 2]); wing(cylinder(0.0032, 0.0032, 0.044, 8), steel, -1, [0.020, 0.010, 0.004], [0, 0, PI / 2]); wing(new T.BoxGeometry(0.010, 0.0022, 0.0085), steel, -1, [0.044, 0.010, 0.004]); },
      () => { wing(cylinder(0.0048, 0.0058, 0.066, 9), '#7d5a38', -1, [-0.004, 0.009, -0.024], [0, 0, PI / 2]); wing(new T.RoundedBoxGeometry(0.015, 0.014, 0.034, 1, 0.003), dark, -1, [0.034, 0.010, -0.024]); },
    ];
    for (const tool of tools.slice(0, count('workshop', 3))) tool();
    for (const x of [-0.012, 0.012]) { wing(new T.RoundedBoxGeometry(0.0060, 0.0035, 0.084, 1, 0.0015), dark, -1, [x, 0.0195, 0.002]); for (const z of [-0.041, 0.045]) wing(cylinder(0.0032, 0.0032, 0.020, 6), brass, -1, [x, 0.011, z]); }
  }
  return parts;
}
