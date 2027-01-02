// Stufe „Tiefsee“: die Wahrzeichen in echt (richpack/marks.py), bewachsen mit denselben Korallen wie das Riff.
import * as T from '../vendor/three.js';
import { named, refined } from './polish.js';
import { FLESH, seaMaterial } from './shaders.js';
import { fineBowl, fineLid, PEARL, pearlMaterial, shellMaterial } from './shell.js';

/** Was die neue Form ersetzt (Namen der Netze in landmarks.js), und woraus sie besteht: [Form, Stoff] */
const RELICS = {
  plane: { gone: ['steel'], make: [['plane', 'steel']] }, bones: { gone: ['stone'], make: [['bones', 'bone']] }, clam: { gone: ['coral', 'light'], make: [], giant: { size: 3.15, tilt: -0.06, roll: 0.08, gape: 0.80 }, pearl: [0.29, [0, 0.36, 0.42]] },
  rig: { gone: ['rust'], make: [['rig', 'steel']] }, anchor: { gone: ['rust'], make: [['anchor', 'steel']] }, buoys: { gone: ['steel'], make: [['buoys', 'steel']] },
};
let stuff = null;
/** Knochen und Schale: Farbe steckt in der Form, hier kommen Poren und Kratzer dazu. Mantel: feuchtes Fleisch, das schräg von der Seite schillert */
const make = (steel) => stuff ??= {
  steel,
  bone: seaMaterial(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 }), { relief: true, caustics: '0.9', silt: '0.16', skin: `{ float near_ = smoothstep(7.0, 0.8, distance(cameraPosition, vWorld)); vec4 a_ = texture2D(tRock, stuck.xz * 0.9 + stuck.y * vec2(0.7, 0.4)), b_ = texture2D(tRock, stuck.zy * 4.7 + stuck.x * 2.1);
    diffuseColor.rgb *= 0.70 + 0.36 * a_.a + 0.46 * (b_.b - 0.35) * near_; roughnessFactor = 0.72 + 0.25 * b_.a; high = b_.b; }`, fragment: '{ vec2 r = rockRelief(vWorld * 1.9, nw, 0.30); diffuseColor.rgb *= 0.80 + 0.36 * r.x; }' }),
  mantle: seaMaterial(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0 }), { relief: true, caustics: '0.7', silt: '0.0', thin: '0.25', skin: `{ vec3 own_ = diffuseColor.rgb; ${FLESH(3.2, 0.45)} diffuseColor.rgb = mix(diffuseColor.rgb, own_, 0.55); roughnessFactor = 0.36; }`,
    fragment: '{ float rim_ = pow(clamp(1.0 - abs(dot(nw, normalize(cameraPosition - vWorld))), 0.0, 1.0), 2.5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.34, 0.42), rim_ * 0.15); totalEmissiveRadiance += diffuseColor.rgb * vec3(0.10, 0.16, 0.20) * uDim; }' }),
  pearl: pearlMaterial(), shell: shellMaterial(), glow: new T.MeshBasicMaterial({ color: new T.Color(0.35, 1.5, 1.25) }),
};

