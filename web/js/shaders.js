// GLSL-Bausteine: Wasser, Licht, Oberflächen, Felder, Partikel. Nachbearbeitung siehe post.js.
import * as T from '../vendor/three.js';

export const SUN = new T.Vector3(-0.7, 2.4, -0.5).normalize();   // Richtung zur Sonne
export const uniforms = { uTime: { value: 0 }, uCaustics: { value: 1 }, tCaustic: { value: null },
  tSand: { value: null }, tRock: { value: null }, tSkin: { value: null }, tBump: { value: null }, tGround: { value: null }, uGround: { value: 1 }, uMean: { value: Array.from({ length: 16 }, () => new T.Vector3(1, 1, 1)) }, uSunDir: { value: SUN }, uGlow: { value: 1 }, uReef: { value: 1 }, uWake: { value: 1 }, uDim: { value: 1 }, uBed: { value: 1 },   // uBed: 1 am Meeresgrund, 0 über Wasser und in Räumen, dort liegt kein Sand auf den Dingen
  uEmber: { value: new T.Vector4(0, 0, 0, 0) },   // Schein der ausbrechenden Quelle: Ort und Stärke, siehe eruption.js
  uQuake: { value: new T.Vector4(0, 0, 0, 0) },   // Beben: Ort des Ausbruchs und Stärke, Ringe laufen durch den Sand
  uShade: { value: new T.Vector4(0, 0, 1, 0) }, uShadeSize: { value: new T.Vector3(1, 1, 0) },   // weicher Schatten des großen Wals: Ort, Richtung, halbe Länge und Breite, Stärke
  uSpot: { value: [0, 1].map(() => new T.Vector4(0, 0, 0, 0)) }, uSpotWay: { value: [0, 1].map(() => new T.Vector3(0, 0, 1)) },   // Suchscheinwerfer an der Meridian: Ort, Stärke und Richtung, siehe fixtures.js
  uTide: { value: [0, 1, 2, 3].map(() => new T.Vector4(0, 0, 0, 0)) }, uTidePart: { value: 1 }, uBloom: { value: 0 },   // Meeresleuchten: vier Lichtwellen (Ort, Halbmesser, Stärke), ihre Breite und wie viel leuchtet, siehe plankton.js
  uFine: { value: 1e3 },   // bis zu welcher Entfernung schwache Rechner feine Steinmuster und Lichtnetze zeichnen, darüber hinaus nur noch ihren Mittelwert
  uCone: { value: new T.Vector2(0.02, 0.01) },   // Schattenkarte der Sonne: Bildanteil und Tiefe je Meter, siehe SOFT
  uRich: { value: 0 },   // 1 auf der höchsten Stufe, für Shader ohne eigene Fassung (Lichtkegel)
  uGust: { value: new T.Vector4(0, 0, 0, 0) } };   // Stoß seiner Fluke, in den Maßen der Umgebung: Pflanzen weichen ihm aus

