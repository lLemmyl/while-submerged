// Silbermöwen über dem Morgenmeer in der Stufe „Tiefsee“: Körper, Schwanz und zwei Flügel mit Handgelenk, einmal gebaut und siebenmal geflogen.
// Den Flug rechnet der Grafikchip, die Federn malt er auch. Vorne ist -z, eine Einheit ist ein Meter: 1,4 Meter Spannweite.
import * as T from '../vendor/three.js';
import { HEAVEN } from './daybreak.js';

export const GULLS = 7;
const WRIST = 0.33, SHOULDER = 0.030;
/** Zwischen Stützstellen weich verbinden: [Ort, Werte…] */
function curve(rows, at) {
  let i = 0; while (i < rows.length - 2 && rows[i + 1][0] < at) i++;
  const a = rows[Math.max(i - 1, 0)], b = rows[i], c = rows[i + 1], d = rows[Math.min(i + 2, rows.length - 1)], w = c[0] - b[0], t = T.MathUtils.clamp((at - b[0]) / w, 0, 1), t2 = t * t, t3 = t2 * t;
  return b.slice(1).map((_, k) => {
    const j = k + 1, m0 = (c[j] - a[j]) / (c[0] - a[0] || 1) * w, m1 = (d[j] - b[j]) / (d[0] - b[0] || 1) * w;
    return (2 * t3 - 3 * t2 + 1) * b[j] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c[j] + (t3 - t2) * m1;
  });
}
// z, Mitte hoch, halbe Breite, halbe Höhe
const BODY = [[-0.254, 0.002, 0.0085, 0.0105], [-0.247, 0.0045, 0.0185, 0.0195], [-0.237, 0.0075, 0.0260, 0.0268], [-0.222, 0.0105, 0.0308, 0.0318], [-0.205, 0.0112, 0.0325, 0.0335], [-0.186, 0.009, 0.0322, 0.0340], [-0.165, 0.004, 0.0345, 0.0370], [-0.140, -0.002, 0.0415, 0.0435], [-0.110, -0.007, 0.0505, 0.0525], [-0.070, -0.010, 0.0590, 0.0600], [-0.030, -0.010, 0.0605, 0.0600], [0.010, -0.007, 0.0565, 0.0550], [0.050, -0.003, 0.0485, 0.0455], [0.090, 0.001, 0.0390, 0.0345], [0.130, 0.004, 0.0300, 0.0225], [0.165, 0.006, 0.0225, 0.0125], [0.190, 0.006, 0.0150, 0.0065], [0.205, 0.006, 0.0040, 0.0020]];
const BEAK = [[-0.3130, -0.0085, 0.0008, 0.0012], [-0.3115, -0.0060, 0.0026, 0.0046], [-0.3040, -0.0020, 0.0040, 0.0078], [-0.2930, -0.0006, 0.0048, 0.0092], [-0.2800, 0.0008, 0.0056, 0.0088], [-0.2640, 0.0018, 0.0074, 0.0098], [-0.2480, 0.0030, 0.0108, 0.0124]];
// Weg nach außen, Vorderkante, Hinterkante
const WING = [[0.030, -0.100, 0.066], [0.100, -0.106, 0.060], [0.180, -0.122, 0.044], [0.260, -0.143, 0.024], [0.330, -0.152, 0.010], [0.400, -0.140, 0.006], [0.480, -0.111, 0.012], [0.560, -0.074, 0.028], [0.630, -0.032, 0.050], [0.680, 0.012, 0.066], [0.712, 0.058, 0.070]];

