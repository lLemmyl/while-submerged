// Was das Meer vorbeischickt (Ereignisse, siehe game/sea.py): eine Kiste, eine Schildkröte oder eine Strömung.
import * as T from '../vendor/three.js';
import { cylinder, part, weld } from './models.js';
import { fin, tube } from './nature.js';
import { seaMaterial } from './shaders.js';

const V = (x, y, z) => new T.Vector3(x, y, z);
const HALF = Math.PI / 2;

function chest() {
  const wood = '#6b4426', iron = '#3a4248', gold = '#ffc23c', parts = [part(new T.RoundedBoxGeometry(0.5, 0.24, 0.34, 2, 0.02), wood, { at: [0, 0.12, 0] })];
  const lid = [part(new T.CylinderGeometry(0.17, 0.17, 0.5, 20, 1, false, 0, Math.PI), wood, { turn: [0, 0, HALF] })];
  for (const x of [-0.19, 0, 0.19]) {
    parts.push(part(new T.BoxGeometry(0.045, 0.25, 0.355), iron, { at: [x, 0.12, 0] }));
    lid.push(part(new T.CylinderGeometry(0.178, 0.178, 0.045, 20, 1, false, 0, Math.PI), iron, { at: [x, 0, 0], turn: [0, 0, HALF] }));
  }
  // Der Deckel steht offen, darin liegt etwas Glänzendes
  for (const g of lid) parts.push(g.translate(0, 0, 0.17).rotateX(-0.95).translate(0, 0.25, -0.17));
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4, r = Math.sqrt(i / 26);
    parts.push(part(cylinder(0.035, 0.035, 0.012, 10), i % 5 ? gold : '#e8f4f0', { at: [Math.cos(a) * r * 0.2, 0.25 + (1 - r) * 0.05, Math.sin(a) * r * 0.12], turn: [Math.sin(i * 3) * 0.6, 0, Math.cos(i * 5) * 0.6] }));
  }
  return weld(T.mergeGeometries(parts));
}

function turtle() {
  const skin = '#4f7a55', shell = '#4a3a1c', rim = '#a58c4a', belly = '#d8cf9c', parts = [];
  parts.push(part(new T.SphereGeometry(0.3, 28, 14, 0, Math.PI * 2, 0, HALF), shell, { at: [0, 0.02, 0], scale: [0.86, 0.55, 1.08] }),
    part(new T.SphereGeometry(0.3, 24, 8, 0, Math.PI * 2, HALF, HALF), belly, { at: [0, 0.02, 0], scale: [0.8, 0.22, 1.0] }),
    part(new T.TorusGeometry(0.3, 0.022, 8, 36), rim, { at: [0, 0.02, 0], turn: [HALF, 0, 0], scale: [0.86, 1.08, 1] }));
  for (let i = 0; i < 7; i++) {   // Schilder auf dem Panzer
    const a = i * 1.047, r = i === 6 ? 0 : 0.165;
    parts.push(part(new T.SphereGeometry(i === 6 ? 0.085 : 0.075, 6, 5), i % 2 ? '#b08a3a' : '#8c6a2c', { at: [Math.cos(a) * r * 0.86, 0.015 + 0.165 * Math.sqrt(1 - (r / 0.3) ** 2), Math.sin(a) * r * 1.08], turn: [Math.sin(a) * r * 3, 0, -Math.cos(a) * r * 3], scale: [1, 0.4, 1.05] }));
  }
  parts.push(part(new T.SphereGeometry(0.085, 18, 14), skin, { at: [0, 0.05, 0.42], scale: [0.85, 0.8, 1.2] }), tube([V(0, 0.02, 0.26), V(0, 0.035, 0.34), V(0, 0.05, 0.42)], 0.065, 0.06, skin, skin, 10),
    ...[-1, 1].map((s) => part(new T.SphereGeometry(0.014, 8, 6), '#0a0a0a', { at: [s * 0.058, 0.075, 0.465] })),
    ...[-1, 1].map((s) => fin([[0, 0.05], [s * 0.16, -0.08], [s * 0.13, -0.15], [0, -0.05]], skin, { at: [s * 0.12, 0, -0.24], turn: [HALF, 0, 0] }, 0.02)));
  return weld(T.mergeGeometries(parts));
}

