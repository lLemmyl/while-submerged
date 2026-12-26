// Die Klänge selbst: Donner, Regen, ächzendes Metall, Blasen, Saiten, Glas. Nichts davon ist eine Aufnahme, alles wird hier einmal
// ausgerechnet und danach nur noch abgespielt, siehe kit.js. Das läuft als Worker, damit nichts dabei stockt. Jeder Klang ist jedes Mal derselbe.
const TAU = Math.PI * 2, { sin, cos, exp, tanh, random: _, min, max, floor, sqrt, abs } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t, smooth = (v, a, b) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const dice = (seed) => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ------------------------------------------------------------------------------------------------ Werkzeug
const make = (rate, seconds) => new Float32Array(floor(rate * seconds));
/** Lauteste Stelle auf `top` bringen. Kanäle gemeinsam, sonst kippt das Bild zur Seite */
function level(top, ...channels) { let peak = 1e-9; for (const d of channels) for (let i = 0; i < d.length; i++) peak = max(peak, abs(d[i])); for (const d of channels) for (let i = 0; i < d.length; i++) d[i] *= top / peak; return channels; }
/** Nahtlose Schleife: Das Ende wird über den Anfang geblendet und abgeschnitten */
function seam(d, n) { const out = d.slice(0, d.length - n), end = d.length - n; for (let i = 0; i < n; i++) { const k = i / n; out[i] = d[i] * sin(k * Math.PI / 2) + d[end + i] * cos(k * Math.PI / 2); } return out; }
/** Schwingt nach wie ein Körper aus Blech, Glas oder Holz. f(t) darf wandern. ring: Sekunden, bis der Ton verklungen ist */
function body(out, input, rate, f, ring, gain) {
  const moving = typeof f === 'function', r = exp(-6.9 / (ring * rate)), b = -r * r; let a = 2 * r * cos(TAU * (moving ? f(0) : f) / rate), y1 = 0, y2 = 0;
  const g = gain * (1 - r) * 2.2;
  for (let i = 0; i < out.length; i++) { if (moving && i % 32 === 0) a = 2 * r * cos(TAU * f(i / rate) / rate); const y = (input[i] ?? 0) * g * 24 + a * y1 + b * y2; y2 = y1; y1 = y; out[i] += y; }
}
/** Rauschen in rosa: gleich laut in jeder Oktave, so klingen Wind und Wasser */
function pink(rand, n) {
  const d = new Float32Array(n); let a = 0, b = 0, c = 0, e = 0, f = 0;
  for (let i = 0; i < n; i++) { const w = rand() * 2 - 1; a = 0.99765 * a + w * 0.0990460; b = 0.96300 * b + w * 0.2965164; c = 0.57000 * c + w * 1.0526913; e = 0.99886 * e + w * 0.0555179; f = 0.99332 * f + w * 0.0750759; d[i] = (a + b + c + e + f + w * 0.1848) * 0.16; }
  return d;
}
const white = (rand, n) => { const d = new Float32Array(n); for (let i = 0; i < n; i++) d[i] = rand() * 2 - 1; return d; };
/** Tiefpass und Hochpass, die mit der Zeit wandern dürfen */
function low(d, rate, f, order = 2) { for (let o = 0; o < order; o++) { let y = 0, k = 0; for (let i = 0; i < d.length; i++) { if (i % 32 === 0) k = 1 - exp(-TAU * (typeof f === 'function' ? f(i / rate) : f) / rate); y += (d[i] - y) * k; d[i] = y; } } return d; }
function high(d, rate, f, order = 1) { for (let o = 0; o < order; o++) { let y = 0, k = 0; for (let i = 0; i < d.length; i++) { if (i % 32 === 0) k = 1 - exp(-TAU * (typeof f === 'function' ? f(i / rate) : f) / rate); y += (d[i] - y) * k; d[i] -= y; } } return d; }
/** Eine Blase: Je kleiner, desto höher, und beim Aufsteigen zieht ihr Ton nach oben */
function bubble(d, rate, at, f, size, climb = 0.9) {
  const ring = clamp(16 / f + 0.004, 0.006, 0.12), n = floor(ring * 5 * rate), start = floor(at * rate); let p = 0;
  for (let i = 0; i < n; i++) { const t = i / rate; p += TAU * f * (1 + climb * t / ring * 0.22) / rate; d[(start + i) % d.length] += sin(p) * size * exp(-t / ring) * min(1, i / 24); }
}

