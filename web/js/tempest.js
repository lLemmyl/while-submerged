// Die Sturmnacht (storm.js) in der Stufe „Tiefsee“: dasselbe Boot auf denselben großen Wellen, dazu Tausende kleine (ocean.js), ein echtes Foto der
// Sturmwolken, die über den Himmel ziehen, echter Schaum und das Boot, das sich mit seinen Lampen im Wasser spiegelt.
import * as T from '../vendor/three.js';
import { FROTH, loadFoam, SURFACE, Twin } from './daybreak.js';
import { loadSky, Ocean } from './ocean.js';

export async function loadTempest(renderer) {
  const [clouds, foam] = await Promise.all([loadSky('sky-storm', true), loadFoam(renderer)]);
  return { tClouds: { value: clouds }, tFoam: { value: foam } };
}

/** Wolken aus dem Foto, als Schicht über dem Meer: So ziehen sie zum Horizont hin langsamer. Dieselbe Funktion für Himmel, Dunst, Spiegelung und Bullauge */
export const HEAVEN = /* glsl */`
  uniform sampler2D tSand, tClouds;
  float clouds(vec3 d, float soft) {
    vec2 p = d.xz / (max(d.y, 0.0) + 0.10) + vec2(1.9, 0.7) - uSwell * vec2(0.021, 0.034); vec3 to = normalize(vec3(p.x, 1.0, p.y)); to.y = max(0.0, to.y - 0.10 * length(to.xz)); to = normalize(to);
    float turn = atan(to.x, -to.z), high = asin(clamp(to.y, 0.0, 1.0)); return dot(textureLod(tClouds, vec2(turn * 0.15915494 + 0.5, max(high * 0.63661977, 0.0006)), soft).rgb, vec3(0.25, 0.5, 0.25));
  }
  vec3 heavens(vec3 d, float soft) {
    float h = max(d.y, 0.0), k = clouds(d, soft), thin = smoothstep(0.38, 0.74, k + (soft < 1.0 ? 0.30 * (texture2D(tSand, d.xz / (h + 0.16) * 0.11 + uSwell * vec2(0.012, 0.007)).a - 0.5) + 0.16 * (texture2D(tSand, d.xz / (h + 0.16) * 0.37 + uSwell * vec2(0.019, 0.011)).a - 0.5) : 0.0));
    vec3 c = mix(vec3(0.026, 0.040, 0.050), vec3(0.0085, 0.0125, 0.0180), smoothstep(0.0, 0.42, h)) * mix(0.34, 3.0, thin * thin);
    float turn = atan(d.x, -d.z), gap = atan(sin(turn - uGlowAt.x), cos(turn - uGlowAt.x));
    c += vec3(0.058, 0.080, 0.088) * uGlowAt.y * exp(-gap * gap * 1.7) * exp(-h * 6.5) * mix(0.35, 1.6, thin);
    float side = atan(sin(turn - uBolt.y), cos(turn - uBolt.y)), near = exp(-side * side * 3.2);
    c += vec3(0.30, 0.39, 0.60) * uBolt.x * (0.08 + 0.92 * near) * mix(0.14, 1.6, thin * thin) * (0.35 + 0.65 * smoothstep(0.75, 0.05, h));   // der Blitz leuchtet durch die dünnen Stellen
    return c;
  }
  vec3 heaven(vec3 d, float detail) { return heavens(d, detail > 0.9 ? 0.0 : detail > 0.1 ? 3.0 : 6.0); }`;

/** Ein Meter im Film sind vier in echt. Alles, was kürzer ist als die sechs Wellen in seaway.js */
const TILES = [{ size: 23, long: 5.5, short: 0.40, steep: 0.150, wind: [0.350, 0.937], spread: 2.4, chop: 1.15, seed: 15 }, { size: 3.9, long: 0.70, short: 0.042, steep: 0.165, wind: [0.50, 0.866], spread: 1.4, chop: 0.95, seed: 19 }];

/** Ersetzt im Shader der anderen Stufen genau ein Stück. Fehlt es, wurde dort etwas geändert und hier vergessen */
const swap = (text, pairs) => pairs.reduce((all, [old, fresh]) => { const parts = all.split(old); if (parts.length !== 2) throw new Error(`Sturm: ${parts.length - 1} mal gefunden: ${old.slice(0, 60)}`); return parts.join(fresh); }, text);

