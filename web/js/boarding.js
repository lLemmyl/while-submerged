// Der Umzug in die Meridian, Tag 9, ab der Luke: hinein, Deckel zu, Wasser raus, dunkler Gang, Hauptschalter, Licht.
// Räume und Licht kommen aus richpack/boarding_bake.py. Je Lampe gibt es ein eigenes Lichtbild, deshalb gehen sie einzeln an. Alles hängt nur an der
// Filmzeit, nichts am Bild davor: So stimmt jede Stelle auch beim Vorspulen. Maße in Metern, der Gang läuft nach +x, oben ist +y.
import * as T from '../vendor/three.js';
import { createDiver } from './diver.js';
import { Twin } from './daybreak.js';
import { rich, OWNSUIT, seaMaterial, uniforms } from './shaders.js';

const { clamp, lerp, smoothstep: smooth } = T.MathUtils, V = (x, y, z) => new T.Vector3(x, y, z);
const RIM = 3.126, HINGE = -0.445, KNOB = -0.075, FLOOR = 0, RADIUS = 0.74, NECK = 0.40, AXIS = 0.86, PIPE = 1.02, LAMPS = [1.74, 3.02, 4.30], BRIDGE = 4.875, SIZE = 2.35;   // Rand der Luke, Scharnier, Handrad unter dem Deckel, Schleuse, Gang, Lampen, wo die Brücke anfängt, Größe der Person
/** Wann was passiert, in Sekunden seit der Luke */
export const AT = { down: 0, rope: 3.0, shut: 5.6, wheel: 6.3, locked: 9.6, floor: 12.2, lever: 13.4, pump: 14.1, eyes: 17.6, dry: 21.4, door: 22.6, open: 24.6, through: 26.0, bunks: 31.0, galley: 34.6, study: 38.2, hall: 41.8, board: 44.6, power: 47.2, bridge: 53.6, dark: 60.6, end: 62.0 };
/** Wann was zu lesen ist und welche Bilder die ruhige Fassung zeigt, in Sekunden des ganzen Films. Die Worte stehen in main.js. 26.4: siehe LEG.end in crossing.js */
const IN = 26.4;
export const SAID = { leave: [0, 4.6], over: [9.4, 14.6], hatch: [19.6, 23.4], pump: [IN + AT.pump + 0.1, IN + AT.eyes - 0.4], hall: [IN + AT.through + 0.8, IN + AT.bunks - 0.4], bunks: [IN + AT.bunks + 0.3, IN + AT.galley - 0.3], study: [IN + AT.study + 0.3, IN + AT.hall - 0.2], power: [IN + AT.board - 1.2, IN + AT.power], home: [IN + AT.bridge + 0.8, IN + AT.dark - 0.4] };
export const STILLS = [2, 12.5, 20.8, IN + 1.4, IN + 7.6, IN + 16.4, IN + 19.4, IN + 28.6, IN + 32.6, IN + 36.4, IN + 40.2, IN + 45.8, IN + 51.6, IN + 58.6];
const ROOMS = [['bunks', AT.bunks, AT.galley], ['galley', AT.galley, AT.study], ['study', AT.study, AT.hall]];

/** Weich durch alle Punkte: keys = [[Zeit, Wert oder Liste], …] */
export const along = (keys, t) => {
  if (t <= keys[0][0]) return keys[0][1]; const last = keys.length - 1; if (t >= keys[last][0]) return keys[last][1];
  let i = 0; while (t > keys[i + 1][0]) i++;
  const at = (k) => keys[clamp(k, 0, last)], [a, p] = at(i), [b, q] = at(i + 1), h = b - a, s = (t - a) / h, one = (o, p, q, r) => {
    const m = i ? (q - o) / (b - at(i - 1)[0]) * h : 0, n = i + 1 < last ? (r - p) / (at(i + 2)[0] - a) * h : 0, flat = (d, m) => (d === 0 ? 0 : clamp(m, Math.min(0, 3 * d), Math.max(0, 3 * d)));   // nie über das Ziel hinaus
    const u = flat(q - p, m), v = flat(q - p, n); return ((2 * s - 3) * s * s + 1) * p + ((s - 2) * s + 1) * s * u + (3 - 2 * s) * s * s * q + (s - 1) * s * s * v; };
  const o = at(i - 1)[1], r = at(i + 2)[1]; return Array.isArray(p) ? p.map((_, k) => one(o[k], p[k], q[k], r[k])) : one(o, p, q, r);
};
export const wobble = (t, k) => Math.sin(t * 1.31 + k) * 0.5 + Math.sin(t * 2.17 + k * 2.3) * 0.3 + Math.sin(t * 3.73 + k * 4.1) * 0.2;
/** Aus Blender (z nach oben) ins Spiel (y nach oben) */
const TURN = new T.Matrix4().makeRotationX(-Math.PI / 2), BACK = TURN.clone().invert(), placed = (...steps) => { const m = new T.Matrix4(); for (const s of steps) m.multiply(s); return m.premultiply(TURN).multiply(BACK); };
const shift = (x, y, z) => new T.Matrix4().makeTranslation(x, y, z), aboutX = (a) => new T.Matrix4().makeRotationX(a), aboutZ = (a) => new T.Matrix4().makeRotationZ(a);
const BOARD = [shift(4.40, -0.79, 1.24), aboutZ(Math.PI)], LEVER = [aboutZ(-Math.PI / 2 - 0.98), shift(0, RADIUS, 0), shift(-0.04, -0.05, 0.74)], FLAP = [shift(0.89, 0.60, AXIS + 0.06)];

export { clamp, lerp, smooth, V, aboutX, aboutZ, placed, shift, FLAP, KNOB, LEVER, PIPE, RADIUS, SIZE, AXIS };

const HEAD = /* glsl */`varying vec3 vPlace; uniform float uLevel, uWet, uTime, uDay; uniform vec3 uMurk; uniform sampler2D tCaustic;
  float damp_(vec3 p) { return fract(sin(dot(floor(p), vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float soft_(vec3 p) { vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 e = vec2(1.0, 0.0);
    return mix(mix(mix(damp_(p), damp_(p + e.xyy), f.x), mix(damp_(p + e.yxy), damp_(p + e.xxy), f.x), f.y), mix(mix(damp_(p + e.yyx), damp_(p + e.xyx), f.x), mix(damp_(p + e.yxx), damp_(p + e.xxx), f.x), f.y), f.z); }`;
/** Eine Lampe ist kein Punkt: Was fast dranhält, wird nicht unendlich hell */
const NEARBY = T.ShaderChunk.lights_pars_begin.replace('max( pow( lightDistance, decayExponent ), 0.01 )', '( 0.42 + pow( lightDistance, decayExponent ) )');
/** Nasse Wände, Wasser zwischen Auge und Ding */
const SOAK = /* glsl */`{ float run_ = uWet * step(uLevel, vPlace.y), trail_ = soft_(vec3(vPlace.x * 38.0, vPlace.y * 2.2 + uTime * 0.55, vPlace.z * 38.0)), fine_ = soft_(vPlace * vec3(120.0, 30.0, 120.0) + vec3(0.0, uTime * 3.0, 0.0));
    float film_ = run_ * (0.55 + 0.45 * smoothstep(0.35, 0.75, trail_)); diffuseColor.rgb *= mix(vec3(1.0), vec3(0.60), film_ * (1.0 - 0.7 * metalnessFactor)); roughnessFactor = mix(roughnessFactor, 0.10 + 0.16 * fine_, 0.82 * film_);
    normal = normalize(normal + mat3(viewMatrix) * (vec3(dFdx(trail_), 0.0, dFdy(trail_)) * 0.35 * run_)); }`;
const FOG = /* glsl */`{ vec3 ray_ = vPlace - cameraPosition; float len_ = length(ray_), a_ = uLevel - cameraPosition.y, b_ = uLevel - vPlace.y, wet_ = a_ > 0.0 ? (b_ > 0.0 ? 1.0 : a_ / max(a_ - b_, 1e-4)) : (b_ > 0.0 ? b_ / max(b_ - a_, 1e-4) : 0.0);
    vec3 thin_ = exp(-vec3(1.05, 0.40, 0.34) * len_ * wet_); outgoingLight = outgoingLight * thin_ + uMurk * (1.0 - thin_); }`;

