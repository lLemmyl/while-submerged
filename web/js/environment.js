// Die Umgebung rund um das Spielfeld: Landschaft, Riff, Tiere, das gesunkene U-Boot und später die Station.
import * as T from '../vendor/three.js';
import { Lane } from './lanes.js';
import { BERTHS, Meridian } from './meridian.js';
import { random, weld } from './models.js';
import { anemone, brain, branching, fish, grass, kelp, manta, rock, sponge, starfish, table, whale }
  from './nature.js';
import { Station, TOP } from './station.js';
import { Traces } from './traces.js';
import { SKY_FRAGMENT, SNOW_FRAGMENT, SNOW_VERTEX, WHALE, seaMaterial, uniforms } from './shaders.js';

const CLEAR = 5.6;   // Radius, der für das Spielfeld frei bleibt (bei Skalierung 1)
const WRECK = BERTHS[0].at, STATION = [4.05, -9.75];
// Hier wächst nichts: U-Boot mit seinem Hof, Station, Sicht der Kamera von vorn (x, z, Radius)
// Hier wohnen Tiere (siehe residents.js), dort räumen Korallen, Gras und Steine den Platz (x, z, Radius)
const ANEMONES = [[2.0, -5.5, 1.35], [-5.75, -3.5, 1.2], [6.35, -0.9, 1.45]];   // mit Clownfischen (x, z, Größe)
const HOMES = [...ANEMONES.map(([x, z]) => [x, z, 0.75]), [5.35, -5.7, 1.25], [3.95, -6.45, 1.3], [4.0, -5.05, 0.9], [6.0, -3.1, 1.0], [-5.75, -1.9, 0.65], [4.8, 3.0, 0.55], [5.5, 2.95, 0.55], [6.0, 3.1, 0.55], [-5.2, 1.2, 0.5], [-5.7, 1.05, 0.5], [-6.1, 1.15, 0.55]];
const PLOT = [[STATION[0] - 2.3, STATION[1] + 0.9, 1.5], [...STATION, 2.6], [STATION[0] + 2.4, STATION[1] + 0.9, 1.7], [STATION[0] + 0.2, STATION[1] + 1.9, 1.5]];   // auf dem Bauplatz der Station wächst auch nichts
const VIEW = [[-5.6, -5.3, 1.9], [-3.1, -5.1, 1.9], [-1.0, -6.1, 1.3], [0.4, -7.6, 1.0]];   // vor der Meridian wächst nichts Hohes, sonst verdeckt es sie
const LANE = [[6.7, 8.9, 2.0]];   // hier gleitet die Kamera im Hauptmenü entlang, ein Blatt vor der Linse wäre ein riesiger Zacken im Bild
const KEEP = [[...WRECK, 3.4], [WRECK[0] - 0.9, WRECK[1] + 2.4, 2.1], [WRECK[0] + 2.0, WRECK[1] + 2.9, 1.9], [WRECK[0] + 4.4, WRECK[1] + 1.8, 1.4], [5.0, -10.6, 3.9], [0, 13, 4.5], [-9.5, -10, 1.6], [-12, -8.4, 1.2], [10.5, -13, 1.8]];
// Hier steht etwas: der Hof mit dem neuen Liegeplatz, Lager und Geräte rund ums Feld bei jeder Feldgröße [links, hinten, rechts, vorn]. Was dort wachsen würde, rückt nach außen
const USED = [[0.8, -13.2, 6.2, -9.0], [-9.6, -6.95, -5.8, -6.2], [-1.0, -13.4, 1.0, -12.0], [1.45, -13.5, 2.05, -12.9], [-5.9, -8.4, 3.45, -4.6], [-7.2, -12.0, 0.2, -8.4], [-0.3, -11.7, 1.2, -10.2], [-4.75, -4.7, 4.5, 4.0], [4.4, -3.2, 5.55, 2.1], [-5.35, -0.6, -4.7, 0.05], [5.5, 0.1, 6.1, 0.8]];
const dummy = new T.Object3D();
const smooth = T.MathUtils.smoothstep, clamp = T.MathUtils.clamp;
const standard = (o) => new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, ...o });

function height(x, z) {
  const r = Math.hypot(x, z), out = smooth(r, CLEAR, CLEAR + 12);
  const hills = Math.sin(x * 0.23 + 1) * Math.cos(z * 0.19) * 0.9 + Math.sin(x * 0.07 - z * 0.09) * 1.6
    + Math.sin(x * 0.51 + z * 0.33) * Math.sin(z * 0.47 - x * 0.2) * 0.45;
  const small = Math.sin(x * 0.9 + Math.sin(z * 0.7)) * Math.sin(z * 0.8) * 0.09 + Math.sin(x * 1.9 - z * 1.3) * 0.025;
  const ridge = smooth(r, 22, 42) * (2.5 + 5 * Math.max(0, Math.sin(Math.atan2(z, x) * 3 + 0.6) * Math.sin(r * 0.16)));
  return -0.55 + hills * out + small * smooth(r, 2, 8) + Math.max(0, r - 16) * 0.06 + ridge;
}