// ------------------------------------------------------------------------------------------------ Wetter und Wasser
const rain = (rate, rand) => [0, 1].map(() => {
  const n = floor(rate * 5.5), hiss = high(low(white(rand, n), rate, 7800, 1), rate, 1500), d = new Float32Array(n), taps = new Float32Array(n);
  for (let i = 0; i < 2600; i++) taps[floor(rand() * n)] += (rand() < 0.5 ? -1 : 1) * rand() ** 5;
  for (const [f, ring, g] of [[1750, 0.012, 0.5], [2900, 0.009, 0.6], [4700, 0.006, 0.5]]) body(d, taps, rate, f, ring, g);
  level(0.55, d); level(0.45, hiss);
  for (let i = 0; i < n; i++) d[i] += hiss[i] * (0.86 + 0.14 * sin(i / rate * 2.1 + rand() * 0.02));
  return seam(d, floor(rate * 0.5));
});
/** Regen auf Blech, von innen gehört: Jeder Tropfen lässt eine Platte klingen */
const tin = (rate, rand) => [0, 1].map((side) => {
  const n = floor(rate * 5.5), d = new Float32Array(n);
  [[410, 0.11], [655, 0.10], [930, 0.085], [1340, 0.07], [1930, 0.05], [2750, 0.035]].forEach(([f, ring], k) => {
    const taps = new Float32Array(n); for (let i = 0; i < 230; i++) taps[floor(rand() * n)] += rand() ** 4 + 0.03;
    body(d, taps, rate, f * (side ? 1.037 : 1), ring, 1 / (1 + k * 0.28)); body(d, taps, rate, f * 1.59 * (side ? 0.985 : 1), ring * 0.6, 0.35 / (1 + k * 0.3));
  });
  return seam(d, floor(rate * 0.5));
});
/** Donner. near: erst reißt der Himmel, dann rollt es. Fern bleibt nur das Rollen */
function thunder(rate, rand, near, seconds) {
  const sides = [0, 1].map(() => pink(rand, floor(rate * seconds))), n = sides[0].length, blows = [];
  for (let i = 0; i < (near ? 24 : 15); i++) { const t = (near ? 0.10 : 0.55) + rand() ** 1.7 * seconds * 0.62; blows.push([t, 0.03 + rand() * (near ? 0.10 : 0.35), 0.22 + rand() * 0.8, (0.3 + rand() * 0.9) * exp(-t / (seconds * 0.36)), rand()]); }
  sides.forEach((d, side) => {
    for (let i = 0, e = 0, step = 0; i < n; i++) {
      if (i % 64 === 0) { const t = (i + 64) / rate; let goal = 0; for (const [at, up, down, size, pan] of blows) { const u = t - at; if (u > 0 && u < 5) goal += size * (u < up ? u / up : exp(-(u - up) / down)) * (0.55 + 0.9 * (side ? pan : 1 - pan)); } step = (goal * (near ? 1 : smooth(t, 0.2, 2.6)) * (1 - smooth(t, seconds - 1.4, seconds)) - e) / 64; }
      e += step; d[i] *= e;
    }
    low(d, rate, (t) => near ? 95 + 1500 * exp(-t * 1.25) : 70 + 230 * exp(-t * 0.5), 2);
  });
  level(1, ...sides);
  for (const d of sides) for (let i = 0; i < n; i++) d[i] = tanh(d[i] * 2.4);   // etwas übersteuert: So bleibt auch auf kleinen Lautsprechern etwas vom Rollen übrig
  if (near) sides.forEach((d, side) => {
    const crack = high(white(rand, floor(rate * 0.75)), rate, 320), marks = [...Array(15)].map(() => [rand() ** 1.6 * 0.42, 0.3 + rand() * 0.7, 0.006 + rand() * 0.03]);
    for (let i = 0; i < crack.length; i++) { const t = i / rate; let e = 0.10 * exp(-t * 7); for (const [at, size, down] of marks) { const u = t - at - side * 0.0006; if (u > 0) e += size * exp(-u / down); } crack[i] *= e; }
    low(crack, rate, (t) => 7000 * exp(-t * 3.4) + 500, 1); level(0.62, crack);
    for (let i = 0; i < crack.length; i++) d[i] = d[i] * 0.86 + crack[i];
  });
  return level(0.95, ...sides);
}
/** Eine Welle stürzt: erst der Schlag, dann tost der Schaum und zischt aus */
function surf(rate, rand, { seconds, boom, attack, fade, bright, fizz }) {
  const n = floor(rate * seconds), sides = [0, 1].map(() => pink(rand, n)); let p = 0;
  const beat = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / rate; p += TAU * (34 + 62 * exp(-t * 6.5)) / rate; beat[i] = tanh(sin(p) * 2.2) * exp(-t * 3.4) * min(1, t / 0.006); }
  for (const d of sides) {
    const foam = high(white(rand, n), rate, 2300), grains = new Float32Array(n); let g = 0;
    for (let i = 0; i < n; i++) { if (rand() < 0.012) g = rand(); grains[i] = g; } low(grains, rate, 34, 1);
    for (let i = 0; i < n; i++) { const t = i / rate; d[i] *= min(1, t / attack) * (exp(-t / fade) + 0.16 * exp(-t / (fade * 3))) * (0.7 + 0.6 * grains[i]); foam[i] *= smooth(t, attack * 0.5, attack * 2 + 0.25) * exp(-t / (fade * 2.1)) * grains[i] * fizz; }
    low(d, rate, (t) => bright * exp(-t / (fade * 1.1)) + 420, 1); level(0.8, d);
    for (let i = 0; i < n; i++) d[i] = (d[i] + beat[i] * boom + foam[i]) * (1 - smooth(i / n, 0.8, 1));
  }
  return level(0.95, ...sides);
}
const bubbles = (rate, rand) => [0, 1].map(() => { const d = make(rate, 5); for (let i = 0; i < 330; i++) { const f = 260 * 2 ** (rand() ** 0.8 * 3.1); bubble(d, rate, rand() * 5, f, (0.25 + rand()) * (300 / f) ** 0.6, 0.6 + rand()); } return d; });
/** Luft, die unter Wasser aus einem Leck bricht: Sie blubbert in dicken Blasen, dazwischen rauscht es */
function gush(rate, rand) {
  return level(0.9, ...[0, 1].map(() => {
    const n = floor(rate * 5.5), d = low(pink(rand, n), rate, 900, 1); let g = 0, goal = 0;
    for (let i = 0; i < n; i++) { if (rand() < 26 / rate) goal = rand() ** 1.5; g += (goal - g) * 0.004; d[i] *= 0.12 + g * 1.1; }
    level(0.42, d); for (let i = 0; i < 420; i++) { const f = 95 * 2 ** (rand() * 3); bubble(d, rate, rand() * 5.4, f, (0.10 + rand() * 0.20) * (200 / f) ** 0.35, 1.3); }
    return seam(d, floor(rate * 0.5));
  }));
}
function drop(rate, rand, f) { const d = make(rate, 0.5); bubble(d, rate, 0.004, f, 1, 2.4); bubble(d, rate, 0.052, f * 1.72, 0.35, 2); for (let i = 0; i < rate * 0.004; i++) d[i] += (rand() * 2 - 1) * 0.12; return level(0.9, d); }

