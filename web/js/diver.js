// Du selbst, im Taucheranzug: orange, mit Haube und Maske. Das Gesicht bleibt hinter dem Glas. Schaut nach +z, der Nullpunkt liegt am Gürtel.
// Mit Beinen und Flossen (whole) schwimmt man damit auch, siehe assembly.js.
import * as T from '../vendor/three.js';
import { ball, box, brass, can, cream, ring } from './forms.js';
import { part, weld } from './models.js';
import { named } from './polish.js';
import { rich, seaMaterial } from './shaders.js';

const suit = '#c9622a', seam = '#8d3f1b', hood = '#22424c', coal = '#1c262c', skin = '#b98463';
const A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), D = new T.Vector3(), M = new T.Matrix4(), N = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Quaternion();
const capsule = (r, length, color, at, turn = [0, 0, 0], scale = [1, 1, 1]) => part(new T.CapsuleGeometry(r, length, 8, 20), color, { at, turn, scale });
const orb = (r, color, at, scale = [1, 1, 1]) => part(new T.SphereGeometry(r, 28, 20), color, { at, scale });
const mesh = (parts, material) => new T.Mesh(weld(T.mergeGeometries(parts.map((g) => { g.deleteAttribute('uv'); return g; }))), material);

/** Auf „Tiefsee“ ist die Maske wirklich durchsichtig: Im Glas spiegelt sich das Wasser, am oberen Rand die helle Oberfläche, dahinter liegt schwach das Gesicht */
const GLASS = /* glsl */`
  #ifdef RICH
  { vec3 look_ = normalize(cameraPosition - vWorld), up_ = reflect(-look_, nw); float f_ = 0.05 + 0.95 * pow(1.0 - max(0.0, dot(look_, nw)), 4.0), film_ = texture2D(tRock, vStick.xy * 11.0).a, haze_ = smoothstep(0.45, 0.75, film_);
    vec3 sky_ = waterColor(normalize(vec3(up_.x, abs(up_.y) * 0.8 + 0.12, up_.z))) * (1.1 + 1.5 * smoothstep(0.0, 0.8, up_.y)); float glow_ = smoothstep(0.004, 0.034, vStick.y - 0.052 + 0.25 * vStick.x);
    diffuseColor = vec4(vec3(0.02, 0.05, 0.055), 0.40 + 0.40 * f_ + 0.10 * haze_ + 0.20 * glow_); metalnessFactor = 0.0; roughnessFactor = 0.10; totalEmissiveRadiance = sky_ * (0.16 + 0.75 * f_ + 0.62 * glow_ + 0.05 * haze_) * uDim; }
  #endif`;
