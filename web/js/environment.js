// Die Umgebung rund um das Spielfeld: Landschaft, Riff, Tiere, das gesunkene U-Boot und später die Station.
import * as T from '../vendor/three.js';
import { jellyfish } from './jellyfish.js';
import { Lane } from './lanes.js';
import { Whale } from './whale.js';
import { FLOW } from './eruption.js';
import { plume } from './plume.js';
import { BERTHS, Meridian } from './meridian.js';
import { random, weld } from './models.js';
import { anemone, brain, branching, crag, fish, grass, kelp, manta, rock, sponge, starfish, table }
  from './nature.js';
import { lush } from './lush.js';
import { Flock } from './flock.js';
import { Station, TOP } from './station.js';
import { Traces } from './traces.js';
import { named } from './polish.js';
import { bulbs, FLESH, GEAR, GRAINS, MARINE, SCALY, SKY_FRAGMENT, SNOW_FRAGMENT, SNOW_VERTEX, seaMaterial, TIMBER, uniforms, GROUND_SPAN } from './shaders.js';

// Der Meeresboden auf der höchsten Stufe: Sand, Rippeln, Muschelbruch, Korallenschutt und an steilen Stellen Fels
/** Stufe „Tiefsee“: Sand weht an den alten Rumpf an, unter den Füßen der Beine wölbt er sich auf. Dafür rückt der Boden wirklich, mit passender Neigung */
const bearing = ({ at: [x, z], turn }) => `vec2 off = p - vec2(${x.toFixed(2)}, ${z.toFixed(2)}); vec2 q = vec2(dot(off, vec2(${Math.cos(turn).toFixed(4)}, ${(-Math.sin(turn)).toFixed(4)})), dot(off, vec2(${Math.sin(turn).toFixed(4)}, ${Math.cos(turn).toFixed(4)})));`;
const DRIFT = /* glsl */`
#ifdef RICH
float banked(vec2 p) {
  float h = 0.0; { ${bearing(BERTHS[0])} float wob = sin(p.x * 2.3 + 0.7) * sin(p.y * 3.1 + p.x) , lay = length(q / vec2(3.35, 0.80)) + 0.06 * wob, side = q.y > 0.0 ? 1.0 : 1.25;
    h += (1.0 - uHollow) * (0.225 + 0.05 * wob) * side * smoothstep(1.95, 0.92, lay) * smoothstep(3.6, 1.2, abs(q.x + 0.5)); }
  { ${bearing(BERTHS[1])} vec2 foot = vec2(abs(q.x - 0.035) - 1.825, abs(q.y) - 1.04); float d = length(foot); h += uHollow * (0.075 * exp(-pow((d - 0.27) / 0.10, 2.0)) - 0.02 * smoothstep(0.22, 0.1, d)); }
  return h;
}
void drift(inout vec3 at, inout vec3 n) { if (abs(at.x + 3.6) > 8.0 || abs(at.z + 9.8) > 5.0) return; float h = banked(at.xz); n = normalize(n / n.y - vec3(banked(at.xz + vec2(0.05, 0.0)) - h, 0.0, banked(at.xz + vec2(0.0, 0.05)) - h) * 20.0); at.y += h; }
#else
void drift(inout vec3 at, inout vec3 n) {}
#endif`;
const GROUND = /* glsl */`
      { Skin a = skin(SAND, stuck * 0.50, sides), b = skin(RIPPLES, stuck * 0.33 + 0.2, sides), c = skin(SHELLS, stuck * 0.62, sides), d = skin(REEF, stuck * 0.45, sides), e = skin(ROCK, stuck * 0.30, sides), f = skin(SAND, stuck.zyx * 1.9, sides);
        float bareRock = smoothstep(0.84, 0.70, vWorldNormal.y), k = smoothstep(4.0, 26.0, distance(cameraPosition, vWorld));
        a.color *= vec3(1.10, 1.16, 1.32); b.color *= vec3(1.50, 1.58, 1.80); c.color *= vec3(0.95, 0.98, 1.06);   // heller Meeressand statt Strandboden
        float loose_ = (speck(stuck * 1.7, sides).a - 0.5) * 0.34 + (speck(stuck * 9.0, sides).a - 0.5) * 0.30; b.color *= 0.80 + 0.40 * f.high; b.high = mix(b.high, a.high, 0.6);   // der Übergang vom groben zum feinen Sand ist verstreut, keine Kante
        Skin s = blend(blend(a, b, smoothstep(0.42, 0.66, stain + loose_) * 0.80), c, smoothstep(0.46, 0.64, blot * 0.55 + wide.b * 0.5));
        { vec4 once = texture2D(tRock, mat2(0.36, 0.93, -0.93, 0.36) * stuck.xz * 0.041), twice = texture2D(tRock, mat2(0.81, -0.59, 0.59, 0.81) * stuck.xz * 0.137 + 0.6); d.color *= vec3(0.86, 0.88, 0.92);   // drei Größen, gegeneinander gedreht: Kein Fleck sieht aus wie der nächste
          s = blend(s, d, 0.80 * smoothstep(0.53, 0.66, fine.a * 0.24 + twice.a * 0.36 + once.a * 0.40) * (1.0 - 0.65 * k)); } s = blend(s, e, bareRock);
        s.color = mix(s.color, s.color * (0.55 + 0.9 * f.high), 0.7 * (1.0 - k)); s.slope += f.slope * 0.35 * (1.0 - k);
        float was = dot(diffuseColor.rgb, vec3(0.33)) / 0.16;
        diffuseColor.rgb = s.color * mix(1.0, clamp(was, 0.35, 1.5), 0.55) * mix(1.0, s.shade, 0.8);
        // Aus nächster Nähe reicht kein Foto mehr: Dann liegt dort Korn neben Korn, grobe Bröckchen zwischen feinem Sand, jedes mit eigener Farbe, Wölbung und Schatten
        { float step_ = max(length(dFdx(stuck.xz)), length(dFdy(stuck.xz))), close_ = smoothstep(0.0012, 0.0005, step_) * (1.0 - bareRock);
          if (close_ > 0.0) { vec3 tone_ = vec3(0.0); vec2 tilt_ = vec2(0.0); float left_ = 1.0, cast_ = 1.0;
            for (int i = 0; i < 3; i++) { float size_ = i == 0 ? 0.0105 : i == 1 ? 0.0050 : 0.0024; vec2 q = (i == 1 ? mat2(0.80, 0.60, -0.60, 0.80) : i == 2 ? mat2(0.28, 0.96, -0.96, 0.28) : mat2(1.0)) * stuck.xz / size_, at = floor(q); q += 0.10 * sin(q.yx * 5.3 + float(i)); float one_ = 9.0, two_ = 9.0; vec2 mine = vec2(0.0), dice = vec2(0.0);
              for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 c = at + vec2(x, y), h = fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3))) + float(i) * 7.0) * 43758.5453); vec2 d = c + 0.15 + 0.70 * h - q; float a_ = h.x * 6.28, l = length(mat2(cos(a_), sin(a_), -sin(a_), cos(a_)) * d * vec2(0.82, 1.20)); if (l < one_) { two_ = one_; one_ = l; mine = d; dice = h; } else two_ = min(two_, l); }
              float some_ = i == 0 ? step(0.72, dice.x) : i == 1 ? step(0.35, dice.y) : 1.0, body_ = smoothstep(0.0, i == 2 ? 0.05 : 0.09, two_ - one_) * (i == 2 ? 1.0 : smoothstep(0.62, 0.52, one_)) * some_, take_ = left_ * body_;
              vec3 kind_ = mix(vec3(0.95, 0.90, 0.80), vec3(1.40, 1.38, 1.32), smoothstep(0.35, 0.8, fract(dice.x * 9.7))); kind_ = mix(kind_, vec3(1.20, 0.86, 0.60), step(0.84, fract(dice.y * 7.3))); kind_ = mix(kind_, vec3(0.42, 0.40, 0.40), step(0.90, fract(dice.x * 5.1 + dice.y * 3.7))); kind_ = mix(kind_, vec3(1.30, 0.92, 0.88), step(0.94, fract(dice.x * 3.3 + dice.y * 11.9)));
              tone_ += take_ * kind_ * (0.78 + 0.34 * fract(dice.y * 23.0)) * (1.06 - 0.55 * one_ * one_) * cast_; tilt_ += take_ * (i == 1 ? mat2(0.80, -0.60, 0.60, 0.80) : i == 2 ? mat2(0.28, -0.96, 0.96, 0.28) : mat2(1.0)) * mine * -1.15; left_ *= 1.0 - body_; cast_ *= i == 2 ? 1.0 : 1.0 - 0.38 * smoothstep(0.90, 0.55, one_) * some_; }
            tone_ *= 0.74 + 0.52 * texture2D(tRock, stuck.xz * 23.0).a;
            tone_ += left_ * vec3(0.66, 0.62, 0.56); vec3 even_ = mix(s.color, vec3(dot(s.color, vec3(0.33))), 0.25) * mix(1.0, clamp(was, 0.35, 1.5), 0.55);
            diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb, even_, 0.45) * tone_, close_ * 0.92); s.slope = mix(s.slope, s.slope * 0.35 + vec3(tilt_.x, 0.0, tilt_.y), close_); } }
        nw = normalize(nw + s.slope * mix(0.95, 0.5, k)); roughnessFactor = 0.97; high = s.high; }`;
const ROCKY = /* glsl */`{
      // Riffgestein: Wie groß die Zeichnung ist, richtet sich nach dem Brocken. Darauf wachsen Algenrasen, Krusten und Schwämme, jedes mit zerfranstem Rand
      float size_ = clamp(length(vStick) , 0.12, 2.6), tile = mix(2.2, 0.62, smoothstep(0.25, 1.6, size_)); vec3 p = stuck;
      vec4 far_ = speck(p * 0.13 + 0.2, sides), mid_ = speck(p.yzx * 0.47 + 0.1, sides.yzx), low_ = speck(p.zxy * 1.9, sides.zxy), tiny_ = speck(p * 7.3, sides);
      float patch_ = far_.a * 0.42 + mid_.a * 0.33 + low_.a * 0.17 + tiny_.a * 0.08, other_ = far_.b * 0.40 + mid_.b * 0.34 + low_.b * 0.17 + tiny_.b * 0.09, up_ = vWorldNormal.y, lit_ = smoothstep(-0.45, 0.45, up_), dent_ = vWear.x;
      Skin a = skin(LIME, p * tile, sides), b = skin(ROCK, p.zyx * tile * 0.9 + 0.3, sides.zyx), c = skin(REEF, p * tile * 1.7 + 0.6, sides); b.slope = b.slope.zyx; Skin s = blend(blend(a, b, smoothstep(0.40, 0.60, mid_.b)), c, 0.75 * smoothstep(0.44, 0.60, other_));
      float grey_ = dot(s.color, vec3(0.30, 0.55, 0.15)); vec3 tone_ = mix(vec3(0.95, 0.92, 0.80), vec3(0.72, 0.80, 0.78), far_.b); vec3 col = mix(s.color, vec3(grey_), 0.45) * tone_; col = 0.012 + col * col * 1.9;
      col *= mix(0.80, 1.18, tiny_.a) * mix(1.0, s.shade, 0.7); high = s.high; vec3 slope_ = s.slope * 1.15 + (tiny_.xyz - 0.5) * 0.35;
      // Algenrasen: kurze Büschel, oben dicht, in Rinnen dünn
      Skin m = skin(MOSS, p * 2.7, sides); float turf = smoothstep(0.50, 0.55, patch_ + 0.16 * (lit_ - 0.6) + 0.14 * (m.high - 0.5)) * lit_;
      vec3 fuzz = mix(vec3(0.070, 0.062, 0.026), vec3(0.150, 0.098, 0.042), smoothstep(0.35, 0.65, low_.b)) * (0.25 + 1.40 * m.high) * (0.8 + 0.4 * tiny_.b); col = mix(col, fuzz, turf * 0.86); slope_ = mix(slope_, m.slope * 1.5, turf * 0.75);
      // Kalkalgen: dünne, harte Krusten mit hellem Wachstumsrand, eher im Halbschatten
      float lime_ = other_ + 0.07 * (0.5 - lit_) + 0.10 * (s.high - 0.5), crust = smoothstep(0.545, 0.560, lime_) * (1.0 - turf * 0.8), margin = crust * (1.0 - smoothstep(0.560, 0.580, lime_));
      vec3 shell_ = mix(vec3(0.205, 0.090, 0.105), vec3(0.260, 0.150, 0.130), low_.a) * (0.65 + 0.7 * s.high) * (0.85 + 0.3 * tiny_.b); shell_ = mix(shell_, vec3(0.34, 0.27, 0.25), margin * 0.7); col = mix(col, shell_, crust * 0.88);
      // Krustenschwämme: kleine, satte Flecken mit Poren, vor allem unter Überhängen
      float sponge = smoothstep(0.618, 0.634, mid_.a * 0.26 + low_.b * 0.52 + far_.b * 0.10 + tiny_.a * 0.12 + 0.03 * smoothstep(0.3, -0.3, up_)) * (1.0 - turf);
      vec3 rich_ = mix(vec3(0.150, 0.118, 0.062), mix(vec3(0.255, 0.098, 0.036), vec3(0.200, 0.062, 0.052), tiny_.b), smoothstep(0.42, 0.58, far_.a)) * (0.65 + 0.7 * low_.a); float pore_ = smoothstep(0.60, 0.72, speck(p.yzx * 23.0, sides.yzx).a) * 0.6; col = mix(col, rich_ * (0.75 + 0.5 * tiny_.a) * (1.0 - 0.7 * pore_), sponge * 0.74); slope_ *= 1.0 - 0.5 * sponge;
      // Kalkröhren und Seepocken: helle Punkte in kleinen Gruppen
      { vec3 w_ = abs(own); vec2 q = (w_.x > max(w_.y, w_.z) ? p.zy : w_.y > w_.z ? p.xz : p.xy) * 31.0, id = floor(q), dice = fract(sin(vec2(dot(id, vec2(127.1, 311.7)), dot(id, vec2(269.5, 183.3)))) * 43758.5453); float seen_ = smoothstep(0.7, 0.25, fwidth(q.x) + fwidth(q.y)), wide_ = 0.16 + 0.16 * dice.x, some_ = step(0.80, dice.y) * smoothstep(0.55, 0.60, low_.a * 0.5 + mid_.b * 0.5) * seen_ * smoothstep(0.22, 0.60, size_); vec2 o_ = (fract(q) - 0.3 - 0.4 * dice) / wide_; float turn_ = dice.y * 47.0, plate_ = cos(atan(o_.y, o_.x) * 6.0 + turn_), d_ = length(o_) * (1.0 + 0.10 * plate_); vec2 slit_ = vec2(cos(turn_) * o_.x + sin(turn_) * o_.y, 1.9 * (cos(turn_) * o_.y - sin(turn_) * o_.x));
        float cone_ = smoothstep(1.0, 0.75, d_) * some_, hole_ = smoothstep(0.44, 0.26, length(slit_)) * some_; col = mix(col, mix(col * 1.3, vec3(0.30, 0.27, 0.22), 0.65) * (0.72 + 0.28 * plate_) * (0.7 + 0.6 * tiny_.a), cone_ * 0.75) * (1.0 - 0.75 * hole_); slope_ += (w_.x > max(w_.y, w_.z) ? vec3(0.0, o_.y, o_.x) : w_.y > w_.z ? vec3(o_.x, 0.0, o_.y) : vec3(o_, 0.0)) * cone_ * (1.0 - hole_) * 0.55; }
      // Feiner Schlick bleibt nur in Mulden und auf wirklich Flachem liegen, das Körnige schaut heraus
      Skin d = skin(SAND, p * 1.3, sides); float lies = smoothstep(0.92, 1.08, up_ * 0.80 + nw.y * 0.10 + 0.55 * (0.5 - high) * (1.0 - turf) + 0.45 * (low_.b - 0.5) + 0.35 * (mid_.a - 0.5) + 0.35 * dent_); col = mix(col, d.color * 0.70, lies * 0.80); slope_ = mix(slope_, d.slope, lies * 0.6);
      col *= 1.0 - 0.62 * dent_ * (1.0 - 0.5 * lies);
      // Ganz nah: poröser Kalk mit Krümeln, Nadelstichen und hellen Splittern. Von weitem kostet das nichts
      { float step_ = max(length(dFdx(p)), length(dFdy(p))), close_ = smoothstep(0.0026, 0.0010, step_); if (close_ > 0.0) {
        vec4 crumb = speck(p * 21.0 + 0.3, sides), dust_ = speck(p.zxy * 57.0, sides.zxy), pin_ = speck(p.yzx * 17.0 + (tiny_.xyz + low_.xyz * 2.0 + crumb.xyz) * 0.35, sides.yzx); float hole_ = smoothstep(0.60, 0.70, pin_.a) * smoothstep(0.44, 0.58, tiny_.b * 0.5 + low_.b * 0.5) * (1.0 - 0.6 * lies), chip_ = smoothstep(0.66, 0.74, dust_.b);
        col *= mix(1.0, (0.52 + 0.62 * crumb.a + 0.36 * dust_.a) * (1.0 - 0.60 * hole_), close_); col = mix(col, vec3(0.34, 0.31, 0.26), chip_ * 0.42 * close_); slope_ += ((crumb.xyz - 0.5) * 1.25 + (dust_.xyz - 0.5) * 0.80) * close_; } }
      diffuseColor.rgb = col * mix(vec3(1.0), clamp(diffuseColor.rgb / 0.10, 0.6, 1.5), 0.35); nw = normalize(nw + vTurned * slope_ * 1.45); roughnessFactor = mix(0.93, 0.70, crust * (1.0 - lies)); metalnessFactor = 0.0; }`;