// ------------------------------------------------------------------------------------------------ Metall und Maschinen
const HULL = [[1, 1], [1.52, 0.8], [2.13, 0.72], [2.71, 0.5], [3.46, 0.42], [4.35, 0.30], [5.61, 0.20], [7.4, 0.12]];
/** Blech unter Druck: Es klebt und rutscht, klebt und rutscht. Jeder Ruck lässt den Rumpf nachklingen. pace(t): Rucke je Sekunde */
function groan(rate, rand, { seconds, base, pace, bend, ring, dull }) {
  const n = floor(rate * seconds), jerks = new Float32Array(n), d = new Float32Array(n); let next = 0.03, k = 1;
  while (next < seconds - 0.4) { const i = floor(next * rate), size = (0.45 + rand() * 0.55) * sin(Math.PI * clamp(next / (seconds - 0.4))) ** 0.7; for (let j = 0; j < 30 && i + j < n; j++) jerks[i + j] += size * (rand() * 2 - 1) * exp(-j / 7) + size * (j < 5 ? k : 0); k = -k; next += (0.72 + rand() * 0.56) / pace(next / seconds); }
  for (const [ratio, gain] of HULL) body(d, jerks, rate, (t) => base * ratio * bend(t / seconds), ring / ratio ** 0.55, gain);
  low(d, rate, dull, 1); level(1, d); for (let i = 0; i < n; i++) d[i] = tanh(d[i] * 1.7) * (1 - smooth(i / n, 0.86, 1));
  return level(0.9, d);
}
/** Etwas Schweres trifft auf Metall. parts: [Verhältnis, Stärke] */
function strike(rate, rand, { seconds, base, parts, ring, soft = 0.0015, thud = 0, noise = 0.4 }) {
  const n = floor(rate * seconds), hit = new Float32Array(n), d = new Float32Array(n);
  for (let i = 0; i < rate * soft * 5; i++) hit[i] = exp(-i / (rate * soft)) * (1 - noise + noise * (rand() * 2 - 1)) * min(1, i / (rate * soft * 0.6 + 1));
  for (const [ratio, gain, long = 1] of parts) body(d, hit, rate, base * ratio, ring * long / ratio ** 0.75, gain);
  level(1, d); let p = 0; if (thud) for (let i = 0; i < n; i++) { const t = i / rate; p += TAU * (42 + 70 * exp(-t * 22)) / rate; d[i] += sin(p) * exp(-t * 9) * thud; }
  for (let i = 0; i < n; i++) d[i] *= 1 - smooth(i / n, 0.8, 1);
  return level(0.9, d);
}
/** Der kleine Motor: ein Summen aus vielen Obertönen, darin schlagen die Schraubenblätter. Läuft in einer Schleife von zwei Sekunden */
function motor(rate, rand) {
  const d = make(rate, 2), n = d.length, phase = [...Array(16)].map(() => rand() * TAU);
  for (let i = 0; i < n; i++) { const t = i / rate, blade = 0.72 + 0.28 * sin(TAU * 9 * t) ** 3; let v = 0; for (let h = 1; h <= 15; h++) v += sin(TAU * 58 * h * t + phase[h]) / h ** (h % 2 ? 0.95 : 1.5); d[i] = v * blade + 0.10 * sin(TAU * 928 * t + 1.6 * sin(TAU * 9 * t)) + 0.05 * sin(TAU * 1392 * t); }
  return level(0.8, low(d, rate, 1500, 1));
}
/** Ein Kurzschluss: Es knistert und brummt */
function spark(rate, rand) { const d = make(rate, 1.6), n = d.length; let on = 0; for (let i = 0; i < n; i++) { const t = i / rate; if (rand() < 22 / rate) on = 0.4 + rand() * 0.6; on *= 1 - 60 / rate; d[i] = (rand() < 0.05 ? rand() * 2 - 1 : 0) * on * 3 + on * 0.35 * tanh(4 * sin(TAU * 100 * t)) * 0.5; } return level(0.85, low(high(d, rate, 260), rate, 5200, 1)); }

