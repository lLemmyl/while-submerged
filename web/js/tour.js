// Geführte Einführung: dunkelt alles ab, beleuchtet ein Element nach dem anderen und erklärt es.
import { tr } from './lang.js';

const PAD = 8, GAP = 18;
const ran = () => tr('Dein Programm ist gelaufen', 'Your program has run');   // statt „Deine erste Knolle!“, falls es nichts eingesammelt hat

/** Beim allerersten Start: nur, was man für die erste Mission braucht. */
const first = () => [
  { title: tr('Willkommen in der Tiefsee', 'Welcome to the deep sea'),
    text: tr('Erster Eintrag im Logbuch: Stromausfall! Dein Boot liegt auf dem Meeresgrund, und nur die kleine Tauchdrohne draußen antwortet noch. Sie versteht aber nur Code. Du hast noch nie programmiert? Genau dafür ist dieses Spiel gemacht. Es sind nur vier kurze Schritte.',
      'First entry in the logbook: power failure! Your boat is lying on the seabed, and only the little diving drone outside still answers. But it only understands code. Never programmed before? That is exactly what this game is made for. It takes just four short steps.') },
  { at: '#editor', title: tr('Hier steht dein Programm', 'This is your program'),
    text: tr('Ein Programm ist eine Liste von Befehlen für die Drohne, einer pro Zeile. collect() heißt „einsammeln“. Die beiden Klammern gehören immer dazu. Graue Zeilen mit # am Anfang sind nur Notizen für dich.',
      'A program is a list of commands for the drone, one per line. collect() is one of them. The two brackets always belong to it. Grey lines starting with # are just notes for you.') },
  { at: '#run', run: true, title: tr('Probier es aus', 'Try it out'),
    text: tr('Klick auf „Start“. Die Drohne liest dann dein Programm von oben nach unten und führt jeden Befehl aus. Sobald es gelaufen ist, geht es hier von selbst weiter.',
      'Click “Start”. The drone then reads your program from top to bottom and carries out every command. As soon as it has run, this continues by itself.') },
  { at: '#mission', last: true, title: tr('Deine erste Knolle!', 'Your first nodule!'), without: ran(),
    text: tr('Links oben zählt das Spiel mit, was du gesammelt hast. Für jede geschaffte Aufgabe legt es noch eine Belohnung dazu. In diesem Kasten steht immer deine nächste Aufgabe, und das Spiel merkt von selbst, wenn du sie geschafft hast. Hängst du fest, klick unten auf „Hilfe“. Jetzt bist du dran. Trau dich, kaputt gehen kann nichts!',
      'At the top left the game counts what you have collected. For every task you complete, it adds a reward. This box always shows your next task, and the game notices by itself when you have done it. If you get stuck, click “Help” at the bottom. Now it’s your turn. Go ahead, you can’t break anything!') },
];

/** Einzelne Hinweise, die erst kommen, wenn man sie braucht. */
const tips = () => ({
  fast: { at: '#pace', title: tr('Zeitraffer freigeschaltet!', 'Fast-forward unlocked!'),
    text: tr('Dein Programm stimmt, aber das Sammeln dauert? Mit diesem Knopf läuft die Zeit auf deiner Farm schneller. Klick weiter, bis wieder 1× dasteht, dann ist alles normal. So einen Knopf gibt es nur im Spiel: Echte Programme werden durch besseren Code schneller.',
      'Your program is right, but gathering takes a while? This button makes time on your farm run faster. Keep clicking until it says 1× again, then everything is back to normal. A button like this only exists in the game: real programs get faster through better code.') },
  help: { at: '#open-coach', title: tr('Ein Fehler? Klick hier', 'A mistake? Click here'),
    text: tr('Rote Meldungen sind ganz normal: Alle, die programmieren, machen ständig Fehler. Die Hilfe liest deinen Code und sagt dir, was gerade nicht stimmt und wie es richtig aussieht. Dort findest du auch Tipps und ganz am Ende die Lösung.',
      'Red messages are perfectly normal: everyone who programs makes mistakes all the time. Help reads your code and tells you what is wrong right now and what it should look like. You will also find hints there and, at the very end, the solution.') },
  step: { at: '#step', title: tr('Zeile für Zeile zusehen', 'Watch line by line'),
    text: tr('Dein Programm macht jetzt Runden. Willst du genau sehen, was dabei passiert? „Schritt“ führt immer nur eine Zeile aus. Die aktuelle Zeile leuchtet im Code.',
      'Your program now goes round in loops. Want to see exactly what happens? “Step” runs just one line at a time. The current line lights up in the code.') },
  look: { at: 'world', title: tr('Was liegt denn da?', 'What is that over there?'),
    text: tr('Neugierig, was hier unten alles herumsteht? Zeig mit der Maus darauf oder tipp es an, dann liest du, was im Logbuch dazu steht. Das ist nur zum Stöbern, für deine Missionen brauchst du es nicht.',
      'Curious about all the things down here? Point at one with the mouse or tap it to read what the logbook says about it. This is just for browsing, you do not need it for your missions.') },
  book: { at: '#open-handbook', title: tr('Zum Nachlesen', 'To look things up'),
    text: tr('Dein Logbuch hat auch ein Handbuch. Darin steht jeder Befehl, dazu ein kompletter Python-Kurs ohne Vorwissen. Lies es nicht am Stück: Such einfach, was du gerade brauchst.',
      'Your logbook comes with a handbook. It lists every command, plus a complete Python course without any prior knowledge. No need to read it all: just search for what you need right now.') },
});

