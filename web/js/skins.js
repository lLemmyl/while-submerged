// Fotografierte Oberflächen für die Stufe „Ultra Ultra“, gepackt von richpack/skins.py. Alles zusammen sind zwei Stapel von Texturen:
// tSkin = Farbe und Höhe, tBump = Gefälle, Rauheit und Verdeckung. Geladen wird erst, wenn jemand die Stufe wählt.
import * as T from '../vendor/three.js';
import { uniforms } from './shaders.js';

let loading = null;
export const dressed = () => Boolean(uniforms.tSkin.value);

async function pixels(url, size) {
  const image = await createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const pad = new OffscreenCanvas(size, size).getContext('2d', { willReadFrequently: true });
  pad.drawImage(image, 0, 0); image.close();
  return pad.getImageData(0, 0, size, size).data;
}

/** Lädt alle Schichten, eine nach der anderen, damit das Bild nicht stockt */
export const loadSkins = (renderer) => loading ??= (async () => {
  const { size, layers } = await (await fetch('/rich/skins.json')).json(), one = size * size * 4;
  const skin = new Uint8Array(one * layers.length), bump = new Uint8Array(one * layers.length);
  for (const [i, { mean }] of layers.entries()) {
    const [color, slope, rough] = await Promise.all(['color', 'slope', 'rough'].map((kind) => pixels(`/rich/${i}-${kind}.webp`, size)));
    for (let k = 3; k < one; k += 4) color[k] = slope[k - 1];
    for (let k = 0; k < one; k += 4) { slope[k + 2] = rough[k]; slope[k + 3] = rough[k + 1]; }
    skin.set(color, i * one); bump.set(slope, i * one); uniforms.uMean.value[i].set(...mean);
    await new Promise((done) => { setTimeout(done); });
  }
  const stack = (data, space) => {
    const t = new T.DataArrayTexture(data, size, size, layers.length);
    Object.assign(t, { colorSpace: space, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, magFilter: T.LinearFilter, minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()), needsUpdate: true });
    t.onUpdate = () => { t.image.data = null; };   // liegt jetzt auf der Grafikkarte
    return t;
  };
  uniforms.tSkin.value = stack(skin, T.SRGBColorSpace); uniforms.tBump.value = stack(bump, T.NoColorSpace);
})();
