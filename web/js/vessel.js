// Das Schiff, das sie geschickt haben: ein Forschungsschiff mit Kran am Heck. Der Bug zeigt nach +x, die Wasserlinie liegt auf 0. Eine Einheit sind vier Meter.
import * as T from '../vendor/three.js';
import { ball, box, can, cream, orange, ring, steel } from './forms.js';
import { cylinder, part, strut, weld } from './models.js';
import { named } from './polish.js';
import { uniforms } from './shaders.js';

const navy = '#1d3b50', white = '#d9d6cc', keel = '#7c2a1d', deck = '#4a5a55', coal = '#1c262c', across = [0, 0, Math.PI / 2], clamp = T.MathUtils.clamp, LONG = 7.6;

/** Umriss: halbe Breite und Höhe der Bordwand an der Stelle t, 0 am Heck, 1 am Bug */
const breadth = (t) => 1.42 * Math.min(1, 0.86 + t * 0.6) * (1 - clamp((t - 0.62) / 0.38, 0, 1) ** 2.3), sheer = (t) => 0.92 + 0.10 * (1 - t) ** 2 + 0.72 * clamp((t - 0.60) / 0.10, 0, 1) * (0.70 + 0.55 * clamp((t - 0.7) / 0.3, 0, 1) ** 2);

function hull() {
  const n = 72, rows = 22, position = [], color = [], index = [], c = new T.Color();
  for (const s of [-1, 1]) for (let i = 0; i <= n; i++) for (let k = 0; k <= rows; k++) {
    const t = i / n, v = k / rows, top = sheer(t), y = -0.62 + (top + 0.62) * v, full = clamp((y + 0.62) / 0.75, 0, 1) ** 0.42, flare = clamp((t - 0.6) / 0.4, 0, 1), rake = 0.95 * flare ** 2 * (y - 0.1) * 0.62;   // der Bug lädt nach oben aus
    const z = breadth(t) * full * (1 - flare * 0.46 * (1 - v) ** 1.2);
    position.push(-LONG + 2 * LONG * t * 0.985 + rake, y, s * Math.max(z, 0.012));
    c.set(y < 0.10 ? keel : y < 0.17 ? white : v > 0.955 ? white : navy); const wear = 0.92 + 0.12 * Math.sin(t * 91 + v * 7) * Math.sin(t * 37 + 2); color.push(c.r * wear, c.g * wear, c.b * wear);
  }
  const row = rows + 1, one = (n + 1) * row;
  for (let side = 0; side < 2; side++) for (let i = 0; i < n; i++) for (let k = 0; k < rows; k++) { const a = side * one + i * row + k, b = a + row; index.push(...(side ? [a, b, a + 1, a + 1, b, b + 1] : [a, a + 1, b, b, a + 1, b + 1])); }
  for (let k = 0; k < rows; k++) index.push(k, one + k, k + 1, k + 1, one + k, one + k + 1);   // Heckspiegel
  const g = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(position, 3)).setAttribute('color', new T.Float32BufferAttribute(color, 3)); g.setIndex(index); g.computeVertexNormals();
  return g.toNonIndexed();
}
/** Das Deck liegt etwas unter der Bordkante */
function planks() {
  const position = [], color = [], c = new T.Color(deck);
  for (let i = 0; i < 40; i++) { const q = [i / 40, (i + 1) / 40].map((t) => [-LONG + 2 * LONG * t * 0.985, sheer(t) - 0.14, breadth(t) * 0.97]), [[a, h, w], [b, k, u]] = q; for (const p of [[a, h, -w], [a, h, w], [b, k, u], [a, h, -w], [b, k, u], [b, k, -u]]) { position.push(...p); color.push(c.r, c.g, c.b); } }
  const g = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(position, 3)).setAttribute('color', new T.Float32BufferAttribute(color, 3)); g.computeVertexNormals(); return g;
}

