// Spielfeld, Drohnen, Effekte, Kamera und Rendering.
import { Lens } from './lens.js';
import { Coarse } from './coarse.js';
import { Governor, guess, software, TRIM } from './governor.js';
import { tr } from './lang.js';
import * as T from '../vendor/three.js';
import { Ascent } from './ascent.js';
import { Environment, groundMap } from './environment.js';
import { Horizon, OVER } from './horizon.js';
import { beaconBody, cornerPost, createDrone, crystalGeometry, dress, drillBit, drillBody, drillCore, droneDetails, hullColor, noduleGeometry, random, weld }
  from './models.js';
import { Particles } from './particles.js';
import { SILT_FRAGMENT } from './shaders.js';
import { Post } from './post.js';
import { cling, bulbs, GEAR, rich, CRYSTAL, QUARTZ, BASE, RAY_VERTEX, RING_FRAGMENT, SUN, TILE, WATER, seaMaterial, frugal, uniforms }
  from './shaders.js';
import { CHAPTERS } from './meridian.js';
import { Residents } from './residents.js';
import { Studio } from './studio.js';
import { Surroundings } from './surroundings.js';
import { dressed, loadSkins } from './skins.js';
import { loadForms } from './sculpt.js';
import { joined } from './hero.js';
import { loadModels, named, polish, shade } from './polish.js';
import { loadGarden } from './garden.js';
import { loadQuarters } from './quarters.js';
import { loadSalons } from './salons.js';
import { bakeTextures } from './textures.js';
import { Visitors } from './visitors.js';
import { DEEP, LOW, PEARL, pearlMaterial, shellBowl, shellLid, shellMaterial, shellTone } from './shell.js';
import { Wonders } from './wonders.js';
import { steer } from './steer.js';

export const FREQ_COLORS = ['#ffffff', '#ff5fa2', '#4f9dff', '#4fe38a', '#ffc53d'];
const MAX = 16, CELLS = MAX * MAX, TOP = 0.08;
const QUALITY = {
  beyond: { samples: 4, shadow: 8192, bloom: true, light: 28, lens: true, sharpen: 0.25, rich: true },   // nur, wenn jemand sie wählt, siehe warm
  ultra: { samples: 4, shadow: 4096, bloom: true, light: 16, lens: true, sharpen: 0.5 },
  high: { samples: 4, shadow: 2048, bloom: true, light: 9, lens: true, sharpen: 0.6 },
  medium: { samples: 4, shadow: 1024, bloom: true, light: 6, lens: false, sharpen: 0.7 },
  low: { samples: 0, shadow: 0, bloom: false, light: 0, lens: false, sharpen: 0 },
};
const clamp = T.MathUtils.clamp, damp = T.MathUtils.damp;
const matrix = new T.Matrix4(), quaternion = new T.Quaternion(), euler = new T.Euler();
const vector = new T.Vector3(), eyeAt = new T.Vector3(), size3 = new T.Vector3(), color = new T.Color();
/** Größe der Umgebung zu einem Feld mit s Feldern Kantenlänge */
const envScale = (s) => Math.max(0.6, (s + 1.2) / 7.9);
const freqColors = FREQ_COLORS.map((c, i) => new T.Color(i ? c : '#b3c9d8'));   // reines Weiß würde im Licht der Lampe ausbrennen
// Temperatur des Bohrers: türkis, grün, orange, rot. Hell genug zum Leuchten, aber nie weiß
const HEAT = [[0, 0.01, 0.44, 0.52], [30, 0.10, 0.58, 0.10], [58, 1.10, 0.46, 0.015], [82, 1.90, 0.16, 0.012], [100, 2.2, 0.045, 0.012]];
const heatColor = (heat, out) => {
  const i = Math.max(1, HEAT.findIndex(([h]) => heat <= h)), [h0, ...a] = HEAT[i - 1], [h1, ...b] = HEAT[i], t = (heat - h0) / (h1 - h0);
  return out.setRGB(...a.map((v, k) => v + (b[k] - v) * t));
};

const OVERLOAD = 14;   // Millisekunden je Bild: Braucht die Grafikkarte länger, ist sie es, die bremst

/** Misst, wie lange die Grafikkarte für ein Bild braucht. Kann das Gerät das nicht, bleibt ms leer. */
class Stopwatch {
  constructor(gl) {
    this.gl = gl;
    this.ms = null;
    this.kind = gl.getExtension('EXT_disjoint_timer_query_webgl2')?.TIME_ELAPSED_EXT;
    this.frame = 0;
  }

  measure(draw) {
    const { gl } = this;
    if (!this.kind || this.query || (this.frame = (this.frame + 1) % 8)) { draw(); this.read(); return; }
    this.query = gl.createQuery();
    gl.beginQuery(this.kind, this.query);
    try { draw(); } finally { gl.endQuery(this.kind); }
  }

  read() {
    const { gl, query } = this;
    if (!query || !gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) return;
    const ms = gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6;
    gl.deleteQuery(query);
    this.query = null;
    if (ms > 0 && ms < 1000) this.ms = this.ms === null ? ms : this.ms * 0.8 + ms * 0.2;
  }
}

/** Leuchtende Kugel, oben heller als unten: So wirkt sie rund, obwohl sie keinen Schatten kennt. */
function bulb(radius) {
  const g = new T.SphereGeometry(radius, 20, 14), p = g.attributes.position, c = [];
  for (let i = 0; i < p.count; i++) { const v = 0.42 + 0.78 * T.MathUtils.smoothstep(p.getY(i) / radius - p.getX(i) / radius * 0.35, -1, 0.9); c.push(v, v, v); }
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  g.deleteAttribute('uv');
  return g;
}

/** Sammelt pro Bild alle Instanzen einer Geometrie ein. */
class Batch {
  constructor(scene, geometry, material, count, shadow = true) {
    this.mesh = new T.InstancedMesh(weld(geometry), material, count);
    this.mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(count * 3).fill(1), 3);
    this.mesh.castShadow = shadow;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    scene.add(this.mesh);
  }

  begin() { this.n = 0; }

  add(x, y, z, rx, ry, rz, sx, sy, sz, tint, order = 'XYZ') {
    matrix.compose(vector.set(x, y, z), quaternion.setFromEuler(euler.set(rx, ry, rz, order)), size3.set(sx, sy, sz));
    this.mesh.setMatrixAt(this.n, matrix);
    tint.toArray(this.mesh.instanceColor.array, this.n * 3);
    this.n++;
  }

  end() {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor.needsUpdate = true;
  }
}