/** Der Vorhang fällt nach vorn und bleibt unten, bis das Wasser wieder hinter ihm ist. Sonst klappt er vorn hoch, und man sieht zwei Stufen */
const CURTAIN = ['r.y -= drop * bend * bend; r.w -= 2.0 * drop * bend * dbend;', 'float x2 = x > 0.0 ? max(0.0, x - 0.62) / 0.38 : x, b2 = max(0.0, 1.0 - x2 * x2), db2 = b2 > 0.0 && x2 != 0.0 ? -2.0 * x2 / half_ / (x > 0.0 ? 0.38 : 1.0) : 0.0, bend2 = b2 * b2 * (3.0 - 2.0 * b2); r.y -= drop * bend2 * bend2; r.w -= 2.0 * drop * bend2 * 6.0 * b2 * (1.0 - b2) * db2;'];
export const fineVertex = (vertex) => swap(vertex, [CURTAIN,
  ['varying vec3 vPoint; varying vec2 vFrom;', 'varying vec3 vPoint; varying vec2 vFrom; uniform sampler2D tMove[2]; uniform float uTile[2];'],
  ['    gl_Position =', `    vec3 a = textureLod(tMove[0], p * uTile[0], clamp(log2(far * 0.05), 0.0, 6.0)).xyz * (1.0 - smoothstep(45.0, 130.0, far)), b = textureLod(tMove[1], p * uTile[1], 1.0).xyz * smoothstep(14.0, 5.0, far);
    vPoint += (a + b) * (1.0 - 0.8 * state.w) * vec3(1.0, 0.9, 1.0);
    gl_Position =`],
]);

