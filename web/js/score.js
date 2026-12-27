// Die Musik im Spiel: fünf Stücke, eins für jeden Teil der Reise. Jedes hat eigene Instrumente, einen eigenen Rhythmus und eine
// eigene Tonart. Geschrieben ist nur, woraus sie bestehen: Akkordfolgen, Rhythmen, Begleitungen. Der Komponist setzt sie jedes Mal
// neu zusammen, deshalb hört man lange nichts doppelt. Hier wird nur gerechnet, gespielt wird in audio.js mit den Klängen aus foley.js.

const MINOR = [0, 2, 3, 5, 7, 8, 10], DORIAN = [0, 2, 3, 5, 7, 9, 10], MAJOR = [0, 2, 4, 5, 7, 9, 11];
/** Die kleine Melodie, die alles verbindet, als Stufen der Tonleiter: Grundton, Quinte, Quarte, Septime, Oktave. Auch die Filme und die Belohnungen spielen sie */
export const THEME = [0, 4, 3, 6, 7];

/** name: wofür, tonic: Grundton, bpm und beats: Tempo und Takt, ways: Akkordfolgen als Stufen, rhythms: Notenlängen je Takt, theme: Rhythmus der kleinen
    Melodie, voice und range: womit und wie hoch die Melodie klingt, layers: Begleitungen, aus denen jede Strophe sich welche aussucht, gain: Lautstärke im Vergleich */
export const MOODS = [
  { name: 'Ankommen', tonic: 62, scale: MINOR, bpm: 56, beats: 4, voice: ['piano'], range: [65, 81], space: 0.34, gain: 0.65,
    ways: [[0, 5, 2, 6], [0, 3, 5, 4], [0, 2, 5, 6], [5, 6, 0, 0], [0, 6, 5, 2], [3, 0, 5, 4]], rhythms: [[2, 2], [3, 1], [1.5, 0.5, 2], [4], [1, 1, 2], [2.5, 1.5]], theme: [1.5, 0.5, 1, 1, 4],
    base: ['pad'], layers: ['drops', 'echo', 'bass', 'high'] },
  { name: 'Riff', tonic: 65, scale: MAJOR, bpm: 108, beats: 3, voice: ['wood', 'wood', 'glass'], range: [67, 84], space: 0.22, gain: 0.72,
    ways: [[0, 4, 5, 3], [0, 3, 1, 4], [5, 3, 0, 4], [0, 2, 3, 4], [3, 0, 1, 4], [0, 5, 1, 4]], rhythms: [[1, 1, 1], [1.5, 0.5, 1], [2, 1], [0.5, 0.5, 1, 1], [3], [1, 0.5, 0.5, 1], [1, 2]], theme: [1, 1, 1, 1.5, 1.5],
    base: ['ripple'], layers: ['waltz', 'sparkle', 'shimmer', 'answer'] },
  { name: 'Werkstatt', tonic: 55, scale: DORIAN, bpm: 86, beats: 4, voice: ['brass', 'wood', 'alloy'], range: [62, 77], space: 0.30, gain: 0.5,
    ways: [[0, 0, 3, 3], [0, 6, 3, 0], [0, 2, 3, 6], [0, 3, 6, 0], [5, 6, 0, 0]], rhythms: [[0.5, 1, 0.5, 2], [1.5, 1.5, 1], [1, 0.5, 0.5, 2], [2, 2], [0.5, 0.5, 1, 2], [1, 1, 1, 1]], theme: [1.5, 1, 0.5, 1, 4],
    base: ['riff', 'hammer'], layers: ['clock', 'steam', 'warmth', 'counter'] },
  { name: 'Tiefe', tonic: 60, scale: MINOR, bpm: 42, beats: 4, voice: ['pianolow', 'choir'], range: [55, 72], space: 0.5, gain: 1.0,
    ways: [[0, 0, 5, 5], [0, 3, 0, 4], [0, 5, 3, 0], [0, 6, 5, 5], [0, 0, 3, 0]], rhythms: [[4], [3, 1], [2, 2], [1, 3]], theme: [2, 1, 1, 2, 6],
    base: ['drone'], layers: ['voices', 'toll', 'far', 'swell'] },
  { name: 'Licht', tonic: 62, scale: MAJOR, bpm: 74, beats: 4, voice: ['violins', 'piano', 'violins'], range: [69, 86], space: 0.20, gain: 0.72,
    ways: [[0, 4, 5, 3], [3, 4, 0, 5], [0, 2, 3, 4], [5, 3, 0, 4], [0, 3, 5, 4], [1, 4, 0, 5]], rhythms: [[2, 1, 1], [3, 1], [1.5, 0.5, 1, 1], [2, 2], [4], [1, 1, 2]], theme: [1.5, 0.5, 1, 1, 4],
    base: ['pad', 'stream'], layers: ['bass', 'horns', 'high', 'echo'] },
];
/** Wie laut jedes Instrument mitspielt, damit keins heraussticht. Bestimmt wurde es nach Gehörkurve, siehe tests/score.mjs */
const LEVEL = { piano: 0.20, pianolow: 0.26, harp: 0.13, harplow: 0.20, glass: 0.055, wood: 0.13, bell: 0.13, celli: 0.075, violas: 0.045, violins: 0.036, brass: 0.050, choir: 0.055, alloy: 0.055, anvil: 0.10, tick: 0.042, puff: 0.020 };
/** Welche Aufnahme ein Instrument bei dieser Tonhöhe nimmt */
const TAKE = { piano: (n) => (n < 65 ? 'piano' : 'pianohigh'), pianolow: () => 'piano', harp: (n) => (n < 57 ? 'harplow' : 'harp'), harplow: () => 'harplow', anvil: () => 'alloy', puff: () => 'steam' };
const HELD = new Set(['celli', 'violas', 'violins', 'brass', 'choir']);

