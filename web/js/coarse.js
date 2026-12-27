// Einfachere Formen für schwache Rechner: Ecken, die näher beieinanderliegen als eine Masche, werden zu einer. Die Masche ist nur
// so groß wie ein paar Bildpunkte an dem Ort, an dem das Ding steht. Was weit weg ist, braucht deshalb viel weniger Dreiecke, was die
// Kamera sich aus der Nähe ansieht, bekommt seine Einzelheiten zurück. Gerechnet wird nebenbei in shrink.js.
import * as T from '../vendor/three.js';

const centre = new T.Vector3(), point = new T.Vector3(), one = new T.Matrix4();
/** Größte Dehnung einer Matrix */
const stretch = (m) => Math.sqrt(Math.max(m[0] * m[0] + m[1] * m[1] + m[2] * m[2], m[4] * m[4] + m[5] * m[5] + m[6] * m[6], m[8] * m[8] + m[9] * m[9] + m[10] * m[10]));

export class Coarse {
  /** scene: worin gespart wird */
  constructor(scene) {
    this.scene = scene;
    this.dots = 0;               // Maschenweite in Bildpunkten, 0 = alle Formen, wie sie sind
    this.list = []; this.turn = 0;
    this.known = new WeakMap();  // Form -> { Masche: einfachere Form }
    this.notes = new WeakMap();  // Ding -> { full, thin, step }. Nicht in userData: Das kopiert clone() mit, und die Form darin wäre in der Kopie kaputt
    this.whole = new WeakMap();  // einfachere Form -> genaue Form, damit auch kopierte Dinge ihre Einzelheiten zurückbekommen
    this.jobs = new Map(); this.id = 0;
  }

  set(dots) { if (!dots && this.dots) { this.busy = true; this.turn = this.list.length; } this.dots = dots; }

  /** In jedem Bild: sieht ein paar Dinge durch, nie lange */
  update(camera, height) {
    if (!this.dots && !this.busy) return;
    if (this.turn >= this.list.length) {
      this.list = []; this.turn = 0; this.busy = false;
      this.scene.traverse((o) => { if (o.isMesh && (o.visible || !this.dots) && this.fits(o)) this.list.push(o); });
    }
    const pixel = 2 * Math.tan(camera.fov * Math.PI / 360) / height, end = performance.now() + 1;
    for (let n = 0; this.turn < this.list.length && (n < 8 || performance.now() < end); n++) this.look(this.list[this.turn++], camera, pixel);
  }

  /** Was sich in sich selbst verändert oder nur zum Teil gezeichnet wird, bleibt */
  fits(mesh) {
    const g = this.full(mesh), a = g.attributes;
    return Boolean(a.position) && !mesh.isSkinnedMesh && (g.index?.count ?? a.position.count) >= 150 && g.drawRange.count === Infinity && g.groups.length < 2 && !g.morphAttributes.position
      && Object.values(a).every((x) => !x.isInterleavedBufferAttribute && x.usage === T.StaticDrawUsage || x.isInstancedBufferAttribute);
  }

  /** Die genaue Form eines Dings, auch wenn es inzwischen eine neue bekommen hat */
  full(mesh) { return this.whole.get(mesh.geometry) ?? mesh.geometry; }

  look(mesh, camera, pixel) {
    if (this.dots && !this.fits(mesh)) return;                       // hat inzwischen eine andere Form bekommen
    const full = this.full(mesh), data = this.notes.get(mesh) ?? this.notes.set(mesh, {}).get(mesh);
    let step = -99;
    if (this.dots) {
      if (!full.boundingSphere) full.computeBoundingSphere();
      const { center, radius } = full.boundingSphere;
      let near = Infinity;   // Abstand, geteilt durch die Größe: so weit weg wirkt das nächste Stück
      const from = (m) => { const size = stretch(m.elements); if (size) near = Math.min(near, Math.max(1.5, centre.copy(center).applyMatrix4(m).distanceTo(point) - radius * size) / size); };
      point.setFromMatrixPosition(camera.matrixWorld);
      if (mesh.isInstancedMesh) for (let i = 0; i < mesh.count; i++) from(one.fromArray(mesh.instanceMatrix.array, i * 16).premultiply(mesh.matrixWorld)); else from(mesh.matrixWorld);
      if (near === Infinity) return;
      const wish = Math.log2(this.dots * pixel * near) * 2;       // halbe Stufen: jede Masche ist um die Hälfte weiter als die davor
      step = data.step !== undefined && Math.abs(wish - data.step - 0.5) < 0.9 ? data.step : Math.floor(wish);   // nicht hin und her
    }
    if (step === data.step && data.thin === mesh.geometry) return;
    const next = step === -99 ? full : this.shape(full, step);
    if (!next) return;                                             // wird noch gerechnet
    data.step = step === -99 ? undefined : step;
    if (next !== mesh.geometry) mesh.geometry = next;
    data.thin = next;
    if (step === -99) this.notes.delete(mesh); else this.busy = true;
  }

  /** Die Form zu einer Masche, oder nichts, solange sie noch gerechnet wird */
  shape(full, step) {
    const all = this.known.get(full) ?? this.known.set(full, new Map()).get(full);
    if (all.has(step)) return all.get(step);
    all.set(step, null);
    if (!this.worker) {
      this.worker = new Worker(new URL('./shrink.js', import.meta.url), { type: 'module' });
      this.worker.onmessage = ({ data: { id, out } }) => { const { full: g, step: s } = this.jobs.get(id); this.jobs.delete(id); this.known.get(g)?.set(s, out ? this.build(g, out) : g); };
    }
    const id = ++this.id, attributes = {};
    for (const [name, a] of Object.entries(full.attributes)) if (!a.isInstancedBufferAttribute) attributes[name] = { array: a.array, size: a.itemSize };
    this.jobs.set(id, { full, step });
    this.worker.postMessage({ id, attributes, index: full.index?.array, cell: 2 ** (step / 2) });
    return null;
  }

  build(full, { attributes, index }) {
    const g = new T.BufferGeometry();
    for (const [name, a] of Object.entries(full.attributes)) g.setAttribute(name, a.isInstancedBufferAttribute ? a : new T.BufferAttribute(attributes[name], a.itemSize, a.normalized));
    g.setIndex(new T.BufferAttribute(index, 1));
    this.whole.set(g, full);
    g.userData = full.userData; g.boundingSphere = full.boundingSphere; g.boundingBox = full.boundingBox;
    return g;
  }
}
