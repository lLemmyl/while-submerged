// Sucht die beste Grafikstufe, bei der das Spiel flüssig bleibt. Reine Rechnung, ohne Zugriff auf die Szene.

/**
 * Was schwache Rechner weglassen, das Unauffälligste zuerst. Lieber weniger Einzelheiten als ein verpixeltes Bild.
 * dots: Formen dürfen um so viele Bildpunkte einfacher sein (coarse.js), fine: bis wohin es feine Muster gibt (shaders.js),
 * lush und reach: wie dicht und wie weit weg Pflanzen wachsen, crowd: wie viel von Schwärmen und Schwebeteilchen da ist.
 * Nichts davon betrifft das Feld, die Drohnen und alles andere, was man für die Missionen sehen muss.
 */
export const TRIM = [
  { dots: 0, fine: 1e3, lush: 1, reach: 1e3, crowd: 1 },
  { dots: 1.2, fine: 1e3, lush: 1, reach: 1e3, crowd: 1 },
  { dots: 1.6, fine: 34, lush: 0.85, reach: 33, crowd: 0.8 },
  { dots: 1.9, fine: 22, lush: 0.65, reach: 27, crowd: 0.55 },
  { dots: 2.2, fine: 0.01, lush: 0.45, reach: 21, crowd: 0.35 }];
/** Von sparsam bis prächtig, jede Sprosse kostet etwas mehr als die davor: [Stufe, Auflösung, was sie weglässt] */
const LADDER = [
  ['low', 0.7, 4], ['low', 0.7, 3], ['low', 0.8, 3], ['low', 0.9, 2], ['low', 1, 2], ['low', 1, 1], ['medium', 0.8, 1], ['medium', 1, 1],
  ['high', 0.85], ['high', 1], ['high', 1.15], ['high', 1.35], ['high', 1.55], ['high', 1.75], ['ultra', 1.75], ['ultra', 2]];
/** Nur ohne Grafikkarte, wenn der Prozessor jeden Bildpunkt selbst ausrechnet: Da hilft am Ende nichts anderes als weniger Bildpunkte */
const SOFT = [['low', 0.35, 4], ['low', 0.5, 4]];
/** Wer eine Stufe fest wählt, behält sie. Nur die Auflösung gibt dann noch nach, ganz unten auch Einzelheiten. */
const FIXED = { low: [[0.7, 4], [0.7, 3], [0.8, 2], [1, 1], [1, 0]], medium: [0.8, 0.95, 1.1, 1.25], high: [1, 1.15, 1.35, 1.55, 1.75], ultra: [1.5, 1.75, 2], beyond: [1, 1.25, 1.5, 1.75, 2] };
/** „Ultra Ultra“ darf ruhiger laufen als alles andere. Schafft ein Rechner selbst das nicht, bekommt er „Ultra“ (siehe failed) */
const CALM = 27, EASY = 48;
const START = 'high:1.15';
const SLOW = 50, SMOOTH = 55;     // Bilder pro Sekunde
const SPARE = 9.5;                // So viele Millisekunden darf die Grafikkarte höchstens brauchen, bevor es hochgeht
const PATIENCE = 6;               // Sekunden, die alles flüssig laufen muss
const WARMUP = 2;                 // Sekunden nach einem Wechsel, die nicht zählen
const BUSY = 12;                  // Millisekunden: Braucht die Grafikkarte weniger, liegt Langsamkeit am Prozessor, nicht an ihr
const STUCK = 0.25;               // Sekunden: So lange Bilder hintereinander heißen, der Rechner kommt gar nicht mehr mit

/** Rechnet hier der Prozessor die Grafik, weil es keine Grafikkarte oder keinen Treiber gibt? */
export const software = (gpu = '') => /swiftshader|llvmpipe|softpipe|basic render|software/i.test(gpu);

/**
 * Womit das Spiel beim allerersten Start anfängt, solange noch keine Stufe gemerkt ist. gpu: Name der Grafikkarte.
 * Schwache und eingebaute Grafik beginnt unten und arbeitet sich hoch. Andersherum hinge der Rechner, bis die Stufe passt.
 */
export function guess(gpu = '') {
  if (software(gpu)) return 'low:0.5:4';
  const dedicated = /nvidia|geforce|quadro|radeon\s*(\(tm\)\s*)?(rx|pro|r9)|arc\s*(\(tm\)\s*)?a\d/i.test(gpu);
  if (!dedicated && /intel|radeon|vega|mali|adreno|powervr/i.test(gpu)) return 'low:1';
  return START;
}