/** part: 0 Körper, 1 Flügel oben, 2 Flügel unten, 3 Schwanz, 4 Schnabel, 5 Fuß. aFeather: Weg quer über den Flügel (0 vorne, 1 hinten) */
function build() {
  const position = [], normal = [], part = [], index = [];
  const grid = (rows, cols, at, kind, closed, flip = 1) => {
    const start = position.length / 3, all = [];
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) all.push(at(i / rows, j / cols));
    const get = (i, j) => all[i * (cols + 1) + (closed ? (j + cols) % cols : T.MathUtils.clamp(j, 0, cols))], u = new T.Vector3(), v = new T.Vector3();
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
      const a = get(Math.min(i + 1, rows), j), b = get(Math.max(i - 1, 0), j), c = get(i, j + 1), d = get(i, j - 1), me = get(i, j);
      u.set(a[0] - b[0], a[1] - b[1], a[2] - b[2]); v.set(c[0] - d[0], c[1] - d[1], c[2] - d[2]); u.cross(v).normalize().multiplyScalar(flip);
      position.push(me[0], me[1], me[2]); normal.push(u.x, u.y, u.z); const [k, f = 0, s = 0] = kind(i / rows, j / cols); part.push(k, f, s);
      if (i < rows && j < cols) { const p = start + i * (cols + 1) + j, q = p + cols + 1; index.push(p, q, p + 1, p + 1, q, q + 1); }
    }
  };
  const tube = (rows, n, m, kind) => grid(n, m, (u, v) => { const z = T.MathUtils.lerp(rows[0][0], rows.at(-1)[0], u), [y, a, b] = curve(rows, z), w = v * 2 * Math.PI; return [Math.sin(w) * a, y + Math.cos(w) * b, z]; }, () => [kind], true);
  tube(BODY, 64, 32, 0); tube(BEAK, 26, 18, 4);
  for (const side of [-1, 1]) {
    const M = 36;
    grid(72, M, (u, v) => {   // einmal um den Flügel herum: unten von hinten nach vorne, oben zurück
      const x = T.MathUtils.lerp(WING[0][0], WING.at(-1)[0], u), [front, back] = curve(WING, x), w = side > 0 ? v : 1 - v, up = w > 0.5, c = 0.5 - 0.5 * Math.cos(Math.abs(w - 0.5) * 2 * Math.PI) , thin = 1 - 0.80 * Math.min(u * 1.25, 1);
      const bulk = 0.0165 * thin * (2.6 * Math.sqrt(c) * (1 - c) ** 1.6 * 0.95) + 0.0007 * (1 - c), arch = 0.026 * (1 - 0.65 * u) * Math.sin(Math.PI * c ** 0.8);
      return [side * x, 0.022 + arch + (up ? bulk : -bulk * 0.45), T.MathUtils.lerp(front, back, c)];
    }, (u, v) => { const w = side > 0 ? v : 1 - v, c = 0.5 - 0.5 * Math.cos(Math.abs(w - 0.5) * 2 * Math.PI); return [w > 0.5 ? 1 : 2, c, side]; }, false, -1);
    // Beine liegen beim Flug nach hinten an, die Schwimmhäute zusammengelegt
    grid(16, 10, (u, v) => { const w = v * 2 * Math.PI, web = T.MathUtils.smoothstep(u, 0.62, 0.80) * T.MathUtils.smoothstep(1.02 - u, 0, 0.10), r = 0.0034; return [side * (0.017 - 0.004 * u) + Math.sin(w) * (r + 0.0085 * web) * (u > 0.99 ? 0.2 : 1), -0.0285 + 0.021 * u + Math.cos(w) * (r - 0.0016 * web) * (u > 0.99 ? 0.2 : 1), 0.075 + 0.115 * u]; }, () => [5], true);
  }
  grid(14, 48, (u, v) => { const a = v * 2 - 1, step = Math.abs(((v * 12) % 1) - 0.5); return [a * (0.017 + 0.058 * u ** 0.9), 0.0075 - 0.010 * a * a * u - 0.0006 * (((v * 12) % 1)) * Math.min(1, u * 4), 0.120 + (0.172 - 0.010 * a * a - 0.0035 * step ** 2 * 4 * (u > 0.9 ? 1 : 0)) * u]; }, (u, v) => [3, u, v]);
  const g = new T.InstancedBufferGeometry(); g.instanceCount = GULLS;
  return g.setAttribute('position', new T.Float32BufferAttribute(position, 3)).setAttribute('normal', new T.Float32BufferAttribute(normal, 3)).setAttribute('aPart', new T.Float32BufferAttribute(part, 3)).setIndex(index);
}

