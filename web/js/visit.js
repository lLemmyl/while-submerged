// Die Station von innen, nach ihrem Bau (Issue 309): durch das Dock hinein, das Wasser läuft ab, ein kurzer Stollen, der runde Mittelraum und seine fünf Zimmer,
// dann die Leiter hinauf zum Garten. Räume aus richpack/boarding_bake.py und hub.py, die beiden Leute aus guests.py. Wasser, Hände und Material wie in boarding.js.
import * as T from '../vendor/three.js';
import { aboutX, aboutZ, along, AXIS, Boarding, FLAP, lerp, LEVER, placed, RADIUS, shift, SIZE, smooth, V, wobble } from './boarding.js';
import { relief } from './relief.js';
import { rich, uniforms } from './shaders.js';

const HUB = 4.07, DEEP = 1.65, SIDES = 7, STAY = 4.7;   // Mitte des Mittelraums, Abstand seiner Wände, wie viele, Sekunden je Zimmer
/** Wann was passiert, in Sekunden seit dem Schnitt ins Dock */
export const AT = { pump: 0.8, eyes: 3.0, dry: 5.8, door: 6.0, open: 7.4, through: 8.7, hub: 10.4, rooms: 12.4, ladder: 12.4 + 5 * STAY, top: 12.4 + 5 * STAY + 4.6, end: 12.4 + 5 * STAY + 5.4 };
export const ORDER = ['commons', 'pantry', 'library', 'lab', 'cabin'];   // hinter den Türen 1 bis 5
/** Ein Punkt an Wand k des Mittelraums: x an ihr entlang, y in das Zimmer hinein (davor negativ), z nach oben */
const angle = (k) => Math.PI / 2 + 2 * Math.PI * k / SIDES, wall = (k) => [shift(HUB, 0, 0), aboutZ(angle(k)), shift(0, DEEP, 0)];
const at = (k, x, y, z) => { const a = angle(k), c = Math.cos(a), s = Math.sin(a), v = DEEP + y; return [HUB + x * c - v * s, z, -(x * s + v * c)]; };
/** Wohin man im Zimmer schaut: erst, zuletzt (x, y ab der Tür, z) */
const VIEW = { commons: [[-0.55, 1.5, 0.85], [0.45, 1.8, 0.95]], pantry: [[0.55, 1.6, 0.85], [-0.45, 1.9, 1.05]], library: [[-0.60, 1.5, 1.25], [0.35, 1.7, 0.80]], lab: [[-0.45, 1.6, 0.95], [0.25, 1.5, 1.05]], cabin: [[0.60, 1.6, 0.85], [-0.45, 1.7, 0.68]] };
/** Wie hell die Zimmer neben dem Mittelraum wirken: Die Augen gewöhnen sich an das kleinere Licht */
const BRIGHT = { commons: 17, pantry: 6.5, library: 9.5, lab: 6.2, cabin: 3.6 }, EYES = [], LOOKS = [];
{
  const e = (t, p) => EYES.push([t, p]), l = (t, p) => LOOKS.push([t, p]);
  e(0, [-0.30, 1.42, 0.05]); e(AT.eyes, [-0.26, 1.44, 0.02]); e(AT.dry, [-0.14, 1.44, 0]); e(AT.door + 0.5, [0.24, 1.36, 0]); e(AT.open - 0.4, [0.25, 1.34, 0]); e(AT.open + 0.9, [0.38, 1.24, 0]); e(AT.through, [0.74, 1.10, 0.01]); e(AT.through + 0.8, [1.20, 1.22, 0]); e(AT.hub - 0.3, [2.10, 1.16, 0]); e(AT.hub + 0.4, [2.55, 1.16, 0]); e(AT.hub + 1.1, [3.00, 1.42, 0.02]);
  l(0, [0.60, 1.25, -0.10]); l(AT.pump + 0.3, [0.55, 1.75, 0.15]); l(AT.eyes - 0.5, [0.55, 1.55, 0.10]); l(AT.eyes + 0.7, [0.50, 1.15, 0.05]); l(AT.dry - 1.2, [0.42, 0.35, 0.10]); l(AT.dry - 0.2, [0.55, 0.30, 0.04]); l(AT.door + 0.3, [0.89, 0.94, 0]); l(AT.open - 0.2, [0.92, 0.95, 0.02]); l(AT.open + 0.9, [2.4, 1.0, 0.03]); l(AT.through + 0.8, [3.6, 1.10, 0.25]); l(AT.hub - 0.1, [4.2, 1.18, 0]); l(AT.hub + 0.8, [4.9, 1.45, -0.55]);
  ORDER.forEach((name, i) => {
    const k = i + 1, t = AT.rooms + i * STAY, near = k === 3, [a, b] = VIEW[name];
    e(t, at(k, -0.32, -0.80, 1.38)); e(t + 0.55, near ? at(k, -0.24, -1.00, 1.42) : at(k, -0.34, -1.08, 1.42)); e(t + 1.35, at(k, -0.06, -0.62, 1.28)); e(t + 2.1, at(k, 0, -0.05, 1.16)); e(t + 3.3, at(k, 0.02, 0.26, 1.21)); e(t + 3.95, at(k, -0.03, -0.42, 1.24)); if (k === 3) e(t + 4.32, [HUB + 0.02, 1.42, 0.18]);
    l(t - 0.15, at(k, -0.38, -0.12, 0.93)); l(t + 0.45, at(k, -0.10, 0, 0.95)); l(t + 1.3, at(k, a[0] * 0.5, a[1], a[2])); l(t + 2.0, at(k, ...a)); l(t + 3.35, at(k, ...b)); l(t + 3.95, at(k, 0.30, -0.10, 1.10));
  });
  e(AT.ladder + 0.4, [HUB + 0.02, 1.46, 0]); e(AT.ladder + 1.3, [HUB + 0.08, 1.52, 0]); e(AT.top, [HUB + 0.10, 3.35, 0]); e(AT.end, [HUB + 0.10, 3.62, 0]);
  l(AT.ladder + 0.3, [HUB + 0.47, 1.30, 0.10]); l(AT.ladder + 1.3, [HUB + 0.40, 2.70, 0]); l(AT.top, [HUB + 0.30, 5.0, 0]); l(AT.end, [HUB + 0.45, 5.2, 0]);
}
/** Wann was zu lesen ist, in Sekunden des ganzen Rundgangs. Die Worte stehen in main.js. 7.4: siehe PATH.gate in stroll.js */
const IN = 7.4, room = (name) => IN + AT.rooms + ORDER.indexOf(name) * STAY;
export const SAID = { gate: [1.4, 5.6], pump: [IN + AT.pump + 0.2, IN + AT.dry - 1.0], hub: [IN + AT.hub, IN + AT.rooms + 0.6], library: [room('library') + 0.8, room('library') + 4.0], lab: [room('lab') + 0.8, room('lab') + 4.0], cabin: [room('cabin') + 0.8, room('cabin') + 4.0], garden: [IN + AT.end + 0.8, IN + AT.end + 5.0], home: [IN + AT.end + 13.2, IN + AT.end + 18.0] };
/** Was die ruhige Fassung zeigt */
export const STILLS = [AT.dry - 1.6, AT.hub + 0.9, ...ORDER.map((_, i) => AT.rooms + i * STAY + 2.7), AT.ladder + 2.2];

