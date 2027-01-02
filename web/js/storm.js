// Der Anfang der Geschichte, über Wasser: eine Sturmnacht vor sechzig Jahren. Das U-Boot kämpft sich durch die See, eine riesige Welle bricht über ihm,
// wirft es auf die Seite, und es sinkt über das Heck. Fünf Einstellungen, siehe SHOTS. Wie es weitergeht, zeigt prologue.js.
// Wellen und Boot rechnet seaway.js. Eine eigene kleine Welt wie horizon.js, die die Scene statt des Meeresgrunds zeichnet (siehe Scene.above).
import * as T from '../vendor/three.js';
import { porthole } from './porthole.js';
import { random } from './models.js';
import { BREAK, chop, FALL, G, HIT, PACE, ROGUE, rogue, sailing, smooth, speed, STORM, swell, voyage, WAVES } from './seaway.js';
import { rich, uniforms } from './shaders.js';
import { fineDrift, fineFragment, fineRain, fineSpray, fineVertex, HEAVEN as FINE, SPRAY, Tempest } from './tempest.js';

export { HIT, STORM, BREAK as LIP };
const f = (n) => n.toFixed(5), TAU = 2 * Math.PI, lerp = T.MathUtils.lerp;
/** Wann welche Einstellung anfängt: weit, am Bug, innen am Bullauge, die Welle, danach */
export const SHOTS = { wide: 0, bow: 9, inside: 15, wave: 21.4, after: 28.1 };

/** Blitze: Sekunde, Stärke, Richtung (0 = mitten im Bild), sichtbare Zacke. Mehr als drei Sekunden Abstand und nur ein weiches Nachzucken, nie ein Flackern */
export const BOLTS = [[3.4, 0.75, -0.30, 1], [7.6, 0.45, 0.5, 0], [11.8, 0.6, 0.3, 0], [16.4, 0.45, -0.3, 0], [19.8, 1, 0.12, 1], [23.9, 0.85, -0.20, 1], [29.2, 0.9, 0.24, 1], [33.4, 0.7, -0.26, 1], [38.6, 0.8, 0, 0], [42.4, 0.55, 0, 0]];

let known;
/** Die beiden Fahrten: erst gegen die Wellen an, dann quer vor der großen. Bild und Ton nehmen dieselben */
const ROUTES = [{ from: 0, to: SHOTS.inside, at: [2, 7], heading: 2.25, pace: 2.2 }, { from: SHOTS.inside, to: STORM, heading: 0.05, doomed: true }];
export const voyages = () => known ??= ROUTES.map(voyage);
/** Dasselbe in kleinen Stücken, solange noch niemand darauf wartet. So stockt im Hauptmenü nichts. */
export async function chart() {
  const done = [];
  let end = performance.now() + 4;
  for (const route of ROUTES) {
    const sail = sailing(route);
    let step = sail.next();
    while (!step.done) {
      if (performance.now() > end) { await new Promise((go) => { setTimeout(go, 12); }); end = performance.now() + 4; }
      if (known) return;   // inzwischen hat sie jemand gebraucht und auf einmal gerechnet
      step = sail.next();
    }
    done.push(step.value);
  }
  known ??= done;
}
/** Helligkeit des Blitzes: schnell da, ein Nachzucken, dann langsam weg */
export function bolt(t, calm = false) {
  let light = 0, last = BOLTS[0];
  for (const one of BOLTS) { const u = t - one[0]; if (u < 0) break; last = one; light = one[1] * (Math.exp(-u * 5.0) + 0.42 * Math.exp(-Math.max(0, u - 0.24) * 3.2) * smooth(u, 0.18, 0.26)) * smooth(u, -0.001, 0.04); }
  return [calm ? 0.35 : light, last[2], last[3], last[0]];
}

const GLSL = `
  uniform float uSwell; uniform vec4 uBoat, uSink, uRogue, uLip; uniform vec3 uBolt; uniform vec2 uGlowAt;
  const vec2 R = vec2(${f(ROGUE[0])}, ${f(ROGUE[1])}), S = vec2(${f(-ROGUE[1])}, ${f(ROGUE[0])});
  /** x Höhe, yz Steigung, w wie nah am Kamm */
  vec4 waves(vec2 p) { vec4 w = vec4(0.0);
    ${WAVES.map(([a, b, length, size]) => `{ float q = dot(p, vec2(${f(a)}, ${f(b)})) * ${f(TAU / length)} - uSwell * ${f(speed(length))}, e = exp(sin(q) - 1.0);
      w.x += (2.2 * e - 1.03) * ${f(size)}; w.yz += 2.2 * e * cos(q) * ${f(size * TAU / length)} * vec2(${f(a)}, ${f(b)}); w.w += e * e * ${f(size)}; }`).join('\n')}
    vec2 d = p - uSink.xy; float r = length(d);   // der Strudel, wo sie untergeht
    w.x -= uSink.z * 0.9 * exp(-r * r * 0.10); w.yz += uSink.z * 0.18 * d * exp(-r * r * 0.10);
    return w; }
  /** Die große Welle, quer zum Kamm gerechnet: x wie weit das Wasser nach vorn geworfen ist, y Höhe, zw beider Steigung. body: wie weit draußen am Kamm, tip: Lippe, spent: ausgelaufen */
  vec4 giant(vec2 p, out float u, out float tip, out vec4 state) {
    u = dot(p, R) - uRogue.x; float v = dot(p, S), wide = exp(-pow(v / 44.0, 2.0)), late = abs(v + 1.0) * 0.045 + 0.10 * sin(v * 0.9) + 0.05 * sin(v * 2.1 + 1.0);
    float broad = u > 0.0 ? uRogue.z : uRogue.w, a = u / broad, h = uRogue.y * exp(-a * a), trough = (u - uRogue.z * 1.9 - 3.0) / 5.0, low = 0.20 * uRogue.y * exp(-trough * trough);
    vec4 r = vec4(0.0, (h - low) * wide, 1.0, (-2.0 * a / broad * h + 0.4 * trough * low) * wide);
    // Die Lippe: Das Wasser am Kamm wird nach vorn geworfen und fällt im Bogen. Mal früher, mal später, darum reißt der Kamm nach den Seiten hin auf
    float fall = clamp((uLip.x - max(0.0, late)) / ${f(FALL)}, 0.0, 1.0), after = max(0.0, uLip.x - max(0.0, late) - ${f(FALL)}), back = 1.0 - smoothstep(0.15, 1.5, after);
    float half_ = uRogue.z * 0.52 + 0.1, x = (u - uRogue.z * 0.46) / half_, b = max(0.0, 1.0 - x * x), db = b > 0.0 ? -2.0 * x / half_ : 0.0, ragged = 0.90 + 0.08 * sin(v * 1.3 + 0.6) + 0.04 * sin(v * 2.7);
    float bend = b * b * (3.0 - 2.0 * b), dbend = 6.0 * b * (1.0 - b) * db, reach = 3.7 * fall * back * ragged * wide, drop = (4.2 * fall * fall + 2.2 * after) * (1.0 - smoothstep(0.9, 2.1, after)) * ragged * wide;   // nach dem Aufschlag taucht sie ein, statt als Tuch stehen zu bleiben
    r.x = reach * bend; r.z = 1.0 + reach * dbend; r.y -= drop * bend * bend; r.w -= 2.0 * drop * bend * dbend;
    tip = bend * fall * back; state = vec4(fall, 1.0 - exp(-after * 0.62), wide, bend);
    return r;
  }`;

