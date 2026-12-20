// Alle 3D-Modelle entstehen hier im Code, es gibt keine Modelldateien.
import * as T from '../vendor/three.js';
import { CONE_FRAGMENT, CONE_VERTEX, seaMaterial, uniforms } from './shaders.js';

export function random(seed) {
  let a = seed * 2654435761 >>> 0;
  return () => {
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/** Färbt eine Geometrie ein, damit viele Teile zu einem Netz verschmelzen können. */
export function part(geometry, color, { at = [0, 0, 0], turn = [0, 0, 0], scale = [1, 1, 1] } = {}) {
  let g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(...at),
    new T.Quaternion().setFromEuler(new T.Euler(...turn)), new T.Vector3(...scale)));
  const c = new T.Color(color), n = g.attributes.position.count, data = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(data, i * 3);
  g.setAttribute('color', new T.BufferAttribute(data, 3));
  g.deleteAttribute('uv');
  return g;
}

/** Fasst gleiche Ecken zusammen: Die Grafikkarte muss jede dann nur einmal berechnen. */
export function weld(g) {
  if (g.index || g.attributes.aState) return g;
  g.deleteAttribute('uv');
  const names = Object.keys(g.attributes), arrays = names.map((n) => g.attributes[n].array), index = [], seen = new Map(), keep = [];
  for (let i = 0; i < g.attributes.position.count; i++) {
    const key = arrays.map((a) => `${Math.round(a[i * 3] * 2000)},${Math.round(a[i * 3 + 1] * 2000)},${Math.round(a[i * 3 + 2] * 2000)}`).join();
    let k = seen.get(key);
    if (k === undefined) { k = keep.length; seen.set(key, k); keep.push(i); }
    index.push(k);
  }
  const out = new T.BufferGeometry();
  names.forEach((n, j) => {
    const data = new Float32Array(keep.length * 3);
    keep.forEach((i, k) => data.set(arrays[j].subarray(i * 3, i * 3 + 3), k * 3));
    out.setAttribute(n, new T.BufferAttribute(data, 3));
  });
  out.setIndex(index);
  return out;
}

export const cylinder = (top, bottom, height, sides = 20) => new T.CylinderGeometry(top, bottom, height, sides);

