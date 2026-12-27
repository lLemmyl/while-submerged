// Gischt der Stufe „Tiefsee“, wenn die Meridian durchbricht: Wasser reißt in Strahlen und Bahnen auf, die Spitzen
// zerfallen zu Tropfen, dahinter hängt Dunst in Fetzen. Rund um den Rumpf kocht die Oberfläche. Siehe horizon.js
import * as T from '../vendor/three.js';
import { HEAVEN } from './daybreak.js';
import { random } from './models.js';

/** hull: was horizon.js über das Boot weiß. Zuletzt in aBorn: 0 Tropfen, 0.5 Fetzen aus weißem Wasser, 1 Dunst; aTone: wie hell dieser Strahl ist, wie weit vorn das Teil darin fliegt */
export function splash({ pose, onHull, along, SLAM, POP, DRONE }) {
  const next = random(77), either = () => next() * 2 - 1, from = [], speed = [], born = [], tone = [];
  const add = (at, v, time, life, size, kind, light = 0.5, tip = 0.5) => { from.push(...at); speed.push(...v); born.push(time, life, size, kind); tone.push(light, tip); };
  const out = (side, forward) => [along[0] * forward - along[1] * side, along[1] * forward + along[0] * side];
  /** Ein Strahl: Vorn schnelle Tropfen, hinten träge Fetzen, die später losfliegen. push in Bootsrichtung: quer, vor; up nach oben */
  const jet = (at, side, forward, up, time, many, wide) => {
    const light = next(), curl = either() * 0.5; many *= 1.9;
    for (let i = 0; i < many; i++) {
      const u = next(), k = 0.16 + 0.84 * u ** 0.75, loose = wide * (0.35 + 0.65 * u), clump = next() > u * 0.85 + 0.08, [dx, dz] = out(side * k + either() * loose + curl * (1 - u) * 0.4, forward * k + either() * loose);
      add([at[0] + either() * 0.07, at[1], at[2] + either() * 0.07], [dx, up * k * (1 + either() * 0.10), dz], time + (1 - u) * 0.22 * next() + 0.05 * next(), 2.4, clump ? 0.020 + next() ** 2.4 * 0.125 * (1.25 - u) : 0.004 + next() ** 5 * 0.026, clump ? 0.5 : 0, light, u);
    }
  };
  const veil = (at, side, forward, up, time, size) => { const [dx, dz] = out(side, forward); add(at, [dx, up, dz], time, 1.7 + next() * 1.3, size, 1, next(), next()); };
  for (let i = 0; i < 120; i++) {   // Der Bug stößt durch: erst eine Krone, dann reißt der Rumpf immer neues Wasser mit
    const t = 0.50 + next() ** 1.5 * 1.35, [height, pitch] = pose(t), x = Math.min(3.1, -height / Math.sin(Math.max(0.2, pitch))), a = next() * Math.PI * 2, r = 0.55 + 0.35 * next(), at = onHull(t, x, 0, 0), first = Math.exp(-((t - 0.62) ** 2) * 14), s = next() ** 1.6, push = 0.7 + 2.0 * next() * (0.5 + first);
    const base = [at[0] + Math.cos(a) * r, 0, at[2] + Math.sin(a) * r], side = Math.sin(a) * push, forward = Math.cos(a) * push + 0.6;
    jet(base, side, forward, 1.1 + 2.2 * next() + 4.6 * s * (0.35 + 0.65 * first), t, 190 + 300 * s, 0.13 + 0.22 * next());
    for (let k = 0; k < 2; k++) veil(base, side * (0.6 + 0.5 * next()), forward * (0.6 + 0.5 * next()), 0.7 + 2.2 * next(), t + 0.05 + 0.2 * next(), 0.18 + next() * 0.62);
  }
  for (let i = 0; i < 170; i++) {   // Dann schlägt der Rumpf auf und wirft links und rechts eine zerrissene Wand hoch
    const x = -2.7 + next() * 5.8, t = SLAM - 0.20 + 0.07 * (x + 2.7) + next() ** 2 * 0.32, side = i % 2 ? 1 : -1, at = onHull(SLAM, x, 0, side * (0.74 + 0.22 * next())), s = next() ** 1.5, push = 0.9 + next() * 2.6, forward = either() * 0.6 + (x > 2 ? 1.5 : 0);
    jet([at[0], 0.02, at[2]], side * push, forward, 0.9 + 1.2 * next() + 3.6 * s, t, 170 + 280 * s, 0.12 + 0.24 * next());
    for (let k = 0; k < 2; k++) veil([at[0], 0.05, at[2]], side * push * (0.5 + 0.6 * next()), forward, 0.5 + next() * 1.9, t + 0.04 + 0.25 * next(), 0.20 + next() * 0.68);
  }
  for (let i = 0; i < 26000; i++) {   // Das Wasser läuft in Bahnen von ihr herunter, erst viel, dann tropft es nur noch
    const t = 0.95 + next() ** 2.4 * 6.5, tower = next() < 0.2, lane = Math.floor(next() * 34) / 34 + 0.012 * either(), a = (next() < 0.5 ? -1 : 1) * (1.15 + 0.75 * next()), x = tower ? 0.45 + either() * 0.6 : -2.4 + lane * 5.2, at = onHull(t, x, tower ? 1.5 * next() + 0.3 : Math.cos(a) * 0.84, tower ? either() * 0.36 : Math.sin(a) * 0.86), [dx, dz] = out(Math.sign(a) * (0.12 + next() * 0.35), either() * 0.12);
    const heavy = !tower && t < 2.6 && next() < 0.45; if (at[1] > 0.1) add(at, [dx, -0.25, dz], t, 1.4, heavy ? 0.018 + next() ** 2 * 0.055 : 0.005 + next() ** 4 * 0.016, heavy ? 0.5 : 0, lane * 7 % 1, 0.3);
  }
  for (let i = 0; i < 14; i++) { const a = next() * Math.PI * 2, push = 0.4 + next() * 0.9; jet([DRONE[0] + Math.cos(a) * 0.3, 0, DRONE[1] + Math.sin(a) * 0.3], Math.sin(a) * push, Math.cos(a) * push, 0.8 + next() * 2.2, POP + 0.05 + next() * 0.15, 110, 0.10); }   // ein kleiner Platsch für die Drohne
  const g = new T.BufferGeometry();
  return g.setAttribute('position', new T.Float32BufferAttribute(from, 3)).setAttribute('aSpeed', new T.Float32BufferAttribute(speed, 3)).setAttribute('aBorn', new T.Float32BufferAttribute(born, 4)).setAttribute('aTone', new T.Float32BufferAttribute(tone, 2));
}

