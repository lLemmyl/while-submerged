// Die Tonspur zum Auftauchen am Ende von Kapitel 1 (ascent.js, dann horizon.js): Die Tanks blasen, sie reißt sich los, steigt ins Licht und bricht durch.
// Die Musik beginnt in d-Moll wie das Spiel und kommt mit der Sonne in D-Dur an. Wie eine Tonspur abläuft, steht in tape.js.
import { CUT, FREE, HUSH, SECONDS } from './ascent.js';
import { BURST, CRASH, OPEN, OUT, OVER } from './horizon.js';
import { line, smooth, Tape } from './tape.js';

/** Nur für den Film, danach wird der Speicher wieder frei */
const ONLY = ['ocean', 'gale', 'rain', 'gush', 'slap', 'crash', 'sweep', 'moan', 'buckle', 'brass', 'horn', 'gull', 'gull2', 'whale'];
/** In der Reihenfolge, in der man sie zuerst braucht */
export const FILM = ['pink', 'ocean', 'gale', 'celli', 'clang', 'creak', 'knock', 'piano', 'gush', 'sweep', 'motor', 'moan', 'violas', 'bubbles', 'violins', 'buckle', 'drop', 'bell', 'crash', 'rain', 'brass', 'harplow', 'harp', 'pianohigh', 'whale', 'glass', 'choir', 'slap', 'gull', 'gull2', 'horn'];
const { loose, back, deep, light } = CUT, over = (age) => SECONDS + age, top = SECONDS, burst = over(BURST), slam = over(CRASH), near = over(OVER.near), ship = over(OVER.ship), last = over(OVER.end);

// ------------------------------------------------------------------------------------------------ Was dauernd zu hören ist, als Linien über den Film
const EAR = line([0, 1900], [deep, 1500], [light, 2300], [top - 0.5, 3200], [top - 0.1, 3200], [top + 0.25, 17000]);   // durchs Wasser kommt nur Dumpfes, oben ist auf einmal alles klar
const BLOW = line([2.5, 0], [4.6, 0.85], [HUSH[0] - 0.8, 1], [HUSH[0] - 0.1, 0.0], [HUSH[1], 0.0], [FREE, 1], [FREE + 2, 0.85], [FREE + 6, 0.24], [deep, 0.10], [light, 0.14], [top - 0.3, 0.30], [top, 0]);
const QUAKE = line([3.4, 0], [5.6, 0.75], [HUSH[0] - 0.5, 1], [HUSH[0], 0], [HUSH[1], 0], [FREE, 1], [FREE + 1.8, 0.2], [FREE + 4, 0]), GRIT = line([3.6, 0], [5.4, 0.16], [HUSH[0] - 0.4, 0.22], [HUSH[0], 0], [FREE - 0.1, 0], [FREE + 0.3, 0.55], [FREE + 2.5, 0.10], [FREE + 5, 0]);
const RUSH = line([FREE, 0], [FREE + 4, 0.16], [deep, 0.13], [light, 0.20], [top - 0.4, 0.55], [top, 0.4], [top + 0.15, 0]), DEEP = line([0, 0.30], [loose, 0.42], [HUSH[0] - 0.5, 0.42], [HUSH[0] + 0.1, 0.04], [FREE - 0.1, 0.04], [FREE + 1, 0.4], [deep, 0.52], [light, 0.30], [top - 0.5, 0.08], [top, 0]);
const PEARLS = line([1.2, 0], [2.2, 0.18], [4, 0.10], [HUSH[0], 0.02], [FREE, 0.02], [FREE + 3, 0.40], [back, 0.30], [deep, 0.20], [light, 0.34], [top - 0.2, 0.5], [top, 0]), SCREW = line([1.8, 0], [6, 0.10], [HUSH[0], 0.02], [FREE, 0.12], [FREE + 4, 0.22], [deep, 0.14], [top - 0.4, 0.16], [top, 0], [over(6), 0], [near, 0.035], [last, 0.02]);
const HELPER = line([1.6, 0], [2.6, 0.05], [6, 0.03], [FREE, 0.07], [FREE + 3, 0.05], [top - 0.3, 0.03], [top, 0]);
const OPENSEA = line([top + 0.1, 0], [top + 0.9, 0.26], [burst - 0.4, 0.28], [burst, 0.6], [slam, 0.8], [over(8), 0.42], [ship, 0.42], [last, 0.5]), SPRAY = line([burst - 0.15, 0], [burst + 0.2, 0.42], [slam - 0.6, 0.22], [slam, 0.75], [slam + 1.6, 0.34], [slam + 3.4, 0.10], [near + 2, 0.035], [near + 5, 0]), BREEZE = line([top, 0], [top + 1, 0.10], [slam + 2, 0.13], [last, 0.12]);

