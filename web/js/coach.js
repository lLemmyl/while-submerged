// Das Hilfe-Blatt: zeigt, wo es gerade hakt, und erklärt die aktuelle Mission.
import { withSlots } from './concept.js';
import { tr } from './lang.js';

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

/** Text im Format der Handbuchkapitel: "# " = Überschrift, "? " = zum Aufklappen, "| a | b" = Tabellenzeile, 4 Leerzeichen = Code. */
export function prose(text, paint) {
  const result = [];
  let blocks = result, code = null, table = null;
  const flush = () => {
    if (!code) return;
    const source = code.join('\n').trimEnd();
    blocks.push(el('pre', {}, ...(/(Strg|Ctrl)\+/.test(source) ? [source] : paint(source))));
    code = null;
  };
  for (const line of text.split('\n')) {
    if (line.startsWith('    ') || (code && !line)) { (code ??= []).push(line.slice(4)); continue; }
    flush();
    if (line.startsWith('| ')) {
      const [left, ...right] = line.slice(2).split(' | ');
      if (!table) blocks.push(table = el('dl', { className: 'pairs' }));
      table.append(el('div', {}, el('dt', {}, ...(/^(Strg|Ctrl)\+/.test(left) ? [left] : paint(left))), el('dd', { textContent: right.join(' | ') })));
      continue;
    }
    table = null;
    if (line.startsWith('? ')) {
      const fold = el('details', {}, el('summary', { textContent: line.slice(2) }));
      result.push(fold);
      blocks = { push: (node) => fold.append(node) };
      continue;
    }
    if (line.startsWith('# ')) blocks = result;
    if (line.startsWith('# ')) blocks.push(el('h3', { textContent: line.slice(2) }));
    else if (line.startsWith('~ ')) blocks.push(el('p', { className: 'note', textContent: line.slice(2) }));   // Randnotiz aus margins.py
    else if (line) blocks.push(el('p', { textContent: line }));
  }
  flush();
  return result;
}

export class Coach {
  /** actions: ask, paint, showLine, showBook, buy, go, place, copy, tour, brief, trouble. go() öffnet die Datei, in der es weitergeht, place() sagt, wie der Knopf dafür heißt. ask() fragt den Server nach dem Stand. */
  constructor(root, missions, actions) {
    Object.assign(this, { missions, ...actions, step: 0, mission: undefined, drawn: {} });
    this.now = el('div', { className: 'coach-now' });
    this.now.ariaLive = 'polite';
    this.looking = el('p', { className: 'coach-looking', hidden: true, textContent: tr('Einen Moment, ich sehe noch genauer nach …', 'One moment, I am taking a closer look …') });
    this.todo = el('ul', { className: 'coach-steps' });
    this.lesson = el('div', { className: 'coach-lesson' });
    this.more = el('div', { className: 'coach-more' });
    root.append(this.now, this.looking, this.todo, this.lesson, this.more);
    this.root = root;
  }

  /** Inhalt einer anderen Mission sofort wegnehmen, damit niemand noch kurz die alten Tipps liest. */
  forget(mission) {
    if (this.mission === undefined || this.mission === mission) return;
    for (const part of [this.now, this.todo, this.lesson, this.more]) part.replaceChildren();
    this.drawn = {};
    delete this.root.dataset.mission;
  }

  async refresh() {
    if (this.busy) return;
    this.busy = true;
    try { this.draw(await this.ask()); } finally { this.busy = false; }
  }

  changed(part, value) {
    const key = JSON.stringify(value), changed = this.drawn[part] !== key;
    this.drawn[part] = key;
    return changed;
  }