export const fineFragment = (fragment) => swap(fragment, [CURTAIN,
  ['varying vec3 vPoint;', 'uniform sampler2D tMove[2], tSlope[2], tFoam, tTwin; uniform float uTile[2]; uniform mat4 uTwin; varying vec3 vPoint;'],
  ['  vec3 ripples(', `  ${SURFACE} ${FROTH}
  vec3 ripples(`],
  // Der Vorhang bekommt keine Löcher: Dahinter sähe man seine Rückseite, wie bei zerrissenem Papier. Ausgefranst wird er durch Schaum und Gischt
  ['    if (state.w * (0.78 + 0.22 * t3 + 0.18 * t2) > hold) discard;   // der Rand der Lippe zerreißt in Fetzen\n', ''],
  // Wo er aufschlägt, kocht das Wasser weit nach vorn
  ['broke * smoothstep(2.6, -0.6, front)', 'broke * smoothstep(2.6 + 4.6 * smoothstep(0.0, 0.16, state.y), -0.6, front)'],
  ['calm = 1.0 / (1.0 + away * 0.024)', 'calm = 1.0, rough = 0.0012 + 0.006 * smoothstep(20.0, 160.0, away)'],
  ['vec3 small = ripples(at, uSwell);', `vec3 small = vec3(0.0, 0.0, clamp(0.34 + 1.15 * (1.0 - texture2D(tSlope[0], at * uTile[0]).w), 0.0, 1.3)); float gust = 0.75 + 0.6 * texture2D(tSand, at * 0.013 - uSwell * 0.004).a;
    add(tSlope[0], at * uTile[0], mat2(1.0), 1.0, small.xy, rough); add(tSlope[0], at * uTile[0] * 0.29, TURN2, 0.42, small.xy, rough); add(tSlope[1], at * uTile[1], mat2(1.0), gust, small.xy, rough); add(tSlope[1], at * uTile[1] * 3.9, TURN1, 0.85 * gust, small.xy, rough); small.xy *= 1.0 - 0.5 * state.w;`],
  ['vec3 sky = heaven(normalize(mirror), 0.6) * mix(1.0, 0.35, below),', `float sigma = sqrt(rough); mirror.y += sigma * 0.5; mirror = normalize(mirror);
    vec3 sky = heavens(mirror, log2(max(1.0, sigma * 760.0))) * mix(1.0, 0.35, below); float bare = 1.0;
    { vec2 to = vPoint.xz - uBoat.xy; to = vec2(dot(to, uBoat.zw), dot(to, vec2(-uBoat.w, uBoat.z))); float reach = clamp(length(vec2(max(abs(to.x) - 2.4, 0.0), to.y)) * 1.1 - 0.4, 0.15, 7.0);   // das Boot mit seinen Lampen
      vec4 twin = uTwin * vec4(vPoint + mirror * reach, 1.0); vec2 q = twin.xy / max(twin.w, 1e-3); vec4 seen = textureLod(tTwin, q, log2(max(1.0, sigma * 90.0 * reach / max(1.0, away * 0.25)))) * step(0.01, twin.w) * step(max(abs(q.x - 0.5), abs(q.y - 0.5)), 0.5) * smoothstep(9.0, 5.0, reach + 2.0 * max(0.0, abs(u) < 6.0 ? tip : 0.0)); seen *= smoothstep(0.35, 0.85, g.z) * smoothstep(3.6, 1.8, g.y); sky = sky * (1.0 - seen.a) + seen.rgb; bare -= seen.a; }   // unter dem Überhang und hoch in der Wand spiegelt sich das Boot nicht: Dort ist die Richtung nur umgeklappt

    vec3 `],
  ['pow(clamp(1.0 - dot(n, view), 0.0, 1.0), 5.0)', 'pow(clamp(1.0 - dot(n, view), 0.0, 1.0), 5.0 * exp(-2.69 * sqrt(rough))) / (1.0 + 22.7 * pow(rough, 0.75))'],
  ['float thick = mix(0.012, 0.15, cover * cover), net = max(line(t2 + (fine - 0.5) * 0.06, thick), 0.75 * line(t3 + (fine - 0.5) * 0.10, thick * 0.8)) * mix(0.45, 0.95, cover), foam = max(net, smoothstep(0.60, 0.40, 1.0 - mass + (1.0 - dense) * 0.42 - 0.08) * smoothstep(0.35, 0.6, cover)) * smoothstep(0.02, 0.16, cover);',
    'vec4 skin = froth(at * 0.9 + slope * 0.10, clamp(cover * (0.70 + 0.5 * t1), 0.0, 1.0), uSwell); vec4 lace_ = froth(vec2(s_, l_ * 0.8) * 0.75, clamp(veil_ * (0.16 + 0.50 * max(top * top, tip) + 1.1 * (lump_ - 0.5) + 0.5 * (t1 - 0.5)), 0.0, 1.0), uSwell); float foam = max(skin.x * mix(0.70, 1.0, skin.w), max(thread_ * (0.10 + 0.30 * max(top, tip)), lace_.x * mix(0.45, 0.95, lace_.w) * veil_)); skin = mix(skin, lace_, veil_ * step(skin.x, lace_.x));'],
  // Die Wand der großen Welle: Wasser wird in Bahnen hochgezogen, dick und dünn wechseln, Schaumfäden laufen mit hinauf
  ['    c += vec3(0.013, 0.078, 0.076) * thin *', `    // Gemessen wird an der Wand entlang (l_), nicht von oben: Sonst zieht sich jede Zeichnung in der Steile zu Vorhangfalten. Die Bahnen biegen sich, laufen zusammen und reißen ab
    float s_ = dot(vFrom, S), l_ = u * 0.6 - vPoint.y; s_ += 1.5 * (textureLod(tSand, vec2(s_ * 0.045, l_ * 0.050) + 0.3, 3.0).a - 0.5) + 0.35 * (textureLod(tSand, vec2(s_ * 0.16 + 0.6, l_ * 0.15), 3.0).a - 0.5); l_ += 1.0 * (texture2D(tSand, vec2(s_ * 0.075 + 0.1, l_ * 0.040)).a - 0.5);
    float rise_ = texture2D(tSand, vec2(s_ * 0.31 + small.x * 0.05, l_ * 0.11 + uSwell * 0.05)).a * 0.48 + texture2D(tSand, vec2(s_ * 1.13 + 0.3, l_ * 0.42 + uSwell * 0.09)).a * 0.32 + texture2D(tSand, vFrom * 0.83 + small.xy * 0.2).a * 0.20;
    float wall_ = smoothstep(0.30, 0.62, top) * smoothstep(0.0, 0.35, g.y), thread_ = wall_ * smoothstep(0.50, 0.74, texture2D(tSand, vec2(s_ * 0.62 + small.y * 0.10, l_ * 0.22 + uSwell * 0.07)).a * 0.55 + texture2D(tSand, vec2(s_ * 2.3, l_ * 0.85 + uSwell * 0.12)).a * 0.45);
    thin *= mix(1.0, (0.10 + 2.3 * smoothstep(0.34, 0.74, rise_)) * smoothstep(0.34, 0.92, top + (rise_ - 0.5) * 0.75), wall_);
    // Auch der fallende Vorhang ist keine Glasscheibe: dicke und dünne Bahnen, weiße Fäden, unten ausgefranst
    float veil_ = max(smoothstep(0.01, 0.40, tip), smoothstep(0.25, 1.3, g.y)), lump_ = texture2D(tSand, vec2(s_ * 0.085 + 0.4, l_ * 0.045 + uSwell * 0.02)).a * 0.6 + texture2D(tSand, vec2(s_ * 0.27, l_ * 0.12 + uSwell * 0.05)).a * 0.4, strand_ = texture2D(tSand, vec2(s_ * 0.93 + small.x * 0.12, l_ * 0.33 + uSwell * 0.08)).a * 0.5 + texture2D(tSand, vec2(s_ * 3.3 + small.y * 0.2, l_ * 1.15 + uSwell * 0.15)).a * 0.5;
    thin *= mix(1.0, (0.10 + 1.15 * smoothstep(0.36, 0.70, lump_)) * (0.35 + 1.05 * smoothstep(0.36, 0.66, strand_)) * smoothstep(0.02, 0.75, max(tip, top) + (lump_ - 0.45) * 1.1), veil_); c -= deep * (1.0 - min(fresnel, 0.82)) * veil_ * (1.0 - (0.42 + 0.75 * smoothstep(0.34, 0.68, lump_)) * (0.80 + 0.30 * smoothstep(0.34, 0.66, strand_)) * mix(0.30, 1.20, smoothstep(0.15, 1.0, max(top, tip) + 0.5 * (lump_ - 0.5)))); thread_ = max(thread_, veil_ * smoothstep(0.56, 0.74, strand_ + 0.55 * (lump_ - 0.5) + 0.08 * max(top, tip)) * 0.62 * smoothstep(0.44, 0.60, texture2D(tSand, vFrom * 0.61 + small.xy * 0.25).a + 0.10 * max(top, tip)));
    c += mix(vec3(0.007, 0.052, 0.056), vec3(0.026, 0.088, 0.080), smoothstep(0.6, 1.0, top)) * thin *`],
  ['float bulk = clamp(0.5 + 1.2 * (t2 - 0.5) + 1.3 * (t3 - 0.5) + 1.1 * (fine - 0.5), 0.0, 1.4)', 'n = normalize(n - vec3(skin.y, 0.0, skin.z) * 1.4); float bulk = 0.25 + 0.95 * skin.w'],
  ['vec3 froth = (vec3(0.060', 'vec3 white = (vec3(0.060'],
  ['lit = 0.35 + 0.65 * max(0.0, dot(n, normalize(vec3(sin(uGlowAt.x) * 0.6, 0.75, -cos(uGlowAt.x) * 0.6))))', 'veil = smoothstep(0.02, 0.35, tip), lit = mix(0.35 + 0.65 * max(0.0, dot(n, normalize(vec3(sin(uGlowAt.x) * 0.6, 0.75, -cos(uGlowAt.x) * 0.6)))), 0.62, veil)'],   // durch den fallenden Vorhang scheint es hindurch, da zählt die Richtung der Fläche nicht
  ['    froth += warm * 0.40 / (1.0 + reach * 0.20) * max(0.0, 0.35 + 0.65 * dot(n, normalize(to)))', '    white += warm * 0.40 / (1.0 + reach * 0.20) * mix(max(0.0, 0.35 + 0.65 * dot(n, normalize(to))), 0.42, veil)'],
  ['c = mix(c, froth, foam * 0.92', 'c = mix(c, white, foam * 0.96'],
]);

