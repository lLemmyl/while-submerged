// Musik, Meeresrauschen und Effekte. Alles wird im Browser erzeugt, es gibt keine Tondateien.
import { HANDY } from './foley.js';
import { Kit, prepare, ready } from './kit.js';
import { Composer, MOODS } from './score.js';
import { PLANKTON_SECONDS, WAVES } from './plankton.js';

/** Welcher Klang zu welcher Ressource gehört. Nur Glas heißt anders, denn „glass“ ist schon ein Instrument */
const ITEMS = { nodule: 'nodule', ore: 'ore', crystal: 'crystal', data: 'data', relic: 'relic', pearl: 'pearl', coin: 'coin', alloy: 'alloy', glass: 'glassware', circuit: 'circuit', engine: 'engine', module: 'module' };
/** Was sich oft wiederholt, gibt es in mehreren Aufnahmen */
const TAKES = { nodule: 3, ore: 3, crystal: 3, data: 3, pearl: 2, coin: 2, button: 3, tick: 2, plate: 2, sheet: 2, rustle: 2 };
/** Wie laut jeder Klang ist, damit nichts heraussticht: Gemessen wie das Ohr hört, nicht nach dem Ausschlag */
const LOUD = { nodule: 0.235, ore: 0.235, crystal: 0.065, data: 0.034, relic: 0.16, pearl: 0.25, coin: 0.087, alloy: 0.097, glassware: 0.079, circuit: 0.114, engine: 0.137, module: 0.26,
  button: 0.30, latch: 0.145, breaker: 0.19, hum: 0.17, ratchet: 0.32, plate: 0.33, tick: 0.30, deskbell: 0.15, steam: 0.10, sheet: 0.225, rustle: 0.27, shut: 0.34, rubber: 0.18, gauge: 0.08, whistle: 0.04 };
/** Wie laut die kleinen Melodien im Vergleich dazu sind */
const TUNES = { upgrade: 0.45, unlocked: 0.60, medal: 0.68, right: 0.36, mission: 0.63, section: 0.83, smart: 0.39 };
const INSTRUMENTS = ['harp', 'glass', 'harplow', 'celli', 'violas', 'piano', 'pianohigh', 'wood', 'brass', 'violins', 'bell', 'choir'], PLAYERS = [...INSTRUMENTS, 'alloy', 'tick', 'steam'];
const hertz = (note) => 440 * 2 ** ((note - 69) / 12);

export class Sound {
  constructor(music, effects) {
    this.volume = { music, effects };
    this.last = {}; this.takes = {}; this.key = 0;
    this.crowds = {};
    this.mood = 0; this.composer = new Composer(); this.fresh = true;   // noch nichts gespielt
    const wake = () => { this.start(); if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume(); };
    for (const type of ['pointerdown', 'keydown']) addEventListener(type, wake, { capture: true });
    document.addEventListener('visibilitychange', () => { if (this.ctx) document.hidden ? this.ctx.suspend() : this.ctx.resume(); });
  }