export class Composer {
  constructor(random = Math.random) { this.random = random; this.mood = this.next = 0; this.last = {}; this.begin(0); }

  // ------------------------------------------------------------------------------------------------ Zufall mit Gedächtnis
  pick(key, list) {   // nie zweimal hintereinander dasselbe
    let i = Math.floor(this.random() * list.length); if (list.length > 1 && i === this.last[key]) i = (i + 1 + Math.floor(this.random() * (list.length - 1))) % list.length;
    this.last[key] = i; return list[i];
  }
  chance(p) { return this.random() < p; }
  spread(size) { return (this.random() * 2 - 1) * size; }

  // ------------------------------------------------------------------------------------------------ Töne
  /** Stufe der Tonleiter als Tonhöhe */
  tone(step) { const { tonic, scale } = this.piece; return tonic + scale[((step % 7) + 7) % 7] + 12 * Math.floor(step / 7); }
  /** Dieselbe Stufe in der Lage, die mid am nächsten ist */
  near(step, mid) { let n = this.tone(step); while (n < mid - 6) n += 12; while (n > mid + 5) n -= 12; return n; }

  /** Ein neues Stück beginnt. mood: welches */
  begin(mood) { this.mood = this.next = mood; this.piece = MOODS[mood]; this.part = 0; this.bars = []; this.verse = 0; this.last = {}; }
  /** Das nächste Stück. Das laufende spielt seine Strophe nicht zu Ende, sondern schließt mit einem ausklingenden Akkord */
  want(mood) { this.next = mood; }
  /** Halbtöne vom d zum Grundton des laufenden Stücks, damit Belohnungen dazu passen */
  get key() { const k = (this.piece.tonic - 62) % 12; return k > 6 ? k - 12 : k < -5 ? k + 12 : k; }