/** mark: ein Wahrzeichen aus surroundings.js mit { group, sight, parts }. crowds: das Riff, von dort kommen Stoff und Formen der Pflanzen */
export function relic(mark, forms, crowds, steel) {
  const all = new T.Group(), own = make(steel), swap = RELICS[mark.sight], hidden = [], put = (mesh) => { mesh.castShadow = mesh.receiveShadow = true; all.add(mesh); return mesh; };
  if (swap && swap.make.every(([name]) => named(`mark-${name}`))) {
    for (const [name, material] of swap.make) put(new T.Mesh(named(`mark-${name}`), own[material]));
    if (swap.pearl) put(new T.Mesh(new T.SphereGeometry(swap.pearl[0], 96, 64), own.pearl)).position.set(...swap.pearl[1]);
  }
  if (swap?.giant) {   // dieselbe Art wie auf dem Feld, nur uralt: halb im Sand, die Ränder greifen ineinander
    const { size: s, tilt, roll, gape } = swap.giant, at = new T.Vector3(...swap.pearl[1]), root = new T.Matrix4().makeTranslation(at.x, at.y, at.z).multiply(new T.Matrix4().makeRotationX(-tilt)).multiply(new T.Matrix4().makeRotationZ(roll)).multiply(new T.Matrix4().makeScale(s, s, s)).multiply(new T.Matrix4().makeTranslation(-PEARL[0], -PEARL[1], -PEARL[2])), tone = new T.Color('#2f6f8c');
    const low = fineBowl(3), one = (g, m, matrix, count = 1) => { const mesh = put(new T.InstancedMesh(g, m, count)); for (let i = 0; i < count; i++) mesh.setMatrixAt(i, Array.isArray(matrix) ? matrix[i] : matrix); mesh.frustumCulled = false; return mesh; };
    for (const mesh of [one(low, own.shell, root), one(fineLid(3), own.shell, root.clone().multiply(new T.Matrix4().makeRotationX(-gape)))]) mesh.setColorAt(0, tone);
    // Leuchtende Tupfen auf dem Mantel, nahe am Saum dichter
    const { position: p, aShell: k, normal: n } = low.attributes, spots = [], q = new T.Vector3(), w = new T.Vector3(); let seed = 5; const dice = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let tries = 0; spots.length < 64 && tries < 60000; tries++) { const i = Math.floor(dice() * p.count), t = k.getY(i); if (k.getZ(i) !== 2 || t < 0.68 || t > 1.0 || n.getY(i) < 0.35 || dice() > (t - 0.62) * 2.6) continue; q.fromBufferAttribute(p, i); w.fromBufferAttribute(n, i); if (spots.some((m) => Math.hypot(m.elements[12] - q.x, m.elements[14] - q.z) < 0.022)) continue; const r = 0.0022 + 0.0040 * dice() ** 2; spots.push(new T.Matrix4().compose(q.addScaledVector(w, 0.0005), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), w), new T.Vector3(r, r * 0.45, r))); }
    if (spots.length) one(new T.SphereGeometry(1, 14, 10), own.glow, spots.map((m) => root.clone().multiply(m)), spots.length).castShadow = false;
  }
  const c = new T.Color(), made = mark.make();
  if (swap && all.children.length || mark.sight === 'relay') for (const g of made.light ?? []) {   // nackte Leuchtkugeln sitzen hier in einer Schiffslampe
    g.computeBoundingBox(); const { min, max } = g.boundingBox, a = max.x - min.x, r = a / 2 / 0.05; if (a < 0.10 || a > 0.22 || Math.abs(a - (max.z - min.z)) > 0.02 || Math.abs(a - (max.y - min.y)) > 0.02 || !named('yard-lampcage')) continue;
    const cage = put(new T.Mesh(named('yard-lampcage'), steel)); cage.position.set((min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2); cage.scale.setScalar(r); if (mark.sight === 'plane') cage.rotation.x = Math.PI / 2; if (mark.sight === 'relay') cage.rotation.set(0.92, -0.42, 0, 'YXZ');
  }
  const under = all.children.filter((q) => !q.isInstancedMesh && !q.material.isMeshBasicMaterial).map((q) => q.geometry); if (!swap?.make.length) for (const name of Object.keys(made)) if (!swap?.gone.includes(name)) under.push(...made[name].filter((g) => !g.userData.plant));
  for (const mesh of mark.meshes) {
    const parts = made[mesh.userData.name];
    const plants = parts.filter((g) => g.userData.plant), whole = plants.length === parts.length || Boolean(swap?.gone.includes(mesh.userData.name) && all.children.length);
    if (!whole && plants.length) mesh.geometry.userData.better ??= () => bare(parts.filter((g) => !g.userData.plant));
    if (whole) hidden.push(mesh);
    for (const { userData: { plant: { kind, color, matrix: first } } } of plants) {
      const matrix = seated(first, under);
      const crowd = crowds.find((q) => q.mesh.userData.form?.includes(kind)); if (!crowd || !forms[kind]) continue;
      const one = put(new T.InstancedMesh(forms[kind], crowd.mesh.material, 1)), l = c.set(color).r * 0.32 + c.g * 0.55 + c.b * 0.13, keep = 0.5; [0.36, 0.24, 0.13].forEach((v, j) => { const k = ['r', 'g', 'b'][j]; c[k] = c[k] * keep + l * 1.25 * v / 0.25 * (1 - keep); });
      one.setMatrixAt(0, matrix); one.setColorAt(0, c); one.frustumCulled = false;
    }
  }
  if (swap?.giant && named('mark-clam')) put(new T.Mesh(named('mark-clam'), own.bone));   // Bruch und Scherben an ihrem Fuß
  return { all, hidden };
}
/** Die neuen Formen sind nicht deckungsgleich mit den alten: Was oben auf etwas wächst, rückt auf die nächste Stelle, die nach oben zeigt */
function seated(matrix, shapes) {
  const [x, y, z] = matrix.elements.slice(12, 15), at = [x, y, z]; if (y < 0.3) return matrix;
  let best = 9;
  for (const { attributes: { position: { array: p, itemSize: s }, normal: { array: n } } } of shapes) {
    const unit = n instanceof Float32Array ? 1 : n instanceof Int8Array ? 127 : 32767, step = n.length / (p.length / s);
    for (let i = 0, j = 0; i < p.length; i += s, j += step) {
      if (n[j + 1] < 0.55 * unit) continue;
      const a = p[i] - x, b = p[i + 1] - y, c = p[i + 2] - z, d = a * a + b * b * 0.6 + c * c; if (d < best) { best = d; at[0] = p[i]; at[1] = p[i + 1]; at[2] = p[i + 2]; }
    }
  }
  return best < 9 ? matrix.clone().setPosition(at[0], at[1] - 0.025, at[2]) : matrix;
}
const bare = (parts) => { const g = T.mergeGeometries(parts.map((q) => (q.index ? q.toNonIndexed() : q))); return refined(g) ?? g; };