// Himmel, Dunst und Spiegelung benutzen dieselbe Funktion: jagende Wolken, von innen erhellt, wenn es blitzt. Tief am Horizont reißt es ein wenig auf
const HEAVEN = /* glsl */`
  uniform sampler2D tSand;
  vec3 heaven(vec3 d, float detail) {
    float h = max(d.y, 0.0); vec2 p = d.xz / (h + 0.16), wind = vec2(uSwell * 0.010, uSwell * 0.005);
    float a = texture2D(tSand, p * 0.030 + wind).a, b = texture2D(tSand, p * 0.085 + wind * 1.9 + a * 0.12).a, k = texture2D(tSand, p * 0.23 + wind * 2.6 + b * 0.10).a;
    float body = mix(0.5, a * 0.52 + b * 0.32 + k * 0.16, detail), thick = smoothstep(0.30, 0.68, body);
    vec3 c = mix(vec3(0.030, 0.046, 0.058), vec3(0.0065, 0.010, 0.0150), smoothstep(0.0, 0.42, h));
    c *= mix(1.75, 0.50, thick);
    float turn = atan(d.x, -d.z), gap = atan(sin(turn - uGlowAt.x), cos(turn - uGlowAt.x));
    c += vec3(0.060, 0.090, 0.104) * uGlowAt.y * exp(-gap * gap * 1.7) * exp(-h * 6.5) * mix(1.35, 0.45, thick);
    float side = atan(sin(turn - uBolt.y), cos(turn - uBolt.y)), near = exp(-side * side * 3.2);
    c += vec3(0.30, 0.40, 0.62) * uBolt.x * (0.10 + 0.90 * near) * mix(1.25, 0.28, thick) * (0.35 + 0.65 * smoothstep(0.75, 0.05, h));
    return c;
  }`;

const SEA_VERTEX = /* glsl */`
  varying vec3 vPoint; varying vec2 vFrom; uniform vec2 uCenter; ${GLSL}
  void main() {
    vec2 p = position.xz + uCenter; float far = length(position.xz), u, tip; vec4 state;
    // Um den Kamm der großen Welle rücken die Punkte zusammen, damit die Lippe rund wird
    float c = dot(p, R) - uRogue.x - uRogue.z * 0.5, span = 10.0; p -= R * c * 0.70 * exp(-c * c / (span * span)) * smoothstep(60.0, 30.0, far);
    vec4 w = waves(p), g = giant(p, u, tip, state); float flat_ = 1.0 - smoothstep(140.0, 420.0, far);
    vFrom = p;
    vPoint = vec3(p.x + R.x * g.x, (w.x + g.y) * flat_, p.y + R.y * g.x);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(vPoint, 1.0);
  }`;