const dress = (layer, scale, own, deep) => `dress(${layer}, ${scale}, ${own}, ${deep}, diffuseColor, nw, roughnessFactor, high);`;

/** Lebende Korallen: Kelch neben Kelch, jeder mit Wulst und dunkler Mitte, darin die eingezogenen Arme. Das Gewebe ist braun von seinen Algen, erst die jungen Spitzen sind hell und farbig */
const POLYPS = (size, tips) => `{ vec2 q = sides.x > max(sides.y, sides.z) ? stuck.zy : sides.y > sides.z ? stuck.xz : stuck.xy; q /= ${size.toFixed(4)}; float wide_ = max(length(dFdx(stuck)), length(dFdy(stuck))) / ${size.toFixed(4)}, seen_ = smoothstep(0.75, 0.20, wide_);
    vec3 base_ = diffuseColor.rgb; float light_ = dot(base_, vec3(0.30, 0.55, 0.15)); float tip_ = ${tips ? 'smoothstep(0.62, 0.97, vTip)' : '0.0'}, kind_ = texture2D(tRock, stuck.xz * 0.13 + 0.3).a;
    vec3 brown_ = light_ * mix(vec3(1.36, 0.94, 0.50), vec3(1.10, 1.02, 0.62), smoothstep(0.42, 0.58, kind_)); diffuseColor.rgb = mix(brown_, base_, 0.66 + 0.20 * tip_) * 1.22; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.58, 0.56) * (0.45 + light_) + base_ * 0.35, tip_ * 0.62);
    if (seen_ > 0.0) { vec2 at = floor(q), best = vec2(9.0), mine = vec2(0.0); float near_ = 9.0, dice = 0.0;
      for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 c = at + vec2(x, y), h = fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453); vec2 d = c + 0.24 + 0.52 * h - q; float l = dot(d, d); if (l < near_) { near_ = l; mine = d; dice = h.x; } }
      near_ = sqrt(near_); float rim_ = smoothstep(0.50, 0.30, near_) * smoothstep(0.12, 0.27, near_), cup_ = smoothstep(0.22, 0.10, near_), arms_ = 0.5 + 0.5 * cos(atan(mine.y, mine.x) * 6.0 + dice * 6.0), slope_ = (smoothstep(0.50, 0.40, near_) - 1.9 * smoothstep(0.28, 0.17, near_)) * step(near_, 0.5);
      vec2 up_ = mine / max(near_, 1e-3) * slope_ * -0.55 * seen_; vec3 lean_ = sides.x > max(sides.y, sides.z) ? vec3(0.0, up_.y, up_.x) : sides.y > sides.z ? vec3(up_.x, 0.0, up_.y) : vec3(up_, 0.0); nw = normalize(nw + vTurned * lean_);
      diffuseColor.rgb *= mix(1.0, (0.82 + 0.36 * rim_) * (1.0 - 0.42 * cup_ * (0.65 + 0.35 * arms_)) * (0.90 + 0.22 * dice), seen_); diffuseColor.rgb += seen_ * rim_ * arms_ * 0.05 * (base_ + 0.10); }
    totalEmissiveRadiance += diffuseColor.rgb * vec3(0.080, 0.075, 0.080) * (0.55 + 0.45 * nw.y) * (1.0 - vWear.x) * uDim; roughnessFactor = 0.62 + 0.2 * kind_; }`;
/** Blätter unter Wasser: glatt und ledrig, mit Runzeln, das Licht scheint hindurch */
const LEAF = `{ float a_ = texture2D(tRock, stuck.xy * vec2(3.1, 0.7) + stuck.z * 1.7).a, b_ = texture2D(tRock, stuck.zy * 11.0 + stuck.x * 7.0).a; diffuseColor.rgb *= (0.62 + 0.32 * a_ + 0.22 * b_) * vec3(1.02, 0.90, 0.86); nw = normalize(nw + (vec3(a_, b_, a_ * b_ * 2.0) - 0.5) * 0.25); roughnessFactor = 0.40 + 0.35 * b_; high = a_; }`;

/** Seegras von nahem: feine Längsadern, eine Mittelrippe, zum Rand hin dünner, dazu braune Stellen und Kalkpünktchen. vWear.z = quer über das Blatt, vWear.y = am Blatt hinauf */
/** Abgestorbener Korallenast: ausgebleichter Kalk mit den leeren Kelchen, in denen die Polypen saßen, abgerieben, fleckig von Algen */
const RUBBLE = `{ vec3 cup_, dust_; float seen_ = smoothstep(0.050, 0.016, length(fwidth(vRaw))), near_ = smoothstep(0.012, 0.004, length(fwidth(vRaw))), one_ = grains(vRaw * 12.5 + 3.0, cup_), two_ = grains(vRaw * 58.0, dust_), film_ = texture2D(tRock, vRaw.xz * 0.9 + vRaw.y * 0.7 + vStick.xz).a, spot_ = texture2D(tRock, vRaw.zy * 4.1 + vRaw.x * 3.0).a;
  vec3 col_ = diffuseColor.rgb * (0.62 + 0.55 * spot_); col_ = mix(col_, dot(col_, vec3(0.3, 0.55, 0.15)) * vec3(0.72, 0.70, 0.40), smoothstep(0.44, 0.66, film_) * 0.65); col_ = mix(col_, col_ * vec3(0.98, 0.70, 0.74), smoothstep(0.60, 0.72, spot_) * 0.5);
  float pit_ = smoothstep(0.31, 0.17, one_) * seen_, wall_ = smoothstep(0.20, 0.31, one_) * smoothstep(0.47, 0.35, one_) * seen_, star_ = 0.5 + 0.5 * cos(atan(cup_.y + cup_.x * 0.3, cup_.z + cup_.x * 0.4) * 12.0);
  col_ *= (1.0 - pit_ * (0.74 - 0.26 * star_)) * (1.0 + 0.22 * wall_) * mix(1.0, 0.70 + 0.62 * smoothstep(0.55, 0.15, two_), near_); diffuseColor.rgb = col_;
  nw = normalize(nw + vTurned * (cup_ * (wall_ * 1.5 - pit_ * 2.2) + dust_ * near_ * 0.75)); roughnessFactor = 0.95; high = spot_; }`;
/** Haut eines Seesterns: helle Kalkstacheln, darum herum Körnchen an Körnchen, dazwischen weiche dunkle Haut mit Kiemenbläschen */
const STAR = `{ vec3 push_, small_; float close_ = smoothstep(0.0030, 0.0009, length(fwidth(vRaw))), blotch_ = texture2D(tRock, vRaw.xz * 3.1 + vRaw.y).a, fine_ = texture2D(tRock, vRaw.zx * 41.0 + vRaw.y * 13.0).a, one_ = grains(vRaw * vec3(92.0, 60.0, 92.0) + 5.0, push_), two_ = grains(vRaw * vec3(290.0, 230.0, 290.0) + 9.0, small_), top_ = smoothstep(-0.15, 0.35, vWorldNormal.y);
  float knob_ = smoothstep(0.46, 0.34, one_) * top_, ring_ = smoothstep(0.62, 0.50, one_) * (1.0 - knob_), bead_ = smoothstep(0.54, 0.34, two_) * (1.0 - knob_), lum_ = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15)); vec3 base_ = diffuseColor.rgb * (0.62 + 0.75 * blotch_);
  vec3 skin_ = base_ * mix(vec3(0.42, 0.34, 0.36), vec3(1.0), bead_) * (0.80 + 0.40 * fine_); skin_ = mix(skin_, base_ * 1.05 + lum_ * vec3(0.36, 0.26, 0.16), bead_ * (0.22 + 0.55 * ring_)); skin_ = mix(skin_, base_ * 0.35 + (0.05 + lum_) * vec3(1.55, 1.28, 0.98) * (0.75 + 0.5 * fine_) * (0.70 + 0.30 * smoothstep(0.40, 0.10, one_)), knob_ * 0.86);
  diffuseColor.rgb = mix(base_ * 0.92, skin_, close_); nw = normalize(nw + vTurned * (push_ * knob_ * 1.7 + small_ * bead_ * 0.85) * close_); totalEmissiveRadiance *= 1.0 - 0.4 * close_; }`;
const BLADE = `{ float u_ = vWear.z, t_ = vWear.y, seen_ = smoothstep(0.075, 0.018, fwidth(u_)), own_ = texture2D(tRock, floor(vStick.xz * 37.0) * 0.137).a, vein_ = 0.5 + 0.5 * cos(u_ * 56.55), grain_ = texture2D(tRock, vec2(u_ * 0.055 + own_, t_ * 0.55 + own_ * 3.0)).a, spot_ = texture2D(tRock, vec2(u_ * 0.030 + own_ * 5.0, t_ * 0.85 + own_)).b, dot_ = texture2D(tRock, vec2(u_ * 0.16 + own_ * 2.0, t_ * 5.2)).a, rib_ = exp(-pow((u_ - 0.5) / 0.055, 2.0));
  diffuseColor.rgb *= 1.0 + seen_ * (0.26 * (vein_ - 0.5) - 0.30 * rib_ + 0.75 * (grain_ - 0.5)); diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(0.4, 0.5, 0.1)) * vec3(1.15, 0.72, 0.36), smoothstep(0.56, 0.74, spot_ + 0.08 * t_) * 0.50);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.29, 0.23) * (0.7 + 0.5 * dot_), smoothstep(0.66, 0.74, dot_ * 0.80 + spot_ * 0.20 + 0.04 * t_) * smoothstep(0.30, 0.8, t_) * 0.45); roughnessFactor = mix(0.38, 0.62, grain_); nw = normalize(nw + (texture2D(tRock, vec2(u_ * 0.10 + own_, t_ * 1.6)).xyz - 0.5) * 0.5 * seen_); }`;
const CLEAR = 5.6;   // Radius, der für das Spielfeld frei bleibt (bei Skalierung 1)
const WRECK = BERTHS[0].at, STATION = [4.05, -9.75];
// Hier wächst nichts: U-Boot mit seinem Hof, Station, Sicht der Kamera von vorn (x, z, Radius)
// Hier wohnen Tiere (siehe residents.js), dort räumen Korallen, Gras und Steine den Platz (x, z, Radius)
const ANEMONES = [[2.0, -5.5, 1.35], [-5.75, -3.5, 1.2], [6.35, -0.9, 1.45]];   // mit Clownfischen (x, z, Größe)
const HOMES = [...ANEMONES.map(([x, z]) => [x, z, 0.75]), [5.35, -5.7, 1.25], [7.45, -4.55, 1.25], [7.90, -1.95, 1.7], [6.5, -5.35, 1.3], [7.05, -3.75, 1.05], [8.05, -3.65, 1.65], [3.95, -6.45, 1.3], [4.0, -5.05, 0.9], [5.0, -13.7, 1.8], [4.7, -12.4, 1.3], [6.2, -2.74, 0.9], [6.0, -3.9, 0.9], [-5.75, -1.9, 0.65], [4.8, 3.0, 0.55], [5.5, 2.95, 0.55], [6.0, 3.1, 0.55], [-5.2, 1.2, 0.5], [-5.7, 1.05, 0.5], [-6.1, 1.15, 0.55], [4.9, -4.3, 0.3], [7.4, -10.4, 0.3]];
const PLOT = [[STATION[0] - 2.3, STATION[1] + 0.9, 1.5], [...STATION, 2.6], [STATION[0] + 2.4, STATION[1] + 0.9, 1.7], [STATION[0] + 0.2, STATION[1] + 1.9, 1.5]];   // auf dem Bauplatz der Station wächst auch nichts
const VIEW = [[-5.6, -5.3, 1.9], [-3.1, -5.1, 1.9], [-1.0, -6.1, 1.3], [0.4, -7.6, 1.0]];   // vor der Meridian wächst nichts Hohes, sonst verdeckt es sie
const LANE = [[6.7, 8.9, 2.0]];   // hier gleitet die Kamera im Hauptmenü entlang, ein Blatt vor der Linse wäre ein riesiger Zacken im Bild
const KEEP = [[...WRECK, 3.4], [WRECK[0] - 0.9, WRECK[1] + 2.4, 2.1], [WRECK[0] + 2.0, WRECK[1] + 2.9, 1.9], [WRECK[0] + 4.4, WRECK[1] + 1.8, 1.4], [5.0, -10.6, 3.9], [0, 13, 4.5], [-9.5, -10, 1.6], [-12, -8.4, 1.2], [10.5, -13, 1.8]];
// Hier steht etwas: der Hof mit dem neuen Liegeplatz, Lager und Geräte rund ums Feld bei jeder Feldgröße [links, hinten, rechts, vorn]. Was dort wachsen würde, rückt nach außen
const USED = [[0.8, -13.2, 6.2, -9.0], [-9.6, -6.95, -5.8, -6.2], [-1.0, -13.4, 1.0, -12.0], [1.45, -13.5, 2.05, -12.9], [-5.9, -8.4, 3.45, -4.6], [-7.2, -12.0, 0.2, -8.4], [-0.3, -11.7, 1.2, -10.2], [-4.75, -4.7, 4.5, 4.0], [4.4, -3.2, 5.55, 2.1], [-5.35, -0.6, -4.7, 0.05], [5.5, 0.9, 6.7, 1.8]];
const dummy = new T.Object3D();
const smooth = T.MathUtils.smoothstep, clamp = T.MathUtils.clamp;
const standard = (o) => new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, ...o });

