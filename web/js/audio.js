// Musik, Meeresrauschen und Effekte. Alles wird im Browser erzeugt, es gibt keine Tondateien.
const SCALE = [0, 3, 5, 7, 10];                       // Moll-Pentatonik
const CHORDS = [[38, 45, 53, 57, 64], [34, 46, 53, 58, 62], [41, 48, 53, 57, 67], [36, 43, 52, 60, 62],
  [38, 45, 50, 57, 65], [31, 43, 50, 58, 62], [34, 41, 53, 57, 60], [33, 45, 52, 59, 60]];
const PITCH = { nodule: 0, ore: 1, crystal: 4, data: 5, relic: 6, pearl: 7, coin: 8, alloy: 2, glass: 6, circuit: 5, engine: 3, module: 9 };
const hertz = (note) => 440 * 2 ** ((note - 69) / 12);
const note = (step) => 62 + SCALE[((step % 5) + 5) % 5] + 12 * Math.floor(step / 5);

export class Sound {
  constructor(music, effects) {
    this.volume = { music, effects };
    this.last = {};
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
    this.chord = 0;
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

  burst(frequency, to, length, level) {
    const c = this.ctx, t = c.currentTime, n = this.loop('bandpass', frequency, 0, this.effects);
    n.filter.frequency.exponentialRampToValueAtTime(to, t + length);
    n.gain.gain.linearRampToValueAtTime(level, t + length * 0.2);
    n.gain.gain.linearRampToValueAtTime(0, t + length);
    n.source.stop(t + length + 0.05);
  }

  // ---------------------------------------------------------------- Musik
  compose() {
    const c = this.ctx, t = c.currentTime;
    if (c.state !== 'running' || !this.volume.music) return;
    if (t >= this.nextChord - 0.5) {
      const notes = CHORDS[this.chord++ % CHORDS.length], wait = 11 + Math.random() * 3;
      notes.forEach((n, i) => {
        for (const detune of [-5, 6]) this.pad(hertz(n) * 2 ** (detune / 1200), wait + 5, (i ? 0.020 : 0.045) / (1 + i * 0.12), i * 0.5, detune / 9);
      });
      this.notes = notes;
      this.nextChord = t + wait;
    }
    if (t >= this.nextBell) {
      const n = this.notes[1 + Math.floor(Math.random() * 4)] + 12 * (1 + Math.floor(Math.random() * 2)), pan = Math.random() * 1.4 - 0.7;
      for (let i = 0; i < 3; i++) {   // Echo
        this.tone(this.music, this.musicHall, { at: i * 0.46, f: hertz(n), length: 2.4, level: 0.045 * 0.45 ** i, wet: 0.9, pan: i % 2 ? -pan : pan });
        this.tone(this.music, this.musicHall, { at: i * 0.46, f: hertz(n) * 2.76, length: 0.7, level: 0.010 * 0.4 ** i, wet: 0.6, pan });
      }
      this.nextBell = t + (Math.random() < 0.3 ? 0.46 : 1.4 + Math.random() * 4.2);
    }
    if (t >= this.nextCall) { this.whale(); this.nextCall = t + 45 + Math.random() * 60; }
  }

  pad(f, length, level, delay, pan) {
    const c = this.ctx, t = c.currentTime + delay, osc = c.createOscillator(), filter = c.createBiquadFilter(), gain = c.createGain(), side = c.createStereoPanner();
    osc.type = 'sawtooth';
    osc.frequency.value = f;
    filter.frequency.setValueAtTime(180, t);
    filter.frequency.linearRampToValueAtTime(520 + Math.random() * 380, t + length * 0.45);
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

  // -------------------------------------------------------------- Effekte
  /** Verhindert, dass viele Drohnen gleichzeitig alles übertönen. */
  ready(name, pause) {
    if (!this.ctx || this.ctx.state !== 'running' || !this.volume.effects) return false;
    const now = this.ctx.currentTime;
    if (now - (this.last[name] ?? -9) < pause) return false;
    this.last[name] = now;
    return true;
  }

  gain(item) {
    if (!this.ready('gain', 0.07)) return;
    const n = note((PITCH[item] ?? 0) + Math.floor(Math.random() * 3)), pan = Math.random() * 0.8 - 0.4;
    this.play({ f: hertz(n), length: 0.32, level: 0.10, type: 'triangle', pan });
    this.play({ f: hertz(n) * 2.01, length: 0.16, level: 0.04, pan });
    this.play({ f: 260, to: 720, length: 0.09, level: 0.07, wet: 0.2, pan });   // Blase
  }

  build() {
    if (!this.ready('build', 0.09)) return;
    this.play({ f: 150, to: 62, length: 0.18, level: 0.20, wet: 0.25 });
    this.play({ f: 1900, to: 1500, length: 0.06, level: 0.022, type: 'square', cut: 3200 });
    this.burst(900, 260, 0.16, 0.5);
  }

  ping() {
    if (!this.ready('ping', 0.5)) return;
    for (let i = 0; i < 3; i++) this.play({ at: i * 0.42, f: 1240, to: 1205, length: 1.5, level: 0.11 * 0.4 ** i, wet: 1.4 });
  }

  click() { if (this.ready('click', 0.03)) { this.play({ f: 620, to: 940, length: 0.06, level: 0.07, wet: 0.12 }); } }
  open() { if (this.ready('open', 0.1)) { this.burst(300, 1500, 0.25, 0.35); this.play({ f: 392, length: 0.25, level: 0.04 }); } }
  launch() { if (this.ready('launch', 0.1)) [0, 2, 4].forEach((k, i) => this.play({ at: i * 0.07, f: hertz(note(k)), length: 0.25, level: 0.08, type: 'triangle' })); }
  halt() { if (this.ready('halt', 0.1)) [4, 1].forEach((k, i) => this.play({ at: i * 0.09, f: hertz(note(k)), length: 0.22, level: 0.07, type: 'triangle' })); }
  error() { if (this.ready('error', 0.3)) for (const f of [116, 123]) this.play({ f, to: f * 0.8, length: 0.45, level: 0.11, type: 'sawtooth', cut: 700 }); }

  upgrade() {
    if (!this.ready('upgrade', 0.2)) return;
    [0, 2, 4, 5, 7].forEach((k, i) => this.play({ at: i * 0.075, f: hertz(note(k)), length: 0.7, level: 0.09, type: 'triangle', wet: 0.8 }));
    this.burst(200, 2400, 0.6, 0.4);
  }

  mission() {
    if (!this.ready('mission', 0.5)) return;
    [[0, 0], [2, 0.13], [4, 0.26], [5, 0.39], [7, 0.62], [9, 0.62], [10, 0.62]].forEach(([k, at]) => {
      this.play({ at, f: hertz(note(k)), length: at > 0.5 ? 1.9 : 0.5, level: 0.09, type: 'triangle', wet: 0.9 });
      this.play({ at, f: hertz(note(k)) * 2, length: 0.4, level: 0.025, wet: 0.9 });
    });
    this.play({ at: 0.62, f: 73.4, length: 1.8, level: 0.20, wet: 0.5 });
  }

  rise() {
    if (!this.ready('rise', 1)) return;
    this.burst(120, 3800, 5, 1.1);
    for (let i = 0; i < 14; i++) this.play({ at: i * 0.33, f: hertz(note(i)), length: 1.6, level: 0.05, type: 'triangle', wet: 1 });
  }
}
