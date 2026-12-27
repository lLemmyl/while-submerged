// Die Szene über Wasser (horizon.js) in der Stufe „Ultra Ultra“: ein echtes Foto des Morgenhimmels, das Meer aus ocean.js und das Boot, das sich darin spiegelt.
import * as T from '../vendor/three.js';
import { loadSky, Ocean } from './ocean.js';
import { uniforms } from './shaders.js';

const SUN_AT = 0.61279, NEAR = [112, 40];   // Spalte der Sonne im Foto; der scharfe Ausschnitt um sie herum in Grad
let foam = null;
/** Lädt die Fotos. Danach lässt sich alles ohne Warten bauen */
export async function loadDaybreak(renderer) {
  const [wide, near, froth] = await Promise.all([loadSky('sky-dawn', true), loadSky('sky-dawn-near', false), loadFoam(renderer)]);
  near.anisotropy = 4;
  return { tSky: { value: wide }, tNear: { value: near }, tFoam: { value: froth } };
}
export const loadFoam = (renderer) => foam ??= new T.TextureLoader().loadAsync('/rich/foam.webp').then((t) => Object.assign(t, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()) }));

/** Der Himmel in eine Richtung. soft: wie unscharf, als Stufe der Textur; unter null das scharfe Foto */
export const HEAVEN = /* glsl */`
  uniform sampler2D tSky, tNear; uniform vec3 uSun, uGrade;
  vec3 heaven(vec3 d, float soft) {
    float turn = atan(d.x, -d.z) - atan(uSun.x, -uSun.z); turn = atan(sin(turn), cos(turn)); float high = asin(clamp(d.y, 0.0, 1.0));
    vec3 c = textureLod(tSky, vec2(${SUN_AT} + turn * 0.15915494, max(high * 0.63661977, 0.0006)), max(soft, 0.0)).rgb;
    if (soft < 0.0) {
      vec2 at = vec2(turn * ${(360 / NEAR[0] / 2 / Math.PI).toFixed(6)} + 0.5, high * ${(180 / NEAR[1] / Math.PI).toFixed(6)}), edge = smoothstep(vec2(0.0), vec2(0.04, 0.0001), at) * smoothstep(vec2(0.0), vec2(0.04, 0.08), 1.0 - at);
      vec3 e = pow(texture2D(tNear, clamp(at, 0.0, 1.0)).rgb, vec3(2.2)); c = mix(c, e / max(1.0 - e, 0.024), min(edge.x, edge.y));
    }
    return c * uGrade;
  }`;
export const DOME = /* glsl */`varying vec3 vDir; ${HEAVEN} void main() { gl_FragColor = vec4(heaven(normalize(vDir), -1.0), 1.0); }`;

/** Gefälle der Wellen aufaddieren: map ein Stück Meer, turn gedreht, strong wie stark. rough sammelt, was zu fein für das Bild ist */
export const SURFACE = /* glsl */`
  const mat2 TURN1 = mat2(0.829, 0.559, -0.559, 0.829), TURN2 = mat2(0.292, -0.956, 0.956, 0.292);
  void add(sampler2D map, vec2 at, mat2 turn, float strong, inout vec2 slope, inout float rough) { vec3 s = texture2D(map, turn * at).xyz; rough += max(s.z - dot(s.xy, s.xy), 0.0) * strong * strong; slope += (s.xy * turn) * strong; }`;
/** Schaum, siehe richpack/foam.py */
export const FROTH = /* glsl */`
  vec4 froth(vec2 at, float cover, float t) {   // Anteil weiß, dazu Gefälle und Dicke: ein grobes und ein feines Netz, die sich langsam gegeneinander verschieben
    vec3 a = texture2D(tFoam, at * 0.23 + t * vec2(0.004, 0.002)).rgb, b = texture2D(tFoam, TURN2 * at * 0.61 - t * vec2(0.003, 0.005)).rgb, c = texture2D(tFoam, TURN1 * at * 2.3).rgb;
    float p = a.r * 0.52 + b.r * 0.33 + c.r * 0.15, edge = mix(0.86, 0.16, sqrt(cover)), fine = smoothstep(edge, edge + 0.20, p);
    return vec4(fine * smoothstep(0.0, 0.05, cover), (a.gb - 0.5) + (b.gb - 0.5) * TURN2 + (c.gb - 0.5) * TURN1 * 0.8, smoothstep(edge, edge + 0.55, p));
  }`;

