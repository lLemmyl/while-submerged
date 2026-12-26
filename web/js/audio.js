// Musik, Meeresrauschen und Effekte. Alles wird im Browser erzeugt, es gibt keine Tondateien.
const SCALE = [0, 3, 5, 7, 10];                       // Moll-Pentatonik
/** Stimmungen vom Anfang bis zum Ende des Spiels. Jede hat mehrere Folgen aus vier Akkorden, die sich zufällig abwechseln.
    Alle Töne liegen in d-Moll, damit die Geräusche immer dazu passen. wait: Sekunden je Akkord, bell: Pause zwischen den Glocken,
    high: wie viele Oktaven die Glocken nutzen, bright: wie hell die Flächen klingen, pulse: Abstand der leisen Schritte darunter (0 = keine) */
export const MOODS = [
  { wait: 11, bell: 1.4, high: 2, bright: 1, pulse: 0, phrases: [   // ankommen
    [[38, 45, 53, 57, 64], [34, 46, 53, 58, 62], [41, 48, 53, 57, 67], [36, 43, 52, 60, 62]],
    [[38, 45, 50, 57, 65], [31, 43, 50, 58, 62], [34, 41, 53, 57, 60], [33, 45, 52, 57, 60]],
    [[41, 48, 57, 60, 64], [36, 48, 55, 60, 64], [31, 43, 53, 58, 62], [38, 45, 52, 57, 65]]] },
  { wait: 9, bell: 1, high: 2, bright: 1.35, pulse: 0, phrases: [   // das Riff, heller
    [[41, 48, 57, 64, 67], [40, 48, 55, 60, 67], [34, 46, 53, 57, 62], [36, 48, 53, 58, 67]],
    [[43, 50, 58, 62, 65], [36, 48, 55, 64, 70], [41, 48, 57, 60, 69], [38, 45, 57, 60, 65]],
    [[34, 46, 53, 62, 69], [41, 53, 57, 60, 67], [43, 50, 55, 58, 65], [36, 43, 55, 60, 64]]] },
  { wait: 10, bell: 2.2, high: 2, bright: 0.9, pulse: 0.62, phrases: [   // die Werkstatt, mit ruhigen Schritten
    [[38, 45, 50, 57, 60], [41, 48, 53, 57, 60], [43, 50, 55, 58, 62], [36, 48, 52, 55, 62]],
    [[34, 46, 50, 53, 57], [36, 43, 52, 55, 60], [38, 45, 53, 57, 60], [33, 45, 52, 55, 60]],
    [[31, 43, 50, 53, 58], [34, 46, 53, 57, 62], [41, 48, 52, 57, 60], [38, 45, 50, 53, 64]]] },
  { wait: 14, bell: 3.4, high: 1, bright: 0.65, pulse: 0, phrases: [   // tief unten, dunkel und weit
    [[26, 38, 45, 53, 62], [31, 38, 46, 50, 58], [29, 41, 45, 52, 60], [33, 40, 45, 50, 57]],
    [[34, 41, 46, 50, 57], [31, 43, 46, 53, 57], [26, 38, 45, 50, 57], [28, 40, 43, 50, 55]]] },
  { wait: 10, bell: 1.1, high: 2, bright: 1.2, pulse: 0.78, phrases: [   // dem Licht entgegen
    [[41, 48, 57, 60, 67], [43, 50, 58, 62, 69], [34, 46, 53, 62, 65], [36, 48, 55, 64, 67]],
    [[38, 45, 57, 64, 65], [34, 46, 57, 62, 65], [41, 53, 60, 64, 69], [36, 48, 58, 62, 67]],
    [[34, 41, 53, 57, 62], [36, 43, 55, 60, 64], [38, 50, 57, 60, 65], [41, 48, 57, 65, 72]]] },
];
const CALM = 11;   // nach so vielen Akkorden schweigt die Musik kurz, dann hört man nur das Meer
const PITCH = { nodule: 0, ore: 1, crystal: 4, data: 5, relic: 6, pearl: 7, coin: 8, alloy: 2, glass: 6, circuit: 5, engine: 3, module: 9 };
const hertz = (note) => 440 * 2 ** ((note - 69) / 12);
const note = (step) => 62 + SCALE[((step % 5) + 5) % 5] + 12 * Math.floor(step / 5);