/** Deine eigenen Hände, wenn der Film mit deinen Augen schaut: Finger, die sich krümmen, feine Ärmel, links der Tauchcomputer. Siehe richpack/hands.py */
const MOODS = ['rest', 'grip', 'flat'], CENTRE = { old: [0.022, 0.012], open: [0.030, 0.008], rest: [0.032, 0.012], grip: [0.0409, 0.0136], flat: [0.034, 0.0065] };   // wie weit vor dem Handgelenk und vor der Handfläche das liegt, was sie anfasst
let glove_ = null, dial = null;
function glove() {
  if (glove_) return glove_; const open = named('yard-hand-open'), g = glove_ = new T.BufferGeometry(); for (const [k, a] of Object.entries(open.attributes)) g.setAttribute(k, a); g.setIndex(open.index); g.boundingSphere = open.boundingSphere; g.userData.shared = true;
  const less = (a, b, scale) => { const out = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { out[i * 3] = a.getX(i) - b.getX(i); out[i * 3 + 1] = a.getY(i) - b.getY(i); out[i * 3 + 2] = a.getZ(i) - b.getZ(i); } return new T.Float32BufferAttribute(out, 3); }, all = MOODS.map((m) => named(`yard-hand-${m}`));
  g.morphTargetsRelative = true; g.morphAttributes.position = all.map((q) => less(q.attributes.position, open.attributes.position)); g.morphAttributes.normal = all.map((q) => less(q.attributes.normal, open.attributes.normal)); return g;
}
/** Die Anzeige: Tiefe groß, darunter Zeit und Wassertemperatur, wie auf einem Flüssigkristall */
function watch() {
  if (dial) return dial; const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#0d1a18'; x.fillRect(0, 0, 512, 512); const g = x.createRadialGradient(230, 210, 20, 256, 256, 260); g.addColorStop(0, '#9fb8a0'); g.addColorStop(1, '#6f8a76'); x.fillStyle = g; x.beginPath(); x.arc(256, 256, 232, 0, 7); x.fill();
  x.fillStyle = '#101c17'; x.textAlign = 'center'; x.font = '700 150px "Courier New", monospace'; x.fillText('12.4', 236, 262); x.font = '700 54px "Courier New", monospace'; x.fillText('m', 420, 262); x.fillRect(66, 292, 380, 5); x.font = '700 74px "Courier New", monospace'; x.fillText('07:31', 256, 366); x.font = '700 46px "Courier New", monospace'; x.fillText('9°C', 256, 426); x.fillText('DIVE', 256, 118);
  for (let i = 0; i < 9; i++) x.fillRect(150 + i * 24, 136, 16, i < 6 ? 18 : 5); dial = new T.CanvasTexture(c); dial.colorSpace = T.SRGBColorSpace; dial.anisotropy = 8; return dial;
}
/** Aus den eigenen Augen sieht man die Ärmel von ganz nah: Zum Ellenbogen hin sind sie so schlank wie echte, am Handgelenk passen sie an den Handschuh */
const lean_ = {};
function lean(name, share) {
  if (lean_[name]) return lean_[name]; const g = lean_[name] = named(name).clone(), p = g.attributes.position = new T.Float32BufferAttribute(named(name).attributes.position.count * 3, 3), from = named(name).attributes.position; g.userData = { shared: true };
  for (let i = 0; i < p.count; i++) { const y = from.getY(i), k = share(y); p.setXYZ(i, from.getX(i) * k, y, from.getZ(i) * k); } return g;
}
const taper = (y) => T.MathUtils.lerp(0.72, 1, T.MathUtils.smoothstep(-y, 0.018, 0.082)) * T.MathUtils.lerp(1, 1.36, T.MathUtils.smoothstep(-y, 0.0785, 0.0850));   // ganz vorn ein runder Saum, in dem der Handschuh steckt
function own(arm, cloth) {
  const { shoulder, elbow, wrist, side } = arm;
  const put = (to, g) => { const m = new T.Mesh(g, cloth); m.frustumCulled = false; to.add(m); return m; };
  for (const j of [shoulder, elbow]) for (const m of j.children) if (m.isMesh) m.visible = false;
  put(shoulder, lean('yard-sleeve-upper', () => 0.74)); put(elbow, lean('yard-sleeve-fore', taper)); arm.glove = put(wrist, glove()); arm.glove.scale.x = side; arm.glove.updateMorphTargets(); arm.glove.morphTargetInfluences = MOODS.map((_, i) => Number(!i));
  if (side > 0) { const w = put(elbow, lean('yard-dive-watch', () => taper(-0.056))), face = new T.Mesh(new T.CircleGeometry(0.0105, 48), new T.MeshPhysicalMaterial({ map: watch(), roughness: 0.55, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.5 })); face.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(0, -1, 0), new T.Vector3(0, 0, -1), new T.Vector3(1, 0, 0))); face.position.set((0.0162 + 0.00705) * taper(-0.056) + 0.0001, -0.0560, 0); face.frustumCulled = false; w.add(face); }
}
/** boots: Füßlinge statt Flossen, die gibt es nur auf der Stufe „Tiefsee“ */
export function createDiver({ whole = false, boots = false, mine = false, dress = (m) => m } = {}) {
  const cloth = dress(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.05 })), glass = seaMaterial(new T.MeshStandardMaterial({ color: '#1d3a44', roughness: 0.05, metalness: 0.9, envMapIntensity: 2.2 }), { caustics: '0.0', fragment: GLASS, skin: '' });
  const group = new T.Group(), head = new T.Group(), arms = [-1, 1].map((s) => {
    const shoulder = new T.Group(), elbow = new T.Group(), wrist = new T.Group(); wrist.position.y = -0.093; elbow.add(wrist);
    shoulder.position.set(s * 0.098, 0.215, 0); elbow.position.y = -0.112; shoulder.rotation.order = 'ZXY';
    shoulder.add(mesh([capsule(0.030, 0.085, suit, [0, -0.055, 0]), orb(0.036, suit, [0, 0, 0]), ring(0.031, 0.004, seam, [0, -0.070, 0], [Math.PI / 2, 0, 0])], cloth), elbow);
    elbow.add(mesh([capsule(0.026, 0.080, suit, [0, -0.050, 0]), orb(0.029, coal, [0, 0, 0], [1, 1.1, 1]), can(0.029, 0.027, 0.026, hood, [0, -0.090, 0]), orb(0.027, hood, [0, -0.122, 0.002], [0.72, 1.15, 0.95]), capsule(0.0085, 0.024, hood, [0, -0.118, 0.026], [0.9, 0, 0]),
      ...[-1, 0, 1].map((i) => capsule(0.0082, 0.030, hood, [0, -0.152 + Math.abs(i) * 0.003, i * 0.0145], [i * -0.10, 0, 0]))], cloth));
    return { shoulder, elbow, wrist, side: s };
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
    hip.position.set(s * 0.046, 0.025, 0); knee.position.y = -0.165; if (mine) knee.position.z = -0.005; foot.position.y = -0.165;
    hip.add(mesh([capsule(0.043, 0.120, suit, [0, -0.075, 0], [0, 0, 0], [1, 1, 0.95]), orb(0.048, suit, [0, -0.005, 0]), ...(s > 0 ? [box(0.014, 0.075, 0.030, coal, [0.046, -0.085, 0], [0, 0, 0], 0.004), can(0.007, 0.007, 0.035, brass, [0.046, -0.040, 0], [0, 0, 0], 8)] : [])], cloth), knee);   // am rechten Bein ein Messer
    knee.add(mesh([capsule(0.033, 0.110, suit, [0, -0.080, 0]), orb(0.036, coal, [0, 0, 0.004], [1, 1.1, 1]), ring(0.030, 0.005, seam, [0, -0.128, 0], [Math.PI / 2, 0, 0])], cloth), foot);
    foot.add(mesh([orb(0.032, coal, [0, -0.008, 0.012], [0.95, 0.80, 1.5]), box(0.074, 0.011, 0.105, coal, [0, -0.020, 0.095], [0.06, 0, 0], 0.004), box(0.094, 0.007, 0.100, '#d8b23c', [0, -0.026, 0.185], [0.06, 0, 0], 0.003), ...[-1, 1].map((q) => box(0.007, 0.015, 0.180, coal, [q * 0.040, -0.022, 0.140], [0.06, q * 0.05, 0], 0.003))], cloth));
    hip.add(knee); knee.add(foot);
    return { hip, knee, foot, side: s };
  }) : [];
  group.add(...legs.map((l) => l.hip));
  group.traverse((o) => { o.frustumCulled = false; });
  /** Auf „Tiefsee“ sind die Hände eigene Teile, damit sich die Handgelenke beugen. Die Formen dafür lädt polish.js erst nach und nach */
  let equipped = false;
  const equip = () => {
    if (rich.on && !equipped && named('yard-glove')) {
      equipped = true; Object.assign(glass, { transparent: true, depthWrite: false, needsUpdate: true }); const add = (to, name) => { const m = new T.Mesh(named(name), cloth); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; to.add(m); return m; };
      if (mine && named('yard-hand-open')) for (const a of arms) own(a, cloth);
      else for (const a of arms) add(a.wrist, 'yard-glove').scale.x = a.side;   // die Handfläche zeigt nach innen
      if (boots) for (const l of legs) { for (const m of l.foot.children) m.visible = false; add(l.foot, 'yard-boot'); }
    }
    for (const a of arms) a.wrist.visible = rich.on;
  };
  /** Führt eine Hand an eine Stelle. at: Mitte der Handfläche, palm: wohin die Handfläche zeigt, fingers: wohin die Finger, pole: wohin der Ellenbogen, alles wie der Körper gedreht. k: wie sehr */
  const LONG = 0.112, FORE = 0.093;
  const home = arms.map((a) => a.shoulder.position.clone());
  const reach = ({ shoulder, elbow, wrist, side, glove }, { at, palm, fingers, pole, hand }, k = 1) => {
    if (k <= 0) return; if (glove) MOODS.forEach((m, i) => { glove.morphTargetInfluences[i] += ((m === hand ? 1 : 0) - glove.morphTargetInfluences[i]) * k; });
    const [down, out] = glove ? CENTRE[hand] ?? CENTRE.open : CENTRE.old; if (glove) { const f = A.set(...fingers).normalize(), n = B.set(...palm).addScaledVector(f, -f.dot(B)).normalize(), to = C.set(...at).addScaledVector(f, -down).addScaledVector(n, -out).sub(home[arms.findIndex((a) => a.shoulder === shoulder)]), far = to.length(), more = Math.max(0, Math.min(0.10, far - (LONG + FORE) * 0.965)); shoulder.position.addScaledVector(to, more / far * k); }   // die ganze Schulter schiebt sich mit vor
    const f = C.set(...fingers).normalize(), n = D.set(...palm).addScaledVector(f, -f.dot(D)).normalize(), to = A.set(...at).addScaledVector(f, -down).addScaledVector(n, -out).sub(shoulder.position), far = Math.min(to.length(), (LONG + FORE) * 0.995), bent = Math.PI - Math.acos(T.MathUtils.clamp((LONG * LONG + FORE * FORE - far * far) / (2 * LONG * FORE), -1, 1));
    const axis = (m, y, x) => { y.normalize(); x.addScaledVector(y, -x.dot(y)).normalize(); return m.makeBasis(x.clone(), y.clone(), new T.Vector3().crossVectors(x, y)); };
    axis(N, new T.Vector3(0, -LONG - FORE * Math.cos(bent), FORE * Math.sin(bent)), new T.Vector3(1, 0, 0)); axis(M, to.clone(), new T.Vector3().crossVectors(to, B.set(...pole)));
    Q.setFromRotationMatrix(M.multiply(N.transpose())); shoulder.quaternion.slerp(Q, k); P.setFromAxisAngle(B.set(1, 0, 0), -bent); elbow.quaternion.slerp(P, k);
    axis(N, new T.Vector3(0, -1, 0), new T.Vector3(-side, 0, 0)); axis(M, f.clone(), n.clone()); Q.setFromRotationMatrix(M.multiply(N.transpose())).premultiply(P.copy(shoulder.quaternion).multiply(elbow.quaternion).invert());
    const most = 1.25, turn = 2 * Math.acos(Math.min(1, Math.abs(Q.w))); if (turn > most) Q.slerp(P.identity(), 1 - most / turn);   // weiter beugt sich kein Handgelenk
    wrist.quaternion.slerp(Q, k);
  };
  /** Flossenschlag: kick 0 fast ruhig bis 1 kräftig. Beim Schwimmen zeigen die Füße nach hinten, im Stehen (stand) nach vorn */
  const kick = (time, strength, stand = 0) => { for (const { hip, knee, foot, side } of legs) { const a = Math.sin(time * (2.2 + 3.4 * strength) + (side > 0 ? Math.PI : 0)), late = Math.sin(time * (2.2 + 3.4 * strength) + (side > 0 ? Math.PI : 0) - 0.9), k = 0.12 + 0.30 * strength; hip.rotation.set(a * k - 0.10 * stand, 0, side * 0.05); knee.rotation.x = 0.16 + k * 0.7 * (1 - late) * 0.8; foot.rotation.x = (1.30 - 0.95 * stand) + late * k * 0.7; } };
  /** Haltung: rest 0..1 stützt die Hände auf den Rand der Luke, wave 0..1 hebt den linken Arm und winkt */
  /** Winken wie ein Mensch: Der Ellenbogen bleibt fast stehen, der Unterarm pendelt, die Hand kommt einen Augenblick später nach. Drei-, viermal kräftig, dann kurz lockerer. pace: unter Wasser langsamer */
  const hello = (arm, time, k, pace) => {
    const s = arm.side, a = time * pace, full = 0.62 + 0.38 * Math.sin(a * 0.145 + 0.6) + 0.10 * Math.sin(a * 0.31), sway = Math.sin(a + 0.22 * Math.sin(a * 0.5)), late = Math.sin(a - 0.75 + 0.22 * Math.sin(a * 0.5)), fore = 0.10 + 0.40 * full * sway, hand = fore * 0.75 + 0.34 * full * late;
    const ex = 0.098 + 0.094 + 0.006 * late * full, ey = 0.215 + 0.022 + 0.008 * Math.sin(a * 2 - 0.4) * full, ez = 0.046, up = 0.112;
    reach(arm, { at: [s * (ex + up * Math.sin(fore)), ey + up * Math.cos(fore) * 0.985, ez + 0.026 + 0.006 * late], palm: [s * -0.22 + 0.16 * sway * s, -0.10, 1], fingers: [s * Math.sin(hand), Math.cos(hand), 0.10 + 0.05 * late], pole: [s * 0.95, -0.28, 0.30] }, k);
  };
  const pose = (time, { rest = 1, wave = 0, yaw = 0, nod = 0, pace = 7.4 } = {}) => {
    equip(); head.rotation.set(nod, yaw, 0, 'YXZ'); for (const { glove } of arms) glove?.morphTargetInfluences.fill(0).fill(1, 0, 1); arms.forEach((a, i) => a.shoulder.position.copy(home[i]));
    for (const { shoulder, elbow, wrist, side } of arms) {
      const w = side > 0 && !rich.on ? wave : 0, r = rest * (1 - w), swing = Math.sin(time * 6.2) * 0.42 * w;
      shoulder.rotation.set(-0.10 * (1 - r) - 0.62 * r - 0.15 * w, 0, side * (0.12 + 0.62 * r + 2.45 * w));
      elbow.rotation.set(-0.25 * (1 - r) * (1 - w) - 0.55 * r, 0, side * (-0.30 * r + 0.35 * w) + swing); wrist.rotation.set(0, 0, 0.55 * w * Math.sin(time * 6.2 - 0.7));   // die Hand schwingt dem Arm hinterher
    }
    if (rich.on && wave > 0) hello(arms.find((a) => a.side > 0), time, T.MathUtils.smoothstep(wave, 0, 1), pace);
  };
  pose(0);
  if (whole) kick(0, 0);
  return { group, head, arms, legs, pose, kick, reach, equip };
}