export class Visit extends Boarding {
  static SETS = ['dock', 'dockparts', 'hub'];

  seat(name, group) {
    if (name === 'hub') group.position.set(HUB, 0, 0); else if (ORDER.includes(name)) { group.matrixAutoUpdate = false; group.matrix.copy(placed(...wall(ORDER.indexOf(name) + 1), shift(0, 0.12, 0))); }
    if (this.seen) this.mirror(name, name === 'dock' ? V(0, 1.4, 0) : V(...(ORDER.includes(name) ? at(ORDER.indexOf(name) + 1, 0, 1.0, 1.2) : [HUB, 1.4, 0])), group);
  }
  /** In zwei Zimmern ist jemand: im Labor bei der Arbeit, in der unteren Koje im Schlaf */
  fetch(name) {
    const known = this.sets[name], got = super.fetch(name), info = this.index.reliefs?.[name]; if (!known && info) got.then(async (group) => { const m = await relief(this.renderer, this.base, name, info, uniforms.uTime); if (!this.skins[name]) return m.drop(); (this.people ??= {})[name] = m; group.add(m); }).catch(() => {}); return got;
  }
  drop(name) { this.people?.[name]?.drop(); if (this.people) delete this.people[name]; super.drop(name); }
  /** Was sich im Zimmer spiegelt: es selbst */
  mirror(name, spot, group) {
    const s = this.skins[name]; if (!rich.on || !s?.material) return; const pm = new T.PMREMGenerator(this.renderer), target = new T.WebGLCubeRenderTarget(256, { type: T.HalfFloatType }), eye = new T.CubeCamera(0.05, 20, target), shown = this.scene.children.map((o) => [o, o.visible]), level = this.shared.uLevel.value;
    const lone = !group.parent; if (lone) this.scene.add(group); for (const [o] of shown) o.visible = false; group.visible = true; s.power.fill(1); this.shared.uLevel.value = -9; eye.position.copy(spot); eye.update(this.renderer, this.scene);
    s.material.envMap = pm.fromCubemap(target.texture).texture; s.material.envMapIntensity = 0.7; s.material.needsUpdate = true; for (const [o, v] of shown) o.visible = v; if (lone) this.scene.remove(group); this.shared.uLevel.value = level; target.dispose(); pm.dispose();
  }
  /** Über der Leiter sieht man schon den Garten */
  open(picture) {
    const far = 2.6, m = this.garden = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(Math.PI / 2), new T.MeshBasicMaterial({ map: picture.texture, toneMapped: false })); m.scale.setScalar(2 * far * Math.tan(66 * Math.PI / 180)); m.position.set(HUB + 0.1, 3.2 + far, 0); m.visible = false; this.scene.add(m); this.picture = picture;
  }
  done() { super.done(); this.picture?.dispose(); }
  probe() { this.seen = true; for (const name of ['dock', 'hub']) this.seat(name, this.skins[name].group); if (this.skins.dock.material.envMap) Object.assign(this.skins.dockparts.material, { envMap: this.skins.dock.material.envMap, envMapIntensity: 0.7, needsUpdate: true }); }

  supply(t) { ORDER.forEach((name, i) => { const from = AT.rooms + i * STAY; if (t > from - 8 && t < from + STAY) this.fetch(name); else if (t > from + STAY + 1.1) this.drop(name); }); }

  update(time, age, aspect) {
    const t = age - (this.from ?? 0), { shared: s, skins } = this; this.supply(t); const inDock = t < AT.hub;
    // Das Wasser läuft ab
    const level = along([[AT.pump, 2.32], [AT.pump + 0.9, 2.02], [AT.eyes, 1.44], [AT.dry - 1.0, 0.28], [AT.dry, -0.12]], t), running = smooth(t, AT.pump, AT.pump + 0.5) * (1 - smooth(t, AT.dry, AT.dry + 0.8));
    s.uLevel.value = t < AT.pump ? 9 : level; s.uStir.value = 0.25 + 1.1 * running; s.uDay.value = 0; this.day.visible = false; this.surface.visible = t > AT.pump && level > -0.1 && level < 2.2 && inDock; this.surface.position.set(0, level, 0); { const r = level > 2.02 ? lerp(RADIUS, 0.45, (level - 2.02) / 0.25) : RADIUS; this.surface.scale.set(r, 1, r); }
    this.fall.value = 0.95 * smooth(t, AT.pump + 0.6, AT.pump + 2) * (1 - 0.8 * smooth(t, AT.dry, AT.dry + 4)); this.rain.visible = inDock && t > AT.pump; this.drift.visible = inDock && t < AT.dry; this.haze.visible = false; this.sparks.visible = false; this.rope.visible = false; for (const b of this.bulbs) b.visible = false;
    // Hebel, runde Tür, die Türen der Zimmer
    this['dock-pull']?.matrix.copy(placed(...LEVER, aboutX(1.35 - 1.85 * smooth(t, AT.dry - 0.2, AT.dry + 0.6)))); const wheel = 3.6 * smooth(t, AT.door + 0.5, AT.door + 1.2), ajar = 1.95 * along([[AT.open - 0.6, 0], [AT.open - 0.25, 0.10], [AT.open + 0.5, 0.78], [AT.open + 1.1, 1]], t); this['dock-flap']?.matrix.copy(placed(...FLAP, aboutZ(-ajar), shift(0, -0.60, 0)));
    this.leaves = ORDER.map((_, i) => { const from = AT.rooms + i * STAY; return 1.80 * along([[from + 0.10, 0], [from + 0.35, 0.10], [from + 1.0, 0.82], [from + 1.45, 1], [from + STAY - 0.15, 1], [from + STAY + 0.55, 0.16], [from + STAY + 0.95, 0]], t); });   // hinter einem fällt die Tür wieder zu
    this.leaves.forEach((a, i) => { const k = i + 1, W = [aboutZ(angle(k)), shift(0, DEEP, 0)], mesh = this[`hub${k}`]; mesh?.matrix.copy(placed(...W, shift(0.60, -0.075, 0), aboutZ(a), shift(-0.60, 0.075, 0), ...W.map((m) => m.clone().invert()).reverse())); });
    for (const [name, { group, power, wet }] of Object.entries(skins)) {
      const i = ORDER.indexOf(name); power.fill(name === 'dock' ? 0.72 : name === 'hub' ? lerp(0.85, 0.13, smooth(t, AT.ladder + 0.7, AT.ladder + 2.6)) : i < 0 ? 1 : BRIGHT[name]); group.visible = name === 'dock' || name === 'dockparts' ? t < AT.rooms + 0.6 : name === 'hub' ? t > AT.door : this.leaves[i] > 0.01 && t < AT.rooms + (i + 1) * STAY + 1.0;
      wet.value = name === 'dock' ? (t > AT.pump ? 1 - 0.3 * smooth(t, AT.dry, AT.dry + 10) : 0) * 1 : name === 'dockparts' ? 0.8 * Number(t > AT.pump) : 0;
    }
    if (this.garden) this.garden.visible = t > AT.hub - 1;
    for (const [name, m] of Object.entries(this.people ?? {})) m.live.uPower.value = (BRIGHT[name] ?? 1) * (name === 'lab' ? 0.42 : 0.8);
    if (this.people?.lab) { const { live } = this.people.lab; live.uBreath.value = 0.0045; live.uNod.value.set(0.006 * wobble(t * 0.5, 41) + 0.010 * smooth(t, AT.rooms + 3 * STAY + 2.2, AT.rooms + 3 * STAY + 3.2), 0.003 * wobble(t * 0.6, 43), 0); }
    if (this.people?.cabin) this.people.cabin.live.uBreath.value = 0.0030;
    this.damp.value = t < AT.pump ? 0 : 1 - 0.7 * smooth(t, AT.dry, AT.end); this.look_(t, time, aspect, running); this.hands_(t, time, wheel);
  }

  look_(t, time, aspect, running) {
    const { camera: c, shared: s, torch } = this, eye = along(EYES, t), look = along(LOOKS, t);
    let walk = smooth(t, AT.through + 0.6, AT.through + 1.2) * (1 - smooth(t, AT.rooms - 0.5, AT.rooms)); ORDER.forEach((_, i) => { const from = AT.rooms + i * STAY; walk += smooth(t, from + 0.9, from + 1.3) * (1 - smooth(t, from + 1.9, from + 2.3)) * 0.6 + smooth(t, from + 3.4, from + 3.8) * (1 - smooth(t, from + 4.5, from + 4.8)); }); walk = Math.min(1, walk);
    const step = t * 1.75 * Math.PI, sway = t < AT.eyes ? 0.012 : 0.0035, climb = smooth(t, AT.ladder + 1.2, AT.ladder + 1.7);
    c.position.set(eye[0] + sway * wobble(t, 1), eye[1] + sway * wobble(t, 5) + 0.012 * walk * Math.abs(Math.sin(step)) + 0.004 * Math.sin(t * 1.5) + 0.018 * climb * Math.sin(t * 5.2), eye[2] + sway * wobble(t, 9) + 0.008 * walk * Math.sin(step) + 0.014 * climb * Math.sin(t * 2.6));
    const q = [look[0] - c.position.x, look[1] - c.position.y, look[2] - c.position.z], j = 0.0018 * running; c.rotation.set(Math.atan2(q[1], Math.hypot(q[0], q[2])) + 0.006 * wobble(t, 3) + j * Math.sin(time * 71), Math.atan2(-q[0], -q[2]) + 0.008 * wobble(t, 7) + j * Math.sin(time * 63 + 1), 0.010 * wobble(t, 11) + 0.004 * walk * Math.sin(step) + (t < AT.eyes ? 0.012 * wobble(t, 13) : 0));
    c.fov = aspect >= 16 / 9 ? 72 : 2 * Math.atan(Math.tan(36 * Math.PI / 180) * Math.min(1.35, 16 / 9 / aspect)) * 180 / Math.PI; c.aspect = aspect; c.updateProjectionMatrix(); c.updateMatrixWorld();
    // Die Lampe an der Schulter braucht man hier nicht. Im Dock hängt eine über dir, ihr Licht färbt das Wasser und fällt auf deine Hände
    const dock = 1 - smooth(t, AT.through, AT.through + 1.2), room = ORDER.findIndex((_, i) => t > AT.rooms + i * STAY + 1.6 && t < AT.rooms + i * STAY + 3.7); s.uBeam.value = 0; s.uMurk.value.set(0.030, 0.118, 0.112);
    const from = dock > 0.5 ? V(0.02, 2.06, 0) : room >= 0 ? V(...at(room + 1, 0.1, 0.6, 1.75)) : t > AT.ladder + 1 ? V(HUB - 0.2, 4.0, 0.1) : V(HUB - 0.1, 2.2, 0.05), aim = c.position.clone().add(V(0, -0.7, 0)); if (torch.map) { torch.map.dispose(); torch.map = null; } torch.color.set(t > AT.ladder + 1 ? '#f4ffe0' : '#ffdcae'); torch.angle = 1.15; torch.penumbra = 0.9; torch.position.copy(from); torch.target.position.copy(aim); torch.target.updateMatrixWorld(); torch.intensity = dock > 0.5 ? 1.7 : lerp(1.8, 0.7, smooth(t, AT.ladder + 1.5, AT.ladder + 3.4));
    this.bounce.color.set('#d8b58c'); this.bounce.position.copy(c.position).add(V(0, 0.5, 0)).addScaledVector(V(0, 0, 1).applyQuaternion(c.quaternion), 0.5); this.bounce.intensity = 0.35; this.fill.intensity = 0.12; this.spark.intensity = 0; s.uTorch.value.copy(torch.position); s.uWay.value.set(0, -1, 0);
  }

  hands_(t, time) {
    const { diver: d, camera: c } = this, g = d.group, face = V(0, 0, -1).applyQuaternion(c.quaternion), climbing = t > AT.ladder + 1.2; let yaw = Math.atan2(face.x, face.z); if (climbing) yaw = Math.PI / 2;
    g.visible = true; g.rotation.set(0, yaw, 0); g.quaternion.setFromEuler(g.rotation); g.position.copy(c.position).sub(V(0, 0.334, 0.085).multiplyScalar(SIZE).applyQuaternion(g.quaternion)); g.updateMatrixWorld(); d.pose(time, { rest: 0 });
    const steps = t * 1.75 * Math.PI, walking = smooth(t, AT.through + 0.6, AT.through + 1.2) * (1 - smooth(t, AT.ladder, AT.ladder + 1)); for (const { hip, knee, foot, side } of d.legs) { const w = walking * Math.sin(steps + (side > 0 ? Math.PI : 0)), up = climbing ? Math.max(0, Math.sin(c.position.y * 12 + (side > 0 ? Math.PI : 0))) : 0; hip.rotation.set((climbing ? -0.5 - 0.6 * up : 0) - 0.24 * w, 0, side * 0.05); knee.rotation.x = (climbing ? 0.7 + 0.9 * up : 0) + 0.12 * walking + 0.30 * Math.max(0, -w) + 0.05; foot.rotation.x = 0; }
    const turn = g.quaternion.clone().invert(), local = (p) => p.clone().sub(g.position).applyQuaternion(turn).divideScalar(SIZE).toArray(), way = (v) => v.clone().applyQuaternion(turn).toArray(), [left, right] = d.arms[0].side > 0 ? d.arms : [d.arms[1], d.arms[0]];
    const hold = (arm, p, palm, fingers, pole, k, hand = 'rest') => { if (k > 0.001) d.reach(arm, { at: local(p), palm: way(palm), fingers: way(fingers), pole: way(pole), hand }, k); }, within = (a, b, c_, d_) => smooth(t, a, b) * (1 - smooth(t, c_, d_));
    const wrap = (arm, p, thumb, palm, pole, k, off = 0) => { const n = palm.clone().addScaledVector(thumb, -palm.dot(thumb) / thumb.lengthSq()).normalize(); hold(arm, p.clone().addScaledVector(n, -0.045 * off), n, arm.side > 0 ? thumb.clone().cross(n) : n.clone().cross(thumb), pole, k, 'grip'); };
    // Unter Wasser: die Hände schweben ein wenig vor dir, dann am Hebel der Pumpe
    if (this['dock-flap']) { const m = this['dock-flap'].matrix, k = within(AT.door - 0.1, AT.door + 0.45, AT.open + 0.5, AT.open + 0.95), a0 = 3.6 * smooth(t, AT.door + 0.5, AT.door + 1.2); for (const [arm, s] of [[left, -1], [right, 1]]) { const a = (s > 0 ? 0.25 : Math.PI - 0.25) + (a0 % 1.2) * -0.8, to = (x, y, z) => V(x, y, z).transformDirection(m); hold(arm, V(-0.095, Math.sin(a) * 0.13, Math.cos(a) * 0.13).applyMatrix4(m), to(1, 0, 0), to(0.25, -Math.sin(a), -Math.cos(a)), V(-0.3, -0.8, s * 0.8), k, 'grip'); } }
    { const k = within(AT.through - 0.55, AT.through - 0.05, AT.through + 0.35, AT.through + 0.8); hold(left, V(0.80, 1.18, -0.49), V(0.2, 0.3, -1), V(0.3, 1, -0.2), V(-0.5, -0.8, -0.6), k, 'flat'); hold(right, V(0.80, 1.10, 0.51), V(0.2, 0.3, 1), V(0.3, 1, 0.2), V(-0.5, -0.8, 0.6), k, 'flat'); }
    // Je Tür: am Griff ziehen, dann eine Hand an den Rahmen, während du hineinschaust
    ORDER.forEach((_, i) => {
      const from = AT.rooms + i * STAY; if (t < from - 0.8 || t > from + STAY) return; const k = i + 1, a = this.leaves[i], swing = placed(...wall(k), shift(0.60, -0.075, 0), aboutZ(a), shift(-0.60, 0.075, 0)), p = V(-0.340, 0.920, 0.148).applyMatrix4(swing), to = (x, y, z) => V(x, y, z).transformDirection(swing), fixed = placed(...wall(k)), out = (x, y, z) => V(x, y, z).transformDirection(fixed);   // im Spiel: x an der Wand entlang, y hoch, z aus der Wand heraus
      wrap(right, p, to(-1, 0, 0), to(0, -0.10, -1), out(0.5, -0.9, 0.3), within(from - 0.55, from, from + 0.85, from + 1.25));
      const lean = within(from + 1.55, from + 2.05, from + 3.45, from + 3.85); hold(left, V(-0.505, 1.10, 0.03).applyMatrix4(fixed), out(-1, 0.25, 0), out(-0.15, 1, -0.35), out(-0.5, -0.8, 0.6), lean, 'flat');
    });
    // Die Leiter: je Hand die nächste Sprosse in Griffhöhe
    for (const [arm, s, k] of [[left, 1, within(AT.ladder + 0.7, AT.ladder + 1.3, AT.end + 1, AT.end + 2)], [right, -1, within(AT.ladder + 0.9, AT.ladder + 1.5, AT.end + 1, AT.end + 2)]]) { const y = c.position.y - 0.06 + (s > 0 ? 0.13 : 0), n = (y - 0.30) / 0.262, i = Math.round(n), f = n - i, off = smooth(Math.abs(f), 0.32, 0.5); wrap(arm, V(HUB + 0.445, 0.30 + 0.262 * (i + smooth(Math.abs(f), 0.36, 0.5) * 0.5 * Math.sign(f)), -s * 0.095), V(0, 0, s), V(1, -0.35, 0), V(0.1, -0.8, -s * 0.7), k, off); }
  }
}