const SEA_FRAGMENT = /* glsl */`
  varying vec3 vPoint; varying vec2 vFrom; uniform vec4 uLamps; uniform float uClear; ${GLSL} ${HEAVEN}
  float line(float t, float wide) { return 1.0 - smoothstep(wide * 0.35, wide, abs(t - 0.5)); }
  vec3 ripples(vec2 p, float t) {   // kleine Wellen, vom Wind zu Graten gezogen. z: wie spitz es hier gerade ist
    vec2 sum = vec2(0.0), d = vec2(0.35, 0.937); float k = 2.1, a = 0.25, top = 0.0;
    for (int i = 0; i < 9; i++) {
      float q = dot(p, d) * k - t * sqrt(${f(G)} * k), e = exp(sin(q) - 1.0);
      vec2 s = d * cos(q) * e * a; sum += s; top += e * e * a; p += s * 2.6 / k;
      d = mat2(-0.55, 0.835, -0.835, -0.55) * d; k *= 1.50; a *= 0.87;
    }
    return vec3(sum, top);
  }
  void main() {
    vec3 eye = cameraPosition - vPoint, view = normalize(eye); float away = length(eye), calm = 1.0 / (1.0 + away * 0.024), u, tip; vec4 state; if (1.0 / gl_FragCoord.w < uClear) discard;   // innen im Boot ist kein Meer
    vec4 w = waves(vFrom), g = giant(vFrom, u, tip, state); vec2 at = vFrom; vec3 small = ripples(at, uSwell);
    // Regen: Aus der Nähe prasselt die Haut des Wassers, zu fein für einzelne Ringe
    float beat = floor(uSwell * 14.0); vec2 patter = (texture2D(tSand, vPoint.xz * 1.9 + fract(beat * vec2(0.371, 0.713))).ba - 0.5) * 0.55 * smoothstep(13.0, 3.0, away);
    vec2 slope = w.yz + small.xy * calm + patter; float along = dot(slope, R) + g.w, across = dot(slope, S);
    vec3 n = vec3(-along, -across * g.z, max(g.z, -1.5)); n = normalize(vec3(R.x * n.x + S.x * n.y, n.z, R.y * n.x + S.y * n.y)); if (dot(n, view) < 0.0) n = normalize(n - view * dot(n, view) * 1.05);
    vec3 mirror = reflect(-view, n); float below = smoothstep(0.0, -0.5, mirror.y); mirror.y = abs(mirror.y) + 0.02;
    float high = w.x + g.y, crest = smoothstep(0.1, 1.9, high), fresnel = 0.02 + 0.98 * pow(clamp(1.0 - dot(n, view), 0.0, 1.0), 5.0) * (1.0 - 0.85 * smoothstep(0.1, 0.5, tip));
    vec3 sky = heaven(normalize(mirror), 0.6) * mix(1.0, 0.35, below), deep = mix(vec3(0.0016, 0.0072, 0.0104), vec3(0.0050, 0.031, 0.036), crest) * (1.0 + 1.7 * uBolt.x);
    // Dünnes Wasser leuchtet, wenn das Licht dahinter steht: der Kamm und die Lippe der brechenden Welle
    float top = g.y / max(uRogue.y, 0.1) * (1.0 - state.y), pull = texture2D(tSand, vec2(dot(vFrom, S) * 0.21, u * 0.035 + uSwell * 0.02)).a, thin = clamp(tip * 0.8 + smoothstep(0.45, 1.0, top) * 0.6 + smoothstep(1.0, 1.9, w.x) * 0.18, 0.0, 1.0) * (0.45 + 0.9 * pull + 0.9 * (small.z - 0.3)), turn = atan(-view.x, view.z), gap = atan(sin(turn - uGlowAt.x), cos(turn - uGlowAt.x)), flash = atan(sin(turn - uBolt.y), cos(turn - uBolt.y));
    vec3 c = mix(deep, sky, min(fresnel, 0.82));
    c += vec3(0.013, 0.078, 0.076) * thin * (0.32 * uGlowAt.y * exp(-gap * gap * 1.4) + 1.9 * uBolt.x * (0.25 + 0.75 * exp(-flash * flash * 1.6)));
    vec3 light = normalize(vec3(sin(uBolt.y), 0.30, -cos(uBolt.y))); c += vec3(0.70, 0.86, 1.15) * uBolt.x * pow(max(dot(mirror, light), 0.0), 26.0) * 0.9;
    // Schaum: Kämme brechen, der Wind zieht lange Fäden, am Rumpf kocht es, und wo die große Welle war, bleibt ein weißes Feld
    vec2 streak = vec2(dot(at, S), dot(at, R));
    float t1 = texture2D(tSand, at * 0.13 + slope * 0.06 - uSwell * 0.010).a, t2 = texture2D(tSand, mat2(0.80, 0.60, -0.60, 0.80) * at * 0.46 + slope * 0.08 + t1 * 0.07 + uSwell * 0.007).a, t3 = texture2D(tSand, mat2(0.36, 0.93, -0.93, 0.36) * at * 1.7 + t2 * 0.05).a, fine = texture2D(tSand, mat2(0.70, -0.71, 0.71, 0.70) * at * 3.9 + t3 * 0.10).a, mass = t1 * 0.26 + t2 * 0.34 + t3 * 0.28 + fine * 0.12, thread = texture2D(tSand, streak * vec2(0.50, 0.040) + 0.2).a;
    float breaking = smoothstep(0.72, 1.30, w.w + (small.z - 0.32) * 0.40 + (t1 - 0.5) * 0.65), wind = smoothstep(0.56, 0.80, thread) * 0.34 * smoothstep(80.0, 14.0, away);
    float broke = smoothstep(0.55, 1.0, state.x) * state.z, front = u - uRogue.z * 0.6 - g.x;
    float roar = max(tip * smoothstep(0.35, 0.85, tip) * (0.75 + 0.5 * t2 + 1.2 * smoothstep(0.75, 1.0, state.x)), broke * smoothstep(2.6, -0.6, front) * exp(min(0.0, u + 2.0) * 0.045) * mix(1.0, 0.62, state.y));   // die Lippe, dann die Walze und ihre Spur
    roar = max(roar, smoothstep(0.80, 1.0, g.y / max(uRogue.y, 0.1)) * (0.35 + 0.45 * state.x) * step(0.5, state.z));   // der Kamm ist schon vorher weiß gefranst
    vec2 q = vPoint.xz - uBoat.xy; q = vec2(dot(q, uBoat.zw), dot(q, vec2(-uBoat.w, uBoat.z))); float hull = length(vec2(max(abs(q.x) - 2.4, 0.0), q.y)) - 0.7 + (t1 - 0.5) * 1.4;
    float boil = uLamps.w * smoothstep(2.6, 0.0, hull), wake = uLamps.w * smoothstep(2.0, 0.2, abs(q.y) + (t2 - 0.5) * 1.6) * smoothstep(-13.0, -2.5, q.x) * step(q.x, -1.0) * 0.6, sunk = uSink.w * smoothstep(5.2, 0.5, length(vPoint.xz - uSink.xy) + (t1 - 0.5) * 3.0);
    float cover = clamp(max(max(max(breaking, wind), max(roar, wake)), max(boil * 0.8, sunk)), 0.0, 1.0), dense = smoothstep(0.50, 1.0, cover), hold = 1.12 - 0.15 * smoothstep(0.30, 0.95, state.x) + smoothstep(0.34, 0.50, state.y);
    if (state.w * (0.78 + 0.22 * t3 + 0.18 * t2) > hold) discard;   // der Rand der Lippe zerreißt in Fetzen
    float thick = mix(0.012, 0.15, cover * cover), net = max(line(t2 + (fine - 0.5) * 0.06, thick), 0.75 * line(t3 + (fine - 0.5) * 0.10, thick * 0.8)) * mix(0.45, 0.95, cover), foam = max(net, smoothstep(0.60, 0.40, 1.0 - mass + (1.0 - dense) * 0.42 - 0.08) * smoothstep(0.35, 0.6, cover)) * smoothstep(0.02, 0.16, cover);   // dünner Schaum zieht Netze, dicker deckt
    float bulk = clamp(0.5 + 1.2 * (t2 - 0.5) + 1.3 * (t3 - 0.5) + 1.1 * (fine - 0.5), 0.0, 1.4), lit = 0.35 + 0.65 * max(0.0, dot(n, normalize(vec3(sin(uGlowAt.x) * 0.6, 0.75, -cos(uGlowAt.x) * 0.6))));   // dichter Schaum ist nicht flach: Er hat Buckel und Löcher
    vec3 froth = (vec3(0.060, 0.082, 0.097) * (0.8 + 0.7 * uGlowAt.y) + vec3(0.27, 0.36, 0.52) * uBolt.x) * mix(0.45, 1.5, bulk) * lit * 1.25;
    // Die Lampen des Boots liegen warm auf dem Wasser und leuchten noch, wenn es schon darunter ist
    vec3 to = vec3(uBoat.x, uLamps.x, uBoat.y) - vPoint; float reach = dot(to, to); vec3 warm = vec3(1.0, 0.62, 0.26) * uLamps.y;
    froth += warm * 0.40 / (1.0 + reach * 0.20) * max(0.0, 0.35 + 0.65 * dot(n, normalize(to)));
    c += warm * smoothstep(0.35, 0.85, g.z) * pow(max(dot(mirror, normalize(to)), 0.0), 20.0) * 0.9 / (1.0 + reach * 0.03) + warm * uLamps.z * vec3(0.26, 0.80, 1.0) * exp(-dot(q, q) * 0.10) * 0.36 * (0.7 + 0.6 * t2);
    c = mix(c, froth, foam * 0.92 * mix(1.0, 0.45, smoothstep(24.0, 110.0, away)));
    vec3 far = heaven(normalize(vec3(-view.x, 0.010, -view.z)), 0.0); c = mix(c, far, smoothstep(30.0, 230.0, away) * 0.94);   // Regen und Gischt schlucken die Ferne
    gl_FragColor = vec4(c, 1.0);
  }`;