export const SPLASH_VERTEX = /* glsl */`
  attribute vec3 aSpeed; attribute vec4 aBorn; attribute vec2 aTone; uniform float uAge, uScale; varying vec4 vLook, vPart; varying vec3 vWay;
  void main() {
    float t = uAge - aBorn.x, mist = step(0.75, aBorn.w), clump = step(0.25, aBorn.w) - mist, part = t / aBorn.y, slow = mix(mix(0.40, 0.75, clump), 1.7, mist), own = fract(aBorn.x * 91.7 + aBorn.z * 713.0);
    vec3 p = position + aSpeed * (1.0 - exp(-slow * t)) / slow - vec3(0.0, mix(4.4, 0.22, mist) * t * t, 0.0) + vec3(0.42, 0.0, 0.12) * mist * t * (0.6 + 0.8 * own);   // Dunst treibt mit dem Wind davon
    bool gone = t < 0.0 || part > 1.0 || (mist < 0.5 && p.y < -0.22);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vec3 run = mat3(viewMatrix) * (aSpeed * exp(-slow * t) - vec3(0.0, 8.8 * t, 0.0)); float pace = length(run.xy); vWay = vec3(run.xy / max(pace, 0.01), mix(1.0 + min(pace * mix(0.70, 0.28, clump), 3.5), 1.0, mist));
    float open = clump * (0.6 + t * 1.5) + (1.0 - clump) + mist * t * 1.3, size = aBorn.z * mix(1.0, vWay.z, 0.72) * open * uScale / -mv.z, least = mix(1.3, 0.0, mist);
    // Weißes Wasser wird im Flug größer und dünner, Tropfen unter einem Bildpunkt werden blasser statt größer
    float dense = mix(mix(0.85, 0.95 * smoothstep(0.0, 0.03, part) * exp(-t * 1.25), clump), 0.42 * smoothstep(0.0, 0.14, part) * pow(1.0 - part, 1.5), mist);
    vLook = vec4(mist + clump * 0.5, dense * min(1.0, size / max(least, 0.01) + mist), smoothstep(-0.1, 1.6, p.y), own); vPart = vec4(aTone, t, part);
    gl_PointSize = gone ? 0.0 : max(least, size); gl_Position = gone ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
  }`;