export class Governor {
  /** name: "auto" oder eine feste Stufe, density: Pixel je Punkt des Bildschirms, saved: gemerkte Sprosse, soft: keine Grafikkarte */
  constructor(name, density, saved = START, soft = false) {
    this.auto = !(name in FIXED);
    const all = [...(soft && (this.auto || name === 'low') ? SOFT : []), ...(this.auto ? LADDER : FIXED[name].map((step) => [name, ...[step].flat()]))], seen = new Set();
    // Schärfer als der Bildschirm lohnt sich nicht
    this.rich = name === 'beyond'; this.failed = false; if (this.rich) all.unshift(['ultra', 1.5]);
    this.steps = all.map(([level, ratio, trim = 0]) => [level, Math.min(ratio, density), trim]).filter((s) => !seen.has(String(s)) && seen.add(String(s)));
    const [level, ratio, trim = 1] = String(saved).split(':'), wanted = Math.min(Number(ratio), density);
    let index = !soft && ratio < 0.69 ? 0 : this.steps.findIndex((s) => s[0] === level && s[1] >= wanted - 0.01 && s[2] <= Math.max(1, trim));   // vor 1.2 ging es bis 0.35 hinunter, so ein Rechner fängt unten an
    if (index < 0) index = this.steps.findLastIndex((s) => s[0] === level);
    if (index < 0) index = this.steps.findLastIndex((s) => s[0] === 'high' && s[1] <= 1.16);
    this.index = this.auto ? index : this.rich ? 1 : this.steps.length - 1;   // die höchste Stufe fängt vorsichtig an und wird schärfer, wenn Luft ist
    this.second = this.frames = this.good = this.bad = this.useless = this.clock = this.held = this.stuck = 0;
    this.tired = false;         // Selbst die unterste Stufe ist zu viel, siehe Scene.frame
    this.wait = WARMUP + 1;
    this.raised = -Infinity;
    this.blocked = new Map();   // Sprosse -> [gesperrt bis, Dauer]
    this.before = null;         // Bildrate vor dem letzten Herunterschalten
  }

  get level() { return this.steps[this.index][0]; }
  get ratio() { return this.steps[this.index][1]; }
  get trim() { return this.steps[this.index][2]; }
  get id() { return this.name(this.index); }
  name(index) { const [level, ratio, trim] = this.steps[index]; return [level, ratio, ...(trim ? [trim] : [])].join(':'); }
  /** Deutlich weniger als jetzt, für den Neustart nach einem Absturz der Grafik */
  get fallback() { return this.name(Math.max(0, this.index - 4)); }

  /** Nach jedem Bild: dt in Sekunden, gpu in Millisekunden (null = unbekannt). true, wenn sich die Sprosse ändert. */
  step(dt, gpu = null) {
    if (this.failed) return false;
    const slow = this.rich ? CALM : SLOW, smooth = this.rich ? EASY : SMOOTH, spare = this.rich ? 14 : SPARE;
    // Ein einzelnes langes Bild ist ein Ausreißer, etwa beim Verschieben des Fensters. Mehrere hintereinander nicht:
    // Dann sofort weit herunter, statt auf ganze Sekunden zu warten, die bei diesem Tempo ewig dauern.
    // Weiß die Messung, dass die Grafikkarte Luft hat, bremst etwas anderes, etwa der Prozessor beim Start eines
    // Programms. Weniger Grafik würde dann nur schlechter aussehen und nichts bringen.
    const blameless = gpu !== null && gpu < BUSY;
    if (dt > STUCK && dt < 5) {
      if (blameless || ++this.stuck < 2) return false;
      if (!this.index) { this.tired = true; return false; }
      this.stuck = 0;
      this.before = null;
      return this.go(dt > 1 ? 0 : Math.max(0, this.index - 4));
    }
    this.stuck = 0;
    if (dt > 0.2) return false;
    this.second += dt;
    this.frames += 1;
    if (this.second < 1) return false;
    const fps = this.frames / this.second;
    this.clock += this.second;
    this.second = this.frames = 0;
    if (this.wait > 0) { this.wait -= 1; return false; }
    if (!this.index && fps < 20) this.tired = true;
    if (this.before !== null && this.judge(fps)) return this.go(this.origin);
    if (this.held > this.clock) return false;
    if (fps < slow && blameless) { this.bad = this.good = 0; } else if (fps < slow) { this.bad += 1; this.good = 0; } else { this.bad = 0; this.good = fps > smooth ? this.good + 1 : 0; }
    if (this.bad >= (fps < 24 ? 1 : 2)) return this.lower(fps);   // Sehr langsam: nicht noch eine Sekunde warten
    const idle = gpu !== null && gpu < SPARE / 2;   // Die Grafikkarte langweilt sich: schneller und zwei Sprossen auf einmal hinauf
    if (this.good >= (idle ? PATIENCE / 2 : PATIENCE) && this.index < this.steps.length - 1 && (gpu === null || gpu < spare)
      && !(this.blocked.get(this.index + 1)?.[0] > this.clock)) {
      this.raised = this.clock;
      this.useless = 0;
      return this.go(this.index + (idle && this.index < this.steps.length - 2 && !(this.blocked.get(this.index + 2)?.[0] > this.clock) ? 2 : 1));
    }
    return false;
  }

  lower(fps) {
    if (!this.index) return false;
    if (this.rich) { this.blocked.set(this.index, [Infinity, 0]); return this.go(this.index - 1); }   // was einmal zu viel war, bleibt es
    if (this.clock - this.raised < 12) {   // Das Hochschalten war zu viel: so schnell nicht wieder
      const pause = (this.blocked.get(this.index)?.[1] ?? 100) * 3;
      this.blocked.set(this.index, [this.clock + pause, pause]);
    }
    if (!this.useless) this.origin = this.index;
    this.before = fps;
    return this.go(fps < 15 ? 0 : Math.max(0, this.index - (fps < 24 ? 3 : fps < 36 ? 2 : 1)));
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
    this.index = index; if (this.rich && !index) this.failed = true;
    this.good = this.bad = 0;
    this.wait = WARMUP;
    return true;
  }
}