const DOME_FRAGMENT = /* glsl */`
  varying vec3 vDir; ${GLSL} ${HEAVEN}
  float dice(float n) { return fract(sin(n * 91.345) * 47453.5453); }
  float edge(float y, float seed) { float x = 0.0, a = 0.052, k = 13.0; for (int i = 0; i < 7; i++) { float q = y * k + seed * 31.0 + float(i) * 7.0, n = floor(q); x += a * (mix(dice(n), dice(n + 1.0), q - n) - 0.5); a *= 0.56; k *= 1.95; } return x; }   // geknickt, nicht geschwungen
  void main() {
    vec3 d = normalize(vDir), c = heaven(d, 1.0);
    if (uBolt.z > 0.01 && d.y > -0.02 && d.y < 0.55) {   // die Zacke: ein haarfeiner heller Kanal, davon ab viele schwache Äste, die nach unten auslaufen
      float side = atan(d.x, -d.z) - uBolt.y; side = atan(sin(side), cos(side)); float y = d.y, seed = floor(uBolt.y * 97.0) * 0.137, near = abs(side - edge(y, seed)), line = 5.0 * smoothstep(0.0013, 0.0004, near) + 0.050 * exp(-near * 260.0) + 0.016 * exp(-near * 16.0);
      for (int i = 0; i < 9; i++) {
        float n = float(i), at = 0.07 + 0.042 * n + 0.03 * dice(n + seed), run = at - y, long_ = 0.035 + 0.11 * dice(n * 3.1 + seed); if (run < 0.0 || run > long_) continue;
        float lean = (dice(n * 5.7 + seed) > 0.45 ? 1.0 : -1.0) * (0.30 + 0.75 * dice(n * 2.3 + seed)), way = edge(at, seed) + lean * run + (edge(y * 1.6, seed + n + 0.5) - edge(at * 1.6, seed + n + 0.5)) * 0.75, off = abs(side - way), thin = 1.0 - run / long_;
        line += thin * (0.95 * smoothstep(0.0010, 0.0003, off) + 0.012 * exp(-off * 260.0));
        float from = long_ * (0.25 + 0.4 * dice(n * 7.9)), twig = run - from; if (twig > 0.0) { off = abs(side - way + sign(lean) * twig * (0.7 + dice(n * 1.7)) + (edge(y * 2.6, n) - edge((at - from) * 2.6, n)) * 0.4); line += thin * smoothstep(0.045, 0.0, twig) * 0.45 * smoothstep(0.0009, 0.0003, off); }
      }
      c += vec3(1.5, 1.9, 2.7) * line * uBolt.z * smoothstep(0.52, 0.24, y + 0.10 * (texture2D(tSand, d.xz * 0.6).a - 0.5));   // oben verschwindet er in den Wolken
    }
    gl_FragColor = vec4(c, 1.0);
  }`;

/** Regen: dünne Streifen rund um die Kamera, vom Sturm schräg getrieben. Den Fall rechnet die Grafikkarte */
const RAIN_VERTEX = /* glsl */`
  attribute vec4 aSeed; uniform float uSwell, uAspect; varying float vShade;
  void main() {
    vec3 box = vec3(24.0, 14.0, 24.0), fall = vec3(${f(ROGUE[0] * 6.5 + 1.6)}, -8.5 - aSeed.w * 3.0, ${f(ROGUE[1] * 6.5)}), p = mod(aSeed.xyz * box + fall * uSwell - cameraPosition, box) - box * 0.5 + cameraPosition;
    vec4 a = viewMatrix * vec4(p, 1.0), b = viewMatrix * vec4(p - fall * 0.042, 1.0); vec4 pa = projectionMatrix * a, pb = projectionMatrix * b;
    vec2 way = normalize((pb.xy / pb.w - pa.xy / pa.w) * vec2(uAspect, 1.0) + 1e-5), wide = vec2(-way.y / uAspect, way.x) * position.x * 0.0010 * (1.0 + 4.0 / max(-a.z, 1.0));
    gl_Position = position.y > 0.5 ? pb : pa; gl_Position.xy += wide * gl_Position.w;
    vShade = (0.25 + 0.75 * aSeed.w) * smoothstep(1.2, 3.5, -a.z) * smoothstep(14.0, 6.0, -a.z) * (1.0 - position.y * 0.8);
    if (a.z > -1.0 || b.z > -1.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }`;
function rain() {
  const next = random(41), g = new T.InstancedBufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
  g.setAttribute('aSeed', new T.InstancedBufferAttribute(Float32Array.from({ length: 4600 * 4 }, next), 4)); g.instanceCount = 4600;
  return g;
}

