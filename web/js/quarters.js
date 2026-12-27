// Stufe „Ultra Ultra“: echte Zimmer hinter den Bullaugen. In Blender ausgeleuchtete Räume mit Farbe und Tiefe (siehe richpack/rooms.py).
// Der Blick läuft durch die Scheibe und trifft in der Tiefe auf Möbel und Wände, deshalb verschiebt sich alles wie in einem echten Raum.
import * as T from '../vendor/three.js';

export const ROOMS = ['engine', 'bunks', 'galley', 'study', 'bridge', 'library', 'lab', 'commons'];
export const quarters = { tRoom: { value: null } };
export const furnished = () => Boolean(quarters.tRoom.value);
const WIDE = 1024, HIGH = 896;
let loading = null;

async function pixels(url) {
  const image = await createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), pad = new OffscreenCanvas(WIDE, HIGH).getContext('2d', { willReadFrequently: true });
  return { at(i) { pad.drawImage(image, 0, -i * HIGH); return pad.getImageData(0, 0, WIDE, HIGH).data; }, close: () => image.close() };
}
export const loadQuarters = (renderer) => loading ??= (async () => {
  const [color, deep] = await Promise.all([pixels('/rich/rooms.webp'), pixels('/rich/rooms-deep.webp')]), one = WIDE * HIGH * 4, all = 2 * ROOMS.length, data = new Uint8Array(one * all);   // erst alle eingerichtet, dann alle leer
  for (let i = 0; i < all; i++) {
    const c = color.at(i), d = deep.at(i); for (let k = 0; k < one; k += 4) c[k + 3] = d[k];
    data.set(c, i * one); await new Promise((done) => { setTimeout(done); });
  }
  color.close(); deep.close();
  const t = new T.DataArrayTexture(data, WIDE, HIGH, all);
  Object.assign(t, { magFilter: T.LinearFilter, minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()), needsUpdate: true });
  t.onUpdate = () => { t.image.data = null; };
  quarters.tRoom.value = t;
})();

export const PANE_HEAD = 'varying vec3 vPaneV, vPaneN;';
/** Nach #include <project_vertex>: Blick und Richtung der Scheibe in der Welt */
export const PANE = 'vPaneV = (modelMatrix * vec4(transformed, 1.0)).xyz - cameraPosition; vPaneN = mat3(modelMatrix) * normal;';