  start() {
    if (this.ctx) return;
    // Wenige Prozessorkerne: größerer Puffer. Sonst reißt der Ton ab, sobald Bild oder Spiel kurz viel rechnen.
    // Klingt gleich, Geräusche kommen nur einen Hauch später.
    const c = this.ctx = new AudioContext({ latencyHint: (navigator.hardwareConcurrency || 2) <= 4 ? 'playback' : 'interactive' });
    const limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.ratio.value = 6;
    limiter.connect(c.destination);
    const bus = () => { const g = c.createGain(); g.connect(limiter); return g; };
    this.music = bus();
    this.effects = bus();
    // Großer, dumpfer Raum: ausklingendes Rauschen als Hallantwort
    const length = c.sampleRate * 4, hall = c.createBuffer(2, length, c.sampleRate);
    for (let k = 0; k < 2; k++) {
      const d = hall.getChannelData(k);
      let low = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length, soft = 0.12 + 0.6 * (1 - t) ** 3;
        low += ((Math.random() * 2 - 1) - low) * soft;
        d[i] = low * (1 - t) ** 2.6;
      }
    }
    const space = (target) => { const r = c.createConvolver(); r.buffer = hall; r.connect(target); return r; };
    this.musicHall = space(this.music);
    this.tune = c.createGain(); this.tune.connect(this.music);   // nur die Musik, ohne Meer und große Momente: So kann sie für sich leiser werden, siehe hush()
    this.tuneHall = c.createGain(); this.tuneHall.connect(this.musicHall);
    this.effectHall = space(this.effects);
    this.kit = new Kit(c);
    prepare([...HANDY, ...Object.entries(TAKES).flatMap(([name, n]) => Array.from({ length: n - 1 }, (_, i) => `${name}~${i + 2}`)), ...INSTRUMENTS, 'motor', 'whale'], false, true);
    const noise = this.noise = c.createBuffer(1, c.sampleRate * 6, c.sampleRate), n = noise.getChannelData(0);
    let brown = 0;
    for (let i = 0; i < n.length; i++) { brown = (brown + 0.02 * (Math.random() * 2 - 1)) / 1.02; n[i] = brown * 3.5; }
    for (let i = 0; i < 4000; i++) n[i] = n[i] * (i / 4000) + n[n.length - 4000 + i] * (1 - i / 4000);   // nahtlose Schleife
    this.sea();
    this.motor();
    this.setVolume('music', this.volume.music);
    this.setVolume('effects', this.volume.effects);
    this.nextBar = c.currentTime + 0.3;
    this.nextCall = c.currentTime + 14;
    setInterval(() => this.compose(), 400);
    this.compose();
  }

  /** Musik leiser, solange etwas vorgelesen wird. Die Einstellung bleibt, wie sie ist. */
  quiet(on) {
    if (this.ctx) this.music.gain.setTargetAtTime((this.volume.music / 100) ** 1.7 * (on ? 0.25 : 1), this.ctx.currentTime, 0.2);
  }

  setVolume(name, value) {
    this.volume[name] = value;
    if (this.ctx) this[name].gain.setTargetAtTime((value / 100) ** 1.7, this.ctx.currentTime, 0.05);
  }

  loop(filterType, frequency, level, target) {
    const c = this.ctx, source = c.createBufferSource(), filter = c.createBiquadFilter(), gain = c.createGain();
    source.buffer = this.noise;
    source.loop = true;
    filter.type = filterType;
    filter.frequency.value = frequency;
    gain.gain.value = level;
    source.connect(filter).connect(gain).connect(target);
    source.start(0, Math.random() * 4);
    return { source, filter, gain };
  }

  sea() {
    const c = this.ctx, ambient = this.ambient = c.createGain(); ambient.connect(this.music);
    const deep = this.loop('lowpass', 210, 0.5, ambient), hiss = this.loop('bandpass', 620, 0.10, ambient);
    for (const [target, rate, depth] of [[deep.filter.frequency, 0.05, 90], [deep.gain.gain, 0.083, 0.16], [hiss.gain.gain, 0.031, 0.06]]) {
      const lfo = c.createOscillator(), amount = c.createGain();
      lfo.frequency.value = rate;
      amount.gain.value = depth;
      lfo.connect(amount).connect(target);
      lfo.start();
    }
  }

  /** Antrieb der Drohnen, folgt der Bewegung. */
  motor() {
    const c = this.ctx, hum = c.createOscillator(), filter = c.createBiquadFilter(), gain = c.createGain();
    hum.type = 'sawtooth';
    hum.frequency.value = 62;
    filter.frequency.value = 190;
    gain.gain.value = 0;
    hum.connect(filter).connect(gain).connect(this.effects);
    hum.start();
    this.drive = { hum, gain, wash: this.loop('bandpass', 420, 0, this.effects) };
  }

  moving(count) {
    if (!this.ctx) return;
    const k = Math.min(1, count ** 0.5 / 2.4), t = this.ctx.currentTime, d = this.drive;
    d.real ??= this.kit.bed('motor', { to: this.effects, cut: 700 });   // die Aufnahme eines Antriebs, sobald sie da ist. Bis dahin summt es einfach
    if (d.real) { d.real.set(0.20 * k, 520 + 500 * k, 0.15, 1.05 + 0.35 * k); d.gain.gain.setTargetAtTime(0, t, 0.3); d.wash.gain.gain.setTargetAtTime(0.10 * k, t, 0.15); return; }
    d.gain.gain.setTargetAtTime(0.055 * k, t, 0.12);
    d.hum.frequency.setTargetAtTime(52 + 26 * k, t, 0.2);
    d.wash.gain.gain.setTargetAtTime(0.22 * k, t, 0.15);
  }

  /** Ein Ton mit weicher Hüllkurve. */
  tone(target, hall, { at = 0, f, to = f, type = 'sine', attack = 0.005, length = 0.3, level = 0.2, wet = 0.4, cut = 0, pan = 0 }) {
    const c = this.ctx, t = c.currentTime + at, osc = c.createOscillator(), gain = c.createGain(), side = c.createStereoPanner();
    osc.type = type;
    osc.frequency.setValueAtTime(f, t);
    if (to !== f) osc.frequency.exponentialRampToValueAtTime(to, t + length);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(level, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + attack + length);
    side.pan.value = pan;
    let last = osc;
    if (cut) { const filter = c.createBiquadFilter(); filter.frequency.value = cut; last = osc.connect(filter); }
    last.connect(gain).connect(side).connect(target);
    if (wet) { const send = c.createGain(); send.gain.value = wet; side.connect(send).connect(hall); }
    osc.start(t);
    osc.stop(t + attack + length + 0.05);
  }

  play(options) { this.tone(this.effects, this.effectHall, options); }

  burst(frequency, to, length, level, at = 0) {
    const c = this.ctx, t = c.currentTime + at, n = this.loop('bandpass', frequency, 0, this.effects);
    if (at) { n.filter.frequency.setValueAtTime(frequency, t); n.gain.gain.setValueAtTime(0, t); }
    n.filter.frequency.exponentialRampToValueAtTime(to, t + length);
    n.gain.gain.linearRampToValueAtTime(level, t + length * 0.2);
    n.gain.gain.linearRampToValueAtTime(0, t + length);
    n.source.stop(t + length + 0.05);
  }

  // ---------------------------------------------------------------- Musik
  /** part: wie weit man im Spiel ist, 0 bis 1. Das laufende Stück schließt mit einem Akkord, dann beginnt nach kurzer Ruhe das neue */
  setMood(part) { this.mood = Math.min(MOODS.length - 1, Math.floor(part * MOODS.length)); if (this.fresh) this.composer.begin(this.mood); else this.composer.want(this.mood); }

  /** Holt Takt für Takt vom Komponisten (score.js) und plant ihn ein Stück voraus */
  compose() {
    const c = this.ctx, t = c.currentTime;
    if (c.state !== 'running' || !this.volume.music || this.reel || !ready(PLAYERS)) return;   // die Instrumente werden noch gebaut: Solange hört man das Meer
    if (this.nextBar < t) this.nextBar = t + 0.15;
    while (this.nextBar < t + 1.6) {
      this.fresh = false;
      const { seconds, notes } = this.composer.bar(); this.key = this.composer.key;
      for (const { at, name, wet, note: n, ...more } of notes) this.kit.play(name, { to: this.tune, hall: this.tuneHall, wet, note: n, at: this.nextBar - t + at, ...more });
      this.nextBar += seconds;
    }
    if (t >= this.nextCall) { this.whale(); this.nextCall = t + 45 + Math.random() * 60; }
  }

  whale() {
    if (this.kit.play('whale', { to: this.music, hall: this.musicHall, wet: 1.5, level: 0.10, rate: 0.78 + Math.random() * 0.2, cut: 900, pan: Math.random() * 1.2 - 0.6 })) return;
    const f = 110 + Math.random() * 60, pan = Math.random() * 1.6 - 0.8;
    for (const [at, from, to, length] of [[0, f, f * 1.7, 2.2], [1.9, f * 1.7, f * 0.9, 2.6], [5, f * 1.2, f * 2.1, 1.8]]) {
      for (const [k, level] of [[1, 0.05], [2, 0.018], [3.01, 0.007]]) {
        this.tone(this.music, this.musicHall, { at, f: from * k, to: to * k, attack: 0.7, length, level, wet: 1.6, pan });
      }
    }
  }

  /** Solange ein großer Moment läuft, tritt die Musik zurück: beim Meeresleuchten ganz, sonst weit genug, um ihn zu hören (#325). name: welcher, null = keiner */
  hush(name) {
    if (!this.ctx || this.hushed === name) return;
    this.hushed = name;
    const level = { plankton: 0, whale: 0.35, eruption: 0.25, swarm: 0.5 }[name] ?? 1;
    for (const bus of [this.tune, this.tuneHall]) bus.gain.setTargetAtTime(level, this.ctx.currentTime, name ? 1.3 : 2.8);
  }

  /** Die großen Momente im Meer, siehe wonders.js. Alles leise, nichts davon ist wichtig. */
  wonder(name) {
    if (!this.ctx) return;
    if (name === 'whale') { this.whale(); return; }
    const roll = (type, from, to, length, level, at = 0, pan = 0) => {
      const side = this.ctx.createStereoPanner(); side.pan.value = pan; side.connect(this.music);
      const n = this.loop(type, from, 0, side), t = this.ctx.currentTime + at;
      n.filter.frequency.setValueAtTime(from, t);
      n.filter.frequency.exponentialRampToValueAtTime(to, t + length);
      n.gain.gain.setValueAtTime(0, t);
      n.gain.gain.linearRampToValueAtTime(level, t + length * 0.4);
      n.gain.gain.linearRampToValueAtTime(0, t + length);
      n.source.stop(t + length + 0.1);
    };
    if (name === 'swarm') roll('bandpass', 380, 1500, 18, 0.22, 3);
    else if (name === 'eruption') {   // weit weg und rechts hinten: tief und dumpf, erst das Grollen, dann einzelne ferne Schläge und das Zischen der Lava
      roll('lowpass', 48, 92, 14, 0.85, 0, 0.25); roll('lowpass', 95, 60, 20, 0.95, 5, 0.35); roll('bandpass', 420, 190, 17, 0.10, 5.5, 0.4); roll('bandpass', 1500, 700, 14, 0.018, 9, 0.4);
      for (let i = 0; i < 9; i++) this.tone(this.music, this.musicHall, { at: 5.2 + i * 1.75 + Math.random() * 0.9, f: 58 - Math.random() * 14, to: 27, attack: 0.05, length: 1.5 + Math.random(), level: (0.16 - i * 0.008) * (0.7 + Math.random() * 0.3), wet: 1.4, cut: 130, pan: 0.35 });
    }
    else {   // Meeresleuchten: ein ruhiger, tiefer Klang trägt alles, einzelne gläserne Töne, und jede Lichtwelle (WAVES in plankton.js) perlt von ihrer Seite herein
      for (const [f, at, level] of [[73.4, 1, 0.075], [110, 4, 0.055], [164.8, 8, 0.036], [220, 13, 0.022], [277.2, 18, 0.013]]) this.tone(this.music, this.musicHall, { at, f, to: f * 1.002, attack: 9, length: PLANKTON_SECONDS - 6 - at, level, wet: 1.2, pan: f > 200 ? 0.3 : f > 150 ? -0.3 : 0 });
      const scale = [0, 2, 4, 7, 9, 11, 14, 16, 19];
      for (let i = 0; i < 22; i++) this.tone(this.music, this.musicHall, { at: 5 + i * 3.6 + Math.random() * 1.8, f: 587.33 * 2 ** (scale[Math.floor(Math.random() * 7)] / 12), attack: 0.03, length: 4.5, level: 0.016, wet: 2, pan: Math.random() * 1.6 - 0.8 });
      for (const [n, [at, x]] of WAVES.entries()) {
        const pan = x / 19, base = [0, 2, 1, 0][n % 4];
        roll('bandpass', 300, 1400, 7, 0.05, at, pan * 0.6);
        for (let i = 0; i < 7; i++) this.tone(this.music, this.musicHall, { at: at + 0.9 + i * 0.34 + Math.random() * 0.1, f: 440 * 2 ** (scale[i + (base > 1 ? 2 : base)] / 12), attack: 0.06, length: 3.6, level: 0.017 * (1 - i * 0.07), wet: 2, pan: pan * (1 - i / 3.5) });
      }
    }
  }

  // -------------------------------------------------------------- Effekte
  /** Bei einer schnellen Farm: seltener, leiser und dafür voller statt vieler einzelner Geräusche.
      Gibt null zurück, solange gesammelt wird, sonst { level, many }: Lautstärke von 0.5 bis 1, und ob mehrere darin stecken. */
  crowd(name, pause) {
    if (!this.ctx) return null;
    const now = this.ctx.currentTime, c = this.crowds[name] ??= { rate: 0, at: now, held: 0 };
    c.rate = c.rate * Math.exp((c.at - now) / 1.5) + 1 / 1.5;   // ungefähr so viele je Sekunde
    c.at = now;
    const press = Math.min(4, Math.max(1, c.rate / 6));
    if (!this.ready(name, pause * press)) { c.held++; return null; }
    const many = press > 1 && c.held > 1;
    c.held = 0;
    return { level: press ** -0.5, many };
  }

  /** Verhindert, dass viele Drohnen gleichzeitig alles übertönen. */
  ready(name, pause) {
    if (!this.ctx || this.ctx.state !== 'running' || !this.volume.effects) return false;
    const now = this.ctx.currentTime;
    if (now - (this.last[name] ?? -9) < pause) return false;
    this.last[name] = now;
    return true;
  }

  /** Ein Klang aus foley.js. Er kommt nie zweimal genau gleich: Von manchen gibt es mehrere Aufnahmen, und jede läuft etwas schneller oder langsamer */
  fx(name, { level = 1, rate = 1, vary = 0.03, wet = 0.12, ...more } = {}) {
    const takes = TAKES[name] ?? 1; let take = 0;
    if (takes > 1) { take = Math.floor(Math.random() * takes); if (take === this.takes[name]) take = (take + 1) % takes; this.takes[name] = take; }
    return this.kit.play(take ? `${name}~${take + 1}` : name, { to: this.effects, hall: this.effectHall, level: level * (LOUD[name] ?? 0.2), wet, rate: rate * (1 + (Math.random() * 2 - 1) * vary), ...more });
  }
  /** Ein Instrument in der Tonart, die gerade spielt. k: Halbtöne über dem Grundton. Fehlt es noch, springt ein einfacher Ton ein */
  sing(tune, name, k, at, { level = 0.2, hold, wet = 0.5, ...more } = {}) {
    const n = 62 + this.key + k; level *= TUNES[tune];
    if (!this.kit.play(name, { to: this.effects, hall: this.effectHall, note: n, at, level, hold, wet, ...more })) this.play({ at, f: hertz(n), length: hold ?? 0.6, level: level * 0.35, type: 'triangle', wet });
  }

  /** Etwas eingesammelt. Jede Ressource klingt nach ihrem Stoff: Stein, Eisen, Kristall, springende Perle, Münzen … */
  gain(item) {
    const crowd = this.crowd('gain', 0.07);
    if (!crowd) return;
    const name = ITEMS[item] ?? 'nodule', pan = Math.random() * 0.8 - 0.4;
    this.fx(name, { level: crowd.level, pan, wet: 0.22 });
    if (crowd.many) this.fx(name, { at: 0.055, level: crowd.level * 0.45, rate: 1.12, pan: -pan, wet: 0.4 });
  }

  /** Die Belohnung kommt am Zählwerk an: Die Trommel tickt höher und höher, zuletzt schlägt eine kleine Glocke an. part: 0 bis 1 */
  arrive(part, last) {
    if (this.ready('arrive', 0.02)) this.fx('tick', { rate: 0.85 + part * 0.6, level: 0.75 + part * 0.25, pan: -0.45 });
    if (last) this.fx('deskbell', { at: 0.06, vary: 0.004, wet: 0.5, pan: -0.45 });
  }

  /** Eine Platte rastet ein, Sand stäubt auf */
  build() {
    const crowd = this.crowd('build', 0.09);
    if (crowd) this.fx('plate', { level: crowd.level, vary: 0.05, pan: Math.random() * 0.5 - 0.25, wet: 0.2 });
  }

  ping() {
    if (!this.ready('ping', 0.5)) return;
    for (let i = 0; i < 3; i++) this.play({ at: i * 0.42, f: 1240, to: 1205, length: 1.5, level: 0.11 * 0.4 ** i, wet: 1.4 });
  }

  click() { if (this.ready('click', 0.03)) this.fx('button', { wet: 0.04 }); }
  /** Papier: Die Ecke hebt sich, das Blatt streicht durchs Wasser und legt sich auf den Stapel, im selben Takt wie in leaf.js. Ohne Bewegung raschelt es nur kurz. */
  page(calm = false) { if (this.ready('page', 0.12)) this.fx(calm ? 'rustle' : 'sheet', { wet: 0.05, vary: 0.05 }); }
  /** Das Handbuch klappt zu: Leder auf Papier */
  shut(calm = false) { if (this.ready('shut', 0.2)) this.fx('shut', { offset: calm ? 0.24 : 0, wet: 0.08 }); }
  /** Ein Fenster geht auf: Riegel und Klappe, bei Papier (paper) raschelt es */
  open(paper = false) { if (this.ready('open', 0.1)) this.fx(paper ? 'rustle' : 'latch', { wet: 0.12, at: 0.05 }); }
  /** Etwas treibt vorbei: Rufe aus der Ferne */
  visit() { if (this.ready('visit', 2)) this.fx('whistle', { rate: 0.8, vary: 0.12, cut: 3000, wet: 1.3, pan: Math.random() * 1.4 - 0.7 }); }
  /** Start und Stopp: der Hauptschalter fällt ein, der Strom läuft an oder aus */
  launch() { if (this.ready('launch', 0.1)) { this.fx('breaker', { wet: 0.2 }); this.fx('hum', { at: 0.06, vary: 0, wet: 0.2 }); } }
  /** Der Strom fällt aus: ein Schütz fällt ab, das Brummen läuft herunter */
  dark() { if (this.ready('dark', 0.5)) { this.fx('breaker', { rate: 0.7, wet: 0.5 }); this.fx('hum', { at: 0.05, rate: 1.1, bend: 0.3, vary: 0, wet: 0.4 }); } }
  /** Ein Lampenkreis geht an */
  light(pitch = 1) { this.fx('breaker', { rate: 1.15 * pitch, level: 0.7, wet: 0.45 }); this.fx('hum', { at: 0.03, rate: pitch, level: 0.45, vary: 0, wet: 0.3 }); }
  halt() { if (this.ready('halt', 0.1)) { this.fx('breaker', { rate: 0.84, level: 0.85, wet: 0.2 }); this.fx('hum', { at: 0.05, rate: 1.25, bend: 0.42, level: 0.8, vary: 0, wet: 0.2 }); } }
  /** Das Programm hat einen Fehler: zwei weiche, dumpfe Klopfer nach unten. Kein Alarm, nur „schau mal“ */
  error() { if (this.ready('error', 0.3)) this.fx('rubber', { vary: 0.01, wet: 0.2 }); }
  /** Auf dem Feld ging etwas schief, etwa ein Bohrer zu heiß: zweimal der kleine Melder am Messgerät */
  warn() { if (this.ready('warn', 0.4)) this.fx('gauge', { vary: 0.01, wet: 0.25 }); }

  /** Ein Teil wird eingebaut: Ratsche, dann sitzt es */
  bolt() { if (this.ready('bolt', 0.2)) this.fx('ratchet', { wet: 0.25 }); }

  /** Eine Stufe besser: Dampf entweicht, zwei gezupfte Töne */
  upgrade() {
    if (!this.ready('upgrade', 0.2)) return;
    this.fx('steam', { at: 0.10, wet: 0.3 });
    this.sing('upgrade', 'harp', 0, 0.16, { level: 0.24 }); this.sing('upgrade', 'harp', 7, 0.26, { level: 0.26 }); this.sing('upgrade', 'glass', 12, 0.36, { level: 0.15, wet: 0.8 });
  }

  /** Etwas ganz Neues gekauft: Der Schalter fällt, die Maschine läuft an, und es wird hell */
  unlocked() {
    if (!this.ready('upgrade', 0.2)) return;
    this.fx('breaker', { at: 0.08, wet: 0.4 }); this.fx('engine', { at: 0.16, rate: 0.72, level: 0.9, vary: 0, wet: 0.4 }); this.fx('steam', { at: 0.75, wet: 0.5 });
    [0, 7, 5, 10, 12].forEach((k, i) => this.sing('unlocked', 'harp', k, 0.34 + i * 0.10, { level: 0.20 + i * 0.015 }));
    for (const [name, k, level] of [['celli', -24, 0.16], ['brass', -12, 0.10], ['brass', -5, 0.085], ['brass', 0, 0.075]]) this.sing('unlocked', name, k, 0.80, { level, attack: 0.22, hold: 1.0, release: 1.4 });
    this.sing('unlocked', 'glass', 19, 0.86, { level: 0.13, wet: 1 }); this.sing('unlocked', 'glass', 24, 0.98, { level: 0.09, wet: 1 });
  }

  /** Eine Auszeichnung: Die Medaille klimpert, dazu drei Töne vom Blech */
  medal() {
    if (!this.ready('medal', 0.4)) return;
    this.fx('coin', { rate: 0.8, level: 0.8, wet: 0.5 });
    for (const [k, at, hold] of [[0, 0.10, 0.10], [7, 0.24, 0.10], [12, 0.38, 0.75]]) this.sing('medal', 'brass', k, at, { level: 0.13, attack: 0.03, hold, release: 0.5 });
    this.sing('medal', 'brass', 0, 0.38, { level: 0.09, attack: 0.03, hold: 0.75, release: 0.6 }); this.sing('medal', 'harplow', -12, 0.38, { level: 0.24 });
  }

  /** Eine Frage richtig beantwortet */
  right() { if (this.ready('right', 0.2)) { this.sing('right', 'glass', 7, 0, { level: 0.16 }); this.sing('right', 'glass', 12, 0.11, { level: 0.18, wet: 0.8 }); } }

  /** Die kleine Melodie des Spiels: Grundton, Quinte, Quarte, Septime, Oktave. Sie steckt in jeder Musik und in jedem Film, siehe score.js.
      kind: 'section' am Ende eines Abschnitts, 'smart' nach einer Köpfchen-Aufgabe, sonst kurz */
  mission(kind = '') {
    if (!this.ready('mission', 0.5)) return;
    if (kind === 'section') {   // erst ruhig, dann mit allen
      [0, 7, 5, 10].forEach((k, i) => { this.sing('section', 'harp', k, i * 0.24, { level: 0.26 }); this.sing('section', 'glass', k + 12, i * 0.24, { level: 0.06, wet: 0.8 }); });
      [12, 7, 5, 7, 10, 12, 14, 19].forEach((k, i) => this.sing('section', 'harp', k, 1.02 + i * 0.12, { level: 0.17 + i * 0.008 }));
      for (const [name, k, at, hold, level] of [['celli', -24, 0, 0.9, 0.12], ['celli', -14, 1.0, 0.9, 0.14], ['violas', -7, 1.0, 0.9, 0.08], ['brass', 0, 1.50, 0.22, 0.09], ['brass', 7, 1.76, 0.18, 0.10], ['celli', -24, 2.02, 1.8, 0.20], ['violas', -5, 2.02, 1.8, 0.10], ['violins', 7, 2.02, 1.8, 0.075], ['brass', -12, 2.02, 1.5, 0.12], ['brass', 0, 2.02, 1.5, 0.10], ['brass', 12, 2.02, 1.5, 0.085]]) this.sing('section', name, k, at, { level, attack: hold < 0.5 ? 0.04 : 0.14, hold, release: 1.2 });
      this.sing('section', 'bell', -12, 2.02, { level: 0.20, wet: 0.7 }); this.sing('section', 'glass', 24, 2.14, { level: 0.10, wet: 1 }); this.sing('section', 'glass', 19, 2.30, { level: 0.08, wet: 1 });
      return;
    }
    if (kind === 'smart') {   // kurz grübeln, dann der Einfall
      [2, 0, 2, 0].forEach((k, i) => this.sing('smart', 'wood', k, i * 0.17, { level: 0.20, wet: 0.2 }));
      [7, 10, 12, 19].forEach((k, i) => this.sing('smart', 'glass', k, 0.86 + i * 0.085, { level: 0.13 + i * 0.012, wet: 0.7 }));
      this.sing('smart', 'harplow', -12, 1.14, { level: 0.26 }); this.sing('smart', 'harp', 7, 1.14, { level: 0.20 }); this.sing('smart', 'harp', 12, 1.17, { level: 0.18 });
      return;
    }
    [0, 7, 5, 10].forEach((k, i) => this.sing('mission', 'harp', k, i * 0.13, { level: 0.24 }));
    for (const [name, k, level] of [['harplow', -12, 0.28], ['harp', 7, 0.18], ['glass', 12, 0.15], ['glass', 19, 0.07]]) this.sing('mission', name, k, 0.60, { level, wet: 0.8 });
    this.sing('mission', 'celli', -24, 0.56, { level: 0.13, attack: 0.10, hold: 0.7, release: 1.2 });
  }

  /** Die Tonspur zu einem Film: 'reel' der Anfang, 'dawn' das Auftauchen, siehe tape.js. Solange sie läuft, schweigen Meer und Musik des Spiels */
  async film(name, ...rest) {
    if (!this.ctx) return null;
    const { default: Film } = await import(`./${name}.js`);
    this.ambient.gain.setTargetAtTime(0, this.ctx.currentTime, 0.4);
    return this.reel = new Film(this, ...rest);
  }
  /** Bald kommt dieser Film: Seine Klänge rechnet der Computer schon einmal nebenher aus */
  async warm(name) { if (!this.ctx || this.warmed === name) return; this.warmed = name; const [{ FILM }, { prepare }] = await Promise.all([import(`./${name}.js`), import('./kit.js')]); prepare(FILM); }

  /** Der Film ist zu Ende: Das Meer kommt zurück, und die Musik fängt nach dem letzten Akkord des Films neu an */
  filmed(skipped) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rest = this.reel?.rest ?? 0;   // so lange klingt der letzte Akkord noch allein
    this.reel?.stop(skipped); this.reel = null; this.warmed = null;
    this.ambient.gain.setTargetAtTime(1, t, skipped ? 0.6 : 2.5);
this.composer.begin(this.mood); this.nextBar = t + (skipped ? 0.8 : 3 + rest);
  }
}