/** Name am Bug und die Tiefgangsmarken, weiß auf schwarz: links der Name, rechts die Zahlen */
function lettering() {
  const c = Object.assign(document.createElement('canvas'), { width: 1024, height: 512 }), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 512); g.fillStyle = '#fff'; g.textBaseline = 'middle';
  g.font = '700 150px "Arial Narrow", Arial, sans-serif'; g.textAlign = 'center'; g.fillText('HALCYON', 400, 262, 770);
  g.font = '700 46px "Arial Narrow", Arial, sans-serif'; [38, 36, 34, 32, 30, 28, 26].forEach((n, i) => { g.fillText(n, 905, 40 + i * 72); g.fillRect(948, 38 + i * 72, 34, 6); g.fillRect(948, 74 + i * 72, 18, 5); });
  const t = new T.CanvasTexture(c); t.anisotropy = 8; return t;
}
/** Was ein Anstrich auf See mitmacht, je Bildpunkt gerechnet: Schweißnähte, zwischen den Spanten eingefallenes Blech, Rostläufer, Salz, abgeriebener Lack */
const SEAWORN = /* glsl */`{
  vec3 q = vHull, w = abs(vOut); w /= w.x + w.y + w.z; float wall = smoothstep(0.55, 0.30, w.y), blue = smoothstep(0.006, 0.022, vColor.b - vColor.r) * step(q.y, 1.75) * wall, pale = smoothstep(0.22, 0.40, min(vColor.r, min(vColor.g, vColor.b)));
  float along = w.z > w.x ? q.x : q.z, near = smoothstep(26.0, 7.0, length(vViewPosition)); vec2 f = vec2(along, q.y);
  vec4 big = texture2D(tRock, f * vec2(0.21, 0.30) + 0.3), mid = texture2D(tRock, f * vec2(0.9, 1.1)), fine = texture2D(tRock, f * 4.3), run = texture2D(tRock, vec2(f.x * 3.1 + 0.02 * mid.a, f.y * 0.16 + 0.2)), drip = texture2D(tRock, vec2(f.x * 9.0, f.y * 0.31));
  vec2 size = mix(vec2(1.10, 0.62), vec2(1.62, 0.385), blue), cell = f / size; cell.x += 0.5 * mod(floor(cell.y), 2.0); vec2 e = (fract(cell) - 0.5) * size, gap = size * 0.5 - abs(e); float seam = min(gap.x, gap.y), wide = max(fwidth(seam), 0.0004), bead = smoothstep(0.0045 + wide, 0.0015, seam) * min(1.0, 0.006 / wide);
  float rib = fract(f.x / 0.162), tin = fract(sin(dot(floor(vec2(f.x / 0.162, cell.y)), vec2(12.9, 78.2))) * 43758.5);   // Spanten alle 65 Zentimeter
  vec3 tilt = vec3(w.z > w.x ? 1.0 : 0.0, 0.0, w.z > w.x ? 0.0 : 1.0) * (sin(rib * 6.2832) * (0.020 + 0.030 * tin) * wall + (mid.x - 0.5) * 0.05) + vec3(0.0, (mid.y - 0.5) * 0.05 + 0.10 * bead * sign(e.y) * step(gap.y, gap.x), 0.0) + (fine.xyz - 0.5) * 0.06 * near;
  normal = normalize(normal + normalMatrix * tilt);
  float streak = smoothstep(0.52, 0.78, run.a) * wall, tear = smoothstep(0.60, 0.80, drip.a) * smoothstep(0.42, 0.62, mid.a) * wall, eaten = smoothstep(0.60, 0.70, mid.a * 0.5 + fine.a * 0.5 + 0.10 * bead);
  vec3 c = diffuseColor.rgb; c *= 0.86 + 0.26 * big.a + 0.10 * (fine.a - 0.5); c = mix(c, c * 0.62 + vec3(0.010, 0.009, 0.007), streak * mix(0.55, 0.40, pale)); c = mix(c, c * vec3(1.25, 1.28, 1.25) + 0.010, smoothstep(0.55, 0.75, big.b) * blue * 0.5);
  c = mix(c, vec3(0.20, 0.070, 0.022) * (0.5 + fine.a), tear * mix(0.42, 0.24, pale)); c = mix(c, vec3(0.13, 0.042, 0.016) * (0.5 + 1.0 * fine.a), eaten * wall * mix(0.75, 0.22, pale)); c *= 1.0 - 0.30 * bead;
  float side = sign(q.z), at = side > 0.0 ? (q.x - 4.05) / 1.62 : (5.67 - q.x) / 1.62; vec2 tag = vec2(at * 0.78, (q.y - 0.90) / 0.62); float ink = 0.0;
  if (blue > 0.1 && tag.x > 0.0 && tag.x < 0.78 && tag.y > 0.0 && tag.y < 1.0) ink = texture2D(tName, tag).r;
  vec2 note = vec2(side > 0.0 ? (q.x - 0.62 * q.y * 0.35 - 6.62) / 0.24 : (6.86 - q.x + 0.62 * q.y * 0.35) / 0.24, (q.y - 0.22) / 0.86); if (q.x > 6.0 && w.y < 0.6 && note.x > 0.0 && note.x < 1.0 && note.y > 0.0 && note.y < 1.0) ink = max(ink, texture2D(tName, vec2(0.80 + 0.19 * note.x, note.y)).r);
  c = mix(c, vec3(0.62, 0.62, 0.58) * (0.72 + 0.36 * big.a), ink * (1.0 - 0.75 * eaten) * (1.0 - 0.35 * tear));
  float foot = smoothstep(0.75, 0.24, q.y + 0.25 * (run.a - 0.5)) * step(q.y, 1.0) * wall; c = mix(c, c * 0.66, foot * 0.7); c += vec3(0.020) * smoothstep(0.55, 0.80, fine.b) * smoothstep(0.2, 0.7, foot) * (1.0 - foot);   // unten nass, darüber ein Saum aus Salz
  diffuseColor.rgb = c; roughnessFactor = clamp(0.44 + 0.30 * mid.b + 0.30 * eaten + 0.12 * streak - 0.26 * foot - 0.12 * blue, 0.16, 0.95);
}`;
function seaworn(m) {
  m.onBeforeCompile = (s) => {
    s.uniforms.tRock = uniforms.tRock; s.uniforms.tName = { value: lettering() };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHull, vOut;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHull = position; vOut = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHull, vOut; uniform sampler2D tRock, tName; uniform mat3 normalMatrix;').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${SEAWORN}`);
  }; m.customProgramCacheKey = () => 'seaworn'; return m;
}