  /** Der nächste Takt: { seconds, notes: [{ at, name, note, level, hold … }] }. Zwischen den Durchgängen ist es eine Weile still */
  bar() {
    if (this.next !== this.mood) {   // Übergang: letzter Akkord, Ruhe, dann das neue Stück
      const last = this.part ? this.close() : { seconds: 0.5, notes: [] };
      this.begin(this.next); last.seconds += 3; return last;
    }
    if (!this.bars.length) {
      if (this.verse === 5) { this.verse = 0; this.part++; return { seconds: 9 + this.random() * 11, notes: [], rest: true }; }   // Atempause, man hört nur das Meer
      this.compose(); this.verse++;
    }
    this.part ||= 1;
    return this.bars.shift();
  }

  /** Eine Strophe. Ein Durchgang hat fünf: dünner Anfang, dreimal voller, ruhiger Schluss */
  compose() {
    const p = this.piece, { verse } = this, edge = verse === 0 || verse === 4, count = edge ? 4 : 8, full = [0, 1, 2, 3, 0][verse], beat = 60 / p.bpm;
    const way = this.pick('way', p.ways), turn = this.pick('turn', p.ways), chords = Array.from({ length: count }, (_, i) => (i < 4 ? way[i] : i < 6 ? way[i - 4] : turn[i - 4]));
    if (verse === 4) chords[3] = 0;
    // Welche Begleitungen dabei sind, wechselt mit jeder Strophe. Je weiter, desto mehr
    const extras = [...p.layers].map((name) => [this.random() + (name === this.last.layer ? 0.5 : 0), name]).sort((a, b) => a[0] - b[0]).slice(0, full).map(([, name]) => name); this.last.layer = extras[0];
    const layers = [...(verse === 0 ? p.base.slice(0, 1) : p.base), ...extras], theme = verse === 1 || (verse > 1 && this.chance(0.3));
    const voice = this.pick('voice', p.voice), tune = verse === 0 ? this.hint(chords) : this.tune(chords, theme, verse === 4);
    this.figure = Math.floor(this.random() * 1e6);   // dieselbe Begleitfigur eine Strophe lang
    this.bars = chords.map((chord, i) => {
      const notes = [], add = (name, at, note, level = 1, more = {}) => {
        if (HELD.has(name)) more = { attack: 0.5, hold: beat * 2, release: 1.4, ...more };
        notes.push({ at: Math.max(0, at * beat + this.spread(0.011)), name: TAKE[name]?.(note) ?? name, note, level: level * LEVEL[name] * p.gain * (0.9 + this.random() * 0.2), wet: 0.6, ...more });
      };
      const bar = { chord, i, count, beats: p.beats, beat, first: i === 0, last: i === count - 1, full, verse };
      for (const name of layers) this[name](bar, add);
      for (const { at, step, long, soft } of tune.filter((n) => n.bar === i)) this.lead(voice, at, step, long, soft, add, beat, layers.includes('echo'));
      return { seconds: p.beats * beat, notes };
    });
  }

  /** Zu Beginn nur ein paar Töne der kleinen Melodie, wie von weit her */
  hint(chords) {
    const [low, high] = this.piece.range, from = Math.floor(this.random() * 3), size = 2 + Math.floor(this.random() * 2), { beats } = this.piece; let start = 0; while (this.tone(start) < (low + high) / 2 - 6) start += 7;
    return THEME.slice(from, from + size).map((k, i) => { const at = beats * (1 + Math.floor(this.random() * 2) * 0.5) + i * (beats === 3 ? 1.5 : 2) * (this.chance(0.3) ? 1.5 : 1); return { bar: Math.min(chords.length - 1, Math.floor(at / beats)), at: at % beats, step: start + k - (this.tone(start + k) > high + 2 ? 7 : 0), long: 2, soft: 0.6 }; });
  }