/** Wo etwas Schweres steht, ist der Sand eben: [x, z, Drehung, halbe Länge, halbe Tiefe, Stelle, deren Höhe gilt]. Sonst schwebten Beine und Steine auf der einen Seite und steckten auf der anderen im Grund */
const LEVEL = [[...BERTHS[1].at, BERTHS[1].turn, 2.15, 1.27, -3.6, -9.8], [-1.78, -7.05, 0.08, 1.12, 0.70, 0.75, -7.25], [-4.72, -6.25, 0.04, 1.20, 0.80, -5.15, -7.30], [-4.25, -7.60, 0.05, 0.55, 0.42, -5.15, -7.30], [-5.15, -7.30, -0.22, 0.45, 0.45],
  [-7.05, -6.55, -0.08, 0.95, 0.30], [-9.35, -6.65, -0.05, 0.95, 0.30], [-2.25, -8.24, -0.10, 1.00, 0.30, -2.25, -8.0], [-5.70, -8.28, -0.27, 1.00, 0.32, -5.15, -7.30], [-2.58, -5.60, 0, 0.70, 0.45, 0, -5.7], [0.45, -11.0, -0.12, 0.80, 0.56, 0.45, -10.95], [0.35, -9.70, 0, 0.32, 0.32, 0.35, -10.0], [1.75, -13.2, 0, 0.45, 0.45],
  [-0.30, -5.80, 0, 1.60, 0.85, 0, -5.7], [0.75, -7.25, 0, 2.45, 0.65, 0.75, -7.25], [-0.85, -7.90, 0, 0.45, 0.30, 0.75, -7.25]].map(([x, z, turn, a, b, u = x, v = z]) => [x, z, Math.cos(turn), Math.sin(turn), a, b, wild(u, v)]);
export function height(x, z) {
  const h = wild(x, z); if (x < -11 || x > 4 || z < -14.5 || z > -4.2) return h;
  let sum = h, all = 1; for (const [cx, cz, c, s, a, b, flat] of LEVEL) { const dx = x - cx, dz = z - cz, far = Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - a), Math.max(0, Math.abs(dx * s + dz * c) - b)); if (far < 0.9) { const w = (1 - far / 0.9) / (far + 1e-4); sum += flat * w; all += w; } }
  return sum / all;
}
/** Der Meeresboden, wie ihn die Strömung geformt hat */
function wild(x, z) {
  const r = Math.hypot(x, z), out = smooth(r, CLEAR, CLEAR + 12);
  const hills = Math.sin(x * 0.23 + 1) * Math.cos(z * 0.19) * 0.9 + Math.sin(x * 0.07 - z * 0.09) * 1.6
    + Math.sin(x * 0.51 + z * 0.33) * Math.sin(z * 0.47 - x * 0.2) * 0.45;
  const small = Math.sin(x * 0.9 + Math.sin(z * 0.7)) * Math.sin(z * 0.8) * 0.09 + Math.sin(x * 1.9 - z * 1.3) * 0.025;
  const ridge = smooth(r, 22, 42) * (2.5 + 5 * Math.max(0, Math.sin(Math.atan2(z, x) * 3 + 0.6) * Math.sin(r * 0.16)));
  return -0.55 + hills * out + small * smooth(r, 2, 8) + Math.max(0, r - 16) * 0.06 + ridge;
}

/** Höhenkarte des Meeresgrunds für die Shader (above() in shaders.js): Daran erkennt jedes Ding, wo es im Sand steckt */
export function groundMap(n = 640) {
  const data = new Uint16Array(n * n);
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++) data[k++] = T.DataUtils.toHalfFloat(height(((i + 0.5) / n - 0.5) * GROUND_SPAN, ((j + 0.5) / n - 0.5) * GROUND_SPAN));
  return Object.assign(new T.DataTexture(data, n, n, T.RedFormat, T.HalfFloatType), { minFilter: T.LinearFilter, magFilter: T.LinearFilter, needsUpdate: true });
}

const TAKEN = [], widest = (g) => { const p = g.attributes.position; let far = 0; for (let i = 0; i < p.count; i++) if (p.getY(i) > -0.02) far = Math.max(far, Math.hypot(p.getX(i), p.getZ(i))); return far; };
/** Nichts Festes wächst durch etwas anderes hindurch: rückt dummy in einer Spirale zur Seite, bis genug Platz ist. r: sein halber Durchmesser */
function settle(r, near, free) {
  const { x, z } = dummy.position, fits = (px, pz) => TAKEN.every(([ox, oz, or]) => Math.hypot(px - ox, pz - oz) > (r + or) * 0.92);
  for (let k = 0; k < 220; k++) {
    const a = k * 2.39996, d = 0.055 * Math.sqrt(k) * (1 + r), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    if (k && (Math.hypot(px, pz) < near || KEEP.some(([kx, kz, q]) => Math.hypot(px - kx, pz - kz) < q * free)) || !fits(px, pz)) continue;
    dummy.position.set(px, dummy.position.y + height(px, pz) - height(x, z), pz); break;
  }
  TAKEN.push([dummy.position.x, dummy.position.z, r]);
}

/** Verteilt Instanzen im Ring um das Spielfeld. `clump` bildet Grüppchen. */
function scatter(mesh, count, near, far, rnd, place, { clump = 0, spread = 1, free = 1, start = 0, arc = [0, Math.PI * 2], solid = 0, fixed = false } = {}) {
  let cx = 0, cz = 0; const wide = solid && widest(mesh.geometry) * solid;
  for (let i = start; i < count; i++) {
    let x, z, tries = 0;
    do {
      if (!clump || i % clump === 0 || tries > 8) {
        const a = arc[0] + rnd() * (arc[1] - arc[0]), r = near + (far - near) * Math.pow(rnd(), 1.3);
        cx = x = Math.cos(a) * r; cz = z = Math.sin(a) * r;
      } else {
        const a = rnd() * 6.28, r = Math.sqrt(rnd()) * spread;
        x = cx + Math.cos(a) * r; z = cz + Math.sin(a) * r;
      }
    } while (tries++ < 30 && (Math.hypot(x, z) < near || KEEP.some(([kx, kz, r]) => Math.hypot(x - kx, z - kz) < r * free)));
    dummy.position.set(x, height(x, z), z);
    dummy.rotation.set(0, rnd() * 6.28, 0);
    dummy.scale.setScalar(1);
    place(dummy, i, Math.hypot(x, z));
    if (wide && fixed) TAKEN.push([dummy.position.x, dummy.position.z, wide * Math.max(dummy.scale.x, dummy.scale.z)]);
    else if (wide) settle(wide * Math.max(dummy.scale.x, dummy.scale.z), near, free);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.frustumCulled = false;
  return mesh;
}

/** Zeichnet nur die Instanzen, die im Bild sind. `since` je Instanz: ab welchem Bewuchs (0 bis 1, siehe grow) sie da ist. Was neu ist, wächst heran. */
class Crowd {
  constructor(mesh) {
    this.mesh = mesh;
    this.count = mesh.count;
    this.matrices = mesh.instanceMatrix.array.slice();
    this.colors = mesh.instanceColor?.array.slice();
    this.last = new Uint16Array(this.count);
    this.shown = -1;
    this.since = mesh.userData.since;
    this.alive = mesh.userData.alive;   // wächst: Tang, Gras, Korallen. Steine liegen schon immer da
    this.size = new Float32Array(this.count).fill(1); this.wide = new Float32Array(this.count).fill(1);   // Höhe und Breite: Im Zeitraffer des Films streckt sich alles erst und wird dann kräftig
    this.away = Float32Array.from({ length: this.count }, (_, i) => Math.hypot(this.matrices[i * 16 + 12], this.matrices[i * 16 + 14] - 9));   // so weit weg vom üblichen Platz der Kamera
    this.first = Float32Array.from({ length: this.count }, (_, i) => { const x = this.matrices[i * 16 + 12], z = this.matrices[i * 16 + 14]; return -0.94 + 0.62 * clamp(0.5 + 0.30 * Math.sin(x * 0.9 + 1.3 * Math.sin(z * 0.6)) + 0.30 * Math.sin(z * 1.1 - x * 0.4 + 2) + 0.35 * (((i * 0.618) % 1) - 0.5), 0, 1); });   // Leben kommt in Inseln, die zusammenwachsen
    mesh.geometry.computeBoundingSphere();
    const { center, radius } = mesh.geometry.boundingSphere, m = new T.Matrix4(); this.near = [];
    this.spheres = Array.from({ length: this.count }, (_, i) => {
      m.fromArray(this.matrices, i * 16);
      return new T.Sphere(center.clone().applyMatrix4(m), radius * m.getMaxScaleOnAxis() + 0.5);
    });
  }

  /** level: wie dicht das Riff bewachsen ist, 0 bis 1. reach: bis wohin schwache Rechner Pflanzen zeigen */
  grow(level, reach = 1e3) {
    if (!this.since || (level === this.level && (reach === this.reach || !this.alive))) return;
    this.level = level; this.reach = reach;
    for (let i = 0; i < this.count; i++) {
      const before = this.first[i];   // unter null: das Meer, bevor es das alte Boot überwachsen hat, siehe prologue.js
      this.size[i] = this.since[i] > 0 ? smooth(level, this.since[i] - 0.05, this.since[i]) : this.alive && level < 0 ? smooth(level, before, before + 0.24) : 1;
      this.wide[i] = this.alive && level < 0 && !(this.since[i] > 0) ? 0.35 * this.size[i] + 0.65 * smooth(level, before + 0.05, before + 0.32) : this.size[i];
      if (this.alive && reach < 100) { const near = 1 - smooth(this.away[i], reach * 0.82, reach); this.size[i] *= near; this.wide[i] *= near; }
    }
    this.shown = -1;
  }

  /** Stufe „Tiefsee“: Was nah ist, bekommt die feine Form, dahinter kommt die mittlere und ganz weit weg die alte */
  refine(forms, on) {
    const { form, forms: own, reach = [6.5, 17] } = this.mesh.userData, names = own ?? form;
    if (!names) return;
    if (on && !this.near.length) {
      // Mehrere Sorten wechseln sich ab, jede hat ihre Entfernungen. Bei dem, was es nur hier gibt, ist die Reihe schon fertig
      const kinds = own ? [own] : names.map((name) => [name, ...(forms[`${name}-s`] ? [`${name}-s`] : [])]);
      this.kinds = kinds.length;
      kinds.forEach((list, kind) => list.forEach((name, step) => {
        const mesh = new T.InstancedMesh(forms[name], this.mesh.material, this.count); mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(this.count * 3), 3);
        mesh.count = 0; mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.castShadow = this.mesh.castShadow || Boolean(this.mesh.userData.cast) || this.mesh.userData.sturdy && step === 0; mesh.name = name;
        this.near.push({ mesh, kind, from: step ? reach[step - 1] : 0, to: reach[Math.min(step, reach.length - 1)] * (list.length === 1 && !own ? 1.6 : 1), last: new Uint16Array(this.count), shown: -1 }); this.mesh.parent.add(mesh);
      }));
    }
    // Die Strömung kommt für alle aus derselben Richtung: Jeder Tang weht mit nur wenig Abweichung dorthin
    if (!this.stream && this.mesh.userData.kelp) {
      this.stream = this.matrices.slice(); const m = new T.Matrix4(), at = new T.Vector3(), turn = new T.Quaternion(), size = new T.Vector3(), up = new T.Vector3(0, 1, 0), own_ = 0.7 + Number(names[0].at(-1)) - 1;
      for (let i = 0; i < this.count; i++) { m.fromArray(this.matrices, i * 16).decompose(at, turn, size); turn.setFromAxisAngle(up, own_ + 0.35 + 0.45 * Math.sin(i * 7.3) + 0.25 * Math.sin(at.x * 0.3)); m.compose(at, turn, size).toArray(this.stream, i * 16); }
    }
    // Echte Korallen leuchten nicht wie frisch gestrichen: ein Schuss Braun und Oliv, aus dem die Farbe herausschaut
    if (!this.muted && this.colors) { this.muted = this.colors.slice(); if (this.alive && !own) for (let i = 0, keep = names[0] === 'sponge' ? 0.32 : 0.5; i < this.count; i++) { const c = this.muted, k = i * 3, l = c[k] * 0.32 + c[k + 1] * 0.55 + c[k + 2] * 0.13, warm = (i * 0.618) % 1; [0.30 + 0.12 * warm, 0.24, 0.13].forEach((v, j) => { c[k + j] = c[k + j] * keep + (l * 1.25 * v / 0.25) * (1 - keep); c[k + j] *= 1.45; }); } }
    this.fine = on; this.shown = -1; for (const t of this.near) { t.shown = -1; if (!on) t.mesh.visible = false; }
  }

  /** zoom: unter 1, wenn die Kamera näher heranholt als im Spiel */
  update(frustum, eye, zoom = 1) {
    if (!this.fine) { if (!this.mesh.userData.lush) this.fill(this, this.mesh, frustum, () => true); else this.mesh.visible = false; return; }
    this.far ??= new Float32Array(this.count);
    for (let i = 0; i < this.count; i++) this.far[i] = (this.spheres[i].center.distanceTo(eye) - this.spheres[i].radius * 0.6) * zoom / (this.mesh.userData.large ? Math.max(1, this.spheres[i].radius * 0.55) : 1);
    const most = Math.max(...this.near.map((t) => t.to));
    for (const t of this.near) this.fill(t, t.mesh, frustum, (i) => i % this.kinds === t.kind && this.far[i] >= t.from && this.far[i] < t.to);
    if (this.mesh.userData.lush) this.mesh.visible = false; else this.fill(this, this.mesh, frustum, (i) => this.far[i] >= most);
  }

  fill(note, mesh, frustum, fits) {
    let n = 0, same = true;
    for (let i = 0; i < this.count; i++) {
      if (!this.size[i] || !fits(i) || !frustum.intersectsSphere(this.spheres[i])) continue;
      if (note.last[n] !== i) { note.last[n] = i; same = false; }
      n++;
    }
    if (same && n === note.shown) return;
    note.shown = mesh.count = n;
    mesh.visible = n > 0;
    const { instanceMatrix, instanceColor } = mesh, placed = this.fine && this.stream || this.matrices;
    for (let k = 0; k < n; k++) {
      const i = note.last[k];
      for (let j = 0; j < 16; j++) instanceMatrix.array[k * 16 + j] = placed[i * 16 + j] * (j > 11 ? 1 : j > 3 && j < 8 ? this.size[i] : this.wide[i]);
      if (instanceColor) for (let j = 0; j < 3; j++) instanceColor.array[k * 3 + j] = (this.fine ? this.muted : this.colors)[i * 3 + j];
    }
    instanceMatrix.needsUpdate = true;
    if (instanceColor) instanceColor.needsUpdate = true;
  }
}
const frustum = new T.Frustum(), view = new T.Matrix4();

// Pflanzen wiegen sich in der Strömung; `k` ist die Stärke
const sway = (k, head = '') => /* glsl */`
  { float h = position.y; vec3 root = vec3(instanceMatrix[3]);
    float gust = sin(uTime * 0.7 + root.x * 0.45 + root.z * 0.3) + 0.45 * sin(uTime * 1.9 + root.x * 1.7 + h * 2.0);
    transformed.x += gust * ${k} * h * h; transformed.z += cos(uTime * 0.6 + root.z * 0.5 + h * 1.1) * ${k} * 0.7 * h * h;
    vec2 away = root.xz - uGust.xy; float far = dot(away, away); if (uGust.w != 0.0) transformed.xz += normalize(transpose(mat3(instanceMatrix)) * vec3(away.x, 0.001, away.y)).xz * uGust.w * exp(-far / 14.0) * min(${k} * 5.0 * h * h, 0.25 * h); }
  ${head}`;
const TIP = { vertexHead: 'varying float vTip;', fragmentHead: 'varying float vTip;' };

/**
 * Schiebt einen Punkt weich um Hindernisse herum: eiförmige Körper { at, r, turn, k }, k = wie sehr sie gerade da sind.
 * Je weiter weg, desto weniger ändert sich, deshalb gibt es nirgends einen Sprung.
 */
