// Eine Einstellung im Sturmfilm: der Blick von innen durch ein Bullauge, siehe storm.js. Alles hängt an der Kamera, denn wer hinausschaut, steht fest im Boot.
// Die Wand schwankt also nicht, sondern draußen kippt das Meer. Wie schief sie liegt, zeigt der Neigungsmesser daneben, und die Lampe pendelt.
import * as T from '../vendor/three.js';
import { box, brass, can, dark, flat, ring, steel, V } from './forms.js';
import { part, weld } from './models.js';
import { tube } from './nature.js';
import { GEAR, rich, seaMaterial } from './shaders.js';

const HOLE = 0.262, AWAY = -0.92;   // Halbmesser des Glases, Abstand der Wand
const paint = '#a9a68f', green = '#5c6f5f';

/** Das Glas: Tropfen und Rinnsale, und wenn eine Welle davor steht, Wasser mit seiner Kante */
const GLASS = (heaven, waves) => /* glsl */`
  varying vec2 vAt; uniform vec4 uLevel; uniform float uSoak, uNow; ${waves} ${heaven}
  vec2 hash(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
  /** Tropfen: xy wohin die Oberfläche geneigt ist, z wie viel Tropfen */
  vec3 beads(vec2 p, float size, float many) { vec2 id = floor(p * size), h = hash(id), q = fract(p * size) - 0.25 - 0.5 * h; q.y *= 0.8; float r = (0.10 + 0.24 * h.x * h.y) * step(h.y, many), d = length(q); return r > 0.0 ? vec3(q / max(r, 1e-3), smoothstep(r, r * 0.72, d)) : vec3(0.0); }
  vec3 trickle(vec2 p) {   // Rinnsale: laufen ruckweise nach unten und ziehen eine dünne Spur
    float col = floor(p.x * 9.0); vec2 h = hash(vec2(col, 7.0)); float way = uNow * (0.10 + 0.22 * h.x) + 0.05 * sin(uNow * (1.0 + h.y) * 2.1 + h.x * 9.0) + h.y * 5.0, y = p.y + way, wob = 0.16 * sin(p.y * 9.0 + h.x * 20.0) + 0.09 * sin(p.y * 23.0);
    float x = fract(p.x * 9.0) - 0.5 - wob * 0.6 - (h.x - 0.5) * 0.3, cell = fract(y * 0.8), head = length(vec2(x, (cell - 0.12) * 7.0)); float on = step(0.45, hash(vec2(col, floor(y * 0.8))).x);
    float drop = smoothstep(0.17, 0.10, head), trail = smoothstep(0.055, 0.02, abs(x)) * smoothstep(0.12, 0.2, cell) * smoothstep(0.85, 0.3, cell) * 0.6;
    return vec3(vec2(x * 6.0, (cell - 0.12) * 20.0) * drop + vec2(x * 14.0, 0.0) * trail * (1.0 - drop), max(drop, trail) * on);
  }
  /** Luftbläschen im Wasser: x Glanz am Rand, y Trübung */
  vec2 fizz(vec2 p, float size, float many) { p.x += 0.02 * sin(p.y * 7.0 + size); vec2 id = floor(p * size), h = hash(id + size), q = fract(p * size) - 0.5 - 0.5 * (h - 0.5); float r = 0.05 + 0.19 * h.x * h.x, d = length(q) / r, on = step(hash(id + 4.7).x, many); return on * vec2(exp(-pow((d - 0.78) / 0.16, 2.0)) * (0.35 + 0.65 * smoothstep(-0.4, 1.0, q.y / r)) + 1.2 * exp(-dot(q / r - vec2(-0.3, 0.4), q / r - vec2(-0.3, 0.4)) * 14.0), smoothstep(1.0, 0.85, d)); }
  void main() {
    vec2 p = vAt; float r = length(p); if (r > 1.0) discard;
    vec3 a = beads(p + 3.0, 9.0, 0.55), b = beads(p * 1.0 + 11.0, 21.0, 0.40), c = trickle(p * 0.9), d = trickle(p.yx * vec2(1.0, 0.0) + p * vec2(1.7, 1.6) - vec2(p.y, 0.0) + 4.0);
    vec3 bead = a.z > 0.05 ? a : b.z > 0.05 ? b : vec3(0.0); if (c.z > 0.1) bead = c; else if (d.z > 0.1) bead = d;
    // Ein Tropfen ist eine kleine Linse: Er zeigt den Himmel auf dem Kopf
    float dome = 1.0 - min(1.0, dot(bead.xy, bead.xy)); vec3 to = normalize(vec3(sin(uGlowAt.x) + bead.x * 0.7, 0.10 - bead.y * 0.55, -cos(uGlowAt.x)));
    vec3 lens = heaven(vec3(to.x, abs(to.y) + 0.02, to.z), 0.4) * mix(0.55, 1.7, smoothstep(0.5, -0.8, bead.y)) + vec3(0.9, 0.56, 0.24) * uLevel.w * 0.10 * smoothstep(0.75, 0.95, dot(normalize(vec3(bead.xy, 0.8)), normalize(vec3(-0.45, 0.6, 0.66))));
    vec4 look = vec4(lens, bead.z * (0.35 + 0.5 * (1.0 - dome)) * (0.55 + 0.45 * uSoak));
    // Wasser vor dem Glas
    float line = uLevel.x + uLevel.y * p.x + uLevel.z * p.x * p.x + 0.035 * sin(p.x * 6.0 + uNow * 2.6) + 0.02 * sin(p.x * 15.0 - uNow * 4.0), deep = line - p.y;
    float n = texture2D(tSand, p * 0.35 + vec2(uNow * 0.05, uNow * 0.12)).a, m = texture2D(tSand, p * 1.1 - vec2(uNow * 0.07, -uNow * 0.21)).a;
    vec3 sea = mix(vec3(0.0085, 0.052, 0.058), vec3(0.0015, 0.0105, 0.0145), smoothstep(0.0, 1.1, deep)) * (0.6 + 0.9 * n) * (1.0 + 5.0 * uBolt.x), foam = (vec3(0.085, 0.118, 0.135) + vec3(0.4, 0.52, 0.72) * uBolt.x) * (0.5 + m);
    float froth = smoothstep(0.55, 0.0, deep) * smoothstep(0.38, 0.62, m * 0.6 + n * 0.4 + 0.20 * smoothstep(0.25, 0.0, deep)) + smoothstep(0.05, 0.0, abs(deep)) * 0.8;
    // Luft, die der Wellenschlag mit hinunterreißt: Bläschen in Schwaden, dicht unter der Oberfläche viele, tiefer immer weniger
    vec2 turned_ = mat2(0.80, 0.60, -0.60, 0.80) * p; float swarm = smoothstep(0.34, 0.66, texture2D(tSand, turned_ * 0.21 + vec2(0.13, uNow * 0.05)).a * 0.6 + texture2D(tSand, turned_ * 0.53 + vec2(uNow * 0.03, uNow * 0.11)).a * 0.4) * mix(1.0, 0.25, smoothstep(0.1, 1.2, deep));
    vec2 air = fizz(p - vec2(0.0, uNow * 0.31), 13.0, 0.42 * swarm) + fizz(p - vec2(0.02 * uNow, uNow * 0.22), 29.0, 0.60 * swarm) + 0.8 * fizz(p + vec2(0.03 * uNow, -uNow * 0.15), 61.0, 0.75 * swarm); float bubble = 0.07 * swarm;
    look = mix(look, vec4(mix(sea, foam, clamp(froth + bubble, 0.0, 1.0)) + foam * air.x * 0.55 * (1.0 - 0.6 * froth) + foam * air.y * 0.05, 0.96), smoothstep(-0.012, 0.012, deep));
    // Die Lampe spiegelt sich schwach im Glas, zum Rand hin mehr
    vec2 q = p - vec2(-0.42 + uLevel.y * 0.3, 0.48); float shine = exp(-dot(q, q) * 26.0) * 0.16 + 0.030 * smoothstep(0.7, 1.0, r);
    look.rgb = look.rgb * look.a + vec3(1.0, 0.62, 0.28) * shine * uLevel.w; look.a = max(look.a, shine);
    gl_FragColor = vec4(look.rgb, look.a);
  }`;

