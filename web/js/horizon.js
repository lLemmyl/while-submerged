// Die Szene über Wasser am Ende von Kapitel 1: Himmel, Morgensonne, Wellen, die Kapsel und die Drohne daneben.
// Eine eigene kleine Welt, die die Scene statt des Meeresgrunds zeichnet (siehe Scene.above).
import * as T from '../vendor/three.js';
import { createDrone, cylinder, part, weld } from './models.js';
import { uniforms } from './shaders.js';

const SUN = new T.Vector3(-0.30, 0.17, -1).normalize();   // tief über dem Horizont, der Kamera gegenüber

// Himmel, Nebel über dem Meer und Spiegelung benutzen dieselbe Funktion, deshalb gehen sie nahtlos ineinander über
const HEAVEN = /* glsl */`
  uniform sampler2D tSand;
  vec3 heaven(vec3 d, float clouds) {
    vec3 sun = normalize(vec3(-0.30, 0.17, -1.0));
    float h = max(d.y, 0.0), s = max(dot(d, sun), 0.0);
    vec3 c = mix(vec3(0.46, 0.27, 0.16), vec3(0.13, 0.24, 0.35), smoothstep(0.0, 0.22, h));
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

const SEA_VERTEX = /* glsl */`
  uniform float uSwell; varying vec3 vPoint;
  vec3 waves(vec2 p, float t) { vec3 w = vec3(0.0); ${GLSL_WAVES} return w; }
  void main() {
    vec3 p = position;
    p.y += waves(p.xz, uSwell).x * (1.0 - smoothstep(60.0, 260.0, length(p.xz)));
    vPoint = p;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;

const SEA_FRAGMENT = /* glsl */`
  uniform float uSwell; varying vec3 vPoint;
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
    vec3 eye = cameraPosition - vPoint, view = normalize(eye), sun = normalize(vec3(-0.30, 0.17, -1.0));
    float away = length(eye), calm = 1.0 / (1.0 + away * 0.030);
    vec2 slope = waves(vPoint.xz, uSwell).yz * mix(0.35, 1.0, calm);
    slope += ripples(vPoint.xz, uSwell) * calm;
    vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y));
    vec3 mirror = reflect(-view, n);
    mirror.y = abs(mirror.y);
    float fresnel = 0.02 + 0.98 * pow(1.0 - max(dot(n, view), 0.0), 5.0);
    float crest = smoothstep(-0.25, 0.55, vPoint.y);
    vec3 deep = mix(vec3(0.004, 0.045, 0.070), vec3(0.015, 0.150, 0.165), crest * (0.35 + 0.65 * pow(max(dot(-view, sun), 0.0), 2.0)));
    vec3 c = mix(deep, heaven(normalize(mirror), 0.0), min(fresnel, 0.85));
    float glint = pow(max(dot(reflect(-view, n), sun), 0.0), mix(90.0, 380.0, calm));
    c += vec3(1.0, 0.70, 0.38) * glint * 5.0;
    vec3 far = heaven(normalize(vec3(-view.x, 0.004, -view.z)), 0.0);
    c = mix(c, far, smoothstep(70.0, 420.0, away) * 0.92);
    gl_FragColor = vec4(c, 1.0);
  }`;

/** Die Kapsel: Kugel mit Fenstern, oranger Schwimmkragen, offene Luke, Antenne. */
function capsule() {
  const orange = '#ff7a1c', white = '#eef3f3', dark = '#1a2732', steel = '#90a4b0', parts = [
    part(new T.SphereGeometry(0.62, 48, 32), white, { scale: [1, 1.02, 1] }),
    part(new T.TorusGeometry(0.66, 0.15, 18, 56), orange, { at: [0, -0.1, 0], turn: [Math.PI / 2, 0, 0], scale: [1, 1, 1.15] }),
    part(cylinder(0.27, 0.31, 0.14, 36), steel, { at: [0, 0.62, 0] }),
    part(new T.TorusGeometry(0.27, 0.03, 10, 36), dark, { at: [0, 0.69, 0], turn: [Math.PI / 2, 0, 0] }),
    part(cylinder(0.27, 0.27, 0.05, 36), orange, { at: [0, 0.90, -0.27], turn: [1.25, 0, 0] }),   // die Luke steht offen
    part(new T.TorusGeometry(0.27, 0.025, 10, 36), dark, { at: [0, 0.90, -0.27], turn: [1.25 + Math.PI / 2, 0, 0] }),
    part(cylinder(0.012, 0.012, 0.75, 8), steel, { at: [0.36, 0.86, -0.1] }),
    part(new T.SphereGeometry(0.03, 12, 8), orange, { at: [0.36, 1.24, -0.1] })];
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4 + 0.2;
    parts.push(part(new T.BoxGeometry(0.05, 0.33, 0.05), dark, { at: [Math.sin(a) * 0.80, -0.1, Math.cos(a) * 0.80], turn: [0, a, 0] }));
  }
  for (const a of [-0.75, 0.05, 0.85]) parts.push(
    part(new T.TorusGeometry(0.135, 0.028, 10, 32), dark, { at: [Math.sin(a) * 0.575, 0.21, Math.cos(a) * 0.575], turn: [-0.34, a, 0] }));
  return weld(T.mergeGeometries(parts));
}
function windows() {
  const list = [-0.75, 0.05, 0.85].map((a) => part(new T.SphereGeometry(0.13, 20, 12), '#ffffff',
    { at: [Math.sin(a) * 0.555, 0.2, Math.cos(a) * 0.555], turn: [0, a, 0], scale: [1, 1, 0.45] }));
  return weld(T.mergeGeometries(list));
}

