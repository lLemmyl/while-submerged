// Die Tonspur zum Film am Anfang (prologue.js): Sturm, Untergang, das kleine Boot und die Musik dazu. Mit geschlossenen Augen soll man wissen, was geschieht.
// Alles hängt an der Filmzeit s, nicht an der Uhr: Läuft der Film langsamer, läuft auch der Ton langsamer. Die Schläge der Wellen kommen aus derselben
// Rechnung, nach der sich das Boot bewegt (seaway.js), und der Donner kommt um so später und dumpfer, je weiter der Blitz weg war.
import { CUT, FALL, STILLS, TOUCH } from './prologue.js';
import { BOLTS, LIP, voyages } from './storm.js';
import { FALL as TOPPLE, HIT, swell } from './seaway.js';
import { forget, Kit, prepare } from './kit.js';

/** Nur für den Film, danach wird der Speicher wieder frei */
const ONLY = ['rain', 'tin', 'gush', 'crack', 'rolling', 'rolling2', 'slap', 'crash', 'sweep', 'moan', 'buckle', 'spark'];
/** In der Reihenfolge, in der man sie zuerst braucht */
export const FILM = ['pink', 'rain', 'celli', 'violas', 'crack', 'slap', 'rolling', 'tin', 'creak', 'clang', 'knock', 'motor', 'violins', 'sweep', 'crash', 'buckle', 'moan', 'gush', 'bubbles', 'rolling2', 'bell', 'harplow', 'harp', 'glass', 'piano', 'pianohigh', 'spark', 'drop', 'choir'];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (v, a, b) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, hertz = (note) => 440 * 2 ** ((note - 69) / 12);
/** Gerade Linie durch [Zeit, Wert] */
const line = (...points) => (s) => { if (s <= points[0][0]) return points[0][1]; for (let i = 1; i < points.length; i++) if (s < points[i][0]) { const [a, v] = points[i - 1], [b, w] = points[i]; return v + (w - v) * (s - a) / (b - a); } return points.at(-1)[1]; };
const CRASH = LIP + TOPPLE, { bow, inside, wave, after, sink, ground, years, boat, fail, dark, wake, home, end } = CUT;

// ------------------------------------------------------------------------------------------------ Was dauernd zu hören ist, als Linien über den Film
/** Wie offen das Ohr nach draußen ist, in Hertz: am Bullauge hört man den Sturm durch die Bordwand, unter Wasser fast gar nicht mehr */
const EAR = line([inside - 0.01, 17000], [inside, 520], [wave - 0.01, 520], [wave, 17000], [sink - 0.35, 17000], [sink + 0.1, 240], [ground, 130], [TOUCH, 90]);
const STORMY = line([0, 0], [1.8, 1], [inside, 1], [inside + 0.01, 0.95], [wave - 0.01, 0.95], [wave, 0.85], [LIP, 0.22], [CRASH, 0.3], [after, 0.55], [sink - 0.3, 0.75], [sink + 0.4, 0.8], [ground, 0.3], [TOUCH, 0]);   // im Windschatten der großen Welle wird es unheimlich still
const NEAR = line([0, 0.35], [bow - 0.01, 0.42], [bow, 1], [inside, 1], [wave, 0.6], [after, 0.55], [sink, 0.7]);
const ROAR = line([inside, 0], [inside + 3, 0.10], [wave, 0.22], [LIP, 0.62], [CRASH, 1], [HIT + 0.6, 0.85], [after, 0.40], [after + 3.2, 0.06], [sink, 0.05], [sink + 0.5, 0]), ROARING = line([inside, 110], [wave, 260], [LIP, 900], [CRASH, 3600], [after, 2400], [after + 5, 700]);
const TIN = line([bow - 0.01, 0], [bow, 0.10], [inside - 0.01, 0.10], [inside, 0.95], [wave - 0.01, 0.95], [wave, 0]);
const FROTH = line([CRASH, 0], [HIT, 0.5], [after, 0.30], [after + 3.2, 0.03], [sink, 0]);
const LEAK = line([after + 2.5, 0], [sink - 1, 0.30], [sink + 0.2, 0.85], [ground, 0.6], [TOUCH, 0.42], [TOUCH + 1.8, 0.10], [years - 0.6, 0]), BREATH = line([HIT, 0], [sink, 0.2], [sink + 0.6, 0.6], [TOUCH, 0.35], [years, 0.05], [boat - 1, 0.03], [boat, 0.10], [fail, 0.12], [fail + 0.4, 0.45], [FALL + 0.6, 0.35], [dark, 0.08], [dark + 1.4, 0], [home, 0], [end, 0.05]);
const DEEP = line([sink - 0.2, 0], [sink + 0.8, 0.75], [ground, 0.62], [TOUCH + 0.6, 0.45], [TOUCH + 2.6, 0.10], [years - 0.5, 0.08], [years + 2, 0.20], [boat, 0.30], [dark, 0.22], [dark + 1.8, 0.07], [home, 0.10], [end, 0.2]);
const MOTOR = line([bow - 0.01, 0], [bow, 0.05], [inside - 0.01, 0.05], [inside, 0.16], [wave - 0.01, 0.16], [wave, 0], [boat - 0.4, 0], [boat + 0.5, 0.34], [fail, 0.30], [fail + 0.5, 0.18], [FALL - 0.4, 0]), TURNS = line([wave, 0.62], [wave + 0.01, 1.25], [boat, 1.25], [fail - 0.6, 1.0], [fail, 0.96], [fail + 0.45, 0.72], [fail + 0.8, 0.8], [FALL - 0.3, 0.22]);
const HELPER = line([wake + 0.7, 0], [home, 0.03], [home + 1.4, 0.075], [end - 0.6, 0.04], [end, 0]);   // der Antrieb der Drohne

