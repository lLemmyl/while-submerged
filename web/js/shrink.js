// Rechnet nebenbei einfachere Formen aus, siehe coarse.js. Läuft als eigener Arbeiter, damit kein Bild darauf wartet.

/** Fasst alle Ecken zusammen, die in derselben Masche liegen. Nichts, wenn es sich nicht lohnt */
export function shrink({ attributes, index, cell }) {
  const p = attributes.position.array, n = attributes.normal?.array, c = attributes.color?.array, wide = attributes.color?.size, corners = p.length / 3, count = index?.length ?? corners;
  const spots = new Map(), looks = new Map(), spot = new Int32Array(corners), corner = new Int32Array(corners), sum = [], from = [];
  const at = (v) => Math.floor(v / cell) + 32768, part = (v) => Math.min(7, Math.max(0, v * 6 | 0));
  for (let i = 0; i < corners; i++) {
    const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], key = (at(x) * 65536 + at(y)) * 65536 + at(z);
    let s = spots.get(key);
    if (s === undefined) { spots.set(key, s = sum.length / 4); sum.push(0, 0, 0, 0); }
    sum[s * 4] += x; sum[s * 4 + 1] += y; sum[s * 4 + 2] += z; sum[s * 4 + 3]++;
    spot[i] = s;
    // Kanten und Farbgrenzen bleiben hart: Am selben Ort darf es mehrere Ecken geben, je Richtung und Farbe eine
    let look = 0;
    if (n) look = Math.round(n[i * 3] * 1.5 + 2) * 25 + Math.round(n[i * 3 + 1] * 1.5 + 2) * 5 + Math.round(n[i * 3 + 2] * 1.5 + 2);
    if (c) look = look * 512 + part(c[i * wide]) * 64 + part(c[i * wide + 1]) * 8 + part(c[i * wide + 2]);
    const mine = s * 65536 + look;
    let k = looks.get(mine);
    if (k === undefined) { looks.set(mine, k = from.length); from.push(i); }
    corner[i] = k;
  }
  const faces = [], seen = new Set();
  for (let i = 0; i < count; i += 3) {
    const a = index ? index[i] : i, b = index ? index[i + 1] : i + 1, d = index ? index[i + 2] : i + 2, u = spot[a], v = spot[b], w = spot[d];
    if (u === v || v === w || u === w) continue;                     // zu einem Strich oder Punkt geworden
    const low = Math.min(u, v, w), high = Math.max(u, v, w), id = `${low},${u + v + w - low - high},${high},${u === low ? v < w : v === low ? w < u : u < v}`;
    if (seen.has(id)) continue;                                      // liegt genau auf einem anderen
    seen.add(id);
    faces.push(corner[a], corner[b], corner[d]);
  }
  if (faces.length > count * 0.85) return null;
  const out = {};
  for (const [name, { array, size }] of Object.entries(attributes)) {
    const to = out[name] = new array.constructor(from.length * size);
    for (let k = 0; k < from.length; k++) for (let j = 0; j < size; j++) to[k * size + j] = array[from[k] * size + j];
  }
  for (let k = 0; k < from.length; k++) { const s = spot[from[k]] * 4; for (let j = 0; j < 3; j++) out.position[k * 3 + j] = sum[s + j] / sum[s + 3]; }
  return { attributes: out, index: from.length > 65535 ? new Uint32Array(faces) : new Uint16Array(faces) };
}

if (typeof WorkerGlobalScope !== 'undefined') onmessage = ({ data }) => {
  const out = shrink(data);
  postMessage({ id: data.id, out }, out ? [...new Set([...Object.values(out.attributes), out.index].map((a) => a.buffer))] : []);
};