  /** Die Melodie einer Strophe: ein Einfall von zwei Takten, der wiederkehrt und sich dabei verändert, mit Pausen zum Atmen */
  tune(chords, theme, closing) {
    const p = this.piece, notes = [], [low, high] = p.range, home = Math.round((low + high) / 2);
    const fit = (step, chord) => { let best = step, far = 99; for (let s = step - 3; s <= step + 3; s++) if ([0, 2, 4].includes((((s - chord) % 7) + 7) % 7) && Math.abs(s - step) < far) { far = Math.abs(s - step); best = s; } return best; };
    const inside = (step) => { while (this.tone(step) > high) step -= 7; while (this.tone(step) < low) step += 7; return step; };
    let start = 0; while (this.tone(start) < home - 5) start += 7;
    if (theme) {   // die kleine Melodie, über so viele Takte, wie sie braucht
      let at = 0; const rise = inside(start);
      THEME.forEach((k, i) => { notes.push({ bar: Math.floor(at / p.beats), at: at % p.beats, step: rise + k - (this.tone(rise + 7) > high + 2 ? 7 : 0), long: p.theme[i], soft: 1 }); at += p.theme[i]; });
    }
    const cell = Array.from({ length: 2 }, () => this.pick('rhythm', p.rhythms)), way = [0, 1, 2, 3, 4, 5].map(() => this.pick('leap', [-2, -1, -1, 1, 1, 2, 0, 3, -3]));
    const used = theme ? Math.ceil(p.theme.reduce((a, b) => a + b, 0) / p.beats) : 0; let step = inside(start + this.pick('from', [0, 2, 4]));
    for (let i = used; i < chords.length; i++) {
      const pause = i % 4 === 3 ? 0.75 : i % 2 ? p.space : p.space * 0.4;
      if (closing && i === chords.length - 1) { notes.push({ bar: i, at: 0, step: inside(fit(step, 0)), long: p.beats, soft: 0.8 }); break; }
      if (this.chance(pause)) continue;
      let at = 0; const rhythm = i % 4 === 2 ? this.pick('rhythm', p.rhythms) : cell[i % 2];
      rhythm.forEach((long, k) => {
        step = inside(step + way[(k + i % 2 * 3) % 6] * (i % 4 === 2 ? -1 : 1)); if (at % 2 === 0 || long >= 1.5) step = fit(step, chords[i]);
        if (!(k && this.chance(0.10))) notes.push({ bar: i, at, step, long, soft: at ? 0.82 : 1 }); at += long;
      });
    }
    return notes;
  }

  lead(voice, at, step, long, soft, add, beat, echo) {
    const n = this.tone(step);
    if (HELD.has(voice)) add(voice, at, n, soft * (voice === 'choir' ? 1.1 : voice === 'violins' ? 1.5 : 1.25), { attack: Math.min(0.28, long * beat * 0.4), hold: long * beat * 0.92, release: voice === 'brass' ? 0.7 : 1, pan: -0.15 });
    else add(voice, at, n, soft, { pan: -0.12 });
    if (echo && long >= 1.5) add('glass', at + 1, n + 12, 0.55 * soft, { pan: 0.4, wet: 1 });
  }

  /** Der Schlussakkord vor einem Wechsel */
  close() {
    const notes = [], add = (name, at, note, level = 1, more = {}) => notes.push({ at, name: TAKE[name]?.(note) ?? name, note, level: level * LEVEL[name] * this.piece.gain, wet: 0.8, ...more });
    [0, 4, 7, 9, 11].forEach((k, i) => add('harp', i * 0.09, this.near(k, 48 + i * 7), 0.9));
    add('celli', 0, this.near(0, 40), 1, { attack: 0.4, hold: 1.6, release: 2.6 }); add('violas', 0, this.near(4, 57), 1, { attack: 0.5, hold: 1.6, release: 2.6 });
    return { seconds: 4, notes };
  }