const FLY = /* glsl */`
  // Wo sie ist: b sind die drei Zufallszahlen der Möwe
  vec3 place(vec3 b, float t) { float a = t * (0.16 + b.x * 0.07) + b.y * 6.28, r = 7.0 + b.z * 9.0; return vec3(-13.0 + b.y * 9.0 - cos(a) * r, 7.5 + b.x * 6.0 + sin(a * 1.7) * 0.8 + sin(t * 0.31 + b.z * 40.0) * 0.35, -38.0 - b.z * 14.0 - sin(a) * r * 0.6); }`;
const VERTEX = /* glsl */`
  attribute vec3 aBird, aPart; uniform float uSwell; varying vec3 vRaw, vN, vAt, vPart; varying float vSpan;
  ${FLY}
  mat2 roll(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
  void main() {
    // Takt: ein paar kräftige Schläge, dann segelt sie eine Weile
    float pace = 15.0 + aBird.x * 3.0, phase = uSwell * pace + aBird.z * 20.0, busy = smoothstep(-0.15, 0.55, sin(uSwell * 0.62 + aBird.y * 9.0) + 0.35 * sin(uSwell * 0.23 + aBird.x * 17.0));
    float beat = sin(phase), late = sin(phase - 0.95), lift = max(cos(phase), 0.0);   // die Hand kommt später als der Arm; lift: Aufschlag
    vec3 p = position, n = normal; vRaw = p; vPart = aPart; vSpan = 0.0;
    if (aPart.x > 0.5 && aPart.x < 2.5) {
      float side = aPart.z, x = p.x * side, along = clamp((x - ${SHOULDER.toFixed(3)}) / 0.68, 0.0, 1.0); vSpan = along;
      float arm = mix(0.17 + 0.02 * sin(uSwell * 1.3 + aBird.x * 9.0), 0.16 + 0.60 * beat, busy), hand = mix(-0.27, -0.24 + 0.34 * late - 0.42 * lift * (0.5 - 0.5 * late), busy), bent = 0.10 + busy * lift * 0.42;
      // Verdrehen: Beim Abschlag zieht die Hinterkante hoch, das schiebt
      float twist = busy * (-0.42 * cos(phase - 0.3)) * along * along + 0.03 * sin(uSwell * 2.1 + aBird.y * 30.0) * along; vec2 yz = vec2(p.y - 0.022, p.z + 0.06); yz = roll(-twist) * yz; n.yz = roll(-twist) * n.yz; p.y = yz.x; p.z = yz.y - 0.06;
      // Am Handgelenk knicken: weich, sonst sieht man eine Kante
      float w = ${(WRIST - SHOULDER).toFixed(3)}, d = x - ${SHOULDER.toFixed(3)}, past = 0.5 * (d - w + sqrt((d - w) * (d - w) + 0.0022)) - 0.5 * (-w + sqrt(w * w + 0.0022)), turn = 0.5 + 0.5 * (d - w) / sqrt((d - w) * (d - w) + 0.0022), near_ = d - past;
      float all = arm + hand * turn; vec2 to = vec2(cos(arm), sin(arm)) * near_ + vec2(cos(arm + hand), sin(arm + hand)) * past;
      p.z += past * bent * 0.75 - near_ * busy * lift * 0.10;                          // beim Aufschlag zieht sie die Hand an
      to.x -= past * bent * bent * 0.5; float bow = p.y; to += vec2(-sin(all), cos(all)) * bow;
      n.x *= side; n.xy = roll(all) * n.xy; n.x *= side;
      p.x = side * (${SHOULDER.toFixed(3)} + to.x); p.y = 0.022 + to.y;
    }
    if (aPart.x > 2.5 && aPart.x < 3.5) { float a = 0.10 * sin(uSwell * 0.9 + aBird.y * 20.0); p.xy = roll(a * smoothstep(0.12, 0.20, p.z)) * p.xy; p.x *= 1.0 + 0.25 * smoothstep(0.12, 0.29, p.z) * (0.5 + 0.5 * sin(uSwell * 0.5 + aBird.z * 11.0)); }
    float bob = -0.030 * busy * sin(phase + 0.3); if (aPart.x < 0.5 || aPart.x > 3.5) bob *= 1.0 - 0.85 * smoothstep(-0.15, -0.21, p.z) * step(aPart.x, 4.5);   // den Kopf hält sie ruhig
    p.y += bob;
    // In die Kurve legen, dem Weg nach schauen
    vec3 at = place(aBird, uSwell), go = normalize(place(aBird, uSwell + 0.05) - at), up = normalize(vec3(0.0, 1.0, 0.0)), right = normalize(cross(go, up)); up = cross(right, go);
    float bank = -0.30 - 0.12 * sin(uSwell * 0.7 + aBird.z * 25.0); p.xy = roll(bank) * p.xy; n.xy = roll(bank) * n.xy;
    mat3 way = mat3(right, up, -go); vN = way * n; vAt = at + way * p * 1.25;
    gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
  }`;
