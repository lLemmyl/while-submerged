// Was an der Meridian mit viel Liebe gebaut ist: die drehende Sonarschüssel, die beiden Suchscheinwerfer und die aufgeschweißten Flicken.
// Maße und Richtungen wie am Boot: x zum Bug, y nach oben, z zur Kamera.
import * as T from '../vendor/three.js';
import { ball, box, brass, can, cream, dark, orange, ring, steel, V } from './forms.js';
import { part, random, strut, weld } from './models.js';
import { tube } from './nature.js';
import { uniforms } from './shaders.js';

const PI = Math.PI, flat = [PI / 2, 0, 0], rubber = '#1c2226';
const lathe = (rows, sides = 28) => new T.LatheGeometry(rows.map(([r, y]) => new T.Vector2(r, y)), sides);
const one = (parts) => weld(T.mergeGeometries(parts.map((g) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); return g; })));
const bolts = (n, r, y, size = 0.013) => Array.from({ length: n }, (_, i) => { const a = i / n * PI * 2 + 0.3; return part(new T.CylinderGeometry(size, size, size, 6), brass, { at: [Math.cos(a) * r, y, Math.sin(a) * r] }); });

// ------------------------------------------------------------------------------------------------ Sonarschüssel
export const DISH = [-0.78, 1.16, -0.02];   // die Achse, um die sie sich dreht: auf dem Deck hinter dem Turm, dort ist rundherum Platz
/** Sockel mit Motor, er dreht sich nicht mit */
export function dishMount() {
  const [x, y, z] = DISH;
  const p = [lathe([[0.17, -0.40], [0.17, -0.345], [0.155, -0.325], [0.085, -0.31], [0.070, -0.20], [0.070, -0.13], [0.098, -0.115], [0.104, -0.10], [0.104, -0.03], [0.092, -0.012], [0, -0.012]])].map((g) => part(g, dark, { at: DISH }));
  for (const g of bolts(8, 0.135, -0.323)) p.push(g.translate(x, y, z));
  for (let i = 0; i < 3; i++) p.push(ring(0.106, 0.006, steel, [x, y - 0.088 + i * 0.022, z], flat));   // Kühlrippen des Motors
  p.push(box(0.075, 0.09, 0.055, '#5d6d73', [x + 0.10, y - 0.23, z + 0.03]), ball(0.012, '#d9a441', [x + 0.10, y - 0.205, z + 0.062]), tube([V(x + 0.10, y - 0.28, z + 0.03), V(x + 0.13, y - 0.33, z + 0.05), V(x + 0.24, y - 0.355, z + 0.04), V(x + 0.36, y - 0.37, z + 0.02)], 0.011, 0.011, rubber, rubber, 6, 12));
  return p;
}
/** Die Schüssel selbst: ein Blech mit Dicke, vorn hell, hinten mit Rippen und Nabe, davor der Empfänger auf drei Beinen */
export function dishHead() {
  const R = 0.285, deep = 0.085, bowl = (r) => deep * (r / R) ** 2, tilt = -1.32, middle = V(0, 0.30, 0.075);
  const set = (g) => g.rotateX(-tilt).translate(middle.x, middle.y, middle.z);   // die Schale schaut nach vorn und ein wenig nach oben
  const front = [], back = []; for (let i = 0; i <= 9; i++) { const r = R * i / 9; front.push([r, bowl(r)]); back.push([r, bowl(r) - 0.016 - 0.010 * (1 - i / 9)]); }
  const p = [set(part(lathe(front, 40), cream)), set(part(lathe(back.reverse(), 40), '#7f8d92')), set(part(new T.TorusGeometry(R, 0.0125, 8, 44), steel, { at: [0, deep - 0.007, 0], turn: flat }))];
  for (const r of [0.10, 0.19]) p.push(set(part(new T.TorusGeometry(r, 0.0022, 4, 34), '#8a8f88', { at: [0, bowl(r) + 0.001, 0], turn: flat })));   // Fugen der Bleche
  for (let i = 0; i < 8; i++) {   // Rippen auf der Rückseite, Nieten am Rand
    const a = i * PI / 4, c = Math.cos(a), s = Math.sin(a), at = (r, down) => [c * r, bowl(r) - 0.026 - down, s * r];
    p.push(set(strut(at(0.055, 0.030), at(0.17, 0.012), 0.0095, steel, 7, 0.008)), set(strut(at(0.17, 0.012), at(0.272, -0.004), 0.008, steel, 7, 0.0055)), set(part(new T.SphereGeometry(0.0075, 8, 5), brass, { at: [c * 0.262, bowl(0.262) + 0.002, s * 0.262] })));
  }
  p.push(set(part(new T.TorusGeometry(0.165, 0.0075, 6, 32), steel, { at: [0, bowl(0.165) - 0.042, 0], turn: flat })), set(can(0.066, 0.052, 0.050, dark, [0, -0.046, 0])));
  const horn = [0, 0.235, 0]; for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.52; p.push(set(strut([Math.cos(a) * 0.235, bowl(0.235), Math.sin(a) * 0.235], [Math.cos(a) * 0.018, horn[1], Math.sin(a) * 0.018], 0.0070, steel, 7))); }
  p.push(set(part(lathe([[0, 0.055], [0.022, 0.050], [0.026, 0.020], [0.024, 0], [0.036, -0.030], [0.030, -0.031], [0, -0.016]], 18), orange, { at: horn })), set(part(new T.TorusGeometry(0.0265, 0.004, 6, 20), dark, { at: [0, horn[1] + 0.022, 0], turn: flat })));
  // Drehteller und Gabel
  p.push(can(0.088, 0.094, 0.030, steel, [0, 0.006, 0], [0, 0, 0], 26), ring(0.090, 0.005, brass, [0, 0.022, 0], flat));
  for (const s of [-1, 1]) p.push(box(0.022, 0.20, 0.050, dark, [s * 0.066, 0.115, -0.012], [0.12, 0, 0], 0.006), strut([s * 0.066, 0.205, 0.000], [s * 0.030, 0.283, 0.028], 0.017, dark, 8, 0.013), can(0.020, 0.020, 0.018, brass, [s * 0.078, 0.200, 0.000], [0, 0, PI / 2], 12));
  p.push(box(0.110, 0.055, 0.055, '#5d6d73', [0, 0.080, -0.045], [0, 0, 0], 0.008), tube([V(0.03, 0.10, -0.07), V(0.04, 0.18, -0.09), V(0.02, 0.25, -0.03)], 0.007, 0.007, rubber, rubber, 5, 10));
  return one(p);
}