export default class Dawn extends Tape {
  constructor(sound) { super(sound, FILM, ONLY); this.rest = 4; this.plan(this.noises(), this.score()); }

  beds(s) {
    const { far } = this, wave = 0.5 + 0.32 * Math.sin(s * 0.95) + 0.18 * Math.sin(s * 1.63 + 1);
    this.open(EAR(s), s > top - 0.2 && s < top + 0.4 ? 0.05 : 0.12);
    this.bed('deep', 'pink', DEEP(s) * 0.55, 130 + 40 * Math.sin(s * 0.5), { to: far, rate: 0.6 });
    this.bed('blow', 'gush', BLOW(s) * 0.62, 2600, { to: far, rate: 0.86 }); this.bed('blow2', 'gush', BLOW(s) * 0.34, 1500, { to: far, rate: 0.55, pan: 0.35 }); this.bed('jet', 'pink', BLOW(s) ** 1.5 * 0.36, 420 + 700 * BLOW(s), { to: far, pan: -0.25 });
    this.bed('quake', 'pink', QUAKE(s) * (0.55 + 0.25 * Math.sin(s * 23)), 95, { to: far, rate: 0.5, soon: 0.03 }); this.bed('grit', 'rain', GRIT(s) * 0.5, 1500, { to: far, rate: 0.6 });
    this.bed('rush', 'ocean', RUSH(s) * 0.5, 260 + 900 * smooth(s, light, top), { to: far, type: 'bandpass', q: 0.7 }); this.bed('pearls', 'bubbles', PEARLS(s) * 0.55, 3000, { to: far });
    this.bed('screw', 'motor', SCREW(s) * 0.6, 700, { to: far }, 0.5 + 0.25 * smooth(s, FREE, FREE + 4)); this.bed('helper', 'motor', HELPER(s), 1500, { to: far, pan: 0.25 }, 2.1 + 0.7 * smooth(s, FREE - 0.5, FREE + 2));
    this.bed('sea', 'ocean', OPENSEA(s) * (0.14 + 0.40 * wave ** 2), 380 + 900 * wave, { pan: -0.15 }); this.bed('sea2', 'ocean', OPENSEA(s) * (0.10 + 0.26 * (1 - wave) ** 2), 1500 + 700 * wave, { type: 'bandpass', q: 0.6, pan: 0.3, rate: 1.2 });
    this.bed('spray', 'rain', SPRAY(s) * 0.62, 6800, { rate: 0.8 }); this.bed('breeze', 'gale', BREEZE(s) * (0.7 + 0.5 * Math.sin(s * 0.6 + 2)), 520, { type: 'bandpass', q: 0.8, rate: 1.1 });
  }

