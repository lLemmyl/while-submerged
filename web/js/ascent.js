// Auftauchen am Ende von Kapitel 1, der Teil unter Wasser: Die Meridian bläst ihre Tanks aus, reißt sich vom Grund los und
// steigt ins Licht, die Drohne neben ihr. Sobald sie die Wasseroberfläche erreicht, übernimmt horizon.js.
import * as T from '../vendor/three.js';
import { Particles } from './particles.js';
import { uniforms, WATER } from './shaders.js';

export const SECONDS = 10;
const LOOSE = 2.7, HEIGHT = 30, smooth = T.MathUtils.smootherstep, V = () => new T.Vector3();   // ab wann sie frei ist, und wie hoch über dem Grund das Wasser endet
const v = V(), w = V(), tint = new T.Color(), q = new T.Quaternion();
const either = () => Math.random() - 0.5;

/** Wie weit sie zur Zeit s gestiegen ist: erst zäh, dann immer schneller */
const climb = (s) => { const u = Math.max(0, s - LOOSE); return 0.50 * u * u + 0.012 * u ** 3; };

// Blasen: dünner heller Rand, ein Lichtpunkt oben links, innen fast durchsichtig
const BUBBLE = /* glsl */`
  varying vec4 vColor;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0; float d = length(p);
    if (d > 1.0) discard;
    float rim = exp(-pow((d - 0.80) / 0.13, 2.0)), spark = exp(-dot(p - vec2(-0.32, -0.38), p - vec2(-0.32, -0.38)) * 16.0);
    gl_FragColor = vec4(vColor.rgb * (0.10 + 0.75 * rim * (0.65 - 0.35 * p.y) + 1.6 * spark), vColor.a);
  }`;

// Die Wasseroberfläche von unten: Geradeaus nach oben sieht man durch sie hindurch in den Morgenhimmel, flacher spiegelt sie die Tiefe
const CEILING = /* glsl */`
  varying vec3 vPoint; uniform float uTime, uSize, uDensity; uniform float uStorm, uBolt; uniform vec3 uWater, uBoat; uniform sampler2D tCaustic;
  ${WATER}
  void main() {
    vec3 ray = vPoint - cameraPosition; float away = length(ray); ray /= away;
    vec2 p = vPoint.xz / uSize, slope = vec2(0.0); float k = 0.55, a = 0.115; vec2 d = vec2(0.6, 0.8);
    for (int i = 0; i < 11; i++) { float f = dot(p, d) * k + uTime * sqrt(k) * 1.5; slope += d * cos(f) * a; p += d * sin(f) * 0.12; d = mat2(-0.74, 0.67, -0.67, -0.74) * d; k *= 1.47; a *= 0.90; }
    vec2 b = (vPoint.xz - uBoat.xy) / uSize; float near = length(b); slope += normalize(b + 1e-4) * sin(near * 3.4 - uTime * 7.0) * 0.30 * exp(-near * 0.35) * uBoat.z;   // sie drückt eine Welle vor sich her
    vec3 n = normalize(vec3(slope.x, -1.0, slope.y)), out_ = refract(ray, n, 1.33), c;
    vec3 deep = waterColor(reflect(ray, n) * vec3(1.0, 0.35, 1.0)) * uWater * vec3(1.5, 1.7, 1.45) + vec3(0.03, 0.20, 0.20) * texture2D(tCaustic, p * 0.10).r;
    if (dot(out_, out_) > 0.5) {
      float s = max(0.0, dot(out_, normalize(vec3(-0.42, 0.62, -0.62)))), edge = pow(max(1.0 - max(0.0, dot(out_, -n)), 0.0), 2.4);
      c = mix(vec3(0.95, 0.60, 0.34), vec3(0.22, 0.55, 0.78), smoothstep(0.05, 0.75, out_.y)) * 0.95 + vec3(1.0, 0.70, 0.36) * (pow(s, 7.0) * 0.75 + pow(s, 90.0) * 9.0);
      c = mix(c, vec3(0.055, 0.085, 0.115) + vec3(0.55, 0.72, 1.05) * uBolt * (0.35 + 0.65 * texture2D(tCaustic, p * 0.05).g), uStorm);   // Sturmnacht: grau, bei jedem Blitz hell
      c = mix(c, deep, edge);
    } else c = deep;
    float t = away * uDensity; vec3 through = exp(-t * t * vec3(1.1, 0.42, 0.36) - t * vec3(0.16, 0.02, 0.01));
    gl_FragColor = vec4(mix(waterColor(ray) * uWater, c, through), 1.0);
  }`;

