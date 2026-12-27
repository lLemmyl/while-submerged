// Stufe „Ultra Ultra“: der Garten der Station aus abfotografierten Pflanzen (Poly Haven, CC0), gepackt von richpack/garden.py.
import * as T from '../vendor/three.js';

export const garden = { tGarden: { value: null } };
export const SHEET = 10;   // ab hier steht in aLeaf.z das Bild der Pflanze, aLeaf.xy ist der Platz darauf
let loading = null, index = null, data = null;
export const grown = () => Boolean(index);

export const loadGarden = (renderer) => loading ??= (async () => {
  const [list, bytes, image] = await Promise.all([fetch('/rich/garden.json').then((r) => r.json()), fetch('/rich/garden.bin').then((r) => r.arrayBuffer()), fetch('/rich/garden.webp').then((r) => r.blob()).then((b) => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }))]);
  const size = image.width, all = Math.round(image.height / size), one = size * size * 4, out = new Uint8Array(one * all), pad = new OffscreenCanvas(size, size).getContext('2d', { willReadFrequently: true });
  for (let i = 0; i < all; i++) { pad.clearRect(0, 0, size, size); pad.drawImage(image, 0, -i * size); out.set(pad.getImageData(0, 0, size, size).data, i * one); await new Promise((done) => { setTimeout(done); }); }
  image.close();
  const t = new T.DataArrayTexture(out, size, size, all);
  Object.assign(t, { colorSpace: T.SRGBColorSpace, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, magFilter: T.LinearFilter, minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()), needsUpdate: true });
  t.onUpdate = () => { t.image.data = null; };
  garden.tGarden.value = t; data = bytes; index = list;
})();

/** Eine Pflanze als loses Netz, damit sie sich mit den anderen zusammenlegen lässt. Der Fuß steht im Ursprung */
export function sprout(name) {
  const { n, i, low, size, from, span, p, u, normal, l, f } = index[name], at = new Uint16Array(data, p, n * 3), uv = new Uint16Array(data, u, n * 2), way = new Int8Array(data, normal, n * 3), sheet = new Uint8Array(data, l, n), order = new Uint32Array(data, f, i);
  const position = new Float32Array(i * 3), normals = new Float32Array(i * 3), color = new Float32Array(i * 3).fill(1), leaf = new Float32Array(i * 3);
  for (let k = 0; k < i; k++) {
    const v = order[k];
    for (let a = 0; a < 3; a++) { position[k * 3 + a] = low[a] + at[v * 3 + a] / 65535 * size[a]; normals[k * 3 + a] = way[v * 3 + a] / 127; }
    leaf[k * 3] = from[0] + uv[v * 2] / 65535 * span[0]; leaf[k * 3 + 1] = from[1] + uv[v * 2 + 1] / 65535 * span[1]; leaf[k * 3 + 2] = SHEET + sheet[v] + 0.25;
  }
  const g = new T.BufferGeometry();
  for (const [key, list] of Object.entries({ position, normal: normals, color, aLeaf: leaf })) g.setAttribute(key, new T.BufferAttribute(list, 3));
  return g;
}
/** Punkte am Rand der Krone, an denen etwas hängen kann: die äußersten in jeder Richtung, auf halber bis voller Höhe */
export function twigs(g, count, from, to) {
  const p = g.attributes.position, best = Array.from({ length: count }, () => [-1, null]);
  for (let k = 0; k < p.count; k += 3) {
    const x = p.getX(k), y = p.getY(k), z = p.getZ(k), i = Math.floor((Math.atan2(x, z) / Math.PI / 2 + 0.5) * count) % count, want = from + (to - from) * ((i * 0.618) % 1), r = Math.hypot(x, z) - 3 * Math.abs(y - want);
    if (r > best[i][0]) best[i] = [r, new T.Vector3(x, y, z)];
  }
  return best.filter(([, at]) => at).map(([, at]) => at);
}