// ------------------------------------------------------------------------------------------------ Suchscheinwerfer
/** Drehpunkte am Turm: einer vorn, einer hinten auf einer Konsole */
export const LAMPS = [[0.84, 1.93, 0.285], [-0.30, 1.86, 0.30]];
export function lampMounts() {
  const p = [], [[ax, ay, az], [bx, by, bz]] = LAMPS;
  p.push(can(0.055, 0.075, 0.03, dark, [ax, 1.585, az - 0.045]), strut([ax, 1.57, az - 0.045], [ax, ay - 0.115, az], 0.030, steel, 12, 0.026), strut([ax - 0.12, 1.57, az - 0.030], [ax, ay - 0.17, az], 0.012, steel, 7));
  p.push(strut([-0.16, 1.36, 0.10], [bx, 1.42, bz - 0.01], 0.026, dark, 10), strut([-0.18, 1.12, 0.12], [bx, 1.42, bz - 0.01], 0.018, dark, 8), ball(0.034, dark, [bx, 1.42, bz - 0.01]), strut([bx, 1.42, bz - 0.01], [bx, by - 0.115, bz], 0.028, steel, 12, 0.026), box(0.09, 0.11, 0.03, dark, [-0.155, 1.36, 0.105], [0, 0.75, 0], 0.008));
  for (const [x, y, z] of LAMPS) p.push(can(0.040, 0.034, 0.03, brass, [x, y - 0.115, z], [0, 0, 0], 18));
  p.push(tube([V(ax, ay - 0.15, az + 0.026), V(ax + 0.05, 1.64, az + 0.03), V(ax + 0.02, 1.50, az - 0.02)], 0.009, 0.009, rubber, rubber, 5, 10), tube([V(bx, by - 0.16, bz + 0.026), V(bx - 0.03, 1.50, bz + 0.05), V(bx + 0.10, 1.40, bz - 0.06), V(-0.14, 1.30, 0.13)], 0.009, 0.009, rubber, rubber, 5, 14));
  return p;
}
/** Kopf eines Scheinwerfers, er schaut nach +z. Der Drehpunkt liegt im Nullpunkt */
export function lampHead() {
  const p = [part(lathe([[0, -0.115], [0.040, -0.112], [0.062, -0.090], [0.076, -0.050], [0.100, 0.020], [0.104, 0.085], [0.096, 0.088], [0.090, 0.060]], 28), brass, { turn: flat }), ring(0.102, 0.0105, dark, [0, 0, 0.086]), ring(0.079, 0.006, dark, [0, 0, -0.045]), ring(0.092, 0.005, dark, [0, 0, -0.008])];
  for (let i = 0; i < 5; i++) p.push(box(0.010, 0.030, 0.055, dark, [(i - 2) * 0.020, 0.062 + 0.010 * (1 - Math.abs(i - 2) / 2), -0.062], [0.35, 0, 0], 0.002));   // Kühlrippen
  for (let i = 0; i < 3; i++) { const x = (i - 1) * 0.046; p.push(strut([x, -Math.sqrt(0.0092 - x * x), 0.093], [x, Math.sqrt(0.0092 - x * x), 0.093], 0.0042, dark, 6)); }   // Gitter
  for (let i = 0; i < 6; i++) { const a = i * PI / 3 + 0.3; p.push(part(new T.CylinderGeometry(0.0065, 0.0065, 0.012, 6), steel, { at: [Math.cos(a) * 0.104, Math.sin(a) * 0.104, 0.094], turn: flat })); }
  for (const s of [-1, 1]) p.push(can(0.018, 0.018, 0.024, steel, [s * 0.103, 0, 0], [0, 0, PI / 2], 12), strut([s * 0.112, 0.004, 0], [s * 0.112, -0.075, 0], 0.0115, dark, 8), strut([s * 0.112, -0.075, 0], [0, -0.106, 0], 0.0115, dark, 8));   // Bügel
  p.push(strut([0, 0.02, -0.112], [0, 0.03, -0.165], 0.008, dark, 7), ball(0.014, '#b8432e', [0, 0.031, -0.168]));
  return one(p);
}
export const lampGlass = () => one([part(new T.SphereGeometry(0.093, 26, 8, 0, PI * 2, 0, PI / 2), '#fff2cf', { at: [0, 0, 0.066], turn: flat, scale: [1, 0.20, 1] })]);
/** Was man durch das Glas sieht: der blanke Spiegel, in seiner Mitte die Fassung */
export function lampMirror() {
  const bowl = part(lathe([[0.0935, 0.062], [0.0900, 0.050], [0.0820, 0.022], [0.0690, -0.008], [0.0520, -0.034], [0.0330, -0.051], [0.0150, -0.059], [0, -0.060]], 40), '#dfe3e0', { turn: flat });
  return one([bowl, part(new T.CylinderGeometry(0.0150, 0.0190, 0.030, 16), brass, { at: [0, 0, -0.046], turn: flat }), ring(0.0935, 0.0045, dark, [0, 0, 0.064])]);
}
/** Die Glühlampe darin */
export const lampBulb = () => one([part(new T.SphereGeometry(0.0200, 20, 14), '#fff2cf', { at: [0, 0, -0.010], scale: [1, 1, 1.25] })]);
const REACH = 9;
/** Lichtkegel entlang +z, nach hinten immer schwächer. In den Farben steckt die Stärke, das Material ist shine() in meridian.js */
export function lampBeam() {
  const g = new T.CylinderGeometry(0.085, 0.95, REACH, 40, 22, true).translate(0, -REACH / 2, 0).rotateX(-PI / 2).translate(0, 0, 0.09), p = g.attributes.position, tone = [];
  for (let i = 0; i < p.count; i++) { const k = 2.4 * Math.max(0, 1 - p.getZ(i) / REACH) ** 1.7 + 0.02; tone.push(k, k * 0.93, k * 0.74); }
  g.setAttribute('color', new T.Float32BufferAttribute(tone, 3)); g.deleteAttribute('uv');
  return g;
}

