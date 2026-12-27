// Seegang und Boot im Sturm, siehe storm.js. Hier wird gerechnet, nicht gezeichnet: Wasser, Kamera und Boot benutzen dieselben Zahlen.
// Ein Meter im Film ist etwa vier Meter in echt (das Boot ist gut 6 lang und wäre 25 Meter). Damit Wellen, Gischt und Boot so schwer wirken,
// wie sie wären, fällt alles entsprechend langsamer: Große Wellen brauchen elf Sekunden von Kamm zu Kamm.
export const G = 9.81 / 4;
export const STORM = 37;     // Sekunden, bis sie untergegangen ist
export const HIT = 26;       // da ist der Kamm der großen Welle am Boot
const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
export const smooth = (v, a, b) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Lange Wellen mit spitzen Kämmen: Richtung x, Richtung z, Länge, Höhe */
export const WAVES = [[0.350, 0.937, 52, 0.80], [0.010, 1.000, 33, 0.58], [0.690, 0.724, 21, 0.33], [-0.310, 0.951, 12.5, 0.19], [0.520, 0.854, 7.7, 0.105], [0.880, 0.475, 4.9, 0.062]];
export const speed = (length) => Math.sqrt(G * TAU / length);
/** Höhe und Steigung ohne die große Welle */
export function chop(x, z, t) {
  let y = 0, sx = 0, sz = 0;
  for (const [a, b, length, size] of WAVES) { const k = TAU / length, q = (a * x + b * z) * k - t * speed(length), e = 2.2 * Math.exp(Math.sin(q) - 1) * size, s = e * Math.cos(q) * k; y += e - 1.03 * size; sx += s * a; sz += s * b; }
  return [y, sx, sz];
}

/** Die eine große Welle: siebzehn Meter hoch, und sie bricht genau dort, wo das Boot liegt. Sie läuft in Richtung ROGUE */
export const ROGUE = [0.350, 0.937], PACE = 5.0, BREAK = HIT - 2.45, FALL = 1.62;   // Geschwindigkeit, ab wann die Lippe kippt, und wie lange sie fällt
/** Gestalt zur Zeit t: Höhe, Breite vorn, Breite hinten, wie weit die Lippe geworfen ist und wie tief gefallen */
export function rogue(t) {
  const grow = smooth(t, HIT - 16, HIT - 2.4), after = Math.max(0, t - BREAK - FALL), fall = clamp((t - BREAK) / FALL), spent = 1 - Math.exp(-after * 0.62), back = 1 - smooth(after, 0.15, 1.5);
  return { at: (t - HIT) * PACE, high: mix(3.0, 4.7, grow) * (1 - 0.62 * spent), front: mix(mix(8.5, 2.35, smooth(t, HIT - 11, BREAK + 0.3)), 6.5, spent), rear: mix(12, 9, grow),
    reach: 3.7 * fall * back, drop: 3.25 * fall * fall * back, fall, spent };
}
const side = (w, x, z) => { const u = ROGUE[0] * x + ROGUE[1] * z - w.at, v = ROGUE[0] * z - ROGUE[1] * x; return [u, Math.exp(-((v / 44) ** 2))]; };
/** Höhe über dem übrigen Wasser: hinten flach, vorn steil, davor ein tiefes Tal */
const rise = (w, u) => w.high * (Math.exp(-((u / (u > 0 ? w.front : w.rear)) ** 2)) - 0.20 * Math.exp(-(((u - w.front * 1.9 - 3) / 5) ** 2)));
export function swell(x, z, t) { const w = rogue(t), [u, wide] = side(w, x, z); return chop(x, z, t)[0] + rise(w, u) * wide; }
/** Steigung in x und z */
export function slope(x, z, t, d = 0.12) { return [(swell(x + d, z, t) - swell(x - d, z, t)) / (2 * d), (swell(x, z + d, t) - swell(x, z - d, t)) / (2 * d)]; }
/** Wie schnell das Wasser der brechenden Welle an dieser Stelle nach vorn schießt */
export function rush(x, z, y, t) {
  const w = rogue(t), [u, wide] = side(w, x, z);
  if (t < BREAK) return 0;
  const lip = w.front * 0.5 + 0.4 + w.reach, body = Math.exp(-(((u - lip * 0.5) / (2.2 + 1.5 * w.spent)) ** 2)), under = w.fall < 1 ? smooth(y, w.high * 0.85 - w.drop - 0.8, w.high * 0.85 - w.drop + 0.2) : 1;
  return PACE * 1.25 * body * under * wide * (1 - w.spent * 0.75);
}

// ------------------------------------------------------------------------------------------------ Das Boot
/** Der Rumpf in Scheiben: Platz längs, Halbmesser */
export const HULL = [[-2.9, 0.34], [-2.2, 0.50], [-1.5, 0.66], [-0.75, 0.78], [0, 0.81], [0.75, 0.81], [1.5, 0.81], [2.25, 0.74], [2.95, 0.48]];
const MASS = HULL.map(([, r]) => r * r), ALL = MASS.reduce((a, b) => a + b), MIDDLE = HULL.reduce((s, [a], i) => s + a * MASS[i], 0) / ALL, INERTIA = HULL.reduce((s, [a], i) => s + (a - MIDDLE) ** 2 * MASS[i], 0) / ALL;
/** Anteil einer Scheibe unter Wasser, wenn es d Halbmesser über ihrer Mitte steht */
const sunk = (d) => { const c = clamp(d, -1, 1); return 0.5 + (c * Math.sqrt(1 - c * c) + Math.asin(c)) / Math.PI; };
const FLOAT = sunk(0.16);   // so tief liegt sie in ruhigem Wasser