/** Tiefsee: dasselbe Schiff aus Platten, Relings und Fenstern (richpack/ship.py), dazu nur noch die Lampen */
function fineVessel(radar) {
  const paint = seaworn(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0 })), glass = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.06, metalness: 0.25 }), lamps = [], group = new T.Group();
  for (const s of [-1, 1]) { for (let i = 0; i < 7; i++) lamps.push(ball(0.022, '#ffd9a0', [-6.0 + i * 0.95, 1.30, s * 1.18])); for (let i = 0; i < 4; i++) lamps.push(ball(0.020, '#ffe2b4', [1.0 + i * 1.2, 1.98, s * 1.17])); }
  lamps.push(ball(0.045, '#fff4d8', [2.72, 5.15, 0]), ball(0.045, '#fff4d8', [7.10, 2.92, 0]), ball(0.040, '#ff3a26', [3.3, 3.2, -1.44]), ball(0.040, '#3dff8a', [3.3, 3.2, 1.44]));
  const bulbs = T.mergeGeometries(lamps.map((g) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); return q; }));
  group.add(new T.Mesh(named('yard-ship'), paint), new T.Mesh(named('yard-ship_glass'), glass), new T.Mesh(named('yard-ship_lit'), new T.MeshBasicMaterial({ vertexColors: true, color: new T.Color(1.5, 1.5, 1.5) })), new T.Mesh(bulbs, new T.MeshBasicMaterial({ vertexColors: true, color: new T.Color(3.4, 3.4, 3.4) })), radar);
  return { group, radar };
}