const at = V(0, 0, 0), to = V(0, 0, 0), way = V(0, 0, 0);
/** Lässt beide Köpfe langsam über die Baustelle schwenken und sagt den Shadern, wohin ihr Licht fällt. site, plan: Orte auf dem Meeresgrund [x, z] */
export function sweep(heads, on, time, group, site, plan, reduced, cheap, high = 0) {
  const lights = uniforms.uSpot.value, ways = uniforms.uSpotWay.value, scale = group.scale.x;
  heads.forEach((head, i) => {
    head.visible = on;
    lights[i].w = 0;
    if (!on) return;
    const t = reduced ? 0.6 : time, slow = Math.sin(t * 0.19 + i * 2.1), up = Math.sin(t * 0.133 + i * 1.3);
    // Der vordere sucht zwischen den Ballons über dem Bauplatz, der hintere wandert vom Bauplan über den Grund
    if (i === 0) to.set(site[0] + 0.35 + 2.3 * slow, 2.0 + 1.2 * up, site[1] + 1.3 + 0.7 * Math.sin(t * 0.11)); else to.set(plan[0] + 0.4 + 1.9 * slow, 0.55 + 0.45 * up, plan[1] + 0.5 + 0.8 * Math.sin(t * 0.16 + 1));
    group.localToWorld(to); if (high > 0) to.lerp(head.parent.localToWorld(way.set(24, 3.4 + 1.6 * up - i, 5 * slow)), high);   // beim Auftauchen leuchten sie voraus, nicht quer über den eigenen Rumpf
    head.lookAt(to); head.getWorldPosition(at);
    if (cheap) return;
    way.subVectors(to, at).normalize(); lights[i].set(at.x, at.y, at.z, 1 / (scale * scale)); ways[i].copy(way);
  });
}