/** Auf der niedrigsten Stufe können die Shader Feines in der Ferne weglassen (uFine), siehe TRIM in governor.js. Alle anderen Stufen rechnen es ohne jede Abfrage */
export const frugal = { on: false };
/** Die Stufe über „Ultra“ (beyond): feine Struktur und Ablagerungen auf allem, trüberes Wasser. Alle anderen Stufen bekommen davon keine Zeile */
export const rich = { on: false };
/** Leuchtendes: Auf der höchsten Stufe ein heißer Kern hinter mattem Glas mit Spiegelung am Rand, sonst wie immer eine gleichmäßig helle Fläche */
export function bulbs(material) {
  const before = material.onBeforeCompile, key = material.customProgramCacheKey?.() ?? '';
  material.onBeforeCompile = (shader, renderer) => {
    before?.call(material, shader, renderer);
    if (!rich.on) return;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLampN, vLampV, vLampP;').replace('#include <project_vertex>', `#include <project_vertex>
      { vec3 n = normal;
      #ifdef USE_INSTANCING
        n = mat3(instanceMatrix) * n;
      #endif
      vLampN = normalMatrix * n; vLampV = -mvPosition.xyz; vLampP = position; }`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vLampN, vLampV, vLampP;
      float chalk(vec3 p) { vec3 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f); vec2 e = vec2(0.0, 1.0);
        #define CH(o) fract(sin(dot(i + o, vec3(127.1, 311.7, 74.7))) * 43758.5453)
        return mix(mix(mix(CH(e.xxx), CH(e.yxx), f.x), mix(CH(e.xyx), CH(e.yyx), f.x), f.y), mix(mix(CH(e.xxy), CH(e.yxy), f.x), mix(CH(e.xyy), CH(e.yyy), f.x), f.y), f.z); }`).replace('#include <opaque_fragment>', `{
      vec3 v = normalize(vLampV), n = normalize(vLampN); float f = abs(dot(v, n)), power = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)); vec3 tone = outgoingLight / max(power, 1e-4);
      // Mattes Glas: rundum fast gleich hell, zum Rand hin satter in der Farbe, innen schimmert der Glühfaden durch. Algen und Schlieren sitzen unregelmäßig darauf
      float grime = chalk(vLampP * 34.0) * 0.6 + chalk(vLampP * 90.0) * 0.4, core = smoothstep(0.86, 0.995, f);
      vec3 hot = mix(pow(tone, vec3(1.9)) * vec3(1.0, 0.88, 0.82), mix(tone, vec3(1.0, 0.97, 0.90), 0.22), smoothstep(0.10, 0.85, f)); hot = mix(hot, vec3(1.0, 0.95, 0.86), core * 0.55);
      vec3 lamp = hot * power * (0.34 + 0.46 * smoothstep(0.0, 0.75, f) + 1.15 * core * core) * (0.72 + 0.42 * grime) * mix(1.0, 0.45, smoothstep(0.62, 0.80, grime));
      float flat_ = 1.0 - smoothstep(0.6, 4.0, length(fwidth(n)) / max(length(fwidth(vLampP)), 1e-6));   // ebene Scheiben sind Fenster und Skalen: dahinter ein Raum mit Ecken, Schatten und einer Birne irgendwo tiefer drin, davor Kalk und Schlieren
      if (flat_ > 0.0) { vec3 q = vLampP - v * vec3(0.05, 0.05, 0.0); float room = chalk(q * 46.0 + 7.0), thing = chalk(q * 150.0 + 3.0), film = chalk(vLampP * vec3(60.0, 17.0, 60.0));
        lamp = mix(lamp, pow(tone, vec3(1.7)) * vec3(1.0, 0.92, 0.80) * power * (0.05 + 0.62 * smoothstep(0.38, 0.86, room) * (0.55 + 0.6 * thing)) * (0.55 + 0.55 * film) + vec3(0.012, 0.020, 0.018) * (0.5 + grime), flat_); }
      vec3 up = normalize((vec4(reflect(-v, n), 0.0) * viewMatrix).xyz); lamp += vec3(0.05, 0.16, 0.18) * pow(1.0 - f, 3.0) + vec3(0.5, 0.8, 0.8) * smoothstep(0.93, 0.98, dot(up, normalize(vec3(-0.7, 2.4, -0.5))));
      float asleep = 1.0 - smoothstep(0.10, 0.35, power); if (asleep > 0.0) {   // aus: mattes Glas, das nur das Meer einfängt, innen grau der Faden
        vec3 w = normalize((vec4(n, 0.0) * viewMatrix).xyz); lamp = mix(lamp, vec3(0.055, 0.105, 0.105) * (0.45 + 0.75 * smoothstep(-0.8, 0.9, w.y)) * (1.0 - 0.45 * smoothstep(0.75, 0.98, f)) + vec3(0.10, 0.24, 0.26) * pow(1.0 - f, 2.5) + vec3(0.45, 0.65, 0.62) * smoothstep(0.93, 0.985, dot(up, normalize(vec3(-0.7, 2.4, -0.5)))), asleep); }
      float line = smoothstep(0.10, 0.05, distance(tone, vec3(0.651, 0.892, 1.0))); if (line > 0.5 && chalk(vLampP * 230.0) * 0.6 + chalk(vLampP * 95.0) * 0.5 + chalk(vLampP * 14.0) * 0.35 < 0.62) discard;   // Kreide haftet nur auf den Körnern der Tafel
      lamp = mix(lamp, mix(tone, vec3(1.0), 0.5) * power * (0.09 + 0.08 * chalk(vLampP * 60.0)), line);   // die hellblauen Striche auf der Bautafel sind Kreide, kein Licht
      outgoingLight = lamp; }
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `${key}${rich.on ? 'glas' : ''}`;
  material.userData.glows = true; return material;
}

// Farbe des offenen Wassers je Blickrichtung. Himmel, Nebel und Spiegelungen benutzen dieselbe Funktion,
// deshalb lösen sich entfernte Dinge nahtlos im Wasser auf.
export const WATER = /* glsl */`
vec3 waterColor(vec3 dir) {
  float h = dir.y;
  vec3 c = mix(vec3(0.0010, 0.0085, 0.0165), vec3(0.0022, 0.0260, 0.0430), smoothstep(-0.45, 0.10, h));
  c = mix(c, vec3(0.0110, 0.1250, 0.1750), smoothstep(0.02, 0.85, h));
  float s = max(0.0, dot(dir, normalize(vec3(-0.7, 2.4, -0.5))));
  return c + vec3(0.012, 0.085, 0.105) * pow(s, 4.0) + vec3(0.25, 0.60, 0.58) * pow(s, 40.0);
}`;

// Nebel ersetzt: Wasser schluckt Rot zuerst und streut Licht passend zur Blickrichtung ein.
T.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogView;\n#endif';
T.ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvFogView = mvPosition.xyz;\n#endif';
T.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
uniform vec3 fogColor; uniform float fogDensity; varying vec3 vFogView;
${WATER}
#elif defined(RICH)
vec3 waterColor(vec3 dir) { return mix(vec3(0.012, 0.030, 0.036), mix(vec3(0.34, 0.27, 0.22), vec3(0.13, 0.15, 0.19), smoothstep(0.0, 0.7, dir.y)), smoothstep(-0.06, 0.05, dir.y)); }   // über Wasser spiegelt sich die Luft
#endif`;
T.ShaderChunk.fog_fragment = /* glsl */`#ifdef USE_FOG
#ifdef RICH
{
  // Echtes Meerwasser: Rot ist nach wenigen Metern weg, Schwebeteilchen streuen Licht davor und nehmen der Ferne jeden Kontrast
  float d = length(vFogView) * fogDensity;
  vec3 dir = normalize((vec4(vFogView, 0.0) * viewMatrix).xyz);
  vec3 through = exp(-d * vec3(2.10, 0.62, 0.55) - d * d * vec3(1.9, 1.35, 1.25));
  vec3 veil = waterColor(dir) * 1.15 + vec3(0.0020, 0.0170, 0.0210);
  gl_FragColor.rgb = gl_FragColor.rgb * through + veil * fogColor * (1.0 - through);
}
#else
{
  float d = length(vFogView) * fogDensity;
  vec3 dir = normalize((vec4(vFogView, 0.0) * viewMatrix).xyz);
  vec3 through = exp(-d * d * vec3(1.55, 0.95, 0.88) - d * vec3(0.30, 0.03, 0.02));
  gl_FragColor.rgb = gl_FragColor.rgb * through + waterColor(dir) * fogColor * (1.0 - through);   // fogColor: Färbung des Wassers, siehe surroundings.js
}
#endif
#endif`;

const SEA = /* glsl */`
uniform float uTime, uCaustics, uGlow, uReef, uDim, uTidePart, uBloom;
uniform vec4 uEmber, uShade, uQuake; uniform vec3 uShadeSize; uniform vec4 uTide[4], uSpot[2]; uniform vec3 uSpotWay[2];
uniform sampler2D tCaustic, tSand, tRock;
uniform vec3 uSunDir;
varying vec3 vWorld;
varying vec3 vWorldNormal;
// Zwei gegeneinander laufende Netze, das Minimum davon wirkt wie echtes gebrochenes Licht
#ifdef RICH
#define SPLIT 0.0011   // Wasser zerlegt Licht nur ganz schwach in Farben
#else
#define SPLIT 0.005
#endif
#ifdef FRUGAL
uniform float uFine;
float close(float far) { return uFine > 900.0 ? 1.0 : 1.0 - smoothstep(far * 0.55, far, distance(cameraPosition, vWorld)); }
vec3 caustic(vec3 w) {
  vec2 p = w.xz - uSunDir.xz / uSunDir.y * w.y, dx = dFdx(p), dy = dFdy(p); float k = close(uFine * 1.5), plain = textureLod(tCaustic, vec2(0.5), 9.0).r * 0.62;
  if (k <= 0.0) return vec3(plain);
  vec2 a = p * 0.21 + vec2(uTime * 0.012, 0.0); const mat2 turn = mat2(0.8, 0.6, -0.6, 0.8);
  vec2 b = turn * p * 0.155 - vec2(0.0, uTime * 0.010), x = vec2(textureGrad(tCaustic, a, dx * 0.21, dy * 0.21).r, textureGrad(tCaustic, b, turn * dx * 0.155, turn * dy * 0.155).r), y = x;
  if (uFine > 900.0) y = vec2(textureGrad(tCaustic, a + SPLIT, dx * 0.21, dy * 0.21).r, textureGrad(tCaustic, b + SPLIT, turn * dx * 0.155, turn * dy * 0.155).r);   // farbige Säume
  float r = min(x.x, x.y) + 0.30 * x.x * x.x, g = min(y.x, y.y) + 0.30 * y.x * y.x;
  float patches = 0.35 + 1.1 * smoothstep(0.3, 0.7, textureGrad(tSand, p * 0.031 + uTime * 0.0022, dx * 0.031, dy * 0.031).a);
  return mix(vec3(plain), vec3(r, g, g * 0.75 + r * 0.25) * patches, k);
}
vec2 rockRelief(vec3 p, inout vec3 n, float strength) {
  vec3 dx = dFdx(p), dy = dFdy(p); float k = close(uFine); vec2 plain = textureLod(tRock, vec2(0.5), 12.0).zw;
  if (k <= 0.0) return plain;
  vec3 w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z; vec3 d = vec3(0.0); vec2 sum = vec2(0.0); float all = 0.0;
  // Seiten, die kaum beitragen, werden gar nicht erst nachgesehen
  if (w.x > 0.06) { vec4 a = textureGrad(tRock, p.zy, dx.zy, dy.zy); d += w.x * vec3(0.0, a.y - 0.5, a.x - 0.5); sum += a.zw * w.x; all += w.x; }
  if (w.y > 0.06) { vec4 b = textureGrad(tRock, p.xz, dx.xz, dy.xz); d += w.y * vec3(b.x - 0.5, 0.0, b.y - 0.5); sum += b.zw * w.y; all += w.y; }
  if (w.z > 0.06) { vec4 c = textureGrad(tRock, p.xy, dx.xy, dy.xy); d += w.z * vec3(c.xy - 0.5, 0.0); sum += c.zw * w.z; all += w.z; }
  n = normalize(n - d * strength * k);
  return mix(plain, sum / all, k);
}
#else
vec3 caustic(vec3 w) {
  vec2 p = w.xz - uSunDir.xz / uSunDir.y * w.y;
  vec2 a = p * 0.21 + vec2(uTime * 0.012, 0.0), b = mat2(0.8, 0.6, -0.6, 0.8) * p * 0.155 - vec2(0.0, uTime * 0.010);
  vec2 x = vec2(texture2D(tCaustic, a).r, texture2D(tCaustic, b).r), y = vec2(texture2D(tCaustic, a + SPLIT).r, texture2D(tCaustic, b + SPLIT).r);
  float r = min(x.x, x.y) + 0.30 * x.x * x.x, g = min(y.x, y.y) + 0.30 * y.x * y.x;
  float patches = 0.35 + 1.1 * smoothstep(0.3, 0.7, texture2D(tSand, p * 0.031 + uTime * 0.0022).a);
  #ifdef RICH   // In die Ferne verwischt das Wasser das Lichtnetz, sonst sieht es dort wie aufgemalt aus
    vec3 net_ = vec3(r, g, g * 0.75 + r * 0.25) * patches; float far_ = smoothstep(5.0, 21.0, distance(cameraPosition, w)); return mix(net_, vec3(textureLod(tCaustic, vec2(0.5), 9.0).r * 0.62 * (0.55 + 0.45 * patches)) + net_ * 0.12, far_ * 0.92);
  #endif
  return vec3(r, g, g * 0.75 + r * 0.25) * patches;
}
/** Feine Steinstruktur von allen drei Seiten. Gibt Höhe und Farbton zurück, verbiegt die Normale. */
vec2 rockRelief(vec3 p, inout vec3 n, float strength) {
  vec3 w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z;
  vec4 a = texture2D(tRock, p.zy), b = texture2D(tRock, p.xz), c = texture2D(tRock, p.xy);
  vec3 d = w.x * vec3(0.0, a.y - 0.5, a.x - 0.5) + w.y * vec3(b.x - 0.5, 0.0, b.y - 0.5) + w.z * vec3(c.xy - 0.5, 0.0);
  n = normalize(n - d * strength);
  return a.zw * w.x + b.zw * w.y + c.zw * w.z;
}
#endif`;

// Nur auf der höchsten Stufe: fotografierte Oberflächen (siehe skins.js), die am Ding festsitzen, darüber Schlick, Kalkkrusten und Algenfilm
export const GROUND_SPAN = 88;   // so breit ist die Höhenkarte des Meeresgrunds in Metern
const LAYERS = ['SAND', 'RIPPLES', 'SHELLS', 'CRUST', 'REEF', 'LIME', 'ROCK', 'MOSS', 'PAINT', 'RUSTY', 'PEELED', 'RUST', 'HIDE', 'STONE'];
const RICH_HEAD = /* glsl */`
precision mediump sampler2DArray;
${LAYERS.map((name, i) => `#define ${name} ${i}.0`).join('\n')}
uniform mediump sampler2DArray tSkin, tBump; uniform sampler2D tGround; uniform float uGround, uBed; uniform vec3 uMean[16]; varying vec3 vStick, vRaw; varying mat3 vTurned; varying vec3 vWear;
struct Skin { vec3 color, slope; float high, rough, shade; };
vec3 lean(vec4 b) { return vec3(b.xy * 2.0 - 1.0, 0.0); }
/** Eine Schicht von allen drei Seiten. p: Ort auf dem Ding in Metern mal Kacheln je Meter, w: Anteile der Seiten */
Skin skin(float layer, vec3 p, vec3 w) {
  vec4 ca = texture(tSkin, vec3(p.zy, layer)), cb = texture(tSkin, vec3(p.xz + 0.37, layer)), cc = texture(tSkin, vec3(p.xy + 0.71, layer));
  vec4 ba = texture(tBump, vec3(p.zy, layer)), bb = texture(tBump, vec3(p.xz + 0.37, layer)), bc = texture(tBump, vec3(p.xy + 0.71, layer));
  // Wo zwei Seiten ineinander übergehen, gewinnt die höhere, dann verschwimmt nichts
  vec3 k = w * (0.25 + vec3(ca.a, cb.a, cc.a)); k = pow(k, vec3(3.0)); k /= k.x + k.y + k.z;
  vec2 a = ba.xy * 2.0 - 1.0, b = bb.xy * 2.0 - 1.0, c = bc.xy * 2.0 - 1.0; Skin s;
  s.color = ca.rgb * k.x + cb.rgb * k.y + cc.rgb * k.z; s.high = ca.a * k.x + cb.a * k.y + cc.a * k.z;
  s.slope = k.x * vec3(0.0, a.y, a.x) + k.y * vec3(b.x, 0.0, b.y) + k.z * vec3(c, 0.0);
  vec2 r = ba.zw * k.x + bb.zw * k.y + bc.zw * k.z; s.rough = r.x; s.shade = r.y; return s;
}
Skin blend(Skin a, Skin b, float t) {   // das Höhere liegt oben: Sand füllt die Fugen, Steine schauen heraus
  float k = clamp((t * 2.0 - 1.0 + b.high - a.high) * 3.0 + 0.5, 0.0, 1.0) * smoothstep(0.0, 0.08, t); k = mix(k, 1.0, smoothstep(0.92, 1.0, t)); Skin s;
  s.color = mix(a.color, b.color, k); s.slope = mix(a.slope, b.slope, k); s.high = mix(a.high, b.high, k); s.rough = mix(a.rough, b.rough, k); s.shade = mix(a.shade, b.shade, k); return s;
}
vec3 stuck, sides; float stain, blot;
/** Flecken im Raum statt auf einer Fläche: Nichts zieht sich an Hängen in die Länge. xy Gefälle, z fein, w grob */
vec4 speck(vec3 p, vec3 w) { return texture2D(tRock, p.zy) * w.x + texture2D(tRock, p.xz + 0.37) * w.y + texture2D(tRock, p.xy + 0.71) * w.z; }
/** Wie hoch etwas über dem Meeresgrund liegt. Weit draußen gibt es keine Karte, dort: hoch */
float above() { vec2 q = vWorld.xz / (uGround * ${GROUND_SPAN.toFixed(1)}) + 0.5; return uBed < 0.5 || any(greaterThan(abs(q - 0.5), vec2(0.495))) ? 9.0 : vWorld.y - texture2D(tGround, q).r * uGround; }
/** Zieht dem Ding eine Schicht über. own: 1 = Farbe des Fotos, 0 = eigene Farbe mit der Zeichnung des Fotos */
void dress(float layer, float scale, float own, float deep, inout vec4 color, inout vec3 n, inout float rough, out float high) {
  Skin s = skin(layer, stuck * scale, sides), t = skin(layer, stuck.yzx * scale * 3.7 + 0.3, sides.yzx); int i = int(layer);
  float near = 1.0 - smoothstep(4.0, 16.0, distance(cameraPosition, vWorld));
  vec3 drawn = min(s.color / uMean[i], vec3(2.0)), close = mix(vec3(1.0), vec3(min(dot(t.color / uMean[i], vec3(0.333)), 2.0)), 0.45 * near);
  color.rgb = mix(color.rgb * mix(vec3(1.0), vec3(dot(drawn, vec3(0.33))), 0.85), s.color, own) * close * mix(1.0, s.shade * s.shade, 0.8);
  n = normalize(n + vTurned * (s.slope + t.slope.zxy * 0.45 * near) * deep);
  rough = clamp(rough + (s.rough - 0.7) * 0.8, 0.05, 1.0); high = s.high;
}
void scales(float size, float much, inout vec4 color, inout vec3 n, inout float rough) {
  vec2 q = vec2(-vRaw.z, vRaw.y) / size; float near = smoothstep(0.55, 0.20, fwidth(q.x) + fwidth(q.y)) * smoothstep(0.25, 0.7, abs(sides.x)) * much, best = 9.0; vec2 tilt = vec2(0.0); float id = 0.0, row = floor(q.x);
  for (int i = 0; i < 2; i++) {   // die vordere Schuppe liegt über der hinteren
    float r = row - 1.0 + float(i), y = q.y + 0.5 * mod(r, 2.0), c = floor(y) + 0.5; vec2 d = vec2(q.x - r - 0.22, y - c); float far = length(d * vec2(0.86, 1.06)); if (far < 0.93 && best > 1.0) { best = far; tilt = d; id = fract(sin(r * 12.99 + c * 78.23) * 437.5); } }
  float edge = smoothstep(0.66, 0.93, best) * step(best, 1.0); vec3 own = vec3(0.0, tilt.y, -tilt.x) * 0.55; float wide_ = texture2D(tRock, vRaw.zy * 3.7 + 0.21).a, spot_ = texture2D(tRock, vRaw.zy * 15.0 + vRaw.x * 5.0).a, fine_ = texture2D(tRock, vRaw.yz * 47.0).a; near *= 0.30 + 0.70 * smoothstep(0.36, 0.62, wide_); vec3 look = normalize(cameraPosition - vWorld);
  // Jede Schuppe sitzt ein wenig anders, darum blitzt mal die eine, mal die andere. Auf Kopf und Kiemendeckel liegen Poren und feine Pigmentpunkte statt Schuppen
  float two_ = fract(id * 17.31), skin_ = (1.0 - near) * smoothstep(0.0035, 0.0006, fwidth(vRaw.z) + fwidth(vRaw.y)); vec4 vein_ = texture2D(tRock, vRaw.zy * vec2(31.0, 22.0) + 0.37), grit_ = texture2D(tRock, mat2(0.86, 0.51, -0.51, 0.86) * vRaw.zy * 97.0 + vRaw.x * 11.0 + (vein_.xy + vec2(spot_, wide_)) * 0.8);
  color.rgb *= 1.0 - skin_ * (0.26 * smoothstep(0.54, 0.72, grit_.a) + 0.12 * (vein_.a - 0.4)); color.rgb = mix(color.rgb, color.rgb * vec3(1.16, 0.94, 0.86), skin_ * 0.7 * smoothstep(0.45, 0.65, vein_.b));
  color.rgb *= 1.0 - near * (0.17 * smoothstep(0.50, 0.05, best) * (0.6 + 0.5 * two_) - 0.12 * smoothstep(0.55, 0.72, best) * (1.0 - edge));
  n = normalize(n + vTurned * (own * near * 0.50 + vec3(0.0, id - 0.5, two_ - 0.5) * 0.11 * near * step(best, 1.0) + vec3(0.0, grit_.b - 0.5, grit_.a - 0.5) * 0.34 * skin_ + vec3(0.0, spot_ - 0.5, fine_ - 0.5) * 0.16)); float glance = pow(clamp(1.0 - abs(dot(n, look)), 0.0, 1.0), 1.5); vec3 shimmer = 0.5 + 0.5 * cos(6.283 * (glance * 1.3 + id * 0.12 + vec3(0.0, 0.33, 0.67)));
  color.rgb *= mix(1.0, 0.92 + 0.16 * id, near) * (1.0 - 0.20 * edge * near) * (0.66 + 0.34 * wide_ + 0.26 * spot_ + 0.18 * fine_); color.rgb = mix(color.rgb, vec3(dot(color.rgb, vec3(0.3, 0.55, 0.15))) * vec3(0.92, 1.0, 1.02), 0.10 + 0.30 * smoothstep(0.50, 0.70, spot_) * much); float flash_ = pow(clamp(dot(n, normalize(look + vec3(0.0, 0.9, 0.0))), 0.0, 1.0), 9.0) * (0.35 + 0.9 * id * near); color.rgb += (shimmer * 0.10 * smoothstep(0.01, 0.10, dot(color.rgb, vec3(0.33))) + vec3(0.42, 0.47, 0.47) * flash_) * (0.12 + dot(color.rgb, vec3(0.33))) * much; rough = mix(0.40, 0.27 + 0.24 * id, near) + 0.12 * (spot_ - 0.5);
}
/** Gerät, das seit Jahren im Salzwasser arbeitet. age: 0 = fast neu bis 1 = alt */
void gear(float scale, float age, inout vec4 color, inout vec3 n, inout float rough, inout float metal, out float high) {
  vec3 p = stuck * scale; Skin a = skin(PAINT, p, sides), b = skin(PEELED, p.zxy * 0.83 + 0.41, sides.zxy), c = skin(RUST, p.yzx * 1.6 + 0.23, sides.yzx);
  vec4 g = texture2D(tRock, p.xz * 0.9 + p.y * vec2(0.61, 0.43)), h = texture2D(tRock, p.zy * 3.3 + p.x * vec2(0.71, 1.13)); high = a.high; g.b = texture2D(tSand, p.zx * 0.71 + p.y * vec2(0.37, 0.53)).a; h.b = texture2D(tSand, p.yz * 3.9 + p.x * vec2(0.83, 0.47)).a;   // g grob, h fein: a und b schwanken beide gleichmäßig um 0,5
  float painted = 1.0 - smoothstep(0.45, 0.62, metal), upright = 1.0 - abs(vWorldNormal.y), near = 1.0 - smoothstep(3.0, 12.0, distance(cameraPosition, vWorld));
  vec3 mark = clamp(a.color / uMean[8], vec3(0.45), vec3(1.7)); float grey = dot(color.rgb, vec3(0.30, 0.55, 0.15));
  color.rgb = mix(color.rgb, vec3(grey) * vec3(1.02, 1.0, 0.96), (0.10 + 0.28 * g.a) * age) * mix(vec3(1.0), vec3(dot(mark, vec3(0.333))), 0.55) * (0.80 + 0.36 * g.b);
  rough = clamp(rough + 0.10 + 0.34 * (g.a - 0.4) + 0.25 * (a.rough - 0.6), 0.16, 0.95);
  // Lack platzt zuerst an den Kanten ab: außen der Rand, dann Grundierung, dann Metall, das anläuft
  float rubber = 1.0 - smoothstep(0.035, 0.070, max(color.r, max(color.g, color.b)));   // Schwarzes ist Gummi oder brüniert: Da platzt nichts ab, es wird nur grau und stumpf
  float worn = 0.42 * h.b + 0.33 * g.b + 0.25 * texture2D(tRock, p.xy * 7.1 + p.z * 3.7).a + 0.17 * vWear.y + 0.02 * age - 0.12 * rubber, chip = smoothstep(0.640, 0.650, worn), bare = smoothstep(0.660, 0.675, worn), rim = chip * (1.0 - smoothstep(0.650, 0.665, worn));
  vec3 primer = vec3(0.20, 0.075, 0.035) * (0.7 + 0.6 * h.b), under = mix(vec3(0.200, 0.205, 0.198) * (0.6 + 0.6 * h.a), c.color * 0.75, smoothstep(0.35, 0.60, g.a * 0.7 + 0.3 * h.b) * age);
  color.rgb += rubber * (0.012 + 0.030 * g.a * age) * vec3(1.0, 1.0, 0.92); rough = mix(rough, 0.78, rubber * 0.7); metal *= 1.0 - 0.85 * rubber;
  color.rgb = mix(color.rgb, mix(primer, under, bare), chip * painted); rough = mix(rough, mix(0.82, 0.55, bare), chip * painted); metal = mix(metal, 0.7 * bare, chip * painted);
  n = normalize(n + vTurned * (a.slope * 0.40 + b.slope * 0.28 * age + (h.x - 0.5) * vec3(0.0, 0.10, 0.10) * near + c.slope * 0.6 * bare * painted) - n * rim * painted * 0.05);
  // Blankes Metall läuft fleckig an und rostet in den Ecken
  float bloom = smoothstep(0.50, 0.72, g.a * 0.55 + c.high * 0.35 + vWear.x * 0.5) * age * (1.0 - painted);
  color.rgb = mix(color.rgb, c.color * 0.8, bloom * 0.7); metal *= 1.0 - 0.8 * bloom; rough = mix(rough, 0.88, bloom);
  // Fahnen: Was aus Fugen und Kratzern läuft, zieht nach unten
  float run = texture2D(tRock, vec2((stuck.x + stuck.z) * scale * 1.35 + 0.2 * h.a, stuck.y * scale * 0.11)).a * 0.6 + 0.4 * texture2D(tRock, vec2((stuck.x - stuck.z) * scale * 2.9, stuck.y * scale * 0.21 + 0.4)).a;
  run = smoothstep(0.52, 0.70, run) * smoothstep(0.72, 0.95, upright) * age; color.rgb = mix(color.rgb, color.rgb * vec3(0.42, 0.33, 0.22), run * 0.65); rough = mix(rough, 0.86, run * 0.6);
  // Kalkpunkte und dünner Bewuchs
  float dot_ = smoothstep(0.655, 0.685, h.b) * smoothstep(0.50, 0.60, g.b) * age; color.rgb = mix(color.rgb, vec3(0.46, 0.43, 0.36), dot_ * 0.8); rough = mix(rough, 0.95, dot_); metal *= 1.0 - dot_;
  // Ganz nah: Orangenhaut im Lack, feine Kratzer, Rostnarben mit einer kleinen Fahne darunter, ein Hauch von Algen
  float close_ = 1.0 - smoothstep(0.7, 2.6, distance(cameraPosition, vWorld)); vec3 dx_ = dFdx(stuck), dy_ = dFdy(stuck);
  if (close_ > 0.0) {
    int side_ = sides.x > max(sides.y, sides.z) ? 0 : sides.y > sides.z ? 1 : 2; vec2 f = side_ == 0 ? stuck.zy : side_ == 1 ? stuck.xz : stuck.xy, u = side_ == 0 ? dx_.zy : side_ == 1 ? dx_.xz : dx_.xy, v = side_ == 0 ? dy_.zy : side_ == 1 ? dy_.xz : dy_.xy;
    vec4 m1 = textureGrad(tRock, f * 8.3 + 0.19, u * 8.3, v * 8.3), m2 = textureGrad(tRock, f * 27.0, u * 27.0, v * 27.0); float line = 0.0;
    for (int k = 0; k < 3; k++) { float a_ = 0.5 + float(k) * 1.1; mat2 r_ = mat2(cos(a_), -sin(a_), sin(a_), cos(a_)); vec2 q_ = vec2(41.0, 0.9), o_ = r_ * f + (m1.ab - 0.5) * vec2(0.004, 0.0), ou = r_ * u, ov = r_ * v; line = max(line, smoothstep(0.70, 0.78, textureGrad(tRock, o_ * q_ + float(k) * 0.37, ou * q_, ov * q_).a) * smoothstep(0.50, 0.64, textureGrad(tRock, o_ * 1.7 + float(k) * 0.23, ou * 1.7, ov * 1.7).a)); }
    vec2 d_ = vec2(23.0, 1.7); float pit = smoothstep(0.652, 0.700, m2.a * 0.42 + m1.a * 0.40 + 0.18 * h.b + 0.05 * age), halo = smoothstep(0.575, 0.690, m2.a * 0.18 + m1.a * 0.62 + 0.20 * h.b + 0.05 * age), tear = smoothstep(0.60, 0.76, textureGrad(tRock, f * d_, u * d_, v * d_).a) * smoothstep(0.46, 0.66, m1.b) * upright, skin_ = close_ * painted;
    color.rgb *= 1.0 + (0.26 * (m2.b - 0.5) + 0.20 * (m1.b - 0.5)) * close_; color.rgb = mix(color.rgb, color.rgb * 1.30 + 0.022, line * 0.55 * close_); color.rgb = mix(color.rgb, color.rgb * vec3(0.72, 0.52, 0.34), halo * 0.55 * skin_ * (1.0 - rubber)); color.rgb = mix(color.rgb, vec3(0.115, 0.040, 0.016) * (0.5 + m2.b), pit * 0.85 * skin_ * (1.0 - rubber)); color.rgb = mix(color.rgb, color.rgb * vec3(0.66, 0.52, 0.36), tear * 0.42 * close_ * age);
    color.rgb = mix(color.rgb, color.rgb * vec3(0.66, 0.78, 0.50), smoothstep(0.50, 0.72, m1.x * 0.5 + g.a * 0.5) * 0.45 * close_ * age); n = normalize(n + vTurned * ((m2.xyz - 0.5) * 0.17 + (m1.xyz - 0.5) * 0.10) * close_ - n * pit * skin_ * 0.06); rough = clamp(rough + (0.22 * (m2.a - 0.5) + 0.20 * pit * painted - 0.10 * line) * close_, 0.14, 0.97); metal *= 1.0 - 0.9 * pit * skin_;
  }
}`;
/** Sauberes auf altem Gerät: Glas und Schiefer liegen über Rost und Schlick */
const CLEAN = /* glsl */`
  #ifdef USE_COLOR
  { float dome = smoothstep(0.016, 0.008, distance(vColor.rgb, vec3(0.0060, 0.0423, 0.0685)));   // die Glaskuppeln der Drohnen: dunkles, sauberes Glas statt Blech
    if (dome > 0.0) { vec3 v = normalize(cameraPosition - vWorld), n = normalize(mix(vWorldNormal, nw, 0.05)); float f = 0.04 + 0.96 * pow(1.0 - max(0.0, dot(v, n)), 5.0); vec3 into = refract(-v, n, 0.75), up = reflect(-v, n); float smear = texture2D(tRock, vStick.xy * 3.0 + vStick.z).a, rim_ = smoothstep(0.55, 0.0, max(0.0, dot(v, n)));
      vec3 c = waterColor(normalize(into * vec3(1.0, 0.6, 1.0))) * vec3(0.22, 0.30, 0.32) * (0.35 + 0.65 * rim_) + waterColor(up) * 1.8 * f + vec3(0.35, 0.60, 0.60) * smoothstep(0.990, 0.998, dot(up, normalize(vec3(-0.7, 2.4, -0.5)))) + vec3(0.012, 0.016, 0.014) * smoothstep(0.50, 0.75, smear);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.004), dome); totalEmissiveRadiance = mix(totalEmissiveRadiance, c * uDim, dome); roughnessFactor = mix(roughnessFactor, 0.08 + 0.35 * smoothstep(0.55, 0.8, smear), dome); metalnessFactor *= 1.0 - dome; nw = normalize(mix(nw, n, dome)); } }
  { float slate = smoothstep(0.030, 0.015, distance(vColor.rgb, vec3(0.0080, 0.0595, 0.1946)));   // die Zeichentafel: glatter Schiefer, tausendmal abgewischt
    if (slate > 0.0) { vec2 q = vStick.xy; float wipe = texture2D(tRock, q * vec2(0.35, 1.6) + 0.13 * sin(q.x * 3.0)).a, dust_ = texture2D(tRock, q * vec2(1.1, 2.7) + 0.4).a, pore = texture2D(tRock, q * 9.0).a, border = smoothstep(0.55, 0.78, max(abs(q.x) * 1.0, abs(q.y - 0.95) * 1.45) + 0.18 * (dust_ - 0.5));
      vec3 c = vec3(0.016, 0.044, 0.075) * (0.75 + 0.5 * pore) + vec3(0.075, 0.085, 0.090) * smoothstep(0.42, 0.72, wipe * 0.6 + dust_ * 0.4); c = mix(c, vec3(0.055, 0.060, 0.028) * (0.6 + 0.8 * pore), border * 0.55);
      diffuseColor.rgb = mix(diffuseColor.rgb, c, slate); nw = normalize(mix(nw, vWorldNormal + (pore - 0.5) * 0.10, slate)); roughnessFactor = mix(roughnessFactor, 0.88, slate); metalnessFactor *= 1.0 - slate; } }
  #endif