/** Rechnet die Fahrt einmal voraus, in festen kleinen Schritten: Dann ist sie auf jedem Rechner dieselbe, und jede Stelle des Films lässt sich einzeln zeigen.
 *  take: from, to, at (Platz), heading (0 = Bug nach x), pace (Fahrt voraus). Macht nach jedem Stück eine Pause, siehe voyage und storm.js */
export function* sailing({ from, to, at = [0, 0], heading, pace = 0, doomed = false }) {
  const STEP = 1 / 60, WARM = 7, frames = [], slams = [];
  let [x, z] = at, y = swell(x, z, from - WARM), vx = 0, vy = 0, vz = 0, yaw = heading, wyaw = 0, pitch = 0, wpitch = 0, roll = 0, wroll = 0, wet = 0, calm = 0, gap = 0;
  for (let t = from - WARM, n = 0; t <= to + 0.1; t += STEP) {
    if (++n % 12 === 0) yield;
    const c = Math.cos(yaw), s = -Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), flood = doomed ? Math.max(0, t - HIT - 0.4) : 0;
    let fy = -G, turn = 0, fx = 0, fz = 0, spin = 0, hit = 0, deep = 0;
    HULL.forEach(([a, r], i) => {
      const m = MASS[i] / ALL, arm = a - MIDDLE, px = x + c * a * cp, pz = z + s * a * cp, py = y + a * sp, h = swell(px, pz, t), f = sunk((h - py) / r), [gx, gz] = slope(px, pz, t);
      // Leck am Heck: Hinten läuft sie zuerst voll, der Bug zuletzt
      const leak = 1 - 0.96 * smooth(flood, 1.2 + (a + 2.9) * 0.62, 4.2 + (a + 2.9) * 0.95), lift = G * f / FLOAT * leak, water = (swell(px, pz, t + 0.03) - swell(px, pz, t - 0.03)) / 0.06;
      const vel = vy + wpitch * arm * cp, drag = (water - vel) * f * mix(4.2, 1.3, smooth(flood, 3.5, 7)), force = lift + drag;
      fy += m * force; turn += m * force * arm * cp; deep += m * f;
      const shot = rush(px, pz, py + r * 0.6, t), q = shot * 0.40;
      const ax = -G * gx * f * 0.8 + ROGUE[0] * q - (vx - c * pace) * f * 0.75, az = -G * gz * f * 0.8 + ROGUE[1] * q - (vz - s * pace) * f * 0.75;
      fx += m * ax; fz += m * az; spin += m * arm * (az * c - ax * s); hit += m * shot;
    });
    const across = -s * (ROGUE[0]) + c * (ROGUE[1]), [gx, gz] = slope(x, z, t), lean = Math.atan(-gx * -s + -gz * c) * -1;   // Steigung quer zum Boot
    // Rollen: Der Kiel zieht sie wieder gerade, das Wasser kippt sie mit seiner Oberfläche, und die brechende Welle trifft den Turm
    const torque = -1.05 * Math.sin(roll - lean * -0.75) * mix(1, 0.75, smooth(flood, 1, 5)) - wroll * (0.42 + 0.5 * smooth(flood, 2, 5)) + across * hit * 0.36 * Math.max(0, Math.cos(roll * 0.8));
    vy += fy / 1.45 * STEP; wpitch += (turn / INERTIA / 1.35 - wpitch * 0.3) * STEP; vx += fx / 1.2 * STEP; vz += fz / 1.2 * STEP; wroll += torque * STEP; wyaw += (spin / INERTIA * 0.4 - wyaw * 1.1 + (yaw - heading) * (doomed ? 0.05 : 0.5)) * STEP;
    vy *= 1 - 0.10 * STEP * Math.abs(vy) * Number(deep > 0.95) * 6;
    x += vx * STEP; y += vy * STEP; z += vz * STEP; pitch += wpitch * STEP; roll += wroll * STEP; yaw -= wyaw * STEP;
    pitch = clamp(pitch, -1.1, 1.1);
    if (t < from - 1e-6) continue;
    // Der Bug schlägt ein: Wie heftig, merkt sich die Gischt
    const bow = [x + c * 2.9 * cp, y + 2.9 * sp, z + s * 2.9 * cp], h = swell(bow[0], bow[2], t), into = (h - bow[1] - gap) / STEP; gap = h - bow[1];
    calm -= STEP;
    if (h > bow[1] - 0.1 && into > 0.6 && calm < 0 && t > from + 1) { slams.push({ t, at: [bow[0], h, bow[2]], force: into, yaw, v: [vx, vz] }); calm = 1.1; }
    const over = swell(x, z, t) - y; wet = Math.max(wet - STEP * 0.42, smooth(over, 0.35, 0.95), smooth(h - bow[1], 0.2, 0.9) * 0.9);   // so nass ist das Deck: Es läuft langsam wieder ab
    frames.push([x, y, z, yaw, pitch, roll, wet, deep]);
  }
  return { from, to, slams, at(t) { const u = clamp((t - from) / STEP, 0, frames.length - 1.001), i = Math.floor(u), k = u - i; return frames[i].map((v, j) => mix(v, frames[i + 1][j], k)); } };
}
/** Die ganze Fahrt auf einmal */
export function voyage(take) { const sail = sailing(take); for (;;) { const { done, value } = sail.next(); if (done) return value; } }