export class Reel {
  /** rides: die beiden Fahrten aus storm.js, wenn es sie schon gibt */
  constructor(sound, rides = voyages()) {
    const c = this.ctx = sound.ctx, bus = (to) => { const g = c.createGain(); g.connect(to); return g; };
    this.sound = sound; this.kit = new Kit(c); this.hall = sound.effectHall;
    this.near = bus(sound.effects); this.far = c.createBiquadFilter(); this.far.type = 'lowpass'; this.far.frequency.value = 17000; this.far.Q.value = 0.3; this.far.connect(this.near);
    this.space = bus(sound.effectHall);          // was in den Raum geht, wird mit abgestellt
    this.music = bus(sound.music); this.echo = bus(sound.musicHall);
    this.running = {}; this.cue = 0; this.still = -1;
    this.list = [...this.noises(rides), ...this.score()].sort((a, b) => a[0] - b[0]);
    prepare(FILM, true);
  }

  // ---------------------------------------------------------------------------------------------- Dauernde Klänge
  /** Führt einen laufenden Klang. Er fängt an, sobald er gebraucht wird, und hört auf, wenn er lange still war */
  bed(key, name, level, cut, options = {}, speed) {
    let one = this.running[key];
    if (!one) { if (level < 0.002) return; one = this.running[key] = this.kit.bed(name, { to: this.near, cut, ...options }); if (!one) { delete this.running[key]; return; } }
    one.set(level, cut, options.soon, speed);
    one.idle = level < 0.002 ? (one.idle ?? 0) + 1 : 0;
    if (one.idle > 90) { one.source.stop(); one.side.disconnect(); delete this.running[key]; }
  }