export const SPLASH = /* glsl */`
  varying vec4 vLook, vPart; varying vec3 vWay; uniform sampler2D tFoam, tSand; uniform vec3 uSunlight; ${HEAVEN}
  float rag(vec2 p) { return texture2D(tSand, p * 0.13).a * 0.55 + texture2D(tSand, p * 0.37 + 0.3).a * 0.30 + texture2D(tSand, p * 0.95 + 0.7).a * 0.15; }
  void main() {
    vec2 flat_ = gl_PointCoord * 2.0 - 1.0, way = vec2(vWay.x, -vWay.y), p = vec2(dot(flat_, way), dot(flat_, vec2(-way.y, way.x)) * vWay.z); float d = length(p);
    if (d > 1.0) discard;
    vec3 back = heaven(normalize(vec3(uSun.x, 0.22, uSun.z)), 7.0), air = heaven(vec3(0.03, 1.0, 0.02), 9.0), shade = air * 1.05 + vec3(0.006, 0.014, 0.016), bright = back * 0.72 + air * 0.9 + uSunlight * 0.20;   // gegen das Licht: dichtes Wasser ist grau, dünnes leuchtet
    if (vLook.x > 0.75) {
      vec2 at = p + vec2(vLook.w * 17.0, vLook.w * 41.0) + vec2(vPart.z * 0.10, -vPart.z * 0.06); float n = rag(at), least = 0.36 + 0.16 * vPart.w + 0.24 * d * d, a = smoothstep(least, least + 0.24, n) * (1.0 - d * d);
      gl_FragColor = vec4(mix(shade * 1.15, bright, 0.35 + 0.45 * vLook.z + 0.4 * (n - 0.5)), vLook.y * a); return;
    }
    if (vLook.x > 0.25) {
      vec2 at = p * vec2(0.060, 0.120) + vec2(vLook.w * 7.0, vLook.w * 13.7); float n = texture2D(tFoam, at).r * 0.40 + texture2D(tFoam, at * 2.9).r * 0.34 + texture2D(tFoam, at * 7.3 + 0.2).r * 0.26, up = texture2D(tFoam, at + vec2(0.0, -0.012)).r, a = smoothstep(0.42, 0.66, n + 0.40 - d * 0.74 - 0.10 * vPart.y);   // reißt erst innen auf, dann in lauter kleine Tropfen
      float thin = clamp(0.20 + 0.55 * vPart.x + 0.35 * vLook.z + 0.55 * d - 0.30 * a + (n - up) * 0.8, 0.0, 1.0); gl_FragColor = vec4(mix(shade * 0.85, bright * 1.05, thin), vLook.y * a); return;
    }
    float rim = smoothstep(0.35, 0.95, d), core = smoothstep(0.55, 0.0, length(p + vec2(0.25, 0.25)));   // die Kugel dreht das Bild um: oben dunkles Wasser, unten heller Himmel
    gl_FragColor = vec4(mix(back * 0.75 + air * 0.5, air * 0.35, clamp(rim * 0.8 + p.y * -0.25, 0.0, 1.0)) * (0.7 + 0.5 * vPart.x) + uSunlight * core * 0.34, vLook.y * smoothstep(1.0, 0.7, d) * (0.40 + 0.45 * core + 0.2 * rim));
  }`;

/** Wo der Rumpf gerade die Oberfläche aufreißt, auf seiner Längsachse: von, bis, wie stark, wie weit der Schaum schon draußen ist */
export function boiling({ pose, SLAM }, t, to) {
  const [height, pitch, way] = pose(t), s = Math.sin(Math.max(0.12, Math.abs(pitch))), mid = -height / s, half = 0.75 / s, c = Math.cos(pitch), clip = (x) => Math.min(3.2, Math.max(-3.0, x)), smooth = T.MathUtils.smoothstep;
  return to.set(clip(mid - half) * c + way, clip(mid + half) * c + way, smooth(t, 0.35, 0.75) * (1 - smooth(t, SLAM - 0.1, SLAM + 0.9)), Math.max(0, t - 0.5));
}
export const BOIL = /* glsl */`
  uniform vec4 uBoil;
  /** Aufgewühltes Wasser um die Durchbruchstelle: x Abstand, y wie stark */
  vec2 boil(vec2 p) {
    vec2 q = p - uBoat.xy; q = vec2(dot(q, uBoat.zw), dot(q, vec2(-uBoat.w, uBoat.z))); float d = length(vec2(q.x - clamp(q.x, uBoil.x, uBoil.y), q.y)) - 0.62;
    return vec2(d, uBoil.z * smoothstep(0.75 + uBoil.w * 1.1, 0.0, d));
  }`;
