// Eine Tonspur zu einem Film: dauernde Klänge, die mitgeführt werden, einzelne Geräusche und Musik, die an einer Filmzeit hängen.
// Läuft der Film langsamer, läuft auch der Ton langsamer. Die drei Filme bauen darauf auf: reel.js der Anfang, dawn.js das Auftauchen, yard.js die Station.
import { forget, Kit, prepare } from './kit.js';

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (v, a, b) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, hertz = (note) => 440 * 2 ** ((note - 69) / 12);
/** Gerade Linie durch [Zeit, Wert] */
export const line = (...points) => (s) => { if (s <= points[0][0]) return points[0][1]; for (let i = 1; i < points.length; i++) if (s < points[i][0]) { const [a, v] = points[i - 1], [b, w] = points[i]; return v + (w - v) * (s - a) / (b - a); } return points.at(-1)[1]; };

export class Tape {
  /** names: alle Klänge in der Reihenfolge, in der man sie braucht. only: was danach niemand mehr braucht */
  constructor(sound, names, only) {
    const c = this.ctx = sound.ctx, bus = (to) => { const g = c.createGain(); g.connect(to); return g; };
    this.sound = sound; this.kit = new Kit(c); this.hall = sound.effectHall; this.only = only;
    this.near = bus(sound.effects); this.far = c.createBiquadFilter(); this.far.type = 'lowpass'; this.far.frequency.value = 17000; this.far.Q.value = 0.3; this.far.connect(this.near);
    this.space = bus(sound.effectHall);          // was in den Raum geht, wird mit abgestellt
    this.music = bus(sound.music); this.echo = bus(sound.musicHall);
    this.running = {}; this.list = []; this.cue = 0;
    prepare(names, true);
  }
  /** entries: [Filmzeit, was dann geschieht] */
  plan(...entries) { this.list = entries.flat().sort((a, b) => a[0] - b[0]); }

  /** Führt einen laufenden Klang. Er fängt an, sobald er gebraucht wird, und hört auf, wenn er lange still war */
  bed(key, name, level, cut, options = {}, speed) {
    let one = this.running[key];
    if (!one) { if (level < 0.002) return; one = this.running[key] = this.kit.bed(name, { to: this.near, cut, ...options }); if (!one) { delete this.running[key]; return; } }
    one.set(level, cut, options.soon, speed);
    one.idle = level < 0.002 ? (one.idle ?? 0) + 1 : 0;
    if (one.idle > 90) { one.source.stop(); one.side.disconnect(); delete this.running[key]; }
  }

  strings(notes, hold, level, { attack = 1.4, release = 2.2, cut = 2600, voice } = {}) { notes.forEach((n, i) => this.kit.play(voice ?? (n < 52 ? 'celli' : n < 65 ? 'violas' : 'violins'), { to: this.music, hall: this.echo, wet: 0.55, note: n, level: level * (n < 52 ? 1.15 : n < 65 ? 0.8 : 0.55), attack, hold, release, cut, offset: i * 0.9, pan: notes.length > 1 ? (i / (notes.length - 1) - 0.5) * 0.9 : 0 })); }
  note(name, n, level, more = {}) { this.kit.play(name, { to: this.music, hall: this.echo, wet: 0.7, note: n, level, ...more }); }

  /** Spielt ein Geräusch. outside: Es kommt von draußen und klingt so gedämpft wie alles dort */
  hit(name, options = {}) { this.kit.play(name, { to: options.outside ? this.far : this.near, hall: this.space, ...options }); }
  /** Wie offen das Ohr nach draußen ist, in Hertz */
  open(ear, soon = 0.12) { if (Math.abs(ear - (this.ear ?? 0)) > ear * 0.03) { this.ear = ear; this.far.frequency.setTargetAtTime(ear, this.ctx.currentTime, soon); } }

  /** Mit jedem Bild: Bei Sekunde s ist der Film. Was mehr als 0,8 Sekunden zu spät käme, fällt aus */
  follow(s) {
    if (this.done) return;
    if (Math.abs(s - (this.at ?? -1)) > 0.045) { this.at = s; this.beds(s); }
    while (this.cue < this.list.length && this.list[this.cue][0] <= s) { const [at, action] = this.list[this.cue++]; if (s - at < 0.8) action(); }
  }

  /** skipped: sofort Ruhe. Sonst klingt die Musik in die des Spiels hinein aus */
  stop(skipped = true) {
    if (this.done) return;
    this.done = true;
    const t = this.ctx.currentTime, soon = skipped ? 0.12 : 0.5, late = skipped ? 0.18 : 2.4;
    for (const g of [this.near, this.space]) g.gain.setTargetAtTime(0, t, soon);
    for (const g of [this.music, this.echo]) g.gain.setTargetAtTime(0, t, late);
    setTimeout(() => { for (const one of Object.values(this.running)) one.source.stop(); for (const g of [this.near, this.space, this.music, this.echo]) g.disconnect(); this.running = {}; this.list = []; this.kit.buffers = {}; forget(this.only); }, skipped ? 1500 : 12000);
  }
}
