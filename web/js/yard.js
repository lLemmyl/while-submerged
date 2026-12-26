// Die Tonspur zum Bau der Station am Ende von Kapitel 2 (assembly.js). Ein Arbeitslied im Dreiertakt: Mit jedem Stück, das aufsetzt,
// kommt ein Instrument dazu. Beim Abpumpen wird es still, mit den Lichtern kommt es zurück, und die kleine Melodie des Spiels kommt in D-Dur an.
// Ein Schlag dauert eine halbe Sekunde, ein Takt anderthalb, eine Einstellung genau vier Takte. Wie eine Tonspur abläuft, steht in tape.js.
import { CUT, DRAIN, HOME, LANDS, LIGHTS, PATTERN, TURN, WELDS } from './assembly.js';
import { line, smooth, Tape } from './tape.js';

const ONLY = ['gush', 'sweep', 'crash', 'spark', 'brass', 'horn', 'wood', 'rain'];
/** In der Reihenfolge, in der man sie zuerst braucht */
export const FILM = ['pink', 'celli', 'motor', 'glass', 'horn', 'creak', 'bubbles', 'violas', 'clang', 'knock', 'sweep', 'wood', 'harplow', 'piano', 'violins', 'bell', 'harp', 'brass', 'rain', 'spark', 'gush', 'drop', 'pianohigh', 'choir', 'crash'];
const { hang, weld, dome, pump, light, back, end } = CUT, BEAT = 0.5, BAR = 1.5;

const DEEP = line([0, 0.26], [pump, 0.24], [pump + 1, 0.34], [light, 0.30], [back, 0.22], [end, 0.16]), HELPER = line([0.6, 0], [2.5, 0.06], [12, 0.06], [13, 0.035], [weld, 0.045], [weld + 0.5, 0.07], [dome, 0.05], [pump, 0.03], [light, 0.02], [back - 2, 0.05], [back + 2, 0.04], [end - 1, 0]);
const PEARLS = line([0, 0.05], [3, 0.16], [weld, 0.16], [weld + 0.3, 0.08], [dome, 0.14], [pump, 0.10], [pump + 1, 0.42], [DRAIN[0][1] - 0.6, 0.46], [light, 0.20], [DRAIN[1][1], 0.10], [end, 0.05]);
const PUMP = line([DRAIN[0][0] - 0.6, 0], [DRAIN[0][0] + 0.3, 0.75], [DRAIN[0][1] - 0.8, 0.85], [DRAIN[0][1] + 0.1, 0.25], [DRAIN[1][1] - 0.6, 0.20], [DRAIN[1][1] + 0.2, 0]), HUM = line([LIGHTS[0], 0], [LIGHTS[1], 0.030], [end, 0.022]);
const EAR = line([0, 2100], [hang, 2300], [weld - 0.05, 2300], [weld + 0.05, 5200], [dome - 0.05, 5200], [dome + 0.05, 2600], [pump, 2600], [light, 3400], [end, 2600]);
const burn = (s) => Math.max(...WELDS.map(([a, b]) => smooth(s, a, a + 0.1) * (1 - smooth(s, b - 0.1, b))));

export default class Yard extends Tape {
  constructor(sound) { super(sound, FILM, ONLY); this.rest = 4; this.plan(this.noises(), this.score()); }

  beds(s) {
    const { far } = this, w = burn(s);
    this.open(EAR(s));
    this.bed('deep', 'pink', DEEP(s) * 0.5, 130 + 40 * Math.sin(s * 0.5), { to: far, rate: 0.6 });
    this.bed('helper', 'motor', HELPER(s) * (0.8 + 0.2 * Math.sin(s * 1.3)), 1500, { to: far, pan: 0.3 }, 1.9 + 0.35 * Math.sin(s * 0.9)); this.bed('helper2', 'motor', HELPER(s) * 0.7, 1200, { to: far, pan: -0.4 }, 1.5 + 0.3 * Math.sin(s * 0.7 + 2));
    this.bed('pearls', 'bubbles', PEARLS(s) * 0.5, 3000, { to: far });
    this.bed('torch', 'rain', w * (0.16 + 0.10 * Math.sin(s * 57) * Math.sin(s * 31)), 7200, { to: far, type: 'bandpass', q: 0.8, rate: 1.5, pan: -0.15, soon: 0.02 }); this.bed('arc', 'pink', w * 0.10, 2600, { to: far, type: 'bandpass', q: 1.5, rate: 1.4, soon: 0.02 });
    this.bed('pump', 'gush', PUMP(s) * 0.40, 1900, { to: far, rate: 0.7 }); this.bed('pump2', 'motor', PUMP(s) * 0.20, 520, { to: far }, 0.8 + 0.25 * smooth(s, ...DRAIN[0]));
    this.bed('hum', 'motor', HUM(s), 380, {}, 1.0);
  }