export function porthole(shared, heaven, waves) {
  const group = new T.Group(), rim = [], wall = [], frame = [];
  // Die Wand mit dem Loch: innen zieht sich das Blech zum Glas hin
  const plate = new T.Shape(); plate.moveTo(-2.6, -1.5); plate.lineTo(2.6, -1.5); plate.lineTo(2.6, 1.5); plate.lineTo(-2.6, 1.5); plate.lineTo(-2.6, -1.5);
  plate.holes.push(new T.Path().absarc(0, 0, HOLE * 1.16, 0, Math.PI * 2, true));
  wall.push(part(new T.ExtrudeGeometry(plate, { depth: 0.02, bevelEnabled: false, curveSegments: 48 }), paint, { at: [0, 0, -0.02] }));
  const lathe = (points, sides = 72) => part(new T.LatheGeometry(points.map(([r, y]) => new T.Vector2(r, y)).reverse(), sides), brass, { turn: flat });
  rim.push(lathe([[HOLE * 0.965, -0.060], [HOLE * 0.975, -0.004], [HOLE * 1.0, 0.012], [HOLE * 1.05, 0.020], [HOLE * 1.10, 0.034], [HOLE * 1.18, 0.038], [HOLE * 1.28, 0.034], [HOLE * 1.335, 0.022], [HOLE * 1.35, 0.0]]));
  for (let i = 0; i < 10; i++) { const a = i * 0.6283 + 0.31, x = Math.cos(a) * HOLE * 1.215, y = Math.sin(a) * HOLE * 1.215; rim.push(can(0.0135, 0.0135, 0.016, '#9a7434', [x, y, 0.045], [Math.PI / 2, a * 1.7, 0], 6), can(0.007, 0.007, 0.012, '#d9b065', [x, y, 0.056], flat, 12)); }
  // Links die aufgeklappte Blende an ihrem Scharnier, darauf zwei Flügelmuttern
  const lid = V(-HOLE * 2.62, 0, 0.055);
  frame.push(can(HOLE * 1.12, HOLE * 1.18, 0.030, green, lid.toArray(), flat, 56), ring(HOLE * 1.02, 0.012, '#465548', [lid.x, 0, 0.075]), ring(HOLE * 0.42, 0.007, '#465548', [lid.x, 0, 0.073]), box(0.10, 0.05, 0.03, green, [-HOLE * 1.42, 0.055, 0.045]), box(0.10, 0.05, 0.03, green, [-HOLE * 1.42, -0.055, 0.045]), can(0.012, 0.012, 0.18, '#8a8f8c', [-HOLE * 1.43, 0, 0.066]));
  for (const s of [-1, 1]) { rim.push(can(0.02, 0.024, 0.03, brass, [lid.x + s * 0.0, s * HOLE * 0.98, 0.09], flat, 16)); for (const k of [-1, 1]) rim.push(box(0.045, 0.016, 0.010, brass, [lid.x + k * 0.032, s * HOLE * 0.98, 0.105], [0, k * -0.5, k * 0.25], 0.004)); }
  // Spanten mit Nieten, Rohre
  for (const x of [-1.08, 0.86]) { wall.push(box(0.075, 3, 0.075, '#8f8d79', [x, 0, 0.035], [0, 0, 0], 0.008), box(0.17, 3, 0.012, '#9a9782', [x, 0, 0.006], [0, 0, 0], 0.004)); for (let y = -13; y <= 13; y++) for (const s of [-1, 1]) wall.push(can(0.0085, 0.0105, 0.008, '#a19e88', [x + s * 0.062, y * 0.085, 0.016], flat, 10)); }
  wall.push(box(5.2, 0.014, 0.012, '#93917c', [0, 0.60, 0.004]), box(5.2, 0.014, 0.012, '#93917c', [0, -0.56, 0.004]));
  frame.push(tube([V(-2.4, 0.47, 0.06), V(-0.8, 0.465, 0.06), V(0.2, 0.47, 0.06), V(2.4, 0.468, 0.06)], 0.026, 0.026, '#6d3f2c', '#6d3f2c', 14, 30), tube([V(-2.4, 0.405, 0.05), V(0.44, 0.405, 0.05), V(0.60, 0.37, 0.05), V(0.62, 0.2, 0.05), V(0.62, -2, 0.05)], 0.014, 0.014, brass, brass, 12, 60));
  for (const x of [-0.95, -0.2, 0.5, 1.2]) frame.push(ring(0.031, 0.008, dark, [x, 0.468, 0.06], [0, Math.PI / 2, 0]), box(0.03, 0.05, 0.05, dark, [x, 0.468, 0.02]));
  // Der Neigungsmesser: eine Messingplatte mit Skala und Pendel
  const at = V(HOLE * 2.05, -0.03, 0.0);
  rim.push(can(0.098, 0.098, 0.022, brass, [at.x, at.y, 0.012], flat, 48), ring(0.094, 0.008, '#d2a552', [at.x, at.y, 0.026]));
  const card = rich.on ? [] : frame;   // auf dem Blatt der Skala platzt kein Lack ab
  card.push(can(0.086, 0.086, 0.004, '#d8cfb2', [at.x, at.y, 0.0245], flat, 48));
  for (let k = -9; k <= 9; k++) { const a = k * 10 * Math.PI / 180, long = k % 3 ? 0.008 : 0.016; card.push(box(0.0022, long, 0.002, '#1d1a14', [at.x + Math.sin(a) * (0.078 - long / 2), at.y - Math.cos(a) * (0.078 - long / 2), 0.0275], [0, 0, a], 0.0005)); }
  const metal = (color, roughness, metalness) => { const m = new T.MeshStandardMaterial({ vertexColors: true, color, roughness, metalness });
    m.onBeforeCompile = (s) => { s.uniforms.tSand = shared.tSand; s.vertexShader = `varying vec3 vSpot;\n${s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = position;')}`;
      s.fragmentShader = `varying vec3 vSpot; uniform sampler2D tSand;\n${s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float worn = texture2D(tSand, vSpot.xy * 0.9 + vSpot.z * 2.0).a * 0.6 + texture2D(tSand, vSpot.xy * 3.7).a * 0.4, run = texture2D(tSand, vSpot.xy * vec2(2.6, 0.22) + 0.3).a; diffuseColor.rgb *= 0.62 + 0.72 * worn; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.62, 0.42, 0.28), smoothstep(0.56, 0.74, run) * 0.55);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (worn - 0.5) * 0.35, 0.08, 1.0);')}`; };
    return m; };
  const add = (parts, material) => { const mesh = new T.Mesh(weld(T.mergeGeometries(parts)), material); group.add(mesh); return mesh; };
  const old = (roughness, metalness, scale, age) => seaMaterial(new T.MeshStandardMaterial({ vertexColors: true, roughness, metalness }), { relief: true, skin: GEAR(scale, age) });   // Lack auf Stahl, an dem seit Jahren das Schwitzwasser herunterläuft
  if (rich.on) { add(wall, old(0.55, 0.30, 2.6, 0.75)); add(rim, old(0.26, 0.95, 5.0, 0.32)); add(frame, old(0.42, 0.40, 4.0, 0.6)); add(card, metal('#cfc4a4', 0.85, 0)); }
  else { add(wall, metal('#ffffff', 0.62, 0.15)); add(rim, metal('#ffffff', 0.24, 0.92)); add(frame, metal('#ffffff', 0.42, 0.35)); }
  const needle = new T.Mesh(weld(T.mergeGeometries([box(0.0045, 0.074, 0.003, '#8f1f14', [0, -0.035, 0], [0, 0, 0], 0.001), can(0.009, 0.009, 0.008, brass, [0, 0, 0.001], flat, 16), can(0.0085, 0.0085, 0.004, '#8f1f14', [0, -0.060, 0], flat, 16)])), group.children[2].material);
  needle.position.set(at.x, at.y + 0.004, 0.032);
  const uniforms = { ...shared, uLevel: { value: new T.Vector4(0, 0, 0, 1) }, uSoak: { value: 1 }, uNow: { value: 0 } };
  const glass = new T.Mesh(new T.CircleGeometry(HOLE * 1.04, 64), new T.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, premultipliedAlpha: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, fragmentShader: GLASS(heaven, waves),
    vertexShader: `varying vec2 vAt; void main() { vAt = position.xy / ${(HOLE * 1.04).toFixed(4)}; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }` }));
  glass.position.z = -0.045; glass.renderOrder = 8;
  const lamp = new T.PointLight('#ffca92', 1, 0, 1.6), sky = new T.PointLight('#a9c6ff', 0, 1.2, 1.4);
  sky.position.set(0, 0.05, -0.16);
  group.add(needle, glass, lamp, sky);
  group.position.set(0, 0, AWAY);
  group.visible = false;
  return { group, update({ age, light, roll, pitch, level, blink }) {
    const l = level(0) / HOLE, a = level(-HOLE) / HOLE, b = level(HOLE) / HOLE, swing = Math.sin(age * 1.35) * 0.10;
    // Aus der Nähe reicht das Wasser schneller ans Glas, als es die große Welle allein täte
    uniforms.uLevel.value.set(l * 0.55 - 0.42, (b - a) * 0.3 + Math.tan(pitch) * 0.8, (a + b - 2 * l) * 0.25, blink); uniforms.uNow.value = age;
    needle.rotation.z = roll * 1.0 + swing * 0.15;
    lamp.position.set(-0.36 + Math.sin(roll) * 0.5 + swing, 0.62, 0.72); lamp.intensity = 1.5 * blink; sky.intensity = light * 0.3;
  } };
}