export const QUARTERS = /* glsl */`
#ifndef RICH
#define RICH
#endif
  uniform highp sampler2DArray tRoom; ${PANE_HEAD}
  vec3 waterColor(vec3 dir);   // steht weiter unten beim Nebel, siehe shaders.js
  const vec3 HALL = vec3(1.95, 1.70, 3.80); const float AWAY = 3.2;
  float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1, 0), vec2(127.1, 311.7)), dot(i + vec2(0, 1), vec2(127.1, 311.7)), dot(i + vec2(1, 1), vec2(127.1, 311.7)))) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
  vec2 spot(vec3 p) { return 0.5 + 0.5 * p.xy / HALL.xy * AWAY / (AWAY - p.z); }
  /** Zimmer id durch die Scheibe bei q, dir zeigt hinein. depth: wie weit hinten der Blick endet */
  vec3 lodge(vec2 q, vec3 dir, int id, float turned, out float depth) {
    vec2 dx = dFdx(q), dy = dFdy(q);
    if (turned > 0.5) { q.x = -q.x; dir.x = -dir.x; }
    vec3 p = vec3(q, 0.0), d = normalize(dir); d.z = min(d.z, -0.05);
    vec3 far = (sign(d) * HALL * 0.999 - p) / d; far.z = HALL.z * 0.999 / -d.z; float end = min(far.x, min(far.y, far.z)), a = 0.0, b = end, layer = float(id);
    float lod = max(0.0, log2(length(dx) * 0.25 * 1024.0)), bare = end, last = -1.0, face_ = 0.0; bool found = false;
    // Möbel sind nicht unendlich tief: Geht der Blick weit genug hinter ihnen vorbei, sieht er die Wand des leeren Zimmers
    for (int i = 1; i <= 76; i++) {
      float t = end * float(i) / 76.0; vec3 s = p + d * t; float deep = -s.z / HALL.z, surf = textureLod(tRoom, vec3(spot(s), layer), lod).a, over = deep - surf;
      if (over >= 0.0 && last < 0.0 && abs(surf - face_) < 0.055) { b = t; found = true; break; }   // springt die Tiefe, ist es eine Kante: Der Blick geht dahinter weiter
      if (over >= 0.0 && last >= 0.0 && surf - face_ > 0.030) { a = b = t; found = true; break; }   // hinter dem Gegenstand wieder aufgetaucht: Dort liegt schon die Fläche dahinter
      last = over; face_ = surf;
      if (bare == end && deep >= textureLod(tRoom, vec3(spot(s), layer + 8.0), lod).a) { bare = t; if (over < 0.0) break; }
      a = t; }
    if (!found) { layer += 8.0; b = bare; a = max(0.0, bare - end / 76.0); }
    for (int i = 0; i < 6; i++) { float t = 0.5 * (a + b); vec3 s = p + d * t; if (-s.z / HALL.z >= textureLod(tRoom, vec3(spot(s), layer), lod).a) b = t; else a = t; }
    vec3 hit = p + d * b; depth = -hit.z; vec2 k = 0.5 / HALL.xy * AWAY / (AWAY - hit.z) * 1.15;
    vec3 c = textureGrad(tRoom, vec3(spot(hit), layer), dx * k, dy * k).rgb; c *= c;
    return c / max(1.0 - c, vec3(0.02));
  }
  /** Dickes Glas: bricht den Blick, spiegelt am Rand das Meer, ist am Rahmen veralgt und hat Schlieren */
  vec3 bend(vec3 dir) { vec3 b = refract(normalize(dir), vec3(0.0, 0.0, 1.0), 1.12); return dot(b, b) < 0.5 ? normalize(vec3(dir.xy, -0.05)) : b; }
  vec3 pane(vec3 c, vec2 q, float on, float dim, float seed) {
    vec3 v = normalize(vPaneV), n = normalize(vPaneN); float r = length(q), face = clamp(-dot(v, n), 0.0, 1.0), sheen = 0.035 + 0.965 * pow(1.0 - face, 5.0);
    vec2 w = q + seed * 3.7; float film = grain(w * 3.0) * 0.55 + grain(w * 9.0) * 0.30 + grain(w * 31.0) * 0.15, rot = atan(q.y, q.x), crust = smoothstep(0.66 + 0.16 * grain(vec2(rot * 3.0, seed)) + 0.10 * grain(vec2(rot * 11.0, seed)), 1.02, r + 0.05 * film);
    vec3 glow = c; c *= 1.0 - 0.30 * smoothstep(0.35, 0.85, film) - 0.10 * step(0.86, grain(w * 46.0));
    vec3 up = reflect(v, n); c = mix(c, waterColor(up) * 1.3 * dim, sheen); c += vec3(0.5, 0.9, 0.9) * dim * 0.35 * smoothstep(0.985, 0.998, dot(up, normalize(vec3(-0.7, 2.4, -0.5))));
    vec3 algae = mix(vec3(0.045, 0.060, 0.030), vec3(0.16, 0.15, 0.10), grain(w * 23.0)) * (waterColor(vec3(0.0, 1.0, 0.0)) * 1.2 * dim + vec3(0.30, 0.20, 0.10) * on * 0.6);
    c = mix(c, algae, crust * 0.92); return c * (1.0 - 0.55 * smoothstep(0.90, 1.0, r));
  }
  /** Gestalt im Gegenlicht: x Deckung, y Saum aus Licht */
  float egg(vec2 p, vec2 s) { return (length(p / s) - 1.0) * min(s.x, s.y); }
  float melt(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
  float limb(vec2 p, vec2 a, vec2 b, float ra, float rb) { vec2 u = p - a, d = b - a; float h = clamp(dot(u, d) / dot(d, d), 0.0, 1.0); return length(u - d * h) - mix(ra, rb, h); }
  vec2 shade(vec2 m, float kind, float wave, float soft) {
    float head = egg(m, vec2(0.150, 0.195)); head = melt(head, egg(m - vec2(0.0, -0.09), vec2(0.115, 0.13)), 0.05);
    if (kind < 0.35) { head = melt(head, egg(m - vec2(0.0, 0.085), vec2(0.172, 0.135)), 0.02); head = min(head, length(m - vec2(0.01, 0.235)) - 0.035); }                 // Wollmütze mit Bommel
    else if (kind < 0.7) { head = melt(head, egg(m - vec2(0.0, 0.03), vec2(0.185, 0.205)), 0.04); head = melt(head, limb(m, vec2(-0.15, -0.02), vec2(-0.16, -0.30), 0.06, 0.045), 0.05); head = melt(head, limb(m, vec2(0.15, -0.02), vec2(0.165, -0.28), 0.06, 0.05), 0.05); }   // lange Haare
    else head = melt(head, egg(m - vec2(0.02, 0.06), vec2(0.168, 0.165)), 0.03);
    float body = limb(m, vec2(0.0, -0.10), vec2(0.0, -0.34), 0.078, 0.095); body = melt(body, limb(m, vec2(-0.27, -0.50), vec2(0.27, -0.50), 0.135, 0.135), 0.13); body = melt(body, limb(m, vec2(0.0, -0.62), vec2(0.0, -1.5), 0.34, 0.33), 0.10);
    float all = melt(head, body, 0.03);
    if (wave > -5.0) { vec2 e = vec2(0.47, -0.62), h = e + 0.44 * vec2(sin(wave), cos(wave)), o = normalize(h - e), s = vec2(o.y, -o.x); float arm = min(limb(m, vec2(0.30, -0.52), e, 0.095, 0.075), limb(m, e, h, 0.072, 0.045)); arm = melt(arm, limb(m, h, h + o * 0.07, 0.048, 0.046), 0.02);
      for (float i = -1.5; i < 2.0; i++) arm = min(arm, limb(m, h + o * 0.08 + s * i * 0.026, h + o * (0.185 - 0.010 * i * i) + s * i * 0.040, 0.0135, 0.011)); arm = min(arm, limb(m, h - s * 0.03, h + o * 0.075 - s * 0.092, 0.016, 0.012)); all = min(all, arm); }
    return vec2(smoothstep(soft, -soft, all), smoothstep(-0.055, -0.004, all));
  }
  vec3 guest(vec3 c, vec2 m, float kind, float wave, float soft) {
    vec2 s = shade(m, kind, wave, soft + 0.012); float side = 0.5 + 0.5 * clamp(m.x * 3.0, -1.0, 1.0);
    vec3 cloth = (kind < 0.35 ? vec3(0.10, 0.032, 0.022) : kind < 0.7 ? vec3(0.022, 0.045, 0.055) : vec3(0.075, 0.052, 0.022)) * (0.55 + 0.45 * side) * (0.9 + 0.2 * sin(m.y * 95.0) * step(m.y, -0.30)), skin = vec3(0.070, 0.038, 0.024) * (0.5 + 0.8 * side);
    vec3 body = mix(cloth, skin, smoothstep(-0.29, -0.25, m.y)) + vec3(1.0, 0.66, 0.38) * 0.30 * pow(s.y, 5.0) * side * side;
    return mix(c, body, s.x);
  }`;
