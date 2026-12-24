// Ausbruch der kleinen heißen Quellen, einer der seltenen großen Momente (siehe wonders.js): eine dunkle Rauchfahne steigt
// auf und breitet sich aus, glühende Brocken fliegen heraus, kühlen im Fallen ab und bleiben liegen. Wege und Farben rechnet
// die Grafikkarte, der Prozessor schiebt nur die Zeit weiter.
import * as T from '../vendor/three.js';
import { random } from './models.js';
import { seaMaterial, uniforms } from './shaders.js';

const START = 1.2, END = 14.5;   // so lange spuckt sie, in Sekunden ab Beginn
const PULSE = /* glsl */`
  uniform float uNow;
  float alive(float born) { return step(${START.toFixed(1)}, born) * step(born, ${END.toFixed(1)}); }
  float throb(float t) { return 0.72 + 0.28 * sin(t * 5.3) * sin(t * 2.1 + 1.0); }`;

export class Eruption {
  /** springs: Öffnungen der Schlote, height(x, z): Höhe des Bodens */
  constructor(springs, height) {
    this.group = new T.Group();
    this.now = { value: 0 };
    this.group.add(this.smoke(springs), this.chunks(springs, height));
    for (const m of this.group.children) m.frustumCulled = false;
    this.group.visible = false;
    this.heart = springs[0];
  }