/** Verteilt Instanzen im Ring um das Spielfeld. `clump` bildet Grüppchen. */
function scatter(mesh, count, near, far, rnd, place, { clump = 0, spread = 1, free = 1, start = 0, arc = [0, Math.PI * 2] } = {}) {
  let cx = 0, cz = 0;
  for (let i = start; i < count; i++) {
    let x, z, tries = 0;
    do {
      if (!clump || i % clump === 0 || tries > 8) {
        const a = arc[0] + rnd() * (arc[1] - arc[0]), r = near + (far - near) * Math.pow(rnd(), 1.3);
        cx = x = Math.cos(a) * r; cz = z = Math.sin(a) * r;
      } else {
        const a = rnd() * 6.28, r = Math.sqrt(rnd()) * spread;
        x = cx + Math.cos(a) * r; z = cz + Math.sin(a) * r;
      }
    } while (tries++ < 30 && (Math.hypot(x, z) < near || KEEP.some(([kx, kz, r]) => Math.hypot(x - kx, z - kz) < r * free)));
    dummy.position.set(x, height(x, z), z);
    dummy.rotation.set(0, rnd() * 6.28, 0);
    dummy.scale.setScalar(1);
    place(dummy, i, Math.hypot(x, z));
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.frustumCulled = false;
  return mesh;
}

/** Zeichnet nur die Instanzen, die im Bild sind. `since` je Instanz: ab welchem Bewuchs (0 bis 1, siehe grow) sie da ist. Was neu ist, wächst heran. */
class Crowd {
  constructor(mesh) {
    this.mesh = mesh;
    this.count = mesh.count;
    this.matrices = mesh.instanceMatrix.array.slice();
    this.colors = mesh.instanceColor?.array.slice();
    this.last = new Uint16Array(this.count);
    this.shown = -1;
    this.since = mesh.userData.since;
    this.alive = mesh.userData.alive;   // wächst: Tang, Gras, Korallen. Steine liegen schon immer da
    this.size = new Float32Array(this.count).fill(1);
    mesh.geometry.computeBoundingSphere();
    const { center, radius } = mesh.geometry.boundingSphere, m = new T.Matrix4();
    this.spheres = Array.from({ length: this.count }, (_, i) => {
      m.fromArray(this.matrices, i * 16);
      return new T.Sphere(center.clone().applyMatrix4(m), radius * m.getMaxScaleOnAxis() + 0.5);
    });
  }

  /** level: wie dicht das Riff bewachsen ist, 0 bis 1 */
  grow(level) {
    if (!this.since || level === this.level) return;
    this.level = level;
    for (let i = 0; i < this.count; i++) {
      const before = -0.92 + 0.80 * ((i * 0.618) % 1);   // unter null: das Meer, bevor es das alte Boot überwachsen hat, siehe prologue.js
      this.size[i] = this.since[i] > 0 ? smooth(level, this.since[i] - 0.05, this.since[i]) : this.alive && level < 0 ? smooth(level, before, before + 0.12) : 1;
    }
    this.shown = -1;
  }

  update(frustum) {
    let n = 0, same = true;
    for (let i = 0; i < this.count; i++) {
      if (!this.size[i] || !frustum.intersectsSphere(this.spheres[i])) continue;
      if (this.last[n] !== i) { this.last[n] = i; same = false; }
      n++;
    }
    if (same && n === this.shown) return;
    this.shown = this.mesh.count = n;
    this.mesh.visible = n > 0;
    const { instanceMatrix, instanceColor } = this.mesh;
    for (let k = 0; k < n; k++) {
      const i = this.last[k];
      for (let j = 0; j < 16; j++) instanceMatrix.array[k * 16 + j] = this.matrices[i * 16 + j] * (j < 12 ? this.size[i] : 1);
      if (instanceColor) for (let j = 0; j < 3; j++) instanceColor.array[k * 3 + j] = this.colors[i * 3 + j];
    }
    instanceMatrix.needsUpdate = true;
    if (instanceColor) instanceColor.needsUpdate = true;
  }
}
const frustum = new T.Frustum(), view = new T.Matrix4();

// Pflanzen wiegen sich in der Strömung; `k` ist die Stärke
const sway = (k, head = '') => /* glsl */`
  { float h = position.y; vec3 root = vec3(instanceMatrix[3]);
    float gust = sin(uTime * 0.7 + root.x * 0.45 + root.z * 0.3) + 0.45 * sin(uTime * 1.9 + root.x * 1.7 + h * 2.0);
    transformed.x += gust * ${k} * h * h; transformed.z += cos(uTime * 0.6 + root.z * 0.5 + h * 1.1) * ${k} * 0.7 * h * h; }
  ${head}`;
const TIP = { vertexHead: 'varying float vTip;', fragmentHead: 'varying float vTip;' };

/**
 * Schiebt einen Punkt weich um Hindernisse herum: eiförmige Körper { at, r, turn, k }, k = wie sehr sie gerade da sind.
 * Je weiter weg, desto weniger ändert sich, deshalb gibt es nirgends einen Sprung.
 */
export function around(p, solids, margin = 0, sharp = 4) {
  for (const { at, r, turn = 0, k = 1 } of solids) {
    if (!k) continue;
    const x = p[0] - at[0], y = p[1] - at[1], z = p[2] - at[2], c = Math.cos(turn), s = Math.sin(turn);
    const d = Math.max(1e-3, Math.hypot((x * c - z * s) / (r[0] + margin), y / (r[1] + margin), (x * s + z * c) / (r[2] + margin)));
    if (d > 2.5) continue;
    const f = 1 + ((d ** sharp + 1) ** (1 / sharp) / d - 1) * k;
    p[0] = at[0] + x * f; p[1] = at[1] + y * f; p[2] = at[2] + z * f;
  }
  return p;
}

const TWICE = Math.PI * 4;
export class Environment {
  constructor(scene) {
    this.group = new T.Group();
    scene.add(this.group);
    const rnd = random(11);
    this.lanes = []; this.due = new Set();   // Bahnen der Tiere, siehe lanes.js
    this.movers = [];            // Boote, die sich gerade bewegen, siehe prologue.js: Alle Tiere machen ihnen Platz
    this.solids = [];            // woran Fische vorbeischwimmen und wovor die Kamera ausweicht, siehe around()
    this.sky(scene);
    this.ground();
    this.rocks(rnd);
    this.plants(rnd);
    this.reef(rnd);
    for (const mesh of this.group.children.filter((m) => m.isInstancedMesh)) {
      const since = mesh.userData.since ??= new Float32Array(mesh.count), m = mesh.instanceMatrix.array;
      this.clear(mesh);
      for (let i = mesh.userData.keep ?? 0; i < mesh.count; i++) if ([...HOMES, ...PLOT, ...(mesh.userData.tall ? VIEW : []), ...(mesh.userData.kelp ? LANE : [])].some(([x, z, r]) => Math.hypot(m[i * 16 + 12] - x, m[i * 16 + 14] - z) < r)) since[i] = 9;
    }
    this.crowds = this.group.children.filter((m) => m.isInstancedMesh).map((m) => new Crowd(m));
    this.garden = this.goal = null;
    this.lush = 1;               // auf schwachen Rechnern wächst das Riff nicht ganz so dicht, das setzt scene.js
    this.vents();
    this.wreck();
    this.fish(rnd);
    this.giants();
    this.jellies(rnd);
    this.snow(rnd);
  }

  /** Räumt die belegten Plätze: Pflanzen und Steine rücken vom Feld weg nach außen, bis nichts mehr im Weg ist. Kies darf bleiben, er liegt im Sand. */
  clear(mesh) {
    const m = mesh.instanceMatrix.array, g = mesh.geometry, all = [...HOMES, ...PLOT, ...(mesh.userData.tall ? VIEW : [])];
    g.computeBoundingBox();
    const wide = Math.max(g.boundingBox.max.x, -g.boundingBox.min.x, g.boundingBox.max.z, -g.boundingBox.min.z) * 0.85;
    if (mesh.count === 900) return;
    for (let i = mesh.userData.keep ?? 0; i < mesh.count; i++) {
      const o = i * 16, r = wide * Math.hypot(m[o], m[o + 1], m[o + 2]), used = (x, z) => USED.some(([a, b, c, d]) => x > a - r && x < c + r && z > b - r && z < d + r);
      let x = m[o + 12], z = m[o + 14];
      if (!used(x, z)) continue;
      const far = Math.hypot(x, z), step = 1 + 0.15 / far, was = height(x, z), solid = this.solids.find(({ at }) => at[0] === x && at[2] === z);
      for (let k = 0; k < 90 && (used(x, z) || all.some(([a, b, q]) => Math.hypot(x - a, z - b) < q)); k++) { x *= step; z *= step; }
      m[o + 12] = x; m[o + 14] = z; m[o + 13] += height(x, z) - was;
      if (solid) solid.at = [x, m[o + 13], z];
    }
  }

  sky(scene) {
    const sky = this.skyMesh = new T.Mesh(new T.SphereGeometry(140, 32, 20), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false, fragmentShader: SKY_FRAGMENT, uniforms: { uTime: uniforms.uTime, tCaustic: uniforms.tCaustic, uWater: { value: new T.Vector3(1, 1, 1) } },
      vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    }));
    // Zuletzt von allem Undurchsichtigen: Dann rechnet es nur die Pixel, die nichts anderes verdeckt. Es schreibt keine
    // Tiefe und liegt hinter allem, das Bild bleibt also gleich, nur viel Arbeit fällt weg.
    sky.renderOrder = 2;
    scene.add(sky);
  }

  ground() {
    const n = 176, g = new T.PlaneGeometry(2, 2, n, n).rotateX(-Math.PI / 2), p = g.attributes.position;
    const spread = (v) => Math.sign(v) * (Math.abs(v) * 22 + Math.abs(v) ** 3 * 63);   // innen feiner als außen
    for (let i = 0; i < p.count; i++) {
      const x = spread(p.getX(i)), z = spread(p.getZ(i));
      p.setXYZ(i, x, height(x, z), z);
    }
    g.computeVertexNormals();
    const mesh = new T.Mesh(g, seaMaterial(new T.MeshStandardMaterial({ roughness: 0.92 }), { relief: true, caustics: '1.15', uniforms: { uHollow: this.hollow = { value: 0 } }, vertexHead: 'varying vec3 vPart;', vertex: 'vPart = position;', fragmentHead: 'varying vec3 vPart; uniform float uHollow;', fragment: /* glsl */`
      {
        vec2 p = vWorld.xz; const mat2 R = mat2(0.6, 0.8, -0.8, 0.6);
        float wide = texture2D(tSand, p * 0.023 + 0.3).a, soft = texture2D(tSand, p * 0.071).a;
        vec4 a = texture2D(tSand, p * 0.16), b = texture2D(tSand, R * p * 0.21 + 0.4);
        float k = smoothstep(0.42, 0.58, wide);
        vec2 slope = mix(a.rg - 0.5, (b.rg - 0.5) * R, k);
        float h = mix(a.b, b.b, k), calm = smoothstep(0.25, 0.6, soft);
        vec3 stone = nw; vec2 rock = rockRelief(vWorld * 0.22, stone, 1.5);
        float bare = smoothstep(0.86, 0.72, nw.y + (rock.x - 0.5) * 0.18);
        // Die Mulde, in der die Meridian im ersten Kapitel lag: dunkler Grund, aufgeworfener Rand, Schleifspuren vom Kiel und Rost
        vec2 off = vPart.xz - vec2(${WRECK[0].toFixed(2)}, ${WRECK[1].toFixed(2)}), bed = vec2(dot(off, vec2(${Math.cos(BERTHS[0].turn).toFixed(4)}, ${(-Math.sin(BERTHS[0].turn)).toFixed(4)})), dot(off, vec2(${Math.sin(BERTHS[0].turn).toFixed(4)}, ${Math.cos(BERTHS[0].turn).toFixed(4)})));
        float lay = length(bed / vec2(3.45, 1.02)) + (a.b - 0.5) * 0.30 + (soft - 0.5) * 0.30, sunk = uHollow * smoothstep(1.0, 0.45, lay), wall = uHollow * smoothstep(0.42, 0.75, lay) * smoothstep(1.02, 0.80, lay), lip = uHollow * smoothstep(0.90, 1.06, lay) * smoothstep(1.42, 1.14, lay);
        vec2 outward = normalize(bed / vec2(11.9, 1.04) + 1e-4); outward = vec2(outward.x * ${Math.cos(BERTHS[0].turn).toFixed(4)} + outward.y * ${Math.sin(BERTHS[0].turn).toFixed(4)}, -outward.x * ${Math.sin(BERTHS[0].turn).toFixed(4)} + outward.y * ${Math.cos(BERTHS[0].turn).toFixed(4)});
        float keel = sunk * smoothstep(0.10, 0.03, abs(abs(bed.y + 0.05 * sin(bed.x * 2.3)) - 0.34));
        nw = normalize(nw + vec3(outward.x, 0.0, outward.y) * (lip * 0.55 - wall * 0.75) + vec3(0.0, 0.0, keel * 0.25));
        nw = normalize(nw - vec3(slope.x, 0.0, slope.y) * mix(1.0, 2.6, calm));
        nw = normalize(mix(nw, stone, bare));
        vec3 sand = mix(vec3(0.085, 0.074, 0.056), vec3(0.250, 0.212, 0.152), clamp(h * 1.15 + (soft - 0.5) * 0.7, 0.0, 1.0));
        float algae = smoothstep(0.50, 0.76, wide + (h - 0.4) * 0.25 + (soft - 0.5) * 0.5);
        sand = mix(sand, vec3(0.030, 0.050, 0.030) * (0.6 + h), algae * 0.8);
        sand *= 1.0 - 0.42 * sunk + 0.30 * lip; sand = mix(sand, vec3(0.115, 0.045, 0.020) * (0.5 + h), sunk * smoothstep(0.52, 0.70, b.b + soft * 0.25) * 0.75); sand *= 1.0 - 0.35 * keel;
        vec3 cliff = mix(vec3(0.045, 0.055, 0.060), vec3(0.16, 0.15, 0.13), rock.x * rock.x);
        diffuseColor.rgb = mix(sand, cliff, bare);
        roughnessFactor = mix(0.9, 0.75, bare);
        // Feine Quarzkörner blitzen im bewegten Licht
        float grain = texture2D(tSand, p * 1.9).b;
        totalEmissiveRadiance += vec3(0.5, 0.75, 0.7) * pow(max(grain, 0.0), 14.0) * (1.0 - bare) * caustic(vWorld).g * 0.5;
      }` }));
    mesh.receiveShadow = true;
    mesh.renderOrder = 1;   // nach Steinen, Pflanzen und Spielfeld: Was davor steht, muss der Boden nicht mehr ausrechnen
    this.group.add(mesh);
  }

  rocks(rnd) {
    this.height = height;
    this.stone = { relief: true, fragment: /* glsl */`
      {
        float up = nw.y;
        vec2 r = rockRelief(vWorld * 0.31, nw, 1.7), f = rockRelief(vWorld * 1.1, nw, 0.8);
        float h = r.x * 0.7 + f.x * 0.3;
        vec3 c = diffuseColor.rgb * mix(0.35, 1.9, h * h) * (0.75 + 0.5 * r.y);
        // Krusten aus Kalkalgen und Bewuchs, Sand auf den Flächen obenauf
        float crust = smoothstep(0.56, 0.66, texture2D(tSand, vWorld.xz * 0.19 + vWorld.y * 0.23).a) * smoothstep(-0.2, 0.4, up);
        vec3 tone = mix(vec3(0.30, 0.085, 0.150), vec3(0.36, 0.17, 0.050), smoothstep(0.4, 0.6, texture2D(tSand, vWorld.zx * 0.06).a));
        c = mix(c, tone * (0.4 + h), crust * 0.72);
        float moss = smoothstep(0.50, 0.75, up + (f.x - 0.5) * 0.5) * smoothstep(0.40, 0.60, texture2D(tSand, vWorld.xz * 0.11).a);
        c = mix(c, vec3(0.060, 0.120, 0.045) * (0.5 + f.x), moss * 0.8);
        float dust = smoothstep(0.80, 0.97, up + (0.5 - h) * 0.35);
        c = mix(c, vec3(0.19, 0.165, 0.12), dust * 0.75);
        diffuseColor.rgb = c;
        roughnessFactor = 0.95 - 0.35 * crust;
      }` };
    const material = seaMaterial(new T.MeshStandardMaterial({ roughness: 0.85 }), this.stone);
    const tones = ['#5c5a56', '#6b6252', '#4b5254'].map((c) => new T.Color(c));
    for (let kind = 0; kind < 5; kind++) {
      const large = kind < 3, count = large ? 24 : 46;
      const mesh = new T.InstancedMesh(weld(rock(kind * 4 + 2, large ? 15 : 7)), material, count);
      scatter(mesh, count, large ? CLEAR + 3.2 : CLEAR + 0.7, large ? 40 : 26, rnd, (o, i, r) => {
        const s = large ? (0.5 + Math.pow(rnd(), 2) * 2.4) * (r > 13 ? 1.7 : 0.62) : 0.10 + Math.pow(rnd(), 2.5) * 0.55;
        o.scale.set(s * (0.8 + rnd() * 0.7), s * (0.6 + rnd() * (r > 15 ? 1.5 : 0.5)), s);
        o.rotation.set(rnd() * 0.5 - 0.25, rnd() * 6.28, rnd() * 0.5 - 0.25);
        o.position.y -= s * 0.12;
        mesh.setColorAt(i, tones[Math.floor(rnd() * 3)]);
        if (large && s > 0.7) this.solids.push({ at: o.position.toArray(), r: o.scale.toArray().map((v) => v * 1.02), turn: o.rotation.y });
      }, large ? {} : { clump: 6, spread: 1.6 });
      mesh.castShadow = !large;
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }
    // Kies und Muschelbruch
    const pebbles = new T.InstancedMesh(weld(rock(9, 2)), material, 900), tint = new T.Color();
    scatter(pebbles, 900, CLEAR - 1.2, 22, rnd, (o, i) => {
      const s = 0.02 + Math.pow(rnd(), 3) * 0.11;
      o.scale.set(s * 1.3, s * 0.7, s);
      pebbles.setColorAt(i, tint.setHSL(0.08 + rnd() * 0.08, 0.15, 0.12 + rnd() * 0.26));
    }, { clump: 18, spread: 1.4, free: 0.5 });
    pebbles.receiveShadow = true;
    this.group.add(pebbles);
  }

  plants(rnd) {
    const tint = new T.Color();
    for (let kind = 0; kind < 2; kind++) {
      const meadow = new T.InstancedMesh(weld(grass(kind + 3)), seaMaterial(standard({ side: T.DoubleSide, roughness: 0.6 }),
        { vertex: sway('0.22'), thin: '0.28' }), 420);
      scatter(meadow, 420, CLEAR + 0.2, 25, rnd, (o, i) => {
        const s = 0.55 + rnd() * 0.75;
        o.scale.set(s, s * (0.8 + rnd() * 0.6), s);
        o.position.y -= 0.03;
        meadow.setColorAt(i, tint.setHSL(0.24 + rnd() * 0.10, 0.55, 0.20 + rnd() * 0.10));
      }, { clump: 30, spread: 1.9, free: 0.75 });
      meadow.userData.alive = true;
      this.group.add(meadow);
      const forest = new T.InstancedMesh(weld(kelp(kind + 1)), seaMaterial(standard({ side: T.DoubleSide, roughness: 0.5 }),
        { vertex: sway('0.022'), thin: '0.35' }), 34);
      scatter(forest, 34, CLEAR + 4.2, 25, rnd, (o, i) => {
        const s = 0.7 + rnd() * 0.65;
        o.scale.set(s, s * (0.8 + rnd() * 0.6), s);
        // Zwei Büschel stünden im Hauptmenü genau hinter dem Titel, sie wachsen dafür auf der anderen Seite
        if (o.position.x < -9.4 && o.position.x > -13.6 && o.position.z > -7.2 && o.position.z < -3.8) { o.position.x *= -1; o.position.y = height(o.position.x, o.position.z); }
        o.position.y -= 0.05;
        forest.setColorAt(i, tint.setHSL(0.16 + rnd() * 0.07, 0.62, 0.24 + rnd() * 0.08));
      }, { clump: 6, spread: 1.4 });
      forest.userData.alive = forest.userData.kelp = true;
      this.group.add(forest);
    }
  }

  reef(rnd) {
    // Am Anfang ist das Riff blass und lückig. uReef holt die Farbe zurück, `since` lässt es Gruppe für Gruppe dichter werden
    const pale = 'diffuseColor.rgb = mix(dot(diffuseColor.rgb, vec3(0.34, 0.50, 0.16)) * vec3(1.18, 1.08, 0.92), diffuseColor.rgb, uReef);';
    const porous = `{ vec2 r = rockRelief(vWorld * 1.7, nw, 0.7); diffuseColor.rgb *= 0.65 + 0.7 * r.x; ${pale} }`;
    const tint = new T.Color(), young = random(29);
    const add = (geometry, first, colors, near, far, scale, { extra = {}, material = {}, group = {}, sink = 0, cast = true, tall = false } = {}) => {
      const count = first + Math.ceil(first * 0.6 / 4) * 4, since = new Float32Array(count);
      const mesh = new T.InstancedMesh(weld(geometry), seaMaterial(standard({ roughness: 0.72, ...material }), { relief: true, fragment: porous, ...extra }), count);
      const place = (rnd) => (o, i) => {
        const s = scale[0] + (scale[1] - scale[0]) * rnd() ** 1.6;
        o.scale.set(s, s * (0.85 + rnd() * 0.35), s);
        o.position.y -= sink * s;
        mesh.setColorAt(i, tint.set(colors[Math.floor(rnd() * colors.length)]).multiplyScalar(0.75 + rnd() * 0.5));
      };
      scatter(mesh, first, near, far, rnd, place(rnd), { clump: 4, spread: 1.5, ...group });
      scatter(mesh, count, near, 11.5, young, place(young), { clump: 4, spread: 1.5, ...group, start: first, arc: [Math.PI * 0.93, Math.PI * 2.07] });   // hinten und an den Seiten, wo man es sieht
      for (let i = 0; i < count; i++) since[i] = i < first ? (i % 4 && (i >> 2) % 5 < 2 ? 0 : 0.06 + 0.5 * young()) : 0.2 + 0.78 * young();
      Object.assign(mesh.userData, { since, tall, alive: true });
      mesh.castShadow = cast;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      return mesh;
    };
    const near = CLEAR + 0.5;
    // An den Kanten der Dreiecke liegt vTip manchmal knapp unter 0. Eine Potenz davon ist keine Zahl und wurde zum grellen Punkt, deshalb die Grenzen.
    // Weiches Gewebe lässt am Rand Licht durch, wo es dünn ist. Von vorn und von oben gesehen leuchtet es kaum, und tief unten nicht mehr als doppelt so stark
    const soft = 'float tip = clamp(vTip, 0.0, 1.0), rim = clamp(1.0 - abs(dot(nw, normalize(cameraPosition - vWorld))), 0.0, 1.0), thin = min(uGlow, 1.0 + 0.45 * log(max(uGlow, 1.0))) * (0.10 + 0.55 * rim * rim);';
    const glow = (k) => ({ ...TIP, vertex: 'vTip = color.r;', relief: true,
      fragment: `${porous} ${soft} totalEmissiveRadiance += diffuseColor.rgb * pow(tip, 6.0) * thin * (${k} + 0.3 * sin(uTime * 1.1 + vWorld.x * 1.7 + vWorld.z));` });
    add(branching(3), 26, ['#d8643c', '#c98a4a', '#b5486a'], near, 18, [0.7, 1.5], { extra: glow('0.9'), tall: true });
    add(branching(8, { depth: 5, ways: 2, spread: 0.6, thick: 0.035, length: 0.26 }), 24, ['#7a5bd0', '#3fa7a0', '#d05a8c'], near, 18, [0.7, 1.4], { extra: glow('1.6'), tall: true });
    add(branching(5, { depth: 5, flat: 0.1, ways: 3, spread: 0.62, thick: 0.035, length: 0.27 }), 30, ['#b8304e', '#d9772f', '#8a3fa8'], near, 20, [0.9, 1.9], { tall: true });
    add(brain(), 30, ['#8f8a4c', '#a0643c', '#5f8a6a'], near, 18, [0.45, 1.5], { sink: 0.06 });
    add(table(2), 22, ['#56688a', '#8a6a3c', '#7c4a80', '#3f7a70'], near + 0.6, 20, [0.6, 1.25], { tall: true, extra: { ...TIP, vertex: 'vTip = length(position.xz);', relief: true,
      fragment: /* glsl */`{ ${pale} vec2 r = rockRelief(vWorld * 1.5, nw, 1.1);   // Wuchsringe und Poren
        float rings = 0.5 + 0.5 * sin(vTip * 95.0 + r.y * 9.0); diffuseColor.rgb *= (0.30 + 0.75 * r.x) * (0.6 + 0.5 * rings);
        nw = normalize(nw + vec3(0.0, 0.0, cos(vTip * 95.0 + r.y * 9.0) * 0.12)); }`, thin: '0.05' } });
    add(sponge(4), 26, ['#d0a52e', '#b04a7c', '#4a78c8', '#c8582c'], near, 18, [0.7, 1.5], { tall: true, extra: { caustics: '0.6' } });
    add(starfish(), 34, ['#d8552c', '#c83a52', '#d89a3c', '#5a6fc0'], CLEAR - 0.4, 14, [0.6, 1.3], { sink: -0.02, cast: false, extra: { caustics: '0.5' } });
    const tentacles = (k) => ({ ...TIP, caustics: '0.7', vertex: sway('0.35', 'vTip = color.r;'),
      fragment: `${pale} ${soft} diffuseColor.rgb = pow(max(diffuseColor.rgb, 0.0), vec3(1.5 - 0.5 * tip)) * (0.92 - 0.22 * smoothstep(0.75, 1.0, tip));   // unten satter, die Spitzen nicht weiß
        totalEmissiveRadiance += diffuseColor.rgb * tip * thin * ${k};` });
    const homes = add(anemone(), 34, ['#39c6b4', '#e26aa4', '#8f7bff', '#e8b24a'], near, 15, [0.7, 1.6], { extra: tentacles('0.9') });
    ANEMONES.forEach(([x, z, size], i) => {
      dummy.position.set(x, height(x, z), z); dummy.rotation.set(0, i * 2, 0); dummy.scale.setScalar(size); dummy.updateMatrix();
      homes.setMatrixAt(i, dummy.matrix);
      homes.setColorAt(i, tint.set(['#e26aa4', '#39c6b4', '#8f7bff'][i]));
      homes.userData.since[i] = 0;
    });
    homes.userData.keep = ANEMONES.length;
    this.anemones = ANEMONES.map(([x, z, size]) => [x, height(x, z), z, size]);
  }

  /** Schwarze Raucher: glühende Schlote, der Rauch kommt aus dem Partikelsystem. */
  vents() {
    this.ventPositions = [];
    this.springs = [];   // die kleine heiße Quelle neben dem Feld, sie bricht manchmal aus (siehe wonders.js)
    for (const [x, z, s] of [[-9.5, -10, 1.3], [-12, -8.4, 0.85], [10.5, -13, 1.5], [3.95, -5.15, 0.40], [4.46, -4.98, 0.26], [3.55, -4.86, 0.21]]) {
      const g = new T.CylinderGeometry(0.26, 0.95, 2.6, 40, 40), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const a = Math.atan2(p.getZ(i), p.getX(i)), y = p.getY(i);
        const k = 1 + 0.14 * Math.sin(y * 7 + a * 3) * Math.cos(a * 4 + y * 2) + 0.07 * Math.sin(y * 19 + a * 5) + 0.10 * Math.sin(a * 2 + s * 4);
        p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k);
      }
      g.computeVertexNormals();
      const mesh = new T.Mesh(g, seaMaterial(new T.MeshStandardMaterial({ color: '#2c2a2c', roughness: 1 }), { ...TIP, relief: true,
        vertex: 'vTip = position.y;', fragment: /* glsl */`
          { vec2 r = rockRelief(vWorld * 0.7, nw, 2.2); diffuseColor.rgb *= 0.4 + 1.6 * r.x;
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.28, 0.06), smoothstep(0.55, 0.7, r.y) * 0.7);
            float crack = pow(max(1.0 - r.x, 0.0), 4.0) * 3.0;
            totalEmissiveRadiance += vec3(3.2, 0.62, 0.08) * (smoothstep(0.85, 1.35, vTip) * 0.8 + crack * smoothstep(-0.6, 1.2, vTip)) * (0.8 + 0.2 * sin(uTime * 3.0 + vWorld.x)); }` }));
      mesh.position.set(x, height(x, z) + 1.1 * s, z);
      mesh.scale.setScalar(s);
      this.group.add(mesh);
      this.solids.push({ at: [x, height(x, z), z], r: [1.2 * s, 3.1 * s, 1.2 * s] });
      (s > 0.5 ? this.ventPositions : this.springs).push(new T.Vector3(x, height(x, z) + 2.45 * s, z));
    }
  }

  wreck() {
    this.rust = seaMaterial(standard({ roughness: 0.75, metalness: 0.35 }), { relief: true, fragment: /* glsl */`
      { float up = nw.y; vec2 r = rockRelief(vWorld * 0.55, nw, 0.65);
        float worn = smoothstep(0.35, 0.65, r.y + (r.x - 0.5) * 0.5);
        diffuseColor.rgb = mix(diffuseColor.rgb * vec3(0.55, 0.62, 0.66), vec3(0.20, 0.075, 0.028) * (0.4 + r.x * 1.3), worn * 0.75);
        float moss = smoothstep(0.35, 0.9, up + (r.x - 0.5) * 0.7);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.125, 0.070) * (0.5 + r.x), moss * 0.72);
        metalnessFactor *= 1.0 - max(worn, moss); roughnessFactor = mix(0.5, 0.95, max(worn, moss)); }` });

    const base = height(...STATION) + 0.05, home = this.station = (this.base = new Station((x, z) => height(STATION[0] + x, STATION[1] + z) - base)).group;
    this.steel = seaMaterial(standard({ roughness: 0.4, metalness: 0.45 }), { relief: true,
      fragment: '{ vec2 r = rockRelief(vWorld * 0.8, nw, 0.12); diffuseColor.rgb *= 0.55 + 0.7 * r.x; }' });
    this.light = new T.MeshBasicMaterial({ vertexColors: true, color: new T.Color(1.25, 1.15, 1.0) });
    this.coral = seaMaterial(standard({ roughness: 0.75, side: T.DoubleSide }), { relief: true, fragment: '{ vec2 r = rockRelief(vWorld * 1.7, nw, 0.7); diffuseColor.rgb *= 0.65 + 0.7 * r.x; }' });
    this.meridian = new Meridian(this, STATION);
    this.group.add((this.traces = new Traces(height)).group);
    home.position.set(STATION[0], base, STATION[1]);
    this.summit = [STATION[0], base + TOP, STATION[1]];   // höchster Punkt, siehe frameField in scene.js
    home.visible = false;
    this.group.add(home);
    this.built = this.lit = 0;   // Aufbau und Lichter, 0 bis 1
    this.parade = null;          // 'wait': gekauft, aber die Schlussszene kommt erst noch, 'go': Sie läuft, siehe finale() in main.js
    this.solids.push(this.home = { at: [STATION[0], home.position.y + 0.5, STATION[1] + 0.4], r: [3.7, 2.4, 2.2], k: 0 });
  }

  fish(rnd) {
    const swim = (k) => `transformed.x += sin(uTime * 9.0 + float(gl_InstanceID) * 1.7 - position.z * 9.0) * ${k} * smoothstep(0.12, -0.2, position.z);`;
    const material = seaMaterial(standard({ metalness: 0.35, roughness: 0.28, envMapIntensity: 2.4, side: T.DoubleSide }), { ...TIP, relief: true,
      vertex: `vTip = position.z; ${swim('0.035')}`,
      fragment: '{ float s = sin(vTip * 55.0); diffuseColor.rgb *= 0.80 + 0.20 * smoothstep(-0.5, 0.5, s) * smoothstep(-0.2, 0.6, nw.y); }' });
    this.schools = [[64, '#9fdcea', 0.85], [46, '#ffb24a', 1.15], [54, '#e6f0f2', 0.7], [18, '#4f86ff', 1.5], [40, '#ff8f7a', 0.75]];
    // Zwei Runden, bis sich der Weg wiederholt. Schaut man die Station an, zieht er dahinter vorbei
    this.schoolLanes = this.schools.map((_, school) => this.lane((t) => { const a = t * TWICE, away = Number(Boolean(this.away)); return [Math.cos(a) * (8.5 + school * 2) + Math.sin(a * 2.5) * 1.2, 1.2 + school * 0.8 + Math.sin(a * 1.5 + school) * 0.7, Math.sin(a) * (3.4 - 1.4 * away) - 10.5 - 4.2 * away - school]; }, { margin: 1.1, low: 1.05 }));
    this.fishCount = this.schools.reduce((n, [c]) => n + c, 0);
    this.fishMesh = new T.InstancedMesh(weld(fish()), material, this.fishCount);
    this.fishMesh.frustumCulled = false;
    this.fishData = [];
    this.schools.forEach(([count, tone, scale], school) => {
      const c = new T.Color(tone), t = new T.Color();
      for (let i = 0; i < count; i++) {
        this.fishMesh.setColorAt(this.fishData.length, t.copy(c).multiplyScalar(0.75 + rnd() * 0.5));
        const r = Math.cbrt(rnd()), a = rnd() * 6.28, b = rnd() * 2 - 1, flat = Math.sqrt(1 - b * b);
        this.fishData.push({ school, dx: Math.cos(a) * flat * r * 1.5, dy: b * r * 0.75, dz: Math.sin(a) * flat * r * 1.5,
          lag: rnd() * 0.22, size: scale * (0.7 + rnd() * 0.5), wander: rnd() * 6.28 });
      }
    });
    this.group.add(this.fishMesh);
  }

  /** Mantas und ein Wal ziehen weit draußen ihre Bahnen. */
  giants() {
    const ray = seaMaterial(standard({ roughness: 0.85, envMapIntensity: 0.18 }), { relief: true,
      vertexHead: 'varying vec3 vPart; varying float vBack;', fragmentHead: 'varying vec3 vPart; varying float vBack;', vertex: /* glsl */`
      { // Der Schlag läuft als Welle vom Körper zur Flügelspitze, die Hinterkante hinkt nach
        vPart = position; vBack = objectNormal.y;
        float a = abs(position.x), wave = uTime * 1.35 - a * 1.7 + position.z * 0.9 + length(modelMatrix[1]) * 9.0, lift = sin(wave) + 0.18;
        transformed.y += lift * a * a * 0.40;
        transformed.x *= 1.0 - 0.13 * a * lift * lift;
        float slope = sign(position.x) * (0.80 * a * lift - 0.68 * a * a * cos(wave));
        objectNormal = normalize(objectNormal - vec3(slope * objectNormal.y, 0.0, 0.0));
        transformed.x += sin(uTime * 1.1 + position.z * 2.0) * 0.05 * smoothstep(-0.5, -1.5, position.z); }`, fragment: /* glsl */`
      if (vColor.r > 0.9) {   // Rücken dunkel mit hellen Schultern, Bauch weiß mit Kiemen und Flecken
        float a = abs(vPart.x), z = vPart.z, grain = texture2D(tRock, vPart.xz * 0.9).b, back = smoothstep(-0.12, 0.10, vBack);
        float shoulder = smoothstep(0.10, 0.02, abs(z - 0.17 + a * 0.62 + (grain - 0.5) * 0.10)) * smoothstep(0.12, 0.22, a) * smoothstep(0.62, 0.40, a);
        vec3 top = mix(vec3(0.013, 0.019, 0.025) * (0.7 + 0.6 * grain), vec3(0.20, 0.23, 0.24), shoulder * 0.75);
        float gill = smoothstep(0.012, 0.004, abs(fract((z + a * 0.35) * 15.0) - 0.5) / 15.0) * smoothstep(0.02, 0.0, abs(a - 0.125 - (z - 0.1) * 0.12) - 0.035) * smoothstep(0.17, 0.15, abs(z - 0.08));
        float edge = smoothstep(0.02, -0.16, z + 0.10 + a * 0.10) * smoothstep(0.16, 0.45, a) + smoothstep(0.72, 0.98, a);
        float spots = smoothstep(0.70, 0.78, texture2D(tRock, vPart.xz * 1.7 + 0.3).a) * smoothstep(0.05, -0.05, z) * smoothstep(0.34, 0.2, a);
        vec3 belly = mix(vec3(0.52, 0.56, 0.56), vec3(0.055, 0.068, 0.078), clamp(edge + gill + spots, 0.0, 1.0) * 0.9);
        diffuseColor.rgb = mix(belly, top, back);
        float round_ = 0.62 + 0.38 * smoothstep(0.42, 0.05, a) * smoothstep(-0.45, 0.15, z), crease = smoothstep(0.012, 0.002, abs(a - 0.20 - 0.10 * smoothstep(0.1, -0.3, z))) * smoothstep(0.28, 0.1, z) * smoothstep(-0.42, -0.2, z);   // der Körper wölbt sich, wo die Flügel ansetzen, liegt eine Falte
        vec2 ripple = vPart.xz * 0.42 + vec2(uTime * 0.021, -uTime * 0.017); float net = min(texture2D(tCaustic, ripple).r, texture2D(tCaustic, ripple.yx * 1.21 + 0.3).r);
        totalEmissiveRadiance += belly * vec3(0.10, 0.27, 0.30) * (round_ + net * 1.8) * (1.0 - 0.5 * crease) * (0.86 + 0.28 * grain) * (1.0 - back);   // Licht, das der Meeresgrund zurückwirft, mit seinen Kringeln
      }` });
    const skin = seaMaterial(standard({ roughness: 0.55 }), { relief: true, vertexHead: 'varying vec3 vPart;', fragmentHead: 'varying vec3 vPart;', vertex: /* glsl */`
        vPart = position; transformed.y += sin(uTime * 0.8 + position.z * 0.55) * 0.35 * smoothstep(1.0, -3.5, position.z);`, fragment: WHALE });
    const geometry = manta();
    this.travellers = [
      { mesh: new T.Mesh(geometry, ray), size: 1.5, speed: 0.085, at: (t) => [Math.cos(t) * 13, 4.0 + Math.sin(t * 2) * 0.7, Math.sin(t) * 4.5 - 13] },
      { mesh: new T.Mesh(geometry, ray), size: 1.05, speed: 0.1, at: (t) => [Math.cos(t + 2.6) * 9 + 1, 2.2 + Math.sin(t * 2) * 0.5, Math.sin(t + 2.6) * 5 - 11] },
      { mesh: new T.Mesh(whale(), skin), size: 1.7, speed: -0.028, at: (t) => [Math.cos(t - 1.2) * 27, 9.5 + Math.sin(t * 3) * 1.2, Math.sin(t - 1.2) * 14 - 17] }];
    for (const t of this.travellers.slice(0, 2)) t.lane = this.lane((q) => t.at(q * TWICE / 2), { margin: t.size, low: 1.3, count: 100 });   // der Wal zieht hoch über allem
    for (const t of this.travellers) { t.mesh.frustumCulled = false; t.mesh.scale.setScalar(t.size); this.group.add(t.mesh); }
  }

  jellies(rnd) {
    this.jellyList = [];
    const bell = new T.SphereGeometry(0.5, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.56), strands = [];
    for (let i = 0; i < 18; i++) {
      const a = i * 0.349, arm = i % 3 === 0, r = arm ? 0.12 : 0.4, l = arm ? 1.5 : 1.0 + (i % 4) * 0.25;
      strands.push(new T.PlaneGeometry(arm ? 0.11 : 0.016, l, 1, 22).rotateY(a).translate(Math.cos(a) * r, -l / 2 + (arm ? 0.2 : -0.04), Math.sin(a) * r));
    }
    const strand = T.mergeGeometries(strands);
    const make = (color, tentacle) => new T.ShaderMaterial({
      uniforms: { uTime: uniforms.uTime, uColor: { value: new T.Color(color) }, uSeed: { value: 0 } },
      transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
      vertexShader: /* glsl */`
        uniform float uTime, uSeed; varying vec3 vN; varying vec3 vV; varying vec3 vP; varying vec2 vUv;
        void main() {
          vec3 p = position; float beat = sin(uTime * 1.6 + uSeed);
          ${tentacle ? 'p.x += sin(p.y * 4.0 + uTime * 1.6 + uSeed) * 0.10 * -p.y; p.z += cos(p.y * 3.0 + uTime * 1.3) * 0.10 * -p.y; p.xz *= 1.0 + beat * 0.08;'
    : 'float skirt = 1.0 - p.y * 1.4, a = atan(p.z, p.x); p.xz *= 1.0 + beat * 0.15 * skirt; p.y *= 1.0 - beat * 0.10; p.y += sin(a * 16.0) * 0.016 * skirt;'}
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vP = position; vUv = uv;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */`
        uniform vec3 uColor; uniform float uTime, uSeed; varying vec3 vN; varying vec3 vV; varying vec3 vP; varying vec2 vUv;
        void main() {
          ${tentacle ? 'float a = 0.42 * smoothstep(-1.6, -0.1, vP.y) * smoothstep(0.0, 0.30, vUv.x) * smoothstep(1.0, 0.70, vUv.x) * (0.95 + 0.25 * sin(vP.y * 22.0 + uTime * 2.5)); vec3 c = uColor;'
    : `float rim = pow(clamp(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), 2.0), t = atan(vP.z, vP.x);
          float veins = pow(0.5 + 0.5 * cos(t * 16.0), 14.0) * 0.45 * smoothstep(0.5, 0.1, vP.y);
          float heart = smoothstep(0.30, 0.05, abs(length(vP.xz) - 0.17 - 0.05 * cos(t * 4.0))) * step(0.2, vP.y) * 0.5;
          float edge = smoothstep(0.06, -0.06, vP.y) * 0.7;
          float a = 0.10 + 0.7 * rim + veins + heart + edge; vec3 c = mix(uColor, vec3(1.0, 0.85, 0.95), heart * 0.5 + edge * 0.3);`}
          gl_FragColor = vec4(c * (1.35 + 0.35 * sin(uTime * 1.6 + uSeed)), a);
        }` });
    const spots = [[-5.4, 5.2, -9.8], [8.5, 4.2, -7.5], [-11, 5, 3], [3, 5.2, -14], [-2.5, 4.4, -15.5], [12, 6, 2]];
    spots.forEach(([x, y, z], i) => {
      const g = new T.Group(), color = ['#b06bff', '#ff5fa8', '#3fd8ff', '#b06bff', '#ff8a5f', '#5fffd0'][i];
      for (const [geometry, t] of [[bell, false], [strand, true]]) {
        const m = make(color, t);
        m.uniforms.uSeed.value = i * 2;
        m.depthWrite = !t;   // sonst hält die Tiefenschärfe die Glocke für Hintergrund
        g.add(new T.Mesh(geometry, m));
      }
      g.position.set(x, y, z);
      g.scale.setScalar(0.8 + rnd() * 0.7);
      this.group.add(g);
      this.jellyList.push({ g, y, x, z, seed: i * 2, size: g.scale.x });
    });
  }

  snow(rnd) {
    const count = 1500, box = new T.Vector3(34, 13, 30);
    const position = new Float32Array(count * 3), seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      position.set([(rnd() - 0.5) * box.x, rnd() * box.y, (rnd() - 0.5) * box.z], i * 3);
      seed[i] = rnd();
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(position, 3));
    g.setAttribute('aSeed', new T.BufferAttribute(seed, 1));
    this.snowMaterial = new T.ShaderMaterial({ uniforms: { uTime: uniforms.uTime, uScale: { value: 800 }, uTint: { value: new T.Vector3() },
      uBox: { value: box } }, vertexShader: SNOW_VERTEX, fragmentShader: SNOW_FRAGMENT, transparent: true,
    depthWrite: false, blending: T.AdditiveBlending });
    const points = new T.Points(g, this.snowMaterial);
    points.frustumCulled = false;
    this.group.add(points);
  }

  /** Eine neue Bahn für ein Tier. Sie legt sich von selbst um alles, was dort steht */
  lane(path, options) { const lane = new Lane(path, options); lane.plan(this.solids, height); lane.fresh = true; this.lanes.push(lane); this.due.add(lane); return lane; }

  /** Am Grund hat sich etwas verändert: Alle Bahnen werden neu gelegt */
  replan() { this.due = new Set(this.lanes); this.reefs = null; }

  /** Eine Bahn je Bild, damit nichts stockt. Beim ersten Mal alle sofort */
  swimlanes(dt) {
    const away = this.back > 0, stands = this.built > 0 || Boolean(this.parade && this.parade !== 'wait');
    if (away !== this.away || stands !== this.home.on) { this.away = away; this.home.on = stands; this.replan(); }
    let turn = true;
    for (const lane of this.due) if (lane.fresh || turn) { turn &&= lane.fresh; lane.plan(this.solids, height, lane.fresh); lane.fresh = false; this.due.delete(lane); }
    for (const lane of this.lanes) lane.update(dt);
    // Jeder Schwarm kennt nur die Hindernisse an seiner Bahn
    this.reefs ??= this.schoolLanes.map((lane) => { const way = Array.from({ length: 80 }, (_, i) => lane.path(i / 80)); return this.solids.filter((o) => way.some((p) => Math.hypot(p[0] - o.at[0], p[2] - o.at[2]) < Math.max(o.r[0], o.r[2]) * 2 + 2)); });
  }

  /** Lenkt ein Tier weich um alles herum, was gerade da ist. margin: wie breit es ist */
  steer(p, margin) { return around(around(p, this.solids, margin), this.movers, margin); }

  /** Hält die Kamera aus Wrack, Station und Felsen heraus und über dem Grund. */
  keepClear(p) {
    const k = this.group.scale.x, at = around([p.x / k, p.y / k, p.z / k], this.solids, 0.55, 8);
    p.set(at[0], Math.max(at[1], height(at[0], at[2]) + 0.45), at[2]).multiplyScalar(k);
  }

  /** Wie dicht das Riff bewachsen ist, 0 bis 1. Beim ersten Mal sofort, danach wächst es langsam nach. */
  flourish(level) {
    this.goal = level;
    this.garden ??= level;
  }

  update(time, scale, dt, hasStation, camera) {
    if (this.garden !== null) {
      this.garden = Math.abs(this.goal - this.garden) < 0.002 ? this.goal : this.garden + (this.goal - this.garden) * (1 - Math.exp(-dt * 0.6));
      uniforms.uReef.value = 0.45 + 0.55 * Math.min(1, this.garden * 1.5);
      for (const c of this.crowds) c.grow(this.past ?? Math.min(this.garden, this.lush));
    }
    this.group.scale.setScalar(scale);
    this.group.updateMatrixWorld();
    camera.updateMatrixWorld();
    this.skyMesh.position.copy(camera.position);
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(this.group.matrixWorld));
    for (const c of this.crowds) c.update(frustum);
    this.back = this.visit ?? 0;   // schaut man die Station an, ziehen die Schwärme dahinter vorbei statt vor der Kamera
    this.home.k = this.built;
    this.swimlanes(dt);
    this.fishData.forEach((f, i) => {
      const s = f.school % 2 ? -1 : 1, t = (time * 0.11 + f.school * 2.1 - f.lag) * s, lane = this.schoolLanes[f.school];
      if (!this.life.fish[f.school]) { this.fishMesh.setMatrixAt(i, dummy.matrix.makeScale(0, 0, 0)); return; }
      const a = lane.at(t / TWICE), b = lane.at((t + 0.02 * s) / TWICE), pulse = 1 + 0.25 * Math.sin(time * 0.5 + f.school * 2), w = Math.sin(time * 0.9 + f.wander) * 0.12;
      const solids = this.movers.length ? [...this.reefs[f.school], ...this.movers] : this.reefs[f.school], bob = Math.sin(time + i) * 0.08;
      dummy.position.set(...around([a[0] + f.dx * pulse + w, a[1] + f.dy * pulse + bob, a[2] + f.dz * pulse], solids, 0.15));
      dummy.lookAt(...around([b[0] + f.dx * pulse + w * 1.4, b[1] + f.dy * pulse + bob, b[2] + f.dz * pulse], solids, 0.15));
      dummy.scale.setScalar(f.size * this.life.fish[f.school]);
      dummy.updateMatrix();
      this.fishMesh.setMatrixAt(i, dummy.matrix);
    });
    this.fishMesh.instanceMatrix.needsUpdate = true;
    for (const t of this.travellers) {
      const k = time * t.speed, on = k + Math.sign(t.speed) * 0.03, a = t.lane ? t.lane.at(k / (TWICE / 2)) : t.at(k), b = t.lane ? t.lane.at(on / (TWICE / 2)) : t.at(on);
      if (this.movers.length) { around(a, this.movers, t.size); around(b, this.movers, t.size); }
      t.mesh.position.set(...a);
      dummy.position.set(...a);
      dummy.lookAt(...b);
      t.mesh.quaternion.copy(dummy.quaternion);
      t.mesh.rotateZ(Math.sin(k * 2) * 0.16);
    }
    for (const [i, j] of this.jellyList.entries()) {
      const size = this.life.jelly[i];
      j.g.visible = size > 0.01;
      j.g.scale.setScalar(Math.max(0.01, j.size * size));
      j.g.position.y = j.y + Math.sin(time * 0.35 + j.seed) * 0.8 + Math.sin(time * 1.6 + j.seed - 0.8) * 0.07 + 5 * this.back;   // über der Station hingen sonst nur ihre Fäden ins Bild
      j.g.position.x = j.x + Math.sin(time * 0.13 + j.seed) * 1.4; j.g.position.z = j.z;
      j.g.rotation.set(0, 0, Math.sin(time * 0.3 + j.seed) * 0.16);
      if (j.g.visible) {   // Das Wasser schiebt sie zur Seite, Schirm voran. Gemessen wird zwischen Schirm und Fäden
        const { x, y, z } = j.g.position, s = j.g.scale.x, p = this.steer([x, y - 0.5 * s, z], 1.25 * s), dx = p[0] - x, dz = p[2] - z;
        j.g.position.set(p[0], p[1] + 0.5 * s, p[2]); j.g.rotation.x += clamp(dz * 0.16, -0.5, 0.5); j.g.rotation.z -= clamp(dx * 0.16, -0.5, 0.5);
      }
    }
    // Außerhalb der Schlussszene ist sie einfach da. In der Szene kommen die Räume nacheinander vom Schiff herunter, dann gehen die Lichter an
    if (this.parade === 'wait' || !(hasStation || this.parade)) this.built = this.lit = 0; else {
      if (!this.parade || this.still) this.built = this.lit = 1;
      this.built = Math.min(1, this.built + dt / 5.2);
      if (this.built === 1) this.lit = Math.min(1, this.lit + dt / 3.6);
    }
    this.station.visible = this.built > 0;
    if (this.station.visible) this.base.show(this.built, this.lit);
  }
}
