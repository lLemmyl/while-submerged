// Das Meer der Stufe „Ultra Ultra“: Tausende Wellen auf einmal, wie im Kino gerechnet. Aus einem Seegang (wie viel Kraft in welcher Wellenlänge steckt)
// macht die Grafikkarte in jedem Bild mit einer schnellen Fouriertransformation ein Stück Wasser, das sich nahtlos aneinanderlegen lässt.
import * as T from '../vendor/three.js';

const N = 256, STEPS = Math.log2(N);
const VERTEX = 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }';
/** Bild der Wellen zur Zeit uTime: rg = Höhe und Versatz in x, ba = Versatz in z, noch als Frequenzen */
const TURN = /* glsl */`
  uniform sampler2D tStart; uniform float uTime, uStep, uPull;
  vec2 times(vec2 a, vec2 b) { return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
  void main() {
    ivec2 at = ivec2(gl_FragCoord.xy); vec2 n = vec2(at); n -= step(${N / 2}.0, n) * ${N}.0;
    vec4 s = texelFetch(tStart, at, 0); vec2 k = n * uStep; float size = max(length(k), 1e-5), a = sqrt(uPull * size) * uTime; vec2 e = vec2(cos(a), sin(a));
    vec2 h = times(s.xy, e) + times(vec2(s.z, -s.w), vec2(e.x, -e.y));
    gl_FragColor = vec4(h * (1.0 + k.x / size), vec2(h.y, -h.x) * k.y / size);   // zwei reelle Felder passen in eine komplexe Zahl
  }`;
const BUTTERFLY = /* glsl */`
  uniform sampler2D tIn; uniform float uSpan; uniform bool uAcross;
  vec2 times(vec2 a, vec2 b) { return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
  void main() {
    ivec2 at = ivec2(gl_FragCoord.xy); int i = uAcross ? at.x : at.y, span = int(uSpan), half_ = span / 2, even = (i / span) * half_ + i % half_, odd = even + ${N / 2};
    vec4 a = texelFetch(tIn, uAcross ? ivec2(even, at.y) : ivec2(at.x, even), 0), b = texelFetch(tIn, uAcross ? ivec2(odd, at.y) : ivec2(at.x, odd), 0);
    float turn = 6.28318530718 * float(i) / uSpan; vec2 w = vec2(cos(turn), sin(turn));
    gl_FragColor = vec4(a.xy + times(w, b.xy), a.zw + times(w, b.zw));
  }`;
/** move: Versatz x, Höhe, Versatz z, wie sehr sich das Wasser am Kamm zusammenschiebt. slope: Gefälle x, z, Quadrat davon (für den Glanz in der Ferne), Zusammenschub */
const READY = /* glsl */`
  uniform sampler2D tIn; uniform float uCell, uChop; uniform bool uSlope;
  vec3 field(ivec2 p) { vec4 v = texelFetch(tIn, p & ${N - 1}, 0); return vec3(v.y * uChop, v.x, v.z * uChop); }
  void main() {
    ivec2 at = ivec2(gl_FragCoord.xy); vec3 x = (field(at + ivec2(1, 0)) - field(at - ivec2(1, 0))) / (2.0 * uCell), z = (field(at + ivec2(0, 1)) - field(at - ivec2(0, 1))) / (2.0 * uCell);
    float fold = (1.0 + x.x) * (1.0 + z.z) - x.z * z.x; vec2 s = vec2(x.y / max(1.0 + x.x, 0.35), z.y / max(1.0 + z.z, 0.35));
    gl_FragColor = uSlope ? vec4(s, dot(s, s), fold) : vec4(field(at), fold);
  }`;

/** Zufall mit festem Anfang, damit das Meer auf jedem Rechner dasselbe ist */
function dice(seed) { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/** Anfangszustand: long, short = längste und kürzeste Welle, steep = mittleres Gefälle, wind = Richtung, spread = wie sehr alles in Windrichtung läuft */
function start({ size, long, short, steep, wind, spread, seed }) {
  const next = dice(seed), data = new Float32Array(N * N * 4), h = new Float32Array(N * N * 2), step = 2 * Math.PI / size, far = Math.hypot(...wind), low = 2 * Math.PI / long, high = 2 * Math.PI / short;
  let sum = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const kx = (i < N / 2 ? i : i - N) * step, kz = (j < N / 2 ? j : j - N) * step, k = Math.hypot(kx, kz), u = Math.max(1e-9, next()), v = next() * 2 * Math.PI, g = Math.sqrt(-Math.log(u));
    if (k < step * 0.5) continue;
    const c = (kx * wind[0] + kz * wind[1]) / k / far, way = (Math.abs(c) ** spread) * (c < 0 ? 0.06 : 1) + 0.03, power = way / k ** 4 * Math.exp(-((low / k) ** 2)) * Math.exp(-((k / high) ** 2)), a = Math.sqrt(power), at = (j * N + i) * 2;
    h[at] = a * g * Math.cos(v); h[at + 1] = a * g * Math.sin(v); sum += power * k * k * 2;
  }
  const even = steep / Math.sqrt(sum);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = (j * N + i) * 2, b = ((N - j) % N * N + (N - i) % N) * 2, o = a * 2; data[o] = h[a] * even; data[o + 1] = h[a + 1] * even; data[o + 2] = h[b] * even; data[o + 3] = h[b + 1] * even; }
  return Object.assign(new T.DataTexture(data, N, N, T.RGBAFormat, T.FloatType), { needsUpdate: true });
}