/** Alles Wasser, das fliegt: von der Lippe gerissen, beim Aufschlag, am Bug, vom Deck, und die Luft, die aus ihr schießt, wenn sie sinkt. aBorn: Sekunde, Dauer, Größe, 0 Tropfen oder 1 Dunst */
function spray(rides) {
  const next = random(63), either = () => next() * 2 - 1, from = [], push = [], born = [], [rx, rz] = ROGUE;
  const add = (at, v, time, life, size, mist) => { from.push(...at); push.push(...v); born.push(time, life, size, mist); };
  const drop = () => 0.007 + next() ** 4 * 0.045, on = (u, y, v) => [rx * u - rz * v, y, rz * u + rx * v], wayOn = (a, up, b) => [rx * a - rz * b, up, rz * a + rx * b];
  for (let i = 0; i < 1500; i++) {   // Tropfen und Dunst, die der Wind schon vom fallenden Kamm reißt
    const mist = i % 5 === 0, t = BREAK - 1.6 + next() * (FALL + 1.6), w = rogue(t), v = either() * 15, u = w.at + w.front * 0.45 + w.reach * (0.6 + next() * 0.4);
    add(on(u, w.high * 0.93 - w.drop + chop(...on(u, 0, v).filter((_, k) => k !== 1), t)[0], v), wayOn(PACE + next() * 1.6, 0.3 + next() * 1.1, either() * 0.5), t, mist ? 1.6 + next() : 1.3 + next(), mist ? 0.35 + next() * 0.7 : drop(), Number(mist));
  }
  for (let i = 0; i < 7400; i++) {   // Tonnen von Wasser schlagen auf, in der Mitte auf das Boot: Eine weiße Wand steht auf und verschluckt es
    const mist = i % 7 === 0, near = i % 3 === 0, v = near ? either() * 2.8 : either() * 16, t = BREAK + FALL + Math.abs(v + 1) * 0.045 - 0.16 + next() ** (mist ? 2.4 : 1.7) * 1.3, w = rogue(BREAK + FALL), u = w.at + w.front * 0.5 + 3.3 + (t - BREAK - FALL) * PACE + either() * 0.6, up = next() ** 1.7;
    const [x, , z] = on(u, 0, v);
    add([x, Math.max(0.2, swell(x, z, Math.min(t, BREAK + FALL + 0.3)) * 0.75), z], wayOn(PACE * (0.55 + next() * 0.75), mist ? 0.8 + next() * (near ? 4.2 : 3.0) : 1.2 + up * (near ? 6.6 : 4.8), either() * 1.5), t, mist ? 1.3 + next() * 1.0 : 1.7 + next() * 1.1, mist ? 0.45 + next() ** 1.5 * 1.1 : drop() * 1.25, mist ? 1 + near * 0.6 : 0);
  }
  for (let i = 0; i < 1500; i++) {   // die ganze Kante schäumt auf, wo sie eintaucht
    const mist = i % 2 === 0, v = either() * 17, t = BREAK + FALL * 0.86 + Math.max(0, Math.abs(v + 1) * 0.045) + next() * 0.95, w = rogue(Math.min(t, BREAK + FALL)), u = w.at + w.front * 0.5 + 3.5 + Math.max(0, t - BREAK - FALL) * PACE, [x, , z] = on(u, 0, v);
    add([x, Math.max(-0.4, chop(x, z, t)[0] - 0.35 + next() * 0.4), z], wayOn(PACE * (0.75 + next() * 0.5), 0.5 + next() * 1.5, either() * 0.6), t, 0.9 + next() * 0.9, mist ? 0.35 + next() * 0.65 : drop() * 1.3, mist ? 1.5 : 0);
  }
  for (const ride of rides) for (const { t, at, force, yaw, v } of ride.slams) {   // der Bug schlägt ein: ein Fächer nach beiden Seiten
    const c = Math.cos(yaw), s = -Math.sin(yaw), many = Math.round(Math.min(1700, 420 + 520 * force));
    for (let i = 0; i < many; i++) { const mist = i % 12 === 0, w = next() < 0.5 ? -1 : 1, out = 0.5 + next() * 2.2, up = next() ** 1.5 * (1.0 + 1.5 * force), back = next() * 1.9;
      add([at[0] - c * back - s * w * 0.35, at[1] - 0.05, at[2] - s * back + c * w * 0.35], [v[0] - s * w * out + rx * 0.6 + c * 0.4, 0.5 + up, v[1] + c * w * out + rz * 0.6 + s * 0.4], t - 0.08 + next() ** 2 * 0.55, mist ? 1.5 + next() : 1.1 + next() * 0.9, mist ? 0.22 + next() * 0.45 : drop(), Number(mist)); }
  }
  for (const ride of rides) for (let i = 0; i < 1500; i++) {   // Wasser läuft vom Deck ab
    const t = ride.from + next() * (ride.to - ride.from), [x, y, z, yaw, , roll, wet, deep] = ride.at(t); if (wet < 0.12 || deep > 0.93 || next() > wet * 1.3) continue;
    const c = Math.cos(yaw), s = -Math.sin(yaw), w = next() < 0.5 ? -1 : 1, a = -2.2 + next() * 4.6;
    add([x + c * a - s * w * 0.72, y + 0.42 - w * Math.sin(roll) * 0.6, z + s * a + c * w * 0.72], [-s * w * 0.5, 0.05, c * w * 0.5], t, 0.7 + next() * 0.3, drop() * 0.9, 0);
  }
  const last = rides.at(-1);
  for (let i = 0; i < 1700; i++) {   // Luft und Wasser, wenn sie sinkt
    const mist = i % 9 === 0, a = next() * TAU, r = next() * 1.3, t = HIT + 5.6 + next() * (STORM - HIT - 5.2), [x, , z] = last.at(t), px = x + Math.cos(a) * r - 0.6, pz = z + Math.sin(a) * r;
    add([px, swell(px, pz, t) - 0.05, pz], [Math.cos(a) * 0.5 + rx * 0.4, 0.6 + next() ** 1.5 * 2.6, Math.sin(a) * 0.5 + rz * 0.4], t, mist ? 2.0 : 1.5, mist ? 0.4 + next() * 0.5 : drop(), Number(mist));
  }
  const g = new T.BufferGeometry();
  return g.setAttribute('position', new T.Float32BufferAttribute(from, 3)).setAttribute('aPush', new T.Float32BufferAttribute(push, 3)).setAttribute('aBorn', new T.Float32BufferAttribute(born, 4));
}
const SPRAY_VERTEX = /* glsl */`
  attribute vec3 aPush; attribute vec4 aBorn; uniform float uAge, uScale; varying vec3 vLook;
  void main() {
    float t = uAge - aBorn.x, part = t / aBorn.y, mist = min(aBorn.w, 1.0), slow = mix(0.45, 1.1, mist);   // w über 1: besonders dichter Dunst
    vec3 p = position + aPush * (1.0 - exp(-slow * t)) / slow + vec3(${f(ROGUE[0])}, 0.0, ${f(ROGUE[1])}) * 2.4 * t * t / (t + 0.8) * mix(0.35, 1.0, mist) - vec3(0.0, mix(${f(G / 2)}, 0.30, mist) * t * t, 0.0);
    bool gone = t < 0.0 || part > 1.0; vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vLook = vec3(mist, mix(0.75 * (1.0 - part * part), 0.19 * smoothstep(0.0, 0.10, part) * (1.0 - part) * (1.0 + 1.2 * (aBorn.w - mist)), mist) * mix(smoothstep(0.4, 1.6, -mv.z), smoothstep(2.0, 8.0, -mv.z), mist), fract(aBorn.x * 91.7));
    gl_PointSize = gone ? 0.0 : max(mix(1.3, 0.0, mist), aBorn.z * (1.0 + mist * t * 1.2) * uScale / -mv.z);
    gl_Position = gone || mv.z > -0.35 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
  }`;