  beds(s, calm) {
    const gust = clamp(0.46 + 0.62 * (Math.sin(s * 0.9 - 1.2) + Math.sin(s * 0.53 + 1) + Math.sin(s * 1.71 + 2)) / 2.2), storm = STORMY(s) * (calm ? 0.35 : 0.5), near = NEAR(s), { far } = this, cutting = Math.abs(s - inside) < 0.3 || Math.abs(s - wave) < 0.3;
    const ear = EAR(s); if (Math.abs(ear - (this.ear ?? 0)) > ear * 0.03) { this.ear = ear; far.frequency.setTargetAtTime(ear, this.ctx.currentTime, cutting ? 0.02 : 0.12); }
    const lift = s < sink ? swell(2, 4, s) - swell(2, 4, s - 0.7) : 0, crest = clamp(0.5 + lift * 0.55);   // steigt das Wasser, rauscht es heran
    this.bed('wind', 'pink', storm * (0.09 + 0.62 * gust ** 1.6), 300 + 420 * gust, { to: far, type: 'bandpass', q: 0.9, pan: -0.35, rate: 1.07 });
    this.bed('wind2', 'pink', storm * (0.06 + 0.30 * (1 - gust) ** 1.5), 560 + 380 * (1 - gust), { to: far, type: 'bandpass', q: 1.4, pan: 0.45, rate: 0.93 });
    this.bed('howl', 'pink', storm * near * 1.5 * gust ** 2.4, 560 + 330 * gust, { to: far, type: 'bandpass', q: 11, pan: 0.15 });          // es pfeift in den Drähten am Turm
    this.bed('rain', 'rain', storm * (0.09 + 0.17 * near), 9000, { to: far });
    this.bed('swell', 'pink', storm * (0.10 + 0.95 * crest ** 2) * (0.55 + 0.45 * near), 160 + 1100 * crest ** 1.5 * (0.45 + 0.55 * near), { to: far });
    this.bed('roar', 'pink', ROAR(s) * (calm ? 0.25 : 0.6), ROARING(s), { to: far, rate: 0.72, soon: 0.06 });
    this.bed('froth', 'rain', FROTH(s) * (calm ? 0 : 0.6), 5200, { to: far, rate: 0.7 });
    this.bed('tin', 'tin', TIN(s) * 0.62, 5200);
    this.bed('leak', 'gush', LEAK(s) * (calm ? 0.2 : 0.42), s < sink ? 2600 : 1500);
    this.bed('breath', 'bubbles', BREATH(s) * (calm ? 0.2 : 0.42), 2600, { rate: 0.8 });
    this.bed('deep', 'pink', DEEP(s) * 0.45, 120 + 70 * Math.sin(s * 0.4), { rate: 0.6 });
    this.bed('motor', 'motor', MOTOR(s) * (calm ? 0.35 : 0.6), s < wave ? 380 : 1300, {}, TURNS(s));
    this.bed('screw', 'pink', s > boat - 0.5 ? MOTOR(s) * 0.5 : 0, 520, { type: 'bandpass', q: 1.2 });
    this.bed('helper', 'motor', HELPER(s), 1500, { pan: 0.1 }, 2.3 + 0.5 * smooth(s, home, home + 1.2));
  }