  draw({ mission, finding, steps, looking }) {
    const m = this.missions[mission];
    if (this.mission !== mission) {
      this.mission = mission;
      this.step = 0;
      this.root.scrollTop = 0;
    }
    this.root.dataset.mission = mission;   // zu welcher Mission der Inhalt gehört
    if (this.changed('now', finding)) {
      this.drawNow(finding);
      if (this.root.scrollTop < this.now.offsetHeight) this.root.scrollTop = 0;   // das Neue von vorn lesen. Wer weiter unten liest, bleibt dort
    }
    this.looking.hidden = !looking;
    if (this.changed('todo', steps)) {
      this.todo.replaceChildren(...steps.map(([text, done]) => el('li', { className: done ? 'done' : '' }, text,
        el('span', { className: 'sr', textContent: done ? tr(' (erledigt)', ' (done)') : tr(' (offen)', ' (open)') }))));
    }
    const brief = this.brief();   // Könner klappen selbst auf, was sie brauchen
    if (this.changed('lesson', [mission, brief])) this.lesson.replaceChildren(...(m ? this.recap(m, !brief) : []));
    if (this.changed('more', [mission, this.step])) this.drawMore(m);
  }

  /** Kurze Wiederholung dessen, was das Fenster „Erklärung“ gezeigt hat. */
  recap(m, open) {
    return [el('h3', { textContent: tr('Zur Erinnerung', 'To remind you') }), ...m.concepts.map((page) => el('details',
      { className: 'recap', open: open && m.concepts.length === 1 }, el('summary', { textContent: page.title }),
      el('p', {}, ...withSlots(page.what)), ...(page.form ? [el('pre', {}, ...withSlots(page.form, this.paint))] : []), el('p', {}, ...withSlots(page.how))))];
  }

  drawNow(f) {
    const parts = [el('small', { textContent: f.kind === 'problem' ? tr('Hier hakt es', 'This is the problem')
      : f.kind === 'good' ? tr('Sieht gut aus', 'Looking good') : tr('Das fehlt als Nächstes', 'This is what’s next') }),
    el('h2', { textContent: f.title }), el('p', { textContent: f.text })];
    if (f.wrong) parts.push(el('label', { textContent: f.line ? tr(`Bei dir in Zeile ${f.line}`, `Yours, line ${f.line}`) : tr('Bei dir', 'Yours') }), el('pre', { className: 'wrong' }, ...this.paint(f.wrong)));
    if (f.right) {
      if (f.wrong) parts.push(el('label', { textContent: tr('So ist es richtig', 'This is how it works') }));
      parts.push(el('pre', { className: 'right' }, ...this.paint(f.right)));
    }
    if (f.form) parts.push(el('label', { textContent: f.form.includes('‹') ? tr('So ist es aufgebaut, die Lücken füllst du selbst', 'This is the pattern, you fill in the gaps') : tr('So schreibst du es', 'This is how you write it') }),
      el('pre', {}, ...withSlots(f.form, this.paint)));
    const buttons = [];
    if (f.more) {   // Erst selbst überlegen, dann genau nachsehen
      const { wrong, right } = f.more, exact = el('div', { className: 'coach-exact', hidden: true });
      if (wrong) exact.append(el('label', { textContent: tr('Bei dir', 'Yours') }), el('pre', { className: 'wrong' }, ...this.paint(wrong)));
      exact.append(el('label', { textContent: tr('So klappt es', 'This works') }), el('pre', { className: 'right' }, ...this.paint(right)));
      parts.push(exact);
      const open = el('button', { type: 'button', className: 'primary', textContent: tr('Genauer zeigen', 'Show me exactly'), onclick: () => { exact.hidden = false; open.remove(); } });
      buttons.push(open);
    }
    if (f.line) buttons.push(el('button', { type: 'button', textContent: tr(`Zeile ${f.line} zeigen`, `Show line ${f.line}`), onclick: () => this.showLine(f.file, f.line) }));
    if (f.buy) buttons.push(el('button', { type: 'button', className: f.kind === 'good' ? 'primary' : '', textContent: tr('Upgrades öffnen', 'Open upgrades'), onclick: this.buy }));
    if (f.go) buttons.push(el('button', { type: 'button', className: 'primary', textContent: this.place(), onclick: this.go }));
    if (f.book != null) buttons.push(el('button', { type: 'button', textContent: tr('Mehr dazu im Handbuch', 'More in the handbook'), onclick: () => this.showBook(f.book) }));
    this.now.className = `coach-now ${f.kind}`;
    this.now.replaceChildren(...parts, el('div', { className: 'coach-buttons' }, ...buttons));
  }