export function lump(seed, detail = 2, roughness = 0.22) {
  const g = new T.IcosahedronGeometry(1, detail), p = g.attributes.position, v = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = Math.sin(v.x * 3.1 + seed) * Math.sin(v.y * 3.7 + seed * 2) * Math.sin(v.z * 3.3 + seed * 3)
      + 0.4 * Math.sin(v.x * 7 + seed * 5) * Math.sin(v.y * 8 - seed) * Math.sin(v.z * 7.5);
    v.multiplyScalar(1 + n * roughness);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

export function noduleGeometry() {
  const g = lump(1.7, 5, 0.16), p = g.attributes.position, v = new T.Vector3();
  g.deleteAttribute('uv');
  for (let i = 0; i < p.count; i++) {   // knubbelige Oberfläche
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(1 + 0.05 * Math.sin(v.x * 11) * Math.sin(v.y * 12 + 1) * Math.sin(v.z * 11 + 2));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.deleteAttribute('normal');
  g.setAttribute('normal', new T.BufferAttribute(new Float32Array(p.count * 3), 3));
  const w = weld(g);
  w.computeVertexNormals();
  return w;
}

export function drillBody() {
  const steel = '#51697a', dark = '#1b2a36', orange = '#e98a2b', parts = [];
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * Math.PI / 2, x = Math.cos(a), z = Math.sin(a);
    parts.push(part(cylinder(0.018, 0.026, 0.46, 8), steel,
      { at: [x * 0.215, 0.2, z * 0.215], turn: [z * 0.45, 0, -x * 0.45] }));
    parts.push(part(cylinder(0.05, 0.062, 0.035, 12), dark, { at: [x * 0.315, 0.02, z * 0.315] }));
    parts.push(part(new T.BoxGeometry(0.035, 0.035, 0.12), orange,
      { at: [x * 0.16, 0.39, z * 0.16], turn: [0, Math.PI / 2 - a, 0] }));
  }
  parts.push(part(new T.TorusGeometry(0.15, 0.028, 8, 28), orange, { at: [0, 0.4, 0], turn: [Math.PI / 2, 0, 0] }));
  parts.push(part(new T.TorusGeometry(0.2, 0.013, 6, 28), steel, { at: [0, 0.2, 0], turn: [Math.PI / 2, 0, 0] }));
  parts.push(part(new T.TorusGeometry(0.16, 0.03, 6, 24), dark, { at: [0, 0.015, 0], turn: [Math.PI / 2, 0, 0] }));
  return T.mergeGeometries(parts);
}

export function drillBit() {
  const steel = '#9fb6c2', parts = [part(cylinder(0.035, 0.035, 0.5, 12), steel, { at: [0, 0.33, 0] })];
  for (let i = 0; i < 7; i++) {
    parts.push(part(new T.BoxGeometry(0.19 - i * 0.012, 0.022, 0.05), '#d6e2e8',
      { at: [0, 0.3 - i * 0.042, 0], turn: [0.25, i * 0.75, 0] }));
  }
  parts.push(part(new T.ConeGeometry(0.06, 0.13, 12), steel, { at: [0, 0.01, 0], turn: [Math.PI, 0, 0] }));
  parts.push(part(cylinder(0.075, 0.095, 0.05, 6), '#e98a2b', { at: [0, 0.6, 0] }));
  return T.mergeGeometries(parts);
}

export function drillCore() { return cylinder(0.088, 0.088, 0.1, 24).translate(0, 0.46, 0); }

export function crystalGeometry() {
  const parts = [], spike = (r, h, at, turn) => {
    parts.push(part(cylinder(r * 0.86, r * 0.66, h, 6), '#ffffff', { at: [0, h / 2, 0] })
      .applyMatrix4(pose(at, turn)));
    parts.push(part(new T.ConeGeometry(r * 0.86, r * 1.7, 6), '#ffffff', { at: [0, h + r * 0.85, 0] })
      .applyMatrix4(pose(at, turn)));
  };
  const pose = (at, turn) => new T.Matrix4().compose(new T.Vector3(...at),
    new T.Quaternion().setFromEuler(new T.Euler(...turn)), new T.Vector3(1, 1, 1));
  spike(0.125, 0.44, [0, -0.02, 0], [0.05, 0.3, -0.04]);
  spike(0.085, 0.27, [0.1, -0.02, 0.06], [0.28, 0.1, -0.5]);
  spike(0.078, 0.24, [-0.1, -0.02, 0.07], [0.32, 0.8, 0.48]);
  spike(0.07, 0.2, [-0.05, -0.02, -0.12], [-0.55, 0.4, 0.18]);
  spike(0.055, 0.14, [0.1, -0.02, -0.1], [-0.45, 0.2, -0.45]);
  const g = T.mergeGeometries(parts);
  g.computeVertexNormals();
  return g;
}

/** Eckpfosten des Spielfelds mit Lampenkorb */
export function cornerPost() {
  const dark = '#22323c', steel = '#7f95a1', orange = '#e98a2b', parts = [
    part(cylinder(0.13, 0.17, 0.5, 8), dark, { at: [0, 0.2, 0] }), part(cylinder(0.14, 0.14, 0.05, 8), orange, { at: [0, 0.47, 0] }),
    part(cylinder(0.05, 0.06, 0.3, 14), steel, { at: [0, 0.64, 0] }), part(cylinder(0.085, 0.07, 0.04, 18), dark, { at: [0, 0.8, 0] }),
    part(cylinder(0.05, 0.085, 0.04, 18), dark, { at: [0, 0.98, 0] })];
  for (let i = 0; i < 4; i++) parts.push(part(cylinder(0.008, 0.008, 0.17, 5), steel,
    { at: [Math.cos(i * 1.5708) * 0.073, 0.89, Math.sin(i * 1.5708) * 0.073] }));
  return T.mergeGeometries(parts);
}

export function beaconBody() {
  const white = '#d8e4ea', red = '#e0523f', dark = '#1d2d39', steel = '#6f8898', parts = [
    part(cylinder(0.2, 0.25, 0.07, 28), dark, { at: [0, 0.035, 0] }),
    part(cylinder(0.17, 0.2, 0.09, 28), red, { at: [0, 0.115, 0] }),
    part(cylinder(0.155, 0.17, 0.06, 28), white, { at: [0, 0.19, 0] }),
    part(cylinder(0.014, 0.02, 0.4, 8), steel, { at: [0, 0.42, 0] }),
    part(new T.TorusGeometry(0.1, 0.01, 6, 24), steel, { at: [0, 0.36, 0], turn: [Math.PI / 2, 0, 0] })];
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3;
    parts.push(part(cylinder(0.009, 0.012, 0.36, 6), steel,
      { at: [Math.cos(a) * 0.07, 0.38, Math.sin(a) * 0.07], turn: [Math.sin(a) * -0.3, 0, Math.cos(a) * 0.3] }));
  }
  return T.mergeGeometries(parts);
}