export class Sound {
  constructor(music, effects) {
    this.volume = { music, effects };
    this.last = {};
    this.crowds = {};
    this.mood = 0;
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
    this.effectHall = space(this.effects);
    const noise = this.noise = c.createBuffer(1, c.sampleRate * 6, c.sampleRate), n = noise.getChannelData(0);
    let brown = 0;
    for (let i = 0; i < n.length; i++) { brown = (brown + 0.02 * (Math.random() * 2 - 1)) / 1.02; n[i] = brown * 3.5; }
    for (let i = 0; i < 4000; i++) n[i] = n[i] * (i / 4000) + n[n.length - 4000 + i] * (1 - i / 4000);   // nahtlose Schleife
    this.sea();
    this.motor();
    this.setVolume('music', this.volume.music);
    this.setVolume('effects', this.volume.effects);
    this.queue = [];
    this.played = this.steps = 0;
    this.nextPulse = c.currentTime;
    this.nextChord = this.nextBell = c.currentTime + 0.3;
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
    const c = this.ctx, deep = this.loop('lowpass', 210, 0.5, this.music), hiss = this.loop('bandpass', 620, 0.10, this.music);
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
  /** part: wie weit man im Spiel ist, 0 bis 1. Gewechselt wird erst mit dem nächsten Akkord, die Flächen gehen ineinander über. */
  setMood(part) {
    const mood = Math.min(MOODS.length - 1, Math.floor(part * MOODS.length));
    if (mood === this.mood) return;
    this.mood = mood;
    this.queue = [];
  }

  /** Der nächste Akkord, oder null für eine Atempause. Dieselbe Folge kommt nie zweimal hintereinander. */
  nextNotes() {
    if (++this.played % (CALM + 1) === 0) return null;
    if (!this.queue.length) {
      const others = MOODS[this.mood].phrases.filter((phrase) => phrase !== this.phrase);
      this.phrase = others[Math.floor(Math.random() * others.length)];
      this.queue = [...this.phrase];
    }
    return this.queue.shift();
  }

  compose() {
    const c = this.ctx, t = c.currentTime;
    if (c.state !== 'running' || !this.volume.music) return;
    const mood = MOODS[this.mood];
    if (t >= this.nextChord - 0.5) {
      const notes = this.nextNotes(), wait = mood.wait + Math.random() * 3;
      notes?.forEach((n, i) => {
        for (const detune of [-5, 6]) this.pad(hertz(n) * 2 ** (detune / 1200), wait + 5, (i ? 0.020 : 0.045) / (1 + i * 0.12), i * 0.5, detune / 9, mood.bright);
      });
      if (notes) this.notes = notes;
      this.resting = !notes;
      this.nextChord = t + wait;
    }
    if (mood.pulse && !this.resting) {
      // Leise Schritte durch den Akkord. Immer ein Stück voraus geplant, damit sie gleichmäßig bleiben
      if (this.nextPulse < t) { this.nextPulse = t + 0.1; this.steps = 0; }
      while (this.nextPulse < t + 1.5) {
        const step = this.steps++, n = this.notes[1 + [0, 2, 1, 3][step % 4]];
        if (step % 8 !== 7) this.tone(this.music, this.musicHall, { at: this.nextPulse - t, f: hertz(n), type: 'triangle', attack: 0.02, length: 0.5, level: step % 4 ? 0.011 : 0.017, wet: 0.7, cut: 900, pan: step % 2 ? 0.3 : -0.3 });
        this.nextPulse += mood.pulse;
      }
    }
    if (t >= this.nextBell) {
      const n = this.notes[1 + Math.floor(Math.random() * 4)] + 12 * (1 + Math.floor(Math.random() * mood.high)), pan = Math.random() * 1.4 - 0.7;
      for (let i = 0; i < 3; i++) {   // Echo
        this.tone(this.music, this.musicHall, { at: i * 0.46, f: hertz(n), length: 2.4, level: 0.045 * 0.45 ** i, wet: 0.9, pan: i % 2 ? -pan : pan });
        this.tone(this.music, this.musicHall, { at: i * 0.46, f: hertz(n) * 2.76, length: 0.7, level: 0.010 * 0.4 ** i, wet: 0.6, pan });
      }
      this.nextBell = t + (Math.random() < 0.3 ? 0.46 : mood.bell * (1 + Math.random() * 3));
    }
    if (t >= this.nextCall) { this.whale(); this.nextCall = t + 45 + Math.random() * 60; }
  }

  pad(f, length, level, delay, pan, bright = 1) {
    const c = this.ctx, t = c.currentTime + delay, osc = c.createOscillator(), filter = c.createBiquadFilter(), gain = c.createGain(), side = c.createStereoPanner();
    osc.type = 'sawtooth';
    osc.frequency.value = f;
    filter.frequency.setValueAtTime(180, t);
    filter.frequency.linearRampToValueAtTime((520 + Math.random() * 380) * bright, t + length * 0.45);
    filter.frequency.linearRampToValueAtTime(170, t + length);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(level, t + length * 0.35);
    gain.gain.linearRampToValueAtTime(0, t + length);
    side.pan.value = pan;
    const send = c.createGain();
    send.gain.value = 0.7;
    osc.connect(filter).connect(gain).connect(side).connect(this.music);
    side.connect(send).connect(this.musicHall);
    osc.start(t);
    osc.stop(t + length + 0.1);
  }

  whale() {
    const f = 110 + Math.random() * 60, pan = Math.random() * 1.6 - 0.8;
    for (const [at, from, to, length] of [[0, f, f * 1.7, 2.2], [1.9, f * 1.7, f * 0.9, 2.6], [5, f * 1.2, f * 2.1, 1.8]]) {
      for (const [k, level] of [[1, 0.05], [2, 0.018], [3.01, 0.007]]) {
        this.tone(this.music, this.musicHall, { at, f: from * k, to: to * k, attack: 0.7, length, level, wet: 1.6, pan });
      }
    }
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
      for (const [f, at, level] of [[73.4, 1, 0.075], [110, 4, 0.055], [164.8, 8, 0.036], [220, 13, 0.022], [277.2, 18, 0.013]]) this.tone(this.music, this.musicHall, { at, f, to: f * 1.002, attack: 9, length: 47 - at, level, wet: 1.2, pan: f > 200 ? 0.3 : f > 150 ? -0.3 : 0 });
      const scale = [0, 2, 4, 7, 9, 11, 14, 16, 19];
      for (let i = 0; i < 11; i++) this.tone(this.music, this.musicHall, { at: 5 + i * 3.6 + Math.random() * 1.8, f: 587.33 * 2 ** (scale[Math.floor(Math.random() * 7)] / 12), attack: 0.03, length: 4.5, level: 0.016, wet: 2, pan: Math.random() * 1.6 - 0.8 });
      for (const [at, pan, base] of [[16, -0.7, 0], [22.5, 0.7, 2], [29, -0.2, 1], [35.5, 0.6, 0]]) {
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

  gain(item) {
    const crowd = this.crowd('gain', 0.07);
    if (!crowd) return;
    const n = note((PITCH[item] ?? 0) + Math.floor(Math.random() * 3)), pan = Math.random() * 0.8 - 0.4;
    this.play({ f: hertz(n), length: 0.32, level: 0.10 * crowd.level, type: 'triangle', pan });
    if (crowd.many) this.play({ at: 0.05, f: hertz(n + 12), length: 0.4, level: 0.04 * crowd.level, type: 'triangle', wet: 0.7, pan: -pan });
    else this.play({ f: hertz(n) * 2.01, length: 0.16, level: 0.04 * crowd.level, pan });
    this.play({ f: 260, to: 720, length: 0.09, level: 0.07 * crowd.level, wet: 0.2, pan });   // Blase
  }

  /** Die Belohnung kommt am Zählwerk an: Die Trommel tickt höher und höher, zuletzt schlägt eine kleine Glocke an. part: 0 bis 1 */
  arrive(part, last) {
    if (this.ready('arrive', 0.02)) {
      this.play({ f: 1150 + part * 620, to: 760 + part * 420, length: 0.035, level: 0.05, type: 'square', cut: 3400, wet: 0.12, pan: -0.45 });
      this.play({ f: hertz(note(4 + Math.round(part * 7))), length: 0.24, level: 0.05, type: 'triangle', wet: 0.4, pan: -0.45 });
    }
    if (last) for (const [f, length, level] of [[1567.98, 1.5, 0.075], [3150, 0.9, 0.026], [4730, 0.5, 0.012], [783.99, 0.8, 0.03]]) this.play({ at: 0.06, f, length, level, wet: 0.9, pan: -0.45 });
  }

  build() {
    const crowd = this.crowd('build', 0.09);
    if (!crowd) return;
    this.play({ f: 150, to: 62, length: 0.18, level: 0.20 * crowd.level, wet: 0.25 });
    if (!crowd.many) this.play({ f: 1900, to: 1500, length: 0.06, level: 0.022 * crowd.level, type: 'square', cut: 3200 });
    this.burst(900, 260, 0.16, 0.5 * crowd.level);
  }

  ping() {
    if (!this.ready('ping', 0.5)) return;
    for (let i = 0; i < 3; i++) this.play({ at: i * 0.42, f: 1240, to: 1205, length: 1.5, level: 0.11 * 0.4 ** i, wet: 1.4 });
  }

  click() { if (this.ready('click', 0.03)) { this.play({ f: 620, to: 940, length: 0.06, level: 0.07, wet: 0.12 }); } }
  /** Papier: Die Ecke hebt sich, das Blatt streicht durchs Wasser und legt sich auf den Stapel, im selben Takt wie in leaf.js. Ohne Bewegung raschelt es nur kurz. */
  page(calm = false) {
    if (!this.ready('page', 0.12)) return;
    this.burst(2600, 5200, 0.18, 0.09);
    if (calm) return this.burst(1500, 700, 0.3, 0.07);
    this.burst(900, 1700, 0.34, 0.05, 0.12);
    this.burst(2100, 620, 0.2, 0.085, 0.46);
  }
  /** Das Handbuch klappt zu: Leder auf Papier */
  shut(calm = false) { if (this.ready('shut', 0.2)) { const at = calm ? 0 : 0.27; if (at) this.burst(700, 420, 0.26, 0.07); this.burst(420, 130, 0.16, 0.42, at); this.play({ at, f: 105, to: 58, length: 0.15, level: 0.12, wet: 0.2 }); } }
  open() { if (this.ready('open', 0.1)) { this.burst(300, 1500, 0.25, 0.35); this.play({ f: 392, length: 0.25, level: 0.04 }); } }
  /** Etwas treibt vorbei: zwei weiche Rufe aus der Ferne */
  visit() { if (this.ready('visit', 2)) [[0, 7], [0.5, 9]].forEach(([at, k]) => this.play({ at, f: hertz(note(k)), to: hertz(note(k)) * 1.02, attack: 0.08, length: 0.9, level: 0.07, wet: 1.2 })); }
  launch() { if (this.ready('launch', 0.1)) [0, 2, 4].forEach((k, i) => this.play({ at: i * 0.07, f: hertz(note(k)), length: 0.25, level: 0.08, type: 'triangle' })); }
  halt() { if (this.ready('halt', 0.1)) [4, 1].forEach((k, i) => this.play({ at: i * 0.09, f: hertz(note(k)), length: 0.22, level: 0.07, type: 'triangle' })); }
  error() { if (this.ready('error', 0.3)) for (const f of [116, 123]) this.play({ f, to: f * 0.8, length: 0.45, level: 0.11, type: 'sawtooth', cut: 700 }); }

  /** Ein Teil wird eingebaut: Ratsche, dann sitzt es */
  bolt() {
    if (!this.ready('bolt', 0.2)) return;
    for (let i = 0; i < 4; i++) this.play({ at: i * 0.045, f: 1500 + i * 130, to: 900, length: 0.03, level: 0.035, type: 'square', cut: 3600, wet: 0.15 });
    for (const [f, length, level] of [[92, 0.34, 0.26], [331, 0.5, 0.045], [787, 0.75, 0.03], [1342, 0.6, 0.016]]) this.play({ at: 0.21, f, to: f * (f < 100 ? 0.55 : 0.995), length, level, wet: 0.5 });
  }

  upgrade() {
    if (!this.ready('upgrade', 0.2)) return;
    [0, 2, 4, 5, 7].forEach((k, i) => this.play({ at: i * 0.075, f: hertz(note(k)), length: 0.7, level: 0.09, type: 'triangle', wet: 0.8 }));
    this.burst(200, 2400, 0.6, 0.4);
  }

  /** Eine Melodie aus [Tonstufe, Beginn, Länge] */
  melody(notes, { type = 'triangle', level = 0.09, wet = 0.9 } = {}) {
    for (const [k, at, length = 0.5] of notes) {
      this.play({ at, f: hertz(note(k)), length, level, type, wet });
      this.play({ at, f: hertz(note(k)) * 2, length: Math.min(0.4, length), level: level * 0.28, wet });
    }
  }

  /** Etwas ganz Neues gekauft: erst ein tiefer Schlag, dann läuft es an. */
  unlocked() {
    if (!this.ready('upgrade', 0.2)) return;
    this.play({ f: 98, to: 55, length: 0.9, level: 0.24, wet: 0.5 });
    this.burst(140, 2600, 1.1, 0.45);
    this.melody([[0, 0.12], [2, 0.24], [5, 0.36], [4, 0.54], [7, 0.66, 0.6], [5, 0.98, 1.8], [7, 0.98, 1.8], [9, 0.98, 1.8]], { level: 0.075 });
    this.play({ at: 0.98, f: hertz(38), length: 1.7, level: 0.18, wet: 0.5 });
  }

  /** kind: 'section' am Ende eines Abschnitts, 'smart' nach einer Köpfchen-Aufgabe, sonst die kurze Melodie */
  mission(kind = '') {
    if (!this.ready('mission', 0.5)) return;
    if (kind === 'section') {
      this.melody([[0, 0], [2, 0.18], [4, 0.36, 0.7], [2, 0.72], [4, 0.9], [5, 1.08, 0.8], [4, 1.5], [5, 1.68], [7, 1.86, 0.9], [9, 2.3, 0.6], [5, 2.66, 2.6], [7, 2.66, 2.6], [10, 2.66, 2.6]]);
      for (const [n, at, length] of [[38, 0, 0.9], [34, 0.72, 0.9], [41, 1.5, 0.9], [38, 2.66, 2.4]]) this.play({ at, f: hertz(n), length, level: 0.18, wet: 0.5 });
      return;
    }
    if (kind === 'smart') {   // kurz grübeln, dann der Einfall
      this.melody([[1, 0, 0.3], [0, 0.16, 0.3], [1, 0.32, 0.3], [0, 0.48, 0.4]], { level: 0.06, wet: 0.5 });
      this.melody([[4, 0.86, 0.3], [7, 0.96, 0.3], [9, 1.06, 0.3], [12, 1.16, 1.6], [10, 1.16, 1.6]]);
      this.play({ at: 1.16, f: hertz(41), length: 1.6, level: 0.18, wet: 0.5 });
      return;
    }
    [[0, 0], [2, 0.13], [4, 0.26], [5, 0.39], [7, 0.62], [9, 0.62], [10, 0.62]].forEach(([k, at]) => {
      this.play({ at, f: hertz(note(k)), length: at > 0.5 ? 1.9 : 0.5, level: 0.09, type: 'triangle', wet: 0.9 });
      this.play({ at, f: hertz(note(k)) * 2, length: 0.4, level: 0.025, wet: 0.9 });
    });
    this.play({ at: 0.62, f: 73.4, length: 1.8, level: 0.20, wet: 0.5 });
  }

  rise() {
    if (!this.ready('rise', 1)) return;
    this.burst(70, 240, 3.4, 0.9);     // die Tanks werden ausgeblasen, der Rumpf ächzt
    this.burst(520, 2600, 9.6, 0.55);
    for (const [at, f] of [[0.7, 58], [1.6, 49], [2.3, 65]]) this.play({ at, f, length: 1.3, level: 0.16, type: 'sawtooth', wet: 0.8 });
    for (let i = 0; i < 20; i++) this.play({ at: 2.7 + i * 0.35, f: hertz(note(i)), length: 1.7, level: 0.028 + i * 0.0016, type: 'triangle', wet: 1 });
  }

  /**
   * Ton zum Film am Anfang, siehe opening() in main.js. Alles läuft über einen eigenen Regler, damit beim Überspringen sofort Ruhe ist.
   * cue: storm, thunder, wave, under, ground, years, boat, crash, dark, wake, home, stop
   */
  film(cue, level = 1) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    if (cue === 'stop') {
      if (!this.reel) return;
      const { reel } = this;
      this.reel = null;
      reel.gain.gain.setTargetAtTime(0, t, 0.25);
      setTimeout(() => { for (const { source } of reel.loops) source.stop(); reel.gain.disconnect(); }, 1500);
      return;
    }
    if (!this.reel) { this.reel = { gain: c.createGain(), loops: [], named: {} }; this.reel.gain.connect(this.effects); }
    const { gain, loops, named } = this.reel;
    /** Rauschen, das zu einer Lautstärke und Klangfarbe hin wandert. name: läuft weiter, bis es wieder angesprochen wird */
    const wash = (name, type, frequency, volume, slow = 0.6) => {
      const n = named[name] ??= this.loop(type, frequency, 0, gain);
      if (!loops.includes(n)) loops.push(n);
      n.filter.frequency.setTargetAtTime(frequency, t, slow); n.gain.gain.setTargetAtTime(volume * level, t, slow);
    };
    const gust = (type, from, to, length, volume, at = 0, rise = 0.2) => {
      const n = this.loop(type, from, 0, gain), begin = t + at;
      loops.push(n);
      n.filter.frequency.setValueAtTime(from, begin); n.filter.frequency.exponentialRampToValueAtTime(to, begin + length);
      n.gain.gain.setValueAtTime(0, begin); n.gain.gain.linearRampToValueAtTime(volume * level, begin + length * rise); n.gain.gain.linearRampToValueAtTime(0, begin + length);
    };
    const tone = (options) => this.tone(gain, this.effectHall, { ...options, level: options.level * level });
    if (cue === 'storm') {
      wash('wind', 'bandpass', 420, 0.75); wash('rain', 'highpass', 3400, 0.055); wash('deep', 'lowpass', 150, 0.85);
      for (const [at, f] of [[0.6, 640], [3.0, 520], [6.6, 760], [9.0, 560]]) gust('bandpass', f, f * 1.9, 3.2, 0.36, at, 0.5);
    }
    if (cue === 'thunder') { gust('lowpass', 420, 70, 3.4, 1.5, 0.35, 0.06); gust('lowpass', 160, 48, 4.6, 1.2, 0.7, 0.2); }
    if (cue === 'wave') { gust('lowpass', 300, 1700, 1.1, 0.9, 0, 0.8); gust('bandpass', 1900, 300, 2.6, 1.3, 0.8, 0.06); tone({ at: 0.85, f: 52, to: 38, length: 1.5, level: 0.34 }); for (const [at, f] of [[1.5, 74], [2.6, 61], [3.7, 55]]) tone({ at, f, to: f * 0.72, length: 1.5, attack: 0.25, level: 0.10, type: 'sawtooth', cut: 420, wet: 0.9 }); }
    if (cue === 'under') {   // unter Wasser ist der Sturm nur noch ein dumpfes Grollen, dafür ächzt das Blech
      wash('wind', 'lowpass', 120, 0.30, 0.25); wash('rain', 'highpass', 3400, 0, 0.1); wash('deep', 'lowpass', 95, 1.0, 0.3); wash('air', 'bandpass', 760, 0.20, 0.5);
      for (const [at, f] of [[0.4, 92], [2.1, 70], [3.6, 83], [4.9, 58]]) tone({ at, f, to: f * 0.66, length: 2.0, attack: 0.4, level: 0.10, type: 'sawtooth', cut: 360, wet: 1.2 });
    }
    if (cue === 'ground' || cue === 'crash') { const k = cue === 'ground' ? 1 : 0.6; tone({ f: 48, to: 30, length: 1.6, level: 0.42 * k }); gust('lowpass', 520, 90, 2.4, 1.2 * k, 0, 0.04); tone({ at: 0.35, f: 128, to: 82, length: 1.7, attack: 0.1, level: 0.09 * k, type: 'sawtooth', cut: 520, wet: 1.2 }); wash('air', 'bandpass', 700, 0.04, 0.9); }
    if (cue === 'years') { wash('wind', 'lowpass', 90, 0, 0.8); wash('air', 'bandpass', 500, 0, 0.6); wash('deep', 'lowpass', 180, 0.45, 1.2); for (let i = 0; i < 15; i++) tone({ at: 0.9 + i * 0.52, f: hertz(note([0, 4, 7, 9, 11, 14, 16][i % 7])) * (i > 7 ? 2 : 1), attack: 0.05, length: 2.4, level: 0.030, type: 'triangle', wet: 1.4 }); }
    if (cue === 'boat') {   // ruhiges Summen, der Sonar tastet sich heran. Der zweite und dritte Ton bekommen ein Echo: Da ist etwas
      wash('air', 'bandpass', 640, 0.07, 0.5); wash('hum', 'lowpass', 130, 0.55, 0.5);
      [0.5, 1.8, 3.1].forEach((at, i) => { tone({ at, f: 1180, length: 0.9, level: 0.040, wet: 1.5 }); if (i) tone({ at: at + 0.42, f: 1180, length: 0.7, level: 0.016, wet: 1.5 }); });
    }
    if (cue === 'fail') { wash('hum', 'lowpass', 40, 0, 0.25); wash('air', 'bandpass', 980, 0.18, 0.3); tone({ f: 128, to: 40, length: 1.5, level: 0.12, type: 'sawtooth', cut: 600, wet: 0.5 }); for (let i = 0; i < 3; i++) tone({ at: 0.35 + i * 0.62, f: 880, length: 0.16, level: 0.040, type: 'square', cut: 1900, wet: 0.7 }); }   // der Strom fällt aus, ein Warnton
    if (cue === 'dark') { tone({ f: 190, to: 34, length: 1.7, level: 0.14, type: 'sawtooth', cut: 640, wet: 0.5 }); wash('air', 'bandpass', 500, 0, 0.3); wash('deep', 'lowpass', 90, 0.22, 0.8); }
    if (cue === 'wake') [[0, 0], [0.42, 4], [0.60, 7], [0.78, 12]].forEach(([at, k]) => tone({ at, f: hertz(note(k)) * 2, length: 0.34, level: 0.060, type: 'triangle', wet: 0.9 }));
    if (cue === 'home') { wash('deep', 'lowpass', 160, 0.30, 1.5); [0, 4, 7, 11, 12].forEach((k, i) => tone({ at: i * 0.55, f: hertz(note(k)), attack: 0.2, length: 3.0, level: 0.042, type: 'triangle', wet: 1.2 })); }
  }

  /** Die Meridian bricht durch die Wellen und schlägt auf, siehe horizon.js */
  breach() {
    if (!this.ready('breach', 1)) return;
    this.burst(900, 3200, 1.6, 0.9);
    setTimeout(() => { this.burst(2400, 260, 2.6, 1.3); this.play({ f: 46, length: 1.2, level: 0.30, wet: 0.4 }); }, 2450);
    setTimeout(() => this.burst(3200, 1200, 4, 0.16), 3300);
    [0, 4, 7, 11, 12, 16].forEach((k, i) => this.play({ at: 2.7 + i * 0.16, f: hertz(note(k + 5)), length: 3.2, level: 0.05, type: 'triangle', wet: 1 }));
  }
}
