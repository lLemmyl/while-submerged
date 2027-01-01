// Auftauchen am Ende von Kapitel 1, der Teil unter Wasser: Die Meridian bläst ihre Tanks aus, reißt sich vom Grund los und
// steigt ins Licht, die Drohne neben ihr. Sobald sie die Wasseroberfläche erreicht, übernimmt horizon.js.
import * as T from '../vendor/three.js';
import { swing } from './meridian.js';
import { random } from './models.js';
import { Particles } from './particles.js';
import { FIELDS, HEAVEN, SURFACE } from './daybreak.js';
import { rich, uniforms, WATER } from './shaders.js';

/** Fünf Einstellungen: die Tanks, sie reißt sich los, der Blick zurück aufs Feld, durchs Dunkel, ins Licht. end: Der Bug berührt die Oberfläche */
export const CUT = { tanks: 0, loose: 6.4, back: 14.4, deep: 21, light: 28.8, end: 35.6 }, FREE = 9.8, HUSH = [8.3, 9.55], SECONDS = CUT.end;
const smooth = T.MathUtils.smootherstep, clamp = T.MathUtils.clamp, lerp = T.MathUtils.lerp, V = () => new T.Vector3();   // HUSH: Einen Moment lang rührt sich nichts
const v = V(), w = V(), tint = new T.Color();
const either = () => Math.random() - 0.5;

/** Wie weit sie zur Zeit s gestiegen ist: erst zäh, dann mit gleichmäßiger Kraft */
const climb = (s) => { const u = Math.max(0, s - FREE); return 2.62 * (u - 3.1 * (1 - Math.exp(-u / 3.1))); };
/** So hoch steht das Wasser über dem Grund: Am Ende des Films taucht genau der Bug durch */
const HEIGHT = climb(SECONDS) + 3.2, LIFT = 29;   // LIFT: Wal, Schwarm und Quallen begegnen ihr auf halbem Weg

