// Die Krake. Sie wohnt auf drei Felsen und zieht alle paar Minuten um: Entweder krabbelt sie Arm für Arm über den Boden, oder sie schießt rückwärts davon.
// Jeder Arm hat einen Fuß, der wirklich irgendwo aufsitzt. Dazwischen legt er sich auf Fels und Sand, denn beide kennen dieselbe Höhe: surface().
import * as T from '../vendor/three.js';
import { part, random, weld } from './models.js';
import { fbm } from './nature.js';
import { FLESH, rich, seaMaterial } from './shaders.js';

const TAU = Math.PI * 2, V = (x, y, z) => new T.Vector3(x, y, z), clamp = T.MathUtils.clamp;
const smooth = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Die Felsen: Platz, Größe, Drehung, Steinfarben und die Hautfarbe, die dazu passt */
const ROCKS = [
  { at: [5.35, -5.70], size: 1.12, turn: 0.3, stone: ['#5a5f63', '#8b8a80', '#5d7a3e'], skin: ['#7d8a5a', '#c2b98e'] },
  { at: [7.45, -4.55], size: 1.00, turn: 1.9, stone: ['#5e4038', '#9a6a55', '#7a3a44'], skin: ['#8f4a3c', '#d9a083'] },
  { at: [7.90, -2.05], size: 1.06, turn: 4.0, stone: ['#66727c', '#a9b2b4', '#4f7f86'], skin: ['#8d9aa0', '#d8dcd2'] },
];
/** Dicke eines Arms, t: 0 am Körper bis 1 an der Spitze */
const GIRTH = [0.058, 1.30, 0.0032], girth = (t) => GIRTH[0] * (1 - t) ** GIRTH[1] + GIRTH[2];
const LIVELY = ['#c2502b', '#f0a566'], ARMS = 8, RINGS = 38, SIDES = 10, ACROSS = 5, DOWN = 8, SEAT = 0.055;

/** Höhe des Felsens über dem Boden an einer Stelle in seinen eigenen Maßen, oder tief darunter */
function dome(x, z) {
  const a = Math.atan2(z, x), edge = 1 + 0.17 * fbm(Math.cos(a) * 1.4 + 3, Math.sin(a) * 1.4, 0.5), q = Math.hypot(x / 0.50, z / 0.43) / edge;
  return q >= 1 ? -9 : 0.43 * (1 - q ** 2.6) ** 0.62 * (1 + 0.16 * fbm(x * 2.6, 1.7, z * 2.6)) + 0.022 * fbm(x * 9, 4, z * 9) - 0.05;
}
function boulder([dark, light, moss], size, turn, floor) {
  const rings = 30, sides = 72, p = [], c = [], id = [];
  for (let i = 0; i <= rings; i++) for (let k = 0; k <= sides; k++) {
    const a = k / sides * TAU, t = 1 - (1 - i / rings) ** 1.7, edge = 1 + 0.17 * fbm(Math.cos(a) * 1.4 + 3, Math.sin(a) * 1.4, 0.5), w = 1 / Math.hypot(Math.cos(a) / 0.50, Math.sin(a) / 0.43), r = w * edge * t * 0.9995, x = Math.cos(a) * r, z = Math.sin(a) * r;
    const y = i === rings ? -0.25 : dome(x, z); p.push(x, y, z);
    new T.Color(dark).lerp(new T.Color(light), smooth(fbm(x * 6, y * 6, z * 6), -0.2, 0.3)).lerp(new T.Color(moss), smooth(fbm(x * 4 + 9, y * 4, z * 4) + y * 0.5, 0.14, 0.42) * 0.8).multiplyScalar(0.62).toArray(c, c.length);
    if (i && k) { const n = i * (sides + 1) + k, m = n - sides - 1; id.push(m - 1, m, n - 1, n - 1, m, n); }
  }
  let g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(id); g.computeVertexNormals();
  const parts = [g.toNonIndexed()];
  for (let i = 0; i < 18; i++) { const a = i * 2.39996, r = 0.30 + 0.12 * ((i * 0.37) % 1), x = Math.cos(a) * r, z = Math.sin(a) * r * 0.86, y = dome(x, z), s = 0.010 + 0.004 * (i % 3); if (y > 0) parts.push(part(new T.LatheGeometry([[s, -s], [s * 0.8, s * 0.25], [s * 0.45, s * 0.45], [s * 0.35, s * 0.2], [0, 0]].map(([u, v]) => new T.Vector2(u, v)), 8), i % 3 ? '#a89f8a' : '#8d8371', { at: [x, y, z] }).toNonIndexed()); }
  for (const q of parts) q.deleteAttribute('uv');
  return weld(T.mergeGeometries(parts)).scale(size, size, size).rotateY(turn).translate(0, floor, 0);
}

