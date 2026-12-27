// Du selbst, im Taucheranzug: orange, mit Haube und Maske. Das Gesicht bleibt hinter dem Glas. Schaut nach +z, der Nullpunkt liegt am Gürtel.
// Mit Beinen und Flossen (whole) schwimmt man damit auch, siehe assembly.js.
import * as T from '../vendor/three.js';
import { ball, box, brass, can, cream, ring } from './forms.js';
import { part, weld } from './models.js';

const suit = '#c9622a', seam = '#8d3f1b', hood = '#22424c', coal = '#1c262c', skin = '#b98463';
const capsule = (r, length, color, at, turn = [0, 0, 0], scale = [1, 1, 1]) => part(new T.CapsuleGeometry(r, length, 8, 20), color, { at, turn, scale });
const orb = (r, color, at, scale = [1, 1, 1]) => part(new T.SphereGeometry(r, 28, 20), color, { at, scale });
const mesh = (parts, material) => new T.Mesh(weld(T.mergeGeometries(parts.map((g) => { g.deleteAttribute('uv'); return g; }))), material);

export function createDiver({ whole = false, dress = (m) => m } = {}) {
  const cloth = dress(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.05 })), glass = new T.MeshStandardMaterial({ color: '#1d3a44', roughness: 0.05, metalness: 0.9, envMapIntensity: 2.2 });
  const group = new T.Group(), head = new T.Group(), arms = [-1, 1].map((s) => {
    const shoulder = new T.Group(), elbow = new T.Group();
    shoulder.position.set(s * 0.098, 0.215, 0); elbow.position.y = -0.112; shoulder.rotation.order = 'ZXY';
    shoulder.add(mesh([capsule(0.030, 0.085, suit, [0, -0.055, 0]), orb(0.036, suit, [0, 0, 0]), ring(0.031, 0.004, seam, [0, -0.070, 0], [Math.PI / 2, 0, 0])], cloth), elbow);
    elbow.add(mesh([capsule(0.026, 0.080, suit, [0, -0.050, 0]), orb(0.029, coal, [0, 0, 0], [1, 1.1, 1]), can(0.029, 0.027, 0.026, hood, [0, -0.090, 0]), orb(0.027, hood, [0, -0.122, 0.002], [0.72, 1.15, 0.95]), capsule(0.0085, 0.024, hood, [0, -0.118, 0.026], [0.9, 0, 0]),
      ...[-1, 0, 1].map((i) => capsule(0.0082, 0.030, hood, [0, -0.152 + Math.abs(i) * 0.003, i * 0.0145], [i * -0.10, 0, 0]))], cloth));
    return { shoulder, elbow, side: s };
  });
  group.add(mesh([
    capsule(0.080, 0.150, suit, [0, 0.110, 0], [0, 0, 0], [1.18, 1, 0.84]), capsule(0.052, 0.120, suit, [0, 0.212, 0], [0, 0, Math.PI / 2], [1, 1, 0.92]),
    ring(0.052, 0.018, hood, [0, 0.262, 0], [Math.PI / 2, 0, 0]), box(0.014, 0.150, 0.006, coal, [0, 0.150, 0.0690]), can(0.007, 0.007, 0.010, brass, [0, 0.222, 0.0725], [Math.PI / 2, 0, 0], 10),
    ...[-1, 1].flatMap((s) => [box(0.020, 0.185, 0.010, coal, [s * 0.054, 0.165, 0.064], [-0.05, 0, 0], 0.004), box(0.021, 0.012, 0.014, brass, [s * 0.054, 0.185, 0.066], [0, 0, 0], 0.003), box(0.020, 0.185, 0.010, coal, [s * 0.054, 0.165, -0.064], [0.05, 0, 0], 0.004)]),
    ring(0.082, 0.012, coal, [0, 0.040, 0], [Math.PI / 2, 0, 0]).scale(1.16, 1, 0.86), box(0.038, 0.026, 0.010, cream, [-0.054, 0.120, 0.071], [0, 0, 0], 0.004),
    can(0.044, 0.044, 0.170, '#d8b23c', [0, 0.140, -0.108], [0, 0, 0], 24), ball(0.044, '#d8b23c', [0, 0.225, -0.108], [1, 0.8, 1]), can(0.012, 0.014, 0.036, brass, [0, 0.270, -0.108], [0, 0, 0], 12), box(0.090, 0.016, 0.052, coal, [0, 0.185, -0.090], [0, 0, 0], 0.005),
  ], cloth), head, ...arms.map((a) => a.shoulder));
  head.position.set(0, 0.272, 0);
  const visor = mesh([orb(0.050, '#ffffff', [0, 0.062, 0.031], [0.98, 0.56, 0.66])], glass);
  head.add(mesh([
    orb(0.066, hood, [0, 0.056, -0.004], [0.96, 1.12, 1]), capsule(0.034, 0.030, hood, [0, 0.004, 0]), orb(0.050, skin, [0, 0.040, 0.021], [0.80, 0.92, 0.92]), orb(0.010, '#a4705a', [0, 0.014, 0.0600], [1.4, 0.34, 0.55]),
    part(new T.TorusGeometry(0.0455, 0.0078, 10, 36), coal, { at: [0, 0.062, 0.044], scale: [1.06, 0.64, 1.4] }), box(0.140, 0.014, 0.014, coal, [0, 0.062, -0.002], [0, 0, 0], 0.005), ring(0.0665, 0.0065, coal, [0, 0.062, -0.003], [Math.PI / 2, 0, 0]),
  ], cloth), visor);
  const legs = whole ? [-1, 1].map((s) => {
    const hip = new T.Group(), knee = new T.Group(), foot = new T.Group();
    hip.position.set(s * 0.046, 0.025, 0); knee.position.y = -0.165; foot.position.y = -0.165;
    hip.add(mesh([capsule(0.043, 0.120, suit, [0, -0.075, 0], [0, 0, 0], [1, 1, 0.95]), orb(0.048, suit, [0, -0.005, 0]), ...(s > 0 ? [box(0.014, 0.075, 0.030, coal, [0.046, -0.085, 0], [0, 0, 0], 0.004), can(0.007, 0.007, 0.035, brass, [0.046, -0.040, 0], [0, 0, 0], 8)] : [])], cloth), knee);   // am rechten Bein ein Messer
    knee.add(mesh([capsule(0.033, 0.110, suit, [0, -0.080, 0]), orb(0.036, coal, [0, 0, 0.004], [1, 1.1, 1]), ring(0.030, 0.005, seam, [0, -0.128, 0], [Math.PI / 2, 0, 0])], cloth), foot);
    foot.add(mesh([orb(0.032, coal, [0, -0.008, 0.012], [0.95, 0.80, 1.5]), box(0.074, 0.011, 0.105, coal, [0, -0.020, 0.095], [0.06, 0, 0], 0.004), box(0.094, 0.007, 0.100, '#d8b23c', [0, -0.026, 0.185], [0.06, 0, 0], 0.003), ...[-1, 1].map((q) => box(0.007, 0.015, 0.180, coal, [q * 0.040, -0.022, 0.140], [0.06, q * 0.05, 0], 0.003))], cloth));
    hip.add(knee); knee.add(foot);
    return { hip, knee, foot, side: s };
  }) : [];
  group.add(...legs.map((l) => l.hip));
  group.traverse((o) => { o.frustumCulled = false; });
  /** Flossenschlag: kick 0 fast ruhig bis 1 kräftig. Beim Schwimmen zeigen die Füße nach hinten, im Stehen (stand) nach vorn */
  const kick = (time, strength, stand = 0) => { for (const { hip, knee, foot, side } of legs) { const a = Math.sin(time * (2.2 + 3.4 * strength) + (side > 0 ? Math.PI : 0)), late = Math.sin(time * (2.2 + 3.4 * strength) + (side > 0 ? Math.PI : 0) - 0.9), k = 0.12 + 0.30 * strength; hip.rotation.set(a * k - 0.10 * stand, 0, side * 0.05); knee.rotation.x = 0.16 + k * 0.7 * (1 - late) * 0.8; foot.rotation.x = (1.30 - 0.95 * stand) + late * k * 0.7; } };
  /** Haltung: rest 0..1 stützt die Hände auf den Rand der Luke, wave 0..1 hebt den linken Arm und winkt */
  const pose = (time, { rest = 1, wave = 0, yaw = 0, nod = 0 } = {}) => {
    head.rotation.set(nod, yaw, 0, 'YXZ');
    for (const { shoulder, elbow, side } of arms) {
      const w = side > 0 ? wave : 0, r = rest * (1 - w), swing = Math.sin(time * 6.2) * 0.42 * w;
      shoulder.rotation.set(-0.10 * (1 - r) - 0.62 * r - 0.15 * w, 0, side * (0.12 + 0.62 * r + 2.45 * w));
      elbow.rotation.set(-0.25 * (1 - r) * (1 - w) - 0.55 * r, 0, side * (-0.30 * r + 0.35 * w) + swing);
    }
  };
  pose(0);
  if (whole) kick(0, 0);
  return { group, head, arms, legs, pose, kick };
}
