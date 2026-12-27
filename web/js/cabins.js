// Die Zimmer hinter den Bullaugen der Meridian: Maschinenraum, Kojen, Kombüse, Adas Schreibtisch und Brücke, vom Heck zum Bug.
// Jedes rechnet der Shader aus dem Blickwinkel aus: Rückwand, davor zwei Ebenen mit Möbeln, Boden, Decke, Lampe. Das kostet kein einziges Dreieck.
import * as T from '../vendor/three.js';
import { rich, uniforms } from './shaders.js';
import { furnished, PANE, PANE_HEAD, QUARTERS, quarters } from './quarters.js';
import { INSIDE, inside } from './salons.js';

/** Mitte, Größe und Abstand der Bullaugen am Rumpf, siehe submarine() in nature.js */
export const PORTS = { x: -0.95, gap: 0.62, y: 0.3, z: 0.775, r: 0.158, lean: 0.35 };

const ROOMS = /* glsl */`
  uniform float uTime, uDim, uTone[5], uCrew; uniform sampler2D tSand; varying vec3 vRoom, vEye;
  float dice(float n) { return fract(sin(n * 78.233) * 43758.5453); }
  float soft = 0.03;   // so weich sind alle Kanten: von nah scharf, von Weitem höchstens ein Bildpunkt
  float block(vec2 p, vec2 at, vec2 half_) { vec2 d = abs(p - at) - half_; return smoothstep(soft, -soft * 0.5, max(d.x, d.y)); }
  float disc(vec2 p, vec2 at, float r) { return smoothstep(soft, -soft * 0.6, length(p - at) - r); }
  float hoop(vec2 p, vec2 at, float r, float w) { return smoothstep(soft, -soft * 0.6, abs(length(p - at) - r) - w); }
  float line_(vec2 p, vec2 a, vec2 b, float w) { vec2 q = p - a, d = b - a; return smoothstep(soft, -soft * 0.6, length(q - d * clamp(dot(q, d) / dot(d, d), 0.0, 1.0)) - w); }
  /** Rundes Rohr: hell in der Mitte, dunkel am Rand */
  float round_(float v, float at, float w) { return sqrt(max(0.0, 1.0 - pow((v - at) / w, 2.0))); }
  void lay(inout vec3 c, vec3 what, float cover) { c = mix(c, what, clamp(cover, 0.0, 1.0)); }

  vec3 wall(int id, vec2 w) {
    vec3 c;
    if (id == 0) {   // Maschinenraum: Blech mit Kupferrohren und Druckmessern
      c = vec3(0.17, 0.24, 0.22) * (0.8 + 0.2 * step(0.06, fract(w.x * 1.1)));
      for (float i = 0.0; i < 3.0; i++) { float at = 0.95 - i * 0.30, w_ = 0.10 - i * 0.015; if (abs(w.y - at) < w_) c = mix(vec3(0.62, 0.27, 0.10), vec3(0.45, 0.36, 0.14), i * 0.5) * (0.25 + 0.95 * round_(w.y, at, w_)); }
      for (float i = -1.0; i < 2.0; i++) { vec2 at = vec2(i * 0.78, -0.12); lay(c, vec3(0.55, 0.42, 0.18), disc(w, at, 0.24)); lay(c, vec3(0.93, 0.90, 0.78), disc(w, at, 0.18)); float a = 0.8 + i + 0.35 * sin(uTime * (1.3 + i * 0.4)); lay(c, vec3(0.65, 0.08, 0.04), line_(w, at, at + 0.15 * vec2(sin(a), cos(a)), 0.012)); }
    } else if (id == 1) {   // Kojen: Holztäfelung, ein Bild vom Leuchtturm
      c = vec3(0.50, 0.31, 0.16) * (0.75 + 0.25 * smoothstep(0.0, 0.08, abs(fract(w.x * 1.9) - 0.5))) * (0.9 + 0.15 * dice(floor(w.x * 1.9)));
      vec2 p = w - vec2(0.95, 0.78); lay(c, vec3(0.75, 0.55, 0.22), block(p, vec2(0.0), vec2(0.36, 0.30))); vec3 view_ = mix(vec3(0.08, 0.32, 0.42), vec3(0.85, 0.62, 0.36), smoothstep(-0.10, 0.02, p.y)); lay(view_, vec3(0.92, 0.88, 0.80), block(p, vec2(0.06, 0.02), vec2(0.035, 0.15))); lay(view_, vec3(0.72, 0.13, 0.08), block(p, vec2(0.06, 0.04), vec2(0.036, 0.03)) + block(p, vec2(0.06, 0.18), vec2(0.045, 0.03))); lay(c, view_, block(p, vec2(0.0), vec2(0.29, 0.23)));
    } else if (id == 2) {   // Kombüse: Kacheln, darüber ein Bord mit Tellern und Tassen
      vec2 k = fract(w * 3.0); c = mix(vec3(0.24, 0.34, 0.36), mix(vec3(0.80, 0.78, 0.68), vec3(0.16, 0.42, 0.50), step(0.80, dice(floor(w.x * 3.0) + floor(w.y * 3.0) * 13.0))), step(0.07, k.x) * step(0.07, k.y));
      lay(c, vec3(0.36, 0.20, 0.09), block(w, vec2(0.0, 0.42), vec2(1.6, 0.05)));
      for (float i = -2.0; i < 3.0; i++) { vec2 at = vec2(i * 0.56, 0.67); vec3 tone = i == 0.0 ? vec3(0.76, 0.20, 0.10) : mod(i, 2.0) == 0.0 ? vec3(0.92, 0.88, 0.76) : vec3(0.20, 0.50, 0.58); lay(c, tone * (0.75 + 0.35 * smoothstep(0.24, 0.0, length(w - at + vec2(0.08, -0.08)))), disc(w, at, 0.215)); lay(c, tone * 0.7, hoop(w, at, 0.13, 0.008)); }
      for (float i = -2.0; i < 2.0; i++) { vec2 at = vec2(0.28 + i * 0.56, 0.20); lay(c, vec3(0.93, 0.88, 0.76), max(block(w, at, vec2(0.085, 0.09)), hoop(w, at + vec2(0.10, 0.0), 0.05, 0.012))); }
    } else if (id == 3) {   // Adas Schreibtisch: Baupläne an der Wand und ein volles Bücherbord
      c = vec3(0.42, 0.29, 0.17) * (0.8 + 0.2 * step(0.05, fract(w.y * 1.6)));
      vec2 p = w - vec2(-0.55, 0.32); lay(c, vec3(0.05, 0.17, 0.36), block(p, vec2(0.0), vec2(0.72, 0.52))); vec3 ink = vec3(0.65, 0.85, 1.0);
      lay(c, ink, max(max(hoop(p, vec2(0.0, -0.14), 0.27, 0.004) * step(-0.14, p.y), line_(p, vec2(-0.55, -0.15), vec2(0.55, -0.15), 0.004)), max(hoop(p, vec2(0.40, -0.14), 0.13, 0.004) * step(-0.14, p.y), line_(p, vec2(-0.48, 0.36), vec2(0.10, 0.36), 0.004))));
      lay(c, vec3(0.80, 0.72, 0.52), block(w, vec2(0.95, -0.10), vec2(0.30, 0.24))); lay(c, vec3(0.30, 0.16, 0.08), hoop(w, vec2(0.95, -0.10), 0.12, 0.008) + line_(w, vec2(0.75, -0.24), vec2(1.12, 0.05), 0.006));
      lay(c, vec3(0.28, 0.15, 0.07), block(w, vec2(0.95, 0.42), vec2(0.52, 0.04)));
      float book = floor((w.x - 0.45) * 9.0), high = 0.22 + 0.16 * dice(book); lay(c, 0.18 + 0.72 * vec3(dice(book * 1.7), dice(book * 3.1) * 0.7, dice(book * 5.3) * 0.6), step(0.45, w.x) * step(w.x, 1.42) * step(0.46, w.y) * step(w.y, 0.46 + high) * step(0.10, fract((w.x - 0.45) * 9.0)));
    } else {   // Brücke: runde Anzeigen und eine Seekarte, Lämpchen blinken
      c = vec3(0.12, 0.19, 0.23) * (0.85 + 0.15 * step(0.04, fract(w.y * 1.3)));
      for (float i = 0.0; i < 6.0; i++) { vec2 at = vec2(-1.15 + mod(i, 3.0) * 0.62, 0.72 - floor(i / 3.0) * 0.62); lay(c, vec3(0.66, 0.49, 0.20), disc(w, at, 0.25)); lay(c, vec3(0.02, 0.10, 0.10), disc(w, at, 0.20)); float a = i * 1.3 + 0.5 * sin(uTime * (0.5 + 0.13 * i) + i); lay(c, i == 4.0 ? vec3(0.3, 1.6, 0.9) : vec3(1.5, 0.95, 0.35), max(line_(w, at, at + 0.16 * vec2(sin(a), cos(a)), 0.012), hoop(w, at, 0.175, 0.006))); }
      lay(c, vec3(0.70, 0.78, 0.70), block(w, vec2(0.98, 0.45), vec2(0.48, 0.42))); lay(c, vec3(0.38, 0.56, 0.42), disc(w, vec2(0.80, 0.60), 0.17) + disc(w, vec2(1.18, 0.27), 0.12)); lay(c, vec3(0.75, 0.10, 0.05), line_(w, vec2(0.66, 0.18), vec2(1.10, 0.66), 0.010));
      for (float i = 0.0; i < 9.0; i++) lay(c, mix(vec3(0.15, 1.5, 0.8), vec3(1.8, 0.6, 0.15), step(0.55, dice(i))) * (0.25 + 0.75 * step(0.35, dice(i + floor(uTime * 0.8 + i * 0.37)))), disc(w, vec2(-1.3 + i * 0.32, -0.38), 0.045));
    }
    return c;
  }
  /** Was weiter hinten steht. a: Deckung */
  vec4 back(int id, vec2 s) {
    vec4 o = vec4(0.0);
    if (id == 0) {   // die Maschine: drei Kolben stampfen, sobald sie Strom hat
      float run = uTone[0]; vec3 green = vec3(0.12, 0.27, 0.21);
      for (float i = -1.0; i < 2.0; i++) { float up = 0.12 * sin(uTime * 2.6 * run + i * 2.1); lay(o.rgb, vec3(0.62, 0.68, 0.70) * (0.3 + 0.8 * round_(s.x, i * 0.62, 0.15)), block(s, vec2(i * 0.62, -0.16 + up), vec2(0.13, 0.26))); o.a = max(o.a, block(s, vec2(i * 0.62, -0.16 + up), vec2(0.13, 0.26))); }
      float body = block(s, vec2(0.0, -0.95), vec2(1.15, 0.58)); lay(o.rgb, green * (0.7 + 0.5 * smoothstep(-1.4, -0.4, s.y)), body); lay(o.rgb, vec3(0.55, 0.40, 0.16), block(s, vec2(0.0, -0.40), vec2(1.18, 0.045))); o.a = max(o.a, max(body, block(s, vec2(0.0, -0.40), vec2(1.18, 0.045))));
      for (float i = -3.0; i < 4.0; i++) lay(o.rgb, vec3(0.60, 0.46, 0.20), disc(s, vec2(i * 0.32, -0.58), 0.035));
    } else if (id == 1) {   // zwei Betten übereinander mit bunten Decken
      for (float i = 0.0; i < 2.0; i++) { float y = -0.92 + i * 1.0; vec3 cloth = i < 1.0 ? vec3(0.62, 0.14, 0.09) : vec3(0.10, 0.34, 0.46);
        lay(o.rgb, vec3(0.30, 0.17, 0.08), block(s, vec2(0.0, y - 0.17), vec2(1.5, 0.07))); lay(o.rgb, cloth * (0.62 + 0.38 * smoothstep(0.10, 0.14, abs(fract(s.x * 1.5) - 0.5)) + 0.06 * sin(s.x * 90.0) * sin(s.y * 90.0)) * (0.75 + 0.6 * smoothstep(y - 0.12, y + 0.16, s.y)), block(s, vec2(0.28, y + 0.02), vec2(1.10, 0.13 + 0.03 * sin(s.x * 5.0)))); lay(o.rgb, vec3(0.93, 0.90, 0.80), block(s, vec2(-1.08, y + 0.06), vec2(0.27, 0.12)));
        o.a = max(o.a, max(block(s, vec2(0.0, y - 0.17), vec2(1.5, 0.07)), max(block(s, vec2(0.28, y + 0.02), vec2(1.10, 0.13 + 0.03 * sin(s.x * 5.0))), block(s, vec2(-1.08, y + 0.06), vec2(0.27, 0.12))))); }
      float post = max(block(s, vec2(-1.42, 0.0), vec2(0.05, 1.5)), max(block(s, vec2(1.20, 0.0), vec2(0.035, 1.5)), block(s, vec2(1.42, 0.0), vec2(0.035, 1.5)))); post = max(post, step(1.2, s.x) * step(s.x, 1.42) * step(0.86, fract(s.y * 2.4))); lay(o.rgb, vec3(0.38, 0.21, 0.09), post); o.a = max(o.a, post);
    } else if (id == 2) {   // Herd mit Kessel, der Dampf steigt auf
      float oven = block(s, vec2(-0.25, -0.92), vec2(0.80, 0.52)); lay(o.rgb, vec3(0.10, 0.12, 0.13), oven); lay(o.rgb, vec3(1.9, 0.62, 0.14) * (0.8 + 0.2 * sin(uTime * 7.0) * sin(uTime * 4.3)), block(s, vec2(-0.25, -0.98), vec2(0.42, 0.17)) * (0.35 + 0.65 * step(0.3, fract(s.x * 6.0)))); lay(o.rgb, vec3(0.50, 0.38, 0.17), block(s, vec2(-0.25, -0.41), vec2(0.86, 0.045)));
      float pot = max(disc(s * vec2(1.0, 1.15), vec2(-0.45, -0.20), 0.22), max(line_(s, vec2(-0.26, -0.18), vec2(-0.08, 0.0), 0.035), hoop(s, vec2(-0.45, 0.04), 0.14, 0.015) * step(0.0, s.y))); lay(o.rgb, vec3(0.80, 0.42, 0.16) * (0.5 + 0.8 * smoothstep(0.25, 0.0, length(s - vec2(-0.52, -0.08)))), pot);
      o.a = max(max(oven, block(s, vec2(-0.25, -0.41), vec2(0.86, 0.045))), pot);
      float up = s.y - 0.05, steam = smoothstep(0.16, 0.0, abs(s.x + 0.05 - 0.06 * sin(s.y * 6.0 - uTime * 1.6) - up * 0.10)) * smoothstep(0.0, 0.15, up) * smoothstep(1.0, 0.3, up) * 0.35; o.rgb = mix(o.rgb, vec3(0.9), steam * (1.0 - o.a)); o.a = max(o.a, steam);
      float sink = block(s, vec2(1.02, -0.80), vec2(0.42, 0.64)); lay(o.rgb, vec3(0.52, 0.33, 0.17) * (0.75 + 0.25 * step(0.06, abs(s.x - 1.02))), sink); lay(o.rgb, vec3(0.75, 0.80, 0.80), block(s, vec2(1.02, -0.17), vec2(0.46, 0.04))); o.a = max(o.a, max(sink, block(s, vec2(1.02, -0.17), vec2(0.46, 0.04))));
    } else if (id == 3) {   // Tisch mit Lampe, Büchern und Globus
      float desk = max(block(s, vec2(0.0, -0.62), vec2(1.45, 0.06)), max(block(s, vec2(-1.15, -1.0), vec2(0.28, 0.42)), block(s, vec2(1.25, -1.0), vec2(0.06, 0.42)))); lay(o.rgb, vec3(0.44, 0.24, 0.10) * (0.8 + 0.2 * step(0.1, fract(s.y * 4.0))), desk); o.a = desk;
      float globe = disc(s, vec2(0.92, -0.22), 0.25), foot = max(hoop(s, vec2(0.92, -0.22), 0.30, 0.014), block(s, vec2(0.92, -0.53), vec2(0.13, 0.035))); lay(o.rgb, vec3(0.66, 0.48, 0.18), foot); lay(o.rgb, mix(vec3(0.08, 0.34, 0.50), vec3(0.34, 0.50, 0.20), smoothstep(0.1, 0.3, sin(s.x * 17.0 + uTime * 0.15) * sin(s.y * 14.0 + 1.0))) * (0.5 + 0.8 * smoothstep(0.35, 0.0, length(s - vec2(0.84, -0.12)))), globe); o.a = max(o.a, max(globe, foot));
      for (float i = 0.0; i < 3.0; i++) { float b = block(s, vec2(0.18 + 0.03 * i, -0.51 + i * 0.09), vec2(0.27 - i * 0.03, 0.04)); lay(o.rgb, i < 1.0 ? vec3(0.60, 0.15, 0.09) : i < 2.0 ? vec3(0.13, 0.38, 0.46) : vec3(0.74, 0.55, 0.22), b); o.a = max(o.a, b); }
      float hood = smoothstep(0.03, -0.02, abs(s.x + 0.62) - 0.26 + (s.y + 0.02) * 0.45) * smoothstep(-0.06, -0.02, s.y) * smoothstep(0.36, 0.32, s.y), arm = max(line_(s, vec2(-0.62, -0.54), vec2(-0.62, 0.0), 0.022), block(s, vec2(-0.62, -0.54), vec2(0.17, 0.03))); lay(o.rgb, vec3(0.60, 0.44, 0.17), arm); lay(o.rgb, vec3(0.45, 1.05, 0.55), hood); o.a = max(o.a, max(hood, arm));
    } else {   // das Steuerrad
      vec2 at = vec2(-0.15, -0.28); float a = 0.25 * sin(uTime * 0.35), wheel = max(hoop(s, at, 0.50, 0.05), disc(s, at, 0.11)); vec2 p = s - at; p = mat2(cos(a), sin(a), -sin(a), cos(a)) * p;
      for (float i = 0.0; i < 4.0; i++) { vec2 e = vec2(sin(i * 0.7854), cos(i * 0.7854)); wheel = max(wheel, line_(p, -e * 0.70, e * 0.70, 0.026)); }
      float stand = block(s, vec2(-0.15, -1.05), vec2(0.20, 0.50)); lay(o.rgb, vec3(0.22, 0.30, 0.33), stand); lay(o.rgb, vec3(0.62, 0.36, 0.13) * (0.75 + 0.5 * smoothstep(-0.8, 0.3, s.y)), wheel); lay(o.rgb, vec3(0.85, 0.64, 0.25), disc(s, at, 0.09)); o.a = max(stand, wheel);
    }
    return o;
  }
  /** Was gleich hinter der Scheibe hängt oder steht */
  vec4 front(int id, vec2 s) {
    vec4 o = vec4(0.0);
    if (id == 0) { float pipe = block(s, vec2(-0.86, 0.0), vec2(0.10, 1.6)); lay(o.rgb, vec3(0.60, 0.26, 0.10) * (0.25 + 0.9 * round_(s.x, -0.86, 0.11)), pipe); vec2 at = vec2(0.62, -0.42); float hub = max(hoop(s, at, 0.27, 0.038), max(line_(s, at - vec2(0.25, 0.0), at + vec2(0.25, 0.0), 0.022), line_(s, at - vec2(0.0, 0.25), at + vec2(0.0, 0.25), 0.022))); lay(o.rgb, vec3(0.80, 0.13, 0.07), hub); o.a = max(pipe, hub); }
    else if (id == 1) { float w = 0.30 + 0.05 * sin(s.y * 2.5); o = vec4(vec3(0.16, 0.36, 0.33) * (0.55 + 0.55 * abs(sin(s.x * 16.0))), smoothstep(0.03, -0.02, s.x + 1.32 - w)); }
    else if (id == 2) { for (float i = 0.0; i < 3.0; i++) { float x = -0.45 + i * 0.50, y = 0.80 - 0.10 * mod(i, 2.0), r = 0.20 - 0.03 * i; float pan = max(disc(s, vec2(x, y - 0.28), r), line_(s, vec2(x, y - 0.1), vec2(x, 1.4), 0.018)); lay(o.rgb, mix(vec3(0.72, 0.34, 0.12), vec3(0.45, 0.50, 0.52), step(0.5, i) * step(i, 1.5)) * (0.55 + 0.7 * smoothstep(0.26, 0.0, length(s - vec2(x - 0.07, y - 0.20)))), pan); o.a = max(o.a, pan); } }
    else if (id == 3) { float mug = max(block(s, vec2(0.52, -0.80), vec2(0.12, 0.14)), hoop(s, vec2(0.68, -0.80), 0.075, 0.018)); lay(o.rgb, vec3(0.92, 0.86, 0.72), mug); lay(o.rgb, vec3(0.20, 0.44, 0.60), block(s, vec2(0.52, -0.78), vec2(0.12, 0.03))); o.a = mug; for (float i = 0.0; i < 2.0; i++) { float roll = line_(s, vec2(-0.95 + i * 0.16, -1.0), vec2(-0.72 + i * 0.05, -0.18 - i * 0.12), 0.055); lay(o.rgb, vec3(0.88, 0.80, 0.60) * (0.8 + i * 0.15), roll); o.a = max(o.a, roll); } }
    else { float tube = max(block(s, vec2(0.80, 0.4), vec2(0.13, 1.3)), block(s, vec2(0.80, -0.42), vec2(0.21, 0.15))); lay(o.rgb, vec3(0.45, 0.52, 0.55) * (0.3 + 0.9 * round_(s.x, 0.80, 0.22)), tube); float grip = max(block(s, vec2(0.49, -0.44), vec2(0.13, 0.035)), block(s, vec2(1.11, -0.44), vec2(0.13, 0.035))); lay(o.rgb, vec3(0.60, 0.30, 0.10), grip); o.a = max(tube, grip); }
    return o;
  }
  vec3 cabin(vec2 q, vec3 dir, int id) {
    vec3 size = vec3(1.62, 1.32, 3.7), p = vec3(q, 0.0), d = normalize(dir); d.z = min(d.z, -0.02);
    vec3 far = (sign(d) * size - p) / d; far.z = -size.z / d.z;
    float t = min(far.x, min(far.y, far.z)); vec3 hit = p + d * t, c;
    vec3 bulb = vec3(0.0, 1.02, -1.75), warm = vec3(1.0, 0.76, 0.48);
    soft = clamp(fwidth(vRoom.y) * 2.2, 0.010, 0.08);
    #define LAMP(h) (1.0 / (0.42 + 0.42 * dot((h) - bulb, (h) - bulb)))
    if (t == far.z) c = wall(id, hit.xy); else if (t == far.y) c = d.y > 0.0 ? vec3(0.55, 0.50, 0.40) * (0.7 + 0.3 * step(0.08, fract(hit.z * 1.4))) : vec3(0.30, 0.17, 0.09) * (0.7 + 0.5 * step(0.5, fract(hit.x * 2.2)));
    else c = vec3(0.45, 0.42, 0.34) * (0.75 + 0.25 * step(0.08, fract(hit.z * 1.2)));
    c *= 0.72 + 0.62 * texture2D(tSand, (t == far.x ? hit.zy : t == far.y ? hit.xz : hit.xy) * vec2(0.09, 0.31) + float(id) * 0.17).a;   // Maserung und Gebrauchsspuren
    if (t == far.z) c *= 1.0 - 0.45 * back(id, hit.xy * 0.88 + vec2(-0.05, 0.13)).a;   // Schatten der Möbel an der Wand
    c *= warm * LAMP(hit) * 1.9;
    vec2 s = (p + d * (-2.7 / d.z)).xy; vec4 o;
    if (max(abs(s.x) - size.x, abs(s.y) - size.y) < 0.0) { o = back(id, s); c = mix(c, o.rgb * warm * LAMP(vec3(s, -2.7)) * 1.8, o.a); }
    // Ab und zu geht jemand von einem Ende des Bootes zum anderen
    s = (p + d * (-2.0 / d.z)).xy; float walk = mod(uTime, 40.0) * 1.35 - 6.0, x = s.x + float(id) * 3.24 - walk, step_ = 0.03 * abs(sin(uTime * 4.6));
    if (uCrew > 0.5 && abs(x) < 0.7 && abs(s.x) < size.x) {   // rote Mütze, blauer Pullover
      vec2 m = vec2(x, s.y - step_); vec2 b = abs(m - vec2(0.0, -0.78)) - vec2(0.12, 0.62); float body = smoothstep(soft, -soft, length(max(b, 0.0)) - 0.20), head = disc(m, vec2(0.02, 0.28), 0.165);
      vec3 glow_ = warm * min(LAMP(vec3(s, -2.0)), 0.85) * 1.35;
      vec3 knit = vec3(0.10, 0.20, 0.34) * (0.82 + 0.18 * step(0.5, fract(m.y * 11.0))) * (0.55 + 0.6 * round_(m.x, 0.0, 0.34)); lay(knit, vec3(0.80, 0.76, 0.64), step(0.0, 0.05 - abs(m.y + 0.42)) * 0.85);
      c = mix(c, knit * glow_, body); c = mix(c, vec3(0.40, 0.25, 0.15) * (0.5 + 0.6 * round_(m.x, 0.02, 0.18)) * glow_, max(head, block(m, vec2(0.0, 0.08), vec2(0.07, 0.10)) * (1.0 - body)));
      float cap = disc(m, vec2(0.02, 0.32), 0.18) * step(0.30, m.y); lay(c, vec3(0.72, 0.11, 0.07) * (0.55 + 0.6 * round_(m.x, 0.02, 0.19)) * glow_, max(cap, disc(m, vec2(0.02, 0.52), 0.05))); lay(c, vec3(0.85, 0.80, 0.70) * glow_, block(m, vec2(0.02, 0.31), vec2(0.175, 0.03)));
    }
    c += vec3(3.0, 2.1, 1.15) * disc((p + d * (bulb.z / d.z)).xy, bulb.xy, 0.10) + vec3(0.9, 0.5, 0.2) * 0.28 * smoothstep(0.7, 0.0, length((p + d * (bulb.z / d.z)).xy - bulb.xy));
    s = (p + d * (-1.05 / d.z)).xy; o = front(id, s);
    return mix(c, o.rgb * warm * LAMP(vec3(s, -1.05)) * 1.5, o.a);
  }`;