export class Horizon {
  constructor(renderer) {
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(34, 1, 0.3, 1200);
    const shared = { tSand: uniforms.tSand, uSwell: this.swell = { value: 0 } };
    const dome = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: shared,
      vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vDir; ${HEAVEN}
        void main() {
          vec3 d = normalize(vDir);
          float s = dot(d, normalize(vec3(-0.30, 0.17, -1.0)));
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
    const sun = new T.DirectionalLight('#ffc98f', 2.6);
    sun.position.copy(SUN).multiplyScalar(20);
    const front = new T.DirectionalLight('#9cc4e6', 0.9);   // Himmelslicht von vorn, sonst wäre alles nur ein Schattenriss
    front.position.set(4, 6, 9);
    this.scene.add(this.sky, sun, front, new T.HemisphereLight('#9cc7e8', '#12414d', 0.9));

    // Nah am Boot feine Maschen, am Horizont grobe
    const n = 170, g = new T.PlaneGeometry(2, 2, n, n).rotateX(-Math.PI / 2), p = g.attributes.position;
    const spread = (v) => Math.sign(v) * (Math.abs(v) * 26 + Math.abs(v) ** 5 * 800);
    for (let i = 0; i < p.count; i++) p.setXYZ(i, spread(p.getX(i)), 0, spread(p.getZ(i)));
    const sea = new T.Mesh(g, new T.ShaderMaterial({ uniforms: shared, vertexShader: SEA_VERTEX, fragmentShader: SEA_FRAGMENT }));
    sea.frustumCulled = false;

    const paint = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.1, clearcoat: 0.6, clearcoatRoughness: 0.2 });
    this.pod = new T.Group();
    this.pod.add(new T.Mesh(capsule(), paint), new T.Mesh(windows(), new T.MeshBasicMaterial({ color: new T.Color(2.0, 1.25, 0.55) })));
    this.drone = createDrone(0);
    this.drone.body.traverse((o) => { if (o.material?.isShaderMaterial) o.visible = false; });   // Lichtkegel sieht man nur unter Wasser
    this.scene.add(sea, this.pod, this.drone.group);
  }

  /** time steht bei „reduzierte Bewegung“ still: Dann ist es ein Bild statt eines Films. */
  update(time, age, aspect) {
    this.swell.value = time;
    const float = (group, x, z, depth, yaw, reach) => {
      const y = swell(x, z, time), dx = swell(x + reach, z, time) - swell(x - reach, z, time), dz = swell(x, z + reach, time) - swell(x, z - reach, time);
      group.position.set(x, y + depth, z);
      group.rotation.set(Math.atan(dz / reach / 2) * 0.8, yaw, -Math.atan(dx / reach / 2) * 0.8, 'YXZ');
    };
    float(this.pod, -0.75, 0, 0.12, 0.35, 0.9);
    float(this.drone.group, 1.0, 0.75, 0.05, -0.75, 0.5);
    this.drone.beacon.visible = Math.sin(time * 4) > 0.4;
    this.drone.propeller.rotation.z = time * 2;
    // Erst dicht über dem Wasser, dann hebt und entfernt sich der Blick langsam. Hochkant braucht es mehr Abstand
    const t = Math.min(1, age / 9), far = Math.max(1, 1.25 / aspect), c = this.camera, ease = t * t * (3 - 2 * t);
    c.aspect = aspect;
    c.position.set(1.7 - ease * 1.1, 0.75 + ease * 0.75 + swell(1, 7, time) * 0.35, (6.2 + ease * 2.6) * far);
    c.lookAt(-0.15 - ease * 0.35, 0.72 + ease * 0.35, 0);
    c.updateProjectionMatrix();
    this.sky.position.copy(c.position);
  }
}