const WAVES = /* glsl */`uniform float uTime, uStir; uniform vec4 uHole;
  float ripple(vec2 p) { float t = uTime, h = 0.0; vec2 q = p * 9.0; for (int i = 0; i < 5; i++) { float a = float(i) * 2.4; h += sin(dot(q, vec2(cos(a), sin(a))) + t * (2.6 + float(i) * 0.7)) / (1.0 + float(i) * 0.6); q = q * 1.55 + vec2(1.7, -0.9); }
    return h * 0.0040 * (0.35 + uStir) + 0.006 * uStir * sin(length(p - uHole.xy) * 34.0 - t * 9.0) * exp(-length(p - uHole.xy) * 3.0); }`;

/** Bilder und Formen holen. Ohne sie gibt es den Film nicht, siehe Boarding.load */
const picture = async (url, srgb, renderer) => {
  const image = await createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), t = new T.Texture(image);
  return Object.assign(t, { flipY: false, colorSpace: srgb ? T.SRGBColorSpace : T.NoColorSpace, anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()), minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true, needsUpdate: true, onUpdate: () => image.close() });
};

export class Boarding {
  static SETS = ['lock', 'parts', 'corridor'];
  /** Die großen Bilder gibt es nur mit dem Bildpaket. Sonst nimmt der Film die kleinen, die im Spiel liegen (richpack/boarding_small.py) */
  static async load(renderer, base = rich.on ? '/rich/' : '/move/') {
    const answer = await fetch(`${base}move.json`), index = answer.ok ? await answer.json() : null; if (!index || !this.SETS.every((name) => index.skins[name])) return base === '/move/' ? null : this.load(renderer, '/move/');
    const film = new this(renderer, base, index); await Promise.all(this.SETS.map((name) => film.fetch(name))); film.dress(); return film;
  }

  constructor(renderer, base, index) {
    Object.assign(this, { renderer, base, index, sets: {}, skins: {}, crease: 1, scale: { value: 800 } });
    this.scene = new T.Scene(); this.scene.background = new T.Color(0, 0, 0); this.camera = new T.PerspectiveCamera(68, 1, 0.025, 40); this.camera.rotation.order = 'YXZ';
    this.shared = { uLevel: { value: 9 }, uTime: uniforms.uTime, uDay: { value: 1 }, uMurk: { value: new T.Vector3() }, tCaustic: uniforms.tCaustic, uTorch: { value: V(0, 0, 0) }, uWay: { value: V(0, -1, 0) }, uBeam: { value: 1 }, uStir: { value: 0 }, uHole: { value: new T.Vector4(0.2, 0.3, 0, 0) }, uLamp: { value: V(0, 0, 0) } };
    const torch = this.torch = new T.SpotLight('#ffe9cd', 10, 0, 0.86, 0.90, 2); torch.castShadow = true; torch.shadow.mapSize.set(2048, 2048); Object.assign(torch.shadow.camera, { near: 0.05, far: 9 }); torch.shadow.bias = -0.0006; torch.shadow.radius = 3; torch.map = this.lens();
    this.bounce = new T.PointLight('#d9b48c', 0, 0, 2); this.spark = new T.PointLight('#a9c8ff', 0, 0, 2); this.fill = new T.AmbientLight('#d8c8ac', 0); this.scene.add(torch, torch.target, this.bounce, this.spark, this.fill);
  }

  /** Das Bild der Lampe: heller Kern, weicher Hof, ein paar schwache Ringe vom Reflektor */
  lens() {
    const n = 256, data = new Uint8Array(n * n * 4);
    for (let i = 0; i < n * n; i++) { const x = (i % n + 0.5) / n * 2 - 1, y = (Math.floor(i / n) + 0.5) / n * 2 - 1, r = Math.hypot(x, y), a = Math.atan2(y, x), v = 0.50 * Math.exp(-((r / 0.27) ** 2)) + 0.26 * Math.exp(-((r / 0.52) ** 2)) + 0.13 * (1 - smooth(r, 0.40, 1.0)) + 0.012 * Math.sin(r * 58) * (1 - r) + 0.010 * Math.sin(a * 3 + r * 5) * (1 - r); data.set([v * 255, v * 250, v * 240, 255].map((q) => clamp(q, 0, 255)), i * 4); }
    return Object.assign(new T.DataTexture(data, n, n), { minFilter: T.LinearFilter, magFilter: T.LinearFilter, needsUpdate: true });
  }

