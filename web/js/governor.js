// Sucht die beste Grafikstufe, bei der das Spiel flüssig bleibt. Reine Rechnung, ohne Zugriff auf die Szene.

/** Von sparsam bis prächtig, jede Sprosse kostet etwas mehr als die davor: [Stufe, Auflösung] */
const LADDER = [
  ['low', 0.6], ['low', 0.8], ['low', 1], ['medium', 0.8], ['medium', 1],
  ['high', 0.85], ['high', 1], ['high', 1.15], ['high', 1.35], ['high', 1.55], ['high', 1.75], ['ultra', 1.75], ['ultra', 2]];
/** Wer eine Stufe fest wählt, behält sie. Nur die Auflösung gibt dann noch nach. */
const FIXED = { low: [0.6, 0.8, 1], medium: [0.8, 0.95, 1.1, 1.25], high: [1, 1.15, 1.35, 1.55, 1.75], ultra: [1.5, 1.75, 2] };
const START = 'high:1.15';
const SLOW = 50, SMOOTH = 55;     // Bilder pro Sekunde
const SPARE = 9.5;                // So viele Millisekunden darf die Grafikkarte höchstens brauchen, bevor es hochgeht
const PATIENCE = 6;               // Sekunden, die alles flüssig laufen muss
const WARMUP = 2;                 // Sekunden nach einem Wechsel, die nicht zählen

export class Governor {
  /** name: "auto" oder eine feste Stufe, density: Pixel je Punkt des Bildschirms, saved: gemerkte Sprosse */
  constructor(name, density, saved = START) {
    this.auto = !(name in FIXED);
    const all = this.auto ? LADDER : FIXED[name].map((ratio) => [name, ratio]), seen = new Set();
    // Schärfer als der Bildschirm lohnt sich nicht
    this.steps = all.map(([level, ratio]) => [level, Math.min(ratio, density)]).filter((s) => !seen.has(String(s)) && seen.add(String(s)));
    const [level, ratio] = String(saved).split(':'), wanted = Math.min(Number(ratio), density);
    let index = this.steps.findIndex((s) => s[0] === level && s[1] >= wanted - 0.01);
    if (index < 0) index = this.steps.findLastIndex((s) => s[0] === level);
    if (index < 0) index = this.steps.findLastIndex((s) => s[0] === 'high' && s[1] <= 1.16);
    this.index = this.auto ? index : this.steps.length - 1;
    this.second = this.frames = this.good = this.bad = this.useless = this.clock = this.held = 0;
    this.wait = WARMUP + 1;
    this.raised = -Infinity;
    this.blocked = new Map();   // Sprosse -> [gesperrt bis, Dauer]
    this.before = null;         // Bildrate vor dem letzten Herunterschalten
  }

  get level() { return this.steps[this.index][0]; }
  get ratio() { return this.steps[this.index][1]; }
  get id() { return this.steps[this.index].join(':'); }

  /** Nach jedem Bild: dt in Sekunden, gpu in Millisekunden (null = unbekannt). true, wenn sich die Sprosse ändert. */
  step(dt, gpu = null) {
    if (dt > 0.2) return false;   // Fenster war weg oder der Rechner kurz beschäftigt
    this.second += dt;
    this.frames += 1;
    if (this.second < 1) return false;
    const fps = this.frames / this.second;
    this.clock += this.second;
    this.second = this.frames = 0;
    if (this.wait > 0) { this.wait -= 1; return false; }
    if (this.before !== null && this.judge(fps)) return this.go(this.origin);
    if (this.held > this.clock) return false;
    if (fps < SLOW) { this.bad += 1; this.good = 0; } else { this.bad = 0; this.good = fps > SMOOTH ? this.good + 1 : 0; }
    if (this.bad >= 2) return this.lower(fps);
    if (this.good >= PATIENCE && this.index < this.steps.length - 1 && (gpu === null || gpu < SPARE)
      && !(this.blocked.get(this.index + 1)?.[0] > this.clock)) {
      this.raised = this.clock;
      this.useless = 0;
      return this.go(this.index + 1);
    }
    return false;
  }

  lower(fps) {
    if (!this.index) return false;
    if (this.clock - this.raised < 12) {   // Das Hochschalten war zu viel: so schnell nicht wieder
      const pause = (this.blocked.get(this.index)?.[1] ?? 100) * 3;
      this.blocked.set(this.index, [this.clock + pause, pause]);
    }
    if (!this.useless) this.origin = this.index;
    this.before = fps;
    return this.go(Math.max(0, this.index - (fps < 24 ? 3 : fps < 36 ? 2 : 1)));
  }

  /** Bringt weniger Grafik nichts, bremst etwas anderes, zum Beispiel ein Energiesparmodus mit 30 Bildern. */
  judge(fps) {
    this.useless = fps < SMOOTH && fps < this.before * 1.07 ? this.useless + 1 : 0;
    this.before = null;
    if (this.useless < 3) return false;
    this.useless = 0;
    this.held = this.clock + 120;
    return true;
  }

  go(index) {
    this.index = index;
    this.good = this.bad = 0;
    this.wait = WARMUP;
    return true;
  }
}