/** Die ganze Einführung, im Menü und als Kurzfassung (short) für Leute, die schon programmieren. Jeder Schritt: Ziel (CSS-Auswahl, 'world' oder nichts), Titel, Text und bei run: Weiter geht es erst, wenn der Spieler selbst auf „Start“ geklickt hat. without: Titel, falls dabei nichts eingesammelt wurde. */
const steps = () => [
  { title: tr('Willkommen in der Tiefsee', 'Welcome to the deep sea'),
    text: tr('Erster Eintrag im Logbuch: Stromausfall, das Boot liegt auf dem Meeresgrund. Nur deine Tauchdrohne antwortet noch, und du steuerst sie mit einem Programm, das du selbst schreibst. Du hast noch nie programmiert? Genau dafür ist dieses Spiel gemacht. Ich zeige dir in zwei Minuten, wie alles funktioniert. Kannst du schon programmieren, geht es schneller.',
      'First entry in the logbook: power failure, the boat is lying on the seabed. Only your diving drone still answers, and you control it with a program that you write yourself. Never programmed before? That is exactly what this game is made for. In two minutes I will show you how everything works. If you can already program, it is quicker.') },
  { at: 'world', title: tr('Das ist deine Drohne', 'This is your drone'),
    text: tr('Sie schwebt über dem Meeresgrund. Unter ihr wachsen Manganknollen, dein erster Rohstoff. Von allein tut die Drohne nichts. Sie wartet auf dein Kommando.',
      'It hovers above the seabed. Manganese nodules grow below it, your first resource. The drone does nothing by itself. It is waiting for your orders.') },
  { at: '#editor', title: tr('Hier steht dein Programm', 'This is your program'),
    text: tr('Ein Programm ist eine Liste von Befehlen, einer pro Zeile. collect() heißt „einsammeln“. Die beiden Klammern gehören immer dazu. Graue Zeilen mit # am Anfang sind nur Notizen für dich.',
      'A program is a list of commands, one per line. collect() is one of them. The two brackets always belong to it. Grey lines starting with # are just notes for you.') },
  { at: '#run', run: true, short: true, title: tr('Probier es aus', 'Try it out'),
    text: tr('Klick auf „Start“. Die Drohne liest dann dein Programm von oben nach unten und führt jeden Befehl aus. Sobald es gelaufen ist, geht es hier von selbst weiter.',
      'Click “Start”. The drone then reads your program from top to bottom and carries out every command. As soon as it has run, this continues by itself.') },
  { at: '#resources', title: tr('Deine erste Knolle!', 'Your first nodule!'), without: ran(),
    text: tr('Dein Lager: Hier oben siehst du alles, was du gesammelt hast. Für jede geschaffte Aufgabe kommt noch eine Belohnung dazu. Damit kaufst du später Verbesserungen für deine Drohne.',
      'Your store: up here you can see everything you have collected. For every task you complete, a reward is added. Later you will use it to buy upgrades for your drone.') },
  { at: '#mission', short: true, title: tr('Das ist deine Aufgabe', 'This is your task'),
    text: tr('Die meisten Missionen bringen dir eine kleine neue Sache bei. Die erklärt dir vorher ein eigenes Fenster. Bei „Köpfchen“ kommt nichts Neues dazu, da überlegst du, wie es schlauer geht. Das Spiel merkt von selbst, wenn du es geschafft hast.',
      'Most missions teach you one small new thing. A separate window explains it first. “Think smart” missions bring nothing new, there you work out a cleverer way. The game notices by itself when you have done it.') },
  { at: '#open-coach', short: true, title: tr('Du hängst fest? Klick hier', 'Stuck? Click here'),
    text: tr('Die Hilfe liest deinen Code und sagt dir, was gerade nicht stimmt und wie es richtig aussieht. Dort findest du auch Tipps und, wenn gar nichts mehr geht, die Lösung.',
      'Help reads your code and tells you what is wrong right now and what it should look like. You will also find hints there and, if all else fails, the solution.') },
  { at: '#console', title: tr('Hier antwortet dein Programm', 'This is where your program answers'),
    text: tr('Auch Fehlermeldungen erscheinen hier, in Rot. Davon lass dich nicht abschrecken: Alle, die programmieren, machen ständig Fehler. Kaputt gehen kann dabei nichts.',
      'Error messages show up here too, in red. Don’t let them scare you: everyone who programs makes mistakes all the time. You can’t break anything.') },
  { at: '#step', title: tr('Zeile für Zeile zusehen', 'Watch line by line'),
    text: tr('Willst du genau verstehen, was passiert? „Schritt“ führt immer nur eine Zeile aus. Die aktuelle Zeile leuchtet im Code.',
      'Want to understand exactly what happens? “Step” runs just one line at a time. The current line lights up in the code.') },
  { at: '.views', short: true, title: tr('Upgrades und Handbuch', 'Upgrades and handbook'),
    text: tr('Unter „Upgrades“ kaufst du neue Fähigkeiten. Im Handbuch steht ein kompletter Python-Kurs, von ganz vorn und ohne Vorwissen, und für jedes Problem eine Antwort.',
      'You buy new abilities under “Upgrades”. The handbook contains a complete Python course, from the very beginning and without any prior knowledge, and an answer to every problem.') },
  { at: '#editor', last: true, title: tr('Jetzt bist du dran', 'Now it’s your turn'),
    text: tr('Gleich erkläre ich dir, was du für deine Mission brauchst. Dann klickst du in den Code und schreibst dein Programm selbst. Trau dich, kaputt gehen kann nichts!',
      'In a moment I will explain what you need for your mission. Then click into the code and write your program yourself. Go ahead, you can’t break anything!') },
];