  noises() {
    const out = [], hit = (at, ...rest) => out.push([at, () => this.hit(...rest)]), wet = (at, name, options) => hit(at, name, { outside: true, wet: 0.45, ...options });
    wet(0.5, 'horn', { level: 0.10, cut: 420, wet: 1.4 }); wet(1.0, 'creak', { level: 0.14, rate: 1.2, pan: -0.4, wet: 0.8 }); wet(3.0, 'creak', { level: 0.20, rate: 0.9, pan: 0.3, wet: 0.7 });
    // Jedes Stück setzt nach Größe auf: Schlag, Nachhall im Blech, Sand
    const heavy = { gardenLegs: 0.55, labLegs: 0.38, garden: 0.95, dockLegs: 0.34, lab: 0.55, dock: 0.62, east: 0.34, tower: 0.42, west: 0.55, dish: 0.18, dockDome: 0.22, beds: 0.42, power: 0.2, dome: 0.62 }, place = { lab: -0.5, tower: -0.5, dish: -0.5, west: -0.1, dock: 0.5, east: 0.35, dockDome: 0.4 };
    for (const [name, k] of Object.entries(heavy)) {
      const t = LANDS[name], pan = place[name.replace('Legs', '')] ?? 0;
      wet(t - 0.02, 'clang', { level: 0.75 * k, rate: 1.0 - 0.45 * k, pan }); wet(t, 'knock', { level: 0.8 * k, rate: 0.75, pan }); if (k > 0.4) { wet(t + 0.02, 'crash', { level: 0.5 * k, rate: 0.6, cut: 900, pan }); wet(t + 0.35, 'creak', { level: 0.20 * k, rate: 0.85, pan, wet: 0.7 }); }
      wet(t - 1.3, 'creak', { level: 0.10 + 0.08 * k, rate: 1.35, pan: -pan, hold: 0.9, release: 0.3 }); wet(t + 0.75, 'sweep', { level: 0.10 + 0.14 * k, rate: 1.5, pan: -pan * 0.6 });
    }
    // Schrauben: Jede knarzt kurz und sitzt dann mit einem Klack, genau im Bild
    for (const [f, start] of TURN.entries()) for (let i = 0; i < 10; i++) { const t = start + i * PATTERN + 0.62; wet(t - 0.30, 'creak', { level: 0.035, rate: 3.4, hold: 0.22, release: 0.1, pan: f * 0.3 - 0.25, wet: 0.1 }); wet(t, 'knock', { level: 0.15 + (i % 2) * 0.04, rate: 2.3 + (i % 3) * 0.12, pan: f * 0.3 - 0.25, wet: 0.2 }); }
    for (const [a, b] of WELDS) for (let t = a, i = 0; t < b - 0.15; t += 0.19 + (i * 7 % 5) * 0.05, i++) wet(t, 'spark', { level: 0.11 + (i % 3) * 0.04, rate: 1.1 + (i % 4) * 0.12, pan: (i % 5) * 0.08 - 0.25, wet: 0.2 });
    // Abpumpen: ein Hebel, dann strömt es. Zum Schluss gluckst der letzte Rest hinaus
    wet(DRAIN[0][0] - 0.7, 'knock', { level: 0.45, rate: 0.95 }); wet(DRAIN[0][0] - 0.4, 'clang', { level: 0.22, rate: 1.2 }); wet(DRAIN[0][0] + 0.1, 'sweep', { level: 0.4, rate: 0.8 });
    [[-0.8, 0.8], [-0.5, 0.66], [-0.22, 0.9], [0.05, 0.72], [0.4, 1.05]].forEach(([d, rate], i) => hit(DRAIN[0][1] + d, 'drop', { level: 0.20 - i * 0.02, rate, wet: 0.6, pan: i % 2 ? 0.3 : -0.2 })); [0.9, 1.6, 2.5].forEach((d, i) => hit(DRAIN[0][1] + d, 'drop', { level: 0.09, rate: 1.4 + i * 0.2, wet: 1.2, pan: i * 0.3 - 0.3 }));
    // Jeder Schalter klackt, wenn ein Zimmer hell wird
    for (let i = 0; i < 9; i++) hit(LIGHTS[0] + 0.25 + i * 0.48, 'knock', { level: 0.10, rate: 2.7 + (i % 3) * 0.2, pan: i * 0.13 - 0.55, wet: 0.35 });
    wet(HOME[1] - 0.15, 'clang', { level: 0.20, rate: 1.4, pan: 0.4 }); wet(HOME[1] + 0.25, 'knock', { level: 0.22, rate: 1.1, pan: 0.4 });   // das Tor hinter den Tauchern
    [[0, 1174.7], [0.17, 1760]].forEach(([t, f]) => out.push([LANDS.guest + 0.5 + t, () => this.sound.tone(this.near, this.space, { f, length: 0.16, level: 0.030, type: 'triangle', attack: 0.006, wet: 0.4, pan: 0.5 })]));   // die Drohne ist angedockt
    wet(back + 2.1, 'horn', { level: 0.13, cut: 700, wet: 1.2 });
    return out;
  }