const SPRAY_FRAGMENT = /* glsl */`
  varying vec3 vLook; uniform vec3 uBolt; uniform vec2 uGlowAt; uniform sampler2D tSand;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0; float d = length(p); if (d > 1.0) discard;
    float n = vLook.x > 0.5 ? texture2D(tSand, p * 0.17 + vLook.z * 7.0).a * 0.62 + texture2D(tSand, p * 0.55 - vLook.z * 3.0).a * 0.38 : 0.6;
    gl_FragColor = vec4((vec3(0.070, 0.098, 0.118) * (0.8 + 0.6 * uGlowAt.y) + vec3(0.60, 0.80, 1.15) * uBolt.x) * mix(1.0, 0.45 + 1.9 * (n - 0.25) - 0.30 * p.y, vLook.x), vLook.y * (vLook.x > 0.5 ? smoothstep(1.0, 0.35, d + (0.5 - n) * 0.9) * smoothstep(0.34, 0.62, n) * 1.7 : smoothstep(1.0, 0.4, d)));
  }`;
/** Der Sturm reißt überall Schleier von den Kämmen. Wo gerade einer ist, sieht die Grafikkarte selbst nach */
const DRIFT_VERTEX = /* glsl */`
  attribute vec4 aSeed; uniform vec2 uCenter; uniform float uScale; varying vec3 vLook; ${GLSL}
  void main() {
    float life = 1.7 + aSeed.w, turn = uSwell / life + aSeed.z * 7.0, n = floor(turn), part = fract(turn), t = part * life; vec2 h = fract(sin(vec2(n * 12.9898 + aSeed.x * 78.233, n * 39.346 + aSeed.y * 11.135)) * 43758.5453) * 2.0 - 1.0;
    vec2 at = uCenter + h * vec2(34.0) * (0.35 + 0.65 * abs(h.yx)); float now = uSwell - t; vec2 lead = R * 0.0;
    vec4 w = vec4(0.0); { ${WAVES.map(([a, b, length, size]) => `{ float e = exp(sin(dot(at, vec2(${f(a)}, ${f(b)})) * ${f(TAU / length)} - now * ${f(speed(length))}) - 1.0); w.x += (2.2 * e - 1.03) * ${f(size)}; w.w += e * e * ${f(size)}; }`).join(' ')} }
    float strong = smoothstep(0.62, 1.0, w.w), away = abs(dot(at, R) - uRogue.x);
    vec3 p = vec3(at.x, w.x + 0.05, at.y) + vec3(R.x * 4.6 + 0.8, 0.0, R.y * 4.6) * t + vec3(0.0, 0.35 * t, 0.0); vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vLook = vec3(1.0, 0.20 * strong * smoothstep(0.0, 0.15, part) * (1.0 - part) * smoothstep(1.5, 5.0, -mv.z), aSeed.x);
    gl_PointSize = strong > 0.0 ? (0.35 + 0.55 * aSeed.y) * (1.0 + t * 0.9) * uScale / max(0.5, -mv.z) : 0.0;
    gl_Position = strong > 0.0 && mv.z < -1.0 && away > 9.0 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
  }`;

const V = () => new T.Vector3(), glance = V();

export class Storm {
  /** photos: für „Tiefsee“, siehe loadTempest */
  constructor(renderer, photos = null) {
    this.fine = photos && rich.on ? new Tempest(renderer, photos, G) : null;
    const sky = this.fine ? FINE : HEAVEN, plain = (shader) => (this.fine ? shader.replace(HEAVEN, FINE) : shader);
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(36, 1, 0.3, 1200);
    this.calm = false;   // „Weniger Bewegung“: Blitze als ruhiges Licht
    // Zwei Fahrten: Erst kämpft sie sich gegen die See an, dann liegt sie quer
    this.rides = voyages();
    const shared = this.shared = { tSand: uniforms.tSand, uSwell: { value: 0 }, uAge: { value: 0 }, uScale: this.scale = { value: 800 }, uAspect: { value: 1.6 }, uBolt: { value: V() }, uCenter: { value: new T.Vector2() }, uGlowAt: { value: new T.Vector2(0, 1) }, uClear: { value: 0 },
      uRogue: { value: new T.Vector4() }, uLip: { value: new T.Vector4() }, uBoat: { value: new T.Vector4(0, 0, 1, 0) }, uSink: { value: new T.Vector4() }, uLamps: { value: new T.Vector4(0.5, 1, 0, 1) }, ...this.fine?.shared };
    const dome = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: shared, fragmentShader: plain(DOME_FRAGMENT),
      vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }' });
    this.sky = new T.Mesh(new T.SphereGeometry(900, 48, 32), dome);
    this.sky.renderOrder = 2;
    const room = new T.Scene(), pmrem = new T.PMREMGenerator(renderer);
    room.add(new T.Mesh(new T.SphereGeometry(10, 48, 32), dome));
    this.scene.environment = pmrem.fromScene(room, 0.02).texture;
    pmrem.dispose();
    this.flash = new T.DirectionalLight('#b9d2ff', 0);
    this.rim = new T.DirectionalLight('#86a9c8', 0.85); this.front = new T.DirectionalLight('#5d7f9c', 0.42); this.air = new T.HemisphereLight('#5b7890', '#0b1a20', 0.55);   // ein Rest Mondlicht hinter den Wolken
    this.scene.add(this.sky, this.flash, this.flash.target, this.rim, this.rim.target, this.front, this.front.target, this.air);