/** Geöffnete Muschel: zwei gerippte Schalen mit dem Scharnier hinten. Die Farbe kommt je Muschel dazu. */
export function musselShell() {
  const half = (inner) => {
    const g = new T.SphereGeometry(inner ? 0.285 : 0.31, 40, 10, 0, Math.PI * 2, 0, Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i) + 0.3, rib = 1 + 0.05 * Math.cos(Math.atan2(x, z) * 22);
      p.setXYZ(i, x * rib, y * 0.42, z * rib);   // Rippen laufen fächerförmig vom Scharnier aus
    }
    g.computeVertexNormals();
    if (inner) { g.index.array.reverse(); g.computeVertexNormals(); }
    return g;
  };
  const parts = [];
  for (const [inner, tint] of [[false, '#ffffff'], [true, '#fff1f6']]) {
    parts.push(part(half(inner), tint, { at: [0, 0.16, -0.3], turn: [-0.62, 0, 0] }));
    parts.push(part(half(inner), tint, { at: [0, 0.14, -0.3], scale: [1, -1, 1] }));
  }
  return T.mergeGeometries(parts);
}

// ---------------------------------------------------------------- Drohne
const HULLS = ['#ffb71c', '#ff6a3d', '#3fb4ff', '#a06bff', '#58d66a', '#ff6fb5', '#f2f2f2', '#2fd6c3', '#d4413f',
  '#c8e04a', '#6f7dff', '#b98a5e'];
let shared;