export function around(p, solids, margin = 0, sharp = 4) {
  for (const { at, r, turn = 0, k = 1 } of solids) {
    if (!k) continue;
    const x = p[0] - at[0], y = p[1] - at[1], z = p[2] - at[2], most = 2.5 * (Math.max(r[0], r[1], r[2]) + margin);
    if (x * x + y * y + z * z > most * most) continue;   // viel zu weit weg
    const c = Math.cos(turn), s = Math.sin(turn);
    const a = (x * c - z * s) / (r[0] + margin), b = y / (r[1] + margin), e = (x * s + z * c) / (r[2] + margin), q = Math.max(1e-6, a * a + b * b + e * e);   // läuft für jeden Fisch in jedem Bild, deshalb ohne hypot und Potenzen
    if (q > 6.25) continue;
    const d = Math.sqrt(q), f = 1 + ((sharp === 4 ? Math.sqrt(Math.sqrt(q * q + 1)) : (d ** sharp + 1) ** (1 / sharp)) / d - 1) * k;
    p[0] = at[0] + x * f; p[1] = at[1] + y * f; p[2] = at[2] + z * f;
  }
  return p;
}

const TWICE = Math.PI * 4;
/** Haut des Seesterns: Körner blass, dazwischen dunkler und satter, Arme zur Spitze hin heller, nur ganz unten etwas Sand */
const STARRY = ` { float fleck_ = texture2D(tRock, vRaw.xz * 5.0 + vRaw.y).a, small_ = texture2D(tRock, vRaw.xz * 21.0 + vRaw.y * 9.0).a, out_ = smoothstep(0.03, 0.19, length(vRaw.xz)), top_ = smoothstep(0.0, 0.7, vWorldNormal.y); vec3 own_ = diffuseColor.rgb; float l_ = dot(own_, vec3(0.30, 0.59, 0.11));
      vec3 rich_ = mix(vec3(l_), own_, 1.10) * vec3(0.46, 0.40, 0.36); diffuseColor.rgb = max(mix(rich_, mix(vec3(l_), own_, 0.45) * vec3(0.62, 0.52, 0.42), 0.55 * smoothstep(0.52, 0.70, fleck_) + 0.25 * out_), 0.0) * mix(0.60, 1.30, small_);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.42, 0.36, 0.40), smoothstep(0.50, 0.36, fleck_) * top_ * 0.8); roughnessFactor = 0.52 + 0.25 * small_; metalnessFactor = 0.0; nw = normalize(nw + vTurned * (texture2D(tRock, vRaw.xz * 34.0).xyz - 0.5) * 0.18);
      float grit_ = texture2D(tRock, vWorld.xz * 5.1).a, root_ = smoothstep(0.0080, 0.0015, vRaw.y - 0.005 * (grit_ - 0.4)) * 0.92; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.24, 0.225, 0.19) * (0.6 + 0.8 * small_), root_); }`;
export class Environment {
  constructor(scene) {
    this.group = new T.Group();
    scene.add(this.group);
    const rnd = random(11);
    this.lanes = []; this.due = new Set();   // Bahnen der Tiere, siehe lanes.js
    this.movers = [];            // Boote, die sich gerade bewegen, siehe prologue.js: Alle Tiere machen ihnen Platz
    this.hulls = [];             // der große Wal, siehe wonders.js, ihm auch
    this.solids = [];            // woran Fische vorbeischwimmen und wovor die Kamera ausweicht, siehe around()
    this.sky(scene);
    this.ground();
    this.rocks(rnd);
    this.plants(rnd);
    this.reef(rnd);
    for (const mesh of this.group.children.filter((m) => m.isInstancedMesh)) {
      const since = mesh.userData.since ??= new Float32Array(mesh.count), m = mesh.instanceMatrix.array;
      this.clear(mesh);
      for (let i = mesh.userData.keep ?? 0; i < mesh.count; i++) if ([...HOMES, ...PLOT, ...(mesh.userData.tall ? VIEW : []), ...(mesh.userData.kelp ? LANE : [])].some(([x, z, r]) => Math.hypot(m[i * 16 + 12] - x, m[i * 16 + 14] - z) < r)) since[i] = 9;
    }
    this.crowds = this.group.children.filter((m) => m.isInstancedMesh).map((m) => new Crowd(m));
    this.garden = this.goal = null;
    this.lush = 1; this.reach = 1e3; this.crowd = 1;   // auf schwachen Rechnern wächst das Riff nicht so dicht und nicht so weit, und die Schwärme sind kleiner. Das setzt scene.js
    this.now = { reach: 1e3, crowd: 1, lush: null };
    this.chimneys();
    this.wreck();
    this.nook();
    this.fish(rnd);
    this.giants();
    this.jellies(rnd);
    this.snow(rnd);
  }