export class Ocean {
  /** tiles: ein oder mehrere Stücke Meer, siehe start(), dazu chop: wie spitz. pull: Schwerkraft, schon passend zum Tempo des Films */
  constructor(renderer, tiles, pull) {
    this.renderer = renderer; this.possible = Boolean(renderer.extensions.get('EXT_color_buffer_float'));
    const make = (type, mip) => new T.WebGLRenderTarget(N, N, { type, depthBuffer: false, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, generateMipmaps: mip, magFilter: mip ? T.LinearFilter : T.NearestFilter, minFilter: mip ? T.LinearMipmapLinearFilter : T.NearestFilter, anisotropy: mip ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 1 });
    this.pads = [make(T.FloatType, false), make(T.FloatType, false)];
    const material = (fragmentShader, uniforms) => new T.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false });
    this.turn = material(TURN, { tStart: { value: null }, uTime: { value: 0 }, uStep: { value: 1 }, uPull: { value: pull } });
    this.fly = material(BUTTERFLY, { tIn: { value: null }, uSpan: { value: 2 }, uAcross: { value: true } });
    this.ready = material(READY, { tIn: { value: null }, uCell: { value: 1 }, uChop: { value: 1 }, uSlope: { value: false } });
    this.tiles = tiles.map((tile) => ({ ...tile, start: start(tile), move: make(T.HalfFloatType, true), slope: make(T.HalfFloatType, true) }));
    this.camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new T.Mesh(new T.PlaneGeometry(2, 2)); this.quad.frustumCulled = false;
    this.uniforms = { tMove: { value: this.tiles.map((t) => t.move.texture) }, tSlope: { value: this.tiles.map((t) => t.slope.texture) }, uTile: { value: this.tiles.map((t) => 1 / t.size) } };
  }
  pass(material, target) { this.quad.material = material; this.renderer.setRenderTarget(target); this.renderer.render(this.quad, this.camera); }
  update(time) {
    if (!this.possible || time === this.time) return; this.time = time;
    const { renderer: r, turn, fly, ready, pads } = this, back = r.getRenderTarget(), auto = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false;
    for (const t of this.tiles) {
      let [from, to] = pads; turn.uniforms.tStart.value = t.start; turn.uniforms.uTime.value = time; turn.uniforms.uStep.value = 2 * Math.PI / t.size; this.pass(turn, from);
      for (const across of [true, false]) for (let i = 1; i <= STEPS; i++) { fly.uniforms.tIn.value = from.texture; fly.uniforms.uSpan.value = 2 ** i; fly.uniforms.uAcross.value = across; this.pass(fly, to); [from, to] = [to, from]; }
      const u = ready.uniforms; u.tIn.value = from.texture; u.uCell.value = t.size / N; u.uChop.value = -t.chop;   // minus: zum Kamm hin
      u.uSlope.value = false; this.pass(ready, t.move); u.uSlope.value = true; this.pass(ready, t.slope);
    }
    r.setRenderTarget(back); r.shadowMap.needsUpdate = auto;
  }
  dispose() { for (const t of [...this.pads, ...this.tiles.flatMap((x) => [x.start, x.move, x.slope])]) t.dispose(); for (const m of [this.turn, this.fly, this.ready]) m.dispose(); this.quad.geometry.dispose(); }
}

/** Himmelsfoto laden, gepackt von richpack/sky.py: Helligkeit bis 40 als c / (c + 1). soft: in echte Helligkeiten auspacken, damit unscharfe Spiegelungen stimmen */
const skies = new Map();
export function loadSky(name, soft) {
  if (!skies.has(name)) skies.set(name, (async () => {
    const image = await createImageBitmap(await (await fetch(`/rich/${name}.webp`)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none', ...(!soft && { imageOrientation: 'flipY' }) }), wide = { wrapS: T.RepeatWrapping, wrapT: T.ClampToEdgeWrapping, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true };
    if (!soft) return Object.assign(new T.Texture(image), wide, { wrapS: T.ClampToEdgeWrapping, flipY: false, needsUpdate: true });
    const { width: w, height: h } = image, pad = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true }); pad.drawImage(image, 0, 0); image.close();
    const raw = pad.getImageData(0, 0, w, h).data, out = new Uint16Array(w * h * 4), half = Uint16Array.from({ length: 256 }, (_, i) => { const e = (i / 255) ** 2.2; return T.DataUtils.toHalfFloat(Math.min(40, e / Math.max(1 - e, 0.02))); }), one = T.DataUtils.toHalfFloat(1);
    for (let y = 0; y < h; y++) { for (let x = 0, a = y * w * 4, b = (h - 1 - y) * w * 4; x < w; x++, a += 4, b += 4) { out[b] = half[raw[a]]; out[b + 1] = half[raw[a + 1]]; out[b + 2] = half[raw[a + 2]]; out[b + 3] = one; } if (y % 128 === 127) await new Promise((done) => { setTimeout(done); }); }
    return Object.assign(new T.DataTexture(out, w, h, T.RGBAFormat, T.HalfFloatType), wide, { needsUpdate: true });
  })());
  return skies.get(name);
}