  /** Ein Stück samt seinen Bildern. Zimmer kommen erst kurz vorher und gehen danach wieder */
  fetch(name) {
    return this.sets[name] ??= (async () => {
      const { base, renderer, index } = this, { peaks } = index.skins[name], own = Object.entries(index.sets).filter(([, s]) => s.skin === name), [map, normal, stuff, ...light] = await Promise.all([picture(`${base}move-${name}-a.webp`, true, renderer), ...['n', 's', ...peaks.map((_, i) => `l${i}`)].map((k) => picture(`${base}move-${name}-${k}.webp`, false, renderer))]);
      const power = { value: peaks.map(() => 0) }, wet = { value: 0 }, m = new T.MeshStandardMaterial({ map, normalMap: normal, normalMapType: T.ObjectSpaceNormalMap, roughnessMap: stuff, metalnessMap: stuff, aoMap: stuff, roughness: 1, metalness: 1, side: T.DoubleSide, alphaTest: 0.5, envMapIntensity: 0 });
      m.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, this.shared, { uWet: wet, ...(peaks.length && { uPower: power }) }, Object.fromEntries(light.map((t, i) => [`tLit${i}`, { value: t }]))); this.soak(shader);
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${peaks.length ? `uniform float uPower[${peaks.length}];` : ''} ${peaks.map((_, i) => `uniform sampler2D tLit${i};`).join(' ')}`)
          .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a = textureLod(map, vMapUv, 0.0).a;')   // in den kleinen Bildstufen verschwimmt der leere Rand herein, schmale Kanten bekämen Zacken
          .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${peaks.map((peak, i) => `{ float p_ = uPower[${i}]; if (p_ > 0.0) totalEmissiveRadiance += pow(texture2D(tLit${i}, vMapUv).rgb, vec3(2.4)) * ${peak.toFixed(4)} * p_ * ${name === 'lock' ? '(0.55 + 3.4 * texture2D(tCaustic, vPlace.xz * 0.55 + vPlace.y * vec2(0.13, 0.09) + uTime * 0.012).r)' : '(p_ > 1.0 ? vec3(0.94, 1.12, 1.35) : vec3(1.0, pow(p_, 0.30), pow(p_, 0.75)))'}; }`).join('\n')}`);
      };
      m.customProgramCacheKey = () => `boarding ${name === 'lock'} ${peaks}`;
      const group = new T.Group(); this.skins[name] = { material: m, power: power.value, wet, group, textures: [map, normal, stuff, ...light] };
      await Promise.all(own.map(async ([part, { n, i, low, size }]) => {
        const data = await (await fetch(`${base}move-${part}.bin`)).arrayBuffer(), up = (k) => Math.ceil(k / 4) * 4, p = new Uint16Array(data, 0, n * 3), g = new T.BufferGeometry(), spot = new Float32Array(n * 3);
        for (let k = 0; k < spot.length; k++) spot[k] = low[k % 3] + p[k] / 65535 * size[k % 3];
        g.setAttribute('position', new T.BufferAttribute(spot, 3)); g.setAttribute('uv', new T.BufferAttribute(new Uint16Array(data, up(n * 6), n * 2), 2, true)); g.setIndex(new T.BufferAttribute(new Uint32Array(data, up(n * 6) + up(n * 4), i), 1));
        const mesh = new T.Mesh(g, m); mesh.name = part; mesh.castShadow = mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; group.add(mesh); this[part === name ? `whole_${name}` : part] = mesh;
      }));
      this.seat(name, group); group.visible = false; this.scene.add(group); return group;
    })();
  }
  /** Vor jedem Bild mit Wasserspiegel: die Kammer einmal ohne ihn und einmal gespiegelt zeichnen. Im Spiegel hat man einen Kopf */
  before(w, h) {
    const { renderer: r, surface, camera: c, clear, twin, scene } = this; if (!surface.visible) return; const part = rich.on ? 1 : 2, size = (k, by) => Math.max(2, Math.round(k / by)), level = surface.position.y;
    if (clear.width !== size(w, part) || clear.height !== size(h, part)) clear.setSize(size(w, part), size(h, part));
    const back = r.getRenderTarget(), again = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false; surface.visible = false; r.setRenderTarget(clear); r.clear(); r.render(scene, c); r.setRenderTarget(back); r.shadowMap.needsUpdate = again;
    this.self.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const { head } = this.diver, was = head.visible; head.visible = true; twin.draw(r, scene, c, level, [surface], size(w, part * 1.5), size(h, part * 1.5), c.position.y < level); head.visible = was; surface.visible = true;
  }
  seat(name, group) { if (name === 'bridge') { group.position.set(BRIDGE, 0, 0); group.rotation.y = -Math.PI / 2; } }
  drop(name) { const s = this.skins[name]; if (!s) return; this.scene.remove(s.group); s.group.traverse((o) => o.geometry?.dispose()); s.textures.forEach((t) => t.dispose()); s.material.dispose(); delete this.skins[name]; delete this.sets[name]; }

  /** Was nicht gebacken ist, bekommt das Tageslicht aus der offenen Luke hier: von oben hell, von unten kaum */
  daylit(shader) { shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * uDay * vec3(0.20, 0.46, 0.47) * (0.18 + 0.82 * smoothstep(-0.7, 1.0, inverseTransformDirection(normal, viewMatrix).y)) * smoothstep(1.2, 3.1, vPlace.y);\n#include <opaque_fragment>'); }

  /** Wasser und Nässe für jedes Material hier drin */
  soak(shader) {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPlace;').replace('#include <project_vertex>', '#include <project_vertex>\nvPlace = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${/uniform float uTime\b/.test(shader.fragmentShader) ? HEAD.replace('uTime, ', '').replace(' uniform sampler2D tCaustic;', '') : HEAD}`)
      .replace('#include <lights_pars_begin>', NEARBY).replace('#include <lights_physical_fragment>', `${SOAK}\n#include <lights_physical_fragment>`).replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n#if defined( RE_IndirectDiffuse )\niblIrradiance = vec3(0.0);\n#endif').replace('#include <opaque_fragment>', `${FOG}\n#include <opaque_fragment>`);
  }

  /** Was nicht gebacken ist: du selbst, das Seil am Deckel, Glühbirnen, Wasser, Tropfen, Staub, Funken */
  dress() {
    const { shared, scene } = this, wet = this.damp = { value: 1 }, suit = (c) => { const m = seaMaterial(c, { caustics: '0.0', skin: OWNSUIT() }), before = m.onBeforeCompile; m.onBeforeCompile = (s) => { before(s); this.daylit(s); const { uTime: _, tCaustic: __, ...rest } = shared; Object.assign(s.uniforms, rest, { uWet: wet }); this.soak(s); s.fragmentShader = s.fragmentShader.replace('( 0.42 + pow( lightDistance', '( 0.95 + pow( lightDistance'); };   /* die eigene Lampe blendet auf dem eigenen Ärmel nicht */ const key = m.customProgramCacheKey; m.customProgramCacheKey = () => `${key()} boarding`; return m; };
    const diver = this.diver = createDiver({ whole: true, boots: true, mine: true, dress: suit }); diver.group.scale.setScalar(SIZE); diver.head.visible = false; diver.group.rotation.order = 'YXZ'; diver.group.traverse((o) => { o.castShadow = o.receiveShadow = true; }); scene.add(diver.group);
    const twine = new T.MeshStandardMaterial({ color: '#8d7550', roughness: 0.95 }); twine.onBeforeCompile = (s) => { Object.assign(s.uniforms, shared, { uWet: wet }); this.daylit(s); this.soak(s); }; twine.customProgramCacheKey = () => 'boarding rope'; const rope = this.rope = new T.Mesh(this.cord(), twine); rope.castShadow = rope.receiveShadow = true; rope.frustumCulled = false; scene.add(rope);
    const paint = new T.MeshStandardMaterial({ color: '#59645c', roughness: 0.6, side: T.DoubleSide }); paint.onBeforeCompile = twine.onBeforeCompile; paint.customProgramCacheKey = () => 'boarding hem'; this.hem = new T.Mesh(new T.LatheGeometry([[0.3308, 3.1093], [0.3388, 3.1172], [0.374, 3.1172]].map((p) => new T.Vector2(...p)), 144), paint); this.hem.visible = false; this.hem.receiveShadow = true; scene.add(this.hem);   // Unterlage für den Lukenrand, dort fehlen beim Backen schmale Dreiecke
    this.bulbs = LAMPS.map((x) => { const m = new T.Mesh(new T.SphereGeometry(0.030, 24, 16).scale(1, 1.35, 1), new T.MeshBasicMaterial({ color: 0 })); m.position.set(x, AXIS + PIPE - 0.125, -0.10); scene.add(m); return m; });
    this.twin = new Twin(); this.clear = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 2 }); this.self = { value: new T.Matrix4() };
    const surface = this.surface = new T.Mesh(new T.CircleGeometry(1, 160).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: { ...shared, tTwin: { value: this.twin.target.texture }, uTwin: this.twin.matrix, tClear: { value: this.clear.texture }, uSelf: this.self }, side: T.DoubleSide, transparent: true, depthWrite: false, vertexShader: 'varying vec3 vPlace; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vPlace = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: /* glsl */`varying vec3 vPlace; uniform vec3 uTorch, uWay, uMurk; uniform float uBeam, uDay; uniform sampler2D tTwin, tClear; uniform mat4 uTwin, uSelf; ${WAVES}
        // Bis zur runden Wand, zur Decke oder zum Boden
        float reach_(vec3 o, vec3 d) { float a = max(1e-4, dot(d.xz, d.xz)), b = dot(o.xz, d.xz), side = (-b + sqrt(max(0.0, b * b - a * (dot(o.xz, o.xz) - 0.5476)))) / a, end = d.y > 0.0 ? (2.24 - o.y) / d.y : d.y < 0.0 ? -o.y / d.y : 9.0; return max(0.0, min(side, end)); }
        vec3 seen_(sampler2D map, mat4 eye, vec3 at, vec3 flat_) { vec4 p = eye * vec4(at, 1.0), q = eye * vec4(flat_, 1.0); vec2 u = p.xy / max(p.w, 1e-3), v = q.xy / max(q.w, 1e-3), o = abs(u - 0.5); float out_ = p.w < 0.02 ? 1.0 : smoothstep(0.44, 0.52, max(o.x, o.y)); return textureLod(map, clamp(mix(u, v, out_), 0.002, 0.998), 0.0).rgb; }
        void main() {
          vec2 e = vec2(0.004, 0.0); float h = ripple(vPlace.xz); vec3 n = normalize(vec3(h - ripple(vPlace.xz + e.xy), e.x, h - ripple(vPlace.xz + e.yx))), look = vPlace - cameraPosition; float far = length(look); look /= far; bool below = look.y > 0.0; if (below) n = -n;
          float c = clamp(-dot(look, n), 0.0, 1.0), f; if (below) { float s2 = 1.77 * (1.0 - c * c); f = s2 > 1.0 ? 1.0 : 0.02 + 0.98 * pow(1.0 - sqrt(1.0 - s2), 5.0); } else f = 0.02 + 0.98 * pow(1.0 - c, 5.0);
          // Spiegelbild und Durchblick sind echte Bilder der Kammer. Jede Welle knickt den Strahl, und dort, wo er die Wand trifft, wird nachgesehen
          vec3 up = reflect(look, n), through = refract(look, n, below ? 1.33 : 0.752); if (below == (up.y > 0.0)) up.y = -up.y;
          vec3 mirror = seen_(tTwin, uTwin, vPlace + up * reach_(vPlace, up), vPlace), clear = dot(through, through) < 0.5 ? vec3(0.0) : seen_(tClear, uSelf, vPlace + through * reach_(vPlace, through), vPlace);
          if (below) { vec3 thin = exp(-vec3(1.05, 0.40, 0.34) * far); mirror = mirror * thin + uMurk * (1.0 - thin); }
          vec3 to = uTorch - vPlace; float d = length(to); to /= d; float cone = smoothstep(0.70, 0.97, dot(-to, uWay)), hit = max(0.0, dot(reflect(look, n), to)), shine = pow(hit, 1400.0) * 5.0 + pow(hit, 90.0) * 0.12, lit = min(1.2, uBeam * cone / (0.35 + d * d));
          vec3 color = mix(clear, mirror, f) + vec3(1.0, 0.94, 0.84) * shine * lit; color *= 1.0 - 0.45 * smoothstep(0.08, 0.015, far);
          gl_FragColor = vec4(color, 1.0);
        }` })); surface.frustumCulled = false; surface.renderOrder = 6; scene.add(surface);
    // Schwebteilchen im Wasser, später Staub in der Luft: hell nur, wo der Lichtkegel oder eine Lampe hinkommt
    let s = 7; const next = () => (s = (s * 16807) % 2147483647) / 2147483647, cloud = (n, make) => { const p = [], k = []; for (let i = 0; i < n; i++) { p.push(...make()); k.push(next(), next(), next()); } return new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(p, 3)).setAttribute('aDice', new T.Float32BufferAttribute(k, 3)); };
    const mote = (g, air) => { const m = new T.Points(g, new T.ShaderMaterial({ uniforms: { ...shared, uScale: this.scale }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, defines: air ? { AIR: 1 } : {},
      vertexShader: /* glsl */`attribute vec3 aDice; uniform vec3 uTorch, uWay, uLamp; uniform float uScale, uTime, uLevel, uBeam, uDay; varying float vLight; varying float vBlur;
        void main() { vec3 p = position + vec3(sin(uTime * 0.11 + aDice.x * 40.0), sin(uTime * 0.07 + aDice.y * 40.0) * 0.7, cos(uTime * 0.09 + aDice.z * 40.0)) * 0.10;
          vec3 to = p - uTorch; float d = length(to), cone = smoothstep(0.84, 0.96, dot(to / d, uWay)); vLight = uBeam * cone / (0.12 + d * d) * ${air ? '0.07' : '0.20'};
          #ifdef AIR
            vLight += (exp(-abs(p.x - 1.74) * 1.6) * uLamp.x + exp(-abs(p.x - 3.02) * 1.6) * uLamp.y + exp(-abs(p.x - 4.30) * 1.6) * uLamp.z) * 0.05;
          #else
            vLight += uDay * 0.10 * smoothstep(0.5, 3.0, p.y); if (p.y > uLevel - 0.02) vLight = 0.0;
          #endif
          vec4 mv = viewMatrix * vec4(p, 1.0); float size = (0.0012 + 0.0030 * aDice.y * aDice.y) * uScale / max(0.05, -mv.z); vBlur = smoothstep(4.0, 26.0, size); vLight *= smoothstep(0.06, 0.20, -mv.z) * min(1.0, size * size) / (1.0 + size * size * 0.02); gl_PointSize = clamp(size, 1.3, 46.0); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: 'varying float vLight, vBlur; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0 || vLight < 0.002) discard; float a = mix(1.0 - d * d, smoothstep(1.0, 0.75, d) * (0.6 + 0.4 * d), vBlur); gl_FragColor = vec4(vec3(1.0, 0.95, 0.86) * vLight * a, 1.0); }' })); m.frustumCulled = false; m.renderOrder = 7; scene.add(m); return m; };
    this.drift = mote(cloud(1400, () => { const a = next() * 6.283, y = next() * 4, r = (y > 2.2 ? NECK : RADIUS) * Math.sqrt(next()) * 0.97; return [Math.cos(a) * r, y, Math.sin(a) * r]; }), false);
    this.haze = mote(cloud(420, () => { const a = next() * 6.283, r = Math.sqrt(next()) * 0.95; return [0.98 + next() * 3.75, AXIS + Math.sin(a) * r, Math.cos(a) * r]; }), true);
    // Tropfen von Deckel, Rand und Rohren, sobald das Wasser fällt
    const drops = [], dice = []; for (let i = 0; i < 260; i++) { const a = next() * 6.283, high = next() < 0.6, r = high ? NECK * (0.75 + 0.24 * next()) : RADIUS * (0.55 + 0.43 * next()), y = high ? 2.24 + next() * 0.8 : 1.98; for (const k of [0, 1]) { drops.push(Math.cos(a) * r, y, Math.sin(a) * r); dice.push(i * 0.6180339 % 1, 0.5 + next() * 0 + (i * 0.37 % 1) * 1.8, k); } }
    this.rain = new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(drops, 3)).setAttribute('aDice', new T.Float32BufferAttribute(dice, 3)), new T.ShaderMaterial({ uniforms: { ...shared, uFall: this.fall = { value: 0 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: 'attribute vec3 aDice; uniform float uTime, uLevel, uFall, uBeam; uniform vec3 uTorch, uWay; varying float vLight; void main() { float age = fract(uTime / aDice.y + aDice.x) * aDice.y, y = position.y - 4.9 * age * age; float v = 9.8 * age; y += aDice.z * (0.004 + v * 0.016); vec3 p = vec3(position.x, y, position.z), to = p - uTorch; float d = length(to); vLight = uBeam * smoothstep(0.80, 0.95, dot(to / d, uWay)) / (0.2 + d * d) * 0.30 * step(max(uLevel, 0.0), y) * step(aDice.x, uFall); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }',
      fragmentShader: 'varying float vLight; void main() { if (vLight < 0.002) discard; gl_FragColor = vec4(vec3(0.85, 0.95, 1.0) * vLight, 1.0); }' })); this.rain.frustumCulled = false; this.rain.renderOrder = 7; scene.add(this.rain);
    const n = 90, bits = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(n * 6), 3)).setAttribute('color', new T.BufferAttribute(new Float32Array(n * 6), 3)); this.dice = Array.from({ length: n }, () => [next(), next(), next(), next()]);
    this.sparks = new T.LineSegments(bits, new T.LineBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); this.sparks.frustumCulled = false; scene.add(this.sparks);
    this.day = new T.Mesh(new T.SphereGeometry(6, 24, 16), new T.ShaderMaterial({ side: T.BackSide, uniforms: shared, vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec3 vDir; uniform float uDay, uTime; uniform sampler2D tCaustic; void main() { vec3 d = normalize(vDir); float up = max(0.0, d.y); gl_FragColor = vec4(mix(vec3(0.010, 0.055, 0.065), vec3(0.16, 0.62, 0.66), pow(up, 2.2)) * (0.75 + 1.6 * texture2D(tCaustic, d.xz * 0.35 + uTime * 0.01).r * up) * uDay, 1.0); }' })); scene.add(this.day);
    this.probe();
  }

  /** Ein geschlagenes Seil, ein Meter lang nach unten, unten ein Knoten */
  cord() {
    const strand = (k) => { const g = new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({ length: 121 }, (_, i) => { const a = i * 0.62 + k * 2.094; return V(Math.cos(a) * 0.0042, -i / 120, Math.sin(a) * 0.0042); })), 240, 0.0046, 7); return g; };
    const g = [0, 1, 2].map(strand), all = g.reduce((n, q) => n + q.attributes.position.count, 0), p = new Float32Array(all * 3), n = new Float32Array(all * 3), index = []; let at = 0;
    for (const q of g) { p.set(q.attributes.position.array, at * 3); n.set(q.attributes.normal.array, at * 3); for (const i of q.index.array) index.push(i + at); at += q.attributes.position.count; q.dispose(); }
    this.straight = { p: p.slice(), n: n.slice() }; return new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(p, 3)).setAttribute('normal', new T.BufferAttribute(n, 3)).setIndex(index);
  }

  /** Das Seil durch diese Punkte legen, die Litzen laufen mit */
  lay(points) {
    const curve = new T.CatmullRomCurve3(points, false, 'centripetal'), n = 72, { p, n: q } = this.straight, { position: at, normal: way } = this.rope.geometry.attributes, spots = curve.getSpacedPoints(n), x = [], z = [], along_ = spots.map((s, i) => spots[Math.min(n, i + 1)].clone().sub(spots[Math.max(0, i - 1)]).normalize()); let side = V(1, 0, 0);
    for (let i = 0; i <= n; i++) { side = side.clone().addScaledVector(along_[i], -side.dot(along_[i])).normalize(); x.push(side); z.push(along_[i].clone().cross(side).negate()); }
    for (let i = 0; i < at.count; i++) {
      const k = clamp(-p[i * 3 + 1], 0, 1) * n, a = Math.min(n - 1, Math.floor(k)), f = k - a, b = a + 1, u = p[i * 3], w = p[i * 3 + 2], nu = q[i * 3], nv = q[i * 3 + 1], nw = q[i * 3 + 2], mix = (g, h) => g + (h - g) * f;
      const X = [mix(x[a].x, x[b].x), mix(x[a].y, x[b].y), mix(x[a].z, x[b].z)], Z = [mix(z[a].x, z[b].x), mix(z[a].y, z[b].y), mix(z[a].z, z[b].z)], T_ = along_[a], s = spots[a], e = spots[b];
      at.setXYZ(i, mix(s.x, e.x) + X[0] * u + Z[0] * w, mix(s.y, e.y) + X[1] * u + Z[1] * w, mix(s.z, e.z) + X[2] * u + Z[2] * w); way.setXYZ(i, X[0] * nu + Z[0] * nw - T_.x * nv, X[1] * nu + Z[1] * nw - T_.y * nv, X[2] * nu + Z[2] * nw - T_.z * nv);
    }
    at.needsUpdate = way.needsUpdate = true;
  }

  /** Was sich in Messing und nassem Stahl spiegelt: Schleuse und Gang einmal rundherum, mit ihrem eigenen Licht */
  probe() {
    if (!rich.on) return; const pm = new T.PMREMGenerator(this.renderer), target = new T.WebGLCubeRenderTarget(256, { type: T.HalfFloatType }), eye = new T.CubeCamera(0.05, 20, target), shown = this.scene.children.map((o) => [o, o.visible]);
    for (const [name, at] of [['lock', V(0, 1.4, 0)], ['corridor', V(2.9, 1.1, 0)]]) {
      const s = this.skins[name], old = [...s.power]; for (const [o] of shown) o.visible = o === s.group; s.power.fill(1); this.shared.uLevel.value = -9; eye.position.copy(at); eye.update(this.renderer, this.scene);
      s.material.envMap = pm.fromCubemap(target.texture).texture; s.material.needsUpdate = true; old.forEach((v, i) => { s.power[i] = v; });
    }
    this.parts_(); for (const [o, v] of shown) o.visible = v; target.dispose(); pm.dispose();
  }
  parts_() { const { parts, lock } = this.skins; if (parts && lock) { parts.material.envMap = lock.material.envMap; parts.material.needsUpdate = true; } }

  /** Kurz vorher holen, was gleich gebraucht wird, und loslassen, was vorbei ist */
  supply(t) {
    for (const [name, from, to] of [...ROOMS, ['bridge', AT.door, 1e3]]) if (t > from - 9 && t < to) this.fetch(name).catch(() => {}); else if (t > to + 0.5) this.drop(name);
  }

  /** Helligkeit einer Glühlampe, die gerade angeht: ein Flackern, kurz aus, dann wird der Faden warm */
  static warm(t) { return t <= 0 ? 0 : t < 0.07 ? 0.5 : t < 0.16 ? 0.06 : t < 0.24 ? 0.75 : t < 0.34 ? 0.18 : 0.35 + 0.65 * (1 - Math.exp(-(t - 0.34) * 3.2)) + 0.05 * Math.exp(-(t - 0.34) * 2) * Math.sin(t * 41); }

  update(time, age, aspect) {
    const t = age - (this.from ?? 0), { camera: c, shared: s, skins, diver: d } = this; this.supply(t);
    const room = ROOMS.find(([, a, b]) => t >= a && t < b)?.[0], inLock = t < AT.through + 2.2, hall = !room && t > AT.door - 0.5;
    // Der Deckel: am Seil heranziehen, die letzten Zentimeter fällt er von selbst zu
    const lidAngle = -along([[AT.rope + 0.5, 1.50], [AT.rope + 1.3, 1.18], [AT.shut - 0.45, 0.26], [AT.shut, 0]], t), knock = Math.exp(-Math.max(0, t - AT.shut) * 5) * Number(t > AT.shut), spun = 4.6 * along([[AT.wheel, 0], [AT.wheel + 0.95, 0.33], [AT.wheel + 1.25, 0.33], [AT.wheel + 2.1, 0.68], [AT.wheel + 2.4, 0.68], [AT.locked - 0.15, 1]], t), bolted = clamp(spun / 4.6, 0, 1);
    const cover = new T.Matrix4().makeTranslation(0, RIM + 0.004 * knock * Math.sin(t * 60), HINGE).multiply(aboutX(lidAngle)).multiply(shift(0, 0, -HINGE)), gone = 1 - smooth(-lidAngle, 0, 0.35) * 0.9 - 0.1 * smooth(-lidAngle, 0.3, 1.5);
    this.lid.matrix.copy(cover); this.bars.matrix.copy(cover).multiply(new T.Matrix4().makeScale(0.87 + 0.13 * bolted, 1, 0.87 + 0.13 * bolted)); this.spin.matrix.copy(cover).multiply(shift(0, KNOB, 0)).multiply(new T.Matrix4().makeRotationY(-spun));
    s.uDay.value = 1 - gone; this.day.visible = this.hem.visible = t < AT.shut + 0.1;
    // Das Wasser: erst voll, dann saugt die Pumpe es ab
    const level = along([[AT.pump, 3.3], [AT.pump + 0.7, 3.02], [AT.pump + 1.8, 2.25], [AT.eyes, 1.44], [AT.dry - 1.2, 0.30], [AT.dry, -0.12]], t), running = smooth(t, AT.pump, AT.pump + 0.5) * (1 - smooth(t, AT.dry, AT.dry + 0.8));
    s.uLevel.value = t < AT.pump ? 9 : level; s.uStir.value = 0.25 + 1.1 * running; this.surface.visible = t > AT.pump && level > -0.1 && inLock; this.surface.position.set(0, level, 0); const wide = level > 2.225 ? NECK : level > 2.02 ? lerp(RADIUS, NECK + 0.05, (level - 2.02) / 0.205) : RADIUS; this.surface.scale.set(wide, 1, wide);
    this.fall.value = 0.95 * smooth(t, AT.pump + 0.6, AT.pump + 2.5) * (1 - 0.86 * smooth(t, AT.dry, AT.dry + 5)); this.rain.visible = inLock && t > AT.pump; this.drift.visible = inLock && t < AT.dry; this.haze.visible = !room && t > AT.dry;
    // Der Hebel, das Schott, der Hauptschalter
    this.pull.matrix.copy(placed(...LEVER, aboutX(lerp(-0.5, 1.35, smooth(t, AT.lever + 0.25, AT.pump))))); const wheel = 3.6 * smooth(t, AT.door + 0.4, AT.door + 1.5), ajar = 1.95 * along([[AT.open - 0.75, 0], [AT.open - 0.35, 0.10], [AT.open + 0.5, 0.75], [AT.open + 1.2, 1]], t); this.flap.matrix.copy(placed(...FLAP, aboutZ(-ajar), shift(0, -0.60, 0)));
    const closed = smooth(t, AT.power - 0.42, AT.power), arc = t - AT.power + 0.05; this.knife.matrix.copy(placed(...BOARD, shift(0, -0.072, -0.19), aboutX(lerp(1.15, 0, closed * closed))));
    const lamp = LAMPS.map((_, i) => Boarding.warm(t - AT.power - [2.7, 1.55, 0.45][i])); s.uLamp.value.fromArray(lamp);
    this.bulbs.forEach((b, i) => { const p = lamp[i]; b.material.color.setRGB(9 * p + 0.012, 5.6 * p ** 1.3 + 0.010, 2.6 * p ** 1.8 + 0.007); b.visible = hall; });
    // Welche Stücke stehen gerade da?
    for (const [name, { group, power, wet, material }] of Object.entries(skins)) {
      group.visible = name === 'lock' ? !room && t < AT.bridge + 2 : name === 'parts' ? !room : name === 'corridor' ? hall : name === 'bridge' ? hall : name === room;
      if (name === 'lock') { power[0] = 1 - gone; wet.value = t > AT.pump ? 1 - 0.35 * smooth(t, AT.dry, AT.dry + 14) : 0; material.envMapIntensity = 0.7 * (1 - gone) + 0.05; } else if (name === 'corridor') { lamp.forEach((p, i) => { power[i] = p; }); material.envMapIntensity = 0.55 * (lamp[0] + lamp[1] + lamp[2]) / 3; } else if (name === 'bridge') { power[0] = Boarding.warm(t - AT.bridge + 0.9) * 1.0; }
    }
    if (skins.parts) { skins.parts.wet.value = skins.lock ? 0.8 * Number(t > AT.pump && t < AT.dry + 6) : 0; skins.parts.material.envMapIntensity = (skins.lock?.material.envMapIntensity ?? 0) * Number(t < AT.dry) + 0.4 * lamp[2]; }
    this.damp.value = t < AT.pump ? 0 : 1 - 0.6 * smooth(t, AT.dry, AT.end);
    this.film(t, time, aspect, room, running, knock, arc); this.act(t, time, { cover, spun, wheel, ajar, closed, room, level });
  }

  /** Dein Blick */
  film(t, time, aspect, room, running, knock, arc) {
    const { camera: c, shared: s, torch } = this; let eye, look;
    if (room) {   // durch das runde Schott hinein, der Lichtkegel tastet sich durchs Zimmer
      const [, a, b] = ROOMS.find(([n]) => n === room), k = (t - a) / (b - a), e = k * k * (3 - 2 * k); eye = [lerp(0.05, -0.03, e), lerp(1.14, 1.26, e), lerp(0.52, -0.42, 0.15 * k + 0.85 * e)]; const sweep = { bunks: [[0, [0.55, 0.75, -1.5]], [0.45, [0.50, 1.05, -1.9]], [1, [-0.60, 0.72, -1.8]]], galley: [[0, [-0.5, 0.85, -1.6]], [0.5, [0.05, 1.10, -2.0]], [1, [0.62, 0.95, -1.7]]], study: [[0, [0.5, 1.2, -1.9]], [0.5, [0.0, 0.75, -1.8]], [1, [-0.35, 0.70, -1.7]]] }[room]; look = along(sweep, k);
    } else {
      eye = along([[AT.down, [0, 3.42, 0.06]], [2.4, [0, 2.66, 0.06]], [AT.rope + 0.8, [0, 2.64, 0.05]], [AT.shut, [0, 2.66, 0.03]], [AT.wheel, [0, 2.70, 0.02]], [AT.locked, [0, 2.70, 0.02]], [AT.floor - 0.4, [0, 1.50, 0.08]], [AT.lever, [0.02, 1.47, 0.10]], [AT.eyes, [-0.10, 1.45, 0.02]], [AT.dry, [-0.12, 1.45, 0]], [AT.door + 0.3, [0.26, 1.36, 0]], [AT.open - 0.6, [0.27, 1.34, 0]], [AT.open + 1.2, [0.40, 1.26, 0]], [AT.through, [0.72, 1.10, 0.02]], [AT.through + 0.9, [1.16, 1.16, 0]], [AT.through + 2.2, [1.42, 1.40, 0]], [AT.bunks, [2.05, 1.42, 0.03]], [AT.hall, [2.70, 1.42, 0]], [AT.board, [3.98, 1.40, -0.12]], [AT.power, [4.02, 1.40, -0.10]], [AT.power + 1.2, [4.05, 1.41, -0.12]], [AT.power + 4.4, [4.02, 1.40, -0.06]], [AT.bridge - 0.6, [4.30, 1.20, 0]], [AT.bridge + 0.5, [4.80, 0.98, 0]], [AT.bridge + 1.8, [5.35, 1.18, 0]], [AT.bridge + 4.6, [5.92, 1.24, 0]], [AT.end, [6.05, 1.22, 0]]], t);
      look = along([[AT.down, [0, 2.6, -0.30]], [1.6, [0.02, 1.75, -0.28]], [2.5, [0.03, 2.9, -0.32]], [AT.rope + 0.2, [0, 3.45, -0.14]], [AT.shut, [0, 3.15, -0.05]], [AT.wheel, [0, 3.06, -0.06]], [AT.locked, [0.01, 3.06, -0.06]], [AT.locked + 0.9, [0.10, 2.0, -0.32]], [AT.floor - 0.3, [0.42, 1.0, 0.30]], [AT.lever, [0.40, 0.86, 0.54]], [AT.pump + 0.3, [0.42, 0.92, 0.52]], [AT.pump + 1.4, [0.10, 2.35, 0.24]], [AT.eyes - 0.9, [0.30, 1.75, 0.28]], [AT.eyes + 0.6, [0.42, 1.30, 0.20]], [AT.dry - 1.4, [0.24, 0.28, 0.20]], [AT.dry, [0.30, 0.02, 0.12]], [AT.door + 0.2, [0.89, 0.94, 0]], [AT.open - 0.4, [0.92, 0.95, 0.02]], [AT.open + 0.9, [2.4, 0.95, 0.05]], [AT.through + 0.7, [3.0, 1.05, 0.02]], [AT.through + 2.0, [3.6, 1.10, 0.35]], [AT.through + 3.3, [2.30, 1.18, -0.86]], [AT.bunks, [2.02, 1.14, -0.88]], [AT.hall, [4.7, 1.05, 0.05]], [AT.hall + 1.2, [4.6, 1.0, -0.20]], [AT.board - 0.6, [4.42, 1.22, 0.70]], [AT.power - 0.6, [4.40, 1.16, 0.74]], [AT.power + 0.5, [4.40, 1.26, 0.76]], [AT.power + 1.5, [3.0, 1.45, -0.05]], [AT.power + 3.6, [1.2, 1.22, 0]], [AT.power + 4.6, [2.6, 1.10, -0.6]], [AT.bridge - 0.6, [5.4, 0.96, 0]], [AT.bridge + 1.8, [6.7, 0.95, 0.02]], [AT.end, [6.8, 0.92, 0]]], t);
    }
    // Atmen, Schritte, das Zittern der Pumpe, der Schlag des Deckels
    const walk = smooth(t, AT.through + 0.8, AT.through + 1.6) * (1 - smooth(t, AT.bunks - 1.2, AT.bunks - 0.6)) + smooth(t, AT.hall, AT.hall + 0.4) * (1 - smooth(t, AT.board - 1, AT.board - 0.4)) + 0.7 * smooth(t, AT.bridge + 0.6, AT.bridge + 1.2) * (1 - smooth(t, AT.bridge + 3.6, AT.bridge + 4.6)), step = t * 1.75 * Math.PI, under = t < AT.eyes ? 1 : 0, sway = 0.010 * under + 0.0035;
    c.position.set(eye[0] + sway * wobble(t, 1), eye[1] + sway * wobble(t, 5) + 0.012 * walk * Math.abs(Math.sin(step)) + 0.004 * Math.sin(t * 1.5), eye[2] + sway * wobble(t, 9) + 0.010 * walk * Math.sin(step));
    const j = 0.0022 * running + 0.016 * knock, q = [look[0] - c.position.x, look[1] - c.position.y, look[2] - c.position.z], flat = Math.hypot(q[0], q[2]); let yaw = flat > 1e-3 ? Math.atan2(-q[0], -q[2]) : 0, pitch = Math.atan2(q[1], flat);
    if (t > AT.rope - 0.6 && t < AT.locked + 0.5) yaw *= smooth(flat, 0.0, 0.05);   // senkrecht nach oben hat links und rechts keine Bedeutung
    c.rotation.set(pitch + 0.006 * wobble(t, 3) + j * Math.sin(time * 71), yaw + 0.008 * wobble(t, 7) + j * Math.sin(time * 63 + 1), 0.010 * wobble(t, 11) + 0.004 * walk * Math.sin(step) + 0.012 * under * wobble(t, 13));
    const fov = room ? 70 : 72; c.fov = aspect >= 16 / 9 ? fov : 2 * Math.atan(Math.tan(fov * Math.PI / 360) * Math.min(1.35, 16 / 9 / aspect)) * 180 / Math.PI; c.aspect = aspect; c.updateProjectionMatrix(); c.updateMatrixWorld();
    // Die Lampe sitzt neben der Stirn und folgt dem Blick einen Augenblick später
    const dim = room ? 1 : 1 - 0.72 * smooth(t, AT.power + 1.2, AT.power + 4) - 0.28 * smooth(t, AT.bridge - 0.5, AT.bridge + 0.5), cut = ROOMS.reduce((k, [, a]) => k * (1 - Math.exp(-(((t - a) / 0.10) ** 2))), 1) * (1 - Math.exp(-(((t - AT.hall) / 0.10) ** 2))), sick = 1 - 0.55 * Number(Math.sin(t * 37) > 0.4) * smooth(t, AT.hall + 0.9, AT.hall + 1.0) * (1 - smooth(t, AT.hall + 1.35, AT.hall + 1.4));
    torch.position.set(0.09, 0.12, -0.02).applyMatrix4(c.matrixWorld); const way = V(-0.035 + 0.05 * wobble(t * 1.3, 21), 0.02 + 0.03 * wobble(t * 1.1, 25), -1).transformDirection(c.matrixWorld); torch.target.position.copy(torch.position).add(way); torch.target.updateMatrixWorld();
    const power = dim * cut * sick; s.uTorch.value.copy(torch.position); s.uWay.value.copy(way); s.uBeam.value = power;
    // Wo der Kegel hinfällt, wirft die Wand ein bisschen Licht zurück
    let hit = 2; if (!room) { const o = torch.position; if (t < AT.open + 0.4) { const a = way.x ** 2 + way.z ** 2, b = o.x * way.x + o.z * way.z, k = b * b - a * (o.x * o.x + o.z * o.z - RADIUS ** 2); hit = a > 1e-4 && k > 0 ? (-b + Math.sqrt(k)) / a : 3; if (way.y < 0) hit = Math.min(hit, o.y / -way.y); else if (t < AT.floor && t > AT.rope) hit = Math.min(hit, lerp(1.6, Math.max(0.3, (RIM - 0.10 - o.y) / Math.max(way.y, 0.2)), smooth(t, AT.rope + 0.6, AT.shut))); } else { const y = o.y - AXIS, a = way.y ** 2 + way.z ** 2, b = y * way.y + o.z * way.z, k = b * b - a * (y * y + o.z * o.z - PIPE ** 2); hit = a > 1e-4 && k > 0 ? (-b + Math.sqrt(k)) / a : 4; hit = Math.min(hit, way.x > 0 ? (4.75 - o.x) / way.x : 4, way.y < 0 ? o.y / -way.y : 9); } }
    hit = clamp(hit, 0.3, 4); torch.intensity = 11.5 * power * clamp((hit / 1.15) ** 1.15, 0.24, 3.2);   // das Auge gewöhnt sich: nah nicht grell, weit weg noch zu erkennen
     this.bounce.position.copy(torch.position).addScaledVector(way, hit * 0.72); this.bounce.intensity = 1.5 * power / (0.6 + hit * hit * 0.35); this.fill.intensity = (0.22 + 0.16 * smooth(t, AT.open, AT.through)) * power;
    s.uMurk.value.set(0.016, 0.105, 0.118).multiplyScalar(s.uDay.value).add(this.glow_ ??= V(0, 0, 0)).add(V(0.020, 0.034, 0.032).multiplyScalar(power));
    // Der Funke am Hauptschalter
    const on = arc > 0 && arc < 0.32; this.spark.intensity = on ? (3 + 5 * Math.abs(Math.sin(arc * 210))) * Math.exp(-arc * 9) : 0; this.spark.position.copy(V(0, -0.10, 0.075).applyMatrix4(this.panel ??= new T.Matrix4().multiplyMatrices(TURN, BOARD.reduce((m, q) => m.multiply(q), new T.Matrix4())))); this.sparks.visible = arc > 0 && arc < 1.1;
    if (this.sparks.visible) { const { position: p, color: k } = this.sparks.geometry.attributes, o = this.spark.position; this.dice.forEach(([a, b, e, f], i) => { const life = 0.25 + 0.7 * f, u = arc - 0.08 * e, x = (a - 0.5) * 2.6, y = 0.4 + b * 1.6, z = -0.5 - 1.5 * e, on = u > 0 && u < life, heat = on ? (1 - u / life) ** 1.5 * 9 : 0; for (const [n, w] of [[0, u], [1, Math.max(0, u - 0.016)]]) { p.setXYZ(i * 2 + n, o.x + x * w + (i % 2 ? 0.07 : -0.07), Math.max(0.01, o.y + y * w - 4.9 * w * w), o.z + z * w); k.setXYZ(i * 2 + n, heat, heat * 0.55, heat * 0.18); } }); p.needsUpdate = k.needsUpdate = true; }
  }

  /** Deine Hände und dein Körper */
  act(t, time, { cover, spun, closed, room, level }) {
    const { diver: d, camera: c } = this, g = d.group; g.visible = !room; if (room) { this.rope.visible = false; return; }
    const face = V(0, 0, -1).applyQuaternion(c.quaternion), climbing = t < AT.locked + 1.4; let yaw = Math.atan2(face.x, face.z); if (climbing) yaw = Math.PI; 
    const turned = smooth(t, AT.locked + 1.2, AT.floor); yaw = climbing ? Math.PI : Math.PI + (((yaw - Math.PI) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI) * turned;
    g.rotation.set(0, yaw, 0); const back = V(0, 0.334, 0.085).multiplyScalar(SIZE).applyQuaternion(g.quaternion.setFromEuler(g.rotation)); g.position.copy(c.position).sub(back); g.updateMatrixWorld();
    d.pose(time, { rest: 0 }); const steps = t * 1.75 * Math.PI, walking = smooth(t, AT.through + 0.8, AT.through + 1.6);
    for (const { hip, knee, foot, side } of d.legs) { const on = climbing ? 1 : 0, k = Math.max(0, Math.sin(c.position.y * 12 + (side > 0 ? Math.PI : 0))), w = walking * Math.sin(steps + (side > 0 ? Math.PI : 0)); hip.rotation.set(on * (-0.5 - 0.6 * k) - 0.28 * w, 0, side * 0.05); knee.rotation.x = on * (0.7 + 0.9 * k) + 0.15 * walking + 0.35 * Math.max(0, -w) + 0.05; foot.rotation.x = 0; }
    const turnBack = g.quaternion.clone().invert(), local = (p) => p.clone().sub(g.position).applyQuaternion(turnBack).divideScalar(SIZE).toArray(), way = (v) => v.clone().applyQuaternion(turnBack).toArray(), [left, right] = d.arms[0].side > 0 ? d.arms : [d.arms[1], d.arms[0]];   // schaut man nach +z, ist links +x
    const hold = (arm, at, palm, fingers, pole, k, hand = 'rest') => { if (k > 0.001) d.reach(arm, { at: local(at), palm: way(palm), fingers: way(fingers), pole: way(pole), hand }, k); },
      wrap = (arm, at, thumb, palm, pole, k, off = 0) => { const n = palm.clone().addScaledVector(thumb, -palm.dot(thumb) / thumb.lengthSq()).normalize(); hold(arm, at.clone().addScaledVector(n, -0.045 * off), n, arm.side > 0 ? thumb.clone().cross(n) : n.clone().cross(thumb), pole, k, 'grip'); if (arm.glove && k > 0.001) arm.glove.morphTargetInfluences[1] *= 1 - 0.8 * off * k; }, within = (a, b, c_, d_) => smooth(t, a, b) * (1 - smooth(t, c_, d_));
    const wheelAt = V(0, KNOB, 0).applyMatrix4(cover), sideWay = V(Math.cos(yaw), 0, -Math.sin(yaw));   // links von dir
    // Sprossen: je Hand die nächste in Griffhöhe
    const rung = (s) => { const y = c.position.y - 0.10 + (s > 0 ? 0.13 : 0); return V(-0.11 * s * -1, 0.24 + 0.262 * Math.round((y - 0.24) / 0.262), -0.295); }, slide = (s) => { const y = c.position.y - 0.10 + (s > 0 ? 0.13 : 0), k = (y - 0.24) / 0.262, i = Math.round(k), f = k - i; return { p: V(0, 0.24 + 0.262 * (i + smooth(Math.abs(f), 0.36, 0.5) * 0.5 * Math.sign(f)), -0.295), off: smooth(Math.abs(f), 0.32, 0.5) }; };
    for (const [arm, s, k] of [[left, 1, within(-1, 0, AT.wheel - 0.6, AT.wheel - 0.1) + within(AT.locked, AT.locked + 0.5, AT.floor - 0.9, AT.floor - 0.3)], [right, -1, within(-1, 0, AT.rope - 0.6, AT.rope) + within(AT.locked + 0.2, AT.locked + 0.7, AT.floor - 1.1, AT.floor - 0.6)]]) { const { p, off } = slide(s); p.x = -s * 0.090; wrap(arm, p, V(s, 0, 0), V(0, -0.35, -1), sideWay.clone().multiplyScalar(s).add(V(0, -0.8, 0.3)), k, off); }
    // Das Seil am Handrad: Die rechte Hand zieht daran den Deckel zu
    const pulling = within(AT.rope - 0.4, AT.rope + 0.3, AT.shut + 0.05, AT.shut + 0.45), drape = smooth(t, AT.shut + 0.15, AT.shut + 1.1), sway = (k, much) => V(much * wobble(t * 0.7, k), 0, much * wobble(t * 0.7, k + 2)), grip = c.position.clone().add(V(0.13, 0.04, -0.20)).sub(wheelAt).normalize().multiplyScalar(0.56).add(wheelAt), end = wheelAt.clone().add(V(0, -0.50, 0)).lerp(grip, pulling);
    this.rope.visible = t < AT.open + 1; if (t < AT.shut + 1.5 || this.laid !== true) {   // straff in der Hand, danach liegt es in einem Bogen an der Wand des Halses
      const hang = [0, 0.16, 0.33, 0.52, 0.70, 0.86].map((s, i) => wheelAt.clone().lerp(end, s / 0.52).lerp(end.clone().add(V(0.02, -(s - 0.52), 0.01)), Number(i > 3)).add(sway(31 + i, 0.03 * s))), wall = [[0, 0, 0], [0.13, -0.095, 0.06], [0.265, -0.150, 0.13], [0.345, -0.300, 0.165], [0.352, -0.470, 0.172], [0.350, -0.640, 0.170]].map((p) => V(...p).add(V(0, RIM + KNOB, 0)));
      this.lay(hang.map((p, i) => p.lerp(wall[i], drape))); this.laid = t > AT.shut + 1.4; }
    { const line = wheelAt.clone().sub(end).normalize(); wrap(right, end, line, V(-0.9, 0, -0.35), V(0.7, -0.8, 0.3), pulling); }
    // Das Handrad: drehen, loslassen, nachgreifen
    { const k = within(AT.wheel - 0.45, AT.wheel, AT.locked, AT.locked + 0.4), local_ = (t - AT.wheel) / (AT.locked - AT.wheel) * 3, i = clamp(Math.floor(local_), 0, 2), part = clamp(local_ - i, 0, 1), starts = [0, 0.33, 0.68][i], turn = -(spun - starts * 4.6), swing = part > 0.86 && i < 2 ? smooth(part, 0.86, 1) : 0, let_ = Math.sin(Math.PI * clamp((part - 0.80) / 0.2, 0, 1)) * Number(i < 2);
      for (const [arm, s] of [[left, 1], [right, -1]]) { const a = (s > 0 ? Math.PI : 0) + 0.55 - 0.0 + lerp(turn, 0, swing), r = 0.165, p = V(Math.cos(a) * r, KNOB, -Math.sin(a) * r).applyMatrix4(cover); wrap(arm, p, V(-s * Math.sin(a), 0, -s * Math.cos(a)), V(-Math.cos(a), 0.3, Math.sin(a)), V(Math.cos(a), -0.7, 0.5), k, let_); } }
    // Hebel der Pumpe
    { const k = within(AT.lever - 0.7, AT.lever, AT.pump + 0.25, AT.pump + 0.8), p = V(0, 0.198, 0.075).applyMatrix4(this.pull.matrix); wrap(right, p, V(0, 1, 0).transformDirection(this.pull.matrix), V(0.55, -0.45, 0.65), V(0.4, -0.7, 0.5), k); }
    // Rad des Schotts, dann aufdrücken
    { const a0 = 3.6 * smooth(t, AT.door + 0.4, AT.door + 1.5), k = within(AT.door - 0.2, AT.door + 0.35, AT.open + 0.55, AT.open + 1.0); for (const [arm, s] of [[left, -1], [right, 1]]) { const a = (s > 0 ? 0.25 : Math.PI - 0.25) + (a0 % 1.2) * -0.8, p = V(-0.095, Math.sin(a) * 0.13, Math.cos(a) * 0.13).applyMatrix4(this.flap.matrix), to = (x, y, z) => V(x, y, z).transformDirection(this.flap.matrix); hold(arm, p, to(1, 0, 0), to(0.25, -Math.sin(a), -Math.cos(a)), V(-0.3, -0.8, s * 0.8), k, 'grip'); } }
    // Am Rand des Schotts abstützen
    { const k = within(AT.through - 0.55, AT.through - 0.05, AT.through + 0.35, AT.through + 0.8); hold(left, V(0.80, 1.18, -0.49), V(0.2, 0.3, -1), V(0.3, 1, -0.2), V(-0.5, -0.8, -0.6), k, 'flat'); hold(right, V(0.80, 1.10, 0.51), V(0.2, 0.3, 1), V(0.3, 1, 0.2), V(-0.5, -0.8, 0.6), k, 'flat'); }
    // Hauptschalter
    { const k = within(AT.board - 0.3, AT.board + 0.5, AT.power + 0.45, AT.power + 1.0), p = V(0, 0.234, 0.100).applyMatrix4(this.knife.matrix), in_ = V(0, 0, -1).transformDirection(this.knife.matrix); wrap(right, p, in_, V(0, 1, 0).cross(in_).add(V(0, 0.45, 0)), V(0.2, -0.9, -0.3), k); }
  }

  compile() { return this.renderer.compileAsync(this.scene, this.camera); }
  done() { for (const name of Object.keys(this.skins)) this.drop(name); this.scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); }); this.torch.map?.dispose(); this.twin.target.dispose(); this.clear.dispose(); this.torch.shadow.dispose(); }
}
