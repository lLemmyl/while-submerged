// Ausbruch der großen Schlote im Hintergrund, einer der seltenen großen Momente (siehe wonders.js). Erst grollt es und der Sand zittert,
// dann rollt eine dunkle Wolke heraus, Lava läuft herab und Brocken fliegen mit einer Spur hinter sich. Danach glüht frischer, dunkler Stein
// noch lange nach. Wege und Farben rechnet die Grafikkarte, der Prozessor schiebt nur die Uhr weiter.
import * as T from '../vendor/three.js';
import { random, weld } from './models.js';
import { fbm } from './nature.js';
import { seaMaterial, uniforms } from './shaders.js';

const START = 5, END = 21, REST = 150, GONE = 30;   // Sekunden: ab wann er spuckt, bis wann, wie lange danach noch alles glüht und wie langsam es verschwindet
export const ERUPTION_SECONDS = 28;
const G = 3.1, STONES = 130, TAILS = 40, KNOTS = 12, LOBES = 9, smooth = T.MathUtils.smoothstep;
const PULSE = /* glsl */`uniform float uNow; float throb(float t) { return 0.80 + 0.20 * sin(t * 2.3) * sin(t * 0.9 + 1.0); }`;

/** Lava auf dem Schlot: Fünf Ströme laufen in Schlangenlinien herunter. Vorn wird sie zuerst schwarz, in den Rissen glüht sie nach. p: Ort im Schlot (Höhe −1,3 bis 1,3) */
export const FLOW = { uniforms: () => ({ uNow: { value: -1 }, uShare: { value: 1 } }), head: 'uniform float uNow, uShare;', body: /* glsl */`
  if (uNow > ${START.toFixed(1)}) {
    float a = atan(vRock.z, vRock.x), down = clamp((1.32 - vRock.y) / 2.62, 0.0, 1.0), cover = 0.0, age = 200.0, mid = 0.0, gone = smoothstep(${(REST + GONE).toFixed(1)}, ${REST.toFixed(1)}, uNow);
    vec4 stone = texture2D(tRock, vec2(a * 0.55, vRock.y * 0.42)), fine = texture2D(tRock, vec2(a * 1.3, vRock.y * 1.1));
    for (int i = 0; i < 5; i++) {
      float k = float(i), at = k * 1.2566 + 0.35 * sin(vRock.y * 2.3 + k * 2.1) + (stone.a - 0.5) * 0.45, off = abs(mod(a - at + 3.14159, 6.28318) - 3.14159), wide = (0.17 + 0.16 * down + 0.05 * sin(k * 3.7)) * uShare;
      float when = ${START.toFixed(1)} + 0.6 + k * 1.3 + down * down * (7.0 + 2.0 * sin(k * 5.0)) / uShare, since = uNow - when, m = smoothstep(wide, wide * 0.72, off + (fine.a - 0.5) * 0.10) * smoothstep(0.0, 0.35, since);
      if (m > cover) { cover = m; age = max(since, 0.0); mid = smoothstep(wide * 0.75, 0.0, off); }
    }
    cover *= gone; float fed = smoothstep(${(END + 6).toFixed(1)}, ${(END - 3).toFixed(1)}, uNow), young = exp(-age * 0.55), river = fed * mid * (0.55 + 0.45 * sin(vRock.y * 9.0 + uNow * 3.2 + stone.b * 9.0)), after = exp(-max(0.0, uNow - ${END.toFixed(1)}) * 0.021);
    float heat = clamp(max(young, river * 0.85), 0.0, 1.0), crack = smoothstep(0.42, 0.12, fine.b) * after;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.011, 0.012) * (0.6 + 0.9 * stone.b), cover);
    #ifdef RICH
      { vec2 run = vec2(a * 1.9, vRock.y * 0.75 + uNow * 0.055 * fed); vec4 skin_ = texture2D(tRock, run), tear_ = texture2D(tRock, run * 2.7 + 0.4);   // zähe Haut: dunkle Schollen treiben auf der Glut, dazwischen reißt sie auf
        float open_ = smoothstep(0.62, 0.30, skin_.a * 0.6 + tear_.a * 0.4), hot_ = clamp(heat * (0.30 + 0.95 * open_) + crack * 0.22, 0.0, 1.0);
        vec3 glow_ = vec3(0.16, 0.004, 0.0) * smoothstep(0.02, 0.22, hot_) + vec3(1.9, 0.17, 0.008) * smoothstep(0.18, 0.62, hot_) + vec3(3.2, 1.35, 0.16) * smoothstep(0.62, 0.98, hot_) + vec3(1.2, 1.3, 0.75) * smoothstep(0.90, 1.0, hot_);
        totalEmissiveRadiance = mix(totalEmissiveRadiance, glow_, cover); roughnessFactor = mix(roughnessFactor, 0.62, cover * (1.0 - hot_)); }
    #else
    totalEmissiveRadiance = mix(totalEmissiveRadiance, mix(vec3(0.55, 0.045, 0.006), vec3(3.4, 1.05, 0.17), heat) * smoothstep(0.02, 0.75, heat + (stone.b - 0.5) * 0.35) + vec3(1.5, 0.24, 0.03) * crack * 0.75, cover);
    #endif
    roughnessFactor = mix(roughnessFactor, 0.45, cover * (1.0 - heat));
  }` };