  smoke(springs) {
    const next = random(41), count = 340, position = [], seed = [];
    for (let i = 0; i < count; i++) { const k = next() < 0.66 ? 0 : next() < 0.6 ? 1 : 2; position.push(...springs[k].toArray()); seed.push(next(), next(), next(), k ? 0.55 : 1); }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(position, 3)).setAttribute('aSeed', new T.Float32BufferAttribute(seed, 4));
    const mesh = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uNow: this.now, uScale: this.scale = { value: 800 }, tSand: uniforms.tSand, uWater: this.water = { value: new T.Vector3(1, 1, 1) } },
      vertexShader: /* glsl */`
        attribute vec4 aSeed; uniform float uScale; varying vec4 vLook; varying float vNear; ${PULSE}
        void main() {
          float life = 5.5 + 2.5 * aSeed.y, age = mod(uNow + aSeed.x * life, life), born = uNow - age, part = age / life, on = alive(born), size = aSeed.w;
          // Erst ein schneller Strahl, dann bremst das Wasser ihn, und oben quillt er auseinander und treibt ab
          float rise = (3.9 + 1.1 * aSeed.z) * size * (1.0 - exp(-age * 0.75)) * (0.8 + 0.2 * throb(born)), bloom = smoothstep(1.2, 4.2, rise);
          float a = aSeed.z * 6.283 + age * 0.55 * (aSeed.y > 0.5 ? 1.0 : -1.0), wide = (0.06 + 0.13 * rise + 0.95 * bloom * (1.0 - exp(-age * 0.5))) * sqrt(aSeed.y + 0.1) * size;
          vec3 p = position + vec3(cos(a) * wide - 0.10 * age * bloom, rise + 0.10 * sin(age * 2.0 + aSeed.x * 40.0), sin(a) * wide);
          float width = (0.22 + 0.17 * age + 0.75 * bloom) * size;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vLook = vec4(on * smoothstep(0.0, 0.10, part) * pow(1.0 - part, 1.3), exp(-rise * 1.9) * throb(uNow), aSeed.x, sin(a) * 0.5 + 0.5);
          vNear = smoothstep(1.0, 3.0, -mv.z);
          gl_PointSize = on > 0.0 ? width * 2.0 * length(modelMatrix[0].xyz) * uScale / -mv.z : 0.0;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */`
        varying vec4 vLook; varying float vNear; uniform sampler2D tSand; uniform vec3 uWater; uniform float uNow;
        void main() {
          vec2 p = gl_PointCoord * 2.0 - 1.0; float d = length(p); if (d > 1.0) discard;
          float turn = vLook.z * 40.0 + uNow * 0.12; vec2 q = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * p;
          float n = texture2D(tSand, q * 0.13 + vLook.z * 5.0).a * 0.62 + texture2D(tSand, q * 0.37 - vLook.z * 3.0).a * 0.38, ball = sqrt(max(0.0, 1.0 - d * d));
          float body = smoothstep(0.16, 0.62, ball * 0.85 + (n - 0.5) * 1.15);
          vec3 c = mix(vec3(0.010, 0.014, 0.016), vec3(0.060, 0.082, 0.088), clamp(-p.y * 0.55 + 0.35 + (n - 0.45) * 1.3, 0.0, 1.0)) * (0.7 + 0.6 * vLook.w);   // von oben kommt Licht
          c = mix(c, vec3(0.004, 0.040, 0.050) * uWater, 0.22) + vec3(2.4, 0.52, 0.07) * vLook.y * (0.35 + 0.9 * smoothstep(0.35, 0.75, n)) * (0.6 + 0.4 * p.y);   // von unten die Glut
          gl_FragColor = vec4(c, body * vLook.x * vNear * 0.50);
        }` }));
    mesh.renderOrder = 4;
    return mesh;
  }

  chunks(springs, height) {
    const next = random(97), count = 110, from = [], speed = [], fate = [], G = 3.1;
    for (let i = 0; i < count; i++) {
      const v = springs[i % 5 < 3 ? 0 : i % 5 - 2], a = next() * 6.283, out = 0.25 + next() ** 1.4 * 1.15, up = 2.0 + next() * 2.4, [dx, dz] = [Math.cos(a) * out, Math.sin(a) * out];
      let t = 0; do t += 0.02; while (v.y + up * t - G * t * t / 2 > height(v.x + dx * t, v.z + dz * t) + 0.02 && t < 6);
      from.push(v.x, v.y - 0.08, v.z); speed.push(dx, up, dz); fate.push(t, next(), 0.022 + next() ** 2 * 0.055);
    }
    const g = new T.InstancedBufferGeometry().copy(new T.IcosahedronGeometry(1, 1));
    g.instanceCount = count;
    for (const [name, data] of Object.entries({ aFrom: from, aSpeed: speed, aFate: fate })) g.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(data), 3));
    return new T.Mesh(g, seaMaterial(new T.MeshStandardMaterial({ color: '#3a3433', roughness: 1, flatShading: true }), { uniforms: { uNow: this.now },
      vertexHead: `attribute vec3 aFrom, aSpeed, aFate; varying float vHeat; ${PULSE}`, vertex: /* glsl */`
      { float life = 9.0, age = mod(uNow + aFate.y * life, life), born = uNow - age, fly = min(age, aFate.x), spin = fly * (4.0 + aFate.y * 9.0), c = cos(spin), s = sin(spin);
        transformed.yz = mat2(c, s, -s, c) * transformed.yz; transformed.xy = mat2(c, s, -s, c) * transformed.xy;
        transformed *= aFate.z * alive(born) * smoothstep(life, life - 1.2, age) * (1.0 + 0.3 * sin(position.x * 9.0 + position.y * 7.0 + aFate.y * 50.0));
        transformed += aFrom + aSpeed * fly - vec3(0.0, ${(G / 2).toFixed(3)} * fly * fly, 0.0);
        vHeat = exp(-age * (0.42 + 0.35 * aFate.y)); }`,
      fragmentHead: 'varying float vHeat;', fragment: /* glsl */`
      { float crack = texture2D(tRock, vWorld.xy * 2.3 + vWorld.z).b;   // außen wird er zuerst schwarz, in den Rissen glüht er länger
        float hot = smoothstep(0.75 - vHeat * 0.95, 1.05 - vHeat * 0.75, crack + 0.25);
        totalEmissiveRadiance += mix(vec3(0.9, 0.05, 0.01), vec3(3.4, 1.05, 0.16), vHeat) * hot * smoothstep(0.02, 0.30, vHeat); }` }));
  }

  /** seconds: Zeit seit Beginn, null = gerade kein Ausbruch */
  update(seconds, scale, point, water) {
    const on = seconds !== null, ember = uniforms.uEmber.value;
    this.group.visible = on;
    ember.w = 0;
    if (!on) return;
    this.now.value = seconds;
    this.scale.value = point;
    this.water.value.fromArray(water);
    // Das Licht am Boden flackert mit
    const strength = T.MathUtils.smoothstep(seconds, START - 0.6, START + 1) * (1 - T.MathUtils.smoothstep(seconds, END, END + 2.5)), flicker = 0.70 + 0.20 * Math.sin(seconds * 13.1) * Math.sin(seconds * 7.3) + 0.14 * Math.sin(seconds * 23.7);
    ember.set(this.heart.x * scale, (this.heart.y + 0.35) * scale, this.heart.z * scale, strength * flicker);
  }
}