/** Ein Schiffshorn: zwei tiefe Töne, die erst Luft holen, dann stehen sie wie eine Wand */
function shiphorn(rate, rand, tones) {
  const n = floor(rate * 4.4), d = new Float32Array(n), air = low(high(white(rand, n), rate, 300), rate, 1600, 1);
  for (const [f, gain] of tones) { let p = rand(); for (let i = 0; i < n; i++) { const t = i / rate, up = smooth(t, 0, 0.28), bend = 0.965 + 0.035 * up - 0.02 * smooth(t, 3.0, 3.6); p += f * bend * (1 + 0.0015 * sin(TAU * 5.3 * t)) / rate; p -= floor(p); d[i] += (tanh(3.2 * sin(TAU * p) + 1.1) - 0.45 + 0.35 * sin(TAU * 3 * p) + 0.22 * sin(TAU * 5 * p + 1)) * gain; } }
  for (let i = 0; i < n; i++) { const t = i / rate; d[i] = (d[i] + air[i] * 0.10) * smooth(t, 0, 0.16) * (1 - smooth(t, 3.0, 3.5)); }
  return level(0.9, low(d, rate, (t) => 340 + 1500 * smooth(t, 0.05, 0.5), 1));
}
/** Möwen: Jeder Ruf steigt kurz an und fällt dann ab, heiser vom vielen Schreien. calls: [Beginn, Länge, Höhe] */
function gull(rate, rand, calls) {
  const d = make(rate, calls.at(-1)[0] + calls.at(-1)[1] + 0.2), rough = low(white(rand, d.length), rate, 90, 1); level(1, rough);
  for (const [at, long, f] of calls) { let p = 0; const from = floor(at * rate), n = floor(long * rate); for (let i = 0; i < n; i++) { const u = i / n, pitch = f * (0.72 + 0.42 * smooth(u, 0, 0.22) - 0.40 * smooth(u, 0.30, 1)) * (1 + 0.035 * rough[from + i]); p += TAU * pitch / rate; d[from + i] += (sin(p) + 0.75 * sin(2 * p + 0.4) + 0.55 * sin(3 * p) + 0.28 * sin(4 * p) + 0.15 * sin(5 * p)) * sin(Math.PI * u ** 0.6) ** 0.8 * (0.8 + 0.25 * rough[from + i]); } }
  return level(0.8, high(low(d, rate, 4800, 1), rate, 500));
}
/** Ein Wal singt: lange Bögen, die nach oben gleiten und wieder fallen. path: [Zeit, Tonhöhe] */
function whale(rate, rand, path) {
  const n = floor(rate * (path.at(-1)[0] + 0.3)), d = new Float32Array(n), breath = low(pink(rand, n), rate, 900, 1); let p = 0, k = 0;
  for (let i = 0; i < n; i++) { const t = i / rate; while (k < path.length - 2 && t > path[k + 1][0]) k++; const [a, f, g] = path[k], [b, h, m] = path[k + 1], u = smooth(t, a, b), pitch = f * (h / f) ** u, loud = g + (m - g) * u; p += TAU * pitch * (1 + 0.006 * sin(TAU * 4.1 * t)) / rate; d[i] = (sin(p) + 0.42 * sin(2 * p + 0.6) + 0.20 * sin(3 * p + 1) + 0.09 * sin(4 * p) + breath[i] * 0.35) * loud; }
  return level(0.85, d);
}

