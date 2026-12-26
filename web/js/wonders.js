// Tageszeit und seltene große Momente im Meer. Beides ist nur schön: Es ändert nichts am Spiel, man verpasst nichts, und
// das Feld bleibt immer gut zu sehen. Hier entstehen Faktoren für das Licht, surroundings.js rechnet sie in Wasser, Sonne und Leuchten ein.
import * as T from '../vendor/three.js';
import { Eruption } from './eruption.js';
import { fish } from './nature.js';
import { weld } from './models.js';
import { seaMaterial, uniforms } from './shaders.js';
import { Whale } from './whale.js';

const dummy = new T.Object3D(), clamp = T.MathUtils.clamp, DAY = 22 * 60;   // so viele Sekunden dauert ein Tag
const smooth = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const PLAIN = { sun: [1, 1, 1], sky: [1, 1, 1], water: [1, 1, 1], beam: [1, 1, 1], snow: [1, 1, 1], glow: [1], shine: [1], tint: [1, 1, 1], night: [0] };
/** Wie sich das Licht gegenüber der Stimmung des Meers verändert. night: 0 bis 1, dann leuchtet, was die Drohnen aufwirbeln */
export const TIMES = {
  morning: { ...PLAIN, sun: [1.14, 0.92, 0.66], sky: [1.02, 0.96, 0.94], water: [1.12, 1.0, 0.92], beam: [2.1, 1.35, 0.85], snow: [1.15, 1.0, 0.85], glow: [1.05], tint: [1.14, 1.01, 0.84] },
  noon: PLAIN,
  evening: { ...PLAIN, sun: [1.06, 0.56, 0.36], sky: [1.05, 0.66, 0.86], water: [1.55, 0.72, 0.80], beam: [2.6, 0.80, 0.50], snow: [1.3, 0.8, 0.75], glow: [1.5], shine: [0.88], tint: [1.20, 0.84, 0.72], night: [0.25] },
  night: { ...PLAIN, sun: [0.26, 0.40, 0.66], sky: [0.46, 0.58, 0.98], water: [0.42, 0.44, 0.62], beam: [0.30, 0.42, 0.62], snow: [0.7, 1.15, 1.25], glow: [2.7], shine: [0.62], tint: [0.50, 0.66, 1.04], night: [1] },
};
/** [Stelle im Tag, Tageszeit]. Dazwischen geht das Licht langsam über. */
const COURSE = [[0, 'morning'], [0.05, 'morning'], [0.17, 'noon'], [0.46, 'noon'], [0.58, 'evening'], [0.64, 'evening'], [0.74, 'night'], [0.90, 'night'], [1, 'morning']];
/** Wo der Tag beim Start steht: wo man zuletzt aufgehört hat, beim allerersten Mal am hellen Vormittag */
function dawn() {
  try { const day = Number(localStorage.getItem('day') ?? NaN); return day >= 0 && day < 1 ? day : 0.11; } catch { return 0.11; }
}
const KEYS = Object.keys(PLAIN);
const blend = (a, b, k) => Object.fromEntries(KEYS.map((key) => [key, a[key].map((v, i) => v + (b[key][i] - v) * k)]));
/** Licht an einer Stelle des Tages, 0 bis 1 */
export function lightAt(day) {
  const next = COURSE.findIndex(([at]) => at > day), [a, from] = COURSE[next - 1], [b, to] = COURSE[next];
  return blend(TIMES[from], TIMES[to], smooth(day, a, b));
}