  score() {
    const out = [], play = (at, action) => out.push([at, action]), chord = (at, ...rest) => play(at, () => this.strings(...rest)), note = (at, ...rest) => play(at, () => this.note(...rest)), horn = (at, n, hold, level) => note(at, 'brass', n, level, { attack: 0.07, hold, release: 0.6, wet: 0.8 });
    // Ein Akkord je Takt: [Bass, vier Töne]
    const D = [38, 50, 57, 62, 66], G = [43, 55, 59, 62, 67], A = [45, 57, 61, 64, 69], B = [35, 54, 59, 62, 66], E = [40, 55, 59, 64, 67], F = [42, 57, 62, 66, 69];
    const bars = [D, D, G, D, B, G, D, A, D, G, E, A, B, B, G, A, G, F, E, A], on = (t, name) => t >= LANDS[name] - 0.02;
    chord(0.1, [38, 45], 5.4, 0.10, { attack: 2.0, cut: 1400 }); for (const [t, n] of [[1.0, 74], [2.0, 81], [3.0, 79], [4.0, 83]]) note(t, 'glass', n, 0.055, { wet: 1.4 }); note(4.0, 'glass', 71, 0.03, { wet: 1.4 });
    bars.forEach(([bass, ...tones], k) => {
      const t = k * BAR, shop = t >= weld && t < dome, grow = 0.8 + 0.4 * smooth(t, 6, 27);
      for (let i = 0; i < 6; i++) {   // Holz läuft durch, seit die ersten Beine stehen
        const at = t + i * BEAT / 2; if (at < LANDS.gardenLegs) continue;
        note(at, 'wood', tones[[0, 2, 1, 3, 2, 1][i]] + (i === 3 ? 12 : 0), (i % 2 ? 0.075 : 0.12) * grow * (shop ? 1.25 : 1), { pan: i % 2 ? 0.3 : -0.3, wet: 0.45 });
        if (on(at, 'dock') && !shop) note(at + 0.02, 'harp', tones[i % 4] + 12, 0.085 * grow, { pan: 0.5 - i * 0.15, wet: 0.8 });
      }
      if (t < LANDS.gardenLegs - 1) return;
      if (on(t, 'labLegs')) note(t, 'harplow', bass + (bass < 40 ? 12 : 0), 0.24, { wet: 0.6 });
      if (on(t, 'garden')) { chord(t, [bass, bass + 12], 0.5, 0.14 * grow, { attack: 0.05, release: 0.5, cut: 1500 }); if (shop) for (const q of [1, 1.5, 2]) chord(t + q * BEAT, [bass + 12], 0.14, 0.13, { attack: 0.03, release: 0.18, cut: 2000 }); }
      if (on(t, 'dockLegs')) for (const q of [1, 2]) for (const n of tones.slice(1)) note(t + q * BEAT, 'piano', n, 0.050 * grow, { wet: 0.4 });
      if (on(t, 'lab')) chord(t, tones.slice(0, 3), BAR - 0.15, 0.075 * grow, { attack: 0.25, release: 0.7, cut: 2300 });
      if (on(t, 'tower') || shop) { this.beat(out, t, shop); }
    });
    // Beim großen Raum das erste Mal die Hörner, dann im weiten Bild das Lied
    note(LANDS.garden, 'bell', 50, 0.22, { wet: 1 });
    for (const [t, n, long] of [[0, 62, 0.85], [1.0, 69, 0.45], [1.5, 67, 0.85], [2.5, 71, 0.45], [3.0, 71, 0.4], [3.5, 69, 0.4], [4.0, 67, 0.4], [4.5, 69, 1.2]]) { horn(hang + t, n, long, 0.13); chord(hang + t, [n + 12], long, 0.10, { attack: 0.12, release: 0.5, cut: 3600 }); }
    // Werkstatt: kurze Rufe über den Hammerschlägen
    for (const [t, n] of [[1.0, 66], [1.25, 69], [1.5, 71], [2.5, 69], [2.75, 71], [3.0, 74], [4.0, 71], [4.25, 74], [4.5, 76], [5.0, 73], [5.5, 76]]) note(weld + t, 'pianohigh', n, 0.11, { wet: 0.5 }), horn(weld + t, n - 12, 0.16, 0.10);
    // Der Baum: Es wird weit. Mit der Kuppel schließt sich der Bogen
    for (const [t, n, long] of [[0, 74, 1.4], [1.5, 78, 0.9], [2.5, 76, 0.45], [3.0, 79, 1.4], [4.5, 81, 1.4]]) { chord(dome + t, [n], long, 0.17, { attack: 0.22, release: 0.8, cut: 4600 }); note(dome + t, 'glass', n, 0.05, { wet: 1 }); if (t) horn(dome + t, n - 12, long, 0.09); }
    note(LANDS.dome, 'bell', 45, 0.26, { wet: 1.1 }); [69, 73, 76, 81, 85, 88].forEach((n, i) => note(LANDS.dome + i * 0.07, 'harp', n, 0.16, { pan: i * 0.15 - 0.4, wet: 0.9 }));
    // Abpumpen: fast nichts mehr, nur Tropfen aus Glas, die mit dem Wasser sinken
    chord(pump, [38, 50, 57], 2.7, 0.075, { attack: 0.8, cut: 1300 }); chord(pump + 3, [35, 47, 54, 62], 1.4, 0.075, { attack: 0.8, cut: 1300 }); chord(pump + 4.5, [33, 45, 57, 64], 1.5, 0.095, { attack: 0.8, cut: 1700 });
    [90, 88, 86, 85, 83, 81, 79, 78, 76, 74].forEach((n, i) => note(pump + 1.0 + i * 0.44, 'glass', n, 0.060 - i * 0.002, { pan: Math.sin(i * 2) * 0.5, wet: 1.3 })); for (const [t, n] of [[3.0, 62], [4.5, 61], [5.25, 64]]) note(pump + t, 'pianohigh', n, 0.12, { wet: 0.8 });
    // Lichter: Bei jedem Fenster ein Ton mehr, darunter Stimmen
    [[G, 0], [A, BAR], [B, 2 * BAR], [E, 3 * BAR], [A, 3.5 * BAR]].forEach(([[bass, ...tones], t], k) => { const long = k > 2 ? 0.6 : 1.3; chord(light + t, [bass, ...tones.slice(0, 3)], long, 0.105 + k * 0.016, { attack: 0.35, release: 0.7, cut: 1800 + k * 350 }); note(light + t, 'harplow', bass + (bass < 40 ? 12 : 0), 0.18); for (const n of tones.slice(1, 3)) note(light + t, 'choir', n, 0.035 + k * 0.008, { attack: 0.5, hold: long, release: 0.9, wet: 1.1 }); });
    [67, 71, 74, 73, 76, 81, 78, 83, 86, 83, 85].forEach((n, i) => note(LIGHTS[0] + 0.25 + i * 0.48, i % 2 ? 'glass' : 'pianohigh', n, i % 2 ? 0.10 : 0.20, { pan: i * 0.12 - 0.6, wet: 0.9 })); [81, 85, 88, 93].forEach((n, i) => note(back - 0.36 + i * 0.09, 'harp', n, 0.13, { pan: i * 0.2 - 0.3, wet: 0.9 }));
    // Sie steht: Die kleine Melodie, diesmal mit allen, und sie kommt an
    const song = [[0, 62, 0.45], [0.5, 69, 0.95], [1.5, 67, 0.95], [2.5, 71, 0.45], [3.0, 73, 0.6], [3.65, 76, 0.3], [4.0, 74, 3.4]], last = back + 4;
    chord(back, [38, 45, 50, 57, 62, 66], 1.4, 0.17, { attack: 0.08, cut: 3800 }); chord(back + 1.5, [43, 50, 55, 59, 62, 67], 1.4, 0.17, { attack: 0.12, cut: 3800 }); chord(back + 3, [45, 52, 57, 61, 64, 69], 0.95, 0.18, { attack: 0.12, release: 0.8, cut: 4000 }); chord(last, [38, 45, 50, 57, 62, 66, 69, 74], 3.6, 0.19, { attack: 0.14, release: 4.2, cut: 4600 });
    for (const [t, n, long] of song) { horn(back + t, n, long, 0.18); horn(back + t, n - 12, long, 0.10); chord(back + t, [n + 12], long, 0.12, { attack: 0.10, release: 0.6, cut: 5000 }); }
    note(back, 'bell', 50, 0.24, { wet: 1 }); note(last, 'bell', 38, 0.30, { wet: 1.1 }); for (const n of [62, 66, 69]) note(last, 'choir', n, 0.065, { attack: 0.6, hold: 3.2, release: 3.6, wet: 1.1 });
    for (let i = 0; i < 16; i++) { const t = i * BEAT / 2, [, ...tones] = t < 1.5 ? D : t < 3 ? G : A; note(back + t, 'wood', tones[i % 4], 0.10, { pan: i % 2 ? 0.3 : -0.3 }); note(back + t, 'harp', tones[(i * 3) % 4] + 12, 0.10, { pan: 0.4 - (i % 4) * 0.2, wet: 0.8 }); }
    [50, 57, 62, 66, 69, 74, 78, 81, 86].forEach((n, i) => note(last - 0.44 + i * 0.055, n < 56 ? 'harplow' : 'harp', n, 0.18, { pan: i * 0.1 - 0.4, wet: 0.9 })); for (const [t, n] of [[1.2, 74], [1.7, 81], [2.2, 79], [2.9, 86]]) note(last + t, 'glass', n, 0.085, { wet: 1.3 });
    return out;
  }

  /** Hammer und Amboss geben den Takt */
  beat(out, t, shop) {
    const tap = (q, name, options) => out.push([t + q * BEAT, () => this.kit.play(name, { to: this.music, hall: this.echo, wet: 0.35, ...options })]);
    tap(0, 'clang', { level: shop ? 0.20 : 0.10, rate: 0.75, cut: 1400 }); for (const q of [1, 2]) tap(q, 'knock', { level: shop ? 0.17 : 0.08, rate: 1.55, pan: 0.25 }); if (shop) for (const q of [1.5, 2.5]) tap(q, 'knock', { level: 0.10, rate: 2.1, pan: -0.3 });
  }

  /** Bei „Weniger Bewegung“ steht sie gleich da. Dazu der Schlussakkord und die Melodie */
  picture() { setTimeout(() => { if (this.done) return; this.strings([38, 50, 57, 62, 66, 69], 3.4, 0.13, { attack: 0.7, release: 4, cut: 3000 }); [74, 81, 79, 86].forEach((n, k) => this.note('glass', n, 0.09, { at: 0.4 + k * 0.4 })); }, 200); }
}