export class Tour {
  /** area() liefert den Ausschnitt der Welt, started() die Nummer des letzten Programmstarts, expert() läuft, wenn jemand schon programmieren kann, done(single) am Ende, single: es war nur ein einzelner Hinweis. */
  constructor({ area, started, expert, done }) {
    Object.assign(this, { area, started, expert, done, active: false });
    const make = (tag, props) => Object.assign(document.createElement(tag), props);
    this.shade = make('div', { id: 'tour-shade', hidden: true });
    this.light = make('div', { id: 'tour-light', hidden: true });
    this.card = make('div', { id: 'tour', hidden: true });
    this.card.role = 'dialog';
    this.card.ariaLabel = tr('Einführung', 'Introduction');
    this.count = make('small', {});
    this.title = make('h2', {});
    this.text = make('p', { ariaLive: 'polite' });
    this.skip = make('button', { type: 'button', onclick: () => this.end(false) });
    this.back = make('button', { type: 'button', textContent: tr('Zurück', 'Back'), onclick: () => this.go(this.index - 1) });
    this.next = make('button', { type: 'button', onclick: () => (this.steps[this.index].last ? this.end(true) : this.go(this.index + 1)) });
    this.short = make('button', { type: 'button', textContent: tr('Kann ich schon', 'I can already program'), title: tr('Ich kann schon programmieren', 'I can already program'), onclick: () => {
      this.expert();
      this.steps = [this.steps[0], ...steps().filter((step) => step.short)];   // nur, was dieses Spiel anders macht
      this.steps.at(-1).last = true;
      this.go(1);
    } });
    const row = make('div', { className: 'dialog-buttons' });
    row.append(this.skip, this.short, this.back, this.next);
    this.card.append(this.count, this.title, this.text, row);
    document.body.append(this.shade, this.light, this.card);
  }

  /** Darf der Spieler gerade wirklich auf „Start“ drücken? */
  get running() { return this.active && Boolean(this.steps[this.index].run); }

  /** more: Hinweise, die es sonst nur einzeln gibt und die jetzt schon passen */
  start(full = false, more = []) { this.begin(full ? [...steps().slice(0, -1), ...more.map((name) => tips()[name]), steps().at(-1)] : first()); }

  /** Ein einzelner Hinweis. */
  tip(name) { this.begin([{ ...tips()[name], last: true }]); }

  begin(list) {
    this.steps = list;
    this.single = list.length === 1;
    this.active = true;
    for (const part of [this.shade, this.light, this.card]) part.hidden = false;
    this.light.style.transition = 'none';   // steht gleich an der richtigen Stelle, statt aus der Ecke anzufliegen
    this.go(0);
    void this.light.offsetWidth; this.light.style.transition = '';
    const follow = () => { if (this.active) { this.place(); requestAnimationFrame(follow); } };
    requestAnimationFrame(follow);
  }