const FRAGMENT = /* glsl */`
  varying vec3 vRaw, vN, vAt, vPart; varying float vSpan; uniform vec3 uSunlight; uniform sampler2D tSand; ${HEAVEN}
  float hash(float n) { return fract(sin(n * 91.345) * 47453.5453); }
  /** Reihen von Deckfedern, die sich wie Dachziegel decken. Höhe und Kante */
  vec2 tiles(vec2 q, float seed) {
    float row = floor(q.y); vec2 best = vec2(0.0);
    for (int i = 0; i < 2; i++) { float r = row - float(i); vec2 f = vec2(fract(q.x + 0.5 * mod(r, 2.0) + 0.12 * hash(r + seed)) - 0.5, q.y - r); float tip = 1.35 - 1.9 * f.x * f.x, in_ = smoothstep(tip, tip - 0.05, f.y); if (in_ > 0.5) best = vec2(0.45 + 0.55 * f.y / tip - 0.35 * f.x * f.x, smoothstep(tip - 0.32, tip, f.y)); }
    return best;
  }
  void main() {
    float part = floor(vPart.x + 0.5); vec3 p = vRaw, n = normalize(vN), view = normalize(cameraPosition - vAt); if (part == 3.0 && dot(n, view) < 0.0) n = -n;
    vec3 c = vec3(0.80, 0.80, 0.79); float high = 0.0, thin = 0.0, gloss = 0.03, x = abs(p.x); vec2 fibre = texture2D(tSand, p.xz * vec2(2.1, 9.0) + p.y * 3.0).ra;
    float fine = 1.0 - smoothstep(0.0006, 0.0030, length(fwidth(p)));   // aus der Ferne sieht man keine einzelnen Federn
    if (part == 1.0 || part == 2.0) {
      float chord = vPart.y, hand = smoothstep(0.31, 0.36, x), top = 2.0 - part;
      // Schwungfedern: am Arm nebeneinander, an der Hand ein Fächer vom Gelenk aus
      vec2 from = vec2(x - 0.315, p.z + 0.135); float angle = atan(from.y, from.x), fan = pow(clamp((1.62 - angle) / 1.30, 0.0, 1.0), 0.85) * 10.0, id = mix((x - 0.03) / 0.0185, 17.0 + fan, step(0.5, hand)), f = fract(id), key = floor(id);
      float tip = mix(0.012, 0.030, hand) + 0.070 * pow(abs(f - 0.42) * 2.0, 2.6) * mix(0.30, 1.5, hand) + 0.012 * hash(key); if (chord > 1.0 - tip) discard;
      float flight = smoothstep(0.42, 0.50, chord + 0.05 * sin(id * 6.28)), edge = smoothstep(0.86, 0.99, f) + smoothstep(0.10, 0.0, f), quill = smoothstep(0.045, 0.0, abs(f - 0.30));
      vec2 cover = tiles(vec2(x / 0.0165 + chord, chord / 0.115), 3.0 * part);
      vec3 grey = mix(vec3(0.74, 0.74, 0.73), vec3(0.285, 0.305, 0.335), top);
      float black = smoothstep(0.485, 0.535, x + 0.10 * (1.0 - chord) - 0.05 * f - 0.006 * hash(key)) * mix(0.90, 1.0, top) * step(0.5, hand), mirror = smoothstep(0.036, 0.026, abs(length(from) - 0.405 + 0.02 * f)) * step(24.6, id) * black, end = smoothstep(tip + 0.055, tip + 0.02, 1.0 - chord);
      c = mix(grey, vec3(0.022, 0.021, 0.023), black); c = mix(c, vec3(0.80, 0.79, 0.77), max(mirror, end * 0.95));
      c *= mix(1.0, 0.86 + 0.20 * hash(key + 5.0), flight); c *= 1.0 - fine * flight * (0.34 * edge + 0.22 * quill) - fine * (1.0 - flight) * 0.22 * cover.y; c = mix(c, vec3(0.82), smoothstep(0.05, 0.0, chord) * 0.75);
      high = mix(cover.x * 0.0011, 0.0009 * sin(3.1416 * f) + 0.0005 * quill, flight); thin = smoothstep(0.40, 0.62, chord) * (1.0 - 0.93 * black) * (0.80 - 0.45 * edge); gloss = 0.035;
    } else if (part == 3.0) {
      float f = fract(vPart.z * 12.0); c *= 1.0 - fine * 0.26 * (smoothstep(0.84, 0.99, f) + smoothstep(0.05, 0.0, abs(f - 0.45))); c *= 0.93 + 0.10 * hash(floor(vPart.z * 12.0)); thin = 0.62 * smoothstep(0.15, 0.40, vPart.y); high = 0.0007 * sin(3.1416 * f);
    } else if (part == 4.0) {
      float lower = smoothstep(0.0006, -0.0006, p.y + 0.0028 + 0.10 * (p.z + 0.28) * 0.12), slit = smoothstep(0.0009, 0.0002, abs(p.y + 0.0028 + 0.012 * (p.z + 0.28))) * smoothstep(-0.3085, -0.304, p.z);
      c = mix(vec3(0.70, 0.43, 0.075), vec3(0.76, 0.56, 0.20), smoothstep(-0.300, -0.313, p.z)); c = mix(c, vec3(0.52, 0.045, 0.02), lower * smoothstep(0.0072, 0.0045, length(p.yz - vec2(-0.0068, -0.2945)))); c *= 1.0 - 0.80 * slit; c *= 0.86 + 0.25 * fibre.y;
      c *= 1.0 - 0.75 * smoothstep(0.0011, 0.0004, length((p.yz - vec2(0.0048, -0.2745)) * vec2(1.0, 0.35))); gloss = 0.05;   // Nasenloch
    } else if (part == 5.0) { c = vec3(0.56, 0.33, 0.29) * (0.80 + 0.35 * fibre.y); }
    else {
      float mantle = smoothstep(0.016, 0.026, p.y + 0.004 * fibre.y) * smoothstep(-0.150, -0.118, p.z) * smoothstep(0.128, 0.095, p.z); vec2 q = vec2(atan(p.x, p.y) * mix(3.0, 4.6, smoothstep(-0.24, -0.08, p.z)), p.z / mix(0.0062, 0.0155, smoothstep(-0.20, -0.06, p.z))), t = tiles(q, 1.0);
      c = mix(c, vec3(0.285, 0.305, 0.335), mantle); float barbs = texture2D(tSand, vec2(q.x * 0.9, q.y * 0.10)).a, tuft = texture2D(tSand, vec2(q.x * 0.11, q.y * 0.045) + 0.3).a; c *= 1.0 - fine * mix(0.13, 0.24, mantle) * t.y; c *= mix(1.0, 0.80 + 0.40 * barbs, fine) * (0.86 + 0.28 * tuft); gloss = 0.012;
      high = (t.x * mix(0.0005, 0.0013, smoothstep(-0.20, -0.06, p.z)) + 0.0010 * tuft + 0.00035 * barbs);
      vec3 streak = vec3(0.50, 0.44, 0.37); c = mix(c, c * streak * 1.5, 0.30 * smoothstep(0.55, 0.75, fibre.x) * smoothstep(-0.13, -0.17, p.z) * smoothstep(-0.25, -0.225, p.z));   // Winterkleid: feine Striche am Hals
      // Auge: gelber Ring, schwarze Pupille, Lichtpunkt
      vec2 e = vec2(p.z + 0.2245, p.y - 0.0165); float r = length(e); c = mix(c, vec3(0.10, 0.06, 0.04), smoothstep(0.0064, 0.0052, r)); c = mix(c, vec3(0.62, 0.52, 0.27) * (0.75 + 0.5 * fibre.x), smoothstep(0.0049, 0.0045, r)); c = mix(c, vec3(0.004), smoothstep(0.0033, 0.0029, r)); if (r < 0.0050) { gloss = 0.25; high = 0.0; }
    }
    // Federn als feines Gefälle, aus der Höhe gerechnet
    vec3 dx = dFdx(vAt), dy = dFdy(vAt), r1 = cross(dy, n), r2 = cross(n, dx); float det = dot(dx, r1); high *= 1.25; vec3 bump = abs(det) * n - sign(det) * (dFdx(high) * r1 + dFdy(high) * r2) * fine; if (dot(bump, bump) > 0.0) n = normalize(bump);
    if (dot(n, view) < 0.0) n = normalize(n - 1.02 * dot(n, view) * view);
    float sun = dot(n, uSun), up = 0.5 + 0.5 * n.y; vec3 sky = heaven(normalize(vec3(n.x, abs(n.y) * 0.8 + 0.25, n.z)), 6.5), sea = heaven(normalize(vec3(n.x, 0.25, n.z)), 7.0) * vec3(0.34, 0.33, 0.33);
    vec3 round_ = heaven(normalize(vec3(uSun.x, 0.30, uSun.z)), 8.0) * 0.55 + heaven(vec3(0.0, 1.0, 0.0), 8.0) * 0.45; sky = mix(sky, round_, 0.50); sea = mix(sea, round_ * 0.52, 0.65); vec3 fill = mix(sea, sky, smoothstep(0.10, 0.85, up)) * 1.15; float self = part == 0.0 ? mix(0.80, 1.0, smoothstep(-0.13, -0.19, p.z)) : part == 2.0 ? mix(0.72, 1.0, smoothstep(0.0, 0.30, vSpan)) : 1.0;
    vec3 light = c * (fill * self + uSunlight * 0.75 * smoothstep(-0.10, 1.0, sun) * mix(0.75, 1.0, self));
    light += c * (0.35 + 0.65 * c) * uSunlight * 0.55 * thin * max(-sun, 0.0);                                      // die Sonne scheint durch die Schwungfedern
    float rim = pow(1.0 - clamp(dot(n, view), 0.0, 1.0), 4.0); light += c * uSunlight * 0.28 * rim * smoothstep(-0.2, 0.7, dot(-view, uSun));   // Flaum am Rand leuchtet
    vec3 h = normalize(view + uSun); light += gloss * (heaven(vec3(reflect(-view, n).x, abs(reflect(-view, n).y), reflect(-view, n).z), 4.0) + uSunlight * 3.0 * pow(max(dot(n, h), 0.0), 60.0)) * (0.35 + 3.0 * rim);
    float away = length(cameraPosition - vAt); vec3 air = heaven(normalize(vec3(-view.x, max(-view.y, 0.02), -view.z)), 5.0);
    gl_FragColor = vec4(mix(light, air, 1.0 - exp(-away * 0.0035)), 1.0);
  }`;

/** shared: uSwell, uSun und die Himmelsfotos aus horizon.js. next liefert Zufall */
export function flock(shared, next) {
  const g = build(), bird = Array.from({ length: GULLS * 3 }, () => next()); g.setAttribute('aBird', new T.InstancedBufferAttribute(new Float32Array(bird), 3));
  const o = new T.Mesh(g, new T.ShaderMaterial({ uniforms: shared, side: T.DoubleSide, vertexShader: VERTEX, fragmentShader: FRAGMENT })); o.frustumCulled = false; o.userData.birds = bird;
  return o;
}
/** Wo die Möwe i gerade ist, dieselbe Rechnung wie im Shader */
export function gullAt(birds, i, t) {
  const [x, y, z] = birds.slice(i * 3, i * 3 + 3), a = t * (0.16 + x * 0.07) + y * 6.28, r = 7 + z * 9;
  return new T.Vector3(-13 + y * 9 - Math.cos(a) * r, 7.5 + x * 6 + Math.sin(a * 1.7) * 0.8 + Math.sin(t * 0.31 + z * 40) * 0.35, -38 - z * 14 - Math.sin(a) * r * 0.6);
}
