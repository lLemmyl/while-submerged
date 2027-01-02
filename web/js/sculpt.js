// Die fein ausgearbeiteten Formen für die Stufe „Tiefsee“, gebaut von richpack/forms.py. Geladen wird erst, wenn jemand die Stufe wählt.
import * as T from '../vendor/three.js';

let loading = null;
/** Name -> Geometrie. `name-s` ist dieselbe Form für die mittlere Entfernung */
export const loadForms = () => loading ??= (async () => {
  const [index, data] = await Promise.all([fetch('/rich/forms.json').then((r) => r.json()), fetch('/rich/forms.bin').then((r) => r.arrayBuffer())]), forms = {};
  for (const [name, { n, i, low, size, p, normal, c, f }] of Object.entries(index)) {
    const packed = new Uint16Array(data, p, n * 3), position = new Float32Array(n * 3), shade = new Uint8Array(data, c, n * 3), color = new Float32Array(n * 3), turned = new Int8Array(data, normal, n * 3), normals = new Float32Array(n * 3);
    for (let k = 0; k < n * 3; k++) { position[k] = low[k % 3] + packed[k] / 65535 * size[k % 3]; normals[k] = turned[k] / 127; color[k] = (shade[k] / 255) ** 2; }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(position, 3)); g.setAttribute('normal', new T.BufferAttribute(normals, 3)); g.setAttribute('color', new T.BufferAttribute(color, 3));
    g.setIndex(new T.BufferAttribute(n < 65536 ? Uint16Array.from(new Uint32Array(data, f, i)) : new Uint32Array(data, f, i).slice(), 1)); g.computeBoundingSphere();
    // Seegras: jedes Blatt hat 19 Reihen mit je drei Ecken. Quer und längs braucht der Shader für die Adern, siehe BLADE in environment.js
    if (name.startsWith('grass')) { const wear = new Uint8Array(n * 4); for (let k = 0; k < n; k++) { wear[k * 4 + 1] = Math.floor(k % 57 / 3) / 18 * 255; wear[k * 4 + 2] = k % 3 / 2 * 255; } g.setAttribute('aWear', new T.BufferAttribute(wear, 4, true)); }
    forms[name] = g;
    if (position.length > 1e5) await new Promise((done) => { setTimeout(done); });
  }
  return forms;
})();