// ------------------------------------------------------------------------------------------------ Flicken
/** Aufgeschweißtes Blech, das der Rundung des Rumpfs folgt. skin(x, a, out): Punkt auf dem Rumpf. shape: [Mitte x, Mitte a, halbe Breite, halbe Höhe, Farbe, Saat] */
export function patch(skin, [x, a, wide, high, color, seed]) {
  const rnd = random(seed), corner = Array.from({ length: 4 }, () => 0.86 + rnd() * 0.18), lean = (rnd() - 0.5) * 0.16, cut = Math.floor(rnd() * 4), radius = 0.8, parts = [];
  /** Umriss: ein Rechteck mit runden Ecken, jede ein wenig anders, eine davon abgeschnitten */
  const edge = (turn, k) => { const c = Math.cos(turn), s = Math.sin(turn), q = Math.floor(((turn / (PI / 2)) % 4 + 4) % 4), m = q === cut ? 1.6 : 6, r = (1 / (Math.abs(c) ** m + Math.abs(s) ** m) ** (1 / m)) * (0.94 + 0.06 * corner[q]) * k, u = r * c * wide, v = r * s * high; return [u * Math.cos(lean) - v * Math.sin(lean), u * Math.sin(lean) + v * Math.cos(lean)]; };
  const on = ([u, v], out) => skin(x + u, a + v / radius, out), N = 64, rows = [[0, 0.020], [0.35, 0.021], [0.70, 0.020], [0.93, 0.020], [1, 0.014], [1.012, -0.004]], position = [], colors = [], index = [], base = new T.Color(color), tone = new T.Color(), rust = new T.Color('#6a3a22');
  rows.forEach(([k, out], j) => { for (let i = 0; i <= N; i++) {
    const turn = i / N * PI * 2, spot = edge(turn, k), dent = 0.004 * Math.sin(spot[0] * 21 + seed) * Math.sin(spot[1] * 17 + seed * 2);
    position.push(...on(spot, out + dent)); const old = 0.5 + 0.5 * Math.sin(spot[0] * 13 + seed * 3) * Math.sin(spot[1] * 19 + seed); tone.copy(base).multiplyScalar(0.86 + 0.24 * old).lerp(rust, k > 0.9 ? 0.45 : 0.22 * old * old); colors.push(tone.r, tone.g, tone.b);
    if (j < rows.length - 1 && i < N) { const q = j * (N + 1) + i, p = q + N + 1; index.push(q, q + 1, p, q + 1, p + 1, p); }
  } });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(position, 3)); g.setAttribute('color', new T.Float32BufferAttribute(colors, 3)); g.setIndex(index); g.computeVertexNormals();
  const smooth = g.attributes.normal; for (let i = 0; i < 4 * (N + 1); i++) { const turn = (i % (N + 1)) / N * PI * 2, q = a + edge(turn, rows[Math.floor(i / (N + 1))][0])[1] / radius; smooth.setXYZ(i, 0, -Math.cos(q), -Math.sin(q)); }   // innen folgt es genau der Rundung
  const sheet = g.toNonIndexed(), n = sheet.attributes.normal, spot = skin(x, a, 0); if (n.getY(9) * spot[1] + n.getZ(9) * spot[2] < 0) { for (const name of ['position', 'normal', 'color']) { const d = sheet.attributes[name].array; for (let i = 0; i < d.length; i += 9) for (let k = 3; k < 6; k++) [d[i + k], d[i + k + 3]] = [d[i + k + 3], d[i + k]]; } for (let i = 0; i < n.array.length; i++) n.array[i] *= -1; }
  parts.push(sheet);
  // Schweißnaht: eine Raupe aus vielen kleinen Tropfen, innen die Nieten
  const beads = Math.round((wide + high) * 250); for (let i = 0; i < beads; i++) { const turn = i / beads * PI * 2, [px, py, pz] = on(edge(turn, 1.02), 0.004), s = 0.0092 + 0.0022 * rnd(); parts.push(part(new T.SphereGeometry(s, 6, 4), ['#4e4f4d', '#5b4a3e', '#45484a'][i % 3], { at: [px, py, pz], scale: [1.2, 0.9, 1.2] })); }
  const rivets = Math.round((wide + high) * 38); for (let i = 0; i < rivets; i++) { const p = on(edge(i / rivets * PI * 2 + 0.1, 0.84), 0.021), up = on(edge(i / rivets * PI * 2 + 0.1, 0.84), 0.034); parts.push(strut(p, up, 0.0110, '#6d7678', 8, 0.0075)); }
  return parts;
}