  go(index) {
    const step = this.steps[this.index = index];
    this.count.textContent = tr(`${index + 1} von ${this.steps.length}`, `${index + 1} of ${this.steps.length}`);
    this.count.hidden = this.single;
    this.title.textContent = step.without && this.got === false ? step.without : step.title;
    this.text.textContent = step.text;
    this.back.hidden = index === 0;
    this.short.hidden = index > 0 || this.single;
    this.skip.hidden = Boolean(step.last);
    this.skip.textContent = tr('Überspringen', 'Skip');
    this.next.textContent = this.single ? tr('Verstanden', 'Got it') : step.last ? tr('Los geht’s', 'Let’s go') : index === 0 ? tr('Zeig es mir', 'Show me') : tr('Weiter', 'Next');
    this.next.className = 'primary';
    this.next.hidden = Boolean(step.run);
    if (step.run) Object.assign(this, { before: this.started(), since: null, got: false });   // Wer sofort klickt, ist oft schneller als die nächste Meldung des Spiels
    clearTimeout(this.leaving);
    this.leaving = null;
    document.querySelector('#panel').inert = !step.run;
    this.card.style.animation = 'none'; void this.card.offsetWidth; this.card.style.animation = '';
    this.place();
    (step.run ? document.querySelector('#run') : this.next).focus();
  }

  /** Bei „Probier es aus“ mit jeder Meldung des Spiels aufrufen. got: Gerade wurde etwas eingesammelt. */
  watch({ start, running }, got) {
    if (!this.running) return;
    if (start === this.before) { this.next.hidden = !running; return; }   // Läuft schon ein Programm, ist „Start“ gesperrt: Dann geht es mit „Weiter“
    this.next.hidden = true;
    this.got ||= got;
    this.since ??= performance.now();
    // Sammelt das Programm nichts ein, geht es trotzdem weiter: am Ende oder nach ein paar Sekunden
    if (this.leaving || !(got || !running || performance.now() - this.since > 6000)) return;
    this.leaving = setTimeout(() => { if (this.running) this.go(this.index + 1); }, 1100);
  }

  place() {
    const { at, run } = this.steps[this.index], w = innerWidth, h = innerHeight;
    const a = at === 'world' ? this.area() : at ? document.querySelector(at).getBoundingClientRect() : null;
    const box = a ? { x: a.x - PAD, y: a.y - PAD, w: (a.w ?? a.width) + 2 * PAD, h: (a.h ?? a.height) + 2 * PAD } : { x: w / 2, y: h / 2, w: 0, h: 0 };
    const x1 = Math.max(0, box.x), y1 = Math.max(0, box.y), x2 = Math.min(w, box.x + box.w), y2 = Math.min(h, box.y + box.h);
    Object.assign(this.light.style, { transform: `translate(${x1}px, ${y1}px)`, width: `${x2 - x1}px`, height: `${y2 - y1}px` });
    this.light.classList.toggle('none', !a);
    // Nur im Schritt mit „Start“ lässt die Abdeckung an dieser Stelle Klicks durch
    this.shade.style.clipPath = run ? `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${x1}px ${y1}px, ${x2}px ${y1}px, ${x2}px ${y2}px, ${x1}px ${y2}px, ${x1}px ${y1}px)` : '';
    const cw = this.card.offsetWidth, ch = this.card.offsetHeight;
    const clamp = (v, size, room) => Math.max(12, Math.min(v, room - size - 12));
    let x = (w - cw) / 2, y = (h - ch) / 2;
    if (a) {
      const middle = clamp(y1 + (y2 - y1 - ch) / 2, ch, h), center = clamp(x1 + (x2 - x1 - cw) / 2, cw, w);
      if (x1 - cw - GAP >= 12) [x, y] = [x1 - cw - GAP, middle];
      else if (y2 + ch + GAP <= h - 12) [x, y] = [center, y2 + GAP];
      else if (y1 - ch - GAP >= 12) [x, y] = [center, y1 - ch - GAP];
      else if (x2 + cw + GAP <= w - 12) [x, y] = [x2 + GAP, middle];
      else [x, y] = [center, clamp(y2 - ch - GAP, ch, h)];
    }
    this.card.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }

  end(finished) {
    if (!this.active) return;
    this.active = false;
    for (const part of [this.shade, this.light, this.card]) part.hidden = true;
    document.querySelector('#panel').inert = false;
    this.done(this.single);
  }
}