export class Ascent {
  constructor(scene) {
    this.scene = scene;
    this.bubbles = new Particles(scene.scene, 3200, BUBBLE);
    this.look = { uTime: uniforms.uTime, tCaustic: uniforms.tCaustic, uSize: { value: 1 }, uDensity: { value: 0.02 }, uWater: { value: V() }, uBoat: { value: V() }, uStorm: { value: 0 }, uBolt: { value: 0 } };
    this.ceiling = new T.Mesh(new T.PlaneGeometry(420, 420, 1, 1).rotateX(Math.PI / 2), new T.ShaderMaterial({ uniforms: this.look, fragmentShader: CEILING,
      vertexShader: 'varying vec3 vPoint; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vPoint = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }' }));
    this.ceiling.frustumCulled = false;
    this.ceiling.visible = this.bubbles.points.visible = false;
    scene.scene.add(this.ceiling);
    this.active = false;
  }

  /** Wo das Boot zur Zeit s ist, im Maß der Umgebung: at der Platz, along zum Bug, out zur Kamera hin */
  pose(s) {
    const m = this.scene.environment.meridian, y = climb(s), { turn } = m;
    this.along ??= V().set(Math.cos(turn), 0, -Math.sin(turn)); this.out ??= V().set(Math.sin(turn), 0, Math.cos(turn));
    return { m, y, at: v.set(m.x, m.ground + 0.12 + y, m.z).addScaledVector(this.along, y * 0.10) };
  }

  /** Kamera: erst von der Seite über den Hof, dann bleibt sie zurück und schaut ihr von unten hinterher ins Helle */
  film(s, z, aspect, eye, look) {
    const { m, y, at } = this.pose(s), { along, out } = this, far = Math.max(1, 1.5 / aspect), start = smooth(s, 0, 2.3), up = smooth(s, 3.6, 9);
    const rest = m.ground + 1.15, height = rest + (y - 5.6) * up + y * 0.45 * (1 - up) - 0.5 * smooth(s, 0.5, 3.0), shake = smooth(s, 1.3, 2.5) * (1 - smooth(s, 2.9, 4.2)) * 0.035;
    w.copy(at).setY(Math.max(m.ground - 0.05, height)).addScaledVector(out, (8.6 - 2.2 * up + 0.5 * (1 - start)) * far).addScaledVector(along, 3.4 - 5.4 * up - 1.4 * start * (1 - up));
    w.x += either() * shake; w.y += either() * shake;
    eye.lerp(w.multiplyScalar(z), start);
    w.copy(at).addScaledVector(along, 0.2 + 0.9 * up); w.y += 0.45 + 0.4 * up;
    look.lerp(w.multiplyScalar(z), start);
  }

  /** Die Drohne schwimmt vom Feld herüber und steigt vor dem Rumpf mit auf */
  escort(s, d) {
    const z = this.z, { m, at } = this.pose(s), go = smooth(s, 0.5, 3.4), t = uniforms.uTime.value, yaw = Math.atan2(this.along.x, this.along.z), g = d.group;
    w.copy(at).addScaledVector(this.along, 2.35 + Math.sin(t * 0.7) * 0.12).addScaledVector(this.out, 2.1); w.y += 0.15 + Math.sin(t * 1.3) * 0.10; w.multiplyScalar(z);
    const arc = Math.sin(Math.PI * go) * 1.0;   // im Bogen über alles, was im Hof steht
    g.position.lerp(w, go); g.position.y += arc;
    g.scale.setScalar(T.MathUtils.lerp(g.scale.x, 0.92 * z, go));
    const turn = Math.atan2(Math.sin(yaw - g.rotation.y), Math.cos(yaw - g.rotation.y));
    g.rotation.y += turn * smooth(s, 0.5, 2.6);
    d.body.rotation.x = -0.34 * smooth(s, 3.2, 5.5);
    d.propeller.rotation.z += 0.35;
    if (s > 2.8) for (let i = 0; i < 2; i++) this.bubble(w.copy(g.position).addScaledVector(this.along, -0.5 * z), 0.25 * z, 0.05 * z, z);
  }

  bubble(at, spread, size, z) {
    this.bubbles.spawn(at.x + either() * spread, at.y + either() * spread * 0.5, at.z + either() * spread, either() * 0.5 * z, 0.2 * z, either() * 0.5 * z, 1.6 + Math.random() * 2.2, size * (0.35 + Math.random() ** 3 * 1.9), tint.setRGB(0.55, 0.95, 1.0), 0.75, (2.6 + Math.random() * 1.6) * z);
  }