  // ------------------------------------------------------------------------------------------------ Begleitungen
  pad({ chord, beats, beat, full }, add) {   // Streicher legen einen Akkord aus
    const long = beats * beat, more = { attack: Math.min(1.6, long * 0.4), hold: long * 0.92, release: 2.2, wet: 0.7 };
    add('celli', 0, this.near(chord, 43), 0.9, more); [2, 4].forEach((k, i) => add('violas', 0, this.near(chord + k, 54 + this.figure % 3 * 3 + i * 4), 0.9, { ...more, pan: i ? 0.3 : -0.3 }));
    if (full > 1) add('violins', 0, this.near(chord + (this.figure % 2 ? 0 : 6), 69), 0.6, more);
  }
  bass({ chord, beats, last }, add) { add('harplow', 0, this.near(chord, 43), 0.9); if (!last) add('harplow', beats / 2 + 0.5, this.near(chord + 4, 48), 0.5); }
  drops({ chord, beats }, add) { for (const at of [1, 2.5, 3.5]) if (this.chance(0.55)) add('harp', at % beats, this.near(chord + [0, 2, 4, 6][Math.floor(this.random() * 4)], 72), 0.55, { pan: this.spread(0.6), wet: 0.9 }); }
  echo() {}   // steckt in lead(): Glas antwortet auf lange Töne
  high({ chord, i }, add) { if (i % 2 === this.figure % 2) add('violins', 0, this.near(chord + 4, 81), 0.55, { attack: 1.8, hold: 2.6, release: 2.4, wet: 0.9 }); }

  ripple({ chord, last, full }, add) {   // Harfe in Achteln, wie Licht, das über den Sand läuft
    const shape = [[0, 2, 4, 7, 4, 2], [0, 4, 7, 9, 7, 4], [7, 4, 2, 0, 2, 4], [0, 4, 2, 7, 4, 9], [0, 7, 4, 9, 7, 11]][this.figure % 5], low = this.near(chord, 58), root = chord;
    shape.forEach((k, i) => { if (last && i > 3) return; const shift = this.near(root, 58) - this.tone(root); if (full > 0 || i % 2 === 0) add('harp', i / 2, this.tone(root + k) + shift, (i ? 0.62 : 0.95) * (low ? 1 : 1), { pan: (i / 5 - 0.5) * 0.8 }); });
  }
  waltz({ chord }, add) { add('harplow', 0, this.near(chord, 45), 0.85); for (const at of [1, 2]) [2, 4].forEach((k) => add('wood', at, this.near(chord + k, 62), 0.42, { pan: 0.35 })); }
  sparkle({ chord, beats }, add) { if (this.chance(0.6)) { const at = [0.5, 1.5, 2.5][Math.floor(this.random() * 3)]; [0, 2].forEach((k, i) => add('glass', (at + i * 0.25) % beats, this.near(chord + k * 2, 88), 0.75 - i * 0.25, { pan: 0.5 - i, wet: 1 })); } }
  shimmer({ chord, i, beat }, add) { if (i % 2 === 0) [0, 4].forEach((k) => add('violins', 0, this.near(chord + k, 74), 0.55, { attack: 1.4, hold: beat * 5, release: 1.6 })); }
  answer({ chord, i }, add) { if (i % 2) [[0.5, 4], [1, 2], [1.5, 0]].forEach(([at, k]) => { if (this.chance(0.8)) add('wood', at + 1, this.near(chord + k, 74), 0.5, { pan: 0.5 }); }); }