  // ---------------------------------------------------------------------------------------------- Einzelne Geräusche: [Filmzeit, was]
  noises(rides) {
    const { kit } = this, out = [], hit = (at, name, options = {}) => out.push([at, () => kit.play(name, { to: options.outside ? this.far : this.near, hall: this.space, ...options })]);
    const beep = (at, f, length, level, more = {}) => out.push([at, () => this.sound.tone(this.near, this.space, { f, length, level, ...more })]);
    for (const [at, light, side, near] of BOLTS) {
      if (at > sink) hit(at + 1.2, 'rolling', { outside: true, level: 0.9 * light, wet: 0.2 });
      else if (near) hit(at + 0.5, 'crack', { outside: true, level: 0.30 + 0.42 * light, pan: side * 2, wet: 0.30 });
      else hit(at + 1.5, at > 14 ? 'rolling2' : 'rolling', { outside: true, level: 0.30 + 0.45 * light, pan: side * 1.6, wet: 0.25 });
    }
    // Der Bug schlägt ein: von weitem nur ein dumpfer Schlag, dicht dran ein Krachen, drinnen dröhnt der ganze Rumpf
    rides.forEach((ride, i) => ride.slams.forEach(({ t, force }, n) => {
      const k = clamp((force - 0.4) / 1.6); if (t > (i ? sink : inside) - 0.1 || i && t > LIP && t < after) return;
      if (t < bow) hit(t + 0.08, 'slap', { outside: true, level: 0.22 + 0.2 * k, cut: 1100, wet: 0.25, rate: 0.92 });
      else if (t < inside) { hit(t, 'slap', { outside: true, level: 0.62 + 0.38 * k, rate: 0.94 + n % 3 * 0.05, wet: 0.12 }); hit(t + 0.03, 'clang', { level: 0.10 + 0.10 * k, cut: 700, wet: 0.2 }); }
      else if (t < wave) { hit(t, 'slap', { outside: true, level: 0.9, rate: 0.8 }); hit(t + 0.02, 'clang', { level: 0.42 + 0.3 * k, rate: 0.9 + n % 3 * 0.08, wet: 0.35, cut: 1500 }); hit(t + 0.5, 'creak', { level: 0.13 + 0.06 * k, rate: 1.0 + n % 2 * 0.16, wet: 0.35, pan: n % 2 ? 0.4 : -0.4 }); }
      else hit(t, 'slap', { outside: true, level: 0.4 + 0.3 * k, wet: 0.15 });
    }));
    hit(inside + 1.0, 'creak', { level: 0.16, rate: 0.84, wet: 0.4, pan: -0.5 }); hit(inside + 3.7, 'moan', { level: 0.09, rate: 1.2, wet: 0.5, pan: 0.3 });
    for (const [at, k] of [[0.9, 1], [2.3, 0.7], [4.6, 0.9]]) hit(inside + at, 'drop', { level: 0.05 * k, rate: 0.9 + k * 0.4, wet: 0.7, pan: 0.6 });
    // Die große Welle: Der Kamm zischt, kippt und fällt. Danach trifft sie das Boot
    hit(LIP - 0.5, 'sweep', { outside: true, level: 0.75, pan: 0.2, wet: 0.2 }); hit(CRASH - 0.02, 'crash', { outside: true, level: 0.85, wet: 0.25 }); hit(CRASH + 0.09, 'crash', { outside: true, level: 0.5, rate: 0.68, pan: -0.4 });
    hit(HIT - 0.15, 'clang', { level: 0.60, rate: 0.74, wet: 0.5, cut: 2400 }); hit(HIT + 0.25, 'buckle', { level: 0.24, rate: 0.82, wet: 0.5 }); hit(HIT + 1.0, 'sweep', { outside: true, level: 0.5, rate: 0.8, pan: -0.3 });
    // Danach läuft das Wasser ab, und sie funkt: SOS, und noch einmal. Mitten im zweiten bricht es ab
    hit(after + 0.3, 'sweep', { outside: true, level: 0.42, rate: 0.9, pan: 0.2 }); hit(after + 1.4, 'moan', { level: 0.13, rate: 0.95, wet: 0.6 }); hit(after + 5.6, 'buckle', { level: 0.15, rate: 0.7, wet: 0.6 }); hit(after + 7.0, 'moan', { level: 0.16, rate: 0.8, wet: 0.6 });
    const dit = 0.095, letters = [1, 1, 1, 0, 3, 3, 3, 0, 1, 1, 1, -1, 1, 1, 1, 0, 3, 3]; let at = after + 2.2;
    for (const [i, k] of letters.entries()) { if (k > 0) { beep(at, 740, k * dit, 0.050 * (i > 14 ? 0.7 : 1), { type: 'triangle', attack: 0.006, wet: 0.5, cut: 1600, pan: -0.15 }); at += (k + 1) * dit; } else at += (k ? 5 : 2) * dit; }
    hit(at + 0.1, 'spark', { level: 0.10, rate: 1.2, wet: 0.4, cut: 3000 });
    // Unter Wasser: Es wird dumpf, Luft bricht aus dem Turm, und der Druck lässt die Platten ächzen
    hit(sink + 0.1, 'crash', { level: 0.55, cut: 260, rate: 0.7 });
    for (const [t, name, level, rate, pan] of [[0.9, 'moan', 0.34, 1.5, -0.3], [2.4, 'knock', 0.55, 1.1, 0.4], [3.1, 'creak', 0.36, 1.05, 0.3], [4.7, 'buckle', 0.36, 1.2, -0.2], [6.0, 'knock', 0.5, 0.86, -0.5], [6.6, 'moan', 0.36, 1.12, 0.2], [8.4, 'knock', 0.42, 1.2, 0.3], [8.7, 'creak', 0.22, 0.86, -0.3]]) hit(sink + t, name, { level, rate, pan, wet: 0.8, cut: 1900, low: 70 });
    hit(TOUCH, 'clang', { level: 0.72, rate: 0.62, wet: 0.8, cut: 900 }); hit(TOUCH, 'crash', { level: 0.75, cut: 420, rate: 0.6, wet: 0.2 }); hit(TOUCH + 0.5, 'buckle', { level: 0.22, rate: 0.58, wet: 0.9, cut: 900 }); hit(TOUCH + 1.9, 'knock', { level: 0.13, rate: 0.6, wet: 1.2, pan: 0.4, cut: 900 }); hit(TOUCH + 2.8, 'moan', { level: 0.07, rate: 0.6, wet: 1.4, cut: 600 });
    [1.4, 0.5, 0, 2.2, 0.9].forEach((off, i) => hit(years + 0.5 + off * 0.62, 'knock', { level: 0.07, rate: 2.1 - i * 0.08, wet: 0.9, pan: i * 0.3 - 0.6 }));   // ein Licht nach dem anderen fällt aus, siehe hull() in prologue.js
    // Das kleine Boot tastet sich mit dem Sonar heran. Das Echo kommt jedes Mal früher und deutlicher zurück
    [[0.5, 0, 0], [1.9, 1.05, 0.25], [3.3, 0.74, 0.45], [4.6, 0.46, 0.75]].forEach(([t, echo, k]) => { beep(boat + t, 1174.7, 0.95, 0.052, { attack: 0.004, wet: 1.3 }); if (echo) beep(boat + t + echo, 1174.7, 0.7, 0.036 * k, { attack: 0.03, wet: 1.8, pan: -0.35, cut: 1500 }); });
    // Der Strom fällt aus: Es knistert, der Motor läuft aus, ein Warnton erstirbt
    hit(fail + 0.05, 'spark', { level: 0.34, wet: 0.3, pan: 0.2 }); hit(fail + 1.15, 'spark', { level: 0.22, rate: 0.86, wet: 0.3, pan: -0.2 }); hit(fail + 0.1, 'knock', { level: 0.20, rate: 1.3, wet: 0.4 });
    [0.3, 0.86, 1.46].forEach((t, i) => { const f = 587.3 * (1 - i * 0.055); beep(fail + t, f, 0.24, 0.042 - i * 0.011, { to: f * (1 - i * 0.05), type: 'square', attack: 0.01, cut: 1500, wet: 0.5 }); });
    hit(FALL, 'clang', { level: 0.40, rate: 1.22, wet: 0.5, cut: 1300 }); hit(FALL, 'crash', { level: 0.55, cut: 420, rate: 0.8 }); hit(FALL + 0.5, 'creak', { level: 0.13, rate: 1.1, wet: 0.7 }); hit(FALL + 1.9, 'creak', { level: 0.07, rate: 0.9, wet: 0.8, pan: -0.3 });
    beep(dark, 220, 1.3, 0.06, { to: 41, type: 'sawtooth', cut: 620, wet: 0.4 }); hit(dark + 0.05, 'knock', { level: 0.18, rate: 1.7, wet: 0.7 }); hit(dark + 1.25, 'drop', { level: 0.07, rate: 0.8, wet: 1.4, pan: 0.4 }); hit(dark + 2.0, 'drop', { level: 0.05, rate: 1.05, wet: 1.4, pan: -0.3 });
    hit(wake + 0.02, 'knock', { level: 0.06, rate: 3, wet: 0.5 });
    return out;
  }