/** Tropfen in der Luft sind klein, schnell und verwischt, Dunst ist ein weicher Schleier */
export const fineSpray = (vertex) => swap(vertex, [
  ['varying vec3 vLook;', 'varying vec3 vLook; varying vec3 vWay;'],
  ['    gl_PointSize =', `    vec3 run = mat3(viewMatrix) * (aPush * exp(-slow * t) + vec3(${(0.35 * 2.4).toFixed(2)}, -${2.45.toFixed(2)} * t, ${(0.937 * 2.4).toFixed(2)})); float pace = length(run.xy); vWay = vec3(run.xy / max(pace, 0.01), mix(1.0 + min(pace * 0.9, 4.5), 1.0, mist)); vLook.y *= mix(1.0, 0.55, mist);
    gl_PointSize =`],
  ['aBorn.z * (1.0 + mist * t * 1.2)', 'aBorn.z * mix(0.42 * mix(1.0, vWay.z, 0.75), 1.5, mist) * (1.0 + mist * t * 1.2)'],
]);
export const fineDrift = (vertex) => swap(vertex, [['varying vec3 vLook;', 'varying vec3 vLook; varying vec3 vWay;'], ['vLook = vec3(1.0, 0.20', 'vWay = vec3(1.0, 0.0, 1.0); vLook = vec3(1.0, 0.085'], ['(0.35 + 0.55 * aSeed.y)', '(0.9 + 1.5 * aSeed.y)']]);
export const SPRAY = /* glsl */`
  varying vec3 vLook, vWay; uniform vec3 uBolt; uniform vec2 uGlowAt; uniform sampler2D tSand;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0; vec3 air = vec3(0.070, 0.095, 0.110) * (0.8 + 0.6 * uGlowAt.y) + vec3(0.60, 0.80, 1.15) * uBolt.x;
    if (vLook.x > 0.5) { float d = length(p), n = texture2D(tSand, p * 0.07 + vLook.z * 7.0).a * 0.55 + texture2D(tSand, p * 0.19 - vLook.z * 3.0).a * 0.30 + texture2D(tSand, p * 0.61 + vLook.z * 5.0).a * 0.15; if (d > 1.0) discard;
      float shade = fract(vLook.z * 37.0); gl_FragColor = vec4(air * mix(0.42, 1.55, shade * shade) * (0.45 + 1.35 * n - 0.25 * p.y), vLook.y * pow(1.0 - d, 0.8) * smoothstep(0.36, 0.70, n) * 1.5); return; }
    vec2 way = vec2(vWay.x, -vWay.y); p = vec2(dot(p, way), dot(p, vec2(-way.y, way.x)) * vWay.z); float d = length(p); if (d > 1.0) discard;
    gl_FragColor = vec4(air * (0.8 + 1.4 * smoothstep(0.5, 0.0, d)), vLook.y * 0.75 * smoothstep(1.0, 0.3, d));
  }`;
/** Regen: feiner, und die Tropfen direkt vor der Kamera verschwimmen ganz */
export const fineRain = (vertex) => swap(vertex, [['position.x * 0.0010 * (1.0 + 4.0 / max(-a.z, 1.0))', 'position.x * 0.00055 * (1.0 + 2.2 / max(-a.z, 1.0))'], ['smoothstep(1.2, 3.5, -a.z)', 'smoothstep(1.6, 5.5, -a.z) * 0.8']]);

export class Tempest {
  constructor(renderer, photos, pull) {
    this.ocean = new Ocean(renderer, TILES, pull); this.twin = new Twin(); this.renderer = renderer;
    this.shared = { ...photos, ...this.ocean.uniforms, tTwin: { value: this.twin.target.texture }, uTwin: this.twin.matrix };
  }
  before(time, scene, camera, level, hide, w, h) { this.ocean.update(time); this.twin.draw(this.renderer, scene, camera, level, hide, Math.max(2, Math.round(w / 2)), Math.max(2, Math.round(h / 2))); }
  done() { this.ocean.dispose(); this.twin.target.dispose(); }
}