function droneParts() {
  if (shared) return shared;
  const dark = '#1a2732', steel = '#8ea4b1', white = '#f2f6f7';
  // Vorne ist +Z
  const profile = [[0, -0.36], [0.07, -0.35], [0.115, -0.28], [0.155, -0.14], [0.17, 0.02], [0.16, 0.15],
    [0.135, 0.22]].map(([r, y]) => new T.Vector2(r, y));
  const hull = [
    part(new T.LatheGeometry(profile, 36), '#ffffff', { turn: [Math.PI / 2, 0, 0] }),
    part(new T.CapsuleGeometry(0.055, 0.16, 6, 16), '#ffffff', { at: [0, 0.165, -0.04], turn: [Math.PI / 2, 0, 0] }),
    part(new T.RoundedBoxGeometry(0.025, 0.15, 0.1, 2, 0.01), '#ffffff', { at: [0, 0.13, -0.3], turn: [0.35, 0, 0] }),
  ];
  const details = [
    part(new T.TorusGeometry(0.142, 0.02, 10, 36), dark, { at: [0, 0, 0.215] }),
    part(new T.TorusGeometry(0.164, 0.008, 6, 36), dark, { at: [0, 0, 0.1] }),
    part(new T.TorusGeometry(0.162, 0.008, 6, 36), dark, { at: [0, 0, -0.1] }),
    part(new T.TorusGeometry(0.115, 0.016, 8, 32), dark, { at: [0, 0, -0.4] }),
    part(cylinder(0.02, 0.02, 0.12, 8), steel, { at: [0, 0, -0.39], turn: [Math.PI / 2, 0, 0] }),
    part(cylinder(0.007, 0.007, 0.13, 6), steel, { at: [0.02, 0.27, -0.08] }),
  ];
  // Sensorkopf, Kabelkanal, Griffbügel
  details.push(part(new T.SphereGeometry(0.03, 14, 10), dark, { at: [0.02, 0.34, -0.08] }),
    part(new T.TorusGeometry(0.06, 0.008, 6, 20, Math.PI), steel, { at: [0, 0.2, 0.07], turn: [0, Math.PI / 2, 0] }),
    part(new T.RoundedBoxGeometry(0.09, 0.05, 0.2, 2, 0.012), dark, { at: [0, -0.165, -0.04] }),
    part(new T.TorusGeometry(0.135, 0.009, 6, 36), steel, { at: [0, 0, -0.27] }),
    part(new T.TorusGeometry(0.125, 0.012, 8, 32), steel, { at: [0, 0, -0.44] }));
  for (let i = 0; i < 10; i++) details.push(part(cylinder(0.007, 0.007, 0.012, 6), steel,
    { at: [Math.cos(i * 0.6283) * 0.148, Math.sin(i * 0.6283) * 0.148, 0.236], turn: [Math.PI / 2, 0, 0] }));
  for (const s of [-1, 1]) {
    // Greifarm: Schulter, Ellenbogen, Klaue
    details.push(part(new T.SphereGeometry(0.026, 12, 8), steel, { at: [s * 0.085, -0.14, 0.15] }),
      part(new T.CapsuleGeometry(0.014, 0.13, 4, 8), white, { at: [s * 0.105, -0.185, 0.21], turn: [1.15, 0, s * 0.25] }),
      part(new T.SphereGeometry(0.02, 12, 8), dark, { at: [s * 0.125, -0.215, 0.275] }),
      part(new T.CapsuleGeometry(0.011, 0.1, 4, 8), white, { at: [s * 0.105, -0.235, 0.335], turn: [1.4, 0, s * -0.35] }),
      part(new T.BoxGeometry(0.008, 0.016, 0.06), steel, { at: [s * 0.075, -0.245, 0.415], turn: [0.2, s * 0.35, 0] }),
      part(new T.BoxGeometry(0.008, 0.016, 0.06), steel, { at: [s * 0.1, -0.245, 0.415], turn: [0.2, s * -0.35, 0] }));
    hull.push(part(new T.RoundedBoxGeometry(0.16, 0.022, 0.11, 2, 0.01), '#ffffff',
      { at: [s * 0.2, 0, -0.17], turn: [0, s * 0.3, s * -0.1] }));
    details.push(
      part(new T.CapsuleGeometry(0.034, 0.28, 6, 14), dark, { at: [s * 0.13, -0.16, -0.02], turn: [Math.PI / 2, 0, 0] }),
      part(cylinder(0.01, 0.01, 0.09, 6), steel, { at: [s * 0.115, -0.11, 0.08] }),
      part(cylinder(0.01, 0.01, 0.09, 6), steel, { at: [s * 0.115, -0.11, -0.1] }),
      part(cylinder(0.04, 0.03, 0.05, 16), steel, { at: [s * 0.125, 0.1, 0.205], turn: [Math.PI / 2, 0, 0] }),
      part(new T.BoxGeometry(0.03, 0.014, 0.12), white, { at: [s * 0.045, -0.17, 0.2], turn: [0.35, s * -0.2, 0] }));
  }
  const blades = [];
  for (let i = 0; i < 4; i++) {
    blades.push(part(new T.BoxGeometry(0.035, 0.1, 0.008), steel, { at: [0, 0.05, 0], turn: [0, 0.6, 0] })
      .applyMatrix4(new T.Matrix4().makeRotationZ(i * Math.PI / 2)));
  }
  const cone = new T.ConeGeometry(0.34, 1.25, 28, 1, true);
  cone.translate(0, -0.625, 0).rotateX(-Math.PI / 2);
  shared = {
    hull: weld(T.mergeGeometries(hull)), details: weld(T.mergeGeometries(details)), blades: weld(T.mergeGeometries(blades)),
    dome: new T.SphereGeometry(0.133, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2),
    inside: new T.SphereGeometry(0.07, 16, 12), lamp: new T.SphereGeometry(0.032, 14, 10), cone,
    detailMaterial: seaMaterial(new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.65, roughness: 0.36 }), { caustics: '0.4' }),
    domeMaterial: new T.MeshPhysicalMaterial({ color: '#0d4a63', metalness: 0.1, roughness: 0.04, clearcoat: 1,
      transparent: true, opacity: 0.62, envMapIntensity: 3 }),
    insideMaterial: new T.MeshBasicMaterial({ color: new T.Color(0.35, 1.5, 1.5) }),
    portMaterial: new T.MeshBasicMaterial({ color: new T.Color(3.5, 0.25, 0.15) }),
    starMaterial: new T.MeshBasicMaterial({ color: new T.Color(0.2, 3.2, 0.7) }),
    beaconMaterial: new T.MeshBasicMaterial({ color: new T.Color(5, 1.2, 0.5) }),
    lampMaterial: new T.MeshBasicMaterial({ color: new T.Color(5, 4.4, 3) }),
    coneMaterial: new T.ShaderMaterial({ vertexShader: CONE_VERTEX, fragmentShader: CONE_FRAGMENT,
      uniforms: { uTime: uniforms.uTime, tSand: uniforms.tSand }, transparent: true,
      depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }),
  };
  return shared;
}