`;
const RICH_LOOK = (silt, skin) => /* glsl */`{
  vec3 own = normalize(nw * vTurned); sides = pow(abs(own), vec3(4.0)); sides /= sides.x + sides.y + sides.z; stuck = vStick; float high = 0.5;
  vec4 wide = texture2D(tRock, vStick.xz * 0.23 + vStick.y * 0.17), fine = texture2D(tRock, vStick.zy * 0.71 + vStick.x * 0.53); stain = wide.a; blot = fine.a;
  ${skin}
  float silt = ${silt}, nook = vWear.x * vWear.x, edge = smoothstep(0.25, 0.75, vWear.y * (0.55 + 0.9 * blot) + (high - 0.5) * 0.5) * smoothstep(0.02, 0.15, vWear.y);   // siehe polish.py: Ecken und abgewetzte Kanten
  if (edge > 0.0 && metalnessFactor > 0.05) { vec3 bare = mix(vec3(0.33, 0.34, 0.34), vec3(0.20, 0.085, 0.035), smoothstep(0.42, 0.62, stain)); diffuseColor.rgb = mix(diffuseColor.rgb, bare, edge * 0.75); roughnessFactor = mix(roughnessFactor, 0.45 + 0.4 * stain, edge * 0.7); }
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.30, 0.27, 0.22), clamp(nook * (0.7 + 0.9 * (stain - 0.4)), 0.0, 1.0)); roughnessFactor = mix(roughnessFactor, 0.95, nook * 0.7);   // Schmutz sammelt sich in den Ecken
  if (silt > 0.0) {
    // Krusten und Algenfilm wachsen, wo Licht hinkommt. Schlick bleibt auf allem liegen, was nach oben zeigt, und in jeder Vertiefung
    float up = nw.y, lit = smoothstep(-0.35, 0.55, vWorldNormal.y), grown = smoothstep(0.56, 0.70, wide.b * 0.6 + fine.b * 0.5 + (high - 0.5) * 0.4) * lit * silt;
    Skin c = skin(CRUST, vStick * 1.3, sides);
    vec3 tone = mix(vec3(0.62, 0.22, 0.30), vec3(0.75, 0.62, 0.40), smoothstep(0.40, 0.60, blot));
    float k = grown * smoothstep(0.30, 0.55, c.high + grown * 0.35 - 0.1);
    diffuseColor.rgb = mix(diffuseColor.rgb, c.color * tone, k * 0.85); nw = normalize(nw + vTurned * c.slope * k * 0.8);
    float film = smoothstep(0.42, 0.66, stain + (0.5 - high) * 0.5) * lit * silt;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.040, 0.052, 0.022) * (0.4 + 1.2 * high), film * 0.45);
    Skin d = skin(SAND, vStick * 1.1, sides);
    float dust = smoothstep(0.55, 0.95, vWorldNormal.y * 0.75 + nw.y * 0.25 + (0.5 - high) * 0.8 + (blot - 0.5) * 0.35) * silt;
    diffuseColor.rgb = mix(diffuseColor.rgb, d.color * 0.85, dust * 0.85); nw = normalize(mix(nw, vWorldNormal + vTurned * d.slope, dust * 0.6));
    float rough = max(max(k * 0.8, film * 0.4), dust * 0.85); roughnessFactor = mix(roughnessFactor, 0.96, rough); metalnessFactor *= 1.0 - rough;
  }
  if (${silt === '0.0' ? 'false' : 'true'}) {
    // Was im Grund steckt, hat die Strömung angeweht: unten liegt Sand in Zungen an, darüber bleibt es feucht dunkel
    float over = above();
    if (over < 0.30) { vec3 way_ = pow(abs(vWorldNormal), vec3(4.0)); way_ /= way_.x + way_.y + way_.z; float ragged = speck(vWorld * 1.7, way_).a * 0.6 + speck(vWorld * 6.3, way_).a * 0.4, tall_ = mix(0.16, 1.0, smoothstep(0.35, 3.0, distance(cameraPosition, vWorld))), pile = smoothstep(0.006, -0.008, over / tall_ - ${silt === '0.001' ? '0.150' : Number(silt) < 0.1 ? '0.034' : '0.080'} * (ragged - 0.36));
      // derselbe Sand wie im Boden und an derselben Stelle: Man sieht keinen Übergang
      vec2 on_ = vWorld.xz; float y_ = vWorld.y - over; Skin g = skin(SAND, vWorld * 0.50, way_), h = skin(SHELLS, vWorld * 0.62, way_); g.color *= vec3(1.10, 1.16, 1.32); h.color *= vec3(0.95, 0.98, 1.06);
      g = blend(g, h, smoothstep(0.46, 0.64, texture2D(tRock, vec2(vWorld.z, y_) * 0.71 + vWorld.x * 0.53).a * 0.55 + texture2D(tRock, on_ * 0.23 + y_ * 0.17).b * 0.5)); g.color *= mix(1.0, g.shade, 0.8) * mix(0.72, 1.0, smoothstep(-0.02, 0.03, 0.06 * (ragged - 0.36) - over)); diffuseColor.rgb *= mix(0.62, 1.0, smoothstep(0.0, 0.26, over)); diffuseColor.rgb = mix(diffuseColor.rgb, g.color, pile); nw = normalize(mix(nw, vec3(0.0, 1.0, 0.0) + g.slope * 0.95 + vec3(vWorldNormal.x, 0.0, vWorldNormal.z) * 0.35, pile * 0.95)); roughnessFactor = mix(roughnessFactor, 0.97, pile); metalnessFactor *= 1.0 - pile; }
  }
  ${skin.includes('gear(') ? CLEAN : ''}
}`;
// Was kein eigenes Kleid hat, bekommt das von altem Lack: feine Dellen, Kratzer und Schmutz
/** Tierhaut: feine Poren und Falten, weiches Licht, das unter der Haut weiterläuft. scale: Kacheln je Meter */
export const FLESH = (scale, deep = 0.5) => `dress(HIDE, ${scale.toFixed(2)}, 0.0, ${deep.toFixed(2)}, diffuseColor, nw, roughnessFactor, high); diffuseColor.rgb *= 0.86 + 0.30 * blot; metalnessFactor *= 0.3; totalEmissiveRadiance += diffuseColor.rgb * vec3(0.10, 0.055, 0.045) * (0.6 + 0.4 * nw.y) * uDim;`;
/** Haut großer Meerestiere: samtig, voller feiner Kratzer, Narben von Artgenossen und abgeschilferter Stellen. size: Kacheln je Maß des Tiers, scars: wie zerkratzt */
export const MARINE = (size, scars = 1) => `{ vec3 q_ = stuck * ${size.toFixed(2)}; vec3 w_ = abs(own); vec2 f_ = w_.x > max(w_.y, w_.z) ? q_.zy : w_.y > w_.z ? q_.xz : q_.xy; float near_ = smoothstep(1.5, 0.35, length(fwidth(f_)) * 22.0);
    vec4 wide_ = texture2D(tRock, f_ * 0.61 + 0.17), pore_ = texture2D(tRock, f_ * 7.3), peel_ = texture2D(tRock, f_ * vec2(1.9, 3.1) + wide_.ab * 0.25); float line_ = 0.0;
    for (int k = 0; k < 4; k++) { float a_ = float(k) * 0.93 + 0.35; vec2 r_ = mat2(cos(a_), -sin(a_), sin(a_), cos(a_)) * f_ + (wide_.ab - 0.5) * vec2(0.030, 0.10); float s_ = texture2D(tRock, vec2(r_.x * 9.0 + float(k) * 0.37, r_.y * 0.21)).a; line_ = max(line_, 0.75 * smoothstep(0.695, 0.760, s_) * smoothstep(0.50, 0.66, texture2D(tRock, r_ * 0.83 + float(k) * 0.29).a)); }
    float shed_ = smoothstep(0.52, 0.74, peel_.a + 0.10 * (pore_.a - 0.5)) * smoothstep(0.46, 0.70, wide_.a), l_ = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
    diffuseColor.rgb *= (0.80 + 0.40 * wide_.b) * (1.0 - 0.16 * near_ * (pore_.b - 0.3)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.215, 0.215) + l_ * 0.6, line_ * ${(0.5 * scars).toFixed(2)}); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.35 + 0.006, shed_ * 0.45);
    nw = normalize(nw + vTurned * ((pore_.xyz - 0.5) * 0.22 * near_ + (peel_.xyz - 0.5) * 0.10 - vec3(line_ * 0.10))); roughnessFactor = clamp(roughnessFactor + 0.10 * (pore_.a - 0.5) + 0.14 * shed_ - 0.10 * smoothstep(0.55, 0.40, wide_.a), 0.30, 0.95); totalEmissiveRadiance *= 0.55; high = pore_.a; }`;
/** Fischhaut: Wo die Form es sagt (vWear.z), liegen Schuppen wie Dachziegel übereinander und schillern je nach Blickwinkel */
export const SCALY = (size) => `if (vWear.z > 0.01) scales(${size.toFixed(4)}, vWear.z, diffuseColor, nw, roughnessFactor); else { roughnessFactor = 0.42; } metalnessFactor *= 0.35; high = 0.5; if (vWear.z > 0.0105 && vWear.z < 0.0132) { roughnessFactor = 0.06; vec3 look_ = normalize(vWorld - cameraPosition), back_ = reflect(look_, nw); totalEmissiveRadiance += waterColor(back_) * (0.05 + 0.5 * pow(1.0 - clamp(-dot(look_, nw), 0.0, 1.0), 4.0)) * uDim; float lid_ = dot(nw, normalize(vec3(0.12, 0.62, 0.05) - look_)); diffuseColor.rgb *= 0.62 + 0.38 * smoothstep(0.55, -0.25, vWorldNormal.y); totalEmissiveRadiance += vec3(0.80, 0.95, 0.96) * (smoothstep(0.9895, 0.9955, lid_) + 0.10 * smoothstep(0.90, 1.0, lid_)) * uDim; }   // das Auge: nass und klar, oben spiegelt sich das Licht
  else if (vWear.z > 0.02) { vec3 look_ = normalize(vWorld - cameraPosition); float rim_ = pow(1.0 - clamp(-dot(look_, nw), 0.0, 1.0), 3.0); totalEmissiveRadiance += waterColor(reflect(look_, nw)) * (0.035 + 0.42 * rim_) * uDim; }   // die Schleimhaut darüber spiegelt das Wasser
  totalEmissiveRadiance += diffuseColor.rgb * vec3(0.16, 0.17, 0.15) * smoothstep(0.2, -0.9, vWorldNormal.y) * uDim; if (vWear.z < 0.01) { float ray_ = clamp(vWear.z * 128.0, 0.0, 1.0); vec3 past_ = normalize(vWorld - cameraPosition); diffuseColor.rgb *= mix(vec3(0.34, 0.37, 0.38), vec3(0.62, 0.64, 0.62), ray_); roughnessFactor = mix(0.34, 0.55, ray_); totalEmissiveRadiance += (diffuseColor.rgb * mix(vec3(0.30, 0.32, 0.30), vec3(0.08), ray_) * smoothstep(-0.8, 0.6, -vWorldNormal.y * sign(dot(vWorldNormal, -past_))) + mix(waterColor(past_), vec3(0.16, 0.19, 0.17), smoothstep(0.02, -0.35, past_.y)) * mix(0.34, 0.07, ray_)) * uDim; }`;
/** Panzer einer Krabbe: dicht an dicht Körnchen in zwei Größen, abgewetzte Kuppen, Schlick dazwischen, feucht statt lackiert. Braucht GRAINS im Kopf */
export const GRAINS = /* glsl */`float grains(vec3 x, out vec3 push) { vec3 i = floor(x - 0.5); float best = 9.0; push = vec3(0.0); for (int k = 0; k < 8; k++) { vec3 c = i + vec3(k & 1, (k >> 1) & 1, k >> 2), h = fract(sin(vec3(dot(c, vec3(127.1, 311.7, 74.7)), dot(c, vec3(269.5, 183.3, 246.1)), dot(c, vec3(113.5, 271.9, 124.6)))) * 43758.5453), d = x - c - 0.22 - 0.56 * h; float l = dot(d, d) * (0.75 + 0.9 * h.x); if (l < best) { best = l; push = d; } } return sqrt(best); }`;
export const CHITIN = (size) => `{ vec3 q = stuck, one_, two_; float near_ = smoothstep(2.6, 0.5, distance(cameraPosition, vWorld)), soil_ = speck(q * 2.7, sides).a, fine_ = speck(q * 11.0, sides).a, wide_ = speck(q * 1.1 + 0.4, sides).b;
    float a_ = grains(q * ${size.toFixed(1)}, one_), b_ = grains(q * ${(size * 2.7).toFixed(1)}, two_), big_ = smoothstep(0.47, 0.27, a_), low_ = smoothstep(0.45, 0.25, b_) * (1.0 - big_), eye_ = 1.0 - smoothstep(0.018, 0.035, max(diffuseColor.r, diffuseColor.g)); near_ *= 1.0 - eye_;
    nw = normalize(nw + vTurned * (one_ * big_ * 1.5 + two_ * low_ * 0.9) * near_ + vTurned * (vec3(fine_, soil_, wide_) - 0.5) * 0.22 * near_);
    float l_ = dot(diffuseColor.rgb, vec3(0.30, 0.55, 0.15)); diffuseColor.rgb = mix(vec3(l_), diffuseColor.rgb, 0.80) * mix(1.0, mix(0.62, 1.22, big_) + 0.22 * low_, near_) * (0.72 + 0.56 * wide_);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.44, 0.27) * (0.35 + l_ * 1.6), smoothstep(0.30, 0.08, a_) * smoothstep(0.42, 0.62, fine_) * 0.55 * near_);   // abgewetzte Kuppen
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.105, 0.100, 0.066), smoothstep(0.44, 0.70, soil_ * 0.7 + 0.3 * fine_) * (1.0 - 0.75 * big_) * (0.30 + 0.45 * clamp(vWorldNormal.y, 0.0, 1.0)) * (1.0 - eye_));
    roughnessFactor = mix(0.60 + 0.24 * soil_ - 0.10 * big_, 0.10, eye_); metalnessFactor = 0.0; high = 0.5 * big_; }`;
/** Neopren: feines Gestrick, Falten quer zu Armen und Beinen, dunkle Wasserflecken, abgeriebene Stellen. In Metern des Tauchers */
export const NEOPRENE = `{ float dark_ = 1.0 - smoothstep(0.02, 0.06, dot(diffuseColor.rgb, vec3(0.33))); vec3 q = stuck; vec3 fold_ = q * vec3(1.6, 4.2, 1.6); float ringed = speck(fold_, sides).a, deep_ = speck(fold_ + vec3(0.0, 0.035, 0.0), sides).a, soil_ = speck(q * 5.3 + 0.3, sides).a, near_ = smoothstep(3.0, 0.8, distance(cameraPosition, vWorld));
  nw = normalize(nw + vTurned * vec3(0.0, (ringed - deep_) * 1.5, 0.0)); vec2 knit = vec2(dot(q, vec3(1.0, 0.0, 1.0)), q.y) * 2100.0, loop = sin(knit) * smoothstep(0.6, 0.15, max(fwidth(knit.x), fwidth(knit.y)));   // sonst flimmert das Gestrick als Streifen
  nw = normalize(nw + vTurned * vec3(loop.x, loop.y, loop.x) * 0.10 * near_); diffuseColor.rgb *= (0.93 + 0.12 * ringed) * (0.90 + 0.10 * loop.x * loop.y); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.62, 0.60, 0.62), smoothstep(0.52, 0.70, ringed * 0.4 + soil_ * 0.6) * 0.30 * (1.0 - dark_)); diffuseColor.rgb *= 0.90 + 0.20 * soil_;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.30, 0.59, 0.11))) * vec3(1.12, 1.0, 0.90), 0.20 * (1.0 - dark_)); diffuseColor.rgb += dark_ * 0.012; roughnessFactor = 0.78 - 0.18 * dark_; float graze = pow(1.0 - abs(dot(nw, normalize(cameraPosition - vWorld))), 3.0); diffuseColor.rgb += (diffuseColor.rgb + 0.02) * graze * 0.5; high = ringed; }`;
/** Der ganze Anzug, siehe richpack/diver.py: vWear.z sagt, woraus etwas ist */
/** Aus nächster Nähe (die Ärmel in Ich-Sicht): feineres Gestrick, dafür Flusen, Salzränder und ein samtiger Schimmer */
export const OWNSUIT = () => SUITED.replaceAll('2100.0', '7400.0').replaceAll('* 0.10 * near_', '* 0.035 * near_').replaceAll('900.0', '3000.0').replace('loop.x * loop.y); diffuse', 'loop.x * loop.y) * (0.86 + 0.28 * texture2D(tRock, q.xy * 21.0 + q.z * 17.0).a); diffuse') + ` if (vWear.z < 0.22) { vec3 q = stuck; float lint_ = smoothstep(0.70, 0.86, texture2D(tRock, q.xy * 13.0 + q.zz * 9.0).a), salt_ = smoothstep(0.60, 0.80, texture2D(tRock, q.zy * 2.3 + q.x * 3.1).a);
    vec3 c_ = q * vec3(7.0, 17.0, 7.0) + 0.21, s_ = vec3(0.0, 0.006, 0.0) * 17.0; float bend_ = speck(q * 4.0 + 0.6, sides).a, one_ = 1.0 - abs(2.0 * speck(c_ + bend_ * 0.5, sides).a - 1.0), two_ = 1.0 - abs(2.0 * speck(c_ + s_ + bend_ * 0.5, sides).a - 1.0), crease_ = smoothstep(0.80, 0.99, one_);   // scharfe Knicke im Stoff: auf der Kante heller gescheuert, daneben ein Schatten
    diffuseColor.rgb *= (0.80 + 0.40 * bend_) * (1.0 + 0.16 * crease_ - 0.18 * smoothstep(0.62, 0.40, one_)); nw = normalize(nw + vTurned * vec3(0.10, 1.0, 0.10) * (one_ - two_) * 0.5);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.8 + vec3(0.050, 0.047, 0.040), 0.35 * lint_ + 0.22 * salt_); nw = normalize(nw + vTurned * (vec3(speck(q * 15.0, sides).a, speck(q * 15.0 + 0.37, sides).a, speck(q * 15.0 + 0.71, sides).a) - 0.5) * 0.34); totalEmissiveRadiance += diffuseColor.rgb * vec3(0.060, 0.085, 0.090) * uDim * uBed; }`;   // unter Wasser kommt das Licht von überall, Falten werden nie schwarz
export const SUITED = `if (vWear.z < 0.22) { ${NEOPRENE} if (vWear.z > 0.08) { vec2 w_ = vec2(dot(stuck, vec3(1.0, 0.4, 1.0)), stuck.y) * 900.0, t_ = sin(w_) * smoothstep(0.7, 0.18, max(fwidth(w_.x), fwidth(w_.y))); nw = normalize(nw + vTurned * vec3(t_.x, t_.y, t_.x) * 0.16); diffuseColor.rgb = (diffuseColor.rgb + 0.004) * (0.8 + 0.35 * blot + 0.12 * t_.x * t_.y); roughnessFactor = 0.86; }
    else { float crust_ = smoothstep(0.56, 0.72, speck(stuck * 3.1, sides).a * 0.7 + 0.3 * blot); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.75 + vec3(0.030, 0.028, 0.024), crust_ * 0.6); } metalnessFactor = 0.0; }
  else if (vWear.z < 0.38) { float s_ = texture2D(tRock, stuck.xy * vec2(9.0, 2.3) + stuck.z * 4.0).a; diffuseColor.rgb = (diffuseColor.rgb + 0.006 + 0.022 * smoothstep(0.55, 0.75, s_)) * (0.8 + 0.4 * blot); roughnessFactor = 0.50 + 0.30 * s_; metalnessFactor = 0.0; nw = normalize(nw + vTurned * vec3(s_ - 0.5, blot - 0.5, stain - 0.5) * 0.06); high = s_; }
  else if (vWear.z > 0.485 && vWear.z < 0.52) { vec3 look_ = normalize(vWorld - cameraPosition); roughnessFactor = 0.05; metalnessFactor = 0.0; float lid_ = dot(nw, normalize(vec3(0.18, 0.55, 0.05) - look_)); diffuseColor.rgb *= 0.55 + 0.45 * smoothstep(0.45, -0.35, vWorldNormal.y); totalEmissiveRadiance += (vec3(0.75, 0.88, 0.90) * smoothstep(0.986, 0.994, lid_) + waterColor(reflect(look_, nw)) * (0.03 + 0.4 * pow(1.0 - clamp(-dot(look_, nw), 0.0, 1.0), 4.0))) * uDim; high = 0.5; }   // Auge: feucht, oben spiegelt sich das Licht
  else if (vWear.z < 0.52) { float p_ = texture2D(tRock, stuck.xy * 17.0 + stuck.z * 9.0).a, q_ = texture2D(tRock, stuck.xy * 53.0 + stuck.z * 31.0).a; diffuseColor.rgb *= mix(vec3(0.90, 0.80, 0.77), vec3(1.08, 1.03, 1.0), p_ * 0.6 + blot * 0.4) * (0.94 + 0.12 * q_); roughnessFactor = 0.40 + 0.16 * q_; metalnessFactor = 0.0; totalEmissiveRadiance += diffuseColor.rgb * vec3(0.062, 0.048, 0.042) * uDim; nw = normalize(nw + vTurned * (vec3(p_, blot, p_) - 0.5 + (q_ - 0.5) * 1.2) * 0.07); }
  else if (vWear.z < 0.75) { float s_ = texture2D(tRock, stuck.xy * vec2(21.0, 3.1) + stuck.z * 7.0).a; diffuseColor.rgb *= 0.75 + 0.45 * s_; roughnessFactor = 0.22 + 0.30 * s_; metalnessFactor = 0.95; high = s_; }
  else { gear(2.60, 0.55, diffuseColor, nw, roughnessFactor, metalnessFactor, high); }`;
/** Beschichtetes Gewebe, prall und an den Nähten gestaucht: feine Webfäden, Knicke, vom Salz stumpf */
export const TARP = `{ float round_ = atan(vRaw.x, vRaw.z); vec2 q = vec2(round_ * 0.21, vRaw.y); float near_ = smoothstep(3.0, 0.8, distance(cameraPosition, vWorld)), big_ = texture2D(tRock, q * vec2(2.3, 1.1)).a, soft_ = texture2D(tRock, q * vec2(5.1, 3.7) + 0.4).a, next_ = texture2D(tRock, (q + vec2(0.006, 0.0)) * vec2(5.1, 3.7) + 0.4).a, over_ = texture2D(tRock, (q + vec2(0.0, 0.006)) * vec2(5.1, 3.7) + 0.4).a; vec3 along_ = vec3(cos(round_), 0.0, -sin(round_));
  nw = normalize(nw + vTurned * (along_ * (soft_ - next_) * 1.5 + vec3(0.0, (soft_ - over_) * 1.5, 0.0))); vec2 yarn = q * 2600.0, cross_ = sin(yarn) * smoothstep(1.6, 0.5, max(fwidth(yarn.x), fwidth(yarn.y))); nw = normalize(nw + vTurned * (along_ * cross_.x + vec3(0.0, cross_.y, 0.0)) * 0.07 * near_);
  diffuseColor.rgb *= 0.72 + 0.34 * big_ + 0.20 * soft_; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))) * vec3(1.0, 1.0, 0.88), 0.16 + 0.35 * smoothstep(0.55, 0.72, big_)); roughnessFactor = 0.52 + 0.28 * soft_; metalnessFactor = 0.0; high = soft_; }`;
/** Altes Holz im Salzwasser: Fasern, Risse, Astlöcher und kleine Bohrlöcher. Wohin die Fasern laufen, sagt vWear.z: 0,25 = x, 0,5 = y, 0,75 = z (richpack/workshop.py) */
export const TIMBER = `{ int way_ = int(vWear.z * 4.0 + 0.5); vec3 q = way_ == 1 ? stuck.yzx : way_ == 2 ? stuck.xzy : stuck; vec3 side_ = way_ == 1 ? vec3(0.0, 1.0, 0.73) : way_ == 2 ? vec3(1.0, 0.0, 0.73) : vec3(1.0, 0.73, 0.0);
  float c_ = q.x + q.y * 0.73, bow = 0.020 * texture2D(tRock, vec2(q.z * 0.9, floor(c_ * 7.0) * 0.17)).a, u_ = c_ + bow, near_ = smoothstep(5.0, 1.2, distance(cameraPosition, vWorld));
  float band_ = texture2D(tRock, vec2(u_ * 1.9, q.z * 0.11)).a, fine_ = texture2D(tRock, vec2(u_ * 11.0, q.z * 0.42)).a, next_ = texture2D(tRock, vec2((u_ + 0.0022) * 11.0, q.z * 0.42)).a, hair_ = texture2D(tRock, vec2(u_ * 37.0, q.z * 0.9 + 0.3)).a, end_ = smoothstep(0.75, 0.95, abs(dot(own, way_ == 1 ? vec3(1.0, 0.0, 0.0) : way_ == 2 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0))));
  float crack = smoothstep(0.60, 0.70, fine_ * 0.65 + hair_ * 0.35) * (1.0 - end_); vec3 tone_ = mix(vec3(0.62, 0.52, 0.40), vec3(1.25, 1.22, 1.10), clamp(band_ * 0.7 + hair_ * 0.5 - 0.1, 0.0, 1.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))) * vec3(1.05, 1.0, 0.90), 0.45) * tone_ * (1.0 - 0.72 * crack) * (1.0 - 0.45 * end_ * (0.4 + fine_));
  vec2 cell_ = vec2(c_, q.z) * 38.0, id_ = floor(cell_), dice_ = fract(sin(vec2(dot(id_, vec2(127.1, 311.7)), dot(id_, vec2(269.5, 183.3)))) * 43758.5453); float worm = smoothstep(0.16, 0.10, distance(fract(cell_), 0.25 + 0.5 * dice_)) * step(0.86, dice_.x) * near_; diffuseColor.rgb *= 1.0 - 0.85 * worm;
  nw = normalize(nw + vTurned * side_ * ((next_ - fine_) * 2.4 * (0.35 + 0.65 * near_)) * (1.0 - end_)); roughnessFactor = 0.90 - 0.10 * band_; metalnessFactor = 0.0; high = 1.0 - crack; }`;
const PLAIN = 'dress(PAINT, 0.55, 0.0, 0.55, diffuseColor, nw, roughnessFactor, high);';
/** scale: Fotokacheln je Meter, age: 0 = fast neu bis 1 = alt */
export const GEAR = (scale, age) => `gear(${scale.toFixed(2)}, ${age.toFixed(2)}, diffuseColor, nw, roughnessFactor, metalnessFactor, high);\n`;

const WORLD_VERTEX = /* glsl */`{
  vec4 wp = vec4(transformed, 1.0);
  vec3 wn = objectNormal;
  #ifdef USE_INSTANCING
    mat3 im = mat3(instanceMatrix);
    wp = instanceMatrix * wp; wn = im * (wn / vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2])));
  #endif
  vWorld = (modelMatrix * wp).xyz;
  #ifdef RICH
    { mat3 mm = mat3(modelMatrix); wn /= vec3(dot(mm[0], mm[0]), dot(mm[1], mm[1]), dot(mm[2], mm[2])); }   // ungleich gestreckte Dinge, etwa der Rahmen des Feldes
  #endif
  vWorldNormal = normalize(mat3(modelMatrix) * wn);
  #ifdef RICH
    mat3 turned = mat3(modelMatrix);
    #ifdef USE_INSTANCING
      turned = turned * mat3(instanceMatrix);
    #endif
    vec3 grown = vec3(length(turned[0]), length(turned[1]), length(turned[2])) + 1e-6;
    vWear = aWear.xyz; vRaw = position;
    vTurned = mat3(turned[0] / grown.x, turned[1] / grown.y, turned[2] / grown.z); vStick = position * grown;
    #ifdef USE_INSTANCING
      vStick += fract(instanceMatrix[3].xyz * 0.37) * 9.0;   // jedes Stück sieht anders aus
    #endif
  #endif
}`;

/**
 * Erweitert ein Standard-Material um Wasserlicht und eigene GLSL-Teile. `fragment` läuft direkt vor der Beleuchtung
 * und darf diffuseColor, roughnessFactor, metalnessFactor, totalEmissiveRadiance und die Weltnormale nw ändern.
 */
/** Was ein Stoff an seinen Ecken bewegt. Daraus macht polish.js den passenden Schattenwerfer */
// Unter Wasser kommt das Licht aus einem breiten Kegel: Wo etwas aufliegt, ist der Schatten scharf, je höher es schwebt, desto weicher wird er
const SOFT = /* glsl */`uniform vec2 uCone;
float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
  vec3 q = shadowCoord.xyz / shadowCoord.w; q.z += shadowBias; if (any(lessThan(q.xy, vec2(0.0))) || any(greaterThan(q, vec3(1.0)))) return 1.0;
  float phi = interleavedGradientNoise(gl_FragCoord.xy) * PI2, c_ = max(0.25, dot(normalize(vWorldNormal), uSunDir)), tilt = min(2.5, sqrt(max(0.0, 1.0 - c_ * c_)) / c_) * uCone.y, low = 0.0, mid = 0.0, high = 0.0;
  for (int i = 0; i < 10; i++) { vec2 o = vogelDiskSample(i, 10, phi); o *= length(o) * 0.17; vec2 at = q.xy + o * uCone.x; float z = q.z - length(o) * tilt * 0.6;
    low += 1.0 - textureLod(shadowMap, vec3(at, z), 0.0); mid += 1.0 - textureLod(shadowMap, vec3(at, z - 0.45 * uCone.y), 0.0); high += 1.0 - textureLod(shadowMap, vec3(at + o * 1.6 * uCone.x, z - 2.2 * uCone.y), 0.0); }
  if (low + high < 0.01) return 1.0;
  float tall = low > 0.0 ? (0.05 * low + 0.8 * mid + 3.2 * high) / low : 4.0, wide = clamp(tall * 0.075, 0.007, 0.34), sum = 0.0;
  for (int i = 0; i < 20; i++) { vec2 o = vogelDiskSample(i, 20, phi + 1.7) * wide; sum += textureLod(shadowMap, vec3(q.xy + o * uCone.x, q.z - length(o) * tilt * 0.6), 0.0); }
  vec2 rim_ = smoothstep(vec2(0.0), vec2(0.09), min(q.xy, 1.0 - q.xy)); return mix(1.0, sum / 20.0, shadowIntensity * rim_.x * rim_.y);
}`;
const HARD = /#if defined\( SHADOWMAP_TYPE_PCF \)\s*float getShadow\([\s\S]*?\n\t#elif defined\( SHADOWMAP_TYPE_VSM \)/;
const softly = (chunk) => { if (!HARD.test(chunk)) throw Error('Schatten: Baustein passt nicht'); return chunk.replace(HARD, () => `#if defined( SHADOWMAP_TYPE_PCF )\n${SOFT}\n\t#elif defined( SHADOWMAP_TYPE_VSM )`); };
export const looks = new WeakMap();
/** Auf der höchsten Stufe werfen die Vorderseiten den Schatten: Dann beginnt er genau da, wo ein Ding aufliegt */
export const cling = (material) => { material.shadowSide = rich.on && !material.transparent && material.side === T.FrontSide ? T.FrontSide : null; };
export function seaMaterial(material, extra = {}) {
  looks.set(material, extra); cling(material);
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, extra.uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWorld; varying vec3 vWorldNormal;
        uniform float uTime; uniform vec4 uGust;
        ${rich.on ? '#define RICH\nvarying vec3 vStick, vRaw; varying mat3 vTurned; attribute vec4 aWear; varying vec3 vWear;' : ''}
        ${extra.vertexHead || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${extra.vertex || ''}\n${WORLD_VERTEX}`);
    const sun = 'getDirectionalLightInfo( directionalLight, directLight );';
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${frugal.on ? '#define FRUGAL' : ''}\n${rich.on ? '#define RICH' : ''}\n${SEA}\n${rich.on ? RICH_HEAD : ''}\n${extra.fragmentHead || ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 nw = normalize(vWorldNormal);
        #ifdef DOUBLE_SIDED
          nw *= gl_FrontFacing ? 1.0 : -1.0;
        #endif
        ${extra.fragment || ''}
        ${rich.on ? `vec3 plainNormal = nw; ${RICH_LOOK(extra.silt ?? '0.0', extra.skin ?? (material.transparent ? '' : PLAIN))}` : ''}
        ${extra.relief ? 'normal = normalize(mat3(viewMatrix) * nw);' : rich.on ? 'normal = normalize(normal + mat3(viewMatrix) * (nw - plainNormal));' : ''}
        vec3 sunTint = mix(vec3(1.0), 0.15 + caustic(vWorld) * ${rich.on ? '6.0' : '7.5'} * ${rich.on && extra.calm || extra.caustics || '1.0'}, uCaustics);
        if (uShadeSize.z > 0.0) { vec2 to = vWorld.xz - uShade.xy; to = vec2(dot(to, uShade.zw), dot(to, vec2(-uShade.w, uShade.z))) / uShadeSize.xy; float shade = uShadeSize.z * exp(-dot(to, to)) * smoothstep(-1.0, 0.0, 3.0 - vWorld.y); sunTint *= 1.0 - 0.80 * shade; diffuseColor.rgb *= 1.0 - 0.35 * shade; }
        if (uEmber.w > 0.0) { vec3 ember = uEmber.xyz - vWorld; float far = dot(ember, ember); totalEmissiveRadiance += diffuseColor.rgb * vec3(3.6, 0.95, 0.20) * uEmber.w * max(0.0, 0.35 + 0.65 * dot(nw, ember * inversesqrt(far + 0.01))) / (1.0 + far * 0.30) * smoothstep(150.0, 12.0, far); }
        for (int i = 0; i < 2; i++) if (uSpot[i].w > 0.0) {   // Suchscheinwerfer: ein heller Fleck mit weichem Rand
          vec3 to = vWorld - uSpot[i].xyz; float far = length(to); to /= far; float round_ = dot(to, uSpotWay[i]);
          if (round_ > 0.985) totalEmissiveRadiance += diffuseColor.rgb * vec3(2.5, 2.2, 1.6) * smoothstep(0.9880, 0.9955, round_) * (0.75 + 0.25 * smoothstep(0.9955, 0.9985, round_)) * max(0.0, 0.12 - 0.88 * dot(nw, to)) / (1.0 + far * far * uSpot[i].w * 0.030);
        }
        if (uBloom > 0.0) {   // Meeresleuchten: Boden und Pflanzen fangen das Licht auf, unter jeder Welle glimmen sie selbst
          float front = 0.0, tail = 0.0; for (int i = 0; i < 4; i++) { float d = (distance(vWorld.xz, uTide[i].xy) + 0.35 * sin(vWorld.x * 0.9 + vWorld.z * 0.6 + float(i)) - uTide[i].z) / uTidePart; front += uTide[i].w * exp(d > 0.0 ? -d * d * 9.0 : -d * d * 1.6); tail += uTide[i].w * exp(d > 0.0 ? -d * d * 9.0 : -d * d * 0.13); }
          float drift = texture2D(tSand, vWorld.xz * 0.045 + vec2(uTime * 0.006, uTime * -0.004)).a;
          vec2 grid = (vWorld.xz + vWorld.y * vec2(0.71, 0.43)) * 5.5, cell = floor(grid), dice = fract(sin(vec2(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)))) * 43758.5453);   // einzelne Körner, die auf dem Sand liegen
          float grain = smoothstep(0.17, 0.02, distance(fract(grid), 0.25 + 0.5 * dice)) * smoothstep(0.45, 0.10, fwidth(grid.x) + fwidth(grid.y)) * step(0.45, dice.x) * smoothstep(0.30, 0.62, drift + 0.25 * dice.y) * (0.45 + 0.9 * dice.y) * (0.55 + 0.45 * sin(uTime * (0.6 + dice.y) + dice.x * 40.0));
          grain *= smoothstep(0.45, 0.85, nw.y); totalEmissiveRadiance += uBloom * vec3(0.05, 0.55, 1.0) * (0.45 + 0.55 * nw.y) * (min(diffuseColor.rgb, vec3(0.30)) * (0.03 + 0.10 * drift + 1.1 * front + 0.16 * tail) + 0.028 * front + grain * (0.10 + 1.9 * tail));
        }
        ${extra.thin ? `totalEmissiveRadiance += diffuseColor.rgb * sunTint * uDim * ${rich.on && extra.fine || extra.thin};` : ''}`)
      .replace('#include <lights_fragment_begin>', T.ShaderChunk.lights_fragment_begin
        .replace(sun, `${sun} directLight.color *= sunTint;`));
    if (rich.on) shader.fragmentShader = shader.fragmentShader.replace('#include <shadowmap_pars_fragment>', softly(T.ShaderChunk.shadowmap_pars_fragment)).replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
#if defined(USE_FOG) && !defined(USE_TRANSMISSION)   // Zwischen Wasser und Lack bricht sich Licht kaum: Nur in der Luft glänzt alles wie Plastik
  material.specularColor *= 0.22; material.specularF90 = 0.45; material.specularColorBlended = mix(material.specularColor, diffuseColor.rgb * 0.86, metalnessFactor);
#endif
#ifdef USE_CLEARCOAT
  material.clearcoat *= 0.35 * (1.0 - vWear.x) * smoothstep(0.75, 0.35, roughnessFactor); material.clearcoatRoughness = max(material.clearcoatRoughness, 0.28);
#endif`);
  };
  material.customProgramCacheKey = () => JSON.stringify({ ...extra, uniforms: 0, frugal: frugal.on, ...(rich.on && { rich: 1 }) });
  return material;
}

