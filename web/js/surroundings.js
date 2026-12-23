// Das Meer verändert sich mit dem Fortschritt: Wasserfarbe, Licht, Tiere und ein Wahrzeichen. Die fünf Stimmungen passen
// zu denen der Musik (MOODS in audio.js). Alles läuft über Werte, die die Shader ohnehin bekommen: Es kostet keine Leistung.
import * as T from '../vendor/three.js';
import { LANDMARKS } from './landmarks.js';
import { seaMaterial, uniforms } from './shaders.js';

const SECONDS = 8, RISE = 3.2;   // so lange dauern der Wechsel und das Auftauchen eines Wahrzeichens
const c = (hex, k = 1) => new T.Color(hex).multiplyScalar(k).toArray();
/** water: Färbung des Wassers, sun/sky: Licht von oben und von allen Seiten, beam: Lichtschächte, snow: Schwebeteilchen,
    glow: Leuchten von Korallen und Anemonen, shine: Spiegelungen, fish: Schwärme, jelly: Größe der Quallen */
export const SEAS = [
  { water: [1, 1, 1], sun: c('#d2ecff', 2.3), sky: c('#2f93c9', 0.55), beam: [0.030, 0.165, 0.190], snow: [0.62, 0.92, 0.95], glow: [1], shine: [0.62],   // ankommen
    fish: [1, 1, 1, 1, 0], jelly: [1, 1, 1, 1, 1, 1] },
  { water: [1.2, 2.1, 1.9], sun: c('#ffe2a6', 3.2), sky: c('#22d0d0', 1.25), beam: [0.060, 0.215, 0.205], snow: [0.80, 0.95, 0.88], glow: [1.25], shine: [0.68],   // das Riff
    fish: [1, 1, 1, 1, 1], jelly: [0, 1, 0, 0, 0, 1] },
  { water: [3.0, 1.15, 0.40], sun: c('#d2e070', 2.2), sky: c('#6a9a30', 0.70), beam: [0.060, 0.170, 0.110], snow: [0.85, 0.90, 0.62], glow: [0.8], shine: [0.60],   // die Werkstatt
    fish: [1, 0, 1, 0, 0], jelly: [0, 0, 1, 0, 0, 1] },
  { water: [1.5, 0.30, 0.95], sun: c('#6a86ff', 1.25), sky: c('#2f38d8', 1.10), beam: [0.030, 0.070, 0.150], snow: [0.45, 0.80, 1.0], glow: [3.2], shine: [0.58],   // tief unten
    fish: [0, 0, 0, 1, 0], jelly: [1.3, 1.2, 1.3, 1.25, 1.2, 1.3] },
  { water: [3.0, 1.9, 1.75], sun: c('#fff4e4', 3.7), sky: c('#6cc8ff', 1.15), beam: [0.110, 0.245, 0.250], snow: [0.95, 1.0, 0.95], glow: [1.1], shine: [0.72],   // dem Licht entgegen
    fish: [1, 1, 1, 0, 1], jelly: [1, 0, 1, 1, 0, 0] },
];
const KEYS = Object.keys(SEAS[0]);
/** part: wie weit man im Spiel ist, 0 bis 1 */
export const seaOf = (part) => Math.min(SEAS.length - 1, Math.floor(part * SEAS.length));

export class Surroundings {
  constructor(scene, environment, post, sky, sun) {
    Object.assign(this, { scene, environment, post, sky, sun, index: null, t: 1 });
    this.now = structuredClone(SEAS[0]);
    this.marks = LANDMARKS.map((mark) => mark && this.build(mark));
    this.apply();
  }

  build({ make, at: [x, z], turn, size, height, solid }) {
    const group = new T.Group(), env = this.environment;
    const materials = { rust: env.rust, steel: env.steel, light: env.light, stone: this.stone ??= seaMaterial(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), env.stone) };
    for (const [name, parts] of Object.entries(make())) group.add(new T.Mesh(T.mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))), materials[name]));
    group.position.set(x, 0, z);
    group.rotation.y = turn;
    group.scale.setScalar(size);
    group.visible = false;
    env.group.add(group);
    const ground = env.height(x, z), block = solid && { at: [x, ground, z], r: solid, k: 0 };
    if (block) env.solids.push(block);
    return { group, ground, height: height * size, up: 0, block };
  }

  /** Beim ersten Mal gilt die Stimmung sofort, danach geht sie langsam in die nächste über. */
  set(part) {
    const index = seaOf(part);
    if (index === this.index) return;
    const first = this.index === null;
    this.index = index;
    this.from = structuredClone(this.now);
    this.t = first ? 1 : 0;
    if (first) for (const [i, m] of this.marks.entries()) if (m) m.up = Number(i === index);
    this.blend(this.t);
  }

  blend(t) {
    const k = t * t * (3 - 2 * t), to = SEAS[this.index];
    for (const key of KEYS) to[key].forEach((v, i) => { this.now[key][i] = this.from[key][i] + (v - this.from[key][i]) * k; });
    this.apply();
  }

  apply() {
    const { now, environment } = this;
    this.scene.fog.color.fromArray(now.water);
    uniforms.uGlow.value = now.glow[0];
    environment.skyMesh.material.uniforms.uWater.value.fromArray(now.water);
    environment.snowMaterial.uniforms.uTint.value.fromArray(now.snow);
    environment.life = now;
    this.sky.color.fromArray(now.sky);
    this.sun.color.fromArray(now.sun);
    this.post.shared.uBeam.value.fromArray(now.beam);
    this.scene.environmentIntensity = now.shine[0];
  }

  /** Trübt das Wasser während des Wechsels ein wenig. Dahinter versinkt das alte Wahrzeichen, dann kommt das neue. */
  update(dt, reduced) {
    if (this.t < 1) this.blend(this.t = Math.min(1, this.t + dt / SECONDS));
    this.scene.fog.density *= 1 + 0.45 * Math.sin(this.t * Math.PI);
    const busy = this.marks.some((m, i) => m && i !== this.index && m.up > 0);
    this.marks.forEach((m, i) => {
      if (!m) return;
      const goal = Number(i === this.index);
      if (m.up !== goal && !(goal && busy)) m.up = reduced ? (this.t > 0.5 ? goal : m.up) : T.MathUtils.clamp(m.up + (goal ? dt : -dt) / RISE, 0, 1);
      m.group.visible = m.up > 0;
      if (m.block) m.block.k = m.up;
      m.group.position.y = m.ground - m.height * (1 - T.MathUtils.smootherstep(m.up, 0, 1));
    });
  }
}
