// Prüft die einfacheren Formen für schwache Rechner (web/js/shrink.js). Start: node tests/shrink.mjs
import assert from 'node:assert';
import * as T from '../web/vendor/three.js';
import { shrink } from '../web/js/shrink.js';

const pack = (g) => ({ attributes: Object.fromEntries(Object.entries(g.attributes).map(([name, a]) => [name, { array: a.array, size: a.itemSize }])), index: g.index?.array });
const paint = (g, colour) => { const c = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < c.length / 3; i++) c.set(colour(g.attributes.position, i), i * 3); g.setAttribute('color', new T.BufferAttribute(c, 3)); return g; };
const ball = paint(new T.SphereGeometry(1, 64, 48), (p, i) => (p.getY(i) > 0 ? [1, 0, 0] : [0, 0, 1]));

for (const [name, g] of [['mit Liste', ball], ['einzelne Dreiecke', ball.toNonIndexed()]]) {
  const before = (g.index?.count ?? g.attributes.position.count) / 3;
  let last = before;
  for (const cell of [0.06, 0.12, 0.25]) {
    const out = shrink({ ...pack(g), cell }), p = out.attributes.position, corners = p.length / 3, faces = out.index.length / 3;
    assert.ok(faces < last, `${name}: ${faces} von ${last}`); last = faces;
    assert.ok(out.index.every((i) => i < corners));
    for (const { length } of Object.values(out.attributes)) assert.equal(length % corners, 0);
    let outward = 0;
    for (let i = 0; i < corners; i++) {
      const r = Math.hypot(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
      assert.ok(r > 1 - cell && r < 1.001, `Ecke bei ${r}`);          // nie weiter weg als eine Masche
      const [red, , blue] = out.attributes.color.slice(i * 3, i * 3 + 3);
      assert.ok((red === 1) !== (blue === 1), 'Farben mischen sich nicht');
    }
    const at = (i) => new T.Vector3().fromArray(p, i * 3);
    for (let i = 0; i < out.index.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => at(out.index[i + k])); outward += Number(b.clone().sub(a).cross(c.clone().sub(a)).dot(a) > 0); }
    assert.ok(outward > faces * 0.99, 'Vorderseiten bleiben vorn');
  }
  console.log(name, before, '->', last, 'Dreiecke');
}
assert.equal(shrink({ ...pack(new T.BoxGeometry(1, 1, 1)), cell: 0.05 }), null);   // wo nichts zu sparen ist, bleibt alles
console.log('ALLES OK');