// Kristall: Schlieren im Inneren und ein heller Rand. Auf dem Feld und in der Kristallspalte (crevice.js) derselbe Stoff
export const CRYSTAL = /* glsl */`vec3 eye = normalize(vViewPosition); float rim = pow(clamp(1.0 - abs(dot(normalize(normal), eye)), 0.0, 1.0), 2.0);
        vec3 deep = refract(-eye, normalize(normal), 0.65);   // Schlieren im Inneren wandern mit dem Blickwinkel
        float vein = texture2D(tRock, vWorld.xy * 0.45 + deep.xy * 0.22).b * texture2D(tRock, vWorld.zy * 0.3 - deep.yx * 0.3).b;
        totalEmissiveRadiance += vColor.rgb * (0.06 + rim * 0.42 + vein * vein * 0.8);`;

/** Echter Quarz für die Stufe „Tiefsee“, braucht CRYSTAL davor. Der Sehstrahl geht wirklich hinein: Er bricht, spiegelt sich innen bis zu viermal an den sechs Seiten, wird unterwegs gefärbt und zeigt, was dahinter liegt */
export const QUARTZ = /* glsl */`vec4 fog_ = texture2D(tRock, vStick.xy * 1.9 + vStick.z * vec2(1.1, 0.7)); float line = texture2D(tRock, vec2(vStick.x + vStick.z, vStick.y * 7.0) * 1.6).a;   // Wachstumsstreifen quer, Nebel und Risse im Inneren, unten trüb
        vec3 face_ = own; float rib_ = texture2D(tRock, vec2(vStick.x + vStick.z, vStick.y * 23.0) * 1.1 + 0.3).a, pit_ = texture2D(tRock, vStick.xy * 13.0 + vStick.z * 9.0).a; nw = normalize(nw + vTurned * vec3((pit_ - 0.5) * 0.05, (line - 0.5) * 0.12 + (rib_ - 0.5) * 0.11 * step(abs(face_.y), 0.45), (pit_ - 0.5) * 0.05)); vec3 look_ = normalize(vWorld - cameraPosition), go = normalize(refract(look_, nw, 0.65) * vTurned), at_ = vStick; float mist = 0.0;
        for (int k = 0; k < 4; k++) { at_ += go * 0.022; mist += smoothstep(0.27, 0.40, texture2D(tRock, at_.xy * 2.1 + at_.z * 1.7).a * texture2D(tRock, at_.zy * 4.7 + at_.x * 2.3).a) * (1.0 - 0.17 * float(k)); }   // Schleier in vier Tiefen verschieben sich beim Vorbeischwimmen
        float sheet = texture2D(tRock, vStick.xy * 0.9 + go.xy * 0.35 + vStick.z * 0.6).a, plane_ = smoothstep(0.52, 0.56, sheet) * smoothstep(0.60, 0.565, sheet);
        vec3 tint_ = clamp(diffuseColor.rgb, 0.004, 1.0); tint_ = mix(vec3(dot(tint_, vec3(0.35, 0.5, 0.15))), tint_, 0.74); tint_ = pow(tint_ / max(tint_.r, max(tint_.g, tint_.b)), vec3(0.80));
        vec2 flat_ = normalize(face_.xz + 1e-4); vec3 spot = vec3(flat_ * 0.94 + vec2(-flat_.y, flat_.x) * 0.52 * sin(dot(vStick.xz, vec2(-flat_.y, flat_.x)) * 46.0), 0.0).xzy; spot.y = 0.0;
        float turn_ = atan(flat_.y, flat_.x), deep_ = max(0.0, vStick.y) * 19.0, way_ = 0.0, left_ = 1.0; vec3 seen = vec3(0.0);
        for (int k = 0; k < 4; k++) {
          float near_ = 99.0; vec3 wall = vec3(0.0, 1.0, 0.0);
          for (int j = 0; j < 6; j++) { float a_ = turn_ + float(j) * 1.0472 + 0.13 * sin(float(j) * 2.7); vec3 w_ = vec3(cos(a_), 0.10, sin(a_)); float d_ = dot(go, w_); if (d_ > 0.001) { float s_ = max(0.0, 1.0 - dot(spot, w_)) / d_; if (s_ < near_) { near_ = s_; wall = w_; } } }
          float roof = go.y > 0.001 ? max(0.0, 2.4 - spot.y) / go.y : go.y < -0.001 ? max(0.0, deep_ + spot.y) / -go.y : 99.0; if (roof < near_) { near_ = roof; wall = go.y > 0.0 ? normalize(vec3(flat_.x, 1.1, flat_.y)) : vec3(0.0, -1.0, 0.0); }
          spot += go * near_; way_ += near_; vec4 skin_ = textureLod(tRock, vec2(dot(spot.xz, vec2(0.21, -0.17)) + wall.x * 0.7, spot.y * 0.085 + wall.z * 0.4) + vStick.z * 0.5, 1.5), feather_ = textureLod(tRock, (spot.xy + spot.z * vec2(0.6, 0.35)) * 0.30 + vStick.xz * 1.3, 1.0); wall = normalize(wall + (vec3(skin_.r, skin_.g, skin_.a) - 0.5) * vec3(0.34, 0.20, 0.34)); float wisp_ = smoothstep(0.54, 0.80, feather_.a) * 0.42; seen += left_ * wisp_ * pow(tint_, vec3(0.34 * way_)) * (waterColor(vec3(0.0, 1.0, 0.0)) * 0.85 + 0.10) * (0.5 + 0.9 * feather_.b); left_ *= 1.0 - wisp_; vec3 out_ = refract(go, -normalize(wall), 1.54); vec3 veil = pow(tint_, vec3(0.62 * way_)) * exp(-0.075 * way_);
          if (wall.y < -0.5) { seen += left_ * veil * tint_ * 0.10; left_ = 0.0; break; }   // unten steht er im Fels
          float pass_ = dot(out_, out_) < 0.01 ? 0.0 : 1.0 - pow(1.0 - abs(dot(out_, normalize(wall))), 5.0);
          if (pass_ > 0.0) { vec3 o_ = normalize(vTurned * out_); vec2 on_ = o_.xz / (abs(o_.y) + 0.22); float dunes_ = texture2D(tRock, on_ * 0.31 + vWorld.xz * 0.6).a * 0.6 + texture2D(tRock, on_ * 1.3 + 0.4).a * 0.4;   // Was man durch ihn hindurch sieht: unten dunkle Kanten und heller Sand, oben das Netz aus Licht
            vec3 far_ = mix(vec3(0.17, 0.19, 0.165) * smoothstep(0.30, 0.68, dunes_) * 1.7 + 0.012, waterColor(o_) * mix(0.40, 2.6, smoothstep(0.05, 0.85, o_.y)) * (0.45 + 1.5 * smoothstep(0.42, 0.70, dunes_)), smoothstep(-0.10, 0.08, o_.y)) + vec3(9.0, 9.2, 8.6) * pow(max(0.0, dot(o_, vec3(${SUN.x.toFixed(3)}, ${SUN.y.toFixed(3)}, ${SUN.z.toFixed(3)}))), 90.0); seen += left_ * pass_ * veil * far_; left_ *= 1.0 - pass_; }
          go = reflect(go, normalize(wall));
        }
        seen += left_ * waterColor(vec3(0.0, 0.4, 0.9)) * pow(tint_, vec3(0.30 * way_)); float milk_ = smoothstep(0.24, 0.0, vStick.y + 0.10 * (fog_.a - 0.5)), cloudy = clamp(milk_ * 0.72 + 0.30 * smoothstep(0.56, 0.74, fog_.a), 0.0, 0.92);
        // Risse im Inneren stehen wie kleine Spiegel im Stein und schillern, Kanten sind angestoßen und fangen das Licht
        float crack_ = texture2D(tRock, vStick.zy * vec2(2.7, 1.9) + go.zy * 0.9 + 0.2).a, flash_ = smoothstep(0.60, 0.66, crack_) * smoothstep(0.35, 0.60, fog_.b), chip_ = smoothstep(0.25, 0.80, vWear.y * (0.6 + 0.8 * pit_)); vec3 up_ = reflect(look_, nw); float rim_ = 0.045 + 0.955 * pow(1.0 - clamp(-dot(look_, nw), 0.0, 1.0), 5.0);
        vec3 glint_ = waterColor(up_) * rim_ * 1.5 + vec3(0.95, 1.0, 0.95) * smoothstep(0.965, 0.997, dot(up_, normalize(vec3(-0.35, 1.0, 0.30)))) * 1.5 + (0.5 + 0.5 * cos(6.28318 * (vec3(0.0, 0.33, 0.67) + crack_ * 3.0))) * flash_ * 0.055 * (tint_ * 0.6 + 0.4) + (tint_ * 0.5 + 0.5) * flash_ * 0.05;
        totalEmissiveRadiance = seen * (1.0 - cloudy) * 0.95 + (tint_ * 0.6 + 0.4) * (plane_ * 0.12 + mist * 0.050 * (0.35 + milk_)) * (0.6 + 0.4 * nw.y) + glint_ * uDim + (tint_ * 0.35 + 0.35) * chip_ * 0.22; diffuseColor.rgb = mix(vec3(0.015), mix(tint_, vec3(0.62, 0.60, 0.55), 0.45 * milk_) * 0.42 + 0.08, max(cloudy, chip_ * 0.5)); roughnessFactor = mix(0.045, 0.55, cloudy) + 0.07 * line; metalnessFactor = 0.0;`;