/** Die großen Momente: Dauer in Sekunden und wie sie das Licht verändern, wenn sie am stärksten sind */
export const WONDERS = {
  whale: { seconds: 36, light: { ...PLAIN, sun: [0.86, 0.90, 0.94], sky: [0.92, 0.95, 0.98], beam: [0.7, 0.75, 0.8], tint: [0.90, 0.94, 0.98] } },
  swarm: { seconds: 24, light: { ...PLAIN, sun: [0.42, 0.50, 0.58], sky: [0.72, 0.78, 0.86], beam: [0.35, 0.45, 0.55], tint: [0.66, 0.74, 0.84] } },
  eruption: { seconds: 22, light: { ...PLAIN, sun: [0.72, 0.62, 0.56], sky: [0.92, 0.80, 0.74], water: [1.25, 0.88, 0.82], beam: [0.8, 0.55, 0.45], glow: [1.3], tint: [1.10, 0.92, 0.82] } },
  plankton: { seconds: 34, light: { ...PLAIN, sun: [0.24, 0.34, 0.48], sky: [0.44, 0.60, 0.84], water: [0.46, 0.62, 0.74], beam: [0.25, 0.4, 0.5], glow: [2.4], shine: [0.66], tint: [0.48, 0.66, 0.94], night: [1] } },
};
const NAMES = Object.keys(WONDERS), tint = new T.Color();

export class Wonders {
  constructor(environment, particles) {
    Object.assign(this, { environment, particles, day: dawn(), kept: -1, fixed: null, name: null, t: 0, last: null, light: PLAIN, power: 0 });
    this.wait = 200 + Math.random() * 160;   // der erste kommt nach drei bis sechs Minuten
    this.group = new T.Group();
    environment.group.add(this.group);
    // Der Wal zieht hinter dem Feld vorbei und legt seinen Weg um alles, was dort steht. Kleine Fische begleiten ihn
    this.giant = new Whale(1.06); this.whale = this.giant.mesh; this.whale.castShadow = true;
    this.passage = environment.lane((s) => [23 - 49 * s, 3.2 + 0.35 * Math.sin(s * 9 + 0.4) + 16 * (s - 0.5) ** 4, -6.8 - 26 * (s - 0.5) ** 2], { margin: 2.25, low: 3.1, over: true, loop: false, count: 90 });
    this.escort();
    this.shoal = this.swarm();
    this.rain = this.plankton();
    this.eruption = new Eruption(environment.springs, environment.height);
    this.group.add(this.eruption.group);
    for (const m of [this.whale, this.shoal, this.rain]) { m.visible = false; m.frustumCulled = false; this.group.add(m); }
  }

