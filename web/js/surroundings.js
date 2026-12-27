// Das Meer verändert sich mit dem Fortschritt: Wasserfarbe, Licht, Tiere und ein Wahrzeichen. Die fünf Stimmungen passen
// zu denen der Musik (MOODS in audio.js). Dazwischen gehen sie Abschnitt für Abschnitt ineinander über, und das Riff wird dichter. Alles läuft über Werte, die die Shader ohnehin bekommen: Es kostet keine Leistung.
import * as T from '../vendor/three.js';
import { LANDMARKS } from './landmarks.js';
import { relic } from './relics.js';
import { CHAPTERS } from './meridian.js';
import { rich, seaMaterial, uniforms } from './shaders.js';

const SECONDS = 8, RISE = 3.2;   // so lange dauern der Wechsel und das Auftauchen eines Wahrzeichens
/** Echtes Wasser ist nie bunt wie gemalt: Auf „Ultra Ultra“ rückt jede Färbung ein Stück zum eigenen Grau */
const muted = (list, much) => { const l = 0.3 * list[0] + 0.55 * list[1] + 0.15 * list[2]; return list.map((v) => v + (l - v) * much); };
const MUTE = { water: 0.46, sun: 0.30, sky: 0.36, beam: 0.30, snow: 0.45, tint: 0.45 };
const clamp = T.MathUtils.clamp, DARK = new T.Vector3(0.44, 0.60, 0.60), BRIGHT = new T.Vector3(1.3, 1.1, 1.08);   // auch nachts in der Tiefe bleibt das Feld gut zu sehen
const c = (hex, k = 1) => new T.Color(hex).multiplyScalar(k).toArray();
/** water: Färbung des Wassers, sun/sky: Licht von oben und von allen Seiten, beam: Lichtschächte, snow: Schwebeteilchen,
    glow: Leuchten von Korallen und Anemonen, shine: Spiegelungen, tint: Lichtfarbe des ganzen Bildes, fish: Schwärme, jelly: Größe der Quallen */
export const SEAS = [
  { water: [1, 1, 1], sun: c('#d2ecff', 2.3), sky: c('#2f93c9', 0.55), beam: [0.030, 0.165, 0.190], snow: [0.62, 0.92, 0.95], glow: [1], shine: [0.62], tint: [1, 1, 1],   // ankommen
    fish: [1, 1, 1, 1, 0], jelly: [1, 1, 1, 1, 1, 1] },
  { water: [1.2, 2.1, 1.9], sun: c('#ffe2a6', 3.2), sky: c('#22d0d0', 1.25), beam: [0.060, 0.215, 0.205], snow: [0.80, 0.95, 0.88], glow: [1.25], shine: [0.68], tint: [1.02, 1.04, 1.00],   // das Riff
    fish: [1, 1, 1, 1, 1], jelly: [0, 1, 0, 0, 0, 1] },
  { water: [3.0, 1.15, 0.40], sun: c('#d2e070', 2.2), sky: c('#6a9a30', 0.70), beam: [0.060, 0.170, 0.110], snow: [0.85, 0.90, 0.62], glow: [0.8], shine: [0.60], tint: [1.08, 1.02, 0.80],   // die Werkstatt
    fish: [1, 0, 1, 0, 0], jelly: [0, 0, 1, 0, 0, 1] },
  { water: [1.5, 0.30, 0.95], sun: c('#6a86ff', 1.25), sky: c('#2f38d8', 1.10), beam: [0.030, 0.070, 0.150], snow: [0.45, 0.80, 1.0], glow: [3.2], shine: [0.58], tint: [0.74, 0.82, 1.18],   // tief unten
    fish: [0, 0, 0, 1, 0], jelly: [1.3, 1.2, 1.3, 1.25, 1.2, 1.3] },
  { water: [3.0, 1.9, 1.75], sun: c('#fff4e4', 3.7), sky: c('#6cc8ff', 1.15), beam: [0.110, 0.245, 0.250], snow: [0.95, 1.0, 0.95], glow: [1.1], shine: [0.72], tint: [1.08, 1.05, 1.02],   // dem Licht entgegen
    fish: [1, 1, 1, 0, 1], jelly: [1, 0, 1, 1, 0, 0] },
];
const KEYS = Object.keys(SEAS[0]), COLORS = KEYS.filter((key) => key !== 'fish' && key !== 'jelly');
/** part: wie weit man im Spiel ist, 0 bis 1 */
export const seaOf = (part) => Math.min(SEAS.length - 1, Math.floor(part * SEAS.length));
/** Farben genau an dieser Stelle: in der Mitte einer Stimmung rein, zu den Rändern hin schon mit der Nachbarin gemischt */
function seaAt(part) {
  const index = seaOf(part), off = part * SEAS.length - index - 0.5, near = SEAS[clamp(index + Math.sign(off), 0, SEAS.length - 1)], k = Math.min(0.5, Math.abs(off)) * 0.8, sea = structuredClone(SEAS[index]);
  for (const key of COLORS) sea[key] = sea[key].map((v, i) => v + (near[key][i] - v) * k);
  return sea;
}