// Die Arbeitslampe vorn in der Drohne: sieben LEDs, jede in einem verspiegelten Trichter, siehe cluster() in models.js. aLed: welche LED, 0 = Chip bis 1 = Rand des Trichters
export const LED_VERTEX = /* glsl */`attribute vec2 aLed; varying vec2 vLed; varying vec3 vN, vV, vAxis, vPart;
void main() { vLed = aLed; vPart = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vAxis = normalize(normalMatrix * vec3(0.0, 0.0, 1.0)); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
export const LED_FRAGMENT = /* glsl */`varying vec2 vLed; varying vec3 vN, vV, vAxis, vPart; uniform float uTime, uWake; uniform vec3 uTone;
void main() {
  vec3 n = normalize(vN), v = normalize(vV); if (dot(n, v) < 0.0) n = -n;
  float start = vLed.x * 0.11, on = smoothstep(start, start + 0.14, uWake) * (0.88 + 0.12 * sin(uTime * 0.9 + vLed.x * 1.05));   // uWake: im Einstiegsfilm gehen sie nacheinander an
  float into = max(dot(normalize(vAxis), v), 0.0), k = vLed.y, facet = 0.80 + 0.20 * sin(k * 21.0) * (0.6 + 0.4 * sin(atan(n.y, n.x) * 10.0));
  vec3 cold = vec3(0.05, 0.065, 0.075) * (0.6 + 0.9 * max(n.y, 0.0)) + vec3(0.55, 0.75, 0.80) * pow(max(dot(reflect(-v, n), normalize(vec3(-0.35, 0.8, 0.45))), 0.0), 18.0) * 0.7;   // aus: blankes Metall
  vec3 warm = mix(uTone * 2.05, uTone * uTone * uTone * 0.46, smoothstep(0.0, 0.85, k)) * facet * pow(into, 1.3);
  vec3 c = k < 0.02 ? mix(vec3(0.30, 0.27, 0.10), mix(vec3(3.7), uTone * 3.7, 0.55) * (0.45 + 0.55 * into), on) : cold + warm * on;
  gl_FragColor = vec4(c, 1.0);
}`;

// Feld: Leuchtkante, Ringanzeige (Temperatur/Reife) und Punkte für die Frequenz
export const TILE = {
  vertexHead: /* glsl */`
    attribute vec3 aState;   // Licht, Anzeige 0..1 (<0 aus), Punkte
    attribute vec3 aColor;
    varying vec3 vState; varying vec3 vRing; varying vec3 vLocal;`,
  vertex: 'vState = aState; vRing = aColor; vLocal = position;',
  fragmentHead: 'varying vec3 vState; varying vec3 vRing; varying vec3 vLocal;',
  caustics: '0.9', relief: true,
  fragment: /* glsl */`
    #ifndef RICH
    vec2 wear = rockRelief(vWorld * 0.9, nw, 0.16);
    diffuseColor.rgb *= 0.7 + 0.6 * wear.x;
    roughnessFactor = 0.36 + 0.4 * wear.y;
    #else
    float sand_ = 0.0, strip_ = 0.0;
    #endif
    if (vWorldNormal.y > 0.6) {
      vec2 q = vLocal.xz;
      float edge = max(abs(q.x), abs(q.y));
      #ifdef RICH
      float groove = smoothstep(0.030, 0.0, abs(edge - 0.405));   // Rahmen, Schrauben und Riffel sind hier echte Formen (richpack/field.py), der Sand sammelt sich in der Fuge und zwischen den Riffeln
      #else
      // Gefräste Nut, Schrauben in den Ecken, Riffelblech in der Mitte, angewehter Sand
      vec2 outward = abs(q.x) > abs(q.y) ? vec2(sign(q.x), 0.0) : vec2(0.0, sign(q.y));
      float groove = smoothstep(0.018, 0.0, abs(edge - 0.405));
      nw = normalize(nw + vec3(outward.x, 0.0, outward.y) * groove * sign(edge - 0.405) * 0.9);
      vec2 screw = abs(q) - 0.365; float bolt = length(screw);
      nw = normalize(nw + vec3(screw.x * sign(q.x), 0.0, screw.y * sign(q.y)) * 30.0 * smoothstep(0.024, 0.016, bolt) * smoothstep(0.008, 0.02, bolt));
      diffuseColor.rgb *= 1.0 - groove * 0.6 + 1.1 * smoothstep(0.024, 0.018, bolt);
      vec2 tread = mat2(0.7071, 0.7071, -0.7071, 0.7071) * q * 17.0, cell = fract(tread) - 0.5;
      bool turn = mod(floor(tread.x) + floor(tread.y), 2.0) > 0.5;
      vec2 bar = turn ? cell.yx : cell;
      float stud = smoothstep(0.17, 0.08, abs(bar.y)) * smoothstep(0.44, 0.34, abs(bar.x)) * smoothstep(0.345, 0.325, edge);
      float tilt = clamp(bar.y * 9.0, -1.0, 1.0) * stud * 0.45;
      nw = normalize(nw + (turn ? vec3(tilt, 0.0, tilt) : vec3(-tilt, 0.0, tilt)));
      diffuseColor.rgb *= 1.0 + stud * 0.55;
      #endif
      float grit = smoothstep(0.52, 0.78, texture2D(tSand, vWorld.xz * 0.17 + 0.2).a + (texture2D(tSand, vWorld.xz * 0.6).b - 0.4) * 0.35 + groove * 0.12);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.25, 0.225, 0.165), grit * 0.55);
      metalnessFactor *= 1.0 - grit; roughnessFactor = mix(roughnessFactor, 0.95, grit);
      float aa = fwidth(edge) * 1.2;
      float line = smoothstep(0.425 - aa, 0.425, edge) * (1.0 - smoothstep(0.437, 0.437 + aa, edge));
      #ifdef RICH
      { float dull = texture2D(tRock, vWorld.xz * 1.9).a, dirt = smoothstep(0.42, 0.62, texture2D(tRock, vWorld.xz * 4.7 + 0.3).a * 0.6 + dull * 0.4); strip_ = line * (1.0 - 0.6 * dirt); sand_ = grit; line *= mix(0.80, 0.16, dirt); }   // altes Glas mit Schmutz darauf
      #endif
      float corner = smoothstep(0.25, 0.36, min(abs(q.x), abs(q.y)));
      totalEmissiveRadiance += vec3(0.10, 0.75, 0.72) * line * (0.10 + corner * 0.5 + vState.x * 1.6);
      totalEmissiveRadiance += vec3(0.05, 0.28, 0.30) * vState.x * smoothstep(0.5, 0.1, length(q)) * 0.35;
      float r = length(q), ra = fwidth(r) * 1.2;
      float band = smoothstep(0.355 - ra, 0.355, r) * (1.0 - smoothstep(0.385, 0.385 + ra, r));
      if (vState.y >= 0.0) {
        float angle = atan(q.x, -q.y) / 6.28318; angle = angle < 0.0 ? angle + 1.0 : angle;
        float on = step(angle, vState.y);
        totalEmissiveRadiance += band * mix(vec3(0.02, 0.06, 0.07), vRing, on);
      }
      for (float k = 0.0; k < 4.0; k++) {
        if (k >= vState.z - 0.5) break;
        vec2 c = vec2((k - (vState.z - 1.0) * 0.5) * 0.1, 0.4);
        float d = length(q - c), da = fwidth(d);
        totalEmissiveRadiance += vRing * 1.6 * (1.0 - smoothstep(0.028, 0.028 + da, d));
      }
    }`,
};

// Rahmen des Spielfelds: Paneele mit Fugen und ein Lichtband
export const BASE = { relief: true, caustics: '0.9', skin: `diffuseColor.rgb = vColor.rgb * 0.85; metalnessFactor = 0.42; roughnessFactor = 0.60; ${GEAR(1.5, 0.95)}
    { float tube_ = step(0.9, vWear.z), rust_ = smoothstep(0.10, 0.75, vWear.z * (0.4 + 1.2 * texture2D(tRock, vWorld.xy * 1.7 + vWorld.z * vec2(1.1, 0.7)).a)) * (1.0 - tube_);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.15, 0.058, 0.022) * (0.5 + texture2D(tRock, vWorld.zy * 6.1 + vWorld.x * 3.7).a), rust_ * 0.8); metalnessFactor *= 1.0 - rust_; roughnessFactor = mix(roughnessFactor, 0.92, rust_); totalEmissiveRadiance += vec3(0.16, 0.95, 0.80) * tube_ * 0.55; }`, fragment: /* glsl */`
    #ifndef RICH
    { vec2 wear = rockRelief(vWorld * 0.6, nw, 0.2); diffuseColor.rgb *= 0.6 + 0.8 * wear.x; roughnessFactor = 0.35 + 0.4 * wear.y;
      if (abs(vWorldNormal.y) < 0.5) {
        float along = abs(vWorldNormal.x) > 0.5 ? vWorld.z : vWorld.x, seam = abs(fract(along) - 0.5);
        diffuseColor.rgb *= 1.0 - 0.75 * smoothstep(0.485, 0.495, seam);
        float strip = smoothstep(0.022, 0.012, abs(vWorld.y + 0.2)) * smoothstep(0.42, 0.40, seam) * smoothstep(0.03, 0.01, fwidth(vWorld.y));
        float run = 0.55 + 0.45 * sin(along * 1.4 - uTime * 1.6);
        #ifdef RICH
        run *= 0.16;   // blinde Leuchtröhre hinter altem Glas
        #endif
        totalEmissiveRadiance += vec3(0.08, 1.15, 1.0) * strip * run;
      } }
    #endif` };