  /** Zeichnet nur, was diese Kamera sieht, und so fein, wie es für sie nötig ist */
  look(camera) {
    camera.updateMatrixWorld();
    this.skyMesh.position.copy(camera.position);
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(this.group.matrixWorld));
    const eye = this.eye ??= new T.Vector3(); this.group.worldToLocal(eye.copy(camera.position));
    const zoom = Math.min(1, 3.27 / camera.projectionMatrix.elements[5]);
    for (const c of this.crowds) c.update(frustum, eye, zoom);
    this.flock?.step(uniforms.uTime.value, Math.min(0.1, Math.max(0, uniforms.uTime.value - (this.seen ?? 0))), eye, frustum); this.seen = uniforms.uTime.value;
  }

  /** Stufe „Tiefsee“ an oder aus. forms: siehe sculpt.js */
  refine(forms, on) {
    this.forms ??= forms;
    if (on && !this.wild) {
      this.wild = true;
      const big = this.crowds.filter((c) => c.mesh.userData.large).map((c) => ({ matrices: c.matrices, count: c.count, form: c.mesh.userData.form[0] }));
      const list = lush(forms, { height, clear: CLEAR, used: (x, z) => USED.some(([a, b, c, d]) => x > a - 0.2 && x < c + 0.2 && z > b - 0.2 && z < d + 0.2), rocks: big, stone: this.group.children.find((m) => m.userData.large).material, coral: this.coral, rubble: seaMaterial(standard({ roughness: 0.92 }), { relief: true, silt: '0.15', fragmentHead: GRAINS, skin: RUBBLE }), free: (x, z) => !KEEP.some(([kx, kz, r]) => Math.hypot(x - kx, z - kz) < r * 0.6) });
      for (const mesh of list) { this.group.add(mesh); const c = new Crowd(mesh); c.level = undefined; this.crowds.push(c); }
      this.crisp = this.vents.map((v) => ({ mesh: v.mesh, old: v.mesh.geometry, form: 'chimney' }));
    }
    for (const c of this.crowds) c.refine(forms, on);
    this.meridian.refine(on);
    if (on && !this.bed.fine) this.tend(forms);
    this.bed.reef.visible = !on; if (on) this.bed.crags ??= this.bed.rough(); this.bed.stones.geometry = on ? this.bed.crags : this.bed.plain; for (const mesh of this.bed.fine ?? []) mesh.visible = on;
    this.species(on);
    if (on) this.flock ??= new Flock(this.group, this.crowds, this.kinds[0].material, (x, z) => ![...USED.map(([a, b, c, d]) => [(a + c) / 2, (b + d) / 2, Math.max(c - a, d - b) / 2]), [STATION[0], STATION[1], 3.2]].some(([a, b, r]) => Math.hypot(x - a, z - b) < r));
    this.flock?.show(on);
    for (const { mesh, old, form } of this.crisp ?? []) mesh.geometry = on ? forms[form] : old;
    if (on && !this.fumes) this.group.add(this.fumes = plume(this.vents)); if (this.fumes) this.fumes.visible = on;
  }

  /** Räumt die belegten Plätze: Pflanzen und Steine rücken vom Feld weg nach außen, bis nichts mehr im Weg ist. Kies darf bleiben, er liegt im Sand. */
  clear(mesh) {
    const m = mesh.instanceMatrix.array, g = mesh.geometry, all = [...HOMES, ...PLOT, ...(mesh.userData.tall ? VIEW : [])];
    g.computeBoundingBox();
    const wide = Math.max(g.boundingBox.max.x, -g.boundingBox.min.x, g.boundingBox.max.z, -g.boundingBox.min.z) * 0.85;
    if (mesh.count === 900) return;
    for (let i = mesh.userData.keep ?? 0; i < mesh.count; i++) {
      const o = i * 16, r = wide * Math.hypot(m[o], m[o + 1], m[o + 2]), used = (x, z) => USED.some(([a, b, c, d]) => x > a - r && x < c + r && z > b - r && z < d + r);
      let x = m[o + 12], z = m[o + 14];
      if (!used(x, z)) continue;
      const far = Math.hypot(x, z), step = 1 + 0.15 / far, was = height(x, z), solid = this.solids.find(({ at }) => at[0] === x && at[2] === z);
      for (let k = 0; k < 90 && (used(x, z) || all.some(([a, b, q]) => Math.hypot(x - a, z - b) < q)); k++) { x *= step; z *= step; }
      m[o + 12] = x; m[o + 14] = z; m[o + 13] += height(x, z) - was;
      if (solid) solid.at = [x, m[o + 13], z];
    }
  }

  sky(scene) {
    const sky = this.skyMesh = new T.Mesh(new T.SphereGeometry(140, 32, 20), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false, fragmentShader: SKY_FRAGMENT, uniforms: { uTime: uniforms.uTime, uRich: uniforms.uRich, uOpen: { value: 1 }, tCaustic: uniforms.tCaustic, uWater: { value: new T.Vector3(1, 1, 1) } },
      vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    }));
    // Zuletzt von allem Undurchsichtigen: Dann rechnet es nur die Pixel, die nichts anderes verdeckt. Es schreibt keine
    // Tiefe und liegt hinter allem, das Bild bleibt also gleich, nur viel Arbeit fällt weg.
    sky.renderOrder = 2;
    scene.add(sky);
  }

  ground() {
    const spread = (v) => Math.sign(v) * (Math.abs(v) * 22 + Math.abs(v) ** 3 * 63);   // innen feiner als außen
    const dunes = (n) => {
      const g = new T.PlaneGeometry(2, 2, n, n).rotateX(-Math.PI / 2), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = spread(p.getX(i)), z = spread(p.getZ(i)); p.setXYZ(i, x, height(x, z), z); }
      g.computeVertexNormals(); return g;
    }, g = dunes(176);
    g.userData.better = () => dunes(560);   // auf der höchsten Stufe liegt alles auf den Zentimeter genau auf
    const mesh = new T.Mesh(g, seaMaterial(new T.MeshStandardMaterial({ roughness: 0.92 }), { relief: true, caustics: '1.15', skin: GROUND, uniforms: { uHollow: this.hollow = { value: 0 }, uPit: this.pit = { value: new T.Vector4(0, 0, 1, 0) } }, vertexHead: `varying vec3 vPart; uniform vec4 uPit; uniform float uHollow;\n${DRIFT}`, vertex: 'vPart = position; drift(transformed, objectNormal); transformed.y -= uPit.w * smoothstep(uPit.z, uPit.z - 0.07, distance(position.xz, uPit.xy));', fragmentHead: 'varying vec3 vPart; uniform float uHollow;', fragment: /* glsl */`
      {
        vec2 p = vWorld.xz; const mat2 R = mat2(0.6, 0.8, -0.8, 0.6);
        float wide = texture2D(tSand, p * 0.023 + 0.3).a, soft = texture2D(tSand, p * 0.071).a;
        vec4 a = texture2D(tSand, p * 0.16), b = texture2D(tSand, R * p * 0.21 + 0.4);
        float k = smoothstep(0.42, 0.58, wide);
        vec2 slope = mix(a.rg - 0.5, (b.rg - 0.5) * R, k);
        float h = mix(a.b, b.b, k), calm = smoothstep(0.25, 0.6, soft);
        vec3 stone = nw; vec2 rock = rockRelief(vWorld * 0.22, stone, 1.5);
        float bare = smoothstep(0.86, 0.72, nw.y + (rock.x - 0.5) * 0.18);
        // Die Mulde, in der die Meridian im ersten Kapitel lag: dunkler Grund, aufgeworfener Rand, Schleifspuren vom Kiel und Rost
        vec2 off = vPart.xz - vec2(${WRECK[0].toFixed(2)}, ${WRECK[1].toFixed(2)}), bed = vec2(dot(off, vec2(${Math.cos(BERTHS[0].turn).toFixed(4)}, ${(-Math.sin(BERTHS[0].turn)).toFixed(4)})), dot(off, vec2(${Math.sin(BERTHS[0].turn).toFixed(4)}, ${Math.cos(BERTHS[0].turn).toFixed(4)})));
        float lay = length(bed / vec2(3.45, 1.02)) + (a.b - 0.5) * 0.30 + (soft - 0.5) * 0.30, sunk = uHollow * smoothstep(1.0, 0.45, lay), wall = uHollow * smoothstep(0.42, 0.75, lay) * smoothstep(1.02, 0.80, lay), lip = uHollow * smoothstep(0.90, 1.06, lay) * smoothstep(1.42, 1.14, lay);
        vec2 outward = normalize(bed / vec2(11.9, 1.04) + 1e-4); outward = vec2(outward.x * ${Math.cos(BERTHS[0].turn).toFixed(4)} + outward.y * ${Math.sin(BERTHS[0].turn).toFixed(4)}, -outward.x * ${Math.sin(BERTHS[0].turn).toFixed(4)} + outward.y * ${Math.cos(BERTHS[0].turn).toFixed(4)});
        float keel = sunk * smoothstep(0.10, 0.03, abs(abs(bed.y + 0.05 * sin(bed.x * 2.3)) - 0.34));
        nw = normalize(nw + vec3(outward.x, 0.0, outward.y) * (lip * 0.55 - wall * 0.75) + vec3(0.0, 0.0, keel * 0.25));
        #ifdef RICH
          slope *= 0.45;
        #endif
        nw = normalize(nw - vec3(slope.x, 0.0, slope.y) * mix(1.0, 2.6, calm));
        if (uQuake.z > 0.0) { vec2 from = vWorld.xz - uQuake.xy; float far = length(from); nw = normalize(nw + vec3(from.x, 0.0, from.y) / max(far, 0.1) * uQuake.z * exp(-far * 0.13) * (0.13 * sin(far * 8.5 - uQuake.w * 11.0) + 0.09 * sin(far * 13.7 - uQuake.w * 15.0 + soft * 4.0))); }   // das Beben läuft in feinen Ringen durch den Sand
        nw = normalize(mix(nw, stone, bare));
        vec3 sand = mix(vec3(0.085, 0.074, 0.056), vec3(0.250, 0.212, 0.152), clamp(h * 1.15 + (soft - 0.5) * 0.7, 0.0, 1.0));
        float algae = smoothstep(0.50, 0.76, wide + (h - 0.4) * 0.25 + (soft - 0.5) * 0.5);
        sand = mix(sand, vec3(0.030, 0.050, 0.030) * (0.6 + h), algae * 0.8);
        sand *= 1.0 - 0.42 * sunk + 0.30 * lip; sand = mix(sand, vec3(0.115, 0.045, 0.020) * (0.5 + h), sunk * smoothstep(0.52, 0.70, b.b + soft * 0.25) * 0.75); sand *= 1.0 - 0.35 * keel;
        vec3 cliff = mix(vec3(0.045, 0.055, 0.060), vec3(0.16, 0.15, 0.13), rock.x * rock.x);
        diffuseColor.rgb = mix(sand, cliff, bare);
        roughnessFactor = mix(0.9, 0.75, bare);
        // Feine Quarzkörner blitzen im bewegten Licht
        float grain = texture2D(tSand, p * 1.9).b;
        totalEmissiveRadiance += vec3(0.5, 0.75, 0.7) * pow(max(grain, 0.0), 14.0) * (1.0 - bare) * caustic(vWorld).g * 0.5;
      }` }));
    mesh.receiveShadow = mesh.userData.ground = true;
    mesh.renderOrder = 1;   // nach Steinen, Pflanzen und Spielfeld: Was davor steht, muss der Boden nicht mehr ausrechnen
    this.group.add(mesh);
  }

  rocks(rnd) {
    this.height = height;
    this.stone = { relief: true, silt: '0.001', skin: ROCKY, fragment: /* glsl */`
      #ifndef RICH
      {
        float up = nw.y;
        vec2 r = rockRelief(vWorld * 0.31, nw, 1.7), f = rockRelief(vWorld * 1.1, nw, 0.8);
        float h = r.x * 0.7 + f.x * 0.3;
        vec3 c = diffuseColor.rgb * mix(0.35, 1.9, h * h) * (0.75 + 0.5 * r.y);
        // Krusten aus Kalkalgen und Bewuchs, Sand auf den Flächen obenauf
        float crust = smoothstep(0.56, 0.66, texture2D(tSand, vWorld.xz * 0.19 + vWorld.y * 0.23).a) * smoothstep(-0.2, 0.4, up);
        vec3 tone = mix(vec3(0.30, 0.085, 0.150), vec3(0.36, 0.17, 0.050), smoothstep(0.4, 0.6, texture2D(tSand, vWorld.zx * 0.06).a));
        c = mix(c, tone * (0.4 + h), crust * 0.72);
        float moss = smoothstep(0.50, 0.75, up + (f.x - 0.5) * 0.5) * smoothstep(0.40, 0.60, texture2D(tSand, vWorld.xz * 0.11).a);
        c = mix(c, vec3(0.060, 0.120, 0.045) * (0.5 + f.x), moss * 0.8);
        float dust = smoothstep(0.80, 0.97, up + (0.5 - h) * 0.35);
        c = mix(c, vec3(0.19, 0.165, 0.12), dust * 0.75);
        diffuseColor.rgb = c;
        roughnessFactor = 0.95 - 0.35 * crust;
      }
      #endif` };
    const material = seaMaterial(new T.MeshStandardMaterial({ roughness: 0.85 }), this.stone);
    const tones = ['#5c5a56', '#6b6252', '#4b5254'].map((c) => new T.Color(c));
    for (let kind = 0; kind < 5; kind++) {
      const large = kind < 3, count = large ? 24 : 46;
      const mesh = new T.InstancedMesh(weld(rock(kind * 4 + 2, large ? 15 : 7)), material, count);
      scatter(mesh, count, large ? CLEAR + 3.2 : CLEAR + 0.7, large ? 40 : 26, rnd, (o, i, r) => {
        const s = large ? (0.5 + Math.pow(rnd(), 2) * 2.4) * (r > 13 ? 1.7 : 0.62) : 0.10 + Math.pow(rnd(), 2.5) * 0.55;
        o.scale.set(s * (0.8 + rnd() * 0.7), s * (0.6 + rnd() * (r > 15 ? 1.5 : 0.5)), s);
        o.rotation.set(rnd() * 0.5 - 0.25, rnd() * 6.28, rnd() * 0.5 - 0.25);
        o.position.y -= s * 0.12;
        mesh.setColorAt(i, tones[Math.floor(rnd() * 3)]);
        if (large && s > 0.7) this.solids.push({ at: o.position.toArray(), r: o.scale.toArray().map((v) => v * 1.02), turn: o.rotation.y });
      }, large ? { solid: 0.75, fixed: true } : { clump: 6, spread: 1.6, solid: 0.75, fixed: true });
      mesh.castShadow = !large; Object.assign(mesh.userData, { form: [`rock${kind + 1}`], large, sturdy: true, reach: large ? [9, 30] : [6, 16] });
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }
    // Kies und Muschelbruch
    const pebbles = new T.InstancedMesh(weld(rock(9, 2)), material, 900), tint = new T.Color();
    scatter(pebbles, 900, CLEAR - 1.2, 22, rnd, (o, i) => {
      const { x, z } = o.position, s = (0.02 + Math.pow(rnd(), 3) * 0.11) * (USED.some(([a, b, c, d]) => x > a - 0.2 && x < c + 0.2 && z > b - 0.2 && z < d + 0.2) ? 0.25 : 1);   // zwischen Lager und Geräten nur kleine: Große steckten in den Sockeln
      o.scale.set(s * 1.3, s * 0.7, s);
      pebbles.setColorAt(i, tint.setHSL(0.08 + rnd() * 0.08, 0.15, 0.12 + rnd() * 0.26));
    }, { clump: 18, spread: 1.4, free: 0.5 });
    pebbles.receiveShadow = true; pebbles.userData.form = ['pebble'];
    this.group.add(pebbles);
  }

  plants(rnd) {
    const tint = new T.Color();
    for (let kind = 0; kind < 2; kind++) {
      const meadow = new T.InstancedMesh(weld(grass(kind + 3)), seaMaterial(standard({ side: T.DoubleSide, roughness: 0.6 }),
        { vertex: sway('0.22'), thin: '0.28', fine: '0.15', skin: LEAF + BLADE }), 420);
      scatter(meadow, 420, CLEAR + 0.2, 25, rnd, (o, i) => {
        const s = 0.55 + rnd() * 0.75;
        o.scale.set(s, s * (0.8 + rnd() * 0.6), s);
        o.position.y -= 0.03;
        meadow.setColorAt(i, tint.setHSL(0.24 + rnd() * 0.10, 0.55, 0.20 + rnd() * 0.10));
      }, { clump: 30, spread: 1.9, free: 0.75 });
      meadow.userData.alive = true; Object.assign(meadow.userData, { form: [`grass${kind + 1}`], reach: [16] });
      this.group.add(meadow);
      const forest = new T.InstancedMesh(weld(kelp(kind + 1)), seaMaterial(standard({ side: T.DoubleSide, roughness: 0.5 }),
        { vertex: sway('0.022'), thin: '0.35', fine: '0.13', skin: `${LEAF} { float old_ = smoothstep(0.40, 0.66, stain), l_ = dot(diffuseColor.rgb, vec3(0.45, 0.45, 0.10)); diffuseColor.rgb = l_ * mix(vec3(0.80, 0.60, 0.16), vec3(0.62, 0.40, 0.17), old_) * (0.80 + 0.45 * blot); roughnessFactor = max(roughnessFactor, 0.36); vec4 fold_ = texture2D(tRock, stuck.xy * vec2(6.1, 1.9) + stuck.z * 3.7), pore_ = texture2D(tRock, stuck.zy * 17.0 + stuck.x * 9.0); nw = normalize(nw + (fold_.xyz - 0.5) * 0.55 + (pore_.xyz - 0.5) * 0.22); diffuseColor.rgb *= 0.70 + 0.42 * fold_.a + 0.22 * pore_.a; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.32, 0.25), 0.55 * smoothstep(0.66, 0.74, pore_.a * 0.6 + stain * 0.4)); totalEmissiveRadiance += diffuseColor.rgb * vec3(1.05, 0.92, 0.42) * (0.10 + 0.62 * smoothstep(0.35, -0.75, nw.y)) * uDim; }` }), 34);   // Riesentang ist goldbraun bis oliv
      scatter(forest, 34, CLEAR + 4.2, 25, rnd, (o, i) => {
        const s = 0.7 + rnd() * 0.65;
        o.scale.set(s, s * (0.8 + rnd() * 0.6), s);
        // Zwei Büschel stünden im Hauptmenü genau hinter dem Titel, sie wachsen dafür auf der anderen Seite
        if (o.position.x < -9.4 && o.position.x > -13.6 && o.position.z > -7.2 && o.position.z < -3.8) { o.position.x *= -1; o.position.y = height(o.position.x, o.position.z); }
        o.position.y -= 0.05;
        forest.setColorAt(i, tint.setHSL(0.16 + rnd() * 0.07, 0.62, 0.24 + rnd() * 0.08));
      }, { clump: 6, spread: 1.4 });
      forest.userData.alive = forest.userData.kelp = true; Object.assign(forest.userData, { form: [`kelp${kind + 1}`], reach: [9, 24] });
      this.group.add(forest);
    }
  }

  reef(rnd) {
    // Am Anfang ist das Riff blass und lückig. uReef holt die Farbe zurück, `since` lässt es Gruppe für Gruppe dichter werden
    const pale = 'diffuseColor.rgb = mix(dot(diffuseColor.rgb, vec3(0.34, 0.50, 0.16)) * vec3(1.18, 1.08, 0.92), diffuseColor.rgb, uReef);';
    const porous = `{ vec2 r = rockRelief(vWorld * 1.7, nw, 0.7); diffuseColor.rgb *= 0.65 + 0.7 * r.x; ${pale} }`;
    const tint = new T.Color(), young = random(29);
    // Tiefsee: Alles ist im Grund verwachsen. Unten liegt Sand in unregelmäßigen Zungen an, darüber setzt sich Schmutz ab
    const rooted = ` { float grit_ = texture2D(tRock, vWorld.xz * 1.3 + vRaw.y).a * 0.6 + texture2D(tRock, vWorld.xz * 5.1 + vRaw.y * 3.0).a * 0.4, root_ = smoothstep(-0.012, 0.020, 0.085 * (grit_ - 0.18) - vRaw.y), perch_ = above(); perch_ = smoothstep(0.35, 0.75, perch_) * step(perch_, 8.9); root_ *= 1.0 - perch_; if (perch_ > 0.5 && vRaw.y < -0.03) discard; vec3 out_ = pow(abs(vWorldNormal), vec3(4.0)); Skin sand_ = skin(SAND, vWorld * 1.1, out_ / (out_.x + out_.y + out_.z));
      diffuseColor.rgb *= mix(0.50, 1.0, smoothstep(0.0, 0.17, vRaw.y)); diffuseColor.rgb = mix(diffuseColor.rgb, sand_.color * 0.80, root_ * 0.95); nw = normalize(mix(nw, vec3(0.0, 1.0, 0.0) + sand_.slope, root_ * 0.65)); roughnessFactor = mix(roughnessFactor, 0.96, root_); }`;
    const add = (geometry, first, colors, near, far, scale, { extra = {}, material = {}, group = {}, sink = 0, cast = true, tall = false, form = null, polyps = 0 } = {}) => {
      const count = first + Math.ceil(first * 0.6 / 4) * 4, since = new Float32Array(count);
      const look = { relief: true, silt: '0.12', skin: dress('CRUST', '1.6', '0.0', '0.8'), fragment: porous, ...extra }; if (polyps) look.skin += POLYPS(polyps, extra.vertex === 'vTip = color.r;'); if (form?.[0] === 'table') look.skin += ' { float l_ = dot(diffuseColor.rgb, vec3(0.30, 0.55, 0.15)), up_ = smoothstep(-0.1, 0.8, vWorldNormal.y), patch_ = smoothstep(0.40, 0.62, stain); vec3 live_ = l_ * mix(vec3(2.05, 1.12, 0.46), vec3(1.62, 1.18, 0.50), patch_); diffuseColor.rgb = mix(diffuseColor.rgb, live_, 0.86) * (0.85 + 0.55 * up_); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.50, 0.46, 0.52) * (0.35 + 1.2 * l_), 0.55 * smoothstep(0.72, 0.98, vColor.r) * up_); }'; look.skin += form?.[0] === 'starfish' ? STARRY : rooted;
      const mesh = new T.InstancedMesh(weld(geometry), seaMaterial(standard({ roughness: 0.72, ...material }), look), count);
      const lying = form?.[0] === 'starfish' ? [] : null;
      const place = (rnd) => (o, i) => {
        const s = scale[0] + (scale[1] - scale[0]) * rnd() ** 1.6;
        if (lying) { const p = o.position; for (let k = 0; k < 8; k++) { const q = lying.find((l) => Math.hypot(l.x - p.x, l.z - p.z) < 0.62); if (!q) break; const a = Math.atan2(p.z - q.z, p.x - q.x) + 0.7 * k; p.set(q.x + Math.cos(a) * 0.7, 0, q.z + Math.sin(a) * 0.7); p.y = height(p.x, p.z); } lying.push(p.clone()); }   // kein Seestern liegt auf dem anderen
        o.scale.set(s, s * (0.85 + rnd() * 0.35), s);
        o.position.y -= sink * s;
        mesh.setColorAt(i, tint.set(colors[Math.floor(rnd() * colors.length)]).multiplyScalar(0.75 + rnd() * 0.5));
      };
      scatter(mesh, first, near, far, rnd, place(rnd), { clump: 4, spread: 1.5, solid: 0.8, ...group });
      scatter(mesh, count, near, 11.5, young, place(young), { clump: 4, spread: 1.5, solid: 0.8, ...group, start: first, arc: [Math.PI * 0.93, Math.PI * 2.07] });   // hinten und an den Seiten, wo man es sieht
      for (let i = 0; i < count; i++) since[i] = i < first ? (i % 4 && (i >> 2) % 5 < 2 ? 0 : 0.06 + 0.5 * young()) : 0.2 + 0.78 * young();
      Object.assign(mesh.userData, { since, tall, alive: true, form });
      mesh.castShadow = cast;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      return mesh;
    };
    const near = CLEAR + 0.5;
    // An den Kanten der Dreiecke liegt vTip manchmal knapp unter 0. Eine Potenz davon ist keine Zahl und wurde zum grellen Punkt, deshalb die Grenzen.
    // Weiches Gewebe lässt am Rand Licht durch, wo es dünn ist. Von vorn und von oben gesehen leuchtet es kaum, und tief unten nicht mehr als doppelt so stark
    const soft = 'float tip = clamp(vTip, 0.0, 1.0), rim = clamp(1.0 - abs(dot(nw, normalize(cameraPosition - vWorld))), 0.0, 1.0), thin = min(uGlow, 1.0 + 0.45 * log(max(uGlow, 1.0))) * (0.10 + 0.55 * rim * rim);';
    const glow = (k) => ({ ...TIP, vertex: 'vTip = color.r;', relief: true,
      fragment: `${porous} ${soft} totalEmissiveRadiance += diffuseColor.rgb * pow(tip, 6.0) * thin * (${k} + 0.3 * sin(uTime * 1.1 + vWorld.x * 1.7 + vWorld.z));` });
    add(branching(3), 26, ['#d8643c', '#c98a4a', '#b5486a'], near, 18, [0.7, 1.5], { extra: glow('0.9'), tall: true, form: ['branch1'], polyps: 0.0125 });
    add(branching(8, { depth: 5, ways: 2, spread: 0.6, thick: 0.035, length: 0.26 }), 24, ['#7a5bd0', '#3fa7a0', '#d05a8c'], near, 18, [0.7, 1.4], { extra: glow('1.6'), tall: true, form: ['branch2'], polyps: 0.0095 });
    add(branching(5, { depth: 5, flat: 0.1, ways: 3, spread: 0.62, thick: 0.035, length: 0.27 }), 30, ['#b8304e', '#d9772f', '#8a3fa8'], near, 20, [0.9, 1.9], { tall: true, form: ['fan'], polyps: 0.0042 });
    add(brain(), 30, ['#8f8a4c', '#a0643c', '#5f8a6a'], near, 18, [0.45, 1.5], { sink: 0.06, form: ['brain', 'star'], polyps: 0.0065 });
    add(table(2), 22, ['#56688a', '#8a6a3c', '#7c4a80', '#3f7a70'], near + 0.6, 20, [0.6, 1.25], { tall: true, form: ['table'], polyps: 0.0100, extra: { ...TIP, vertex: 'vTip = length(position.xz);', relief: true,
      fragment: /* glsl */`{ ${pale} vec2 r = rockRelief(vWorld * 1.5, nw, 1.1);   // Wuchsringe und Poren
        float rings = 0.5 + 0.5 * sin(vTip * 95.0 + r.y * 9.0); diffuseColor.rgb *= (0.30 + 0.75 * r.x) * (0.6 + 0.5 * rings);
        nw = normalize(nw + vec3(0.0, 0.0, cos(vTip * 95.0 + r.y * 9.0) * 0.12)); }`, thin: '0.05' } });
    add(sponge(4), 26, ['#d0a52e', '#b04a7c', '#4a78c8', '#c8582c'], near, 18, [0.7, 1.5], { tall: true, form: ['sponge'], extra: { caustics: '0.6' } });
    add(starfish(), 34, ['#d8552c', '#c83a52', '#d89a3c', '#5a6fc0'], CLEAR - 0.4, 14, [0.6, 1.3], { sink: -0.02, cast: false, form: ['starfish'], extra: { caustics: '0.5', silt: '0.0', fragmentHead: GRAINS, skin: STAR + '{ float up_ = above(); diffuseColor.rgb *= mix(0.12, 1.0, smoothstep(-0.55, 0.15, vWorldNormal.y)) * mix(0.35, 1.0, smoothstep(0.0, 0.030, up_)); roughnessFactor = mix(1.0, 0.62, smoothstep(-0.4, 0.2, vWorldNormal.y)); }', vertex: '\n#ifdef RICH\ntransformed.y -= 0.0300;\n#endif\n' } });
    const tentacles = (k) => ({ ...TIP, caustics: '0.7', silt: '0.0', skin: FLESH(2.2, 0.35), vertex: sway('0.35', 'vTip = color.r;'),
      fragment: `${pale} ${soft} diffuseColor.rgb = pow(max(diffuseColor.rgb, 0.0), vec3(1.5 - 0.5 * tip)) * (0.92 - 0.22 * smoothstep(0.75, 1.0, tip));   // unten satter, die Spitzen nicht weiß
        totalEmissiveRadiance += diffuseColor.rgb * tip * thin * ${k};
        #ifdef RICH
          float foot = smoothstep(0.17, 0.08, tip), arm = smoothstep(0.14, 0.40, tip);   // der Fuß ist ledrig, mit senkrechten Falten und Warzen, die Arme sind milchig und lassen Licht durch
          vec3 own_ = vColor.rgb; float fold_ = sin(atan(vRaw.z, vRaw.x) * 46.0 + sin(vRaw.y * 40.0) * 0.8), wart = smoothstep(0.56, 0.68, texture2D(tRock, vec2(atan(vRaw.z, vRaw.x) * 1.9, vRaw.y * 5.0)).a);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.34, 0.20, 0.13), vec3(0.42, 0.34, 0.22), wart) * (0.62 + 0.20 * fold_ + 0.35 * wart), foot);
          { float light_ = dot(own_, vec3(0.3, 0.6, 0.1)), end_ = smoothstep(0.66, 0.92, tip + 0.10 * (texture2D(tRock, vRaw.xz * 3.0).a - 0.5)); vec3 flesh_ = mix(vec3(0.30, 0.25, 0.15), vec3(0.42, 0.33, 0.24), light_) * (0.75 + 0.5 * texture2D(tRock, vRaw.xz * 1.1 + vStick.xz * 0.2).a); diffuseColor.rgb = mix(diffuseColor.rgb, flesh_ * (0.35 + 0.65 * tip), arm * (0.72 - 0.52 * end_)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.33))), 0.18); }   // Algen im Gewebe färben die Arme graubraun, nur die Spitzen tragen die Farbe
          float veil_ = pow(1.0 - abs(dot(nw, normalize(cameraPosition - vWorld))), 2.0); totalEmissiveRadiance += (diffuseColor.rgb * 0.8 + 0.03) * vec3(0.55, 0.85, 0.85) * veil_ * arm * 0.32;
        #endif` });
    const homes = add(anemone(), 34, ['#39c6b4', '#e26aa4', '#8f7bff', '#e8b24a'], near, 15, [0.7, 1.6], { form: ['anemone'], extra: tentacles('0.9') });
    // Die drei mit den Clownfischen sieht man sich aus der Nähe an, sie sind deshalb viel feiner. Dafür fallen drei andere weg
    const fine = new T.InstancedMesh(weld(anemone(true)), homes.material, ANEMONES.length);
    ANEMONES.forEach(([x, z, size], i) => {
      dummy.position.set(x, height(x, z), z); dummy.rotation.set(0, i * 2, 0); dummy.scale.setScalar(size); dummy.updateMatrix();
      fine.setMatrixAt(i, dummy.matrix); homes.setMatrixAt(i, dummy.matrix);
      fine.setColorAt(i, tint.set(['#e26aa4', '#39c6b4', '#8f7bff'][i]));
      homes.userData.since[i] = 9;
    });
    homes.userData.keep = ANEMONES.length;
    Object.assign(fine.userData, { since: new Float32Array(ANEMONES.length), alive: true, keep: ANEMONES.length, form: ['anemone'], reach: [11, 24] });
    fine.castShadow = fine.receiveShadow = true;
    this.group.add(fine);
    this.anemones = ANEMONES.map(([x, z, size]) => [x, height(x, z), z, size]);
  }

  /** Kleines Riff rechts hinter dem Feld: ein paar bewachsene Steine */
  nook() {
    const [x, z] = [4.0, -5.05], parts = [], put = (g, dx, dz, size, turn, y = 0) => parts.push(g.scale(size, size, size).rotateY(turn).translate(x + dx, height(x + dx, z + dz) + y, z + dz));
    const pile = (made) => T.mergeGeometries([[0, 0, 0.34, 0.6, 7], [0.42, 0.16, 0.22, 2.1, 12], [-0.40, 0.13, 0.19, 4.0, 23], [0.13, -0.36, 0.25, 1.2, 31]].map(([dx, dz, size, turn, seed]) => { const g = made(seed); g.deleteAttribute('uv'); return g.scale(size * 1.15, size * 0.85, size).rotateY(turn).translate(x + dx, height(x + dx, z + dz) + size * 0.18, z + dz); })), plain = pile((seed) => rock(seed, 3)), stones = Object.assign(new T.Mesh(plain, seaMaterial(standard({ roughness: 0.85 }), this.stone)), { receiveShadow: true }); this.group.add(stones);
    put(brain(), -0.04, 0.30, 0.30, 0.4, 0.02); put(branching(5, { depth: 4 }), 0.02, -0.02, 0.62, 1.0, 0.24); put(branching(9, { depth: 4 }), 0.44, 0.12, 0.42, 2.2, 0.15); put(sponge(3), -0.44, 0.10, 0.42, 0.7, 0.10); put(branching(14, { depth: 4, flat: 0.25 }), 0.16, -0.42, 0.60, 0.3, 0.16);
    const tones = ['#c98a5a', '#d8665a', '#e0a050', '#8a5ab0', '#5f7fc0'];
    parts.forEach((g, i) => { const c = g.attributes.color, a = new T.Color(tones[i]); for (let k = 0; k < c.count; k++) c.setXYZ(k, c.getX(k) * a.r, c.getY(k) * a.g, c.getZ(k) * a.b); });
    const reef = new T.Mesh(T.mergeGeometries(parts.map((g) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); return g; })), this.coral); reef.castShadow = true; reef.name = 'nook'; this.group.add(reef); this.bed = { reef, stones, plain, rough: () => pile((seed) => crag(seed, 34)) };   // auf „Tiefsee“ sind es schartige Brocken
  }

  /** Dasselbe Beet für „Tiefsee“: gewachsene Stöcke in den Farben von eben, dazwischen kleinere */
  tend(forms) {
    const [x, z] = [4.0, -5.05], own = (name) => this.crowds.find((c) => c.mesh.userData.form?.includes(name))?.mesh.material ?? this.coral;
    this.bed.fine = [['brain', -0.04, 0.32, 0.34, 0.4, 0.00, '#c9a070'], ['branch1', 0.02, -0.02, 0.62, 1.0, 0.22, '#d86a50'], ['branch2', 0.46, 0.12, 0.44, 2.2, 0.13, '#d8a868'], ['sponge', -0.46, 0.10, 0.44, 0.7, 0.08, '#8c7486'], ['branch2', 0.16, -0.46, 0.52, 0.3, 0.14, '#7a8fc8'], ['star', 0.62, -0.26, 0.26, 1.7, -0.01, '#a09a5a'], ['table', -0.34, -0.36, 0.36, 2.9, 0.02, '#a88a5a'], ['star', -0.62, 0.36, 0.17, 0.2, -0.01, '#b07a50'], ['branch1', 0.34, 0.46, 0.24, 4.1, 0.00, '#c890b0'], ['fan', -0.14, -0.60, 0.40, 0.25, 0.02, '#a8506a']].map(([name, dx, dz, size, turn, y, tone]) => {
      const mesh = new T.InstancedMesh(forms[name], own(name), 1); dummy.position.set(x + dx, height(x + dx, z + dz) + y, z + dz); dummy.rotation.set(0, turn, 0); dummy.scale.setScalar(size); dummy.updateMatrix(); dummy.rotation.set(0, 0, 0);
      mesh.setMatrixAt(0, dummy.matrix); mesh.setColorAt(0, new T.Color(tone).multiplyScalar(1.35)); mesh.castShadow = mesh.receiveShadow = true; mesh.computeBoundingSphere(); this.group.add(mesh); return mesh;
    });
  }

  /** Schwarze Raucher: glühende Schlote, der Rauch kommt aus dem Partikelsystem. Manchmal brechen sie aus, siehe eruption.js. Der erste steht dort, wo man ihn im normalen Blick sieht */
  chimneys() {
    this.vents = [[5.0, -13.7, 0.86], [-9.5, -10, 1.3], [-12, -8.4, 0.85]].map(([x, z, s], i) => {
      const g = new T.CylinderGeometry(0.26, 0.95, 2.6, 72, 64), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const a = Math.atan2(p.getZ(i), p.getX(i)), y = p.getY(i);
        const k = 1 + 0.14 * Math.sin(y * 7 + a * 3) * Math.cos(a * 4 + y * 2) + 0.07 * Math.sin(y * 19 + a * 5) + 0.10 * Math.sin(a * 2 + s * 4);
        p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k);
      }
      g.computeVertexNormals();
      const flow = FLOW.uniforms(); flow.uShare.value = s > 0.9 ? 1 : 0.8;
      const mesh = new T.Mesh(g, seaMaterial(new T.MeshStandardMaterial({ color: '#2c2a2c', roughness: 1 }), { relief: true, silt: '0.4', skin: dress('ROCK', '0.5', '0.5', '1.3'), uniforms: flow, vertexHead: 'varying vec3 vRock;', fragmentHead: `varying vec3 vRock; ${FLOW.head}`,
        vertex: 'vRock = position;', fragment: /* glsl */`
          { vec2 r = rockRelief(vWorld * 0.7, nw, 2.2); diffuseColor.rgb *= 0.4 + 1.6 * r.x;
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.28, 0.06), smoothstep(0.55, 0.7, r.y) * 0.7);
            float crack = pow(max(1.0 - r.x, 0.0), 4.0) * 3.0;
            #ifdef RICH
              // Unter der erkalteten Kruste glüht es: hell nur in den tiefen Rissen und innen am Rand, dazwischen bleibt das Gestein schwarz
              float ember = texture2D(tRock, vRock.xy * 0.62 + vRock.z * 0.31).a, split = texture2D(tRock, vRock.zy * 1.9 + vRock.x * 0.7).a, heat = smoothstep(0.35, 1.38, vRock.y + (ember - 0.5) * 1.1);
              float gap = smoothstep(0.50, 0.34, split * 0.62 + r.y * 0.38), glow = heat * heat * (0.10 + 0.90 * gap) + smoothstep(1.22, 1.31, vRock.y) * 0.35 * (0.3 + gap);
              glow *= (0.82 + 0.18 * sin(uTime * 1.7 + vWorld.x * 2.0 + ember * 9.0)) * 0.05;   // echte Raucher leuchten nicht, nur ganz innen ahnt man die Hitze. Ausbrüche malt FLOW
              float ore_ = texture2D(tRock, vRock.xy * 0.35 + vRock.z * 0.21).a, salt_ = texture2D(tRock, vRock.zy * 0.9 + vRock.x * 0.4).a, grit_ = texture2D(tRock, vRock.xy * 4.3 + vRock.z * 2.9).a, up_ = smoothstep(-0.9, 1.2, vRock.y);   // Sulfide: schwarz und bleigrau, Ocker und Rost, oben weißer Anhydrit, am Rand Ruß
              vec3 stone_ = mix(vec3(0.045, 0.042, 0.043), vec3(0.150, 0.128, 0.108), r.x) * (0.7 + 0.6 * grit_); stone_ = mix(stone_, vec3(0.30, 0.135, 0.040) * (0.6 + 0.7 * grit_), smoothstep(0.50, 0.68, ore_) * (1.0 - 0.6 * up_) * 0.85); stone_ = mix(stone_, vec3(0.34, 0.27, 0.12) * (0.6 + 0.7 * grit_), smoothstep(0.56, 0.72, salt_) * 0.6);
              stone_ = mix(stone_, vec3(0.50, 0.49, 0.45) * (0.7 + 0.5 * grit_), smoothstep(0.50, 0.66, salt_ * 0.6 + ember * 0.4) * smoothstep(0.1, 1.0, vRock.y) * 0.8); diffuseColor.rgb = stone_ * mix(1.0, 0.22, smoothstep(0.95, 1.30, vRock.y + 0.2 * (grit_ - 0.5)));
              totalEmissiveRadiance += vec3(2.9, 0.0, 0.0) * smoothstep(0.02, 0.60, glow) * glow + vec3(0.0, 1.0, 0.0) * smoothstep(0.22, 0.95, glow) * glow + vec3(0.0, 0.0, 0.30) * smoothstep(0.55, 1.1, glow);
            #else
            totalEmissiveRadiance += vec3(3.2, 0.62, 0.08) * (smoothstep(0.85, 1.35, vRock.y) * 0.8 + crack * smoothstep(-0.6, 1.2, vRock.y)) * (0.8 + 0.2 * sin(uTime * 3.0 + vWorld.x));
            #endif
            ${FLOW.body} }` }));
      mesh.position.set(x, height(x, z) + 1.1 * s, z);
      mesh.scale.setScalar(s);
      this.group.add(mesh);
      this.solids.push({ at: [x, height(x, z), z], r: [1.2 * s, 3.1 * s, 1.2 * s] });
      return { mesh, at: [x, z], s, wide: i ? s : 1.5,   // der vordere wirft Wolke und Brocken weit nach vorn, sonst sähe man über den Schildern nichts davon
        top: new T.Vector3(x, height(x, z) + 2.45 * s, z), uniforms: flow };
    });
  }

  wreck() {
    this.rust = seaMaterial(standard({ roughness: 0.75, metalness: 0.35 }), { relief: true, silt: '0.9', skin: dress('PEELED', '0.45', '0.8', '1.0'), fragment: /* glsl */`
      { float up = nw.y; vec2 r = rockRelief(vWorld * 0.55, nw, 0.65);
        float worn = smoothstep(0.35, 0.65, r.y + (r.x - 0.5) * 0.5);
        diffuseColor.rgb = mix(diffuseColor.rgb * vec3(0.55, 0.62, 0.66), vec3(0.20, 0.075, 0.028) * (0.4 + r.x * 1.3), worn * 0.75);
        float moss = smoothstep(0.35, 0.9, up + (r.x - 0.5) * 0.7);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.125, 0.070) * (0.5 + r.x), moss * 0.72);
        metalnessFactor *= 1.0 - max(worn, moss); roughnessFactor = mix(0.5, 0.95, max(worn, moss)); }` });

    const base = height(...STATION) + 0.05, home = this.station = (this.base = new Station((x, z) => height(STATION[0] + x, STATION[1] + z) - base)).group;
    this.steel = seaMaterial(standard({ roughness: 0.4, metalness: 0.45 }), { relief: true, silt: '(cloth > 0.5 ? 0.0 : vWear.z > 0.1 ? 0.28 : 0.6)', skin: `float cloth = smoothstep(0.050, 0.020, distance(vColor.rgb, vec3(0.2747, 0.0844, 0.0075)));
        if (vWear.z > 0.1) ${TIMBER} else if (cloth > 0.5) {   // Segeltuch: Gewebe, Falten zu den Ecken hin, ausgeblichen und an den Rändern voller Algen
          vec2 q = stuck.xz; float upright_ = 1.0 - abs(vWorldNormal.y); float wave_ = texture2D(tRock, q * vec2(0.42, 0.13)).a, crease = texture2D(tRock, q * vec2(0.9, 0.31) + 0.4).a, near_ = smoothstep(3.5, 1.0, distance(cameraPosition, vWorld));
          nw = normalize(nw + vTurned * vec3((texture2D(tRock, (q + vec2(0.05, 0.0)) * vec2(0.42, 0.13)).a - wave_) * 1.6 + (texture2D(tRock, (q + vec2(0.02, 0.0)) * vec2(0.9, 0.31) + 0.4).a - crease) * 1.1, 0.0, (texture2D(tRock, (q + vec2(0.0, 0.05)) * vec2(0.42, 0.13)).a - wave_) * 0.8));
          vec2 yarn = sin(q * 1150.0); nw = normalize(nw + vTurned * vec3(yarn.x, 0.0, yarn.y) * 0.10 * near_ * smoothstep(0.8, 0.25, fwidth(q.x * 1150.0) + fwidth(q.y * 1150.0)));
          diffuseColor.rgb = mix(vec3(0.185, 0.145, 0.092), vec3(0.105, 0.080, 0.046), smoothstep(0.35, 0.65, wave_)) * (0.80 + 0.40 * crease); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.055, 0.070, 0.030), smoothstep(0.55, 0.70, texture2D(tRock, q * 0.6 + 0.2).a) * 0.65); diffuseColor.rgb *= 0.62 + 0.62 * texture2D(tRock, q * 3.1 + 0.7).a; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.032, 0.045, 0.016), smoothstep(0.25, 0.75, upright_ * 0.8 + 0.5 * texture2D(tRock, q * 2.2).a - 0.15) * 0.6); roughnessFactor = 0.95; metalnessFactor = 0.0;
          float seam_ = smoothstep(0.010, 0.004, abs(fract(q.x * 1.9 + 0.5) - 0.5) / 1.9) * near_, pool_ = smoothstep(0.62, 0.80, vWorldNormal.y * 0.6 + 0.4 * texture2D(tRock, q * 1.7).a + 0.1 * wave_); diffuseColor.rgb *= 1.0 - 0.35 * seam_; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.25, 0.22, 0.16), pool_ * 0.35);   // Bahnen sind vernäht, in den Mulden liegt etwas Sand
        } else { ${GEAR(0.9, 0.75)} }`,
      fragment: '{ vec2 r = rockRelief(vWorld * 0.8, nw, 0.12); diffuseColor.rgb *= 0.55 + 0.7 * r.x; }' });
    this.light = bulbs(new T.MeshBasicMaterial({ vertexColors: true, color: new T.Color(1.25, 1.15, 1.0) }));
    // vWear.z sagt bei der Riesenmuschel, woraus sie besteht (siehe make_clam in finds.py): Perle, Mantel oder Schale. Alles andere ist Koralle
    this.coral = seaMaterial(standard({ roughness: 0.75, side: T.DoubleSide }), { relief: true, silt: '(vWear.z > 0.55 ? 0.0 : 0.15)', skin: `if (vWear.z > 0.85) {
        nw = normalize(vWorldNormal); vec3 look_ = normalize(cameraPosition - vWorld); float facing = clamp(dot(nw, look_), 0.0, 1.0); vec3 sheen = 0.5 + 0.5 * cos(6.283 * (facing * 0.9 + vec3(0.05, 0.36, 0.68) + 0.10 * texture2D(tRock, stuck.xy * 1.3).a));
        diffuseColor.rgb = mix(vec3(0.78, 0.73, 0.68), vec3(0.62, 0.55, 0.58) + 0.26 * sheen, 0.6); roughnessFactor = 0.20; totalEmissiveRadiance += uDim * sheen * vec3(0.05, 0.045, 0.05) * (0.4 + pow(1.0 - facing, 2.0));
      } else if (vWear.z > 0.55) {
        float cell_ = texture2D(tRock, stuck.xz * 3.1 + stuck.y).a * 0.45 + texture2D(tRock, stuck.zx * 9.7).a * 0.55, big_ = texture2D(tRock, stuck.xz * 0.9 + 0.3).a * 0.5 + texture2D(tRock, stuck.zx * 2.9 + 0.1).a * 0.5, thin_ = texture2D(tRock, stuck.zx * 27.0).a; vec3 look_ = normalize(cameraPosition - vWorld); float turn_ = dot(nw, look_);
        ${dress('HIDE', '2.2', '0.0', '0.7')} float dots_ = smoothstep(0.50, 0.62, cell_ * 0.65 + thin_ * 0.35); vec3 iris_ = mix(vec3(0.02, 0.55, 0.60), vec3(0.10, 0.25, 0.95), smoothstep(0.2, 0.9, turn_ + (big_ - 0.5) * 0.8));
        diffuseColor.rgb = mix(diffuseColor.rgb * (0.35 + 1.1 * big_), vec3(0.20, 0.13, 0.05) * (0.5 + big_), smoothstep(0.50, 0.62, big_) * 0.55); diffuseColor.rgb = mix(diffuseColor.rgb, iris_ * (0.45 + 0.9 * thin_), dots_ * 0.75); totalEmissiveRadiance += iris_ * dots_ * 0.05 * smoothstep(0.1, 0.9, turn_); roughnessFactor = 0.34;
      } else { vec3 tissue_ = diffuseColor.rgb; ${dress('CRUST', '1.6', '0.0', '0.55')} if (vWear.z > 0.25) { ${dress('LIME', '0.9', '0.25', '1.0')} }
        // Lebendes Gewebe über dem Kalk: weiche Farbe, helle Polypen in feinen Punkten, blasse Spitzen, Licht scheint ein Stück hindurch
        float bud_ = texture2D(tRock, stuck.xz * 13.0 + stuck.y * vec2(9.7, 7.1)).a, haze_ = texture2D(tRock, stuck.zy * 1.7 + stuck.x * 0.9).a, open_ = smoothstep(0.52, 0.66, bud_) * smoothstep(7.0, 2.0, distance(cameraPosition, vWorld)); float mean_ = dot(tissue_, vec3(0.33)); tissue_ = mix(vec3(mean_), tissue_, 1.18);
        diffuseColor.rgb = mix(diffuseColor.rgb, tissue_ * (0.95 + 0.55 * haze_), 0.52) * (1.18 - 0.55 * vWear.x); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.5 + 0.035, open_ * 0.55); totalEmissiveRadiance += diffuseColor.rgb * vec3(0.085, 0.080, 0.085) * (0.55 + 0.45 * nw.y) * (1.0 - vWear.x) * uDim; roughnessFactor = 0.62 + 0.25 * bud_; }`, fragment: '{ vec2 r = rockRelief(vWorld * 1.7, nw, 0.7); diffuseColor.rgb *= 0.65 + 0.7 * r.x; }' });
    this.meridian = new Meridian(this, STATION);
    this.group.add((this.traces = new Traces(height)).group);
    home.position.set(STATION[0], base, STATION[1]);
    this.summit = [STATION[0], base + TOP, STATION[1]];   // höchster Punkt, siehe frameField in scene.js
    home.visible = false;
    this.group.add(home);
    this.built = this.lit = 0;   // Steht sie? Brennen die Lichter?
    this.staged = false;         // true: Der Film bestimmt, wo jedes Stück gerade ist
    this.parade = null;          // 'wait': gekauft, aber die Schlussszene kommt erst noch, 'go': Sie läuft, siehe finale() in main.js
    this.solids.push(this.home = { at: [STATION[0], home.position.y + 0.5, STATION[1] + 0.4], r: [3.7, 2.4, 2.2], k: 0 });
  }

  fish(rnd) {
    const swim = (k) => `transformed.x += sin(uTime * 9.0 + float(gl_InstanceID) * 1.7 - position.z * 9.0) * ${k} * smoothstep(0.12, -0.2, position.z);`;
    const material = seaMaterial(standard({ metalness: 0.35, roughness: 0.28, envMapIntensity: 2.4, side: T.DoubleSide }), { ...TIP, relief: true,
      vertex: `vTip = position.z; ${swim('0.035')}`,
      fragment: '{ float s = sin(vTip * 55.0); diffuseColor.rgb *= 0.80 + 0.20 * smoothstep(-0.5, 0.5, s) * smoothstep(-0.2, 0.6, nw.y); }' });
    this.schools = [[64, '#9fdcea', 0.74], [46, '#ffb24a', 0.92], [54, '#e6f0f2', 0.62], [18, '#4f86ff', 1.12], [40, '#ff8f7a', 0.66]];
    // Zwei Runden, bis sich der Weg wiederholt. Schaut man die Station an, zieht er dahinter vorbei
    this.schoolLanes = this.schools.map((_, school) => this.lane((t) => { const a = t * TWICE, away = Number(Boolean(this.away)); return [Math.cos(a) * (8.5 + school * 2) + Math.sin(a * 2.5) * 1.2, 1.2 + school * 0.8 + Math.sin(a * 1.5 + school) * 0.7, Math.sin(a) * (3.4 - 1.4 * away) - 10.5 - 4.2 * away - school]; }, { margin: 1.1, low: 1.05 }));
    this.fishCount = this.schools.reduce((n, [c]) => n + c, 0);
    this.fishMesh = new T.InstancedMesh(weld(fish()), material, this.fishCount);
    this.fishMesh.frustumCulled = false;
    this.fishData = [];
    this.schools.forEach(([count, tone, scale], school) => {
      const c = new T.Color(tone), t = new T.Color();
      for (let i = 0; i < count; i++) {
        this.fishMesh.setColorAt(this.fishData.length, t.copy(c).multiplyScalar(0.75 + rnd() * 0.5));
        const r = Math.cbrt(rnd()), a = rnd() * 6.28, b = rnd() * 2 - 1, flat = Math.sqrt(1 - b * b);
        this.fishData.push({ school, dx: Math.cos(a) * flat * r * 1.5, dy: b * r * 0.75, dz: Math.sin(a) * flat * r * 1.5,
          lag: rnd() * 0.22, size: scale * (0.7 + rnd() * 0.5), wander: rnd() * 6.28 });
      }
    });
    this.group.add(this.fishMesh);
  }

  /** Auf der höchsten Stufe ist jeder Schwarm eine eigene Art. Die Matrizen sind dieselben, nur Form und Farbe gehören jedem selbst */
  species(on) {
    if (on && !this.kinds) {
      const { array } = this.fishMesh.instanceMatrix; let from = 0;
      const skin = (size) => seaMaterial(standard({ metalness: 0.2, roughness: 0.32, envMapIntensity: 1.2, side: T.DoubleSide }), { relief: true, skin: `{ float grey_ = dot(diffuseColor.rgb, vec3(0.32, 0.52, 0.16)); diffuseColor.rgb = mix(vec3(grey_) * vec3(1.0, 1.02, 1.0), diffuseColor.rgb, 0.66) * mix(vec3(0.62, 0.70, 0.74), vec3(1.0), smoothstep(-0.055, 0.045, -vRaw.y)) ; }   // Farbe wie im Wasser gesehen, der Rücken dunkler als der Bauch\n${SCALY(size)}`, vertex: `{ // Jeder schlägt in seinem Takt, legt ein paar Schläge zu und gleitet dann. Der Kopf hält fast still, die Welle wächst zum Schwanz hin
        float who_ = float(gl_InstanceID), own_ = fract(who_ * 0.618), go_ = smoothstep(-0.55, 0.60, sin(uTime * (0.7 + 0.6 * own_) + who_ * 2.4)), back_ = smoothstep(0.17, -0.22, position.z);
        transformed.x += sin(uTime * (7.5 + 3.5 * own_) + who_ * 1.7 + position.z * 8.0) * (0.007 + 0.034 * go_) * back_ * back_ + 0.018 * sin(uTime * 0.45 + who_ * 1.3) * back_; }` });
      this.kinds = this.schools.map(([count], k) => { const mesh = new T.InstancedMesh(named(['chromis', 'fusilier', 'anthias', 'tang', 'jewel'][k]), skin([0.0068, 0.0052, 0.0064, 0.0024, 0.0058][k]), count), tone = new T.Color(); mesh.instanceMatrix = new T.InstancedBufferAttribute(array.subarray(from * 16, (from + count) * 16), 16); mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); from += count;
        for (let i = 0; i < count; i++) mesh.setColorAt(i, tone.setScalar(0.78 + 0.44 * ((i * 0.618) % 1))); mesh.frustumCulled = false; mesh.castShadow = this.fishMesh.castShadow; this.group.add(mesh); return mesh; });
    }
    for (const mesh of this.kinds ?? []) mesh.visible = on;
    this.fishMesh.visible = !on;
  }

  /** Mantas und ein Wal ziehen weit draußen ihre Bahnen. */
  giants() {
    const ray = seaMaterial(standard({ roughness: 0.85, envMapIntensity: 0.18 }), { relief: true, skin: `${FLESH(1.4, 0.6)} ${MARINE(1.1, 0.7)}`,
      vertexHead: /* glsl */`varying vec3 vPart; varying float vBack;
        // Winkel des Flügels an der Stelle a (0 Körper, 1 Spitze): Er schlägt schneller hinunter als hinauf, die Spitze läuft nach, dazwischen gleitet das Tier
        float beat(float at) { return sin(at + 0.45 * sin(at + 0.6)); }
        float flap(float a, float phase, float force) { return smoothstep(0.03, 0.50, a) * ((0.52 + 0.42 * a) * force * beat(phase - a * 1.55) + 0.10 - 0.16 * a * (1.0 - force)); }`, fragmentHead: 'varying vec3 vPart; varying float vBack;', vertex: /* glsl */`
      { // Der Schlag läuft als Welle vom Körper zur Flügelspitze, die Hinterkante hinkt nach
        vPart = position; vBack = objectNormal.y;
        float a = abs(position.x), s = position.x < 0.0 ? -1.0 : 1.0, own = length(modelMatrix[1]) * 9.0, phase = uTime * 1.62 + own, force = 0.30 + 0.70 * smoothstep(-0.55, 0.25, sin(uTime * 0.23 + own * 2.0)), late = phase + position.z * 0.95, x = 0.0, y = 0.0;
        for (int i = 0; i < 6; i++) { float turn = flap(a * (float(i) + 0.5) / 6.0, late, force); x += cos(turn) * a / 6.0; y += sin(turn) * a / 6.0; }   // der Flügel biegt sich, er wird nicht länger
        float turn = flap(a, late, force), c = cos(turn), d = sin(turn); transformed.x = s * (x - position.y * d); transformed.y = y + position.y * c;
        objectNormal = vec3(objectNormal.x * c - s * objectNormal.y * d, s * objectNormal.x * d + objectNormal.y * c, objectNormal.z);
        float heave = beat(phase - 0.75), nose = beat(phase - 2.1); transformed.y -= force * (0.075 * heave + 0.055 * nose * position.z);   // Schlagen die Flügel hinunter, hebt es den Körper, die Nase nickt mit
        transformed.x += sin(uTime * 1.1 + position.z * 2.0) * 0.05 * smoothstep(-0.5, -1.5, position.z); }`, fragment: /* glsl */`
      if (vColor.r > 0.9) {   // Rücken dunkel mit hellen Schultern, Bauch weiß mit Kiemen und Flecken
        float a = abs(vPart.x), z = vPart.z, grain = texture2D(tRock, vPart.xz * 0.9).b, back = smoothstep(-0.12, 0.10, vBack);
        float shoulder = smoothstep(0.10, 0.02, abs(z - 0.17 + a * 0.62 + (grain - 0.5) * 0.10)) * smoothstep(0.12, 0.22, a) * smoothstep(0.62, 0.40, a);
        vec3 top = mix(vec3(0.013, 0.019, 0.025) * (0.7 + 0.6 * grain), vec3(0.20, 0.23, 0.24), shoulder * 0.75);
        float gill = smoothstep(0.012, 0.004, abs(fract((z + a * 0.35) * 15.0) - 0.5) / 15.0) * smoothstep(0.02, 0.0, abs(a - 0.125 - (z - 0.1) * 0.12) - 0.035) * smoothstep(0.17, 0.15, abs(z - 0.08));
        float edge = smoothstep(0.02, -0.16, z + 0.10 + a * 0.10) * smoothstep(0.16, 0.45, a) + smoothstep(0.72, 0.98, a);
        float spots = smoothstep(0.70, 0.78, texture2D(tRock, vPart.xz * 1.7 + 0.3).a) * smoothstep(0.05, -0.05, z) * smoothstep(0.34, 0.2, a);
        vec3 belly = mix(vec3(0.52, 0.56, 0.56), vec3(0.055, 0.068, 0.078), clamp(edge + gill + spots, 0.0, 1.0) * 0.9);
        #ifdef RICH
          float mark_ = texture2D(tRock, vPart.xz * vec2(1.1, 0.6)).a, small_ = texture2D(tRock, vPart.zx * 3.7).a, scar_ = smoothstep(0.012, 0.0, abs(texture2D(tRock, vPart.xz * vec2(0.35, 1.3) + 0.2).a - 0.5)) * smoothstep(0.55, 0.62, texture2D(tRock, vPart.xz * 0.8 + 0.6).a);
          top = mix(vec3(0.016, 0.021, 0.026) * (0.5 + 1.0 * mark_), vec3(0.30, 0.33, 0.33), shoulder * smoothstep(0.30, 0.55, mark_ * 0.6 + small_ * 0.4 + shoulder * 0.25) * 0.85); top = mix(top, vec3(0.12, 0.13, 0.13), scar_ * 0.40 + 0.22 * smoothstep(0.58, 0.76, small_)); top *= mix(1.0, 0.55, smoothstep(0.75, 1.0, a)) * 0.34; top += vec3(0.030, 0.033, 0.034) * smoothstep(0.50, 0.75, texture2D(tRock, vPart.xz * 5.3 + texture2D(tRock, vPart.zx * 0.7).ab * 0.8).a) * smoothstep(0.52, 0.68, texture2D(tRock, vPart.zx * 0.83 + 0.7).a);
          belly *= 0.75 + 0.45 * mark_; belly = mix(belly, vec3(0.20, 0.17, 0.14), 0.5 * smoothstep(0.60, 0.70, small_) * smoothstep(0.55, 0.45, mark_));
        #endif
        diffuseColor.rgb = mix(belly, top, back);
        float round_ = 0.62 + 0.38 * smoothstep(0.42, 0.05, a) * smoothstep(-0.45, 0.15, z), crease = smoothstep(0.012, 0.002, abs(a - 0.20 - 0.10 * smoothstep(0.1, -0.3, z))) * smoothstep(0.28, 0.1, z) * smoothstep(-0.42, -0.2, z);   // der Körper wölbt sich, wo die Flügel ansetzen, liegt eine Falte
        vec2 ripple = vPart.xz * 0.42 + vec2(uTime * 0.021, -uTime * 0.017); float net = min(texture2D(tCaustic, ripple).r, texture2D(tCaustic, ripple.yx * 1.21 + 0.3).r);
        totalEmissiveRadiance += belly * vec3(0.10, 0.27, 0.30) * (round_ + net * 1.8) * (1.0 - 0.5 * crease) * (0.86 + 0.28 * grain) * (1.0 - back) * uDim;   // Licht, das der Meeresgrund zurückwirft, mit seinen Kringeln
      }` });
    const far = new Whale(1.7, 0.5);
    const geometry = manta(); geometry.userData.better = () => manta(true);
    this.travellers = [
      { mesh: new T.Mesh(geometry, ray), size: 1.5, speed: 0.085, at: (t) => [Math.cos(t) * 13, 4.0 + Math.sin(t * 2) * 0.7, Math.sin(t) * 4.5 - 13] },
      { mesh: new T.Mesh(geometry, ray), size: 1.05, speed: 0.1, at: (t) => [Math.cos(t + 2.6) * 9 + 1, 2.2 + Math.sin(t * 2) * 0.5, Math.sin(t + 2.6) * 5 - 11] },
      { whale: far, mesh: far.mesh, size: 1.7, speed: -0.028, at: (t) => [Math.cos(t - 1.2) * 27, 9.5 + Math.sin(t * 3) * 1.2, Math.sin(t - 1.2) * 14 - 17] }];
    for (const t of this.travellers) t.lane = this.lane((q) => t.at(q * TWICE / 2), { margin: t.whale ? 2.6 : t.size, low: t.whale ? 4 : 1.3, count: 100 });
    for (const t of this.travellers) { t.mesh.frustumCulled = false; if (!t.whale) t.mesh.scale.setScalar(t.size); this.group.add(t.mesh); }
  }

  /** rnd läuft weiter wie früher, damit alles danach an seinem Platz bleibt */
  jellies(rnd) {
    this.jellyList = jellyfish();
    for (const j of this.jellyList) { rnd(); this.group.add(j.g); }
  }

  snow(rnd) {
    const count = 1500, box = new T.Vector3(34, 13, 30);
    const position = new Float32Array(count * 3), seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      position.set([(rnd() - 0.5) * box.x, rnd() * box.y, (rnd() - 0.5) * box.z], i * 3);
      seed[i] = rnd();
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(position, 3));
    g.setAttribute('aSeed', new T.BufferAttribute(seed, 1));
    this.snowMaterial = new T.ShaderMaterial({ uniforms: { uTime: uniforms.uTime, uRich: uniforms.uRich, uScale: { value: 800 }, uTint: { value: new T.Vector3() },
      uBox: { value: box } }, vertexShader: SNOW_VERTEX, fragmentShader: SNOW_FRAGMENT, transparent: true,
    depthWrite: false, blending: T.AdditiveBlending });
    const points = new T.Points(this.flakes = g, this.snowMaterial);
    points.frustumCulled = false;
    this.group.add(points);
  }

  /** Eine neue Bahn für ein Tier. Sie legt sich von selbst um alles, was dort steht */
  lane(path, options) { const lane = new Lane(path, options); lane.plan(this.solids, height); lane.fresh = true; this.lanes.push(lane); this.due.add(lane); return lane; }

  /** Am Grund hat sich etwas verändert: Alle Bahnen werden neu gelegt */
  replan() { this.due = new Set(this.lanes); this.reefs = null; }

  /** Eine Bahn je Bild, damit nichts stockt. Beim ersten Mal alle sofort */
  swimlanes(dt) {
    const away = this.back > 0, stands = this.built > 0 || Boolean(this.parade && this.parade !== 'wait');
    if (away !== this.away || stands !== this.home.on) { this.away = away; this.home.on = stands; this.replan(); }
    let turn = true;
    for (const lane of this.due) if (lane.fresh || turn) { turn &&= lane.fresh; lane.plan(this.solids, height, lane.fresh); lane.fresh = false; this.due.delete(lane); }
    for (const lane of this.lanes) lane.update(dt);
    // Jeder Schwarm kennt nur die Hindernisse an seiner Bahn
    this.reefs ??= this.schoolLanes.map((lane) => { const way = Array.from({ length: 80 }, (_, i) => lane.path(i / 80)); return this.solids.filter((o) => way.some((p) => Math.hypot(p[0] - o.at[0], p[2] - o.at[2]) < Math.max(o.r[0], o.r[2]) * 2 + 2)); });
  }

  /** Alles, was sich gerade bewegt und Platz braucht */
  get yields() { return this.hulls.length ? [...this.movers, ...this.hulls] : this.movers; }

  /** Lenkt ein Tier weich um alles herum, was gerade da ist. margin: wie breit es ist */
  steer(p, margin) { return around(around(p, this.solids, margin), this.yields, margin); }

  /** Hält die Kamera aus Wrack, Station und Felsen heraus und über dem Grund. */
  keepClear(p) {
    const k = this.group.scale.x, at = around([p.x / k, p.y / k, p.z / k], this.solids, 0.55, 8);
    p.set(at[0], Math.max(at[1], height(at[0], at[2]) + 0.45), at[2]).multiplyScalar(k);
  }

  /** Wie dicht das Riff bewachsen ist, 0 bis 1. Beim ersten Mal sofort, danach wächst es langsam nach. */
  flourish(level) {
    this.goal = level;
    this.garden ??= level;
  }

  update(time, scale, dt, hasStation, camera) {
    if (this.garden !== null) {
      this.garden = Math.abs(this.goal - this.garden) < 0.002 ? this.goal : this.garden + (this.goal - this.garden) * (1 - Math.exp(-dt * 0.6));
      uniforms.uReef.value = 0.45 + 0.55 * Math.min(1, this.garden * 1.5);
      const { now } = this, ease = 1 - Math.exp(-dt * 1.5), wide = Math.min(this.reach, 60);   // nichts springt: Was wegfällt, wird erst kleiner
      now.reach = Math.abs(now.reach - wide) < 0.05 || now.reach > 60 && wide === 60 ? wide : Math.min(now.reach, 60) + (wide - Math.min(now.reach, 60)) * ease;
      now.crowd = Math.abs(now.crowd - this.crowd) < 0.004 ? this.crowd : now.crowd + (this.crowd - now.crowd) * ease;
      now.lush = now.lush === null || Math.abs(now.lush - this.lush) < 0.004 ? this.lush : now.lush + (this.lush - now.lush) * ease;
      this.flakes.setDrawRange(0, now.crowd === 1 ? Infinity : Math.round(this.flakes.attributes.position.count * now.crowd));
      for (const c of this.crowds) c.grow(this.past ?? Math.min(this.garden, now.lush), now.reach === 60 ? 1e3 : now.reach);
    }
    this.group.scale.setScalar(scale); uniforms.uGround.value = scale;
    this.group.updateMatrixWorld();
    this.look(camera);
    this.back = this.visit ?? 0;   // schaut man die Station an, ziehen die Schwärme dahinter vorbei statt vor der Kamera
    this.home.k = this.built;
    this.swimlanes(dt);
    const { yields, now } = this, reefs = yields.length ? this.reefs.map((r) => [...r, ...yields]) : this.reefs;
    this.fishData.forEach((f, i) => {
      const s = f.school % 2 ? -1 : 1, t = (time * 0.11 + f.school * 2.1 - f.lag) * s, lane = this.schoolLanes[f.school];
      const here = now.crowd === 1 ? 1 : smooth(now.crowd - (i * 0.618) % 1, 0, 0.06);
      if (!this.life.fish[f.school] || !here) { this.fishMesh.setMatrixAt(i, dummy.matrix.makeScale(0, 0, 0)); return; }
      const a = lane.at(t / TWICE), b = lane.at((t + 0.02 * s) / TWICE), pulse = 1 + 0.25 * Math.sin(time * 0.5 + f.school * 2), w = Math.sin(time * 0.9 + f.wander) * 0.12;
      const solids = reefs[f.school], bob = Math.sin(time + i) * 0.08;
      dummy.position.set(...around([a[0] + f.dx * pulse + w, a[1] + f.dy * pulse + bob, a[2] + f.dz * pulse], solids, 0.15));
      const to = around([b[0] + f.dx * pulse + w * 1.4, b[1] + f.dy * pulse + bob, b[2] + f.dz * pulse], solids, 0.15), here_ = dummy.position;
      const hx = to[0] - here_.x + (b[0] - a[0]) * 0.35, hz = to[2] - here_.z + (b[2] - a[2]) * 0.35, most = Math.hypot(hx, hz) * 0.45;   // sie steigen schräg und stellen sich nie senkrecht
      dummy.lookAt(here_.x + hx, here_.y + Math.min(most, Math.max(-most, to[1] - here_.y)), here_.z + hz);
      dummy.scale.setScalar(f.size * this.life.fish[f.school] * here);
      dummy.updateMatrix();
      this.fishMesh.setMatrixAt(i, dummy.matrix);
    });
    this.fishMesh.instanceMatrix.needsUpdate = true; if (this.kinds) for (const { instanceMatrix } of this.kinds) instanceMatrix.needsUpdate = true;
    for (const t of this.travellers) {
      if (t.whale) { t.whale.swim(dt, time, (d) => t.lane.at((time * t.speed) / (TWICE / 2) + d / t.lane.long)); continue; }   // seine Wirbelsäule folgt der Bahn
      const k = time * t.speed, on = k + Math.sign(t.speed) * 0.03, a = t.lane.at(k / (TWICE / 2)), b = t.lane.at(on / (TWICE / 2));
      if (yields.length) { around(a, yields, t.size); around(b, yields, t.size); }
      t.mesh.position.set(...a);
      dummy.position.set(...a);
      dummy.lookAt(...b);
      t.mesh.quaternion.copy(dummy.quaternion);
      const c = t.lane.at((on + Math.sign(t.speed) * 0.05) / (TWICE / 2)), bend = (b[0] - a[0]) * (c[2] - b[2]) - (b[2] - a[2]) * (c[0] - b[0]), far = Math.hypot(b[0] - a[0], b[2] - a[2]) * Math.hypot(c[0] - b[0], c[2] - b[2]) || 1;   // in Kurven legt er sich hinein
      t.roll = (t.roll ?? 0) + (T.MathUtils.clamp(bend / far * 3.4, -0.62, 0.62) - (t.roll ?? 0)) * (1 - Math.exp(-dt * 0.9)); t.mesh.rotateZ(t.roll + Math.sin(time * 0.31 + t.size * 7) * 0.05);
    }
    for (const [i, j] of this.jellyList.entries()) {
      const size = this.life.jelly[i];
      j.g.visible = size > 0.01;
      j.g.scale.setScalar(Math.max(0.01, j.size * size));
      j.g.position.y = j.y + Math.sin(time * 0.17 + j.seed) * 0.35 + j.stroke(time) + 5 * this.back;   // über der Station hingen sonst nur ihre Fäden ins Bild
      j.g.position.x = j.x + Math.sin(time * 0.10 + j.seed) * 0.8; j.g.position.z = j.z;
      j.g.rotation.set(0, 0, Math.sin(time * 0.3 + j.seed) * 0.13);
      if (j.g.visible) {   // Das Wasser schiebt sie zur Seite, Schirm voran. Gemessen wird zwischen Schirm und Fäden
        const { x, y, z } = j.g.position, s = j.g.scale.x, low = 0.45 * j.long * s, p = this.steer([x, y - low, z], (0.35 + 0.5 * j.long) * s), dx = p[0] - x, dz = p[2] - z;
        j.g.position.set(p[0], p[1] + low, p[2]); j.g.rotation.x += clamp(dz * 0.16, -0.5, 0.5); j.g.rotation.z -= clamp(dx * 0.16, -0.5, 0.5);
      }
    }
    // Außerhalb der Schlussszene ist sie einfach da. Dort baut assembly.js sie Stück für Stück auf (staged) und macht die Lichter an
    this.built = this.lit = Number(this.parade !== 'wait' && Boolean(hasStation || this.parade));
    this.station.visible = this.built > 0;
    if (this.station.visible && !this.staged) this.base.show(this.lit);
    this.meridian.settled(this.station.visible);
  }
}