    const n = this.fine ? 460 : 230, g = new T.PlaneGeometry(2, 2, n, n).rotateX(-Math.PI / 2), p = g.attributes.position;
    const spread = (v) => Math.sign(v) * (Math.abs(v) * 30 + Math.abs(v) ** 5 * 900);
    for (let i = 0; i < p.count; i++) p.setXYZ(i, spread(p.getX(i)), 0, spread(p.getZ(i)));
    const drop = this.fine ? SPRAY : SPRAY_FRAGMENT, mist = { transparent: true, depthWrite: false }, next = random(17), seeds = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(new Float32Array(900 * 3), 3)).setAttribute('aSeed', new T.Float32BufferAttribute(Float32Array.from({ length: 900 * 4 }, next), 4));
    this.sea = new T.Mesh(g, new T.ShaderMaterial({ uniforms: shared, vertexShader: this.fine ? fineVertex(SEA_VERTEX) : SEA_VERTEX, fragmentShader: this.fine ? fineFragment(plain(SEA_FRAGMENT)) : SEA_FRAGMENT, side: T.DoubleSide }));
    const drops = new T.Points(spray(this.rides), new T.ShaderMaterial({ uniforms: shared, vertexShader: this.fine ? fineSpray(SPRAY_VERTEX) : SPRAY_VERTEX, fragmentShader: drop, ...mist })), drift = new T.Points(seeds, new T.ShaderMaterial({ uniforms: shared, vertexShader: this.fine ? fineDrift(DRIFT_VERTEX) : DRIFT_VERTEX, fragmentShader: drop, ...mist }));
    this.streaks = new T.Mesh(rain(), new T.ShaderMaterial({ uniforms: shared, vertexShader: this.fine ? fineRain(RAIN_VERTEX) : RAIN_VERTEX, transparent: true, depthWrite: false, depthTest: true, side: T.DoubleSide, blending: T.AdditiveBlending,
      fragmentShader: 'varying float vShade; uniform vec3 uBolt; uniform vec2 uGlowAt; void main() { gl_FragColor = vec4((vec3(0.060, 0.082, 0.100) * (0.7 + 0.5 * uGlowAt.y) + vec3(0.45, 0.62, 0.90) * uBolt.x) * vShade, 1.0); }' }));
    for (const one of [this.sea, drops, drift, this.streaks]) one.frustumCulled = false;
    drift.renderOrder = 4; drops.renderOrder = 5; this.streaks.renderOrder = 6;
    this.boat = new T.Group(); this.boat.rotation.order = 'YZX';
    this.lamp = new T.PointLight('#ffb35c', 5, 7, 1.6);
    this.window = porthole(shared, sky, GLSL);
    this.camera.add(this.window.group);
    this.apart = [this.sea, this.sky, drops, drift, this.streaks, this.window.group];   // was sich nicht spiegelt
    this.scene.add(this.camera, this.sea, this.boat, drift, drops, this.streaks);
  }

  /** Vor jedem Bild auf der höchsten Stufe, siehe horizon.js */
  before(w, h) { if (this.boat.visible) this.fine?.before(this.shared.uSwell.value, this.scene, this.camera, this.level, this.apart, w, h); else this.fine?.ocean.update(this.shared.uSwell.value); }

  /** Das Boot, wie es damals war, siehe twin() in meridian.js */
  moor(meridian) {
    this.boat.clear();
    this.boat.add(meridian.twin(), this.lamp);
    this.lamp.position.set(0.7, 1.1, 1.3);
    this.propeller = this.boat.getObjectByName('propeller');
    this.look = meridian.look;
  }

  /** Gibt den Speicher der Grafikkarte wieder frei. Das Boot gehört der Meridian und bleibt */
  done() {
    this.boat.removeFromParent();
    if (this.look) this.look.uWash.value = 0;
    this.scene.environment.dispose(); this.fine?.done();
    this.scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  }

  /** Mittel über eine kurze Weile, damit die Kamera schwer wirkt und nicht jedem Kräuseln folgt */
  steady(age, reach, read) { const out = [0, 0, 0]; for (let i = -3; i <= 3; i++) read(age + i * reach / 3).forEach((q, k) => { out[k] += q / 7; }); return out; }

  update(time, age, aspect) {
    const { shared, boat, camera: c } = this, [light, side, seen] = bolt(age, this.calm), ride = this.rides[Number(age >= SHOTS.inside)], [x0, y0, z0, yaw, pitch, roll, wet, deep] = ride.at(age), w = rogue(age), along = [Math.cos(yaw), -Math.sin(yaw)], out = [-along[1], along[0]];
    // Die Welle reißt sie mit auf ihren Rücken. Ohne das hinge sie vor der Kante in der Luft, wo das Wasser schon heruntergefallen ist
    const ahead = x0 * ROGUE[0] + z0 * ROGUE[1] - w.at + 2.4, back = (ahead + Math.sqrt(ahead * ahead + 0.25)) / 2 * smooth(age, HIT - 0.5, HIT + 0.2) * (1 - smooth(age, HIT + 1, HIT + 2)), x = x0 - ROGUE[0] * back, z = z0 - ROGUE[1] * back, y = back ? y0 + swell(x, z, age) - swell(x0, z0, age) : y0;
    boat.position.set(x, y, z); boat.rotation.set(roll, yaw, pitch);
    shared.uSwell.value = shared.uAge.value = age; shared.uAspect.value = aspect;
    shared.uRogue.value.set(w.at, w.high, w.front, w.rear); shared.uLip.value.set(age - BREAK, 0, 0, 0);
    const surface = this.level = swell(x, z, age), under = smooth(surface - y, 0.9, 2.3), down = smooth(age, HIT + 6.2, STORM - 0.6);
    if (this.propeller) this.propeller.rotation.x = -age * 9 * (1 - smooth(age, HIT, HIT + 1.5)) - age;
    const blink = age > HIT + 3 ? 0.55 + 0.45 * Math.sign(Math.sin(age * 5.1) + Math.sin(age * 3.3) + 0.9) : 1;   // die Lampen beginnen zu flackern, langsam
    this.blink = (this.blink ?? 1) + (blink - (this.blink ?? 1)) * 0.25;
    this.lamp.intensity = 5 * this.blink * (1 - 0.7 * under);
    if (this.look) this.look.uWash.value = Math.min(1, wet * 1.15);
    shared.uBoat.value.set(x, z, ...along);
    shared.uLamps.value.set(y + 0.4, 0.9 * this.blink * (1 - under), this.blink * under * (1 - smooth(surface - y, 3.2, 6.5)), smooth(deep, 0.05, 0.3) * (1 - 0.8 * down));
    shared.uSink.value.set(x - along[0] * 0.8, z - along[1] * 0.8, smooth(age, HIT + 6.4, HIT + 8.6) * (1 - 0.6 * smooth(age, STORM - 0.8, STORM + 1)), smooth(age, HIT + 5.4, HIT + 7.8));

    // --- Die Kamera: fünf Einstellungen. Sie schwimmt selbst mit, bleibt aber über dem Wasser
    const far = Math.max(1, 1.5 / aspect), here = (t) => this.rides[Number(age >= SHOTS.inside)].at(t), [bx, by, bz] = this.steady(age, 1.1, here), inside = age >= SHOTS.inside && age < SHOTS.wave;
    const from = (a, o, base = [bx, 0, bz]) => [base[0] + along[0] * a + out[0] * o, base[2] + along[1] * a + out[1] * o], float = (px, pz, least, share, lift) => Math.max(swell(px, pz, age) + least, this.steady(age, 1.6, (t) => [swell(px, pz, t), 0, 0])[0] * share + lift);
    let glow = [0, 1], fov = 36, shake = 0, nod = Math.sin(age * 0.55) * 0.04;
    if (age < SHOTS.bow) {   // weit: sie ist winzig zwischen den Bergen
      const u = age / SHOTS.bow, [px, pz] = from(9 - 3 * u, (25 - 6 * u) * far);
      c.position.set(px, float(px, pz, 0.9, 0.55, 2.3), pz); glance.set(bx, 0.55 + by * 0.4, bz); fov = 27;
    } else if (age < SHOTS.inside) {   // dicht am Bug
      const u = (age - SHOTS.bow) / (SHOTS.inside - SHOTS.bow), [px, pz] = from(5.3 - 0.5 * u, (3.3 - 0.5 * u) * far);
      glance.set(bx + along[0] * 1.0, by * 0.75 + y * 0.25 + 0.55, bz + along[1] * 1.0);
      // Keine Welle darf ihr länger die Sicht nehmen: So hoch muss die Kamera, damit sie über alles dazwischen hinwegsieht
      const see = this.steady(age, 1.0, (t) => [Math.max(...[0.25, 0.45, 0.65].map((k) => (swell(lerp(px, bx, k), lerp(pz, bz, k), t) + 0.05 - (by + 0.45) * k) / (1 - k))), 0, 0])[0];
      c.position.set(px, Math.min(4.2, Math.max(float(px, pz, 0.45, 0.85, 1.15), see)), pz); fov = 42; nod *= 1.6;
    } else if (inside) {   // innen, der Blick geht nach Backbord hinaus
      const p = glance.set(0.45, 0.42, -0.95).applyEuler(boat.rotation).add(boat.position); c.position.copy(p); fov = 45;
    } else if (age < SHOTS.after) {   // tief im Wellental davor: Die Wand wächst hinter ihr und bricht
      const u = (age - SHOTS.wave) / (SHOTS.after - SHOTS.wave), [px, pz] = [bx * 0.4 + ROGUE[0] * 10.6 * far - ROGUE[1] * 3.4, bz * 0.3 + ROGUE[1] * 10.6 * far + ROGUE[0] * 3.4];
      c.position.set(px, float(px, pz, 0.7, 0.8, 1.35), pz); glance.set(bx + 0.2, Math.max(0.4, by * 0.55) + 1.15 * smooth(age, HIT - 5, HIT - 1.5), bz); fov = 40 - 3 * u;
      shake = 0.09 * smooth(age, BREAK + FALL - 0.1, BREAK + FALL + 0.1) * Math.exp(-Math.max(0, age - BREAK - FALL) * 0.9);
    } else {   // danach, von der Seite: Schaum, sie richtet sich auf, funkt und sinkt übers Heck
      const u = (age - SHOTS.after) / (STORM - SHOTS.after), [px, pz] = from(2.6 - 1.6 * u, (11.5 - 3.6 * smooth(u, 0, 1)) * far);
      c.position.set(px, float(px, pz, 0.75, 0.7, 1.9), pz); glance.set(bx + 0.1, Math.max(by, -0.6) * 0.6 + 0.55 * (1 - u) + 0.1, bz); fov = 36;
    }
    if (inside) {   // mit dem Boot verschraubt; der Kopf gleicht nur einen Teil davon aus
      c.up.set(0, 1, 0); const [ax, az] = [-out[0], -out[1]]; c.lookAt(c.position.x + ax, c.position.y - Math.sin(roll) * 0.75 + 0.02, c.position.z + az); c.rotateZ(pitch * 0.9);
    } else {
      c.position.x += Math.sin(age * 31) * shake; c.position.y += Math.sin(age * 37 + 1) * shake;
      c.up.set(nod, 1, 0); c.lookAt(glance);
    }
    const heading = Math.atan2(glance.x - c.position.x, -(glance.z - c.position.z)), look = inside ? Math.atan2(-out[0], out[1]) : heading;   // Blickrichtung, 0 = nach -z
    glow = [look + (inside ? 0.25 : age < SHOTS.bow ? 0.35 : age < SHOTS.inside ? -0.4 : age < SHOTS.after ? 0.42 : -0.35), inside ? 1.15 : 1];
    this.crease = inside ? 1 : 1 - smooth(age, BREAK + 1.2, BREAK + 1.7) * (1 - smooth(age, HIT + 2.4, HIT + 4));
    shared.uClear.value = inside ? 0.985 : 0; shared.uGlowAt.value.set(...glow); shared.uBolt.value.set(light, look + side, seen * light);
    shared.uCenter.value.set(lerp(c.position.x, bx, 0.6), lerp(c.position.z, bz, 0.6));
    c.aspect = aspect; c.fov = fov * (aspect < 1 ? 1.12 : 1); c.near = inside ? 0.08 : 0.3;
    c.updateProjectionMatrix();
    this.sky.position.copy(c.position);
    // Licht: hinten der helle Streifen am Horizont, dazu der Blitz
    const beam = (lamp, a, high, back) => { lamp.position.set(x + Math.sin(a) * 9 * back, high, z - Math.cos(a) * 9 * back); lamp.target.position.set(x, 0, z); };
    beam(this.flash, look + side, 5, 0.55); beam(this.rim, glow[0], 4.5, 1); beam(this.front, look + 0.6, 5, -1);
    this.flash.intensity = inside ? 0 : light * 5.5; this.rim.intensity = inside ? 0 : 1.05; this.front.intensity = inside ? 0 : 0.42; this.air.intensity = inside ? 0.35 : 0.55; this.scene.environmentIntensity = inside ? 0.8 : 2.2;
    boat.visible = !inside; this.streaks.visible = !inside; this.window.group.visible = inside;
    if (inside) this.window.update({ age, light, roll, pitch, eye: c.position, level: (dx) => swell(c.position.x + along[0] * dx - out[0] * 0.94, c.position.z + along[1] * dx - out[1] * 0.94, age) - c.position.y, blink: this.blink });
  }
}