// ------------------------------------------------------------------------------------------------ Instrumente. Jedes ist auf den Ton gestimmt, der in RECIPES dabeisteht
const hertz = (note) => 440 * 2 ** ((note - 69) / 12);
/** Gestrichene Saiten: mehrere Geigen oder Celli, jede etwas anders gestimmt und mit eigenem Beben. Schleife */
function strings(rate, rand, note) {
  const f = hertz(note), size = 2048, wave = new Float32Array(size + 1), top = min(70, floor(5600 / f));
  for (let h = 1; h <= top; h++) { const fh = f * h, colour = 1 / h ** 1.05 * (1 + 0.9 * exp(-(((fh - 480) / 260) ** 2)) + 0.5 * exp(-(((fh - 1150) / 420) ** 2))) / (1 + (fh / 3000) ** 3), p = h * 1.7; for (let i = 0; i < size; i++) wave[i] += sin(TAU * h * i / size + p) * colour; }
  wave[size] = wave[0];
  const n = floor(rate * 5.2), sides = [new Float32Array(n), new Float32Array(n)];
  for (let v = 0; v < 6; v++) { const off = 2 ** ((v - 2.5) * 4.2 / 1200 + (rand() - 0.5) * 0.001), beat = 4.6 + rand() * 1.3, deep = 0.0022 + rand() * 0.0014, start = rand() * TAU, pan = v / 5; let p = rand();
    for (let i = 0; i < n; i++) { const t = i / rate; p += f * off * (1 + deep * sin(TAU * beat * t + start)) / rate; p -= floor(p); const q = p * size, j = floor(q), s = wave[j] + (wave[j + 1] - wave[j]) * (q - j), swell = 0.86 + 0.14 * sin(t * (0.9 + v * 0.23) + start); sides[0][i] += s * swell * (1 - pan * 0.75); sides[1][i] += s * swell * (0.25 + pan * 0.75); } }
  return level(0.7, ...sides.map((d) => seam(d, floor(rate * 1.2))));
}
/** Hörner: rund und warm, zu viert. Schleife */
function brass(rate, rand, note) {
  const f = hertz(note), size = 2048, wave = new Float32Array(size + 1), top = min(40, floor(5000 / f));
  for (let h = 1; h <= top; h++) { const fh = f * h, colour = 1 / h ** 0.75 * (0.6 + 1.1 * exp(-(((fh - 420) / 260) ** 2))) / (1 + (fh / 1250) ** 2.6); for (let i = 0; i < size; i++) wave[i] += sin(TAU * h * i / size + h * 0.35) * colour; }
  wave[size] = wave[0];
  const n = floor(rate * 4.6), sides = [new Float32Array(n), new Float32Array(n)];
  for (let v = 0; v < 4; v++) { let p = rand(), drift = 0; const off = 2 ** ((v - 1.5) * 4 / 1200), start = rand() * TAU, pan = v / 3; for (let i = 0; i < n; i++) { const t = i / rate; if (i % 512 === 0) drift = drift * 0.92 + (rand() - 0.5) * 0.0007; p += f * off * (1 + drift + 0.0011 * sin(TAU * 4.7 * t + start)) / rate; p -= floor(p); const q = p * size, j = floor(q), s = (wave[j] + (wave[j + 1] - wave[j]) * (q - j)) * (0.92 + 0.08 * sin(t * 1.9 + start)); sides[0][i] += s * (0.9 - pan * 0.6); sides[1][i] += s * (0.3 + pan * 0.6); } }
  return level(0.7, ...sides.map((d) => seam(d, floor(rate * 1.1))));
}
/** Stimmen, die „u“ singen. Schleife */
function choir(rate, rand, note) {
  const f = hertz(note), size = 2048, wave = new Float32Array(size + 1), top = min(40, floor(4200 / f));
  for (let h = 1; h <= top; h++) { const fh = f * h, colour = (exp(-(((fh - 340) / 130) ** 2)) + 0.42 * exp(-(((fh - 760) / 190) ** 2)) + 0.06 * exp(-(((fh - 2500) / 500) ** 2)) + 0.05 / h) ; for (let i = 0; i < size; i++) wave[i] += sin(TAU * h * i / size + h * h * 0.6) * colour; }
  wave[size] = wave[0];
  const n = floor(rate * 5.2), sides = [new Float32Array(n), new Float32Array(n)], air = low(high(white(rand, n), rate, 1400), rate, 3600, 1);
  for (let v = 0; v < 7; v++) { let p = rand(), drift = 0; const beat = 4.9 + rand() * 1.1, start = rand() * TAU, off = 2 ** ((v - 3) * 5 / 1200), pan = (v * 3 % 7) / 6;
    for (let i = 0; i < n; i++) { const t = i / rate; if (i % 512 === 0) drift = drift * 0.9 + (rand() - 0.5) * 0.0012; p += f * off * (1 + drift + 0.0045 * sin(TAU * beat * t + start)) / rate; p -= floor(p); const q = p * size, j = floor(q), s = wave[j] + (wave[j + 1] - wave[j]) * (q - j); sides[0][i] += s * (1 - pan * 0.8); sides[1][i] += s * (0.2 + pan * 0.8); } }
  level(0.7, ...sides); for (const d of sides) for (let i = 0; i < n; i++) d[i] += air[i] * 0.012;
  return sides.map((d) => seam(d, floor(rate * 1.2)));
}
/** Eine gezupfte Saite, wie bei einer Harfe */
function harp(rate, rand, note, { bright = 0.55, long = 1 } = {}) {
  const f = hertz(note), size = rate / f, n = floor(rate * 4), d = new Float32Array(n), line = new Float32Array(floor(size) + 2), N = floor(size - 0.5), frac = size - 0.5 - N, keep = exp(-6.9 / (f * 3.4 * long)); let last = 0, ap = 0, before = 0;
  let y = 0; for (let i = 0; i < N; i++) { y += ((rand() * 2 - 1) - y) * bright; line[i] = y; } for (let i = N - 1; i >= floor(N * 0.22); i--) line[i] -= 0.8 * line[i - floor(N * 0.22)];
  const c = (1 - frac) / (1 + frac);
  for (let i = 0, k = 0; i < n; i++) { const v = line[k], soft = (v + last) * 0.5 * keep; last = v; ap = c * soft + before - c * ap; before = soft; line[k] = ap; d[i] = v; k = (k + 1) % N; }
  for (let i = 0; i < n; i++) d[i] *= min(1, i / 40) * (1 - smooth(i / n, 0.75, 1));
  return level(0.85, high(d, rate, 40));
}
/** Schwingende Körper: Glas, Holz, Glocke, Klavier. parts: [Verhältnis, Stärke, Dauer] */
function chime(rate, rand, note, { seconds, parts, knock = 0.05, beat = 0 }) {
  const f = hertz(note), n = floor(rate * seconds), d = new Float32Array(n);
  for (const [ratio, gain, long] of parts) { if (f * ratio > rate * 0.45) continue; const w = TAU * f * ratio / rate, p = rand() * 0.6, r = exp(-6.9 / long / rate), a = 2 * r * cos(w), b = -r * r; let y1 = sin(p) * gain, y2 = sin(p - w) * gain / r, sway = 1;   // eine Schwingung, die ausklingt: jeder Wert folgt aus den beiden davor
    for (let i = 0; i < min(n, long * rate * 1.3); i++) { if (beat && i % 32 === 0) sway = 1 + beat * sin(TAU * (1.1 + ratio * 0.3) * i / rate); d[i] += y1 * sway; const y = a * y1 + b * y2; y2 = y1; y1 = y; } }
  const tick = low(white(rand, floor(rate * 0.03)), rate, 3800, 1); for (let i = 0; i < tick.length; i++) d[i] += tick[i] * knock * exp(-i / rate * 260);
  for (let i = 0; i < n; i++) d[i] *= min(1, i / 28) * (1 - smooth(i / n, 0.8, 1));
  return level(0.85, d);
}
const GLASS = { seconds: 4.2, knock: 0.05, beat: 0.12, parts: [[1, 1, 4], [2.002, 0.20, 2.6], [2.76, 0.16, 1.3], [5.40, 0.07, 0.6], [8.93, 0.03, 0.25]] };
const WOOD = { seconds: 1.4, knock: 0.35, parts: [[1, 1, 1.1], [3.93, 0.30, 0.28], [9.2, 0.10, 0.10]] };
const BELL = { seconds: 7, knock: 0.05, beat: 0.10, parts: [[0.5, 0.55, 7], [1, 0.9, 5.6], [1.19, 0.42, 4.4], [1.5, 0.26, 3.4], [2, 0.44, 3.2], [2.52, 0.16, 2], [2.66, 0.13, 1.9], [3.01, 0.12, 1.5], [4.17, 0.08, 0.9], [5.43, 0.05, 0.6]] };
/** Klavier, weich angeschlagen: Die Obertöne liegen eine Spur zu hoch, wie bei echten Saiten */
const PIANO = (note) => ({ seconds: 4.6, knock: 0.10, parts: [...Array(14)].flatMap((_, i) => { const h = i + 1, r = h * sqrt(1 + 0.0004 * h * h * (note / 55)); return [[r, exp(-i * 0.46) * (h === 7 ? 0.2 : 1), 4.4 / (1 + i * 0.30)], [r * 1.0007, exp(-i * 0.46) * 0.55, 4.8 / (1 + i * 0.25)]]; }) });