/** Kopf und Mantel, Blick nach +z, die Arme setzen bei y = 0 an. aRest: Stelle auf der Haut, daran hängt das Muster */
function head() {
  const g = new T.SphereGeometry(1, 48, 34), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {   // ein weicher Sack, der nach hinten hängt, vorn mit einer Stirn zwischen den Augen
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), up = smooth(y, -0.9, 0.7), wide = 0.100 + 0.078 * up;
    p.setXYZ(i, x * wide + 0.005 * fbm(x * 7, y * 7, z * 7), 0.120 + y * 0.158 - 0.055 * smooth(-z, 0.2, 1) * up, z * wide * 1.12 - 0.155 * up + 0.006 * fbm(x * 5 + 3, y * 5, z * 5));
  }
  g.computeVertexNormals(); g.deleteAttribute('uv');
  const skin = [g.toNonIndexed()], shiny = [], ball = (r, at, scale = [1, 1, 1]) => { const q = new T.SphereGeometry(r, 20, 14).scale(...scale).translate(...at); q.deleteAttribute('uv'); return q.toNonIndexed(); };
  const lid = (r, open, s, tip) => { const q = new T.SphereGeometry(r, 26, 10, 0, TAU, 0, open).rotateX(tip).rotateY(s * 0.55).translate(s * 0.096, 0.130, 0.078); q.deleteAttribute('uv'); return q.toNonIndexed(); };
  for (const s of [-1, 1]) {
    skin.push(ball(0.047, [s * 0.083, 0.120, 0.055]), lid(0.0350, 1.22, s, -0.62), lid(0.0338, 0.80, s, Math.PI - 0.34));   // Augenhügel mit Lidern, die eng am Auge liegen
    shiny.push(part(new T.SphereGeometry(0.031, 22, 16), '#d9a838', { at: [s * 0.096, 0.130, 0.078] }), part(new T.SphereGeometry(1, 18, 12), '#050505', { at: [s * 0.1085, 0.129, 0.1030], turn: [0, s * 0.55, 0], scale: [0.0185, 0.0068, 0.0070] }), part(new T.SphereGeometry(0.0035, 8, 6), '#ffffff', { at: [s * 0.1165, 0.1370, 0.1035] }));
  }
  skin.push(ball(1, [0, 0.012, 0], [0.092, 0.058, 0.092]));   // Kranz: Hier laufen die Arme zusammen
  // Atemrohr: ein weicher Trichter unter dem Auge, der vorn umschlägt und innen hohl ist
  const line = new T.CatmullRomCurve3([V(0.060, 0.050, -0.045), V(0.105, 0.058, -0.012), V(0.128, 0.066, 0.030), V(0.134, 0.076, 0.062)]), rows = [[0, 0.030], [0.2, 0.029], [0.4, 0.026], [0.6, 0.022], [0.8, 0.0185], [0.93, 0.0175], [1, 0.0185], [1.015, 0.0165], [1, 0.0135], [0.85, 0.0120], [0.6, 0.0110], [0.5, 0.0005]], around_ = 18, q = new T.CylinderGeometry(1, 1, 1, around_, rows.length - 1, true), w = q.attributes.position, up = V(0, 1, 0), way = V(0, 0, 0), side = V(0, 0, 0), high = V(0, 0, 0);
  for (let i = 0; i < w.count; i++) { const [t, r] = rows[Math.floor(i / (around_ + 1))], a = i % (around_ + 1) / around_ * TAU, c = line.getPointAt(Math.min(1, t)); line.getTangentAt(Math.min(1, t), way); side.crossVectors(up, way).normalize(); high.crossVectors(way, side); c.addScaledVector(way, Math.max(0, t - 1) * 0.2).addScaledVector(side, Math.cos(a) * r).addScaledVector(high, Math.sin(a) * r); w.setXYZ(i, c.x, c.y, c.z); }
  q.computeVertexNormals(); q.deleteAttribute('uv'); skin.push(q.toNonIndexed());
  const hide = weld(T.mergeGeometries(skin)); hide.setAttribute('aRest', hide.attributes.position.clone());
  hide.setAttribute('aPale', new T.Float32BufferAttribute(new Float32Array(hide.attributes.position.count), 1));
  return [hide, weld(T.mergeGeometries(shiny.map((q) => { q = q.index ? q.toNonIndexed() : q; q.deleteAttribute('uv'); return q; })))];
}
const GRID = 0.025;   // Maschenweite der Höhenkarte, siehe surface()