  riff({ chord, i, full }, add) {   // gezupfter Bass, der die Arbeit antreibt
    const shape = [[[0, 0], [1.5, 0], [2, 4], [3.5, 6]], [[0, 0], [0.5, 0], [2, 7], [3, 4]], [[0, 0], [1, 4], [2.5, 0], [3, 2]], [[0, 0], [1.5, 7], [2.5, 4], [3.5, 2]]][this.figure % 4];
    for (const [at, k] of shape) if (full || at < 2) { const base = this.near(chord, 43); add('harplow', at, base + this.tone(chord + k) - this.tone(chord), at ? 0.72 : 1, { wet: 0.25 }); }
    if (i % 4 === 3 && full > 1) add('harplow', 3.75, this.near(chord + 4, 45), 0.5, { wet: 0.25 });
  }
  hammer({ i, full }, add) {   // Metall auf Metall, weit hinten: immer auf zwei und vier, dazwischen kleine Antworten
    const more = { wet: 0.5, cut: 3000, pan: 0.35, hold: 0.16, release: 0.4 };
    add('anvil', 1, 79, 0.75, more); add('anvil', 3, 79, 0.95, more);
    const extra = [[2.5], [0.75, 2.5], [3.5], [1.5, 3.75], []][(this.figure + (i % 2)) % 5]; if (full) for (const at of extra) add('anvil', at, 86, 0.35, more);
  }
  clock({ beats }, add) { for (let at = 0; at < beats; at += 0.5) add('tick', at, undefined, at % 1 ? 0.55 : 0.9, { rate: at % 2 ? 0.92 : 1.08, pan: -0.45, wet: 0.2 }); }
  steam({ i }, add) { if (i % 2) add('puff', 3, undefined, 1, { rate: 1.3, pan: 0.6, wet: 0.5, cut: 5000 }); }
  warmth({ chord, beats, beat }, add) { const long = beats * beat; [0, 2, 4].forEach((k) => add('violas', 0, this.near(chord + k, 59), 0.75, { attack: 0.5, hold: long * 0.8, release: 1.2 })); }
  counter({ chord }, add) { [[0.5, 4], [1.5, 2], [2, 4], [3, 6]].forEach(([at, k], j) => { if ((this.figure >> j) % 3) add('wood', at, this.near(chord + k, 67), 0.5, { pan: 0.4, wet: 0.3 }); }); }

  drone({ chord, beats, beat, i }, add) {   // tief und weit
    const long = beats * beat; add('celli', 0, this.near(0, 36), 1.15, { attack: 2, hold: long, release: 3, wet: 0.8 });
    if (i % 2 === 0) add('celli', 0.3, this.near(chord + 4, 45), 0.8, { attack: 2.6, hold: long * 1.6, release: 3.5, wet: 0.9, pan: 0.3 });
  }
  voices({ chord, i, beats, beat }, add) { if (i % 2 === 0) [0, 2, 4].forEach((k, j) => add('choir', j * 0.4, this.near(chord + k, 58 + j * 2), 0.8, { attack: 2.4, hold: beats * beat * 1.4, release: 3.5, wet: 1, pan: (j - 1) * 0.5 })); }
  toll({ i, first }, add) { if (first || i % 4 === 2) add('bell', 0, this.near(first ? 0 : 4, 48), 0.9, { wet: 1.1, pan: -0.4 }); }
  far({ chord }, add) { if (this.chance(0.5)) { const n = this.near(chord + 4, 84); for (let e = 0; e < 3; e++) add('glass', 1 + e * 0.75, n, 0.8 * 0.5 ** e, { wet: 1.4, pan: e % 2 ? -0.6 : 0.6 }); } }
  swell({ chord, i, beats, beat }, add) { if (i % 2) [0, 4].forEach((k) => add('brass', 0, this.near(chord + k, 48), 0.65, { attack: 2.6, hold: beats * beat * 0.7, release: 3, wet: 0.9, cut: 700 })); }

  stream({ chord, last }, add) {   // gebrochene Akkorde, die nach oben ziehen
    const shape = [[0, 4, 7, 9, 11, 9, 7, 4], [0, 2, 4, 7, 9, 7, 4, 2], [0, 4, 9, 7, 11, 7, 9, 4]][this.figure % 3], shift = this.near(chord, 52) - this.tone(chord);
    shape.forEach((k, i) => { if (!(last && i > 4)) add('harp', i / 2, this.tone(chord + k) + shift, i ? 0.6 : 0.9, { pan: (i / 7 - 0.5) * 0.7 }); });
  }
  horns({ chord, i, beats, beat }, add) { if (i % 4 < 2) return; const long = beats * beat; [0, 2, 4].forEach((k, j) => add('brass', 0, this.near(chord + k, 55 + j * 3), 0.7, { attack: 0.7, hold: long * 0.8, release: 1.4, pan: (j - 1) * 0.3 })); }
}
