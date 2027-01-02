// Die Tonspur zum Rundgang durch die Station (stroll.js, visit.js). Erst der eigene Atem im Wasser, dann läuft die Schleuse leer und die Ohren sind frei.
// Drinnen ist das Meer nur noch gedämpft zu hören: Pumpen, Schritte, Türen, Tropfen. Dazu das Lied des Spiels, so warm, wie das Licht dort ist.
import { PATH } from './stroll.js';
import { line, smooth, Tape } from './tape.js';
import { AT, ORDER } from './visit.js';

const ONLY = ['gush', 'sweep', 'horn', 'slap', 'moan', 'buckle'];
export const FILM = ['pink', 'bubbles', 'motor', 'celli', 'knock', 'creak', 'glass', 'sweep', 'ratchet', 'violas', 'clang', 'gush', 'drop', 'slap', 'moan', 'plate', 'latch', 'rustle', 'breaker', 'piano', 'violins', 'pianohigh', 'harp', 'bell'];
const IN = PATH.gate, at = (t) => IN + t, UP = IN + AT.end, WINDOW = UP + PATH.window - PATH.garden, END = UP + PATH.end - PATH.garden, WET = at(AT.eyes), STAY = (AT.ladder - AT.rooms) / ORDER.length;

const EAR = line([0, 1500], [IN, 1300], [IN + 0.1, 900], [WET - 0.05, 900], [WET + 0.12, 9000], [END, 9000]), DEEP = line([0, 0.32], [IN, 0.26], [IN + 0.2, 0.14], [WET, 0.12], [WET + 0.3, 0.030], [UP, 0.030], [UP + 1, 0.055], [WINDOW, 0.055], [END, 0.080]);
const PEARLS = line([0, 0.10], [IN, 0.10], [at(AT.pump), 0.05], [at(AT.pump) + 0.6, 0.34], [WET, 0.20], [WET + 0.1, 0]), PUMP = line([at(AT.pump) - 0.05, 0], [at(AT.pump) + 0.6, 0.50], [at(AT.dry) - 1, 0.55], [at(AT.dry) + 0.9, 0.06], [at(AT.through) + 1, 0.03], [UP, 0.02], [END, 0.015]), DRAIN = line([at(AT.pump) + 0.2, 0], [WET - 0.1, 0.16], [WET + 0.1, 0.60], [at(AT.dry) - 0.8, 0.52], [at(AT.dry), 0.26], [at(AT.dry) + 0.7, 0]);

export default class Welcome extends Tape {
  constructor(sound) { super(sound, FILM, ONLY); this.rest = 3; this.plan(this.noises(), this.score()); }

  beds(s) {
    const { far } = this, wet = s < WET, breath = wet && s % 3.9 > 1.9 && s % 3.9 < 3.6 ? Math.max(0, Math.sin((s % 3.9 - 1.9) / 1.7 * Math.PI)) : 0; this.open(EAR(s), Math.abs(s - WET) < 0.3 ? 0.03 : 0.12);
    this.bed('deep', 'pink', DEEP(s) * 0.55, 140 + 40 * Math.sin(s * 0.5), { to: far, rate: 0.6 }); this.bed('pearls', 'bubbles', PEARLS(s) * 0.55, 3200, { to: far }); this.bed('breath', 'pink', breath * 0.075, 1150, { type: 'bandpass', q: 1.1, rate: 1.2, soon: 0.05 });
    this.bed('pump', 'motor', PUMP(s) * 0.30, wet ? 420 : 700, {}, 0.95 - 0.25 * smooth(s, at(AT.dry), at(AT.dry) + 1.2)); this.bed('drain', 'gush', DRAIN(s) * 0.40, wet ? 700 : 3600, { rate: 0.75 });
    this.bed('drip', 'rain', 0.09 * smooth(s, WET, WET + 0.4) * (1 - 0.94 * smooth(s, at(AT.dry), at(AT.dry) + 3)) * Number(s < at(AT.through) + 1.5), 5200, { rate: 0.8 }); this.bed('air', 'pink', 0.020 * smooth(s, WET, WET + 1), 520, { rate: 0.6 }); this.bed('lamps', 'motor', 0.026 * smooth(s, at(AT.dry), at(AT.dry) + 2), 340, {}, 1);
    this.bed('leaves', 'rain', 0.018 * smooth(s, UP, UP + 1) * (1 - smooth(s, WINDOW - 0.4, WINDOW + 0.2)), 3800, { rate: 0.55 });   // im Garten tropft es überall ein wenig
  }