const flipper = (s) => weld(fin([[0, 0.08], [0.16, 0.09], [0.34, -0.04], [0.44, -0.2], [0.38, -0.2], [0.2, -0.08], [0, -0.06]].map(([x, y]) => [s * x, y]), '#4f7a55', { turn: [HALF, 0, 0] }, 0.022));

export class Visitors {
  /** Die Formen liegen von Anfang an unsichtbar bereit, dann sind ihre Shader schon übersetzt. */
  constructor(scene) {
    this.scene = scene;
    const material = seaMaterial(new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.25, roughness: 0.42, side: T.DoubleSide }), { caustics: '0.4' });
    this.chest = new T.Group();
    this.turtle = new T.Group();
    this.flippers = [-1, 1].map((s) => { const m = new T.Mesh(flipper(s), material); m.position.set(s * 0.2, 0.02, 0.16); return m; });
    this.chest.add(new T.Mesh(chest(), material));
    this.turtle.add(new T.Mesh(turtle(), material), ...this.flippers);
    for (const g of [this.chest, this.turtle]) { g.visible = false; g.traverse((o) => { o.castShadow = o.isMesh; }); scene.scene.add(g); }
    this.size = { chest: 0, turtle: 0 };
    this.beat = 0;
    this.tint = new T.Color();
  }

  /** event: Zustand vom Server oder null. tint: Farbe des Rohstoffs, den die Strömung bringt */
  update(dt, time, event, tint) {
    const { scene } = this;
    for (const kind of ['chest', 'turtle']) {
      const here = event?.kind === kind, group = this[kind], before = this.size[kind];
      const size = this.size[kind] = Math.max(0, Math.min(1, before + (here ? dt : -dt) / 0.6));
      group.visible = size > 0;
      if (here) {
        const [x, z] = scene.place(event.x, event.y), old = group.position;
        if (!before || Math.hypot(old.x - x, old.z - z) > 2.5) old.set(x, old.y, z);
        const k = 1 - Math.exp(-dt * (kind === 'chest' ? 30 : 1.6)), dx = x - old.x;
        old.x += dx * k; old.z += (z - old.z) * k;
        if (kind === 'turtle' && Math.abs(dx) > 0.05) this.goal = dx > 0 ? HALF : -HALF;
      }
      if (size) group.scale.setScalar(size * size * (3 - 2 * size) * (kind === 'chest' ? 1.15 : 1.4));
    }
    this.chest.position.y = 0.2 + (1 - this.size.chest) * 1.8;   // sinkt von oben herab
    this.chest.rotation.y = 0.35;
    this.turtle.position.y = 0.72 + Math.sin(time * 1.3) * 0.05;
    this.turtle.rotation.y += ((this.goal ?? HALF) - this.turtle.rotation.y) * (1 - Math.exp(-dt * 3));
    this.flippers.forEach((m, i) => { m.rotation.z = (i ? 1 : -1) * (0.12 + Math.sin(time * 2.2) * 0.38); });
    if (!event) return;
    this.beat -= dt;
    if (event.kind === 'current') {   // ein Schleier in der Farbe des Rohstoffs zieht über das Feld
      this.tint.set(tint).convertSRGBToLinear().multiplyScalar(3);
      const w = scene.span / 2 + 0.6;
      for (let n = dt * (14 + scene.span * 5); n > 0; n--) if (Math.random() < n) {
        scene.particles.spawn((Math.random() * 2.2 - 1.3) * w, 0.35 + Math.random() * 0.8, (Math.random() * 2 - 1) * w, 3.4, 0, (Math.random() - 0.5) * 0.5, 1.8, 0.10 + Math.random() * 0.12, this.tint, 0.9);
      }
    } else if (this.beat <= 0) {
      this.beat = 1.5;
      const at = this[event.kind].position;
      scene.ring(at.x, 0.2, at.z, this.tint.set(event.kind === 'chest' ? '#ffb71c' : '#5be0c8').convertSRGBToLinear().multiplyScalar(0.8), 1.7, 1.3);
    }
  }
}
