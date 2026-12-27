// Die Szene über Wasser am Ende von Kapitel 1: Die Meridian bricht mit dem Bug voran durch die Wellen, kracht zurück und
// schaukelt sich aus, daneben taucht die Drohne auf. Die Luke geht auf, du schaust hinaus, und aus der Morgensonne kommt das Schiff.
// Eine eigene kleine Welt, die die Scene statt des Meeresgrunds zeichnet (siehe Scene.above).
import * as T from '../vendor/three.js';
import { createDiver } from './diver.js';
import { HATCH, swing } from './meridian.js';
import { Daybreak, DOME, seaFragment, seaVertex } from './daybreak.js';
import { flock } from './gull.js';
import { BOIL, boiling, SPLASH, SPLASH_VERTEX, splash } from './splash.js';
import { createDrone, random } from './models.js';
import { rich, seaMaterial, SUITED, uniforms } from './shaders.js';
import { createVessel } from './vessel.js';
import { fitting } from './finery.js';
import { named } from './polish.js';

const SUN = new T.Vector3(-0.30, 0.17, -1).normalize();   // tief über dem Horizont, der Kamera gegenüber. Von Einstellung zu Einstellung steht sie höher

// Himmel, Nebel über dem Meer und Spiegelung benutzen dieselbe Funktion, deshalb gehen sie nahtlos ineinander über
const HEAVEN = /* glsl */`
  uniform sampler2D tSand; uniform vec3 uSun;
  vec3 heaven(vec3 d, float clouds) {
    float h = max(d.y, 0.0), s = max(dot(d, uSun), 0.0), early = smoothstep(0.17, 0.05, uSun.y);
    vec3 c = mix(mix(vec3(0.46, 0.27, 0.16), vec3(0.50, 0.185, 0.105), early), mix(vec3(0.13, 0.24, 0.35), vec3(0.15, 0.17, 0.30), early), smoothstep(0.0, 0.22, h));
    c = mix(c, vec3(0.022, 0.085, 0.215), smoothstep(0.12, 0.75, h));
    c += vec3(0.75, 0.30, 0.08) * pow(s, 9.0) * 0.30 + vec3(1.0, 0.58, 0.24) * pow(s, 90.0) * 0.55;
    if (clouds > 0.0) {   // flache Wolkenbänder, am Rand von der Sonne angestrahlt
      vec2 p = d.xz / (h + 0.09);
      float n = texture2D(tSand, p * vec2(0.020, 0.045) + 0.13).a * 0.62 + texture2D(tSand, p * vec2(0.055, 0.12) + 0.4).a * 0.38;
      float body = smoothstep(0.50, 0.72, n) * smoothstep(0.015, 0.12, h) * (1.0 - smoothstep(0.45, 0.9, h));
      vec3 lit = mix(vec3(0.27, 0.23, 0.27), vec3(0.95, 0.52, 0.27), pow(s, 3.0) * 0.8 + 0.12);
      c = mix(c, lit, body * 0.62 * clouds);
    }
    return c;
  }`;

/** Vier Wellen: Richtung x, Richtung z, Länge, Höhe. Kamera, Boot und Wasser rechnen mit denselben Zahlen. */
const WAVES = [[0.25, 0.97, 17, 0.30], [-0.55, 0.83, 9.5, 0.16], [0.85, 0.53, 5.2, 0.075], [-0.92, 0.40, 3.1, 0.035]];
const swell = (x, z, t) => WAVES.reduce((sum, [a, b, length, size]) => {
  const k = 2 * Math.PI / length;
  return sum + Math.sin((a * x + b * z) * k + t * Math.sqrt(9.81 * k) * 0.62) * size;
}, 0);
const f = (n) => n.toFixed(5);
const GLSL_WAVES = WAVES.map(([a, b, length, size]) => {
  const k = 2 * Math.PI / length;
  return `{ float q = dot(p, vec2(${f(a)}, ${f(b)})) * ${f(k)} + t * ${f(Math.sqrt(9.81 * k) * 0.62)};
    w.x += sin(q) * ${f(size)}; w.yz += cos(q) * ${f(size * k)} * vec2(${f(a)}, ${f(b)}); }`;
}).join('\n');

/** Was das Boot mit dem Wasser macht: Beule vor dem Durchbruch, dann Ringe, die nach außen laufen. x Höhe, y Abstand vom Rumpf */
const WAKE = /* glsl */`
  uniform vec4 uBoat, uWake;   // Mitte und Richtung; Beule, Weg der Ringe, Stärke der Ringe, Schaum
  vec3 wake(vec2 p) {
    vec2 q = p - uBoat.xy; q = vec2(dot(q, uBoat.zw), dot(q, vec2(-uBoat.w, uBoat.z)));
    float d = length(vec2(max(abs(q.x + 0.1) - 2.5, 0.0), q.y)) - 0.66, ring = d - uWake.y;
    float bump = uWake.x * exp(-dot(q - vec2(-0.6, 0.0), q - vec2(-0.6, 0.0)) * 0.30);
    return vec3(bump + uWake.z * 0.20 * cos(ring * 2.5) * exp(-ring * ring * 0.30), d, q.x);
  }`;

