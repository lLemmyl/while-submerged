// Was das Meer vorbeischickt (Ereignisse, siehe game/sea.py): eine Kiste, eine Schildkröte oder eine Strömung.
import * as T from '../vendor/three.js';
import { cylinder, part, soften, weld } from './models.js';
import { fbm, tube, wing } from './nature.js';
import { FLESH, GEAR, rich, seaMaterial, uniforms } from './shaders.js';
import { GOODS } from './traces.js';
import { named, refined } from './polish.js';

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
  const g = weld(T.mergeGeometries(parts)); g.userData.better = () => named('yard-chest');   // Tiefsee: richpack/chest.py
  return g;
}

/** Abstand zur Grenze zwischen den zwei nächsten Punkten (0 = genau auf der Fuge) und der nächste Punkt */
function cell(p, seeds) {
  let a = 9, b = 9, id = 0;
  seeds.forEach((s, i) => { const d = Math.hypot(...s.map((v, k) => v - p[k])); if (d < a) { b = a; a = d; id = i; } else if (d < b) b = d; });
  return [b - a, id, a];
}
/** Haut mit Schuppen: dunkle Flecken, helle Fugen */
function skin(g, size = 0.040) {   // unten hell wie bei echten Schildkröten, sonst wären die Flossen im eigenen Schatten schwarz
  const p = g.attributes.position, c = [], dark = new T.Color('#33452c'), deep = new T.Color('#222f21'), line = new T.Color('#83866a'), out = new T.Color(), pale = new T.Color('#c9c29a'), n = g.attributes.normal, v = V();
  const jitter = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).divideScalar(size);
    const seeds = [], [x, y, z] = v.toArray().map(Math.floor);
    for (let k = 0; k < 27; k++) { const o = [x + k % 3 - 1, y + Math.floor(k / 3) % 3 - 1, z + Math.floor(k / 9) - 1]; seeds.push(o.map((n, j) => n + 0.15 + 0.7 * jitter(o[0] + j * 17, o[1], o[2]))); }
    const [edge, id] = cell(v.toArray(), seeds);
    out.copy(id % 2 ? dark : deep).lerp(line, 1 - T.MathUtils.smoothstep(edge, 0.03, 0.26)).lerp(pale, 0.86 * T.MathUtils.smoothstep(-n.getY(i), 0.05, 0.6)).toArray(c, i * 3);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  g.deleteAttribute('uv');
  return g.index ? g.toNonIndexed() : g;
}