// Blasen: dünner heller Rand, ein Lichtpunkt oben links, innen fast durchsichtig
const BUBBLE = /* glsl */`
  varying vec4 vColor; varying float vSeed; uniform float uRich, uTime, uDim;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0; float d = length(p);
    if (uRich > 0.5) {   // Luft im Wasser: Große Blasen sind flach und wabern. Am Rand spiegeln sie alles, oben fängt sich der Himmel, unten ein zweiter, schwächerer Bogen
      float a = atan(p.y, p.x), big = smoothstep(0.35, 1.0, vSeed); p.y *= 1.08 + 0.55 * big; p.y += 0.12 * big * (1.0 - p.x * p.x); d = length(p) * (1.02 + 0.05 * big * sin(a * 3.0 + uTime * 5.0 + vSeed * 40.0) + 0.03 * big * sin(a * 5.0 - uTime * 7.0 + vSeed * 70.0)); if (d > 1.0) discard;
      float up = -p.y / max(d, 0.05), arc = exp(-pow((d - 0.87) / 0.065, 2.0)) * (0.16 + 1.25 * smoothstep(-0.1, 1.0, up)), low = 0.42 * exp(-pow((d - 0.70) / 0.13, 2.0)) * smoothstep(0.25, 1.0, -up), glint = 1.9 * exp(-dot(p - vec2(-0.26, -0.44), p - vec2(-0.26, -0.44)) * 60.0);
      gl_FragColor = vec4(vColor.rgb * vec3(0.92, 1.0, 1.0) * (arc + low + glint + 0.035) * min(1.0, 0.04 + uDim), vColor.a * smoothstep(1.0, 0.93, d)); return;
    }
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

/** Dasselbe auf der höchsten Stufe: das Meer aus ocean.js von unten, darüber durch die Wellen gebrochen das Foto des Morgenhimmels */
const FINE_CEILING = /* glsl */`
  varying vec3 vPoint; uniform float uTime, uSize, uDensity, uStorm, uBolt; uniform vec3 uWater, uBoat; uniform sampler2D tCaustic, tSand; ${FIELDS}
  ${WATER} ${HEAVEN} ${SURFACE}
  void main() {
    vec3 ray = vPoint - cameraPosition; float away = length(ray); ray /= away; vec2 at = vPoint.xz / uSize, slope = vec2(0.0); float rough = 0.0004;
    float gust = 0.7 + 0.6 * texture2D(tSand, at * 0.013).a;
    add(tSlope[0], at * uTile[0], mat2(1.0), 1.25, slope, rough); add(tSlope[0], at * uTile[0] * 0.29, TURN2, 0.8, slope, rough); add(tSlope[1], at * uTile[1], mat2(1.0), 0.75 * gust, slope, rough); add(tSlope[1], at * uTile[1] * 3.3, TURN1, 0.35 * gust, slope, rough);
    vec2 b = at - uBoat.xy / uSize; float near = length(b); slope += normalize(b + 1e-4) * sin(near * 3.4 - uTime * 7.0) * 0.20 * exp(-near * 0.35) * uBoat.z;   // sie drückt eine Welle vor sich her
    vec3 n = normalize(vec3(slope.x, -1.0, slope.y)), out_ = refract(ray, n, 1.33), back = reflect(ray, n), c;
    // Was die Unterseite spiegelt: das Blau darunter, dazwischen das Netz der gebündelten Strahlen auf Schwebstoffen
    vec3 deep = (waterColor(vec3(back.x, back.y * 0.6 - 0.05, back.z)) * 1.6 + vec3(0.010, 0.075, 0.080) * texture2D(tCaustic, at * 0.08 + slope * 0.3).r) * uWater;
    if (dot(out_, out_) > 0.5) {
      float s = max(0.0, dot(out_, uSun)), face = clamp(dot(out_, -n), 0.0, 1.0), mirror = 0.02 + 0.98 * pow(1.0 - face, 5.0), wide = 0.0007 + rough * 0.5;
      c = heaven(out_, 1.0 + 4.0 * sqrt(rough) * 4.0) + vec3(1.0, 0.74, 0.46) * (6.0 * exp(-(1.0 - s) / wide) + 0.35 * pow(s, 24.0));
      c = mix(c, vec3(0.055, 0.085, 0.115) + vec3(0.55, 0.72, 1.05) * uBolt * (0.35 + 0.65 * texture2D(tCaustic, at * 0.05).g), uStorm);
      c = mix(c, deep, mirror);
    } else c = deep;
    float t = away * uDensity; vec3 through = exp(-t * vec3(2.10, 0.62, 0.55) - t * t * vec3(1.9, 1.35, 1.25)) * smoothstep(195.0, 90.0, length(vPoint.xz - cameraPosition.xz)), veil = waterColor(ray) * 1.15 + vec3(0.0020, 0.0170, 0.0210);
    gl_FragColor = vec4(c * through + veil * uWater * (1.0 - through), 1.0);
  }`;

// Was im Wasser schwebt. Die Flocken stehen still, das Boot zieht an ihnen vorbei: Erst daran sieht man, wie schnell es steigt
const FLAKES = { vertexShader: /* glsl */`
  uniform float uScale, uSize, uDim; varying float vDim;
  void main() {
    vec3 box = vec3(26.0) * uSize, p = position * box; p = mod(p - cameraPosition, box) - box * 0.5; vec4 mv = viewMatrix * vec4(p + cameraPosition, 1.0); float far = length(p) / box.x * 2.0;
    vDim = uDim * smoothstep(1.0, 0.5, far) * smoothstep(0.02, 0.10, far); gl_PointSize = clamp((0.022 + 0.04 * fract(position.x * 91.0)) * uSize * uScale / -mv.z, 1.0, 9.0); gl_Position = projectionMatrix * mv;
  }`, fragmentShader: 'varying float vDim; void main() { float d = length(gl_PointCoord * 2.0 - 1.0); if (d > 1.0) discard; gl_FragColor = vec4(vec3(0.55, 0.78, 0.80), vDim * (1.0 - d) * 0.8); }' };

export class Ascent {
  constructor(scene) {
    this.scene = scene;
    this.bubbles = new Particles(scene.scene, 7000, BUBBLE);
    this.look = { uTime: uniforms.uTime, tCaustic: uniforms.tCaustic, uSize: { value: 1 }, uDensity: { value: 0.02 }, uWater: { value: V() }, uBoat: { value: V() }, uStorm: { value: 0 }, uBolt: { value: 0 } };
    this.ceiling = new T.Mesh(new T.PlaneGeometry(420, 420, 1, 1).rotateX(Math.PI / 2), new T.ShaderMaterial({ uniforms: this.look, fragmentShader: CEILING,
      vertexShader: 'varying vec3 vPoint; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vPoint = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }' }));
    this.ceiling.frustumCulled = false;
    const rnd = random(4), seeds = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(Array.from({ length: 2100 }, rnd), 3));
    this.flakes = new T.Points(seeds, new T.ShaderMaterial({ ...FLAKES, transparent: true, depthWrite: false, uniforms: { uScale: this.bubbles.material.uniforms.uScale, uSize: this.look.uSize, uDim: { value: 0 } } }));
    this.flakes.frustumCulled = false;
    this.ceiling.visible = this.bubbles.points.visible = this.flakes.visible = false;
    scene.scene.add(this.ceiling, this.flakes);
    this.active = false;
  }

  /** Auf der höchsten Stufe bekommt die Oberfläche ihr eigenes Aussehen. day: siehe daybreak.js, das Meer ist dasselbe wie gleich über Wasser */
  dawn(day) {
    this.day = day; this.plain ??= this.ceiling.material; if (this.rough) { this.rough.dispose(); this.rough = null; }
    if (!day) { this.ceiling.material = this.plain; return; }
    const { tSky, tNear, tMove, tSlope, uTile } = day.shared;
    this.rough = new T.ShaderMaterial({ uniforms: { ...this.look, tSky, tNear, tMove, tSlope, uTile, tSand: uniforms.tSand, uSun: { value: V().set(-0.42, 0.20, -0.62).normalize() }, uGrade: { value: V().set(0.95, 0.86, 0.80) } }, vertexShader: this.plain.vertexShader, fragmentShader: FINE_CEILING });
    this.ceiling.material = this.rough;
  }

  /** Wo das Boot zur Zeit s ist, im Maß der Umgebung: at der Platz, along zum Bug, out zur Kamera hin */
  pose(s) {
    const m = this.scene.environment.meridian, y = climb(s), { turn } = m;
    this.along ??= V().set(Math.cos(turn), 0, -Math.sin(turn)); this.out ??= V().set(Math.sin(turn), 0, Math.cos(turn));
    return { m, y, at: v.set(m.x, m.ground + 0.12 + y, m.z).addScaledVector(this.along, y * 0.14) };
  }

  /** Die Kamera. Jede Einstellung nennt ihren Platz und ihr Ziel, a zum Bug, o nach außen, h über dem Boot */
  film(s, z, aspect, eye, look) {
    const { m, y, at } = this.pose(s), { along, out } = this, far = Math.max(1, 1.5 / aspect), of = (a, h, o) => w.copy(at).addScaledVector(along, a).addScaledVector(out, o).setY(at.y + h), t = uniforms.uTime.value;
    const drift = [Math.sin(t * 0.43) * 0.05, Math.sin(t * 0.61 + 1) * 0.04];
    if (s < CUT.loose) {   // vom Feld heran bis dicht an die Tanks
      const go = smooth(s, 0, 2.6), u = clamp(s / CUT.loose, 0, 1), shake = smooth(s, 3.0, 4.2) * 0.012;
      eye.lerp(of(1.9 - 1.5 * u, -0.10 + 0.35 * u, (3.5 + 0.5 * u) * lerp(1, far, 0.6)).multiplyScalar(z), go); eye.x += either() * shake * z; eye.y += either() * shake * z;
      look.lerp(of(-0.05 - 0.25 * u, -0.30 + 0.22 * u, 0).multiplyScalar(z), go);
    } else if (s < CUT.back) {   // tief im Sand vor ihr: Sie steht wie ein Haus darüber
      const u = clamp((s - CUT.loose) / (CUT.back - CUT.loose), 0, 1), tug = this.tug(s), shake = 0.030 * tug + 0.10 * Math.exp(-Math.max(0, s - FREE) * 2.2) * Number(s > FREE), a = 5.3 - 0.7 * u, o = (5.6 - 0.4 * u) * far;
      w.set(m.x, 0, m.z).addScaledVector(along, a).addScaledVector(out, o); const ground = this.scene.environment.height(w.x, w.z);
      eye.copy(w).setY(Math.max(ground + 0.66, m.ground - 0.05) + y * 0.20 + drift[1] * 0.5); eye.x += either() * shake; eye.y += either() * shake; eye.multiplyScalar(z);
      look.copy(of(0.55, 0.45 + 0.05 * u, 0)).multiplyScalar(z);
    } else if (s < CUT.deep) {   // von oben: Unter ihr werden Feld, Hof und das kleine Boot immer kleiner
      const u = (s - CUT.back) / (CUT.deep - CUT.back); eye.copy(of(-2.9 + 1.0 * u + drift[0], 5.4 - 1.0 * u, -4.4 + 0.8 * u + drift[1])).multiplyScalar(z);
      look.set(0, 0.2, 0).lerp(of(0.5, 0, 0.3), 0.90 - 0.05 * u).multiplyScalar(z);
    } else if (s < CUT.light) {   // neben ihr im Dunkeln, die Fenster leuchten
      const u = (s - CUT.deep) / (CUT.light - CUT.deep); eye.copy(of(3.4 - 4.2 * u + drift[0], -0.7 + 1.0 * u + drift[1], (8.4 - 0.8 * u) * far)).multiplyScalar(z);
      look.copy(of(0.35, 0.55 + 0.15 * u, 0)).multiplyScalar(z);
    } else {   // von unten hinterher: Sie wird zum Schattenriss vor dem Licht
      const u = (s - CUT.light) / (CUT.end - CUT.light), late = smooth(s, CUT.end - 2.6, CUT.end); eye.copy(of(-3.6 + 1.7 * u + drift[0], -4.3 + 0.5 * u - 1.4 * late, (4.7 - 0.9 * u) * far)).multiplyScalar(z);
      look.copy(of(0.5 + 0.4 * u, 0.6 + 1.2 * u, 0)).multiplyScalar(z);
    }
  }

  /** Wie stark sie gerade am Grund zerrt */
  tug(s) { return smooth(s, 3.4, 5.6) * (1 - smooth(s, HUSH[0] - 0.7, HUSH[0])) + 1.0 * smooth(s, HUSH[1], FREE) * (1 - smooth(s, FREE, FREE + 1.6)); }
  /** Wie stark die Tanks blasen */
  blow(s) { return smooth(s, 2.7, 4.4) * (1 - 0.88 * smooth(s, HUSH[0] - 0.6, HUSH[0]) * (1 - smooth(s, HUSH[1], FREE))) * (1 - 0.74 * smooth(s, FREE + 2, FREE + 6)); }

  /** Die Drohne schwimmt vom Feld herüber, richtet sich vor dem Bug steil auf und steigt dann aus eigener Kraft mit. Oben fängt sie sich wieder ab */
  escort(s, d) {
    const z = this.z, { m, at } = this.pose(s), go = smooth(s, 1.6, 6.2), t = uniforms.uTime.value, yaw = Math.atan2(this.along.x, this.along.z), g = d.group, rise = smooth(s, FREE - 0.3, FREE + 2.5), up = smooth(s, 7.0, 9.2) * (1 - smooth(s, CUT.end - 2.4, CUT.end - 0.4));
    w.copy(at).addScaledVector(this.along, 3.15 + Math.sin(t * 0.7) * 0.10 - 0.25 * rise).addScaledVector(this.out, 2.02 + Math.sin(t * 0.5 + 2) * 0.08); w.y += 0.35 + Math.sin(t * 1.3) * 0.08 + 0.80 * rise + 0.25 * Math.sin((s - FREE) * 0.5) * rise; w.multiplyScalar(z);
    const arc = Math.sin(Math.PI * go) * 1.15;   // im Bogen über alles, was im Hof steht
    g.position.lerp(w, go); g.position.y += arc;
    g.scale.setScalar(lerp(g.scale.x, 0.92 * z, go));
    const turn = Math.atan2(Math.sin(yaw - g.rotation.y), Math.cos(yaw - g.rotation.y));
    g.rotation.y += turn * smooth(s, 1.6, 5.2);
    d.body.rotation.x = -1.17 * up - 0.10 * go;   // 67 Grad nach oben
    d.body.rotation.z = 0.16 * Math.sin(t * 0.9) * up;
    d.propeller.rotation.z += 0.30 + 0.55 * up * smooth(s, FREE - 0.6, FREE + 1);
    if (s > FREE - 0.6) for (let i = 0; i < 2; i++) { const c = Math.cos(d.body.rotation.x), k = -Math.sin(d.body.rotation.x); this.bubble(w.copy(g.position).addScaledVector(this.along, -0.55 * c * z).setY(g.position.y - 0.55 * k * z), 0.14 * z, 0.040 * z, z); }
  }

  bubble(at, spread, size, z, more = rich.on) {
    if (more) { size *= 0.72; for (let i = 0; i < 2; i++) this.bubble(at, spread * 1.3, size * 0.55, z, false); }   // dazwischen viele kleine
    this.bubbles.spawn(at.x + either() * spread, at.y + either() * spread * 0.5, at.z + either() * spread, either() * 0.5 * z, 0.2 * z, either() * 0.5 * z, 1.6 + Math.random() * 2.2, size * (0.35 + Math.random() ** 3 * 1.9), tint.setRGB(0.55, 0.95, 1.0), 0.75, (2.6 + Math.random() * 1.6) * z);
  }

  /** Wem sie unterwegs begegnet: Quallen, ein Fischschwarm, der sich um sie teilt, und der Wal, der ein Stück mit ihr zieht. Läuft nach der Umgebung */
  meet(s, dt, time) {
    if (!s) return;
    const { environment: env, wonders } = this.scene, lift = Number(s >= CUT.deep) * LIFT, { giant, swarm, group } = wonders, here = s >= CUT.deep - 0.1 && s < CUT.end;
    for (const [i, j] of env.jellyList.entries()) if (lift) j.g.position.y += lift - 7 + (i * 5.3) % 17;
    group.position.y = here ? LIFT : 0;
    if (!here) { if (this.met) this.part(); return; }
    this.met = true;
    const { at } = this.pose(s), u = s - CUT.deep, boat = { at: [at.x, at.y - LIFT, at.z], r: [3.4, 1.5, 1.3], turn: this.scene.environment.meridian.turn };
    // Der Wal kommt von hinten unten, zieht hinter ihr vorbei und wendet sich dem Licht zu
    const path = (d) => { const q = u * 2.15 - d - 1.5; return [at.x + this.along.x * (q - 6) - this.out.x * (6.2 + 0.4 * Math.sin(q * 0.2)), 2.2 + q * 0.62 + 0.4 * Math.sin(q * 0.3), at.z + this.along.z * (q - 6) - this.out.z * (6.2 + 0.4 * Math.sin(q * 0.2))]; };
    giant.mesh.visible = true; giant.swim(dt, time, path);
    swarm.update(clamp(4.2 + u * 1.05, 0, 33), [], [boat]);
  }
  part() { this.met = false; const { giant, swarm, group } = this.scene.wonders; giant.mesh.visible = false; swarm.update(null); group.position.y = 0; }

  update(s, dt, z, time) {
    this.z = z;
    if (!s) { if (this.active) this.end(); return; }
    this.active = this.ceiling.visible = this.bubbles.points.visible = this.flakes.visible = true;
    const { m, y, at } = this.pose(s), { boat } = m, { scene, surroundings, sun, sky } = this.scene, free = smooth(s, FREE - 0.25, FREE + 1.1), tug = this.tug(s), up = smooth(y / HEIGHT, 0.42, 0.98), dark = smooth(y, 5, 22) * (1 - smooth(y / HEIGHT, 0.50, 0.80));
    // Sie zerrt am Sand, kommt mit einem Ruck frei, richtet sich auf und hebt den Bug
    const tilt = m.now.tilt * (1 - free), jolt = Math.exp(-Math.max(0, s - FREE) * 1.7) * Math.sin(Math.max(0, s - FREE) * 5.2);
    boat.position.copy(at); boat.position.y -= 0.12 * tilt + 0.05 * (1 - free) - 0.035 * smooth(s, 4.5, HUSH[0]) * (1 - free);
    boat.rotation.set(-0.16 * tilt + Math.sin(time * 23) * 0.009 * tug + 0.07 * jolt + Math.sin(time * 1.1) * 0.03 * free, m.turn, 0.09 * tilt + Math.sin(time * 19 + 1) * 0.006 * tug + 0.42 * smooth(s, FREE + 0.2, FREE + 4.6) + 0.05 * jolt + 0.022 * smooth(s, 4.5, HUSH[0]) * (1 - free));
    boat.updateMatrixWorld();
    // Alle Tiere machen ihr und der Drohne Platz, auch schon über ihr
    this.scene.environment.movers = [{ at: w.copy(at).addScaledVector(this.along, 0.5).addScaledVector(this.out, 0.5).setY(at.y + 2).toArray(), r: [4.6, 6, 2.9], turn: m.turn, k: smooth(s, 0.3, 4.5) }];
    m.propeller.visible = true; m.propeller.rotation.x += dt * 16 * smooth(s, 2.0, 6);
    m.look.uFlood.value = m.now.flood * (1 - smooth(y, 0.5, 5));
    m.tones.forEach((tone, i) => { if (s > 0.3 + i * 0.35) tone.goal = 1; });

    const local = (x, y_, z_) => boat.localToWorld(w.set(x, y_, z_)), many = (rate) => { const n = rate * dt; return Math.floor(n) + Number(Math.random() < n % 1); };
    const blow = this.blow(s);
    for (let i = many(560 * blow); i--;) this.bubble(local(-1.25 + Math.floor(Math.random() * 4) * 0.8 + either() * 0.25, -0.74, (Math.random() < 0.6 ? 1 : -1) * (0.72 + Math.random() * 0.25)), 0.16 * z, 0.075 * z, z);
    for (let i = many(26 * smooth(s, 1.2, 2.2) * (1 - smooth(s, 3, 4))); i--;) this.bubble(local(-1.25 + Math.floor(Math.random() * 4) * 0.8, -0.70, 0.80), 0.05 * z, 0.03 * z, z);   // erst perlt es nur
    for (let i = many(110 * smooth(s, FREE - 0.5, FREE + 1)); i--;) this.bubble(local(-3.5 - Math.random() * 0.4, either() * 0.7, either() * 0.7), 0.2 * z, 0.045 * z, z);
    const dust = smooth(s, 3.4, 5.2) * (1 - 0.8 * smooth(s, HUSH[0] - 0.4, HUSH[0] + 0.3) * (1 - smooth(s, HUSH[1], FREE))) * (1 - smooth(s, FREE + 1, FREE + 2.4)), burst = Math.exp(-Math.max(0, s - FREE) * 2.5) * Number(s > FREE), sand = this.scene.particles;
    for (let i = many(150 * dust + 520 * burst); i--;) {   // Sand, der unter dem Rumpf hervorquillt
      const a = Math.random() * Math.PI * 2, from = v.set(m.x, 0, m.z).addScaledVector(this.along, Math.cos(a) * 2.9).addScaledVector(this.out, Math.sin(a) * 0.9), hard = 1 + 0.9 * burst;
      const ground = this.scene.environment.height(from.x, from.z);
      sand.spawn(from.x * z, (ground + 0.10) * z, from.z * z, (this.along.x * Math.cos(a) * 1.2 + this.out.x * Math.sin(a) * 2.6) * z * hard, (0.3 + Math.random() * 0.7) * z * hard, (this.along.z * Math.cos(a) * 1.2 + this.out.z * Math.sin(a) * 2.6) * z * hard, 2.2 + Math.random() * 2.4, (0.7 + Math.random() * 1.1) * z, tint.setRGB(0.40, 0.44, 0.36), 0.085, 0.12);
    }
    const shed = smooth(s, 4.4, 6.4) * 0.35 * (1 - smooth(s, HUSH[0] - 0.3, HUSH[0])) + smooth(s, FREE - 0.1, FREE + 0.4) * (1 - smooth(s, FREE + 2.4, FREE + 5.5));
    for (let i = many(210 * shed); i--;) {   // was in sechzig Jahren auf ihr liegen blieb, rieselt herunter: Sand und alte Pflanzen
      const weed = Math.random() < 0.16, from = local(-2.8 + Math.random() * 5.4, weed ? 0.75 - Math.random() * 0.4 : -0.45 - Math.random() * 0.3, either() * 1.3);
      if (weed) sand.spawn(from.x, from.y, from.z, either() * 0.8 * z, 0.1 * z, either() * 0.8 * z, 2.4 + Math.random() * 1.6, (0.06 + Math.random() * 0.11) * z, tint.setRGB(0.10, 0.20 + Math.random() * 0.10, 0.09), 0.85, -0.55 * z);
      else sand.spawn(from.x, from.y, from.z, either() * 0.2, 0, either() * 0.2, 1.6 + Math.random(), (0.02 + Math.random() * 0.035) * z, tint.setRGB(0.75, 0.68, 0.48), 0.8, -2.6 * z);
    }
    this.bubbles.update(dt);

    // Auf halbem Weg ist es am dunkelsten: Das Feld ist zu weit weg und die Sonne noch auch. Dann wird es heller und heller
    const bright = (1 - 0.66 * dark);
    const lift = rich.on ? 0.40 : 1; sun.color.multiplyScalar(bright * (1 + 1.0 * up)); sky.color.multiplyScalar(bright * (1 + 2.3 * up * lift));
    scene.fog.color.multiplyScalar((1 - 0.72 * dark) * (1 + 1.5 * up * lift));
    m.rays.uniforms.uPower.value = rich.on ? 1 - 0.88 * up : 1;   // gegen das helle Wasser sieht man die Scheinwerfer kaum noch
    this.day?.ocean.update(uniforms.uTime.value);
    const { look } = this, { r, g, b } = scene.fog.color;
    look.uSize.value = z; look.uDensity.value = scene.fog.density; look.uWater.value.set(r, g, b); surroundings.environment.skyMesh.material.uniforms.uWater.value.set(r, g, b);
    look.uBoat.value.set(boat.position.x * z, boat.position.z * z, smooth(y, HEIGHT - 18, HEIGHT - 4));
    this.flakes.material.uniforms.uDim.value = smooth(s, FREE, FREE + 3) * (0.55 + 0.45 * dark);
    this.ceiling.position.y = (m.ground + HEIGHT) * z;
  }

  end() {
    this.active = this.ceiling.visible = this.bubbles.points.visible = this.flakes.visible = false;
    this.part(); this.scene.environment.movers = [];
    this.bubbles.data.fill(0); this.scene.environment.meridian.rays.uniforms.uPower.value = 1;
    this.scene.environment.meridian.show();
  }
}