// ------------------------------------------------------------------------------------------------ Alle Klänge
const loop = true, at = (note) => ({ note });
/** Name: [Abtastrate, Rezept, { loop, note }] */
export const RECIPES = {
  pink: [32000, (r, q) => level(0.9, ...[0, 1].map(() => seam(high(pink(q, r * 6), r, 38, 2), r))), { loop }],
  rain: [32000, rain, { loop }],
  tin: [22050, (r, q) => level(0.85, ...tin(r, q)), { loop }],
  bubbles: [22050, (r, q) => level(0.85, ...bubbles(r, q)), { loop }],
  gush: [22050, gush, { loop }],
  crack: [32000, (r, q) => thunder(r, q, true, 7), {}],
  rolling: [16000, (r, q) => thunder(r, q, false, 8), {}],
  rolling2: [16000, (r, q) => thunder(r, q, false, 7), {}],
  slap: [32000, (r, q) => surf(r, q, { seconds: 2.6, boom: 0.75, attack: 0.012, fade: 0.32, bright: 3600, fizz: 0.7 }), {}],
  crash: [32000, (r, q) => surf(r, q, { seconds: 7, boom: 0.95, attack: 0.03, fade: 1.25, bright: 5200, fizz: 0.55 }), {}],
  sweep: [32000, (r, q) => surf(r, q, { seconds: 4, boom: 0, attack: 0.9, fade: 1.1, bright: 2600, fizz: 0.8 }), {}],
  drop: [32000, (r, q) => drop(r, q, 820), {}],
  creak: [22050, (r, q) => groan(r, q, { seconds: 3.2, base: 118, pace: (u) => 9 + 34 * sin(Math.PI * u) ** 2, bend: (u) => 1.06 - 0.12 * u, ring: 0.30, dull: 2600 }), {}],
  moan: [22050, (r, q) => groan(r, q, { seconds: 4.6, base: 71, pace: (u) => 52 + 30 * sin(Math.PI * u) - 22 * u, bend: (u) => 1.12 - 0.30 * u + 0.05 * sin(u * 9), ring: 0.55, dull: 1300 }), {}],
  buckle: [22050, (r, q) => groan(r, q, { seconds: 2.6, base: 96, pace: (u) => 70 - 58 * u, bend: (u) => 1.25 - 0.4 * u, ring: 0.42, dull: 3200 }), {}],
  clang: [32000, (r, q) => strike(r, q, { seconds: 4.2, base: 104, parts: HULL, ring: 3.4, soft: 0.004, thud: 0.9 }), {}],
  knock: [32000, (r, q) => strike(r, q, { seconds: 1.4, base: 236, parts: HULL, ring: 0.7, soft: 0.002, thud: 0.4 }), {}],
  motor: [22050, (r, q) => motor(r, q), { loop }],
  spark: [32000, spark, {}],
  horn: [22050, (r, q) => shiphorn(r, q, [[73.42, 1], [110, 0.7], [146.83, 0.35]]), {}],
  gull: [32000, (r, q) => gull(r, q, [[0.02, 0.42, 1180], [0.55, 0.30, 1260], [0.92, 0.24, 1290], [1.22, 0.22, 1270], [1.50, 0.26, 1180]]), {}],
  gull2: [32000, (r, q) => gull(r, q, [[0.02, 0.62, 980], [0.86, 0.50, 1010]]), {}],
  whale: [22050, (r, q) => whale(r, q, [[0, 118, 0], [0.7, 128, 0.7], [1.9, 330, 1], [2.6, 262, 0.75], [3.4, 172, 0.45], [3.9, 196, 0.2], [4.6, 410, 0.85], [5.4, 300, 0.6], [6.6, 128, 0]]), {}],
  celli: [22050, (r, q) => strings(r, q, 45), { loop, ...at(45) }],
  violas: [32000, (r, q) => strings(r, q, 57), { loop, ...at(57) }],
  violins: [32000, (r, q) => strings(r, q, 71), { loop, ...at(71) }],
  brass: [22050, (r, q) => brass(r, q, 57), { loop, ...at(57) }],
  choir: [22050, (r, q) => choir(r, q, 62), { loop, ...at(62) }],
  harplow: [32000, (r, q) => harp(r, q, 50, { bright: 0.4 }), at(50)],
  harp: [32000, (r, q) => harp(r, q, 64), at(64)],
  glass: [32000, (r, q) => chime(r, q, 79, GLASS), at(79)],
  wood: [32000, (r, q) => chime(r, q, 67, WOOD), at(67)],
  bell: [22050, (r, q) => chime(r, q, 50, BELL), at(50)],
  piano: [32000, (r, q) => chime(r, q, 57, PIANO(57)), at(57)],
  pianohigh: [32000, (r, q) => chime(r, q, 72, PIANO(72)), at(72)],
};
/** Rechnet einen Klang aus: { rate, channels, loop, note } */
export function render(name) {
  const [rate, recipe, facts] = RECIPES[name], made = recipe(rate, dice([...name].reduce((h, c) => Math.imul(h, 31) + c.charCodeAt(0) | 0, 7)));
  return { rate, channels: Array.isArray(made) ? made : [made], ...facts };
}
// Als Worker: ein Name herein, ein Klang hinaus
if (typeof window === 'undefined' && typeof self !== 'undefined' && self.postMessage) self.onmessage = ({ data }) => { const made = render(data); self.postMessage({ name: data, ...made }, made.channels.map((d) => d.buffer)); };