export class Octopus {
  constructor(env) {
    this.env = env; this.group = new T.Group(); this.rnd = random(77);
    this.tint = { uDark: { value: new T.Color(LIVELY[0]) }, uLight: { value: new T.Color(LIVELY[1]) }, uRough: { value: 0 } };
    const stone = seaMaterial(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), { ...env.stone, silt: '0.4', skin: 'dress(REEF, 1.10, 0.35, 1.2, diffuseColor, nw, roughnessFactor, high);' });
    this.seats = ROCKS.map(({ at: [x, z], size, turn, stone: tones, skin }) => { const y = env.height(x, z), mesh = new T.Mesh(boulder(tones, size, turn, 0), stone); mesh.position.set(x, y, z); mesh.receiveShadow = true; this.group.add(mesh); return { x, y, z, size, turn, skin, mesh, c: Math.cos(turn), s: Math.sin(turn) }; });
    const skin = seaMaterial(new T.MeshStandardMaterial({ roughness: 0.50, metalness: 0.02, side: T.DoubleSide }), this.look = { relief: true, caustics: '0.6', skin: FLESH(5.0, 0.7), uniforms: this.tint, vertexHead: 'attribute vec3 aRest; attribute float aPale; varying vec3 vRest; varying float vPale;', vertex: 'vRest = aRest; vPale = aPale;',
      fragmentHead: /* glsl */`varying vec3 vRest; varying float vPale; uniform vec3 uDark, uLight; uniform float uRough;
        float dice(vec3 p) { p = fract(p * 0.3183 + vec3(0.71, 0.113, 0.419)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        #ifdef RICH
        vec2 worley(vec3 p, out float id) {   // Abstand zum nächsten und zum übernächsten Punkt
          vec3 c = floor(p), f = p - c; vec2 d = vec2(9.0); id = 0.0;
          for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) for (int z = -1; z < 2; z++) { vec3 g = vec3(x, y, z), k = c + g, h = fract(sin(vec3(dot(k, vec3(127.1, 311.7, 74.7)), dot(k, vec3(269.5, 183.3, 246.1)), dot(k, vec3(113.5, 271.9, 124.6)))) * 43758.5453), v = g + 0.5 + (h - 0.5) * 0.9 - f; float e = dot(v, v); if (e < d.x) { d = vec2(e, d.x); id = h.x; } else d.y = min(d.y, e); }
          return sqrt(d);
        }
        #endif
        float cloud(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(dice(i), dice(i + vec3(1, 0, 0)), f.x), mix(dice(i + vec3(0, 1, 0)), dice(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(dice(i + vec3(0, 0, 1)), dice(i + vec3(1, 0, 1)), f.x), mix(dice(i + vec3(0, 1, 1)), dice(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`, fragment: /* glsl */`{
        vec3 q = vRest; float wide = cloud(q * 17.0) * 0.62 + cloud(q * 39.0 + 5.0) * 0.38, small = cloud(q * 120.0), grain = cloud(q * 260.0 + 9.0), near = smoothstep(0.012, 0.004, length(fwidth(q)));
        float patchy = smoothstep(0.36, 0.62, wide), dots = smoothstep(0.60, 0.74, small) * near;   // Haut aus vielen kleinen Farbflecken
        vec3 c = mix(uDark, uLight, patchy * 0.85); c = mix(c, uDark * 0.38, dots * (0.75 - 0.35 * patchy)); c = mix(c, uLight * 1.25, smoothstep(0.70, 0.82, grain) * 0.35 * near); c = mix(c, vec3(0.80, 0.56, 0.42), vPale * 0.85);
        #ifdef RICH   // echte Krakenhaut: helle Felder in einem dunklen Netz, darin Tausende Farbzellen, die sich zusammenziehen und ausbreiten
        float id, own; q += (vec3(cloud(q * 60.0), cloud(q * 60.0 + 7.0), cloud(q * 60.0 + 13.0)) - 0.5) * 0.017 + (vec3(cloud(q * 190.0), cloud(q * 190.0 + 7.0), cloud(q * 190.0 + 13.0)) - 0.5) * 0.007; near = smoothstep(0.0040, 0.0008, length(fwidth(vRest))); vec2 web = worley(q * 74.0, id), spot = worley(vRest * 300.0, own);
        float lane = mix(1.0, smoothstep(-0.06, 0.42, web.y - web.x), smoothstep(0.30, 0.62, cloud(q * 31.0 + 4.0))), tone = cloud(q * 9.0 + 2.0) * 0.55 + cloud(q * 23.0) * 0.45; c = mix(uDark, uLight, smoothstep(0.34, 0.66, tone) * 0.80 + 0.12 * (id - 0.5)); c *= mix(0.44, 1.05, lane); c *= 0.62 + 0.62 * smoothstep(0.25, 0.75, cloud(q * 14.0 + 21.0)); c = mix(c, uLight * 1.35, smoothstep(0.66, 0.80, cloud(q * 48.0 + 31.0)) * 0.45); c = mix(c, uLight * 1.18, smoothstep(0.34, 0.05, web.x) * 0.38);
        vec3 ink = own < 0.55 ? uDark * 0.22 : own < 0.80 ? vec3(0.30, 0.095, 0.035) : vec3(0.62, 0.42, 0.13); c = mix(c, ink, smoothstep(0.42, 0.24, spot.x) * (0.35 + 0.40 * (1.0 - lane)) * near); c = mix(c, mix(vec3(0.62, 0.40, 0.31), vec3(0.88, 0.76, 0.66), clamp(vPale, 0.0, 1.0)), min(1.0, vPale) * 0.90);
        small = lane * 0.6 + small * 0.4;
        #endif
        diffuseColor.rgb = c;
        nw = normalize(nw + (vec3(small, grain, cloud(q * 120.0 + 31.0)) - 0.5) * (0.22 + 0.75 * uRough) * (1.0 - vPale) * near);   // auf dem Fels stellt sie die Haut zu kleinen Zotten auf
        roughnessFactor = mix(0.42, 0.85, uRough);
        #ifdef RICH
        roughnessFactor = mix(0.30, 0.55, uRough) + 0.12 * lane;
        #endif
        }` });
    const [hide, eyes] = head(); this.head = new T.Group();
    this.skull = new T.Mesh(hide, skin); this.eyes = new T.Mesh(eyes, seaMaterial(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.16 }), { caustics: '0.4', skin: '' }));
    this.head.add(this.skull, this.eyes);
    this.limbs = new T.Mesh(this.weave(), skin); this.limbs.frustumCulled = false;
    this.group.add(this.head, this.limbs);
    for (const m of [this.skull, this.eyes, this.limbs]) m.receiveShadow = true;
    env.group.add(this.group);
    this.size = 0; this.seat = 0; this.mode = 'rest'; this.wait = 70; this.clock = 0; this.jet = 0; this.calm = 1; this.flee = 0;
    this.at = V(this.seats[0].x, 0, this.seats[0].z); this.at.y = this.surface(this.at.x, this.at.z) + SEAT; this.speed = V(0, 0, 0); this.yaw = -0.3; this.face = -0.3; this.squeeze = 0;
    this.arms = Array.from({ length: ARMS }, (_, i) => ({ a: (i + 0.5) / ARMS * TAU + 0.10 * Math.sin(i * 2.7), reach: 0.56 + 0.12 * Math.sin(i * 2.4), curl: (i % 2 ? 1 : -1) * (1 + 0.35 * Math.sin(i * 1.7)), bow: 0.11 * Math.sin(i * 2.1 + 1), foot: V(0, 0, 0), from: V(0, 0, 0), to: V(0, 0, 0), t: 1, lift: 0, idle: 2 + i * 1.3, points: Array.from({ length: RINGS + 1 }, () => V(0, 0, 0)) }));
    for (const arm of this.arms) { this.reach(arm, arm.foot, 0); arm.to.copy(arm.foot); }
    this.shape(0);
  }

  /** Höhe von Sand oder Fels. Die Arme fragen in jedem Bild hundertfach danach, deshalb liegt sie einmal ausgerechnet auf einer Karte */
  surface(x, z) {
    const m = this.map ??= this.survey(), u = (x - m.x) / GRID, v = (z - m.z) / GRID, i = Math.floor(u), j = Math.floor(v);
    if (i < 0 || j < 0 || i >= m.w - 1 || j >= m.d - 1) return this.measure(x, z);
    const n = j * m.w + i, a = u - i, b = v - j, q = m.y;
    return (q[n] * (1 - a) + q[n + 1] * a) * (1 - b) + (q[n + m.w] * (1 - a) + q[n + m.w + 1] * a) * b;
  }

  survey() {
    const xs = this.seats.map((s) => s.x), zs = this.seats.map((s) => s.z), x = Math.min(...xs) - 1.1, z = Math.min(...zs) - 1.1, w = Math.ceil((Math.max(...xs) + 1.1 - x) / GRID) + 1, d = Math.ceil((Math.max(...zs) + 1.1 - z) / GRID) + 1, y = new Float32Array(w * d);
    for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) y[j * w + i] = this.measure(x + i * GRID, z + j * GRID);
    return { x, z, w, d, y };
  }

  measure(x, z) {
    let y = this.env.height(x, z);
    for (const s of this.seats) { const dx = x - s.x, dz = z - s.z; if (dx * dx + dz * dz < 0.5) y = Math.max(y, s.y + s.size * dome((dx * s.c - dz * s.s) / s.size, (dx * s.s + dz * s.c) / s.size)); }
    return y;
  }

  /** Wohin ein Arm als Nächstes greift */
  reach(arm, out, wander) {
    const a = -arm.a - this.yaw + Math.PI / 2 + wander * (this.rnd() - 0.5), r = arm.reach * (1 + wander * 0.4 * (this.rnd() - 0.5)), lead = 0.55;
    out.set(this.at.x + Math.cos(a) * r + this.speed.x * lead, 0, this.at.z + Math.sin(a) * r + this.speed.z * lead);
    out.y = this.surface(out.x, out.z);
    return out;
  }

  /** Netz für alle Arme und die Haut dazwischen. Die Punkte setzt shape() in jedem Bild neu */
  weave() {
    const arms = ARMS * (RINGS + 1) * (SIDES + 1), count = arms + ARMS * (ACROSS + 1) * (DOWN + 1), rest = new Float32Array(count * 3), pale = new Float32Array(count), id = [];
    for (let i = 0, n = 0; i < ARMS; i++) for (let r = 0; r <= RINGS; r++) for (let k = 0; k <= SIDES; k++, n++) {
      const under = -Math.cos(k / SIDES * TAU); rest.set([r * 0.021 + i * 1.3, k / SIDES * 0.25, i * 0.4], n * 3);
      pale[n] = smooth(under, 0.35, 0.75) * (Math.abs(Math.sin(k / SIDES * TAU)) > 0.3 && r % 2 ? 0.65 : 1);   // unten hell, mit zwei Reihen Saugnäpfen
      if (r && k) { const m = n - SIDES - 1; id.push(m - 1, m, n - 1, n - 1, m, n); }
    }
    for (let i = 0, n = arms; i < ARMS; i++) for (let a = 0; a <= ACROSS; a++) for (let d = 0; d <= DOWN; d++, n++) { rest.set([d * 0.04 + i * 0.7, a * 0.05, 3 + i], n * 3); if (a && d) { const m = n - DOWN - 1; id.push(m - 1, m, n - 1, n - 1, m, n); } }
    const g = new T.BufferGeometry(); this.skinAt = arms;
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage));
    g.setAttribute('aRest', new T.BufferAttribute(rest, 3)); g.setAttribute('aPale', new T.BufferAttribute(pale, 1)); g.setIndex(id);
    return g;
  }

  /** Stufe „Tiefsee“: Arme mit flacher Unterseite und zwei Reihen echter Saugnäpfe. Die Form steht fest, die Karte tArm sagt dem Shader in jedem Bild nur, wo jeder Arm entlangläuft.
      aOff: Lage im Querschnitt in Armdicken [oben, seitlich, längs], aArm: [Arm, Stelle] */
  sleeves() {
    const LONG = 190, ROUND = 30, position = [], off = [], arm = [], normal = [], pale = [], id = [], thick = girth, wide = (r) => thick(r / RINGS) * (r < 4 ? Math.sqrt(1 - (1 - r / 4) ** 2) : 1);
    const put = (i, r, o, n, white) => { const w = thick(r / RINGS); position.push(r * 0.021 + i * 1.3 + o[2] * w, o[0] * w, o[1] * w + i * 0.4); off.push(...o); arm.push(i, r); normal.push(...n); pale.push(white); return pale.length - 1; };
    for (let i = 0; i < ARMS; i++) {
      for (let k = 0; k <= LONG; k++) for (let j = 0; j <= ROUND; j++) {
        const r = k / LONG * RINGS, o = j / ROUND * TAU, c = Math.cos(o), s = Math.sin(o), under = smooth(-c, 0.15, 0.7), n = put(i, r, [c > 0 ? c * 0.90 : c * 0.70 + 0.10 * under * (1 - Math.abs(s) * 1.4), s * (1 + 0.05 * under), 0], [c, s, 0], under * 0.55);
        if (k && j) { const m = n - ROUND - 1; id.push(m - 1, m, n - 1, n - 1, m, n); }
      }
      for (const s of [-1, 1]) for (let r = 1.6 + (s > 0 ? 0.55 : 0); r < RINGS - 0.8;) {   // abwechselnd links und rechts, zur Spitze hin immer kleiner
        const w = wide(r), size = 0.36 * (0.92 + 0.10 * Math.sin(r * 7 + i)), axis = [-0.86, 0.51 * s], cup = [[0.52, -0.30], [0.62, 0.10], [0.98, 0.30], [1.04, 0.44], [0.92, 0.54], [0.70, 0.46], [0.46, 0.28], [0.34, 0.24], [0.20, 0.02], [0.001, -0.06]], turns = r < 24 ? 16 : 9, first = pale.length;
        cup.forEach(([q, h], a) => { for (let j = 0; j < turns; j++) {
          const o = j / turns * TAU, x = Math.cos(o) * q, z = Math.sin(o) * q, rim = 1 + (a > 1 && a < 6 ? 0.05 * Math.sin(j * 2.4 + r) : 0), up = Math.max(-1, Math.min(1, [0.1, -0.5, -0.3, 0.3, 1, 0.8, 0.8, 0.9, 0.6, 1][a])), flat = Math.sqrt(1 - up * up) * (a > 4 ? -1 : 1);
          const side = [0.51 * s * x * rim, 0.86 * x * rim], nx = Math.cos(o) * flat, nz = Math.sin(o) * flat;
          put(i, r, [-0.56 + (axis[0] * h + side[0]) * size, 0.43 * s + (axis[1] * h + side[1]) * size, z * rim * size], [axis[0] * up + 0.51 * s * nx, axis[1] * up + 0.86 * nx, nz], a > 6 ? 0.55 : a > 3 ? 1.15 : 0.85);
          if (a) { const m = first + (a - 1) * turns, n = first + a * turns, e = (j + 1) % turns; id.push(...(s > 0 ? [m + j, n + j, m + e, m + e, n + j, n + e] : [m + j, m + e, n + j, m + e, n + e, n + j])); }
        } });
        r += Math.max(0.28, w * 0.79 / 0.0215);
      }
    }
    const g = new T.BufferGeometry(), f32 = (a, n) => new T.Float32BufferAttribute(a, n); g.setAttribute('position', f32(position, 3)); g.setAttribute('aRest', f32(position, 3)); g.setAttribute('normal', f32(normal, 3)); g.setAttribute('aOff', f32(off, 3)); g.setAttribute('aArm', f32(arm, 2)); g.setAttribute('aPale', f32(pale, 1)); g.setIndex(id);
    this.track = new T.DataTexture(new Float32Array((RINGS + 1) * ARMS * 4), RINGS + 1, ARMS, T.RGBAFormat, T.FloatType); this.track.needsUpdate = true;
    const extra = { ...this.look, uniforms: { ...this.tint, tArm: { value: this.track }, uGrown: { value: 1 } } };
    extra.vertexHead += /* glsl */`attribute vec3 aOff; attribute vec2 aArm; uniform highp sampler2D tArm; uniform float uGrown;
      vec3 stop(int r) { return texelFetch(tArm, ivec2(clamp(r, 0, ${RINGS}), int(aArm.x + 0.5)), 0).xyz; }`;
    extra.vertex += /* glsl */`{
      float r = min(aArm.y, ${RINGS}.0 - 0.001); int i = int(r); float t = r - float(i); vec3 a = stop(i - 1), b = stop(i), c = stop(i + 1), d = stop(i + 2);
      vec3 at = b + 0.5 * t * (c - a + t * (2.0 * a - 5.0 * b + 4.0 * c - d + t * (3.0 * (b - c) + d - a))), way = normalize(c - a + 2.0 * t * (2.0 * a - 5.0 * b + 4.0 * c - d) + 3.0 * t * t * (3.0 * (b - c) + d - a) + 1e-6);
      vec3 side = normalize(cross(way, vec3(0.0, 1.0, 0.0)) + 1e-6), nose = cross(side, way); float w = (${GIRTH[0]} * pow(max(0.0, 1.0 - r / ${RINGS}.0), ${GIRTH[1].toFixed(2)}) + ${GIRTH[2]}) * uGrown * (1.0 + 0.020 * sin(r * 0.9 + aArm.x));
      if (r < 4.0) w *= sqrt(1.0 - (1.0 - r / 4.0) * (1.0 - r / 4.0)); if (r > ${RINGS - 2}.0) w *= 0.05 + 0.475 * (${RINGS}.0 - r);
      transformed = at + (nose * aOff.x + side * aOff.y + way * aOff.z) * w; objectNormal = normalize(nose * normal.x + side * normal.y + way * normal.z); }`;
    const m = new T.Mesh(g, seaMaterial(new T.MeshStandardMaterial({ roughness: 0.5, metalness: 0.02, side: T.DoubleSide }), extra)); m.frustumCulled = false; m.receiveShadow = m.castShadow = true;
    const depth = m.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); depth.customProgramCacheKey = () => 'octopus arms';
    depth.onBeforeCompile = (s) => { Object.assign(s.uniforms, extra.uniforms); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${extra.vertexHead}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvec3 objectNormal = vec3(0.0);\n${extra.vertex}`); };
    this.grownNow = extra.uniforms.uGrown; this.group.add(m); return m;
  }

  /** Legt die Arme: Fuß und Körper stehen fest, dazwischen ein Bogen, der auf Fels und Sand aufliegt, am Ende rollt er sich ein */
  shape(time) {
    const { at, jet, limbs } = this, p = limbs.geometry.attributes.position.array, nrm = limbs.geometry.attributes.normal.array, thick = (t) => girth(t) * this.grown, cap = (r) => (r < 4 ? Math.sqrt(1 - (1 - r / 4) ** 2) : 1) * (r > RINGS - 2 ? 0.05 + 0.475 * (RINGS - r) : 1), away = V(-Math.sin(this.path ?? 0), 0, -Math.cos(this.path ?? 0));
    const way = V(0, 0, 0), side = V(0, 0, 0), up = V(0, 1, 0), nose = V(0, 0, 0), HOLD = Math.round(RINGS * 0.62), deep = this.deep ??= new Float32Array(RINGS + 1);
    this.arms.forEach((arm, i) => {
      const { points } = arm, a = -arm.a - this.yaw + Math.PI / 2, bx = at.x + Math.cos(a) * 0.022, bz = at.z + Math.sin(a) * 0.022, by = at.y + 0.010, foot = arm.foot;
      const dx = foot.x - bx, dz = foot.z - bz, feel = arm.bow + 0.035 * Math.sin(time * 0.5 + i * 1.9), mx = (bx + foot.x) / 2 - dz * feel * 1.6, mz = (bz + foot.z) / 2 + dx * feel * 1.6;
      let heading = 0, x = 0, z = 0;
      for (let r = 0; r <= RINGS; r++) {
        const t = r / RINGS, u = Math.min(1, r / HOLD), q = points[r];
        if (r <= HOLD) { const v = 1 - u; x = v * v * bx + 2 * v * u * mx + u * u * foot.x; z = v * v * bz + 2 * v * u * mz + u * u * foot.z; heading = Math.atan2(2 * v * (mz - bz) + 2 * u * (foot.z - mz), 2 * v * (mx - bx) + 2 * u * (foot.x - mx)); const snake = 0.55 * (u * v) ** 2 * (Math.sin(u * 8.5 + i * 2.3 + time * 0.23) + 0.5 * Math.sin(u * 15 + i * 4.1 - time * 0.31)); x -= Math.sin(heading) * snake; z += Math.cos(heading) * snake; }   // er liegt nie gerade
        else { const k = (r - HOLD) / (RINGS - HOLD); heading += arm.curl * (0.05 + 0.62 * k ** 1.4) * (0.75 + 0.25 * Math.sin(time * 0.6 + i * 2.3) - 0.5 * arm.lift); x += Math.cos(heading) * 0.030 * (1 - 0.62 * k); z += Math.sin(heading) * 0.030 * (1 - 0.62 * k); }
        const low = deep[r] = this.surface(x, z) + thick(t) * 0.72, free = by * (1 - u) ** 2 + (1 - (1 - u) ** 2) * low + arm.lift * 0.13 * Math.sin(Math.min(1, u) * 2.2) * (r <= HOLD ? 1 : 0.9);
        q.set(x, Math.max(low, free) + (r > HOLD ? 0.006 * Math.sin(time * 0.9 + i + r * 0.4) ** 2 : 0), z);
        if (jet > 0) {   // im Flug: alle Arme zusammengelegt hinter dem Körper her
          const s = t * 0.86, o = (i + 0.5) / ARMS * TAU, spread = (0.022 + 0.052 * smooth(t, 0, 0.14)) * (1 - 0.72 * t) + 0.10 * this.squeeze * Math.sin(t * 2.6), sway = 0.030 * Math.sin(t * 7 - time * 6 + i) * t, across = Math.cos(o) * spread + sway;   // ringsum um die Flugrichtung
          nose.set(at.x - away.z * across + away.x * s, at.y + Math.sin(o) * spread - s * 0.10 + 0.03 * Math.sin(t * 5 - time * 5) * t, at.z + away.x * across + away.z * s);
          q.lerp(nose, jet); q.y = Math.max(q.y, this.surface(q.x, q.z) + thick(t) * 0.72);
        }
      }
      if (jet < 0.5) for (let turn = 0; turn < 9; turn++) {   // Er knickt nirgends: Über Kanten spannt er sich, danach legt er sich weich ab
        let last = points[0].y; for (let r = 1; r < RINGS; r++) { const here = points[r].y, y = 0.25 * last + 0.5 * here + 0.25 * points[r + 1].y; last = here; points[r].y = turn < 6 ? Math.max(deep[r], y) : y; }
      }
      for (let r = 0, n = i * (RINGS + 1) * (SIDES + 1); r <= RINGS; r++) {
        way.subVectors(points[Math.min(RINGS, r + 1)], points[Math.max(0, r - 1)]).normalize(); side.crossVectors(way, up).normalize(); nose.crossVectors(side, way);
        const w = thick(r / RINGS) * (1 + 0.020 * Math.sin(r * 0.9 + i)) * cap(r);
        for (let k = 0; k <= SIDES; k++, n++) { const o = k / SIDES * TAU, c = Math.cos(o) * w * 0.86, s = Math.sin(o) * w, q = points[r]; p[n * 3] = q.x + nose.x * c + side.x * s; p[n * 3 + 1] = q.y + nose.y * c + side.y * s; p[n * 3 + 2] = q.z + nose.z * c + side.z * s; nrm[n * 3] = nose.x * c + side.x * s; nrm[n * 3 + 1] = nose.y * c + side.y * s; nrm[n * 3 + 2] = nose.z * c + side.z * s; }
      }
    });
    if (rich.on || this.fine) {
      this.fine ??= this.sleeves(); this.fine.visible = this.skull.castShadow = rich.on; limbs.geometry.setDrawRange(rich.on ? ARMS * RINGS * SIDES * 6 : 0, Infinity);   // vom groben Netz bleibt nur die Haut zwischen den Armen
      if (rich.on) { const d = this.track.image.data; this.arms.forEach(({ points }, i) => points.forEach((q, r) => q.toArray(d, (i * (RINGS + 1) + r) * 4))); this.track.needsUpdate = true; this.grownNow.value = this.grown; }
    }
    for (let i = 0, n = this.skinAt; i < ARMS; i++) { const one = this.arms[i].points, two = this.arms[(i + 1) % ARMS].points, start = n;   // Haut zwischen den Armen: in der Mitte kürzer, wie ein gespannter Schirm
      for (let a = 0; a <= ACROSS; a++) { const u = a / ACROSS, short = 1 - 0.42 * Math.sin(u * Math.PI); for (let d = 0; d <= DOWN; d++, n++) {
        const f = d / DOWN * RINGS * 0.40 * short, k = Math.floor(f), m = f - k; way.lerpVectors(one[k], one[k + 1], m); side.lerpVectors(two[k], two[k + 1], m); way.lerp(side, u); way.y -= 0.010 * Math.sin(u * Math.PI) * d / DOWN;
        if (jet < 0.5) way.y = Math.max(way.y, this.surface(way.x, way.z) + 0.010); p[n * 3] = way.x; p[n * 3 + 1] = way.y; p[n * 3 + 2] = way.z; } }
      for (let a = 0; a <= ACROSS; a++) for (let d = 0; d <= DOWN; d++) { const g = (q, w) => (start + Math.min(ACROSS, Math.max(0, q)) * (DOWN + 1) + Math.min(DOWN, Math.max(0, w))) * 3, l = g(a - 1, d), r = g(a + 1, d), o = g(a, d - 1), b = g(a, d + 1); way.set(p[r] - p[l], p[r + 1] - p[l + 1], p[r + 2] - p[l + 2]); side.set(p[b] - p[o], p[b + 1] - p[o + 1], p[b + 2] - p[o + 2]); nose.crossVectors(side, way).normalize().toArray(nrm, g(a, d)); }
    }
    limbs.geometry.attributes.position.needsUpdate = limbs.geometry.attributes.normal.needsUpdate = true;
  }

  /** Zieht zu einem anderen Felsen um. dart: rückwärts davonschießen statt krabbeln */
  go(seat, dart) {
    const to = this.seats[seat]; Object.assign(this, { goal: seat, mode: dart ? 'jet' : 'crawl', from: this.at.clone(), t: 0 });
    this.path = Math.atan2(to.x - this.at.x, to.z - this.at.z); this.far = Math.hypot(to.x - this.at.x, to.z - this.at.z);
  }

  /** near: Drohnen in den Maßen der Umgebung. slow: „Weniger Bewegung“, dann bleibt sie sitzen */
  update(dt, near, slow, wanted) {
    this.size = clamp(this.size + (wanted ? dt : -dt) / 2.4, 0, 1);
    this.grown = this.size * this.size * (3 - 2 * this.size);
    if (!(this.group.visible = this.size > 0)) return;
    for (const s of this.seats) s.mesh.scale.setScalar(Math.max(1e-3, this.grown));
    const time = this.clock += dt * (slow ? 0.35 : 1), ease = (k) => 1 - Math.exp(-dt * k), { at } = this, was = at.clone(), turn = (goal, k) => { this.yaw += Math.atan2(Math.sin(goal - this.yaw), Math.cos(goal - this.yaw)) * ease(k); };
    const close = Math.min(99, ...near.map(([x, z]) => Math.hypot(x - at.x, z - at.z))), shy = smooth(close, 2.3, 1.5), others = [[1], [0, 2], [1]][this.seat];
    if (this.mode === 'rest') {
      this.wait -= dt; this.flee = shy > 0.6 ? this.flee + dt : 0;
      if (!slow && this.size === 1 && (this.wait < 0 || this.flee > 0.7)) {   // vor der Drohne flieht sie immer auf den Felsen, der weiter weg ist
        const room = (k) => Math.min(99, ...near.map(([x, z]) => Math.hypot(x - this.seats[k].x, z - this.seats[k].z))), next = others.reduce((a, b) => (this.flee > 0.7 ? room(b) > room(a) : this.rnd() < 0.5) ? b : a), scared = this.flee > 0.7;
        if (!scared || room(next) > close + 0.4) this.go(next, scared || this.rnd() < 0.45);
        this.wait = 110 + 130 * this.rnd(); this.flee = 0;
      }
      turn(-0.3 + 0.45 * Math.sin(time * 0.11), 0.6);
      at.y += (this.surface(at.x, at.z) + SEAT - 0.022 * shy - at.y) * ease(4);
    } else {
      const to = this.seats[this.goal], jet = this.mode === 'jet', swim = jet ? clamp((this.t - 0.9) / (this.far / 1.15), 0, 1) : 0;
      this.t += dt;
      if (jet) {   // erst ducken, dann Stoß für Stoß, am Ende sanft absetzen
        const k = swim + 0.030 * Math.sin(swim * TAU * 3 - 0.6) * Math.sin(Math.PI * swim), e = smooth(k, 0, 1) * 0.45 + k * 0.55, y0 = this.surface(this.from.x, this.from.z) + SEAT, y1 = this.surface(to.x, to.z) + SEAT;
        const bow = 0.30 * Math.sign(Math.cos(this.path)) * Math.sin(e * Math.PI);
        at.x = this.from.x + (to.x - this.from.x) * e + Math.cos(this.path) * bow; at.z = this.from.z + (to.z - this.from.z) * e - Math.sin(this.path) * bow;
        at.y = y0 + (y1 - y0) * e + 0.62 * Math.sin(Math.PI * Math.min(1, e * 1.02)) ** 0.8 - 0.028 * smooth(this.t, 0, 0.8) * (1 - smooth(this.t, 0.85, 1.1));
        this.jet = smooth(swim, 0.01, 0.16) * smooth(swim, 1, 0.80); this.squeeze = Math.max(0, Math.sin(swim * TAU * 3)) * this.jet;
        turn(this.path + Math.PI, 5);
        for (const arm of this.arms) if (this.jet > 0.5) { this.reach(arm, arm.foot, 0); arm.t = 1; arm.lift = 0; }
        if (swim >= 1) { this.mode = 'rest'; this.seat = this.goal; this.jet = this.squeeze = 0; }
      } else {
        const long = this.far / 0.26, e = smooth(this.t / long, 0, 1) * 0.35 + clamp(this.t / long, 0, 1) * 0.65, bend = 0.36 * Math.sign(Math.cos(this.path)) * Math.sin(e * Math.PI) + 0.05 * Math.sin(e * TAU);   // im Bogen außen um den Halmgarten der Seepferdchen
        at.x = this.from.x + (to.x - this.from.x) * e + Math.cos(this.path) * bend; at.z = this.from.z + (to.z - this.from.z) * e - Math.sin(this.path) * bend;
        let high = 0; for (const [dx, dz] of [[0, 0], [0.12, 0], [-0.12, 0], [0, 0.12], [0, -0.12]]) high += this.surface(at.x + dx, at.z + dz) / 5;
        at.y += (Math.max(high, this.surface(at.x, at.z) - 0.02) + SEAT + 0.030 + 0.014 * Math.sin(time * 2.3) - at.y) * ease(5);
        turn(this.path + 0.25 * Math.sin(time * 0.7), 1.4);
        if (this.t >= long) { this.mode = 'rest'; this.seat = this.goal; }
      }
    }
    if (dt > 0) this.speed.subVectors(at, was).divideScalar(dt).setY(0).clampLength(0, 0.6);
    // Füße: Beim Krabbeln setzt sie einen nach dem anderen um, in Ruhe tastet ab und zu einer herum
    const moving = this.mode === 'crawl', want = V(0, 0, 0); let busy = this.arms.filter((arm) => arm.t < 1).length;
    if (this.mode !== 'jet') this.arms.forEach((arm, i) => {
      if (arm.t < 1) {
        arm.t = Math.min(1, arm.t + dt / (moving ? 0.62 : 1.5)); const k = smooth(arm.t, 0, 1);
        arm.foot.lerpVectors(arm.from, arm.to, k); arm.lift = Math.sin(Math.PI * arm.t); arm.foot.y = this.surface(arm.foot.x, arm.foot.z);
        return;
      }
      arm.lift = 0; arm.idle -= dt * (slow ? 0.3 : 1);
      const gap = this.reach(arm, want, 0).distanceTo(arm.foot), step = gap > (moving ? 0.17 : 0.24), feel = !moving && arm.idle < 0;
      if ((step && busy < 4) || (feel && busy < 1)) { arm.from.copy(arm.foot); arm.to.copy(feel && !step ? this.reach(arm, want, 0.7) : want); arm.t = 0; arm.idle = 7 + 16 * this.rnd(); busy++; }
    });
    // Haut: auf dem Fels nimmt sie langsam dessen Farbe an, unterwegs und erschrocken leuchtet sie rotbraun
    const rest = this.mode === 'rest'; this.calm += ((rest ? 1 - 0.6 * shy : 0) - this.calm) * ease(rest ? 0.35 : 2.5);
    const [dark, light] = this.seats[this.seat].skin, shade = 0.62 * this.calm;
    this.tint.uDark.value.set(LIVELY[0]).lerp(new T.Color(dark), shade); this.tint.uLight.value.set(LIVELY[1]).lerp(new T.Color(light), shade); this.tint.uRough.value = this.calm;
    const breath = Math.sin(time * 1.15), glance = this.mode === 'rest' ? 0.35 * Math.sin(time * 0.33) * smooth(Math.sin(time * 0.19), -0.2, 0.4) : 0, lay = this.jet * 1.25, { head } = this, big = this.grown * 1.12;
    this.face += (glance - this.face) * ease(2);
    head.position.copy(at); head.rotation.set(-lay + 0.03 * breath, this.yaw + this.face * (1 - this.jet), 0.05 * Math.sin(time * 0.4), 'YXZ');
    head.scale.set(big * (1 + 0.025 * breath - 0.13 * this.squeeze), big * (1 + 0.018 * breath + 0.06 * this.squeeze - 0.10 * shy * Number(rest)), big * (1 + 0.025 * breath - 0.13 * this.squeeze));
    this.shape(time);
  }
}