  noises() {
    const out = [], hit = (t, name, options) => out.push([t, () => this.hit(name, options)]), wet = (t, name, options) => hit(t, name, { outside: true, wet: 0.5, ...options }), dry = (t, name, options) => hit(t, name, { wet: 0.55, ...options });
    for (let t = 0.6, i = 0; t < 5.6; t += 2.3, i++) wet(t, 'sweep', { level: 0.13, rate: 0.8 + 0.05 * (i % 2), pan: i % 2 ? 0.15 : -0.15 }); wet(3.0, 'horn', { level: 0.07, cut: 380, wet: 1.5, pan: 0.5 }); for (let t = 3.92, i = 0; t < WET - 0.5; t += 3.9, i++) wet(t, 'sweep', { level: 0.11, rate: 1.5 + 0.1 * (i % 3) });
    wet(6.2, 'knock', { level: 0.18, rate: 1.0, pan: -0.2 }); wet(6.35, 'knock', { level: 0.16, rate: 1.1, pan: 0.2 }); wet(IN + 0.02, 'clang', { level: 0.5, rate: 0.5, wet: 1.0 }); wet(IN + 0.25, 'latch', { level: 0.35, rate: 0.65 });
    wet(at(AT.pump) - 0.12, 'breaker', { level: 0.4, rate: 0.85 }); hit(WET, 'slap', { level: 0.5, rate: 0.9, wet: 0.7 }); dry(WET + 0.25, 'drop', { level: 0.28, rate: 0.8, wet: 0.9 }); [-0.8, -0.4, -0.1, 0.4, 1.1, 1.9, 2.6].forEach((t, i) => dry(at(AT.dry + t), 'drop', { level: 0.22 - 0.024 * i, rate: 0.75 + 0.11 * (i % 3), wet: 0.9, pan: Math.sin(i * 2.4) * 0.5 }));
    dry(at(AT.door + 0.45), 'ratchet', { level: 0.20, rate: 1.0 }); dry(at(AT.open - 0.6), 'latch', { level: 0.45, rate: 0.75 }); dry(at(AT.open - 0.3), 'creak', { level: 0.10, rate: 0.8, hold: 0.8, release: 0.3 }); dry(at(AT.open + 1.0), 'clang', { level: 0.16, rate: 0.6, wet: 1.1 });
    // Schritte: im Stollen auf Gitterrost, im Mittelraum auf Holz und Teppich
    const steps = (from, to, metal) => { for (let t = Math.ceil((from + 0.25) * 1.75) / 1.75, i = 0; t < to; t += 1 / 1.75, i++) { dry(at(t), metal ? 'plate' : 'knock', { level: metal ? 0.13 : 0.11 + 0.02 * (i % 3), rate: metal ? 1.0 + 0.07 * (i % 2) : 0.60 + 0.06 * (i % 2), cut: metal ? 2600 : 800, pan: i % 2 ? 0.10 : -0.10, wet: metal ? 0.9 : 0.35 }); if (i % 3 === 0) dry(at(t + 0.05), 'rustle', { level: 0.045, rate: 0.7 }); } };
    steps(AT.through + 0.5, AT.hub, true); steps(AT.hub + 0.3, AT.rooms - 0.3);
    ORDER.forEach((_, i) => { const t = AT.rooms + i * STAY; dry(at(t + 0.02), 'latch', { level: 0.24, rate: 1.25 + 0.05 * (i % 2), wet: 0.4 }); dry(at(t + 0.35), 'creak', { level: 0.075, rate: 0.95 + 0.13 * (i % 3), hold: 0.6, release: 0.3, wet: 0.5 }); steps(t + 1.1, t + 1.9); steps(t + 3.5, t + 4.5); });
    const lab = AT.rooms + 3 * STAY, bed = lab + STAY, food = AT.rooms + STAY, books = food + STAY; dry(at(lab + 2.2), 'glass', { level: 0.05, rate: 1.6, wet: 0.3 }); dry(at(lab + 2.9), 'glass', { level: 0.04, rate: 1.9, wet: 0.3 }); dry(at(food + 2.3), 'glass', { level: 0.045, rate: 1.2, wet: 0.3 }); dry(at(books + 2.5), 'rustle', { level: 0.06, rate: 1.4 }); [2.0, 3.3].forEach((t) => dry(at(bed + t), 'sweep', { level: 0.030, rate: 0.55, cut: 700, wet: 0.2 }));   // ruhiger Atem
    for (let i = 0; i < 7; i++) dry(at(AT.ladder + 1.4 + i * 0.52), 'knock', { level: 0.12, rate: 1.25 + 0.1 * (i % 2), wet: 0.4, pan: i % 2 ? 0.2 : -0.2 });
    [0.8, 1.9, 2.6, 4.1, 5.3, 6.9, 8.2, 9.7, 10.8].forEach((t, i) => dry(UP + t, 'drop', { level: 0.11 - 0.006 * i, rate: 1.1 + 0.16 * (i % 4), wet: 1.0, pan: Math.sin(i * 2.1) * 0.7 })); hit(UP + 7.6, 'horn', { level: 0.06, cut: 420, wet: 1.6, pan: -0.4 }); hit(WINDOW + 2.6, 'horn', { level: 0.05, cut: 320, wet: 1.8, pan: 0.4 });
    return out;
  }

