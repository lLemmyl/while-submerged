// Die Tonspur zum Umzug in die Meridian (crossing.js, boarding.js). Draußen gedämpftes Wasser und der eigene Atem, in der Schleuse nur noch Eisen und Pumpe,
// im dunklen Gang fast nichts: Tropfen, das Ächzen des Rumpfs, die eigenen Schritte. Erst mit den Lampen kommt Musik, die kleine Melodie des Spiels auf einem alten Klavier.
import { AT } from './boarding.js';
import { LEG } from './crossing.js';
import { line, smooth, Tape } from './tape.js';

const ONLY = ['gush', 'sweep', 'crash', 'spark', 'horn', 'slap', 'moan', 'buckle'];
export const FILM = ['pink', 'bubbles', 'motor', 'celli', 'knock', 'creak', 'glass', 'sweep', 'ratchet', 'violas', 'clang', 'crash', 'gush', 'drop', 'slap', 'moan', 'plate', 'latch', 'rustle', 'buckle', 'breaker', 'spark', 'piano', 'violins', 'pianohigh', 'harp', 'bell'];
const IN = LEG.end, at = (t) => IN + t, WET = at(AT.eyes);   // bis dahin sind die Ohren unter Wasser

const EAR = line([0, 900], [LEG.rise - 0.1, 900], [LEG.rise + 0.4, 1500], [LEG.look, 1500], [IN, 1100], [at(AT.shut) - 0.05, 1100], [at(AT.shut) + 0.05, 620], [WET - 0.05, 700], [WET + 0.12, 9000], [at(AT.end), 9000]);
const DEEP = line([0, 0.16], [LEG.rise, 0.16], [LEG.rise + 1, 0.34], [IN, 0.30], [at(AT.shut), 0.26], [at(AT.shut) + 0.3, 0.12], [WET, 0.10], [WET + 0.3, 0.035], [at(AT.end), 0.030]);
const PEARLS = line([0, 0.02], [LEG.rise - 0.3, 0.03], [LEG.rise + 0.2, 0.75], [LEG.rise + 1.4, 0.10], [LEG.lift, 0.08], [LEG.lift + 0.5, 0.34], [IN, 0.10], [at(AT.pump), 0.05], [at(AT.pump) + 0.6, 0.36], [WET, 0.20], [WET + 0.1, 0]);
const PUMP = line([at(AT.pump) - 0.05, 0], [at(AT.pump) + 0.9, 0.55], [at(AT.dry) - 1.5, 0.62], [at(AT.dry) + 0.1, 0.50], [at(AT.dry) + 1.2, 0]), DRAIN = line([at(AT.pump) + 0.2, 0], [WET - 0.1, 0.16], [WET + 0.1, 0.62], [at(AT.dry) - 1, 0.55], [at(AT.dry), 0.30], [at(AT.dry) + 0.8, 0]);
const HUM = line([at(AT.power) + 0.3, 0], [at(AT.power) + 0.8, 0.030], [at(AT.power) + 3.2, 0.055], [at(AT.end), 0.045]), AIR = line([WET, 0], [at(AT.dry) + 1, 0.030], [at(AT.power), 0.030], [at(AT.power) + 3, 0.012]);

export default class Berth extends Tape {
  constructor(sound) { super(sound, FILM, ONLY); this.rest = 3; this.plan(this.noises(), this.score()); }

  beds(s) {
    const { far } = this, wet = s < WET, breath = s > LEG.rise && wet ? Math.max(0, Math.sin((s % 3.9 - 1.9) / 1.7 * Math.PI)) * Number(s % 3.9 > 1.9 && s % 3.9 < 3.6) : 0; this.open(EAR(s), Math.abs(s - WET) < 0.3 ? 0.03 : 0.12);
    this.bed('deep', 'pink', DEEP(s) * 0.55, 140 + 40 * Math.sin(s * 0.5), { to: far, rate: 0.6 }); this.bed('pearls', 'bubbles', PEARLS(s) * 0.55, 3200, { to: far });
    this.bed('breath', 'pink', breath * 0.075, 1150, { type: 'bandpass', q: 1.1, rate: 1.2, soon: 0.05 });   // Einatmen durch den Regler, ausgeatmet wird in Blasen, siehe noises()
    this.bed('pump', 'motor', PUMP(s) * 0.34, wet ? 420 : 900, {}, 0.55 + 0.45 * smooth(s, at(AT.pump), at(AT.pump) + 1.6) - 0.35 * smooth(s, at(AT.dry), at(AT.dry) + 1.2)); this.bed('drain', 'gush', DRAIN(s) * 0.42, wet ? 700 : 3600, { rate: 0.75 });
    this.bed('drip', 'rain', 0.10 * smooth(s, WET, WET + 0.4) * (1 - 0.92 * smooth(s, at(AT.dry), at(AT.dry) + 5)) * Number(s < at(AT.through) + 1.5), 5200, { rate: 0.8 }); this.bed('air', 'pink', AIR(s), 420, { rate: 0.5 });
    this.bed('hum', 'motor', HUM(s), 380, {}, 1); this.bed('fans', 'pink', 0.6 * HUM(s) * smooth(s, at(AT.power) + 2, at(AT.power) + 6), 900, { rate: 0.8 });
  }