const ALGAE = new T.Color('#3a4526');
/** Panzer: gewölbt, hinten schmaler, mit echten Schildern, Fugen und gezacktem Rand */
function carapace(real = false) {
  const rings = real ? 90 : 26, around = real ? 288 : 84, position = [], colors = [], index = [], out = new T.Color(), smooth = T.MathUtils.smoothstep;
  const plates = [[0, 0.74], [0, 0.36], [0, -0.03], [0, -0.42], [0, -0.78], ...[-1, 1].flatMap((s) => [[s * 0.50, 0.58], [s * 0.60, 0.16], [s * 0.56, -0.28], [s * 0.42, -0.66]])];
  const [base, light, dark, pale] = (real ? ['#2b2413', '#77602e', '#15110a', '#6f6a45'] : ['#3d2612', '#96622a', '#120c06', '#a08c54']).map((c) => new T.Color(c)), flat = real ? 0.42 : 1;   // echte Schilde liegen fast eben aneinander
  for (let j = 0; j <= rings; j++) for (let i = 0; i < around; i++) {
    const q = j / rings, a = i / around * Math.PI * 2, x = Math.sin(a) * q, z = Math.cos(a) * q, rim = smooth(q, 0.845, 0.87);
    const [edge, id, far] = cell([x, z], plates), part12 = (a / (Math.PI * 2) * 24) % 1, notch = Math.min(part12, 1 - part12);
    const groove = Math.min(rim > 0.5 ? smooth(notch, 0, 0.13) : smooth(edge, 0, 0.075), smooth(Math.abs(q - 0.857), 0.0, 0.022));
    const wide = 0.275 * (1 - 0.24 * Math.max(0, -z) ** 2) * (1 + 0.022 * rim * (smooth(notch, 0, 0.3) - 0.5)), long = z > 0 ? 0.32 : 0.375;
    position.push(x * wide, 0.02 + 0.165 * (1 - q ** 2.3) ** 0.72 + 0.018 * smooth(q, 0.86, 1) - 0.007 * flat * (1 - groove) + 0.010 * flat * (1 - rim) * smooth(0.32 - far, 0, 0.3), z * long);
    // Strahlen vom Kern jedes Schilds nach außen
    const [cx, cz] = plates[id], turn = Math.atan2(z - cz, x - cx), ray = real ? smooth(0.55 * Math.sin(turn * 11 + id * 2 + 2.4 * fbm(x * 5, z * 5, id)) + 0.45 * Math.sin(turn * 27 + id * 5 + 3 * fbm(x * 9, z * 9, id + 4)) + 0.9 * fbm(x * 7, z * 7, 2), -0.35, 0.75) : 0.5 + 0.5 * Math.sin(turn * 9 + id * 2);
    out.copy(base).lerp(light, (rim ? 0.25 : 0.15) + 0.6 * ray * smooth(far, 0.03, 0.2) * (1 - rim)).lerp(pale, rim * 0.75 * smooth(q, 0.95, 0.99)).lerp(dark, 0.85 * (1 - groove));
    if (real) out.multiplyScalar(0.86 + 0.14 * Math.sin(far * 95 + id)).lerp(ALGAE, 0.55 * smooth(fbm(x * 3.1, z * 3.1, 7) + 0.4 * fbm(x * 13, z * 13, 3), 0.02, 0.40));   // Wachstumsringe und ein Hauch Algen
    out.toArray(colors, position.length - 3);
    if (j < rings) { const n = (i + 1) % around, k = j * around; index.push(k + i, k + around + i, k + around + n, k + i, k + around + n, k + n); }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  return g.toNonIndexed();
}

/** Für „Tiefsee“: der Körper wie bisher, aber mit dem feinen Panzer statt des alten */
function shelled(body) {
  const old = refined(body) ?? body.clone(), p = old.attributes.position, all = old.index?.array ?? Array.from({ length: p.count }, (_, i) => i), keep = [];
  for (let i = 0; i < all.length; i += 3) {
    let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { x += p.getX(all[i + k]) / 3; y += p.getY(all[i + k]) / 3; z += p.getZ(all[i + k]) / 3; }
    const q = Math.hypot(x / (0.275 * (1 - 0.24 * Math.max(0, -z / 0.375) ** 2)), z / (z > 0 ? 0.32 : 0.375)), neck = z > 0.24 && Math.hypot(x, y - 0.045) < 0.0735;
    if (neck || y < 0.0145 || q > 1.06 || q > 0.985 && y > 0.060) keep.push(all[i], all[i + 1], all[i + 2]);
  }
  old.setIndex(keep); const top = carapace(true), out = new T.BufferGeometry(), n = p.count, more = top.attributes.position.count;
  for (const [name, { itemSize: wide, array, normalized }] of Object.entries(old.attributes)) {
    const own = top.attributes[name], data = new Float32Array((n + more) * wide), most = normalized ? (array instanceof Int8Array ? 127 : 255) : 1; for (let i = 0; i < n * wide; i++) data[i] = array[i] / most;
    for (let i = 0; i < more; i++) for (let k = 0; k < wide; k++) data[(n + i) * wide + k] = own && k < own.itemSize ? own.array[i * own.itemSize + k] : name === 'aWear' && !k ? 1 : 0;
    out.setAttribute(name, new T.BufferAttribute(data, wide));
  }
  out.setIndex([...keep, ...Array.from({ length: more }, (_, i) => n + i)]); old.dispose(); return out;
}

function turtle() {
  const head = new T.SphereGeometry(0.085, 30, 22).toNonIndexed(), p = head.attributes.position;
  for (let i = 0; i < p.count; i++) {   // vorn schmaler, mit Schnabel
    const z = p.getZ(i) / 0.085, k = 1 - 0.30 * Math.max(0, z) ** 2;
    p.setXYZ(i, p.getX(i) * 0.80 * k, p.getY(i) * 0.80 * k - 0.012 * Math.max(0, z) ** 3, p.getZ(i) * 1.32);
  }
  soften(head);
  const parts = [carapace(), part(new T.SphereGeometry(0.3, 40, 10, 0, Math.PI * 2, HALF, HALF), '#a39a6c', { at: [0, 0.032, -0.02], scale: [0.86, 0.24, 1.1] }),
    skin(head.translate(0, 0.045, 0.43), 0.034), skin(tube([V(0, 0.047, 0.10), V(0, 0.040, 0.27), V(0, 0.043, 0.40)], 0.070, 0.056, '#fff', '#fff', 20, 10, 1)),
    part(new T.SphereGeometry(0.030, 14, 8), '#8d875f', { at: [0, 0.018, 0.522], scale: [0.95, 0.62, 0.8] }), skin(tube([V(0, 0.01, -0.33), V(0, 0.005, -0.40), V(0, -0.005, -0.45)], 0.022, 0.006, '#fff', '#fff', 10, 8))];
  for (const s of [-1, 1]) {
    parts.push(part(new T.SphereGeometry(0.0165, 14, 10), '#07080a', { at: [s * 0.055, 0.062, 0.470] }), part(new T.TorusGeometry(0.0165, 0.0042, 6, 16), '#8f9468', { at: [s * 0.0585, 0.062, 0.471], turn: [0, s * 1.15, 0] }));
  }
  return weld(T.mergeGeometries(parts));
}

/** Vorderflosse: lang und geschwungen. Hinterflosse: ein kurzes Paddel. Der Drehpunkt liegt am Körper. */
const flipper = (s) => weld(skin(wing(48, 18, (t) => [s * 0.47 * t, 0.055 + 0.075 * Math.sin(t * 2.6) - 0.235 * t ** 1.7, -0.062 - 0.030 * Math.sin(t * 3.1) - 0.150 * t ** 1.5, 0.017 * (1 - 0.8 * t), 0.012 * (1 - 0.8 * t)])));
const paddle = (s) => weld(skin(wing(24, 16, (t) => [s * 0.17 * t, 0.045 - 0.10 * t ** 1.6, -0.050 - 0.080 * Math.sin(t * 2.0) - 0.005 * t, 0.013 * (1 - 0.7 * t), 0.010 * (1 - 0.7 * t)])));

const PACE = 1.55, STROKE = `
#ifdef RICH
{ float t = uTime * ${PACE.toFixed(2)}, beat = t + 0.45 * sin(t), k = 0.62 + 0.38 * sin(uTime * 0.31), u = position.x / 0.47, au = min(abs(u), 1.2);   // Die Flosse biegt sich vom Ellbogen an wie ein Flügel, die Spitze kommt später und verdreht sich
  float A = k * 0.92 * sin(beat - 0.55) - 0.10; A = abs(A) < 1e-3 ? 1e-3 : A; float th = A * au, tw = -k * 0.55 * cos(beat - 0.35) * au, axis = -0.165 * au * au, side = position.x < 0.0 ? -1.0 : 1.0;
  float ct = cos(tw), st = sin(tw), cb = cos(th), sb = sin(th); vec2 q = vec2(transformed.y * ct - (transformed.z - axis) * st, transformed.y * st + (transformed.z - axis) * ct);
  transformed = vec3(side * (0.47 * sb / A - q.x * sb), 0.47 * (1.0 - cb) / A + q.x * cb, q.y + axis);
  vec2 m = vec2(objectNormal.y * ct - objectNormal.z * st, objectNormal.y * st + objectNormal.z * ct); float nx = objectNormal.x * side; objectNormal = vec3(side * (nx * cb - m.x * sb), nx * sb + m.x * cb, m.y);
  #ifndef FLAT_SHADED
    vNormal = normalize(normalMatrix * objectNormal);
  #endif
}
#endif
`;
/** Flügelschlag: beim Abschlag dreht sich die Vorderkante nach unten, die Paddel hinten steuern nur */
export function paddling(flippers, paddles, time) {
  if (rich.on) {   // ein Zug aus der Schulter, dann gleiten: Der Abschlag ist kräftig, die Spitze hängt hinterher (Shader, siehe STROKE)
    const t = uniforms.uTime.value, beat = t * PACE + 0.45 * Math.sin(t * PACE), k = 0.62 + 0.38 * Math.sin(t * 0.31), high = Math.sin(beat), way = Math.cos(beat);
    flippers.forEach((m, i) => { const s = i ? 1 : -1; m.position.set(s * 0.180, 0.014, 0.166); m.rotation.set(way * -0.16 * k, s * (0.10 + 0.20 * Math.cos(beat - 0.7) * k), s * (-0.05 + high * 0.17 * k), 'YZX'); });   // die Schulter dreht wenig, den Rest macht die Biegung
    paddles.forEach((m, i) => { const s = i ? 1 : -1; m.rotation.set(0.10 * way * k, s * (0.30 + 0.16 * Math.sin(t * 0.7)), -s * (0.10 + 0.12 * high * k)); });
    return;
  }
  flippers.forEach((m, i) => { m.rotation.set(Math.cos(time * 2.0) * 0.28, 0, (i ? 1 : -1) * (0.10 + Math.sin(time * 2.0) * 0.42)); });
  paddles.forEach((m, i) => { m.rotation.set(0, (i ? 1 : -1) * (0.25 + Math.sin(time * 1.0) * 0.18), (i ? -1 : 1) * 0.10); });
}

export class Visitors {
  /** Die Formen liegen von Anfang an unsichtbar bereit, dann sind ihre Shader schon übersetzt. */
  constructor(scene) {
    this.scene = scene;
    const material = seaMaterial(new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.25, roughness: 0.42, side: T.DoubleSide }), { caustics: '0.4', relief: true, silt: '(vWear.z > 0.55 ? 0.0 : 0.25)', skin: `if (false) { } ${GOODS} else { ${GEAR(2.2, 1.0)} }` });
    this.chest = new T.Group();
    this.turtle = new T.Group();
    const reptile = `if (vWear.z > 0.8) { roughnessFactor = 0.06; metalnessFactor = 0.0; totalEmissiveRadiance = waterColor(reflect(-normalize(cameraPosition - vWorld), nw)) * 0.10 * uDim; }   // Auge, feucht
      else if (vWear.z > 0.3) { vec3 q_ = stuck * 3.0; vec4 a_ = texture2D(tRock, q_.xz * 1.7 + q_.y), b_ = texture2D(tRock, q_.xz * 6.3 + q_.yy * 3.0); diffuseColor.rgb *= (0.80 + 0.40 * a_.b) * (0.88 + 0.24 * b_.a) * (1.0 - 0.45 * vWear.x); roughnessFactor = 0.40 + 0.34 * a_.a + 0.10 * b_.b; metalnessFactor = 0.0; nw = normalize(nw + vTurned * (vec3(b_.x, 0.5, b_.y) - 0.5) * 0.22); totalEmissiveRadiance += (diffuseColor.rgb * vec3(0.10, 0.12, 0.11) + waterColor(reflect(-normalize(cameraPosition - vWorld), nw)) * 0.05) * uDim; high = b_.a; }   // Horn
      else { ${FLESH(5.2, 0.55)} diffuseColor.rgb *= 1.0 - 0.35 * vWear.x; totalEmissiveRadiance += diffuseColor.rgb * vec3(0.26, 0.31, 0.27) * smoothstep(0.35, -0.8, nw.y) * uDim; }`;
    const hide = seaMaterial(new T.MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 0.58, envMapIntensity: 0.6, side: T.DoubleSide }), { caustics: '0.45', relief: true, skin: reptile, silt: '0.06', fragment: '{ vec2 r = rockRelief(vWorld * 1.6, nw, 0.35); diffuseColor.rgb *= 0.7 + 0.6 * r.x; }' }), fins = seaMaterial(hide.clone(), { caustics: '0.45', relief: true, skin: reptile, silt: '0.06', vertex: STROKE });
    const limb = (make, x, z) => [-1, 1].map((s) => { const m = new T.Mesh(make(s), fins); m.geometry.userData.better = () => named(`yard-turtle_${make === flipper ? 'flipper' : 'paddle'}_${s < 0 ? 'l' : 'r'}`); m.position.set(s * x, 0.02, z); return m; });
    this.flippers = limb(flipper, 0.185, 0.17);
    this.paddles = limb(paddle, 0.13, -0.27);
    this.chest.add(new T.Mesh(chest(), material));
    const body = turtle(); body.userData.better = () => named('yard-turtle') ?? shelled(body);
    this.turtle.add(new T.Mesh(body, hide), ...this.flippers, ...this.paddles);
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
    this.chest.rotation.set(rich.on ? 0.035 * this.size.chest : 0, 0.35, rich.on ? -0.055 * this.size.chest + 0.10 * Math.sin(time * 1.7) * (1 - this.size.chest) : 0);   // sie liegt auf den Knollen, also nie ganz gerade
    this.turtle.position.y = 0.72 + Math.sin(time * 1.3) * 0.05;
    this.turtle.rotation.y += ((this.goal ?? HALF) - this.turtle.rotation.y) * (1 - Math.exp(-dt * 3));
    paddling(this.flippers, this.paddles, time);
    this.turtle.rotation.x = Math.cos(time * 2.0) * -0.035;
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