export class Scene {
  constructor(canvas, times) {
    this.times = times;
    this.tints = {};             // Rohstoff -> Farbe
    this.state = null;
    this.clock = null;           // Spielzeit, die gerade gezeigt wird
    this.drones = new Map();
    this.births = new Float64Array(CELLS).fill(-1);
    this.kinds = new Array(CELLS);
    this.stamps = new Float64Array(CELLS);
    this.glow = new Float32Array(CELLS);
    this.rings = [];
    this.hover = null;
    this.refills = new Map();   // Felder, die der Server gleich wieder gefüllt hat, siehe refill()
    this.orbit = { yaw: 0, pitch: 0.6, zoom: 1, goalYaw: 0, goalPitch: 0.6, goalZoom: 1, own: false };   // own: Der Spieler hat den Blick selbst gedreht
    this.free = { x: 0, y: 90, w: 700, h: 600 };
    this.distance = 26; this.warming = 0; this.pending = false; this.prepared = new Set();
    this.span = 3;
    this.intro = 1;
    this.surface = 0;            // Sekunden seit Beginn des Auftauchens, 0 = gerade nicht, siehe ascent.js
    this.mode = 'menu';           // 'play', 'menu' (Kamerafahrt) oder 'photo' (frei)
    this.cinema = 1;
    this.middle = null;          // Bildmitte des Spielfelds in Pixeln
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;   // Schalter „Weniger Bewegung“
    this.limit = this.due = 0;   // höchstens so viele Bilder pro Sekunde, 0 = ohne Grenze
    this.cover = 0;              // siehe hide()
    this.glance = this.peek = 0; // kurzer Blick zur Meridian, siehe showChapter()
    this.touched = -1e9;
    for (const kind of ['pointerdown', 'keydown', 'wheel']) window.addEventListener(kind, () => { this.touched = performance.now(); this.glance = 0; }, { capture: true, passive: true });

    let r;
    try { r = this.renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); } catch (e) {
      // Manche Systeme geben ohne brauchbare Grafikkarte einen Zeichenbereich heraus, der sofort wieder verloren ist
      throw canvas.getContext('webgl2')?.isContextLost() ? new Error('WebGL: context lost') : e;
    }
    this.canvas = canvas;
    this.ready = false;          // erst zeichnen, wenn die Shader fertig übersetzt sind, siehe warm()
    this.owed = this.awake = this.quick = 0;
    this.drew = false;
    const gl = r.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info');
    this.gpu = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
    if (software(this.gpu)) r.capabilities.getMaxAnisotropy = () => 1;   // scharfe Texturen auf schrägen Flächen: Unter Linux dauerte damit ein einziges Bild vom Meer über eine Minute
    this.post = new Post(r);
    this.timer = new Stopwatch(r.getContext());
    r.shadowMap.type = T.PCFShadowMap;
    r.shadowMap.autoUpdate = false;   // siehe draw()
    this.turn = 0;
    this.scene = new T.Scene();
    const baked = bakeTextures(r);
    uniforms.tSand.value = baked.sand;
    uniforms.tRock.value = baked.rock;
    this.scene.fog = new T.FogExp2('#ffffff', 0.026);   // Farbe kommt aus waterColor(), hier steht nur die Färbung
    this.camera = new T.PerspectiveCamera(34, 1, 0.5, 220);
    this.reflections();
    this.lights();
    this.environment = new Environment(this.scene);
    this.surroundings = new Surroundings(this.scene, this.environment, this.post, this.sky, this.sun);
    this.board();
    this.particles = new Particles(this.scene);
    this.ascent = new Ascent(this);
    this.visitors = new Visitors(this);
    this.residents = new Residents(this.environment, this.visitors.turtle);
    this.wonders = new Wonders(this.environment, this.particles);
    this.setQuality('auto');
    this.lens = new Lens(this, canvas);
    // Gleich neu zeichnen, sonst blitzt ein leeres Bild auf
    new ResizeObserver(() => { this.resize(); if (this.state && this.ready) this.draw(); }).observe(canvas);
  }

  /** Was sich in Metall und Glas spiegelt: das Wasser mit heller Oberfläche und ein paar Lichtbändern. */
  reflections() {
    const room = new T.Scene(), material = new T.ShaderMaterial({ side: T.BackSide,
      vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vDir; ${WATER}
        void main() {
          vec3 d = normalize(vDir), c = waterColor(d) * 3.0;
          float a = atan(d.z, d.x);
          c += vec3(0.75, 1.0, 1.0) * 9.0 * smoothstep(0.72, 0.95, d.y) * (0.75 + 0.25 * sin(a * 5.0));
          c += vec3(0.6, 1.0, 1.0) * 2.4 * smoothstep(0.05, 0.0, abs(d.y - 0.30 - 0.05 * sin(a * 3.0))) * smoothstep(0.1, 0.8, sin(a * 2.0 + 0.5));
          c += vec3(1.0, 0.62, 0.30) * 1.1 * smoothstep(0.10, 0.0, abs(d.y + 0.05)) * smoothstep(0.6, 1.0, sin(a + 2.0));
          gl_FragColor = vec4(c, 1.0);
        }` });
    room.add(new T.Mesh(new T.SphereGeometry(10, 64, 32), material));
    const pmrem = new T.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(room, 0.015).texture;
    this.scene.environmentIntensity = 0.62;
    pmrem.dispose();
  }

  lights() {
    // Farbe und Stärke der beiden setzt surroundings.js
    this.sky = new T.HemisphereLight('#ffffff', new T.Color('#0d1a26').multiplyScalar(0.55), 1);
    this.scene.add(this.sky);
    const sun = this.sun = new T.DirectionalLight('#ffffff', 1);
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.025;
    this.scene.add(sun, sun.target);
    this.lamp = new T.SpotLight('#ffe2a8', 19, 8, 0.6, 0.8, 0.6);
    this.lamp.target = new T.Object3D();
    this.scene.add(this.lamp, this.lamp.target);
  }

  board() {
    const tile = new T.RoundedBoxGeometry(0.93, 0.16, 0.93, 2, 0.035);
    this.tileState = new T.InstancedBufferAttribute(new Float32Array(CELLS * 3), 3);
    this.tileColor = new T.InstancedBufferAttribute(new Float32Array(CELLS * 3), 3);
    tile.setAttribute('aState', this.tileState);
    tile.setAttribute('aColor', this.tileColor);
    const standard = (o) => new T.MeshStandardMaterial(o);
    this.tiles = new Batch(this.scene, tile, seaMaterial(standard({ roughness: 0.5, metalness: 0.55 }), { ...TILE, silt: '0.16', skin: `{ float blot_ = texture2D(tRock, vWorld.xz * 0.83 + vWorld.y * 0.6).a, foot_ = texture2D(tRock, vWorld.xz * 2.7 + vec2(0.4, 0.1)).a; diffuseColor.rgb = vec3(0.105, 0.128, 0.122) * (0.55 + 0.65 * blot_) * (0.75 + 9.0 * diffuseColor.r); metalnessFactor = 0.42; roughnessFactor = 0.62; ${GEAR(1.7, 0.9)}
        float rust_ = smoothstep(0.16, 0.62, vWear.z * (0.35 + 1.1 * foot_)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.170, 0.070, 0.028) * (0.45 + 1.0 * foot_), rust_ * 0.75); roughnessFactor = mix(roughnessFactor, 0.93, rust_); metalnessFactor *= 1.0 - rust_;
        float rub_ = smoothstep(0.10, 0.50, vWear.y) * step(0.5, vWorldNormal.y) * (1.0 - rust_ * 0.6); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.38, 0.37), rub_ * 0.72); roughnessFactor = mix(roughnessFactor, 0.42, rub_ * 0.7);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.50, 0.62, 0.32), 0.65 * smoothstep(0.55, 0.72, blot_));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.27, 0.245, 0.185) * (0.75 + 0.5 * foot_), sand_ * (1.0 - rub_) * 0.85); metalnessFactor *= 1.0 - sand_ * (1.0 - rub_); roughnessFactor = mix(roughnessFactor, 0.95, sand_ * (1.0 - rub_)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.07, 0.15, 0.14), strip_); metalnessFactor *= 1.0 - strip_; roughnessFactor = mix(roughnessFactor, 0.22, strip_); }` }), CELLS);
    this.tiles.mesh.geometry.userData.better = () => named('yard-tile')?.clone().setAttribute('aState', this.tileState).setAttribute('aColor', this.tileColor);
    this.nodules = new Batch(this.scene, noduleGeometry(), seaMaterial(standard({ roughness: 0.42, metalness: 0.55 }), {
      relief: true, vertexHead: 'varying vec3 vRock;', vertex: 'vRock = position;', fragmentHead: 'varying vec3 vRock;',
      fragment: `float vein = sin(vRock.x * 9.0 + sin(vRock.y * 7.0) * 2.0) * sin(vRock.z * 8.0 + vRock.y * 5.0);
        vec2 grit = rockRelief(vRock * 0.5, nw, 0.8); diffuseColor.rgb *= 0.5 + grit.x;
        totalEmissiveRadiance += vec3(1.7, 0.72, 0.16) * smoothstep(0.80, 0.97, vein) * smoothstep(0.15, 0.25, vColor.r);`,
      // Tiefsee: schwarzbraune Knollen aus Hunderten kleiner Kugeln. Reif glitzert Metall in den Fugen
      skin: `float ripe = smoothstep(0.15, 0.25, vColor.r), unused_ = 0.0; totalEmissiveRadiance *= 0.0;
        diffuseColor.rgb = mix(vec3(0.021, 0.017, 0.015), vec3(0.056, 0.037, 0.024), blot) * (0.60 + 0.65 * stain); metalnessFactor = 0.10; roughnessFactor = 0.80; dress(CRUST, 8.0, 0.0, 0.35, diffuseColor, nw, roughnessFactor, high); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))) * vec3(1.14, 0.98, 0.80), 0.7);
        { // Knospen auf Knospen: lauter kleine Halbkugeln, die ineinander gewachsen sind, im Raum gerechnet, damit nirgends eine Naht ist
          float tops_ = 0.0, gaps_ = 0.0;
          for (int k = 0; k < 2; k++) {
            float seen_ = 1.0; vec3 g_ = stuck * (k == 0 ? 25.0 : 66.0) + 3.7 * float(k); seen_ = smoothstep(1.0, 0.30, length(fwidth(g_))); if (seen_ <= 0.0) continue;
            g_ += 0.35 * (texture2D(tRock, stuck.xy * 1.7 + stuck.z).a - 0.5); vec3 id = floor(g_ - 0.5), lean_ = vec3(0.0); float best_ = 0.0;
            for (int j = 0; j < 8; j++) { vec3 c_ = id + vec3(j & 1, (j >> 1) & 1, (j >> 2) & 1), h_ = fract(sin(vec3(dot(c_, vec3(127.1, 311.7, 74.7)), dot(c_, vec3(269.5, 183.3, 246.1)), dot(c_, vec3(113.5, 271.9, 124.6)))) * 43758.5453), d_ = g_ - c_ - 0.28 - 0.44 * h_; float r_ = 0.62 + 0.34 * fract(h_.x * 7.3 + h_.y * 3.1), t_ = 1.0 - dot(d_, d_) / (r_ * r_); if (t_ > best_) { best_ = t_; lean_ = d_ / r_; } }
            float bud_ = sqrt(best_), low_ = smoothstep(0.55, 0.12, bud_); nw = normalize(nw + vTurned * (lean_ - own * dot(lean_, own)) * (k == 0 ? 0.85 : 0.70) * seen_ * smoothstep(0.0, 0.25, bud_)); diffuseColor.rgb *= mix(1.0, mix(1.10, 0.22, low_), seen_ * (k == 0 ? 0.85 : 0.6)); tops_ += (k == 0 ? 0.65 : 0.35) * smoothstep(0.62, 0.96, bud_) * seen_; gaps_ = max(gaps_, low_ * seen_ * (k == 0 ? 1.0 : 0.4));
          }
          // Reif: Die Kuppen sind blank gerieben, darunter kommt dunkles Metall zum Vorschein, je nach Blick braun bis stahlblau. In den Fugen sitzt heller Schlamm
          float gleam_ = smoothstep(0.15, 0.95, vWear.z * (0.80 + 0.40 * stain)) * mix(0.10, 1.0, ripe) * mix(0.45, 1.0, tops_), tilt_ = 1.0 - clamp(dot(nw, normalize(cameraPosition - vWorld)), 0.0, 1.0); vec3 sheen_ = mix(vec3(0.44, 0.270, 0.135), vec3(0.20, 0.23, 0.29), smoothstep(0.25, 0.85, tilt_ + 0.35 * (blot - 0.5)));
          diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 + 0.25 * ripe), sheen_, gleam_ * 0.66); metalnessFactor = mix(metalnessFactor, 0.90, gleam_); roughnessFactor = mix(roughnessFactor, 0.40, gleam_); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.120, 0.098, 0.070), (0.45 * smoothstep(0.35, 0.80, vWear.x) + 0.22 * gaps_ * blot) * step(0.0, nw.y + 0.35)); totalEmissiveRadiance += sheen_ * gleam_ * ripe * 0.045;
          float lies_ = smoothstep(0.55, 0.95, nw.y + 0.5 * (blot - 0.5) + 0.4 * (0.5 - high)) * (1.0 - 0.7 * ripe); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.145, 0.105) * (0.7 + 0.5 * high), lies_ * 0.45); metalnessFactor *= 1.0 - 0.6 * lies_; }`, silt: '0.0',
    }), CELLS * 6);
    const metal = seaMaterial(standard({ vertexColors: true, roughness: 0.38, metalness: 0.6 }), { caustics: '0.6', silt: '0.22', skin: GEAR(2.0, 0.85) });
    this.drillBodies = new Batch(this.scene, drillBody(), metal, CELLS);
    this.drillBits = new Batch(this.scene, drillBit(), metal, CELLS);
    this.cores = new Batch(this.scene, drillCore(), bulbs(new T.MeshBasicMaterial()), CELLS, false);
    this.beacons = new Batch(this.scene, beaconBody(), metal, CELLS);
    this.bulbs = new Batch(this.scene, bulb(0.05), bulbs(new T.MeshBasicMaterial({ vertexColors: true })), CELLS, false);
    for (const [batch, name] of [[this.nodules, 'nodule'], [this.drillBodies, 'drill'], [this.drillBits, 'bit'], [this.beacons, 'beacon']]) batch.mesh.geometry.userData.better = () => named(`yard-${name}`);
    this.crystals = new Batch(this.scene, crystalGeometry(), seaMaterial(standard({ vertexColors: true, roughness: 0.12,
      metalness: 0.05, flatShading: true, envMapIntensity: 2.2 }), { caustics: '0.3',
      fragment: CRYSTAL, skin: `if (vWear.z > 0.5) { totalEmissiveRadiance *= 0.0; float vein_ = speck(stuck * 2.3, sides).a, dust_ = speck(stuck * 9.0, sides).a; diffuseColor.rgb = mix(vec3(0.070, 0.058, 0.046), vec3(0.150, 0.118, 0.084), smoothstep(0.40, 0.62, vein_)) * (0.6 + 0.8 * stain); metalnessFactor = 0.0; roughnessFactor = 0.9; dress(ROCK, 2.4, 0.35, 1.5, diffuseColor, nw, roughnessFactor, high);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.29, 0.26), 0.65 * smoothstep(0.60, 0.68, dust_ * 0.6 + vein_ * 0.4)); diffuseColor.rgb *= 1.0 - 0.6 * vWear.x; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.18, 0.13), 0.55 * smoothstep(0.75, 1.0, nw.y + 0.4 * (dust_ - 0.5))); } else { ${QUARTZ} }` }), CELLS);
    this.crystals.mesh.geometry.userData.better = () => named('yard-gem');
    const clam = shellMaterial();
    this.shells = new Batch(this.scene, shellBowl(), clam, CELLS);
    this.lids = new Batch(this.scene, shellLid(), clam, CELLS);   // eigene Deckel, weil sie sich öffnen und schließen
    this.pearls = new Batch(this.scene, new T.SphereGeometry(0.092, 24, 16), pearlMaterial(), CELLS);
    this.gape = new Float32Array(CELLS);   // wie weit jede Muschel gerade offen ist
    const base = this.base = new T.Mesh(new T.RoundedBoxGeometry(1, 0.34, 1, 3, 0.03),
      seaMaterial(standard({ color: '#1a2a33', vertexColors: true, roughness: 0.5, metalness: 0.65 }), { ...BASE, silt: '0.7' }));
    base.receiveShadow = base.castShadow = true; base.geometry.setAttribute('color', new T.BufferAttribute(new Float32Array(base.geometry.attributes.position.count * 3).fill(1), 3)); base.userData.fine = () => [this.ironwork(), base.material];
    this.scene.add(base);
    this.posts = new Batch(this.scene, cornerPost(), metal, 4); this.posts.mesh.geometry.userData.better = () => named('yard-post');
    this.postLights = new Batch(this.scene, new T.SphereGeometry(0.06, 16, 12), bulbs(new T.MeshBasicMaterial()), 4, false);
    this.seeds = Array.from({ length: CELLS }, (_, i) => {
      const r = random(i + 5);
      return Array.from({ length: 5 }, (_, k) => {
        const a = k * 1.2566 + r() * 0.8, d = k ? 0.17 + r() * 0.1 : 0.02;
        return [Math.cos(a) * d, Math.sin(a) * d, 0.072 + r() * 0.045, r() * 6, r() * 6];
      });
    });
    this.dark = new T.Color('#1d3038');
  }

  /** Ändert sich die Größe des Feldes, wächst erst der alte Rahmen mit, danach wird er neu gebaut */
  ironwork() { const old = this.iron, width = this.span + 0.22; if (old && (Math.abs(old.userData.width - width) < 0.02 || Math.abs(this.span - (this.state?.size ?? this.span)) > 0.004)) return old; this.iron = this.girders(width); old?.dispose(); return this.iron; }
  /** Der Rahmen unter dem Feld auf der Stufe „Tiefsee“: rundum Träger, dazwischen Decksblech und in jeder Fuge Rohre. In ganzen Metern gebaut, danach auf 1 gestaucht wie der einfache Kasten */
  girders(width) {
    const beam = named('yard-beam'), duct = named('yard-duct'); if (!beam) return null;
    const n = Math.max(1, Math.round(width)), step = width / n, parts = [], put = (g, sx, turn, x, y, z) => parts.push(g.clone().applyMatrix4(new T.Matrix4().makeRotationY(turn).scale(new T.Vector3(sx, 1, 1)).setPosition(x, y, z))), cells = Math.round(this.span);
    for (let i = 0; i < n; i++) { const at = (i - (n - 1) / 2) * step, w = width / 2; put(beam, step, 0, at, 0, w); put(beam, step, Math.PI, at, 0, -w); put(beam, step, Math.PI / 2, w, 0, at); put(beam, step, -Math.PI / 2, -w, 0, at); }
    for (let k = 1; k < cells; k++) for (let i = 0; i < cells; i++) { const at = i - (cells - 1) / 2, line = k - cells / 2; put(duct, 1, 0, at, 0.150, line); if ((k * 7 + i * 3) % 5 < 2) put(duct, 1, Math.PI / 2, line, 0.146, at); }
    const deck = new T.BoxGeometry(width - 0.10, 0.30, width - 0.10, n * 4, 1, n * 4), dark = new Float32Array(deck.attributes.position.count * 3).fill(0.55); deck.deleteAttribute('uv'); deck.setAttribute('color', new T.BufferAttribute(dark, 3)); parts.push(deck);
    const g = joined(parts, { turn: false }).scale(1 / width, 1, 1 / width); g.userData.width = width; g.computeBoundingSphere(); return g;
  }

  // --------------------------------------------------------------- Qualität
  /** "auto" sucht selbst die beste Stufe, saved ist die vom letzten Mal. */
  setQuality(name, saved) {
    this.quality = name; this.density = devicePixelRatio;
    this.governor = new Governor(name, devicePixelRatio || 1, saved ?? guess(this.gpu), software(this.gpu));
    this.applyQuality();
  }

  /**
   * Übersetzt die Shader aller Grafikstufen im Hintergrund, die gerade gebrauchte zuerst. Sonst steht das Spiel beim
   * ersten Bild und bei jedem Stufenwechsel still, auf alten Rechnern viele Sekunden. Erfüllt sich, sobald gezeichnet werden kann.
   */
  warm() {
    // Was erst später auftaucht, braucht dieselben Shader: ein Ring für Signale, eine Drohne (siehe compile)
    if (!this.rings.length) {
      this.ring(0, 0, 0, color, 0.01, 0.01);
      this.rings[0].active = this.rings[0].mesh.visible = false;
    }
    const first = this.compile(this.level).then(() => { this.ready = true; this.prepared.add(this.level); });
    // Die anderen Stufen erst, wenn das Bild schon läuft: Gleichzeitig übersetzt, würden sie es aufhalten
    first.then(() => new Promise((done) => { setTimeout(done, 4000); })).then(async () => {
      this.warming = performance.now() + 15000;   // Solange sagt ein Ruckeln nichts über die Grafikkarte, siehe adapt
      for (const level of Object.keys(QUALITY)) if (!QUALITY[level].rich) await this.prepare(level);
      this.warming = 0;
    });
    return first;
  }

  /** Bereitet eine andere Stufe einmal vor. Wer sie inzwischen haben will, bekommt sie, sobald sie fertig ist. */
  prepare(level) {
    if (this.prepared.has(level)) return null;
    return (this.preparing ??= {})[level] ??= this.compile(level).then(() => { this.prepared.add(level); if (this.governor.level === level) { this.applyQuality(); if (!this.exposing) this.onQuality?.(this.governor); } });
  }

  /**
   * Legt die Shader einer Stufe in kleinen Portionen an, damit kein Bild hängt, und wartet, bis der Browser sie
   * nebenbei übersetzt hat. Die Stufe gilt dafür nur kurz, danach wird wieder mit der aktuellen gezeichnet.
   */
  async compile(level, scene = this.scene, camera = this.camera, calm = level !== this.level) {
    if (QUALITY[level].rich) { const [forms] = await Promise.all([loadForms(), loadSkins(this.renderer), loadModels(), loadQuarters(this.renderer), loadSalons(this.renderer), loadGarden(this.renderer)]); this.forms = forms; for (const on of this.level !== level ? [true, false] : [true]) { this.environment.refine(forms, on); this.surroundings.refine(forms, on); this.residents.refine(on); } }
    const r = this.renderer, q = QUALITY[level], programs = new Set(), objects = [], post = this.post.materials(q);
    const parallel = Boolean(r.extensions.get('KHR_parallel_shader_compile'));
    const sample = this.sample ??= createDrone(0).group;   // Drohnen kommen erst später dazu
    for (const root of scene === this.scene ? [scene, sample] : [scene]) root.traverse((o) => { if (o.material) objects.push(o); });
    // Danach muss jedes Material wieder die eigene Fassung bekommen. Materialien ohne Licht merken von selbst nicht, dass sie die
    // einer anderen Stufe haben, und das nächste Bild stünde, bis die übersetzt ist
    const add = (materials) => { for (const m of materials) { programs.add(r.properties.get(m).currentProgram); if (level !== this.level) m.needsUpdate = true; } };
    // Auf eine Stufe, die gerade jemand haben will, warten die anderen
    const wanted = () => this.pending && this.governor.level === level;
    for (let i = 0, k = 0; i < objects.length || k < post.length;) {
      while (this.pending && calm && !wanted() && level !== this.level) await new Promise((done) => { setTimeout(done, 50); });
      const shadows = r.shadowMap.enabled, end = performance.now() + (calm && !wanted() ? 3 : 6);
      r.shadowMap.enabled = this.sun.castShadow = q.shadow > 0; frugal.on = level === 'low'; this.enrich(q.rich);
      try {
        while (i < objects.length && performance.now() < end) add(r.compile(objects[i++], camera, scene));
        while (k < post.length && performance.now() < end) add(this.post.prepare(post[k++]));
      } finally {
        r.shadowMap.enabled = this.sun.castShadow = shadows; frugal.on = this.level === 'low'; this.enrich(QUALITY[this.level].rich);
      }
      await new Promise((done) => { setTimeout(done); });
      // Wartet noch niemand darauf, übersetzt der Browser immer nur wenige zugleich. Sonst belegt er alle Kerne, und das Bild steht
      while (calm && parallel && [...programs].filter((p) => p?.program && !p.isReady()).length > (wanted() ? 6 : 2)) await new Promise((done) => { setTimeout(done, 15); });
    }
    // Ohne diese Erweiterung kann der Browser nicht nebenbei übersetzen. Dann geschieht es eben beim ersten Bild.
    if (!parallel) return;
    // p.program fehlt, wenn der Shader inzwischen weggeräumt ist, etwa nach einem übersprungenen Film. Der würde nie mehr fertig
    while (![...programs].every((p) => !p?.program || p.isReady())) await new Promise((done) => { setTimeout(done, 25); });
  }

  /** Schaltet um, ob neue Shader die der höchsten Stufe sind */
  enrich(on = false) { rich.on = on; if (on) uniforms.tGround.value ??= groundMap(); uniforms.uRich.value = Number(on); }

  /** Setzt überall die verfeinerten Formen ein oder nimmt sie wieder heraus */
  polish(on) { for (const root of new Set([this.scene, this.horizon?.scene, ...Object.values(this).filter((x) => x?.isScene)])) if (root) polish(root, on, (o) => this.coarse?.full(o) ?? o.geometry); shade(this.scene, on); }

  applyQuality() {
    const { level, ratio, trim } = this.governor, q = QUALITY[level], less = TRIM[q.rich ? 0 : trim];   // auf der höchsten Stufe wird nichts weggelassen: Schafft ein Rechner sie nicht, bekommt er „Ultra“
    // Noch nicht vorbereitet: Bis es so weit ist, läuft das Bild wie bisher weiter, statt stillzustehen
    this.pending = this.ready && this.level !== level && !this.prepared.has(level) && (q.rich || Boolean(this.renderer.extensions.get('KHR_parallel_shader_compile')));
    if (this.pending) { this.prepare(level); return; }
    if (this.level !== level) {
      this.level = level;
      this.environment.meridian.cheap = level === 'low';
      frugal.on = level === 'low'; this.enrich(q.rich); if (this.forms) { this.environment.refine(this.forms, Boolean(q.rich)); this.surroundings.refine(this.forms, Boolean(q.rich)); this.residents.refine(Boolean(q.rich)); this.polish(Boolean(q.rich)); }
      this.renderer.shadowMap.enabled = this.sun.castShadow = q.shadow > 0;
      this.turn = 0;
      if (q.shadow) {
        this.sun.shadow.map?.dispose();
        this.sun.shadow.map = null;
        this.sun.shadow.mapSize.set(q.shadow, q.shadow);
      }
      for (const root of [this.scene, this.horizon?.scene]) root?.traverse((o) => { if (o.material?.isMeshStandardMaterial || o.material?.userData?.glows) { o.material.needsUpdate = true; cling(o.material); } });
      this.post.configure(q);
    }
    (this.coarse ??= new Coarse(this.scene)).set(less.dots);
    uniforms.uFine.value = less.fine;
    Object.assign(this.environment, { lush: ({ low: 0.42, medium: 0.7 }[level] ?? 1) * less.lush, reach: less.reach, crowd: less.crowd });
    this.ratio = ratio;
    this.resize();
  }

  /** Die Szene füllt nur den Platz links vom Editor. */
  resize() {
    const w = this.width = Math.max(200, this.canvas.clientWidth), h = this.height = this.canvas.clientHeight;
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(w, h, false);
    this.post.setSize(w * this.ratio, h * this.ratio);
    this.camera.aspect = w / h;
    const scale = h * this.ratio / (2 * Math.tan(this.camera.fov * Math.PI / 360));
    this.particles.material.uniforms.uScale.value = this.ascent.bubbles.material.uniforms.uScale.value = scale;
    this.environment.snowMaterial.uniforms.uScale.value = scale;
  }

  /** Passt die Grafik an den Rechner an, siehe governor.js. */
  adapt(dt) {
    // Auf einem anderen Bildschirm (oder nach dem Zoomen der Seite) hat ein Punkt andere Bildpunkte. Dann sofort so fein zeichnen, wie er zeigen kann
    if (devicePixelRatio !== this.density) { this.setQuality(this.quality, this.governor.id); this.timer.ms = null; return; }
    // Während im Hintergrund vorbereitet wird, sagt ein Ruckeln nichts. Braucht die Grafikkarte selbst zu lange, dagegen schon
    if (document.hidden || this.pending || (dt < 0.25 && performance.now() < this.warming && !(this.timer.ms > OVERLOAD)) || !this.governor.step(dt, this.timer.ms)) return;
    this.applyQuality();
    this.timer.ms = null;
    this.onQuality?.(this.governor);
  }

  // ----------------------------------------------------------------- Kamera
  /** Zurück zum gewohnten Blick auf das Feld */
  lookHome() { Object.assign(this.orbit, { goalYaw: 0, goalPitch: this.frameField().pitch, goalZoom: 1, own: false }); this.lens.home(); }

  /**
   * Der gewohnte Blick im Spiel: das Feld so groß wie möglich und dahinter, frei von den Schildern der Rohstoffe, die Meridian mit
   * ihrem Turm. Wird der Platz knapp, schaut die Kamera etwas flacher, dann rücken die beiden zusammen.
   */
  frameField() {
    const { width: w, height: h, free: f } = this, n = this.state?.size ?? 3, key = [w, h, f.x, f.y, f.w, f.h, f.dial ?? 0, n, this.state?.stands != null, this.environment.meridian.z * 10].map(Math.round).join();
    if (this.fit?.key === key) return this.fit;
    const c = new T.PerspectiveCamera(this.camera.fov, w / h, 0.5, 500), v = new T.Vector3(), half = n / 2, k = envScale(n), high = [this.environment.meridian.tower, ...(this.state?.stands != null ? [this.environment.summit] : [])];
    const at = (x, y, z) => { v.set(x, y, z).project(c); return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h]; }, left = f.x - 10, right = f.x + f.w + 10, top = f.y + 5;
    let best = null;
    for (let pitch = 0.6; pitch > 0.449; pitch -= 0.015) {
      let near = half, far = n * 12 + 40, view = null;
      for (let i = 0; i < 18; i++) {   // so nah heran, wie alles gerade noch hineinpasst
        const d = (near + far) / 2;
        c.position.set(0, Math.sin(pitch) * d, Math.cos(pitch) * d);
        c.lookAt(0, 0, 0);
        c.setViewOffset(w, h, w / 2 - f.x - f.w / 2, 0, w, h);
        c.updateMatrixWorld();
        const back = at(half, 0, -half), front = at(half, 0, half), rim = at(half + 0.34, -0.4, half + 0.34), other = at(-half - 0.34, -0.4, half + 0.34);
        // Vorn liegt die Uhr über dem Rahmen des Felds, aber nie über einem Feld
        // Und die Stromanzeige rechts unten verdeckt kein Feld: Dafür rückt alles etwas nach links
        const shift = Math.min(f.y + f.h - 28 - front[1], f.y + f.h + 8 - rim[1]), side = f.dial ? Math.max(0, front[0] - f.dial) : 0, okay = other[0] - side > left && rim[0] < right && high.every(([bx, by, bz]) => at(bx * k, by * k, bz * k)[1] + shift > top);
        if (okay) { far = d; view = { key, pitch, distance: d, middle: h / 2 + shift, side, score: (back[0] - f.x - f.w / 2 + front[0] - f.x - f.w / 2) * (front[1] - back[1]) }; } else near = d;
      }
      if (view && view.score > (best?.score ?? 0)) best = view;
    }
    return (this.fit = best ?? { key, pitch: 0.6, distance: n * 2.4 + 2, middle: f.y + f.h / 2, side: 0 });
  }

  /** Erster Blick im Fotomodus: Farm, Drohne und Meridian ganz im Bild, bei jeder Feldgröße und Fensterform. Danach dreht man sich um dieselbe Mitte. */
  framePhoto() {
    this.resize();   // das Bild ist jetzt so groß wie das Fenster
    const boat = this.environment.meridian.boat, half = this.state.size / 2 + 0.3, points = [];
    boat.updateWorldMatrix(true, true);
    const b = new T.Box3().setFromObject(boat), low = -1 + 2 * 78 / this.height;   // unten liegt die Leiste mit den Knöpfen
    if (this.environment.station.visible) b.union(new T.Box3().setFromObject(this.environment.station));
    for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) points.push([x, T.MathUtils.clamp(y, 0, 4.2), z]);
    for (const x of [-half, half]) for (const z of [-half, half]) points.push([x, 0, z], [x, 1.2, z]);
    const c = new T.PerspectiveCamera(this.camera.fov, this.width / this.height, 0.5, 500), yaw = 0.16, pitch = 0.36, box = new T.Box3().setFromPoints(points.map((p) => new T.Vector3(...p)));
    const middle = this.look = box.getCenter(new T.Vector3());
    middle.y = -0.2;
    const v = new T.Vector3();
    let d = half;
    for (let i = 0; i < 80; i++, d *= 1.05) {
      c.position.set(middle.x + Math.sin(yaw) * Math.cos(pitch) * d, middle.y + Math.sin(pitch) * d, middle.z + Math.cos(yaw) * Math.cos(pitch) * d);
      c.lookAt(middle);
      c.updateMatrixWorld();
      if (points.every((p) => { v.set(...p).project(c); return Math.abs(v.x) < 0.93 && v.y < 0.9 && v.y > low && v.z < 1; })) break;
    }
    this.far = d; this.lens.frame(middle);
    Object.assign(this.orbit, { goalYaw: yaw, goalPitch: pitch, goalZoom: 1 });
  }

  moveCamera(dt, time) {
    const o = this.orbit, n = this.state?.size ?? 3, w = this.width, h = this.height, f = this.free;
    this.span = damp(this.span, n, 2.2, dt);
    const fit = this.frameField();
    if (this.mode === 'play' && !o.own) o.goalPitch = fit.pitch;
    o.yaw = damp(o.yaw, o.goalYaw, 9, dt);
    o.pitch = damp(o.pitch, o.goalPitch, 9, dt);
    o.zoom = damp(o.zoom, o.goalZoom, 9, dt);
    const s = this.span, k = 2 * Math.tan(this.camera.fov * Math.PI / 360);
    this.framed = damp(this.framed ?? 0, Number(this.mode === 'photo'), 3, dt);   // im Fotomodus um eine andere Mitte, siehe framePhoto
    // Wer selbst dreht, dreht sich um die Mitte des Felds, und das passt aus jeder Richtung ins Bild
    const turned = clamp(Math.abs(o.goalYaw) * 2 + Math.abs(o.goalPitch - fit.pitch) * 3 + Math.abs(o.goalZoom - 1) * 2, 0, 1), round = Math.max((s * 0.74 + 1.2) * h / f.h / k, (s * 1.14 + 0.7) * h / f.w / k) + s * 0.25;
    this.turned = damp(this.turned ?? 0, turned, 4, dt);
    const goal = this.mode === 'photo' && this.far ? this.far : fit.distance + (Math.max(round, fit.distance) - fit.distance) * this.turned;
    this.distance = damp(this.distance, goal, 4, dt);
    this.intro = damp(this.intro, 0, 1.5, dt);
    const sway = this.reduced ? 0 : 1;
    const yaw = o.yaw + Math.sin(time * 0.11) * 0.035 * sway + this.intro * 1.1;
    const pitch = clamp(o.pitch + Math.sin(time * 0.17) * 0.012 * sway - this.intro * 0.45, this.mode === 'photo' ? -0.55 : 0.08, 1.5);
    const d = this.distance * o.zoom * (1 + this.intro * 0.9);
    this.camera.position.set(Math.sin(yaw) * Math.cos(pitch) * d, Math.sin(pitch) * d,
      Math.cos(yaw) * Math.cos(pitch) * d);
    vector.set(0, 0, 0);
    const free = this.mode === 'photo' && this.framed > 0.97;   // im Fotomodus geht man frei umher, siehe lens.js
    if (this.mode === 'photo') this.lens.walk(dt, this.look); else this.lens.drift(dt, vector);
    if (this.look && this.framed > 0.001) { size3.copy(this.look).multiplyScalar(this.framed); vector.add(size3); this.camera.position.add(size3); }
    // Im Hauptmenü gleitet die Kamera dicht über dem Grund am Wrack entlang
    this.cinema = this.reduced ? Number(this.mode === 'menu') : damp(this.cinema, this.mode === 'menu' ? 1 : 0, 2.4, dt);
    this.visit = damp(this.visit ?? 0, this.mode === 'station' ? 1 : 0, 1.6, dt);
    const c0 = this.cinema, e = c0 * c0 * (3 - 2 * c0), z = envScale(s), t = time * 0.07 * sway;
    this.camera.position.lerp(size3.set((4.6 + Math.sin(t) * 1.6) * z, (2.0 + Math.sin(t * 1.7) * 0.35) * z, (9.4 + Math.cos(t) * 0.9) * z), e);
    vector.lerp(size3.set(((this.state?.stands != null ? -1.0 : -3.1) + Math.sin(t * 0.8) * 0.5) * z, 1.75 * z, -6 * z), e);
    const v = this.visit * this.visit * (3 - 2 * this.visit);
    if (v > 0.001) {
      // So weit weg, dass die ganze Station in jedes Fenster passt
      const [sx, sy, sz] = this.environment.summit, away = Math.max(2.05 / Math.tan(this.camera.fov * Math.PI / 360), 4.25 / Math.tan(this.camera.fov * Math.PI / 360) / (w / h)), a = -0.44 + 0.08 * Math.sin(time * 0.10) * sway;
      this.camera.position.lerp(size3.set((sx + 0.22 + Math.sin(a) * away) * z, (sy + 1.0) * z, (sz + Math.cos(a) * away) * z), v);
      vector.lerp(size3.set((sx + 0.22) * z, (sy - 1.12) * z, sz * z), v);
    }
    this.peek = damp(this.peek, Number(this.glance > 0), this.glance > 0 ? 2.1 : 3.4, dt);
    const g = this.peek * this.peek * (3 - 2 * this.peek);
    if (g > 0.001) {
      this.camera.position.lerp(size3.set((this.environment.meridian.focus[0] * 0.8 + 1.3) * z, (4.8 + this.environment.meridian.far * 0.35) * z, (this.environment.meridian.focus[2] + 9.6 + this.environment.meridian.far) * z), g);
      vector.lerp(size3.fromArray(this.environment.meridian.focus).multiplyScalar(z), g);
    }
    if (this.surface) this.ascent.film(this.surface, z, w / h, this.camera.position, vector);
    const yard = this.assembly?.film(z, w / h, this.camera.position, vector) ?? 0;   // der Bau der Station: ebenso
    const film = this.crossing ? this.crossing.film(z, w / h, this.camera.position, vector) : this.prologue?.active ? this.prologue.film(z, w / h, this.camera.position, vector) : 0;   // 1: Der Film bestimmt den Blick, 0: wieder wie immer
    if (free) { this.lens.clear(this.camera.position, dt, vector); this.aside = null; }
    else if (this.surface < 2.4 && !film) {
      this.loose = this.mode === 'play' && !yard && g < 0.01 ? damp(this.loose ?? 0, Number(this.lens.out), 5, dt) : 0;   // neben dem Feld: wie im Fotomodus an allem entlang   // um Felsen herum, aber weich, damit es beim Drehen nie ruckt
      const p = this.camera.position, raw = p.toArray();
      this.environment.keepClear(p);
      const goal = p.toArray().map((q, k) => (q - raw[k]) * (1 - yard));
      this.aside = this.aside ? this.aside.map((q, k) => damp(q, goal[k], 7, dt)) : goal;
      p.fromArray(raw.map((q, k) => q + this.aside[k] * (1 - this.loose)));
      if (this.loose > 0.02) this.lens.clear(p, dt, vector); else { this.loose = 0; this.lens.last = null; this.lens.blocked = false; }
    } else this.loose = 0;
    this.camera.lookAt(vector);
    const own = Math.max(this.turned, e, this.framed), mx = f.x + f.w / 2 - fit.side * (1 - own), my = fit.middle + (f.y + f.h / 2 + (1 - e) * h * 0.022 - fit.middle) * own;
    this.middle ??= [mx, my];
    this.middle = [damp(this.middle[0], mx, 5, dt), damp(this.middle[1], my, 5, dt)];
    // Im Hauptmenü rückt das Bild nach rechts, damit die Drohne nicht hinter Titel und Knöpfen schwebt. In schmalen Fenstern mehr
    this.camera.setViewOffset(w, h, w / 2 - this.middle[0] - e * w * clamp(0.13 + (1366 - w) * 0.00022, 0.13, 0.24), h / 2 - this.middle[1], w, h);
    if (this.mode === 'play' && !(e > 0.01 || v > 0.01 || g > 0.01 || film)) this.lens.follow(); else this.lens.hold = null;
    const close = free ? 1 - T.MathUtils.smoothstep(this.lens.sharp / this.far, 0.35, 0.85) : this.loose ? this.loose * (1 - T.MathUtils.smoothstep(this.lens.sharp / this.distance, 0.35, 0.85)) : 0;   // je näher man etwas ist, desto mehr zählt nur noch das
    this.shut = damp(this.shut ?? 0, close, 4, dt); this.camera.near = this.crossing ? this.crossing.near ?? 0.03 : 0.5 - Math.max(0.44 * this.shut, 0.3 * yard); this.camera.updateProjectionMatrix();
    this.scene.fog.density = (0.4 / (Math.max(d, this.framed * (this.far ?? 0) * 0.6) + 5)) * (1 - e) + e * 0.030 / z;
    if (QUALITY[this.level]?.rich) this.scene.fog.density *= 1.22;   // echtes Meer ist nie so klar wie Luft
    if (this.surface) this.scene.fog.density = T.MathUtils.lerp(this.scene.fog.density, 0.024 / z, T.MathUtils.smoothstep(this.surface, 0, 2));
    if (film) this.scene.fog.density = T.MathUtils.lerp(this.scene.fog.density, 0.026 / z, film);
    const mix = (a, b) => a + (b - a) * e;
    if (this.surface || film > 0.5) this.post.focus(0, 1e3, 1); else {
      const off = Math.hypot(this.lens.aim.x, this.lens.aim.z), lens = [mix(d - s * 0.85 - 0.8 - off, 1) * (1 - v), mix(d + s * 0.8 + 0.5 + off, 21 * z) + v * 12 * z, mix(d * 1.1 + 3, 26 * z)];
      if (QUALITY[this.level]?.rich) { lens[0] *= 0.5; lens[1] *= 1.7; lens[2] *= 2.6; }   // eine Kamera im Weitwinkel ist fast überall scharf. Mit viel Unschärfe sähe das Meer aus wie ein Modell
      if (this.shut > 0.001 && this.lens.sharp) { const at = this.lens.sharp, near = [at * 0.62 - 0.1, at * 1.45 + 0.5, at * 1.6 + 1.2]; lens.forEach((q, i) => { lens[i] = q + (near[i] - q) * this.shut; }); }
      if (yard) this.assembly.lens.forEach((q, i) => { lens[i] += (q * z - lens[i]) * yard; });
      this.post.focus(...lens);
    }
    this.post.shared.uShafts.value = mix(clamp(9 / (d + 2), 0.2, 0.9), 0.75);
    const r = QUALITY[this.level]?.rich ? Math.max(20, s * 0.8 + 2.2) : s * 0.8 + 2.2, c = this.sun.shadow.camera;   // auf der höchsten Stufe wirft auch alles ringsum Schatten
    this.sun.position.copy(SUN).multiplyScalar(r * 2.55);
    if (Math.abs(c.right - r) > 0.02) {
      const fine = QUALITY[this.level]?.rich; this.sun.shadow.bias = fine ? -0.0016 / r : -0.0006; this.sun.shadow.normalBias = fine ? 0.010 : 0.025;   // auch ein Kiesel soll noch seinen Schatten haben
      Object.assign(c, { left: -r, right: r, top: r, bottom: -r, near: 0.1, far: r * 5 });
      c.updateProjectionMatrix(); uniforms.uCone.value.set(0.5 / r, 1 / (c.far - c.near));
    }
  }

  cellAt(x, y) {
    const n = this.state.size, c = this.camera;
    vector.set(x / this.width * 2 - 1, 1 - y / this.height * 2, 0.5).unproject(c).sub(c.position);
    const t = (TOP + 0.1 - c.position.y) / vector.y;
    const cx = Math.floor(c.position.x + vector.x * t + n / 2), cy = Math.floor(n / 2 - (c.position.z + vector.z * t));
    return t > 0 && cx >= 0 && cy >= 0 && cx < n && cy < n ? { x: cx, y: cy, i: cy * n + cx } : null;
  }

  place(x, y) { const n = this.state.size; return [x - (n - 1) / 2, (n - 1) / 2 - y]; }

  /** Position eines Punkts auf dem Bildschirm (für schwebende Texte). */
  project(x, y, height) {
    const [wx, wz] = this.place(x, y);
    vector.set(wx, height, wz).project(this.camera);
    return [(vector.x + 1) / 2 * this.width, (1 - vector.y) / 2 * this.height];
  }

  // ---------------------------------------------------------------- Zustand
  apply(state) {
    const first = !this.state || this.state.reset !== state.reset, now = performance.now() / 1000;
    if (first || this.state.size !== state.size) {
      const old = first ? 0 : this.state.size, n = state.size;
      if (first) {
        for (const d of this.drones.values()) this.scene.remove(d.group);
        this.drones.clear();
        this.clock = null;
      }
      // Index hängt von der Größe ab: alles neu zuordnen
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const i = y * n + x, isNew = x >= old || y >= old;
        this.births[i] = isNew ? now + 0.1 + Math.hypot(x - n / 2, y - n / 2) * 0.09 : now - 10;
        this.kinds[i] = null;
      }
    }
    this.seen = first ? state.time : this.state.time;   // bis hierhin war die Zeit schon zu sehen
    if (first) this.refills.clear();
    this.state = { ...this.state, ...state };
    this.times.nodule = state.grow;   // das Upgrade „Nährstoffe“ verkürzt die Zeit
    if (this.clock === null) this.clock = state.time;
    const alive = new Set();
    for (const [id, x, y] of state.drones) {
      alive.add(id);
      let d = this.drones.get(id);
      if (!d) {
        d = { ...createDrone(id), x, y, queue: [], yaw: Math.PI, tilt: 0, born: now, dip: 0, bubbles: 0 };
        this.drones.set(id, d);
        this.scene.add(d.group);
      }
      d.goal = [x, y];
      d.gone = false;
    }
    for (const [id, d] of this.drones) if (!alive.has(id)) d.gone = true;
    for (const [id, ...move] of state.moves) this.drones.get(id)?.queue.push(move);
  }

  /** Aussehen der Drohnen, siehe look.js. Neu gebaut wird nur, was sich geändert hat. */
  dress(look, light, levels) {
    const changed = dress(look, levels);
    this.lamp.color.set(light);
    for (const [id, d] of this.drones) {
      if (changed) d.details.geometry = droneDetails();
      d.paint.color.set(hullColor(id));
    }
  }

  /** Was vom Meer durchs Bullauge auf den Stahl fällt: Farbe, wie hell es draußen ist (1: heller Tag) und der Schein eines Ausbruchs */
  seep() {
    const { water, sun } = this.environment.life, top = Math.max(...water) ** 0.55, [r, g, b] = [0.16, 0.62, 0.70].map((v, i) => Math.min(1, v * water[i] ** 0.55 / top ** 0.6)), ember = Math.min(1, uniforms.uEmber.value.w / 3.2);
    return { color: [r + (1 - r) * ember * 0.9, g + (0.42 - g) * ember * 0.9, b + (0.10 - b) * ember * 0.9], bright: clamp((0.3 * sun[0] + 0.6 * sun[1] + 0.1 * sun[2]) / 2.4, 0.12, 1.25), ember };
  }

  /** Zeigt die erste Drohne aus der Nähe in einem anderen Bild, solange das offen ist. null: wieder nur das Meer. Siehe studio.js */
  portrait(canvas) {
    this.studio?.close();
    this.studio = canvas ? new Studio(this, canvas, this.reduced) : null;
    this.due = 0;
    return this.studio;
  }

  effect([kind, x, y, text, tint]) {
    if (!this.state || x >= this.state.size || y >= this.state.size) return;
    const [wx, wz] = this.place(x, y);
    color.set(tint).convertSRGBToLinear();
    const c = color.clone();
    if (kind === 'ping') {
      for (let i = 0; i < 3; i++) this.ring(wx, 0.3, wz, c, this.state.size * 1.25, 1.4, i * 0.2);
      return;
    }
    const flash = kind === 'flash', amount = flash ? 12 : 9;
    if (kind === 'gain' && text.startsWith('+')) this.refill(y * this.state.size + x);
    for (let i = 0; i < amount; i++) {
      const a = Math.random() * 6.283, s = 0.4 + Math.random() * (flash ? 1.8 : 0.9);
      this.particles.spawn(wx, 0.3, wz, Math.cos(a) * s, 0.8 + Math.random() * 1.6, Math.sin(a) * s,
        0.6 + Math.random() * 0.6, 0.07 + Math.random() * 0.09, c.clone().multiplyScalar(1.8), 0.9, 0.5);
    }
    this.ring(wx, 0.12, wz, c, flash ? 1.5 : 1.1, 0.6);
    for (const d of this.drones.values()) {
      if (Math.hypot(d.x - x, d.y - y) >= 0.6) continue;
      d.dip = 1;
      if (flash) continue;
      for (let i = 0; i < 7; i++) {   // Fundstücke werden eingesaugt
        const a = i * 0.898 + Math.random(), r = 0.36;
        this.particles.spawn(wx + Math.cos(a) * r, 0.16, wz + Math.sin(a) * r, Math.cos(a) * -0.95 - Math.sin(a) * 0.9, 1.9, Math.sin(a) * -0.95 + Math.cos(a) * 0.9,
          0.42, 0.13, c.clone().multiplyScalar(3), 1);
      }
    }
  }

  /**
   * Nach der allerersten Ernte ist das Feld für den Server sofort wieder reif, damit collect() in Mission 2 nicht ins Leere greift.
   * Zu sehen ist es trotzdem richtig: Die Knollen sind weg, und erst wenn die Einführung zu Ende ist, wachsen neue nach.
   */
  refill(i) {
    const [kind, t0] = this.state.cells[i];
    this.refills.delete(i);
    if (kind === 'n' && t0 < this.seen - 1 && this.state.time - t0 >= this.times.nodule - 0.01) this.refills.set(i, { at: performance.now() / 1000, from: null });
  }

  refilled(i, now) {
    const r = this.refills.get(i);
    if (!r) return 1;
    if (r.from === null && (this.state.running ? now - r.at > 1.5 : now - r.at > 2.2 && !this.patient?.())) r.from = now;
    const part = r.from === null ? 0 : (now - r.from) / 2.4;
    if (part >= 1) this.refills.delete(i);
    return Math.min(1, part);
  }

  ring(x, y, z, tint, size, life, delay = 0) {
    let ring = this.rings.find((r) => !r.active);
    if (!ring) {
      if (this.rings.length >= 40) return;
      const material = new T.ShaderMaterial({ uniforms: { uColor: { value: new T.Color() }, uAlpha: { value: 0 } },
        vertexShader: RAY_VERTEX, fragmentShader: RING_FRAGMENT, transparent: true, depthWrite: false,
        blending: T.AdditiveBlending, side: T.DoubleSide });
      ring = { mesh: new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), material) };
      this.scene.add(ring.mesh);
      this.rings.push(ring);
    }
    ring.mesh.position.set(x, y, z);
    ring.mesh.material.uniforms.uColor.value.copy(tint);
    Object.assign(ring, { active: true, age: -delay, life, size });
  }

  // ------------------------------------------------------------------- Bild
  frame(dt, now) {
    if (!this.ready || this.exposing) return;   // siehe exposure.js
    // Schafft die Grafikkarte nicht einmal die unterste Stufe, bekommt sie nach jedem Bild eine Pause, so lang wie das Bild
    // gedauert hat. Sonst wartet alles andere auf sie, auch Editor und Knöpfe. Am Bild selbst ändert das nichts.
    this.owed += dt;
    if (this.drew) {
      this.drew = false;
      this.awake = now + dt;
      if (this.governor.tired && dt < 0.03 && ++this.quick > 90) this.governor.tired = false;
      else if (dt >= 0.03) this.quick = 0;
    }
    if (this.governor.tired && now < this.awake) return;
    const hidden = this.cover > 1, rate = hidden ? 10 : this.studio ? Math.min(this.limit || 60, 60) : this.cover ? Math.min(this.limit || 30, 30) : this.limit, limited = rate && !this.governor.tired;
    if (limited) {   // Wunsch des Spielers. Gemessen wird trotzdem jedes Bild des Bildschirms, sonst hielte die Automatik die Pausen für Ruckeln
      if (!hidden) this.adapt(dt);
      if (now < this.due - 0.003) return;
      this.due = Math.max(this.due + 1 / rate, now);
    }
    dt = this.owed;
    this.owed = 0;
    this.drew = !hidden;
    if (!limited) this.adapt(dt);
    const step = Math.min(dt, 0.05);
    uniforms.uTime.value += step;
    const time = uniforms.uTime.value;
    this.crossing?.advance(dt);
    if (this.prologue?.active) this.prologue.advance(dt);   // in echter Zeit, damit Ton und Texte auch auf langsamen Rechnern passen
    if (this.above) {   // über Wasser: nur diese eine Szene, der Meeresgrund wartet
      this.age += step;
      this.draw();
      return;
    }
    this.showChapter(step);
    this.moveCamera(step, time);
    const scale = envScale(this.span);
    this.wonders.update(step, time, scale, this.mode === 'play' && !this.cover && !this.visit, this.reduced, this.wonders.name ? [...this.drones.values()].filter((d) => d.group.visible).map((d) => [d.group.position.x / scale, d.group.position.y / scale, d.group.position.z / scale]) : []);
    this.surroundings.update(step, this.reduced, this.wonders.light);
    if (this.state) {
      this.tick(dt);
      this.drawDrones(step, now, time);
      this.drawCells(step, now, time);
      this.visitors.update(step, time, this.state.sea, this.state.sea?.item && this.tints[this.state.sea.item]);
    }
    for (const ring of this.rings) {
      if (!ring.active) continue;
      ring.age += step;
      const t = clamp(ring.age / ring.life, 0, 1), ease = 1 - (1 - t) ** 3;
      ring.mesh.visible = ring.age > 0 && t < 1;
      ring.mesh.scale.setScalar(Math.max(0.01, ring.size * ease));
      ring.mesh.material.uniforms.uAlpha.value = (1 - t) ** 1.6;
      ring.active = t < 1;
    }
    this.smoke(step, scale);
    this.environment.meridian.update(time, step, this.reduced);
    this.environment.meridian.spray(this.particles, step, scale, time);
    if (this.environment.meridian.touched) {   // sie hat aufgesetzt
      const m = this.environment.meridian, y = m.ground - 0.85; m.touched = false;
      for (const [a, b] of [[-1.8, 1.0], [1.9, 1.0], [-1.8, -1.0], [1.9, -1.0], [0, 0.4]]) this.dust(m.x + a, y, m.z + b, a ? 0.8 : 1.9, a ? 150 : 220, scale);
    }
    this.particles.update(step); if (this.silt) { this.silt.material.uniforms.uScale.value = this.particles.material.uniforms.uScale.value; this.silt.update(step); }
    this.ascent.update(this.surface, step, scale, time);
    this.residents.update(step, [...this.drones.values()].filter((d) => d.group.visible).map((d) => [d.group.position.x, d.group.position.z]), scale, this.reduced);
    this.environment.update(time, scale, step, this.state?.stands != null, this.camera);
    this.ascent.meet(this.surface, step, time);
    this.assembly?.update(step, scale, time);
    if (this.state?.yard) {
      this.environment.traces.set(this.state.yard);
      this.environment.traces.update(step, this.span / 2 / scale, scale, this.state.running && this.state.paused === null, this.reduced, (x, y, z) => this.dust(x, y, z, 0.32, 26, scale));
    }
    this.environment.still = this.reduced;
    if (this.prologue?.active) this.prologue.update(step, scale, time);
    this.crossing?.update(step, scale, time);
    this.environment.visit = this.visit > 0.002 ? this.visit : 0;
    if (hidden) return;
    if (this.studio) this.studio.frame(step, time); else this.draw();
  }

  /**
   * Wie viel vom Meer ein Fenster verdeckt: 0 nichts, 1 ein Fenster liegt abgedunkelt darüber, 2 alles. Dann läuft nur die
   * Bewegung weiter und die Grafikkarte ruht. Beim Aufdecken kommt noch im selben Bild ein frisches, deshalb flackert nichts.
   */
  hide(cover) {
    if (cover < this.cover) this.due = 0;
    this.cover = cover;
  }

  /** Zeichnet, was gerade zu sehen ist: den Meeresgrund oder die Szene über Wasser. */
  draw() {
    const top = this.above; uniforms.uBed.value = Number(!top); this.environment.skyMesh.material.uniforms.uOpen.value = Number(!this.ascent?.ceiling.visible);
    const yard = this.environment.meridian; if (QUALITY[this.level]?.rich && ((this.sweep = (this.sweep ?? 0) + 1) % 10 === 1 || yard?.fresh)) { if (yard) yard.fresh = false; this.polish(true); }   // was inzwischen dazukam
    if (!top) this.coarse?.update(this.camera, this.height * this.ratio);
    if (top) {
      top.update(this.reduced ? 3 : uniforms.uTime.value, top.clock ?? (this.reduced ? OVER.end : this.age), this.width / this.height);
      top.scale.value = this.particles.material.uniforms.uScale.value; top.before?.(this.width * this.ratio, this.height * this.ratio);
      this.post.focus(0, 1e7, 1);   // alles scharf, auch der Himmel: Mit einer Grenze davor verschwammen Blitz und Wolken
      this.post.shared.uShafts.value = 0; this.post.shared.uCrease.value = top.crease ?? 1;   // Schatten in Ecken: nicht dort, wo dichter Dunst davor hängt, sonst scheinen sie hindurch
      this.post.shared.uTint.value.setScalar(1);
    }
    else this.post.shared.uCrease.value = 1;
    uniforms.uCaustics.value = top ? 0 : 1;
    this.renderer.shadowMap.needsUpdate = this.turn++ % 2 === 0;   // Schatten in jedem zweiten Bild: sieht gleich aus und spart viel Arbeit
    const { haze } = this.wonders.eruption, spot = this.post.shared.uHaze.value; spot.w = 0;   // flimmerndes Wasser über einem Ausbruch
    if (haze.strength > 0 && !top) { vector.copy(haze.at).applyMatrix4(this.environment.group.matrixWorld).project(this.camera); const near = vector.z < 1; vector.multiplyScalar(0.5).addScalar(0.5); if (near) spot.set(vector.x, vector.y, 0.9 * this.environment.group.scale.x * this.camera.projectionMatrix.elements[5] / this.camera.position.distanceTo(eyeAt.copy(haze.at).applyMatrix4(this.environment.group.matrixWorld)), haze.strength); }
    this.post.shade(top ? null : this.sun);
    this.timer.measure(() => this.post.render(top?.scene ?? this.scene, top?.camera ?? this.camera));
  }

  /** Baut die Szene über Wasser und übersetzt ihre Shader nebenbei. Erfüllt sich, sobald sie ohne Ruckeln zu sehen sein kann. */
  async prepareAbove() {
    const fine = Boolean(QUALITY[this.level]?.rich); let photos = null;
    if (fine) { const { loadDaybreak } = await import('./daybreak.js'); photos = await loadDaybreak(this.renderer).catch(() => null); }
    if (this.horizon && Boolean(this.horizon.fine) !== (fine && Boolean(photos))) { this.horizon.done(); this.horizon = null; }   // die Stufe hat inzwischen gewechselt
    this.horizon ??= new Horizon(this.renderer, photos);
    this.horizon.moor(this.environment.meridian); this.ascent.dawn(this.horizon.fine);
    await this.compile(this.level, this.horizon.scene, this.horizon.camera);
  }

  /** Stimmung des Meers, part: wie weit man im Spiel ist, 0 bis 1 */
  setSea(part) {
    this.sea = part;
    if (this.prologue?.active || this.staged !== undefined) return;   // der Film spielt in seinem eigenen Abschnitt, danach gilt wieder der eigene
    this.surroundings.set(part);
    this.chapter = Math.min(CHAPTERS.length - 1, Math.round(part * CHAPTERS.length));
    if (this.environment.meridian.chapter === null) this.environment.meridian.set(this.chapter);
    this.residents.set(this.chapter);
  }

  /** Ein neuer Abschnitt verändert die Meridian. Damit das niemand verpasst, wartet es, bis kein Fenster mehr davor liegt, dann schaut die
      Kamera kurz hin. Jede Taste und jeder Klick holt sie sofort zurück. */
  showChapter(dt) {
    const { meridian } = this.environment, clear = !this.cover && !this.surface && this.staged === undefined && this.mode !== 'station';
    this.calm = clear ? (this.calm ?? 0) + dt : 0;
    if (this.chapter !== undefined && this.chapter !== meridian.chapter && this.calm > (this.mode === 'play' ? 1.2 : 0)) {
      const news = meridian.set(this.chapter);
      if (news && this.mode === 'play' && !this.reduced && (meridian.landing || performance.now() - this.touched > 2500)) this.glance = meridian.landing ? 10 : 4.6;
    }
    this.glance = this.mode === 'play' && !this.cover ? Math.max(0, this.glance - dt) : 0;
  }

  /** Die Sturmnacht des Films schon im Hauptmenü bauen und übersetzen, solange noch niemand darauf wartet */
  async warmPrologue() {
    const { Storm, chart } = await import('./storm.js');
    await chart();
    if (this.storm || this.prologue) return;
    await this.brew(); if (this.storm || this.prologue) return;
    this.storm = new Storm(this.renderer, this.stormy);
    this.storm.moor(this.environment.meridian);
    await this.compile(this.level, this.storm.scene, this.storm.camera, true);
  }

  /** Himmel und Schaum für den Sturm auf der höchsten Stufe */
  async brew() {
    const fine = Boolean(QUALITY[this.level]?.rich); this.stormy = null;
    if (fine) { const { loadTempest } = await import('./tempest.js'); this.stormy = await loadTempest(this.renderer).catch(() => null); }
    if (this.storm && Boolean(this.storm.fine) !== Boolean(this.stormy)) this.coolPrologue();
  }

  coolPrologue() { this.storm?.done(); this.storm = null; }

  /** Bereitet den Film am Anfang vor: Das Meer sieht dafür aus wie im ersten Abschnitt, auch wenn man ihn später noch einmal ansieht. */
  async preparePrologue() {
    const { Prologue } = await import('./prologue.js'); await this.brew();
    this.chapter = 0;
    this.restage(0);
    this.environment.parade = 'wait';
    this.prologue = new Prologue(this);
    await this.prologue.prepare();
  }

  endPrologue() {
    if (!this.prologue) return;
    this.prologue.end();
    this.prologue = null;
    this.environment.parade = null;
    this.restage(this.sea ?? 0);
  }

  /** Der Umzug an Tag 9: erst hinüber schwimmen (crossing.js), dann hinein (boarding.js). Ohne die Bilder dafür gibt es ihn nicht */
  async prepareMove() {
    const trip = this.trip = {}, late = (room) => { if (this.trip === trip) return false; if (room && room !== this.boarding) room.done(); return true; };   // Wer überspringt, solange noch geladen wird, darf den Film danach nicht doch noch bekommen
    const [{ Crossing }, { Boarding }] = await Promise.all([import('./crossing.js'), import('./boarding.js')]); if (late()) return false;
    const room = this.boarding ?? await Boarding.load(this.renderer).catch(() => null); if (late(room) || !room) return false; this.boarding = room;
    if (this.environment.meridian.chapter !== CHAPTERS.indexOf('counting')) this.rewind('counting');
    this.crossing = new Crossing(this); this.crossing.film(1, 16 / 9, new T.Vector3(), new T.Vector3());
    await this.compile(this.level); if (late()) return false; await this.compile(this.level, room.scene, room.camera); return !late();
  }
  /** Die Luke ist offen: ab jetzt spielt es drinnen */
  enter() { this.crossing?.end(); this.crossing = null; this.above = this.boarding; this.age = 0; }
  endMove() { this.trip = null; this.crossing?.end(); this.crossing = null; if (this.above === this.boarding) this.above = null; this.boarding?.done(); this.boarding = null; this.resume(); }

  /** Der Rundgang durch die fertige Station gleich nach dem Bau: hinschwimmen und Garten (stroll.js), dazwischen die Räume (visit.js) */
  async prepareStroll() {
    const [{ Stroll }, { Visit }] = await Promise.all([import('./stroll.js'), import('./visit.js')]); if (this.crossing) return true;
    const trip = this.trip = {}, late = (room) => { if (this.trip === trip) return false; if (room && room !== this.boarding) room.done(); return true; };
    const room = this.boarding ?? await Visit.load(this.renderer).catch(() => null); if (late(room) || !room) return false; this.boarding = room;
    const walk = new Stroll(this); await walk.load(this.renderer, room.base, room.index, room); if (late()) { walk.end(); return false; } this.crossing = walk; walk.film(1, 16 / 9, new T.Vector3(), new T.Vector3());
    await this.compile(this.level); if (late()) return false; room.open(walk.vista(this.renderer)); await this.compile(this.level, room.scene, room.camera); return !late();
  }
  /** Drinnen oder draußen? Der Rundgang wechselt zweimal */
  indoors(on) { if (on === (this.above === this.boarding && Boolean(this.boarding))) return; this.above = on ? this.boarding : null; }
  endStroll() { this.trip = null; this.crossing?.end(); this.crossing = null; if (this.above === this.boarding) this.above = null; this.boarding?.done(); this.boarding = null; }

  /** Der Bau der Station am Ende von Kapitel 2, siehe assembly.js. Er endet genau auf der Kamera, mit der man sie auch sonst ansieht */
  async prepareAssembly() {
    const { Assembly } = await import('./assembly.js');
    if (this.assembly) return;
    const film = this.building = new Assembly(this);
    await this.compile(this.level);
    if (this.building === film) this.assembly = film; else film.end();   // inzwischen übersprungen
  }
  endAssembly() { this.building = null; this.assembly?.end(); this.assembly = null; }

  /** Das Auftauchen spielt am Ende der ersten Reise. Sieht man es später noch einmal, liegt der Meeresgrund wieder da wie damals: kein Hof, keine
      Station, nichts vor der Kamera. rewind() stellt ihn so hin, resume() holt danach zurück, was vorher zu sehen war. */
  rewind(key = 'places') {
    const then = CHAPTERS.indexOf(key), { environment } = this;
    this.staged = environment.meridian.chapter ?? this.chapter ?? then; environment.parade = 'wait';
    if (this.staged !== then) this.restage(then / CHAPTERS.length);
  }

  resume() {
    if (this.staged === undefined) return;
    const now = this.staged; this.staged = undefined; this.environment.parade = null;
    if (this.environment.meridian.chapter !== now) this.restage(now / CHAPTERS.length);
    this.setSea(this.sea ?? 0);
  }

  /** Setzt das Meer ohne Übergang auf den Stand part */
  restage(part) {
    const { surroundings, environment, residents } = this;
    surroundings.index = environment.garden = environment.meridian.chapter = residents.chapter = null;
    surroundings.set(part);
    this.chapter = Math.min(CHAPTERS.length - 1, Math.round(part * CHAPTERS.length));
    environment.meridian.set(this.chapter);
    residents.set(this.chapter);
  }

  /** Wechselt über Wasser und wieder zurück auf den Meeresgrund. */
  showAbove(on) {
    this.above = on ? this.horizon : null;
    this.environment.meridian.soak(on);
    this.age = 0;
  }

  /** Spielzeit weiterlaufen lassen, leicht hinter dem Server her, damit nichts ruckelt. */
  tick(dt) {
    const s = this.state, pace = s.pace ?? 1, goal = s.running ? s.time - 0.07 * pace : s.time;
    if (s.running && s.paused === null) this.clock += dt * pace;
    const gap = goal - this.clock;
    if (Math.abs(gap) > pace) this.clock = goal;
    else this.clock += gap * Math.min(1, dt * 5);
    s.time += s.running && s.paused === null ? dt * pace : 0;
  }

  /**
   * Im Hauptmenü schwebt die Drohne neben den Schildern, in jedem Kapitel und jedem Fenster ganz zu sehen. Beim Abtauchen fliegt sie auf ihr Feld.
   * signs: Kasten der Schilder in Pixeln, siehe layout() in main.js
   */
  pose(d, dt, time, unit) {
    const c = this.camera, w = this.width, h = this.height, [left, top, right, bottom] = this.signs ?? [0, h * 0.4, w * 0.3, h * 0.8], sway = this.reduced ? 0 : 1;
    const beside = w - right, away = clamp(1.45 * unit / Math.min(360, w * 0.20 + 40, beside * 0.75), 3.2, 12), half = 0.74 * unit / away;   // so weit weg, dass sie gut in den Platz passt
    const px = Math.min(right + w * 0.022 + half, w - half), py = top + (bottom - top) * 0.30;
    c.updateMatrixWorld();
    const goal = vector.set(px / w * 2 - 1, 1 - py / h * 2, 0.5).unproject(c).sub(c.position), front = size3.set(0, 0, -1).applyQuaternion(c.quaternion);
    goal.multiplyScalar(away / goal.dot(front)).add(c.position);
    goal.y = Math.max(goal.y, 1.15);
    if (!d.stage || this.reduced) d.stage = goal.clone(); else d.stage.set(damp(d.stage.x, goal.x, 1.6, dt), damp(d.stage.y, goal.y, 1.6, dt), damp(d.stage.z, goal.z, 1.6, dt));
    const e = this.cinema * this.cinema * (3 - 2 * this.cinema), look = Math.atan2(-front.x, -front.z) + 0.95 + Math.sin(time * 0.31) * 0.16 * sway;   // schräg nach vorn, das Auge ist zu sehen
    const yaw = d.yaw + Math.atan2(Math.sin(look - d.yaw), Math.cos(look - d.yaw)) * e;
    d.group.position.lerp(goal.copy(d.stage).setY(d.stage.y + Math.sin(time * 1.1) * 0.045 * sway), e);
    d.group.rotation.y = yaw;
    if (this.cinema < 0.02) d.stage = null;
    return yaw;
  }

  drawDrones(dt, now, time) {
    const busy = this.state.running && this.state.paused === null, unit = this.height / (2 * Math.tan(this.camera.fov * Math.PI / 360));
    for (const [id, d] of this.drones) {
      if (!this.state.running) d.queue.length = 0;
      const speed = Number(steer(d, this.clock, dt, this.state.pace));
      if (d.gone && !d.queue.length) { this.scene.remove(d.group); d.paint.dispose(); d.mark.material.dispose(); this.drones.delete(id); continue; }
      d.body.rotation.z = damp(d.body.rotation.z, clamp(d.turn, -0.5, 0.5) * -0.7, 8, dt);
      d.tilt = damp(d.tilt, speed, 7, dt);
      d.dip = Math.max(0, d.dip - dt * 3.2);
      const [wx, wz] = this.place(d.x, d.y), grow = clamp((now - d.born) * 2.5, 0, 1);
      // Auf großen Feldern ist ein Feld nur wenige Pixel groß. Dort wird die Drohne größer, damit man sie überall gleich findet
      const pixels = unit / this.camera.position.distanceTo(vector.set(wx, 0.9, wz)), quiet = (1 - this.cinema) * (1 - this.visit) * (1 - (this.framed ?? 0)) * Number(!this.surface);   // nur im Spiel
      const big = d.big = 1 + (clamp(62 / pixels, 1, 1.75) - 1) * quiet;
      const dive = Math.sin(Math.PI * d.dip) * 0.16, sink = this.intro * 2.5;
      d.group.position.set(wx, 0.88 + (big - 1) * 0.36 + Math.sin(time * 1.5 + id * 2) * 0.035 - dive + sink, wz);
      d.group.rotation.y = d.yaw;
      d.group.scale.setScalar(Math.max(0.01, grow * big));
      d.body.rotation.x = d.tilt * 0.17 + dive * 0.8;
      if (this.surface && id === 0) this.ascent.escort(this.surface, d);
      const yaw = id === 0 && this.cinema > 0.004 ? this.pose(d, dt, time, unit) : d.yaw;
      d.beacon.visible = Math.sin(time * 4 + id) > 0.55;
      // Ist die Drohne klein im Bild, hilft ein Ring in ihrer Farbe beim Finden
      const alpha = (1 - T.MathUtils.smoothstep(pixels, 48, 78)) * quiet;   // auf Fotos stört er
      d.mark.visible = alpha > 0.01;
      d.mark.material.uniforms.uAlpha.value = alpha;
      d.mark.scale.setScalar(Math.max(1.5, 74 / pixels) / big);
      d.propeller.rotation.z += dt * (busy ? 10 + d.tilt * 26 : 2);
      if (d.tilt > 0.4 && Math.random() < dt * 14) {   // Der Schub wirbelt Sediment auf
        this.particles.spawn(wx + (Math.random() - 0.5) * 0.5, 0.16, wz + (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.5, 0.12,
          (Math.random() - 0.5) * 0.5, 1.5, 0.55, color.setRGB(0.42, 0.52, 0.5), 0.075, 0.1);
      }
      d.bubbles += dt * (1.5 + d.tilt * 22);
      while (d.bubbles > 1) {
        d.bubbles--;
        this.particles.spawn(wx - Math.sin(d.yaw) * 0.46, d.group.position.y, wz - Math.cos(d.yaw) * 0.46,
          (Math.random() - 0.5) * 0.3, 0.1, (Math.random() - 0.5) * 0.3, 0.8 + Math.random() * 0.9,
          0.03 + Math.random() * 0.05, color.setRGB(0.5, 0.95, 1), 0.55, 1.6);
      }
      const night = this.wonders.light.night[0];
      if (night > 0.3 && d.tilt > 0.3 && Math.random() < dt * 26 * night) {   // Nachts leuchtet das Plankton auf, das die Drohne aufwirbelt
        this.particles.spawn(wx - Math.sin(d.yaw) * 0.3 + (Math.random() - 0.5) * 0.7, 0.3 + Math.random() * 0.8, wz - Math.cos(d.yaw) * 0.3 + (Math.random() - 0.5) * 0.7,
          (Math.random() - 0.5) * 0.5, 0.1, (Math.random() - 0.5) * 0.5, 1.6 + Math.random() * 1.6, 0.06 + Math.random() * 0.07, color.setRGB(0.25, 1.5, 2.1), 0.9 * night, 0.1);
      }
      if (id === 0) {
        // Vor dem Greifer, sonst trifft ihn das Licht aus nächster Nähe und er wird reinweiß
        const at = d.group.position;
        this.lamp.position.copy(at).add(vector.set(Math.sin(yaw) * 0.42 * big, 0.12, Math.cos(yaw) * 0.42 * big));
        this.lamp.target.position.set(at.x + Math.sin(yaw) * 1.5, 0, at.z + Math.cos(yaw) * 1.5);
      }
    }
  }

  drawCells(dt, now, time) {
    const s = this.state, n = s.size, T0 = this.times, clock = this.clock;
    const batches = [this.tiles, this.nodules, this.drillBodies, this.drillBits, this.cores, this.beacons, this.bulbs,
      this.crystals, this.shells, this.lids, this.pearls];
    for (const b of batches) b.begin();
    const hover = this.hover = this.pointer ? this.cellAt(this.pointer.x, this.pointer.y) : null;
    const guest = rich.on && this.visitors?.size.chest > 0 && s.sea?.kind === 'chest' ? s.sea.x + s.sea.y * n : -1;   // Tiefsee: Wo die Truhe steht, macht das Feld ihr Platz
    for (let i = 0; i < n * n; i++) {
      const x = i % n, y = Math.floor(i / n), [wx, wz] = this.place(x, y);
      const [kind, t0, heat0, heatT, rate, freq] = s.cells[i];
      if (kind !== 'n' && this.kinds[i] && this.kinds[i] !== kind) this.onBuild?.();
      if (this.kinds[i] !== kind || (kind !== 'n' && kind !== 'b' && kind !== 'm' && this.stamps[i] !== t0)) {
        this.kinds[i] = kind;
        this.stamps[i] = t0;
        this.born ??= new Float64Array(CELLS);
        this.born[i] = now;
      }
      const rise = clamp((now - this.births[i]) / 0.7, 0, 1), up = 1 - (1 - rise) ** 3;
      if (rise <= 0) continue;
      const ty = (up - 1) * 1.4;
      const pop = clamp((now - this.born[i]) / 0.35, 0, 1), room = i === guest ? Math.max(0, 1 - this.visitors.size.chest * 1.6) : 1, spring = Math.max(1e-4, (1 - Math.pow(1 - pop, 3) * Math.cos(pop * 7)) * room);
      const age = Math.max(0, clock - t0);
      let gauge = -1, pips = 0, near = 0;
      const ring = color;

      if (kind === 'n') {
        const ripe = this.refills.size ? Math.min(clamp(age / T0.nodule, 0, 1), this.refilled(i, now)) : clamp(age / T0.nodule, 0, 1);
        for (const [k, [ox, oz, r, a, b]] of this.seeds[i].entries()) {
          const g = clamp(ripe * 1.6 - k * 0.15, 0, 1), size = r * (0.25 + 0.75 * g) * room;
          if (g <= 0 || room <= 0) continue;
          const glow = ripe >= 1 ? 1 : 0.35;
          this.nodules.add(wx + ox, ty + TOP + size * 0.62, wz + oz, a, b, 0, size, size * 0.8, size,
            color.setRGB(0.07 + 0.2 * glow, 0.08 + 0.1 * glow, 0.1 + 0.02 * glow));
        }
      } else if (kind === 'd') {
        const heat = clamp(heat0 + (clock - heatT) * rate * 100 / T0.drill, 0, 100), burnt = heat >= 100;
        const tint = burnt ? color.setRGB(0.12, 0.11, 0.11) : color.setRGB(1, 1, 1);
        this.drillBodies.add(wx, ty + TOP, wz, 0, 0, burnt ? 0.07 : 0, spring, spring, spring, tint);
        const pump = burnt ? -0.05 : Math.sin(time * 5 + i) * 0.028;
        const shake = heat > 80 && !burnt ? (Math.random() - 0.5) * 0.014 : 0;
        this.drillBits.add(wx + shake, ty + TOP + pump, wz + shake, 0, burnt ? 1 : time * (6 + heat * 0.06) + i, 0,
          spring, spring, spring, tint);
        if (burnt) color.setRGB(0.05, 0.02, 0.02);
        else heatColor(heat, color);
        if (heat > 80 && !burnt) color.multiplyScalar(0.75 + 0.45 * Math.sin(now * 14));
        this.cores.add(wx, ty + TOP, wz, 0, 0, 0, spring, spring, spring, color);
        gauge = burnt ? -1 : heat / 100;
        if (Math.random() < dt * (burnt ? 5 : heat > 70 ? 4 : 0.6)) {
          this.particles.spawn(wx, 0.3, wz, (Math.random() - 0.5) * 0.4, 0.5, (Math.random() - 0.5) * 0.4, 1.4,
            burnt ? 0.22 : 0.06, vectorColor(burnt), burnt ? 0.14 : 0.5, 0.8);
        }
      } else if (kind === 'c') {
        const ripe = clamp(age / T0.crystal, 0, 1), size = (0.35 + 0.65 * ripe) * spring;
        const pulse = ripe >= 1 ? 1 + 0.12 * Math.sin(time * 2 + freq * 1.5) : 0.32;
        color.copy(freqColors[freq]).multiplyScalar(pulse);
        this.crystals.add(wx, ty + TOP, wz, 0, i * 1.7, 0, size, size, size, color);
        gauge = ripe < 1 ? ripe : -1;
        pips = freq;
      } else if (kind === 'm') {
        const ripe = clamp(age / T0.mussel, 0, 1), large = (freq - 1) / 8;
        const size = (0.38 + 0.50 * large) * spring;   // auch die größte bleibt auf ihrem Feld
        for (const d of this.drones.values()) near = Math.max(near, 1 - Math.hypot(d.x - x, d.y - y) / 1.3);
        // Solange sie wächst, ist sie fast zu. Reif steht sie offen und regt sich langsam. Kommt eine Drohne, zieht sie sich zusammen
        const rest = i * 2.4, idle = this.reduced ? 0 : 0.10 * Math.sin(time * 0.36 + rest) + 0.05 * Math.sin(time * 0.83 + rest * 1.7);
        const open = ripe < 1 ? 0.05 + 0.10 * ripe : (0.74 + idle) * (1 - 0.62 * T.MathUtils.smoothstep(near, 0.05, 0.50));
        const gape = this.gape[i] = pop < 1 && ripe < 0.1 ? 0.05 : damp(this.gape[i], open, open < this.gape[i] ? 5 : 1.1, dt);
        const yaw = 0.16 * Math.sin(i * 12.9), back = DEEP / 2 * size, hx = wx - back * Math.sin(yaw), hz = wz - back * Math.cos(yaw), hy = ty + TOP + LOW * size;
        shellTone(large, color).multiplyScalar(0.72 + 0.28 * ripe);
        this.shells.add(hx, hy, hz, 0, yaw, 0, size, size, size, color);
        this.lids.add(hx, hy, hz, -gape, yaw, 0, size, size, size, color, 'YXZ');
        if (ripe > 0.3) {
          const pearl = size * (ripe - 0.3) / 0.7, out = PEARL[2] * size;
          this.pearls.add(hx + out * Math.sin(yaw), hy + PEARL[1] * size, hz + out * Math.cos(yaw), 0, 0, 0, pearl, pearl, pearl, vectorTint.setRGB(1, 1, 1));
        }
        gauge = ripe < 1 ? ripe : -1;
      } else {
        const load = clamp(age / T0.beacon, 0, 1), ready = load >= 1;
        const bob = Math.sin(time * 1.3 + i) * 0.04;
        this.beacons.add(wx, ty + TOP, wz, bob, time * 0.2, bob, spring, spring, spring, color.setRGB(1, 1, 1));
        const blink = ready ? 2.2 + Math.sin(now * 7) * 1.4 : 0.6;
        if (ready) color.setRGB(0.004 * blink, 0.25 * blink, 0.17 * blink); else color.setRGB(1.1, 0.07, 0.03);
        const size = spring * (ready ? 1.25 : 1);
        const high = 0.645 * spring, spin = time * 0.2;   // sitzt fest auf der Spitze des schwankenden Masts
        this.bulbs.add(wx - high * bob * Math.cos(spin), ty + TOP + high, wz + high * bob * (1 + Math.sin(spin)), 0, 0, 0, size, size, size, color);
        if (ready && Math.random() < dt * 0.9) this.ring(wx, 0.72, wz, color.clone().multiplyScalar(0.4), 1.5, 1.3);
        gauge = load;
        if (!ready) color.setRGB(0.1, 0.5, 0.55);
      }
      for (const d of this.drones.values()) near = Math.max(near, 1 - Math.hypot(d.x - x, d.y - y) / 1.3);
      const lit = hover?.i === i ? 1 : near * 0.75;
      this.glow[i] = damp(this.glow[i], lit, 10, dt);
      const k = this.tiles.n;
      this.tileState.setXYZ(k, this.glow[i], gauge, pips);
      this.tileColor.setXYZ(k, ring.r, ring.g, ring.b);
      const shade = 0.85 + ((x * 73 + y * 151) % 7) * 0.05;
      this.tiles.add(wx, ty, wz, 0, 0, 0, 1, 1, 1, vectorTint.copy(this.dark).multiplyScalar(shade));
    }
    this.posts.begin(); this.postLights.begin();
    const risen = this.prologue?.active ? this.prologue.field : 1, sunk = 1.5 * (1 - risen);
    const corner = this.span / 2 + 0.2, beat = 0.75 + 0.25 * Math.sin(time * 1.6), lamp = 1 - T.MathUtils.smoothstep(this.surface, 0, 0.8);   // beim Auftauchen schaut die Kamera dicht darüber hinweg, da blenden sie nur
    for (let i = 0; i < 4; i++) {
      const sx = i & 1 ? 1 : -1, sz = i & 2 ? 1 : -1;
      if (risen > 0) this.posts.add(sx * corner, -0.5 - sunk, sz * corner, 0, Math.atan2(sx, sz), 0, 1, 1, 1, vectorTint.setRGB(1, 1, 1));
      if (risen > 0) this.postLights.add(sx * corner, 0.385 - sunk, sz * corner, 0, 0, 0, lamp, lamp, lamp, s.running ? vectorTint.setRGB(0.5 * beat, 3 * beat, 2.6 * beat) : vectorTint.setRGB(3.4 * beat, 1.7 * beat, 0.4 * beat));
    }
    this.posts.end(); this.postLights.end();
    for (const b of batches) b.end();
    this.tileState.needsUpdate = this.tileColor.needsUpdate = true;
    const width = this.span + 0.22;
    this.base.scale.set(width, 1, width);
    this.base.position.y = -0.27 - 0.5 * (1 - risen);
    this.base.visible = risen > 0;
  }

  smoke(dt, scale) {
    for (const { top: v } of this.environment.vents) {
      if (Math.random() > dt * 9) continue;
      const hot = Math.random() < 0.35; if (QUALITY[this.level]?.rich) {   // dort steigt echter Rauch auf, siehe plume.js. Hier nur feine glühende Körner, die im Wasser gleich verlöschen
        for (let i = hot ? 4 : 1; i--;) this.particles.spawn((v.x + (Math.random() - 0.5) * 0.10) * scale, v.y * scale, (v.z + (Math.random() - 0.5) * 0.10) * scale, (Math.random() - 0.5) * 0.5, 0.7 + Math.random() * 1.3, (Math.random() - 0.5) * 0.5, 0.22 + Math.random() * 0.45, (0.010 + 0.016 * Math.random()) * scale, vectorTint.setRGB(7, 2.3, 0.5), 1, 0.4);
        continue;
      }
      this.particles.spawn(v.x * scale, v.y * scale, v.z * scale, (Math.random() - 0.5) * 0.3, 1.1,
        (Math.random() - 0.5) * 0.3, hot ? 1.4 : 4, (hot ? 0.12 : 1) * scale,
        hot ? vectorTint.setRGB(3, 0.9, 0.2) : vectorTint.setRGB(0.22, 0.34, 0.36), hot ? 0.9 : 0.10, 0.9);
    }
  }

  /** Aufgewirbelter Sand rund um etwas, das gerade aufsetzt. Platz und Radius in den Maßen der Umgebung */
  dust(x, y, z, r, count, scale) {
    if (rich.on) {   // richtige Schwaden: Sie quellen am Boden nach außen, steigen träge und hängen lange im Wasser
      this.silt ??= new Particles(this.scene, 2600, SILT_FRAGMENT, true); const { bright } = this.seep();
      for (let i = Math.ceil(count * 1.7); i--;) {
        const a = Math.random() * 6.283, q = r * (0.35 + Math.random() * 0.85), wild = Math.random(), out = (0.15 + 1.5 * wild * wild) * (0.35 + r) * scale, wide = Math.min(1, 0.32 + r * 0.55), tone = (0.55 + 0.45 * Math.random()) * bright;
        this.silt.spawn((x + Math.cos(a) * q) * scale, (y + Math.random() * 0.10 * r) * scale, (z + Math.sin(a) * q) * scale, Math.cos(a) * out, (0.10 + 0.55 * Math.random() ** 2) * scale * wide, Math.sin(a) * out,
          2.6 + Math.random() * 4.2, (0.30 + 0.75 * Math.random()) * scale * wide, color.setRGB(0.140 * tone, 0.262 * tone, 0.252 * tone), 0.10 + 0.22 * Math.random(), 0.035);
      }
      return;
    }
    for (let i = 0; i < count; i++) {
      const a = Math.random() * 6.283, q = r * (0.75 + Math.random() * 0.45), out = (0.3 + Math.random()) * (0.3 + r) * scale, wide = Math.min(1, 0.3 + r * 0.55);
      this.particles.spawn((x + Math.cos(a) * q) * scale, y * scale, (z + Math.sin(a) * q) * scale,
        Math.cos(a) * out, (0.15 + Math.random() * 0.5) * scale * wide, Math.sin(a) * out, 1.2 + Math.random() * 1.6, (0.35 + Math.random() * 0.6) * scale * wide, color.setRGB(0.42, 0.44, 0.36), 0.11, 0.05);
    }
  }

  /** Aktuelles Bild als PNG */
  photo() {
    this.turn = 0;
    this.draw();
    return new Promise((done) => { this.canvas.toBlob(done, 'image/png'); });
  }

  /** Werte des Felds unter dem Mauszeiger. */
  describe() {
    if (!this.hover || !this.state || this.mode !== 'play') return null;
    const c = this.state.cells[this.hover.i];
    if (!c) return null;
    const [kind, t0, heat0, heatT, rate, freq] = c, age = Math.max(0, this.clock - t0), t = this.times;
    const rest = (total) => Math.max(0, total - age);
    const wait = (total, done) => (rest(total) > 0.05 ? tr(`noch ${rest(total).toFixed(1).replace('.', ',')} s`, `${rest(total).toFixed(1)} s left`) : done);
    const result = { ...this.hover };
    if (kind === 'n') return { ...result, title: tr('Manganknollen', 'Manganese nodules'), info: wait(t.nodule, tr('bereit', 'ready')) };
    if (kind === 'c') return { ...result, title: tr(`Kristall, Frequenz ${freq}`, `Crystal, frequency ${freq}`), info: wait(t.crystal, tr('reif', 'ripe')) };
    if (kind === 'm') return { ...result, title: tr(`Muschel, Größe ${freq}`, `Mussel, size ${freq}`), info: wait(t.mussel, tr('reif', 'ripe')) };
    if (kind === 'b') return { ...result, title: tr('Funkboje', 'Radio buoy'), info: wait(t.beacon, tr('Signal empfangen', 'signal received')) };
    const heat = clamp(heat0 + (this.clock - heatT) * rate * 100 / t.drill, 0, 100);
    if (heat >= 100) return { ...result, title: tr('Bohrer', 'Drill'), info: tr('durchgebrannt', 'burnt out') };
    const ore = Math.floor(age * age / 10 * 2 ** (this.state.levels.drills - 1));
    return { ...result, title: tr('Bohrer', 'Drill'), info: `${Math.round(heat)} °C, ${ore} ${tr('Erz', 'ore')}` };
  }
}

const vectorTint = new T.Color();
function vectorColor(burnt) { return burnt ? vectorTint.setRGB(0.5, 0.4, 0.35) : vectorTint.setRGB(0.6, 1, 1.1); }
