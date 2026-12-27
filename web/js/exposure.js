// Fotomodus: eine Langzeitbelichtung in „Ultra Ultra“, auch auf Rechnern, die diese Stufe im Spiel nie schaffen. Das Meer hält an, viele um
// weniger als einen Bildpunkt versetzte Bilder werden gemittelt. Man sieht dabei zu, wie das Foto klarer wird.
export const SHOTS = 24;
const LONG = 2560, SETTLE = 8;   // lange Seite des Fotos in Bildpunkten, Bilder zum Einschwingen (Schwärme, Schatten, neue Formen)
const nap = (ms = 0) => new Promise((done) => { setTimeout(done, ms); });
/** Gleichmäßig verteilte Werte von 0 bis 1 */
const halton = (n, base) => { let f = 1, r = 0; for (; n; n = Math.floor(n / base)) { f /= base; r += f * (n % base); } return r; };

/** Belichtet auf die Leinwand paper. tell(-1): das Meer wird aufgebaut, tell(n): so viele Bilder sind drin. true, wenn das Foto fertig ist */
export async function expose(scene, paper, tell, signal) {
  if (scene.exposing || scene.above || !scene.ready) return false;
  const was = [scene.quality, scene.governor.id], rich = scene.level === 'beyond', gone = () => signal.aborted;
  scene.exposing = true;
  try {
    tell(-1);
    if (!rich) scene.setQuality('beyond');
    while (scene.pending) { if (gone()) return false; await nap(60); }
    if (scene.level !== 'beyond') return false;
    scene.governor.step = () => false;   // hier zählt nicht, wie lange ein Bild dauert
    const c = scene.camera, w = scene.width, h = scene.height;
    scene.ratio = Math.max(1, Math.min(3, LONG / Math.max(w, h))); scene.resize();
    let now = performance.now() / 1000;
    for (let i = 0; i < SETTLE; i++) { if (gone()) return false; scene.owed = scene.due = 0; scene.exposing = false; scene.frame(0.016, now += 0.5); scene.exposing = true; scene.turn = 0; scene.draw(); await nap(); }
    const width = scene.canvas.width, height = scene.canvas.height, pad = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true }), sum = new Float32Array(width * height * 3);
    Object.assign(paper, { width, height });
    const ink = paper.getContext('2d', { alpha: false }), sheet = ink.createImageData(width, height), out = sheet.data.fill(255), v = { ...c.view };
    for (let n = 1; n <= SHOTS; n++) {
      if (gone()) return false;
      c.setViewOffset(v.fullWidth, v.fullHeight, v.offsetX + (halton(n, 2) - 0.5) * w / width, v.offsetY + (halton(n, 3) - 0.5) * h / height, v.width, v.height);
      scene.turn = 0; scene.draw(); pad.drawImage(scene.canvas, 0, 0);
      const d = pad.getImageData(0, 0, width, height).data;
      for (let p = 0, q = 0; q < sum.length; p += 4, q += 3) { out[p] = (sum[q] += d[p]) / n + 0.5; out[p + 1] = (sum[q + 1] += d[p + 1]) / n + 0.5; out[p + 2] = (sum[q + 2] += d[p + 2]) / n + 0.5; }
      ink.putImageData(sheet, 0, 0); tell(n); await nap(16);
    }
    c.setViewOffset(v.fullWidth, v.fullHeight, v.offsetX, v.offsetY, v.width, v.height);
    return true;
  } finally {
    scene.exposing = false; scene.setQuality(...was); scene.owed = 0;
  }
}