  drawMore(m) {
    const tour = el('button', { type: 'button', textContent: tr('Einführung noch einmal zeigen', 'Show the introduction again'), onclick: this.tour });
    const trouble = el('button', { type: 'button', textContent: tr('Häufige Probleme', 'Common problems'), onclick: () => this.showBook(this.trouble) });
    if (!m) { this.more.replaceChildren(el('div', { className: 'coach-buttons' }, trouble, tour)); return; }
    const parts = [], solved = this.step > m.hints.length, row = el('div', { className: 'coach-buttons' });
    if (this.step) parts.push(el('h3', { textContent: tr('Tipps', 'Hints') }));
    m.hints.slice(0, this.step).forEach((hint, i) => parts.push(el('p', {}, el('b', { textContent: `${i + 1}. ` }), hint)));
    if (solved) parts.push(el('h3', { textContent: m.project ? tr('So könnte es gehen, es gibt viele andere Wege', 'One way to do it, there are many others') : tr('Lösung, Zeile für Zeile erklärt', 'Solution, explained line by line') }), this.solution(m));
    if (solved) {
      for (const [name, code] of m.copies) {
        const copy = el('button', { type: 'button', textContent: name ? tr(`${name} kopieren`, `Copy ${name}`) : m.project ? tr('Beispiel kopieren', 'Copy example') : tr('Lösung kopieren', 'Copy solution'), onclick: async () => {
          if (await this.copy(code)) copy.textContent = tr('Kopiert', 'Copied');
        } });
        row.append(copy);
      }
    } else if (this.step < m.hints.length || m.solution) {
      row.append(el('button', { type: 'button', className: 'primary', textContent: this.step >= m.hints.length ? m.project ? tr('Ein Beispiel zeigen', 'Show an example') : tr('Lösung zeigen', 'Show solution')
        : this.step ? tr('Noch ein Tipp', 'Another hint') : tr('Gib mir einen Tipp', 'Give me a hint'),
      onclick: () => {
        this.step += 1;
        if (this.step > m.hints.length) this.seen(m.key);   // dann gibt es den Stern „Selbst gelöst“ nicht
        this.drawMore(m);
        this.drawn.more = JSON.stringify([this.mission, this.step]);
        this.more.scrollIntoView({ block: this.step > m.hints.length ? 'start' : 'end' });
      } }));
    }
    if (m.book != null) row.append(el('button', { type: 'button', textContent: tr('Kapitel im Handbuch', 'Handbook chapter'), onclick: () => this.showBook(m.book) }));
    row.append(trouble, tour);
    this.more.replaceChildren(...parts, row);
  }

  /** Unter jeder Zeile steht, was sie tut. Bausteine aus früheren Lösungen sind zugeklappt. */
  solution(m) {
    const notes = [...m.notes], box = el('div', { className: 'coach-code' });
    let place = box;
    for (const line of m.solution.split('\n')) {
      const found = notes.length > 0 && line.includes(notes[0][0]);   // die Erklärungen stehen in der Reihenfolge der Zeilen
      if (place !== box && line && !line.startsWith(' ')) place = box;
      const code = el('pre', {}, ...(line ? this.paint(line) : ['\u00a0']));
      if (!found) { place.append(code); continue; }
      const [, text, known] = notes.shift(), note = el('p', { textContent: text });
      if (known) {
        place = el('details', {}, el('summary', {}, code, note));
        box.append(place);
        continue;
      }
      note.style.marginLeft = `${line.match(/^ */)[0].length}ch`;
      place.append(code, note);
    }
    return box;
  }
}