const SEA_VERTEX = /* glsl */`
  uniform float uSwell; varying vec3 vPoint; ${WAKE}
  vec3 waves(vec2 p, float t) { vec3 w = vec3(0.0); ${GLSL_WAVES} return w; }
  void main() {
    vec3 p = position;
    p.y += waves(p.xz, uSwell).x * (1.0 - smoothstep(60.0, 260.0, length(p.xz))) + wake(p.xz).x;
    vPoint = p;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;

const SEA_FRAGMENT = /* glsl */`
  uniform float uSwell; uniform vec4 uShip; varying vec3 vPoint; ${WAKE}
  ${HEAVEN}
  vec3 waves(vec2 p, float t) { vec3 w = vec3(0.0); ${GLSL_WAVES} return w; }
  /** Kleine Wellen mit spitzen Kämmen, jede etwas gegen die vorige gedreht und von ihr verschoben */
  vec2 ripples(vec2 p, float t) {
    vec2 sum = vec2(0.0), d = vec2(0.42, 0.91);
    float k = 2.3, a = 0.17;
    for (int i = 0; i < 9; i++) {
      float q = dot(p, d) * k + t * sqrt(9.81 * k) * 0.55;
      vec2 s = d * cos(q) * exp(sin(q) - 1.0) * a;
      sum += s; p += s * 0.9 / k * 4.0;
      d = mat2(-0.55, 0.835, -0.835, -0.55) * d; k *= 1.42; a *= 0.90;
    }
    return sum;
  }
  void main() {
    vec3 eye = cameraPosition - vPoint, view = normalize(eye), sun = uSun;
    float away = length(eye), calm = 1.0 / (1.0 + away * 0.030);
    vec2 slope = waves(vPoint.xz, uSwell).yz * mix(0.35, 1.0, calm);
    slope += ripples(vPoint.xz, uSwell) * calm;
    vec3 w0 = wake(vPoint.xz); slope += vec2(wake(vPoint.xz + vec2(0.05, 0.0)).x - w0.x, wake(vPoint.xz + vec2(0.0, 0.05)).x - w0.x) * 20.0;
    vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y));
    vec3 mirror = reflect(-view, n);
    mirror.y = abs(mirror.y);
    float fresnel = 0.02 + 0.98 * pow(clamp(1.0 - dot(n, view), 0.0, 1.0), 5.0);
    float crest = smoothstep(-0.25, 0.55, vPoint.y);
    vec3 deep = mix(vec3(0.004, 0.045, 0.070), vec3(0.015, 0.150, 0.165), crest * (0.35 + 0.65 * pow(max(dot(-view, sun), 0.0), 2.0)));
    vec3 c = mix(deep, heaven(normalize(mirror), 0.0), min(fresnel, 0.85));
    float glint = pow(max(dot(reflect(-view, n), sun), 0.0), mix(90.0, 380.0, calm));
    c += vec3(1.0, 0.70, 0.38) * glint * 5.0;
    // Schaum: ein Saum am Rumpf, Fetzen, die nach dem Aufschlag auseinandertreiben, und die Ringe selbst
    vec2 drift = vPoint.xz + slope * 0.35; float t1 = texture2D(tSand, drift * 0.21 + uSwell * 0.006).a, t2 = texture2D(tSand, drift * 0.83 - uSwell * 0.011).a, t3 = texture2D(tSand, drift * 2.7).a, lace = t1 * 0.45 + t2 * 0.35 + t3 * 0.20;
    w0.y += (t1 - 0.5) * 1.3 + (t2 - 0.5) * 0.5;   // ausgefranst, nicht wie mit dem Zirkel gezogen
    float hem = smoothstep(0.30, 0.0, w0.y) * step(0.001, uWake.w) * 0.72, sheet = uWake.w * smoothstep(uWake.y + 0.8, uWake.y * 0.35, w0.y) * exp(-max(w0.y, 0.0) * 0.22), crown = uWake.z * exp(-pow(w0.y - uWake.y, 2.0) * 1.4) * 0.6;
    float cover = clamp(max(hem, max(sheet, crown)), 0.0, 1.0), least = mix(0.80, 0.24, cover), foam = smoothstep(least, least + 0.24, lace) * smoothstep(0.0, 0.08, cover);
    vec3 froth = (vec3(0.30, 0.40, 0.46) + vec3(0.85, 0.55, 0.32) * pow(max(dot(-view, sun), 0.0), 3.0) * 0.6 + 0.25 * max(0.0, dot(n, sun))) * (0.42 + 0.75 * t3 + 0.25 * t2);
    c = mix(c, froth, foam * 0.85);
    if (uShip.w > 0.0) {   // Bugwelle und Kielwasser des Schiffs
      vec2 q = vPoint.xz - uShip.xy; float a = uShip.z; q = vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a));
      float back = 7.4 - q.x, wide = abs(q.y), arm = exp(-pow((wide - 0.35 - back * 0.30) / (0.22 + back * 0.030), 2.0)) * smoothstep(-0.3, 0.4, back) * exp(-back * 0.085), hug = smoothstep(2.0, 1.25, wide) * smoothstep(-0.4, 0.3, back) * smoothstep(16.5, 14.0, back) * 0.62, tail = smoothstep(1.7, 0.6, wide) * smoothstep(14.2, 15.4, back) * exp(-(back - 15.0) * 0.045) * 0.8;
      float torn = clamp(max(arm, max(hug, tail)), 0.0, 1.0), rag = texture2D(tSand, vPoint.xz * vec2(0.11, 0.16)).a * 0.6 + t1 * 0.4;
      c = mix(c, froth * 1.25, smoothstep(0.85 - 0.62 * torn, 1.05 - 0.62 * torn, rag) * step(0.02, torn) * 0.9);
    }
    c = mix(c, vec3(0.03, 0.26, 0.26), 0.55 * sheet * (1.0 - foam));   // aufgewühltes Wasser ist heller und grüner
    vec3 far = heaven(normalize(vec3(-view.x, 0.004, -view.z)), 0.0);
    c = mix(c, far, smoothstep(70.0, 420.0, away) * 0.92);
    gl_FragColor = vec4(c, 1.0);
  }`;

/** Drei Einstellungen in Sekunden seit dem Schnitt: weit und still, bis sie durchbricht; nah am Turm, die Luke geht auf; das Schiff. Bei „Weniger Bewegung“ sieht man nur das Ende */
export const OVER = { wide: 0, near: 8.2, ship: 15.2, end: 23.4 }, BURST = 2.0, CRASH = 4.83, OPEN = [9.4, 12.0], OUT = [10.2, 12.6];
/** Wie weit der Deckel offen ist: Er löst sich, du stemmst ihn in zwei Schüben hoch, dann fällt er nach hinten auf den Anschlag */
const LID = [[9.35, 0], [9.52, 0.035], [9.95, 0.045], [10.55, 0.24], [10.78, 0.222], [11.36, 0.50], [11.72, 0.80], [11.96, 1], [12.07, 0.968], [12.18, 1]];
const along_ = (keys, t) => { const i = keys.findIndex(([at]) => at > t); if (!i) return keys[0][1]; if (i < 0) return keys.at(-1)[1]; const [a, from] = keys[i - 1], [b, to] = keys[i]; return from + (to - from) * T.MathUtils.smoothstep(t, a, b); };
/** Erst liegt das Meer still. Dann läuft alles langsamer als bei einem kleinen Boot, denn sie ist 26 Meter lang */
const inner = (age) => (age - 0.9) / 1.5;
/** Bewegung der Meridian: Sekunde (siehe inner), Höhe über dem Wasser, Neigung des Bugs nach oben, Strecke bis zu ihrem Platz */
const WAY = [[0, -6.4, 0.74, -4.4], [0.7, -2.5, 0.72, -2.9], [1.5, 0.75, 0.56, -1.4], [2.05, 0.95, 0.33, -0.7], [2.75, -0.42, -0.10, -0.15], [3.7, 0.47, 0.055, 0.05], [4.8, 0.13, -0.022, 0.02], [6, 0.24, 0, 0]];
const HEADING = -0.42, POP = 3.6, SLAM = (CRASH - 0.9) / 1.5;   // Richtung des Bugs, wann die Drohne auftaucht, wann der Rumpf aufschlägt
const A_ = new T.Vector3(), Q_ = new T.Quaternion(), { clamp } = T.MathUtils;
const along = [Math.cos(HEADING), -Math.sin(HEADING)], smooth = T.MathUtils.smoothstep, { lerp } = T.MathUtils, AFT = -2.14;   // zum Bug hin, als x und z. AFT: so steht man in der Luke, wenn man zum Schiff schaut
/** Weich durch alle Stützstellen */
function pose(t) {
  const last = WAY.length - 1, i = Math.min(last - 1, Math.max(0, WAY.findLastIndex(([at]) => at <= t))), a = WAY[i], b = WAY[i + 1], u = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))), h = b[0] - a[0];
  const slope = (k, j) => (k <= 0 || k >= last ? 0 : (WAY[k + 1][j] - WAY[k - 1][j]) / (WAY[k + 1][0] - WAY[k - 1][0]));
  return [1, 2, 3].map((j) => (1 + 2 * u) * (1 - u) ** 2 * a[j] + u * (1 - u) ** 2 * h * slope(i, j) + u * u * (3 - 2 * u) * b[j] + u * u * (u - 1) * h * slope(i + 1, j));
}
/** Ein Punkt am Rumpf (x zum Bug, y nach oben, z zur Kamera) zur Zeit t in der Szene */
function onHull(t, x, y, z) {
  const [height, pitch, way] = pose(t), c = Math.cos(pitch), s = Math.sin(pitch), l = x * c - y * s + way;
  return [along[0] * l - along[1] * z, height + x * s + y * c, along[1] * l + along[0] * z];
}

/** Gischt: Jeder Tropfen kennt Geburt, Ort und Schwung, den Rest rechnet die Grafikkarte. zuletzt in aBorn: 0 Tropfen, 0.5 Fetzen aus weißem Wasser, 1 Dunst */
function spray() {
  const next = random(77), either = () => next() * 2 - 1, from = [], speed = [], born = [];
  const add = (at, v, time, life, size, mist = 0) => { from.push(...at); speed.push(...v); born.push(time, life, size, mist); };
  const out = (side, forward) => [along[0] * forward - along[1] * side, along[1] * forward + along[0] * side];
  for (let i = 0; i < 10000; i++) {   // Der Bug stößt durch das Wasser und reißt eine Krone mit hoch
    const t = 0.52 + next() ** 1.4 * 1.15, [height, pitch] = pose(t), x = Math.min(3.1, -height / Math.sin(Math.max(0.2, pitch))), a = next() * Math.PI * 2, r = 0.35 + 0.55 * next(), at = onHull(t, x, 0, 0), push = 0.8 + next() * 2.6, [dx, dz] = out(Math.sin(a) * push, Math.cos(a) * push + 0.7), mist = i % 26 === 0, clump = i % 5 < 2;
    add([at[0] + Math.cos(a) * r, 0, at[2] + Math.sin(a) * r], [dx, mist ? 1 + next() * 1.8 : 1.6 + next() ** 1.7 * (clump ? 4.8 : 6.4), dz], t, mist ? 1.6 + next() : 2.4, mist ? 0.5 + next() * 0.9 : clump ? 0.020 + next() ** 3 * 0.105 : 0.008 + next() ** 5 * 0.042, mist ? 1 : clump ? 0.5 : 0);
  }
  for (let i = 0; i < 17000; i++) {   // Dann schlägt der Rumpf auf und wirft links und rechts eine Wand hoch
    const t = SLAM - 0.22 + next() ** 1.5 * 0.75, side = i % 2 ? 1 : -1, x = -2.6 + next() * 5.6, at = onHull(SLAM, x, 0, side * (0.72 + 0.25 * next())), push = 1.0 + next() * 3.2, [dx, dz] = out(side * push, either() * 0.9 + (x > 2 ? 1.4 : 0)), mist = i % 40 === 0, clump = i % 5 < 2;
    add([at[0], 0.02, at[2]], [dx, mist ? 0.8 + next() * 1.5 : 0.9 + next() ** 1.7 * (clump ? 4.2 : 5.2), dz], t, mist ? 1.8 + next() : 2.2, mist ? 0.6 + next() * 1.0 : clump ? 0.020 + next() ** 3 * 0.110 : 0.008 + next() ** 5 * 0.042, mist ? 1 : clump ? 0.5 : 0);
  }
  for (let i = 0; i < 6500; i++) {   // Das Wasser läuft in Strömen von ihr herunter, erst viel, dann tropft es nur noch
    const t = 0.95 + next() ** 2.2 * 6.5, tower = next() < 0.22, a = either() * 1.9, x = tower ? 0.45 + either() * 0.6 : -2.3 + next() * 5, at = onHull(t, x, tower ? 1.5 * next() + 0.3 : Math.cos(a) * 0.82, tower ? either() * 0.36 : Math.sin(a) * 0.84), [dx, dz] = out(Math.sign(a) * (0.2 + next() * 0.5), either() * 0.2);
    if (at[1] > 0.1) add(at, [dx, -0.2, dz], t, 1.4, 0.007 + next() ** 4 * 0.020);
  }
  for (let i = 0; i < 700; i++) {   // ein kleiner Platsch für die Drohne
    const a = next() * Math.PI * 2, push = 0.4 + next() * 1.1;
    add([DRONE[0] + Math.cos(a) * 0.3, 0, DRONE[1] + Math.sin(a) * 0.3], [Math.cos(a) * push, 0.8 + next() * 2.4, Math.sin(a) * push], POP + 0.05 + next() * 0.22, 1.2, 0.008 + next() ** 3 * 0.026);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(from, 3)).setAttribute('aSpeed', new T.Float32BufferAttribute(speed, 3)).setAttribute('aBorn', new T.Float32BufferAttribute(born, 4));
  return g;
}
const DRONE = [3.35, 2.55];   // ihr Platz neben dem Bug
const HULL = { pose, onHull, along, SLAM, POP, DRONE };   // siehe splash.js
const SPRAY_VERTEX = /* glsl */`
  attribute vec3 aSpeed; attribute vec4 aBorn; uniform float uAge, uScale; varying vec4 vLook; varying vec3 vWay;
  void main() {
    float t = uAge - aBorn.x, mist = step(0.75, aBorn.w), clump = step(0.25, aBorn.w) - mist, part = t / aBorn.y, slow = mix(0.45, 1.5, mist);
    vec3 p = position + aSpeed * (1.0 - exp(-slow * t)) / slow - vec3(0.0, mix(4.4, 0.30, mist) * t * t, 0.0) + vec3(0.35, 0.0, 0.10) * mist * t;
    bool gone = t < 0.0 || part > 1.0 || (mist < 0.5 && p.y < -0.22);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vLook = vec4(mist + clump * 0.5, mix(mix(0.80, 0.55 * smoothstep(0.0, 0.06, part) * smoothstep(0.75, 0.1, part), clump), 0.15 * smoothstep(0.0, 0.18, part) * (1.0 - part) * (1.0 - part), mist), smoothstep(-1.0, 2.5, p.y), fract(aBorn.x * 91.7));
    // Im Flug verwischt: So lang, wie ein Tropfen in einem Wimpernschlag weit kommt
    vec3 run = mat3(viewMatrix) * (aSpeed * exp(-slow * t) - vec3(0.0, 8.8 * t, 0.0)); float pace = length(run.xy); vWay = vec3(run.xy / max(pace, 0.01), mix(1.0 + min(pace * mix(0.75, 0.40, clump), 4.0), 1.0, mist));
    gl_PointSize = gone ? 0.0 : max(mix(1.4, 0.0, mist), aBorn.z * mix(1.0, vWay.z, 0.72) * (1.0 + mist * t * 0.9 + clump * t * 0.7) * uScale / -mv.z);
    gl_Position = gone ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
  }`;
const SPRAY_FRAGMENT = /* glsl */`
  varying vec4 vLook; varying vec3 vWay; uniform sampler2D tSand;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0, way = vec2(vWay.x, -vWay.y); p = vec2(dot(p, way), dot(p, vec2(-way.y, way.x)) * vWay.z); float d = length(p);
    if (d > 1.0) discard;
    vec3 c = mix(mix(vec3(0.42, 0.55, 0.62), vec3(1.05, 0.80, 0.56), 0.35 + 0.5 * vLook.w), vec3(0.95, 0.76, 0.60), vLook.x);   // die Sonne steht dahinter, deshalb leuchtet sie
    if (vLook.x > 0.25 && vLook.x < 0.75) {   // Fetzen: von Rauschen zerfressen, damit man keine Kreise sieht
      float n = texture2D(tSand, p * 0.17 + vLook.w * 7.0).a * 0.6 + texture2D(tSand, p * 0.55 + vLook.w * 3.0).a * 0.4;
      gl_FragColor = vec4(c * (0.55 + 0.75 * n), vLook.y * smoothstep(0.30, 0.62, n * 1.25 - d * 0.62 + 0.12)); return;
    }
    gl_FragColor = vec4(c * (vLook.x > 0.5 ? 1.0 : 0.65 + 0.9 * smoothstep(0.5, 0.0, length(p + vec2(0.3, 0.3)))), vLook.y * (vLook.x > 0.5 ? pow(1.0 - d, 1.4) : smoothstep(1.0, 0.55, d)));
  }`;

/** Ein paar Möwen, weit weg. Flügelschlag und Kreise rechnet der Shader */
function gulls() {
  const position = [], bird = [], next = random(5);
  for (let i = 0; i < 7; i++) {
    const seed = [next(), next(), next()];
    for (const s of [-1, 1]) for (const [u, w] of [[0, 0.16], [0, -0.12], [0.55, -0.02], [0, 0.16], [0.55, -0.02], [0.55, 0.13], [0.55, 0.13], [0.55, -0.02], [1.15, -0.10]]) { position.push(u * s, 0, w); bird.push(...seed); }
    for (const [x, y, z] of [[0.05, 0, -0.30], [-0.05, 0, -0.30], [0, 0, 0.34], [0, 0.05, -0.32], [0, -0.05, -0.3], [0, 0, 0.34]]) { position.push(x, y, z); bird.push(...seed); }
  }
  const g = new T.BufferGeometry();
  return g.setAttribute('position', new T.Float32BufferAttribute(position, 3)).setAttribute('aBird', new T.Float32BufferAttribute(bird, 3));
}
const GULL_VERTEX = /* glsl */`
  attribute vec3 aBird; uniform float uSwell;
  void main() {
    float t = uSwell * (0.16 + aBird.x * 0.07) + aBird.y * 6.28, r = 7.0 + aBird.z * 9.0, beat = sin(uSwell * (5.0 + aBird.x * 2.0) + aBird.z * 20.0) * smoothstep(-0.3, 0.5, sin(uSwell * 0.5 + aBird.y * 9.0));
    vec3 p = position; float wing = abs(p.x); p.y += wing * (0.22 + beat * 0.55) - wing * wing * 0.20 * (1.0 + beat); p.x *= 1.0 - 0.12 * abs(beat);
    float bank = 0.35; p.xy = mat2(cos(bank), sin(bank), -sin(bank), cos(bank)) * p.xy;
    float a = t; p.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xz;
    p = p * 0.9 + vec3(-13.0 + aBird.y * 9.0 - cos(t) * r, 7.5 + aBird.x * 6.0 + sin(t * 1.7) * 0.8, -38.0 - aBird.z * 14.0 - sin(t) * r * 0.6);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;

export class Horizon {
  /** photos: Himmel und Schaum für „Tiefsee“, siehe loadDaybreak. Ohne sie bleibt alles, wie es auf den anderen Stufen ist */
  constructor(renderer, photos = null) {
    this.fine = photos && rich.on ? new Daybreak(renderer, photos) : null;
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(34, 1, 0.3, 1200);
    const shared = { tSand: uniforms.tSand, uSwell: this.swell = { value: 0 }, uAge: this.age = { value: 0 }, uSun: this.sun = { value: SUN.clone() }, uShip: this.course = { value: new T.Vector4() }, uScale: this.scale = { value: 800 },
      uBoat: { value: new T.Vector4(0, 0, along[0], along[1]) }, uWake: this.wake = { value: new T.Vector4() }, uBoil: this.boil = { value: new T.Vector4() }, ...this.fine?.shared };
    const dome = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: shared,
      vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: this.fine ? DOME : `varying vec3 vDir; ${HEAVEN}
        void main() {
          vec3 d = normalize(vDir);
          float s = dot(d, uSun);
          gl_FragColor = vec4(heaven(d, 1.0) + vec3(7.0, 4.8, 2.6) * smoothstep(0.99955, 0.99985, s), 1.0);
        }` });
    this.sky = new T.Mesh(new T.SphereGeometry(900, 48, 32), dome);
    this.sky.renderOrder = 2;
    // Was sich in Glas und Metall spiegelt, kommt aus demselben Himmel
    const room = new T.Scene(), pmrem = new T.PMREMGenerator(renderer);
    room.add(new T.Mesh(new T.SphereGeometry(10, 48, 32), dome));
    this.scene.environment = pmrem.fromScene(room, 0.02).texture;
    this.scene.environmentIntensity = 0.9;
    pmrem.dispose();
    const sun = this.light = new T.DirectionalLight('#ffc98f', 2.6);
    sun.position.copy(SUN).multiplyScalar(20);
    const front = new T.DirectionalLight('#a9cbe6', 1.5);   // Himmelslicht von vorn, sonst wäre alles nur ein Schattenriss
    front.position.set(4, 6, 9);
    this.scene.add(this.sky, sun, front, new T.HemisphereLight('#9cc7e8', '#12414d', 0.9));

    // Nah am Boot feine Maschen, am Horizont grobe
    const n = this.fine ? 420 : 170, g = new T.PlaneGeometry(2, 2, n, n).rotateX(-Math.PI / 2), p = g.attributes.position;
    const spread = (v) => Math.sign(v) * (Math.abs(v) * 26 + Math.abs(v) ** 5 * 800);
    for (let i = 0; i < p.count; i++) p.setXYZ(i, spread(p.getX(i)), 0, spread(p.getZ(i)));
    const sea = new T.Mesh(g, new T.ShaderMaterial({ uniforms: shared, vertexShader: this.fine ? seaVertex(GLSL_WAVES, WAKE + BOIL) : SEA_VERTEX, fragmentShader: this.fine ? seaFragment(GLSL_WAVES, WAKE + BOIL) : SEA_FRAGMENT }));
    sea.frustumCulled = false;

    this.boat = new T.Group();
    this.boat.rotation.order = 'YXZ';
    const drops = new T.Points(this.fine ? splash(HULL) : spray(), new T.ShaderMaterial({ uniforms: shared, vertexShader: this.fine ? SPLASH_VERTEX : SPRAY_VERTEX, fragmentShader: this.fine ? SPLASH : SPRAY_FRAGMENT, transparent: true, depthWrite: false }));
    const birds = this.birds = this.fine ? flock(shared, random(5)) : new T.Mesh(gulls(), new T.ShaderMaterial({ uniforms: shared, side: T.DoubleSide, vertexShader: GULL_VERTEX, fragmentShader: 'void main() { gl_FragColor = vec4(0.10, 0.095, 0.11, 1.0); }' }));
    drops.frustumCulled = birds.frustumCulled = false;
    drops.renderOrder = 5;
    this.drone = createDrone(0);
    this.drone.body.traverse((o) => { if (o.material?.isShaderMaterial) o.visible = false; });   // Lichtkegel sieht man nur unter Wasser
    this.diver = createDiver(this.fine ? { whole: true, boots: true, dress: (c) => seaMaterial(c, { caustics: '0.0', skin: `${SUITED} diffuseColor.rgb *= 0.86; if (vWear.z < 0.5) roughnessFactor = mix(roughnessFactor, 0.30, 0.75 * smoothstep(0.40, 0.62, 0.5 * blot + 0.5 * texture2D(tRock, stuck.xy * vec2(3.0, 1.1) + stuck.z).a));` }) } : {}); this.diver.group.scale.setScalar(0.95);
    if (this.fine) this.cabin = new T.PointLight('#ffb067', 0, 1.6, 1.4);   // aus dem Schacht der Luke scheint es warm
    this.vessel = createVessel(Boolean(this.fine));
    this.scene.add(sea, this.boat, this.drone.group, drops, birds, this.vessel.group);
    this.apart = [sea, drops, birds, this.sky];   // was sich nicht spiegelt, siehe before
    if (this.fine) {   // das Licht kommt jetzt fast ganz aus dem Foto, dazu die Sonne mit echtem Schatten
      front.intensity = 0.25; this.scene.children.find((o) => o.isHemisphereLight).intensity = 0.12; this.scene.environmentIntensity = 1.05; sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
      Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 7, bottom: -5, near: 1, far: 44 }); this.scene.add(sun.target);
      for (const o of [this.drone.group, this.diver.group, this.vessel.group]) o.traverse((m) => { if (m.isMesh && m.material.isMeshStandardMaterial) m.castShadow = m.receiveShadow = true; });
    }
  }

  /** Vor jedem Bild auf der höchsten Stufe: die Wellen weiterrechnen und das Spiegelbild zeichnen. w, h: Größe des Bildes in Pixeln */
  before(w, h) { this.fine?.ocean.update(this.swell.value); this.fine?.before(this.scene, this.camera, 0.05, this.apart, w, h); }

  /** Gibt den Speicher der Grafikkarte wieder frei. Das Boot gehört der Meridian und bleibt */
  done() {
    this.boat.removeFromParent(); this.fine?.done(); this.scene.environment.dispose();
    for (const o of this.apart) { o.geometry.dispose(); o.material.dispose(); }
  }

  /** Holt die Meridian so, wie sie gerade am Grund liegt, siehe twin() in meridian.js */
  moor(meridian) {
    this.boat.clear();
    this.hull = meridian.twin();
    this.boat.add(this.hull, this.diver.group); if (this.cabin) { this.cabin.position.set(HATCH[0] + 0.05, 1.10, 0.06); this.boat.add(this.cabin); }
    this.skin = meridian.look;
    this.propeller = this.hull.getObjectByName('propeller'); this.dish = this.hull.getObjectByName('dish'); this.lid = this.hull.getObjectByName('lid');
    if (this.fine && this.lid && named('yard-lidwheel')) { this.handle = fitting('lidwheel', meridian.fittings); this.handle.position.set(0, 0.062, 0.225); this.lid.add(this.handle); }
  }

  /** time steht bei „reduzierte Bewegung“ still: Dann ist es ein Bild statt eines Films. now: Sekunden seit dem Schnitt, siehe OVER */
  update(time, now, aspect) {
    const age = inner(now), near = now >= OVER.near, late = now >= OVER.ship;
    this.swell.value = time;
    this.age.value = age;
    // Es wird Morgen: Mit jeder Einstellung steht die Sonne höher, ist heller und weniger rot
    const day = late ? 0.72 + 0.28 * smooth(now, OVER.ship, OVER.end) : near ? 0.45 : 0.12 * smooth(now, 0, OVER.near);
    this.sun.value.set(-0.30, lerp(0.062, 0.17, day), -1).normalize();
    this.light.position.copy(this.sun.value).multiplyScalar(20); this.light.color.setRGB(1, lerp(0.42, 0.60, day), lerp(0.16, 0.29, day)); this.light.intensity = lerp(1.9, 2.7, day);
    if (this.fine) { this.fine.light(day); this.light.color.copy(this.fine.tone); this.light.intensity = lerp(2.6, 4.4, day); this.light.target.position.set(late ? -6 : 0, 0, late ? -10 : 0); this.light.position.add(this.light.target.position); }
    const tip = (x, z, reach) => [Math.atan((swell(x, z + reach, time) - swell(x, z - reach, time)) / reach / 2) * 0.8, -Math.atan((swell(x + reach, z, time) - swell(x - reach, z, time)) / reach / 2) * 0.8];
    // Das Boot: erst sein eigener Schwung, dann trägt es die Dünung
    const [height, pitch, way] = pose(age), carried = smooth(age, 2.2, 4.6), [rx, rz] = tip(0, 0, 2.2), [bx, bz] = [along[0] * way, along[1] * way];
    this.boat.position.set(bx, height + swell(0, 0, time) * carried, bz);
    this.boat.rotation.set((rx * 0.9 + Math.sin(time * 0.9) * 0.025 + 0.12 * Math.exp(-Math.max(0, age - SLAM) * 0.7) * Math.sin((age - SLAM) * 3.1) * Number(age > SLAM)) * carried, HEADING, pitch + rz * 0.6 * carried);
    if (this.propeller) this.propeller.rotation.x = time * 1.6 + Math.min(age, 3) * 9;
    if (this.dish) this.dish.rotation.y = time * 0.7;
    this.skin.uWash.value = 0.62 * smooth(age, 0.6, 1.0) * (1 - 0.35 * smooth(age, 2.8, 3.6)) * (1 - smooth(age, 4.2, 8.4));   // das Wasser läuft in Schleiern von ihr herunter
    const slam = Math.max(0, age - SLAM + 0.15);
    boiling(HULL, age, this.boil.value);
    this.wake.value.set(0.75 * smooth(age, 0.05, 0.6) * (1 - smooth(age, 0.7, 1.5)) - 0.35 * smooth(age, 1.4, 2.2) * (1 - smooth(age, 2.4, 3.2)), slam * 2.4 + 0.4 + Math.max(0, age - 0.6) * 0.35, Math.min(1, slam * 3) * Math.exp(-slam * 0.42), smooth(age, 0.3, 1.0) * (0.62 + 0.38 * smooth(slam, 0, 0.4)) * Math.exp(-slam * 0.17));
    // Die Drohne schießt daneben hoch und schaukelt dann
    const [x, z] = DRONE, u = Math.max(0, age - POP), up = Math.min(1, u / 0.5), g = this.drone.group, [dx, dz] = tip(x, z, 0.5);
    g.position.set(x, swell(x, z, time) + 0.07 - 1.6 * (1 - up) ** 2 + 0.55 * Math.exp(-u * 1.5) * Math.sin(u * 5.2) * Number(u > 0), z);
    g.rotation.set(dx - 0.5 * Math.exp(-u * 1.6), -0.55 + Math.sin(time * 0.4) * 0.12, dz, 'YXZ');
    g.scale.setScalar(0.86);
    g.visible = age > POP - 0.3;
    this.drone.beacon.visible = Math.sin(time * 4) > 0.4;
    this.drone.propeller.rotation.z = time * 2;
    this.crew(time, now);
    this.arrive(time, now);
    this.film(time, now, age, aspect, slam);
  }

  /** Die Luke geht auf, du kletterst hoch, schaust dich um und siehst das Schiff */
  crew(time, now) {
    if (this.fine) { this.climb(time, now); return; }
    const { diver, lid } = this, out = smooth(now, ...OUT), open = smooth(now, OPEN[0], OPEN[1] - 0.4), found = smooth(now, 13.9, 14.7), wave = smooth(now, OVER.ship + 1.6, OVER.ship + 2.4);
    if (lid) swing(lid, open + 0.035 * Math.sin(open * Math.PI * 3) * open);
    diver.group.visible = Boolean(lid) && out > 0;
    const look = 0.55 * Math.sin(Math.max(0, now - 12.4) * 1.25) * smooth(now, 12.4, 13.0) * (1 - found);
    diver.group.position.set(HATCH[0], 1.24 + 0.335 * out + 0.012 * Math.sin(out * 14) * (1 - out), 0.015);
    diver.group.rotation.set(0, AFT * found + 0.35 * (1 - found), 0);   // erst zur Sonne im Rücken der Drohne, dann zum Schiff
    diver.pose(time, { rest: smooth(now, 11.7, 12.6), wave, yaw: look + 0.25 * found * (1 - wave), nod: 0.45 * (1 - smooth(now, 11.4, 12.6)) - 0.16 * smooth(now, 12.3, 13.1) * (1 - found) });
  }

  /** Dasselbe auf der höchsten Stufe, Hand für Hand: Du drehst das Rad auf, stemmst den Deckel hoch, steigst die Leiter hinauf und stützt dich auf den Rand */
  climb(time, now) {
    const { diver: d, lid } = this, g = d.group, open = along_(LID, now), turn = 2.45 * open, wave = smooth(now, OVER.ship + 1.5, OVER.ship + 2.4), found = smooth(now, 13.7, 14.9), SIZE = 0.95;
    if (lid) swing(lid, open);
    if (this.handle) this.handle.rotation.y = -5.2 * (smooth(now, 8.35, 8.85) * 0.45 + smooth(now, 8.9, 9.35) * 0.55);
    g.visible = Boolean(lid) && now > 9.4; this.cabin.intensity = 0.55 * smooth(open, 0.02, 0.5); if (!lid) return;
    // Solange die Hände am Deckel sind, hebt er sich genau so weit, wie der Körper steigt
    const push = 1 - smooth(now, 11.22, 11.62), lifted = 1.168 + 0.40 * Math.sin(Math.min(turn, 1.15)), climb = 1.572 + 0.018 * Math.sin((now - 11.3) * 5.5) * Math.exp(-Math.max(0, now - 11.3) * 1.6), breath = Math.sin(time * 1.7), up = lerp(climb, lifted, push) + 0.0022 * breath, effort = push * smooth(now, 9.9, 10.2);
    const yaw = Math.PI - 1.0 * smooth(now, 12.5, 13.3) * 0 + (AFT + Math.PI) * found, roll = this.boat.rotation;
    g.position.set(HATCH[0], up, lerp(0.0, 0.030, push)); g.rotation.set(0, 0, 0); g.rotation.order = 'YXZ'; g.rotation.y = yaw;
    const lean = Math.sin(yaw) * roll.z + Math.cos(yaw) * roll.x; g.rotation.x = -0.55 * lean + 0.05 * effort + 0.012 * breath * 0.3; g.rotation.z = -0.55 * (Math.cos(yaw) * roll.z - Math.sin(yaw) * roll.x) + 0.012 * Math.sin(time * 0.8) - 0.07 * wave;
    // Der Kopf: erst gebeugt unter dem Deckel, dann ein Blick zur Sonne, links, rechts, und dann bleibt er am Schiff hängen
    const look = along_([[12.0, 0], [12.35, 0.12], [12.75, -0.85], [13.05, -0.80], [13.55, 0.78], [13.9, 0.85], [14.7, 0.10]], now), nod = along_([[9.6, 0.62], [10.6, 0.50], [11.4, 0.10], [11.75, -0.38], [12.2, -0.30], [12.6, -0.02], [14.0, 0], [14.6, -0.10]], now);
    d.pose(time, { rest: 0, wave, yaw: look + 0.02 * Math.sin(time * 0.9), nod: nod + 0.012 * breath });
    // Beine auf den Sprossen: abwechselnd nachziehen, solange es nach oben geht
    const steps = (up - 1.24) / 0.112 * Math.PI, rising = smooth(now, 9.9, 10.2) * (1 - smooth(now, 12.0, 12.6));
    for (const { hip, knee, foot, side } of d.legs) { const high = Math.max(0, Math.sin(steps + (side > 0 ? Math.PI : 0))) * rising, a = -0.30 - 0.75 * high, b = 0.42 + 1.05 * high; hip.rotation.set(a, 0, side * 0.06); knee.rotation.x = b; foot.rotation.x = -a - b; }
    // Die Hände: flach unter dem Deckel, dann auf dem Rand
    const local = (x, y, z) => { A_.set(x, y, z).sub(g.position).applyQuaternion(Q_.copy(g.quaternion).invert()).divideScalar(SIZE); return A_.toArray(); }, way = (x, y, z) => A_.set(x, y, z).applyQuaternion(Q_.copy(g.quaternion).invert()).toArray(), cs = Math.cos(turn), sn = Math.sin(turn), grip = smooth(now, 11.75, 12.35);
    for (const arm of d.arms) {
      const { side } = arm, lift = Math.sin(Math.PI * clamp((now - 13.7 - (side > 0 ? 0 : 0.35)) / 0.8, 0, 1)), spread = yaw - side * -1 * 0.98;   // beim Umdrehen greift erst die eine Hand nach, dann die andere
      if (push > 0) { const far = 0.355, deep = -0.004; d.reach(arm, { at: local(HATCH[0] - side * 0.088, HATCH[1] + far * sn - deep * cs, HATCH[2] + far * cs + deep * sn), palm: way(0, cs, -sn), fingers: way(side * 0.25, sn, cs), pole: way(-side * 0.9, -0.55, 0.35) }, push); }
      const free = 1 - (side > 0 ? wave : 0); if (grip * free > 0) d.reach(arm, { at: local(HATCH[0] + 0.206 * Math.sin(spread), 1.650 + 0.055 * lift, 0.206 * Math.cos(spread)), palm: way(0, -1, 0), fingers: way(Math.sin(spread), -0.10, Math.cos(spread)), pole: way(Math.sin(spread) * 0.8 - Math.sin(yaw) * 0.9, 0.35, Math.cos(spread) * 0.8 - Math.cos(yaw) * 0.9) }, grip * free);
    }
  }

  /** Das Schiff kommt vom Horizont, schräg auf uns zu */
  arrive(time, now) {
    const { group, radar } = this.vessel, on = now >= OVER.ship, gone = 14 * (1 - Math.exp((OVER.ship - now) / 17)), turn = -0.60, x = -20.4 + Math.cos(turn) * gone, z = -31.0 - Math.sin(turn) * gone;
    group.visible = on; radar.rotation.y = time * 1.4;
    group.position.set(x, 0.05 + swell(x, z, time) * 0.35, z); group.rotation.set(Math.sin(time * 0.52) * 0.016, turn, Math.sin(time * 0.61 + 1) * 0.013, 'YXZ');
    this.course.value.set(x, z, turn, Number(on));
  }

  film(time, now, age, aspect, slam) {
    const c = this.camera, far = Math.max(1, 1.5 / aspect), jolt = Math.exp(-slam * 2.6) * Number(slam > 0) * 0.07, rock = swell(2, 11, time) * 0.5;
    c.aspect = aspect; c.fov = 34;
    if (now < OVER.near) {   // dicht über dem Wasser, zuckt beim Aufschlag
      const t = now / OVER.near, ease = t * t * (3 - 2 * t);
      c.position.set(3.9 - ease * 1.6, 0.85 + ease * 0.55 + rock, (11.9 - ease * 1.2) * far); c.position.x += Math.sin(now * 41) * jolt; c.position.y += Math.sin(now * 47 + 1) * jolt;
      c.lookAt(0.25 - ease * 0.2, 1.0 + 0.55 * smooth(age, 0.3, 1.5) * (1 - smooth(age, 1.9, 3.2)), 0);
    } else if (now < OVER.ship) {   // auf Augenhöhe am Turm, die Kamera schwimmt ein Stück mit
      const t = (now - OVER.near) / (OVER.ship - OVER.near), ride = this.boat.position.y * 0.7;
      if (this.fine) { const e = t * t * (3 - 2 * t), wide = Math.max(1, 1.2 / aspect), sway = [0.012 * Math.sin(time * 0.9), 0.010 * Math.sin(time * 1.3 + 1)]; c.fov = 27; c.position.set(-0.62 + 0.14 * e + sway[0], 2.24 + 0.05 * e + ride + sway[1], (1.96 - 0.14 * e) * wide); c.lookAt(0.40, 1.80 + 0.05 * e + ride, -0.06); }   // über den hinteren Suchscheinwerfer hinweg, so verdeckt der vordere den Deckel nicht
      else { c.fov = 30; c.position.set(2.75 - 0.95 * t, 2.12 + 0.10 * t + ride, (3.55 - 0.35 * t) * Math.max(1, 1.1 / aspect)); c.lookAt(0.42, 1.74 + 0.06 * t + ride, 0); }
    } else {   // hinter dir: das Meer, die Sonne und das Schiff
      const t = Math.min(1, (now - OVER.ship) / (OVER.end - OVER.ship)), ease = t * (2 - t);
      c.position.set(1.5 + 0.5 * ease, 2.35 + 0.45 * ease + rock * 0.3, (6.6 + 2.0 * ease) * Math.max(1, 1.45 / aspect)); c.lookAt(-1.75 - 0.15 * ease, 1.95, -1.5);
    }
    c.updateProjectionMatrix();
    this.sky.position.copy(c.position);
  }
}