export const PARTICLE_VERTEX = /* glsl */`
  attribute vec4 aColor; attribute float aSize; uniform float uScale;
  varying vec4 vColor; varying float vSeed;
  void main() {
    vColor = aColor; vSeed = fract(float(gl_VertexID) * 0.61803);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vColor.a *= smoothstep(0.8, 2.6, -mv.z);   // dicht vor der Kamera wäre ein Funke so groß wie das halbe Bild
    gl_PointSize = aSize * uScale / -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;
/** Schwaden: vRise sagt, wie hoch die Mitte über dem Grund liegt, in halben Breiten der Wolke */
export const SILT_VERTEX = /* glsl */`
  attribute vec4 aColor; attribute float aSize; uniform float uScale, uGround; uniform sampler2D tGround;
  varying vec4 vColor; varying float vSeed, vRise;
  void main() {
    vColor = aColor; vSeed = fract(float(gl_VertexID) * 0.61803); vec4 at = modelMatrix * vec4(position, 1.0);
    vec4 mv = viewMatrix * at; vColor.a *= smoothstep(0.8, 2.6, -mv.z);
    vRise = (at.y - textureLod(tGround, at.xz / (uGround * ${GROUND_SPAN.toFixed(1)}) + 0.5, 0.0).r * uGround) / max(0.5 * aSize, 1e-3);
    gl_PointSize = aSize * uScale / -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;
export const PARTICLE_FRAGMENT = /* glsl */`
  varying vec4 vColor;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    if (d > 1.0) discard;
    float soft = pow(max(1.0 - d, 0.0), 1.8);
    gl_FragColor = vec4(vColor.rgb, vColor.a * soft);
  }`;

/** Tiefsee: aufgewirbelter Sand. Jeder Ballen ist eine Wolke mit Falten, oben heller, und löst sich zum Ende in Schleier auf */
export const SILT_FRAGMENT = /* glsl */`
  varying vec4 vColor; varying float vSeed, vRise; uniform sampler2D tSand; uniform float uTime, uDim;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0; float d = length(p); if (d > 1.0) discard;
    float turn = vSeed * 40.0 + uTime * 0.10 * (vSeed > 0.5 ? 1.0 : -1.0), c = cos(turn), s = sin(turn); vec2 q = mat2(c, s, -s, c) * p;
    float n = texture2D(tSand, q * 0.10 + vSeed * 7.0).a * 0.44 + texture2D(tSand, q * 0.27 - vSeed * 3.0).a * 0.28 + texture2D(tSand, q * 0.71 + vSeed * 5.0).a * 0.18 + texture2D(tSand, q * 1.9 + vSeed * 2.0).a * 0.10;
    float ball = sqrt(max(0.0, 1.0 - d * d)), body = smoothstep(0.30, 0.86, ball * 0.80 + (n - 0.5) * 2.0) * smoothstep(1.0, 0.35, d), grain = smoothstep(0.66, 0.80, texture2D(tSand, q * 5.3 + vSeed).a);
    gl_FragColor = vec4(vColor.rgb * (0.50 + 0.55 * smoothstep(0.32, 0.66, n) - 0.28 * p.y + 0.25 * grain) * uDim, vColor.a * body * smoothstep(0.02, 0.62, vRise - p.y));   // zum Boden hin durchsichtig, sonst schneidet der Grund die Wolke gerade ab
  }`;

export const SNOW_VERTEX = /* glsl */`
  attribute float aSeed; uniform float uTime, uScale, uRich; uniform vec3 uBox;
  varying float vAlpha;
  void main() {
    vec3 p = position;
    p.y = mod(p.y - uTime * (0.05 + aSeed * 0.12), uBox.y);
    p.x += sin(uTime * 0.2 + aSeed * 40.0) * 0.6;
    p.z += cos(uTime * 0.17 + aSeed * 70.0) * 0.6;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float twinkle = 0.6 + 0.4 * sin(uTime * 0.8 + aSeed * 100.0);
    vAlpha = (0.12 + 0.4 * fract(aSeed * 7.3)) * twinkle * smoothstep(uBox.y, uBox.y * 0.7, p.y)
      * mix(smoothstep(1.0, 4.0, -mv.z), 0.62 * smoothstep(1.2, 7.0, -mv.z), uRich);
    gl_PointSize = (0.025 + 0.05 * fract(aSeed * 13.7)) * mix(1.0, 0.72, uRich) * uScale / -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;
export const SNOW_FRAGMENT = /* glsl */`
  varying float vAlpha; uniform vec3 uTint;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    gl_FragColor = vec4(uTint, vAlpha * smoothstep(1.0, 0.1, d));
  }`;

export const RAY_VERTEX = /* glsl */`
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
// Kegel der Scheinwerfer
export const CONE_VERTEX = /* glsl */`
  varying vec2 vUv; varying vec3 vN, vV, vW;
  void main() {
    vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalMatrix * normal; vV = -mv.xyz; vW = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * mv;
  }`;