/** Alle zehn Scheiben als ein Netz: fünf auf jeder Seite, vom Heck zum Bug */
export function panes() {
  const position = [], normal = [], side = [], room = [], index = [], n = 32, { x, gap, y, z, r, lean } = PORTS;
  for (const s of [1, -1]) for (let k = 0; k < 5; k++) {
    const from = position.length / 3, up = [0, Math.cos(lean), -Math.sin(lean) * s], out = [0, Math.sin(lean), Math.cos(lean) * s];
    for (let i = 0; i <= n; i++) {
      const u = i ? Math.cos(i / n * Math.PI * 2) : 0, v = i ? Math.sin(i / n * Math.PI * 2) : 0;
      position.push(x + k * gap + u * r * s, y + up[1] * v * r + out[1] * 0.02, z * s + up[2] * v * r + out[2] * 0.02);
      normal.push(...out); side.push(s, 0, 0); room.push(u, v, k);
      if (i) index.push(from, from + i, from + (i % n) + 1);
    }
  }
  const g = new T.BufferGeometry();
  for (const [name, data] of Object.entries({ position, normal, aSide: side, aRoom: room })) g.setAttribute(name, new T.Float32BufferAttribute(data, 3));
  return g.setIndex(index);
}

/** look: uTone = wie hell jedes der fünf Zimmer ist, uCrew = 1, sobald jemand an Bord wohnt */
export function cabins(look) {
  const material = new T.MeshBasicMaterial(), fine = () => rich.on && furnished(); material.userData.glows = true;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, look, quarters, inside);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aSide, aRoom; varying vec3 vRoom, vEye;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec3 eye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz - position; vRoom = aRoom; vEye = vec3(dot(eye, aSide), dot(eye, cross(normal, aSide)), dot(eye, normal)); }`);
    if (fine()) {   // echte Zimmer, siehe quarters.js
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${PANE_HEAD}`).replace('#include <project_vertex>', `#include <project_vertex>\n${PANE}`);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uTime, uDim, uTone[5], uCrew; varying vec3 vRoom, vEye;\n${QUARTERS}${INSIDE}`).replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        { vec2 q = vRoom.xy; float tone = 0.0, depth; int id = int(vRoom.z + 0.5); for (int i = 0; i < 5; i++) if (i == id) tone = uTone[i];
          vec3 way = bend(-vEye), room = look(q, way, id, 0.0, depth);
          // Ab und zu geht jemand durch das Boot und verdeckt kurz das Licht
          float walk = mod(uTime, 46.0) * 1.05 - 8.0, x = q.x + way.x / -way.z * 1.5 + (float(id) - 2.0) * 3.9 - walk, y = q.y + way.y / -way.z * 1.5;
          if (uCrew > 0.5 && abs(x) < 0.8 && depth > 1.5) room = guest(room, vec2(-x, y - 0.42 - 0.022 * abs(sin(uTime * 3.7))) / 1.35, 0.1, -9.0, fwidth(q.y));
          vec3 off = dot(room, vec3(0.3, 0.5, 0.2)) * vec3(0.030, 0.085, 0.100) * uDim;
          diffuseColor.rgb = pane(mix(off, room * 1.25, tone), q, tone, uDim, vRoom.z); }`);
      return;
    }
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${ROOMS}`).replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
      { vec2 q = vRoom.xy; float r = length(q), tone = 0.0; int id = int(vRoom.z + 0.5);
        for (int i = 0; i < 5; i++) if (i == id) tone = uTone[i];
        vec3 eye = normalize(vEye); float rim = pow(1.0 - clamp(eye.z, 0.0, 1.0), 3.0), small = smoothstep(0.10, 0.34, fwidth(vRoom.y));
        vec3 room = cabin(q, -vEye, id);
        // Ohne Strom ist es dunkel, aber nicht leer. Ganz von Weitem zählt nur noch, dass Licht brennt, sonst flimmert es
        vec3 c = mix(dot(room, vec3(0.3, 0.5, 0.2)) * vec3(0.020, 0.052, 0.062) * uDim, mix(room * 0.92, vec3(1.35, 0.86, 0.40), small), tone);
        c = mix(c, vec3(0.05, 0.20, 0.25), 0.05 + 0.5 * rim) * mix(uDim, 1.0, tone) + vec3(0.25, 0.42, 0.44) * uDim * smoothstep(0.10, 0.0, abs(q.y - q.x * 0.6 - 0.62) - 0.06) * 0.22 * smoothstep(1.0, 0.7, r);
        diffuseColor.rgb = c * (1.0 - 0.5 * smoothstep(0.82, 1.0, r)); }`);
  };
  material.customProgramCacheKey = () => `meridian cabins${fine() ? ' rich' : ''}`;
  return material;
}