export function createDrone(id) {
  const p = droneParts(), group = new T.Group(), body = new T.Group();
  const paint = seaMaterial(new T.MeshPhysicalMaterial({ color: HULLS[id % HULLS.length], vertexColors: true,
    metalness: 0.15, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.12 }), { relief: true, caustics: '0.7',
    vertexHead: 'varying vec3 vPart;', vertex: 'vPart = position;', fragmentHead: 'varying vec3 vPart;', fragment: /* glsl */`
      { // Blechfugen, dunkles Band, Warnstreifen am Heck, Kratzer
        float z = vPart.z, a = atan(vPart.x, vPart.y);
        float seam = min(min(abs(z - 0.02), abs(z + 0.19)), abs(abs(a) - 1.05) * 0.16);
        float line = smoothstep(0.005, 0.0015, seam);
        float band = smoothstep(0.004, 0.0, abs(z - 0.06) - 0.018);
        float warn = step(0.5, fract((a * 0.16 + z) * 14.0)) * smoothstep(0.004, 0.0, abs(z + 0.235) - 0.022);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.018, 0.022), max(line * 0.8, max(band, warn) * 0.94));
        vec2 wear = texture2D(tRock, vPart.zx * 1.7 + vPart.y).ba;
        float chip = smoothstep(0.80, 0.90, wear.x) * smoothstep(0.45, 0.65, wear.y);
        diffuseColor.rgb = mix(diffuseColor.rgb * (0.88 + 0.2 * wear.y), vec3(0.30, 0.33, 0.35), chip * 0.7);
        roughnessFactor = mix(0.26 + 0.2 * wear.y, 0.5, chip); metalnessFactor = mix(metalnessFactor, 0.8, chip); }` });
  const hull = new T.Mesh(p.hull, paint), details = new T.Mesh(p.details, p.detailMaterial);
  const propeller = new T.Mesh(p.blades, p.detailMaterial);
  propeller.position.z = -0.4;
  const dome = new T.Mesh(p.dome, p.domeMaterial);
  dome.position.z = 0.21;
  const inside = new T.Mesh(p.inside, p.insideMaterial);
  inside.position.z = 0.23;
  body.add(hull, details, propeller, inside, dome);
  for (const s of [-1, 1]) {
    const lamp = new T.Mesh(p.lamp, p.lampMaterial), cone = new T.Mesh(p.cone, p.coneMaterial);
    lamp.position.set(s * 0.125, 0.1, 0.23);
    cone.position.copy(lamp.position);
    cone.rotation.set(0.42, s * 0.1, 0);
    body.add(lamp, cone);
  }
  for (const [s, material] of [[-1, p.portMaterial], [1, p.starMaterial]]) {
    const light = new T.Mesh(p.lamp, material);
    light.position.set(s * 0.285, 0.01, -0.17);
    light.scale.setScalar(0.42);
    body.add(light);
  }
  const beacon = new T.Mesh(p.lamp, p.beaconMaterial);
  beacon.position.set(0.02, 0.365, -0.08);
  beacon.scale.setScalar(0.6);
  body.add(beacon);
  hull.castShadow = details.castShadow = true;
  body.scale.setScalar(1.12);
  group.add(body);
  return { group, body, propeller, paint, beacon };
}