export const CONE_FRAGMENT = /* glsl */`
  varying vec2 vUv; varying vec3 vN, vV, vW; uniform sampler2D tSand; uniform float uTime, uRich; uniform vec3 uTint;
  void main() {
    float soft = pow(abs(dot(normalize(vN), normalize(vV))), mix(1.6, 4.2, uRich));   // an den Rändern weich auslaufen
    float dust = 0.55 + 0.9 * texture2D(tSand, vW.xz * 0.16 + vW.y * 0.1 + uTime * 0.012).a;
    float fade = pow(max(vUv.y, 0.0), 2.4);
    if (uRich > 0.5) {   // Schwebeteilchen treiben durch den Kegel, die Helligkeit nimmt mit dem Quadrat der Entfernung ab
      float far = 1.0 - vUv.y, murk = texture2D(tSand, vW.xy * 0.23 + vec2(uTime * 0.010, -uTime * 0.017)).a * texture2D(tSand, vW.zy * 0.57 - uTime * 0.013).a * 3.2;
      gl_FragColor = vec4(uTint * mix(vec3(1.0), vec3(0.55, 0.95, 0.92), far), soft * murk * 0.34 / (1.0 + far * far * 30.0) * smoothstep(0.98, 0.35, far)); return; }
    gl_FragColor = vec4(uTint, fade * soft * dust * 0.34);
  }`;