/** Ein Meter im Film sind vier in echt. Lange Dünung kommt von den vier Wellen in horizon.js, dies ist alles darunter */
const TILES = [{ size: 27, long: 8.5, short: 0.42, steep: 0.105, wind: [0.45, 0.89], spread: 3, chop: 1.05, seed: 5 }, { size: 4.3, long: 0.75, short: 0.045, steep: 0.125, wind: [0.62, 0.78], spread: 1.6, chop: 0.9, seed: 9 }];
export const FIELDS = 'uniform sampler2D tMove[2], tSlope[2]; uniform float uTile[2];';

export const seaVertex = (waves, wake) => /* glsl */`
  uniform float uSwell; varying vec3 vPoint; varying vec2 vFrom; ${FIELDS} ${wake}
  vec3 waves(vec2 p, float t) { vec3 w = vec3(0.0); ${waves} return w; }
  void main() {
    vec3 p = position; float far = length(p.xz - cameraPosition.xz), hold = 1.0 - smoothstep(60.0, 260.0, far); vFrom = p.xz;
    vec3 a = textureLod(tMove[0], p.xz * uTile[0], clamp(log2(far * 0.05), 0.0, 6.0)).xyz * (1.0 - smoothstep(40.0, 120.0, far)), b = textureLod(tMove[1], p.xz * uTile[1], 1.0).xyz * smoothstep(12.0, 4.0, far);
    float calm = smoothstep(-0.2, 1.4, wake(p.xz).y);   // am Rumpf legt es sich an
    p += vec3(0.0, waves(p.xz, uSwell).x * hold + wake(p.xz).x, 0.0) + (a + b) * vec3(calm, 1.0, calm);
    vPoint = p;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;

export const seaFragment = (waves, wake) => /* glsl */`
  uniform float uSwell, uGleam; uniform vec4 uShip; uniform vec3 uSunlight; uniform sampler2D tSand, tFoam, tTwin; uniform mat4 uTwin; varying vec3 vPoint; varying vec2 vFrom; ${FIELDS} ${wake}
  ${HEAVEN}
  vec3 waves(vec2 p, float t) { vec3 w = vec3(0.0); ${waves} return w; }
  ${SURFACE} ${FROTH}
  void main() {
    vec3 eye = cameraPosition - vPoint; float away = length(eye); vec3 view = eye / away; vec2 at = vFrom, slope = vec2(0.0); float rough = 0.0007;
    vec3 w0 = wake(at), swell = waves(at, uSwell); float gust = smoothstep(0.34, 0.66, texture2D(tSand, at * 0.0061 + uSwell * 0.0006).a * 0.6 + texture2D(tSand, at * 0.023).a * 0.4), still = smoothstep(-0.1, 1.6, w0.y);
    slope += swell.yz * (1.0 - smoothstep(60.0, 260.0, away)); rough += 0.004 * smoothstep(60.0, 260.0, away);
    slope += vec2(wake(at + vec2(0.05, 0.0)).x - w0.x, wake(at + vec2(0.0, 0.05)).x - w0.x) * 20.0;
    float fold = texture2D(tSlope[0], at * uTile[0]).w;
    add(tSlope[0], at * uTile[0], mat2(1.0), mix(0.85, 1.05, gust), slope, rough); add(tSlope[0], at * uTile[0] * 0.27, TURN2, 0.45, slope, rough);   // zweimal in anderer Größe: So sieht man in der Ferne keine Kacheln
    add(tSlope[1], at * uTile[1], mat2(1.0), mix(0.55, 1.15, gust) * mix(0.7, 1.0, still), slope, rough); add(tSlope[1], at * uTile[1] * 3.7, TURN1, mix(0.35, 0.80, gust), slope, rough);
    vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y)); float face = dot(n, view); if (face < 0.03) { n = normalize(n + view * (0.03 - face)); face = 0.03; }
    float sigma = sqrt(rough), fresnel = 0.02 + 0.98 * pow(1.0 - face, 5.0 * exp(-2.69 * sigma)) / (1.0 + 22.7 * pow(sigma, 1.5));
    vec3 mirror = reflect(-view, n); mirror.y = abs(mirror.y) + sigma * 0.55 * (1.0 - face); mirror = normalize(mirror);
    vec3 sky = heaven(mirror, log2(max(1.0, sigma * 760.0)));
    // Das Boot, die Drohne und das Schiff spiegeln sich wirklich: Ein zweites Bild, von unter dem Wasser gesehen
    float reach = clamp(w0.y * 1.1 + 0.25, 0.15, 7.0); if (uShip.w > 0.0) { float s = length(vPoint.xz - uShip.xy) - 5.0; if (s < w0.y) reach = clamp(s, 0.5, 9.0); }
    vec4 twin = uTwin * vec4(vPoint + mirror * reach, 1.0); vec2 t = twin.xy / twin.w; vec4 seen = textureLod(tTwin, t, log2(max(1.0, sigma * 90.0 * reach / max(1.0, away * 0.25)))); seen *= step(0.0, twin.w) * step(max(abs(t.x - 0.5), abs(t.y - 0.5)), 0.5);
    sky = sky * (1.0 - seen.a) + seen.rgb;
    // Wasser selbst: dunkel und grünblau; Kämme gegen das Licht leuchten von innen
    vec3 air = heaven(vec3(0.03, 1.0, 0.02), 9.0); float back = pow(max(dot(-view, uSun), 0.0), 3.0), crest = smoothstep(-0.10, 0.62, vPoint.y + swell.x * 0.3) * smoothstep(0.0, 0.45, length(slope));
    vec3 deep = vec3(0.012, 0.070, 0.088) * air + vec3(0.006, 0.040, 0.038) * uSunlight * (0.05 + 1.0 * back) * crest;
    float sheet = uWake.w * smoothstep(uWake.y + 0.8, uWake.y * 0.35, w0.y) * exp(-max(w0.y, 0.0) * 0.22);
    deep = mix(deep, vec3(0.055, 0.29, 0.28) * (air * 0.9 + uSunlight * 0.10), 0.75 * sheet);   // aufgewühltes Wasser ist voller Luft: heller und grüner
    vec3 c = mix(deep, sky, fresnel);
    // Glanz der Sonne: Jede kleine Fläche, die gerade richtig steht, blitzt auf
    vec3 h = normalize(view + uSun); vec2 want = -h.xz / h.y - slope; float spread = rough * 0.55 + 0.0006, part = exp(-dot(want, want) / (2.0 * spread)) / (6.2832 * spread);
    c += uSunlight * uGleam * part * (0.02 + 0.98 * pow(1.0 - max(dot(h, view), 0.0), 5.0)) / (4.0 * pow(h.y, 4.0) * max(face, 0.12)) * (1.0 - seen.a);
    // Schaum: weiße Kämme, der Saum am Rumpf, was nach dem Aufschlag auseinandertreibt, und die Ringe
    float t1 = texture2D(tSand, at * 0.21 + uSwell * 0.006).a, edge = w0.y + (t1 - 0.5) * 1.3; edge += (texture2D(tSand, at * 0.83).a - 0.5) * 0.5;
    float hem = smoothstep(0.34, 0.0, edge) * step(0.001, uWake.w) * 0.55, crown = uWake.z * exp(-pow(edge - uWake.y, 2.0) * 1.4) * 0.7, caps = smoothstep(0.52, 0.12, fold) * 0.55 * gust * smoothstep(90.0, 20.0, away);
    float cover = max(max(hem, uWake.w * smoothstep(uWake.y + 0.8, uWake.y * 0.35, edge) * exp(-max(edge, 0.0) * 0.22) * 0.85), max(crown, caps));
    if (uShip.w > 0.0) {   // Bugwelle und Kielwasser des Schiffs
      vec2 q = vPoint.xz - uShip.xy; float a = uShip.z; q = vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a)); q.y += (t1 - 0.5) * 0.5;
      float aft = 7.4 - q.x, wide = abs(q.y), arm = exp(-pow((wide - 0.35 - aft * 0.30) / (0.22 + aft * 0.030), 2.0)) * smoothstep(-0.3, 0.4, aft) * exp(-aft * 0.085), hug = smoothstep(2.0, 1.25, wide) * smoothstep(-0.4, 0.3, aft) * smoothstep(16.5, 14.0, aft) * 0.62, tail = smoothstep(1.7, 0.6, wide) * smoothstep(14.2, 15.4, aft) * exp(-(aft - 15.0) * 0.045) * 0.8;
      cover = max(cover, clamp(max(arm, max(hug, tail)), 0.0, 1.0) * 0.8);
    }
    vec4 f = froth(at + slope * 0.10, clamp(cover, 0.0, 1.0), uSwell);
    vec3 bump = normalize(vec3(-slope.x - f.y * 1.3, 1.0, -slope.y - f.z * 1.3)); float lit = max(dot(bump, uSun), 0.0) + 0.12 * back;
    vec3 white = 1.55 * (air * (0.75 + 0.25 * bump.y) * 1.05 + heaven(normalize(vec3(uSun.x, 0.25, uSun.z)), 8.0) * 0.16 + uSunlight * lit * 0.55) * mix(0.55, 0.92, f.w);
    c = mix(c, white, f.x * mix(0.72, 0.97, f.w));
    vec3 far = heaven(normalize(vec3(-view.x, 0.012, -view.z)), 4.0); c = mix(c, far, (1.0 - exp(-away * 0.0026)) * 0.9);   // Dunst über dem Meer
    gl_FragColor = vec4(c, 1.0);
  }`;

/** Gischt: Tropfen sind klare Kügelchen, durch die der helle Himmel leuchtet, Fetzen sind weißes Wasser aus lauter Tropfen, Dunst ist fast nur Licht */
export const SPRAY = /* glsl */`
  varying vec4 vLook; varying vec3 vWay; uniform sampler2D tFoam, tSand; uniform vec3 uSunlight; ${HEAVEN}
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0, way = vec2(vWay.x, -vWay.y); p = vec2(dot(p, way), dot(p, vec2(-way.y, way.x)) * vWay.z); float d = length(p);
    if (d > 1.0) discard;
    vec3 back = heaven(normalize(vec3(uSun.x, 0.22, uSun.z)), 7.0), air = heaven(vec3(0.03, 1.0, 0.02), 9.0);
    if (vLook.x > 0.75) { float n = texture2D(tSand, p * 0.11 + vLook.w * 7.0).a * 0.6 + texture2D(tSand, p * 0.31 + vLook.w * 3.0).a * 0.4; gl_FragColor = vec4(back * 0.80 + air * 0.8 + uSunlight * 0.10, vLook.y * 0.75 * pow(1.0 - d, 1.5) * smoothstep(0.25, 0.70, n)); return; }
    if (vLook.x > 0.25) {
      vec2 at = p * vec2(0.05, 0.09) + vec2(vLook.w * 7.0, vLook.w * 13.7); float n = texture2D(tFoam, at).r * 0.55 + texture2D(tFoam, at * 2.7).r * 0.45, a = smoothstep(0.46, 0.80, n + 0.34 - d * 0.72);
      gl_FragColor = vec4((back * 0.62 + air * 1.3 + uSunlight * 0.16) * (0.50 + 0.80 * n), vLook.y * 0.85 * a); return;
    }
    float rim = smoothstep(0.35, 0.95, d), core = smoothstep(0.55, 0.0, length(p + vec2(0.25, 0.25)));   // die Kugel dreht das Bild um: oben dunkles Wasser, unten heller Himmel
    gl_FragColor = vec4(mix(back * 0.75 + air * 0.4, air * 0.35, clamp(rim * 0.8 + p.y * -0.25, 0.0, 1.0)) + uSunlight * core * 0.30, vLook.y * smoothstep(1.0, 0.7, d) * (0.35 + 0.45 * core + 0.2 * rim));
  }`;

/** Zeichnet dieselben Dinge noch einmal, gespiegelt an der Wasserfläche */
export class Twin {
  constructor() {
    this.camera = new T.PerspectiveCamera(); this.matrix = { value: new T.Matrix4() }; this.target = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, samples: 2 });
    this.at = new T.Vector3(); this.look = new T.Vector3(); this.turn = new T.Matrix4(); this.plane = new T.Plane(); this.cut = new T.Vector4(); this.q = new T.Vector4(); this.clear = new T.Color();
  }
  draw(renderer, scene, eye, level, hide, w, h) {
    const { camera: c, at, look, target, cut, q } = this;
    if (target.width !== w || target.height !== h) target.setSize(w, h);
    eye.updateMatrixWorld(); at.setFromMatrixPosition(eye.matrixWorld); this.turn.extractRotation(eye.matrixWorld); look.set(0, 0, -1).applyMatrix4(this.turn).add(at);
    c.position.set(at.x, 2 * level - at.y, at.z); look.y = 2 * level - look.y;
    c.up.set(0, 1, 0).applyMatrix4(this.turn).reflect(T.Object3D.DEFAULT_UP); c.lookAt(look); c.far = eye.far; c.updateMatrixWorld(); c.projectionMatrix.copy(eye.projectionMatrix);
    this.matrix.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // Was unter Wasser liegt, gehört nicht ins Spiegelbild: Die vordere Schnittebene wird zur Wasserfläche
    this.plane.set(T.Object3D.DEFAULT_UP, -level + 0.02).applyMatrix4(c.matrixWorldInverse); cut.set(this.plane.normal.x, this.plane.normal.y, this.plane.normal.z, this.plane.constant); const p = c.projectionMatrix, e = p.elements;
    q.set((Math.sign(cut.x) + e[8]) / e[0], (Math.sign(cut.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cut.multiplyScalar(2 / cut.dot(q)); e[2] = cut.x; e[6] = cut.y; e[10] = cut.z + 1; e[14] = cut.w; c.projectionMatrixInverse.copy(p).invert();
    const back = renderer.getRenderTarget(), alpha = renderer.getClearAlpha(), auto = renderer.shadowMap.needsUpdate, seen = hide.map((o) => o.visible); renderer.getClearColor(this.clear); renderer.shadowMap.needsUpdate = false;
    for (const o of hide) o.visible = false; renderer.setClearColor(0, 0); renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, c);
    hide.forEach((o, i) => { o.visible = seen[i]; }); renderer.setClearColor(this.clear, alpha); renderer.setRenderTarget(back); renderer.shadowMap.needsUpdate = auto;
  }
}

export class Daybreak {
  constructor(renderer, photos) {
    this.tone = new T.Color();   // Farbe der Sonne
    this.ocean = new Ocean(renderer, TILES, 9.81 * 0.62 ** 2); this.twin = new Twin(); this.renderer = renderer;
    this.shared = { ...photos, ...this.ocean.uniforms, tTwin: { value: this.twin.target.texture }, uTwin: this.twin.matrix, uGrade: { value: new T.Vector3(0.5, 0.45, 0.42) }, uSunlight: { value: new T.Vector3() }, uGleam: { value: 1 }, tSand: uniforms.tSand };
  }
  /** day: 0 ganz früh, 1 die letzte Einstellung */
  light(day) {
    const mix = T.MathUtils.lerp; this.shared.uGrade.value.set(mix(0.24, 0.37, day), mix(0.185, 0.33, day), mix(0.175, 0.315, day));
    this.tone.setRGB(1, mix(0.56, 0.70, day), mix(0.27, 0.42, day)); this.shared.uSunlight.value.set(...this.tone.toArray()).multiplyScalar(mix(1.5, 2.6, day)); this.shared.uGleam.value = mix(0.10, 0.20, day);   // sie steht halb hinter der Wolke
  }
  before(scene, camera, level, hide, w, h) { this.twin.draw(this.renderer, scene, camera, level, hide, Math.max(2, Math.round(w / 2)), Math.max(2, Math.round(h / 2))); }
  done() { this.ocean.dispose(); this.twin.target.dispose(); }
}