  noises() {
    const out = [], hit = (t, name, options) => out.push([t, () => this.hit(name, options)]), wet = (t, name, options) => hit(t, name, { outside: true, wet: 0.5, ...options }), dry = (t, name, options) => hit(t, name, { wet: 0.75, ...options });
    // Im kleinen Boot: Relais fallen ab, dann ist es still
    [2.6, 2.95, 3.15, 3.7, 4.05].forEach((t, i) => hit(t, 'knock', { level: 0.07 + 0.02 * (i % 2), rate: 3.0 + 0.3 * (i % 3), wet: 0.15, pan: i % 2 ? 0.3 : -0.2 })); hit(4.6, 'knock', { level: 0.20, rate: 1.4, wet: 0.2 });
    hit(LEG.rise - 0.5, 'latch', { level: 0.30, rate: 0.9 }); wet(LEG.rise - 0.05, 'sweep', { level: 0.5, rate: 0.7 }); wet(LEG.rise + 0.1, 'gush', { level: 0.45, rate: 0.6, hold: 0.5, release: 1.2 });
    for (let t = LEG.rise + 1.9, i = 0; t < WET - 1; t += 3.9, i++) wet(Math.ceil((t - 0) / 3.9) * 3.9 + 0.02, 'sweep', { level: 0.11, rate: 1.5 + 0.1 * (i % 3) });   // ausatmen
    for (let t = LEG.swim + 1.0, i = 0; t < LEG.land; t += 2.3, i++) wet(t, 'sweep', { level: 0.13, rate: 0.8 + 0.05 * (i % 2), pan: i % 2 ? 0.15 : -0.15 });   // jeder Zug
    wet(LEG.swim + 3.4, 'horn', { level: 0.08, cut: 380, wet: 1.5, pan: -0.5 }); wet(LEG.land - 1.5, 'moan', { level: 0.10, rate: 0.8, wet: 1.0 });
    wet(LEG.land + 0.4, 'knock', { level: 0.25, rate: 0.8 }); [[0, 0.9], [1.2, 1.0], [2.3, 1.12]].forEach(([t, rate]) => { wet(LEG.wheel + t, 'creak', { level: 0.34, rate, hold: 0.8, release: 0.2 }); wet(LEG.wheel + t + 0.75, 'knock', { level: 0.14, rate: 1.3 }); });
    wet(LEG.lift - 0.15, 'clang', { level: 0.4, rate: 0.7 }); wet(LEG.lift + 0.2, 'moan', { level: 0.34, rate: 0.9, wet: 0.8 }); wet(LEG.look, 'clang', { level: 0.2, rate: 0.5 });
    // Hinein, Sprosse für Sprosse. Der Deckel fällt ins Schloss
    [0.5, 1.1, 1.7, 2.3].forEach((t, i) => wet(at(t), 'knock', { level: 0.16, rate: 1.1 + 0.1 * (i % 2), pan: i % 2 ? 0.25 : -0.25 })); wet(at(AT.rope + 0.6), 'moan', { level: 0.32, rate: 1.1, hold: 1.5, wet: 0.9 });
    wet(at(AT.shut) - 0.01, 'crash', { level: 0.95, rate: 0.5, wet: 1.1 }); hit(at(AT.shut), 'clang', { level: 0.55, rate: 0.42, wet: 1.4, cut: 900 }); wet(at(AT.shut) + 0.5, 'buckle', { level: 0.16, rate: 0.7 });
    [0, 1.25, 2.4].forEach((t, i) => { wet(at(AT.wheel + t), 'creak', { level: 0.30, rate: 0.85 + 0.12 * i, hold: 0.7, release: 0.2, wet: 0.8 }); }); [0.4, 0.7, 1.6, 1.95, 2.75, 3.05].forEach((t) => wet(at(AT.wheel + t), 'ratchet', { level: 0.10, rate: 0.8 })); wet(at(AT.locked) - 0.12, 'clang', { level: 0.6, rate: 0.55, wet: 1.1 }); wet(at(AT.locked), 'latch', { level: 0.4, rate: 0.6 });
    [0.7, 1.2, 1.7].forEach((t) => wet(at(AT.locked + t), 'knock', { level: 0.13, rate: 1.2 }));
    // Die Pumpe. Sie hustet zweimal, dann läuft sie
    wet(at(AT.pump) - 0.15, 'breaker', { level: 0.45, rate: 0.8 }); wet(at(AT.pump) + 0.1, 'buckle', { level: 0.30, rate: 0.6 }); wet(at(AT.pump) + 0.55, 'buckle', { level: 0.24, rate: 0.75 }); hit(WET, 'slap', { level: 0.55, rate: 0.9, wet: 0.7 }); dry(WET + 0.25, 'drop', { level: 0.3, rate: 0.8, wet: 0.9 });
    [-0.9, -0.5, -0.2, 0.1, 0.5].forEach((t, i) => dry(at(AT.dry + t), 'drop', { level: 0.24 - 0.02 * i, rate: 0.7 + 0.1 * (i % 3), wet: 0.9 })); [1.2, 2.3, 3.1, 4.6, 5.9, 7.7, 9.8, 13.1, 17.2, 20.4].forEach((t, i) => dry(at(AT.dry + t), 'drop', { level: 0.10 - 0.005 * i, rate: 0.9 + 0.12 * (i % 4), wet: 1.3, pan: Math.sin(i * 2.4) * 0.6 }));
    dry(at(AT.door + 0.35), 'creak', { level: 0.34, rate: 0.75, hold: 0.9, release: 0.2 }); dry(at(AT.open - 0.8), 'latch', { level: 0.5, rate: 0.6 }); dry(at(AT.open - 0.4), 'moan', { level: 0.42, rate: 0.85, hold: 1.8, wet: 1.2 }); dry(at(AT.open + 1.1), 'clang', { level: 0.34, rate: 0.45, wet: 1.5 });
    // Schritte auf Holz, nasser Anzug, der Rumpf arbeitet
    const steps = (from, to) => { for (let t = Math.ceil((from + 0.25) * 1.75) / 1.75, i = 0; t < to; t += 1 / 1.75, i++) { dry(at(t), 'knock', { level: 0.15 + 0.03 * (i % 3), rate: 0.62 + 0.06 * (i % 2), cut: 900, pan: i % 2 ? 0.10 : -0.10, wet: 0.8 }); if (i % 2) dry(at(t + 0.12), 'plate', { level: 0.035, rate: 0.8 }); if (i % 3 === 0) dry(at(t + 0.05), 'rustle', { level: 0.05, rate: 0.7 }); } };
    steps(AT.through + 0.9, AT.bunks - 0.9); steps(AT.hall, AT.board - 0.7); steps(AT.bridge + 0.7, AT.bridge + 4.2);
    [[AT.through + 2.6, 'moan', 0.13, 0.55], [AT.bunks + 1.1, 'creak', 0.12, 0.6], [AT.galley + 0.6, 'glass', 0, 1], [AT.galley + 1.6, 'moan', 0.10, 0.7], [AT.study + 1.4, 'creak', 0.10, 0.45], [AT.hall + 1.6, 'buckle', 0.10, 0.5]].forEach(([t, name, level, rate], i) => { if (level) dry(at(t), name, { level, rate, wet: 1.6, pan: i % 2 ? -0.5 : 0.5 }); });
    [AT.bunks, AT.galley, AT.study].forEach((t) => dry(at(t - 0.1), 'creak', { level: 0.13, rate: 1.1, hold: 0.7, release: 0.3 })); [AT.hall + 0.95, AT.hall + 1.2].forEach((t) => dry(at(t), 'knock', { level: 0.10, rate: 2.6, wet: 0.2, pan: 0.3 }));   // die Lampe flackert, ein Klaps darauf
    // Der Hauptschalter. Eine Lampe nach der anderen springt an
    dry(at(AT.power - 0.4), 'creak', { level: 0.2, rate: 1.5, hold: 0.3, release: 0.1 }); dry(at(AT.power - 0.02), 'breaker', { level: 0.95, rate: 0.75, wet: 0.9 }); dry(at(AT.power), 'clang', { level: 0.4, rate: 0.8 }); [0.02, 0.09, 0.2].forEach((t, i) => dry(at(AT.power + t), 'spark', { level: 0.34 - 0.08 * i, rate: 0.9 + 0.2 * i, pan: 0.2 }));
    [0.45, 1.55, 2.7].forEach((t, i) => { for (const [d, level] of [[0, 0.24], [0.16, 0.10], [0.34, 0.13]]) dry(at(AT.power + t + d), 'knock', { level, rate: 2.2 - 0.3 * i, wet: 0.9 + 0.3 * i, pan: -0.15 * i }); dry(at(AT.power + t + 0.02), 'glass', { level: 0.02, rate: 1 }); });
    dry(at(AT.bridge - 0.9), 'knock', { level: 0.24, rate: 1.8, wet: 1.0 }); [0, 0.35, 0.6, 1.0, 1.3].forEach((t, i) => dry(at(AT.bridge + 0.2 + t), 'knock', { level: 0.08, rate: 2.8 + 0.2 * (i % 3), wet: 0.4, pan: Math.sin(i * 1.9) * 0.6 }));
    return out;
  }

