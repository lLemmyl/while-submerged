// Stufe „Ultra Ultra“: die Wahrzeichen in echt (richpack/marks.py), bewachsen mit denselben Korallen wie das Riff.
import * as T from '../vendor/three.js';
import { named, refined } from './polish.js';
import { FLESH, seaMaterial } from './shaders.js';
import { pearlMaterial } from './shell.js';

/** Was die neue Form ersetzt (Namen der Netze in landmarks.js), und woraus sie besteht: [Form, Stoff] */
const RELICS = {
  plane: { gone: ['steel'], make: [['plane', 'steel']] }, bones: { gone: ['stone'], make: [['bones', 'bone']] }, clam: { gone: ['coral'], make: [['clam', 'bone'], ['clam_mantle', 'mantle']], pearl: [0.29, [0, 1.06, 0.42]] },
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
  pearl: pearlMaterial(),
};

/** mark: ein Wahrzeichen aus surroundings.js mit { group, sight, parts }. crowds: das Riff, von dort kommen Stoff und Formen der Pflanzen */
export function relic(mark, forms, crowds, steel) {
  const all = new T.Group(), own = make(steel), swap = RELICS[mark.sight], hidden = [], put = (mesh) => { mesh.castShadow = mesh.receiveShadow = true; all.add(mesh); return mesh; };
  if (swap && swap.make.every(([name]) => named(`mark-${name}`))) {
    for (const [name, material] of swap.make) put(new T.Mesh(named(`mark-${name}`), own[material]));
    if (swap.pearl) put(new T.Mesh(new T.SphereGeometry(swap.pearl[0], 96, 64), own.pearl)).position.set(...swap.pearl[1]);
  }
  const c = new T.Color(), made = mark.make();
  for (const mesh of mark.meshes) {
    const parts = made[mesh.userData.name];
    const plants = parts.filter((g) => g.userData.plant), whole = plants.length === parts.length || Boolean(swap?.gone.includes(mesh.userData.name) && all.children.length);
    if (!whole && plants.length) mesh.geometry.userData.better ??= () => bare(parts.filter((g) => !g.userData.plant));
    if (whole) hidden.push(mesh);
    for (const { userData: { plant: { kind, color, matrix } } } of plants) {
      const crowd = crowds.find((q) => q.mesh.userData.form?.includes(kind)); if (!crowd || !forms[kind]) continue;
      const one = put(new T.InstancedMesh(forms[kind], crowd.mesh.material, 1)), l = c.set(color).r * 0.32 + c.g * 0.55 + c.b * 0.13, keep = 0.5; [0.36, 0.24, 0.13].forEach((v, j) => { const k = ['r', 'g', 'b'][j]; c[k] = c[k] * keep + l * 1.25 * v / 0.25 * (1 - keep); });
      one.setMatrixAt(0, matrix); one.setColorAt(0, c); one.frustumCulled = false;
    }
  }
  return { all, hidden };
}
const bare = (parts) => { const g = T.mergeGeometries(parts.map((q) => (q.index ? q.toNonIndexed() : q))); return refined(g) ?? g; };