  noises() {
    const out = [], hit = (at, ...rest) => out.push([at, () => this.hit(...rest)]), wet = (at, name, options) => hit(at, name, { outside: true, wet: 0.45, ...options });
    const beep = (at, f, length, level, more = {}) => out.push([at, () => this.sound.tone(this.near, this.space, { f, length, level, ...more })]);
    // Die Luke geht zu, die Ventile gehen auf, eins nach dem anderen
    wet(0.55, 'creak', { level: 0.30, rate: 1.55 }); wet(1.66, 'clang', { level: 0.55, rate: 1.25 }); wet(1.72, 'knock', { level: 0.5, rate: 0.9 });
    for (let i = 0; i < 4; i++) wet(2.25 + i * 0.32, 'knock', { level: 0.42, rate: 1.7 - i * 0.07, pan: i * 0.3 - 0.45 });
    wet(2.7, 'sweep', { level: 0.55, rate: 0.7 });
    // Sie zerrt am Grund
    for (const [t, name, level, rate, pan] of [[4.1, 'creak', 0.45, 0.9, -0.4], [5.3, 'moan', 0.45, 1.0, 0.3], [6.4, 'buckle', 0.5, 0.95, -0.2], [7.1, 'knock', 0.5, 0.8, 0.5]]) wet(t, name, { level, rate, pan, hold: HUSH[0] - 0.35 - t, release: 0.3 });
    hit(HUSH[0] + 0.5, 'drop', { level: 0.10, rate: 0.7, wet: 1.4, pan: 0.4 }); hit(HUSH[0] + 0.95, 'knock', { level: 0.05, rate: 0.6, wet: 1.4, pan: -0.4 });
    // Frei
    wet(FREE - 0.03, 'clang', { level: 1, rate: 0.62, wet: 0.7 }); wet(FREE, 'crash', { level: 1, rate: 0.55 }); wet(FREE + 0.1, 'buckle', { level: 0.7, rate: 0.75, wet: 0.7 }); wet(FREE + 1.5, 'moan', { level: 0.5, rate: 0.85, wet: 0.8, pan: 0.3 }); wet(FREE + 3.6, 'creak', { level: 0.30, rate: 0.8, wet: 0.8, pan: -0.4 });
    wet(back + 2.4, 'moan', { level: 0.18, rate: 0.7, wet: 1.2, pan: -0.5 }); wet(back + 4.6, 'knock', { level: 0.16, rate: 0.7, wet: 1.2, pan: 0.5 });
    // Im Dunkeln singt der Wal, und von weit her antwortet einer
    wet(deep + 0.5, 'whale', { level: 0.34, pan: -0.5, wet: 0.9 }); wet(deep + 5.6, 'whale', { level: 0.13, rate: 1.3, pan: 0.6, wet: 1.5, cut: 900 }); wet(light - 1.3, 'knock', { level: 0.14, rate: 0.8, wet: 1.0 });
    wet(top - 3.4, 'sweep', { level: 0.5, rate: 0.55 }); wet(top - 0.7, 'sweep', { level: 0.6, rate: 1.1 });
    // Oben: erst nur Meer und eine Möwe. Dann kommt sie
    hit(top + 0.75, 'gull', { level: 0.050, pan: 0.5, wet: 0.7 });
    hit(burst - 0.35, 'sweep', { level: 0.75, rate: 1.2 }); hit(burst, 'crash', { level: 0.72, rate: 1.0, wet: 0.2 }); hit(burst + 0.05, 'slap', { level: 0.66, rate: 0.75, wet: 0.2 }); hit(burst + 0.45, 'crash', { level: 0.45, rate: 1.25, pan: 0.4 }); hit(burst + 0.9, 'moan', { level: 0.13, rate: 0.9, wet: 0.6 });
    hit(slam - 0.04, 'slap', { level: 0.72, rate: 0.62, wet: 0.35 }); hit(slam, 'crash', { level: 0.82, rate: 0.74, wet: 0.3 }); hit(slam + 0.02, 'clang', { level: 0.40, rate: 0.58, cut: 900, wet: 0.5 }); hit(slam + 0.22, 'crash', { level: 0.6, rate: 1.05, pan: -0.45 }); hit(slam + 0.45, 'crash', { level: 0.45, rate: 0.9, pan: 0.5 });
    hit(slam + 1.6, 'sweep', { level: 0.42, rate: 0.85, pan: 0.3 }); hit(slam + 2.9, 'sweep', { level: 0.26, rate: 0.75, pan: -0.3 });
    hit(over(6.35), 'slap', { level: 0.34, rate: 1.8, pan: 0.5 }); [[0.75, 880], [0.93, 1318.5]].forEach(([t, f]) => beep(over(6.35 + t), f, 0.16, 0.035, { type: 'triangle', attack: 0.006, wet: 0.4, pan: 0.45 }));   // die Drohne ist auch da
    [near - 0.2, near + 1.9, near + 4.3, near + 6.2, ship + 1.7, ship + 4.2, ship + 6.6].forEach((t, i) => hit(t, 'slap', { level: 0.11, rate: 0.9 + i % 3 * 0.14, cut: 1500, pan: i % 2 ? 0.35 : -0.35, wet: 0.1 }));   // kleine Wellen am Rumpf
    // Das Handrad, der Riegel, der Deckel. Füße auf der Leiter
    hit(over(OPEN[0] - 0.85), 'creak', { level: 0.13, rate: 1.9, wet: 0.2 }); hit(over(OPEN[0] - 0.1), 'knock', { level: 0.32, rate: 1.35, wet: 0.2 }); hit(over(OPEN[0] + 0.1), 'creak', { level: 0.17, rate: 1.3, wet: 0.2 }); hit(over(OPEN[1] - 0.12), 'clang', { level: 0.24, rate: 1.55, wet: 0.2, cut: 3000 });
    [0.15, 0.6, 1.0, 1.45].forEach((t, i) => hit(over(OUT[0] + t), 'knock', { level: 0.09 - i * 0.012, rate: 1.9 + i % 2 * 0.2, wet: 0.3 }));
    // Das Horn hört man zuerst, dann sieht man das Schiff
    hit(over(13.55), 'horn', { level: 0.20, cut: 900, wet: 1.0, pan: -0.45 }); hit(ship + 2.4, 'horn', { level: 0.30, cut: 1500, wet: 0.8, pan: -0.35 });
    for (const [t, name, level, pan, rate] of [[near + 0.9, 'gull2', 0.09, 0.6, 1], [near + 3.7, 'gull', 0.075, 0.2, 1.05], [ship + 0.5, 'gull', 0.07, 0.5, 0.96], [ship + 5.6, 'gull2', 0.06, 0.3, 1.1]]) hit(t, name, { level, pan, rate, wet: 0.6 });
    return out;
  }