export function createVessel(fine) {
  const p = [hull(), planks()], light = [], glow = (g) => light.push(g);
  /** Ein Deckshaus mit einer Reihe Fenster rundherum. dim: nur jedes so vielte ist dunkel */
  const house = (x0, x1, y, h, w, { lit = 3, size = [0.17, 0.17], color = white } = {}) => {
    p.push(box(x1 - x0, h, w * 2, color, [(x0 + x1) / 2, y + h / 2, 0], [0, 0, 0], 0.07), box(x1 - x0 + 0.16, 0.045, w * 2 + 0.16, steel, [(x0 + x1) / 2, y + h + 0.01, 0], [0, 0, 0], 0.02));
    const many = Math.floor((x1 - x0 - 0.2) / (size[0] * 1.9));
    for (const s of [-1, 1]) for (let i = 0; i < many; i++) { const g = box(size[0], size[1], 0.02, (i * 7 + (s > 0 ? 3 : 0) + Math.round(y * 5)) % lit ? '#ffcf8a' : '#141c20', [x0 + 0.2 + size[0] / 2 + i * size[0] * 1.9, y + h * 0.56, s * (w + 0.004)], [0, 0, 0], 0.01); ((i * 7 + (s > 0 ? 3 : 0) + Math.round(y * 5)) % lit ? light : p).push(g); }
    for (let i = 0, n = Math.floor(w * 2 / 0.36); i < n; i++) (i % lit ? light : p).push(box(0.02, size[1], 0.18, i % lit ? '#ffcf8a' : '#141c20', [x1 + 0.004, y + h * 0.56, (i - (n - 1) / 2) * 0.36], [0, 0, 0], 0.01));
  };
  house(0.6, 5.0, 0.76, 1.26, 1.14); house(0.95, 4.35, 2.05, 0.62, 1.02);
  // Brücke: rundum Glas, leicht nach vorn geneigt, mit Nocken zu beiden Seiten
  p.push(box(2.0, 0.26, 2.9, white, [3.25, 2.84, 0], [0, 0, 0], 0.05), box(1.9, 0.34, 2.0, '#151f25', [3.22, 3.10, 0], [0, 0, 0], 0.05), box(2.15, 0.10, 2.3, white, [3.27, 3.32, 0], [0, 0, 0], 0.04));
  for (let i = 0; i < 9; i++) p.push(strut([4.16, 2.95, -0.98 + i * 0.245], [4.24, 3.28, -1.03 + i * 0.257], 0.016, white, 6)); for (const s of [-1, 1]) for (let i = 0; i < 7; i++) p.push(box(0.03, 0.34, 0.03, white, [2.42 + i * 0.28, 3.10, s * 1.01]));
  glow(box(1.75, 0.10, 1.85, '#ffb765', [3.22, 3.02, 0]));
  // Schornstein mit Band, Lüfter, Mast mit Radar und Lichtern
  for (const s of [-1, 1]) { p.push(part(cylinder(0.24, 0.29, 1.15, 26), orange, { at: [1.30, 3.20, s * 0.50], scale: [1.35, 1, 0.85], turn: [0, 0, 0.10] }), part(cylinder(0.262, 0.268, 0.24, 26), white, { at: [1.285, 3.35, s * 0.50], scale: [1.35, 1, 0.85], turn: [0, 0, 0.10] }), part(cylinder(0.20, 0.23, 0.12, 26), coal, { at: [1.22, 3.80, s * 0.50], scale: [1.35, 1, 0.85], turn: [0, 0, 0.10] })); }
  p.push(strut([2.75, 3.3, 0], [2.65, 5.6, 0], 0.075, white, 12, 0.035), strut([2.35, 3.3, 0.35], [2.67, 4.7, 0], 0.028, white, 8), strut([2.35, 3.3, -0.35], [2.67, 4.7, 0], 0.028, white, 8), box(0.10, 0.05, 1.5, white, [2.70, 4.45, 0]), box(0.08, 0.04, 0.9, white, [2.67, 5.0, 0]), can(0.012, 0.012, 1.0, coal, [2.64, 6.0, 0], [0, 0, 0], 6));
  for (const [y, z] of [[4.45, 0.66], [4.45, -0.66], [5.0, 0.4]]) p.push(can(0.010, 0.010, 0.55, coal, [2.69, y + 0.28, z], [0, 0, 0], 5)); p.push(ball(0.24, white, [2.05, 3.62, 0], [1, 1.05, 1]), ball(0.16, white, [3.75, 3.52, 0.62]));
  // Back: Ankerwinde, Poller, Reling. Achterdeck: Behälter, Taucherglocke, Kran, Ladebaum über dem Heck
  p.push(can(0.16, 0.16, 0.7, coal, [5.95, 1.82, 0], [Math.PI / 2, 0, 0]), box(0.5, 0.16, 0.9, steel, [5.95, 1.68, 0]), can(0.02, 0.03, 1.05, white, [7.05, 2.35, 0], [0, 0, 0], 8));
  for (const [x, z, color, w] of [[-0.55, 0.62, '#2f6d80', 1.5], [-0.55, -0.62, '#b8432e', 1.5], [-2.3, -0.66, cream, 1.3]]) { p.push(box(w, 0.62, 0.62, color, [x, 1.14, z], [0, 0, 0], 0.03)); for (let i = 0; i < 7; i++) p.push(box(0.03, 0.54, 0.65, color, [x - w / 2 + 0.12 + i * (w - 0.24) / 6, 1.14, z], [0, 0, 0], 0.01)); }
  p.push(ball(0.34, '#d8b23c', [-3.75, 1.22, 0.25]), ring(0.35, 0.03, coal, [-3.75, 1.22, 0.25], [Math.PI / 2, 0, 0]), can(0.10, 0.10, 0.10, coal, [-3.75, 1.58, 0.25]));
  p.push(can(0.24, 0.30, 0.9, orange, [-1.75, 1.35, 0.85]), box(0.46, 0.40, 0.42, white, [-1.75, 1.95, 0.85]), strut([-1.75, 2.05, 0.85], [-4.35, 3.15, 0.45], 0.10, orange, 10, 0.055), strut([-1.75, 2.30, 0.85], [-2.9, 2.66, 0.67], 0.035, steel, 8), strut([-4.35, 3.15, 0.45], [-4.35, 2.05, 0.45], 0.010, coal, 5), ball(0.06, orange, [-4.35, 2.02, 0.45]));
  for (const s of [-1, 1]) {
    p.push(strut([-6.55, 0.85, s * 1.02], [-7.35, 3.05, s * 0.78], 0.095, orange, 10), strut([-5.65, 0.85, s * 1.05], [-7.05, 2.35, s * 0.86], 0.05, steel, 8));
    p.push(part(new T.CapsuleGeometry(0.21, 0.72, 8, 20), '#d9622a', { at: [0.05, 2.02, s * 1.16], turn: across, scale: [1, 1, 0.9] }), part(new T.CapsuleGeometry(0.17, 0.42, 6, 16), '#e8e2d2', { at: [0.05, 2.17, s * 1.16], turn: across, scale: [1, 1, 0.8] }), strut([-0.35, 1.4, s * 1.0], [-0.35, 2.52, s * 1.10], 0.03, white, 6), strut([0.45, 1.4, s * 1.0], [0.45, 2.52, s * 1.10], 0.03, white, 6));
    for (let i = 0; i < 26; i++) { const t = 0.03 + i * 0.0225; p.push(strut([-LONG + 2 * LONG * t * 0.985, sheer(t) - 0.02, s * breadth(t) * 0.97], [-LONG + 2 * LONG * t * 0.985, sheer(t) + 0.22, s * breadth(t) * 0.97], 0.012, white, 4)); }
    p.push(strut([-LONG + 0.45, 1.24, s * breadth(0.03) * 0.97], [0.9, 1.14, s * breadth(0.57) * 0.97], 0.013, white, 4)); p.push(box(0.10, 0.30, 0.05, coal, [6.55, 1.10, s * 0.62], [0, s * -0.42, 0]));
    for (let i = 0; i < 9; i++) glow(ball(0.040, '#ffd9a0', [-6.2 + i * 0.85, 1.36, s * 1.16]));   // Decklichter
    glow(can(0.055, 0.055, 0.012, '#ffc878', [5.35, 0.78, s * 1.06], [Math.PI / 2, 0, 0]));
  }
  p.push(strut([-7.35, 3.05, -0.80], [-7.35, 3.05, 0.80], 0.095, orange, 10));
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const x = -5.6 + i * 1.15, t = (x + LONG) / (2 * LONG); (i % 3 ? light : p).push(can(0.060, 0.060, 0.02, i % 3 ? '#ffc878' : coal, [x, 0.56, s * (breadth(t) * 0.985 + 0.004)], [Math.PI / 2, 0, 0], 14)); }
  glow(ball(0.075, '#fff4d8', [2.72, 5.15, 0])); glow(ball(0.075, '#fff4d8', [7.05, 2.92, 0])); glow(ball(0.055, '#ff3a26', [3.3, 3.0, -1.47])); glow(ball(0.055, '#3dff8a', [3.3, 3.0, 1.47]));
  const clean = (list) => weld(T.mergeGeometries(list.map((g) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); return q; })));
  const group = new T.Group(), radar = new T.Mesh(clean([box(0.05, 0.09, 0.95, coal, [0, 0, 0]), can(0.03, 0.03, 0.14, coal, [0, -0.07, 0])]), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }));
  radar.position.set(2.98, 3.78, 0); if (fine) return fineVessel(radar);
  group.add(new T.Mesh(clean(p), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.1, side: T.DoubleSide })), new T.Mesh(clean(light), new T.MeshBasicMaterial({ vertexColors: true, color: new T.Color(2.4, 2.4, 2.4) })), radar);
  return { group, radar };
}