export const RING_FRAGMENT = /* glsl */`
  varying vec2 vUv; uniform vec3 uColor; uniform float uAlpha;
  void main() {
    float r = length(vUv - 0.5) * 2.0;
    float ring = pow(smoothstep(0.8, 0.975, r), 2.0) * (1.0 - smoothstep(0.975, 1.0, r));
    gl_FragColor = vec4(uColor, ring * uAlpha * 0.8);
  }`;

// Markierung unter der Drohne auf großen Feldern: dunkler Grund, ruhiger Ring in ihrer Farbe, vorn eine Spitze
export const MARK_FRAGMENT = /* glsl */`
  varying vec2 vUv; uniform vec3 uColor; uniform float uAlpha;
  void main() {
    vec2 q = (vUv - 0.5) * 2.6; q.y = -q.y;
    float r = length(q), e = fwidth(r) * 1.2, a = abs(q.x);
    float ring = smoothstep(0.80 - e, 0.80 + e, r) * (1.0 - smoothstep(0.95 - e, 0.95 + e, r));
    float tip = smoothstep(0.98 - e, 0.98 + e, q.y) * (1.0 - smoothstep(-e, e, a - (1.27 - q.y) * 0.75));
    float rim = max(ring, tip), dark = 0.62 * (1.0 - smoothstep(0.80, 1.12, r));
    gl_FragColor = vec4(mix(vec3(0.002, 0.008, 0.012), uColor, rim), max(rim * 0.95, dark) * uAlpha);
  }`;

// Offenes Wasser mit der Oberfläche darüber
export const SKY_FRAGMENT = /* glsl */`
  varying vec3 vDir; uniform float uTime, uRich, uOpen; uniform sampler2D tCaustic; uniform vec3 uWater;
  ${WATER}
  void main() {
    vec3 dir = normalize(vDir), c = waterColor(dir); c = mix(c, c * 1.15 + vec3(0.0020, 0.0170, 0.0210), uRich);   // genau die Farbe, in der auch der Nebel endet: So hat das Meer keinen Rand
    if (dir.y > 0.04) {
      vec2 p = dir.xz / dir.y;
      float a = texture2D(tCaustic, p * 0.11 + uTime * 0.004).r, b = texture2D(tCaustic, p * 0.19 - uTime * 0.005).r;
      float window = smoothstep(2.6, 0.3, length(p - vec2(-0.29, -0.21)));
      c += vec3(0.10, 0.50, 0.52) * (a * b * 2.4 + 0.10 * a) * smoothstep(0.04, 0.5, dir.y) * (0.12 + window) * mix(1.0, 0.55, uRich) * uOpen;
    }
    gl_FragColor = vec4(c * uWater, 1.0);
  }`;