  score() {
    const out = [], chord = (t, ...rest) => out.push([t, () => this.strings(...rest)]), note = (t, ...rest) => out.push([t, () => this.note(...rest)]);
    chord(0.4, [38, 45, 57], 6.4, 0.055, { attack: 2, release: 2, cut: 1300 }); [[1.0, 81], [3.0, 78], [5.0, 74]].forEach(([t, n], i) => note(t, 'glass', n, 0.040, { wet: 1.4, pan: i % 2 ? 0.4 : -0.4 })); chord(at(0.4), [36, 43], 4.6, 0.05, { attack: 1.2, release: 2, cut: 800 });
    // Mit der offenen Tür beginnt das Lied. Jedes Zimmer bekommt zwei Takte und einen eigenen Akkord
    chord(at(AT.open), [38, 50, 57, 62], 4.6, 0.065, { attack: 1.5, release: 1.4, cut: 1900 }); [[0, 62], [0.6, 66], [1.2, 69], [1.8, 74]].forEach(([t, n]) => note(at(AT.hub + t), 'piano', n, 0.15, { wet: 0.8 }));
    const rooms = [[[38, 50, 57, 66], [62, 69, 67, 71]], [[43, 55, 62, 71], [71, 69, 67, 69]], [[35, 50, 54, 62], [74, 78, 76, 74]], [[40, 52, 59, 67], [71, 74, 71, 67]], [[45, 52, 57, 61], [69, 66, 64, 62]]];
    rooms.forEach(([tones, tune], i) => { const t = AT.rooms + i * STAY; chord(at(t + 0.2), tones, STAY - 0.3, 0.068, { attack: 0.8, release: 1.4, cut: i === 4 ? 1200 : 2200 }); tune.forEach((n, j) => { note(at(t + 1.0 + j * 0.78), i === 4 ? 'pianohigh' : 'piano', n, i === 4 ? 0.09 : 0.17, { wet: 0.9 }); if (j % 2 === 0 && i < 4) note(at(t + 1.0 + j * 0.78), 'harp', n + 12, 0.045, { wet: 1.0, pan: 0.3 }); }); });
    // Die Leiter hinauf wächst es, oben im Garten geht es auf, am Fenster wird es still
    chord(at(AT.ladder + 0.3), [43, 55, 62], 3.0, 0.070, { attack: 1.0, release: 1, cut: 2400 }); chord(at(AT.ladder + 2.8), [45, 57, 64, 69], 2.8, 0.085, { attack: 1.0, release: 1, cut: 3000 });
    [[0.2, [38, 50, 57, 66, 74]], [3.1, [43, 55, 62, 71]], [6.0, [35, 54, 59, 66]], [8.9, [45, 57, 61, 69]]].forEach(([t, tones], i) => chord(UP + t, tones, 3.0, 0.092 - 0.006 * i, { attack: 0.6, release: 1.4, cut: 3400 })); note(UP + 0.2, 'bell', 50, 0.12, { wet: 1.2 });
    [[0.3, 74], [1.05, 78], [1.5, 81], [3.1, 79], [3.85, 78], [4.6, 74], [6.0, 78], [6.75, 76], [7.5, 74], [8.9, 73], [9.65, 71], [10.4, 69]].forEach(([t, n], i) => { note(UP + t, 'pianohigh', n, 0.15, { wet: 1.0 }); if (i % 3 === 0) note(UP + t, 'harp', n - 12, 0.06, { wet: 1.0, pan: -0.3 }); });
    chord(WINDOW + 0.2, [38, 50, 57, 62, 66], 5.8, 0.070, { attack: 1.0, release: 3, cut: 1700 }); [[0.6, 62], [1.4, 69], [2.2, 74], [4.0, 66]].forEach(([t, n]) => note(WINDOW + t, 'piano', n, 0.13, { wet: 1.2 }));
    return out;
  }
}