  // ---------------------------------------------------------------------------------------------- Die Musik, in d-Moll wie das ganze Spiel
  strings(notes, hold, level, { attack = 1.4, release = 2.2, cut = 2600, voice } = {}) { notes.forEach((n, i) => this.kit.play(voice ?? (n < 52 ? 'celli' : n < 65 ? 'violas' : 'violins'), { to: this.music, hall: this.echo, wet: 0.55, note: n, level: level * (n < 52 ? 1.15 : n < 65 ? 0.8 : 0.55), attack, hold, release, cut, offset: i * 0.9, pan: notes.length > 1 ? (i / (notes.length - 1) - 0.5) * 0.9 : 0 })); }
  note(name, n, level, more = {}) { this.kit.play(name, { to: this.music, hall: this.echo, wet: 0.7, note: n, level, ...more }); }

  score() {
    const out = [], play = (at, action) => out.push([at, action]), chord = (at, ...rest) => play(at, () => this.strings(...rest)), note = (at, ...rest) => play(at, () => this.note(...rest));
    // Sturm: ein tiefer Ton, der wächst. Darüber zum ersten Mal die kleine Melodie, die später das ganze Spiel verbindet
    chord(0.4, [38, 45], 8.2, 0.12, { attack: 4.5 }); chord(4.2, [57], 4.2, 0.08, { attack: 1.8 }); for (const [t, n] of [[2.2, 50], [3.4, 57], [4.6, 55], [5.8, 60]]) note(t, 'piano', n, 0.15);
    chord(8.6, [34, 46, 53], 5.8, 0.15, { attack: 1.2 }); chord(11.4, [62, 65], 3.2, 0.10, { attack: 1.4 });
    chord(14.8, [31, 43, 55], 3.3, 0.12, { attack: 0.8, cut: 1300 }); chord(17.9, [36, 48, 58], 3.2, 0.13, { attack: 1.2, cut: 1700 });
    // Die Welle: ein enger Akkord, der anschwillt und mit dem Schlag abreißt
    chord(wave - 0.2, [33, 45], CRASH - wave + 0.1, 0.24, { attack: 3.6, release: 0.35, cut: 2000 }); chord(wave + 0.9, [57, 58], CRASH - wave - 1, 0.20, { attack: 2.8, release: 0.3, cut: 3800 }); chord(wave + 1.9, [69, 70], CRASH - wave - 2, 0.22, { attack: 1.8, release: 0.3, cut: 5000 });
    // Danach nur noch eine Geige, allein
    for (const [t, n, long] of [[after + 1.0, 74, 1.7], [after + 2.7, 72, 1.5], [after + 4.2, 69, 2.1], [after + 6.3, 70, 1.0], [after + 7.3, 69, 1.9]]) chord(t, [n], long, 0.17, { attack: 0.45, release: 1.5 });
    chord(after + 1.0, [38, 50, 57], 3.4, 0.10); chord(after + 4.6, [34, 46, 53], 4.0, 0.11);
    // Sie sinkt, und die Akkorde sinken mit, jeder dumpfer als der davor
    [[[38, 50, 57, 65], 1500], [[36, 48, 55, 64], 1050], [[34, 46, 53, 62], 760], [[33, 45, 52, 57], 560]].forEach(([notes, cut], i) => chord(sink + 0.3 + i * 2.5, notes, 2.2, 0.13, { attack: 0.9, release: 1.8, cut }));
    note(TOUCH + 0.05, 'bell', 38, 0.34, { wet: 1.2, cut: 1400 }); note(TOUCH + 1.9, 'pianohigh', 69, 0.07, { wet: 1.6 }); note(TOUCH + 2.8, 'pianohigh', 74, 0.05, { wet: 1.6 });
    // Sechzig Jahre: Das Meer nimmt sie auf. Harfe und Glas, und es wird immer heller
    const step = (boat - years - 0.6) / 4;
    [[34, 46, 53, 58, 62], [41, 48, 57, 60, 65], [36, 48, 55, 60, 67], [38, 45, 57, 62, 65]].forEach((notes, i) => {
      const at = years + 0.6 + i * step; chord(at, notes.slice(0, 3 + (i > 1)), step - 0.2, 0.055 + i * 0.012, { attack: 1.1, cut: 1300 + i * 400 });
      const run = [0, 2, 3, 4, 3, 2].map((k) => notes[k]); run.forEach((n, j) => note(at + j * step / 6, j ? 'harp' : 'harplow', j ? n + (i > 1 && j > 1 ? 12 : 0) : notes[1], 0.20 + 0.03 * i, { pan: j * 0.16 - 0.4, wet: 0.8 }));
    });
    for (const [t, n] of [[0.0, 74], [1.0, 81], [2.0, 79], [3.0, 84]]) note(years + 0.6 + step * 1 + t * step * 0.5, 'glass', n, 0.060, { wet: 1.4, pan: 0.3 });
    for (const [t, n] of [[0.0, 74], [1.0, 81], [2.0, 79], [3.0, 77]]) note(years + 0.6 + step * 3 + t * step * 0.24, 'glass', n, 0.055, { wet: 1.4, pan: -0.3 });
    // Das eigene Boot: Hoffnung, ein leiser Puls. Bis der Strom ausfällt
    for (let i = 0; i < 12; i++) note(boat + 0.5 + i * 0.47, 'harplow', [43, 50, 55, 50, 43, 50, 58, 55, 48, 55, 60, 64][i], 0.13 + i * 0.006, { pan: i % 2 ? 0.25 : -0.25 });
    chord(boat + 0.3, [43, 50, 58, 62], 3.6, 0.075, { cut: 1800 }); chord(boat + 4.0, [48, 55, 64, 67], 1.7, 0.095, { attack: 0.9, release: 0.35, cut: 2400 });
    play(fail + 0.05, () => { for (const n of [43, 50, 55]) this.kit.play('celli', { to: this.music, hall: this.echo, wet: 0.8, note: n, level: 0.12, attack: 0.05, hold: 1.7, release: 1, cut: 800, bend: 0.72 }); });
    note(FALL + 0.1, 'bell', 38, 0.20, { wet: 1.2, cut: 900 }); note(dark + 0.7, 'pianohigh', 69, 0.055, { wet: 1.8 });
    // Die Drohne wacht auf und antwortet mit derselben Melodie. Dann geht es ohne Pause ins Spiel über: Der letzte Akkord ist der erste der Musik dort
    for (const [t, n] of [[0.02, 74], [0.42, 81], [0.72, 79], [1.02, 84]]) note(wake + t, 'glass', n, 0.13, { wet: 1.0 });
    chord(home + 0.1, [41, 48, 57, 60], 2.3, 0.085, { attack: 1.2, cut: 2000 }); chord(home + 2.5, [38, 45, 53, 57, 64], 4.2, 0.085, { attack: 1.4, release: 4, cut: 2200 });
    for (const [t, n] of [[0.2, 62], [0.9, 69], [1.6, 67], [2.5, 72], [3.5, 69], [4.4, 74]]) { note(home + t, 'harp', n, 0.20, { wet: 0.9 }); note(home + t + 0.02, 'pianohigh', n, 0.07, { wet: 0.9 }); }
    return out;
  }