export class Surroundings {
  constructor(scene, environment, post, sky, sun) {
    Object.assign(this, { scene, environment, post, sky, sun, index: null, part: null, mark: null, t: 1, murk: 0, light: null });
    this.now = structuredClone(SEAS[0]);
    this.marks = LANDMARKS.map((mark) => Object.assign(this.build(mark), { sight: mark.sight }));
    this.apply();
  }

  build({ make, at: [x, z], turn, size, height, keep: [high, wide, deep, dx, dz] }) {
    const group = new T.Group(), env = this.environment;
    const materials = { rust: env.rust, steel: env.steel, light: env.light, coral: env.coral, stone: this.stone ??= seaMaterial(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), env.stone) };
    const meshes = Object.entries(make()).map(([name, parts]) => { const mesh = new T.Mesh(T.mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))), materials[name]); mesh.userData.name = name; group.add(mesh); return mesh; });
    group.position.set(x, 0, z);
    group.rotation.y = turn;
    group.scale.setScalar(size);
    group.visible = false;
    env.group.add(group);
    const ground = env.height(x, z), block = { at: [x + dx, ground, z + dz], r: [wide, high, deep], k: 0 };   // Tiere schwimmen darum herum
    env.solids.push(block);
    return { group, meshes, make, ground, height: height * size, up: 0, block };
  }

  /** Stufe „Ultra Ultra“ an oder aus, siehe relics.js */
  refine(forms, on) {
    for (const m of this.marks) {
      if (on && !m.fine) { m.fine = relic(m, forms, this.environment.crowds, this.environment.steel); m.group.add(m.fine.all); }
      if (m.fine) { m.fine.all.visible = on; for (const mesh of m.fine.hidden) mesh.visible = !on; }
    }
  }

  /** Beim ersten Mal gilt die Stimmung sofort, danach geht sie langsam in die nächste über. */
  set(part) {
    if (part === this.part && this.index !== null) return;
    const first = this.index === null, index = seaOf(part), chapter = Math.round(part * CHAPTERS.length);
    this.murk = Number(index !== this.index);   // nur eine neue Stimmung trübt das Wasser
    this.part = part;
    this.index = index;
    this.goal = seaAt(part);
    this.mark = LANDMARKS.findIndex(({ from, to = 99 }) => chapter >= from && chapter < to);
    this.marks.forEach((m, i) => { m.block.on = i === this.mark; });
    this.environment.replan();
    this.environment.flourish(part);
    this.from = structuredClone(this.now);
    this.t = first ? 1 : 0;
    if (first) for (const [i, m] of this.marks.entries()) m.up = Number(i === this.mark);
    this.blend(this.t);
  }

  blend(t) {
    const k = t * t * (3 - 2 * t), to = this.goal;
    for (const key of KEYS) to[key].forEach((v, i) => { this.now[key][i] = this.from[key][i] + (v - this.from[key][i]) * k; });
    this.apply();
  }

  /** light: Faktoren aus Tageszeit und großen Momenten, siehe wonders.js */
  apply() {
    const { environment } = this, light = this.light, now = { ...(light ? { ...this.now, ...Object.fromEntries(COLORS.filter((key) => light[key]).map((key) => [key, this.now[key].map((v, i) => v * light[key][i])])) } : this.now) };
    if (rich.on) for (const [key, much] of Object.entries(MUTE)) now[key] = muted(now[key], much);
    this.scene.fog.color.fromArray(now.water);
    uniforms.uGlow.value = now.glow[0];
    environment.skyMesh.material.uniforms.uWater.value.fromArray(now.water);
    environment.snowMaterial.uniforms.uTint.value.fromArray(now.snow);
    environment.life = now;
    // Auf der höchsten Stufe wie eine Aufnahme: weniger Licht von überall, mehr aus einer Richtung, dann stehen die Dinge plastisch da
    this.sky.color.fromArray(now.sky).multiplyScalar(rich.on ? 0.58 : 1);
    this.sun.color.fromArray(now.sun).multiplyScalar(rich.on ? 1.30 : 1);
    this.post.shared.uBeam.value.fromArray(now.beam);
    this.post.shared.uTint.value.fromArray(now.tint).clamp(DARK, BRIGHT);
    this.scene.environmentIntensity = now.shine[0] * (rich.on ? 0.72 : 1);
  }

  /** Trübt das Wasser während des Wechsels ein wenig. Dahinter versinkt das alte Wahrzeichen, dann kommt das neue. */
  update(dt, reduced, light) {
    this.light = light;
    if (this.t < 1) this.blend(this.t = Math.min(1, this.t + dt / SECONDS)); else this.apply();
    this.scene.fog.density *= 1 + 0.45 * this.murk * Math.sin(this.t * Math.PI);
    const busy = this.marks.some((m, i) => i !== this.mark && m.up > 0);
    this.marks.forEach((m, i) => {
      const goal = Number(i === this.mark);
      if (m.up !== goal && !(goal && busy)) m.up = reduced ? (this.t > 0.5 ? goal : m.up) : T.MathUtils.clamp(m.up + (goal ? dt : -dt) / RISE, 0, 1);
      m.group.visible = m.up > 0;
      m.block.k = m.up;
      m.group.position.y = m.ground - m.height * (1 - T.MathUtils.smootherstep(m.up, 0, 1));
    });
  }
}