  /** Kleine Fische, die im Schutz des Wals mitziehen: erst an ihnen sieht man, wie groß er ist */
  escort() {
    const count = 34, dice = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); }, tone = new T.Color();
    this.pilots = new T.InstancedMesh(this.environment.fishMesh.geometry, this.environment.fishMesh.material, count);
    this.mates = Array.from({ length: count }, (_, i) => { this.pilots.setColorAt(i, tone.set(i % 4 ? '#d9e8ea' : '#ffcf5a').multiplyScalar(0.8 + 0.4 * dice(i, 1))); const under = i < 12; return { along: under ? 0.14 + 0.35 * dice(i, 2) : 0.02 + 0.62 * dice(i, 2), turn: under ? -1.9 + 1.0 * dice(i, 3) : 0.1 + 2.6 * dice(i, 3), far: 1.32 + 0.55 * dice(i, 4) ** 2, size: 0.42 + 0.30 * dice(i, 5), seed: dice(i, 6) * 6.283 }; });
    this.pilots.visible = false; this.pilots.frustumCulled = false; this.group.add(this.pilots);
  }

  /** Der Wal zieht vorbei. t: 0 bis 1, null = er ist nicht da */
  pass(t, dt, time, scale) {
    const { giant, passage: way, environment, pilots } = this, here = t !== null, lit = here ? smooth(t, 0.10, 0.36) * smooth(t, 0.88, 0.62) : 0;
    this.whale.visible = pilots.visible = here;
    uniforms.uShadeSize.value.z = 0.80 * lit;
    if (!here) { if (environment.hulls.length) environment.hulls = []; uniforms.uGust.value.w = 0; return; }
    const tail = giant.long / way.long, nose = tail + t * (1 - tail);   // am Anfang und am Ende liegt der ganze Körper noch auf der Bahn
    const above = way.at(nose - 0.25 * tail), over = clamp((above[1] - way.path(nose - 0.25 * tail)[1]) / 1.2, 0.45, 1); giant.lift += (over - giant.lift) * (1 - Math.exp(-dt * 1.2));   // über einem Hindernis hebt er die Flossen an
    giant.swim(dt, time, (d) => way.at(nose - d / way.long));
    environment.hulls = giant.hulls(smooth(t, 0, 0.08) * smooth(t, 1, 0.92));
    const { spine } = giant, mid = spine[6], front = spine[2], back = spine[10], long = Math.hypot(front.x - back.x, front.z - back.z) || 1;
    // Sein Schatten gleitet weich über das Feld, denn über ihm ist die ganze Wasseroberfläche die Lampe
    uniforms.uShade.value.set((mid.x + 0.9) * scale, (mid.z + 4.4) * scale, (front.x - back.x) / long, (front.z - back.z) / long); uniforms.uShadeSize.value.set(4.6 * scale, 3.1 * scale, 0.80 * lit);
    // Jeder Schlag der Fluke drückt Wasser nach unten: Pflanzen biegen sich weg, Sand wirbelt auf
    const fluke = spine[14], fall = -Math.cos(giant.stroke - 2.9) * giant.beat, low = clamp(1.25 - (fluke.y - environment.height(fluke.x, fluke.z)) / 6, 0, 1), push = Math.max(0, fall) * low;
    uniforms.uGust.value.set(fluke.x, fluke.z, 0, (0.25 + 1.25 * push) * lit);
    if (scale > 0.4) for (let n = dt * 30 * push * lit; n > 0; n--) if (Math.random() < n) {
      const a = Math.random() * 6.283, r = 0.4 + Math.random() * 1.5, x = fluke.x + Math.cos(a) * r, z = fluke.z + Math.sin(a) * r;
      this.particles.spawn(x * scale, (environment.height(x, z) + 0.06) * scale, z * scale, Math.cos(a) * 0.7, 0.10 + Math.random() * 0.25, Math.sin(a) * 0.7, 2.2 + Math.random() * 1.8, (0.45 + Math.random() * 0.6) * scale, tint.setRGB(0.30, 0.38, 0.38), 0.07, 0.03);
    }
    this.mates.forEach((m, i) => {
      const f = clamp(m.along + 0.035 * Math.sin(time * 0.23 + m.seed), 0, 0.98) * (spine.length - 1), k = Math.floor(f), a = spine[k], b = spine[k + 1], u = f - k, at = [a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, a.z + (b.z - a.z) * u], turn = m.turn + 0.16 * Math.sin(time * 0.31 + m.seed * 2), far = (m.far + 0.10 * Math.sin(time * 0.6 + m.seed * 3)) * giant.size * (m.along < 0.08 ? 0.8 : 1);
      const dx = (a.x - b.x), dz = (a.z - b.z), flat = Math.hypot(dx, dz) || 1;
      dummy.position.set(at[0] + dz / flat * Math.cos(turn) * far, at[1] + Math.sin(turn) * far, at[2] - dx / flat * Math.cos(turn) * far);
      dummy.lookAt(dummy.position.x + dx, dummy.position.y + (a.y - b.y) + 0.10 * flat * Math.sin(time * 0.8 + m.seed), dummy.position.z + dz + 0.12 * flat * Math.sin(time * 0.5 + m.seed * 5));
      dummy.scale.setScalar(m.size); dummy.updateMatrix(); pilots.setMatrixAt(i, dummy.matrix);
    });
    pilots.instanceMatrix.needsUpdate = true;
  }

  /** Der große Schwarm. Den Weg jedes Fisches rechnet die Grafikkarte, der Prozessor schiebt nur eine Zahl weiter. */
  swarm() {
    const run = this.run = { value: 0 }, count = 950;
    const way = 'vec3 way(float s) { return vec3(17.0 - 34.0 * s, 2.0 + 0.55 * sin(s * 7.0 + 0.6) + 1.6 * abs(s - 0.5), -6.7 - 9.0 * (s - 0.5) * (s - 0.5) + 0.9 * sin(s * 9.0)); }';
    const material = seaMaterial(new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.4, roughness: 0.3, envMapIntensity: 2.2, side: T.DoubleSide }), { relief: true, uniforms: { uRun: run },
      vertexHead: `uniform float uRun; ${way} float dice(float n) { return fract(sin(n * 91.345 + 4.7) * 47453.5453); }`, vertex: /* glsl */`
      { float id = float(gl_InstanceID), a = dice(id) * 6.283, b = dice(id + 0.3) * 2.0 - 1.0, q = pow(dice(id + 0.6), 0.45), s = uRun - dice(id + 0.8) * 0.34;
        // Der Schwarm atmet: Er zieht sich zusammen, dehnt sich aus und dreht sich dabei um seine Mitte
        float turn = a + s * 11.0, breath = 1.0 + 0.35 * sin(s * 23.0 + uTime * 0.8), flat_ = sqrt(max(0.0, 1.0 - b * b));
        vec3 off = vec3(cos(turn) * flat_ * 1.5, b * 1.05, sin(turn) * flat_ * 1.25) * q * breath, here = way(s) + off, dir = normalize(way(s + 0.004) - way(s) + vec3(0.0, 0.03 * sin(turn), 0.05 * cos(turn)));
        vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), dir)), up = cross(dir, side); mat3 look = mat3(side, up, dir);
        float size = (0.75 + 0.55 * dice(id + 0.1)) * step(0.0, s) * step(s, 1.0);
        transformed.x += sin(uTime * 11.0 + id * 1.7 - position.z * 9.0) * 0.035 * smoothstep(0.12, -0.2, position.z);
        transformed = look * transformed * size + here; objectNormal = look * objectNormal; }`,
      fragment: 'diffuseColor.rgb *= vec3(0.75, 0.95, 1.1);' });
    const mesh = new T.InstancedMesh(weld(fish()), material, count), one = new T.Matrix4();
    for (let i = 0; i < count; i++) mesh.setMatrixAt(i, one);
    return mesh;
  }

  /** Leuchtendes Plankton, das von oben herabrieselt */
  plankton() {
    const count = 1500, box = new T.Vector3(26, 9, 22), position = new Float32Array(count * 3), seed = new Float32Array(count);
    for (let i = 0; i < count; i++) { position.set([(Math.random() - 0.5) * box.x, Math.random() * box.y, (Math.random() - 0.5) * box.z - 2], i * 3); seed[i] = Math.random(); }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(position, 3));
    g.setAttribute('aSeed', new T.BufferAttribute(seed, 1));
    return new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      uniforms: { uTime: uniforms.uTime, uScale: this.environment.snowMaterial.uniforms.uScale, uFade: { value: 0 } },
      vertexShader: /* glsl */`
        attribute float aSeed; uniform float uTime, uScale, uFade; varying float vAlpha; varying vec3 vTint;
        void main() {
          vec3 p = position; float fall = 0.16 + 0.22 * fract(aSeed * 5.3);
          p.y = mod(p.y - uTime * fall, 9.0) - 0.4;
          p.x += sin(uTime * 0.5 + aSeed * 50.0) * 0.35; p.z += cos(uTime * 0.42 + aSeed * 80.0) * 0.35;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float pulse = pow(0.5 + 0.5 * sin(uTime * (0.9 + fract(aSeed * 11.0)) + aSeed * 90.0), 2.0);
          vAlpha = uFade * (0.25 + 0.95 * pulse) * smoothstep(8.6, 7.0, p.y) * smoothstep(1.2, 3.5, -mv.z);
          vTint = mix(vec3(0.10, 0.85, 1.15), mix(vec3(0.25, 1.25, 0.55), vec3(0.75, 0.45, 1.4), step(0.72, fract(aSeed * 3.1))), step(0.5, fract(aSeed * 17.0)));
          gl_PointSize = (0.045 + 0.085 * fract(aSeed * 13.7)) * uScale / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */`
        varying float vAlpha; varying vec3 vTint;
        void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard;
          gl_FragColor = vec4(vTint * (1.0 + 2.2 * smoothstep(0.35, 0.0, d)), vAlpha * pow(1.0 - d, 1.6)); }` }));
  }

  /** Merkt sich die Tageszeit: Beim nächsten Start geht der Tag dort weiter. So sieht auch den Abend, wer nur kurz spielt. */
  keep() {
    this.kept = this.day;
    try { localStorage.setItem('day', this.day.toFixed(3)); } catch { /* dann eben nicht merken */ }
  }

  /** Startet einen großen Moment. Ohne Namen irgendeinen, nur nicht den letzten noch einmal. */
  play(name = null) {
    const rest = NAMES.filter((n) => n !== this.last);
    this.name = this.last = name ?? rest[Math.floor(Math.random() * rest.length)];
    this.t = 0;
    this.onstart?.(this.name);
  }

  /** calm: Es läuft das Spiel, und kein Fenster liegt davor. reduced: „Weniger Bewegung“, dann bleiben die Momente weg. */
  update(dt, time, scale, calm, reduced) {
    this.day = (this.day + dt / DAY) % 1;
    if (Math.abs(this.day - this.kept) > 0.01) this.keep();
    const day = this.fixed ? TIMES[this.fixed] : lightAt(this.day);
    if (reduced) this.name = null;
    else if (!this.name && calm && (this.wait -= dt) < 0) { this.wait = 330 + Math.random() * 270; this.play(); }
    if (this.name && (this.t += dt / WONDERS[this.name].seconds) >= 1) this.name = null;
    const t = this.t, now = this.name;
    this.power = now ? smooth(t, 0, 0.22) * smooth(t, 1, 0.74) : 0;
    if (now) {
      this.shown = blend(PLAIN, WONDERS[now].light, this.power);
      this.light = Object.fromEntries(KEYS.map((key) => [key, day[key].map((v, i) => (key === 'night' ? Math.max(v, this.shown[key][i]) : key === 'glow' ? Math.min(3.2, v * this.shown[key][i]) : v * (v < 0.7 ? Math.max(this.shown[key][i], 0.8) : this.shown[key][i])))]));   // nachts nicht noch dunkler
    } else this.light = day;
    this.pass(now === 'whale' ? t : null, dt, time, scale);
    if ((this.shoal.visible = now === 'swarm')) this.run.value = t * 1.36;
    if ((this.rain.visible = now === 'plankton')) this.rain.material.uniforms.uFade.value = this.power;
    this.eruption.update(now === 'eruption' ? t * WONDERS.eruption.seconds : null, scale, this.environment.snowMaterial.uniforms.uScale.value, this.light.water);
    if (now === 'eruption') this.erupt(dt, time, scale);
  }

  /** Feine Funken über der Quelle. Rauch und Brocken macht eruption.js */
  erupt(dt, time, scale) {
    const surge = this.power * (0.65 + 0.35 * Math.sin(time * 5.3) * Math.sin(time * 2.1));
    for (const [k, v] of this.environment.springs.entries()) for (let n = dt * 34 * surge * (k ? 0.45 : 1); n > 0; n--) if (Math.random() < n) {
      const a = Math.random() * 6.283, wide = Math.random() ** 0.5 * 1.1;
      this.particles.spawn(v.x * scale, v.y * scale, v.z * scale, Math.cos(a) * wide, 0.8 + Math.random() ** 0.8 * 4.6, Math.sin(a) * wide, 1.0 + Math.random() * 1.6, (0.025 + Math.random() * 0.035) * scale, tint.setRGB(2.6, 0.75 + Math.random() * 0.5, 0.14), 0.9, 0.5 - Math.random() * 1.6);
    }
  }
}