  /** Bei „Weniger Bewegung“ gibt es zu jedem Standbild einen ruhigen Klang */
  picture(i) {
    const notes = [[38, 45, 57], [33, 45, 57, 58], [34, 46, 53], [36, 48, 60, 67], [43, 50, 58, 62], [38, 45], [41, 48, 57, 60, 65]][i]; if (!notes) return;
    this.strings(notes, 3.2, 0.10, { attack: 1.2, release: 2, cut: 1800 });
    if (i === 3) [58, 62, 65, 70].forEach((n, k) => this.note('harp', n, 0.2, { at: 0.5 + k * 0.4 }));
    if (i === 6) [74, 81, 79, 84].forEach((n, k) => this.note('glass', n, 0.1, { at: 0.4 + k * 0.36 }));
  }

  // ---------------------------------------------------------------------------------------------- Ablauf
  /** Mit jedem Bild: Bei Sekunde s ist der Film. calm: Er zeigt Standbilder */
  follow(s, calm = false) {
    if (this.done) return;
    if (Math.abs(s - (this.at ?? -1)) > 0.045 || calm) { this.at = s; this.beds(s, calm); }
    if (calm) { const i = STILLS.findIndex((at) => Math.abs(at - s) < 0.01); if (i !== this.still) { this.still = i; this.picture(i); } this.cue = this.list.length; return; }
    while (this.cue < this.list.length && this.list[this.cue][0] <= s) { const [at, action] = this.list[this.cue++]; if (s - at < 0.8) action(); }
  }

  /** skipped: sofort Ruhe. Sonst klingt die Musik in die des Spiels hinein aus */
  stop(skipped = true) {
    if (this.done) return;
    this.done = true;
    const t = this.ctx.currentTime, soon = skipped ? 0.12 : 0.5, late = skipped ? 0.18 : 2.4;
    for (const g of [this.near, this.space]) g.gain.setTargetAtTime(0, t, soon);
    for (const g of [this.music, this.echo]) g.gain.setTargetAtTime(0, t, late);
    setTimeout(() => { for (const one of Object.values(this.running)) one.source.stop(); for (const g of [this.near, this.space, this.music, this.echo]) g.disconnect(); this.running = {}; this.list = []; this.kit.buffers = {}; forget(ONLY); }, skipped ? 1500 : 12000);
  }
}