  score() {
    const out = [], play = (at, action) => out.push([at, action]), chord = (at, ...rest) => play(at, () => this.strings(...rest)), note = (at, ...rest) => play(at, () => this.note(...rest));
    const horn = (at, n, hold, level, more = {}) => note(at, 'brass', n, level, { attack: 0.09, hold, release: 0.7, wet: 0.8, ...more });
    // Die kleine Melodie des Spiels, fragend. Darunter wächst ein tiefer Ton, das Klavier klopft wie ein Herz
    chord(0.3, [38, 45], 3.6, 0.11, { attack: 2.2 }); for (const [t, n] of [[0.8, 50], [1.6, 57], [2.4, 55], [3.2, 60]]) note(t, 'piano', n, 0.15);
    chord(4.0, [34, 46, 53], 2.3, 0.13, { attack: 1.0 }); chord(loose, [31, 43, 50, 58], HUSH[0] - loose - 0.4, 0.18, { attack: 1.3, release: 0.2 }); chord(loose + 0.7, [69, 70], HUSH[0] - loose - 1.1, 0.15, { attack: 0.8, release: 0.15, cut: 4200 });
    for (let i = 0, t = 4.0; t < HUSH[0] - 0.1; i++) { note(t, 'piano', t < loose ? 34 : 31, 0.15 + i * 0.010, { cut: 900 }); note(t + 0.16, 'piano', t < loose ? 34 : 31, 0.09 + i * 0.006, { cut: 800 }); t += 0.86 - i * 0.045; }
    // Nichts. Dann reißt sie sich los
    note(FREE, 'bell', 38, 0.34, { wet: 1.1, cut: 1800 }); chord(FREE, [38, 45, 50, 57, 62, 65], 4.0, 0.19, { attack: 0.18, cut: 3000 });
    for (const [t, n, long] of [[0.35, 62, 0.8], [1.25, 69, 0.95], [2.3, 67, 0.75], [3.15, 72, 1.3]]) horn(FREE + t, n, long, 0.17); horn(FREE + 0.35, 50, 2.6, 0.12);
    // Der Blick zurück: Harfe, und ein Klavier nimmt Abschied vom Feld
    [[[34, 46, 53, 58, 62], back - 0.1], [[41, 48, 53, 57, 60], back + 2.1], [[43, 50, 55, 58, 62], back + 4.3]].forEach(([notes, at], k) => { chord(at, notes.slice(0, 4), 1.9, 0.085, { attack: 0.9, cut: 2000 }); [0, 2, 3, 4, 3, 2].forEach((q, j) => note(at + 0.1 + j * 0.35, j ? 'harp' : 'harplow', notes[q] + (j > 2 ? 12 : 0), 0.19, { pan: j * 0.16 - 0.4, wet: 0.9 })); if (k < 2) note(at + 1.75, 'glass', notes[4] + 12, 0.045, { wet: 1.4 }); });
    for (const [t, n] of [[0.5, 74], [1.2, 77], [1.9, 72], [2.9, 69], [3.9, 70], [4.6, 74], [5.4, 67]]) note(back + t, 'pianohigh', n, 0.13, { wet: 0.9 });
    // Das Dunkel: fast nichts, ein Bordun, Glas wie ferne Lichter, Stimmen
    chord(deep, [38, 45], 6.2, 0.085, { attack: 1.8, cut: 900 }); for (const n of [57, 62]) note(deep + 1.0, 'choir', n, 0.055, { attack: 2.4, hold: 5.0, release: 2.4, wet: 1.2 });
    for (const [t, n] of [[1.4, 81], [2.7, 86], [4.1, 84], [5.4, 88], [6.6, 81]]) note(deep + t, 'glass', n, 0.052, { wet: 1.7, pan: Math.sin(t * 3) * 0.6 });
    // Es wird hell: vier Akkorde, jeder höher und voller. Der letzte will unbedingt weiter
    const step = (top - light) / 4;
    [[31, 43, 50, 58, 62], [34, 46, 53, 58, 65], [36, 48, 55, 64, 67], [33, 45, 57, 64, 69, 73]].forEach((notes, i) => { chord(light + i * step - 0.1, notes, step + (i > 2 ? 0.1 : -0.1), 0.085 + i * 0.048, { attack: i > 2 ? 1.5 : 0.8, release: i > 2 ? 0.8 : 1.6, cut: 1900 + i * 900 }); for (let j = 0; j < 6; j++) note(light + i * step + j * step / 6, 'harp', notes[1 + j % (notes.length - 1)] + 12 * (j > 3) + (notes[1 + j % (notes.length - 1)] < 55 ? 12 : 0), 0.13 + i * 0.025, { pan: j * 0.2 - 0.5, wet: 0.8 }); });
    for (const [t, n, long] of [[0, 62, 1.4], [step, 65, 1.4], [step * 2, 67, 1.4], [step * 3, 69, 1.7]]) horn(light + t, n - 12, long, 0.09 + t * 0.012, { attack: 0.3 });
    // Oben angekommen: eine einzige hohe Geige über dem stillen Meer
    chord(top + 0.1, [81], 1.5, 0.13, { attack: 0.5, release: 0.9, cut: 5200 });
    // Durchbruch in Dur: Hörner, alle Streicher, Glocke. Beim Aufschlag sinkt der Boden weg, dann trägt es
    note(burst, 'bell', 50, 0.26, { wet: 1 }); chord(burst, [38, 45, 50, 57, 62, 66, 69], slam - burst - 0.1, 0.20, { attack: 0.10, release: 1.2, cut: 4400 }); chord(slam - 0.05, [36, 43, 48, 55, 60, 64, 67], 1.7, 0.21, { attack: 0.08, release: 1.4, cut: 4200 }); note(slam, 'bell', 36, 0.36, { wet: 1, cut: 1500 });
    chord(slam + 1.85, [43, 50, 55, 59, 62, 67], 1.5, 0.15, { attack: 0.4, cut: 3400 }); for (const [t, n, long] of [[burst + 0.02, 62, 0.75], [burst + 0.86, 69, 1.0], [burst + 1.95, 67, 0.8], [slam, 72, 1.6], [slam + 1.85, 71, 1.4]]) { horn(t, n, long, 0.22); horn(t, n - 12, long, 0.14); }
    [62, 66, 69, 74, 78, 81, 86].forEach((n, i) => note(burst - 0.34 + i * 0.055, 'harp', n, 0.18, { pan: i * 0.12 - 0.4, wet: 0.9 }));
    // An der Luke: Es wird ganz still und warm. Nur das Klavier
    chord(near - 0.2, [38, 50, 57, 66], 3.0, 0.095, { attack: 1.2, cut: 2000 }); chord(near + 3.0, [43, 50, 59, 62], 2.2, 0.085, { attack: 1.0, cut: 2000 }); chord(near + 5.3, [45, 52, 57, 61], 1.5, 0.095, { attack: 0.8, cut: 2300 });
    for (const [t, n] of [[0.6, 62], [1.3, 69], [2.0, 67], [2.9, 74], [3.9, 71], [4.6, 74], [5.5, 73], [6.2, 76]]) { note(near + t, 'pianohigh', n, 0.17, { wet: 0.8 }); if (t === 0.6 || t === 2.9 || t === 5.5) note(near + t, 'piano', t < 1 ? 50 : t < 3 ? 55 : 57, 0.13, { wet: 0.7 }); }
    // Das Schiff: drei Akkorde nach Hause, und die kleine Melodie bekommt endlich ihren letzten Ton
    chord(ship - 0.05, [34, 46, 53, 58, 62, 65], 1.75, 0.16, { attack: 0.35, cut: 3400 }); chord(ship + 1.9, [36, 48, 55, 60, 64, 67], 1.75, 0.18, { attack: 0.3, cut: 3800 }); chord(ship + 3.85, [38, 45, 50, 57, 62, 66, 69, 74], 5.2, 0.19, { attack: 0.22, release: 4.5, cut: 4600 });
    for (const [t, n, long] of [[0, 62, 0.8], [0.95, 69, 0.85], [1.9, 67, 0.8], [2.85, 72, 0.9], [3.85, 74, 3.6]]) { horn(ship + t, n, long, 0.18); horn(ship + t, n - 12, long, 0.11); }
    for (const n of [62, 66, 69]) note(ship + 3.85, 'choir', n, 0.075, { attack: 0.8, hold: 4.6, release: 4, wet: 1.1 }); note(ship + 3.85, 'bell', 50, 0.24, { wet: 1.1 });
    [50, 57, 62, 66, 69, 74, 78, 81, 86].forEach((n, i) => note(ship + 3.4 + i * 0.055, n < 56 ? 'harplow' : 'harp', n, 0.19, { pan: i * 0.1 - 0.4, wet: 0.9 })); for (const [t, n] of [[5.2, 74], [5.7, 81], [6.2, 79], [6.9, 86]]) note(ship + t, 'glass', n, 0.085, { wet: 1.3 });
    return out;
  }

  /** Bei „Weniger Bewegung“ sieht man nur das letzte Bild. Dazu ein Akkord, das Meer und die Melodie */
  picture() {
    setTimeout(() => { if (this.done) return; this.strings([38, 50, 57, 62, 66, 69], 3.6, 0.13, { attack: 0.9, release: 4, cut: 3000 }); [74, 81, 79, 86].forEach((n, k) => this.note('glass', n, 0.09, { at: 0.5 + k * 0.4 })); }, 200);
  }
}