  update(s, dt, z, time) {
    this.z = z;
    if (!s) { if (this.active) this.end(); return; }
    this.active = this.ceiling.visible = this.bubbles.points.visible = true;
    const { m, y, at } = this.pose(s), { boat } = m, { scene, surroundings, sun, sky } = this.scene, free = smooth(s, 1.5, LOOSE + 0.6), up = smooth(s, 4, 9.3), tug = smooth(s, 1.2, 2.0) * (1 - smooth(s, LOOSE, 3.6));
    // Sie zerrt am Sand, kommt mit einem Ruck frei, richtet sich auf und hebt den Bug
    const tilt = m.now.tilt * (1 - free);
    boat.position.copy(at); boat.position.y -= 0.12 * tilt + 0.05 * (1 - free);
    boat.rotation.set(-0.16 * tilt + Math.sin(time * 23) * 0.010 * tug + Math.sin(time * 1.1) * 0.03 * up, m.turn, 0.09 * tilt + Math.sin(time * 19 + 1) * 0.006 * tug + 0.36 * smooth(s, 3.0, 6.0) - 0.05 * tug);
    boat.updateMatrixWorld();
    m.propeller.visible = true; m.propeller.rotation.x += dt * 16 * smooth(s, 0.6, 3);
    m.look.uFlood.value = m.now.flood * (1 - smooth(y, 0.5, 5));
    m.tones.forEach((tone, i) => { if (s > 0.3 + i * 0.16) tone.goal = 1; });

    const local = (x, y_, z_) => boat.localToWorld(w.set(x, y_, z_)), many = (rate) => { const n = rate * dt; return Math.floor(n) + Number(Math.random() < n % 1); };
    const blow = smooth(s, 0.9, 1.7) * (1 - 0.72 * smooth(s, 4.2, 6.5));
    for (let i = many(560 * blow); i--;) this.bubble(local(-1.25 + Math.floor(Math.random() * 4) * 0.8 + either() * 0.25, -0.74, (Math.random() < 0.6 ? 1 : -1) * (0.72 + Math.random() * 0.25)), 0.16 * z, 0.075 * z, z);
    for (let i = many(110 * smooth(s, 1.5, 3)); i--;) this.bubble(local(-3.5 - Math.random() * 0.4, either() * 0.7, either() * 0.7), 0.2 * z, 0.045 * z, z);
    const dust = smooth(s, 1.0, 1.9) * (1 - smooth(s, 3.4, 4.4)), sand = this.scene.particles;
    for (let i = many(170 * dust); i--;) {   // Sand, der unter dem Rumpf hervorquillt
      const a = Math.random() * Math.PI * 2, from = v.set(m.x, 0, m.z).addScaledVector(this.along, Math.cos(a) * 2.9).addScaledVector(this.out, Math.sin(a) * 0.9);
      const ground = this.scene.environment.height(from.x, from.z);
      sand.spawn(from.x * z, (ground + 0.10) * z, from.z * z, (this.along.x * Math.cos(a) * 1.2 + this.out.x * Math.sin(a) * 2.6) * z, (0.3 + Math.random() * 0.7) * z, (this.along.z * Math.cos(a) * 1.2 + this.out.z * Math.sin(a) * 2.6) * z, 2.2 + Math.random() * 2, (0.7 + Math.random() * 0.9) * z, tint.setRGB(0.40, 0.44, 0.36), 0.085, 0.12);
    }
    for (let i = many(150 * smooth(s, LOOSE - 0.4, LOOSE + 0.3) * (1 - smooth(s, 4.6, 6.6))); i--;) {   // und was von ihr herunterrieselt
      const from = local(-2.8 + Math.random() * 5.4, -0.45 - Math.random() * 0.3, either() * 1.2);
      sand.spawn(from.x, from.y, from.z, either() * 0.2, 0, either() * 0.2, 1.6 + Math.random(), (0.02 + Math.random() * 0.035) * z, tint.setRGB(0.75, 0.68, 0.48), 0.8, -2.6 * z);
    }
    this.bubbles.update(dt);

    // Je höher, desto heller
    sun.color.multiplyScalar(1 + 0.9 * up); sky.color.multiplyScalar(1 + 2.2 * up);
    scene.fog.color.multiplyScalar(1 + 0.9 * up);
    const { look } = this, { r, g, b } = scene.fog.color;
    look.uSize.value = z; look.uDensity.value = scene.fog.density; look.uWater.value.set(r, g, b); surroundings.environment.skyMesh.material.uniforms.uWater.value.set(r, g, b);
    look.uBoat.value.set(boat.position.x * z, boat.position.z * z, smooth(y, HEIGHT - 16, HEIGHT - 3));
    this.ceiling.position.y = (m.ground + HEIGHT) * z;
  }

  end() {
    this.active = this.ceiling.visible = this.bubbles.points.visible = false;
    this.bubbles.data.fill(0);
    this.scene.environment.meridian.show();
  }
}
