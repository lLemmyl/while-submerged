// Stufe „Ultra Ultra“: die Drohne in echt (richpack/drone.py). Hier werden ihr neues Gehäuse, die Upgrades und die Aufkleber zu einem Netz.
import * as T from '../vendor/three.js';
import { named } from './polish.js';

/** Fügt Formen zusammen, auch solche ohne Schatten in den Ecken (aWear) und ohne Bewegung (aTurn) */
export function joined(list, { turn = true } = {}) {
  const n = list.reduce((sum, g) => sum + g.attributes.position.count, 0), many = list.reduce((sum, g) => sum + (g.index?.count ?? g.attributes.position.count), 0), out = new T.BufferGeometry();
  const position = new Float32Array(n * 3), normal = new Int8Array(n * 4), color = new Float32Array(n * 3).fill(1), wear = new Uint8Array(n * 4), spin = new Float32Array(n * 3), index = new Uint32Array(many); let at = 0, to = 0;
  for (const g of list) {
    const { position: p, normal: q, color: c, aWear: w, aTurn: t } = g.attributes, count = p.count;
    for (let i = 0; i < count; i++) {
      const k = at + i;
      position[k * 3] = p.getX(i); position[k * 3 + 1] = p.getY(i); position[k * 3 + 2] = p.getZ(i); normal[k * 4] = q.getX(i) * 127; normal[k * 4 + 1] = q.getY(i) * 127; normal[k * 4 + 2] = q.getZ(i) * 127;
      if (c) { color[k * 3] = c.getX(i); color[k * 3 + 1] = c.getY(i); color[k * 3 + 2] = c.getZ(i); } if (w) for (let j = 0; j < 4; j++) wear[k * 4 + j] = w.array[i * 4 + j]; if (t) { spin[k * 3] = t.getX(i); spin[k * 3 + 1] = t.getY(i); spin[k * 3 + 2] = t.getZ(i); }
    }
    const f = g.index?.array; for (let i = 0, m = f ? f.length : count; i < m; i++) index[to++] = at + (f ? f[i] : i); at += count;
  }
  out.setAttribute('position', new T.BufferAttribute(position, 3)).setAttribute('normal', new T.BufferAttribute(normal, 4, true)).setAttribute('color', new T.BufferAttribute(color, 3)).setAttribute('aWear', new T.BufferAttribute(wear, 4, true)).setIndex(new T.BufferAttribute(index, 1));
  if (turn) out.setAttribute('aTurn', new T.BufferAttribute(spin, 3));
  out.computeBoundingSphere(); return out;
}
const still = (g) => { if (!g.attributes.aTurn) g.setAttribute('aTurn', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)); return g; };
export const heroHull = () => named('yard-drone_hull'), heroBlades = () => named('yard-drone_blades') && still(named('yard-drone_blades'));
/** extra: Upgrades, Aufkleber und das Gehäuse der Arbeitslampe */
export const heroGear = (extra) => named('yard-drone_gear') && joined([named('yard-drone_gear'), ...extra]);
/** Eine der Drohnen, die nur dasteht: alles ein Netz, in ihrer Farbe */
const toys = new Map();
export function heroToy(tint, extra) {
  if (toys.has(tint) || !named('yard-drone_hull')) return toys.get(tint) ?? null;
  const hull = named('yard-drone_hull').clone(), c = hull.attributes.color.clone(), t = new T.Color(tint), z = named('yard-drone_blades').clone().translate(0, 0, -0.4); for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * t.r, c.getY(i) * t.g, c.getZ(i) * t.b); hull.setAttribute('color', c);
  const g = joined([hull, named('yard-drone_gear'), z, ...extra], { turn: false }); toys.set(tint, g); return g;
}