/** Tiefsee: ein Brocken frischer Basalt, eckig gebrochen, mit Blasenlöchern und Rissen */
function basalt() {
  const g = weld(new T.IcosahedronGeometry(1, 26).deleteAttribute('normal')), p = g.attributes.position, v = new T.Vector3(), cuts = [], next = random(9);
  for (let i = 0; i < 13; i++) cuts.push([new T.Vector3(next() - 0.5, next() - 0.5, next() - 0.5).normalize(), 0.74 + 0.20 * next()]);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); let r = 1; for (const [n, d] of cuts) { const a = v.dot(n); if (a > 0) r = Math.min(r, d / a); }   // Bruchflächen
    const hole = Math.max(0, fbm(v.x * 7 + 3, v.y * 7, v.z * 7, 2) - 0.12), split = Math.exp(-((fbm(v.x * 1.6, v.y * 1.6 + 5, v.z * 1.6, 3) / 0.022) ** 2));
    v.multiplyScalar(r + 0.10 * fbm(v.x * 2.4, v.y * 2.4, v.z * 2.4 + 1, 4) + 0.035 * fbm(v.x * 11, v.y * 11, v.z * 11, 3) - 0.22 * hole - 0.07 * split); p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); g.setAttribute('aWear', new T.BufferAttribute(new Float32Array(p.count * 4), 4)); return g;
}

export class Eruption {
  /** vents: { at, top, s, uniforms } der großen Schlote, der erste ist der, den man im normalen Blick sieht */
  constructor(environment) {
    const { vents, height } = environment;
    Object.assign(this, { environment, height, vents, now: { value: -1 }, clock: null, heart: vents[0], haze: { at: new T.Vector3(), strength: 0 }, group: new T.Group(), hull: { at: [0, 0, 0], r: [1, 1, 1], turn: 0, k: 0 } });
    this.group.add(this.smoke(), this.chunks(), this.tails());
    for (const m of this.group.children) m.frustumCulled = false;
    this.group.visible = false;
  }

