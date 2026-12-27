// Stufe „Tiefsee“: tauscht jede gebaute Form gegen ihre verfeinerte Fassung (siehe richpack/polish.py) und auf den anderen Stufen wieder zurück.
import * as T from '../vendor/three.js';
import { looks, uniforms } from './shaders.js';

let index = null, data = null, loading = null;
const fine = new WeakMap(), plain = new WeakMap(), READ = { u2: Uint16Array, u1: Uint8Array, i1: Int8Array, u4: Uint32Array };
/** Lädt die verfeinerten Formen. Ausgepackt wird jede erst, wenn sie gebraucht wird */
export const loadModels = () => loading ??= Promise.all([fetch('/rich/models.json').then((r) => r.json()), fetch('/rich/models.bin').then((r) => r.arrayBuffer())]).then(([i, d]) => { index = i; data = d; });

/** Woran man eine Form wiedererkennt: Ecken, Dreiecke und Maße, genau wie das Werkzeug, das sie abgeholt hat */
export function nameOf(g) {
  const p = g.attributes.position, b = new T.Box3().setFromBufferAttribute(p), f = (v) => Math.round(v * 50);
  return [p.count, (g.index?.count ?? p.count) / 3, ...b.min.toArray().map(f), ...b.max.toArray().map(f)].join('_');
}

/** Alle Ecken stehen fest, sie ist ganz zu sehen und besteht aus einem Stück? */
const fits = (g) => g.attributes.position && g.drawRange.count === Infinity && g.groups.length < 2 && !g.morphAttributes.position && Object.values(g.attributes).every((a) => a.isInstancedBufferAttribute || a.usage === T.StaticDrawUsage && !a.isInterleavedBufferAttribute);

export const refined = (g) => unpack(g);
function unpack(old, e) {
  if (!fits(old)) return null;
  e ??= index[nameOf(old)]; if (!e || Object.entries(old.attributes).some(([k, a]) => !a.isInstancedBufferAttribute && !['position', 'normal', 'uv'].includes(k) && !e.a[k])) return null;
  const g = new T.BufferGeometry(), view = ([type, at], count) => new READ[type](data, at, count);
  for (const [name, { wide, low, size, at, root }] of Object.entries(e.a)) {
    const raw = view(at, e.n * wide), most = at[0] === 'u2' ? 65535 : 255, out = new Float32Array(e.n * wide);
    for (let k = 0; k < out.length; k++) out[k] = low[k % wide] + raw[k] / most * size[k % wide];
    if (root) for (let k = 0; k < out.length; k++) out[k] *= out[k];   // Farben liegen als Wurzel darin, so reicht ein Byte auch für dunkle Töne
    g.setAttribute(name, new T.BufferAttribute(out, wide));
  }
  g.setAttribute('normal', new T.BufferAttribute(view(e.normal, e.n * 4), 4, true)); g.setAttribute('aWear', new T.BufferAttribute(view(e.wear, e.n * 4), 4, true));
  for (const [k, a] of Object.entries(old.attributes)) if (a.isInstancedBufferAttribute) g.setAttribute(k, a);
  g.setIndex(new T.BufferAttribute(view(e.f, e.i), 1)); g.computeBoundingSphere(); if (old.isInstancedBufferGeometry) Object.assign(g, { isInstancedBufferGeometry: true, instanceCount: old.instanceCount });
  old.addEventListener('dispose', () => g.dispose()); return g;
}

/** Eine neu gebaute Form, die es auf den anderen Stufen nicht gibt */
const own = new Map();
export function named(name) { if (!own.has(name)) own.set(name, index?.[name] ? unpack({ attributes: { position: new T.BufferAttribute(new Float32Array(3), 3) }, drawRange: { count: Infinity }, groups: [], morphAttributes: {}, addEventListener() {} }, index[name]) : null); return own.get(name); }

/** Die genaue Form von heute, auch wenn das Ding gerade die feine trägt */
export const plainOf = (g) => plain.get(g) ?? g;

/** Schatten für alles: Auf dieser Stufe wirft jedes Tier, jede Koralle und jeder Halm einen, und er bewegt sich genauso wie das Ding selbst */
const depths = new WeakMap();
function depthOf(material) {
  let depth = depths.get(material); if (depth) return depth;
  const { vertex = '', vertexHead = '', uniforms: own } = looks.get(material) ?? {}; depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); depth.vertexColors = material.vertexColors; depths.set(material, depth);
  depth.customProgramCacheKey = () => `shade ${vertexHead} ${vertex}`;
  depth.onBeforeCompile = (s) => { Object.assign(s.uniforms, uniforms, own); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime; uniform vec4 uGust; vec3 vNormal;\n${vertexHead}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvec3 objectNormal = normal;\n${vertex}`); };
  return depth;
}
const lent = new WeakSet();
export function shade(root, on) {
  root?.traverse((o) => {
    if (!o.isMesh || !o.material?.isMeshStandardMaterial || o.material.transparent || o.material.userData.glows || o.userData.ground) return;
    if (on && !o.castShadow) { o.castShadow = true; lent.add(o); if (looks.get(o.material)?.vertex) o.customDepthMaterial ??= depthOf(o.material); } else if (!on && lent.delete(o)) o.castShadow = false;
  });
}

/** Geht alles in dieser Szene durch. Schon Erledigtes kostet fast nichts, deshalb darf das oft geschehen */
export function polish(root, on, full = (o) => o.geometry) {
  if (on && !index) return 0;
  let fresh = 0;
  root?.traverse((o) => {
    const own_ = o.userData.fine;   // manches bekommt hier nicht nur eine feinere Form, sondern auch ein anderes Material
    if (own_) { o.userData.coarse ??= [o.geometry, o.material]; [o.geometry, o.material] = on ? own_() : o.userData.coarse; return; }
    if (!o.isMesh || o.isSkinnedMesh || !o.material?.isMeshStandardMaterial || o.material.map) return;
    const g = full(o);
    if (!on) { const old = plain.get(o.geometry); if (old) o.geometry = old; return; }
    if (plain.has(g)) return;
    let better = fine.get(g);
    if (better === undefined) { better = g.userData.better?.(); if (better) { const b = better; g.addEventListener('dispose', () => b.dispose()); } else better = unpack(g); fine.set(g, better); if (better) { plain.set(better, g); fresh++; } }
    if (better) o.geometry = better;
  });
  return fresh;
}