  score() {
    const out = [], chord = (t, ...rest) => out.push([t, () => this.strings(...rest)]), note = (t, ...rest) => out.push([t, () => this.note(...rest)]);
    // Draußen nur ein liegender Klang und ein paar Glastöne
    chord(LEG.swim - 0.6, [38, 45, 57], 7.5, 0.055, { attack: 3, release: 3, cut: 1100 }); [[1.2, 81], [3.4, 76], [5.6, 78], [7.4, 74]].forEach(([t, n], i) => note(LEG.swim + t, 'glass', n, 0.040, { wet: 1.5, pan: i % 2 ? 0.4 : -0.4 })); chord(LEG.land + 1, [36, 43], 6.0, 0.05, { attack: 2, release: 3, cut: 800 });
    // Der dunkle Gang: tiefe Celli, je Zimmer ein einzelner Klavierton aus einer anderen Zeit
    chord(at(AT.through), [33, 40], 5, 0.045, { attack: 2.5, release: 3, cut: 700 }); [[AT.bunks + 0.4, 62, 69], [AT.galley + 0.4, 64, 71], [AT.study + 0.4, 65, 72]].forEach(([t, a, b]) => { note(at(t), 'piano', a, 0.10, { wet: 1.6 }); note(at(t + 0.9), 'pianohigh', b, 0.07, { wet: 1.8 }); chord(at(t), [a - 24, a - 17], 2.8, 0.035, { attack: 1.2, release: 1.6, cut: 900 }); });
    chord(at(AT.hall), [33, 45, 52], 4.2, 0.05, { attack: 2, release: 0.6, cut: 900 });
    // Es wird hell: mit jeder Lampe ein Ton mehr, dann das Lied des Spiels
    [[0.45, [50, 57], 74], [1.55, [54], 78], [2.7, [62], 81]].forEach(([t, tones, high]) => { chord(at(AT.power + t), tones, 4.4 - t, 0.085, { attack: 0.5, release: 1.6, cut: 1900 }); note(at(AT.power + t), 'pianohigh', high, 0.13, { wet: 1.0 }); note(at(AT.power + t), 'glass', high + 12, 0.04, { wet: 1.4 }); });
    const go = AT.power + 4.4; [[0, 62], [0.75, 69], [1.12, 67], [1.87, 71], [2.25, 71], [2.62, 69], [3.0, 67], [3.37, 69], [4.5, 74], [5.25, 78], [6.0, 76], [6.75, 74]].forEach(([t, n], i) => { note(at(go + t), 'piano', n, 0.20, { wet: 0.8 }); if (i % 2 === 0) note(at(go + t), 'harp', n + 12, 0.07, { wet: 1.0, pan: 0.3 }); });
    [[0, [38, 50, 57, 66]], [1.5, [43, 55, 62, 71]], [3.0, [45, 57, 61, 64]], [4.5, [35, 54, 59, 66]], [6.0, [43, 55, 59, 67]], [7.5, [38, 50, 57, 66, 74]]].forEach(([t, tones], i) => chord(at(go + t), tones, i === 5 ? 3.0 : 1.3, 0.085, { attack: 0.35, release: i === 5 ? 3 : 0.9, cut: 2600 })); note(at(go + 7.5), 'bell', 50, 0.14, { wet: 1.2 });
    return out;
  }
}