  /** Rauch: ein Teil steigt auf und quillt oben auseinander, der andere stürzt am Schlot herab und rollt als dunkle Walze über den Boden */
  smoke() {
    const next = random(41), count = 520 + 3600,   // die hinteren sind nur auf „Tiefsee“ zu sehen
      position = [], seed = [], low = [], extra = [];
    for (let i = 0; i < count; i++) {
      const v = this.vents[next() < 0.68 ? 0 : 1 + Math.floor(next() * (this.vents.length - 1))], roll = next() < (i < 520 ? 0.55 : 0.36) ? 1 : 0, dir = Math.PI / 2 + (0.62 + next() * 2.5) * (next() < 0.5 ? -1 : 1);   // nach vorn bleibt der Blick auf die Lava frei
      position.push(v.top.x, v.top.y, v.top.z); seed.push(next(), next(), dir, v.wide * (roll ? 1 : -1)); extra.push(i < 520 ? 0 : 1);
      low.push(...[1.4, 3.0, 4.8].map((r) => (this.height(v.top.x + Math.cos(dir) * r * v.wide, v.top.z + Math.sin(dir) * r * v.wide) - v.top.y) / v.wide));
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(position, 3)).setAttribute('aSeed', new T.Float32BufferAttribute(seed, 4)).setAttribute('aLow', new T.Float32BufferAttribute(low, 3)).setAttribute('aExtra', new T.Float32BufferAttribute(extra, 1));
    const mesh = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uNow: this.now, uScale: this.scale = { value: 800 }, uRich: uniforms.uRich, tSand: uniforms.tSand, uWater: this.water = { value: new T.Vector3(1, 1, 1) } },
      vertexShader: /* glsl */`
        attribute vec4 aSeed; attribute vec3 aLow; attribute float aExtra; uniform float uScale, uRich; varying vec4 vLook; varying float vNear, vSpin; ${PULSE}
        void main() {
          float roll = step(0.0, aSeed.w), s = abs(aSeed.w), life = mix(7.0 + 3.0 * aSeed.y, 9.0 + 4.0 * aSeed.y, roll), age = mod(uNow + aSeed.x * life, life), born = uNow - age, part = age / life;
          float from = ${START.toFixed(1)} + roll * 1.6, on = smoothstep(from - 0.4, from + 2.5 * aSeed.y, born) * step(born, ${END.toFixed(1)}), force = smoothstep(from, from + 3.0, born) * smoothstep(${(END + 0.5).toFixed(1)}, ${(END - 5).toFixed(1)}, born) * 0.45 + 0.55;
          vec2 dir = vec2(cos(aSeed.z), sin(aSeed.z)); vec3 p = position; float width, lit;
          if (roll > 0.5) {   // herab und nach außen, dabei wälzt sie sich über sich selbst
            float out_ = (0.25 + 4.6 * (1.0 - exp(-age * 0.30 * force))) * (0.62 + 0.38 * aSeed.y), ground = out_ < 1.4 ? aLow.x * smoothstep(0.0, 1.4, out_) : out_ < 3.0 ? mix(aLow.x, aLow.y, (out_ - 1.4) / 1.6) : mix(aLow.y, aLow.z, min(1.0, (out_ - 3.0) / 1.8));
            float tumble = age * 1.5 - out_ * 1.1 + aSeed.x * 6.283, thick = 0.30 + 0.22 * out_;
            p.xz += dir * (out_ + 0.22 * thick * cos(tumble)) * s; p.y += (ground + thick * (0.55 + 0.45 * sin(tumble)) * (0.6 + 0.7 * aSeed.y)) * s;
            width = (0.34 + 0.23 * out_) * s; lit = 0.55 * exp(-out_ * 2.6) * throb(born); vSpin = 0.55;
          } else {
            float rise = (4.6 + 1.6 * aSeed.y) * force * (1.0 - exp(-age * 0.62)), bloom = smoothstep(1.4, 4.4, rise), wide = (0.10 + 0.15 * rise + 1.25 * bloom * (1.0 - exp(-age * 0.45))) * sqrt(aSeed.y + 0.08), a = aSeed.z + age * 0.40 * (aSeed.x > 0.5 ? 1.0 : -1.0);
            p += vec3(cos(a) * wide - 0.12 * age * bloom, rise + 0.12 * sin(age * 1.6 + aSeed.x * 40.0), sin(a) * wide) * s;
            width = (0.26 + 0.17 * age + 0.80 * bloom) * s; lit = exp(-rise * 1.5) * throb(born); vSpin = 0.16;
          }
          if (uRich > 0.5) {   // viele kleine Ballen statt weniger großer, dazu Wirbel, die durch die Wolke wandern
            float h = p.y - position.y, wild = fract(aSeed.x * 53.7 + aSeed.y * 17.3); width *= 0.42 + 0.72 * wild * wild; if (roll < 0.5) lit = 0.62 * exp(-h / s * 2.1) * (0.35 + 0.65 * throb(uNow)); vec3 k = p / s * 1.7 + vec3(0.0, -uNow * 0.5, aSeed.x * 0.6);
            p += (vec3(sin(k.y * 2.3 + k.z), sin(k.x * 1.9 + k.z * 1.3), cos(k.y * 2.1 + k.x)) * 0.16 + vec3(sin(k.y * 6.1 + k.x * 3.0), sin(k.z * 5.3 + 1.0), cos(k.x * 5.7 + k.y * 2.0)) * 0.06) * s * smoothstep(0.1, 1.2, age);
          }
          vec4 mv = modelViewMatrix * vec4(p, 1.0); if (aExtra > uRich) on = 0.0;
          vLook = vec4(on * smoothstep(0.0, 0.08, part) * pow(1.0 - part, 1.2), lit, aSeed.x, fract(aSeed.y * 7.7)); vNear = smoothstep(1.0, 3.0, -mv.z);
          gl_PointSize = on > 0.0 ? width * 2.0 * length(modelMatrix[0].xyz) * uScale / -mv.z : 0.0; gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */`
        varying vec4 vLook; varying float vNear, vSpin; uniform sampler2D tSand; uniform vec3 uWater; uniform float uNow, uRich;
        void main() {
          vec2 p = gl_PointCoord * 2.0 - 1.0; float d = length(p); if (d > 1.0) discard;
          float turn = vLook.z * 40.0 + uNow * vSpin * (vLook.w > 0.5 ? 1.0 : -1.0); vec2 q = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * p;
          vec4 big = texture2D(tSand, q * 0.12 + vLook.z * 5.0), mid = texture2D(tSand, q * 0.31 - vLook.z * 3.0), fine = texture2D(tSand, q * 0.83 + vLook.w);
          float n = big.a * 0.52 + mid.a * 0.32 + fine.a * 0.16, ball = sqrt(max(0.0, 1.0 - d * d)), body = smoothstep(0.20, 0.66, ball * 0.92 + (n - 0.5) * 1.35);
          // Jeder Ballen ist eine Kugel mit Knollen: oben trifft ihn das Licht aus dem Wasser, unten glüht die Lava durch, die Falten sind dunkel
          vec3 bulge = normalize(vec3(p.x, -p.y, ball + 0.25) + vec3(mid.xy - 0.5, 0.0) * 1.1); float up = bulge.y * 0.5 + 0.5, fold = smoothstep(0.30, 0.62, n);
          if (uRich > 0.5) {   // fransiger Rand, tiefe Falten, und das Licht bleibt oben, auch wenn sich der Ballen dreht
            vec4 tiny = texture2D(tSand, q * 2.1 + vLook.z * 7.0); n = big.a * 0.40 + mid.a * 0.30 + fine.a * 0.19 + tiny.a * 0.11; body = smoothstep(0.26, 0.86, ball * 0.88 + (n - 0.5) * 3.6) * smoothstep(1.0, 0.12, d);
            vec2 back = transpose(mat2(cos(turn), sin(turn), -sin(turn), cos(turn))) * (mid.xy - 0.5 + (fine.xy - 0.5) * 0.8 + (tiny.xy - 0.5) * 0.5); bulge = normalize(vec3(p.x, -p.y, ball + 0.22) + vec3(back.x, -back.y, 0.0) * 1.7); up = mix(0.52, bulge.y * 0.5 + 0.5, 0.55); fold = smoothstep(0.32, 0.60, n);
          }
          vec3 c = mix(vec3(0.006, 0.008, 0.010), vec3(0.150, 0.172, 0.170), up * up * fold) * (0.75 + 0.5 * vLook.w);
          c = mix(c, vec3(0.004, 0.040, 0.050) * uWater, 0.20) + vec3(2.0, 0.40, 0.05) * vLook.y * (1.0 - 0.85 * up) * smoothstep(0.36, 0.72, n);
          gl_FragColor = vec4(c, body * vLook.x * vNear * mix(0.66, 0.62, uRich));
        }` }));
    mesh.renderOrder = 4;
    return mesh;
  }

  /** Brocken und frische Lavakissen am Fuß. fate: [Flugzeit, Beginn, Größe, 1 = Kissen] */
  chunks() {
    const g = new T.InstancedBufferGeometry().copy(new T.IcosahedronGeometry(1, 2)); g.instanceCount = STONES + LOBES * this.vents.length;
    this.stones = { from: new Float32Array(g.instanceCount * 3), speed: new Float32Array(g.instanceCount * 3), fate: new Float32Array(g.instanceCount * 4) };
    g.setAttribute('aFrom', new T.InstancedBufferAttribute(this.stones.from, 3)); g.setAttribute('aSpeed', new T.InstancedBufferAttribute(this.stones.speed, 3)); g.setAttribute('aFate', new T.InstancedBufferAttribute(this.stones.fate, 4));
    g.userData.better = () => { const b = new T.InstancedBufferGeometry().copy(basalt()); b.instanceCount = g.instanceCount; for (const k of ['aFrom', 'aSpeed', 'aFate']) b.setAttribute(k, g.attributes[k]); return b; };
    return this.rubble = new T.Mesh(g, seaMaterial(new T.MeshStandardMaterial({ color: '#2a2627', roughness: 0.95 }), { relief: true, uniforms: { uNow: this.now },
      vertexHead: `attribute vec3 aFrom, aSpeed; attribute vec4 aFate; varying float vHeat; varying vec3 vRock; ${PULSE}`, vertex: /* glsl */`
      { float age = uNow - aFate.y, lobe = aFate.w, fly = clamp(age, 0.0, aFate.x), spin = fly * (3.0 + 7.0 * fract(aFate.y * 3.7)) + aFate.y, c = cos(spin), s = sin(spin), gone = smoothstep(${REST.toFixed(1)}, ${(REST + GONE).toFixed(1)}, uNow);
        vRock = position * 1.7 + aFate.y; float lump = 1.0 + 0.16 * sin(position.x * 4.1 + aFate.y * 9.0) * sin(position.y * 3.3 + 1.0) + 0.13 * sin(position.z * 5.2 + aFate.y * 5.0) + 0.06 * sin(position.x * 11.0 + position.y * 9.0);
        mat3 turn = lobe > 0.5 ? mat3(1.0) : mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0) * mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c);
        transformed = turn * (transformed * lump) * aFate.z * step(0.0, age); if (lobe > 0.5) transformed *= vec3(1.0, 0.62, 1.0) * (0.15 + 0.85 * (1.0 - exp(-age * 0.45))); objectNormal = turn * objectNormal;
        transformed += aFrom + aSpeed * fly - vec3(0.0, ${(G / 2).toFixed(3)} * fly * fly + gone * aFate.z * 2.4, 0.0);
        vHeat = exp(-max(age, 0.0) * (lobe > 0.5 ? 0.12 : 0.20 + 0.16 * fract(aFate.y * 5.1))); }`,
      fragmentHead: 'varying float vHeat; varying vec3 vRock; uniform float uNow;', fragment: /* glsl */`
      { vec3 far = abs(nw); float crack = (texture2D(tRock, vRock.zy * 0.33).b * far.x + texture2D(tRock, vRock.xz * 0.33).b * far.y + texture2D(tRock, vRock.xy * 0.33).b * far.z) / (far.x + far.y + far.z);
        rockRelief(vRock * 0.4, nw, 1.1); diffuseColor.rgb *= 0.45 + 0.9 * crack;
        float hot = smoothstep(0.78 - vHeat * 0.95, 1.05 - vHeat * 0.75, (1.0 - crack) + 0.25), after = 0.45 * smoothstep(0.36, 0.14, crack) * exp(-max(0.0, uNow - ${END.toFixed(1)}) * 0.022);   // außen schwarz, in den Rissen glüht er länger
        totalEmissiveRadiance += mix(vec3(0.9, 0.06, 0.01), vec3(3.2, 1.0, 0.16), vHeat) * hot * smoothstep(0.02, 0.30, vHeat) + vec3(1.3, 0.20, 0.02) * after;
        #ifdef RICH   // im Wasser wird die Haut sofort schwarz, es glüht nur aus Rissen und frischen Bruchstellen, zum Rand der Kugel hin dunkler
          { vec3 k_ = normalize(abs(nw) + 0.001); float vein_ = texture2D(tRock, vRock.zy * 0.9).a * k_.x + texture2D(tRock, vRock.xz * 0.9).a * k_.y + texture2D(tRock, vRock.xy * 0.9).a * k_.z, seam_ = smoothstep(0.018 + 0.030 * vHeat, 0.004, abs(vein_ - 0.50)), patch_ = smoothstep(1.02 - vHeat * 0.42, 1.22 - vHeat * 0.42, (1.0 - crack) + 0.25);
            float t_ = clamp(max(seam_, patch_ * 0.8) * (0.25 + 0.85 * vHeat), 0.0, 1.0), face_ = pow(max(dot(normalize(vWorldNormal), normalize(cameraPosition - vWorld)), 0.0), 0.7);
            totalEmissiveRadiance = vec3(0.9, 0.05, 0.002) * after + (vec3(0.22, 0.006, 0.0) * smoothstep(0.03, 0.25, t_) + vec3(1.5, 0.13, 0.006) * smoothstep(0.22, 0.62, t_) + vec3(2.4, 1.05, 0.14) * smoothstep(0.62, 1.0, t_)) * (0.35 + 0.65 * face_) * smoothstep(0.02, 0.20, vHeat); }
        #endif
      }` }));
  }

  /** Spuren der größeren Brocken: Blasen und feine Asche, vorn noch glühend. Sie fliegen dieselbe Bahn, nur etwas später */
  tails() {
    const count = TAILS * KNOTS, g = new T.BufferGeometry(); this.trail = { position: new Float32Array(count * 3), aSpeed: new Float32Array(count * 3), aFate: new Float32Array(count * 4) };
    for (const [name, data] of Object.entries(this.trail)) g.setAttribute(name, new T.BufferAttribute(data, name === 'aFate' ? 4 : 3));
    const mesh = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uNow: this.now, uScale: this.scale }, vertexShader: /* glsl */`
      attribute vec3 aSpeed; attribute vec4 aFate; uniform float uNow, uScale; varying vec3 vTone; varying float vAlpha;
      void main() {
        float age = uNow - aFate.y, k = aFate.w, back = k * 0.95, fly = age - back, here = clamp(fly, 0.0, aFate.x), still = max(0.0, age - here); vec3 p = position + aSpeed * here - vec3(0.0, ${(G / 2).toFixed(3)} * here * here, 0.0);
        p += vec3(sin(k * 40.0 + aFate.y * 9.0), 0.6, cos(k * 33.0 + aFate.y * 7.0)) * 0.10 * still;   // die Spur treibt auseinander
        float on = step(0.0, fly) * smoothstep(aFate.x + 1.2, aFate.x, fly); vAlpha = on * pow(1.0 - k, 1.4) * 0.50 * smoothstep(0.0, 0.2, fly);
        vTone = mix(vec3(1.9, 0.55, 0.10) * exp(-age * 0.7), vec3(0.16, 0.24, 0.26), smoothstep(0.0, 0.22, k));
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = on * aFate.z * (1.3 + 3.4 * k + 1.2 * still) * 2.0 * length(modelMatrix[0].xyz) * uScale / -mv.z; gl_Position = projectionMatrix * mv; }`, fragmentShader: /* glsl */`
      varying vec3 vTone; varying float vAlpha; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; gl_FragColor = vec4(vTone, vAlpha * pow(1.0 - d, 1.3)); }` }));
    mesh.renderOrder = 5; return mesh;
  }

  /** Lädt alle Brocken neu. Sie landen nur dort, wo gerade nichts steht */
  load() {
    const { from, speed, fate } = this.stones, { trail, height, vents } = this, solids = this.environment.solids.filter((o) => o.on !== false && (o.k !== 0 || o.on)), next = Math.random;
    const free = (x, z, r) => solids.every((o) => { const c = Math.cos(o.turn ?? 0), s = Math.sin(o.turn ?? 0), dx = x - o.at[0], dz = z - o.at[2]; return Math.hypot((dx * c - dz * s) / (o.r[0] + r), (dx * s + dz * c) / (o.r[2] + r)) > 1; }) && Math.max(Math.abs(x), Math.abs(z)) > 5.2;
    for (let i = 0; i < STONES; i++) {
      const v = i % 10 < 7 ? vents[0] : vents[1 + i % (vents.length - 1)], big = i < TAILS ? 0.075 + 0.065 * next() : 0.028 + 0.045 * next() ** 2; let t = 0, dx = 0, dz = 0, up = 0;
      for (let k = 0; k < 24; k++) {
        const a = next() < 0.6 ? Math.PI / 2 + (next() - 0.5) * 2.8 : next() * 6.283, out = (0.55 + next() ** 1.3 * 1.25) * v.wide; dx = Math.cos(a) * out; dz = Math.sin(a) * out; up = (1.1 + next() * 1.9) * Math.sqrt(v.wide); t = 0;
        do t += 0.02; while (v.top.y + up * t - G * t * t / 2 > height(v.top.x + dx * t, v.top.z + dz * t) + big * 0.4 && t < 7);
        if (free(v.top.x + dx * t, v.top.z + dz * t, big + 0.12)) break;
        if (k === 23) t = up = dx = dz = 0;   // kein freier Platz: Er bleibt im Schlot
      }
      from.set([v.top.x, v.top.y - 0.15, v.top.z], i * 3); speed.set([dx, up, dz], i * 3); fate.set([t, START + 0.6 + next() ** 0.8 * (END - START - 1), t ? big * (0.6 + 0.4 * v.wide) : 0, 0], i * 4);
      if (i < TAILS) for (let k = 0; k < KNOTS; k++) { const n = i * KNOTS + k; trail.position.set([v.top.x, v.top.y, v.top.z], n * 3); trail.aSpeed.set([dx, up, dz], n * 3); trail.aFate.set([t, fate[i * 4 + 1], t ? big * (0.6 + 0.4 * v.wide) : 0, (k + 0.5) / KNOTS], n * 4); }
    }
    vents.forEach((v, q) => { for (let k = 0; k < LOBES; k++) { const i = STONES + q * LOBES + k, a = k * 2.39996 + q, r = (0.92 + 0.20 * next()) * v.s, x = v.at[0] + Math.cos(a) * r, z = v.at[1] + Math.sin(a) * r, size = (0.17 + 0.13 * next()) * v.s; from.set([x, height(x, z) + size * 0.10, z], i * 3); speed.set([0, 0, 0], i * 3); fate.set([0, START + 7 + next() * 9, size, 1], i * 4); } });
    for (const mesh of [this.rubble, this.group.children[2]]) for (const a of Object.values(mesh.geometry.attributes)) if (a.array.length !== mesh.geometry.attributes.position.array.length || mesh !== this.rubble) a.needsUpdate = true;
  }

  /** seconds: Zeit seit Beginn, null = der Moment ist vorbei, dann glüht es nur noch nach. off: „Weniger Bewegung“ */
  update(seconds, dt, scale, point, water, off = false) {
    const ember = uniforms.uEmber.value, quake = uniforms.uQuake.value;
    if (seconds !== null) { if (this.clock === null || seconds < this.clock) this.load(); this.clock = seconds; } else if (this.clock !== null) this.clock += dt;
    if (off || this.clock > REST + GONE) this.clock = null;
    const on = this.clock !== null, t = this.clock ?? 0; this.group.visible = on; this.now.value = on ? t : -1;
    this.vents.forEach((v, i) => { v.uniforms.uNow.value = on ? Math.max(0, t - i * 1.1) : -1; });
    ember.w = quake.z = this.haze.strength = 0; this.hull.k = 0;
    if (!on) return;
    this.scale.value = point; this.water.value.fromArray(water);
    const { heart } = this, rumble = smooth(t, 0.2, START) * smooth(t, END + 5, END - 1), power = this.power = smooth(t, START - 0.5, START + 3) * smooth(t, END + 4, END - 2), breath = 0.86 + 0.09 * Math.sin(t * 2.1) + 0.05 * Math.sin(t * 5.3);   // atmet nur, nichts blitzt
    ember.set(heart.top.x * scale, (heart.top.y - 0.5) * scale, heart.top.z * scale, (power * breath + 0.22 * smooth(t, END, END + 4) * Math.exp(-(t - END) * 0.03) * (1 - smooth(t, REST - 30, REST))) * 3.2);
    quake.set(heart.at[0] * scale, heart.at[1] * scale, rumble, t);
    this.haze.at.copy(heart.top); this.haze.strength = Math.max(power, 0.35 * rumble);
    // Alle Tiere machen einen großen Bogen um den Schlot, solange er spuckt
    const flee = smooth(t, 1, START + 1) * smooth(t, END + 6, END); Object.assign(this.hull, { at: [heart.top.x, heart.top.y - 0.6, heart.top.z], r: [3.4, 4.0, 3.4], k: flee });
  }
}
